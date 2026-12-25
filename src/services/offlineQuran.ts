import { loadFullBengaliPronunciation } from '../data/bengaliPronunciationLoader';
import {
  attachVerifiedBengaliTranslitClient,
  BUNDLED_OFFLINE_SURAHS,
} from '../data/offlineQuran';
import { SURAHS_META } from '../data/surahs';
import type { AyahItem, SurahDetail, SurahMeta } from '../types/noor';
import { getPrimaryQuranAudioUrl, getQuranAudioCandidates } from '../utils/quranAudio';
import { api, resolveApiUrl } from './api';
import { offlineDb } from './offlineDb';
import { verifyOnlineConnectivity } from './pwa';

const AUDIO_CACHE_NAME = 'noor-quran-audio-v1';
const AUDIO_SAVED_KEY = 'noor_cached_audio_surahs_v1';

interface PublicAlQuranEditionAyah {
  number: number;
  text: string;
  numberInSurah: number;
}

interface PublicAlQuranEditionData {
  number: number;
  ayahs: PublicAlQuranEditionAyah[];
}

function readAudioSurahSet(): Set<number> {
  try {
    const raw = window.localStorage.getItem(AUDIO_SAVED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((n): n is number => typeof n === 'number'));
  } catch {
    return new Set();
  }
}

