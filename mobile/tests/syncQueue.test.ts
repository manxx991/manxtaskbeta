import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CommitQueue } from '../../src/application/commitQueue';
import {
  createSyncEngine,
  nextBackoffMs,
  pruneSyncedOperations,
  retryFailedOperations,
  type SyncCursorStore,
} from '../../src/application/syncEngine';
import type { PullResult, SyncAck, SyncTransport } from '../../src/application/ports';
import { conflictCount, failedCount, pendingCount, planCommit, unsyncedCount } from '../../src/core/commit';
import { createTask, deleteTask } from '../../src/core/commands/taskCommands';
import { migrateState } from '../../src/core/migrate';
import { emptyState, type AppState, type SyncOperation } from '../../src/core/types';
import { createFakeSyncTransport } from '../src/platform/fakeSyncTransport';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import {
  createMemoryStateAccess,
  createTestSyncContext,
} from './helpers/syncTestHarness';
import { makeAccountState } from './helpers/storageFixtures';

const UID = 'uid-a';
const UID_B = 'uid-b';
const NOW = '2026-12-29T01:00:00.000Z';

function emptyPull(serverTime = NOW): PullResult {
  return {
    entities: {},
    cursor: null,
    hasMore: false,
    conflicts: [],
    serverTime,
  };
}

function makeOperation(overrides: Partial<SyncOperation> = {}): SyncOperation {
  return {
    operationId: 'op-1',
    ownerUid: UID,
    entityType: 'task',
    entityId: 'task-1',
    operationKind: 'create',
    payload: { id: 'task-1' },
    localSequence: 1,
    state: 'pending',
    retryCount: 0,
    baseVersion: 0,
    ...overrides,
  };
}

function stateWithQueue(ops: SyncOperation[]): AppState {
  const base = makeAccountState(UID);
  return { ...base, syncQueue: ops };
}

function memoryCursorStore(): SyncCursorStore & { lastSyncAt?: string } {
  const cursors = new Map<string, { cursor: string | null; lastSyncAt?: string }>();
  const states = new Map<string, 'not_started' | 'in_progress' | 'complete' | 'failed'>();
  const store = {
    lastSyncAt: undefined as string | undefined,
    async read(ownerUid: string) {
      return cursors.get(ownerUid) ?? null;
    },
    async write(ownerUid: string, cursor: { cursor: string | null; lastSyncAt?: string }, serverTime: string) {
      const value = { cursor: cursor.cursor, lastSyncAt: cursor.lastSyncAt ?? serverTime };
      cursors.set(ownerUid, value);
      store.lastSyncAt = value.lastSyncAt;
    },
    async getInitialDownloadState(ownerUid: string) {
      return states.get(ownerUid) ?? 'not_started';
    },
    async setInitialDownloadState(ownerUid: string, state: 'not_started' | 'in_progress' | 'complete' | 'failed') {
      states.set(ownerUid, state);
    },
  };
  return store;
}

test('migrateState: operasi lama tanpa field baru mendapat baseVersion 0 dan AppState.version tetap 2', () => {
  const raw = stateWithQueue([
    {
      operationId: 'legacy-op',
      ownerUid: UID,
      entityType: 'task',
      entityId: 'task-1',
      operationKind: 'create',
      payload: { id: 'task-1' },
      localSequence: 1,
      state: 'pending',
      retryCount: 0,
    },
  ]);
  const migrated = migrateState(raw);
  assert.equal(migrated.corrupt, false);
  assert.equal(migrated.state.version, 2);
  const op = migrated.state.syncQueue[0];
  assert.equal(op.operationId, 'legacy-op');
  assert.equal(op.baseVersion, 0);
  assert.equal(op.state, 'pending');
  assert.equal(op.deviceId, undefined);
  assert.equal(op.createdAt, undefined);
  assert.equal(op.serverVersion, undefined);
  assert.equal(op.ackedAt, undefined);
  assert.equal(op.conflict, undefined);
});

