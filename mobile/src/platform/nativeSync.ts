import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SyncTransport } from '@manxtask/application/ports';
import { planNativeAuth } from './authMode';
import {
  createFakeSyncTransport,
  FAKE_SYNC_STORAGE_KEY,
  type FakeSyncServerState,
} from './fakeSyncTransport';
import {
  createFirebaseFirestore,
  createFirestoreSyncTransport,
} from './firestoreSyncTransport';
import { resolveNativeSyncMode, type NativeSyncMode } from './syncMode';

export { resolveNativeSyncMode, type NativeSyncMode };

export const FAKE_SYNC_OFFLINE_KEY = 'manxtask.dev.fake-sync-offline.v1';

export interface FakeSyncSummary {
  operations: number;
  entities: number;
  conflicts: number;
  collections: Record<string, number>;
}

export interface FakeSyncControls {
  isOffline(): boolean;
  setOffline(value: boolean): Promise<void>;
  failNextPush(code: string): Promise<void>;
  injectRemoteTaskEdit(ownerUid: string): Promise<{ entityId: string; title: string } | null>;
  summary(ownerUid: string): Promise<FakeSyncSummary>;
  reset(): Promise<void>;
}

export interface NativeSyncRuntime {
  mode: NativeSyncMode;
  transport: SyncTransport | null;
  fakeControls: FakeSyncControls | null;
  description: string;
}

function createFakeNativeSyncRuntime(): NativeSyncRuntime {
  const fake = createFakeSyncTransport({
    onChange: async (next) => {
      await AsyncStorage.setItem(FAKE_SYNC_STORAGE_KEY, JSON.stringify(next));
    },
  });
  const initPromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(FAKE_SYNC_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FakeSyncServerState;
        if (parsed && typeof parsed === 'object' && parsed.owners) fake.loadFrom(parsed);
      }
      const offline = await AsyncStorage.getItem(FAKE_SYNC_OFFLINE_KEY);
      if (offline === '1') fake.setOffline(true);
    } catch {
      // State dev yang rusak diabaikan; fake server mulai kosong.
    }
  })();

  const transport: SyncTransport = {
    push: async (ownerUid, operations, deviceId) => {
      await initPromise;
      return fake.push(ownerUid, operations, deviceId);
    },
    pull: async (ownerUid, cursor) => {
      await initPromise;
      return fake.pull(ownerUid, cursor);
    },
    ack: async (ownerUid, operationIds) => {
      await initPromise;
      return fake.ack(ownerUid, operationIds);
    },
  };

  const fakeControls: FakeSyncControls = {
    isOffline: () => fake.isOffline(),
    setOffline: async (value) => {
      await initPromise;
      fake.setOffline(value);
      await AsyncStorage.setItem(FAKE_SYNC_OFFLINE_KEY, value ? '1' : '0');
    },
    failNextPush: async (code) => {
      await initPromise;
      fake.failNextPush(code);
    },
    injectRemoteTaskEdit: async (ownerUid) => {
      await initPromise;
      const owner = fake.getState().owners[ownerUid];
      const tasks = owner?.collections.tasks ?? {};
      const entry = Object.entries(tasks).find(
        ([, row]) => typeof row === 'object' && row !== null && !(row as { deletedAt?: unknown }).deletedAt,
      );
      if (!entry) return null;
      const [entityId, row] = entry;
      const currentTitle = typeof row.title === 'string' ?
row.title : entityId;
      const title = `${currentTitle} (edit server)`;
      fake.injectRemoteUpdate(ownerUid, 'tasks', entityId, { title });
      return { entityId, title };
    },
    summary: async (ownerUid) => {
      await initPromise;
      return fake.summary(ownerUid);
    },
    reset: async () => {
      await initPromise;
      fake.reset();
      await AsyncStorage.removeItem(FAKE_SYNC_STORAGE_KEY);
      await AsyncStorage.removeItem(FAKE_SYNC_OFFLINE_KEY);
    },
  };

  return {
    mode: 'fake',
    transport,
    fakeControls,
    description: 'Fake server development (tersimpan di AsyncStorage perangkat)',
  };
}

export function createNativeSyncRuntime(
  env: Record<string, string | undefined>,
  options: { dev: boolean },
): NativeSyncRuntime {
  const mode = resolveNativeSyncMode(env.EXPO_PUBLIC_SYNC_MODE, options.dev);
  if (mode === 'fake') return createFakeNativeSyncRuntime();

  if (mode === 'firebase') {
    const plan = planNativeAuth(env, { dev: options.dev });
    if (plan.kind === 'firebase') {
      let transportPromise: Promise<SyncTransport> | null = null;
      const getTransport = (): Promise<SyncTransport> => {
        if (!transportPromise) {
          transportPromise = (async () => {
            const setup = await createFirebaseFirestore({
              config: plan.config,
              emulator: plan.emulator,
            });
            return createFirestoreSyncTransport({ db: setup.db, sdk: setup.sdk });
          })().catch((error) => {
            transportPromise = null;
            throw error;
          });
        }
        return transportPromise;
      };
      const transport: SyncTransport = {
        push: async (ownerUid, operations, deviceId) =>
          (await getTransport()).push(ownerUid, operations, deviceId),
        pull: async (ownerUid, cursor) => (await getTransport()).pull(ownerUid, cursor),
        ack: async (ownerUid, operationIds) => {
          const inner = await getTransport();
          return inner.ack ? inner.ack(ownerUid, operationIds) : [];
        },
      };
      return {
        mode: 'firebase',
        transport,
        fakeControls: null,
        description: plan.emulator ?
'Firebase Firestore (Auth Emulator + Firestore Emulator)' : 'Firebase Firestore',
      };
    }
    return {
      mode: 'none',
      transport: null,
      fakeControls: null,
      description:
        plan.kind === 'error' ?
plan.error : 'Konfigurasi Firebase untuk Firestore belum lengkap.',
    };
  }

  return {
    mode: 'none',
    transport: null,
    fakeControls: null,
    description: 'Sinkronisasi cloud belum tersedia.',
  };
}
