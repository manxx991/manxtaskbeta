import type { LoadResult, StorageRepository } from '@manxtask/application/ports';
import {
  describeLoadResult,
  STORAGE_LOAD_ERROR_MESSAGE,
  type StorageLoadStatus,
} from './storageState';

export type StorageLoadOutcome =
  | { applied: false }
  | { applied: true; status: StorageLoadStatus; load: LoadResult | null };

export interface StorageLoadRunner {
  load(): Promise<StorageLoadOutcome>;
  isLoading(): boolean;
}

/**
 * Koordinator pemuatan storage:
 * - tidak pernah ada dua `repository.load()` berjalan bersamaan (request berikutnya memakai
 *   promise yang sama);
 * - hasil yang selesai setelah sesi berubah (uid berbeda) dibuang sehingga tidak menimpa state
 *   sesi baru;
 * - exception `repository.load` menjadi status `load-error` (bukan crash / empty state diam-diam);
 * - hanya hasil valid yang dikembalikan sebagai `load` untuk diterapkan pemanggil.
 */
export function createStorageLoadRunner({
  repository,
  getUid,
  onStatus,
}: {
  repository: Pick<StorageRepository, 'load'>;
  getUid: () => string | null;
  onStatus?: (status: StorageLoadStatus) => void;
}): StorageLoadRunner {
  let latestRequest = 0;
  let inFlight: Promise<StorageLoadOutcome> | null = null;

  const run = async (requestId: number, requestUid: string | null): Promise<StorageLoadOutcome> => {
    let rawLoad: LoadResult;
    try {
      rawLoad = await repository.load();
    } catch {
      if (requestId !== latestRequest || getUid() !== requestUid) return { applied: false };
      const status: StorageLoadStatus = { kind: 'load-error', message: STORAGE_LOAD_ERROR_MESSAGE };
      onStatus?.(status);
      return { applied: true, status, load: null };
    }
    if (requestId !== latestRequest || getUid() !== requestUid) return { applied: false };
    const status = describeLoadResult(rawLoad);
    onStatus?.(status);
    if (status.kind !== 'ready') return { applied: true, status, load: null };
    return { applied: true, status, load: rawLoad };
  };

  return {
    isLoading: () => inFlight !== null,
    load() {
      if (inFlight) return inFlight;
      latestRequest += 1;
      const requestId = latestRequest;
      const requestUid = getUid();
      const promise = run(requestId, requestUid);
      inFlight = promise;
      void promise.finally(() => {
        if (inFlight === promise) inFlight = null;
      });
      return promise;
    },
  };
}
