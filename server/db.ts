import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import {
  createDefaultAdhanSettings,
  normalizeAdhanSettings,
} from '../src/data/adhanCatalog.ts';
import {
  mergeWithVerifiedTasbihPresets,
  VERIFIED_TASBIH_PRESETS,
} from '../src/data/tasbihPresets.ts';
import {
  DEFAULT_DUA_REMINDERS,
  evaluateDueAndNextEvent,
  normalizeDuaReminders,
  normalizeScheduleSettings,
  PUSH_DUE_LOOKAHEAD_MS,
  type NotificationScheduleSettings,
} from './pushSchedule.ts';
import { resolveLocationTimezone } from './prayers.ts';
import {
  createDefaultLearningProgress,
  normalizeLearningProgress,
} from '../src/utils/learningEngine.ts';
import { normalizeAnnouncementStates } from '../src/utils/updateTracker.ts';
import {
  createDefaultAppRuntimeConfig,
  normalizeAppRuntimeConfig,
} from '../src/utils/appConfig.ts';
import {
  getPrimaryAdminEmail,
  isAdminEmail,
  isAdminPasscodeConfigured,
} from './auth.ts';
import type {
  AdminBootstrapStatus,
  AIChatMessage,
  AIConversation,
  AppRuntimeConfig,
  AuthUser,
  BookmarkItem,
  CalculationMethodId,
  FavoriteItem,
  LearningProgressState,
  MadhabId,
  PrayerLogDay,
  QuizAttempt,
  ReadingProgress,
  TasbihItem,
  UserAccountSnapshot,
  UserLocation,
  UserPreferences,
} from '../src/types/noor.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'noor.db');
const db = new DatabaseSync(DB_PATH);
let dbClosed = false;

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = FULL;
  PRAGMA busy_timeout = 5000;
  PRAGMA wal_autocheckpoint = 100;
  PRAGMA foreign_keys = ON;
