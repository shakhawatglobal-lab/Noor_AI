import { mergeWithVerifiedTasbihPresets } from '../data/tasbihPresets';
import { offlineDb } from '../services/offlineDb';
import {
  getAllPrintedQuranRecords,
  saveReaderProgress,
  togglePdfBookmark,
  type PrintedQuranRecord,
} from '../services/printedQuranStorage';
import type {
  BookmarkItem,
  BookmarkType,
  FavoriteItem,
  FavoriteType,
  LearningProgressState,
  PrayerLogDay,
  QuizAttempt,
  ReadingProgress,
  TasbihItem,
  TasbihSessionRecord,
  UserAccountSnapshot,
  UserPreferences,
} from '../types/noor';
import { normalizeLearningProgress } from './learningEngine';
import { mergeAnnouncementStates, normalizeAnnouncementStates } from './updateTracker';

export const GUEST_BACKUP_SCHEMA_VERSION = 1;
export const MAX_GUEST_BACKUP_BYTES = 5 * 1024 * 1024;

const TASBIH_PREFS_KEY = 'noor_tasbih_feedback_prefs_v1';
const TASBIH_DESIGN_KEY = 'noor_tasbih_design_mode_v1';
const ZAKAT_LOCAL_DRAFT_KEY = 'noor_zakat_local_draft_v1';

const ALLOWED_BOOKMARK_TYPES = new Set<BookmarkType>(['ayah', 'dua', 'hadith', 'ai_answer']);
const ALLOWED_FAVORITE_TYPES = new Set<FavoriteType>(['dua', 'hadith', 'ayah']);
const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface GuestBackupPrintedQuranMeta {
  lastPage: number;
  totalPages?: number;
  bookmarks: number[];
  lastOpenedAt?: string;
}

export interface GuestBackupLocalPrefs {
  tasbihFeedbackPrefs?: Record<string, boolean>;
  tasbihDesignMode?: 'classic' | '3d';
  zakatDraft?: Record<string, unknown>;
}

export interface QalbGuestBackupPayload {
  app: 'QALB';
  schemaVersion: typeof GUEST_BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  sourceOrigin: string;
  snapshot: Partial<UserAccountSnapshot>;
  tasbihSessions: TasbihSessionRecord[];
  localPrefs: GuestBackupLocalPrefs;
  printedQuranMeta: Record<string, GuestBackupPrintedQuranMeta>;
}

export interface GuestBackupSummary {
  bookmarksCount: number;
  favoritesCount: number;
  prayerDaysCount: number;
  tasbihItemsCount: number;
  tasbihLifetimeTotal: number;
  tasbihSessionsCount: number;
  quizAttemptsCount: number;
  completedLessonsCount: number;
  printedQuranEditionsCount: number;
  hasPreferences: boolean;
  hasReadingProgress: boolean;
  hasLocalPrefs: boolean;
  sourceOrigin: string;
  exportedAt: string;
}

export interface GuestBackupMergeStats {
  bookmarksTotal: number;
  bookmarksAdded: number;
  favoritesTotal: number;
  favoritesAdded: number;
  prayerDaysTotal: number;
  prayerDaysAdded: number;
  quizAttemptsTotal: number;
  quizAttemptsAdded: number;
  tasbihSessionsTotal: number;
  tasbihSessionsAdded: number;
  completedLessonsTotal: number;
  preferencesApplied: boolean;
  printedQuranUpdated: number;
  localPrefsApplied: boolean;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function safeString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.slice(0, maxLen);
}

function safeNonNegInt(value: unknown, maxVal = 10_000_000): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(maxVal, Math.floor(num));
}

