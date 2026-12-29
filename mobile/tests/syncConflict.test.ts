import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveSyncConflict, createSyncEngine } from '../../src/application/syncEngine';
import { updateTransaction, deleteTransaction } from '../../src/core/commands/transactionCommands';
import { updateTask } from '../../src/core/commands/taskCommands';
import type { AppState, SyncOperation } from '../../src/core/types';
import { createFakeSyncTransport } from '../src/platform/fakeSyncTransport';
import { createTestSyncContext, type TestSyncContext } from './helpers/syncTestHarness';
import { makeAccountState } from './helpers/storageFixtures';

const UID = 'uid-a';
const NOW = '2026-12-29T02:00:00.000Z';
const TX_INPUT_BASE = {
  type: 'expense' as const,
  categoryId: 'cat-1',
  occurredAt: '2026-12-20T10:00:00.000Z',
  paymentType: 'cash' as const,
};

function stateWithOpening(uid = UID): AppState {
  const state = makeAccountState(uid);
  state.walletSetupsByOwner[uid] = { openingCash: 1_000_000, openingCashless: 1_000_000 };
  return state;
}

async function setupSyncedTransaction(context: TestSyncContext) {
  const transport = createFakeSyncTransport();
  const engine = createSyncEngine({
    transport,
    state: context.stateAccess,
    getSession: () => ({ ...context.session }),
  });
  await context.addCategory('cat-1', 'Makan');
  await context.addTransaction('tx-1', 'cat-1', 50_000);
  const run = await engine.run();
  assert.equal(run.ok, true);
  assert.equal(context.queue.getRaw().syncQueue.every((op) => op.state === 'synced'), true);
  const tx = context.queue.getRaw().transactions[0];
  assert.equal(tx.amountMinor, 50_000);
  assert.equal(tx.version, 1);
  return { transport, engine };
}

async function localEditTransaction(
  context: TestSyncContext,
  amountMinor: number,
  note: string,
): Promise<SyncOperation> {
  const result = await context.queue.commit((state) =>
    updateTransaction(
      state,
      'tx-1',
      { ...TX_INPUT_BASE, amountMinor, note },
      context.nowIso(),
    ),
  );
  assert.equal(result.ok, true);
  const ops = result.state.syncQueue.filter((op) => op.ownerUid === UID);
  return ops[ops.length - 1];
}

async function localDeleteTransaction(context: TestSyncContext): Promise<SyncOperation> {
  const result = await context.queue.commit((state) =>
    deleteTransaction(state, 'tx-1', context.nowIso()),
  );
  assert.equal(result.ok, true);
  const ops = result.state.syncQueue.filter((op) => op.ownerUid === UID);
  return ops[ops.length - 1];
}

test('S4 edit/edit transaksi: konflik menyimpan kedua versi, tidak overwrite; pilih lokal menimpa server setelah keputusan', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const { transport, engine } = await setupSyncedTransaction(context);
    transport.injectRemoteUpdate(UID, 'transactions', 'tx-1', {
      amountMinor: 75_000,
      note: 'Remote edit',
    });
    const localOp = await localEditTransaction(context, 90_000, 'Local edit');
    assert.equal(localOp.baseVersion, 1);

    const conflictRun = await engine.run();
    assert.equal(conflictRun.ok, true);
    assert.equal(conflictRun.conflicts, 1);

    const op = context.queue.getRaw().syncQueue.find((item) => item.operationId === localOp.operationId);
    assert.ok(op);
    assert.equal(op.state, 'conflict');
    assert.equal(op.conflict?.kind, 'edit/edit');
    assert.equal((op.conflict?.local as { amountMinor: number }).amountMinor, 90_000);
    assert.equal((op.conflict?.remote as { amountMinor: number }).amountMinor, 75_000);
    assert.equal(op.conflict?.remoteVersion, 2);
    assert.equal(typeof op.conflict?.remoteUpdatedAt, 'string');

    // Lokal tetap memakai versi lokal; server tetap memakai versi remote (tidak ada overwrite diam-diam).
    assert.equal(context.queue.getRaw().transactions[0].amountMinor, 90_000);
    assert.equal(
      transport.getState().owners[UID].collections.transactions['tx-1'].amountMinor,
      75_000,
    );
    assert.equal(
      transport.getState().owners[UID].collections.transactions['tx-1'].version,
      2,
    );

    // Pengguna memilih versi lokal.
    const resolved = resolveSyncConflict(
      context.queue.getRaw(),
      UID,
      localOp.operationId,
      'local',
      NOW,
    );
    assert.equal(resolved.ok, true);
    const afterResolve = resolved.state.syncQueue.find(
      (item) => item.operationId === localOp.operationId,
    );
    assert.equal(afterResolve?.state, 'pending');
    assert.equal(afterResolve?.baseVersion, 2);
    assert.equal(afterResolve?.conflict, undefined);

    const saved = await context.queue.applyState(() => resolved.state);
    assert.equal(saved.ok, true);
    const finalRun = await engine.run();
    assert.equal(finalRun.ok, true);
    assert.equal(finalRun.ackedOperations, 1);
    assert.equal(
      transport.getState().owners[UID].collections.transactions['tx-1'].amountMinor,
      90_000,
    );
    assert.equal(
      transport.getState().owners[UID].collections.transactions['tx-1'].version,
      3,
    );
    const finalOp = context.queue
      .getRaw()
      .syncQueue.find((item) => item.operationId === localOp.operationId);
    assert.equal(finalOp?.state, 'synced');
    assert.equal(context.queue.getRaw().transactions[0].version, 3);
    assert.equal(context.queue.getRaw().transactions[0].amountMinor, 90_000);
  } finally {
    context.close();
  }
});