test('migrateState: field SyncOperation baru yang valid dipertahankan dan round-trip idempoten', () => {
  const conflict = {
    operationId: 'op-1',
    entityType: 'task',
    entityId: 'task-1',
    kind: 'edit/edit' as const,
    local: { id: 'task-1', title: 'Lokal' },
    remote: { id: 'task-1', title: 'Remote' },
    remoteVersion: 4,
    remoteUpdatedAt: '2026-12-28T09:00:00.000Z',
  };
  const raw = stateWithQueue([
    makeOperation({
      state: 'conflict',
      baseVersion: 3,
      deviceId: 'device-1',
      createdAt: '2026-12-28T08:00:00.000Z',
      lastAttemptAt: '2026-12-28T08:30:00.000Z',
      serverVersion: 4,
      ackedAt: '2026-12-28T08:31:00.000Z',
      lastError: 'Konflik',
      conflict,
    }),
  ]);
  const migrated = migrateState(raw);
  assert.equal(migrated.corrupt, false);
  const op = migrated.state.syncQueue[0];
  assert.equal(op.state, 'conflict');
  assert.equal(op.baseVersion, 3);
  assert.equal(op.deviceId, 'device-1');
  assert.equal(op.createdAt, '2026-12-28T08:00:00.000Z');
  assert.equal(op.lastAttemptAt, '2026-12-28T08:30:00.000Z');
  assert.equal(op.serverVersion, 4);
  assert.equal(op.ackedAt, '2026-12-28T08:31:00.000Z');
  assert.deepEqual(op.conflict, conflict);

  const second = migrateState(migrated.state);
  assert.equal(second.changed, false);
  assert.deepEqual(second.state, migrated.state);
});

test('migrateState: in_flight dipulihkan ke pending, state tak dikenal -> pending, state lain dipertahankan', () => {
  const raw = stateWithQueue([
    makeOperation({ operationId: 'op-inflight', state: 'in_flight', localSequence: 1 }),
    makeOperation({ operationId: 'op-aneh', state: 'aneh' as never, localSequence: 2 }),
    makeOperation({ operationId: 'op-failed', state: 'failed', localSequence: 3 }),
    makeOperation({ operationId: 'op-synced', state: 'synced', localSequence: 4 }),
  ]);
  const migrated = migrateState(raw);
  assert.deepEqual(
    migrated.state.syncQueue.map((op) => [op.operationId, op.state]),
    [
      ['op-inflight', 'pending'],
      ['op-aneh', 'pending'],
      ['op-failed', 'failed'],
      ['op-synced', 'synced'],
    ],
  );
});

test('migrateState: nilai field baru tidak valid dibersihkan/dinormalkan', () => {
  const raw = stateWithQueue([
    makeOperation({
      baseVersion: -2,
      deviceId: '   ',
      createdAt: 'bukan-tanggal',
      lastAttemptAt: '2026-12-28',
      serverVersion: 1.5,
      ackedAt: 123 as never,
      conflict: {
        operationId: 'op-1',
        entityType: 'task',
        entityId: 'task-1',
        kind: 'edit/edit',
        local: null,
        remote: null,
      },
    }),
  ]);
  const migrated = migrateState(raw);
  const op = migrated.state.syncQueue[0];
  assert.equal(op.baseVersion, 0);
  assert.equal(op.deviceId, undefined);
  assert.equal(op.createdAt, undefined);
  assert.equal(op.lastAttemptAt, undefined);
  assert.equal(op.serverVersion, undefined);
  assert.equal(op.ackedAt, undefined);
  assert.equal(op.conflict, undefined);
});