function readLocalStorageJson<T>(key: string): T | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sanitizeBookmarks(raw: unknown): BookmarkItem[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, BookmarkItem>();
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = safeString(item.id, 180)?.trim();
    const type = item.type as BookmarkType;
    if (!id || !ALLOWED_BOOKMARK_TYPES.has(type)) continue;
    const entry: BookmarkItem = {
      id,
      type,
      title: safeString(item.title, 300) ?? '',
      subtitle: safeString(item.subtitle, 400) ?? '',
      arabic: safeString(item.arabic, 4000),
      translation: safeString(item.translation, 4000),
      reference: safeString(item.reference, 300),
      createdAt: safeString(item.createdAt, 64) ?? new Date().toISOString(),
    };
    const prev = deduped.get(id);
    if (!prev || entry.createdAt >= prev.createdAt) {
      deduped.set(id, entry);
    }
  }
  return Array.from(deduped.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 2000);
}

function sanitizeFavorites(raw: unknown): FavoriteItem[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, FavoriteItem>();
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = safeString(item.id, 180)?.trim();
    const itemId = safeString(item.itemId, 180)?.trim();
    const type = item.type as FavoriteType;
    if (!id || !itemId || !ALLOWED_FAVORITE_TYPES.has(type)) continue;
    const entry: FavoriteItem = {
      id,
      type,
      itemId,
      title: safeString(item.title, 300) ?? '',
      subtitle: safeString(item.subtitle, 400) ?? '',
      arabic: safeString(item.arabic, 4000),
      translation: safeString(item.translation, 4000),
      reference: safeString(item.reference, 300),
      createdAt: safeString(item.createdAt, 64) ?? new Date().toISOString(),
    };
    const prev = deduped.get(id);
    if (!prev || entry.createdAt >= prev.createdAt) {
      deduped.set(id, entry);
    }
  }
  return Array.from(deduped.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 2000);
}

function sanitizeReadingProgress(raw: unknown): ReadingProgress | undefined {
  if (!isPlainObject(raw)) return undefined;
  const surahNumber = Math.floor(Number(raw.surahNumber));
  const ayahNumber = Math.floor(Number(raw.ayahNumber));
  if (!Number.isFinite(surahNumber) || surahNumber < 1 || surahNumber > 114) return undefined;
  if (!Number.isFinite(ayahNumber) || ayahNumber < 1 || ayahNumber > 286) return undefined;
  return {
    surahNumber,
    ayahNumber,
    surahNameEnglish: safeString(raw.surahNameEnglish, 120) ?? '',
    surahNameArabic: safeString(raw.surahNameArabic, 120) ?? '',
    updatedAt: safeString(raw.updatedAt, 64) ?? new Date().toISOString(),
  };
}

function sanitizePrayerLogs(raw: unknown): Record<string, PrayerLogDay> {
  if (!isPlainObject(raw)) return {};
  const result: Record<string, PrayerLogDay> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key) || !DATE_KEY_RE.test(key) || !isPlainObject(val)) continue;
    result[key] = {
      dateKey: key,
      fajr: Boolean(val.fajr),
      dhuhr: Boolean(val.dhuhr),
      asr: Boolean(val.asr),
      maghrib: Boolean(val.maghrib),
      isha: Boolean(val.isha),
    };
  }
  return result;
}

function sanitizeTasbihItems(raw: unknown): TasbihItem[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, TasbihItem>();
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = safeString(item.id, 120)?.trim();
    const label = safeString(item.label, 200)?.trim();
    if (!id || !label) continue;
    deduped.set(id, {
      id,
      label,
      arabic: safeString(item.arabic, 600) ?? '',
      bengali: safeString(item.bengali, 400) ?? '',
      meaning: safeString(item.meaning, 600) ?? '',
      transliteration: safeString(item.transliteration, 400),
      source: safeString(item.source, 300),
      reference: safeString(item.reference, 300),
      recommendedCount:
        item.recommendedCount !== undefined ? safeNonNegInt(item.recommendedCount, 10000) : undefined,
      recommendedCountNote: safeString(item.recommendedCountNote, 300),
      isPreset: typeof item.isPreset === 'boolean' ? item.isPreset : undefined,
      count: safeNonNegInt(item.count),
      target: Math.max(1, safeNonNegInt(item.target, 100_000) || 33),
      totalLifetime: safeNonNegInt(item.totalLifetime, 100_000_000),
      sessionsCompleted:
        item.sessionsCompleted !== undefined ? safeNonNegInt(item.sessionsCompleted) : undefined,
      lastCompletedAt: safeString(item.lastCompletedAt, 64),
    });
  }
  return Array.from(deduped.values()).slice(0, 200);
}

