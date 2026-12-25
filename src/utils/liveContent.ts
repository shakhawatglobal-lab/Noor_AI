import { SURAHS_META } from '../data/surahs.ts';

export type BengaliPronunciationMap = Record<string, string[]>;

export const BUNDLED_PRONUNCIATION_VERSION = 'bundled-1.0.0';
export const BUNDLED_PRONUNCIATION_REVISION = 1;
export const BUNDLED_PRONUNCIATION_SURAH_COUNT = 114;
export const BUNDLED_PRONUNCIATION_AYAH_COUNT = 6236;
export const BUNDLED_PRONUNCIATION_BYTES = 1655150;
export const BUNDLED_PRONUNCIATION_SHA256 =
  '7d84ff0da5ed1964de13bddcc07fd175a232760fc9d7296bf3189af935a1be9c';

export const MAX_PRONUNCIATION_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB UTF-8 cap
export const PRONUNCIATION_CHUNK_MAX_CHARS = 250_000; // ~750 KB max UTF-8 (safe below D1 1 MB row limit for 3-byte Bengali text)

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SURAH_AYAH_COUNTS = new Map<number, number>(
  SURAHS_META.map((s) => [s.number, s.ayahCount])
);

export interface PronunciationValidationResult {
  valid: boolean;
  error?: string;
  normalized?: BengaliPronunciationMap;
  canonicalJson?: string;
  byteSize: number;
  surahCount: number;
  ayahCount: number;
  expectedAyahCount: number;
  missingSurahs: number[];
  partialSurahs: Array<{ surah: number; provided: number; expected: number }>;
}

/**
 * Computes lowercase hex SHA-256 using Web Crypto (works in Browser, Capacitor WebView,
 * Cloudflare Workers, and Node 20+).
 */
