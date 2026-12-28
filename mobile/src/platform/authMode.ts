import { resolveAuthConfig, type FirebaseRuntimeConfig } from '@manxtask/core/auth/config';

export const NATIVE_AUTH_ENV_VARS =
  'EXPO_PUBLIC_FIREBASE_API_KEY, EXPO_PUBLIC_FIREBASE_PROJECT_ID, EXPO_PUBLIC_FIREBASE_APP_ID';

export interface NativeAuthEnvValues {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  mode: string;
  emulator: string;
  emulatorUrl: string;
}

export function readNativeAuthEnv(
  env: Record<string, string | undefined>,
): NativeAuthEnvValues {
  return {
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
    mode: env.EXPO_PUBLIC_AUTH_MODE ?? '',
    emulator: env.EXPO_PUBLIC_AUTH_EMULATOR ?? '',
    emulatorUrl: env.EXPO_PUBLIC_AUTH_EMULATOR_URL ?? '',
  };
}

export type NativeAuthPlan =
  | {
      kind: 'firebase';
      config: FirebaseRuntimeConfig;
      emulator: boolean;
      emulatorUrl: string;
    }
  | { kind: 'development' }
  | { kind: 'error'; error: string };

export const DEFAULT_EMULATOR_URL = 'http://10.0.2.2:9099';

/**
 * Keputusan mode auth native memakai aturan shared yang sama dengan web (resolveAuthConfig).
 * Tanpa konfigurasi Firebase lengkap, development tetap memakai development auth in-memory.
 */
export function planNativeAuth(
  env: Record<string, string | undefined>,
  options: { dev: boolean },
): NativeAuthPlan {
  const values = readNativeAuthEnv(env);
  const resolution = resolveAuthConfig(
    {
      prod: !options.dev,
      mode: values.mode,
      emulatorRequested: values.emulator.trim() === '1',
      firebase: {
        apiKey: values.apiKey,
        authDomain: values.authDomain,
        projectId: values.projectId,
        appId: values.appId,
      },
    },
    {
      envVars: NATIVE_AUTH_ENV_VARS,
      emulatorVar: 'EXPO_PUBLIC_AUTH_EMULATOR',
      modeVar: 'EXPO_PUBLIC_AUTH_MODE',
    },
  );

  if (resolution.kind === 'error') return { kind: 'error', error: resolution.error };
  if (resolution.kind === 'preview') return { kind: 'development' };
  return {
    kind: 'firebase',
    config: resolution.config,
    emulator: resolution.emulator,
    emulatorUrl: values.emulatorUrl.trim() || DEFAULT_EMULATOR_URL,
  };
}