test('S4 edit/edit transaksi: pilih server mengganti lokal dengan remote tanpa push ulang', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const { transport, engine } = await setupSyncedTransaction(context);
    transport.injectRemoteUpdate(UID, 'transactions', 'tx-1', {
      amountMinor: 75_000,
      note: 'Remote edit',
    });
    const localOp = await localEditTransaction(context, 90_000, 'Local edit');
    await engine.run();

    const resolved = resolveSyncConflict(
      context.queue.getRaw(),
      UID,
      localOp.operationId,
      'server',
      NOW,
    );
    assert.equal(resolved.ok, true);
    await context.queue.applyState(() => resolved.state);

    const tx = context.queue.getRaw().transactions[0];
    assert.equal(tx.amountMinor, 75_000);
    assert.equal(tx.note, 'Remote edit');
    assert.equal(tx.version, 2);
    const op = context.queue
      .getRaw()
      .syncQueue.find((item) => item.operationId === localOp.operationId);
    assert.equal(op?.state, 'synced');

    const run = await engine.run();
    assert.equal(run.ok, true);
    assert.equal(run.pushedOperations, 0);
    assert.equal(
      transport.getState().owners[UID].collections.transactions['tx-1'].amountMinor,
      75_000,
    );
  } finally {
    context.close();
  }
});

test('S5 delete/edit: hapus lokal vs edit remote menjadi konflik delete/edit; pilih server memulihkan versi remote', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const { transport, engine } = await setupSyncedTransaction(context);
    transport.injectRemoteUpdate(UID, 'transactions', 'tx-1', {
      amountMinor: 60_000,
      note: 'Remote edit',
    });
    const deleteOp = await localDeleteTransaction(context);
    assert.equal(deleteOp.operationKind, 'delete');
    assert.equal(deleteOp.baseVersion, 1);

    const conflictRun = await engine.run();
    assert.equal(conflictRun.conflicts, 1);
    const op = context.queue.getRaw().syncQueue.find((item) => item.operationId === deleteOp.operationId);
    assert.equal(op?.state, 'conflict');
    assert.equal(op?.conflict?.kind, 'delete/edit');
    assert.equal((op?.conflict?.remote as { amountMinor: number }).amountMinor, 60_000);
    assert.equal(context.queue.getRaw().transactions[0].deletedAt !== undefined, true);
    assert.equal(
      transport.getState().owners[UID].collections.transactions['tx-1'].deletedAt,
      undefined,
    );

    // Pilih versi server: data remote kembali aktif, bukan tetap terhapus.
    const resolved = resolveSyncConflict(
      context.queue.getRaw(),
      UID,
      deleteOp.operationId,
      'server',
      NOW,
    );
    assert.equal(resolved.ok, true);
    await context.queue.applyState(() => resolved.state);
    const tx = context.queue.getRaw().transactions[0];
    assert.equal(tx.deletedAt, undefined);
    assert.equal(tx.amountMinor, 60_000);
    assert.equal(tx.version, 2);
  } finally {
    context.close();
  }
});

