// Loads the verified Bengali-script Quran pronunciation dataset with safe live-update support.
// Priority:
//   1. Validated remote dataset stored in IndexedDB (only when revision > bundled baseline).
//   2. Permanent bundled fallback chunk (`bengaliQuranPronunciation.json` — 114 Surahs / 6,236 Ayahs).
// Never fabricates missing pronunciations; any failed download/checksum/schema check preserves
// the previous working dataset or seamlessly falls back to the bundled APK/PWA dataset.

import type { PronunciationDatasetManifest } from '../types/noor';
import {
  BUNDLED_PRONUNCIATION_AYAH_COUNT,
  BUNDLED_PRONUNCIATION_REVISION,
  BUNDLED_PRONUNCIATION_SHA256,
  BUNDLED_PRONUNCIATION_SURAH_COUNT,
  BUNDLED_PRONUNCIATION_VERSION,
  sha256HexFromBytes,
  validateBengaliPronunciationDataset,
} from '../utils/liveContent';
import { api } from '../services/api';
import { offlineDb, type StoredRemotePronunciationDataset } from '../services/offlineDb';
import { VERIFIED_BENGALI_TRANSLITERATION } from './verifiedBengaliTranslit';

export type BengaliPronunciationMap = Record<string, string[]>;

export interface ActivePronunciationDatasetInfo {
  source: 'bundled' | 'remote';
  version: string;
  revision: number;
  surahCount: number;
  ayahCount: number;
  sha256: string;
}

export interface PronunciationSyncResult {
  status: 'up_to_date' | 'updated' | 'rolled_back_to_bundled' | 'skipped' | 'failed';
  info: ActivePronunciationDatasetInfo;
  reason?: string;
}

let cachedMap: BengaliPronunciationMap | null = null;
let cachedInfo: ActivePronunciationDatasetInfo = {
  source: 'bundled',
  version: BUNDLED_PRONUNCIATION_VERSION,
  revision: BUNDLED_PRONUNCIATION_REVISION,
  surahCount: BUNDLED_PRONUNCIATION_SURAH_COUNT,
  ayahCount: BUNDLED_PRONUNCIATION_AYAH_COUNT,
  sha256: BUNDLED_PRONUNCIATION_SHA256,
};
let loadPromise: Promise<BengaliPronunciationMap> | null = null;
let remoteSyncPromise: Promise<PronunciationSyncResult> | null = null;

function mergeBundledWithCurated(raw: BengaliPronunciationMap): BengaliPronunciationMap {
  const merged: BengaliPronunciationMap = { ...raw };
  for (const [surahNum, curatedLines] of Object.entries(VERIFIED_BENGALI_TRANSLITERATION)) {
    merged[surahNum] = [...curatedLines];
  }
  return merged;
}

function mergeRemoteOverBundled(
  bundledRaw: BengaliPronunciationMap,
  remoteData: BengaliPronunciationMap
): BengaliPronunciationMap {
  // Keep bundled verified entries for any Surah not covered by a partial remote patch,
  // while letting verified remote entries override matching Surahs cleanly.
  const base = mergeBundledWithCurated(bundledRaw);
  for (const [surahKey, lines] of Object.entries(remoteData)) {
    if (Array.isArray(lines) && lines.length > 0) {
      base[surahKey] = [...lines];
    }
  }
  return base;
}

async function loadBundledRawMap(): Promise<BengaliPronunciationMap> {
  const mod = await import('./bengaliQuranPronunciation.json');
  return (mod.default ?? mod) as BengaliPronunciationMap;
}

export function getCachedFullBengaliPronunciation(): BengaliPronunciationMap | null {
  return cachedMap;
}

export function getActivePronunciationDatasetInfo(): ActivePronunciationDatasetInfo {
  return { ...cachedInfo };
}

export function hasActiveRemotePronunciation(): boolean {
  return cachedInfo.source === 'remote' && cachedInfo.revision > BUNDLED_PRONUNCIATION_REVISION;
}

