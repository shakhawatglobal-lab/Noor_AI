import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'noor.db');
const BACKUP_PATH = path.join(DATA_DIR, `noor_backup_${Date.now()}.db`);

console.log('1. Database path identification:');
console.log(`   - DATA_DIR: ${DATA_DIR}`);
console.log(`   - DB_PATH: ${DB_PATH}`);
console.log(`   - Exists: ${fs.existsSync(DB_PATH)}`);

if (fs.existsSync(DB_PATH)) {
  const stats = fs.statSync(DB_PATH);
  console.log(`   - Size: ${stats.size} bytes`);

  // Create verified backup
  fs.copyFileSync(DB_PATH, BACKUP_PATH);
  const backupStats = fs.statSync(BACKUP_PATH);
  console.log(`2. Verified Backup Created: ${BACKUP_PATH} (${backupStats.size} bytes)`);

  // Check integrity on the backup copy first (or original)
  try {
    const db = new DatabaseSync(BACKUP_PATH);
    const res = db.prepare('PRAGMA integrity_check').all();
    console.log('3. PRAGMA integrity_check result:', res);
    db.close();
  } catch (err) {
    console.error('3. Integrity check failed or threw error:', err);
  }

  // Check table list and row counts
  try {
    const db = new DatabaseSync(BACKUP_PATH);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>;
    console.log('4. Tables present in database:', tables.map(t => t.name));
    for (const t of tables) {
      try {
        const count = db.prepare(`SELECT COUNT(*) as cnt FROM "${t.name}"`).get() as { cnt: number };
        console.log(`   - Table "${t.name}": ${count.cnt} rows`);
      } catch (e) {
        console.log(`   - Table "${t.name}": failed to count rows (${e instanceof Error ? e.message : e})`);
      }
    }
    db.close();
  } catch (err) {
    console.error('4. Failed to inspect tables:', err);
  }
} else {
  console.log('Database file not found at DB_PATH.');
}
