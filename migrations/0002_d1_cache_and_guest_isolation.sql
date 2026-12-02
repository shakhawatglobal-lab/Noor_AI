-- Noor AI — Cloudflare D1 Edge Cache & Guest Isolation Migration (Stage 1)
-- Extends D1 without breaking or altering existing rows:
--   1. Replaces filesystem data/quran-cache/surah-*-v2.json with D1 storage.
--   2. Adds edge-safe OAuth CSRF state storage (optional alongside HMAC state).
--   3. Scopes AI conversations/messages by guest_id so anonymous visitors remain isolated.

-- 1. Verified Quran Surah Cache (replaces local disk data/quran-cache/)
CREATE TABLE IF NOT EXISTS quran_surah_cache (
  surah_number INTEGER PRIMARY KEY,
  payload_json TEXT NOT NULL,
  source_version TEXT NOT NULL DEFAULT 'v2',
  updated_at TEXT NOT NULL
);

-- 2. Short-lived Google OAuth CSRF State Store (stateless edge safety)
CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  frontend_origin TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at
  ON oauth_states(expires_at);

-- 3. Guest Isolation Columns on AI Chat Conversations & Messages
-- Existing legacy rows safely keep guest_id = 'default'; Stage 2 Workers will
-- isolate every anonymous visitor by a client-scoped guest_id / signed token.
ALTER TABLE chat_conversations
  ADD COLUMN guest_id TEXT NOT NULL DEFAULT 'default';

CREATE INDEX IF NOT EXISTS idx_chat_conversations_guest_updated
  ON chat_conversations(guest_id, updated_at DESC);

ALTER TABLE chat_messages
  ADD COLUMN guest_id TEXT NOT NULL DEFAULT 'default';

CREATE INDEX IF NOT EXISTS idx_chat_messages_guest_conv_created
  ON chat_messages(guest_id, conversation_id, created_at ASC);
