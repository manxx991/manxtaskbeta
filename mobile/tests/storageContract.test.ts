import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORRUPT_BACKUP_KEY, LEGACY_BACKUP_KEY, LEGACY_KEY, STORAGE_KEY } from '../../src/core/storageKeys';
import { emptyState, type AppState } from '../../src/core/types';
import type { StorageRepository } from '../../src/application/ports';
import { createMemoryStorageRepository } from '../src/platform/memoryStorageRepository';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { webStorageRepository } from '../../src/infrastructure/web/storageRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import {
  makeAccountState,
  makeFullState,
  makeLegacyV1State,
  type ContractAdapter,
} from './helpers/storageFixtures';

class FakeLocalStorage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
}

const fakeLocalStorage = new FakeLocalStorage();
Object.defineProperty(globalThis, 'localStorage', {
  value: fakeLocalStorage,
  configurable: true,
});

async function createWebAdapter(): Promise<ContractAdapter> {
  fakeLocalStorage.clear();
  return {
    name: 'webStorageRepository',
    repository: webStorageRepository,
    seedRaw: async (key, value) => {
      fakeLocalStorage.setItem(key, value);
    },
    readRaw: async (key) => fakeLocalStorage.getItem(key),
    cleanup: async () => fakeLocalStorage.clear(),
  };
}

let memoryCounter = 0;
async function createMemoryAdapter(): Promise<ContractAdapter> {
  memoryCounter += 1;
  const repository = createMemoryStorageRepository();
  return {
    name: `createMemoryStorageRepository#${memoryCounter}`,
    repository,
    seedRaw: async () => {
      throw new Error('memory adapter tidak mendukung raw');
    },
    readRaw: async () => null,
    cleanup: async () => {},
  };
}

async function createSqliteAdapter(): Promise<ContractAdapter> {
  const executor = createNodeSqliteExecutor();
  const repository = createSqliteStorageRepository(async () => executor);
  return {
    name: 'createSqliteStorageRepository',
    repository,
    seedRaw: async (key, value) => {
      const written = await repository.writeRawForDevelopment(key, value);
      if (!written) throw new Error('gagal menulis raw');
    },
    readRaw: (key) => repository.readRawForDevelopment(key),
    cleanup: async () => executor.close(),
  };
}

const commonAdapters: Array<{ name: string; create: () => Promise<ContractAdapter> }> = [
  { name: 'webStorageRepository', create: createWebAdapter },
  { name: 'createMemoryStorageRepository', create: createMemoryAdapter },
  { name: 'createSqliteStorageRepository', create: createSqliteAdapter },
];

const fullAdapters: Array<{ name: string; create: () => Promise<ContractAdapter> }> = [
  { name: 'webStorageRepository', create: createWebAdapter },
  { name: 'createSqliteStorageRepository', create: createSqliteAdapter },
];

