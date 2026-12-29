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
import { AppState as ReactAppState } from 'react-native';
import { activeUser, scopeState } from '@manxtask/core/access';
import { nowIso } from '@manxtask/core/id';
import {
  STORAGE_ERROR,
  conflictCount,
  failedCount,
  pendingCount,
  unsyncedCount,
  type CommitResult,
  type Mutate,
} from '@manxtask/core/commit';
import { hasDemo, removeDemo as removeDemoPlan, seedDemo as seedDemoPlan } from '@manxtask/core/demo';
import type { AuthAdapter, AuthUser } from '@manxtask/core/auth/types';
import { emptyState, type AppState, type User } from '@manxtask/core/types';
import { CommitQueue } from '@manxtask/application/commitQueue';
import {
  createSyncEngine,
  resolveSyncConflict as resolveSyncConflictState,
  retryFailedOperations,
  type SyncRunResult,
} from '@manxtask/application/syncEngine';
import { friendlySyncMessage } from '@manxtask/application/syncErrors';
import type {
  IdGenerator,
  NotificationPermissionStatus,
  StorageRepository,
  SyncTransport,
} from '@manxtask/application/ports';
import {
  reminderPlanFingerprint,
  resolveReminderTarget,
  type ReminderNotificationData,
  type ReminderScheduleStatus,
} from '@manxtask/core/reminderPlan';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { createDevelopmentAuth } from '@/platform/memoryAuth';
import {
  createMemoryStorageRepository,
  type MemoryStorageRepository,
} from '@/platform/memoryStorageRepository';
import {
  createSyncCursorStore,
  type DeviceStateRepository,
} from '@/platform/deviceStateRepository';
import type { ReminderNotificationScheduler } from '@/platform/notificationScheduler';
import {
  IDLE_REMINDER_STATUS,
  createReminderCoordinator,
  type ReminderCoordinator,
} from '@/features/notifications/reminderCoordinator';
import type {
  FakeSyncControls,
  NativeSyncMode,
} from '@/platform/nativeSync';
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
import {
  SYNC_PERIODIC_RETRY_MS,
  syncConflictViews,
  syncStatusLabel as computeSyncStatusLabel,
  type SyncConflictView,
} from '@/features/sync/syncState';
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
  /** Mode transport sinkronisasi: none | fake | firebase. */
  syncMode: NativeSyncMode;
  syncDescription: string;
  syncRunning: boolean;
  syncError: string | null;
  /** Error yang ditampilkan: syncError terakhir atau lastError operasi failed milik akun aktif. */
  syncErrorMessage: string | null;
  syncLastResult: SyncRunResult | null;
  /** Jumlah operasi belum tersinkron: pending + in_flight + failed + conflict. */
  syncUnsyncedCount: number;
  syncPendingCount: number;
  syncFailedCount: number;
  syncConflictCount: number;
  syncConflicts: SyncConflictView[];
  syncStatusLabel: string;
  runSync: () => Promise<boolean>;
  retrySyncFailed: () => Promise<boolean>;
  resolveConflict: (operationId: string, choice: 'local' | 'server') => Promise<boolean>;
  fakeSyncOffline: boolean;
  setFakeSyncOffline: (value: boolean) => Promise<void>;
  fakeSyncFailNext: (code: string) => Promise<void>;
  fakeSyncInjectRemoteEdit: () => Promise<boolean>;
  fakeSyncSummaryText: string;
  refreshFakeSyncSummary: () => Promise<void>;
  /** Izin notifikasi OS terbaru (sumber kebenaran saat aplikasi aktif/resume). */
  notificationPermission: NotificationPermissionStatus;
  /** Saklar global pengingat (AppState.settings.remindersEnabled). */
  remindersEnabled: boolean;
  /** true hanya bila izin OS granted dan saklar global aktif. */
  remindersActive: boolean;
  /** Minta izin notifikasi secara eksplisit (hanya dari aksi pengguna, REM-03). */
  requestNotificationPermission: () => Promise<NotificationPermissionStatus>;
  /** Ubah saklar global pengingat; mengaktifkan akan meminta izin bila belum granted. */
  setRemindersEnabled: (
    enabled: boolean,
  ) => Promise<{ ok: boolean; permission: NotificationPermissionStatus; message: string }>;
  /** Menjadwalkan ulang seluruh pengingat lokal secara manual. */
  rescheduleReminders: () => Promise<boolean>;
  /** Jumlah pengingat yang terakhir terjadwal di perangkat ini. */
  scheduledReminderCount: number;
  /** Status terakhir koordinator pengingat. */
  reminderScheduleStatus: ReminderScheduleStatus;
  /** Rute detail yang harus dibuka setelah notifikasi diketuk (dikonsumsi RootNavigator). */
  notificationRoute: string | null;
  clearNotificationRoute: () => void;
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
  /** Device state/cursor SQLite untuk sync worker. */
  deviceStateRepository?: DeviceStateRepository;
  /** Transport sinkronisasi (Firebase atau fake development); null = belum dikonfigurasi. */
  syncTransport?: SyncTransport | null;
  syncMode?: NativeSyncMode;
  syncDescription?: string;
  /** Development/QA only: kontrol fake sync server untuk E2E. */
  fakeSyncControls?: FakeSyncControls | null;
  /** Penjadwal notifikasi lokal (expo-notifications); null = pengingat tidak dijadwalkan. */
  notificationScheduler?: ReminderNotificationScheduler | null;
}