function sanitizeQuizAttempts(raw: unknown): QuizAttempt[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, QuizAttempt>();
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = safeString(item.id, 140)?.trim();
    if (!id) continue;
    deduped.set(id, {
      id,
      category: safeString(item.category, 100) ?? 'quran',
      categoryId: safeString(item.categoryId, 60) as QuizAttempt['categoryId'],
      topicId: safeString(item.topicId, 100),
      topicTitle: safeString(item.topicTitle, 200),
      difficulty: safeString(item.difficulty, 40) ?? 'Beginner',
      score: safeNonNegInt(item.score, 1000),
      total: Math.max(1, safeNonNegInt(item.total, 1000) || 1),
      correctCount: item.correctCount !== undefined ? safeNonNegInt(item.correctCount, 1000) : undefined,
      incorrectCount:
        item.incorrectCount !== undefined ? safeNonNegInt(item.incorrectCount, 1000) : undefined,
      isAiGenerated: Boolean(item.isAiGenerated),
      createdAt: safeString(item.createdAt, 64) ?? new Date().toISOString(),
    });
  }
  return Array.from(deduped.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100);
}

function sanitizeTasbihSessions(raw: unknown): TasbihSessionRecord[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, TasbihSessionRecord>();
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = safeString(item.id, 140)?.trim();
    const dhikrId = safeString(item.dhikrId, 140)?.trim();
    if (!id || !dhikrId) continue;
    deduped.set(id, {
      id,
      dhikrId,
      label: safeString(item.label, 200) ?? '',
      arabic: safeString(item.arabic, 600) ?? '',
      count: safeNonNegInt(item.count, 100_000),
      target: Math.max(1, safeNonNegInt(item.target, 100_000) || 33),
      completedAt: safeString(item.completedAt, 64) ?? new Date().toISOString(),
    });
  }
  return Array.from(deduped.values())
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, 60);
}

function sanitizePreferencesFragment(raw: unknown): Partial<UserPreferences> | undefined {
  if (!isPlainObject(raw)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
    out[k] = v;
  }
  if (isPlainObject(out.location)) {
    const lat = Number(out.location.latitude);
    const lon = Number(out.location.longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      delete out.location;
    }
  } else {
    delete out.location;
  }
  return out as Partial<UserPreferences>;
}

function sanitizePrintedQuranMeta(raw: unknown): Record<string, GuestBackupPrintedQuranMeta> {
  if (!isPlainObject(raw)) return {};
  const result: Record<string, GuestBackupPrintedQuranMeta> = {};
  for (const [editionId, val] of Object.entries(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(editionId) || !/^[a-z0-9_-]{1,80}$/i.test(editionId)) continue;
    if (!isPlainObject(val)) continue;
    const lastPage = Math.max(1, safeNonNegInt(val.lastPage, 2000) || 1);
    const totalPages = val.totalPages !== undefined ? safeNonNegInt(val.totalPages, 2000) || undefined : undefined;
    const bookmarks = Array.isArray(val.bookmarks)
      ? Array.from(
          new Set(
            val.bookmarks
              .map((p) => Math.floor(Number(p)))
              .filter((p) => Number.isFinite(p) && p >= 1 && p <= 2000)
          )
        ).sort((a, b) => a - b)
      : [];
    result[editionId] = {
      lastPage,
      totalPages,
      bookmarks,
      lastOpenedAt: safeString(val.lastOpenedAt, 64),
    };
  }
  return result;
}

