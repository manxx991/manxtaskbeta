/**
 * Membaca konfigurasi publik Expo lewat akses `process.env.EXPO_PUBLIC_*` langsung.
 * Babel preset Expo hanya dapat meng-inline nilai env pada build produksi bila aksesnya
 * berbentuk member expression langsung, bukan lewat alias objek `env.EXPO_PUBLIC_*`.
 * Semua EXPO_PUBLIC_* ikut masuk ke bundle, jadi hanya konfigurasi publik yang boleh diisi.
 */
export type NativeRuntimeEnv = Record<string, string | undefined>;

export function readNativeRuntimeEnv(): NativeRuntimeEnv {
  return {
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    EXPO_PUBLIC_AUTH_MODE: process.env.EXPO_PUBLIC_AUTH_MODE,
    EXPO_PUBLIC_AUTH_EMULATOR: process.env.EXPO_PUBLIC_AUTH_EMULATOR,
    EXPO_PUBLIC_AUTH_EMULATOR_URL: process.env.EXPO_PUBLIC_AUTH_EMULATOR_URL,
    EXPO_PUBLIC_SYNC_MODE: process.env.EXPO_PUBLIC_SYNC_MODE,
    EXPO_PUBLIC_STORAGE_MODE: process.env.EXPO_PUBLIC_STORAGE_MODE,
  };
}
