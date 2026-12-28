import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { activeUser, scopeState } from '@manxtask/core/access';
import { nowIso } from '@manxtask/core/id';
import { STORAGE_ERROR, type CommitResult, type Mutate } from '@manxtask/core/commit';
import { hasDemo, removeDemo as removeDemoPlan, seedDemo as seedDemoPlan } from '@manxtask/core/demo';
import type { AuthAdapter, AuthUser } from '@manxtask/core/auth/types';
import { emptyState, type AppState, type User } from '@manxtask/core/types';
import { CommitQueue } from '@manxtask/application/commitQueue';
import type { IdGenerator, StorageRepository } from '@manxtask/application/ports';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { createDevelopmentAuth } from '@/platform/memoryAuth';
import {
  createMemoryStorageRepository,
  type MemoryStorageRepository,
} from '@/platform/memoryStorageRepository';
import { buildChartFixture, buildFinanceFixture, chartFixturePeriod } from '@/features/finance/financeFixtures';
import { buildTaskFixture } from '@/features/tasks/taskFixtures';
import {
  blockedCommitError,
  isStorageBlocked,
  pendingOperationsFor,
  type StorageLoadStatus,
  type StorageMode,
} from '@/features/storage/storageState';
import {
  canSignOut,
  isUnexpectedSessionEnd,
  performExplicitSignOut,
  saveRetryPending,
} from '@/features/storage/logoutPolicy';
import { createStorageLoadRunner } from '@/features/storage/storageLoadRunner';
import { monthLabel } from '@manxtask/core/format';

export type SaveOutcome = 'saved' | 'failed';

export interface NativeStoreValue {
  ready: boolean;
  state: AppState;
  rawState: AppState;
  uid: string | null;
  user: User | null;
  auth: AuthAdapter;
  saving: boolean;
  lastError: string | null;
  snackbar: string | null;
  /** true when the default in-memory development repository is active. */
  isDevelopmentMemory: boolean;
  /** true when the active auth adapter is the in-memory development adapter. */
  isDevelopmentAuth: boolean;
  hasDemoData: boolean;
  /** Status load storage: loading | ready | corrupt | load-error. */
  storageStatus: StorageLoadStatus;
  /** Mode penyimpanan aktual: memory (development) atau persistent. */
  storageMode: StorageMode;
  /** Jumlah operasi pending milik akun aktif (owner-scoped). */
  pendingOperationCount: number;
  /** True bila failed save terakhir masih menunggu retry. */
  hasPendingSaveRetry: boolean;
  /** True bila sesi hilang tanpa logout eksplisit (mis. sesi kedaluwarsa). */
  sessionExpired: boolean;
  dismissSessionExpired: () => void;
  signOut: () => Promise<void>;
  /** Development-only: mensimulasikan sesi berakhir (auth.signOut tanpa penanda logout). */
  simulateSessionExpiry: () => Promise<void>;
  commit: (mutate: Mutate) => Promise<CommitResult>;
  update: (mutate: Mutate) => Promise<SaveOutcome>;
  retrySave: () => Promise<SaveOutcome>;
  /** Memuat ulang data lokal (retry setelah load gagal/corrupt). Tidak tumpang tindih. */
  retryLoad: () => Promise<boolean>;
  /** Membaca data mentah yang rusak untuk dibagikan/diunduh sebelum reset. */
  readCorruptBackup: () => Promise<string | null>;
  /** Menyalin data rusak ke cadangan secara eksplisit lalu mulai dari state kosong. */
  startFreshAfterCorrupt: () => Promise<boolean>;
  notify: (message: string) => void;
  dismissError: () => void;
  seedDemo: () => Promise<{ ok: boolean; message: string }>;
  removeDemo: () => Promise<{ ok: boolean; message: string }>;
  /** Development fixture: controlled M4A finance data, only when owner has no finance data. */
  loadFinanceFixture: () => Promise<{ ok: boolean; message: string }>;
  /** Development fixture: deterministic M4C.1 chart data for the previous month. */
  loadChartFixture: () => Promise<{ ok: boolean; message: string }>;
  /** Development fixture: task/subject data (20 aktif + 1 arsip) untuk QA filter M2-B. */
  loadTaskFixture: () => Promise<{ ok: boolean; message: string }>;
  /** Development fixture: next repository.save call fails once (memory adapter only). */
  simulateNextSaveFailure: () => void;
  /** Development fixture: next repository.save call waits 30 detik (memory adapter only). */
  simulateSlowSave: () => void;
  /** Development fixture: next load gagal lalu storage dimuat ulang. */
  simulateLoadError: () => Promise<void>;
  /** Development fixture: next load corrupt lalu storage dimuat ulang. */
  simulateCorruptLoad: () => Promise<void>;
  /** Development fixture: next load persisted=false lalu storage dimuat ulang. */
  simulateNotPersistedLoad: () => Promise<void>;
  /** Development/QA: tulis data rusak ke SQLite lalu muat ulang (persistent mode only). */
  simulateCorruptSqlite: () => Promise<void>;
}

