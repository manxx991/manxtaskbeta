import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeThemePreference, resolveTheme } from '../../src/core/theme/tokens';
import { STORAGE_KEY } from '../../src/core/storageKeys';
import { createMemoryDevicePreferences } from '../src/platform/memoryDevicePreferences';
import { createSqliteDevicePreferences } from '../src/platform/sqliteDevicePreferences';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import {
  persistThemePreference,
  THEME_PREFERENCE_SAVE_ERROR,
} from '../src/theme/preferencePersistence';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import { makeAccountState } from './helpers/storageFixtures';

test('adapter preferensi perangkat default memakai system', async () => {
  const preferences = createMemoryDevicePreferences();
  assert.deepEqual(await preferences.load(), { themePreference: 'system' });
  assert.deepEqual(preferences.peek(), { themePreference: 'system' });
});

test('save/load untuk system, light, dan dark', async () => {
  const preferences = createMemoryDevicePreferences();
  for (const themePreference of ['light', 'dark', 'system'] as const) {
    assert.equal(await preferences.save({ themePreference }), true);
    assert.deepEqual(await preferences.load(), { themePreference });
  }
});

test('nilai preferensi tidak valid dinormalkan ke system', async () => {
  assert.equal(normalizeThemePreference('light'), 'light');
  assert.equal(normalizeThemePreference('dark'), 'dark');
  assert.equal(normalizeThemePreference('neon'), 'system');
  assert.equal(normalizeThemePreference(undefined), 'system');

  const preferences = createMemoryDevicePreferences({ themePreference: 'neon' as never });
  assert.deepEqual(await preferences.load(), { themePreference: 'system' });
  assert.equal(await preferences.save({ themePreference: 'sepia' as never }), true);
  assert.deepEqual(await preferences.load(), { themePreference: 'system' });
});

test('save gagal tidak mengubah preferensi tersimpan', async () => {
  const preferences = createMemoryDevicePreferences({ themePreference: 'dark' });
  preferences.failNextSave(1);
  assert.equal(await preferences.save({ themePreference: 'light' }), false);
  assert.deepEqual(await preferences.load(), { themePreference: 'dark' });
  assert.equal(await preferences.save({ themePreference: 'light' }), true);
  assert.deepEqual(await preferences.load(), { themePreference: 'light' });
});

test('preferensi tetap ada lintas siklus load (tidak terikat akun)', async () => {
  const preferences = createMemoryDevicePreferences();
  await preferences.save({ themePreference: 'light' });
  // Login/logout/ganti akun tidak membuat adapter baru; load berulang tetap light.
  assert.deepEqual(await preferences.load(), { themePreference: 'light' });
  assert.deepEqual(await preferences.load(), { themePreference: 'light' });
});

test('resolveTheme mengikuti perubahan tema sistem saat preferensi system', () => {
  assert.equal(resolveTheme('system', 'light'), 'light');
  assert.equal(resolveTheme('system', 'dark'), 'dark');
  assert.equal(resolveTheme('light', 'dark'), 'light');
  assert.equal(resolveTheme('dark', 'light'), 'dark');
});

test('SQLite device preferences: default system bila belum ada row', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const preferences = createSqliteDevicePreferences(async () => executor);
    assert.deepEqual(await preferences.load(), { themePreference: 'system' });
    assert.deepEqual(
      await executor.getFirstAsync('SELECT key, value FROM device_preferences'),
      null,
    );
  } finally {
    executor.close();
  }
});

test('SQLite device preferences: save/load system, light, dark dan normalisasi nilai invalid', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const preferences = createSqliteDevicePreferences(async () => executor);
    for (const themePreference of ['light', 'dark', 'system'] as const) {
      assert.equal(await preferences.save({ themePreference }), true);
      assert.deepEqual(await preferences.load(), { themePreference });
    }
    assert.equal(await preferences.save({ themePreference: 'neon' as never }), true);
    assert.deepEqual(await preferences.load(), { themePreference: 'system' });
    assert.deepEqual(
      await executor.getFirstAsync('SELECT key, value FROM device_preferences WHERE key = ?', [
        'themePreference',
      ]),
      { key: 'themePreference', value: 'system' },
    );
  } finally {
    executor.close();
  }
});

