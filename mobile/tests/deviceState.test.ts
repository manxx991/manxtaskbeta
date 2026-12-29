import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STORAGE_KEY } from '../../src/core/storageKeys';
import { makeFullState } from './helpers/storageFixtures';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { createSqliteDevicePreferences } from '../src/platform/sqliteDevicePreferences';
import {
  createDeviceStateRepository,
  createSyncCursorStore,
  DEFAULT_APP_BUILD,
  DEVICE_STATE_KEYS,
} from '../src/platform/deviceStateRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';

function tempFile(): { file: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'manxtask-device-state-'));
  return {
    file: join(dir, 'manxtask.db'),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

function idFactory(prefix = 'device') {
  let count = 0;
  return () => {
    count += 1;
    return `${prefix}-${count}`;
  };
}

test('deviceState: instalasi baru membuat deviceId sekali dan nilai default jujur', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const createId = idFactory();
    const repository = createDeviceStateRepository(async () => executor, { createId });
    assert.equal(await repository.getOrCreateDeviceId(), 'device-1');
    assert.equal(await repository.getOrCreateDeviceId(), 'device-1');
    assert.equal(createId() === 'device-2', true);

    const state = await repository.getDeviceState('uid-a');
    assert.equal(state.deviceId, 'device-1');
    assert.equal(state.activeUid, null);
    assert.equal(state.ownerUid, 'uid-a');
    assert.equal(state.lastSyncAt, null);
    assert.equal(state.initialDownloadState, 'not_started');
    assert.equal(state.notificationPermission, 'default');
    assert.equal(state.appBuild, DEFAULT_APP_BUILD);
    const raw = await repository.readAll();
    assert.equal(raw[DEVICE_STATE_KEYS.deviceId], 'device-1');
  } finally {
    executor.close();
  }
});

test('deviceState: persistensi setelah reload file DB mempertahankan deviceId, cursor, izin, dan build', async () => {
  const location = tempFile();
  try {
    const executor1 = createNodeSqliteExecutor(location.file);
    const repository1 = createDeviceStateRepository(async () => executor1, {
      createId: idFactory('first'),
      appBuild: '0.1.0 (com.manxtask.dev)',
    });
    assert.equal(await repository1.getOrCreateDeviceId(), 'first-1');
    assert.equal(await repository1.setActiveUid('uid-a'), true);
    assert.equal(await repository1.setNotificationPermission('granted'), true);
    assert.equal(await repository1.setAppBuild('2.0.0 (com.manxtask.dev)'), true);
    assert.equal(
      await repository1.writeLastSyncCursor(
        'uid-a',
        { cursor: 'cursor-a-1', lastSyncAt: '2026-12-29T01:00:00.000Z' },
        '2026-12-29T01:00:00.000Z',
      ),
      true,
    );
    assert.equal(await repository1.setInitialDownloadState('uid-a', 'complete'), true);
    executor1.close();

    const executor2 = createNodeSqliteExecutor(location.file);
    const repository2 = createDeviceStateRepository(async () => executor2, {
      createId: idFactory('second'),
      appBuild: '0.1.0 (com.manxtask.dev)',
    });
    try {
      const state = await repository2.getDeviceState('uid-a');
      assert.equal(state.deviceId, 'first-1');
      assert.equal(state.activeUid, 'uid-a');
      assert.equal(state.lastSyncAt, '2026-12-29T01:00:00.000Z');
      assert.equal(state.initialDownloadState, 'complete');
      assert.equal(state.notificationPermission, 'granted');
      assert.equal(state.appBuild, '2.0.0 (com.manxtask.dev)');
      assert.deepEqual(await repository2.readLastSyncCursor('uid-a'), {
        cursor: 'cursor-a-1',
        lastSyncAt: '2026-12-29T01:00:00.000Z',
      });
    } finally {
      executor2.close();
    }
  } finally {
    location.cleanup();
  }
});