`);

function runInTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // preserve original error
    }
    throw err;
  }
}

export function checkDatabaseIntegrity(): { ok: boolean; details: string[] } {
  try {
    const rows = db.prepare('PRAGMA quick_check').all() as Array<{ quick_check?: string }>;
    const details = rows
      .map((r) => String(r.quick_check ?? '').trim())
      .filter(Boolean);
    const ok = details.length === 1 && details[0].toLowerCase() === 'ok';
    return { ok, details };
  } catch (err) {
    return {
      ok: false,
      details: [err instanceof Error ? err.message : 'SQLite quick_check failed'],
    };
  }
}

export function checkpointDatabase(mode: 'PASSIVE' | 'TRUNCATE' = 'PASSIVE'): void {
  if (dbClosed) return;
  try {
    db.exec(`PRAGMA wal_checkpoint(${mode});`);
  } catch (err) {
    console.error(`[SQLite] wal_checkpoint(${mode}) warning:`, err);
  }
}

export function closeDatabase(): void {
  if (dbClosed) return;
  dbClosed = true;
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch (err) {
    console.error('[SQLite] Shutdown wal_checkpoint(TRUNCATE) warning:', err);
  }
  try {
    db.close();
  } catch (err) {
    console.error('[SQLite] Close warning:', err);
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS user_preferences (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bookmarks (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS favorites (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reading_progress (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS prayer_logs (
    date_key TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasbih_items (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_conversations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL DEFAULT 'conv-default',
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_usage_logs (
    id TEXT PRIMARY KEY,
    endpoint TEXT NOT NULL,
    intent TEXT NOT NULL,
    language TEXT NOT NULL,
    prompt_tokens INTEGER NOT NULL DEFAULT 0,
    response_tokens INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    retrieved_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS learning_progress (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT,
    password_salt TEXT,
    auth_provider TEXT NOT NULL DEFAULT 'email',
    google_sub TEXT UNIQUE,
    avatar_url TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_data (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id TEXT PRIMARY KEY,
    owner_scope TEXT NOT NULL,
    endpoint TEXT UNIQUE NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    location_json TEXT NOT NULL,
    calculation_method TEXT NOT NULL DEFAULT 'Karachi',
    madhab TEXT NOT NULL DEFAULT 'Hanafi',
    settings_json TEXT NOT NULL,
    user_agent TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    next_due_at_ms INTEGER NOT NULL DEFAULT 0,
    failure_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    last_sent_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_push_subs_owner
    ON push_subscriptions(owner_scope, enabled);

  CREATE INDEX IF NOT EXISTS idx_push_subs_due
    ON push_subscriptions(enabled, next_due_at_ms);

  CREATE TABLE IF NOT EXISTS push_delivery_log (
    dedupe_key TEXT PRIMARY KEY,
    owner_scope TEXT NOT NULL,
    subscription_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    item_key TEXT NOT NULL,
    local_date TEXT NOT NULL,
    sent_at_ms INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_push_log_sent_at
    ON push_delivery_log(sent_at_ms);

  CREATE INDEX IF NOT EXISTS idx_push_log_sub_sent
    ON push_delivery_log(subscription_id, sent_at_ms);

  CREATE TABLE IF NOT EXISTS app_config (
    id TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    override_revision INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS app_media (
    key TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    data_base64 TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

// Seamless migration: ensure conversation_id column exists on pre-Phase-3 chat_messages tables
try {
  const cols = db.prepare('PRAGMA table_info(chat_messages)').all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'conversation_id')) {
    db.exec("ALTER TABLE chat_messages ADD COLUMN conversation_id TEXT NOT NULL DEFAULT 'conv-default'");
  }
} catch {
  // ignore if already present
}

// Seamless migration: ensure sort_order exists on tasbih_items so item order is preserved across saves
try {
  const cols = db.prepare('PRAGMA table_info(tasbih_items)').all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'sort_order')) {
    db.exec('ALTER TABLE tasbih_items ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
  }
} catch {
  // ignore if already present
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: 'en',
  theme: 'light',
  appTheme: 'premium-3d',
  appThemeIsCustom: false,
  location: {
    city: 'Dhaka',
    country: 'Bangladesh',
    latitude: 23.8103,
    longitude: 90.4125,
    timezone: 'Asia/Dhaka',
    source: 'preset',
  },
  calculationMethod: 'Karachi',
  madhab: 'Hanafi',
  notifications: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
    islamicEvents: true,
    browserEnabled: false,
    prePrayerReminderEnabled: true,
    exactPrayerTimeEnabled: true,
    duaReminders: {
      morning: { ...DEFAULT_DUA_REMINDERS.morning },
      evening: { ...DEFAULT_DUA_REMINDERS.evening },
      night: { ...DEFAULT_DUA_REMINDERS.night },
    },
    adhanAudio: 'chime',
  },
  adhanSettings: createDefaultAdhanSettings(),
  quranShowArabic: true,
  quranShowBengali: true,
  quranShowEnglish: false,
  quranShowBengaliTranslit: true,
  quranShowEnglishTranslit: false,
  quranArabicSize: 'lg',
  quranBengaliSize: 'md',
  quranEnglishSize: 'md',
  quranTranslitSize: 'md',
  quranLayout: 'comfortable',
  quranReadingMode: 'verse',
  mushafTranslationMode: 'bn',
  hijriAdjustment: 0,
};

export const DEFAULT_TASBIH: TasbihItem[] = VERIFIED_TASBIH_PRESETS.map((item) => ({
  ...item,
}));

export const DEFAULT_PROGRESS: ReadingProgress = {
  surahNumber: 1,
  ayahNumber: 1,
  surahNameEnglish: 'Al-Fatihah',
  surahNameArabic: 'الفاتحة',
  updatedAt: new Date().toISOString(),
};

export function getPreferences(): UserPreferences {
  const row = db
    .prepare('SELECT payload FROM user_preferences WHERE id = ?')
    .get('default') as { payload: string } | undefined;
  if (!row) return DEFAULT_PREFERENCES;
  try {
    const parsed = JSON.parse(row.payload) as Partial<UserPreferences>;
    const notifications: UserPreferences['notifications'] = {
      ...DEFAULT_PREFERENCES.notifications,
      ...(parsed.notifications ?? {}),
      prePrayerReminderEnabled:
        typeof parsed.notifications?.prePrayerReminderEnabled === 'boolean'
          ? parsed.notifications.prePrayerReminderEnabled
          : true,
      exactPrayerTimeEnabled:
        typeof parsed.notifications?.exactPrayerTimeEnabled === 'boolean'
          ? parsed.notifications.exactPrayerTimeEnabled
          : true,
      duaReminders: normalizeDuaReminders(parsed.notifications?.duaReminders),
    };
    const base: UserPreferences = {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      appTheme:
        parsed.appTheme === 'classic'
          ? 'classic'
          : parsed.appTheme === 'premium-3d'
            ? 'premium-3d'
            : DEFAULT_PREFERENCES.appTheme,
      appThemeIsCustom:
        typeof parsed.appThemeIsCustom === 'boolean'
          ? parsed.appThemeIsCustom
          : parsed.appTheme === 'classic' || parsed.appTheme === 'premium-3d',
      location: {
        ...DEFAULT_PREFERENCES.location,
        ...(parsed.location ?? {}),
      },
      notifications,
      adhanSettings: normalizeAdhanSettings(parsed.adhanSettings, notifications),
    };
    // One-time migration for Phase 1 stored rows that predated Phase 2 multi-layer defaults
    if (parsed.quranShowArabic === undefined) {
      return {
        ...base,
        quranShowArabic: true,
        quranShowBengali: true,
        quranShowEnglish: false,
        quranShowBengaliTranslit:
          typeof parsed.quranShowBengaliTranslit === 'boolean'
            ? parsed.quranShowBengaliTranslit
            : true,
        quranShowEnglishTranslit: false,
      };
    }
    return base;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): UserPreferences {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_preferences (id, payload, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
  ).run('default', JSON.stringify(prefs), now);
  return prefs;
}

export function getBookmarks(): BookmarkItem[] {
  const rows = db
    .prepare('SELECT payload FROM bookmarks ORDER BY created_at DESC')
    .all() as { payload: string }[];
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload) as BookmarkItem;
      } catch {
        return null;
      }
    })
    .filter((item): item is BookmarkItem => item !== null);
}

export function upsertBookmark(item: BookmarkItem): BookmarkItem[] {
  db.prepare(
    `INSERT INTO bookmarks (id, type, payload, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`
  ).run(item.id, item.type, JSON.stringify(item), item.createdAt);
  return getBookmarks();
}

export function deleteBookmark(id: string): BookmarkItem[] {
  db.prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
  return getBookmarks();
}

export function getFavorites(): FavoriteItem[] {
  const rows = db
    .prepare('SELECT payload FROM favorites ORDER BY created_at DESC')
    .all() as { payload: string }[];
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload) as FavoriteItem;
      } catch {
        return null;
      }
    })
    .filter((item): item is FavoriteItem => item !== null);
}

export function upsertFavorite(item: FavoriteItem): FavoriteItem[] {
  db.prepare(
    `INSERT INTO favorites (id, type, payload, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`
  ).run(item.id, item.type, JSON.stringify(item), item.createdAt);
  return getFavorites();
}

export function deleteFavorite(id: string): FavoriteItem[] {
  db.prepare('DELETE FROM favorites WHERE id = ?').run(id);
  return getFavorites();
}

export function getReadingProgress(): ReadingProgress {
  const row = db
    .prepare('SELECT payload FROM reading_progress WHERE id = ?')
    .get('default') as { payload: string } | undefined;
  if (!row) return DEFAULT_PROGRESS;
  try {
    return JSON.parse(row.payload) as ReadingProgress;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveReadingProgress(progress: ReadingProgress): ReadingProgress {
  db.prepare(
    `INSERT INTO reading_progress (id, payload, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
  ).run('default', JSON.stringify(progress), progress.updatedAt);
  return progress;
}

export function getPrayerLogs(): Record<string, PrayerLogDay> {
  const rows = db
    .prepare('SELECT date_key, payload FROM prayer_logs ORDER BY date_key DESC LIMIT 60')
    .all() as { date_key: string; payload: string }[];
  const result: Record<string, PrayerLogDay> = {};
  for (const r of rows) {
    try {
      result[r.date_key] = JSON.parse(r.payload) as PrayerLogDay;
    } catch {
      // skip invalid row
    }
  }
  return result;
}

export function savePrayerLogDay(day: PrayerLogDay): Record<string, PrayerLogDay> {
  db.prepare(
    `INSERT INTO prayer_logs (date_key, payload, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(date_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
  ).run(day.dateKey, JSON.stringify(day), new Date().toISOString());
  return getPrayerLogs();
}

export function getTasbihItems(): TasbihItem[] {
  const rows = db
    .prepare('SELECT payload FROM tasbih_items ORDER BY sort_order ASC, updated_at ASC')
    .all() as { payload: string }[];
  if (rows.length === 0) {
    return DEFAULT_TASBIH;
  }
  const parsed = rows
    .map((r) => {
      try {
        return JSON.parse(r.payload) as TasbihItem;
      } catch {
        return null;
      }
    })
    .filter((x): x is TasbihItem => x !== null);
  return mergeWithVerifiedTasbihPresets(parsed);
}

export function saveTasbihItems(items: TasbihItem[]): TasbihItem[] {
  const now = new Date().toISOString();
  return runInTransaction(() => {
    const upsertStmt = db.prepare(
      `INSERT INTO tasbih_items (id, payload, updated_at, sort_order) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at, sort_order = excluded.sort_order`
    );
    const seenIds = new Set<string>();
    items.forEach((item, idx) => {
      if (seenIds.has(item.id)) {
        throw new Error(`Duplicate tasbih item id: ${item.id}`);
      }
      seenIds.add(item.id);
      upsertStmt.run(item.id, JSON.stringify(item), now, idx);
    });
    if (items.length === 0) {
      db.exec('DELETE FROM tasbih_items');
    } else {
      const placeholders = items.map(() => '?').join(', ');
      db.prepare(`DELETE FROM tasbih_items WHERE id NOT IN (${placeholders})`).run(
        ...items.map((item) => item.id)
      );
    }
    return items;
  });
}

export function listConversations(): AIConversation[] {
  const rows = db
    .prepare('SELECT id, title, created_at, updated_at FROM chat_conversations ORDER BY updated_at DESC LIMIT 40')
    .all() as Array<{ id: string; title: string; created_at: string; updated_at: string }>;
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function ensureConversation(conversationId: string, title = 'New Islamic Inquiry'): AIConversation {
  const existing = db
    .prepare('SELECT id, title, created_at, updated_at FROM chat_conversations WHERE id = ?')
    .get(conversationId) as { id: string; title: string; created_at: string; updated_at: string } | undefined;

  if (existing) {
    return {
      id: existing.id,
      title: existing.title,
      createdAt: existing.created_at,
      updatedAt: existing.updated_at,
    };
  }

  const now = new Date().toISOString();
  const safeTitle = title.trim().slice(0, 60) || 'New Islamic Inquiry';
  db.prepare(
    'INSERT INTO chat_conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)'
  ).run(conversationId, safeTitle, now, now);

  return {
    id: conversationId,
    title: safeTitle,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateConversationTitleIfDefault(conversationId: string, question: string): void {
  const row = db
    .prepare('SELECT title FROM chat_conversations WHERE id = ?')
    .get(conversationId) as { title: string } | undefined;
  if (
    row &&
    (row.title === 'New Islamic Inquiry' ||
      row.title === 'Noor AI Conversation' ||
      row.title === 'QALB Conversation')
  ) {
    const clean = question.trim().replace(/\s+/g, ' ').slice(0, 52);
    const nextTitle = clean.length < question.trim().length ? `${clean}...` : clean;
    db.prepare('UPDATE chat_conversations SET title = ?, updated_at = ? WHERE id = ?').run(
      nextTitle,
      new Date().toISOString(),
      conversationId
    );
  } else {
    db.prepare('UPDATE chat_conversations SET updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      conversationId
    );
  }
}

export function deleteConversation(conversationId: string): AIConversation[] {
  return runInTransaction(() => {
    db.prepare('DELETE FROM chat_messages WHERE conversation_id = ?').run(conversationId);
    db.prepare('DELETE FROM chat_conversations WHERE id = ?').run(conversationId);
    return listConversations();
  });
}

export function getChatMessages(conversationId = 'conv-default'): AIChatMessage[] {
  const rows = db
    .prepare(
      'SELECT payload FROM chat_messages WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 100'
    )
    .all(conversationId) as { payload: string }[];
  return rows
    .reverse()
    .map((r) => {
      try {
        return JSON.parse(r.payload) as AIChatMessage;
      } catch {
        return null;
      }
    })
    .filter((x): x is AIChatMessage => x !== null);
}

export function appendChatMessages(
  messages: AIChatMessage[],
  conversationId = 'conv-default'
): AIChatMessage[] {
  ensureConversation(conversationId);
  return runInTransaction(() => {
    const stmt = db.prepare(
      `INSERT INTO chat_messages (id, conversation_id, payload, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`
    );
    for (const msg of messages) {
      stmt.run(msg.id, conversationId, JSON.stringify({ ...msg, conversationId }), msg.createdAt);
    }
    return getChatMessages(conversationId);
  });
}

export function clearChatMessages(conversationId = 'conv-default'): AIChatMessage[] {
  db.prepare('DELETE FROM chat_messages WHERE conversation_id = ?').run(conversationId);
  return [];
}

export function logAiUsage(entry: {
  endpoint: string;
  intent: string;
  language: string;
  promptTokens: number;
  responseTokens: number;
  latencyMs: number;
  retrievedCount: number;
}): void {
  db.prepare(
    `INSERT INTO ai_usage_logs (id, endpoint, intent, language, prompt_tokens, response_tokens, latency_ms, retrieved_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `usage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    entry.endpoint,
    entry.intent,
    entry.language,
    entry.promptTokens,
    entry.responseTokens,
    entry.latencyMs,
    entry.retrievedCount,
    new Date().toISOString()
  );
}

export function getQuizAttempts(): QuizAttempt[] {
  const rows = db
    .prepare('SELECT payload FROM quiz_attempts ORDER BY created_at DESC LIMIT 100')
    .all() as { payload: string }[];
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload) as QuizAttempt;
      } catch {
        return null;
      }
    })
    .filter((x): x is QuizAttempt => x !== null);
}

export function saveQuizAttempt(attempt: QuizAttempt): QuizAttempt[] {
  db.prepare(
    `INSERT INTO quiz_attempts (id, payload, created_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`
  ).run(attempt.id, JSON.stringify(attempt), attempt.createdAt);
  return getQuizAttempts();
}

export function getLearningProgress(): LearningProgressState {
  const row = db
    .prepare('SELECT payload FROM learning_progress WHERE id = ?')
    .get('default') as { payload: string } | undefined;
  if (!row) return createDefaultLearningProgress();
  try {
    return normalizeLearningProgress(
      JSON.parse(row.payload) as Partial<LearningProgressState>
    );
  } catch {
    return createDefaultLearningProgress();
  }
}

export function saveLearningProgress(
  progress: LearningProgressState
): LearningProgressState {
  const normalized = normalizeLearningProgress(progress);
  db.prepare(
    `INSERT INTO learning_progress (id, payload, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
  ).run('default', JSON.stringify(normalized), normalized.updatedAt);
  return normalized;
}

export interface StoredUserRow {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  passwordSalt: string | null;
  authProvider: 'email' | 'google';
  googleSub: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapUserRow(row: {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  password_salt: string | null;
  auth_provider: string;
  google_sub: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}): StoredUserRow {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.password_hash,
    passwordSalt: row.password_salt,
    authProvider: row.auth_provider === 'google' ? 'google' : 'email',
    googleSub: row.google_sub,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicAuthUser(row: StoredUserRow): AuthUser {
  const admin = isAdminEmail(row.email);
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    authProvider: row.authProvider,
    avatarUrl: row.avatarUrl ?? undefined,
    hasPassword: Boolean(row.passwordHash && row.passwordSalt),
    role: admin ? 'admin' : 'user',
    isAdmin: admin,
    createdAt: row.createdAt,
  };
}

export function getUserByEmail(email: string): StoredUserRow | null {
  const row = db
    .prepare(
      `SELECT id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at
       FROM users WHERE email = ?`
    )
    .get(email.toLowerCase().trim()) as
    | {
        id: string;
        email: string;
        name: string;
        password_hash: string | null;
        password_salt: string | null;
        auth_provider: string;
        google_sub: string | null;
        avatar_url: string | null;
        created_at: string;
        updated_at: string;
      }
    | undefined;
  return row ? mapUserRow(row) : null;
}

export function getUserById(id: string): StoredUserRow | null {
  const row = db
    .prepare(
      `SELECT id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at
       FROM users WHERE id = ?`
    )
    .get(id) as
    | {
        id: string;
        email: string;
        name: string;
        password_hash: string | null;
        password_salt: string | null;
        auth_provider: string;
        google_sub: string | null;
        avatar_url: string | null;
        created_at: string;
        updated_at: string;
      }
    | undefined;
  return row ? mapUserRow(row) : null;
}

export function createEmailUser(params: {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  passwordSalt: string;
}): AuthUser {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'email', NULL, NULL, ?, ?)`
  ).run(
    params.id,
    params.email.toLowerCase().trim(),
    params.name.trim(),
    params.passwordHash,
    params.passwordSalt,
    now,
    now
  );
  const created = getUserById(params.id);
  if (!created) {
    throw new Error('Failed to create user account.');
  }
  return toPublicAuthUser(created);
}

export function upsertGoogleUser(params: {
  id: string;
  email: string;
  name: string;
  googleSub: string;
  avatarUrl?: string;
}): AuthUser {
  const now = new Date().toISOString();
  const normalizedEmail = params.email.toLowerCase().trim();

  const existingBySub = db
    .prepare('SELECT id FROM users WHERE google_sub = ?')
    .get(params.googleSub) as { id: string } | undefined;

  if (existingBySub) {
    const current = getUserById(existingBySub.id);
    const snap = getUserDataSnapshot(existingBySub.id);
    const profilePref = snap?.snapshot?.preferences?.profile;
    const keepCustomName = Boolean(profilePref?.customized && current?.name?.trim());
    const keepCustomOrRemovedAvatar = Boolean(
      profilePref?.avatarRemoved ||
        (current?.avatarUrl && current.avatarUrl.startsWith('data:image/'))
    );
    const nextName = keepCustomName && current ? current.name : params.name.trim();
    const nextAvatar = keepCustomOrRemovedAvatar
      ? (current?.avatarUrl ?? null)
      : (params.avatarUrl ?? null);

    db.prepare(
      `UPDATE users SET email = ?, name = ?, avatar_url = ?, updated_at = ? WHERE id = ?`
    ).run(normalizedEmail, nextName, nextAvatar, now, existingBySub.id);
    const updated = getUserById(existingBySub.id)!;
    return toPublicAuthUser(updated);
  }

  const existingByEmail = getUserByEmail(normalizedEmail);
  if (existingByEmail) {
    const snap = getUserDataSnapshot(existingByEmail.id);
    const profilePref = snap?.snapshot?.preferences?.profile;
    const keepCustomName = Boolean(profilePref?.customized && existingByEmail.name.trim());
    const keepCustomOrRemovedAvatar = Boolean(
      profilePref?.avatarRemoved ||
        (existingByEmail.avatarUrl && existingByEmail.avatarUrl.startsWith('data:image/'))
    );
    const nextName = keepCustomName ? existingByEmail.name : params.name.trim();
    const nextAvatar = keepCustomOrRemovedAvatar
      ? (existingByEmail.avatarUrl ?? null)
      : (params.avatarUrl ?? existingByEmail.avatarUrl ?? null);

    db.prepare(
      `UPDATE users SET google_sub = ?, avatar_url = ?, name = ?, updated_at = ? WHERE id = ?`
    ).run(params.googleSub, nextAvatar, nextName, now, existingByEmail.id);
    const updated = getUserById(existingByEmail.id)!;
    return toPublicAuthUser(updated);
  }

  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
     VALUES (?, ?, ?, NULL, NULL, 'google', ?, ?, ?, ?)`
  ).run(
    params.id,
    normalizedEmail,
    params.name.trim(),
    params.googleSub,
    params.avatarUrl ?? null,
    now,
    now
  );
  return toPublicAuthUser(getUserById(params.id)!);
}

export function updateUserProfile(
  userId: string,
  params: { name: string; avatarUrl?: string | null }
): AuthUser {
  const now = new Date().toISOString();
  if (params.avatarUrl !== undefined) {
    db.prepare(
      `UPDATE users SET name = ?, avatar_url = ?, updated_at = ? WHERE id = ?`
    ).run(params.name.trim(), params.avatarUrl, now, userId);
  } else {
    db.prepare(
      `UPDATE users SET name = ?, updated_at = ? WHERE id = ?`
    ).run(params.name.trim(), now, userId);
  }
  const updated = getUserById(userId);
  if (!updated) {
    throw new Error('Account record not found.');
  }
  return toPublicAuthUser(updated);
}

export function updateUserPassword(
  userId: string,
  passwordHash: string,
  passwordSalt: string
): void {
  db.prepare(
    `UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?`
  ).run(passwordHash, passwordSalt, new Date().toISOString(), userId);
}

export function createUserSession(
  userId: string,
  tokenHash: string,
  ttlDays = 30
): string {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    `INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(token_hash) DO UPDATE SET user_id = excluded.user_id, expires_at = excluded.expires_at`
  ).run(tokenHash, userId, now.toISOString(), expiresAt);
  return expiresAt;
}

export function getUserBySessionTokenHash(tokenHash: string): AuthUser | null {
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.password_hash, u.password_salt, u.auth_provider, u.google_sub, u.avatar_url, u.created_at, u.updated_at, s.expires_at
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: string;
        email: string;
        name: string;
        password_hash: string | null;
        password_salt: string | null;
        auth_provider: string;
        google_sub: string | null;
        avatar_url: string | null;
        created_at: string;
        updated_at: string;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return toPublicAuthUser(mapUserRow(row));
}

export function deleteUserSession(tokenHash: string): void {
  db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(tokenHash);
}

export function getUserDataSnapshot(userId: string): {
  snapshot: UserAccountSnapshot;
  updatedAt: string;
} | null {
  const row = db
    .prepare('SELECT payload_json, updated_at FROM user_data WHERE user_id = ?')
    .get(userId) as { payload_json: string; updated_at: string } | undefined;
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.payload_json) as UserAccountSnapshot;
    const notifications: UserPreferences['notifications'] = {
      ...DEFAULT_PREFERENCES.notifications,
      ...(parsed.preferences?.notifications ?? {}),
      prePrayerReminderEnabled:
        typeof parsed.preferences?.notifications?.prePrayerReminderEnabled === 'boolean'
          ? parsed.preferences.notifications.prePrayerReminderEnabled
          : true,
      exactPrayerTimeEnabled:
        typeof parsed.preferences?.notifications?.exactPrayerTimeEnabled === 'boolean'
          ? parsed.preferences.notifications.exactPrayerTimeEnabled
          : true,
      duaReminders: normalizeDuaReminders(parsed.preferences?.notifications?.duaReminders),
    };
    const snapshot: UserAccountSnapshot = {
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(parsed.preferences ?? {}),
        location: {
          ...DEFAULT_PREFERENCES.location,
          ...(parsed.preferences?.location ?? {}),
        },
        notifications,
        adhanSettings: normalizeAdhanSettings(
          parsed.preferences?.adhanSettings,
          notifications
        ),
        appTheme:
          parsed.preferences?.appTheme === 'classic'
            ? 'classic'
            : parsed.preferences?.appTheme === 'premium-3d'
              ? 'premium-3d'
              : DEFAULT_PREFERENCES.appTheme,
        appThemeIsCustom:
          typeof parsed.preferences?.appThemeIsCustom === 'boolean'
            ? parsed.preferences.appThemeIsCustom
            : parsed.preferences?.appTheme === 'classic' ||
              parsed.preferences?.appTheme === 'premium-3d',
      },
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      readingProgress: parsed.readingProgress ?? DEFAULT_PROGRESS,
      prayerLogs: parsed.prayerLogs && typeof parsed.prayerLogs === 'object' ? parsed.prayerLogs : {},
      tasbih: mergeWithVerifiedTasbihPresets(
        Array.isArray(parsed.tasbih) ? parsed.tasbih : DEFAULT_TASBIH
      ),
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      learningProgress: normalizeLearningProgress(parsed.learningProgress),
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : undefined,
      announcementStates: normalizeAnnouncementStates(parsed.announcementStates),
    };
    return { snapshot, updatedAt: row.updated_at };
  } catch {
    return null;
  }
}

