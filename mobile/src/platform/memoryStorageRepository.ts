import type { LoadResult, StorageRepository } from '@manxtask/application/ports';
import { emptyState, type AppState } from '@manxtask/core/types';

export interface MemoryStorageRepository extends StorageRepository {
  peek(): AppState | null;
  saveCalls(): number;
  loadCalls(): number;
  /** Development fixture: make the next N save calls return false. */
  failNextSave(count?: number): void;
  /** Development fixture: make the next N load calls reject. */
  failNextLoad(count?: number): void;
  /** Development fixture: make the next N load calls return a corrupt result. */
  corruptNextLoad(count?: number): void;
  /** Development fixture: make the next N load calls return persisted=false. */
  notPersistedNextLoad(count?: number): void;
  /** Development fixture: make the next N save calls wait `delayMs` before resolving. */
  delayNextSave(delayMs: number, count?: number): void;
}

/**
 * Development/test StorageRepository. Data only lives in memory and is lost when the
 * app process ends. This is NOT offline persistence and must be labelled as development mode.
 */
export function createMemoryStorageRepository(initial?: AppState): MemoryStorageRepository {
  let current: AppState | null = initial ? structuredClone(initial) : null;
  let saves = 0;
  let loads = 0;
  let pendingSaveFailures = 0;
  let pendingLoadFailures = 0;
  let pendingCorruptLoads = 0;
  let pendingNotPersistedLoads = 0;
  let pendingSaveDelayMs = 0;
  let pendingSaveDelays = 0;

  return {
    async load(): Promise<LoadResult> {
      loads += 1;
      if (pendingLoadFailures > 0) {
        pendingLoadFailures -= 1;
        throw new Error('Simulasi: gagal memuat data lokal');
      }
      if (pendingCorruptLoads > 0) {
        pendingCorruptLoads -= 1;
        return {
          state: structuredClone(emptyState),
          source: 'corrupt',
          corrupt: true,
          message: 'Data tersimpan tidak dapat dibaca. Data mentah tidak ditimpa.',
          raw: current ? JSON.stringify(current) : '{data-rusak',
          persisted: false,
          legacyAvailable: false,
        };
      }
      let persisted = true;
      if (pendingNotPersistedLoads > 0) {
        pendingNotPersistedLoads -= 1;
        persisted = false;
      }
      if (!current) {
        return {
          state: structuredClone(emptyState),
          source: 'empty',
          corrupt: false,
          persisted,
          legacyAvailable: false,
        };
      }
      return {
        state: structuredClone(current),
        source: 'stored',
        corrupt: false,
        persisted,
        legacyAvailable: false,
      };
    },
    async save(state: AppState): Promise<boolean> {
      if (pendingSaveDelays > 0) {
        pendingSaveDelays -= 1;
        const delay = pendingSaveDelayMs;
        pendingSaveDelayMs = 0;
        if (delay > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
      if (pendingSaveFailures > 0) {
        pendingSaveFailures -= 1;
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
    loadCalls: () => loads,
    failNextSave: (count = 1) => {
      pendingSaveFailures += count;
    },
    failNextLoad: (count = 1) => {
      pendingLoadFailures += count;
    },
    corruptNextLoad: (count = 1) => {
      pendingCorruptLoads += count;
    },
    notPersistedNextLoad: (count = 1) => {
      pendingNotPersistedLoads += count;
    },
    delayNextSave: (delayMs: number, count = 1) => {
      pendingSaveDelayMs = delayMs;
      pendingSaveDelays += count;
    },
  };
}