test('deviceState: cursor dan initialDownloadState per akun tidak saling memengaruhi', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createDeviceStateRepository(async () => executor, { createId: idFactory() });
    const deviceId = await repository.getOrCreateDeviceId();
    assert.equal(
      await repository.writeLastSyncCursor(
        'uid-a',
        { cursor: 'cursor-a', lastSyncAt: '2026-12-29T01:00:00.000Z' },
        '2026-12-29T01:00:00.000Z',
      ),
      true,
    );
    assert.equal(
      await repository.writeLastSyncCursor(
        'uid-b',
        { cursor: 'cursor-b', lastSyncAt: '2026-12-29T02:00:00.000Z' },
        '2026-12-29T02:00:00.000Z',
      ),
      true,
    );
    assert.equal(await repository.setInitialDownloadState('uid-a', 'complete'), true);
    assert.equal(await repository.setInitialDownloadState('uid-b', 'in_progress'), true);
    assert.equal(await repository.setActiveUid('uid-b'), true);

    assert.deepEqual(await repository.readLastSyncCursor('uid-a'), {
      cursor: 'cursor-a',
      lastSyncAt: '2026-12-29T01:00:00.000Z',
    });
    assert.deepEqual(await repository.readLastSyncCursor('uid-b'), {
      cursor: 'cursor-b',
      lastSyncAt: '2026-12-29T02:00:00.000Z',
    });
    assert.equal(await repository.getInitialDownloadState('uid-a'), 'complete');
    assert.equal(await repository.getInitialDownloadState('uid-b'), 'in_progress');
    assert.equal(await repository.getInitialDownloadState('uid-c'), 'not_started');
    assert.equal(await repository.readLastSyncCursor('uid-c'), null);

    const stateA = await repository.getDeviceState('uid-a');
    const stateB = await repository.getDeviceState('uid-b');
    assert.equal(stateA.deviceId, deviceId);
    assert.equal(stateB.deviceId, deviceId);
    assert.equal(stateA.lastSyncAt, '2026-12-29T01:00:00.000Z');
    assert.equal(stateB.lastSyncAt, '2026-12-29T02:00:00.000Z');
    assert.equal(stateA.activeUid, 'uid-b');
  } finally {
    executor.close();
  }
});

test('deviceState: migrasi skema v1 -> v2 menambah device_state tanpa menghilangkan kv/device_preferences', async () => {
  const location = tempFile();
  const executor = createNodeSqliteExecutor(location.file);
  try {
    await executor.execAsync(`
      CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE device_preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);
    `);
    await executor.execAsync("INSERT INTO meta(key, value) VALUES ('schema_version', '1')");
    await executor.execAsync('PRAGMA user_version = 1');
    const state = makeFullState('uid-a');
    await executor.runAsync(
      'INSERT INTO kv(key, value, updated_at) VALUES (?, ?, ?)',
      [STORAGE_KEY, JSON.stringify(state), '2026-12-28T00:00:00.000Z'],
    );
    await executor.runAsync(
      'INSERT INTO device_preferences(key, value, updated_at) VALUES (?, ?, ?)',
      ['themePreference', 'dark', '2026-12-28T00:00:00.000Z'],
    );
    assert.deepEqual(await executor.getFirstAsync('PRAGMA user_version'), { user_version: 1 });
    assert.equal(
      await executor.getFirstAsync(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'device_state'",
      ),
      null,
    );

    const deviceState = createDeviceStateRepository(async () => executor, { createId: idFactory() });
    const created = await deviceState.getDeviceState('uid-a');
    assert.equal(created.deviceId, 'device-1');
    assert.deepEqual(await executor.getFirstAsync('PRAGMA user_version'), { user_version: 2 });
    assert.deepEqual(await executor.getFirstAsync('SELECT value FROM meta WHERE key = ?', ['schema_version']), {
      value: '2',
    });
    const tables = await executor.getFirstAsync<{ count: number }>(
      "SELECT count(*) AS count FROM sqlite_master WHERE type = 'table' AND name IN ('kv','meta','device_preferences','device_state')",
    );
    assert.equal(tables?.count, 4);

    // Data lama utuh.
    const storage = createSqliteStorageRepository(async () => executor);
    const loaded = await storage.load();
    assert.equal(loaded.source, 'stored');
    assert.deepEqual(loaded.state, state);
    const preferences = createSqliteDevicePreferences(async () => executor);
    assert.deepEqual(await preferences.load(), { themePreference: 'dark' });
  } finally {
    executor.close();
    location.cleanup();
  }
});