function sanitizeLocalPrefs(raw: unknown): GuestBackupLocalPrefs {
  if (!isPlainObject(raw)) return {};
  const out: GuestBackupLocalPrefs = {};
  if (isPlainObject(raw.tasbihFeedbackPrefs)) {
    const prefs: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(raw.tasbihFeedbackPrefs)) {
      if (FORBIDDEN_OBJECT_KEYS.has(k) || typeof v !== 'boolean') continue;
      prefs[k.slice(0, 60)] = v;
    }
    if (Object.keys(prefs).length > 0) out.tasbihFeedbackPrefs = prefs;
  }
  if (raw.tasbihDesignMode === 'classic' || raw.tasbihDesignMode === '3d') {
    out.tasbihDesignMode = raw.tasbihDesignMode;
  }
  if (isPlainObject(raw.zakatDraft)) {
    const draft: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw.zakatDraft)) {
      if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        draft[k.slice(0, 60)] = typeof v === 'string' ? v.slice(0, 120) : v;
      }
    }
    if (Object.keys(draft).length > 0) out.zakatDraft = draft;
  }
  return out;
}

export async function buildGuestBackupPayload(
  snapshot: UserAccountSnapshot
): Promise<QalbGuestBackupPayload> {
  const [tasbihSessions, printedRecords] = await Promise.all([
    offlineDb.getTasbihSessions().catch(() => [] as TasbihSessionRecord[]),
    getAllPrintedQuranRecords().catch(() => ({})),
  ]);

  const printedQuranMeta: Record<string, GuestBackupPrintedQuranMeta> = {};
  for (const [editionId, rec] of Object.entries(printedRecords)) {
    if (!rec) continue;
    if (rec.lastPage > 1 || (rec.bookmarks && rec.bookmarks.length > 0) || rec.lastOpenedAt) {
      printedQuranMeta[editionId] = {
        lastPage: rec.lastPage || 1,
        totalPages: rec.totalPages,
        bookmarks: Array.isArray(rec.bookmarks) ? [...rec.bookmarks] : [],
        lastOpenedAt: rec.lastOpenedAt,
      };
    }
  }

  const localPrefs: GuestBackupLocalPrefs = {};
  const feedbackPrefs = readLocalStorageJson<Record<string, boolean>>(TASBIH_PREFS_KEY);
  if (feedbackPrefs && isPlainObject(feedbackPrefs)) {
    localPrefs.tasbihFeedbackPrefs = feedbackPrefs;
  }
  try {
    const design = window.localStorage.getItem(TASBIH_DESIGN_KEY);
    if (design === 'classic' || design === '3d') {
      localPrefs.tasbihDesignMode = design;
    }
  } catch {
    // ignore storage restrictions
  }
  const zakatDraft = readLocalStorageJson<Record<string, unknown>>(ZAKAT_LOCAL_DRAFT_KEY);
  if (zakatDraft && isPlainObject(zakatDraft)) {
    localPrefs.zakatDraft = zakatDraft;
  }

  // Export strictly non-sensitive user data — never session tokens, cookies, or guest secrets
  return {
    app: 'QALB',
    schemaVersion: GUEST_BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    sourceOrigin: typeof window !== 'undefined' ? window.location.origin : '',
    snapshot: {
      preferences: snapshot.preferences,
      bookmarks: snapshot.bookmarks,
      favorites: snapshot.favorites,
      readingProgress: snapshot.readingProgress,
      prayerLogs: snapshot.prayerLogs,
      tasbih: snapshot.tasbih,
      quizAttempts: snapshot.quizAttempts,
      learningProgress: snapshot.learningProgress,
      announcementStates: snapshot.announcementStates,
    },
    tasbihSessions: sanitizeTasbihSessions(tasbihSessions),
    localPrefs: sanitizeLocalPrefs(localPrefs),
    printedQuranMeta,
  };
}