export function NativeStoreProvider({
  children,
  repository: providedRepository,
  storageMode: providedStorageMode,
  auth: providedAuth,
  idGenerator: providedIdGenerator,
  corruptStorageForDevelopment,
  deviceStateRepository: providedDeviceStateRepository,
  syncTransport: providedSyncTransport,
  syncMode: providedSyncMode,
  syncDescription: providedSyncDescription,
  fakeSyncControls: providedFakeSyncControls,
  notificationScheduler: providedNotificationScheduler,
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
  const syncTransport = providedSyncTransport ?? null;
  const syncMode: NativeSyncMode = providedSyncMode ?? 'none';
  const syncDescription = providedSyncDescription ?? 'Sinkronisasi cloud belum tersedia.';
  const fakeSyncControls = providedFakeSyncControls ?? null;
  const deviceStateRepository = providedDeviceStateRepository ?? null;
  const notificationScheduler = providedNotificationScheduler ?? null;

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
  const deviceIdRef = useRef<string | null>(null);
  const sessionGenerationRef = useRef(0);
  const syncRunningRef = useRef(false);
  const [syncRunning, setSyncRunning] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncLastResult, setSyncLastResult] = useState<SyncRunResult | null>(null);
  const [syncSyncedOnce, setSyncSyncedOnce] = useState(false);
  const [fakeSyncOffline, setFakeSyncOfflineState] = useState(false);
  const [fakeSyncSummaryText, setFakeSyncSummaryText] = useState('');
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionStatus>('default');
  const notificationPermissionRef = useRef<NotificationPermissionStatus>('default');
  const [reminderStatus, setReminderStatus] = useState<ReminderScheduleStatus>({
    ...IDLE_REMINDER_STATUS,
  });
  const [pendingNotificationData, setPendingNotificationData] = useState<ReminderNotificationData | null>(
    null,
  );
  const [notificationRoute, setNotificationRoute] = useState<string | null>(null);
  const lastReminderFingerprintRef = useRef<string>('');
  const cursorStore = useMemo(
    () => (deviceStateRepository ? createSyncCursorStore(deviceStateRepository) : null),
    [deviceStateRepository],
  );
  const reminderCoordinator = useMemo<ReminderCoordinator | null>(() => {
    if (!notificationScheduler) return null;
    return createReminderCoordinator({
      scheduler: notificationScheduler,
      getState: () => queueRef.current?.getRaw() ?? rawRef.current,
      getSession: () => ({ uid: uidRef.current, generation: sessionGenerationRef.current }),
      savePermission: (permission) =>
        deviceStateRepository?.setNotificationPermission(permission) ?? Promise.resolve(false),
      saveStatus: (status) =>
        deviceStateRepository?.setReminderScheduleStatus(status) ?? Promise.resolve(false),
      onStatus: (status) => {
        notificationPermissionRef.current = status.permission;
        setNotificationPermission(status.permission);
        setReminderStatus(status);
      },
    });
  }, [deviceStateRepository, notificationScheduler]);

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
        deviceId: () => deviceIdRef.current ?? undefined,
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

  const refreshFakeSyncSummary = useCallback(async () => {
    if (!fakeSyncControls) {
      setFakeSyncSummaryText('');
      return;
    }
    const owner = uidRef.current;
    if (!owner) {
      setFakeSyncSummaryText('Server dev: belum ada akun aktif');
      return;
    }
    try {
      const summary = await fakeSyncControls.summary(owner);
      const offline = fakeSyncControls.isOffline();
      setFakeSyncOfflineState(offline);
      setFakeSyncSummaryText(
        `Server dev: ${offline ? 'offline' : 'online'}, ${summary.operations} operasi, ${summary.entities} entitas, ${summary.conflicts} konflik`,
      );
    } catch {
      setFakeSyncSummaryText('Server dev: gagal dibaca');
    }
  }, [fakeSyncControls]);

  const runSyncNow = useCallback(async (): Promise<boolean> => {
    if (!syncTransport || syncRunningRef.current || !queueRef.current) return false;
    syncRunningRef.current = true;
    setSyncRunning(true);
    setSyncError(null);
    try {
      const engine = createSyncEngine({
        transport: syncTransport,
        state: {
          getState: () => queueRef.current?.getRaw() ?? rawRef.current,
          applyState: async (mutate) => {
            const queue = queueRef.current;
            if (!queue) return { ok: false, state: rawRef.current, error: 'Data belum siap.' };
            const result = await queue.applyState(mutate);
            if (result.ok) publishRaw(result.state);
            return result;
          },
        },
        getSession: () => ({ uid: uidRef.current, generation: sessionGenerationRef.current }),
        cursorStore: cursorStore ?? undefined,
        deviceId: () => deviceIdRef.current ?? undefined,
      });
      const result = await engine.run();
      setSyncLastResult(result);
      if (result.sessionChanged) {
        setSyncError('Sesi berubah; hasil sinkronisasi diabaikan.');
      } else if (result.errors.length > 0) {
        setSyncError(result.errors[result.errors.length - 1]);
      } else {
        setSyncError(null);
      }
      if (result.ok) setSyncSyncedOnce(true);
      await refreshFakeSyncSummary();
      return result.ok;
    } catch (error) {
      setSyncError(friendlySyncMessage(error));
      return false;
    } finally {
      syncRunningRef.current = false;
      setSyncRunning(false);
    }
  }, [cursorStore, publishRaw, refreshFakeSyncSummary, syncTransport]);

  const retrySyncFailed = useCallback(async (): Promise<boolean> => {
    const queue = queueRef.current;
    const owner = uidRef.current;
    if (!queue || !owner) return false;
    const applied = await queue.applyState((state) => retryFailedOperations(state, owner).state);
    if (applied.ok) publishRaw(applied.state);
    return runSyncNow();
  }, [publishRaw, runSyncNow]);

  const resolveConflict = useCallback(
    async (operationId: string, choice: 'local' | 'server'): Promise<boolean> => {
      const queue = queueRef.current;
      const owner = uidRef.current;
      if (!queue || !owner) return false;
      const applied = await queue.applyState((state) =>
        resolveSyncConflictState(state, owner, operationId, choice, new Date().toISOString()).state,
      );
      if (!applied.ok) {
        setSyncError(applied.error ?? 'Konflik belum berhasil diselesaikan.');
        return false;
      }
      publishRaw(applied.state);
      if (choice === 'local') return runSyncNow();
      return true;
    },
    [publishRaw, runSyncNow],
  );

  const setFakeSyncOffline = useCallback(
    async (value: boolean) => {
      if (!fakeSyncControls) return;
      await fakeSyncControls.setOffline(value);
      setFakeSyncOfflineState(value);
      await refreshFakeSyncSummary();
    },
    [fakeSyncControls, refreshFakeSyncSummary],
  );

  const fakeSyncFailNext = useCallback(
    async (code: string) => {
      if (!fakeSyncControls) return;
      await fakeSyncControls.failNextPush(code);
      notify(`Fixture dev: push berikutnya akan ditolak (${code})`);
    },
    [fakeSyncControls, notify],
  );

  const fakeSyncInjectRemoteEdit = useCallback(async (): Promise<boolean> => {
    const owner = uidRef.current;
    if (!fakeSyncControls || !owner) return false;
    const result = await fakeSyncControls.injectRemoteTaskEdit(owner);
    if (!result) {
      notify('Fixture dev: belum ada tugas di server untuk diedit.');
      return false;
    }
    notify(`Fixture dev: tugas server diedit menjadi "${result.title}"`);
    await refreshFakeSyncSummary();
    return true;
  }, [fakeSyncControls, notify, refreshFakeSyncSummary]);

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
      deviceId: () => deviceIdRef.current ?? undefined,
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
      const changed = previousUidRef.current !== nextUid;
      if (changed) sessionGenerationRef.current += 1;
      if (isUnexpectedSessionEnd(previousUidRef.current, nextUid, explicitLogoutRef.current)) {
        setSessionExpired(true);
      }
      if (nextUid) setSessionExpired(false);
      previousUidRef.current = nextUid;
      uidRef.current = nextUid;
      setUid(nextUid);
      queueRef.current?.setSession(nextUid);
      if (changed) {
        setSyncError(null);
        setSyncLastResult(null);
        setSyncSyncedOnce(false);
        // Batalkan pengingat sesi lama dan jadwalkan ulang hanya untuk sesi baru.
        void reminderCoordinator?.sync();
      }
    });

    return () => {
      active = false;
      off();
    };
  }, [auth, loadStorage, reminderCoordinator]);

  useEffect(() => {
    if (!deviceStateRepository) return;
    let active = true;
    void deviceStateRepository
      .getOrCreateDeviceId()
      .then((id) => {
        if (active) deviceIdRef.current = id;
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [deviceStateRepository]);

  useEffect(() => {
    if (!deviceStateRepository) return;
    void deviceStateRepository.setActiveUid(uid).catch(() => {});
  }, [deviceStateRepository, uid]);

  useEffect(() => {
    if (!uid || !cursorStore) {
      setSyncSyncedOnce(false);
      return;
    }
    let active = true;
    void cursorStore
      .read(uid)
      .then((cursor) => {
        if (active && cursor) setSyncSyncedOnce(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cursorStore, uid]);

  useEffect(() => {
    if (!ready || !uid || !syncTransport) return;
    let active = true;
    const start = () => {
      if (active) void runSyncNow();
    };
    const initialTimer = setTimeout(start, 600);
    const subscription = ReactAppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') start();
    });
    const interval = setInterval(() => {
      const current = queueRef.current?.getRaw();
      if (current && unsyncedCount(current, uid) > 0 && !syncRunningRef.current) start();
    }, SYNC_PERIODIC_RETRY_MS);
    void refreshFakeSyncSummary();
    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(interval);
      subscription.remove();
    };
  }, [ready, uid, syncTransport, runSyncNow, refreshFakeSyncSummary]);

  // Pengingat lokal (Phase 7C): pasang handler + channel sekali saat runtime tersedia.
  useEffect(() => {
    if (!notificationScheduler) return;
    void notificationScheduler.setup().catch(() => {});
  }, [notificationScheduler]);

  // Baca status izin/penjadwalan terakhir dari device_state agar UI tidak menampilkan
  // default kosong sebelum pemeriksaan OS pertama selesai. OS tetap sumber kebenaran.
  useEffect(() => {
    if (!deviceStateRepository) return;
    let active = true;
    void deviceStateRepository
      .getNotificationPermission()
      .then((stored) => {
        if (!active) return;
        notificationPermissionRef.current = stored;
        setNotificationPermission(stored);
      })
      .catch(() => {});
    void deviceStateRepository
      .getReminderScheduleStatus()
      .then((stored) => {
        if (!active || !stored) return;
        setReminderStatus(stored);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [deviceStateRepository]);

  // Jadwalkan ulang setiap kali data pengingat berubah (commit, pull, atau resolusi konflik).
  useEffect(() => {
    if (!reminderCoordinator || !ready) return;
    if (isStorageBlocked(storageStatus)) return;
    const fingerprint = `${uid ?? ''}|${reminderPlanFingerprint(raw, uid)}`;
    if (lastReminderFingerprintRef.current === fingerprint) return;
    lastReminderFingerprintRef.current = fingerprint;
    void reminderCoordinator.sync();
  }, [ready, raw, reminderCoordinator, storageStatus, uid]);

  // Saat aplikasi kembali aktif: baca ulang izin OS (bisa dicabut dari pengaturan) lalu
  // jadwalkan ulang. Tidak pernah memunculkan dialog izin.
  useEffect(() => {
    if (!reminderCoordinator) return;
    const subscription = ReactAppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void reminderCoordinator.sync();
    });
    return () => subscription.remove();
  }, [reminderCoordinator]);

  // Respons tap notifikasi (termasuk cold start) -> rute detail yang diproses RootNavigator.
  useEffect(() => {
    if (!notificationScheduler) return;
    let active = true;
    const unsubscribe = notificationScheduler.subscribeResponses((response) => {
      if (active) setPendingNotificationData(response.data);
    });
    void (async () => {
      try {
        const initial = await notificationScheduler.getLastResponse();
        if (active && initial?.data) {
          setPendingNotificationData(initial.data);
          await notificationScheduler.clearLastResponse();
        }
      } catch {
        // Cold-start response tidak tersedia.
      }
    })();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [notificationScheduler]);

  useEffect(() => {
    if (!pendingNotificationData) return;
    if (!ready || isStorageBlocked(storageStatus)) return;
    if (!uid) return;
    const latestState = queueRef.current?.getRaw() ?? rawRef.current;
    const resolution = resolveReminderTarget(latestState, uid, pendingNotificationData);
    setPendingNotificationData(null);
    if (!resolution.ok && resolution.message) notify(resolution.message);
    setNotificationRoute(resolution.path);
  }, [pendingNotificationData, notify, ready, raw, storageStatus, uid]);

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

  // Cerminkan izin OS terbaru ke AppState.settings.notificationPermission (bukan operasi sync).
  useEffect(() => {
    if (!queueRef.current || isStorageBlocked(storageStatusRef.current)) return;
    if (rawRef.current.settings.notificationPermission === notificationPermission) return;
    void commitInternal((s) =>
      s.settings.notificationPermission === notificationPermission
        ? s
        : { ...s, settings: { ...s.settings, notificationPermission } },
    );
  }, [commitInternal, notificationPermission]);

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermissionStatus> => {
    if (!reminderCoordinator) return notificationPermissionRef.current;
    const permission = await reminderCoordinator.requestPermission();
    notificationPermissionRef.current = permission;
    setNotificationPermission(permission);
    await reminderCoordinator.sync();
    return permission;
  }, [reminderCoordinator]);

  const rescheduleReminders = useCallback(async (): Promise<boolean> => {
    if (!reminderCoordinator) return false;
    const result = await reminderCoordinator.sync();
    if (result.stale) return false;
    if (result.status.kind === 'error') {
      notify(result.status.message ?? 'Pengingat gagal dijadwalkan ulang.');
      return false;
    }
    if (result.status.kind === 'permission-denied' || result.status.kind === 'permission-required') {
      notify('Pengingat belum aktif. Izin notifikasi belum diberikan.');
      return true;
    }
    if (result.status.kind === 'disabled') {
      notify('Pengingat global sedang nonaktif.');
      return true;
    }
    if (result.status.kind === 'no-session') return false;
    notify(`Pengingat dijadwalkan ulang (${result.scheduledCount} pengingat).`);
    return true;
  }, [notify, reminderCoordinator]);

  const setRemindersEnabled = useCallback(
    async (
      enabled: boolean,
    ): Promise<{ ok: boolean; permission: NotificationPermissionStatus; message: string }> => {
      if (!reminderCoordinator) {
        return {
          ok: false,
          permission: notificationPermissionRef.current,
          message: 'Pengingat tidak tersedia di perangkat ini.',
        };
      }
      let permission = notificationPermissionRef.current;
      if (enabled) {
        // Status izin OS terbaru adalah sumber kebenaran; jangan mengaktifkan bila dicabut.
        permission = await reminderCoordinator.refreshPermission();
        notificationPermissionRef.current = permission;
        setNotificationPermission(permission);
        if (permission !== 'granted') {
          // Izin hanya diminta karena aksi eksplisit pengguna mengaktifkan pengingat (REM-03).
          permission = await reminderCoordinator.requestPermission();
          notificationPermissionRef.current = permission;
          setNotificationPermission(permission);
        }
        if (permission !== 'granted') {
          await reminderCoordinator.sync();
          const message = 'Pengingat belum aktif. Izin notifikasi belum diberikan.';
          notify(message);
          return { ok: false, permission, message };
        }
      }
      const saved = await commitInternal((s) =>
        s.settings.remindersEnabled === enabled
          ? s
          : { ...s, settings: { ...s.settings, remindersEnabled: enabled } },
      );
      if (!saved.ok) {
        const message = saved.error ?? 'Pengaturan pengingat gagal disimpan.';
        notify(message);
        return { ok: false, permission: notificationPermissionRef.current, message };
      }
      await reminderCoordinator.sync();
      const message = enabled
        ? 'Pengingat tugas dan kelas diaktifkan.'
        : 'Pengingat tugas dan kelas dinonaktifkan.';
      notify(message);
      return { ok: true, permission: notificationPermissionRef.current, message };
    },
    [commitInternal, notify, reminderCoordinator],
  );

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
  const syncUnsyncedCount = useMemo(() => unsyncedCount(raw, uid ?? undefined), [raw, uid]);
  const syncPendingCount = useMemo(() => pendingCount(raw, uid ?? undefined), [raw, uid]);
  const syncFailedCount = useMemo(() => failedCount(raw, uid ?? undefined), [raw, uid]);
  const syncConflictCount = useMemo(() => conflictCount(raw, uid ?? undefined), [raw, uid]);
  const syncConflicts = useMemo(
    () => syncConflictViews(uid ? raw.syncQueue.filter((op) => op.ownerUid === uid) : []),
    [raw, uid],
  );
  const currentSyncStatusLabel = useMemo(
    () =>
      computeSyncStatusLabel({
        mode: syncMode,
        running: syncRunning,
        unsynced: syncUnsyncedCount,
        failed: syncFailedCount,
        conflicts: syncConflictCount,
        syncedOnce: syncSyncedOnce,
        hasError: Boolean(syncError),
      }),
    [syncMode, syncRunning, syncUnsyncedCount, syncFailedCount, syncConflictCount, syncSyncedOnce, syncError],
  );
  const syncErrorMessage = useMemo(() => {
    if (syncError) return syncError;
    if (!uid) return null;
    const failed = raw.syncQueue.filter(
      (op) => op.ownerUid === uid && op.state === 'failed' && op.lastError,
    );
    return failed.length > 0 ? (failed[failed.length - 1].lastError ?? null) : null;
  }, [raw, syncError, uid]);
  const hasPendingSaveRetry = saveRetryPending(
    lastError,
    queueRef.current?.hasPendingRetry() ?? false,
  );
  const remindersEnabled = state.settings.remindersEnabled === true;
  const remindersActive = remindersEnabled && notificationPermission === 'granted';
  const scheduledReminderCount = reminderStatus.scheduledCount;
  const clearNotificationRoute = useCallback(() => setNotificationRoute(null), []);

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
      syncMode,
      syncDescription,
      syncRunning,
      syncError,
      syncErrorMessage,
      syncLastResult,
      syncUnsyncedCount,
      syncPendingCount,
      syncFailedCount,
      syncConflictCount,
      syncConflicts,
      syncStatusLabel: currentSyncStatusLabel,
      runSync: runSyncNow,
      retrySyncFailed,
      resolveConflict,
      fakeSyncOffline,
      setFakeSyncOffline,
      fakeSyncFailNext,
      fakeSyncInjectRemoteEdit,
      fakeSyncSummaryText,
      refreshFakeSyncSummary,
      notificationPermission,
      remindersEnabled,
      remindersActive,
      requestNotificationPermission,
      setRemindersEnabled,
      rescheduleReminders,
      scheduledReminderCount,
      reminderScheduleStatus: reminderStatus,
      notificationRoute,
      clearNotificationRoute,
    }),
    [ready, state, raw, uid, user, auth, saving, lastError, snackbar, isDevelopmentMemory, isDevelopmentAuth, hasDemoData, storageStatus, storageMode, pendingOperationCount, hasPendingSaveRetry, sessionExpired, dismissSessionExpired, signOut, simulateSessionExpiry, commitInternal, update, retrySave, retryLoad, readCorruptBackup, startFreshAfterCorrupt, notify, loadDemo, dropDemo, loadFinanceFixtureAction, loadChartFixtureAction, loadTaskFixtureAction, simulateNextSaveFailure, simulateSlowSave, simulateLoadError, simulateCorruptLoad, simulateNotPersistedLoad, simulateCorruptSqlite, syncMode, syncDescription, syncRunning, syncError, syncErrorMessage, syncLastResult, syncUnsyncedCount, syncPendingCount, syncFailedCount, syncConflictCount, syncConflicts, currentSyncStatusLabel, runSyncNow, retrySyncFailed, resolveConflict, fakeSyncOffline, setFakeSyncOffline, fakeSyncFailNext, fakeSyncInjectRemoteEdit, fakeSyncSummaryText, refreshFakeSyncSummary, notificationPermission, remindersEnabled, remindersActive, requestNotificationPermission, setRemindersEnabled, rescheduleReminders, scheduledReminderCount, reminderStatus, notificationRoute, clearNotificationRoute],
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
