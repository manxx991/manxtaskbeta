import type { NativeSyncRuntime } from './syncRuntimeTypes';

/**
 * Stub produksi untuk nativeFakeSync.ts. Build produksi tidak memiliki fake sync server;
 * planner produksi hanya memilih sync firebase atau none.
 */
export function createFakeNativeSyncRuntime(): NativeSyncRuntime {
  return {
    mode: 'none',
    transport: null,
    fakeControls: null,
    description: 'Sinkronisasi cloud belum tersedia.',
  };
}
