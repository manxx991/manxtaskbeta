import { planNativeAuth, type NativeAuthPlan } from './authMode';
import { resolveNativeStorageMode, type NativeStorageMode } from './storageMode';
import { resolveNativeSyncMode, type NativeSyncMode } from './syncMode';

export const PRODUCTION_AUTH_REQUIRED_ENV_VARS = [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
] as const;

export type NativeRuntimePlan =
  | {
      kind: 'ready';
      dev: boolean;
      auth: NativeAuthPlan;
      storageMode: NativeStorageMode;
      syncMode: NativeSyncMode;
      /** Hook penulisan data rusak hanya tersedia di development. */
      exposeDevHooks: boolean;
    }
  | { kind: 'config-error'; error: string };

/**
 * Keputusan runtime native murni (tanpa modul native) untuk development dan produksi.
 * - Development mempertahankan perilaku lama: auth development bila tanpa konfigurasi,
 *   SQLite default, EXPO_PUBLIC_STORAGE_MODE=memory dan sync fake tetap tersedia.
 * - Produksi fail-closed: wajib konfigurasi Firebase lengkap dan valid; preview, emulator,
 *   project demo-*, mode tidak dikenal, dan konfigurasi parsial menjadi config-error.
 *   Storage selalu SQLite persistent dan sync hanya firebase atau none.
 */
export function planNativeRuntime(
  env: Record<string, string | undefined>,
  options: { dev: boolean },
): NativeRuntimePlan {
  const auth = planNativeAuth(env, { dev: options.dev });
  if (options.dev) {
    return {
      kind: 'ready',
      dev: true,
      auth,
      storageMode: resolveNativeStorageMode(env.EXPO_PUBLIC_STORAGE_MODE, true),
      syncMode: resolveNativeSyncMode(env.EXPO_PUBLIC_SYNC_MODE, true),
      exposeDevHooks: true,
    };
  }

  if (auth.kind === 'error') return { kind: 'config-error', error: auth.error };
  if (auth.kind !== 'firebase') {
    return {
      kind: 'config-error',
      error: 'Mode pengembangan tidak tersedia pada build produksi.',
    };
  }

  return {
    kind: 'ready',
    dev: false,
    auth,
    storageMode: 'persistent',
    syncMode: resolveNativeSyncMode(env.EXPO_PUBLIC_SYNC_MODE, false),
    exposeDevHooks: false,
  };
}
