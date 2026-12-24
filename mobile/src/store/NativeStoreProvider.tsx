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
import type { AuthAdapter, AuthUser } from '@manxtask/core/auth/types';
import { emptyState, type AppState, type User } from '@manxtask/core/types';
import { CommitQueue } from '@manxtask/application/commitQueue';
import type { IdGenerator, StorageRepository } from '@manxtask/application/ports';
import { nativeIdGenerator } from '@/platform/idGenerator';
import { createDevelopmentAuth } from '@/platform/memoryAuth';
import { createMemoryStorageRepository } from '@/platform/memoryStorageRepository';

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
  commit: (mutate: Mutate) => Promise<CommitResult>;
  update: (mutate: Mutate) => Promise<SaveOutcome>;
  notify: (message: string) => void;
  dismissError: () => void;
}

const NativeStoreContext = createContext<NativeStoreValue | null>(null);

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

  const notify = useCallback((message: string) => {
    setSnackbar(message);
    globalThis.setTimeout(() => setSnackbar((current) => (current === message ? null : current)), 3200);
  }, []);

  const state = useMemo(() => scopeState(raw, uid), [raw, uid]);
  const user = useMemo(() => activeUser(raw, uid), [raw, uid]);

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
      commit: commitInternal,
      update,
      notify,
      dismissError: () => {
        setLastError(null);
        queueRef.current?.clearError();
      },
    }),
    [ready, state, raw, uid, user, auth, saving, lastError, snackbar, isDevelopmentMemory, commitInternal, update, notify],
  );

  return <NativeStoreContext.Provider value={value}>{children}</NativeStoreContext.Provider>;
}

export function useNativeStore(): NativeStoreValue {
  const value = useContext(NativeStoreContext);
  if (!value) throw new Error('useNativeStore dipakai di luar NativeStoreProvider');
  return value;
}