export function saveUserDataSnapshot(
  userId: string,
  snapshot: UserAccountSnapshot
): { snapshot: UserAccountSnapshot; updatedAt: string } {
  const now = new Date().toISOString();
  const notifications: UserPreferences['notifications'] = {
    ...DEFAULT_PREFERENCES.notifications,
    ...(snapshot.preferences?.notifications ?? {}),
    prePrayerReminderEnabled:
      typeof snapshot.preferences?.notifications?.prePrayerReminderEnabled === 'boolean'
        ? snapshot.preferences.notifications.prePrayerReminderEnabled
        : true,
    exactPrayerTimeEnabled:
      typeof snapshot.preferences?.notifications?.exactPrayerTimeEnabled === 'boolean'
        ? snapshot.preferences.notifications.exactPrayerTimeEnabled
        : true,
    duaReminders: normalizeDuaReminders(snapshot.preferences?.notifications?.duaReminders),
  };
  const normalized: UserAccountSnapshot = {
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...(snapshot.preferences ?? {}),
      notifications,
      adhanSettings: normalizeAdhanSettings(
        snapshot.preferences?.adhanSettings,
        notifications
      ),
      appTheme:
        snapshot.preferences?.appTheme === 'classic'
          ? 'classic'
          : snapshot.preferences?.appTheme === 'premium-3d'
            ? 'premium-3d'
            : DEFAULT_PREFERENCES.appTheme,
      appThemeIsCustom:
        typeof snapshot.preferences?.appThemeIsCustom === 'boolean'
          ? snapshot.preferences.appThemeIsCustom
          : snapshot.preferences?.appTheme === 'classic' ||
            snapshot.preferences?.appTheme === 'premium-3d',
    },
    bookmarks: Array.isArray(snapshot.bookmarks) ? snapshot.bookmarks.slice(0, 500) : [],
    favorites: Array.isArray(snapshot.favorites) ? snapshot.favorites.slice(0, 500) : [],
    readingProgress: snapshot.readingProgress ?? DEFAULT_PROGRESS,
    prayerLogs:
      snapshot.prayerLogs && typeof snapshot.prayerLogs === 'object'
        ? snapshot.prayerLogs
        : {},
    tasbih: mergeWithVerifiedTasbihPresets(
      Array.isArray(snapshot.tasbih) ? snapshot.tasbih : DEFAULT_TASBIH
    ),
    quizAttempts: Array.isArray(snapshot.quizAttempts)
      ? snapshot.quizAttempts.slice(0, 150)
      : [],
    learningProgress: normalizeLearningProgress(snapshot.learningProgress),
    conversations: Array.isArray(snapshot.conversations)
      ? snapshot.conversations.slice(0, 40)
      : undefined,
    announcementStates: normalizeAnnouncementStates(snapshot.announcementStates),
  };

  db.prepare(
    `INSERT INTO user_data (user_id, payload_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
  ).run(userId, JSON.stringify(normalized), now);

  return { snapshot: normalized, updatedAt: now };
}

// =====================================================================
// Web Push Subscriptions & Deduplicated Delivery Log (SQLite parity)
// =====================================================================
export interface NodeStoredPushSubscription {
  id: string;
  ownerScope: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string;
  location: UserLocation;
  calculationMethod: CalculationMethodId;
  madhab: MadhabId;
  settings: NotificationScheduleSettings;
  userAgent: string;
  enabled: boolean;
  nextDueAtMs: number;
  failureCount: number;
  lastError: string | null;
  lastSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface RawNodePushRow {
  id: string;
  owner_scope: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string;
  location_json: string;
  calculation_method: string;
  madhab: string;
  settings_json: string;
  user_agent: string | null;
  enabled: number;
  next_due_at_ms: number;
  failure_count: number;
  last_error: string | null;
  last_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

function hydrateNodePushRow(row: RawNodePushRow): NodeStoredPushSubscription {
  let location: UserLocation = { ...DEFAULT_PREFERENCES.location };
  try {
    const parsed = JSON.parse(row.location_json) as UserLocation;
    if (parsed && Number.isFinite(Number(parsed.latitude)) && Number.isFinite(Number(parsed.longitude))) {
      location = {
        ...parsed,
        timezone: resolveLocationTimezone({ ...parsed, timezone: parsed.timezone || row.timezone }),
      };
    }
  } catch {
    // default
  }

  let settings = normalizeScheduleSettings(null);
  try {
    settings = normalizeScheduleSettings(JSON.parse(row.settings_json) as NotificationScheduleSettings);
  } catch {
    // default
  }

  return {
    id: row.id,
    ownerScope: row.owner_scope,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    timezone: resolveLocationTimezone(location),
    location,
    calculationMethod: (row.calculation_method || 'Karachi') as CalculationMethodId,
    madhab: row.madhab === 'Shafi' ? 'Shafi' : 'Hanafi',
    settings,
    userAgent: row.user_agent || '',
    enabled: Number(row.enabled) === 1,
    nextDueAtMs: Number(row.next_due_at_ms) || 0,
    failureCount: Number(row.failure_count) || 0,
    lastError: row.last_error ?? null,
    lastSentAt: row.last_sent_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getNodeRecentDedupeKeys(subscriptionId: string, nowMs: number): Set<string> {
  const cutoff = nowMs - 48 * 60 * 60 * 1000;
  const rows = db
    .prepare('SELECT dedupe_key FROM push_delivery_log WHERE subscription_id = ? AND sent_at_ms >= ?')
    .all(subscriptionId, cutoff) as Array<{ dedupe_key: string }>;
  const prefix = `${subscriptionId}:`;
  const set = new Set<string>();
  for (const r of rows) {
    set.add(r.dedupe_key.startsWith(prefix) ? r.dedupe_key.slice(prefix.length) : r.dedupe_key);
  }
  return set;
}

export function upsertNodePushSubscription(params: {
  ownerScope: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  location: UserLocation;
  calculationMethod: CalculationMethodId;
  madhab: MadhabId;
  settings: NotificationScheduleSettings;
  userAgent?: string;
  nowMs?: number;
}): NodeStoredPushSubscription {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const timezone = resolveLocationTimezone(params.location);
  const normalizedLocation: UserLocation = { ...params.location, timezone };
  const normalizedSettings = normalizeScheduleSettings(params.settings);

  const existing = db
    .prepare('SELECT * FROM push_subscriptions WHERE endpoint = ?')
    .get(params.endpoint) as RawNodePushRow | undefined;

  const subId = existing?.id || `push-${nowMs}-${Math.random().toString(36).slice(2, 10)}`;
  const sentKeys = existing ? getNodeRecentDedupeKeys(subId, nowMs) : new Set<string>();

  const evalRes = evaluateDueAndNextEvent({
    nowMs,
    location: normalizedLocation,
    method: params.calculationMethod,
    madhab: params.madhab,
    settings: normalizedSettings,
    sentDedupeKeys: sentKeys,
  });

  const nextDueAtMs = normalizedSettings.enabled
    ? evalRes.dueEvents.find((e) => e.targetMs >= nowMs)?.targetMs ?? evalRes.nextDueAtMs
    : 0;

  db.prepare(
    `INSERT INTO push_subscriptions (
      id, owner_scope, endpoint, p256dh, auth, timezone, location_json,
      calculation_method, madhab, settings_json, user_agent, enabled,
      next_due_at_ms, failure_count, last_error, last_sent_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      owner_scope = excluded.owner_scope,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      timezone = excluded.timezone,
      location_json = excluded.location_json,
      calculation_method = excluded.calculation_method,
      madhab = excluded.madhab,
      settings_json = excluded.settings_json,
      user_agent = excluded.user_agent,
      enabled = excluded.enabled,
      next_due_at_ms = excluded.next_due_at_ms,
      failure_count = 0,
      last_error = NULL,
      updated_at = excluded.updated_at`
  ).run(
    subId,
    params.ownerScope,
    params.endpoint,
    params.p256dh,
    params.auth,
    timezone,
    JSON.stringify(normalizedLocation),
    params.calculationMethod,
    params.madhab,
    JSON.stringify(normalizedSettings),
    (params.userAgent || '').slice(0, 260),
    normalizedSettings.enabled ? 1 : 0,
    nextDueAtMs,
    existing?.last_sent_at ?? null,
    existing?.created_at ?? nowIso,
    nowIso
  );

  const saved = db
    .prepare('SELECT * FROM push_subscriptions WHERE id = ?')
    .get(subId) as unknown as RawNodePushRow;
  return hydrateNodePushRow(saved);
}

export function listNodePushSubscriptionsForOwner(
  ownerScope: string
): NodeStoredPushSubscription[] {
  const rows = db
    .prepare('SELECT * FROM push_subscriptions WHERE owner_scope = ? ORDER BY updated_at DESC')
    .all(ownerScope) as unknown as RawNodePushRow[];
  return rows.map(hydrateNodePushRow);
}

export function syncNodePushSubscriptionsScheduleForOwner(
  ownerScope: string,
  params: {
    location: UserLocation;
    calculationMethod: CalculationMethodId;
    madhab: MadhabId;
    settings: NotificationScheduleSettings;
    nowMs?: number;
  }
): number {
  const subs = listNodePushSubscriptionsForOwner(ownerScope);
  if (subs.length === 0) return 0;

  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const timezone = resolveLocationTimezone(params.location);
  const normalizedLocation: UserLocation = { ...params.location, timezone };
  const normalizedSettings = normalizeScheduleSettings(params.settings);

  for (const sub of subs) {
    const sentKeys = getNodeRecentDedupeKeys(sub.id, nowMs);
    const evalRes = evaluateDueAndNextEvent({
      nowMs,
      location: normalizedLocation,
      method: params.calculationMethod,
      madhab: params.madhab,
      settings: normalizedSettings,
      sentDedupeKeys: sentKeys,
    });
    const nextDueAtMs = normalizedSettings.enabled
      ? evalRes.dueEvents.find((e) => e.targetMs >= nowMs)?.targetMs ?? evalRes.nextDueAtMs
      : 0;

    db.prepare(
      `UPDATE push_subscriptions
       SET timezone = ?, location_json = ?, calculation_method = ?, madhab = ?,
           settings_json = ?, enabled = ?, next_due_at_ms = ?, updated_at = ?
       WHERE id = ? AND owner_scope = ?`
    ).run(
      timezone,
      JSON.stringify(normalizedLocation),
      params.calculationMethod,
      params.madhab,
      JSON.stringify(normalizedSettings),
      normalizedSettings.enabled ? 1 : 0,
      nextDueAtMs,
      nowIso,
      sub.id,
      ownerScope
    );
  }

  return subs.length;
}

export function removeNodePushSubscription(
  ownerScope: string,
  endpoint?: string | null
): number {
  if (endpoint && endpoint.trim()) {
    const res = db
      .prepare('DELETE FROM push_subscriptions WHERE owner_scope = ? AND endpoint = ?')
      .run(ownerScope, endpoint.trim());
    return Number(res.changes ?? 0);
  }
  const res = db
    .prepare('DELETE FROM push_subscriptions WHERE owner_scope = ?')
    .run(ownerScope);
  return Number(res.changes ?? 0);
}

export function deleteNodePushSubscriptionById(id: string): void {
  db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(id);
}

export function markNodePushSent(id: string, sentIso: string, nextDueAtMs?: number): void {
  if (typeof nextDueAtMs === 'number') {
    db.prepare(
      'UPDATE push_subscriptions SET failure_count = 0, last_error = NULL, last_sent_at = ?, next_due_at_ms = ?, updated_at = ? WHERE id = ?'
    ).run(sentIso, nextDueAtMs, sentIso, id);
    return;
  }
  db.prepare(
    'UPDATE push_subscriptions SET failure_count = 0, last_error = NULL, last_sent_at = ?, updated_at = ? WHERE id = ?'
  ).run(sentIso, sentIso, id);
}

export function recordNodePushFailure(id: string, errMsg: string, updatedIso: string, nextDueAtMs?: number): void {
  if (typeof nextDueAtMs === 'number') {
    db.prepare(
      'UPDATE push_subscriptions SET failure_count = failure_count + 1, last_error = ?, next_due_at_ms = ?, updated_at = ? WHERE id = ?'
    ).run(errMsg, nextDueAtMs, updatedIso, id);
    return;
  }
  db.prepare(
    'UPDATE push_subscriptions SET failure_count = failure_count + 1, last_error = ?, updated_at = ? WHERE id = ?'
  ).run(errMsg, updatedIso, id);
}

export function getDueNodePushSubscriptions(nowMs: number): NodeStoredPushSubscription[] {
  const rows = db
    .prepare(
      `SELECT * FROM push_subscriptions
       WHERE enabled = 1 AND next_due_at_ms > 0 AND next_due_at_ms <= ?
       ORDER BY next_due_at_ms ASC LIMIT 25`
    )
    .all(nowMs + PUSH_DUE_LOOKAHEAD_MS) as unknown as RawNodePushRow[];
  return rows.map(hydrateNodePushRow);
}

export function claimNodePushDeliveryLog(params: {
  dedupeKey: string;
  ownerScope: string;
  subscriptionId: string;
  eventType: string;
  itemKey: string;
  localDate: string;
  sentAtMs: number;
  createdAt: string;
}): boolean {
  const res = db
    .prepare(
      `INSERT OR IGNORE INTO push_delivery_log (
        dedupe_key, owner_scope, subscription_id, event_type, item_key, local_date, sent_at_ms, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.dedupeKey,
      params.ownerScope,
      params.subscriptionId,
      params.eventType,
      params.itemKey,
      params.localDate,
      params.sentAtMs,
      params.createdAt
    );
  return Number(res.changes ?? 0) === 1;
}

export function releaseNodePushDeliveryLog(dedupeKey: string): void {
  db.prepare('DELETE FROM push_delivery_log WHERE dedupe_key = ?').run(dedupeKey);
}

export function pruneOldNodePushDeliveryLogs(nowMs: number): void {
  const cutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
  db.prepare('DELETE FROM push_delivery_log WHERE sent_at_ms < ?').run(cutoff);
}

// =====================================================================
// Admin Control Panel, Bootstrap Claim & Runtime App Configuration
// =====================================================================
export function ensureEnvAdminUserRecord(email: string): StoredUserRow {
  const normalized = email.toLowerCase().trim();
  const existing = getUserByEmail(normalized);
  if (existing) {
    return existing;
  }
  const now = new Date().toISOString();
  const id = `usr-admin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
     VALUES (?, ?, ?, NULL, NULL, 'email', NULL, NULL, ?, ?)`
  ).run(id, normalized, 'QALB Administrator', now, now);
  const created = getUserById(id);
  if (!created) {
    throw new Error('Unable to initialize admin record.');
  }
  return created;
}

