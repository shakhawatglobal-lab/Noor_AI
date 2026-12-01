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
  createDefaultLearningProgress,
  normalizeLearningProgress,
} from '../src/utils/learningEngine.ts';
import type {
  AIChatMessage,
  AIConversation,
  BookmarkItem,
  FavoriteItem,
  LearningProgressState,
  PrayerLogDay,
  QuizAttempt,
  ReadingProgress,
  TasbihItem,
  UserPreferences,
} from '../src/types/noor.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'noor.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;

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
    adhanAudio: 'chime',
  },
  adhanSettings: createDefaultAdhanSettings(),
  quranShowArabic: true,
  quranShowBengali: true,
  quranShowEnglish: false,
  quranShowBengaliTranslit: false,
  quranShowEnglishTranslit: false,
  quranArabicSize: 'lg',
  quranBengaliSize: 'md',
  quranEnglishSize: 'md',
  quranTranslitSize: 'md',
  quranLayout: 'comfortable',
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
    const notifications = {
      ...DEFAULT_PREFERENCES.notifications,
      ...(parsed.notifications ?? {}),
    };
    const base: UserPreferences = {
      ...DEFAULT_PREFERENCES,
      ...parsed,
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
        quranShowBengaliTranslit: false,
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
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM tasbih_items');
    const stmt = db.prepare(
      'INSERT INTO tasbih_items (id, payload, updated_at, sort_order) VALUES (?, ?, ?, ?)'
    );
    items.forEach((item, idx) => {
      stmt.run(item.id, JSON.stringify(item), now, idx);
    });
    db.exec('COMMIT');
    return items;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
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
  if (row && (row.title === 'New Islamic Inquiry' || row.title === 'Noor AI Conversation')) {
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
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM chat_messages WHERE conversation_id = ?').run(conversationId);
    db.prepare('DELETE FROM chat_conversations WHERE id = ?').run(conversationId);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
  return listConversations();
}

export function getChatMessages(conversationId = 'conv-default'): AIChatMessage[] {
  const rows = db
    .prepare(
      'SELECT payload FROM chat_messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 80'
    )
    .all(conversationId) as { payload: string }[];
  return rows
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
  db.exec('BEGIN IMMEDIATE');
  try {
    const stmt = db.prepare(
      `INSERT INTO chat_messages (id, conversation_id, payload, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`
    );
    for (const msg of messages) {
      stmt.run(msg.id, conversationId, JSON.stringify({ ...msg, conversationId }), msg.createdAt);
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
  return getChatMessages(conversationId);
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
