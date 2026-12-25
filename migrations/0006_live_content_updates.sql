-- QALB — Smart Live Content Update System Migration
-- Additive migration only; preserves all existing D1 tables, rows, and migrations 0001..0005.
-- Stores Quran content revision metadata and versioned Bengali pronunciation datasets
-- chunked safely below D1's per-row size limit so rollbacks are instant and no new R2 bucket is required.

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