export async function sha256HexFromBytes(bytes: Uint8Array): Promise<string> {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const subtle = (
    globalThis as unknown as {
      crypto: { subtle: { digest(alg: string, data: ArrayBuffer): Promise<ArrayBuffer> } };
    }
  ).crypto.subtle;
  const digest = await subtle.digest('SHA-256', safeCopy.buffer);
  const out = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < out.length; i++) {
    hex += out[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function sha256HexFromString(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  return sha256HexFromBytes(encoded);
}

/**
 * Strict validator for Bengali Quran pronunciation JSON datasets.
 * Prevents prototype pollution, malformed entries, control characters, and
 * mismatched Surah/Ayah counts from ever entering D1 or IndexedDB.
 */
export function validateBengaliPronunciationDataset(
  raw: unknown
): PronunciationValidationResult {
  const expectedTotalAyahs = SURAHS_META.reduce((acc, s) => acc + s.ayahCount, 0);
  const baseFail = (error: string): PronunciationValidationResult => ({
    valid: false,
    error,
    byteSize: 0,
    surahCount: 0,
    ayahCount: 0,
    expectedAyahCount: expectedTotalAyahs,
    missingSurahs: [],
    partialSurahs: [],
  });

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return baseFail('Dataset root must be a JSON object keyed by Surah number ("1".."114").');
  }

  const rawEntries = Object.entries(raw as Record<string, unknown>);
  if (rawEntries.length === 0) {
    return baseFail('Dataset cannot be empty.');
  }

  const normalized: BengaliPronunciationMap = Object.create(null);
  const orderedKeys: number[] = [];
  const partialSurahs: Array<{ surah: number; provided: number; expected: number }> = [];
  let totalAyahs = 0;

  for (const [rawKey, value] of rawEntries) {
    if (FORBIDDEN_KEYS.has(rawKey)) {
      return baseFail(`Disallowed key "${rawKey}" detected in dataset.`);
    }
    if (!/^\d{1,3}$/.test(rawKey)) {
      return baseFail(`Invalid Surah key "${rawKey}". Keys must be integers "1" through "114".`);
    }
    const surahNum = Number(rawKey);
    const expectedCount = SURAH_AYAH_COUNTS.get(surahNum);
    if (!expectedCount) {
      return baseFail(`Surah number "${rawKey}" is out of valid range (1-114).`);
    }
    if (!Array.isArray(value)) {
      return baseFail(`Surah ${surahNum} value must be an array of Ayah pronunciation strings.`);
    }
    if (value.length > expectedCount) {
      return baseFail(
        `Surah ${surahNum} has ${value.length} entries, exceeding canonical Ayah count (${expectedCount}).`
      );
    }
    if (value.length === 0) {
      return baseFail(`Surah ${surahNum} cannot be an empty array.`);
    }

    const cleanedLines: string[] = [];
    for (let i = 0; i < value.length; i++) {
      const entry = value[i];
      if (typeof entry !== 'string') {
        return baseFail(`Surah ${surahNum}, Ayah ${i + 1} must be a string.`);
      }
      const cleaned = entry.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
      if (!cleaned) {
        return baseFail(`Surah ${surahNum}, Ayah ${i + 1} is empty.`);
      }
      if (cleaned.length > 4000) {
        return baseFail(`Surah ${surahNum}, Ayah ${i + 1} exceeds 4000 character limit.`);
      }
      cleanedLines.push(cleaned);
    }

    if (cleanedLines.length !== expectedCount) {
      partialSurahs.push({
        surah: surahNum,
        provided: cleanedLines.length,
        expected: expectedCount,
      });
    }

    normalized[String(surahNum)] = cleanedLines;
    orderedKeys.push(surahNum);
    totalAyahs += cleanedLines.length;
  }

  orderedKeys.sort((a, b) => a - b);

  // Build deterministic plain object ordered by Surah number 1..114
  const deterministic: BengaliPronunciationMap = {};
  const presentSet = new Set<number>();
  for (const k of orderedKeys) {
    deterministic[String(k)] = normalized[String(k)];
    presentSet.add(k);
  }

  const missingSurahs: number[] = [];
  for (let s = 1; s <= 114; s++) {
    if (!presentSet.has(s)) {
      missingSurahs.push(s);
    }
  }

  const canonicalJson = JSON.stringify(deterministic);
  const byteSize = new TextEncoder().encode(canonicalJson).byteLength;
  if (byteSize > MAX_PRONUNCIATION_UPLOAD_BYTES) {
    return baseFail(
      `Dataset size (${(byteSize / (1024 * 1024)).toFixed(2)} MB) exceeds the 4 MB limit.`
    );
  }

  return {
    valid: true,
    normalized: deterministic,
    canonicalJson,
    byteSize,
    surahCount: orderedKeys.length,
    ayahCount: totalAyahs,
    expectedAyahCount: expectedTotalAyahs,
    missingSurahs,
    partialSurahs,
  };
}

/**
 * Splits a canonical JSON string into safe D1 text chunks (< 350 KB chars each).
 * Uses code-unit safe slicing on JS strings; concatenating all chunks reproduces
 * the exact original UTF-8 JSON byte sequence and SHA-256 hash.
 */
export function splitDatasetIntoChunks(canonicalJson: string): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < canonicalJson.length; i += PRONUNCIATION_CHUNK_MAX_CHARS) {
    chunks.push(canonicalJson.slice(i, i + PRONUNCIATION_CHUNK_MAX_CHARS));
  }
  return chunks.length > 0 ? chunks : ['{}'];
}

export function normalizeSurahRevisionMap(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k) || !/^\d{1,3}$/.test(k)) continue;
    const surahNum = Number(k);
    if (surahNum < 1 || surahNum > 114) continue;
    const rev = Math.floor(Number(v));
    if (Number.isFinite(rev) && rev >= 1) {
      out[String(surahNum)] = rev;
    }
  }
  return out;
}

export function computeExpectedSurahRevision(
  surahNumber: number,
  quranGlobalRevision: number,
  surahRevisions?: Record<string, number>
): number {
  const specific = surahRevisions?.[String(surahNumber)];
  if (typeof specific === 'number' && Number.isFinite(specific) && specific >= 1) {
    return Math.max(1, Math.floor(specific));
  }
  return Math.max(1, Math.floor(quranGlobalRevision || 1));
}
