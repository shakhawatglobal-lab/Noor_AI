-- QALB — Admin Control Panel Runtime Config & Brand Media Migration
-- Additive migration only; preserves all existing D1 tables, rows, and migrations 0001..0004.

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
