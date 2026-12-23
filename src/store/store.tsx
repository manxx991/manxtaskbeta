import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { emptyState, type AppState, type User } from '../core/types';
import { loadState, saveState, moveCorruptAside, type LoadResult } from '../lib/storage';
import { activeUser, scopeState } from '../core/access';
import { applyCommit, persistCandidate, STORAGE_ERROR, type CommitResult } from '../core/commit';
import { createAuthAdapter } from '../lib/auth';
import { friendlyAuthMessage, type AuthAdapter, type AuthUser } from '../core/auth/types';
import { seedDemo, removeDemo, hasDemo } from '../core/demo';
import { nowIso } from '../core/id';

export type SaveOutcome = 'saved' | 'failed';

export interface StorageIssue {
  kind: 'corrupt' | 'write';
  message: string;
}

export interface StoreValue {
  /** State yang sudah diproyeksikan ke akun aktif. Semua layar membaca ini. */
  state: AppState;
  /** State lengkap perangkat, hanya untuk operasi internal dan diagnostik. */
  rawState: AppState;
  uid: string | null;
  user: User | null;
  auth: AuthAdapter;
  authKind: AuthAdapter['kind'];
  authNotice?: string;
  authConfigError: string | null;
  authReady: boolean;
  authInitError: string | null;
  deviceAccounts: User[];
  hasDemoData: boolean;
  lastError: string | null;
  storageIssue: StorageIssue | null;
  snackbar: string | null;
  update: (mutate: (state: AppState) => AppState) => SaveOutcome;
  commit: (mutate: (state: AppState) => AppState) => CommitResult;
  retrySave: () => SaveOutcome;
  dismissError: () => void;
  notify: (message: string) => void;
  signOut: () => Promise<void>;
  seedDemo: () => { ok: boolean; message: string };
  removeDemo: () => { ok: boolean; message: string };
  startFreshAfterCorrupt: () => boolean;
}

const StoreContext = createContext<StoreValue | null>(null);

