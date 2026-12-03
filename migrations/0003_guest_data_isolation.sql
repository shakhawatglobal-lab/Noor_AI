-- Noor AI — Stage 2 Guest Snapshot Isolation & Edge Rate-Limiting Tables
-- Preserves all 14 original tables and migrated rows untouched while giving every
-- anonymous visitor isolated D1 guest persistence and shared edge rate limiting.

CREATE TABLE IF NOT EXISTS guest_data (
  guest_id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guest_data_updated_at
  ON guest_data(updated_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL
);
