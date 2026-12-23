import { SESSION_KEY } from '../storage';
import { AuthError, type AuthAdapter, type AuthUser } from '../../core/auth/types';

/**
 * Mode pratinjau lokal untuk prototipe tanpa konfigurasi Firebase. Ini BUKAN
 * autentikasi: tidak ada kata sandi yang diperiksa dan tidak ada data yang dikirim
 * ke server. Karena itu adapter ini tidak menyediakan formulir email/kata sandi;
 * sesi hanya dipilih dari akun yang memang ada di perangkat.
 */

interface StoredSession {
  uid: string;
  displayName?: string | null;
}

function readSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid) return null;
    return { uid: parsed.uid, email: null, displayName: parsed.displayName ?? null };
  } catch {
    return null;
  }
}

function writeSession(user: AuthUser | null): void {
  try {
    if (!user) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify({ uid: user.uid, displayName: user.displayName ?? null }));
  } catch {
    // Penyimpanan diblokir: sesi tetap berlaku di memori untuk tab ini.
  }
}

export interface PreviewAuthAdapter extends AuthAdapter {
  kind: 'preview';
  enterExisting(uid: string, displayName: string): AuthUser;
  enterNew(displayName: string): AuthUser;
}

export function createPreviewAuth(): PreviewAuthAdapter {
  let session = readSession();
  const listeners = new Set<(user: AuthUser | null) => void>();
  const emit = (user: AuthUser | null) => {
    session = user;
    writeSession(user);
    for (const listener of listeners) listener(user);
  };

  return {
    kind: 'preview',
    google: 'unavailable',
    currentUser: () => session,
    async init() {
      return session;
    },
    onChange(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    async signIn() {
      throw new AuthError(
        'preview/no-password',
        'Mode pratinjau tidak memeriksa kata sandi. Pilih akun yang ada di perangkat atau konfigurasikan Firebase Authentication.',
      );
    },
    async signUp() {
      throw new AuthError(
        'preview/no-password',
        'Pendaftaran dengan kata sandi membutuhkan Firebase Authentication. Mode pratinjau hanya membuat akun lokal tanpa kata sandi.',
      );
    },
    async signOut() {
      emit(null);
    },
    async resetPassword() {
      throw new AuthError(
        'preview/no-reset',
        'Pemulihan kata sandi membutuhkan Firebase Authentication. Mode pratinjau tidak mengirim email.',
      );
    },
    enterExisting(uid, displayName) {
      if (!uid) throw new AuthError('preview/no-uid', 'Akun perangkat tidak ditemukan.');
      const user: AuthUser = { uid, email: null, displayName };
      emit(user);
      return user;
    },
    enterNew(displayName) {
      const uid = `local-${crypto.randomUUID()}`;
      const user: AuthUser = { uid, email: null, displayName: displayName.trim() || 'Pengguna pratinjau' };
      emit(user);
      return user;
    },
  };
}
