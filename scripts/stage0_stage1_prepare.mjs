import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'data');
const SNAPSHOT_DIR = path.join(DATA_DIR, 'migration_snapshot');
const MIGRATIONS_DIR = path.join(ROOT, 'migrations');
const QURAN_CACHE_DIR = path.join(DATA_DIR, 'quran-cache');

const ORIG_DB = path.join(DATA_DIR, 'noor.db');
const ORIG_WAL = path.join(DATA_DIR, 'noor.db-wal');
const ORIG_SHM = path.join(DATA_DIR, 'noor.db-shm');

const STAGING_DB = path.join(SNAPSHOT_DIR, '.staging_copy.db');
const STAGING_WAL = path.join(SNAPSHOT_DIR, '.staging_copy.db-wal');
const STAGING_SHM = path.join(SNAPSHOT_DIR, '.staging_copy.db-shm');

const SNAPSHOT_DB = path.join(SNAPSHOT_DIR, 'noor_snapshot.db');
const VERIFY_DB = path.join(SNAPSHOT_DIR, 'd1_dry_run_verify.db');
const SEED_DATA_SQL = path.join(SNAPSHOT_DIR, 'seed_from_snapshot.sql');
const SEED_QURAN_SQL = path.join(SNAPSHOT_DIR, 'seed_quran_cache.sql');
const MANIFEST_JSON = path.join(SNAPSHOT_DIR, 'snapshot_manifest.json');

// Ordered in foreign-key parent -> child order for safe D1 import
const TABLE_EXPORT_ORDER = [
  'user_preferences',
  'bookmarks',
  'favorites',
  'reading_progress',
  'prayer_logs',
  'tasbih_items',
  'chat_conversations',
  'chat_messages',
  'ai_usage_logs',
  'quiz_attempts',
  'learning_progress',
  'users',
  'user_sessions',
  'user_data',
];

function fileFingerprint(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  const st = fs.statSync(filePath);
  return {
    path: path.relative(ROOT, filePath),
    size: st.size,
    mtimeIso: st.mtime.toISOString(),
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
  };
}

function sqlLiteral(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) throw new Error(`Non-finite numeric value: ${val}`);
    return String(val);
  }
  if (typeof val === 'bigint') return val.toString();
  if (val instanceof Uint8Array) {
    return `X'${Buffer.from(val).toString('hex')}'`;
  }
  const str = String(val);
  return `'${str.replace(/'/g, "''")}'`;
}

function inspectDatabase(dbPath) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const integrity = db.prepare('PRAGMA integrity_check').all();
    const fkCheck = db.prepare('PRAGMA foreign_key_check').all();
    const tables = db
      .prepare(
        "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      )
      .all();

    const tableDetails = {};
    for (const t of tables) {
      const countRow = db.prepare(`SELECT COUNT(*) AS count FROM "${t.name}"`).get();
      const columns = db.prepare(`PRAGMA table_info("${t.name}")`).all();
      const foreignKeys = db.prepare(`PRAGMA foreign_key_list("${t.name}")`).all();
      const indexes = db.prepare(`PRAGMA index_list("${t.name}")`).all();
      tableDetails[t.name] = {
        rowCount: Number(countRow.count),
        ddl: t.sql,
        columns,
        foreignKeys,
        indexes,
      };
    }
    return { integrity, fkCheck, tableDetails };
  } finally {
    db.close();
  }
}

function assertD1SqlCompatible(sqlText, fileLabel) {
  const forbiddenPatterns = [
    { name: 'BEGIN TRANSACTION', re: /\bBEGIN\s+(?:IMMEDIATE|EXCLUSIVE|DEFERRED|TRANSACTION)\b/i },
    { name: 'COMMIT', re: /(?:^|;\s*)COMMIT\s*;/im },
    { name: 'ROLLBACK', re: /(?:^|;\s*)ROLLBACK\s*;/im },
    { name: 'PRAGMA journal_mode', re: /\bPRAGMA\s+journal_mode\b/i },
    { name: 'sqlite_sequence', re: /\bsqlite_sequence\b/i },
    { name: 'ATTACH DATABASE', re: /\bATTACH\s+DATABASE\b/i },
  ];
  for (const check of forbiddenPatterns) {
    if (check.re.test(sqlText)) {
      throw new Error(`D1 incompatibility detected in ${fileLabel}: ${check.name}`);
    }
  }
}