test('migrateState: state conflict dengan conflict tidak valid tetap menjadi conflict dengan snapshot aman', () => {
  const raw = stateWithQueue([
    makeOperation({
      state: 'conflict',
      conflict: {
        operationId: 'op-1',
        entityType: 'task',
        entityId: 'task-1',
        kind: 'tidak-dikenal' as never,
        local: null,
        remote: null,
      },
    }),
  ]);
  const migrated = migrateState(raw);
  const op = migrated.state.syncQueue[0];
  assert.equal(op.state, 'conflict');
  assert.equal(op.conflict?.kind, 'edit/edit');
  assert.equal(op.conflict?.operationId, 'op-1');
  assert.deepEqual(op.conflict?.local, op.payload);
  assert.equal(op.conflict?.remote, null);
});

test('planCommit: operasi baru mengisi baseVersion, createdAt, deviceId; create=0 dan update/delete memakai version entitas', () => {
  const base = makeAccountState(UID);
  base.tasks = [
    {
      id: 'task-1',
      ownerUid: UID,
      title: 'Awal',
      dueAt: '2026-12-30T10:00:00.000Z',
      priority: 'sedang',
      status: 'belum',
      createdAt: NOW,
      updatedAt: NOW,
      version: 3,
    },
  ];
  let id = 0;
  const nextId = () => `op-${++id}`;

  const update = planCommit(
    base,
    (state) => ({
      ...state,
      tasks: [{ ...state.tasks[0], title: 'Diubah' }],
    }),
    { uid: UID, now: () => NOW, nextId, deviceId: 'device-1' },
  );
  assert.equal(update.ok, true);
  assert.equal(update.state.syncQueue.length, 1);
  const updateOp = update.state.syncQueue[0];
  assert.equal(updateOp.operationKind, 'update');
  assert.equal(updateOp.baseVersion, 3);
  assert.equal(updateOp.createdAt, NOW);
  assert.equal(updateOp.deviceId, 'device-1');
  assert.equal(update.state.version, 2);

  const remove = planCommit(
    update.state,
    (state) => ({
      ...state,
      tasks: [{ ...state.tasks[0], deletedAt: NOW }],
    }),
    { uid: UID, now: () => NOW, nextId, deviceId: 'device-1' },
  );
  assert.equal(remove.ok, true);
  const deleteOp = remove.state.syncQueue[1];
  assert.equal(deleteOp.operationKind, 'delete');
  assert.equal(deleteOp.baseVersion, 4);

  const create = planCommit(
    remove.state,
    (state) =>
      createTask(
        state,
        UID,
        'task-2',
        { title: 'Baru', dueAt: '2026-12-30T10:00:00.000Z', priority: 'sedang' },
        NOW,
      ),
    { uid: UID, now: () => NOW, nextId, deviceId: 'device-1' },
  );
  assert.equal(create.ok, true);
  const createOp = create.state.syncQueue[2];
  assert.equal(createOp.operationKind, 'create');
  assert.equal(createOp.baseVersion, 0);
  assert.equal(createOp.deviceId, 'device-1');
});

test('pendingCount kompatibel (pending saja); unsyncedCount menghitung semua non-synced per uid', () => {
  const state = stateWithQueue([
    makeOperation({ operationId: 'op-pending', state: 'pending', localSequence: 1 }),
    makeOperation({ operationId: 'op-inflight', state: 'in_flight', localSequence: 2 }),
    makeOperation({ operationId: 'op-failed', state: 'failed', localSequence: 3 }),
    makeOperation({ operationId: 'op-conflict', state: 'conflict', localSequence: 4 }),
    makeOperation({ operationId: 'op-synced', state: 'synced', localSequence: 5 }),
    makeOperation({ operationId: 'op-b', ownerUid: UID_B, state: 'pending', localSequence: 6 }),
  ]);
  assert.equal(pendingCount(state), 2);
  assert.equal(pendingCount(state, UID), 1);
  assert.equal(pendingCount(state, UID_B), 1);
  assert.equal(unsyncedCount(state), 5);
  assert.equal(unsyncedCount(state, UID), 4);
  assert.equal(unsyncedCount(state, UID_B), 1);
  assert.equal(failedCount(state, UID), 1);
  assert.equal(conflictCount(state, UID), 1);
});