export function triggerGuestBackupDownload(payload: QalbGuestBackupPayload): string {
  const datePart = new Date().toISOString().slice(0, 10);
  const fileName = `qalb-backup-${datePart}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

export function summarizeGuestBackup(payload: QalbGuestBackupPayload): GuestBackupSummary {
  const snap = payload.snapshot ?? {};
  const tasbihItems = Array.isArray(snap.tasbih) ? snap.tasbih : [];
  const tasbihLifetimeTotal = tasbihItems.reduce(
    (sum, item) => sum + (Number(item?.totalLifetime) || 0),
    0
  );
  const learning = normalizeLearningProgress(snap.learningProgress);

  return {
    bookmarksCount: Array.isArray(snap.bookmarks) ? snap.bookmarks.length : 0,
    favoritesCount: Array.isArray(snap.favorites) ? snap.favorites.length : 0,
    prayerDaysCount: isPlainObject(snap.prayerLogs) ? Object.keys(snap.prayerLogs).length : 0,
    tasbihItemsCount: tasbihItems.length,
    tasbihLifetimeTotal,
    tasbihSessionsCount: payload.tasbihSessions.length,
    quizAttemptsCount: Array.isArray(snap.quizAttempts) ? snap.quizAttempts.length : 0,
    completedLessonsCount: learning.completedTopicIds.length,
    printedQuranEditionsCount: Object.keys(payload.printedQuranMeta).length,
    hasPreferences: Boolean(snap.preferences && Object.keys(snap.preferences).length > 0),
    hasReadingProgress: Boolean(snap.readingProgress),
    hasLocalPrefs: Object.keys(payload.localPrefs).length > 0,
    sourceOrigin: payload.sourceOrigin || 'unknown origin',
    exportedAt: payload.exportedAt,
  };
}

export function parseAndValidateGuestBackup(
  rawText: string
):
  | { ok: true; payload: QalbGuestBackupPayload; summary: GuestBackupSummary }
  | { ok: false; error: string } {
  if (!rawText || typeof rawText !== 'string') {
    return { ok: false, error: 'The selected backup file is empty.' };
  }
  if (rawText.length > MAX_GUEST_BACKUP_BYTES) {
    return { ok: false, error: 'Backup file exceeds the 5 MB safety limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please choose a valid QALB backup (.json).' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup format is invalid.' };
  }

  const appTag = typeof parsed.app === 'string' ? parsed.app.trim().toLowerCase() : '';
  const acceptedApp =
    appTag === 'qalb' || appTag === 'noor-ai' || appTag === 'noor ai' || appTag === '';
  if (!acceptedApp) {
    return { ok: false, error: 'This JSON file does not belong to QALB / Noor-AI.' };
  }

  if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== GUEST_BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(parsed.schemaVersion)}).`,
    };
  }

  // Accept either full wrapped payload (`parsed.snapshot`) or bare snapshot-shaped JSON
  const rawSnap = isPlainObject(parsed.snapshot) ? parsed.snapshot : parsed;
  const hasAnyRecognizedField =
    'preferences' in rawSnap ||
    'bookmarks' in rawSnap ||
    'favorites' in rawSnap ||
    'readingProgress' in rawSnap ||
    'prayerLogs' in rawSnap ||
    'tasbih' in rawSnap ||
    'quizAttempts' in rawSnap ||
    'learningProgress' in rawSnap ||
    'tasbihSessions' in parsed;

  if (!hasAnyRecognizedField) {
    return {
      ok: false,
      error: 'No recognizable QALB data fields were found in this backup file.',
    };
  }

  const sanitizedSnapshot: Partial<UserAccountSnapshot> = {
    preferences: sanitizePreferencesFragment(rawSnap.preferences) as UserPreferences | undefined,
    bookmarks: sanitizeBookmarks(rawSnap.bookmarks),
    favorites: sanitizeFavorites(rawSnap.favorites),
    readingProgress: sanitizeReadingProgress(rawSnap.readingProgress),
    prayerLogs: sanitizePrayerLogs(rawSnap.prayerLogs),
    tasbih: sanitizeTasbihItems(rawSnap.tasbih),
    quizAttempts: sanitizeQuizAttempts(rawSnap.quizAttempts),
    learningProgress: rawSnap.learningProgress
      ? normalizeLearningProgress(rawSnap.learningProgress as LearningProgressState)
      : undefined,
    announcementStates: rawSnap.announcementStates
      ? normalizeAnnouncementStates(rawSnap.announcementStates)
      : undefined,
  };

  const payload: QalbGuestBackupPayload = {
    app: 'QALB',
    schemaVersion: GUEST_BACKUP_SCHEMA_VERSION,
    exportedAt: safeString(parsed.exportedAt, 64) ?? new Date().toISOString(),
    sourceOrigin: safeString(parsed.sourceOrigin, 200) ?? '',
    snapshot: sanitizedSnapshot,
    tasbihSessions: sanitizeTasbihSessions(parsed.tasbihSessions),
    localPrefs: sanitizeLocalPrefs(parsed.localPrefs),
    printedQuranMeta: sanitizePrintedQuranMeta(parsed.printedQuranMeta),
  };

  return {
    ok: true,
    payload,
    summary: summarizeGuestBackup(payload),
  };
}