function makeAccount(uid: string, user: AuthUser | null): User {
  const ts = nowIso();
  const email = user?.email ?? '';
  const displayName = user?.displayName?.trim() || email.split('@')[0] || 'Pengguna';
  return {
    id: uid,
    ownerUid: uid,
    createdAt: ts,
    updatedAt: ts,
    displayName,
    email,
    studentType: 'mahasiswa',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
    currencyCode: 'IDR',
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [load] = useState<LoadResult>(() => loadState());
  const [raw, setRaw] = useState<AppState>(load.state);
  const rawRef = useRef(raw);
  const [uid, setUid] = useState<string | null>(null);
  const uidRef = useRef<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authInitError, setAuthInitError] = useState<string | null>(null);
  const [authSetup] = useState(() => createAuthAdapter());
  const auth = authSetup.adapter;
  const [lastError, setLastError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [storageIssue, setStorageIssue] = useState<StorageIssue | null>(() =>
    load.corrupt
      ? { kind: 'corrupt', message: load.message ?? 'Data tersimpan tidak dapat dibaca.' }
      : load.persisted
        ? null
        : { kind: 'write', message: 'Data terbaca tetapi belum berhasil disimpan ke perangkat. Unduh cadangan sebelum menutup tab.' },
  );
  const blockedRef = useRef(load.corrupt);
  const pendingRef = useRef<{ candidate: AppState; base: AppState } | null>(null);

  const replaceRaw = useCallback((next: AppState, persist = true) => {
    rawRef.current = next;
    setRaw(next);
    if (persist) saveState(next);
  }, []);

  useEffect(() => {
    let active = true;
    auth
      .init()
      .then((user) => {
        if (!active) return;
        uidRef.current = user?.uid ?? null;
        setUid(user?.uid ?? null);
      })
      .catch((error) => {
        if (!active) return;
        setAuthInitError(friendlyAuthMessage(error));
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    const off = auth.onChange((user) => {
      uidRef.current = user?.uid ?? null;
      setUid(user?.uid ?? null);
    });
    return () => {
      active = false;
      off();
    };
  }, [auth]);

  // Sesi menentukan currentUserId untuk kompatibilitas offline; profil akun dibuat sekali.
  useEffect(() => {
    if (!authReady) return;
    // Data lama yang belum terbaca menahan SEMUA penulisan, termasuk pembuatan profil sesi,
    // supaya sumber mentah tidak tertimpa sebelum pengguna mengunduh cadangan.
    if (blockedRef.current) return;
    let next = rawRef.current;
    let changed = false;
    if (next.currentUserId !== uid) {
      next = { ...next, currentUserId: uid };
      changed = true;
    }
    if (uid && !next.users.some((u) => u.id === uid)) {
      next = { ...next, users: [...next.users, makeAccount(uid, auth.currentUser())] };
      changed = true;
    }
    if (changed) replaceRaw(next);
  }, [authReady, uid, auth, replaceRaw]);

  const notify = useCallback((message: string) => {
    setSnackbar(message);
    window.setTimeout(() => setSnackbar((current) => (current === message ? null : current)), 3200);
  }, []);

  const commit = useCallback(
    (mutate: (state: AppState) => AppState): CommitResult => {
      const base = rawRef.current;
      const accountUid = uidRef.current;
      if (blockedRef.current) {
        const error = 'Data lama tidak terbaca sehingga penyimpanan ditahan. Unduh cadangan lalu mulai dari data kosong.';
        setLastError(error);
        return { ok: false, state: base, error, appended: 0 };
      }
      const result = applyCommit(base, mutate, { uid: accountUid ?? '', save: saveState });
      if (result.ok) {
        rawRef.current = result.state;
        setRaw(result.state);
        pendingRef.current = null;
        setLastError(null);
      } else {
        setLastError(result.error ?? STORAGE_ERROR);
        pendingRef.current = result.candidate ? { candidate: result.candidate, base } : null;
      }
      return result;
    },
    [],
  );

  const update = useCallback((mutate: (state: AppState) => AppState): SaveOutcome => (commit(mutate).ok ? 'saved' : 'failed'), [commit]);

  const retrySave = useCallback((): SaveOutcome => {
    const pending = pendingRef.current;
    if (!pending) return 'saved';
    if (pending.base !== rawRef.current) {
      pendingRef.current = null;
      setLastError(null);
      return 'failed';
    }
    if (!persistCandidate(pending.candidate, { save: saveState })) {
      setLastError(STORAGE_ERROR);
      return 'failed';
    }
    rawRef.current = pending.candidate;
    setRaw(pending.candidate);
    pendingRef.current = null;
    setLastError(null);
    return 'saved';
  }, []);

  const signOut = useCallback(async () => {
    await auth.signOut();
  }, [auth]);

  const loadDemo = useCallback((): { ok: boolean; message: string } => {
    const owner = uidRef.current;
    if (!owner) return { ok: false, message: 'Masuk dulu sebelum memuat data contoh.' };
    const plan = seedDemo(rawRef.current, owner, new Date());
    if (!plan.ok) return { ok: false, message: plan.reason };
    const result = commit(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Data contoh gagal disimpan.' };
    return { ok: true, message: 'Data contoh dimuat ke akun ini. Semua entri bertanda Contoh dan bisa dihapus lagi.' };
  }, [commit]);

  const dropDemo = useCallback((): { ok: boolean; message: string } => {
    const owner = uidRef.current;
    if (!owner) return { ok: false, message: 'Masuk dulu untuk menghapus data contoh.' };
    const plan = removeDemo(rawRef.current, owner);
    if (plan.removed === 0) return { ok: false, message: 'Tidak ada data contoh di akun ini.' };
    const result = commit(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Data contoh gagal dihapus.' };
    return { ok: true, message: `${plan.removed} entri contoh dihapus dari akun ini.` };
  }, [commit]);

  const startFreshAfterCorrupt = useCallback((): boolean => {
    if (!moveCorruptAside()) {
      setStorageIssue({ kind: 'corrupt', message: 'Cadangan data lama gagal dibuat. Muat ulang halaman dan coba unduh cadangan dulu.' });
      return false;
    }
    const next: AppState = {
      ...structuredClone(emptyState),
      settings: rawRef.current.settings,
      currentUserId: uidRef.current,
      users: uidRef.current ? [makeAccount(uidRef.current, auth.currentUser())] : [],
    };
    blockedRef.current = false;
    replaceRaw(next);
    setStorageIssue(null);
    setLastError(null);
    return true;
  }, [auth, replaceRaw]);

  const state = useMemo(() => scopeState(raw, uid), [raw, uid]);
  const user = useMemo(() => activeUser(raw, uid), [raw, uid]);
  const hasDemoData = useMemo(() => (uid ? hasDemo(raw, uid) : false), [raw, uid]);

  const value: StoreValue = {
    state,
    rawState: raw,
    uid,
    user,
    auth,
    authKind: auth.kind,
    authNotice: authSetup.notice,
    authConfigError: authSetup.configError ?? null,
    authReady,
    authInitError,
    deviceAccounts: raw.users,
    hasDemoData,
    lastError,
    storageIssue,
    snackbar,
    update,
    commit,
    retrySave,
    dismissError: () => setLastError(null),
    notify,
    signOut,
    seedDemo: loadDemo,
    removeDemo: dropDemo,
    startFreshAfterCorrupt,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore dipakai di luar StoreProvider');
  return value;
}

export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
