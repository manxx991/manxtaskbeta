import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CommitQueue } from '../../src/application/commitQueue';
import { pendingCount, STORAGE_ERROR } from '../../src/core/commit';
import { createTask } from '../../src/core/commands/taskCommands';
import { STORAGE_KEY } from '../../src/core/storageKeys';
import { buildBenchmarkState } from '../src/dev/storageBenchmark';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import { makeAccountState } from './helpers/storageFixtures';

const UID = 'uid-a';
const NOW = '2026-12-28T10:00:00.000Z';
const TASK_INPUT = {
  title: 'Tugas baru',
  dueAt: '2026-12-30T10:00:00.000Z',
  priority: 'sedang' as const,
};

function nextOperationId() {
  let index = 0;
  return () => {
    index += 1;
    return `op-test-${index}`;
  };
}

test('T10 simpan gagal karena quota/disk error: false, state lama tetap, tidak ada partial commit', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const state = makeAccountState(UID);
    assert.equal(await repository.save(state), true);

    const next = { ...structuredClone(state), currentUserId: 'uid-b' };
    executor.faults.throwOnKvWrite = 1;
    assert.equal(await repository.save(next), false);
    assert.equal((await repository.load()).state.currentUserId, UID);
    assert.equal(await repository.readRawForDevelopment(STORAGE_KEY), JSON.stringify(state));

    executor.faults.throwOnBegin = 1;
    assert.equal(await repository.save(next), false);
    assert.equal((await repository.load()).state.currentUserId, UID);
  } finally {
    executor.close();
  }
});

test('T10b getExecutor belum siap: save false dan load reject', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    let ready = false;
    const repository = createSqliteStorageRepository(async () => {
      if (!ready) throw new Error('Database belum siap');
      return executor;
    });
    assert.equal(await repository.save(makeAccountState(UID)), false);
    await assert.rejects(() => repository.load(), /Database belum siap/);
    ready = true;
    assert.equal((await repository.load()).source, 'empty');
    assert.equal(await repository.save(makeAccountState(UID)), true);
  } finally {
    executor.close();
  }
});

test('T11 crash sebelum COMMIT: rollback dan save mengembalikan false', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const state = makeAccountState(UID);
    assert.equal(await repository.save(state), true);

    executor.faults.throwOnCommit = 1;
    assert.equal(
      await repository.save({ ...structuredClone(state), currentUserId: 'uid-crash' }),
      false,
    );
    const loaded = await repository.load();
    assert.equal(loaded.source, 'stored');
    assert.equal(loaded.state.currentUserId, UID);
    assert.equal(await repository.readRawForDevelopment(STORAGE_KEY), JSON.stringify(state));
  } finally {
    executor.close();
  }
});

