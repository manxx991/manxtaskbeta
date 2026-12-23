import {
  createConfigErrorAuth,
  resolveAuthConfig,
  type AuthRuntimeConfig,
  type AuthSetup,
} from '../../../core/auth/config';
import { webKeyValueStore } from '../keyValueStore';
import { createFirebaseAuth } from './firebase';
import { createPreviewAuth } from './preview';

export type { AuthSetup };

/** Composition root web: membaca env Vite lalu menyerahkan keputusan ke core murni. */
export function authRuntimeConfigFromEnv(env: ImportMetaEnv): AuthRuntimeConfig {
  return {
    prod: Boolean(env.PROD),
    mode: env.VITE_AUTH_MODE,
    emulatorRequested: env.VITE_AUTH_EMULATOR === '1',
    firebase: {
      apiKey: env.VITE_FIREBASE_API_KEY ?? '',
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
      projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
      appId: env.VITE_FIREBASE_APP_ID ?? '',
    },
  };
}

export function createAuthAdapter(env: ImportMetaEnv = import.meta.env): AuthSetup {
  const resolution = resolveAuthConfig(authRuntimeConfigFromEnv(env));

  if (resolution.kind === 'error') {
    return { adapter: createConfigErrorAuth(resolution.error), configError: resolution.error };
  }

  if (resolution.kind === 'preview') {
    return { adapter: createPreviewAuth(webKeyValueStore), notice: resolution.notice };
  }

  return { adapter: createFirebaseAuth(resolution.config, { emulator: resolution.emulator }) };
}
