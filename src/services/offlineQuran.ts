import {
  loadFullBengaliPronunciation,
  syncRemoteBengaliPronunciation,
  type PronunciationSyncResult,
} from '../data/bengaliPronunciationLoader';
import {
  attachVerifiedBengaliTranslitClient,
  BUNDLED_OFFLINE_SURAHS,
} from '../data/offlineQuran';
import { SURAHS_META } from '../data/surahs';
import type { AyahItem, LiveContentManifest, SurahDetail, SurahMeta } from '../types/noor';
import { computeExpectedSurahRevision } from '../utils/liveContent';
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

function getEffectiveCachedSurahRevision(
  surah: SurahDetail,
  revisionMap: Record<string, number>
): number {
  const inline =
    typeof surah.contentRevision === 'number' && Number.isFinite(surah.contentRevision)
      ? Math.floor(surah.contentRevision)
      : 0;
  const tracked = revisionMap[String(surah.meta.number)] ?? 0;
  return Math.max(1, inline, tracked);
}

async function getExpectedSurahRevisionFromCache(
  surahNumber: number,
  manifest?: LiveContentManifest | null
): Promise<number> {
  if (manifest) {
    return computeExpectedSurahRevision(
      surahNumber,
      manifest.quranRevision,
      manifest.quranSurahRevisions
    );
  }
  const cachedManifest = await offlineDb.getContentManifestCache();
  if (!cachedManifest?.manifest) {
    return 1;
  }
  return computeExpectedSurahRevision(
    surahNumber,
    cachedManifest.manifest.quranRevision,
    cachedManifest.manifest.quranSurahRevisions
  );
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

async function saveSurahWithRevision(detail: SurahDetail, revision: number): Promise<SurahDetail> {
  const safeRev = Math.max(1, Math.floor(revision || 1));
  const withRev: SurahDetail = { ...detail, contentRevision: safeRev };
  await offlineDb.saveCachedSurah(withRev);
  await offlineDb.saveCachedSurahRevision(detail.meta.number, safeRev);
  return withRev;
}

export async function loadSurahOfflineFirst(surahNumber: number): Promise<{
  detail: SurahDetail;
  fromCache: boolean;
}> {
  const expectedMeta = SURAHS_META.find((s) => s.number === surahNumber);
  const [idbCached, revMap, expectedRevision] = await Promise.all([
    offlineDb.getCachedSurah(surahNumber),
    offlineDb.getCachedSurahRevisions(),
    getExpectedSurahRevisionFromCache(surahNumber),
  ]);

  if (idbCached) {
    const cachedRevision = getEffectiveCachedSurahRevision(idbCached, revMap);
    const isOutdated = expectedRevision > cachedRevision;

    // If outdated and online, try refreshing this Surah only; keep existing cache on ANY failure
    if (isOutdated && typeof navigator !== 'undefined' && navigator.onLine) {
      try {
        const fresh = await api.getSurahDetail(surahNumber);
        if (
          fresh &&
          Array.isArray(fresh.ayahs) &&
          (!expectedMeta || fresh.ayahs.length === expectedMeta.ayahCount)
        ) {
          const enriched = await enrichSurahAsync(fresh);
          const nextRev = Math.max(expectedRevision, fresh.contentRevision ?? expectedRevision);
          const saved = await saveSurahWithRevision(enriched, nextRev);
          return { detail: saved, fromCache: false };
        }
      } catch {
        // Safe fallback: preserve existing working cached Surah untouched
      }
    }

    const enrichedCached = await enrichSurahAsync(idbCached);
    if (
      !idbCached.hasVerifiedBengaliTranslit &&
      enrichedCached.hasVerifiedBengaliTranslit
    ) {
      void saveSurahWithRevision(enrichedCached, cachedRevision);
    }
    return {
      detail: { ...enrichedCached, contentRevision: cachedRevision },
      fromCache: true,
    };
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
      const nextRev = Math.max(expectedRevision, serverDetail.contentRevision ?? expectedRevision);
      const saved = await saveSurahWithRevision(enriched, nextRev);
      return { detail: saved, fromCache: false };
    } catch {
      try {
        const directDetail = await fetchSurahDirectFromPublicApi(surahNumber);
        const saved = await saveSurahWithRevision(directDetail, expectedRevision);
        return { detail: saved, fromCache: false };
      } catch {
        // fall through to bundled offline Surahs
      }
    }
  }

  // 3. Static pre-bundled verified corpus fallback
  if (BUNDLED_OFFLINE_SURAHS[surahNumber]) {
    const bundled = await enrichSurahAsync(BUNDLED_OFFLINE_SURAHS[surahNumber]);
    const saved = await saveSurahWithRevision(bundled, 1);
    return { detail: saved, fromCache: true };
  }

  throw new Error(
    `Surah ${surahNumber} has not been downloaded for offline reading yet. Connect to the internet once to save it.`
  );
}

/**
 * Refreshes ONLY already-cached Surahs whose local revision lags behind the remote manifest.
 * Never downloads all 114 Surahs unnecessarily, and never deletes working cached Surahs on failure.
 */
