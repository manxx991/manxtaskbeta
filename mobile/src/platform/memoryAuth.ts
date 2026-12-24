import { createMemoryAuth, type MemoryAuth } from '@manxtask/core/auth/memory';

export const DEV_ACCOUNT = {
  uid: 'dev-user-1',
  email: 'dev@manxtask.local',
  password: 'dev-password',
  displayName: 'Pengguna Development',
} as const;

/**
 * Development-only in-memory authentication. It does not verify a password on device and
 * must never be used for production builds; the root layout blocks it when __DEV__ is false.
 */
export function createDevelopmentAuth(): MemoryAuth {
  const auth = createMemoryAuth({ initial: [{ ...DEV_ACCOUNT }] });
  if (__DEV__) auth.restoreSession(DEV_ACCOUNT.uid);
  return auth;
}
