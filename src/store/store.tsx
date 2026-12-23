import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { emptyState, type AppState, type User } from '../core/types';
import { activeUser, scopeState } from '../core/access';
import { STORAGE_ERROR, type CommitResult, type Mutate } from '../core/commit';
import type { AuthSetup } from '../core/auth/config';
import { seedDemo, removeDemo, hasDemo } from '../core/demo';
import { nowIso } from '../core/id';
import { friendlyAuthMessage, type AuthAdapter, type AuthUser } from '../core/auth/types';
import { CommitQueue } from '../application/commitQueue';
import type { StorageRepository } from '../application/ports';
import { webStorageRepository } from '../infrastructure/web/storageRepository';
import { createAuthAdapter } from '../infrastructure/web/auth';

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
  saving: boolean;
  storageIssue: StorageIssue | null;
  snackbar: string | null;
  update: (mutate: Mutate) => Promise<SaveOutcome>;
  commit: (mutate: Mutate) => Promise<CommitResult>;
  retrySave: () => Promise<SaveOutcome>;
  dismissError: () => void;
  notify: (message: string) => void;
  signOut: () => Promise<void>;
  seedDemo: () => Promise<{ ok: boolean; message: string }>;
  removeDemo: () => Promise<{ ok: boolean; message: string }>;
  startFreshAfterCorrupt: () => Promise<boolean>;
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