export function getAdminBootstrapStatus(): AdminBootstrapStatus {
  const primaryEmail = getPrimaryAdminEmail();
  const envPasscodeConfigured = isAdminPasscodeConfigured();
  const existing = getUserByEmail(primaryEmail);
  const hasSavedPassword = Boolean(existing?.passwordHash && existing?.passwordSalt);
  return {
    adminEmailConfigured: Boolean(primaryEmail),
    envPasscodeConfigured,
    canClaimInitialPassword: !envPasscodeConfigured && !hasSavedPassword,
  };
}

export function claimInitialAdminPassword(params: {
  email: string;
  name?: string;
  passwordHash: string;
  passwordSalt: string;
}): AuthUser {
  const normalized = params.email.toLowerCase().trim();
  if (!isAdminEmail(normalized)) {
    throw new Error('Only the authorized administrator email may complete initial setup.');
  }
  if (isAdminPasscodeConfigured()) {
    throw new Error('Administrator passcode is managed by server environment configuration.');
  }

  return runInTransaction(() => {
    const existing = getUserByEmail(normalized);
    const now = new Date().toISOString();
    if (existing) {
      if (existing.passwordHash && existing.passwordSalt) {
        throw new Error('Administrator password has already been claimed. Please sign in normally.');
      }
      const nextName =
        params.name && params.name.trim().length >= 2
          ? params.name.trim().slice(0, 60)
          : existing.name || 'QALB Administrator';
      db.prepare(
        `UPDATE users SET name = ?, password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?`
      ).run(nextName, params.passwordHash, params.passwordSalt, now, existing.id);
      return toPublicAuthUser(getUserById(existing.id)!);
    }

    const id = `usr-admin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const displayName =
      params.name && params.name.trim().length >= 2
        ? params.name.trim().slice(0, 60)
        : 'QALB Administrator';
    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'email', NULL, NULL, ?, ?)`
    ).run(id, normalized, displayName, params.passwordHash, params.passwordSalt, now, now);
    return toPublicAuthUser(getUserById(id)!);
  });
}