test('CommitQueue meneruskan deviceId ke operasi baru', async () => {
  const context = await createTestSyncContext(UID, { deviceId: 'device-queue' });
  try {
    await context.addTask('task-1', 'Tugas device');
    const op = context.queue.getRaw().syncQueue[0];
    assert.equal(op.deviceId, 'device-queue');
    assert.equal(op.baseVersion, 0);
    assert.equal(typeof op.createdAt, 'string');
    assert.equal(op.operationId, 'op-1');
  } finally {
    context.close();
  }
});

test('engine: push sukses -> synced dengan serverVersion/ackedAt dan versi entitas naik', async () => {
  const context = await createTestSyncContext(UID, { deviceId: 'device-1' });
  try {
    await context.addTask('task-1', 'Tugas sinkron');
    const transport = createFakeSyncTransport();
    const engine = createSyncEngine({
      transport,
      state: context.stateAccess,
      getSession: () => ({ ...context.session }),
    });
    const result = await engine.run();
    assert.equal(result.ok, true);
    assert.equal(result.pushedBatches, 1);
    assert.equal(result.pushedOperations, 1);
    assert.equal(result.ackedOperations, 1);
    assert.equal(result.failedOperations, 0);
    assert.equal(result.sessionChanged, false);

    const op = context.queue.getRaw().syncQueue[0];
    assert.equal(op.state, 'synced');
    assert.equal(op.serverVersion, 1);
    assert.equal(typeof op.ackedAt, 'string');
    assert.equal(context.queue.getRaw().tasks[0].version, 1);
    assert.equal(pendingCount(context.queue.getRaw(), UID), 0);
    assert.equal(unsyncedCount(context.queue.getRaw(), UID), 0);
    assert.equal(transport.summary(UID).operations, 1);
  } finally {
    context.close();
  }
});

test('engine: batch push maksimal 100, urut localSequence, hanya ownerUid aktif', async () => {
  const ops: SyncOperation[] = [];
  for (let index = 1; index <= 105; index += 1) {
    ops.push(
      makeOperation({
        operationId: `op-${index}`,
        entityId: `task-${index}`,
        localSequence: index,
        state: 'pending',
        payload: { id: `task-${index}`, ownerUid: UID, title: `T${index}` },
      }),
    );
  }
  ops.push(
    makeOperation({
      operationId: 'op-b-1',
      ownerUid: UID_B,
      entityId: 'task-b-1',
      localSequence: 106,
      payload: { id: 'task-b-1', ownerUid: UID_B, title: 'Milik B' },
    }),
  );
  const state = stateWithQueue(ops);
  const access = createMemoryStateAccess(state);
  const batchSizes: number[] = [];
  const ownerSeen: string[] = [];
  const batches: string[][] = [];
  const transport: SyncTransport = {
    async push(ownerUid, operations) {
      ownerSeen.push(ownerUid);
      batchSizes.push(operations.length);
      batches.push(operations.map((op) => op.operationId));
      return operations.map((op, index) => ({
        operationId: op.operationId,
        accepted: true,
        serverVersion: index + 1,
        ackedAt: NOW,
      }));
    },
    async pull() {
      return emptyPull();
    },
  };
  const engine = createSyncEngine({
    transport,
    state: access,
    getSession: () => ({ uid: UID, generation: 1 }),
  });
  const result = await engine.run();
  assert.equal(result.ok, true);
  assert.deepEqual(batchSizes, [100, 5]);
  assert.equal(ownerSeen.every((uid) => uid === UID), true);
  assert.deepEqual(batches[0].slice(0, 3), ['op-1', 'op-2', 'op-3']);
  assert.equal(batches[1].join(','), 'op-101,op-102,op-103,op-104,op-105');
  const stateAfter = access.getState();
  assert.equal(stateAfter.syncQueue.filter((op) => op.ownerUid === UID && op.state === 'synced').length, 105);
  assert.equal(stateAfter.syncQueue.find((op) => op.operationId === 'op-b-1')?.state, 'pending');
});