test('deviceState tidak disimpan di dokumen AppState atau tabel device_preferences', async () => {
    const executor = createNodeSqliteExecutor();
    try {
      const storage = createSqliteStorageRepository(async () => executor);
      const preferences = createSqliteDevicePreferences(async () => executor);
      const deviceState = createDeviceStateRepository(async () => executor, { createId: idFactory() });
      const state = makeFullState('uid-a');
      assert.equal(await storage.save(state), true);
      assert.equal(await preferences.save({ themePreference: 'dark' }), true);
      await deviceState.getOrCreateDeviceId();
      await deviceState.writeLastSyncCursor(
        'uid-a',
        { cursor: 'cursor-a', lastSyncAt: '2026-12-29T01:00:00.000Z' },
        '2026-12-29T01:00:00.000Z',
      );

      const kv = await executor.getFirstAsync<{ value: string }>(
        'SELECT value FROM kv WHERE key = ?',
        [STORAGE_KEY],
      );
      assert.equal(kv?.value, JSON.stringify(state));
      const kvKeys = await executor.getFirstAsync<{ count: number }>(
        "SELECT count(*) AS count FROM kv WHERE key LIKE '%device%' OR key LIKE '%Sync%'",
      );
      assert.equal(kvKeys?.count, 0);
      const prefCount = await executor.getFirstAsync<{ count: number }>(
        'SELECT count(*) AS count FROM device_preferences',
      );
      assert.equal(prefCount?.count, 1);
      const deviceKeys = await executor.getFirstAsync<{ count: number }>(
        'SELECT count(*) AS count FROM device_state',
      );
      assert.equal(deviceKeys?.count, 2);
    } finally {
      executor.close();
    }
  });

test('deviceState: nilai tidak valid dinormalkan ke default', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createDeviceStateRepository(async () => executor, { createId: idFactory() });
    assert.equal(await repository.setNotificationPermission('ajaib' as never), true);
    assert.equal(await repository.getNotificationPermission(), 'default');
    assert.equal(await repository.setInitialDownloadState('uid-a', 'aneh' as never), true);
    assert.equal(await repository.getInitialDownloadState('uid-a'), 'not_started');
  } finally {
    executor.close();
  }
});

test('createSyncCursorStore menyambungkan engine ke DeviceState per akun', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createDeviceStateRepository(async () => executor, { createId: idFactory() });
    const store = createSyncCursorStore(repository);
    assert.equal(await store.read('uid-a'), null);
    await store.setInitialDownloadState('uid-a', 'in_progress');
    await store.write(
      'uid-a',
      { cursor: 'cursor-1', lastSyncAt: '2026-12-29T03:00:00.000Z' },
      '2026-12-29T03:00:00.000Z',
    );
    assert.deepEqual(await store.read('uid-a'), {
      cursor: 'cursor-1',
      lastSyncAt: '2026-12-29T03:00:00.000Z',
    });
    assert.equal(await store.getInitialDownloadState('uid-a'), 'in_progress');
    assert.equal(await store.read('uid-b'), null);
    assert.equal(await store.getInitialDownloadState('uid-b'), 'not_started');
  } finally {
    executor.close();
  }
});

test('deviceState: status jadwal pengingat tersimpan dan terbaca kembali dengan aman', async () => {
  const location = tempFile();
  try {
    const status = {
      kind: 'scheduled' as const,
      permission: 'granted' as const,
      remindersEnabled: true,
      scheduledCount: 9,
      plannedCount: 9,
      updatedAt: '2026-12-29T12:00:00.000Z',
      message: null,
    };
    const executor1 = createNodeSqliteExecutor(location.file);
    try {
      const repository1 = createDeviceStateRepository(async () => executor1, {
        createId: idFactory('rem'),
      });
      assert.equal(await repository1.getReminderScheduleStatus(), null);
      assert.equal(await repository1.setReminderScheduleStatus(status), true);
    } finally {
      executor1.close();
    }

    const executor2 = createNodeSqliteExecutor(location.file);
    try {
      const repository2 = createDeviceStateRepository(async () => executor2, {
        createId: idFactory('rem2'),
      });
      assert.deepEqual(await repository2.getReminderScheduleStatus(), status);
      assert.ok((await repository2.readAll())[DEVICE_STATE_KEYS.reminderScheduleStatus]);
      // Nilai rusak tidak membuat aplikasi gagal; dianggap belum ada status.
      await executor2.runAsync(
        'INSERT INTO device_state(key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [DEVICE_STATE_KEYS.reminderScheduleStatus, '{rusak', '2026-12-29T12:00:00.000Z'],
      );
      assert.equal(await repository2.getReminderScheduleStatus(), null);
    } finally {
      executor2.close();
    }
  } finally {
    location.cleanup();
  }
});