export function getAppRuntimeConfig(): AppRuntimeConfig {
  const row = db
    .prepare('SELECT payload_json, override_revision, updated_at, updated_by FROM app_config WHERE id = ?')
    .get('active') as
    | {
        payload_json: string;
        override_revision: number;
        updated_at: string;
        updated_by: string | null;
      }
    | undefined;
  if (!row) {
    return createDefaultAppRuntimeConfig();
  }
  try {
    const parsed = JSON.parse(row.payload_json) as Partial<AppRuntimeConfig>;
    return normalizeAppRuntimeConfig({
      ...parsed,
      overrideRevision: Number(row.override_revision) || parsed.overrideRevision || 1,
      updatedAt: row.updated_at || parsed.updatedAt,
      updatedBy: row.updated_by ?? parsed.updatedBy,
    });
  } catch {
    return createDefaultAppRuntimeConfig();
  }
}

export function saveAppRuntimeConfig(nextConfig: unknown, updatedBy: string): AppRuntimeConfig {
  return runInTransaction(() => {
    const existingRow = db
      .prepare('SELECT payload_json, override_revision FROM app_config WHERE id = ?')
      .get('active') as { payload_json: string; override_revision: number } | undefined;

    let existingParsed: Partial<AppRuntimeConfig> = {};
    if (existingRow?.payload_json) {
      try {
        const parsed = JSON.parse(existingRow.payload_json) as Partial<AppRuntimeConfig>;
        if (parsed && typeof parsed === 'object') {
          existingParsed = parsed;
        }
      } catch {
        // ignore corrupted historical payload
      }
    }

    const incomingObj =
      typeof nextConfig === 'object' && nextConfig ? (nextConfig as Partial<AppRuntimeConfig>) : {};
    const prevRevision = existingRow ? Number(existingRow.override_revision) || 1 : 1;
    const nextRevision = prevRevision + 1;
    const now = new Date().toISOString();
    const normalized = normalizeAppRuntimeConfig({
      ...existingParsed,
      ...incomingObj,
      branding: {
        ...(existingParsed.branding ?? {}),
        ...(incomingObj.branding ?? {}),
      },
      themes: {
        ...(existingParsed.themes ?? {}),
        ...(incomingObj.themes ?? {}),
        enabledThemes: {
          ...(existingParsed.themes?.enabledThemes ?? {}),
          ...(incomingObj.themes?.enabledThemes ?? {}),
        },
      },
      features: {
        ...(existingParsed.features ?? {}),
        ...(incomingObj.features ?? {}),
      },
      tools: {
        ...(existingParsed.tools ?? {}),
        ...(incomingObj.tools ?? {}),
      },
      tasbih: {
        ...(existingParsed.tasbih ?? {}),
        ...(incomingObj.tasbih ?? {}),
        enabledModes: {
          ...(existingParsed.tasbih?.enabledModes ?? {}),
          ...(incomingObj.tasbih?.enabledModes ?? {}),
        },
      },
      operations: {
        ...(existingParsed.operations ?? {}),
        ...(incomingObj.operations ?? {}),
      },
      defaultAdhanId:
        incomingObj.defaultAdhanId !== undefined
          ? incomingObj.defaultAdhanId
          : existingParsed.defaultAdhanId,
      ramadan:
        incomingObj.ramadan !== undefined
          ? incomingObj.ramadan
          : existingParsed.ramadan,
      overrideRevision: nextRevision,
      updatedAt: now,
      updatedBy,
    });
    db.prepare(
      `INSERT INTO app_config (id, payload_json, override_revision, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         payload_json = excluded.payload_json,
         override_revision = excluded.override_revision,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`
    ).run('active', JSON.stringify(normalized), nextRevision, now, updatedBy);
    return normalized;
  });
}

