import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSyncEngine,
  type SyncCursorStore,
} from '../../src/application/syncEngine';
import type { PullResult, SyncTransport } from '../../src/application/ports';
import { scopeState } from '../../src/core/access';
import {
  emptyState,
  type AppState,
  type SyncOperation,
} from '../../src/core/types';
import {
  createFakeSyncTransport,
  type FakeSyncServerState,
} from '../src/platform/fakeSyncTransport';
import {
  createMemoryStateAccess,
  createTestSyncContext,
} from './helpers/syncTestHarness';
import { makeAccountState } from './helpers/storageFixtures';

const UID = 'uid-a';
const UID_B = 'uid-b';
const NOW = '2026-12-29T01:00:00.000Z';

function makeOp(overrides: Partial<SyncOperation> = {}): SyncOperation {
  return {
    operationId: 'op-1',
    ownerUid: UID,
    entityType: 'task',
    entityId: 'task-1',
    operationKind: 'create',
    payload: { id: 'task-1', ownerUid: UID, title: 'Tugas satu' },
    localSequence: 1,
    state: 'pending',
    retryCount: 0,
    baseVersion: 0,
    ...overrides,
  };
}

function stateWithOpening(uid = UID): AppState {
  const state = makeAccountState(uid);
  state.walletSetupsByOwner[uid] = { openingCash: 1_000_000, openingCashless: 1_000_000 };
  return state;
}

function memoryCursorStore(): SyncCursorStore {
  const cursors = new Map<string, { cursor: string | null; lastSyncAt?: string }>();
  const states = new Map<string, 'not_started' | 'in_progress' | 'complete' | 'failed'>();
  return {
    async read(ownerUid) {
      return cursors.get(ownerUid) ?? null;
    },
    async write(ownerUid, cursor, serverTime) {
      cursors.set(ownerUid, { cursor: cursor.cursor, lastSyncAt: cursor.lastSyncAt ?? serverTime });
    },
    async getInitialDownloadState(ownerUid) {
      return states.get(ownerUid) ?? 'not_started';
    },
    async setInitialDownloadState(ownerUid, state) {
      states.set(ownerUid, state);
    },
  };
}

test('fake transport: push mengembalikan ack lengkap dan idempoten per operationId', async () => {
  const transport = createFakeSyncTransport();
  const op = makeOp();
  const first = await transport.push(UID, [op], 'device-1');
  assert.equal(first.length, 1);
  assert.equal(first[0].operationId, 'op-1');
  assert.equal(first[0].accepted, true);
  assert.equal(first[0].serverVersion, 1);
  assert.equal(typeof first[0].ackedAt, 'string');

  const second = await transport.push(UID, [op], 'device-1');
  assert.deepEqual(second, first);

  const summary = transport.summary(UID);
  assert.equal(summary.operations, 1);
  assert.equal(summary.entities, 1);
  assert.equal(summary.collections.tasks, 1);
  const stored = transport.getState().owners[UID].collections.tasks['task-1'];
  assert.equal(stored.version, 1);
  assert.equal(stored.title, 'Tugas satu');
  assert.equal(stored.serverUpdatedAt, first[0].ackedAt);
});

test('fake transport: data per owner terisolasi, pull hanya mengembalikan owner yang diminta', async () => {
  const transport = createFakeSyncTransport();
  await transport.push(UID, [makeOp()]);
  await transport.push(UID_B, [
    makeOp({
      operationId: 'op-b',
      ownerUid: UID_B,
      entityId: 'task-b',
      payload: { id: 'task-b', ownerUid: UID_B, title: 'Tugas B' },
    }),
  ]);
  const pullA = await transport.pull(UID, null);
  assert.deepEqual(pullA.entities.tasks?.map((row) => (row as { id: string }).id), ['task-1']);
  const pullB = await transport.pull(UID_B, null);
  assert.deepEqual(pullB.entities.tasks?.map((row) => (row as { id: string }).id), ['task-b']);
  assert.equal(transport.summary(UID).operations, 1);
  assert.equal(transport.summary(UID_B).operations, 1);
});