export async function syncOutdatedCachedSurahs(
  manifest: LiveContentManifest
): Promise<{ checked: number; updated: number; failed: number }> {
  const [cachedSurahs, revMap] = await Promise.all([
    offlineDb.getAllCachedSurahs(),
    offlineDb.getCachedSurahRevisions(),
  ]);

  let checked = 0;
  let updated = 0;
  let failed = 0;

  for (const cached of cachedSurahs) {
    const surahNumber = cached?.meta?.number;
    if (!surahNumber || surahNumber < 1 || surahNumber > 114) continue;
    checked += 1;
    const localRev = getEffectiveCachedSurahRevision(cached, revMap);
    const expectedRev = computeExpectedSurahRevision(
      surahNumber,
      manifest.quranRevision,
      manifest.quranSurahRevisions
    );
    if (expectedRev <= localRev) {
      continue;
    }

    const expectedMeta = SURAHS_META.find((s) => s.number === surahNumber);
    try {
      const fresh = await api.getSurahDetail(surahNumber);
      if (
        !fresh ||
        !Array.isArray(fresh.ayahs) ||
        (expectedMeta && fresh.ayahs.length !== expectedMeta.ayahCount)
      ) {
        failed += 1;
        continue;
      }
      const enriched = await enrichSurahAsync(fresh);
      const nextRev = Math.max(expectedRev, fresh.contentRevision ?? expectedRev);
      await saveSurahWithRevision(enriched, nextRev);
      updated += 1;
    } catch {
      failed += 1;
      // Preserve existing cached Surah intact
    }
  }

  return { checked, updated, failed };
}

let liveContentSyncInFlight: Promise<{
  manifest: LiveContentManifest | null;
  pronunciation: PronunciationSyncResult | null;
  surahs: { checked: number; updated: number; failed: number };
}> | null = null;

/**
 * Orchestrates manifest check -> remote Bengali pronunciation dataset sync (SHA-256 verified)
 * -> outdated cached Surah refresh. Deduplicates concurrent calls and fails silently offline.
 */
export async function checkAndSyncLiveContent(options?: {
  knownManifest?: LiveContentManifest | null;
}): Promise<{
  manifest: LiveContentManifest | null;
  pronunciation: PronunciationSyncResult | null;
  surahs: { checked: number; updated: number; failed: number };
}> {
  if (liveContentSyncInFlight) {
    return liveContentSyncInFlight;
  }

  liveContentSyncInFlight = (async () => {
    try {
      const reachable =
        typeof navigator === 'undefined' ||
        navigator.onLine ||
        (await verifyOnlineConnectivity());
      if (!reachable) {
        return {
          manifest: null,
          pronunciation: null,
          surahs: { checked: 0, updated: 0, failed: 0 },
        };
      }

      const manifest = options?.knownManifest ?? (await api.content.getManifest());
      if (!manifest || !manifest.pronunciation) {
        return {
          manifest: null,
          pronunciation: null,
          surahs: { checked: 0, updated: 0, failed: 0 },
        };
      }

      await offlineDb.saveContentManifestCache({
        manifest,
        checkedAt: Date.now(),
      });

      const pronunciation = await syncRemoteBengaliPronunciation(manifest.pronunciation);
      const surahs = await syncOutdatedCachedSurahs(manifest);

      return { manifest, pronunciation, surahs };
    } catch {
      return {
        manifest: null,
        pronunciation: null,
        surahs: { checked: 0, updated: 0, failed: 0 },
      };
    } finally {
      liveContentSyncInFlight = null;
    }
  })();

  return liveContentSyncInFlight;
}

export async function downloadSurahForOffline(surahNumber: number): Promise<SurahDetail> {
  const [existing, revMap, expectedRevision] = await Promise.all([
    offlineDb.getCachedSurah(surahNumber),
    offlineDb.getCachedSurahRevisions(),
    getExpectedSurahRevisionFromCache(surahNumber),
  ]);
  if (existing) {
    const localRev = getEffectiveCachedSurahRevision(existing, revMap);
    const enrichedExisting = await enrichSurahAsync(existing);
    if (localRev >= expectedRevision) {
      if (
        !existing.hasVerifiedBengaliTranslit &&
        enrichedExisting.hasVerifiedBengaliTranslit
      ) {
        await saveSurahWithRevision(enrichedExisting, localRev);
      }
      return { ...enrichedExisting, contentRevision: localRev };
    }
    try {
      const fresh = await api.getSurahDetail(surahNumber);
      const enrichedFresh = await enrichSurahAsync(fresh);
      return await saveSurahWithRevision(
        enrichedFresh,
        Math.max(expectedRevision, fresh.contentRevision ?? expectedRevision)
      );
    } catch {
      return { ...enrichedExisting, contentRevision: localRev };
    }
  }
  if (BUNDLED_OFFLINE_SURAHS[surahNumber]) {
    const bundled = await enrichSurahAsync(BUNDLED_OFFLINE_SURAHS[surahNumber]);
    return saveSurahWithRevision(bundled, 1);
  }

  let fetched: SurahDetail;
  try {
    fetched = await api.getSurahDetail(surahNumber);
  } catch {
    fetched = await fetchSurahDirectFromPublicApi(surahNumber);
  }
  const enriched = await enrichSurahAsync(fetched);
  return saveSurahWithRevision(
    enriched,
    Math.max(expectedRevision, fetched.contentRevision ?? expectedRevision)
  );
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
