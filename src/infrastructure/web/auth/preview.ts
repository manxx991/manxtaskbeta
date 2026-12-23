import type { KeyValueStore } from '../../../application/ports';
import { AuthError, type AuthAdapter, type AuthUser } from '../../../core/auth/types';
import { uid as newUid } from '../../../core/id';

/**
 * Mode pratinjau lokal untuk prototipe tanpa konfigurasi Firebase. Ini BUKAN
 * autentikasi: tidak ada kata sandi yang diperiksa dan tidak ada data yang dikirim
 * ke server. Penyimpanan sesi memakai port KeyValueStore (web: localStorage,
 * native kelak: AsyncStorage).
 */

export const PREVIEW_SESSION_KEY = 'manxtask.preview-session';

interface StoredSession {
  uid: string;
  displayName?: string | null;
}

function parseSession(raw: string | null): AuthUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid) return null;
    return { uid: parsed.uid, email: null, displayName: parsed.displayName ?? null };
  } catch {
    return null;
  }
}

export interface PreviewAuthAdapter extends AuthAdapter {
  kind: 'preview';
  enterExisting(uid: string, displayName: string): AuthUser;
  enterNew(displayName: string): AuthUser;
}

export function createPreviewAuth(store: KeyValueStore): PreviewAuthAdapter {
  let session: AuthUser | null = null;
  let loaded = false;
  let writes: Promise<void> = Promise.resolve();
  const listeners = new Set<(user: AuthUser | null) => void>();

  const persist = (user: AuthUser | null): Promise<void> => {
    writes = writes
      .then(() =>
        user
          ? store.setItem(PREVIEW_SESSION_KEY, JSON.stringify({ uid: user.uid, displayName: user.displayName ?? null }))
          : store.removeItem(PREVIEW_SESSION_KEY),
      )
      .catch(() => {});
    return writes;
  };

  const emit = (user: AuthUser | null) => {
    session = user;
    void persist(user);
    for (const listener of listeners) listener(user);
  };

  return {
    kind: 'preview',
    google: 'unavailable',
    currentUser: () => session,
    async init() {
      if (!loaded) {
        loaded = true;
        try {
          session = parseSession(await store.getItem(PREVIEW_SESSION_KEY));
        } catch {
          session = null;
        }
      }
      await writes;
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
      await writes;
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
      const user: AuthUser = { uid: `local-${newUid()}`, email: null, displayName: displayName.trim() || 'Pengguna pratinjau' };
      emit(user);
      return user;
    },
  };
}