test('engine: error permanen permission-denied -> failed, pesan jelas, tanpa retry otomatis', async () => {
  const access = createMemoryStateAccess(stateWithQueue([makeOperation()]));
  const waits: number[] = [];
  let pushCalls = 0;
  const transport: SyncTransport = {
    async push() {
      pushCalls += 1;
      throw Object.assign(new Error('Permission denied'), { code: 'permission-denied' });
    },
    async pull() {
      return emptyPull();
    },
  };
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
  assert.equal(op.state, 'failed');
  assert.equal(op.retryCount, 1);
  assert.equal(op.lastError, 'Akses sinkronisasi ditolak. Periksa akun dan aturan keamanan.');
  assert.equal(pushCalls, 1);
  assert.deepEqual(waits, []);
  assert.equal(result.failedOperations, 1);
  assert.equal(result.ok, false);
});

test('engine: error sementara retry backoff 2s,4s,8s,16s lalu failed setelah 5 percobaan', async () => {
  const access = createMemoryStateAccess(stateWithQueue([makeOperation()]));
  const waits: number[] = [];
  let pushCalls = 0;
  const transport: SyncTransport = {
    async push() {
      pushCalls += 1;
      throw Object.assign(new Error('Unavailable'), { code: 'unavailable' });
    },
    async pull() {
      return emptyPull();
    },
  };
  const engine = createSyncEngine({
    transport,
    state: access,
    getSession: () => ({ uid: UID, generation: 1 }),
    wait: async (ms) => {
      waits.push(ms);
    },
  });
  await engine.run();
  const op = access.getState().syncQueue[0];
  assert.equal(pushCalls, 5);
  assert.deepEqual(waits, [2000, 4000, 8000, 16000]);
  assert.equal(op.state, 'failed');
  assert.equal(op.retryCount, 5);
  assert.equal(op.lastError, 'Server sinkronisasi tidak dapat dijangkau. Coba lagi saat koneksi tersedia.');
  assert.equal(nextBackoffMs(1), 2000);
  assert.equal(nextBackoffMs(5), 32000);
});

test('engine: error sementara yang pulih pada percobaan ketiga -> synced dengan retryCount 2', async () => {
  const access = createMemoryStateAccess(stateWithQueue([makeOperation()]));
  const waits: number[] = [];
  let pushCalls = 0;
  const transport: SyncTransport = {
    async push(_ownerUid, operations) {
      pushCalls += 1;
      if (pushCalls <= 2) {
        throw Object.assign(new Error('Unavailable'), { code: 'unavailable' });
      }
      return operations.map((op) => ({
        operationId: op.operationId,
        accepted: true,
        serverVersion: 1,
        ackedAt: NOW,
      }));
    },
    async pull() {
      return emptyPull();
    },
  };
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
  assert.equal(pushCalls, 3);
  assert.deepEqual(waits, [2000, 4000]);
  assert.equal(op.state, 'synced');
  assert.equal(op.retryCount, 2);
  assert.equal(op.serverVersion, 1);
  assert.equal(result.ackedOperations, 1);
});

test('engine: ack tidak dikenal diabaikan, ack hilang memicu retry lalu sukses', async () => {
  const access = createMemoryStateAccess(stateWithQueue([makeOperation()]));
  let pushCalls = 0;
  const transport: SyncTransport = {
    async push(_ownerUid, operations) {
      pushCalls += 1;
      if (pushCalls === 1) {
        return [
          { operationId: 'op-tidak-dikenal', accepted: true, serverVersion: 99, ackedAt: NOW },
        ];
      }
      return operations.map((op) => ({
        operationId: op.operationId,
        accepted: true,
        serverVersion: 2,
        ackedAt: NOW,
      }));
    },
    async pull() {
      return emptyPull();
    },
  };
  const engine = createSyncEngine({
    transport,
    state: access,
    getSession: () => ({ uid: UID, generation: 1 }),
    wait: async () => {},
  });
  const result = await engine.run();
  assert.equal(pushCalls, 2);
  const op = access.getState().syncQueue[0];
  assert.equal(op.state, 'synced');
  assert.equal(op.serverVersion, 2);
  assert.equal(op.retryCount, 1);
  assert.equal(result.ackedOperations, 1);
  assert.equal(result.ok, false);
});

