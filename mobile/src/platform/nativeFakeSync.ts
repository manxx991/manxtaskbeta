import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SyncTransport } from '@manxtask/application/ports';
import {
  createFakeSyncTransport,
  FAKE_SYNC_STORAGE_KEY,
  type FakeSyncServerState,
} from './fakeSyncTransport';
import type { FakeSyncControls, NativeSyncRuntime } from './syncRuntimeTypes';

export const FAKE_SYNC_OFFLINE_KEY = 'manxtask.dev.fake-sync-offline.v1';

/**
 * Runtime fake sync server untuk development/E2E. Modul ini diganti stub oleh
 * mobile/metro.config.js pada bundle produksi sehingga kode fake tidak ikut ke APK release.
 */
export function createFakeNativeSyncRuntime(): NativeSyncRuntime {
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
      const currentTitle = typeof row.title === 'string' ? row.title : entityId;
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
