import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  CORRUPT_BACKUP_KEY,
  LEGACY_BACKUP_KEY,
  LEGACY_KEY,
  STORAGE_KEY,
} from '../../src/core/storageKeys';
import { emptyState } from '../../src/core/types';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { createSqliteDevicePreferences } from '../src/platform/sqliteDevicePreferences';
import { createDeviceStateRepository } from '../src/platform/deviceStateRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import { makeAccountState, makeFullState, makeLegacyV1State } from './helpers/storageFixtures';

function tempFile(name = 'manxtask.db'): { dir: string; file: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'manxtask-sqlite-'));
  return {
    dir,
    file: join(dir, name),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

test('skema SQLite: PRAGMA wajib, user_version, meta schema_version, dan tabel', async () => {
  const location = tempFile();
  const executor = createNodeSqliteExecutor(location.file);
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    await repository.load();

    assert.deepEqual(await executor.getFirstAsync('PRAGMA journal_mode'), { journal_mode: 'wal' });
    assert.deepEqual(await executor.getFirstAsync('PRAGMA synchronous'), { synchronous: 2 });
    assert.deepEqual(await executor.getFirstAsync('PRAGMA busy_timeout'), { timeout: 5000 });
    assert.deepEqual(await executor.getFirstAsync('PRAGMA foreign_keys'), { foreign_keys: 1 });
    assert.deepEqual(await executor.getFirstAsync('PRAGMA user_version'), { user_version: 2 });
    assert.deepEqual(await executor.getFirstAsync('SELECT value FROM meta WHERE key = ?', ['schema_version']), {
      value: '2',
    });
    const tables = await executor.getFirstAsync<{ count: number }>(
      "SELECT count(*) AS count FROM sqlite_master WHERE type = 'table' AND name IN ('kv','meta','device_preferences','device_state')",
    );
    assert.equal(tables?.count, 4);
  } finally {
    executor.close();
    location.cleanup();
  }
});

test('ensure schema idempoten: load berulang tidak mengubah user_version atau data', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const state = makeFullState();
    assert.equal(await repository.save(state), true);
    await repository.load();
    await repository.load();
    assert.deepEqual(await executor.getFirstAsync('PRAGMA user_version'), { user_version: 2 });
    assert.equal(await repository.save(state), true);
    assert.deepEqual((await repository.load()).state, state);
  } finally {
    executor.close();
  }
});

test('save menulis JSON AppState utuh ke kv[manxtask.v2] dan load.raw byte-identik', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const state = makeFullState();
    assert.equal(await repository.save(state), true);
    const row = await executor.getFirstAsync<{ value: string }>(
      'SELECT value FROM kv WHERE key = ?',
      [STORAGE_KEY],
    );
    assert.equal(row?.value, JSON.stringify(state));
    const load = await repository.load();
    assert.equal(load.raw, JSON.stringify(state));
    assert.equal(load.source, 'stored');
    assert.deepEqual(load.state, state);
  } finally {
    executor.close();
  }
});

test('save mengembalikan false untuk state yang tidak dapat diserialisasi, data lama tetap', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const state = makeAccountState();
    assert.equal(await repository.save(state), true);
    const circular = { ...makeAccountState(), self: null } as unknown as Record<string, unknown>;
    circular.self = circular;
    assert.equal(await repository.save(circular as never), false);
    assert.deepEqual((await repository.load()).state, state);
  } finally {
    executor.close();
  }
});

test('T6 migrasi v1 ketika penulisan gagal: persisted=false, v1 dan backup utuh, retry berhasil', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const legacy = JSON.stringify(makeLegacyV1State());
    await repository.writeRawForDevelopment(LEGACY_KEY, legacy);

    // Backup v1 dan v2 sama-sama gagal ditulis (2 write).
    executor.faults.throwOnKvWrite = 2;
    const failed = await repository.load();
    assert.equal(failed.source, 'migrated');
    assert.equal(failed.corrupt, false);
    assert.equal(failed.persisted, false);
    assert.equal(failed.raw, legacy);
    assert.equal(failed.legacyAvailable, true);
    assert.equal((await executor.getFirstAsync('SELECT value FROM kv WHERE key = ?', [LEGACY_KEY]))?.value, legacy);
    assert.equal(await executor.getFirstAsync('SELECT value FROM kv WHERE key = ?', [LEGACY_BACKUP_KEY]), null);
    assert.equal(await executor.getFirstAsync('SELECT value FROM kv WHERE key = ?', [STORAGE_KEY]), null);

    const retried = await repository.load();
    assert.equal(retried.source, 'migrated');
    assert.equal(retried.persisted, true);
    assert.equal(
      (await executor.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [LEGACY_BACKUP_KEY]))
        ?.value,
      legacy,
    );
    assert.ok(await executor.getFirstAsync('SELECT value FROM kv WHERE key = ?', [STORAGE_KEY]));
  } finally {
    executor.close();
  }
});

test('T8 moveCorruptAside gagal menulis backup: false dan data asli tetap ada', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    await repository.writeRawForDevelopment(STORAGE_KEY, '{rusak');

    executor.faults.throwOnKvWrite = 1;
    assert.equal(await repository.moveCorruptAside(), false);
    assert.equal((await repository.readRawForDevelopment(STORAGE_KEY)), '{rusak');
    assert.equal(await repository.readRawForDevelopment(CORRUPT_BACKUP_KEY), null);

    assert.equal(await repository.moveCorruptAside(), true);
    assert.equal(await repository.readRawForDevelopment(STORAGE_KEY), null);
    assert.equal(await repository.readRawForDevelopment(CORRUPT_BACKUP_KEY), '{rusak');
  } finally {
    executor.close();
  }
});

