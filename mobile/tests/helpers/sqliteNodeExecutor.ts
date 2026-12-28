import { DatabaseSync } from 'node:sqlite';
import type { SqliteExecutor, SqliteParam } from '../../src/platform/sqliteSchema';

export interface SqliteFaults {
  /** Jumlah panggilan COMMIT berikutnya yang gagal sebelum COMMIT benar-benar dijalankan. */
  throwOnCommit?: number;
  /** Jumlah panggilan COMMIT berikutnya yang sudah dijalankan lalu melempar error. */
  throwAfterCommit?: number;
  /** Jumlah penulisan ke kv berikutnya yang gagal. */
  throwOnKvWrite?: number;
  /** Jumlah penulisan ke device_preferences berikutnya yang gagal. */
  throwOnPreferenceWrite?: number;
  /** Jumlah BEGIN IMMEDIATE berikutnya yang gagal. */
  throwOnBegin?: number;
}

export interface NodeSqliteExecutor extends SqliteExecutor {
  faults: SqliteFaults;
  raw: DatabaseSync;
  close(): void;
}

function normalize(sql: string): string {
  return sql.trim().toLowerCase();
}

/** Adapter node:sqlite (Node 22.5+/24) dengan API async yang sama seperti expo-sqlite. */
export function createNodeSqliteExecutor(
  filename = ':memory:',
  faults: SqliteFaults = {},
): NodeSqliteExecutor {
  const db = new DatabaseSync(filename);
  return {
    faults,
    raw: db,
    close: () => db.close(),
    async execAsync(source: string): Promise<void> {
      const sql = normalize(source);
      if (sql === 'begin immediate' && (faults.throwOnBegin ?? 0) > 0) {
        faults.throwOnBegin = (faults.throwOnBegin ?? 0) - 1;
        throw new Error('SQLITE_IOERR: transaksi tidak dapat dimulai');
      }
      if (sql === 'commit' && (faults.throwOnCommit ?? 0) > 0) {
        faults.throwOnCommit = (faults.throwOnCommit ?? 0) - 1;
        throw new Error('SQLITE_FULL: database or disk is full');
      }
      db.exec(source);
      if (sql === 'commit' && (faults.throwAfterCommit ?? 0) > 0) {
        faults.throwAfterCommit = (faults.throwAfterCommit ?? 0) - 1;
        throw new Error('Crash setelah COMMIT sebelum hasil dikembalikan');
      }
    },
    async runAsync(source: string, params: SqliteParam[]): Promise<unknown> {
      const sql = normalize(source);
      if (sql.startsWith('insert into kv') && (faults.throwOnKvWrite ?? 0) > 0) {
        faults.throwOnKvWrite = (faults.throwOnKvWrite ?? 0) - 1;
        throw new Error('SQLITE_FULL: database or disk is full');
      }
      if (
        sql.startsWith('insert into device_preferences') &&
        (faults.throwOnPreferenceWrite ?? 0) > 0
      ) {
        faults.throwOnPreferenceWrite = (faults.throwOnPreferenceWrite ?? 0) - 1;
        throw new Error('SQLITE_FULL: database or disk is full');
      }
      return db.prepare(source).run(...params);
    },
    async getFirstAsync<T = unknown>(source: string, params: SqliteParam[] = []): Promise<T | null> {
      const row = db.prepare(source).get(...params);
      return row === undefined ? null : ({ ...row } as T);
    },
  };
}
