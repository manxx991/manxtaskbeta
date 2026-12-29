import type { PullCursor } from '@manxtask/application/ports';
import type { ReminderScheduleStatus } from '@manxtask/core/reminderPlan';
import type {
  InitialDownloadState,
  SyncCursorStore,
} from '@manxtask/application/syncEngine';
import { ensureSqliteSchema, runExclusiveTransaction, type SqliteExecutor } from './sqliteSchema';
import type { SqliteExecutorProvider } from './sqliteStorageRepository';

export type DeviceNotificationPermission = 'granted' | 'denied' | 'default';

export const DEVICE_STATE_KEYS = {
  deviceId: 'deviceId',
  activeUid: 'activeUid',
  lastSyncAtPrefix: 'lastSyncAt:',
  initialDownloadStatePrefix: 'initialDownloadState:',
  notificationPermission: 'notificationPermission',
  reminderScheduleStatus: 'reminderScheduleStatus',
  appBuild: 'appBuild',
} as const;

export const DEFAULT_APP_BUILD = '0.1.0 (com.manxtask.dev)';
export const DEFAULT_NOTIFICATION_PERMISSION: DeviceNotificationPermission = 'default';
export const DEFAULT_INITIAL_DOWNLOAD_STATE: InitialDownloadState = 'not_started';

const NOTIFICATION_PERMISSIONS: readonly DeviceNotificationPermission[] = [
  'granted',
  'denied',
  'default',
];

const INITIAL_DOWNLOAD_VALUES: readonly InitialDownloadState[] = [
  'not_started',
  'in_progress',
  'complete',
  'failed',
];

export interface DeviceState {
  deviceId: string;
  activeUid: string | null;
  ownerUid: string;
  lastSyncAt: string | null;
  initialDownloadState: InitialDownloadState;
  notificationPermission: DeviceNotificationPermission;
  appBuild: string;
}

export interface DeviceStateRepository {
  getOrCreateDeviceId(): Promise<string>;
  getDeviceState(ownerUid: string): Promise<DeviceState>;
  readLastSyncCursor(ownerUid: string): Promise<PullCursor | null>;
  writeLastSyncCursor(ownerUid: string, cursor: PullCursor, serverTime: string): Promise<boolean>;
  getInitialDownloadState(ownerUid: string): Promise<InitialDownloadState>;
  setInitialDownloadState(ownerUid: string, state: InitialDownloadState): Promise<boolean>;
  setActiveUid(uid: string | null): Promise<boolean>;
  getNotificationPermission(): Promise<DeviceNotificationPermission>;
  setNotificationPermission(value: DeviceNotificationPermission): Promise<boolean>;
  getReminderScheduleStatus(): Promise<ReminderScheduleStatus | null>;
  setReminderScheduleStatus(value: ReminderScheduleStatus): Promise<boolean>;
  getAppBuild(): Promise<string>;
  setAppBuild(value: string): Promise<boolean>;
  readAll(): Promise<Record<string, string>>;
}

export interface DeviceStateRepositoryOptions {
  createId: () => string;
  appBuild?: string;
}

function parseCursor(raw: string | null, serverTimeFallback?: string): PullCursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { cursor?: unknown; lastSyncAt?: unknown } | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const cursor = parsed.cursor === null || typeof parsed.cursor === 'string' ? parsed.cursor : null;
    const lastSyncAt =
      typeof parsed.lastSyncAt === 'string'
        ? parsed.lastSyncAt
        : (serverTimeFallback ?? undefined);
    return lastSyncAt ? { cursor, lastSyncAt } : { cursor };
  } catch {
    return { cursor: raw, ...(serverTimeFallback ? { lastSyncAt: serverTimeFallback } : {}) };
  }
}