for (const adapter of commonAdapters) {
  test(`contract ${adapter.name}: load kosong mengembalikan emptyState`, async () => {
    const context = await adapter.create();
    try {
      const load = await context.repository.load();
      assert.equal(load.source, 'empty');
      assert.equal(load.corrupt, false);
      assert.equal(load.persisted, true);
      assert.equal(load.legacyAvailable, false);
      assert.deepEqual(load.state, emptyState);
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: save lalu load roundtrip utuh`, async () => {
    const context = await adapter.create();
    try {
      const state = makeFullState();
      assert.equal(await context.repository.save(state), true);
      const load = await context.repository.load();
      assert.equal(load.source, 'stored');
      assert.equal(load.corrupt, false);
      assert.equal(load.persisted, true);
      assert.deepEqual(load.state, state);
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: backupText(current) mengembalikan pretty JSON`, async () => {
    const context = await adapter.create();
    try {
      const state = makeFullState();
      assert.equal(await context.repository.backupText(state), JSON.stringify(state, null, 2));
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: save tidak memutasi objek state`, async () => {
    const context = await adapter.create();
    try {
      const state = makeFullState();
      const before = JSON.stringify(state);
      assert.equal(await context.repository.save(state), true);
      assert.equal(JSON.stringify(state), before);
    } finally {
      await context.cleanup();
    }
  });
}

for (const adapter of fullAdapters) {
  test(`contract ${adapter.name}: T1/T3 JSON rusak -> corrupt, raw utuh, tidak ditimpa`, async () => {
    const context = await adapter.create();
    try {
      await context.seedRaw(STORAGE_KEY, '{rusak');
      const first = await context.repository.load();
      assert.equal(first.source, 'corrupt');
      assert.equal(first.corrupt, true);
      assert.equal(first.raw, '{rusak');
      assert.equal(first.persisted, false);
      assert.equal(typeof first.message, 'string');
      assert.ok((first.message ?? '').length > 0);
      assert.deepEqual(first.state, emptyState);

      const second = await context.repository.load();
      assert.equal(second.source, 'corrupt');
      assert.equal(second.raw, '{rusak');
      assert.equal(await context.readRaw(STORAGE_KEY), '{rusak');
      assert.equal(await context.readRaw(CORRUPT_BACKUP_KEY), null);
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: T4 versi tidak dikenal -> corrupt dengan pesan migrateState`, async () => {
    const context = await adapter.create();
    try {
      const raw = JSON.stringify({ ...makeAccountState(), version: 99 });
      await context.seedRaw(STORAGE_KEY, raw);
      const load = await context.repository.load();
      assert.equal(load.corrupt, true);
      assert.equal(load.source, 'corrupt');
      assert.equal(load.raw, raw);
      assert.equal(load.message, 'Versi data 99 tidak dikenal');
      assert.equal(await context.readRaw(STORAGE_KEY), raw);
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: T5 migrasi v1 -> v2 dengan backup, idempoten`, async () => {
    const context = await adapter.create();
    try {
      const legacy = JSON.stringify(makeLegacyV1State());
      await context.seedRaw(LEGACY_KEY, legacy);
      const load = await context.repository.load();
      assert.equal(load.source, 'migrated');
      assert.equal(load.corrupt, false);
      assert.equal(load.persisted, true);
      assert.equal(load.legacyAvailable, true);
      assert.equal(load.raw, legacy);
      assert.equal(load.state.version, 2);
      assert.equal(load.state.subjects.length, 1);
      assert.equal(load.state.walletSetupsByOwner['uid-a']?.openingCash, 50_000);
      assert.equal(load.state.syncQueue.length, 1);

      assert.equal(await context.readRaw(LEGACY_BACKUP_KEY), legacy);
      assert.equal(await context.readRaw(LEGACY_KEY), legacy);
      assert.ok(await context.readRaw(STORAGE_KEY));

      const second = await context.repository.load();
      assert.equal(second.source, 'stored');
      assert.deepEqual(second.state, load.state);
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: T7 moveCorruptAside menyalin lalu menghapus sumber v2`, async () => {
    const context = await adapter.create();
    try {
      await context.seedRaw(STORAGE_KEY, '{rusak');
      assert.equal(await context.repository.moveCorruptAside(), true);
      assert.equal(await context.readRaw(CORRUPT_BACKUP_KEY), '{rusak');
      assert.equal(await context.readRaw(STORAGE_KEY), null);
      const load = await context.repository.load();
      assert.equal(load.source, 'empty');
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: F-7A-01 moveCorruptAside menghapus sumber v1`, async () => {
    const context = await adapter.create();
    try {
      await context.seedRaw(LEGACY_KEY, '{rusak-v1');
      assert.equal(await context.repository.moveCorruptAside(), true);
      assert.equal(await context.readRaw(CORRUPT_BACKUP_KEY), '{rusak-v1');
      assert.equal(await context.readRaw(LEGACY_KEY), null);
      const load = await context.repository.load();
      assert.equal(load.source, 'empty');
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: F-7A-02 corruptRaw membaca backup setelah data baru valid`, async () => {
    const context = await adapter.create();
    try {
      await context.seedRaw(STORAGE_KEY, '{rusak');
      assert.equal(await context.repository.moveCorruptAside(), true);
      const fresh = makeAccountState();
      assert.equal(await context.repository.save(fresh), true);
      assert.equal(await context.repository.corruptRaw(), '{rusak');
      assert.equal(await context.repository.backupText(), JSON.stringify(fresh));

      await context.seedRaw(STORAGE_KEY, '{rusak-baru');
      assert.equal(await context.repository.corruptRaw(), '{rusak-baru');
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: backupText membaca CORRUPT_BACKUP_KEY bila tidak ada sumber lain`, async () => {
    const context = await adapter.create();
    try {
      await context.seedRaw(CORRUPT_BACKUP_KEY, '{rusak-lama');
      assert.equal(await context.repository.backupText(), '{rusak-lama');
      assert.equal(await context.repository.corruptRaw(), '{rusak-lama');
      assert.equal(await context.repository.corruptRaw('fallback'), '{rusak-lama');
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: T9 corruptRaw memakai fallback bila tidak ada data`, async () => {
    const context = await adapter.create();
    try {
      assert.equal(await context.repository.corruptRaw('fallback-mentah'), 'fallback-mentah');
      assert.equal(await context.repository.corruptRaw(), null);
      assert.equal(await context.repository.backupText(), null);
    } finally {
      await context.cleanup();
    }
  });

  test(`contract ${adapter.name}: save state kosong kemudian load tetap stored`, async () => {
    const context = await adapter.create();
    try {
      const state: AppState = structuredClone(emptyState);
      assert.equal(await context.repository.save(state), true);
      const load = await context.repository.load();
      assert.equal(load.source, 'stored');
      assert.deepEqual(load.state, emptyState);
    } finally {
      await context.cleanup();
    }
  });
}