test('moveCorruptAside mengamankan backup lama yang berbeda sebagai generasi berversi', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    await repository.writeRawForDevelopment(CORRUPT_BACKUP_KEY, '{rusak-lama');
    await repository.writeRawForDevelopment(STORAGE_KEY, '{rusak-baru');

    assert.equal(await repository.moveCorruptAside(), true);
    assert.equal(await repository.readRawForDevelopment(CORRUPT_BACKUP_KEY), '{rusak-baru');
    assert.equal(await repository.readRawForDevelopment(STORAGE_KEY), null);

    const generation = await executor.getFirstAsync<{ key: string; value: string }>(
      "SELECT key, value FROM kv WHERE key LIKE 'manxtask.v2.backup.%' ORDER BY updated_at DESC LIMIT 1",
    );
    assert.equal(generation?.value, '{rusak-lama');
    assert.match(generation?.key ?? '', /^manxtask\.v2\.backup\.\d+$/);
  } finally {
    executor.close();
  }
});

test('load kosong dengan hanya backup lama: legacyAvailable true dan state tetap empty', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    await repository.writeRawForDevelopment(LEGACY_BACKUP_KEY, '{}');
    const load = await repository.load();
    assert.equal(load.source, 'empty');
    assert.equal(load.corrupt, false);
    assert.equal(load.persisted, true);
    assert.equal(load.legacyAvailable, true);
    assert.deepEqual(load.state, emptyState);
  } finally {
    executor.close();
  }
});

test('dua instance repository pada file DB yang sama membaca data yang sama setelah reopen', async () => {
  const location = tempFile();
  try {
    const state = makeFullState();
    const executor1 = createNodeSqliteExecutor(location.file);
    const repository1 = createSqliteStorageRepository(async () => executor1);
    assert.equal(await repository1.save(state), true);
    executor1.close();

    const executor2 = createNodeSqliteExecutor(location.file);
    const repository2 = createSqliteStorageRepository(async () => executor2);
    try {
      const load = await repository2.load();
      assert.equal(load.source, 'stored');
      assert.deepEqual(load.state, state);
    } finally {
      executor2.close();
    }
  } finally {
    location.cleanup();
  }
});

test('file DB rusak membuat load() reject (load-error), bukan empty state diam-diam', async () => {
  const location = tempFile('rusak.db');
  try {
    writeFileSync(location.file, 'ini bukan database sqlite');
    const executor = createNodeSqliteExecutor(location.file);
    try {
      const repository = createSqliteStorageRepository(async () => executor);
      await assert.rejects(() => repository.load());
      assert.equal(await repository.save(makeAccountState()), false);
      assert.equal(await repository.moveCorruptAside(), false);
      assert.equal(await repository.backupText(), null);
      assert.equal(await repository.corruptRaw(), null);
    } finally {
      executor.close();
    }
  } finally {
    location.cleanup();
  }
});

test('getExecutor gagal sementara: load pertama reject, load kedua berhasil', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    let attempts = 0;
    const repository = createSqliteStorageRepository(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('Database belum siap');
      return executor;
    });
    await assert.rejects(() => repository.load(), /Database belum siap/);
    const load = await repository.load();
    assert.equal(load.source, 'empty');
    assert.equal(load.persisted, true);
  } finally {
    executor.close();
  }
});

test('transaksi bersamaan pada satu koneksi diserialkan: save, deviceId, dan preferensi semuanya sukses', async () => {
  const executor = createNodeSqliteExecutor();
  const slowExecutor = {
    async execAsync(source: string): Promise<void> {
      await new Promise((resolve) => setImmediate(resolve));
      return executor.execAsync(source);
    },
    async runAsync(source: string, params: Array<string | number | null>): Promise<unknown> {
      await new Promise((resolve) => setImmediate(resolve));
      return executor.runAsync(source, params);
    },
    async getFirstAsync<T = unknown>(
      source: string,
      params: Array<string | number | null> = [],
    ): Promise<T | null> {
      await new Promise((resolve) => setImmediate(resolve));
      return executor.getFirstAsync<T>(source, params);
    },
  };
  try {
    const storage = createSqliteStorageRepository(async () => slowExecutor);
    const preferences = createSqliteDevicePreferences(async () => slowExecutor);
    const deviceState = createDeviceStateRepository(async () => slowExecutor, {
      createId: () => 'device-bersama',
    });
    const state = makeFullState();
    const [savedStorage, savedPreference, deviceId, activeUid] = await Promise.all([
      storage.save(state),
      preferences.save({ themePreference: 'dark' }),
      deviceState.getOrCreateDeviceId(),
      deviceState.setActiveUid('uid-a'),
    ]);
    assert.equal(savedStorage, true);
    assert.equal(savedPreference, true);
    assert.equal(deviceId, 'device-bersama');
    assert.equal(activeUid, true);
    assert.deepEqual((await storage.load()).state, state);
    assert.deepEqual(await preferences.load(), { themePreference: 'dark' });
  } finally {
    executor.close();
  }
});
