export type NativeSyncMode = 'none' | 'fake' | 'firebase';

/** EXPO_PUBLIC_SYNC_MODE: fake hanya di development; default none (perilaku Phase 7A). */
export function resolveNativeSyncMode(value: string | undefined, dev: boolean): NativeSyncMode {
  const mode = (value ?? '').trim().toLowerCase();
  if (mode === 'fake' && dev) return 'fake';
  if (mode === 'firebase') return 'firebase';
  return 'none';
}
