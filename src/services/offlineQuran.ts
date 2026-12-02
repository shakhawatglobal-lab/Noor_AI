import {
  attachVerifiedBengaliTranslitClient,
  BUNDLED_OFFLINE_SURAHS,
} from '../data/offlineQuran';
import { SURAHS_META } from '../data/surahs';
import type { AyahItem, SurahDetail, SurahMeta } from '../types/noor';
import { api } from './api';
import { offlineDb } from './offlineDb';

const AUDIO_CACHE_NAME = 'noor-quran-audio-v1';
const AUDIO_SAVED_KEY = 'noor_cached_audio_surahs_v1';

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

function enrichSurah(detail: SurahDetail): SurahDetail {
  const attached = attachVerifiedBengaliTranslitClient(
    detail.meta.number,
    detail.ayahs
  );
  return {
    ...detail,
    ayahs: attached.ayahs,
    hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
    bengaliTranslitNote: attached.bengaliTranslitNote,
  };
}

export async function loadSurahOfflineFirst(surahNumber: number): Promise<{
  detail: SurahDetail;
  fromCache: boolean;
}> {
  // 1. Check IndexedDB first when offline OR to return fast
  const idbCached = await offlineDb.getCachedSurah(surahNumber);
  if (idbCached) {
    return { detail: enrichSurah(idbCached), fromCache: true };
  }

  // 2. If online, fetch from server and store in IndexedDB
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const serverDetail = await api.getSurahDetail(surahNumber);
      const enriched = enrichSurah(serverDetail);
      await offlineDb.saveCachedSurah(enriched);
      return { detail: enriched, fromCache: false };
    } catch {
      // fall through to bundled offline Surahs
    }
  }

  // 3. Static pre-bundled verified corpus fallback
  if (BUNDLED_OFFLINE_SURAHS[surahNumber]) {
    const bundled = enrichSurah(BUNDLED_OFFLINE_SURAHS[surahNumber]);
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
    return enrichSurah(existing);
  }
  if (BUNDLED_OFFLINE_SURAHS[surahNumber]) {
    const bundled = enrichSurah(BUNDLED_OFFLINE_SURAHS[surahNumber]);
    await offlineDb.saveCachedSurah(bundled);
    return bundled;
  }
  const fetched = await api.getSurahDetail(surahNumber);
  const enriched = enrichSurah(fetched);
  await offlineDb.saveCachedSurah(enriched);
  return enriched;
}

export async function seedBundledCoreSurahsOffline(): Promise<void> {
  for (const surah of Object.values(BUNDLED_OFFLINE_SURAHS)) {
    const existing = await offlineDb.getCachedSurah(surah.meta.number);
    if (!existing) {
      await offlineDb.saveCachedSurah(enrichSurah(surah));
    }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const { surahs } = await api.getOfflineCoreSurahs();
      for (const s of surahs) {
        await offlineDb.saveCachedSurah(enrichSurah(s));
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
    const url = ayahs[i].audioUrl;
    try {
      const hit = await cache.match(url);
      if (!hit) {
        const res = await fetch(url);
        if (res.ok) {
          await cache.put(url, res);
          cachedCount++;
        }
      } else {
        cachedCount++;
      }
    } catch {
      // skip failing single ayah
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

export async function resolveOfflinePlayableAudioUrl(audioUrl: string): Promise<{
  url: string;
  revokeAfterPlay: boolean;
}> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(AUDIO_CACHE_NAME);
      const match = await cache.match(audioUrl);
      if (match) {
        const blob = await match.blob();
        return {
          url: URL.createObjectURL(blob),
          revokeAfterPlay: true,
        };
      }
    } catch {
      // fall through
    }
  }
  return { url: audioUrl, revokeAfterPlay: false };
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
