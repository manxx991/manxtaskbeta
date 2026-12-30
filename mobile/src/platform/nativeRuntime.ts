import { openDatabaseAsync } from 'expo-sqlite';
import type { DevicePreferencesRepository, StorageRepository } from '@manxtask/application/ports';
import type { AuthAdapter } from '@manxtask/core/auth/types';
import { STORAGE_KEY } from '@manxtask/core/storageKeys';
import appConfig from '../../app.json';
import { createDeviceStateRepository, type DeviceStateRepository } from './deviceStateRepository';
import { expoNotificationsModule } from './expoNotificationsModule';
import { wrapExpoSqliteDatabase } from './expoSqliteExecutor';
import { nativeIdGenerator } from './idGenerator';
import { createMemoryDevicePreferences } from './memoryDevicePreferences';
import { createMemoryStorageRepository } from './memoryStorageRepository';
import { createNativeAuth } from './nativeAuth';
import { createNativeSyncRuntime, type NativeSyncRuntime } from './nativeSync';
import {
  createExpoNotificationScheduler,
  type ReminderNotificationScheduler,
} from './notificationScheduler';
import { readNativeRuntimeEnv, type NativeRuntimeEnv } from './runtimeEnv';
import { planNativeRuntime } from './runtimeMode';
import { createSqliteDevicePreferences } from './sqliteDevicePreferences';
import type { SqliteExecutor } from './sqliteSchema';
import { createSqliteStorageRepository } from './sqliteStorageRepository';
import { resolveNativeStorageMode, type NativeStorageMode } from './storageMode';

export { planNativeRuntime };
export { readNativeRuntimeEnv, type NativeRuntimeEnv };
export { resolveNativeStorageMode, type NativeStorageMode };

export const SQLITE_DATABASE_NAME = 'manxtask.db';
export const APP_BUILD = `${appConfig.expo.version} (${appConfig.expo.android.package})`;

export interface NativeRuntime {
  storageMode: NativeStorageMode;
  repository: StorageRepository;
  devicePreferences: DevicePreferencesRepository;
  auth: AuthAdapter;
  deviceState: DeviceStateRepository;
  sync: NativeSyncRuntime;
  notifications: ReminderNotificationScheduler;
  /** Dev-only hook untuk menguji layar corrupt pada SQLite; tidak pernah ada di produksi. */
  devCorruptStorage?: () => Promise<boolean>;
}

let appDatabasePromise: Promise<SqliteExecutor> | null = null;

export function openAppDatabase(): Promise<SqliteExecutor> {
  if (!appDatabasePromise) {
    appDatabasePromise = openDatabaseAsync(SQLITE_DATABASE_NAME)
      .then((database) => wrapExpoSqliteDatabase(database))
      .catch((error) => {
        appDatabasePromise = null;
        throw error;
      });
  }
  return appDatabasePromise;
}

export function createNativeRuntime(
  env: NativeRuntimeEnv = readNativeRuntimeEnv(),
  dev: boolean = __DEV__,
): NativeRuntime {
  const plan = planNativeRuntime(env, { dev });
  if (plan.kind === 'config-error') throw new Error(plan.error);

  const storageMode = plan.storageMode;
  const auth = createNativeAuth(env, dev);
  const sync = createNativeSyncRuntime(env, { dev });
  const notifications = createExpoNotificationScheduler({ module: expoNotificationsModule });
  const getExecutor = () => openAppDatabase();
  const deviceState = createDeviceStateRepository(getExecutor, {
    createId: () => nativeIdGenerator.next(),
    appBuild: APP_BUILD,
  });
  if (dev && storageMode === 'memory') {
    return {
      storageMode,
      repository: createMemoryStorageRepository(),
      devicePreferences: createMemoryDevicePreferences(),
      auth,
      deviceState,
      sync,
      notifications,
    };
  }
  const repository = createSqliteStorageRepository(getExecutor);
  const runtime: NativeRuntime = {
    storageMode,
    repository,
    devicePreferences: createSqliteDevicePreferences(getExecutor),
    auth,
    deviceState,
    sync,
    notifications,
  };
  if (plan.exposeDevHooks) {
    runtime.devCorruptStorage = () =>
      repository.writeRawForDevelopment(STORAGE_KEY, '{data-rusak');
  }
  return runtime;
}