export function StoreProvider({
  children,
  authSetup: providedAuthSetup,
  repository: providedRepository,
}: {
  children: ReactNode;
  /** Opsional untuk tes/dekstop: adapter auth yang sudah dibuat; default composition root web. */
  authSetup?: AuthSetup;
  /** Opsional untuk tes/dekstop: implementasi StorageRepository; default adapter localStorage web. */
  repository?: StorageRepository;
}) {
  const repositoryRef = useRef<StorageRepository>(providedRepository ?? webStorageRepository);
  const repository = repositoryRef.current;
  const [authSetup] = useState(() => providedAuthSetup ?? createAuthAdapter());
  const auth = authSetup.adapter;

  const [raw, setRaw] = useState<AppState>(() => structuredClone(emptyState));
  const rawRef = useRef<AppState>(raw);
  const [uid, setUid] = useState<string | null>(null);
  const uidRef = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [authInitDone, setAuthInitDone] = useState(false);
  const authReady = loaded && authInitDone;
  const [authInitError, setAuthInitError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingCount = useRef(0);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [storageIssue, setStorageIssue] = useState<StorageIssue | null>(null);
  const queueRef = useRef<CommitQueue | null>(null);

  const publishRaw = useCallback((next: AppState) => {
    rawRef.current = next;
    setRaw(next);
  }, []);

  // 1) Muat penyimpanan lokal satu kali melalui port StorageRepository (async).
  useEffect(() => {
    let active = true;
    repository
      .load()
      .then((load) => {
        if (!active) return;
        const queue = new CommitQueue({
          raw: load.state,
          blocked: load.corrupt,
          save: (next) => repository.save(next),
        });
        queue.setSession(uidRef.current);
        queueRef.current = queue;
        publishRaw(load.state);
        setStorageIssue(
          load.corrupt
            ? { kind: 'corrupt', message: load.message ?? 'Data tersimpan tidak dapat dibaca.' }
            : load.persisted
              ? null
              : { kind: 'write', message: 'Data terbaca tetapi belum berhasil disimpan ke perangkat. Unduh cadangan sebelum menutup tab.' },
        );
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStorageIssue({
          kind: 'corrupt',
          message: `Data lokal gagal dimuat: ${error instanceof Error ? error.message : String(error)}`,
        });
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [publishRaw]);

  // 2) Inisialisasi sesi auth dan listener perubahan akun.
  useEffect(() => {
    let active = true;
    auth
      .init()
      .then((user) => {
        if (!active) return;
        uidRef.current = user?.uid ?? null;
        setUid(user?.uid ?? null);
        queueRef.current?.setSession(user?.uid ?? null);
      })
      .catch((error) => {
        if (!active) return;
        setAuthInitError(friendlyAuthMessage(error));
      })
      .finally(() => {
        if (active) setAuthInitDone(true);
      });
    const off = auth.onChange((user) => {
      uidRef.current = user?.uid ?? null;
      setUid(user?.uid ?? null);
      queueRef.current?.setSession(user?.uid ?? null);
    });
    return () => {
      active = false;
      off();
    };
  }, [auth]);

  const notify = useCallback((message: string) => {
    setSnackbar(message);
    globalThis.setTimeout(() => setSnackbar((current) => (current === message ? null : current)), 3200);
  }, []);

  const commit = useCallback(
    async (mutate: Mutate): Promise<CommitResult> => {
      const queue = queueRef.current;
      if (!queue) {
        const error = 'Data belum selesai dimuat. Coba lagi sebentar.';
        setLastError(error);
        return { ok: false, state: rawRef.current, error, appended: 0 };
      }
      savingCount.current += 1;
      setSaving(true);
      try {
        const result = await queue.commit(mutate);
        if (result.ok) {
          publishRaw(result.state);
          setLastError(queue.getLastError());
        } else {
          setLastError(result.error ?? STORAGE_ERROR);
        }
        return result;
      } finally {
        savingCount.current -= 1;
        if (savingCount.current === 0) setSaving(false);
      }
    },
    [publishRaw],
  );

  const update = useCallback(
    async (mutate: Mutate): Promise<SaveOutcome> => ((await commit(mutate)).ok ? 'saved' : 'failed'),
    [commit],
  );

  const retrySave = useCallback(async (): Promise<SaveOutcome> => {
    const queue = queueRef.current;
    if (!queue) return 'failed';
    savingCount.current += 1;
    setSaving(true);
    try {
      const { outcome, result } = await queue.retry();
      if (outcome === 'saved') {
        publishRaw(queue.getRaw());
        setLastError(null);
      } else {
        setLastError(result.error ?? queue.getLastError() ?? STORAGE_ERROR);
      }
      return outcome;
    } finally {
      savingCount.current -= 1;
      if (savingCount.current === 0) setSaving(false);
    }
  }, [publishRaw]);

  // 3) Sesi menentukan currentUserId untuk kompatibilitas offline; profil akun dibuat sekali.
  // Mutasi dihitung dari state terbaru di dalam callback agar aman dari StrictMode/double run.
  useEffect(() => {
    if (!authReady) return;
    const queue = queueRef.current;
    if (!queue || queue.isBlocked()) return;
    const sessionUid = uid;
    const authUser = auth.currentUser();
    void (async () => {
      const result = await commit((s) => {
        let next = s;
        let changed = false;
        if (next.currentUserId !== sessionUid) {
          next = { ...next, currentUserId: sessionUid };
          changed = true;
        }
        if (sessionUid && !next.users.some((u) => u.id === sessionUid)) {
          next = { ...next, users: [...next.users, makeAccount(sessionUid, authUser)] };
          changed = true;
        }
        return changed ? next : s;
      });
      if (!result.ok) setLastError(result.error ?? STORAGE_ERROR);
    })();
  }, [authReady, uid, auth, commit]);

  const signOut = useCallback(async () => {
    await auth.signOut();
  }, [auth]);

  const loadDemo = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue) return { ok: false, message: 'Data belum selesai dimuat. Coba lagi sebentar.' };
    if (!owner) return { ok: false, message: 'Masuk dulu sebelum memuat data contoh.' };
    const plan = seedDemo(queue.getRaw(), owner, new Date());
    if (!plan.ok) return { ok: false, message: plan.reason };
    const result = await commit(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Data contoh gagal disimpan.' };
    return { ok: true, message: 'Data contoh dimuat ke akun ini. Semua entri bertanda Contoh dan bisa dihapus lagi.' };
  }, [commit]);

  const dropDemo = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue) return { ok: false, message: 'Data belum selesai dimuat. Coba lagi sebentar.' };
    if (!owner) return { ok: false, message: 'Masuk dulu untuk menghapus data contoh.' };
    const plan = removeDemo(queue.getRaw(), owner);
    if (plan.removed === 0) return { ok: false, message: 'Tidak ada data contoh di akun ini.' };
    const result = await commit(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Data contoh gagal dihapus.' };
    return { ok: true, message: `${plan.removed} entri contoh dihapus dari akun ini.` };
  }, [commit]);

  const startFreshAfterCorrupt = useCallback(async (): Promise<boolean> => {
    if (!(await repository.moveCorruptAside())) {
      setStorageIssue({ kind: 'corrupt', message: 'Cadangan data lama gagal dibuat. Muat ulang halaman dan coba unduh cadangan dulu.' });
      return false;
    }
    const next: AppState = {
      ...structuredClone(emptyState),
      settings: rawRef.current.settings,
      currentUserId: uidRef.current,
      users: uidRef.current ? [makeAccount(uidRef.current, auth.currentUser())] : [],
    };
    if (!(await repository.save(next))) {
      setStorageIssue({ kind: 'write', message: 'Data baru belum berhasil disimpan ke perangkat. Cadangan data lama tetap tersedia.' });
      return false;
    }
    queueRef.current?.replaceState(next);
    publishRaw(next);
    setStorageIssue(null);
    setLastError(null);
    return true;
  }, [auth, publishRaw]);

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
    saving,
    storageIssue,
    snackbar,
    update,
    commit,
    retrySave,
    dismissError: () => {
      setLastError(null);
      queueRef.current?.clearError();
    },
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
    const id = globalThis.setInterval(() => setNow(new Date()), intervalMs);
    return () => globalThis.clearInterval(id);
  }, [intervalMs]);
  return now;
}
