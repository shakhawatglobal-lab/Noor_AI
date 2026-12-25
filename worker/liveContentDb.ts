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

interface LiveContentStateRow {
  quran_revision: number;
  quran_surah_revisions_json: string;
  active_pronunciation_revision: number | null;
  previous_pronunciation_revision: number | null;
  updated_at: string;
  updated_by: string | null;
}

interface PronunciationDatasetRow {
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

function defaultBundledPronunciationManifest(): PronunciationDatasetManifest {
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

function rowToManifest(row: PronunciationDatasetRow): PronunciationDatasetManifest {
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

function rowToSummary(row: PronunciationDatasetRow): PronunciationDatasetRevisionSummary {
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

function cleanShortText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

async function readStateRow(db: D1Database): Promise<LiveContentStateRow | null> {
  try {
    const row = await db
      .prepare(
        `SELECT quran_revision, quran_surah_revisions_json, active_pronunciation_revision,
                previous_pronunciation_revision, updated_at, updated_by
         FROM live_content_state WHERE id = ?`
      )
      .bind('active')
      .first<LiveContentStateRow>();
    return row ?? null;
  } catch {
    return null;
  }
}

export async function getLiveContentManifest(db: D1Database): Promise<LiveContentManifest> {
  const state = await readStateRow(db);
  if (!state) {
    return {
      quranRevision: 1,
      quranSurahRevisions: {},
      updatedAt: '2026-01-01T00:00:00.000Z',
      pronunciation: defaultBundledPronunciationManifest(),
    };
  }

  let surahRevs: Record<string, number> = {};
  try {
    surahRevs = normalizeSurahRevisionMap(JSON.parse(state.quran_surah_revisions_json));
  } catch {
    surahRevs = {};
  }

  let pronunciation = defaultBundledPronunciationManifest();
  if (
    typeof state.active_pronunciation_revision === 'number' &&
    state.active_pronunciation_revision > 0
  ) {
    try {
      const dsRow = await db
        .prepare(
          `SELECT revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
                  chunk_count, source_label, notes, is_active, published_at, published_by
           FROM pronunciation_datasets WHERE revision = ?`
        )
        .bind(state.active_pronunciation_revision)
        .first<PronunciationDatasetRow>();
      if (dsRow) {
        pronunciation = rowToManifest(dsRow);
      }
    } catch {
      // keep bundled baseline manifest on transient read error
    }
  }

  return {
    quranRevision: Math.max(1, Number(state.quran_revision) || 1),
    quranSurahRevisions: surahRevs,
    updatedAt: state.updated_at || '2026-01-01T00:00:00.000Z',
    pronunciation,
  };
}

export function manifestToAppContentVersions(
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

export async function getAdminLiveContentStatus(
  db: D1Database
): Promise<AdminLiveContentStatus> {
  const [manifest, state] = await Promise.all([
    getLiveContentManifest(db),
    readStateRow(db),
  ]);

  let history: PronunciationDatasetRevisionSummary[] = [];
  try {
    const { results } = await db
      .prepare(
        `SELECT revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
                chunk_count, source_label, notes, is_active, published_at, published_by
         FROM pronunciation_datasets ORDER BY revision DESC LIMIT 12`
      )
      .all<PronunciationDatasetRow>();
    history = (results ?? []).map(rowToSummary);
  } catch {
    history = [];
  }

  return {
    manifest,
    previousPronunciationRevision: state?.previous_pronunciation_revision ?? null,
    history,
    clientDownloadTrackingAvailable: false,
    storageBackend: 'd1-chunked',
  };
}

export async function bumpQuranContentRevision(
  db: D1Database,
  options: { surahNumbers?: number[]; updatedBy: string }
): Promise<LiveContentManifest> {
  const state = await readStateRow(db);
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
    // Global bump: advance baseline revision and ensure every per-surah entry is superseded
    nextGlobalRev += 1;
    for (const key of Object.keys(surahRevs)) {
      if (surahRevs[key] < nextGlobalRev) {
        surahRevs[key] = nextGlobalRev;
      }
    }
  } else {
    for (const sNum of validSurahs) {
      const currentForSurah = Math.max(nextGlobalRev, surahRevs[String(sNum)] || 1);
      surahRevs[String(sNum)] = currentForSurah + 1;
    }
  }

  await db
    .prepare(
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
    )
    .bind(
      'active',
      nextGlobalRev,
      JSON.stringify(surahRevs),
      state?.active_pronunciation_revision ?? null,
      state?.previous_pronunciation_revision ?? null,
      now,
      options.updatedBy
    )
    .run();

  // Invalidate only the bumped Surahs inside D1 server cache (never touches user data!)
  if (validSurahs.length > 0) {
    const deleteStmts = validSurahs.map((s) =>
      db.prepare('DELETE FROM quran_surah_cache WHERE surah_number = ?').bind(s)
    );
    await db.batch(deleteStmts).catch(() => {});
  } else {
    await db.prepare('DELETE FROM quran_surah_cache').run().catch(() => {});
  }

  return getLiveContentManifest(db);
}

export async function publishPronunciationDataset(
  db: D1Database,
  params: {
    datasetVersion: unknown;
    sourceLabel?: unknown;
    notes?: unknown;
    payload: unknown;
    publishedBy: string;
  }
): Promise<{ status: AdminLiveContentStatus; published: PronunciationDatasetManifest }> {
  const version = cleanShortText(params.datasetVersion, 48);
  if (!version || !/^[a-zA-Z0-9._-]+$/.test(version)) {
    throw new Error(
      'Dataset version is required and may only contain letters, numbers, dots, hyphens, and underscores.'
    );
  }

  const validation = validateBengaliPronunciationDataset(params.payload);
  if (!validation.valid || !validation.canonicalJson) {
    throw new Error(validation.error || 'Pronunciation dataset failed schema validation.');
  }

  const sourceLabel = cleanShortText(params.sourceLabel, 120);
  const notes = cleanShortText(params.notes, 300);
  const sha256 = await sha256HexFromString(validation.canonicalJson);
  const chunks = splitDatasetIntoChunks(validation.canonicalJson);
  const now = new Date().toISOString();

  const [state, maxRevRow] = await Promise.all([
    readStateRow(db),
    db
      .prepare('SELECT MAX(revision) AS max_rev FROM pronunciation_datasets')
      .first<{ max_rev: number | null }>(),
  ]);

  // Remote revisions always start strictly higher than the bundled baseline revision (1)
  const highestExisting = Math.max(
    BUNDLED_PRONUNCIATION_REVISION,
    Number(maxRevRow?.max_rev) || BUNDLED_PRONUNCIATION_REVISION,
    Number(state?.active_pronunciation_revision) || BUNDLED_PRONUNCIATION_REVISION
  );
  const nextRevision = highestExisting + 1;
  const previousRevision = state?.active_pronunciation_revision ?? null;

  // Step 1: Write dataset chunks first so the revision is never visible before bytes are complete
  for (let i = 0; i < chunks.length; i++) {
    await db
      .prepare(
        `INSERT INTO pronunciation_dataset_chunks (revision, chunk_index, chunk_data)
         VALUES (?, ?, ?)`
      )
      .bind(nextRevision, i, chunks[i])
      .run();
  }

  // Step 2: Insert dataset metadata and flip active pointer atomically
  await db.batch([
    db.prepare('UPDATE pronunciation_datasets SET is_active = 0 WHERE is_active = 1'),
    db
      .prepare(
        `INSERT INTO pronunciation_datasets (
           revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
           chunk_count, source_label, notes, is_active, published_at, published_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .bind(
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
      ),
    db
      .prepare(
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
      )
      .bind(
        'active',
        Math.max(1, Number(state?.quran_revision) || 1),
        state?.quran_surah_revisions_json ?? '{}',
        nextRevision,
        previousRevision,
        now,
        params.publishedBy
      ),
  ]);

  const status = await getAdminLiveContentStatus(db);
  return { status, published: status.manifest.pronunciation };
}

export async function rollbackPronunciationDataset(
  db: D1Database,
  options: { targetRevision?: number | null; useBundled?: boolean; updatedBy: string }
): Promise<AdminLiveContentStatus> {
  const state = await readStateRow(db);
  const now = new Date().toISOString();
  const currentActive = state?.active_pronunciation_revision ?? null;

  if (options.useBundled) {
    await db.batch([
      db.prepare('UPDATE pronunciation_datasets SET is_active = 0 WHERE is_active = 1'),
      db
        .prepare(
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
        )
        .bind(
          'active',
          Math.max(1, Number(state?.quran_revision) || 1),
          state?.quran_surah_revisions_json ?? '{}',
          currentActive,
          now,
          options.updatedBy
        ),
    ]);
    return getAdminLiveContentStatus(db);
  }

  const desiredRevision =
    typeof options.targetRevision === 'number' && Number.isInteger(options.targetRevision)
      ? options.targetRevision
      : state?.previous_pronunciation_revision ?? null;

  if (!desiredRevision || desiredRevision <= 0) {
    throw new Error('No previous remote dataset revision is available to roll back to.');
  }

  const targetRow = await db
    .prepare(
      `SELECT revision, chunk_count FROM pronunciation_datasets WHERE revision = ?`
    )
    .bind(desiredRevision)
    .first<{ revision: number; chunk_count: number }>();

  if (!targetRow) {
    throw new Error(`Pronunciation dataset revision #${desiredRevision} was not found.`);
  }

  await db.batch([
    db.prepare('UPDATE pronunciation_datasets SET is_active = 0 WHERE is_active = 1'),
    db
      .prepare('UPDATE pronunciation_datasets SET is_active = 1 WHERE revision = ?')
      .bind(desiredRevision),
    db
      .prepare(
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
      )
      .bind(
        'active',
        Math.max(1, Number(state?.quran_revision) || 1),
        state?.quran_surah_revisions_json ?? '{}',
        desiredRevision,
        currentActive !== desiredRevision ? currentActive : state?.previous_pronunciation_revision ?? null,
        now,
        options.updatedBy
      ),
  ]);

  return getAdminLiveContentStatus(db);
}

export async function getPronunciationDatasetPayload(
  db: D1Database,
  requestedRevision?: number | null
): Promise<{
  manifest: PronunciationDatasetManifest;
  jsonText: string;
} | null> {
  let targetRevision = requestedRevision ?? null;
  if (!targetRevision) {
    const state = await readStateRow(db);
    targetRevision = state?.active_pronunciation_revision ?? null;
  }
  if (!targetRevision || targetRevision <= 0) {
    return null;
  }

  const meta = await db
    .prepare(
      `SELECT revision, dataset_version, surah_count, ayah_count, byte_size, sha256,
              chunk_count, source_label, notes, is_active, published_at, published_by
       FROM pronunciation_datasets WHERE revision = ?`
    )
    .bind(targetRevision)
    .first<PronunciationDatasetRow>();

  if (!meta) return null;

  const { results } = await db
    .prepare(
      `SELECT chunk_index, chunk_data FROM pronunciation_dataset_chunks
       WHERE revision = ? ORDER BY chunk_index ASC`
    )
    .bind(targetRevision)
    .all<{ chunk_index: number; chunk_data: string }>();

  const rows = results ?? [];
  if (rows.length === 0 || rows.length !== Number(meta.chunk_count)) {
    throw new Error(`Pronunciation dataset revision #${targetRevision} is incomplete.`);
  }

  const jsonText = rows.map((r) => r.chunk_data).join('');
  return {
    manifest: rowToManifest(meta),
    jsonText,
  };
}
