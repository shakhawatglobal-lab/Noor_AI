-- Noor AI Stage 3: Web Push Subscriptions & Deduplicated Scheduled Delivery Log
-- Additive migration only; preserves all existing tables and migrations 0001..0003.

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