async function main() {
  if (!fs.existsSync(ORIG_DB)) {
    throw new Error(`Original database not found: ${ORIG_DB}`);
  }
  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });

  // 1. Capture baseline fingerprints of original DB + WAL before touching anything
  const baselineOrigDb = fileFingerprint(ORIG_DB);
  const baselineOrigWal = fileFingerprint(ORIG_WAL);
  console.log('[Stage 0] Baseline original DB:', baselineOrigDb);
  console.log('[Stage 0] Baseline original WAL:', baselineOrigWal);

  // 2. Copy original DB + WAL + SHM cleanly to temporary staging files via OS file copy
  for (const tempFile of [STAGING_DB, STAGING_WAL, STAGING_SHM, SNAPSHOT_DB, VERIFY_DB]) {
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
  }
  fs.copyFileSync(ORIG_DB, STAGING_DB);
  if (fs.existsSync(ORIG_WAL)) fs.copyFileSync(ORIG_WAL, STAGING_WAL);
  if (fs.existsSync(ORIG_SHM)) fs.copyFileSync(ORIG_SHM, STAGING_SHM);

  // 3. Checkpoint the COPY and use SQLite's backup() API to create a single clean consolidated snapshot
  const stagingHandle = new DatabaseSync(STAGING_DB);
  try {
    stagingHandle.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    await backup(stagingHandle, SNAPSHOT_DB);
  } finally {
    stagingHandle.close();
  }

  for (const tempFile of [STAGING_DB, STAGING_WAL, STAGING_SHM]) {
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
  }

  const snapshotInfo = inspectDatabase(SNAPSHOT_DB);
  const snapshotIntegrity =
    snapshotInfo.integrity.length === 1 && snapshotInfo.integrity[0].integrity_check === 'ok';
  if (!snapshotIntegrity) {
    throw new Error(`Snapshot integrity check failed: ${JSON.stringify(snapshotInfo.integrity)}`);
  }

  const snapshotTableNames = Object.keys(snapshotInfo.tableDetails).sort();
  const expectedTablesSorted = [...TABLE_EXPORT_ORDER].sort();
  if (JSON.stringify(snapshotTableNames) !== JSON.stringify(expectedTablesSorted)) {
    throw new Error(
      `Snapshot tables mismatch. Found=${snapshotTableNames.join(',')} Expected=${expectedTablesSorted.join(',')}`
    );
  }

  // 4. Generate deterministic D1 seed SQL from verified snapshot copy
  const snapshotRead = new DatabaseSync(SNAPSHOT_DB, { readOnly: true });
  const seedLines = [
    '-- Noor AI — Stage 1 Private Data Export from Verified Snapshot Copy',
    `-- Generated: ${new Date().toISOString()}`,
    '-- IMPORTANT: Do NOT commit this file to a public GitHub repository.',
    '',
  ];

  try {
    for (const table of TABLE_EXPORT_ORDER) {
      const cols = snapshotInfo.tableDetails[table].columns.map((c) => c.name);
      const rows = snapshotRead.prepare(`SELECT ${cols.map((c) => `"${c}"`).join(', ')} FROM "${table}"`).all();
      seedLines.push(`-- Table: ${table} (${rows.length} rows)`);
      for (const row of rows) {
        const vals = cols.map((c) => sqlLiteral(row[c]));
        seedLines.push(
          `INSERT OR REPLACE INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${vals.join(', ')});`
        );
      }
      seedLines.push('');
    }
  } finally {
    snapshotRead.close();
  }

  const seedSqlContent = seedLines.join('\n');
  assertD1SqlCompatible(seedSqlContent, 'seed_from_snapshot.sql');
  fs.writeFileSync(SEED_DATA_SQL, seedSqlContent, 'utf-8');

  // 5. Generate D1 Quran Cache seed SQL from existing data/quran-cache/surah-*-v2.json
  const quranSeedLines = [
    '-- Noor AI — Verified Quran Cache Seed for D1 (from data/quran-cache/*-v2.json)',
    `-- Generated: ${new Date().toISOString()}`,
    '',
  ];
  let quranCachedCount = 0;
  if (fs.existsSync(QURAN_CACHE_DIR)) {
    const files = fs.readdirSync(QURAN_CACHE_DIR).sort();
    for (const file of files) {
      const m = /^surah-(\d+)-v2\.json$/.exec(file);
      if (!m) continue;
      const surahNum = Number(m[1]);
      const fullPath = path.join(QURAN_CACHE_DIR, file);
      const rawJson = fs.readFileSync(fullPath, 'utf-8');
      JSON.parse(rawJson); // validate JSON integrity before embedding
      const nowIso = new Date().toISOString();
      const maxCharsPerStmt = 45000;
      if (rawJson.length <= maxCharsPerStmt) {
        quranSeedLines.push(
          `INSERT OR REPLACE INTO "quran_surah_cache" ("surah_number", "payload_json", "source_version", "updated_at") VALUES (${surahNum}, ${sqlLiteral(rawJson)}, 'v2', ${sqlLiteral(nowIso)});`
        );
      } else {
        const chunks = [];
        for (let i = 0; i < rawJson.length; i += maxCharsPerStmt) {
          let end = Math.min(i + maxCharsPerStmt, rawJson.length);
          // Avoid splitting a UTF-16 surrogate pair
          const code = rawJson.charCodeAt(end - 1);
          if (end < rawJson.length && code >= 0xd800 && code <= 0xdbff) {
            end -= 1;
          }
          chunks.push(rawJson.slice(i, end));
          i = end - maxCharsPerStmt;
        }
        quranSeedLines.push(
          `INSERT OR REPLACE INTO "quran_surah_cache" ("surah_number", "payload_json", "source_version", "updated_at") VALUES (${surahNum}, ${sqlLiteral(chunks[0])}, 'v2', ${sqlLiteral(nowIso)});`
        );
        for (let c = 1; c < chunks.length; c++) {
          quranSeedLines.push(
            `UPDATE "quran_surah_cache" SET "payload_json" = "payload_json" || ${sqlLiteral(chunks[c])} WHERE "surah_number" = ${surahNum};`
          );
        }
      }
      quranCachedCount++;
    }
  }
  const quranSeedContent = quranSeedLines.join('\n');
  assertD1SqlCompatible(quranSeedContent, 'seed_quran_cache.sql');
  fs.writeFileSync(SEED_QURAN_SQL, quranSeedContent, 'utf-8');

  // 6. Dry-run D1 validation against fresh clean SQLite DB
  const mig1 = fs.readFileSync(path.join(MIGRATIONS_DIR, '0001_initial_schema.sql'), 'utf-8');
  const mig2 = fs.readFileSync(
    path.join(MIGRATIONS_DIR, '0002_d1_cache_and_guest_isolation.sql'),
    'utf-8'
  );
  assertD1SqlCompatible(mig1, '0001_initial_schema.sql');
  assertD1SqlCompatible(mig2, '0002_d1_cache_and_guest_isolation.sql');

  const verifyHandle = new DatabaseSync(VERIFY_DB);
  try {
    verifyHandle.exec('PRAGMA foreign_keys = ON;');
    verifyHandle.exec(mig1);
    verifyHandle.exec(mig2);
    verifyHandle.exec(seedSqlContent);
    verifyHandle.exec(quranSeedContent);
  } finally {
    verifyHandle.close();
  }

  const verifyInfo = inspectDatabase(VERIFY_DB);
  const verifyIntegrity =
    verifyInfo.integrity.length === 1 && verifyInfo.integrity[0].integrity_check === 'ok';
  if (!verifyIntegrity) {
    throw new Error(`Dry-run D1 integrity check failed: ${JSON.stringify(verifyInfo.integrity)}`);
  }
  if (verifyInfo.fkCheck.length > 0) {
    throw new Error(`Dry-run D1 foreign_key_check failed: ${JSON.stringify(verifyInfo.fkCheck)}`);
  }

  const rowComparison = {};
  for (const table of TABLE_EXPORT_ORDER) {
    const before = snapshotInfo.tableDetails[table].rowCount;
    const after = verifyInfo.tableDetails[table]?.rowCount ?? -1;
    if (before !== after) {
      throw new Error(`Row count mismatch for ${table}: before=${before}, after=${after}`);
    }
    rowComparison[table] = { snapshotRows: before, d1DryRunRows: after, match: true };
  }

  // 7. Assert original DB + WAL files remained 100% unmodified
  const postOrigDb = fileFingerprint(ORIG_DB);
  const postOrigWal = fileFingerprint(ORIG_WAL);
  if (
    baselineOrigDb.sha256 !== postOrigDb.sha256 ||
    baselineOrigDb.size !== postOrigDb.size ||
    baselineOrigWal?.sha256 !== postOrigWal?.sha256 ||
    baselineOrigWal?.size !== postOrigWal?.size
  ) {
    throw new Error('Original database or WAL fingerprint changed unexpectedly!');
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    originalDbUnmodified: true,
    originalDb: postOrigDb,
    originalWal: postOrigWal,
    snapshotDb: fileFingerprint(SNAPSHOT_DB),
    snapshotIntegrity: snapshotInfo.integrity,
    d1DryRunIntegrity: verifyInfo.integrity,
    d1ForeignKeyCheck: verifyInfo.fkCheck,
    quranSurahCacheSeededCount: quranCachedCount,
    tableRowCounts: rowComparison,
    tableSchemas: snapshotInfo.tableDetails,
    d1ExtraTables: {
      quran_surah_cache: verifyInfo.tableDetails.quran_surah_cache?.rowCount ?? 0,
      oauth_states: verifyInfo.tableDetails.oauth_states?.rowCount ?? 0,
    },
  };
  fs.writeFileSync(MANIFEST_JSON, JSON.stringify(manifest, null, 2), 'utf-8');

  console.log('[Stage 0 & 1] SUCCESS');
  console.log('Original DB SHA-256 unchanged:', postOrigDb.sha256);
  console.log('Snapshot DB:', manifest.snapshotDb);
  console.log('Quran cache Surahs exported:', quranCachedCount);
  console.log('Row count parity (all 14 tables):', JSON.stringify(rowComparison));
}

main().catch((err) => {
  console.error('[Stage 0 & 1] FAILED:', err);
  process.exit(1);
});
