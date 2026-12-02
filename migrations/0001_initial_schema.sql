-- Noor AI — Cloudflare D1 Initial Schema Migration (Stage 1)
-- Preserves all 14 existing SQLite tables, columns, primary keys, unique constraints,
-- and foreign-key relationships from data/noor.db, plus D1 performance indexes.
-- Note: D1 manages durability/WAL internally; file PRAGMAs and BEGIN/COMMIT are omitted.

-- 1. User Preferences (singleton 'default' row for local/legacy compatibility)
CREATE TABLE IF NOT EXISTS user_preferences (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 2. Bookmarks (ayah, dua, hadith, ai_answer)
CREATE TABLE IF NOT EXISTS bookmarks (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_created_at
  ON bookmarks(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookmarks_type_created
  ON bookmarks(type, created_at DESC);

-- 3. Favorites (dua, hadith, ayah)
CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_favorites_created_at
  ON favorites(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_favorites_type_created
  ON favorites(type, created_at DESC);

-- 4. Quran Reading Progress
CREATE TABLE IF NOT EXISTS reading_progress (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 5. Daily Salah Tracker Logs
CREATE TABLE IF NOT EXISTS prayer_logs (
  date_key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prayer_logs_date_key
  ON prayer_logs(date_key DESC);

-- 6. Digital Tasbih Counters (includes migrated sort_order column)
CREATE TABLE IF NOT EXISTS tasbih_items (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_tasbih_items_sort
  ON tasbih_items(sort_order ASC, updated_at ASC);

-- 7. AI Assistant Conversations
CREATE TABLE IF NOT EXISTS chat_conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_updated
  ON chat_conversations(updated_at DESC);

-- 8. AI Assistant Messages (includes migrated conversation_id column)
CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  conversation_id TEXT NOT NULL DEFAULT 'conv-default'
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_created
  ON chat_messages(conversation_id, created_at ASC);

-- 9. AI Usage & Latency Telemetry Logs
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

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created
  ON ai_usage_logs(created_at DESC);

-- 10. Quiz Attempt History
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_created
  ON quiz_attempts(created_at DESC);

-- 11. Islamic Learning Module Progress
CREATE TABLE IF NOT EXISTS learning_progress (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 12. Optional Accounts (Email/Password + Google OAuth)
-- Preserves existing password_hash (128-char scrypt hex or future prefixed PBKDF2) & password_salt verbatim.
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

-- 13. Account Sessions (hashed Bearer/cookie session tokens)
CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id
  ON user_sessions(user_id);

CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at
  ON user_sessions(expires_at);

-- 14. Per-Account Cloud Sync Snapshot
CREATE TABLE IF NOT EXISTS user_data (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
