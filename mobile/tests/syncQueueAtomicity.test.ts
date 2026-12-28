import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { createTask, deleteTask, toggleTaskDone } from '../../src/core/commands/taskCommands';
import { createSubject } from '../../src/core/commands/subjectCommands';
import { STORAGE_ERROR } from '../../src/core/commit';
import type { AppState, SyncOperation } from '../../src/core/types';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import { makeAccountState } from './helpers/storageFixtures';

const UID = 'uid-a';
const NOW = '2026-12-28T10:00:00.000Z';

function nextOperationId() {
  let index = 0;
  return () => {
    index += 1;
    return `op-sync-${index}`;
  };
}

function assertQueueConsistent(state: AppState, uid: string): void {
  for (const op of state.syncQueue) {
    assert.equal(op.ownerUid, uid, `operasi ${op.operationId} harus milik ${uid}`);
    if (op.entityType === 'walletSetup') {
      assert.ok(state.walletSetupsByOwner[op.entityId], `walletSetup ${op.entityId} harus ada`);
      continue;
    }
    const collection = (state as unknown as Record<string, Array<{ id: string; ownerUid: string; deletedAt?: string }>>)[
      `${op.entityType}s`
    ];
    assert.ok(Array.isArray(collection), `koleksi untuk ${op.entityType} harus ada`);
    const entity = collection.find((row) => row.id === op.entityId);
    if (op.operationKind === 'delete') {
      assert.ok(
        entity === undefined || Boolean(entity.deletedAt),
        `operasi delete ${op.entityId} harus menunjuk entitas terhapus atau sudah tidak ada`,
      );
    } else {
      assert.ok(entity, `operasi ${op.operationKind} ${op.entityId} tidak boleh yatim`);
      assert.equal(entity.ownerUid, uid);
    }
  }
  assert.equal(
    new Set(state.syncQueue.map((op: SyncOperation) => op.operationId)).size,
    state.syncQueue.length,
    'operationId harus unik',
  );
}

test('T15: setiap commit SQLite menulis data bisnis dan operasi pending dalam dokumen yang sama', async () => {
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

    const step1 = await queue.commit((state) =>
      createSubject(state, UID, 'subject-1', { name: 'Algoritma' }, NOW),
    );
    assert.equal(step1.ok, true);
    assert.equal(step1.appended, 1);
    let stored = await repository.load();
    assert.equal(stored.state.subjects.length, 1);
    assert.equal(stored.state.syncQueue.length, 1);
    assert.equal(stored.state.syncQueue[0].entityType, 'subject');
    assert.equal(stored.state.syncQueue[0].entityId, 'subject-1');
    assertQueueConsistent(stored.state, UID);

    const step2 = await queue.commit((state) =>
      createTask(
        state,
        UID,
        'task-1',
        { title: 'Tugas A', subjectId: 'subject-1', dueAt: '2026-12-30T10:00:00.000Z', priority: 'sedang' },
        NOW,
      ),
    );
    assert.equal(step2.ok, true);
    stored = await repository.load();
    assert.equal(stored.state.tasks.length, 1);
    assert.equal(stored.state.syncQueue.length, 2);
    assert.equal(stored.state.syncQueue[1].entityType, 'task');
    assertQueueConsistent(stored.state, UID);

    const step3 = await queue.commit((state) => toggleTaskDone(state, 'task-1', NOW));
    assert.equal(step3.ok, true);
    stored = await repository.load();
    assert.equal(stored.state.tasks[0].status, 'selesai');
    assert.equal(stored.state.syncQueue.length, 3);
    assert.equal(stored.state.syncQueue[2].operationKind, 'update');
    assertQueueConsistent(stored.state, UID);

    const step4 = await queue.commit((state) => deleteTask(state, 'task-1', NOW));
    assert.equal(step4.ok, true);
    stored = await repository.load();
    assert.equal(stored.state.tasks[0].deletedAt, NOW);
    assert.equal(stored.state.syncQueue.length, 4);
    assert.equal(stored.state.syncQueue[3].operationKind, 'delete');
    assertQueueConsistent(stored.state, UID);

    // Data dan antrean tetap konsisten saat dibaca ulang dari dokumen JSON mentah.
    const rawDocument = await repository.readRawForDevelopment('manxtask.v2');
    assert.ok(rawDocument);
    const parsed = JSON.parse(rawDocument) as AppState;
    assertQueueConsistent(parsed, UID);
    assert.equal(parsed.tasks.length, 1);
    assert.equal(parsed.syncQueue.length, 4);
  } finally {
    executor.close();
  }
});

test('T15b: save gagal tidak menambah entitas maupun operasi yatim', async () => {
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
    const first = await queue.commit((state) =>
      createTask(
        state,
        UID,
        'task-1',
        { title: 'Tugas pertama', dueAt: '2026-12-30T10:00:00.000Z', priority: 'sedang' },
        NOW,
      ),
    );
    assert.equal(first.ok, true);

    executor.faults.throwOnKvWrite = 1;
    const failed = await queue.commit((state) =>
      createTask(
        state,
        UID,
        'task-2',
        { title: 'Tugas gagal', dueAt: '2026-12-30T10:00:00.000Z', priority: 'sedang' },
        NOW,
      ),
    );
    assert.equal(failed.ok, false);
    assert.equal(failed.error, STORAGE_ERROR);
    assert.equal(queue.getRaw().tasks.length, 1);
    assert.equal(queue.getRaw().syncQueue.length, 1);

    const stored = await repository.load();
    assert.equal(stored.state.tasks.length, 1);
    assert.equal(stored.state.tasks.some((task) => task.id === 'task-2'), false);
    assert.equal(stored.state.syncQueue.length, 1);
    assert.equal(stored.state.syncQueue.some((op) => op.entityId === 'task-2'), false);
    assertQueueConsistent(stored.state, UID);
  } finally {
    executor.close();
  }
});

test('T15c: save reject tidak menulis entitas atau operasi pending', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const initial = makeAccountState(UID);
    assert.equal(await repository.save(initial), true);

    const queue = new CommitQueue({
      raw: initial,
      save: async () => {
        throw new Error('SQLITE_IOERR: tulis gagal');
      },
      nextId: nextOperationId(),
    });
    queue.setSession(UID);
    const result = await queue.commit((state) =>
      createTask(
        state,
        UID,
        'task-reject',
        { title: 'Tugas reject', dueAt: '2026-12-30T10:00:00.000Z', priority: 'sedang' },
        NOW,
      ),
    );
    assert.equal(result.ok, false);
    assert.equal(result.error, STORAGE_ERROR);
    const stored = await repository.load();
    assert.equal(stored.state.tasks.length, 0);
    assert.equal(stored.state.syncQueue.length, 0);
  } finally {
    executor.close();
  }
});
