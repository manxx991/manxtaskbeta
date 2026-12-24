import type { LoadResult, StorageRepository } from '@manxtask/application/ports';
import { emptyState, type AppState } from '@manxtask/core/types';

export interface MemoryStorageRepository extends StorageRepository {
  peek(): AppState | null;
  saveCalls(): number;
  /** Development fixture: make the next N save calls return false. */
  failNextSave(count?: number): void;
}

/**
 * Development/test StorageRepository. Data only lives in memory and is lost when the
 * app process ends. This is NOT offline persistence and must be labelled as development mode.
 */
export function createMemoryStorageRepository(initial?: AppState): MemoryStorageRepository {
  let current: AppState | null = initial ? structuredClone(initial) : null;
  let saves = 0;
  let pendingFailures = 0;

  return {
    async load(): Promise<LoadResult> {
      if (!current) {
        return {
          state: structuredClone(emptyState),
          source: 'empty',
          corrupt: false,
          persisted: true,
          legacyAvailable: false,
        };
      }
      return {
        state: structuredClone(current),
        source: 'stored',
        corrupt: false,
        persisted: true,
        legacyAvailable: false,
      };
    },
    async save(state: AppState): Promise<boolean> {
      if (pendingFailures > 0) {
        pendingFailures -= 1;
        return false;
      }
      current = structuredClone(state);
      saves += 1;
      return true;
    },
    async moveCorruptAside(): Promise<boolean> {
      return true;
    },
    async backupText(state?: AppState): Promise<string | null> {
      const value = state ?? current;
      return value ? JSON.stringify(value, null, 2) : null;
    },
    async corruptRaw(): Promise<string | null> {
      return null;
    },
    peek: () => (current ? structuredClone(current) : null),
    saveCalls: () => saves,
    failNextSave: (count = 1) => {
      pendingFailures += count;
    },
  };
}