export function createDeviceStateRepository(
  getExecutor: SqliteExecutorProvider,
  options: DeviceStateRepositoryOptions,
): DeviceStateRepository {
  const resolve = async (): Promise<SqliteExecutor> => {
    const executor = await getExecutor();
    await ensureSqliteSchema(executor);
    return executor;
  };
  const appBuildDefault = options.appBuild ?? DEFAULT_APP_BUILD;
  let deviceIdPromise: Promise<string> | null = null;

  const readValue = async (key: string): Promise<string | null> => {
    const executor = await resolve();
    const row = await executor.getFirstAsync<{ value?: string }>(
      'SELECT value FROM device_state WHERE key = ? LIMIT 1',
      [key],
    );
    return typeof row?.value === 'string' ? row.value : null;
  };

  const writeValue = async (key: string, value: string): Promise<boolean> => {
    try {
      const executor = await resolve();
      await runExclusiveTransaction(executor, async () => {
        await executor.runAsync(
          `INSERT INTO device_state(key, value, updated_at) VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
          [key, value, new Date().toISOString()],
        );
      });
      return true;
    } catch {
      return false;
    }
  };

  const getOrCreateDeviceId = (): Promise<string> => {
    if (deviceIdPromise) return deviceIdPromise;
    deviceIdPromise = (async () => {
      const existing = await readValue(DEVICE_STATE_KEYS.deviceId);
      if (existing && existing.trim()) return existing.trim();
      const created = options.createId().trim();
      if (!created) throw new Error('deviceId kosong');
      if (!(await writeValue(DEVICE_STATE_KEYS.deviceId, created))) {
        throw new Error('deviceId gagal disimpan');
      }
      const verified = await readValue(DEVICE_STATE_KEYS.deviceId);
      if (verified !== created) throw new Error('deviceId gagal diverifikasi');
      return created;
    })().catch((error) => {
      deviceIdPromise = null;
      throw error;
    });
    return deviceIdPromise;
  };

  const readLastSyncCursor = async (ownerUid: string): Promise<PullCursor | null> => {
    const raw = await readValue(`${DEVICE_STATE_KEYS.lastSyncAtPrefix}${ownerUid}`);
    return parseCursor(raw);
  };

  const getInitialDownloadState = async (ownerUid: string): Promise<InitialDownloadState> => {
    const raw = await readValue(
      `${DEVICE_STATE_KEYS.initialDownloadStatePrefix}${ownerUid}`,
    );
    return INITIAL_DOWNLOAD_VALUES.find((value) => value === raw) ?? DEFAULT_INITIAL_DOWNLOAD_STATE;
  };

  const getNotificationPermission = async (): Promise<DeviceNotificationPermission> => {
    const raw = await readValue(DEVICE_STATE_KEYS.notificationPermission);
    return (
      NOTIFICATION_PERMISSIONS.find((value) => value === raw) ??
      DEFAULT_NOTIFICATION_PERMISSION
    );
  };

  const getAppBuild = async (): Promise<string> => {
    const raw = await readValue(DEVICE_STATE_KEYS.appBuild);
    return raw && raw.trim() ? raw : appBuildDefault;
  };

  const getReminderScheduleStatus = async (): Promise<ReminderScheduleStatus | null> => {
    const raw = await readValue(DEVICE_STATE_KEYS.reminderScheduleStatus);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<ReminderScheduleStatus> | null;
      if (!parsed || typeof parsed !== 'object') return null;
      if (typeof parsed.kind !== 'string') return null;
      if (!NOTIFICATION_PERMISSIONS.includes(parsed.permission as DeviceNotificationPermission)) {
        return null;
      }
      return {
        kind: parsed.kind as ReminderScheduleStatus['kind'],
        permission: parsed.permission as DeviceNotificationPermission,
        remindersEnabled: parsed.remindersEnabled === true,
        scheduledCount:
          typeof parsed.scheduledCount === 'number' && Number.isFinite(parsed.scheduledCount)
            ? parsed.scheduledCount
            : 0,
        plannedCount:
          typeof parsed.plannedCount === 'number' && Number.isFinite(parsed.plannedCount)
            ? parsed.plannedCount
            : 0,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        message: typeof parsed.message === 'string' ? parsed.message : null,
      };
    } catch {
      return null;
    }
  };

  return {
    getOrCreateDeviceId,
    async getDeviceState(ownerUid: string): Promise<DeviceState> {
      const [deviceId, activeUid, cursor, initialDownloadState, notificationPermission, appBuild] =
        await Promise.all([
          getOrCreateDeviceId(),
          readValue(DEVICE_STATE_KEYS.activeUid),
          readLastSyncCursor(ownerUid),
          getInitialDownloadState(ownerUid),
          getNotificationPermission(),
          getAppBuild(),
        ]);
      return {
        deviceId,
        activeUid: activeUid && activeUid.trim() ? activeUid : null,
        ownerUid,
        lastSyncAt: cursor?.lastSyncAt ?? null,
        initialDownloadState,
        notificationPermission,
        appBuild,
      };
    },
    readLastSyncCursor,
    async writeLastSyncCursor(
      ownerUid: string,
      cursor: PullCursor,
      serverTime: string,
    ): Promise<boolean> {
      const lastSyncAt = cursor.lastSyncAt ?? serverTime;
      return writeValue(
        `${DEVICE_STATE_KEYS.lastSyncAtPrefix}${ownerUid}`,
        JSON.stringify({ cursor: cursor.cursor, lastSyncAt }),
      );
    },
    getInitialDownloadState,
    async setInitialDownloadState(
      ownerUid: string,
      state: InitialDownloadState,
    ): Promise<boolean> {
      return writeValue(
        `${DEVICE_STATE_KEYS.initialDownloadStatePrefix}${ownerUid}`,
        state,
      );
    },
    async setActiveUid(uid: string | null): Promise<boolean> {
      return writeValue(DEVICE_STATE_KEYS.activeUid, uid ?? '');
    },
    getNotificationPermission,
    async setNotificationPermission(value: DeviceNotificationPermission): Promise<boolean> {
      const normalized = NOTIFICATION_PERMISSIONS.includes(value) ? value : 'default';
      return writeValue(DEVICE_STATE_KEYS.notificationPermission, normalized);
    },
    getReminderScheduleStatus,
    async setReminderScheduleStatus(value: ReminderScheduleStatus): Promise<boolean> {
      return writeValue(DEVICE_STATE_KEYS.reminderScheduleStatus, JSON.stringify(value));
    },
    getAppBuild,
    async setAppBuild(value: string): Promise<boolean> {
      return writeValue(DEVICE_STATE_KEYS.appBuild, value);
    },
    async readAll(): Promise<Record<string, string>> {
      const executor = await resolve();
      const rows = await executor.getFirstAsync<{ entries?: string }>(
        "SELECT group_concat(key || '=' || value, '||') AS entries FROM device_state",
      );
      const result: Record<string, string> = {};
      if (!rows?.entries) return result;
      for (const pair of rows.entries.split('||')) {
        const index = pair.indexOf('=');
        if (index > 0) result[pair.slice(0, index)] = pair.slice(index + 1);
      }
      return result;
    },
  };
}

export function createSyncCursorStore(repository: DeviceStateRepository): SyncCursorStore {
  return {
    read: (ownerUid) => repository.readLastSyncCursor(ownerUid),
    write: async (ownerUid, cursor, serverTime) => {
      await repository.writeLastSyncCursor(ownerUid, cursor, serverTime);
    },
    getInitialDownloadState: (ownerUid) => repository.getInitialDownloadState(ownerUid),
    setInitialDownloadState: async (ownerUid, state) => {
      await repository.setInitialDownloadState(ownerUid, state);
    },
  };
}