export function resetAppRuntimeConfig(updatedBy: string): AppRuntimeConfig {
  return runInTransaction(() => {
    const existingRow = db
      .prepare('SELECT override_revision FROM app_config WHERE id = ?')
      .get('active') as { override_revision: number } | undefined;
    const nextRevision = (existingRow ? Number(existingRow.override_revision) || 1 : 1) + 1;
    const now = new Date().toISOString();
    const defaults = createDefaultAppRuntimeConfig();
    const resetConfig: AppRuntimeConfig = {
      ...defaults,
      overrideRevision: nextRevision,
      updatedAt: now,
      updatedBy,
    };
    db.prepare('DELETE FROM app_media WHERE key = ?').run('brand_logo');
    db.prepare(
      `INSERT INTO app_config (id, payload_json, override_revision, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         payload_json = excluded.payload_json,
         override_revision = excluded.override_revision,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`
    ).run('active', JSON.stringify(resetConfig), nextRevision, now, updatedBy);
    return resetConfig;
  });
}

export function saveBrandLogoMedia(mimeType: string, dataBase64: string): { updatedAt: string } {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO app_media (key, mime_type, data_base64, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       mime_type = excluded.mime_type,
       data_base64 = excluded.data_base64,
       updated_at = excluded.updated_at`
  ).run('brand_logo', mimeType, dataBase64, now);
  return { updatedAt: now };
}

export function getBrandLogoMedia(): {
  mimeType: string;
  dataBase64: string;
  updatedAt: string;
} | null {
  const row = db
    .prepare('SELECT mime_type, data_base64, updated_at FROM app_media WHERE key = ?')
    .get('brand_logo') as
    | { mime_type: string; data_base64: string; updated_at: string }
    | undefined;
  if (!row) return null;
  return {
    mimeType: row.mime_type,
    dataBase64: row.data_base64,
    updatedAt: row.updated_at,
  };
}

export function deleteBrandLogoMedia(): void {
  db.prepare('DELETE FROM app_media WHERE key = ?').run('brand_logo');
}

// =====================================================================
// Smart Live Content Update System (SQLite mirror of Cloudflare D1)
// =====================================================================
import type {
  AdminLiveContentStatus,
  AppContentVersionsConfig,
  LiveContentManifest,
  PronunciationDatasetManifest,
  PronunciationDatasetRevisionSummary,
} from '../src/types/noor.ts';
import {
  BUNDLED_PRONUNCIATION_AYAH_COUNT,
  BUNDLED_PRONUNCIATION_BYTES,
  BUNDLED_PRONUNCIATION_REVISION,
  BUNDLED_PRONUNCIATION_SHA256,
  BUNDLED_PRONUNCIATION_SURAH_COUNT,
  BUNDLED_PRONUNCIATION_VERSION,
  normalizeSurahRevisionMap,
  sha256HexFromString,
  splitDatasetIntoChunks,
  validateBengaliPronunciationDataset,
} from '../src/utils/liveContent.ts';

let liveContentTablesReady = false;

function ensureLiveContentTables(): void {
  if (liveContentTablesReady) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS live_content_state (
      id TEXT PRIMARY KEY,
      quran_revision INTEGER NOT NULL DEFAULT 1,
      quran_surah_revisions_json TEXT NOT NULL DEFAULT '{}',
      active_pronunciation_revision INTEGER,
      previous_pronunciation_revision INTEGER,
      updated_at TEXT NOT NULL,
      updated_by TEXT
    );
    CREATE TABLE IF NOT EXISTS pronunciation_datasets (
      revision INTEGER PRIMARY KEY,
      dataset_version TEXT NOT NULL,
      surah_count INTEGER NOT NULL,
      ayah_count INTEGER NOT NULL,
      byte_size INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      chunk_count INTEGER NOT NULL,
      source_label TEXT,
      notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL,
      published_by TEXT
    );
    CREATE TABLE IF NOT EXISTS pronunciation_dataset_chunks (
      revision INTEGER NOT NULL,
      chunk_index INTEGER NOT NULL,
      chunk_data TEXT NOT NULL,
      PRIMARY KEY (revision, chunk_index)
    );
  `);
  liveContentTablesReady = true;
}