function mergeBookmarks(current: BookmarkItem[], incoming: BookmarkItem[]): {
  merged: BookmarkItem[];
  added: number;
} {
  const map = new Map<string, BookmarkItem>();
  for (const item of current) {
    if (item?.id) map.set(item.id, item);
  }
  let added = 0;
  for (const item of incoming) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      added++;
    } else if (String(item.createdAt || '') > String(prev.createdAt || '')) {
      map.set(item.id, item);
    }
  }
  return {
    merged: Array.from(map.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    ),
    added,
  };
}

function mergeFavorites(current: FavoriteItem[], incoming: FavoriteItem[]): {
  merged: FavoriteItem[];
  added: number;
} {
  const map = new Map<string, FavoriteItem>();
  for (const item of current) {
    if (item?.id) map.set(item.id, item);
  }
  let added = 0;
  for (const item of incoming) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      added++;
    } else if (String(item.createdAt || '') > String(prev.createdAt || '')) {
      map.set(item.id, item);
    }
  }
  return {
    merged: Array.from(map.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    ),
    added,
  };
}

function mergePrayerLogs(
  current: Record<string, PrayerLogDay>,
  incoming: Record<string, PrayerLogDay>
): { merged: Record<string, PrayerLogDay>; added: number } {
  const result: Record<string, PrayerLogDay> = { ...current };
  let added = 0;
  for (const [dateKey, incDay] of Object.entries(incoming)) {
    const existing = result[dateKey];
    if (!existing) {
      result[dateKey] = incDay;
      added++;
    } else {
      result[dateKey] = {
        dateKey,
        fajr: Boolean(existing.fajr || incDay.fajr),
        dhuhr: Boolean(existing.dhuhr || incDay.dhuhr),
        asr: Boolean(existing.asr || incDay.asr),
        maghrib: Boolean(existing.maghrib || incDay.maghrib),
        isha: Boolean(existing.isha || incDay.isha),
      };
    }
  }
  return { merged: result, added };
}

function mergeTasbihItems(current: TasbihItem[], incoming: TasbihItem[]): TasbihItem[] {
  const map = new Map<string, TasbihItem>();
  for (const item of current) {
    if (item?.id) map.set(item.id, item);
  }
  for (const inc of incoming) {
    if (!inc?.id) continue;
    const existing = map.get(inc.id);
    if (!existing) {
      map.set(inc.id, inc);
    } else {
      map.set(inc.id, {
        ...existing,
        count: Math.max(Number(existing.count) || 0, Number(inc.count) || 0),
        totalLifetime: Math.max(
          Number(existing.totalLifetime) || 0,
          Number(inc.totalLifetime) || 0
        ),
        sessionsCompleted: Math.max(
          Number(existing.sessionsCompleted) || 0,
          Number(inc.sessionsCompleted) || 0
        ),
        lastCompletedAt:
          String(inc.lastCompletedAt || '') > String(existing.lastCompletedAt || '')
            ? inc.lastCompletedAt
            : existing.lastCompletedAt,
      });
    }
  }
  return mergeWithVerifiedTasbihPresets(Array.from(map.values()));
}

