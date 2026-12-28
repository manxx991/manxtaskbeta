export type NativeStorageMode = 'memory' | 'persistent';

/** EXPO_PUBLIC_STORAGE_MODE=memory hanya untuk E2E lama/fault injection; default SQLite. */
export function resolveNativeStorageMode(value: string | undefined): NativeStorageMode {
  return (value ?? '').trim().toLowerCase() === 'memory' ? 'memory' : 'persistent';
}