test('S5 delete/edit: pilih lokal menghapus server setelah konfirmasi pengguna', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const { transport, engine } = await setupSyncedTransaction(context);
    transport.injectRemoteUpdate(UID, 'transactions', 'tx-1', {
      amountMinor: 60_000,
      note: 'Remote edit',
    });
    const deleteOp = await localDeleteTransaction(context);
    await engine.run();

    const resolved = resolveSyncConflict(
      context.queue.getRaw(),
      UID,
      deleteOp.operationId,
      'local',
      NOW,
    );
    assert.equal(resolved.ok, true);
    await context.queue.applyState(() => resolved.state);
    const finalRun = await engine.run();
    assert.equal(finalRun.ackedOperations, 1);
    const serverRow = transport.getState().owners[UID].collections.transactions['tx-1'];
    assert.equal(typeof serverRow.deletedAt, 'string');
    assert.equal(serverRow.version, 3);
  } finally {
    context.close();
  }
});

test('edit/delete: edit lokal vs tombstone remote menjadi konflik edit/delete; pilih server menerapkan tombstone', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const { transport, engine } = await setupSyncedTransaction(context);
    transport.injectRemoteUpdate(UID, 'transactions', 'tx-1', {
      deletedAt: '2026-12-29T01:30:00.000Z',
    });
    const localOp = await localEditTransaction(context, 80_000, 'Local edit');
    assert.equal(localOp.operationKind, 'update');

    const conflictRun = await engine.run();
    assert.equal(conflictRun.conflicts, 1);
    const op = context.queue.getRaw().syncQueue.find((item) => item.operationId === localOp.operationId);
    assert.equal(op?.state, 'conflict');
    assert.equal(op?.conflict?.kind, 'edit/delete');
    // Versi lokal stay aktif sementara, remote tombstone tetap di server.
    assert.equal(context.queue.getRaw().transactions[0].deletedAt, undefined);
    assert.equal(
      transport.getState().owners[UID].collections.transactions['tx-1'].deletedAt,
      '2026-12-29T01:30:00.000Z',
    );

    const resolved = resolveSyncConflict(
      context.queue.getRaw(),
      UID,
      localOp.operationId,
      'server',
      NOW,
    );
    assert.equal(resolved.ok, true);
    await context.queue.applyState(() => resolved.state);
    const tx = context.queue.getRaw().transactions[0];
    assert.equal(tx.deletedAt, '2026-12-29T01:30:00.000Z');
    assert.equal(tx.version, 2);
  } finally {
    context.close();
  }
});

test('edit/delete: pilih lokal menghidupkan kembali entitas dengan versi lokal setelah keputusan pengguna', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const { transport, engine } = await setupSyncedTransaction(context);
    transport.injectRemoteUpdate(UID, 'transactions', 'tx-1', {
      deletedAt: '2026-12-29T01:30:00.000Z',
    });
    const localOp = await localEditTransaction(context, 80_000, 'Local edit');
    await engine.run();

    const resolved = resolveSyncConflict(
      context.queue.getRaw(),
      UID,
      localOp.operationId,
      'local',
      NOW,
    );
    assert.equal(resolved.ok, true);
    await context.queue.applyState(() => resolved.state);
    const finalRun = await engine.run();
    assert.equal(finalRun.ackedOperations, 1);
    const serverRow = transport.getState().owners[UID].collections.transactions['tx-1'];
    assert.equal(serverRow.deletedAt, undefined);
    assert.equal(serverRow.amountMinor, 80_000);
    assert.equal(serverRow.version, 3);
    assert.equal(context.queue.getRaw().transactions[0].deletedAt, undefined);
  } finally {
    context.close();
  }
});

test('S11: pull tidak menimpa entitas dengan operasi lokal pending; selisih versi disimpan sebagai konflik', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const transport = createFakeSyncTransport();
    const engine = createSyncEngine({
      transport,
      state: context.stateAccess,
      getSession: () => ({ ...context.session }),
    });
    await context.addTask('task-1', 'Judul lokal');
    transport.injectRemoteUpdate(UID, 'tasks', 'task-1', {
      title: 'Judul remote',
      dueAt: '2026-12-30T10:00:00.000Z',
      priority: 'sedang',
      status: 'belum',
    });

    const run = await engine.run();
    assert.equal(run.pulledEntities, 1);
    assert.equal(run.conflicts, 1);
    assert.equal(run.pushedOperations, 0);

    const localTask = context.queue.getRaw().tasks.find((task) => task.id === 'task-1');
    assert.equal(localTask?.title, 'Judul lokal');
    const op = context.queue.getRaw().syncQueue.find((item) => item.entityType === 'task');
    assert.equal(op?.state, 'conflict');
    assert.equal(op?.conflict?.kind, 'edit/edit');
    assert.equal((op?.conflict?.local as { title: string }).title, 'Judul lokal');
    assert.equal((op?.conflict?.remote as { title: string }).title, 'Judul remote');
    assert.equal(
      transport.getState().owners[UID].collections.tasks['task-1'].title,
      'Judul remote',
    );
  } finally {
    context.close();
  }
});

