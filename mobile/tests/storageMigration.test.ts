import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrateState } from '../../src/core/migrate';
import {
  LEGACY_BACKUP_KEY,
  LEGACY_KEY,
  STORAGE_KEY,
} from '../../src/core/storageKeys';
import { emptyState } from '../../src/core/types';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import { makeLegacyV1State } from './helpers/storageFixtures';

function tempFile(): { file: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'manxtask-migration-'));
  return {
    file: join(dir, 'manxtask.db'),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

test('migrasi v1 -> v2 -> SQLite: state setara migrateState, backup byte-identik, idempoten lintas reopen', async () => {
  const location = tempFile();
  try {
    const legacyState = makeLegacyV1State();
    const legacyRaw = JSON.stringify(legacyState);
    const expected = migrateState(legacyState);
    assert.equal(expected.corrupt, false);

    const executor1 = createNodeSqliteExecutor(location.file);
    const repository1 = createSqliteStorageRepository(async () => executor1);
    await repository1.writeRawForDevelopment(LEGACY_KEY, legacyRaw);

    const migrated = await repository1.load();
    assert.equal(migrated.source, 'migrated');
    assert.equal(migrated.corrupt, false);
    assert.equal(migrated.persisted, true);
    assert.equal(migrated.legacyAvailable, true);
    assert.equal(migrated.raw, legacyRaw);
    assert.deepEqual(migrated.state, expected.state);
    assert.equal(migrated.state.version, 2);
    assert.equal(migrated.state.subjects.length, 1);
    assert.equal(migrated.state.walletSetupsByOwner['uid-a']?.openingCash, 50_000);
    assert.equal(migrated.state.syncQueue[0].operationId, 'legacy-op-1');

    assert.equal(await repository1.readRawForDevelopment(LEGACY_KEY), legacyRaw);
    assert.equal(await repository1.readRawForDevelopment(LEGACY_BACKUP_KEY), legacyRaw);
    assert.ok(await repository1.readRawForDevelopment(STORAGE_KEY));
    executor1.close();

    // Reopen dari file database: migrasi tidak dijalankan ulang, state tetap sama.
    const executor2 = createNodeSqliteExecutor(location.file);
    const repository2 = createSqliteStorageRepository(async () => executor2);
    try {
      const reopened = await repository2.load();
      assert.equal(reopened.source, 'stored');
      assert.equal(reopened.corrupt, false);
      assert.equal(reopened.persisted, true);
      assert.deepEqual(reopened.state, migrated.state);

      const second = await repository2.load();
      assert.equal(second.source, 'stored');
      assert.equal(JSON.stringify(second.state), JSON.stringify(migrated.state));
      assert.equal(migrateState(second.state).changed, false);
    } finally {
      executor2.close();
    }
  } finally {
    location.cleanup();
  }
});

test('migrasi v1 tidak menimpa manxtask.v1.backup yang sudah ada', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    await repository.writeRawForDevelopment(LEGACY_BACKUP_KEY, 'backup-lama');
    await repository.writeRawForDevelopment(LEGACY_KEY, JSON.stringify(makeLegacyV1State()));
    const load = await repository.load();
    assert.equal(load.source, 'migrated');
    assert.equal(load.persisted, true);
    assert.equal(await repository.readRawForDevelopment(LEGACY_BACKUP_KEY), 'backup-lama');
    assert.ok(await repository.readRawForDevelopment(STORAGE_KEY));
  } finally {
    executor.close();
  }
});

test('data v1 corrupt: source corrupt, raw utuh, tidak membuat backup atau v2', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    await repository.writeRawForDevelopment(LEGACY_KEY, '{rusak-v1');
    const load = await repository.load();
    assert.equal(load.source, 'corrupt');
    assert.equal(load.corrupt, true);
    assert.equal(load.raw, '{rusak-v1');
    assert.equal(load.persisted, false);
    assert.equal(load.message, 'Data lama (v1) bukan JSON yang sah. Data mentah tidak ditimpa.');
    assert.deepEqual(load.state, emptyState);
    assert.equal(load.legacyAvailable, true);
    assert.equal(await repository.readRawForDevelopment(LEGACY_KEY), '{rusak-v1');
    assert.equal(await repository.readRawForDevelopment(LEGACY_BACKUP_KEY), null);
    assert.equal(await repository.readRawForDevelopment(STORAGE_KEY), null);
  } finally {
    executor.close();
  }
});

test('data v2 JSON valid tetapi baris invalid: corrupt dari migrateState, raw tidak ditimpa', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const invalid = JSON.stringify({
      ...structuredClone(emptyState),
      version: 2,
      transactions: [
        {
          id: 'tx-1',
          ownerUid: 'uid-a',
          type: 'expense',
          amountMinor: -5,
          currencyCode: 'IDR',
          occurredAt: '2026-12-10T10:00:00.000Z',
          categoryId: 'cat-1',
          paymentType: 'cash',
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });
    await repository.writeRawForDevelopment(STORAGE_KEY, invalid);
    const load = await repository.load();
    assert.equal(load.source, 'corrupt');
    assert.equal(load.corrupt, true);
    assert.equal(load.raw, invalid);
    assert.equal(load.message, 'Nominal transaksi tidak valid');
    assert.equal(await repository.readRawForDevelopment(STORAGE_KEY), invalid);
  } finally {
    executor.close();
  }
});

test('data v1 dengan kepemilikan ambigu disimpan sebagai residue legacy saat migrasi SQLite', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const legacy = makeLegacyV1State();
    legacy.users = [
      {
        id: 'uid-a',
        ownerUid: 'uid-a',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        displayName: 'A',
        email: 'a@manxtask.test',
        studentType: 'mahasiswa',
        timezone: 'Asia/Jakarta',
        currencyCode: 'IDR',
      },
      {
        id: 'uid-b',
        ownerUid: 'uid-b',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        displayName: 'B',
        email: 'b@manxtask.test',
        studentType: 'mahasiswa',
        timezone: 'Asia/Jakarta',
        currencyCode: 'IDR',
      },
    ];
    legacy.subjects = [];
    legacy.syncQueue = [];
    await repository.writeRawForDevelopment(LEGACY_KEY, JSON.stringify(legacy));
    const load = await repository.load();
    assert.equal(load.source, 'migrated');
    assert.equal(load.corrupt, false);
    assert.deepEqual(load.state.walletSetupsByOwner, {});
    assert.equal(load.state.legacy?.walletSetup?.openingCash, 50_000);
    assert.deepEqual(load.state.legacy?.owners.sort(), ['uid-a', 'uid-b']);
  } finally {
    executor.close();
  }
});

test('data v2 corrupt tetap corrupt setelah reopen dan tidak pernah ditimpa', async () => {
  const location = tempFile();
  try {
    const executor1 = createNodeSqliteExecutor(location.file);
    const repository1 = createSqliteStorageRepository(async () => executor1);
    await repository1.writeRawForDevelopment(STORAGE_KEY, '{"rusak":');
    const first = await repository1.load();
    assert.equal(first.corrupt, true);
    executor1.close();

    const executor2 = createNodeSqliteExecutor(location.file);
    const repository2 = createSqliteStorageRepository(async () => executor2);
    try {
      const second = await repository2.load();
      assert.equal(second.corrupt, true);
      assert.equal(second.raw, '{"rusak":');
      assert.equal(await repository2.readRawForDevelopment(STORAGE_KEY), '{"rusak":');
    } finally {
      executor2.close();
    }
  } finally {
    location.cleanup();
  }
});
