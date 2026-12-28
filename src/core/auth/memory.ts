import type { AuthAdapter } from './types';

/**
 * Adapter autentikasi in-memory untuk tes. Tidak dipakai aplikasi. Meniru kontrak
 * Firebase Auth (email unik, kata sandi diperiksa, sesi bertahan di objek adapter)
 * agar perilaku "password salah ditolak" dapat diuji tanpa emulator.
 */
export interface MemoryAuthOptions {
  initial?: Array<{ uid: string; email: string; password: string; displayName?: string }>;
  now?: () => string;
}

export interface MemoryAuth extends AuthAdapter {
  kind: 'firebase';
  /** Adapter development in-memory; build produksi tetap diblokir oleh ProductionGuard. */
  development: true;
  accounts: Array<{ uid: string; email: string; password: string; displayName?: string }>;
  resetRequests: string[];
  restoreSession(uid: string | null): void;
}

export function createMemoryAuth(options: MemoryAuthOptions = {}): MemoryAuth {
  const accounts = [...(options.initial ?? [])];
  const resetRequests: string[] = [];
  let current: { uid: string; email: string | null; displayName?: string | null } | null = null;
  const listeners = new Set<(user: { uid: string; email: string | null; displayName?: string | null } | null) => void>();
  const emit = (user: typeof current) => {
    current = user;
    for (const listener of listeners) listener(user);
  };

  return {
    kind: 'firebase',
    development: true,
    google: 'unavailable',
    accounts,
    resetRequests,
    currentUser: () => current,
    async init() {
      return current;
    },
    onChange(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    async signIn(email, password) {
      const account = accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
      if (!account || account.password !== password) {
        const error = new Error('Email atau kata sandi salah.') as Error & { code: string };
        error.code = 'auth/invalid-credential';
        throw error;
      }
      emit({ uid: account.uid, email: account.email, displayName: account.displayName ?? null });
      return { uid: account.uid, email: account.email, displayName: account.displayName ?? null };
    },
    async signUp(email, password, displayName) {
      if (accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase())) {
        const error = new Error('Email ini sudah terdaftar.') as Error & { code: string };
        error.code = 'auth/email-already-in-use';
        throw error;
      }
      const account = { uid: `mem-${accounts.length + 1}`, email: email.trim(), password, displayName };
      accounts.push(account);
      emit({ uid: account.uid, email: account.email, displayName: displayName ?? null });
      return { uid: account.uid, email: account.email, displayName: displayName ?? null };
    },
    async signOut() {
      emit(null);
    },
    async resetPassword(email) {
      resetRequests.push(email);
    },
    restoreSession(uid) {
      const account = accounts.find((a) => a.uid === uid) ?? null;
      emit(account ? { uid: account.uid, email: account.email, displayName: account.displayName ?? null } : null);
    },
  };
}
