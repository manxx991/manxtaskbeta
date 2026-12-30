import { AuthError, type AuthAdapter } from './types';

/** Hasil pemilihan adapter auth: adapter siap pakai, label mode, atau configuration error. */
export interface AuthSetup {
  adapter: AuthAdapter;
  notice?: string;
  /** Diisi bila konfigurasi autentikasi tidak valid; adapter menolak semua operasi masuk. */
  configError?: string;
}

/** Konfigurasi Firebase web yang dibutuhkan adapter auth. */
export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

/** Input keputusan auth yang tidak bergantung pada Vite/DOM/React Native. */
export interface AuthRuntimeConfig {
  prod: boolean;
  mode?: string;
  emulatorRequested: boolean;
  firebase: FirebaseRuntimeConfig;
}

export type AuthResolution =
  | { kind: 'preview'; notice: string }
  | { kind: 'firebase'; config: FirebaseRuntimeConfig; emulator: boolean }
  | { kind: 'error'; error: string };

export const CONFIG_ENV_VARS = 'VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID';

export const PREVIEW_NOTICE_EXPLICIT =
  'Mode pratinjau lokal (demo) aktif secara eksplisit: kata sandi tidak diperiksa dan data tidak dikirim ke server.';
export const PREVIEW_NOTICE_DEV_FALLBACK =
  'Firebase Authentication belum dikonfigurasi. Mode pratinjau lokal dipakai; kata sandi tidak diperiksa dan data tidak dikirim ke server.';
export const PRODUCTION_EMULATOR_ERROR =
  'Firebase Auth Emulator tidak dapat dipakai pada build produksi. Hapus VITE_AUTH_EMULATOR dari konfigurasi build.';
export const PRODUCTION_DEMO_PROJECT_ERROR =
  'Project ID demo (demo-*) hanya untuk Auth Emulator dan tidak dapat dipakai pada build produksi.';
export const PRODUCTION_PREVIEW_ERROR =
  'Mode pratinjau (preview) tidak dapat dipakai pada build produksi. Gunakan konfigurasi Firebase Authentication produksi.';
export const INCOMPLETE_CONFIG_ERROR = `Konfigurasi Firebase Authentication tidak lengkap. Isi ${CONFIG_ENV_VARS} (lihat .env.example).`;

/** Nama variabel lingkungan per platform untuk pesan configuration error yang sama. */
export interface AuthConfigLabels {
  envVars?: string;
  emulatorVar?: string;
  modeVar?: string;
}

/**
 * Adapter yang menolak semua operasi masuk dengan configuration error,
 * bukan login tanpa verifikasi kata sandi.
 */
export function createConfigErrorAuth(message: string): AuthAdapter {
  const reject = () => Promise.reject(new AuthError('auth/config-invalid', message));
  return {
    kind: 'firebase',
    google: 'unavailable',
    currentUser: () => null,
    init: async () => null,
    onChange: () => () => {},
    signIn: reject,
    signUp: reject,
    signOut: async () => {},
    resetPassword: reject,
  };
}

function normalizeFirebase(config: FirebaseRuntimeConfig): FirebaseRuntimeConfig {
  return {
    apiKey: config.apiKey.trim(),
    authDomain: config.authDomain.trim(),
    projectId: config.projectId.trim(),
    appId: config.appId.trim(),
  };
}

/**
 * Keputusan mode autentikasi murni (bisa dipakai web dan native):
 * - VITE_AUTH_MODE=preview  -> mode demo/pratinjau lokal tanpa kata sandi, berlabel jelas
 * - VITE_AUTH_MODE=firebase -> wajib konfigurasi Firebase lengkap
 * - pengembangan tanpa konfigurasi -> mode pratinjau lokal berlabel (demo lokal)
 * - build produksi -> tidak pernah jatuh diam-diam ke pratinjau atau emulator;
 *   konfigurasi tidak valid menghasilkan configuration error
 */
export function resolveAuthConfig(input: AuthRuntimeConfig, labels: AuthConfigLabels = {}): AuthResolution {
  const mode = (input.mode ?? '').trim().toLowerCase();
  const firebase = normalizeFirebase(input.firebase);
  const complete = Boolean(firebase.apiKey && firebase.projectId && firebase.appId);
  const touched = Boolean(firebase.apiKey || firebase.projectId || firebase.appId);
  const envVars = labels.envVars ?? CONFIG_ENV_VARS;
  const emulatorVar = labels.emulatorVar ?? 'VITE_AUTH_EMULATOR';
  const modeVar = labels.modeVar ?? 'VITE_AUTH_MODE';

  if (mode && mode !== 'firebase' && mode !== 'preview') {
    return { kind: 'error', error: `Nilai ${modeVar} tidak dikenal: "${mode}". Gunakan "firebase" atau "preview".` };
  }

  if (input.prod && input.emulatorRequested) {
    return {
      kind: 'error',
      error:
        labels.emulatorVar || labels.modeVar
          ? `Firebase Auth Emulator tidak dapat dipakai pada build produksi. Hapus ${emulatorVar} dari konfigurasi build.`
          : PRODUCTION_EMULATOR_ERROR,
    };
  }

  if (input.prod && firebase.projectId.toLowerCase().startsWith('demo-')) {
    return { kind: 'error', error: PRODUCTION_DEMO_PROJECT_ERROR };
  }

  if (input.prod && mode === 'preview') {
    return {
      kind: 'error',
      error: labels.modeVar
        ? `Mode ${modeVar}=preview (pratinjau) tidak dapat dipakai pada build produksi. Gunakan konfigurasi Firebase Authentication produksi.`
        : PRODUCTION_PREVIEW_ERROR,
    };
  }

  if (mode === 'preview') {
    return { kind: 'preview', notice: PREVIEW_NOTICE_EXPLICIT };
  }

  if (!complete) {
    if (input.prod || mode === 'firebase' || touched) {
      return {
        kind: 'error',
        error:
          labels.envVars
            ? `Konfigurasi Firebase Authentication tidak lengkap. Isi ${envVars} (lihat .env.example).`
            : INCOMPLETE_CONFIG_ERROR,
      };
    }
    return { kind: 'preview', notice: PREVIEW_NOTICE_DEV_FALLBACK };
  }

  return { kind: 'firebase', config: firebase, emulator: input.emulatorRequested };
}