test('PullResult.conflicts: konflik dari server menandai operasi lokal tanpa menimpa entitas lokal', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const transport = createFakeSyncTransport();
    const engine = createSyncEngine({
      transport,
      state: context.stateAccess,
      getSession: () => ({ ...context.session }),
    });
    const opId = await context.addTask('task-1', 'Judul lokal');
    assert.ok(opId);
    transport.queuePullConflict(UID, {
      operationId: opId,
      entityType: 'task',
      entityId: 'task-1',
      kind: 'edit/edit',
      local: { id: 'task-1', title: 'Judul lokal' },
      remote: { id: 'task-1', title: 'Judul remote' },
      remoteVersion: 3,
      remoteUpdatedAt: NOW,
    });
    const run = await engine.run();
    assert.equal(run.conflicts, 1);
    assert.equal(run.pushedOperations, 0);
    assert.equal(context.queue.getRaw().tasks[0].title, 'Judul lokal');
    const op = context.queue.getRaw().syncQueue[0];
    assert.equal(op.state, 'conflict');
    assert.equal(op.conflict?.remoteVersion, 3);
    assert.equal((op.conflict?.remote as { title: string }).title, 'Judul remote');
  } finally {
    context.close();
  }
});

test('Konflik non-keuangan (tugas) juga manual: tidak ada overwrite otomatis', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const transport = createFakeSyncTransport();
    const engine = createSyncEngine({
      transport,
      state: context.stateAccess,
      getSession: () => ({ ...context.session }),
    });
    await context.addTask('task-1', 'Judul awal');
    assert.equal((await engine.run()).ok, true);
    transport.injectRemoteUpdate(UID, 'tasks', 'task-1', { title: 'Remote edit' });
    const result = await context.queue.commit((state) =>
      updateTask(
        state,
        'task-1',
        {
          title: 'Local edit',
          dueAt: '2026-12-30T10:00:00.000Z',
          priority: 'sedang',
        },
        context.nowIso(),
      ),
    );
    assert.equal(result.ok, true);
    const run = await engine.run();
    assert.equal(run.conflicts, 1);
    assert.equal(context.queue.getRaw().tasks[0].title, 'Local edit');
    assert.equal(
      context.queue.getRaw().syncQueue.find((op) => op.state === 'conflict')?.conflict?.kind,
      'edit/edit',
    );
  } finally {
    context.close();
  }
});

test('resolveSyncConflict menolak operasi tidak dikenal atau tanpa snapshot remote', async () => {
  const context = await createTestSyncContext(UID, { initialState: stateWithOpening(UID) });
  try {
    const raw = context.queue.getRaw();
    const missing = resolveSyncConflict(raw, UID, 'op-tidak-ada', 'local', NOW);
    assert.equal(missing.ok, false);
    assert.match(missing.error ?? '', /tidak ditemukan/);

    const conflictOp: SyncOperation = {
      operationId: 'op-conflict',
      ownerUid: UID,
      entityType: 'task',
      entityId: 'task-1',
      operationKind: 'update',
      payload: { id: 'task-1' },
      localSequence: 1,
      state: 'conflict',
      retryCount: 0,
      conflict: {
        operationId: 'op-conflict',
        entityType: 'task',
        entityId: 'task-1',
        kind: 'edit/edit',
        local: { id: 'task-1' },
        remote: null,
      },
    };
    const stateWithConflict: AppState = { ...raw, syncQueue: [conflictOp] };
    const noRemote = resolveSyncConflict(
      stateWithConflict,
      UID,
      'op-conflict',
      'server',
      NOW,
    );
    assert.equal(noRemote.ok, false);
    assert.match(noRemote.error ?? '', /Versi server tidak tersedia/);
  } finally {
    context.close();
  }
});
