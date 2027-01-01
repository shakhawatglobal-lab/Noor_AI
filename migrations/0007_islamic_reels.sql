-- QALB Islamic Reels — Phase 1 Additive D1 Migration
-- Preserves all existing tables, rows, and migrations 0001..0006.
-- Stores metadata ONLY (never video files, streams, or proxied media).

CREATE TABLE IF NOT EXISTS reel_categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  label_en TEXT NOT NULL,
  label_bn TEXT NOT NULL,
  label_ar TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reels (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('youtube', 'facebook')),
  provider_video_id TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'admin_curated'
    CHECK (source_type IN ('admin_curated', 'youtube_api', 'facebook_page_api')),
  source_url TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  embed_url TEXT NOT NULL,
  embed_supported INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  description TEXT,
  creator_name TEXT,
  creator_url TEXT,
  thumbnail_url TEXT,
  duration_seconds INTEGER,
  language TEXT NOT NULL DEFAULT 'en',
  category_slug TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'disabled')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  moderation_note TEXT,
  approved_at TEXT,
  approved_by TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT,
  UNIQUE (provider, provider_video_id)
);

CREATE INDEX IF NOT EXISTS idx_reels_public_feed
  ON reels (status, is_featured DESC, published_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_reels_category_feed
  ON reels (category_slug, status, is_featured DESC, published_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_reels_status_created
  ON reels (status, created_at DESC);

CREATE TABLE IF NOT EXISTS reel_reports (
  id TEXT PRIMARY KEY,
  reel_id TEXT NOT NULL,
  reason TEXT NOT NULL
    CHECK (reason IN ('inappropriate', 'misleading', 'copyright', 'broken_embed', 'spam', 'other')),
  details TEXT,
  reporter_key TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewed', 'dismissed', 'actioned')),
  resolution_note TEXT,
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  resolved_by TEXT,
  FOREIGN KEY (reel_id) REFERENCES reels (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reel_reports_status
  ON reel_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reel_reports_reel
  ON reel_reports (reel_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reel_discovery_sources (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('youtube', 'facebook')),
  source_kind TEXT NOT NULL
    CHECK (source_kind IN ('youtube_keyword', 'youtube_channel', 'youtube_playlist', 'facebook_page')),
  label TEXT NOT NULL,
  query_or_id TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  max_items_per_run INTEGER NOT NULL DEFAULT 10,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  last_status TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reel_discovery_jobs (
  id TEXT PRIMARY KEY,
  source_id TEXT,
  provider TEXT NOT NULL CHECK (provider IN ('youtube', 'facebook')),
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'failed', 'skipped')),
  candidates_found INTEGER NOT NULL DEFAULT 0,
  candidates_inserted INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  FOREIGN KEY (source_id) REFERENCES reel_discovery_sources (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_reel_discovery_jobs_started
  ON reel_discovery_jobs (started_at DESC);

CREATE TABLE IF NOT EXISTS reel_admin_settings (
  id TEXT PRIMARY KEY,
  reels_enabled INTEGER NOT NULL DEFAULT 1,
  discovery_enabled INTEGER NOT NULL DEFAULT 0,
  discovery_interval_hours INTEGER NOT NULL DEFAULT 12,
  max_pending_per_run INTEGER NOT NULL DEFAULT 25,
  max_total_pending_queue INTEGER NOT NULL DEFAULT 200,
  require_manual_approval INTEGER NOT NULL DEFAULT 1,
  auto_hide_report_threshold INTEGER NOT NULL DEFAULT 5,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

-- Seed default categories idempotently (safe to re-run)
INSERT OR IGNORE INTO reel_categories (id, slug, label_en, label_bn, label_ar, sort_order, is_active, created_at, updated_at)
VALUES
  ('cat-for-you', 'for-you', 'For You', 'আপনার জন্য', 'لك', 0, 1, '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z'),
  ('cat-quran', 'quran', 'Quran', 'কুরআন', 'القرآن', 10, 1, '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z'),
  ('cat-hadith', 'hadith', 'Hadith', 'হাদিস', 'الحديث', 20, 1, '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z'),
  ('cat-dua', 'dua', 'Dua', 'দোয়া', 'الدعاء', 30, 1, '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z'),
  ('cat-reminders', 'reminders', 'Reminders', 'স্মরণ', 'تذكير', 40, 1, '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z'),
  ('cat-islamic-stories', 'islamic-stories', 'Islamic Stories', 'ইসলামিক গল্প', 'قصص إسلامية', 50, 1, '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z');

-- Seed default admin settings row (automatic discovery strictly OFF in Phase 1)
INSERT OR IGNORE INTO reel_admin_settings (
  id, reels_enabled, discovery_enabled, discovery_interval_hours,
  max_pending_per_run, max_total_pending_queue, require_manual_approval,
  auto_hide_report_threshold, updated_at, updated_by
)
VALUES (
  'default', 1, 0, 12,
  25, 200, 1,
  5, '2027-01-01T00:00:00.000Z', 'system'
);
