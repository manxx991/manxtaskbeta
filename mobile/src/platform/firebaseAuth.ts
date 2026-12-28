import type { FirebaseRuntimeConfig } from '@manxtask/core/auth/config';
import { mapAuthError, type AuthAdapter, type AuthUser } from '@manxtask/core/auth/types';

export const DEFAULT_NATIVE_EMULATOR_URL = 'http://10.0.2.2:9099';

export interface NativeAuthSdkUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

/** Fungsi Firebase JS SDK yang dipakai adapter; diinjeksi agar dapat diuji tanpa native module. */
export interface NativeAuthSdk {
  getApps(): readonly unknown[];
  getApp(): unknown;
  initializeApp(config: FirebaseRuntimeConfig): unknown;
  initializeAuth(app: unknown, deps: { persistence: unknown }): unknown;
  getAuth(app: unknown): unknown;
  getReactNativePersistence(storage: unknown): unknown;
  connectAuthEmulator(auth: unknown, url: string, options?: { disableWarnings?: boolean }): void;
  authStateReady(auth: unknown): Promise<void>;
  currentUserOf(auth: unknown): NativeAuthSdkUser | null;
  onAuthStateChanged(auth: unknown, next: (user: NativeAuthSdkUser | null) => void): () => void;
  signInWithEmailAndPassword(
    auth: unknown,
    email: string,
    password: string,
  ): Promise<{ user: NativeAuthSdkUser }>;
  createUserWithEmailAndPassword(
    auth: unknown,
    email: string,
    password: string,
  ): Promise<{ user: NativeAuthSdkUser }>;
  updateProfile(user: NativeAuthSdkUser, profile: { displayName: string }): Promise<void>;
  signOut(auth: unknown): Promise<void>;
  sendPasswordResetEmail(auth: unknown, email: string): Promise<void>;
}

export interface NativeFirebaseAuthOptions {
  config: FirebaseRuntimeConfig;
  emulator: boolean;
  emulatorUrl?: string;
  storage: unknown;
  loadSdk: () => Promise<NativeAuthSdk>;
}

function toUser(user: NativeAuthSdkUser | null): AuthUser | null {
  if (!user) return null;
  return { uid: user.uid, email: user.email, displayName: user.displayName };
}

function errorCode(error: unknown): string {
  return typeof error === 'object' && error && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';
}

/**
 * Adapter Firebase Authentication untuk React Native memakai Firebase JS SDK.
 * Tidak memakai createFirebaseAuth web karena bergantung pada location.hostname dan
 * browserLocalPersistence yang tidak tersedia di React Native.
 */
export function createFirebaseAuthNative(options: NativeFirebaseAuthOptions): AuthAdapter {
  let sdkPromise: Promise<NativeAuthSdk> | null = null;
  let authPromise: Promise<unknown> | null = null;
  let initPromise: Promise<AuthUser | null> | null = null;
  let current: AuthUser | null = null;
  let profileWrite: Promise<void> | null = null;
  const listeners = new Set<(user: AuthUser | null) => void>();

  const emit = (user: AuthUser | null) => {
    current = user;
    for (const listener of listeners) listener(user);
  };

  const loadSdk = (): Promise<NativeAuthSdk> => {
    if (!sdkPromise) {
      sdkPromise = options.loadSdk().catch((error) => {
        sdkPromise = null;
        throw error;
      });
    }
    return sdkPromise;
  };

  const instance = (): Promise<unknown> => {
    if (authPromise) return authPromise;
    authPromise = (async () => {
      const sdk = await loadSdk();
      const app = sdk.getApps().length ? sdk.getApp() : sdk.initializeApp(options.config);
      let instanceAuth: unknown;
      try {
        instanceAuth = sdk.initializeAuth(app, {
          persistence: sdk.getReactNativePersistence(options.storage),
        });
      } catch (error) {
        if (errorCode(error) === 'auth/already-initialized') {
          instanceAuth = sdk.getAuth(app);
        } else {
          throw error;
        }
      }
      if (options.emulator) {
        sdk.connectAuthEmulator(
          instanceAuth,
          options.emulatorUrl ?? DEFAULT_NATIVE_EMULATOR_URL,
          { disableWarnings: true },
        );
      }
      return instanceAuth;
    })().catch((error) => {
      authPromise = null;
      throw error;
    });
    return authPromise;
  };

  const init = (): Promise<AuthUser | null> => {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        const sdk = await loadSdk();
        const instanceAuth = await instance();
        await sdk.authStateReady(instanceAuth);
        current = toUser(sdk.currentUserOf(instanceAuth));
        sdk.onAuthStateChanged(instanceAuth, (user) => {
          if (profileWrite) {
            // Tunda emit sampai displayName selesai ditulis agar profil baru tidak memakai nama turunan email.
            const pending = profileWrite;
            void pending.then(() => emit(toUser(sdk.currentUserOf(instanceAuth))));
            return;
          }
          emit(toUser(user));
        });
        return current;
      } catch (error) {
        initPromise = null;
        throw mapAuthError(error);
      }
    })();
    return initPromise;
  };

  return {
    kind: 'firebase',
    google: 'unavailable',
    currentUser: () => current,
    init,
    onChange(callback) {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
    async signIn(email, password) {
      try {
        const sdk = await loadSdk();
        const instanceAuth = await instance();
        const credential = await sdk.signInWithEmailAndPassword(instanceAuth, email.trim(), password);
        return toUser(credential.user) ?? { uid: credential.user.uid, email: email.trim() };
      } catch (error) {
        throw mapAuthError(error);
      }
    },
    async signUp(email, password, displayName) {
      try {
        const sdk = await loadSdk();
        const instanceAuth = await instance();
        const name = displayName?.trim();
        const gate: { release?: () => void } = {};
        if (name) {
          profileWrite = new Promise<void>((resolve) => {
            gate.release = resolve;
          });
        }
        try {
          const credential = await sdk.createUserWithEmailAndPassword(
            instanceAuth,
            email.trim(),
            password,
          );
          if (name) await sdk.updateProfile(credential.user, { displayName: name });
          return (
            toUser(sdk.currentUserOf(instanceAuth)) ??
            toUser(credential.user) ?? {
              uid: credential.user.uid,
              email: credential.user.email,
              displayName: name ?? credential.user.displayName,
            }
          );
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
        const sdk = await loadSdk();
        const instanceAuth = await instance();
        await sdk.signOut(instanceAuth);
      } catch (error) {
        throw mapAuthError(error);
      }
    },
    async resetPassword(email) {
      try {
        const sdk = await loadSdk();
        const instanceAuth = await instance();
        await sdk.sendPasswordResetEmail(instanceAuth, email.trim());
      } catch (error) {
        throw mapAuthError(error);
      }
    },
  };
}