test('T12 crash setelah COMMIT sebelum hasil kembali: data baru terbaca, retry idempoten', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'manxtask-crash-'));
  const file = join(dir, 'manxtask.db');
  try {
    const executor = createNodeSqliteExecutor(file);
    const repository = createSqliteStorageRepository(async () => executor);
    const state = makeAccountState(UID);
    assert.equal(await repository.save(state), true);

    const candidate = makeAccountState(UID);
    candidate.tasks.push({
      id: 'task-1',
      ownerUid: UID,
      title: 'Tugas setelah crash',
      dueAt: '2026-12-30T10:00:00.000Z',
      priority: 'sedang',
      status: 'belum',
      createdAt: NOW,
      updatedAt: NOW,
    });
    candidate.syncQueue.push({
      operationId: 'op-crash-1',
      ownerUid: UID,
      entityType: 'task',
      entityId: 'task-1',
      operationKind: 'create',
      payload: { id: 'task-1' },
      localSequence: 1,
      state: 'pending',
      retryCount: 0,
    });

    executor.faults.throwAfterCommit = 1;
    assert.equal(await repository.save(candidate), false);

    // COMMIT sudah terjadi: data baru tersimpan meski promise gagal.
    const afterCrash = await repository.load();
    assert.equal(afterCrash.state.tasks.length, 1);
    assert.equal(afterCrash.state.syncQueue.length, 1);
    assert.equal(afterCrash.state.syncQueue[0].operationId, 'op-crash-1');

    // Retry kandidat yang sama tidak menggandakan data.
    assert.equal(await repository.save(candidate), true);
    const retried = await repository.load();
    assert.equal(retried.state.tasks.length, 1);
    assert.equal(retried.state.syncQueue.length, 1);
    executor.close();

    const reopened = createNodeSqliteExecutor(file);
    const reopenedRepository = createSqliteStorageRepository(async () => reopened);
    try {
      const load = await reopenedRepository.load();
      assert.equal(load.source, 'stored');
      assert.equal(load.state.tasks.length, 1);
      assert.equal(load.state.syncQueue.length, 1);
    } finally {
      reopened.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('T13 CommitQueue + SQLite: save gagal (false maupun reject) mempertahankan state dan retry tepat sekali', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const initial = makeAccountState(UID);
    assert.equal(await repository.save(initial), true);

    const queue = new CommitQueue({
      raw: initial,
      save: (state) => repository.save(state),
      nextId: nextOperationId(),
    });
    queue.setSession(UID);

    executor.faults.throwOnKvWrite = 1;
    const failed = await queue.commit((state) =>
      createTask(state, UID, 'task-1', TASK_INPUT, NOW),
    );
    assert.equal(failed.ok, false);
    assert.equal(failed.error, STORAGE_ERROR);
    assert.equal(failed.appended, 0);
    assert.equal(queue.getRaw().tasks.length, 0);
    assert.equal(queue.getRaw().syncQueue.length, 0);
    assert.equal(queue.hasPendingRetry(), true);
    assert.equal((await repository.load()).state.tasks.length, 0);

    const retried = await queue.retry();
    assert.equal(retried.outcome, 'saved');
    assert.equal(retried.result.ok, true);
    assert.equal(queue.getRaw().tasks.length, 1);
    assert.equal(queue.getRaw().syncQueue.length, 1);
    assert.equal((await repository.load()).state.tasks.length, 1);
    assert.equal((await repository.load()).state.syncQueue.length, 1);
  } finally {
    executor.close();
  }
});

test('T13b CommitQueue + SQLite: save reject dianggap gagal tulis, bukan sukses', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const initial = makeAccountState(UID);
    assert.equal(await repository.save(initial), true);

    const queue = new CommitQueue({
      raw: initial,
      save: async () => {
        throw new Error('disk mati');
      },
      nextId: nextOperationId(),
    });
    queue.setSession(UID);
    const result = await queue.commit((state) =>
      createTask(state, UID, 'task-1', TASK_INPUT, NOW),
    );
    assert.equal(result.ok, false);
    assert.equal(result.error, STORAGE_ERROR);
    assert.equal(queue.getRaw().tasks.length, 0);
    assert.equal(queue.getRaw().syncQueue.length, 0);
    assert.equal(queue.hasPendingRetry(), true);
    assert.equal((await repository.load()).state.tasks.length, 0);
  } finally {
    executor.close();
  }
});

test('T14 gagal simpan dataset 1.000 entitas + 100 pending: state kosong tetap utuh, lalu sukses penuh', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const dataset = buildBenchmarkState(UID);

    executor.faults.throwOnKvWrite = 1;
    assert.equal(await repository.save(dataset), false);
    const failed = await repository.load();
    assert.equal(failed.source, 'empty');
    assert.equal(failed.state.tasks.length, 0);
    assert.equal(failed.state.transactions.length, 0);
    assert.equal(pendingCount(failed.state, UID), 0);

    assert.equal(await repository.save(dataset), true);
    const loaded = await repository.load();
    assert.equal(loaded.source, 'stored');
    assert.equal(loaded.state.subjects.length + loaded.state.tasks.length + loaded.state.classes.length + loaded.state.categories.length + loaded.state.transactions.length, 1000);
    assert.equal(loaded.state.syncQueue.length, 100);
    assert.equal(pendingCount(loaded.state, UID), 100);
  } finally {
    executor.close();
  }
});
