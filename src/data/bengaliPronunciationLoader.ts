// Lazy-loads the complete 114-Surah (6,236-Ayah) verified Bengali-script Quran pronunciation dataset
// as a dedicated Vite chunk bundled directly into Web/PWA precache and Capacitor Android APK/AAB assets.
// Zero network dependency after app bundle install; zero bloat on initial boot or Cloudflare Worker.

import { VERIFIED_BENGALI_TRANSLITERATION } from './verifiedBengaliTranslit';

export type BengaliPronunciationMap = Record<string, string[]>;

let cachedMap: BengaliPronunciationMap | null = null;
let loadPromise: Promise<BengaliPronunciationMap> | null = null;

function mergeWithCurated(raw: BengaliPronunciationMap): BengaliPronunciationMap {
  const merged: BengaliPronunciationMap = { ...raw };
  for (const [surahNum, curatedLines] of Object.entries(VERIFIED_BENGALI_TRANSLITERATION)) {
    merged[surahNum] = [...curatedLines];
  }
  return merged;
}

export function getCachedFullBengaliPronunciation(): BengaliPronunciationMap | null {
  return cachedMap;
}

export async function loadFullBengaliPronunciation(): Promise<BengaliPronunciationMap> {
  if (cachedMap) {
    return cachedMap;
  }
  if (!loadPromise) {
    loadPromise = import('./bengaliQuranPronunciation.json')
      .then((mod) => {
        const data = (mod.default ?? mod) as BengaliPronunciationMap;
        cachedMap = mergeWithCurated(data);
        return cachedMap;
      })
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  return loadPromise;
}

export async function getBengaliPronunciationForSurah(
  surahNumber: number
): Promise<string[] | undefined> {
  const curated = VERIFIED_BENGALI_TRANSLITERATION[surahNumber];
  if (curated) {
    return curated;
  }
  const map = await loadFullBengaliPronunciation();
  return map[String(surahNumber)];
}