export async function loadFullBengaliPronunciation(): Promise<BengaliPronunciationMap> {
  if (cachedMap) {
    return cachedMap;
  }
  if (!loadPromise) {
    loadPromise = (async () => {
      const bundledRaw = await loadBundledRawMap();
      try {
        const remote = await offlineDb.getRemotePronunciationDataset();
        if (
          remote &&
          remote.revision > BUNDLED_PRONUNCIATION_REVISION &&
          remote.data &&
          typeof remote.data === 'object'
        ) {
          const check = validateBengaliPronunciationDataset(remote.data);
          if (check.valid && check.normalized) {
            cachedMap = mergeRemoteOverBundled(bundledRaw, check.normalized);
            cachedInfo = {
              source: 'remote',
              version: remote.version,
              revision: remote.revision,
              surahCount: check.surahCount,
              ayahCount: check.ayahCount,
              sha256: remote.sha256,
            };
            return cachedMap;
          }
        }
      } catch {
        // Silent fallback to bundled dataset
      }

      cachedMap = mergeBundledWithCurated(bundledRaw);
      cachedInfo = {
        source: 'bundled',
        version: BUNDLED_PRONUNCIATION_VERSION,
        revision: BUNDLED_PRONUNCIATION_REVISION,
        surahCount: BUNDLED_PRONUNCIATION_SURAH_COUNT,
        ayahCount: BUNDLED_PRONUNCIATION_AYAH_COUNT,
        sha256: BUNDLED_PRONUNCIATION_SHA256,
      };
      return cachedMap;
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }
  return loadPromise;
}

export async function getBengaliPronunciationForSurah(
  surahNumber: number
): Promise<string[] | undefined> {
  const map = await loadFullBengaliPronunciation();
  if (hasActiveRemotePronunciation()) {
    return map[String(surahNumber)] ?? VERIFIED_BENGALI_TRANSLITERATION[surahNumber];
  }
  const curated = VERIFIED_BENGALI_TRANSLITERATION[surahNumber];
  if (curated) {
    return curated;
  }
  return map[String(surahNumber)];
}

/**
 * Checks a server PronunciationDatasetManifest and safely downloads, verifies (SHA-256 + schema),
 * and activates a newer remote Bengali pronunciation dataset in IndexedDB.
 * Preserves the previous working dataset on any error or validation failure.
 */
export async function syncRemoteBengaliPronunciation(
  manifest: PronunciationDatasetManifest
): Promise<PronunciationSyncResult> {
  if (remoteSyncPromise) {
    return remoteSyncPromise;
  }

  remoteSyncPromise = (async (): Promise<PronunciationSyncResult> => {
    try {
      const currentRemote = await offlineDb.getRemotePronunciationDataset();
      const activeRevision =
        currentRemote && currentRemote.revision > BUNDLED_PRONUNCIATION_REVISION
          ? currentRemote.revision
          : BUNDLED_PRONUNCIATION_REVISION;

      // Case 1: Server explicitly rolled back to bundled baseline (no remote dataset active)
      if (!manifest.hasRemoteDataset) {
        if (currentRemote) {
          await offlineDb.savePrevRemotePronunciationDataset(currentRemote);
          await offlineDb.clearRemotePronunciationDataset();
          cachedMap = null;
          loadPromise = null;
          await loadFullBengaliPronunciation();
          return {
            status: 'rolled_back_to_bundled',
            info: getActivePronunciationDatasetInfo(),
          };
        }
        return {
          status: 'up_to_date',
          info: getActivePronunciationDatasetInfo(),
        };
      }

      // Case 2: Already on the exact same published revision & checksum
      if (
        currentRemote &&
        currentRemote.revision === manifest.revision &&
        currentRemote.sha256 === manifest.sha256.toLowerCase()
      ) {
        return {
          status: 'up_to_date',
          info: getActivePronunciationDatasetInfo(),
        };
      }

      // Case 3: Admin rolled back on server to an older remote revision that we still have locally
      if (manifest.revision < activeRevision) {
        const prev = await offlineDb.getPrevRemotePronunciationDataset();
        if (
          prev &&
          prev.revision === manifest.revision &&
          prev.sha256 === manifest.sha256.toLowerCase()
        ) {
          if (currentRemote) {
            await offlineDb.savePrevRemotePronunciationDataset(currentRemote);
          }
          await offlineDb.saveRemotePronunciationDataset(prev);
          cachedMap = null;
          loadPromise = null;
          await loadFullBengaliPronunciation();
          return {
            status: 'updated',
            info: getActivePronunciationDatasetInfo(),
          };
        }
      }

      // Case 4: Download the published dataset JSON bytes over HTTPS
      const expectedSha = (manifest.sha256 || '').trim().toLowerCase();
      if (!/^[a-f0-9]{64}$/.test(expectedSha)) {
        return {
          status: 'failed',
          info: getActivePronunciationDatasetInfo(),
          reason: 'Server manifest contains an invalid SHA-256 checksum.',
        };
      }

      const downloadUrl =
        manifest.downloadUrl && manifest.downloadUrl.startsWith('/api/content/pronunciation')
          ? manifest.downloadUrl
          : `/api/content/pronunciation?revision=${manifest.revision}`;

      const { bytes } = await api.content.downloadPronunciationDatasetBytes(downloadUrl);
      if (bytes.byteLength === 0) {
        return {
          status: 'failed',
          info: getActivePronunciationDatasetInfo(),
          reason: 'Downloaded dataset was empty.',
        };
      }

      // Verify SHA-256 strictly before parsing or saving
      const computedSha = await sha256HexFromBytes(bytes);
      if (computedSha !== expectedSha) {
        return {
          status: 'failed',
          info: getActivePronunciationDatasetInfo(),
          reason: 'Dataset checksum verification failed (SHA-256 mismatch).',
        };
      }

      // Decode & validate JSON schema + Surah/Ayah counts
      let parsed: unknown;
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        parsed = JSON.parse(text);
      } catch {
        return {
          status: 'failed',
          info: getActivePronunciationDatasetInfo(),
          reason: 'Downloaded dataset is not valid UTF-8 JSON.',
        };
      }

      const validation = validateBengaliPronunciationDataset(parsed);
      if (!validation.valid || !validation.normalized) {
        return {
          status: 'failed',
          info: getActivePronunciationDatasetInfo(),
          reason: validation.error || 'Downloaded dataset failed schema validation.',
        };
      }

      if (
        validation.surahCount !== manifest.surahCount ||
        validation.ayahCount !== manifest.ayahCount
      ) {
        return {
          status: 'failed',
          info: getActivePronunciationDatasetInfo(),
          reason: 'Downloaded dataset coverage does not match manifest metadata.',
        };
      }

      // Back up previous working remote dataset before activating the new revision
      if (currentRemote) {
        await offlineDb.savePrevRemotePronunciationDataset(currentRemote);
      }

      const record: StoredRemotePronunciationDataset = {
        revision: manifest.revision,
        version: manifest.version,
        sha256: computedSha,
        surahCount: validation.surahCount,
        ayahCount: validation.ayahCount,
        byteSize: validation.byteSize,
        sourceLabel: manifest.sourceLabel,
        notes: manifest.notes,
        publishedAt: manifest.publishedAt,
        activatedAt: new Date().toISOString(),
        data: validation.normalized,
      };

      const saved = await offlineDb.saveRemotePronunciationDataset(record);
      if (!saved) {
        return {
          status: 'failed',
          info: getActivePronunciationDatasetInfo(),
          reason: 'Unable to persist verified dataset in IndexedDB.',
        };
      }

      // Reload merged in-memory map cleanly
      cachedMap = null;
      loadPromise = null;
      await loadFullBengaliPronunciation();

      return {
        status: 'updated',
        info: getActivePronunciationDatasetInfo(),
      };
    } catch (err) {
      return {
        status: 'failed',
        info: getActivePronunciationDatasetInfo(),
        reason:
          err instanceof Error
            ? err.message
            : 'Unable to download remote pronunciation dataset.',
      };
    } finally {
      remoteSyncPromise = null;
    }
  })();

  return remoteSyncPromise;
}
