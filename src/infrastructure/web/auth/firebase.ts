import type { Auth } from 'firebase/auth';
import type { FirebaseRuntimeConfig } from '../../../core/auth/config';
import { AuthError, mapAuthError, type AuthAdapter, type AuthUser } from '../../../core/auth/types';

/** Nama lama dipertahankan sebagai alias tipe bersama di core. */
export type FirebaseWebConfig = FirebaseRuntimeConfig;

export interface FirebaseAuthOptions {
  emulator: boolean;
  emulatorUrl?: string;
}

const DEFAULT_EMULATOR_URL = 'http://127.0.0.1:9099';

function toUser(user: { uid: string; email: string | null; displayName: string | null } | null): AuthUser | null {
  if (!user) return null;
  return { uid: user.uid, email: user.email, displayName: user.displayName };
}

/**
 * Adapter Firebase Authentication (SDK web modular). SDK dimuat dinamis agar bundle
 * tanpa konfigurasi tetap jalan. Emulator hanya boleh dipakai di localhost; konfigurasi
 * produksi tidak pernah berpindah ke emulator secara diam-diam.
 */
export function createFirebaseAuth(config: FirebaseWebConfig, options: FirebaseAuthOptions): AuthAdapter {
  let auth: Auth | null = null;
  let initPromise: Promise<AuthUser | null> | null = null;
  let unsubscribe: (() => void) | null = null;
  let current: AuthUser | null = null;
  let profileWrite: Promise<void> | null = null;
  const listeners = new Set<(user: AuthUser | null) => void>();

  const emit = (user: AuthUser | null) => {
    current = user;
    for (const listener of listeners) listener(user);
  };

  async function instance(): Promise<Auth> {
    if (auth) return auth;
    const { initializeApp, getApps, getApp } = await import('firebase/app');
    const { getAuth, connectAuthEmulator, browserLocalPersistence, setPersistence } = await import('firebase/auth');
    const app = getApps().length ? getApp() : initializeApp(config);
    const instanceAuth = getAuth(app);

    if (options.emulator) {
      if (typeof location === 'undefined' || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
        throw new AuthError('auth/emulator-only', 'Auth Emulator hanya boleh dipakai di localhost.');
      }
      connectAuthEmulator(instanceAuth, options.emulatorUrl ?? DEFAULT_EMULATOR_URL, { disableWarnings: true });
    }

    await setPersistence(instanceAuth, browserLocalPersistence);
    auth = instanceAuth;
    return instanceAuth;
  }

  async function init(): Promise<AuthUser | null> {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        const instanceAuth = await instance();
        await instanceAuth.authStateReady();
        current = toUser(instanceAuth.currentUser);
        const { onAuthStateChanged } = await import('firebase/auth');
        unsubscribe?.();
        unsubscribe = onAuthStateChanged(instanceAuth, (user) => {
          if (profileWrite) {
            // Pendaftaran sedang memperbarui displayName. Tunda pemberitahuan sesi
            // sampai profil final agar profil akun baru tidak memakai nama turunan email.
            const pending = profileWrite;
            void pending.then(() => emit(toUser(instanceAuth.currentUser)));
            return;
          }
          emit(toUser(user));
        });
        return current;
      } catch (error) {
        throw mapAuthError(error);
      }
    })();
    return initPromise;
  }

  return {
    kind: 'firebase',
    google: 'unavailable',
    currentUser: () => current,
    init,
    onChange(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    async signIn(email, password) {
      try {
        const instanceAuth = await instance();
        const { signInWithEmailAndPassword } = await import('firebase/auth');
        const credential = await signInWithEmailAndPassword(instanceAuth, email, password);
        return toUser(credential.user) ?? { uid: credential.user.uid, email };
      } catch (error) {
        throw mapAuthError(error);
      }
    },
    async signUp(email, password, displayName) {
      try {
        const instanceAuth = await instance();
        const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
        const name = displayName?.trim();
        const gate: { release?: () => void } = {};
        if (name) profileWrite = new Promise<void>((resolve) => {
          gate.release = resolve;
        });
        try {
          const credential = await createUserWithEmailAndPassword(instanceAuth, email, password);
          if (name) await updateProfile(credential.user, { displayName: name });
          return toUser(instanceAuth.currentUser) ?? toUser(credential.user) ?? { uid: credential.user.uid, email: credential.user.email, displayName: name ?? credential.user.displayName };
        } finally {
          const release = gate.release;
          if (release) {
            profileWrite = null;
            release();
          }
        }
      } catch (error) {
        throw mapAuthError(error);
      }
    },
    async signOut() {
      try {
        const instanceAuth = await instance();
        const { signOut } = await import('firebase/auth');
        await signOut(instanceAuth);
      } catch (error) {
        throw mapAuthError(error);
      }
    },
    async resetPassword(email) {
      try {
        const instanceAuth = await instance();
        const { sendPasswordResetEmail } = await import('firebase/auth');
        await sendPasswordResetEmail(instanceAuth, email);
      } catch (error) {
        throw mapAuthError(error);
      }
    },
  };
}
