import type { AppState } from '@manxtask/core/types';
import { emptyState } from '@manxtask/core/types';
import { migrateState } from '@manxtask/core/migrate';
import type { LoadResult, StorageRepository } from '@manxtask/application/ports';
import {
  CORRUPT_BACKUP_KEY,
  LEGACY_BACKUP_KEY,
  LEGACY_KEY,
  STORAGE_KEY,
  deleteKvAtomic,
  ensureSqliteSchema,
  readKv,
  selectBackupText,
  selectCorruptRaw,
  writeKvAtomic,
  type SqliteExecutor,
} from './sqliteSchema';

export type SqliteExecutorProvider = () => Promise<SqliteExecutor>;

export interface SqliteStorageRepository extends StorageRepository {
  /** Development/QA only: tulis string mentah langsung ke kv untuk menguji layar data rusak. */
  writeRawForDevelopment(key: string, value: string): Promise<boolean>;
  /** Development/QA only: baca string mentah langsung dari kv. */
  readRawForDevelopment(key: string): Promise<string | null>;
}

/**
 * Implementasi StorageRepository berbasis SQLite (Opsi 1: satu dokumen AppState JSON
 * di tabel kv). Semantik LoadResult mengikuti adapter web, termasuk tidak menimpa data rusak.
 */
export function createSqliteStorageRepository(getExecutor: SqliteExecutorProvider): SqliteStorageRepository {
  const resolve = async (): Promise<SqliteExecutor> => {
    const executor = await getExecutor();
    await ensureSqliteSchema(executor);
    return executor;
  };

  const readKey = async (key: string): Promise<string | null> => readKv(await resolve(), key);

  const legacyAvailableFor = async (executor: SqliteExecutor): Promise<boolean> =>
    (await readKv(executor, LEGACY_BACKUP_KEY)) !== null || (await readKv(executor, LEGACY_KEY)) !== null;

  const corruptResult = async (
    executor: SqliteExecutor,
    raw: string,
    message: string,
  ): Promise<LoadResult> => ({
    state: structuredClone(emptyState),
    source: 'corrupt',
    corrupt: true,
    message,
    raw,
    persisted: false,
    legacyAvailable: await legacyAvailableFor(executor),
  });

  return {
    async load(): Promise<LoadResult> {
      const executor = await resolve();
      const stored = await readKv(executor, STORAGE_KEY);

      if (stored) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(stored);
        } catch {
          return corruptResult(
            executor,
            stored,
            'Data tersimpan bukan JSON yang sah. Data mentah tidak ditimpa.',
          );
        }
        const migrated = migrateState(parsed);
        if (migrated.corrupt) {
          return corruptResult(executor, stored, migrated.message ?? 'Data tersimpan tidak lengkap.');
        }
        let persisted = true;
        if (migrated.changed) {
          persisted = await writeKvAtomic(executor, STORAGE_KEY, JSON.stringify(migrated.state));
        }
        return {
          state: migrated.state,
          source: 'stored',
          corrupt: false,
          persisted,
          legacyAvailable: await legacyAvailableFor(executor),
          raw: stored,
        };
      }

      const legacy = await readKv(executor, LEGACY_KEY);
      if (legacy) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(legacy);
        } catch {
          return corruptResult(
            executor,
            legacy,
            'Data lama (v1) bukan JSON yang sah. Data mentah tidak ditimpa.',
          );
        }
        const migrated = migrateState(parsed);
        if (migrated.corrupt) {
          return corruptResult(executor, legacy, migrated.message ?? 'Data lama (v1) tidak lengkap.');
        }
        if ((await readKv(executor, LEGACY_BACKUP_KEY)) === null) {
          await writeKvAtomic(executor, LEGACY_BACKUP_KEY, legacy);
        }
        const persisted = await writeKvAtomic(executor, STORAGE_KEY, JSON.stringify(migrated.state));
        return {
          state: migrated.state,
          source: 'migrated',
          corrupt: false,
          persisted,
          legacyAvailable: true,
          raw: legacy,
        };
      }

      return {
        state: structuredClone(emptyState),
        source: 'empty',
        corrupt: false,
        persisted: true,
        legacyAvailable: await legacyAvailableFor(executor),
      };
    },

    async save(state: AppState): Promise<boolean> {
      let json: string;
      try {
        json = JSON.stringify(state);
      } catch {
        return false;
      }
      if (typeof json !== 'string') return false;
      try {
        const executor = await resolve();
        return await writeKvAtomic(executor, STORAGE_KEY, json);
      } catch {
        return false;
      }
    },

    async moveCorruptAside(): Promise<boolean> {
      try {
        const executor = await resolve();
        const raw = await readKv(executor, STORAGE_KEY);
        const legacy = await readKv(executor, LEGACY_KEY);
        const fromStorage = raw !== null;
        const kept = raw ?? legacy;
        if (kept === null) return true;

        const existing = await readKv(executor, CORRUPT_BACKUP_KEY);
        if (existing !== null && existing !== kept) {
          const generationKey = `${CORRUPT_BACKUP_KEY}.${Date.now()}`;
          if (!(await writeKvAtomic(executor, generationKey, existing))) return false;
        }
        if (existing !== kept && !(await writeKvAtomic(executor, CORRUPT_BACKUP_KEY, kept))) {
          return false;
        }
        if ((await readKv(executor, CORRUPT_BACKUP_KEY)) !== kept) return false;
        return await deleteKvAtomic(executor, fromStorage ? STORAGE_KEY : LEGACY_KEY);
      } catch {
        return false;
      }
    },

    async backupText(current?: AppState): Promise<string | null> {
      if (current) return JSON.stringify(current, null, 2);
      try {
        const executor = await resolve();
        return selectBackupText({
          stored: await readKv(executor, STORAGE_KEY),
          legacy: await readKv(executor, LEGACY_KEY),
          legacyBackup: await readKv(executor, LEGACY_BACKUP_KEY),
          corruptBackup: await readKv(executor, CORRUPT_BACKUP_KEY),
        });
      } catch {
        return null;
      }
    },

    async corruptRaw(fallback?: string): Promise<string | null> {
      try {
        const executor = await resolve();
        return selectCorruptRaw({
          stored: await readKv(executor, STORAGE_KEY),
          legacy: await readKv(executor, LEGACY_KEY),
          corruptBackup: await readKv(executor, CORRUPT_BACKUP_KEY),
          fallback,
        });
      } catch {
        return null;
      }
    },

    async writeRawForDevelopment(key: string, value: string): Promise<boolean> {
      try {
        const executor = await resolve();
        return await writeKvAtomic(executor, key, value);
      } catch {
        return false;
      }
    },

    async readRawForDevelopment(key: string): Promise<string | null> {
      try {
        return await readKey(key);
      } catch {
        return null;
      }
    },
  };
}
