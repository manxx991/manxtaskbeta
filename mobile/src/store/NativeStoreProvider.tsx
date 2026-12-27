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
  hasDemoData: boolean;
  /** True bila sesi hilang tanpa logout eksplisit (mis. sesi kedaluwarsa). */
  sessionExpired: boolean;
  dismissSessionExpired: () => void;
  signOut: () => Promise<void>;
  /** Development-only: mensimulasikan sesi berakhir (auth.signOut tanpa penanda logout). */
  simulateSessionExpiry: () => Promise<void>;
  commit: (mutate: Mutate) => Promise<CommitResult>;
  update: (mutate: Mutate) => Promise<SaveOutcome>;
  retrySave: () => Promise<SaveOutcome>;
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
  /** Inject Firebase native auth later; defaults to in-memory dev auth. */
  auth?: AuthAdapter;
  /** Deterministic ID source; defaults to expo-crypto UUID v4. */
  idGenerator?: IdGenerator;
}

export function NativeStoreProvider({
  children,
  repository: providedRepository,
  auth: providedAuth,
  idGenerator: providedIdGenerator,
}: NativeStoreProviderProps) {
  const [repository] = useState<StorageRepository>(
    () => providedRepository ?? createMemoryStorageRepository(),
  );
  const [auth] = useState<AuthAdapter>(() => providedAuth ?? createDevelopmentAuth());
  const [idGenerator] = useState<IdGenerator>(() => providedIdGenerator ?? nativeIdGenerator);
  const isDevelopmentMemory = providedRepository === undefined;

  const [raw, setRaw] = useState<AppState>(() => structuredClone(emptyState));
  const rawRef = useRef<AppState>(raw);
  const [uid, setUid] = useState<string | null>(null);
  const uidRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingCount = useRef(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const explicitLogoutRef = useRef(false);
  const previousUidRef = useRef<string | null>(null);
  const queueRef = useRef<CommitQueue | null>(null);

  const publishRaw = useCallback((next: AppState) => {
    rawRef.current = next;
    setRaw(next);
  }, []);

  // 1) Load the injected repository once and build the serial CommitQueue.
  useEffect(() => {
    let active = true;
    void (async () => {
      const load = await repository.load();
      const signedIn = await auth.init();
      if (!active) return;

      const currentUid = signedIn?.uid ?? null;
      uidRef.current = currentUid;
      previousUidRef.current = currentUid;
      setUid(currentUid);

      const queue = new CommitQueue({
        raw: load.state,
        blocked: load.corrupt,
        save: (next) => repository.save(next),
        nextId: () => idGenerator.next(),
      });
      queue.setSession(currentUid);
      queueRef.current = queue;

      let initialRaw = load.state;
      if (currentUid && !initialRaw.users.some((row) => row.id === currentUid)) {
        const account = makeAccount(currentUid, signedIn);
        const result = await queue.commit((s) => ({
          ...s,
          currentUserId: currentUid,
          users: [...s.users, account],
        }));
        if (!active) return;
        if (result.ok) initialRaw = result.state;
        else setLastError(result.error ?? STORAGE_ERROR);
      }

      publishRaw(initialRaw);
      setReady(true);
    })().catch((error: unknown) => {
      if (!active) return;
      setLastError(error instanceof Error ? error.message : String(error));
      setReady(true);
    });

    const off = auth.onChange((signedIn) => {
      const nextUid = signedIn?.uid ?? null;
      if (previousUidRef.current && !nextUid && !explicitLogoutRef.current) {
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
  }, [auth, repository, idGenerator, publishRaw]);

  // 2) Keep currentUserId and the profile row aligned with the signed-in account.
  useEffect(() => {
    if (!ready || !uid) return;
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
  }, [ready, uid]);

  const commitInternal = useCallback(async (mutate: Mutate): Promise<CommitResult> => {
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

  const notify = useCallback((message: string) => {
    setSnackbar(message);
    globalThis.setTimeout(() => setSnackbar((current) => (current === message ? null : current)), 3200);
  }, []);

  const simulateNextSaveFailure = useCallback(() => {
    const memoryRepository = repository as Partial<MemoryStorageRepository>;
    memoryRepository.failNextSave?.(1);
  }, [repository]);

  const signOut = useCallback(async () => {
    explicitLogoutRef.current = true;
    try {
      await auth.signOut();
    } finally {
      explicitLogoutRef.current = false;
      setSessionExpired(false);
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
      hasDemoData,
      sessionExpired,
      dismissSessionExpired,
      signOut,
      simulateSessionExpiry,
      commit: commitInternal,
      update,
      retrySave,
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
    }),
    [ready, state, raw, uid, user, auth, saving, lastError, snackbar, isDevelopmentMemory, hasDemoData, sessionExpired, dismissSessionExpired, signOut, simulateSessionExpiry, commitInternal, update, retrySave, notify, loadDemo, dropDemo, loadFinanceFixtureAction, loadChartFixtureAction, loadTaskFixtureAction, simulateNextSaveFailure],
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