interface SqliteLiveContentStateRow {
  quran_revision: number;
  quran_surah_revisions_json: string;
  active_pronunciation_revision: number | null;
  previous_pronunciation_revision: number | null;
  updated_at: string;
  updated_by: string | null;
}

interface SqlitePronunciationDatasetRow {
  revision: number;
  dataset_version: string;
  surah_count: number;
  ayah_count: number;
  byte_size: number;
  sha256: string;
  chunk_count: number;
  source_label: string | null;
  notes: string | null;
  is_active: number;
  published_at: string;
  published_by: string | null;
}

function sqliteDefaultBundledManifest(): PronunciationDatasetManifest {
  return {
    hasRemoteDataset: false,
    version: BUNDLED_PRONUNCIATION_VERSION,
    revision: BUNDLED_PRONUNCIATION_REVISION,
    surahCount: BUNDLED_PRONUNCIATION_SURAH_COUNT,
    ayahCount: BUNDLED_PRONUNCIATION_AYAH_COUNT,
    byteSize: BUNDLED_PRONUNCIATION_BYTES,
    sha256: BUNDLED_PRONUNCIATION_SHA256,
    sourceLabel: 'Bundled Verified Bengali Pronunciation Dataset (APK/PWA)',
    notes: 'Baseline dataset included directly inside the app package.',
    publishedAt: '2026-01-01T00:00:00.000Z',
  };
}

function sqliteRowToManifest(row: SqlitePronunciationDatasetRow): PronunciationDatasetManifest {
  return {
    hasRemoteDataset: true,
    version: row.dataset_version,
    revision: Number(row.revision),
    surahCount: Number(row.surah_count),
    ayahCount: Number(row.ayah_count),
    byteSize: Number(row.byte_size),
    sha256: row.sha256,
    sourceLabel: row.source_label ?? undefined,
    notes: row.notes ?? undefined,
    publishedAt: row.published_at,
    downloadUrl: `/api/content/pronunciation?revision=${Number(row.revision)}`,
  };
}

function sqliteRowToSummary(row: SqlitePronunciationDatasetRow): PronunciationDatasetRevisionSummary {
  return {
    revision: Number(row.revision),
    version: row.dataset_version,
    surahCount: Number(row.surah_count),
    ayahCount: Number(row.ayah_count),
    byteSize: Number(row.byte_size),
    sha256: row.sha256,
    chunkCount: Number(row.chunk_count),
    sourceLabel: row.source_label ?? undefined,
    notes: row.notes ?? undefined,
    isActive: Boolean(row.is_active),
    publishedAt: row.published_at,
    publishedBy: row.published_by ?? undefined,
  };
}

function sqliteCleanText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

export function getLiveContentManifest(): LiveContentManifest {
  ensureLiveContentTables();
  const state = db
    .prepare(
      `SELECT quran_revision, quran_surah_revisions_json, active_pronunciation_revision,
              previous_pronunciation_revision, updated_at, updated_by
       FROM live_content_state WHERE id = ?`
    )
    .get('active') as SqliteLiveContentStateRow | undefined;

  if (!state) {
    return {
      quranRevision: 1,
      quranSurahRevisions: {},
      updatedAt: '2026-01-01T00:00:00.000Z',
      pronunciation: sqliteDefaultBundledManifest(),
    };
  }

  let surahRevs: Record<string, number> = {};
  try {
    surahRevs = normalizeSurahRevisionMap(JSON.parse(state.quran_surah_revisions_json));
  } catch {
    surahRevs = {};
  }

  let pronunciation = sqliteDefaultBundledManifest();
  if (
    typeof state.active_pronunciation_revision === 'number' &&
    state.active_pronunciation_revision > 0
  ) {
    const dsRow = db
      .prepare(
        `SELECT revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
                chunk_count, source_label, notes, is_active, published_at, published_by
         FROM pronunciation_datasets WHERE revision = ?`
      )
      .get(state.active_pronunciation_revision) as SqlitePronunciationDatasetRow | undefined;
    if (dsRow) {
      pronunciation = sqliteRowToManifest(dsRow);
    }
  }

  return {
    quranRevision: Math.max(1, Number(state.quran_revision) || 1),
    quranSurahRevisions: surahRevs,
    updatedAt: state.updated_at || '2026-01-01T00:00:00.000Z',
    pronunciation,
  };
}

export function manifestToAppContentVersionsLocal(
  manifest: LiveContentManifest
): AppContentVersionsConfig {
  return {
    quranRevision: manifest.quranRevision,
    quranSurahRevisions: manifest.quranSurahRevisions,
    pronunciationVersion: manifest.pronunciation.version,
    pronunciationRevision: manifest.pronunciation.revision,
    pronunciationHasRemote: manifest.pronunciation.hasRemoteDataset,
    pronunciationSha256: manifest.pronunciation.sha256,
  };
}

export function getAdminLiveContentStatus(): AdminLiveContentStatus {
  ensureLiveContentTables();
  const manifest = getLiveContentManifest();
  const state = db
    .prepare('SELECT previous_pronunciation_revision FROM live_content_state WHERE id = ?')
    .get('active') as { previous_pronunciation_revision: number | null } | undefined;

  const rows = db
    .prepare(
      `SELECT revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
              chunk_count, source_label, notes, is_active, published_at, published_by
       FROM pronunciation_datasets ORDER BY revision DESC LIMIT 12`
    )
    .all() as unknown as SqlitePronunciationDatasetRow[];

  return {
    manifest,
    previousPronunciationRevision: state?.previous_pronunciation_revision ?? null,
    history: rows.map(sqliteRowToSummary),
    clientDownloadTrackingAvailable: false,
    storageBackend: 'sqlite-chunked',
  };
}

export function bumpQuranContentRevision(options: {
  surahNumbers?: number[];
  updatedBy: string;
}): LiveContentManifest {
  ensureLiveContentTables();
  return runInTransaction(() => {
    const state = db
      .prepare(
        `SELECT quran_revision, quran_surah_revisions_json, active_pronunciation_revision,
                previous_pronunciation_revision
         FROM live_content_state WHERE id = ?`
      )
      .get('active') as SqliteLiveContentStateRow | undefined;

    const now = new Date().toISOString();
    let nextGlobalRev = Math.max(1, Number(state?.quran_revision) || 1);
    let surahRevs: Record<string, number> = {};
    if (state?.quran_surah_revisions_json) {
      try {
        surahRevs = normalizeSurahRevisionMap(JSON.parse(state.quran_surah_revisions_json));
      } catch {
        surahRevs = {};
      }
    }

    const validSurahs = Array.isArray(options.surahNumbers)
      ? Array.from(
          new Set(
            options.surahNumbers
              .map((n) => Math.floor(Number(n)))
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114)
          )
        ).sort((a, b) => a - b)
      : [];

    if (validSurahs.length === 0) {
      nextGlobalRev += 1;
      for (const k of Object.keys(surahRevs)) {
        if (surahRevs[k] < nextGlobalRev) surahRevs[k] = nextGlobalRev;
      }
    } else {
      for (const sNum of validSurahs) {
        const cur = Math.max(nextGlobalRev, surahRevs[String(sNum)] || 1);
        surahRevs[String(sNum)] = cur + 1;
      }
    }

    db.prepare(
      `INSERT INTO live_content_state (
         id, quran_revision, quran_surah_revisions_json,
         active_pronunciation_revision, previous_pronunciation_revision,
         updated_at, updated_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         quran_revision = excluded.quran_revision,
         quran_surah_revisions_json = excluded.quran_surah_revisions_json,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`
    ).run(
      'active',
      nextGlobalRev,
      JSON.stringify(surahRevs),
      state?.active_pronunciation_revision ?? null,
      state?.previous_pronunciation_revision ?? null,
      now,
      options.updatedBy
    );

    return getLiveContentManifest();
  });
}

