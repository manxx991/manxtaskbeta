import AsyncStorage from '@react-native-async-storage/async-storage';
import { createConfigErrorAuth } from '@manxtask/core/auth/config';
import type { AuthAdapter } from '@manxtask/core/auth/types';
import { planNativeAuth } from './authMode';
import {
  createFirebaseAuthNative,
  type NativeAuthSdk,
  type NativeAuthSdkUser,
} from './firebaseAuth';
import { createDevelopmentAuth } from './memoryAuth';
import { readNativeRuntimeEnv, type NativeRuntimeEnv } from './runtimeEnv';

type FirebaseUserLike = {
  uid: string;
  email: string | null;
  displayName: string | null;
};

function toSdkUser(user: FirebaseUserLike | null): NativeAuthSdkUser | null {
  if (!user) return null;
  return { uid: user.uid, email: user.email ?? null, displayName: user.displayName ?? null };
}

/**
 * Firebase JS SDK dipilih pada kondisi react-native oleh Metro; deklarasi tipe publik
 * firebase/auth belum mengekspor getReactNativePersistence sehingga dibaca lewat cast.
 */
export async function loadFirebaseAuthSdk(): Promise<NativeAuthSdk> {
  const [appModule, authModule] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);
  const authWithPersistence = authModule as typeof authModule & {
    getReactNativePersistence?: (storage: unknown) => unknown;
  };
  return {
    getApps: () => appModule.getApps(),
    getApp: () => appModule.getApp(),
    initializeApp: (config) => appModule.initializeApp(config),
    initializeAuth: (app, deps) => authModule.initializeAuth(app as never, deps as never),
    getAuth: (app) => authModule.getAuth(app as never),
    getReactNativePersistence: (storage) => {
      const getPersistence = authWithPersistence.getReactNativePersistence;
      if (typeof getPersistence !== 'function') {
        throw new Error('Firebase Authentication React Native persistence tidak tersedia.');
      }
      return getPersistence(storage);
    },
    connectAuthEmulator: (auth, url, options) =>
      authModule.connectAuthEmulator(auth as never, url, {
        disableWarnings: options?.disableWarnings ?? true,
      }),
    authStateReady: async (auth) => {
      const instance = auth as { authStateReady?: () => Promise<void> };
      if (typeof instance.authStateReady === 'function') await instance.authStateReady();
    },
    currentUserOf: (auth) =>
      toSdkUser((auth as { currentUser?: FirebaseUserLike | null }).currentUser ?? null),
    onAuthStateChanged: (auth, next) =>
      authModule.onAuthStateChanged(auth as never, (user) => next(toSdkUser(user))),
    signInWithEmailAndPassword: async (auth, email, password) => {
      const credential = await authModule.signInWithEmailAndPassword(auth as never, email, password);
      return { user: toSdkUser(credential.user) as NativeAuthSdkUser };
    },
    createUserWithEmailAndPassword: async (auth, email, password) => {
      const credential = await authModule.createUserWithEmailAndPassword(auth as never, email, password);
      return { user: credential.user as unknown as NativeAuthSdkUser };
    },
    updateProfile: (user, profile) => authModule.updateProfile(user as never, profile),
    signOut: (auth) => authModule.signOut(auth as never),
    sendPasswordResetEmail: (auth, email) =>
      authModule.sendPasswordResetEmail(auth as never, email),
  };
}

export function createNativeAuth(
  env: NativeRuntimeEnv = readNativeRuntimeEnv(),
  dev: boolean = __DEV__,
): AuthAdapter {
  const plan = planNativeAuth(env, { dev });
  if (plan.kind === 'error') return createConfigErrorAuth(plan.error);
  if (plan.kind === 'development') return createDevelopmentAuth();
  return createFirebaseAuthNative({
    config: plan.config,
    emulator: plan.emulator,
    emulatorUrl: plan.emulatorUrl,
    storage: AsyncStorage,
    loadSdk: loadFirebaseAuthSdk,
  });
}