test('fake transport: pull paginasi dengan cursor opaque dan hasMore', async () => {
  const transport = createFakeSyncTransport({ pullPageSize: 2 });
  const ops: SyncOperation[] = [];
  for (let index = 1; index <= 5; index += 1) {
    ops.push(
      makeOp({
        operationId: `op-${index}`,
        entityId: `task-${index}`,
        localSequence: index,
        payload: { id: `task-${index}`, ownerUid: UID, title: `Tugas ${index}` },
      }),
    );
  }
  await transport.push(UID, ops);

  const collected: string[] = [];
  let cursor: { cursor: string | null } | null = null;
  const pageSizes: number[] = [];
  const hasMoreFlags: boolean[] = [];
  for (let page = 0; page < 3; page += 1) {
    const result = await transport.pull(UID, cursor);
    const ids = (result.entities.tasks ?? []).map((row) => (row as { id: string }).id);
    pageSizes.push(ids.length);
    hasMoreFlags.push(result.hasMore);
    collected.push(...ids);
    cursor = { cursor: result.cursor };
  }
  assert.deepEqual(pageSizes, [2, 2, 1]);
  assert.deepEqual(hasMoreFlags, [true, true, false]);
  assert.deepEqual(collected.sort(), ['task-1', 'task-2', 'task-3', 'task-4', 'task-5']);
  assert.equal(new Set(collected).size, 5);
  const afterLast = await transport.pull(UID, cursor);
  assert.deepEqual(afterLast.entities, {});
  assert.equal(afterLast.hasMore, false);
});

test('fake transport: tombstone delete ikut di pull dan version baru naik', async () => {
  const transport = createFakeSyncTransport();
  const create = makeOp({ payload: { id: 'task-1', ownerUid: UID, title: 'Akan dihapus' } });
  const createAck = await transport.push(UID, [create]);
  const deleteOp = makeOp({
    operationId: 'op-delete',
    operationKind: 'delete',
    localSequence: 2,
    baseVersion: createAck[0].serverVersion,
    payload: { id: 'task-1', ownerUid: UID, deletedAt: '2026-12-29T00:00:00.000Z' },
  });
  const deleteAck = await transport.push(UID, [deleteOp]);
  assert.equal(deleteAck[0].accepted, true);
  assert.equal(deleteAck[0].serverVersion, 2);

  const pull = await transport.pull(UID, null);
  const row = pull.entities.tasks?.[0] as Record<string, unknown>;
  assert.equal(row.id, 'task-1');
  assert.equal(row.deletedAt, '2026-12-29T00:00:00.000Z');
  assert.equal(row.version, 2);
});

test('fake transport: pull mengembalikan conflicts antrean lalu megosongkannya', async () => {
  const transport = createFakeSyncTransport();
  await transport.push(UID, [makeOp()]);
  transport.queuePullConflict(UID, {
    operationId: 'op-1',
    entityType: 'task',
    entityId: 'task-1',
    kind: 'edit/edit',
    local: { id: 'task-1', title: 'Lokal' },
    remote: { id: 'task-1', title: 'Remote' },
    remoteVersion: 2,
  });
  const first = await transport.pull(UID, null);
  assert.equal(first.conflicts.length, 1);
  assert.equal(first.conflicts[0].kind, 'edit/edit');
  const second = await transport.pull(UID, first.cursor);
  assert.deepEqual(second.conflicts, []);
});

test('fake transport: ack() mengembalikan receipt tersimpan dan mengabaikan id tak dikenal', async () => {
  const transport = createFakeSyncTransport();
  await transport.push(UID, [makeOp()]);
  const receipts = await transport.ack(UID, ['op-1', 'op-tidak-ada']);
  assert.equal(receipts.length, 1);
  assert.equal(receipts[0].operationId, 'op-1');
  assert.equal(receipts[0].accepted, true);
});

