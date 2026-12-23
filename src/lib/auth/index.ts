import { AuthError, type AuthAdapter } from '../../core/auth/types';
import { createFirebaseAuth, type FirebaseWebConfig } from './firebase';
import { createPreviewAuth } from './preview';

export interface AuthSetup {
  adapter: AuthAdapter;
  notice?: string;
  /** Diisi bila konfigurasi autentikasi tidak valid; adapter menolak semua operasi masuk. */
  configError?: string;
}

export const CONFIG_ENV_VARS = 'VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID';

function readConfig(env: ImportMetaEnv): FirebaseWebConfig {
  return {
    apiKey: env.VITE_FIREBASE_API_KEY?.trim() ?? '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
    projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
    appId: env.VITE_FIREBASE_APP_ID?.trim() ?? '',
  };
}

function isComplete(config: FirebaseWebConfig): boolean {
  return Boolean(config.apiKey && config.projectId && config.appId);
}

function isTouched(config: FirebaseWebConfig): boolean {
  return Boolean(config.apiKey || config.projectId || config.appId);
}

/** Adapter yang menolak semua operasi masuk dengan configuration error, bukan login tanpa verifikasi. */
function createConfigErrorAuth(message: string): AuthAdapter {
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

function configError(message: string): AuthSetup {
  return { adapter: createConfigErrorAuth(message), configError: message };
}

/**
 * Memilih adapter autentikasi secara eksplisit:
 * - VITE_AUTH_MODE=preview  -> mode demo/pratinjau lokal tanpa kata sandi, berlabel jelas
 * - VITE_AUTH_MODE=firebase -> wajib konfigurasi Firebase lengkap
 * - pengembangan tanpa konfigurasi -> mode pratinjau lokal berlabel (demo lokal)
 * - build produksi -> tidak pernah jatuh diam-diam ke pratinjau atau emulator;
 *   konfigurasi tidak valid menghasilkan configuration error
 * Firebase Auth Emulator hanya boleh dipakai saat pengembangan.
 */
export function createAuthAdapter(env: ImportMetaEnv = import.meta.env): AuthSetup {
  const mode = (env.VITE_AUTH_MODE ?? '').trim().toLowerCase();
  const emulatorRequested = env.VITE_AUTH_EMULATOR === '1';
  const config = readConfig(env);
  const complete = isComplete(config);

  if (mode && mode !== 'firebase' && mode !== 'preview') {
    return configError(`Nilai VITE_AUTH_MODE tidak dikenal: "${mode}". Gunakan "firebase" atau "preview".`);
  }

  if (mode === 'preview') {
    return {
      adapter: createPreviewAuth(),
      notice: 'Mode pratinjau lokal (demo) aktif secara eksplisit: kata sandi tidak diperiksa dan data tidak dikirim ke server.',
    };
  }

  if (env.PROD && emulatorRequested) {
    return configError(
      'Firebase Auth Emulator tidak dapat dipakai pada build produksi. Hapus VITE_AUTH_EMULATOR atau set VITE_AUTH_MODE=preview untuk build demo.',
    );
  }

  if (env.PROD && config.projectId.toLowerCase().startsWith('demo-')) {
    return configError('Project ID demo (demo-*) hanya untuk Auth Emulator dan tidak dapat dipakai pada build produksi.');
  }

  if (!complete) {
    if (env.PROD || mode === 'firebase' || isTouched(config)) {
      return configError(`Konfigurasi Firebase Authentication tidak lengkap. Isi ${CONFIG_ENV_VARS} (lihat .env.example).`);
    }
    return {
      adapter: createPreviewAuth(),
      notice:
        'Firebase Authentication belum dikonfigurasi. Mode pratinjau lokal dipakai; kata sandi tidak diperiksa dan data tidak dikirim ke server.',
    };
  }

  return { adapter: createFirebaseAuth(config, { emulator: emulatorRequested }) };
}
