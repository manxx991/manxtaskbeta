export type NativeStorageMode = 'memory' | 'persistent';

/**
 * EXPO_PUBLIC_STORAGE_MODE=memory hanya untuk E2E lama/fault injection di development.
 * Build produksi selalu memakai SQLite persistent; nilai memory diabaikan.
 */
export function resolveNativeStorageMode(
  value: string | undefined,
  dev = true,
): NativeStorageMode {
  if (!dev) return 'persistent';
  return (value ?? '').trim().toLowerCase() === 'memory' ? 'memory' : 'persistent';
}