test('fake transport: offline dan error sementara/permanen dikontrol untuk test', async () => {
  const transport = createFakeSyncTransport();
  transport.setOffline(true);
  await assert.rejects(
    () => transport.push(UID, [makeOp()]),
    (error: { code?: string }) => error.code === 'unavailable',
  );
  await assert.rejects(
    () => transport.pull(UID, null),
    (error: { code?: string }) => error.code === 'unavailable',
  );
  transport.setOffline(false);

  transport.failNext('permission-denied');
  await assert.rejects(
    () => transport.push(UID, [makeOp()]),
    (error: { code?: string }) => error.code === 'permission-denied',
  );
  const ok = await transport.push(UID, [makeOp()]);
  assert.equal(ok[0].accepted, true);

  transport.failNext('unavailable', 2);
  await assert.rejects(() => transport.push(UID, [makeOp()]), { code: 'unavailable' });
  await assert.rejects(() => transport.pull(UID, null), { code: 'unavailable' });
  const pull = await transport.pull(UID, null);
  assert.equal(pull.hasMore, false);
});

test('fake transport: deviceId tidak pernah disimpan di state server', async () => {
  const transport = createFakeSyncTransport();
  const op = makeOp({ deviceId: 'device-rahasia-123' });
  await transport.push(UID, [op], 'device-rahasia-123');
  const exported = JSON.stringify(transport.exportState());
  assert.equal(exported.includes('device-rahasia-123'), false);
  assert.equal(exported.includes('deviceId'), false);
});

test('S1: dua perangkat (akun sama) offline saling push/pull tanpa duplikat', async () => {
  const contextA = await createTestSyncContext(UID, {
    initialState: stateWithOpening(UID),
    operationPrefix: 'op-a',
  });
  const contextB = await createTestSyncContext(UID, {
    initialState: stateWithOpening(UID),
    operationPrefix: 'op-b',
  });
  try {
    const server = createFakeSyncTransport();
    const engineA = createSyncEngine({
      transport: server,
      state: contextA.stateAccess,
      getSession: () => ({ ...contextA.session }),
    });
    const engineB = createSyncEngine({
      transport: server,
      state: contextB.stateAccess,
      getSession: () => ({ ...contextB.session }),
    });

    // Perangkat A offline membuat tugas, perangkat B offline membuat transaksi.
    await contextA.addTask('task-a', 'Tugas perangkat A');
    await contextB.addCategory('cat-b', 'Makan B');
    await contextB.addTransaction('tx-b', 'cat-b', 50_000);

    const runA1 = await engineA.run();
    assert.equal(runA1.ok, true);
    const runB1 = await engineB.run();
    assert.equal(runB1.ok, true);
    const runA2 = await engineA.run();
    assert.equal(runA2.ok, true);

    const rawA = contextA.queue.getRaw();
    const rawB = contextB.queue.getRaw();
    for (const raw of [rawA, rawB]) {
      assert.equal(raw.tasks.filter((row) => row.id === 'task-a').length, 1);
      assert.equal(raw.categories.filter((row) => row.id === 'cat-b').length, 1);
      assert.equal(raw.transactions.filter((row) => row.id === 'tx-b').length, 1);
      assert.equal(raw.tasks.length, 1);
      assert.equal(raw.transactions.length, 1);
      assert.deepEqual(scopeState(raw, UID).tasks.map((row) => row.id), ['task-a']);
      assert.deepEqual(scopeState(raw, UID).transactions.map((row) => row.id), ['tx-b']);
      assert.equal(scopeState(raw, UID).syncQueue.filter((op) => op.state !== 'synced').length, 0);
    }
    assert.equal(server.summary(UID).entities, 3);
  } finally {
    contextA.close();
    contextB.close();
  }
});