const NativeStoreContext = createContext<NativeStoreValue | null>(null);

function makeAccount(uid: string, user: AuthUser | null): User {
  const ts = nowIso();
  const email = user?.email ?? '';
  const displayName = user?.displayName?.trim() || '';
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

export interface NativeStoreProviderProps {
  children: ReactNode;
  /** Inject SQLite/AsyncStorage repository later; defaults to in-memory dev repository. */
  repository?: StorageRepository;
  /** Mode penyimpanan eksplisit dari composition root (memory hanya untuk E2E/fault injection). */
  storageMode?: StorageMode;
  /** Inject Firebase native auth later; defaults to in-memory dev auth. */
  auth?: AuthAdapter;
  /** Deterministic ID source; defaults to expo-crypto UUID v4. */
  idGenerator?: IdGenerator;
  /** Development/QA only: tulis data rusak ke SQLite untuk menguji layar corrupt. */
  corruptStorageForDevelopment?: () => Promise<boolean>;
}

export function NativeStoreProvider({
  children,
  repository: providedRepository,
  storageMode: providedStorageMode,
  auth: providedAuth,
  idGenerator: providedIdGenerator,
  corruptStorageForDevelopment,
}: NativeStoreProviderProps) {
  const [repository] = useState<StorageRepository>(
    () => providedRepository ?? createMemoryStorageRepository(),
  );
  const [auth] = useState<AuthAdapter>(() => providedAuth ?? createDevelopmentAuth());
  const [idGenerator] = useState<IdGenerator>(() => providedIdGenerator ?? nativeIdGenerator);
  const isDevelopmentMemory = providedStorageMode
    ? providedStorageMode === 'memory'
    : providedRepository === undefined;
  const storageMode: StorageMode = providedStorageMode ?? (isDevelopmentMemory ? 'memory' : 'persistent');
  const isDevelopmentAuth = (auth as { development?: boolean }).development === true;

  const [raw, setRaw] = useState<AppState>(() => structuredClone(emptyState));
  const rawRef = useRef<AppState>(raw);
  const [uid, setUid] = useState<string | null>(null);
  const uidRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState<StorageLoadStatus>({ kind: 'loading' });
  const storageStatusRef = useRef<StorageLoadStatus>({ kind: 'loading' });
  const [saving, setSaving] = useState(false);
  const savingCount = useRef(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const lastErrorRef = useRef<string | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const explicitLogoutRef = useRef(false);
  const previousUidRef = useRef<string | null>(null);
  const queueRef = useRef<CommitQueue | null>(null);
  const signOutInFlightRef = useRef<Promise<void> | null>(null);
  const loadInFlightRef = useRef<Promise<StorageLoadStatus> | null>(null);

  const publishRaw = useCallback((next: AppState) => {
    rawRef.current = next;
    setRaw(next);
  }, []);

  const updateStorageStatus = useCallback((next: StorageLoadStatus) => {
    storageStatusRef.current = next;
    setStorageStatus(next);
  }, []);

  const [loadRunner] = useState(() =>
    createStorageLoadRunner({ repository, getUid: () => uidRef.current }),
  );

  const loadStorage = useCallback(async (): Promise<StorageLoadStatus> => {
    if (loadInFlightRef.current) return loadInFlightRef.current;
    const promise = (async (): Promise<StorageLoadStatus> => {
      const outcome = await loadRunner.load();
      if (!outcome.applied) {
        setReady(true);
        return storageStatusRef.current;
      }
      if (outcome.status.kind !== 'ready' || !outcome.load) {
        // Corrupt / load gagal: fallback state tidak dipublikasikan dan tidak ada save otomatis.
        queueRef.current = null;
        updateStorageStatus(outcome.status);
        setReady(true);
        return outcome.status;
      }

      const queue = new CommitQueue({
        raw: outcome.load.state,
        blocked: false,
        save: (next) => repository.save(next),
        nextId: () => idGenerator.next(),
      });
      const sessionUid = uidRef.current;
      queue.setSession(sessionUid);
      queueRef.current = queue;

      let initialRaw = outcome.load.state;
      if (sessionUid && !initialRaw.users.some((row) => row.id === sessionUid)) {
        const account = makeAccount(sessionUid, auth.currentUser());
        const result = await queue.commit((s) => ({
          ...s,
          currentUserId: sessionUid,
          users: [...s.users, account],
        }));
        if (result.ok) initialRaw = result.state;
        else setLastError(result.error ?? STORAGE_ERROR);
      }

      publishRaw(initialRaw);
      updateStorageStatus(outcome.status);
      setReady(true);
      return outcome.status;
    })();
    loadInFlightRef.current = promise;
    try {
      return await promise;
    } finally {
      if (loadInFlightRef.current === promise) loadInFlightRef.current = null;
    }
  }, [auth, idGenerator, loadRunner, publishRaw, repository, updateStorageStatus]);

  const retryLoad = useCallback(async (): Promise<boolean> => {
    const status = await loadStorage();
    return status.kind === 'ready';
  }, [loadStorage]);

  const notify = useCallback((message: string) => {
    setSnackbar(message);
    globalThis.setTimeout(() => setSnackbar((current) => (current === message ? null : current)), 3200);
  }, []);

  const readCorruptBackup = useCallback(async (): Promise<string | null> => {
    try {
      return await repository.corruptRaw();
    } catch {
      return null;
    }
  }, [repository]);

  const startFreshAfterCorrupt = useCallback(async (): Promise<boolean> => {
    const moved = await repository.moveCorruptAside().catch(() => false);
    if (!moved) {
      notify('Cadangan data lama gagal dibuat. Data tidak dihapus.');
      return false;
    }
    const currentUid = uidRef.current;
    const next: AppState = {
      ...structuredClone(emptyState),
      settings: rawRef.current.settings ?? emptyState.settings,
      currentUserId: currentUid,
      users: currentUid ? [makeAccount(currentUid, auth.currentUser())] : [],
    };
    const saved = await repository.save(next).catch(() => false);
    if (!saved) {
      notify('Data baru belum berhasil disimpan. Cadangan data lama tetap tersimpan.');
      return false;
    }
    const queue = new CommitQueue({
      raw: next,
      blocked: false,
      save: (candidate) => repository.save(candidate),
      nextId: () => idGenerator.next(),
    });
    queue.setSession(currentUid);
    queueRef.current = queue;
    publishRaw(next);
    updateStorageStatus({ kind: 'ready', source: 'stored', persisted: true });
    notify('Data kosong siap dipakai. Cadangan data lama tetap tersimpan.');
    return true;
  }, [auth, idGenerator, notify, publishRaw, repository, updateStorageStatus]);

  // 1) Init auth, lalu muat repository sekali dan build serial CommitQueue.
  useEffect(() => {
    let active = true;
    void (async () => {
      let signedIn: AuthUser | null = null;
      try {
        signedIn = await auth.init();
      } catch {
        signedIn = null;
      }
      if (!active) return;

      const currentUid = signedIn?.uid ?? null;
      uidRef.current = currentUid;
      previousUidRef.current = currentUid;
      setUid(currentUid);

      await loadStorage();
    })();

    const off = auth.onChange((signedIn) => {
      const nextUid = signedIn?.uid ?? null;
      if (isUnexpectedSessionEnd(previousUidRef.current, nextUid, explicitLogoutRef.current)) {
        setSessionExpired(true);
      }
      if (nextUid) setSessionExpired(false);
      previousUidRef.current = nextUid;
      uidRef.current = nextUid;
      setUid(nextUid);
      queueRef.current?.setSession(nextUid);
    });

    return () => {
      active = false;
      off();
    };
  }, [auth, loadStorage]);

  // 2) Keep currentUserId and the profile row aligned with the signed-in account.
  useEffect(() => {
    if (!ready || !uid) return;
    if (isStorageBlocked(storageStatus)) return;
    const current = rawRef.current;
    if (current.currentUserId === uid && current.users.some((row) => row.id === uid)) return;
    void commitInternal((s) => {
      const needsUser = !s.users.some((row) => row.id === uid);
      if (!needsUser && s.currentUserId === uid) return s;
      return {
        ...s,
        currentUserId: uid,
        users: needsUser ? [...s.users, makeAccount(uid, auth.currentUser())] : s.users,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, uid, storageStatus]);

  const commitInternal = useCallback(async (mutate: Mutate): Promise<CommitResult> => {
    const queue = queueRef.current;
    if (!queue || isStorageBlocked(storageStatusRef.current)) {
      const error = blockedCommitError(storageStatusRef.current);
      setLastError(error);
      return { ok: false, state: rawRef.current, error, appended: 0 };
    }
    savingCount.current += 1;
    setSaving(true);
    try {
      const result = await queue.commit(mutate);
      if (result.ok) {
        publishRaw(result.state);
        setLastError(null);
      } else {
        setLastError(result.error ?? STORAGE_ERROR);
      }
      return result;
    } finally {
      savingCount.current -= 1;
      if (savingCount.current === 0) setSaving(false);
    }
  }, [publishRaw]);

  const update = useCallback(
    async (mutate: Mutate): Promise<SaveOutcome> => ((await commitInternal(mutate)).ok ? 'saved' : 'failed'),
    [commitInternal],
  );

  const retrySave = useCallback(async (): Promise<SaveOutcome> => {
    const queue = queueRef.current;
    if (!queue || isStorageBlocked(storageStatusRef.current)) {
      setLastError(blockedCommitError(storageStatusRef.current));
      return 'failed';
    }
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

  const loadDemo = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue) return { ok: false, message: 'Data belum selesai dimuat. Coba lagi sebentar.' };
    if (!owner) return { ok: false, message: 'Masuk dulu sebelum memuat data contoh.' };
    const plan = seedDemoPlan(queue.getRaw(), owner, new Date());
    if (!plan.ok) return { ok: false, message: plan.reason };
    const result = await commitInternal(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Data contoh gagal disimpan.' };
    return {
      ok: true,
      message: 'Data contoh dimuat ke akun ini. Semua entri bertanda Contoh dan bisa dihapus lagi.',
    };
  }, [commitInternal]);

  const dropDemo = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue) return { ok: false, message: 'Data belum selesai dimuat. Coba lagi sebentar.' };
    if (!owner) return { ok: false, message: 'Masuk dulu untuk menghapus data contoh.' };
    const plan = removeDemoPlan(queue.getRaw(), owner);
    if (plan.removed === 0) return { ok: false, message: 'Tidak ada data contoh di akun ini.' };
    const result = await commitInternal(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Data contoh gagal dihapus.' };
    return { ok: true, message: `${plan.removed} entri contoh dihapus dari akun ini.` };
  }, [commitInternal]);

  const loadFinanceFixtureAction = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue) return { ok: false, message: 'Data belum selesai dimuat. Coba lagi sebentar.' };
    if (!owner) return { ok: false, message: 'Masuk dulu sebelum memuat fixture keuangan.' };
    const plan = buildFinanceFixture(queue.getRaw(), owner, new Date());
    if (!plan.ok) return { ok: false, message: plan.reason };
    const result = await commitInternal(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Fixture keuangan gagal disimpan.' };
    return {
      ok: true,
      message: `Fixture keuangan M4A dimuat (${plan.added} entri + saldo awal). Semua bertanda Contoh.`,
    };
  }, [commitInternal]);

  const loadChartFixtureAction = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue) return { ok: false, message: 'Data belum selesai dimuat. Coba lagi sebentar.' };
    if (!owner) return { ok: false, message: 'Masuk dulu sebelum memuat fixture grafik.' };
    const now = new Date();
    const plan = buildChartFixture(queue.getRaw(), owner, now);
    if (!plan.ok) return { ok: false, message: plan.reason };
    const result = await commitInternal(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Fixture grafik gagal disimpan.' };
    const periodLabel = monthLabel(chartFixturePeriod(now));
    return {
      ok: true,
      message: `Fixture grafik M4C dimuat untuk ${periodLabel} (${plan.added} entri + saldo awal). Buka Laporan bulanan lalu pilih ${periodLabel}. Semua bertanda Contoh.`,
    };
  }, [commitInternal]);

  const loadTaskFixtureAction = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue) return { ok: false, message: 'Data belum selesai dimuat. Coba lagi sebentar.' };
    if (!owner) return { ok: false, message: 'Masuk dulu sebelum memuat fixture tugas.' };
    const plan = buildTaskFixture(queue.getRaw(), owner, new Date());
    if (!plan.ok) return { ok: false, message: plan.reason };
    const result = await commitInternal(() => plan.state);
    if (!result.ok) return { ok: false, message: result.error ?? 'Fixture tugas gagal disimpan.' };
    return {
      ok: true,
      message: `Fixture tugas M2B dimuat (${plan.added} entri: ${plan.activeSubjectCount} mata kuliah aktif + 1 arsip, ${plan.taskCount} tugas). Semua bertanda Contoh.`,
    };
  }, [commitInternal]);

  useEffect(() => {
    lastErrorRef.current = lastError;
  }, [lastError]);

  const simulateNextSaveFailure = useCallback(() => {
    const memoryRepository = repository as Partial<MemoryStorageRepository>;
    memoryRepository.failNextSave?.(1);
  }, [repository]);

  const simulateSlowSave = useCallback(() => {
    const memoryRepository = repository as Partial<MemoryStorageRepository>;
    memoryRepository.delayNextSave?.(30000, 1);
  }, [repository]);

  const simulateLoadError = useCallback(async () => {
    const memoryRepository = repository as Partial<MemoryStorageRepository>;
    memoryRepository.failNextLoad?.(1);
    await retryLoad();
  }, [repository, retryLoad]);

  const simulateCorruptLoad = useCallback(async () => {
    const memoryRepository = repository as Partial<MemoryStorageRepository>;
    memoryRepository.corruptNextLoad?.(1);
    await retryLoad();
  }, [repository, retryLoad]);

  const simulateNotPersistedLoad = useCallback(async () => {
    const memoryRepository = repository as Partial<MemoryStorageRepository>;
    memoryRepository.notPersistedNextLoad?.(1);
    await retryLoad();
  }, [repository, retryLoad]);

  const simulateCorruptSqlite = useCallback(async () => {
    if (!corruptStorageForDevelopment) return;
    const written = await corruptStorageForDevelopment().catch(() => false);
    if (!written) {
      notify('Data uji rusak belum berhasil ditulis. Coba lagi.');
      return;
    }
    await retryLoad();
  }, [corruptStorageForDevelopment, notify, retryLoad]);

  const signOut = useCallback(async () => {
    if (signOutInFlightRef.current) return signOutInFlightRef.current;
    const guard = canSignOut({
      saving: savingCount.current > 0,
      hasPendingSaveRetry: saveRetryPending(
        lastErrorRef.current,
        queueRef.current?.hasPendingRetry() ?? false,
      ),
    });
    if (!guard.allowed) {
      setSnackbar(guard.message);
      return;
    }
    const promise = (async () => {
      explicitLogoutRef.current = true;
      try {
        await performExplicitSignOut(auth, {
          onError: (message) => setSnackbar(message),
        });
      } finally {
        explicitLogoutRef.current = false;
        setSessionExpired(false);
      }
    })();
    signOutInFlightRef.current = promise;
    try {
      await promise;
    } finally {
      if (signOutInFlightRef.current === promise) signOutInFlightRef.current = null;
    }
  }, [auth]);

  const simulateSessionExpiry = useCallback(async () => {
    explicitLogoutRef.current = false;
    await auth.signOut();
  }, [auth]);

  const dismissSessionExpired = useCallback(() => setSessionExpired(false), []);

  const state = useMemo(() => scopeState(raw, uid), [raw, uid]);
  const user = useMemo(() => activeUser(raw, uid), [raw, uid]);
  const hasDemoData = useMemo(() => (uid ? hasDemo(raw, uid) : false), [raw, uid]);
  const pendingOperationCount = useMemo(() => pendingOperationsFor(raw, uid), [raw, uid]);
  const hasPendingSaveRetry = saveRetryPending(
    lastError,
    queueRef.current?.hasPendingRetry() ?? false,
  );

  const value = useMemo<NativeStoreValue>(
    () => ({
      ready,
      state,
      rawState: raw,
      uid,
      user,
      auth,
      saving,
      lastError,
      snackbar,
      isDevelopmentMemory,
      isDevelopmentAuth,
      hasDemoData,
      storageStatus,
      storageMode,
      pendingOperationCount,
      hasPendingSaveRetry,
      sessionExpired,
      dismissSessionExpired,
      signOut,
      simulateSessionExpiry,
      commit: commitInternal,
      update,
      retrySave,
      retryLoad,
      readCorruptBackup,
      startFreshAfterCorrupt,
      notify,
      dismissError: () => {
        setLastError(null);
        queueRef.current?.clearError();
      },
      seedDemo: loadDemo,
      removeDemo: dropDemo,
      loadFinanceFixture: loadFinanceFixtureAction,
      loadChartFixture: loadChartFixtureAction,
      loadTaskFixture: loadTaskFixtureAction,
      simulateNextSaveFailure,
      simulateSlowSave,
      simulateLoadError,
      simulateCorruptLoad,
      simulateNotPersistedLoad,
      simulateCorruptSqlite,
    }),
    [ready, state, raw, uid, user, auth, saving, lastError, snackbar, isDevelopmentMemory, isDevelopmentAuth, hasDemoData, storageStatus, storageMode, pendingOperationCount, hasPendingSaveRetry, sessionExpired, dismissSessionExpired, signOut, simulateSessionExpiry, commitInternal, update, retrySave, retryLoad, readCorruptBackup, startFreshAfterCorrupt, notify, loadDemo, dropDemo, loadFinanceFixtureAction, loadChartFixtureAction, loadTaskFixtureAction, simulateNextSaveFailure, simulateSlowSave, simulateLoadError, simulateCorruptLoad, simulateNotPersistedLoad, simulateCorruptSqlite],
  );

  return <NativeStoreContext.Provider value={value}>{children}</NativeStoreContext.Provider>;
}

export function useNativeStore(): NativeStoreValue {
  const value = useContext(NativeStoreContext);
  if (!value) throw new Error('useNativeStore dipakai di luar NativeStoreProvider');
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