test('engine: pruning hanya operasi synced dari run sebelumnya; pending/failed/conflict/in_flight aman', async () => {
  const base = stateWithQueue([
    makeOperation({ operationId: 'op-synced-1', state: 'synced', localSequence: 1, ackedAt: NOW }),
    makeOperation({ operationId: 'op-synced-2', state: 'synced', localSequence: 2, ackedAt: NOW }),
    makeOperation({ operationId: 'op-failed', state: 'failed', localSequence: 3 }),
    makeOperation({ operationId: 'op-conflict', state: 'conflict', localSequence: 4, conflict: {
      operationId: 'op-conflict',
      entityType: 'task',
      entityId: 'task-1',
      kind: 'edit/edit',
      local: {},
      remote: {},
    } }),
    makeOperation({ operationId: 'op-pending', state: 'pending', localSequence: 5 }),
  ]);
  const direct = pruneSyncedOperations(base, UID, {
    now: NOW,
    pullSucceeded: true,
  });
  assert.equal(direct.pruned, 2);
  assert.deepEqual(
    direct.state.syncQueue.map((op) => op.operationId),
    ['op-failed', 'op-conflict', 'op-pending'],
  );

  const access = createMemoryStateAccess(base);
  const transport = createFakeSyncTransport();
  const engine = createSyncEngine({
    transport,
    state: access,
    getSession: () => ({ uid: UID, generation: 1 }),
  });
  const result = await engine.run();
  assert.equal(result.pruned, 2);
  assert.equal(result.ackedOperations, 1);
  const ids = access.getState().syncQueue.map((op) => [op.operationId, op.state]);
  assert.deepEqual(ids, [
    ['op-failed', 'failed'],
    ['op-conflict', 'conflict'],
    ['op-pending', 'synced'],
  ]);

  const second = await engine.run();
  assert.equal(second.pruned, 1);
  assert.deepEqual(
    access.getState().syncQueue.map((op) => op.operationId),
    ['op-failed', 'op-conflict'],
  );
});

test('pruneSyncedOperations: retensi umur dan batas jumlah hanya memangkas synced paling awal', () => {
  const ops: SyncOperation[] = [];
  for (let index = 1; index <= 100; index += 1) {
    ops.push(
      makeOperation({
        operationId: `op-synced-${index}`,
        localSequence: index,
        state: 'synced',
        ackedAt: index <= 10 ? '2026-12-01T00:00:00.000Z' : NOW,
      }),
    );
  }
  ops.push(makeOperation({ operationId: 'op-pending', localSequence: 101, state: 'pending' }));
  const state = stateWithQueue(ops);

  const recentOnly = pruneSyncedOperations(state, UID, {
    now: NOW,
    pullSucceeded: false,
    retentionDays: 7,
    maxOperations: 500,
  });
  assert.equal(recentOnly.pruned, 10);
  assert.equal(recentOnly.state.syncQueue.length, 91);
  assert.equal(
    recentOnly.state.syncQueue.some((op) => op.operationId === 'op-pending'),
    true,
  );

  const countLimited = pruneSyncedOperations(state, UID, {
    now: NOW,
    pullSucceeded: false,
    retentionDays: 365,
    maxOperations: 50,
  });
  assert.equal(countLimited.pruned, 51);
  assert.equal(countLimited.state.syncQueue.length, 50);
  assert.equal(
    countLimited.state.syncQueue.some((op) => op.operationId === 'op-pending'),
    true,
  );
  const syncedRemaining = countLimited.state.syncQueue.filter((op) => op.state === 'synced');
  assert.equal(syncedRemaining.length, 49);
  assert.equal(Math.min(...syncedRemaining.map((op) => op.localSequence)), 52);
});