test('S10: engine mengulang pull sampai hasMore false sebelum menandai unduhan awal selesai', async () => {
  const transport = createFakeSyncTransport({ pullPageSize: 2 });
  const ops: SyncOperation[] = [];
  for (let index = 1; index <= 5; index += 1) {
    ops.push(
      makeOp({
        operationId: `op-${index}`,
        entityId: `task-${index}`,
        localSequence: index,
        payload: { id: `task-${index}`, ownerUid: UID, title: `Remote ${index}` },
      }),
    );
  }
  await transport.push(UID, ops);

  const initial: AppState = { ...structuredClone(emptyState), currentUserId: UID };
  const access = createMemoryStateAccess(initial);
  const cursorStore = memoryCursorStore();
  const engine = createSyncEngine({
    transport,
    state: access,
    getSession: () => ({ uid: UID, generation: 1 }),
    cursorStore,
  });
  const result = await engine.run();
  assert.equal(result.ok, true);
  assert.equal(result.pulledPages, 3);
  assert.equal(result.pulledEntities, 5);
  assert.equal(result.initialDownloadComplete, true);
  assert.equal(access.getState().tasks.length, 5);
  assert.equal(await cursorStore.getInitialDownloadState(UID), 'complete');
});

test('fake transport: conflict push tidak mengubah versi remote dan mengembalikan kedua versi', async () => {
  const transport = createFakeSyncTransport();
  const created = await transport.push(UID, [
    makeOp({ payload: { id: 'task-1', ownerUid: UID, title: 'Awal' } }),
  ]);
  transport.injectRemoteUpdate(UID, 'tasks', 'task-1', { title: 'Remote edit' });
  const conflictAck = await transport.push(UID, [
    makeOp({
      operationId: 'op-2',
      operationKind: 'update',
      localSequence: 2,
      baseVersion: created[0].serverVersion,
      payload: { id: 'task-1', ownerUid: UID, title: 'Local edit' },
    }),
  ]);
  assert.equal(conflictAck[0].accepted, false);
  assert.equal(conflictAck[0].error, 'conflict');
  assert.equal(conflictAck[0].conflict?.kind, 'edit/edit');
  assert.equal((conflictAck[0].conflict?.local as { title: string }).title, 'Local edit');
  assert.equal((conflictAck[0].conflict?.remote as { title: string }).title, 'Remote edit');
  assert.equal(conflictAck[0].conflict?.remoteVersion, 2);
  assert.equal(
    transport.getState().owners[UID].collections.tasks['task-1'].title,
    'Remote edit',
  );
});

test('S3: respons hilang setelah server menerima operasi -> retry dengan operationId sama, tanpa duplikat', async () => {
  const server = createFakeSyncTransport();
  let loseResponseOnce = true;
  const transport: SyncTransport = {
    async push(ownerUid, operations, deviceId) {
      const acks = await server.push(ownerUid, operations, deviceId);
      if (loseResponseOnce) {
        loseResponseOnce = false;
        throw Object.assign(new Error('Respons server hilang'), { code: 'unavailable' });
      }
      return acks;
    },
    pull: (ownerUid, cursor) => server.pull(ownerUid, cursor),
  };
  const initial: AppState = {
    ...makeAccountState(UID),
    syncQueue: [makeOp({ payload: { id: 'task-1', ownerUid: UID, title: 'Sekali kirim' } })],
  };
  const access = createMemoryStateAccess(initial);
  const waits: number[] = [];
  const engine = createSyncEngine({
    transport,
    state: access,
    getSession: () => ({ uid: UID, generation: 1 }),
    wait: async (ms) => {
      waits.push(ms);
    },
  });
  const result = await engine.run();
  const op = access.getState().syncQueue[0];
  assert.equal(op.operationId, 'op-1');
  assert.equal(op.state, 'synced');
  assert.equal(op.serverVersion, 1);
  assert.equal(result.ackedOperations, 1);
  assert.deepEqual(waits, [2000]);
  assert.equal(server.summary(UID).operations, 1);
  assert.equal(server.summary(UID).entities, 1);
  assert.equal(server.summary(UID).collections.tasks, 1);
  assert.equal(
    (server.getState().owners[UID].collections.tasks['task-1'] as { title: string }).title,
    'Sekali kirim',
  );
});