function mergeQuizAttempts(current: QuizAttempt[], incoming: QuizAttempt[]): {
  merged: QuizAttempt[];
  added: number;
} {
  const map = new Map<string, QuizAttempt>();
  for (const item of current) {
    if (item?.id) map.set(item.id, item);
  }
  let added = 0;
  for (const item of incoming) {
    if (!item?.id) continue;
    if (!map.has(item.id)) {
      map.set(item.id, item);
      added++;
    }
  }
  return {
    merged: Array.from(map.values())
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, 100),
    added,
  };
}

function mergeLearningProgress(
  current: LearningProgressState,
  incoming?: LearningProgressState
): LearningProgressState {
  if (!incoming) return normalizeLearningProgress(current);
  const normCurr = normalizeLearningProgress(current);
  const normInc = normalizeLearningProgress(incoming);
  const completedSet = new Set([...normCurr.completedTopicIds, ...normInc.completedTopicIds]);
  const mergedTopics = { ...normCurr.topicProgress };

  for (const [topicId, rec] of Object.entries(normInc.topicProgress)) {
    const prev = mergedTopics[topicId];
    if (!prev) {
      mergedTopics[topicId] = rec;
    } else {
      const rank = (s: string) => (s === 'completed' ? 3 : s === 'in_progress' ? 2 : 1);
      mergedTopics[topicId] =
        rank(rec.status) > rank(prev.status)
          ? rec
          : rank(rec.status) < rank(prev.status)
            ? prev
            : String(rec.lastVisitedAt) >= String(prev.lastVisitedAt)
              ? rec
              : prev;
    }
  }

  return normalizeLearningProgress({
    completedTopicIds: Array.from(completedSet),
    topicProgress: mergedTopics,
    lastTopicId:
      String(normInc.updatedAt) > String(normCurr.updatedAt)
        ? normInc.lastTopicId ?? normCurr.lastTopicId
        : normCurr.lastTopicId ?? normInc.lastTopicId,
    updatedAt: new Date().toISOString(),
  });
}

export function mergeGuestBackupIntoSnapshot(
  current: UserAccountSnapshot,
  payload: QalbGuestBackupPayload,
  options: { applyPreferences: boolean }
): { mergedSnapshot: UserAccountSnapshot; partialStats: Omit<GuestBackupMergeStats, 'tasbihSessionsTotal' | 'tasbihSessionsAdded' | 'printedQuranUpdated' | 'localPrefsApplied'> } {
  const inc = payload.snapshot ?? {};
  const bm = mergeBookmarks(current.bookmarks ?? [], inc.bookmarks ?? []);
  const fav = mergeFavorites(current.favorites ?? [], inc.favorites ?? []);
  const pl = mergePrayerLogs(current.prayerLogs ?? {}, inc.prayerLogs ?? {});
  const qa = mergeQuizAttempts(current.quizAttempts ?? [], inc.quizAttempts ?? []);
  const learning = mergeLearningProgress(current.learningProgress, inc.learningProgress);
  const tasbih = mergeTasbihItems(current.tasbih ?? [], inc.tasbih ?? []);

  const readingProgress =
    inc.readingProgress &&
    String(inc.readingProgress.updatedAt || '') > String(current.readingProgress?.updatedAt || '')
      ? inc.readingProgress
      : current.readingProgress;

  const preferencesApplied = Boolean(options.applyPreferences && inc.preferences);
  const preferences: UserPreferences = preferencesApplied
    ? {
        ...current.preferences,
        ...inc.preferences,
        location: inc.preferences?.location ?? current.preferences.location,
        notifications: {
          ...current.preferences.notifications,
          ...(inc.preferences?.notifications ?? {}),
        },
      }
    : current.preferences;

  const mergedSnapshot: UserAccountSnapshot = {
    ...current,
    preferences,
    bookmarks: bm.merged,
    favorites: fav.merged,
    readingProgress,
    prayerLogs: pl.merged,
    tasbih,
    quizAttempts: qa.merged,
    learningProgress: learning,
    announcementStates: mergeAnnouncementStates(
      current.announcementStates,
      inc.announcementStates,
      'latest'
    ),
  };

  return {
    mergedSnapshot,
    partialStats: {
      bookmarksTotal: bm.merged.length,
      bookmarksAdded: bm.added,
      favoritesTotal: fav.merged.length,
      favoritesAdded: fav.added,
      prayerDaysTotal: Object.keys(pl.merged).length,
      prayerDaysAdded: pl.added,
      quizAttemptsTotal: qa.merged.length,
      quizAttemptsAdded: qa.added,
      completedLessonsTotal: learning.completedTopicIds.length,
      preferencesApplied,
    },
  };
}