test('retryFailedOperations mengembalikan failed ke pending tanpa menyentuh operasi lain', () => {
  const state = stateWithQueue([
    makeOperation({ operationId: 'op-failed', state: 'failed', retryCount: 5, lastError: 'gagal' }),
    makeOperation({ operationId: 'op-synced', state: 'synced', localSequence: 2 }),
    makeOperation({ operationId: 'op-b', ownerUid: UID_B, state: 'failed', localSequence: 3 }),
  ]);
  const retried = retryFailedOperations(state, UID);
  assert.equal(retried.count, 1);
  const op = retried.state.syncQueue[0];
  assert.equal(op.state, 'pending');
  assert.equal(op.retryCount, 0);
  assert.equal(op.lastError, undefined);
  assert.equal(retried.state.syncQueue[2].state, 'failed');
});

test('engine: pull bertahap menulis cursor dan menandai initial download complete setelah hasMore false', async () => {
  const page1: PullResult = {
    entities: {
      tasks: [{ id: 'remote-1', ownerUid: UID, title: 'Remote 1', dueAt: '2026-12-30T10:00:00.000Z', priority: 'sedang', status: 'belum', createdAt: NOW, updatedAt: NOW, version: 1 }],
    },
    cursor: 'cursor-1',
    hasMore: true,
    conflicts: [],
    serverTime: '2026-12-29T01:00:01.000Z',
  };
  const page2: PullResult = {
    entities: {
      tasks: [{ id: 'remote-2', ownerUid: UID, title: 'Remote 2', dueAt: '2026-12-30T10:00:00.000Z', priority: 'sedang', status: 'belum', createdAt: NOW, updatedAt: NOW, version: 1 }],
    },
    cursor: 'cursor-2',
    hasMore: false,
    conflicts: [],
    serverTime: '2026-12-29T01:00:02.000Z',
  };
  const requestedCursors: Array<string | null> = [];
  const pages = [page1, page2];
  const transport2: SyncTransport = {
    async push() {
      return [];
    },
    async pull(_ownerUid, cursor) {
      requestedCursors.push(cursor?.cursor ?? null);
      return pages.shift() as PullResult;
    },
  };
  const access = createMemoryStateAccess(stateWithQueue([]));
  const cursorStore = memoryCursorStore();
  const engine = createSyncEngine({
    transport: transport2,
    state: access,
    getSession: () => ({ uid: UID, generation: 1 }),
    cursorStore,
  });
  const result = await engine.run();
  assert.deepEqual(requestedCursors, [null, 'cursor-1']);
  assert.equal(result.pulledPages, 2);
  assert.equal(result.initialDownloadComplete, true);
  assert.equal(access.getState().tasks.length, 2);
  assert.equal(cursorStore.lastSyncAt, '2026-12-29T01:00:02.000Z');
  assert.equal(await cursorStore.getInitialDownloadState(UID), 'complete');
});

test('engine: logout saat push berjalan -> ack dibuang, tidak ditandai synced (S6 unit)', async () => {
  const session = { uid: UID, generation: 1 };
  const access = createMemoryStateAccess(stateWithQueue([makeOperation()]));
  let releasePush: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    releasePush = resolve;
  });
  const transport: SyncTransport = {
    async push(_ownerUid, operations) {
      await gate;
      return operations.map((op) => ({
        operationId: op.operationId,
        accepted: true,
        serverVersion: 1,
        ackedAt: NOW,
      }));
    },
    async pull() {
      return emptyPull();
    },
  };
  const engine = createSyncEngine({
    transport,
    state: access,
    getSession: () => ({ ...session }),
  });
  const runPromise = engine.run();
  await new Promise((resolve) => setImmediate(resolve));
  session.uid = UID_B;
  session.generation += 1;
  releasePush();
  const result = await runPromise;
  assert.equal(result.sessionChanged, true);
  assert.equal(result.ok, false);
  assert.equal(result.ackedOperations, 0);
  const op = access.getState().syncQueue[0];
  assert.equal(op.state, 'in_flight');
  assert.notEqual(op.state, 'synced');
});

