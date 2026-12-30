import {
  createDefaultAdhanSettings,
  normalizeAdhanSettings,
} from '../src/data/adhanCatalog.ts';
import {
  mergeWithVerifiedTasbihPresets,
  VERIFIED_TASBIH_PRESETS,
} from '../src/data/tasbihPresets.ts';
import type {
  AdminBootstrapStatus,
  AIChatMessage,
  AIConversation,
  AppRuntimeConfig,
  AuthUser,
  BookmarkItem,
  FavoriteItem,
  LearningProgressState,
  PrayerLogDay,
  QuizAttempt,
  ReadingProgress,
  SurahDetail,
  TasbihItem,
  UserAccountSnapshot,
  UserPreferences,
} from '../src/types/noor.ts';
import {
  createDefaultAppRuntimeConfig,
  normalizeAppRuntimeConfig,
} from '../src/utils/appConfig.ts';
import {
  getPrimaryAdminEmail,
  isAdminEmail,
  isAdminPasscodeConfigured,
} from './auth.ts';
import type { Env } from './types.ts';
import {
  DEFAULT_DUA_REMINDERS,
  normalizeDuaReminders,
} from '../server/pushSchedule.ts';
import {
  createDefaultLearningProgress,
  normalizeLearningProgress,
} from '../src/utils/learningEngine.ts';
import { normalizeAnnouncementStates } from '../src/utils/updateTracker.ts';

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

export function createDefaultSnapshot(): UserAccountSnapshot {
  return {
    preferences: {
      ...DEFAULT_PREFERENCES,
      location: { ...DEFAULT_PREFERENCES.location },
      notifications: {
        ...DEFAULT_PREFERENCES.notifications,
        duaReminders: {
          morning: { ...DEFAULT_DUA_REMINDERS.morning },
          evening: { ...DEFAULT_DUA_REMINDERS.evening },
          night: { ...DEFAULT_DUA_REMINDERS.night },
        },
      },
      adhanSettings: createDefaultAdhanSettings(),
    },
    bookmarks: [],
    favorites: [],
    readingProgress: {
      ...DEFAULT_PROGRESS,
      updatedAt: new Date().toISOString(),
    },
    prayerLogs: {},
    tasbih: DEFAULT_TASBIH.map((t) => ({ ...t })),
    quizAttempts: [],
    learningProgress: createDefaultLearningProgress(),
    announcementStates: {},
  };
}

function normalizeSnapshot(raw: Partial<UserAccountSnapshot> | null | undefined): UserAccountSnapshot {
  const rawNotifs = raw?.preferences?.notifications;
  const notifications: UserPreferences['notifications'] = {
    ...DEFAULT_PREFERENCES.notifications,
    ...(rawNotifs ?? {}),
    prePrayerReminderEnabled:
      typeof rawNotifs?.prePrayerReminderEnabled === 'boolean'
        ? rawNotifs.prePrayerReminderEnabled
        : true,
    exactPrayerTimeEnabled:
      typeof rawNotifs?.exactPrayerTimeEnabled === 'boolean'
        ? rawNotifs.exactPrayerTimeEnabled
        : true,
    duaReminders: normalizeDuaReminders(rawNotifs?.duaReminders),
  };
  return {
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...(raw?.preferences ?? {}),
      appTheme:
        raw?.preferences?.appTheme === 'classic'
          ? 'classic'
          : raw?.preferences?.appTheme === 'premium-3d'
            ? 'premium-3d'
            : DEFAULT_PREFERENCES.appTheme,
      appThemeIsCustom:
        typeof raw?.preferences?.appThemeIsCustom === 'boolean'
          ? raw.preferences.appThemeIsCustom
          : raw?.preferences?.appTheme === 'classic' ||
            raw?.preferences?.appTheme === 'premium-3d',
      location: {
        ...DEFAULT_PREFERENCES.location,
        ...(raw?.preferences?.location ?? {}),
      },
      notifications,
      adhanSettings: normalizeAdhanSettings(raw?.preferences?.adhanSettings, notifications),
    },
    bookmarks: Array.isArray(raw?.bookmarks) ? raw.bookmarks.slice(0, 500) : [],
    favorites: Array.isArray(raw?.favorites) ? raw.favorites.slice(0, 500) : [],
    readingProgress: raw?.readingProgress ?? { ...DEFAULT_PROGRESS },
    prayerLogs: raw?.prayerLogs && typeof raw.prayerLogs === 'object' ? raw.prayerLogs : {},
    tasbih: mergeWithVerifiedTasbihPresets(
      Array.isArray(raw?.tasbih) && raw.tasbih.length > 0 ? raw.tasbih : DEFAULT_TASBIH
    ),
    quizAttempts: Array.isArray(raw?.quizAttempts) ? raw.quizAttempts.slice(0, 150) : [],
    learningProgress: normalizeLearningProgress(raw?.learningProgress),
    conversations: Array.isArray(raw?.conversations)
      ? raw.conversations.slice(0, 40)
      : undefined,
    announcementStates: normalizeAnnouncementStates(raw?.announcementStates),
  };
}