export async function mergeAuxiliaryBackupData(
  payload: QalbGuestBackupPayload,
  options: { applyPreferences: boolean }
): Promise<{
  tasbihSessionsTotal: number;
  tasbihSessionsAdded: number;
  printedQuranUpdated: number;
  localPrefsApplied: boolean;
}> {
  // 1. Duplicate-safe Tasbih session history merge (IndexedDB)
  const existingSessions = await offlineDb.getTasbihSessions().catch(() => [] as TasbihSessionRecord[]);
  const existingIds = new Set(existingSessions.map((s) => s.id));
  let tasbihSessionsAdded = 0;
  for (const session of payload.tasbihSessions) {
    if (!session?.id || existingIds.has(session.id)) continue;
    await offlineDb.saveTasbihSession(session);
    existingIds.add(session.id);
    tasbihSessionsAdded++;
  }

  // 2. Safe local preference restore (only allowlisted keys; never deletes existing keys)
  let localPrefsApplied = false;
  if (options.applyPreferences && typeof window !== 'undefined' && window.localStorage) {
    try {
      if (payload.localPrefs.tasbihFeedbackPrefs) {
        const current = readLocalStorageJson<Record<string, boolean>>(TASBIH_PREFS_KEY) ?? {};
        window.localStorage.setItem(
          TASBIH_PREFS_KEY,
          JSON.stringify({ ...current, ...payload.localPrefs.tasbihFeedbackPrefs })
        );
        localPrefsApplied = true;
      }
      if (payload.localPrefs.tasbihDesignMode) {
        window.localStorage.setItem(TASBIH_DESIGN_KEY, payload.localPrefs.tasbihDesignMode);
        localPrefsApplied = true;
      }
      if (payload.localPrefs.zakatDraft && !window.localStorage.getItem(ZAKAT_LOCAL_DRAFT_KEY)) {
        window.localStorage.setItem(
          ZAKAT_LOCAL_DRAFT_KEY,
          JSON.stringify(payload.localPrefs.zakatDraft)
        );
        localPrefsApplied = true;
      }
    } catch {
      // ignore storage restrictions
    }
  }

  // 3. Non-destructive Printed Quran progress & bookmark merge (only updates editions already present locally)
  let printedQuranUpdated = 0;
  const existingEditions: Record<string, PrintedQuranRecord> =
    await getAllPrintedQuranRecords().catch(() => ({} as Record<string, PrintedQuranRecord>));
  for (const [editionId, meta] of Object.entries(payload.printedQuranMeta)) {
    const localRec = existingEditions[editionId];
    if (!localRec) continue;
    let touched = false;
    if (meta.lastPage > (localRec.lastPage || 1)) {
      await saveReaderProgress(editionId, meta.lastPage, meta.totalPages ?? localRec.totalPages);
      touched = true;
    }
    const existingBmSet = new Set(localRec.bookmarks ?? []);
    for (const page of meta.bookmarks) {
      if (!existingBmSet.has(page)) {
        await togglePdfBookmark(editionId, page);
        existingBmSet.add(page);
        touched = true;
      }
    }
    if (touched) printedQuranUpdated++;
  }

  return {
    tasbihSessionsTotal: existingIds.size,
    tasbihSessionsAdded,
    printedQuranUpdated,
    localPrefsApplied,
  };
}