test('S2: antrean offline bertahan di SQLite setelah reopen; in_flight dipulihkan dan dikirim dengan operationId sama', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'manxtask-sync-s2-'));
  const file = join(dir, 'manxtask.db');
  try {
    const executor1 = createNodeSqliteExecutor(file);
    const repository1 = createSqliteStorageRepository(async () => executor1);
    const state0 = makeAccountState(UID);
    state0.walletSetupsByOwner[UID] = { openingCash: 1_000_000, openingCashless: 1_000_000 };
    assert.equal(await repository1.save(state0), true);
    let clock = Date.parse('2026-12-29T01:00:00.000Z');
    const now = () => {
      const value = new Date(clock).toISOString();
      clock += 1000;
      return value;
    };
    let idCounter = 0;
    const queue1 = new CommitQueue({
      raw: state0,
      save: (state) => repository1.save(state),
      now,
      nextId: () => `op-s2-${++idCounter}`,
    });
    queue1.setSession(UID);
    const taskInput = (title: string) => ({
      title,
      dueAt: '2026-12-30T10:00:00.000Z',
      priority: 'sedang' as const,
    });
    assert.equal((await queue1.commit((state) => createTask(state, UID, 'task-1', taskInput('Tugas offline 1'), now()))).ok, true);
    assert.equal((await queue1.commit((state) => createTask(state, UID, 'task-2', taskInput('Tugas offline 2'), now()))).ok, true);
    assert.equal((await queue1.commit((state) => deleteTask(state, 'task-2', now()))).ok, true);
    const opIdsBefore = queue1.getRaw().syncQueue.map((op) => op.operationId);
    assert.equal(opIdsBefore.length, 3);

    // Simulasi aplikasi mati saat operasi kedua sedang dikirim (in_flight tersimpan).
    const rawText = await repository1.readRawForDevelopment('manxtask.v2');
    const rawState = JSON.parse(rawText as string) as AppState;
    rawState.syncQueue[1] = { ...rawState.syncQueue[1], state: 'in_flight' };
    assert.equal(
      await repository1.writeRawForDevelopment('manxtask.v2', JSON.stringify(rawState)),
      true,
    );
    executor1.close();

    const executor2 = createNodeSqliteExecutor(file);
    const repository2 = createSqliteStorageRepository(async () => executor2);
    try {
      const loaded = await repository2.load();
      assert.equal(loaded.source, 'stored');
      assert.deepEqual(
        loaded.state.syncQueue.map((op) => op.state),
        ['pending', 'pending', 'pending'],
      );
      assert.deepEqual(
        loaded.state.syncQueue.map((op) => op.operationId),
        opIdsBefore,
      );
      const queue2 = new CommitQueue({
        raw: loaded.state,
        save: (state) => repository2.save(state),
        now,
        nextId: () => `op-bar-${++idCounter}`,
      });
      queue2.setSession(UID);
      const server = createFakeSyncTransport();
      const engine = createSyncEngine({
        transport: server,
        state: {
          getState: () => queue2.getRaw(),
          applyState: (mutate) => queue2.applyState(mutate),
        },
        getSession: () => ({ uid: UID, generation: 1 }),
      });
      const result = await engine.run();
      assert.equal(result.ackedOperations, 3);
      assert.equal(result.failedOperations, 0);
      assert.equal(server.summary(UID).operations, 3);
      assert.equal(server.summary(UID).collections.tasks, 2);
      assert.deepEqual(
        queue2.getRaw().syncQueue.map((op) => op.operationId),
        opIdsBefore,
      );
      assert.equal(queue2.getRaw().syncQueue.every((op) => op.state === 'synced'), true);
      assert.equal(pendingCount(queue2.getRaw(), UID), 0);
      assert.equal(unsyncedCount(queue2.getRaw(), UID), 0);
    } finally {
      executor2.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