test('SQLite device preferences: bertahan setelah reopen file DB (restart aplikasi)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'manxtask-theme-'));
  const file = join(dir, 'manxtask.db');
  try {
    const executor1 = createNodeSqliteExecutor(file);
    const preferences1 = createSqliteDevicePreferences(async () => executor1);
    assert.equal(await preferences1.save({ themePreference: 'dark' }), true);
    executor1.close();

    const executor2 = createNodeSqliteExecutor(file);
    const preferences2 = createSqliteDevicePreferences(async () => executor2);
    try {
      assert.deepEqual(await preferences2.load(), { themePreference: 'dark' });
    } finally {
      executor2.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SQLite device preferences: save gagal mengembalikan false dan nilai lama tetap', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const preferences = createSqliteDevicePreferences(async () => executor);
    assert.equal(await preferences.save({ themePreference: 'dark' }), true);
    executor.faults.throwOnPreferenceWrite = 1;
    assert.equal(await preferences.save({ themePreference: 'light' }), false);
    assert.deepEqual(await preferences.load(), { themePreference: 'dark' });
    assert.equal(await preferences.save({ themePreference: 'light' }), true);
    assert.deepEqual(await preferences.load(), { themePreference: 'light' });
  } finally {
    executor.close();
  }
});

test('SQLite device preferences: tetap terbaca saat data akun corrupt dan tidak terhapus moveCorruptAside', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const storage = createSqliteStorageRepository(async () => executor);
    const preferences = createSqliteDevicePreferences(async () => executor);
    assert.equal(await preferences.save({ themePreference: 'dark' }), true);
    assert.equal(await storage.save(makeAccountState('uid-a')), true);
    await storage.writeRawForDevelopment(STORAGE_KEY, '{rusak');

    const corruptLoad = await storage.load();
    assert.equal(corruptLoad.corrupt, true);
    assert.deepEqual(await preferences.load(), { themePreference: 'dark' });

    assert.equal(await storage.moveCorruptAside(), true);
    assert.deepEqual(await preferences.load(), { themePreference: 'dark' });
    assert.equal(await storage.moveCorruptAside(), true);
    assert.deepEqual(await preferences.load(), { themePreference: 'dark' });
  } finally {
    executor.close();
  }
});

test('SQLite device preferences: ganti akun/data akun tidak mengubah preferensi perangkat', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const storage = createSqliteStorageRepository(async () => executor);
    const preferences = createSqliteDevicePreferences(async () => executor);
    assert.equal(await preferences.save({ themePreference: 'light' }), true);

    assert.equal(await storage.save(makeAccountState('uid-a')), true);
    assert.deepEqual(await preferences.load(), { themePreference: 'light' });

    assert.equal(await storage.save(makeAccountState('uid-b')), true);
    assert.deepEqual(await preferences.load(), { themePreference: 'light' });

    const count = await executor.getFirstAsync<{ count: number }>(
      'SELECT count(*) AS count FROM device_preferences',
    );
    assert.equal(count?.count, 1);
  } finally {
    executor.close();
  }
});

test('F-7A-03 persistThemePreference: kegagalan save dilaporkan dan retry berhasil', async () => {
  const preferences = createMemoryDevicePreferences({ themePreference: 'dark' });
  preferences.failNextSave(1);
  const failed = await persistThemePreference(preferences, 'light');
  assert.equal(failed.ok, false);
  assert.equal(failed.error, THEME_PREFERENCE_SAVE_ERROR);
  assert.equal(preferences.peek().themePreference, 'dark');

  const retried = await persistThemePreference(preferences, 'light');
  assert.equal(retried.ok, true);
  assert.equal(retried.error, null);
  assert.equal(preferences.peek().themePreference, 'light');
});

test('F-7A-03 persistThemePreference: reject dan SQLite gagal menampilkan error aman lalu retry sukses', async () => {
  const rejecting = {
    async load() {
      return { themePreference: 'system' as const };
    },
    async save(): Promise<boolean> {
      throw new Error('disk error');
    },
  };
  const rejected = await persistThemePreference(rejecting, 'dark');
  assert.equal(rejected.ok, false);
  assert.equal(rejected.error, THEME_PREFERENCE_SAVE_ERROR);

  const executor = createNodeSqliteExecutor();
  try {
    const sqlitePreferences = createSqliteDevicePreferences(async () => executor);
    assert.equal(await sqlitePreferences.save({ themePreference: 'dark' }), true);
    executor.faults.throwOnPreferenceWrite = 1;
    const failed = await persistThemePreference(sqlitePreferences, 'light');
    assert.equal(failed.ok, false);
    assert.equal(failed.error, THEME_PREFERENCE_SAVE_ERROR);
    assert.deepEqual(await sqlitePreferences.load(), { themePreference: 'dark' });

    const retried = await persistThemePreference(sqlitePreferences, 'light');
    assert.equal(retried.ok, true);
    assert.deepEqual(await sqlitePreferences.load(), { themePreference: 'light' });
  } finally {
    executor.close();
  }
});

test('F-7A-03 persistThemePreference: nilai invalid dinormalkan sebelum disimpan', async () => {
  const preferences = createMemoryDevicePreferences();
  const result = await persistThemePreference(preferences, 'neon' as never);
  assert.equal(result.ok, true);
  assert.deepEqual(await preferences.load(), { themePreference: 'system' });
});
