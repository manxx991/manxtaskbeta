import { CORRUPT_BACKUP_KEY, LEGACY_BACKUP_KEY, LEGACY_KEY, STORAGE_KEY, selectBackupText, selectCorruptRaw } from '@manxtask/core/storageKeys';

export type SqliteParam = string | number | null;

/** Subset of expo-sqlite's async API used by storage; tests supply a node:sqlite-backed driver. */
export interface SqliteExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqliteParam[]): Promise<unknown>;
  getFirstAsync<T = unknown>(source: string, params?: SqliteParam[]): Promise<T | null>;
}

export const SQLITE_SCHEMA_VERSION = 2;

export const SQLITE_PRAGMAS = [
  'PRAGMA journal_mode = WAL',
  'PRAGMA synchronous = FULL',
  'PRAGMA busy_timeout = 5000',
  'PRAGMA foreign_keys = ON',
] as const;

export const SQLITE_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS kv (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS device_preferences (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS device_state (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
] as const;

const transactionChains = new WeakMap<SqliteExecutor, Promise<void>>();

/**
 * Menjalankan BEGIN IMMEDIATE ...
COMMIT pada satu koneksi secara berurutan.
expo-sqlite memakai satu koneksi, jadi transaksi yang dimulai bersamaan (mis.
deviceId effect vs commit UI) dapat gagal dengan 'cannot start a transaction within a transaction'.
*/
export function runExclusiveTransaction<T>(executor: SqliteExecutor, work: () => Promise<T>): Promise<T> {
  const previous = transactionChains.get(executor) ?? Promise.resolve();
  const run = previous.then(async () => {
    await executor.execAsync('BEGIN IMMEDIATE');
    try {
      const result = await work();
      await executor.execAsync('COMMIT');
      return result;
    } catch (error) {
      try {
        await executor.execAsync('ROLLBACK');
      } catch {
        // Tidak ada transaksi aktif untuk di-rollback.
      }
      throw error;
    }
  });
  transactionChains.set(executor, run.then(() => undefined, () => undefined));
  return run;
}

const schemaPromises = new WeakMap<SqliteExecutor, Promise<void>>();

/**
 * Menyiapkan PRAGMA dan skema sekali per koneksi. Idempoten lewat PRAGMA user_version;
 * kegagalan tidak di-cache agar percobaan load berikutnya bisa pulih.
 */
export function ensureSqliteSchema(executor: SqliteExecutor): Promise<void> {
  const cached = schemaPromises.get(executor);
  if (cached) return cached;
  const promise = createSchema(executor).catch((error) => {
    schemaPromises.delete(executor);
    throw error;
  });
  schemaPromises.set(executor, promise);
  return promise;
}

async function createSchema(executor: SqliteExecutor): Promise<void> {
  for (const pragma of SQLITE_PRAGMAS) await executor.execAsync(pragma);
  const row = await executor.getFirstAsync<{ user_version?: number }>('PRAGMA user_version');
  const version = typeof row?.user_version === 'number' ? row.user_version : 0;
  if (version > SQLITE_SCHEMA_VERSION) {
    throw new Error(`Versi skema SQLite ${version} lebih baru dari yang didukung (${SQLITE_SCHEMA_VERSION}).`);
  }
  if (version === SQLITE_SCHEMA_VERSION) return;

  // Migrasi bertahap aman: semua tabel memakai CREATE TABLE IF NOT EXISTS dan hanya
  // menambahkan tabel baru (v1 -> v2: device_state), tanpa menyentuh data yang ada.
  await runExclusiveTransaction(executor, async () => {
    for (const statement of SQLITE_SCHEMA_STATEMENTS) await executor.execAsync(statement);
    await executor.runAsync(
      `INSERT INTO meta(key, value) VALUES ('schema_version', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [String(SQLITE_SCHEMA_VERSION)],
    );
    await executor.execAsync(`PRAGMA user_version = ${SQLITE_SCHEMA_VERSION}`);
  });
}

export async function readKv(executor: SqliteExecutor, key: string): Promise<string | null> {
  const row = await executor.getFirstAsync<{ value?: string }>(
    'SELECT value FROM kv WHERE key = ? LIMIT 1',
    [key],
  );
  return typeof row?.value === 'string' ? row.value : null;
}

export async function writeKv(executor: SqliteExecutor, key: string, value: string): Promise<void> {
  await executor.runAsync(
    `INSERT INTO kv(key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, new Date().toISOString()],
  );
}

/** Menulis satu key dalam transaksi sendiri: true hanya setelah COMMIT sukses. */
export async function writeKvAtomic(executor: SqliteExecutor, key: string, value: string): Promise<boolean> {
  try {
    await runExclusiveTransaction(executor, async () => {
      await writeKv(executor, key, value);
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteKvAtomic(executor: SqliteExecutor, key: string): Promise<boolean> {
  try {
    await runExclusiveTransaction(executor, async () => {
      await executor.runAsync('DELETE FROM kv WHERE key = ?', [key]);
    });
    return true;
  } catch {
    return false;
  }
}

export { CORRUPT_BACKUP_KEY, LEGACY_BACKUP_KEY, LEGACY_KEY, STORAGE_KEY, selectBackupText, selectCorruptRaw };