export async function publishPronunciationDataset(params: {
  datasetVersion: unknown;
  sourceLabel?: unknown;
  notes?: unknown;
  payload: unknown;
  publishedBy: string;
}): Promise<{ status: AdminLiveContentStatus; published: PronunciationDatasetManifest }> {
  ensureLiveContentTables();
  const version = sqliteCleanText(params.datasetVersion, 48);
  if (!version || !/^[a-zA-Z0-9._-]+$/.test(version)) {
    throw new Error(
      'Dataset version is required and may only contain letters, numbers, dots, hyphens, and underscores.'
    );
  }
  const validation = validateBengaliPronunciationDataset(params.payload);
  if (!validation.valid || !validation.canonicalJson) {
    throw new Error(validation.error || 'Pronunciation dataset failed schema validation.');
  }

  const sourceLabel = sqliteCleanText(params.sourceLabel, 120);
  const notes = sqliteCleanText(params.notes, 300);
  const sha256 = await sha256HexFromString(validation.canonicalJson);
  const chunks = splitDatasetIntoChunks(validation.canonicalJson);
  const now = new Date().toISOString();

  runInTransaction(() => {
    const state = db
      .prepare(
        `SELECT quran_revision, quran_surah_revisions_json, active_pronunciation_revision
         FROM live_content_state WHERE id = ?`
      )
      .get('active') as SqliteLiveContentStateRow | undefined;

    const maxRow = db
      .prepare('SELECT MAX(revision) AS max_rev FROM pronunciation_datasets')
      .get() as { max_rev: number | null } | undefined;

    const highestExisting = Math.max(
      BUNDLED_PRONUNCIATION_REVISION,
      Number(maxRow?.max_rev) || BUNDLED_PRONUNCIATION_REVISION,
      Number(state?.active_pronunciation_revision) || BUNDLED_PRONUNCIATION_REVISION
    );
    const nextRevision = highestExisting + 1;
    const prevRev = state?.active_pronunciation_revision ?? null;

    const insertChunk = db.prepare(
      `INSERT INTO pronunciation_dataset_chunks (revision, chunk_index, chunk_data)
       VALUES (?, ?, ?)`
    );
    for (let i = 0; i < chunks.length; i++) {
      insertChunk.run(nextRevision, i, chunks[i]);
    }

    db.prepare('UPDATE pronunciation_datasets SET is_active = 0 WHERE is_active = 1').run();
    db.prepare(
      `INSERT INTO pronunciation_datasets (
         revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
         chunk_count, source_label, notes, is_active, published_at, published_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(
      nextRevision,
      version,
      validation.surahCount,
      validation.ayahCount,
      validation.byteSize,
      sha256,
      chunks.length,
      sourceLabel,
      notes,
      now,
      params.publishedBy
    );

    db.prepare(
      `INSERT INTO live_content_state (
         id, quran_revision, quran_surah_revisions_json,
         active_pronunciation_revision, previous_pronunciation_revision,
         updated_at, updated_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         previous_pronunciation_revision = excluded.previous_pronunciation_revision,
         active_pronunciation_revision = excluded.active_pronunciation_revision,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`
    ).run(
      'active',
      Math.max(1, Number(state?.quran_revision) || 1),
      state?.quran_surah_revisions_json ?? '{}',
      nextRevision,
      prevRev,
      now,
      params.publishedBy
    );
  });

  const status = getAdminLiveContentStatus();
  return { status, published: status.manifest.pronunciation };
}

export function rollbackPronunciationDataset(options: {
  targetRevision?: number | null;
  useBundled?: boolean;
  updatedBy: string;
}): AdminLiveContentStatus {
  ensureLiveContentTables();
  return runInTransaction(() => {
    const state = db
      .prepare(
        `SELECT quran_revision, quran_surah_revisions_json, active_pronunciation_revision,
                previous_pronunciation_revision
         FROM live_content_state WHERE id = ?`
      )
      .get('active') as SqliteLiveContentStateRow | undefined;

    const now = new Date().toISOString();
    const currentActive = state?.active_pronunciation_revision ?? null;

    if (options.useBundled) {
      db.prepare('UPDATE pronunciation_datasets SET is_active = 0 WHERE is_active = 1').run();
      db.prepare(
        `INSERT INTO live_content_state (
           id, quran_revision, quran_surah_revisions_json,
           active_pronunciation_revision, previous_pronunciation_revision,
           updated_at, updated_by
         ) VALUES (?, ?, ?, NULL, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           previous_pronunciation_revision = excluded.previous_pronunciation_revision,
           active_pronunciation_revision = NULL,
           updated_at = excluded.updated_at,
           updated_by = excluded.updated_by`
      ).run(
        'active',
        Math.max(1, Number(state?.quran_revision) || 1),
        state?.quran_surah_revisions_json ?? '{}',
        currentActive,
        now,
        options.updatedBy
      );
      return getAdminLiveContentStatus();
    }

    const desiredRevision =
      typeof options.targetRevision === 'number' && Number.isInteger(options.targetRevision)
        ? options.targetRevision
        : state?.previous_pronunciation_revision ?? null;

    if (!desiredRevision || desiredRevision <= 0) {
      throw new Error('No previous remote dataset revision is available to roll back to.');
    }

    const targetRow = db
      .prepare('SELECT revision FROM pronunciation_datasets WHERE revision = ?')
      .get(desiredRevision) as { revision: number } | undefined;
    if (!targetRow) {
      throw new Error(`Pronunciation dataset revision #${desiredRevision} was not found.`);
    }

    db.prepare('UPDATE pronunciation_datasets SET is_active = 0 WHERE is_active = 1').run();
    db.prepare('UPDATE pronunciation_datasets SET is_active = 1 WHERE revision = ?').run(
      desiredRevision
    );
    db.prepare(
      `INSERT INTO live_content_state (
         id, quran_revision, quran_surah_revisions_json,
         active_pronunciation_revision, previous_pronunciation_revision,
         updated_at, updated_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         previous_pronunciation_revision = excluded.previous_pronunciation_revision,
         active_pronunciation_revision = excluded.active_pronunciation_revision,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`
    ).run(
      'active',
      Math.max(1, Number(state?.quran_revision) || 1),
      state?.quran_surah_revisions_json ?? '{}',
      desiredRevision,
      currentActive !== desiredRevision
        ? currentActive
        : state?.previous_pronunciation_revision ?? null,
      now,
      options.updatedBy
    );
    return getAdminLiveContentStatus();
  });
}

export function getPronunciationDatasetPayload(
  requestedRevision?: number | null
): { manifest: PronunciationDatasetManifest; jsonText: string } | null {
  ensureLiveContentTables();
  let targetRevision = requestedRevision ?? null;
  if (!targetRevision) {
    const state = db
      .prepare('SELECT active_pronunciation_revision FROM live_content_state WHERE id = ?')
      .get('active') as { active_pronunciation_revision: number | null } | undefined;
    targetRevision = state?.active_pronunciation_revision ?? null;
  }
  if (!targetRevision || targetRevision <= 0) return null;

  const meta = db
    .prepare(
      `SELECT revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
              chunk_count, source_label, notes, is_active, published_at, published_by
       FROM pronunciation_datasets WHERE revision = ?`
    )
    .get(targetRevision) as SqlitePronunciationDatasetRow | undefined;
  if (!meta) return null;

  const rows = db
    .prepare(
      `SELECT chunk_index, chunk_data FROM pronunciation_dataset_chunks
       WHERE revision = ? ORDER BY chunk_index ASC`
    )
    .all(targetRevision) as Array<{ chunk_index: number; chunk_data: string }>;

  if (rows.length === 0 || rows.length !== Number(meta.chunk_count)) {
    throw new Error(`Pronunciation dataset revision #${targetRevision} is incomplete.`);
  }
  return {
    manifest: sqliteRowToManifest(meta),
    jsonText: rows.map((r) => r.chunk_data).join(''),
  };
}