function writeAudioSurahSet(set: Set<number>): void {
  try {
    window.localStorage.setItem(AUDIO_SAVED_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

async function enrichSurahAsync(detail: SurahDetail): Promise<SurahDetail> {
  let fullMap = null;
  try {
    fullMap = await loadFullBengaliPronunciation();
  } catch {
    fullMap = null;
  }
  const attached = attachVerifiedBengaliTranslitClient(
    detail.meta.number,
    detail.ayahs,
    fullMap
  );
  return {
    ...detail,
    ayahs: attached.ayahs,
    hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
    bengaliTranslitNote: attached.bengaliTranslitNote,
  };
}

async function fetchSurahDirectFromPublicApi(surahNumber: number): Promise<SurahDetail> {
  const meta = SURAHS_META.find((s) => s.number === surahNumber);
  if (!meta) {
    throw new Error(`Invalid Surah number: ${surahNumber}`);
  }
  const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,bn.bengali,en.transliteration`;
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) {
    throw new Error(`Public Quran API request failed (${res.status})`);
  }
  const json = (await res.json()) as {
    code?: number;
    data?: PublicAlQuranEditionData[];
  };
  const editions = json?.data;
  if (!Array.isArray(editions) || editions.length < 4) {
    throw new Error('Unexpected response format from public Quran API.');
  }

  const [arabicEd, englishEd, bengaliEd, translitEd] = editions;
  const ayahs: AyahItem[] = arabicEd.ayahs.map((a, idx) => ({
    number: a.number,
    numberInSurah: a.numberInSurah,
    arabic: a.text,
    english: englishEd.ayahs[idx]?.text ?? '',
    bengali: bengaliEd.ayahs[idx]?.text ?? '',
    transliterationEnglish: translitEd.ayahs[idx]?.text ?? '',
    audioUrl: getPrimaryQuranAudioUrl(surahNumber, a.numberInSurah),
  }));

  return enrichSurahAsync({
    meta,
    ayahs,
    source:
      'Quran Foundation Audio · AlQuran Cloud (Uthmani Arabic, Saheeh International, Muhiuddin Khan, English Transliteration) · Bundled Bangla Pronunciation',
    hasVerifiedBengaliTranslit: false,
  });
}

export async function loadSurahOfflineFirst(surahNumber: number): Promise<{
  detail: SurahDetail;
  fromCache: boolean;
}> {
  // 1. Check IndexedDB first when offline OR to return fast — always enrich with bundled 114-Surah Bengali pronunciation
  const idbCached = await offlineDb.getCachedSurah(surahNumber);
  if (idbCached) {
    const enrichedCached = await enrichSurahAsync(idbCached);
    if (
      !idbCached.hasVerifiedBengaliTranslit &&
      enrichedCached.hasVerifiedBengaliTranslit
    ) {
      void offlineDb.saveCachedSurah(enrichedCached);
    }
    return { detail: enrichedCached, fromCache: true };
  }

  // 2. If online (or reachable despite stale navigator.onLine), fetch from backend then public CORS fallback
  const canTryNetwork =
    typeof navigator === 'undefined' ||
    navigator.onLine ||
    (await verifyOnlineConnectivity());

  if (canTryNetwork) {
    try {
      const serverDetail = await api.getSurahDetail(surahNumber);
      const enriched = await enrichSurahAsync(serverDetail);
      await offlineDb.saveCachedSurah(enriched);
      return { detail: enriched, fromCache: false };
    } catch {
      try {
        const directDetail = await fetchSurahDirectFromPublicApi(surahNumber);
        await offlineDb.saveCachedSurah(directDetail);
        return { detail: directDetail, fromCache: false };
      } catch {
        // fall through to bundled offline Surahs
      }
    }
  }

  // 3. Static pre-bundled verified corpus fallback
  if (BUNDLED_OFFLINE_SURAHS[surahNumber]) {
    const bundled = await enrichSurahAsync(BUNDLED_OFFLINE_SURAHS[surahNumber]);
    await offlineDb.saveCachedSurah(bundled);
    return { detail: bundled, fromCache: true };
  }

  throw new Error(
    `Surah ${surahNumber} has not been downloaded for offline reading yet. Connect to the internet once to save it.`
  );
}

export async function downloadSurahForOffline(surahNumber: number): Promise<SurahDetail> {
  const existing = await offlineDb.getCachedSurah(surahNumber);
  if (existing) {
    const enrichedExisting = await enrichSurahAsync(existing);
    if (
      !existing.hasVerifiedBengaliTranslit &&
      enrichedExisting.hasVerifiedBengaliTranslit
    ) {
      await offlineDb.saveCachedSurah(enrichedExisting);
    }
    return enrichedExisting;
  }
  if (BUNDLED_OFFLINE_SURAHS[surahNumber]) {
    const bundled = await enrichSurahAsync(BUNDLED_OFFLINE_SURAHS[surahNumber]);
    await offlineDb.saveCachedSurah(bundled);
    return bundled;
  }

  let fetched: SurahDetail;
  try {
    fetched = await api.getSurahDetail(surahNumber);
  } catch {
    fetched = await fetchSurahDirectFromPublicApi(surahNumber);
  }
  const enriched = await enrichSurahAsync(fetched);
  await offlineDb.saveCachedSurah(enriched);
  return enriched;
}

export async function seedBundledCoreSurahsOffline(): Promise<void> {
  for (const surah of Object.values(BUNDLED_OFFLINE_SURAHS)) {
    const existing = await offlineDb.getCachedSurah(surah.meta.number);
    if (!existing) {
      await offlineDb.saveCachedSurah(await enrichSurahAsync(surah));
    }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const { surahs } = await api.getOfflineCoreSurahs();
      for (const s of surahs) {
        await offlineDb.saveCachedSurah(await enrichSurahAsync(s));
      }
    } catch {
      // silent when server unavailable
    }
  }
}

export async function getOfflineSurahNumbers(): Promise<Set<number>> {
  const cached = await offlineDb.getAllCachedSurahs();
  const nums = new Set<number>(Object.keys(BUNDLED_OFFLINE_SURAHS).map(Number));
  for (const item of cached) {
    if (item?.meta?.number) nums.add(item.meta.number);
  }
  return nums;
}

function getAudioProxyUrl(surahNumber: number, numberInSurah: number): string | undefined {
  if (
    !Number.isInteger(surahNumber) ||
    !Number.isInteger(numberInSurah) ||
    surahNumber < 1 ||
    surahNumber > 114 ||
    numberInSurah < 1
  ) {
    return undefined;
  }
  return resolveApiUrl(`/api/quran/audio/${surahNumber}/${numberInSurah}`);
}

function isValidAudioContentType(contentType: string | null): boolean {
  const ct = (contentType || '').toLowerCase();
  if (!ct) return true;
  return ct.includes('audio/') || ct.includes('application/octet-stream');
}

export async function cacheSurahAudioOffline(
  surahNumber: number,
  ayahs: AyahItem[],
  onProgress?: (done: number, total: number) => void
): Promise<{ cachedCount: number; total: number }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('Offline audio CacheStorage is not supported in this browser.');
  }
  const cache = await window.caches.open(AUDIO_CACHE_NAME);
  let cachedCount = 0;
  const total = ayahs.length;

  for (let i = 0; i < ayahs.length; i++) {
    const proxyUrl = getAudioProxyUrl(surahNumber, ayahs[i].numberInSurah);
    const candidates = getQuranAudioCandidates(surahNumber, ayahs[i], proxyUrl);
    let alreadyCached = false;
    for (const candidate of candidates) {
      try {
        const hit = await cache.match(candidate);
        if (hit && isValidAudioContentType(hit.headers.get('content-type'))) {
          alreadyCached = true;
          break;
        }
        if (hit) {
          await cache.delete(candidate);
        }
      } catch {
        // continue checking other mirrors
      }
    }

    if (alreadyCached) {
      cachedCount++;
    } else {
      for (const candidate of candidates) {
        try {
          const res = await fetch(candidate, { mode: 'cors', credentials: 'omit' });
          if (res.ok && isValidAudioContentType(res.headers.get('content-type'))) {
            await cache.put(candidate, res);
            cachedCount++;
            break;
          }
        } catch {
          // try next CORS-enabled audio mirror
        }
      }
    }
    onProgress?.(i + 1, total);
  }

  if (cachedCount > 0) {
    const set = readAudioSurahSet();
    if (cachedCount === total) {
      set.add(surahNumber);
    }
    writeAudioSurahSet(set);
  }

  return { cachedCount, total };
}

export function getAudioCachedSurahNumbers(): Set<number> {
  return readAudioSurahSet();
}

export async function clearOfflineQuranCaches(): Promise<void> {
  await offlineDb.clearAllCachedSurahs();
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(AUDIO_SAVED_KEY);
      if ('caches' in window) {
        await window.caches.delete(AUDIO_CACHE_NAME);
      }
    }
  } catch {
    // ignore cache cleanup issues
  }
}

export async function resolveOfflinePlayableAudioUrl(
  surahNumber: number,
  ayah: Pick<AyahItem, 'number' | 'numberInSurah' | 'audioUrl'>
): Promise<{
  url: string;
  candidates: string[];
  revokeAfterPlay: boolean;
}> {
  const proxyUrl = getAudioProxyUrl(surahNumber, ayah.numberInSurah);
  const candidates = getQuranAudioCandidates(surahNumber, ayah, proxyUrl);
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(AUDIO_CACHE_NAME);
      for (const candidate of candidates) {
        const match = await cache.match(candidate);
        if (match) {
          const blob = await match.blob();
          if (
            blob.size > 0 &&
            (!blob.type ||
              blob.type.startsWith('audio/') ||
              blob.type === 'application/octet-stream')
          ) {
            return {
              url: URL.createObjectURL(blob),
              candidates,
              revokeAfterPlay: true,
            };
          }
          await cache.delete(candidate);
        }
      }
    } catch {
      // fall through
    }
  }
  return {
    url: candidates[0] || ayah.audioUrl,
    candidates,
    revokeAfterPlay: false,
  };
}

export async function fetchCorsAudioBlobUrl(
  urls: string[],
  signal?: AbortSignal
): Promise<string | null> {
  for (const url of urls) {
    if (signal?.aborted) return null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const onAbort = () => controller.abort();
      signal?.addEventListener('abort', onAbort, { once: true });

      const res = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onAbort);

      if (!res.ok || !isValidAudioContentType(res.headers.get('content-type'))) {
        continue;
      }
      const blob = await res.blob();
      if (blob.size > 0) {
        return URL.createObjectURL(blob);
      }
    } catch {
      // try next URL
    }
  }
  return null;
}

export async function searchQuranOffline(query: string): Promise<{
  surahMatches: SurahMeta[];
  ayahMatches: Array<{
    surahNumber: number;
    surahNameEnglish: string;
    numberInSurah: number;
    english: string;
  }>;
}> {
  const q = query.trim().toLowerCase();
  const surahMatches = SURAHS_META.filter(
    (s) =>
      s.nameEnglish.toLowerCase().includes(q) ||
      s.meaningEnglish.toLowerCase().includes(q) ||
      s.nameArabic.includes(query.trim()) ||
      s.nameBengali.includes(query.trim()) ||
      String(s.number) === q
  );

  if (q.length < 3) {
    return { surahMatches, ayahMatches: [] };
  }

  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      return await api.searchQuran(query);
    } catch {
      // fall back to local cached Ayah search
    }
  }

  const cached = await offlineDb.getAllCachedSurahs();
  const ayahMatches: Array<{
    surahNumber: number;
    surahNameEnglish: string;
    numberInSurah: number;
    english: string;
  }> = [];

  for (const s of cached) {
    for (const a of s.ayahs) {
      if (
        a.english.toLowerCase().includes(q) ||
        a.bengali.includes(query.trim()) ||
        a.arabic.includes(query.trim()) ||
        a.transliterationEnglish.toLowerCase().includes(q) ||
        (a.transliterationBengali?.includes(query.trim()) ?? false)
      ) {
        ayahMatches.push({
          surahNumber: s.meta.number,
          surahNameEnglish: s.meta.nameEnglish,
          numberInSurah: a.numberInSurah,
          english: a.english,
        });
        if (ayahMatches.length >= 12) break;
      }
    }
    if (ayahMatches.length >= 12) break;
  }

  return { surahMatches, ayahMatches };
}