export async function checkD1Health(db: D1Database): Promise<{ ok: boolean; tableCount: number }> {
  const row = await db
    .prepare(
      "SELECT COUNT(*) AS table_count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    )
    .first<{ table_count: number }>();
  return {
    ok: Number(row?.table_count ?? 0) >= 14,
    tableCount: Number(row?.table_count ?? 0),
  };
}

// =====================================================================
// Isolated Anonymous Guest Snapshot Store (never shares global 'default')
// =====================================================================
function assertValidGuestId(guestId: string): void {
  if (!guestId || guestId === 'default' || guestId.length < 8) {
    throw new Error('Invalid isolated guest identifier.');
  }
}

export async function getGuestSnapshot(
  db: D1Database,
  guestId: string
): Promise<UserAccountSnapshot> {
  assertValidGuestId(guestId);
  const row = await db
    .prepare('SELECT payload_json FROM guest_data WHERE guest_id = ?')
    .bind(guestId)
    .first<{ payload_json: string }>();

  if (!row) {
    return createDefaultSnapshot();
  }
  try {
    return normalizeSnapshot(JSON.parse(row.payload_json) as Partial<UserAccountSnapshot>);
  } catch {
    return createDefaultSnapshot();
  }
}

export async function saveGuestSnapshot(
  db: D1Database,
  guestId: string,
  snapshot: UserAccountSnapshot
): Promise<UserAccountSnapshot> {
  assertValidGuestId(guestId);
  const normalized = normalizeSnapshot(snapshot);
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO guest_data (guest_id, payload_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(guest_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
    )
    .bind(guestId, JSON.stringify(normalized), now)
    .run();
  return normalized;
}

export async function saveGuestPreferences(
  db: D1Database,
  guestId: string,
  prefs: UserPreferences
): Promise<UserPreferences> {
  const snap = await getGuestSnapshot(db, guestId);
  const updated = await saveGuestSnapshot(db, guestId, {
    ...snap,
    preferences: prefs,
  });
  return updated.preferences;
}

export async function upsertGuestBookmark(
  db: D1Database,
  guestId: string,
  item: BookmarkItem
): Promise<BookmarkItem[]> {
  const snap = await getGuestSnapshot(db, guestId);
  const filtered = snap.bookmarks.filter((b) => b.id !== item.id);
  const next = [item, ...filtered].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  const updated = await saveGuestSnapshot(db, guestId, { ...snap, bookmarks: next });
  return updated.bookmarks;
}

export async function deleteGuestBookmark(
  db: D1Database,
  guestId: string,
  id: string
): Promise<BookmarkItem[]> {
  const snap = await getGuestSnapshot(db, guestId);
  const next = snap.bookmarks.filter((b) => b.id !== id);
  const updated = await saveGuestSnapshot(db, guestId, { ...snap, bookmarks: next });
  return updated.bookmarks;
}

export async function upsertGuestFavorite(
  db: D1Database,
  guestId: string,
  item: FavoriteItem
): Promise<FavoriteItem[]> {
  const snap = await getGuestSnapshot(db, guestId);
  const filtered = snap.favorites.filter((f) => f.id !== item.id);
  const next = [item, ...filtered].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  const updated = await saveGuestSnapshot(db, guestId, { ...snap, favorites: next });
  return updated.favorites;
}

export async function deleteGuestFavorite(
  db: D1Database,
  guestId: string,
  id: string
): Promise<FavoriteItem[]> {
  const snap = await getGuestSnapshot(db, guestId);
  const next = snap.favorites.filter((f) => f.id !== id);
  const updated = await saveGuestSnapshot(db, guestId, { ...snap, favorites: next });
  return updated.favorites;
}

export async function saveGuestReadingProgress(
  db: D1Database,
  guestId: string,
  progress: ReadingProgress
): Promise<ReadingProgress> {
  const snap = await getGuestSnapshot(db, guestId);
  const updated = await saveGuestSnapshot(db, guestId, {
    ...snap,
    readingProgress: progress,
  });
  return updated.readingProgress;
}

export async function saveGuestPrayerLogDay(
  db: D1Database,
  guestId: string,
  day: PrayerLogDay
): Promise<Record<string, PrayerLogDay>> {
  const snap = await getGuestSnapshot(db, guestId);
  const nextLogs: Record<string, PrayerLogDay> = {
    ...snap.prayerLogs,
    [day.dateKey]: day,
  };
  const orderedKeys = Object.keys(nextLogs).sort((a, b) => b.localeCompare(a)).slice(0, 60);
  const pruned: Record<string, PrayerLogDay> = {};
  for (const k of orderedKeys) {
    pruned[k] = nextLogs[k];
  }
  const updated = await saveGuestSnapshot(db, guestId, { ...snap, prayerLogs: pruned });
  return updated.prayerLogs;
}

export async function saveGuestTasbihItems(
  db: D1Database,
  guestId: string,
  items: TasbihItem[]
): Promise<TasbihItem[]> {
  const snap = await getGuestSnapshot(db, guestId);
  const updated = await saveGuestSnapshot(db, guestId, {
    ...snap,
    tasbih: items,
  });
  return updated.tasbih;
}

export async function saveGuestLearningProgress(
  db: D1Database,
  guestId: string,
  progress: LearningProgressState
): Promise<LearningProgressState> {
  const snap = await getGuestSnapshot(db, guestId);
  const normalized = normalizeLearningProgress(progress);
  const updated = await saveGuestSnapshot(db, guestId, {
    ...snap,
    learningProgress: normalized,
  });
  return updated.learningProgress;
}

export async function saveGuestQuizAttempt(
  db: D1Database,
  guestId: string,
  attempt: QuizAttempt
): Promise<QuizAttempt[]> {
  const snap = await getGuestSnapshot(db, guestId);
  const filtered = snap.quizAttempts.filter((a) => a.id !== attempt.id);
  const next = [attempt, ...filtered]
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 100);
  const updated = await saveGuestSnapshot(db, guestId, { ...snap, quizAttempts: next });
  return updated.quizAttempts;
}

// =====================================================================
// Scoped AI Conversations & Messages (isolated per guest_id or user_id)
// =====================================================================
function assertValidScopeId(scopeId: string): void {
  const isValidUser = /^user:[A-Za-z0-9_-]{4,120}$/.test(scopeId);
  const isValidGuest = /^guest:g_[a-f0-9]{32}$/i.test(scopeId);
  if (!isValidUser && !isValidGuest) {
    throw new Error('INVALID_VISITOR_SCOPE');
  }
}

function toInternalConvId(scopeId: string, externalConvId: string): string {
  assertValidScopeId(scopeId);
  if (externalConvId === 'conv-default') {
    return `conv-default::${scopeId}`;
  }
  return externalConvId;
}

function toExternalConvId(scopeId: string, internalConvId: string): string {
  const defaultPrefix = `conv-default::${scopeId}`;
  if (internalConvId === defaultPrefix) {
    return 'conv-default';
  }
  return internalConvId;
}

export async function listConversations(
  db: D1Database,
  scopeId: string
): Promise<AIConversation[]> {
  assertValidScopeId(scopeId);
  const { results } = await db
    .prepare(
      'SELECT id, title, created_at, updated_at FROM chat_conversations WHERE guest_id = ? ORDER BY updated_at DESC LIMIT 40'
    )
    .bind(scopeId)
    .all<{ id: string; title: string; created_at: string; updated_at: string }>();

  return (results ?? []).map((r) => ({
    id: toExternalConvId(scopeId, r.id),
    title: r.title,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function ensureConversation(
  db: D1Database,
  scopeId: string,
  conversationId: string,
  title = 'New Islamic Inquiry'
): Promise<AIConversation> {
  const internalId = toInternalConvId(scopeId, conversationId);
  const existing = await db
    .prepare(
      'SELECT id, guest_id, title, created_at, updated_at FROM chat_conversations WHERE id = ?'
    )
    .bind(internalId)
    .first<{
      id: string;
      guest_id: string;
      title: string;
      created_at: string;
      updated_at: string;
    }>();

  if (existing) {
    if (existing.guest_id !== scopeId) {
      throw new Error('FORBIDDEN_CONVERSATION_ACCESS');
    }
    return {
      id: toExternalConvId(scopeId, existing.id),
      title: existing.title,
      createdAt: existing.created_at,
      updatedAt: existing.updated_at,
    };
  }

  const now = new Date().toISOString();
  const safeTitle = title.trim().slice(0, 60) || 'New Islamic Inquiry';
  await db
    .prepare(
      'INSERT INTO chat_conversations (id, title, created_at, updated_at, guest_id) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(internalId, safeTitle, now, now, scopeId)
    .run();

  return {
    id: conversationId,
    title: safeTitle,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateConversationTitleIfDefault(
  db: D1Database,
  scopeId: string,
  conversationId: string,
  question: string
): Promise<void> {
  const internalId = toInternalConvId(scopeId, conversationId);
  const row = await db
    .prepare('SELECT title FROM chat_conversations WHERE id = ? AND guest_id = ?')
    .bind(internalId, scopeId)
    .first<{ title: string }>();

  if (!row) return;
  const now = new Date().toISOString();
  if (
    row.title === 'New Islamic Inquiry' ||
    row.title === 'Noor AI Conversation' ||
    row.title === 'QALB Conversation'
  ) {
    const clean = question.trim().replace(/\s+/g, ' ').slice(0, 52);
    const nextTitle = clean.length < question.trim().length ? `${clean}...` : clean;
    await db
      .prepare('UPDATE chat_conversations SET title = ?, updated_at = ? WHERE id = ? AND guest_id = ?')
      .bind(nextTitle, now, internalId, scopeId)
      .run();
  } else {
    await db
      .prepare('UPDATE chat_conversations SET updated_at = ? WHERE id = ? AND guest_id = ?')
      .bind(now, internalId, scopeId)
      .run();
  }
}

export async function deleteConversation(
  db: D1Database,
  scopeId: string,
  conversationId: string
): Promise<{ deleted: boolean; remaining: AIConversation[] }> {
  const internalId = toInternalConvId(scopeId, conversationId);
  const existing = await db
    .prepare('SELECT guest_id FROM chat_conversations WHERE id = ?')
    .bind(internalId)
    .first<{ guest_id: string }>();

  if (existing && existing.guest_id !== scopeId) {
    throw new Error('FORBIDDEN_CONVERSATION_ACCESS');
  }

  await db.batch([
    db
      .prepare('DELETE FROM chat_messages WHERE conversation_id = ? AND guest_id = ?')
      .bind(internalId, scopeId),
    db
      .prepare('DELETE FROM chat_conversations WHERE id = ? AND guest_id = ?')
      .bind(internalId, scopeId),
  ]);

  const remaining = await listConversations(db, scopeId);
  return { deleted: Boolean(existing), remaining };
}

export async function getChatMessages(
  db: D1Database,
  scopeId: string,
  conversationId = 'conv-default'
): Promise<AIChatMessage[]> {
  const internalId = toInternalConvId(scopeId, conversationId);
  const [ownerRow, messagesRes] = await Promise.all([
    db
      .prepare('SELECT guest_id FROM chat_conversations WHERE id = ?')
      .bind(internalId)
      .first<{ guest_id: string }>(),
    db
      .prepare(
        'SELECT payload FROM chat_messages WHERE conversation_id = ? AND guest_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 100'
      )
      .bind(internalId, scopeId)
      .all<{ payload: string }>(),
  ]);

  if (ownerRow && ownerRow.guest_id !== scopeId) {
    throw new Error('FORBIDDEN_CONVERSATION_ACCESS');
  }

  const out: AIChatMessage[] = [];
  const reversed = [...(messagesRes.results ?? [])].reverse();
  for (const r of reversed) {
    try {
      const parsed = JSON.parse(r.payload) as AIChatMessage;
      out.push({
        ...parsed,
        conversationId,
      });
    } catch {
      // ignore malformed JSON payload
    }
  }
  return out;
}

export async function appendChatMessages(
  db: D1Database,
  scopeId: string,
  messages: AIChatMessage[],
  conversationId = 'conv-default'
): Promise<AIChatMessage[]> {
  await ensureConversation(db, scopeId, conversationId);
  const internalId = toInternalConvId(scopeId, conversationId);

  if (messages.length > 0) {
    const stmt = db.prepare(
      `INSERT INTO chat_messages (id, conversation_id, payload, created_at, guest_id) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload WHERE chat_messages.guest_id = excluded.guest_id`
    );
    const statements = messages.map((msg) =>
      stmt.bind(
        msg.id,
        internalId,
        JSON.stringify({ ...msg, conversationId }),
        msg.createdAt,
        scopeId
      )
    );
    await db.batch(statements);
  }

  return getChatMessages(db, scopeId, conversationId);
}

export async function clearChatMessages(
  db: D1Database,
  scopeId: string,
  conversationId = 'conv-default'
): Promise<AIChatMessage[]> {
  const internalId = toInternalConvId(scopeId, conversationId);
  const ownerRow = await db
    .prepare('SELECT guest_id FROM chat_conversations WHERE id = ?')
    .bind(internalId)
    .first<{ guest_id: string }>();

  if (ownerRow && ownerRow.guest_id !== scopeId) {
    throw new Error('FORBIDDEN_CONVERSATION_ACCESS');
  }

  await db
    .prepare('DELETE FROM chat_messages WHERE conversation_id = ? AND guest_id = ?')
    .bind(internalId, scopeId)
    .run();
  return [];
}

// =====================================================================
// AI Usage Telemetry & Quran D1 Cache & Rate Limiting
// =====================================================================
export async function logAiUsage(
  db: D1Database,
  entry: {
    endpoint: string;
    intent: string;
    language: string;
    promptTokens: number;
    responseTokens: number;
    latencyMs: number;
    retrievedCount: number;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO ai_usage_logs (id, endpoint, intent, language, prompt_tokens, response_tokens, latency_ms, retrieved_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      `usage-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      entry.endpoint,
      entry.intent,
      entry.language,
      entry.promptTokens,
      entry.responseTokens,
      entry.latencyMs,
      entry.retrievedCount,
      new Date().toISOString()
    )
    .run();
}

export async function getCachedSurahFromD1(
  db: D1Database,
  surahNumber: number
): Promise<SurahDetail | null> {
  const row = await db
    .prepare('SELECT payload_json FROM quran_surah_cache WHERE surah_number = ?')
    .bind(surahNumber)
    .first<{ payload_json: string }>();
  if (!row) return null;
  try {
    return JSON.parse(row.payload_json) as SurahDetail;
  } catch {
    return null;
  }
}

export async function saveCachedSurahToD1(
  db: D1Database,
  surahNumber: number,
  detail: SurahDetail
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO quran_surah_cache (surah_number, payload_json, source_version, updated_at) VALUES (?, ?, 'v2', ?)
       ON CONFLICT(surah_number) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
    )
    .bind(surahNumber, JSON.stringify(detail), new Date().toISOString())
    .run();
}

export async function getAllCachedSurahsFromD1(db: D1Database): Promise<SurahDetail[]> {
  const { results } = await db
    .prepare('SELECT payload_json FROM quran_surah_cache ORDER BY surah_number ASC')
    .all<{ payload_json: string }>();

  const out: SurahDetail[] = [];
  for (const r of results ?? []) {
    try {
      const parsed = JSON.parse(r.payload_json) as SurahDetail;
      if (parsed && Array.isArray(parsed.ayahs) && parsed.ayahs.length > 0) {
        out.push(parsed);
      }
    } catch {
      // skip corrupt cache entry
    }
  }
  return out;
}

export async function checkD1RateLimit(
  db: D1Database,
  bucketKey: string,
  windowMs: number,
  maxRequests: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const row = await db
    .prepare('SELECT window_start, request_count FROM rate_limits WHERE bucket_key = ?')
    .bind(bucketKey)
    .first<{ window_start: number; request_count: number }>();

  if (!row || now - Number(row.window_start) >= windowMs) {
    await db
      .prepare(
        `INSERT INTO rate_limits (bucket_key, window_start, request_count) VALUES (?, ?, 1)
         ON CONFLICT(bucket_key) DO UPDATE SET window_start = excluded.window_start, request_count = 1`
      )
      .bind(bucketKey, now)
      .run();
    return { allowed: true, retryAfterSec: 0 };
  }

  if (Number(row.request_count) >= maxRequests) {
    const remainingMs = Math.max(1000, windowMs - (now - Number(row.window_start)));
    return { allowed: false, retryAfterSec: Math.ceil(remainingMs / 1000) };
  }

  await db
    .prepare('UPDATE rate_limits SET request_count = request_count + 1 WHERE bucket_key = ?')
    .bind(bucketKey)
    .run();
  return { allowed: true, retryAfterSec: 0 };
}

// =====================================================================
// OAuth State Persistence (D1 single-use replay guard)
// =====================================================================
export async function saveOAuthState(
  db: D1Database,
  state: string,
  frontendOrigin: string,
  ttlMs: number
): Promise<void> {
  const now = Date.now();
  await db.batch([
    db.prepare('DELETE FROM oauth_states WHERE expires_at <= ?').bind(now),
    db
      .prepare(
        'INSERT INTO oauth_states (state, frontend_origin, created_at, expires_at) VALUES (?, ?, ?, ?)'
      )
      .bind(state, frontendOrigin, now, now + ttlMs),
  ]);
}

export async function consumeOAuthState(
  db: D1Database,
  state: string
): Promise<{ frontendOrigin: string } | null> {
  const now = Date.now();
  const row = await db
    .prepare('SELECT frontend_origin, expires_at FROM oauth_states WHERE state = ?')
    .bind(state)
    .first<{ frontend_origin: string; expires_at: number }>();

  if (!row) return null;
  await db.prepare('DELETE FROM oauth_states WHERE state = ?').bind(state).run();

  if (Number(row.expires_at) <= now) {
    return null;
  }
  return { frontendOrigin: row.frontend_origin };
}

// =====================================================================
// Users, Sessions & Cloud Sync (Authenticated Users)
// =====================================================================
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

interface RawUserRecord {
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

function mapUserRow(row: RawUserRecord): StoredUserRow {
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

export function toPublicAuthUser(row: StoredUserRow, env: Env): AuthUser {
  const admin = isAdminEmail(row.email, env);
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

export async function getUserByEmail(db: D1Database, email: string): Promise<StoredUserRow | null> {
  const row = await db
    .prepare(
      `SELECT id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at
       FROM users WHERE email = ?`
    )
    .bind(email.toLowerCase().trim())
    .first<RawUserRecord>();
  return row ? mapUserRow(row) : null;
}

export async function getUserById(db: D1Database, id: string): Promise<StoredUserRow | null> {
  const row = await db
    .prepare(
      `SELECT id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at
       FROM users WHERE id = ?`
    )
    .bind(id)
    .first<RawUserRecord>();
  return row ? mapUserRow(row) : null;
}

export async function createEmailUser(
  db: D1Database,
  env: Env,
  params: {
    id: string;
    email: string;
    name: string;
    passwordHash: string;
    passwordSalt: string;
  }
): Promise<AuthUser> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'email', NULL, NULL, ?, ?)`
    )
    .bind(
      params.id,
      params.email.toLowerCase().trim(),
      params.name.trim(),
      params.passwordHash,
      params.passwordSalt,
      now,
      now
    )
    .run();

  const created = await getUserById(db, params.id);
  if (!created) {
    throw new Error('Failed to create user account.');
  }
  return toPublicAuthUser(created, env);
}

export async function upsertGoogleUser(
  db: D1Database,
  env: Env,
  params: {
    id: string;
    email: string;
    name: string;
    googleSub: string;
    avatarUrl?: string;
  }
): Promise<AuthUser> {
  const now = new Date().toISOString();
  const normalizedEmail = params.email.toLowerCase().trim();

  const existingBySub = await db
    .prepare('SELECT id FROM users WHERE google_sub = ?')
    .bind(params.googleSub)
    .first<{ id: string }>();

  if (existingBySub) {
    const current = await getUserById(db, existingBySub.id);
    const snap = await getUserDataSnapshot(db, existingBySub.id);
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

    await db
      .prepare('UPDATE users SET email = ?, name = ?, avatar_url = ?, updated_at = ? WHERE id = ?')
      .bind(normalizedEmail, nextName, nextAvatar, now, existingBySub.id)
      .run();
    const updated = await getUserById(db, existingBySub.id);
    if (!updated) throw new Error('User record missing after Google update.');
    return toPublicAuthUser(updated, env);
  }

  const existingByEmail = await getUserByEmail(db, normalizedEmail);
  if (existingByEmail) {
    const snap = await getUserDataSnapshot(db, existingByEmail.id);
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

    await db
      .prepare(
        `UPDATE users SET google_sub = ?, avatar_url = ?, name = ?, updated_at = ? WHERE id = ?`
      )
      .bind(
        params.googleSub,
        nextAvatar,
        nextName,
        now,
        existingByEmail.id
      )
      .run();
    const updated = await getUserById(db, existingByEmail.id);
    if (!updated) throw new Error('User record missing after email link.');
    return toPublicAuthUser(updated, env);
  }

  await db
    .prepare(
      `INSERT INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 'google', ?, ?, ?, ?)`
    )
    .bind(
      params.id,
      normalizedEmail,
      params.name.trim(),
      params.googleSub,
      params.avatarUrl ?? null,
      now,
      now
    )
    .run();

  const created = await getUserById(db, params.id);
  if (!created) throw new Error('Failed to create Google user account.');
  return toPublicAuthUser(created, env);
}

export async function updateUserProfile(
  db: D1Database,
  env: Env,
  userId: string,
  params: { name: string; avatarUrl?: string | null }
): Promise<AuthUser> {
  const now = new Date().toISOString();
  if (params.avatarUrl !== undefined) {
    await db
      .prepare('UPDATE users SET name = ?, avatar_url = ?, updated_at = ? WHERE id = ?')
      .bind(params.name.trim(), params.avatarUrl, now, userId)
      .run();
  } else {
    await db
      .prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?')
      .bind(params.name.trim(), now, userId)
      .run();
  }
  const updated = await getUserById(db, userId);
  if (!updated) {
    throw new Error('Account record not found.');
  }
  return toPublicAuthUser(updated, env);
}

export async function updateUserPassword(
  db: D1Database,
  userId: string,
  passwordHash: string,
  passwordSalt: string
): Promise<void> {
  await db
    .prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?')
    .bind(passwordHash, passwordSalt, new Date().toISOString(), userId)
    .run();
}

export async function createUserSession(
  db: D1Database,
  userId: string,
  tokenHash: string,
  ttlDays = 30
): Promise<string> {
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
  await db.batch([
    db.prepare('DELETE FROM user_sessions WHERE user_id = ? AND expires_at <= ?').bind(userId, nowIso),
    db
      .prepare(
        `INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(token_hash) DO UPDATE SET user_id = excluded.user_id, expires_at = excluded.expires_at`
      )
      .bind(tokenHash, userId, nowIso, expiresAt),
  ]);
  return expiresAt;
}

export async function getUserBySessionTokenHash(
  db: D1Database,
  env: Env,
  tokenHash: string
): Promise<AuthUser | null> {
  if (!/^[a-f0-9]{64}$/i.test(tokenHash)) {
    return null;
  }
  const row = await db
    .prepare(
      `SELECT u.id, u.email, u.name, u.password_hash, u.password_salt, u.auth_provider, u.google_sub, u.avatar_url, u.created_at, u.updated_at, s.expires_at
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .bind(tokenHash)
    .first<RawUserRecord & { expires_at: string }>();

  if (!row) return null;
  const expMs = Date.parse(row.expires_at);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    await db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return toPublicAuthUser(mapUserRow(row), env);
}

export async function deleteUserSession(db: D1Database, tokenHash: string): Promise<void> {
  if (!/^[a-f0-9]{64}$/i.test(tokenHash)) return;
  await db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export async function revokeOtherUserSessions(
  db: D1Database,
  userId: string,
  keepTokenHash?: string | null
): Promise<void> {
  if (keepTokenHash && /^[a-f0-9]{64}$/i.test(keepTokenHash)) {
    await db
      .prepare('DELETE FROM user_sessions WHERE user_id = ? AND token_hash != ?')
      .bind(userId, keepTokenHash)
      .run();
    return;
  }
  await db.prepare('DELETE FROM user_sessions WHERE user_id = ?').bind(userId).run();
}

export async function revokeAllUserSessions(db: D1Database, userId: string): Promise<void> {
  await db.prepare('DELETE FROM user_sessions WHERE user_id = ?').bind(userId).run();
}

export interface AccountDeletionResult {
  deleted: boolean;
  alreadyDeleted: boolean;
  cleared: {
    sessions: number;
    userData: number;
    chatConversations: number;
    chatMessages: number;
    pushSubscriptions: number;
    pushDeliveryLogs: number;
    adminAuditAnonymized: number;
    userRecord: number;
  };
}

export class PartialAccountDeletionError extends Error {
  sessionsRevoked: boolean;
  constructor(message: string, sessionsRevoked: boolean) {
    super(message);
    this.name = 'PartialAccountDeletionError';
    this.sessionsRevoked = sessionsRevoked;
  }
}

/**
 * Permanently deletes all cloud records belonging to a single authenticated user ID.
 * - Immediately revokes sessions first so the account is locked out even on transient errors.
 * - Executes all remaining deletes atomically via D1 batch() inside a single transaction.
 * - Strictly parameterized and scoped to userId / 'user:<userId>' / matching normalized email.
 * - Preserves all unrelated accounts, guest snapshots ('guest:*'), shared Quran cache,
 *   global app_config/app_media, anonymous ai_usage_logs, and ephemeral security tables.
 * - Safe and idempotent if called repeatedly for the same userId.
 */
export async function deleteUserAccountData(
  db: D1Database,
  params: { userId: string; email?: string | null }
): Promise<AccountDeletionResult> {
  const userId = params.userId.trim();
  if (!userId || !/^[A-Za-z0-9_-]{4,120}$/.test(userId)) {
    throw new Error('INVALID_USER_ID');
  }

  const scopeId = `user:${userId}`;
  assertValidScopeId(scopeId);
  const normalizedEmail = (params.email || '').trim().toLowerCase();

  // Step 1: Revoke active sessions first so compromised/deleted credentials stop working immediately.
  let sessionsFromStep1 = 0;
  let sessionsRevoked = false;
  try {
    const revRes = await db
      .prepare('DELETE FROM user_sessions WHERE user_id = ?')
      .bind(userId)
      .run();
    sessionsFromStep1 = Number(revRes.meta?.changes ?? 0);
    sessionsRevoked = true;
  } catch (err) {
    throw new PartialAccountDeletionError(
      err instanceof Error ? err.message : 'Unable to revoke active user sessions.',
      false
    );
  }

  // Step 2: Atomically purge every verified user-owned record in D1.
  const statements = [
    db.prepare('DELETE FROM user_sessions WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM push_delivery_log WHERE owner_scope = ?').bind(scopeId),
    db.prepare('DELETE FROM push_subscriptions WHERE owner_scope = ?').bind(scopeId),
    db.prepare('DELETE FROM chat_messages WHERE guest_id = ?').bind(scopeId),
    db.prepare('DELETE FROM chat_conversations WHERE guest_id = ?').bind(scopeId),
    db.prepare('DELETE FROM user_data WHERE user_id = ?').bind(userId),
    normalizedEmail
      ? db
          .prepare(
            "UPDATE app_config SET updated_by = 'deleted-account' WHERE lower(updated_by) = ?"
          )
          .bind(normalizedEmail)
      : db
          .prepare(
            "UPDATE app_config SET updated_by = 'deleted-account' WHERE 0 = 1"
          ),
    db.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ];

  let results: D1Result[];
  try {
    results = await db.batch(statements);
  } catch (err) {
    throw new PartialAccountDeletionError(
      err instanceof Error ? err.message : 'Account deletion transaction failed.',
      sessionsRevoked
    );
  }

  const changesAt = (idx: number): number => Number(results[idx]?.meta?.changes ?? 0);
  const cleared = {
    sessions: sessionsFromStep1 + changesAt(0),
    pushDeliveryLogs: changesAt(1),
    pushSubscriptions: changesAt(2),
    chatMessages: changesAt(3),
    chatConversations: changesAt(4),
    userData: changesAt(5),
    adminAuditAnonymized: changesAt(6),
    userRecord: changesAt(7),
  };

  const totalRemoved =
    cleared.sessions +
    cleared.pushDeliveryLogs +
    cleared.pushSubscriptions +
    cleared.chatMessages +
    cleared.chatConversations +
    cleared.userData +
    cleared.userRecord;

  return {
    deleted: cleared.userRecord > 0 || totalRemoved > 0,
    alreadyDeleted: cleared.userRecord === 0 && totalRemoved === 0,
    cleared,
  };
}

export async function getUserDataSnapshot(
  db: D1Database,
  userId: string
): Promise<{ snapshot: UserAccountSnapshot; updatedAt: string } | null> {
  const row = await db
    .prepare('SELECT payload_json, updated_at FROM user_data WHERE user_id = ?')
    .bind(userId)
    .first<{ payload_json: string; updated_at: string }>();
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.payload_json) as Partial<UserAccountSnapshot>;
    return {
      snapshot: normalizeSnapshot(parsed),
      updatedAt: row.updated_at,
    };
  } catch {
    return null;
  }
}

export async function saveUserDataSnapshot(
  db: D1Database,
  userId: string,
  snapshot: UserAccountSnapshot
): Promise<{ snapshot: UserAccountSnapshot; updatedAt: string }> {
  const now = new Date().toISOString();
  const normalized = normalizeSnapshot(snapshot);
  await db
    .prepare(
      `INSERT INTO user_data (user_id, payload_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
    )
    .bind(userId, JSON.stringify(normalized), now)
    .run();
  return { snapshot: normalized, updatedAt: now };
}

// =====================================================================
// Admin Control Panel, Bootstrap Claim & Runtime App Configuration (D1)
// =====================================================================
export async function ensureEnvAdminUserRecord(
  db: D1Database,
  env: Env,
  email: string
): Promise<StoredUserRow> {
  const normalized = email.toLowerCase().trim();
  if (!isAdminEmail(normalized, env)) {
    throw new Error('Unauthorized administrator email.');
  }
  const existing = await getUserByEmail(db, normalized);
  if (existing) {
    return existing;
  }
  const now = new Date().toISOString();
  const id = `usr-admin-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  await db
    .prepare(
      `INSERT OR IGNORE INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 'email', NULL, NULL, ?, ?)`
    )
    .bind(id, normalized, 'QALB Administrator', now, now)
    .run();
  const created = await getUserByEmail(db, normalized);
  if (!created) {
    throw new Error('Unable to initialize admin record.');
  }
  return created;
}

export async function getAdminBootstrapStatus(
  db: D1Database,
  env: Env
): Promise<AdminBootstrapStatus> {
  const primaryEmail = getPrimaryAdminEmail(env);
  const envPasscodeConfigured = isAdminPasscodeConfigured(env);
  const existing = await getUserByEmail(db, primaryEmail);
  const hasSavedPassword = Boolean(existing?.passwordHash && existing?.passwordSalt);
  return {
    adminEmailConfigured: Boolean(primaryEmail),
    envPasscodeConfigured,
    canClaimInitialPassword: !envPasscodeConfigured && !hasSavedPassword,
  };
}

export async function claimInitialAdminPassword(
  db: D1Database,
  env: Env,
  params: {
    email: string;
    name?: string;
    passwordHash: string;
    passwordSalt: string;
  }
): Promise<AuthUser> {
  const normalized = params.email.toLowerCase().trim();
  if (!isAdminEmail(normalized, env)) {
    throw new Error('Only the authorized administrator email may complete initial setup.');
  }
  if (isAdminPasscodeConfigured(env)) {
    throw new Error('Administrator passcode is managed by server environment configuration.');
  }

  const now = new Date().toISOString();
  const existing = await getUserByEmail(db, normalized);

  if (existing) {
    if (existing.passwordHash && existing.passwordSalt) {
      throw new Error('Administrator password has already been claimed. Please sign in normally.');
    }
    const nextName =
      params.name && params.name.trim().length >= 2
        ? params.name.trim().slice(0, 60)
        : existing.name || 'QALB Administrator';

    const updateRes = await db
      .prepare(
        `UPDATE users
         SET name = ?, password_hash = ?, password_salt = ?, updated_at = ?
         WHERE id = ? AND (password_hash IS NULL OR password_salt IS NULL)`
      )
      .bind(nextName, params.passwordHash, params.passwordSalt, now, existing.id)
      .run();

    if (Number(updateRes.meta?.changes ?? 0) === 0) {
      throw new Error('Administrator password has already been claimed. Please sign in normally.');
    }
    const updated = await getUserById(db, existing.id);
    if (!updated) {
      throw new Error('Unable to load updated administrator record.');
    }
    return toPublicAuthUser(updated, env);
  }

  const id = `usr-admin-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const displayName =
    params.name && params.name.trim().length >= 2
      ? params.name.trim().slice(0, 60)
      : 'QALB Administrator';

  const insertRes = await db
    .prepare(
      `INSERT OR IGNORE INTO users (id, email, name, password_hash, password_salt, auth_provider, google_sub, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'email', NULL, NULL, ?, ?)`
    )
    .bind(id, normalized, displayName, params.passwordHash, params.passwordSalt, now, now)
    .run();

  if (Number(insertRes.meta?.changes ?? 0) === 0) {
    // Concurrent creation (e.g. Google OAuth row created right before bootstrap)
    const raced = await getUserByEmail(db, normalized);
    if (!raced || (raced.passwordHash && raced.passwordSalt)) {
      throw new Error('Administrator password has already been claimed. Please sign in normally.');
    }
    const updateRaced = await db
      .prepare(
        `UPDATE users
         SET name = ?, password_hash = ?, password_salt = ?, updated_at = ?
         WHERE id = ? AND (password_hash IS NULL OR password_salt IS NULL)`
      )
      .bind(displayName, params.passwordHash, params.passwordSalt, now, raced.id)
      .run();
    if (Number(updateRaced.meta?.changes ?? 0) === 0) {
      throw new Error('Administrator password has already been claimed. Please sign in normally.');
    }
    const updated = await getUserById(db, raced.id);
    if (!updated) throw new Error('Unable to load updated administrator record.');
    return toPublicAuthUser(updated, env);
  }

  const created = await getUserById(db, id);
  if (!created) {
    throw new Error('Unable to create administrator record.');
  }
  return toPublicAuthUser(created, env);
}

export async function getAppRuntimeConfig(db: D1Database): Promise<AppRuntimeConfig> {
  try {
    const row = await db
      .prepare(
        'SELECT payload_json, override_revision, updated_at, updated_by FROM app_config WHERE id = ?'
      )
      .bind('active')
      .first<{
        payload_json: string;
        override_revision: number;
        updated_at: string;
        updated_by: string | null;
      }>();

    if (!row) {
      return createDefaultAppRuntimeConfig();
    }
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

export async function saveAppRuntimeConfig(
  db: D1Database,
  nextConfig: unknown,
  updatedBy: string
): Promise<AppRuntimeConfig> {
  const existingRow = await db
    .prepare('SELECT payload_json, override_revision FROM app_config WHERE id = ?')
    .bind('active')
    .first<{ payload_json: string; override_revision: number }>();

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
    appUpdate:
      incomingObj.appUpdate !== undefined
        ? {
            ...(existingParsed.appUpdate ?? {}),
            ...incomingObj.appUpdate,
          }
        : existingParsed.appUpdate,
    overrideRevision: nextRevision,
    updatedAt: now,
    updatedBy,
  });

  await db
    .prepare(
      `INSERT INTO app_config (id, payload_json, override_revision, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         payload_json = excluded.payload_json,
         override_revision = excluded.override_revision,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`
    )
    .bind('active', JSON.stringify(normalized), nextRevision, now, updatedBy)
    .run();

  return normalized;
}

export async function resetAppRuntimeConfig(
  db: D1Database,
  updatedBy: string
): Promise<AppRuntimeConfig> {
  const existingRow = await db
    .prepare('SELECT override_revision FROM app_config WHERE id = ?')
    .bind('active')
    .first<{ override_revision: number }>();

  const nextRevision = (existingRow ? Number(existingRow.override_revision) || 1 : 1) + 1;
  const now = new Date().toISOString();
  const defaults = createDefaultAppRuntimeConfig();
  const resetConfig: AppRuntimeConfig = {
    ...defaults,
    overrideRevision: nextRevision,
    updatedAt: now,
    updatedBy,
  };

  await db.batch([
    db.prepare('DELETE FROM app_media WHERE key = ?').bind('brand_logo'),
    db
      .prepare(
        `INSERT INTO app_config (id, payload_json, override_revision, updated_at, updated_by)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           payload_json = excluded.payload_json,
           override_revision = excluded.override_revision,
           updated_at = excluded.updated_at,
           updated_by = excluded.updated_by`
      )
      .bind('active', JSON.stringify(resetConfig), nextRevision, now, updatedBy),
  ]);

  return resetConfig;
}

export async function saveBrandLogoMedia(
  db: D1Database,
  mimeType: string,
  dataBase64: string
): Promise<{ updatedAt: string }> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO app_media (key, mime_type, data_base64, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         mime_type = excluded.mime_type,
         data_base64 = excluded.data_base64,
         updated_at = excluded.updated_at`
    )
    .bind('brand_logo', mimeType, dataBase64, now)
    .run();
  return { updatedAt: now };
}

export async function getBrandLogoMedia(db: D1Database): Promise<{
  mimeType: string;
  dataBase64: string;
  updatedAt: string;
} | null> {
  try {
    const row = await db
      .prepare('SELECT mime_type, data_base64, updated_at FROM app_media WHERE key = ?')
      .bind('brand_logo')
      .first<{ mime_type: string; data_base64: string; updated_at: string }>();
    if (!row) return null;
    return {
      mimeType: row.mime_type,
      dataBase64: row.data_base64,
      updatedAt: row.updated_at,
    };
  } catch {
    return null;
  }
}

export async function deleteBrandLogoMedia(db: D1Database): Promise<void> {
  await db.prepare('DELETE FROM app_media WHERE key = ?').bind('brand_logo').run();
}

