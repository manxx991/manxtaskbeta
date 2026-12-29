import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SyncOperation } from '../../src/core/types';
import {
  encodeFirestoreCursor,
  parseFirestoreCursor,
  createFirestoreSyncTransport,
} from '../src/platform/firestoreSyncTransport';
import {
  createFakeFirestoreSdk,
  fakeDb,
} from './helpers/fakeFirestoreSdk';

const UID = 'uid-a';
const NOW = '2026-12-29T02:00:00.000Z';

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

function setup(pullPageSize = 100) {
  const sdk = createFakeFirestoreSdk();
  const db = fakeDb();
  const transport = createFirestoreSyncTransport({
    db,
    sdk,
    pullPageSize,
    now: () => NOW,
  });
  return { sdk, db, transport };
}

test('firestore transport: push menerima operasi, menulis entitas + receipt _operations tanpa deviceId', async () => {
  const { sdk, transport } = setup();
  const acks = await transport.push(
    UID,
    [makeOp({ deviceId: 'device-rahasia-77' })],
    'device-rahasia-77',
  );
  assert.equal(acks.length, 1);
  assert.equal(acks[0].operationId, 'op-1');
  assert.equal(acks[0].accepted, true);
  assert.equal(acks[0].serverVersion, 1);

  const entity = sdk.read(`users/${UID}/tasks/task-1`);
  assert.equal(entity?.id, 'task-1');
  assert.equal(entity?.ownerUid, UID);
  assert.equal(entity?.version, 1);
  assert.equal(entity?.title, 'Tugas satu');

  const receipt = sdk.read(`users/${UID}/_operations/op-1`);
  assert.equal(receipt?.accepted, true);
  assert.equal(receipt?.serverVersion, 1);
  assert.equal('deviceId' in (receipt ?? {}), false);
  assert.equal(JSON.stringify(sdk.store).includes('device-rahasia-77'), false);
});

test('firestore transport: push idempoten per operationId, tidak menaikkan versi dua kali', async () => {
  const { sdk, transport } = setup();
  const op = makeOp();
  const first = await transport.push(UID, [op]);
  const second = await transport.push(UID, [op]);
  assert.deepEqual(second, first);
  assert.equal(sdk.read(`users/${UID}/tasks/task-1`)?.version, 1);
  const operationCount = [...sdk.store.keys()].filter((key) =>
    key.startsWith(`users/${UID}/_operations/`),
  ).length;
  assert.equal(operationCount, 1);
});

test('firestore transport: pull mengembalikan entitas owner saja dengan serverUpdatedAt ISO dan paginasi cursor', async () => {
  const { sdk, transport } = setup(1);
  await transport.push(UID, [
    makeOp({ operationId: 'op-1', entityId: 'task-1', localSequence: 1, payload: { id: 'task-1', ownerUid: UID, title: 'Satu' } }),
    makeOp({ operationId: 'op-2', entityId: 'task-2', localSequence: 2, payload: { id: 'task-2', ownerUid: UID, title: 'Dua' } }),
    makeOp({
      operationId: 'op-3',
      entityType: 'transaction',
      entityId: 'tx-1',
      localSequence: 3,
      payload: { id: 'tx-1', ownerUid: UID, title: 'Tiga' },
    }),
  ]);
  // Dokumen milik akun lain disisipkan langsung; adapter harus mengabaikannya.
  sdk.seed(`users/${UID}/tasks/task-b`, {
    id: 'task-b',
    ownerUid: 'uid-b',
    title: 'Milik B',
    version: 1,
    serverUpdatedAt: new Date('2026-12-29T00:00:10.000Z'),
  });

  const collected: string[] = [];
  let cursor: { cursor: string | null } | null = null;
  const pageCounts: number[] = [];
  const hasMoreFlags: boolean[] = [];
  for (let page = 0; page < 3; page += 1) {
    const result = await transport.pull(UID, cursor);
    const rows = [
      ...(result.entities.tasks ?? []),
      ...(result.entities.transactions ?? []),
    ] as Array<{ id: string; serverUpdatedAt: string }>;
    pageCounts.push(rows.length);
    hasMoreFlags.push(result.hasMore);
    for (const row of rows) {
      collected.push(row.id);
      assert.equal(typeof row.serverUpdatedAt, 'string');
      assert.match(row.serverUpdatedAt, /^\d{4}-\d{2}-\d{2}T/);
    }
    cursor = { cursor: result.cursor };
  }
  assert.deepEqual(pageCounts, [1, 1, 1]);
  assert.deepEqual(hasMoreFlags, [true, true, false]);
  assert.deepEqual(collected.sort(), ['task-1', 'task-2', 'tx-1']);
  assert.equal(collected.includes('task-b'), false);
});

test('firestore transport: pull menyertakan wallet setup dan profil user milik owner', async () => {
  const { sdk, transport } = setup();
  sdk.seed(`users/${UID}/meta/walletSetupsByOwner`, {
    ownerUid: UID,
    data: { openingCash: 100000, openingCashless: 50000 },
    version: 1,
    createdAt: NOW,
    updatedAt: NOW,
    serverUpdatedAt: new Date(NOW),
  });
  sdk.seed(`users/${UID}`, {
    id: UID,
    ownerUid: UID,
    displayName: 'Pengguna A',
    email: 'a@manxtask.test',
    createdAt: NOW,
    updatedAt: NOW,
  });
  const result = await transport.pull(UID, null);
  assert.deepEqual(result.walletSetupsByOwner, {
    [UID]: { openingCash: 100000, openingCashless: 50000 },
  });
  assert.equal(result.users?.length, 1);
  assert.equal(result.users?.[0].displayName, 'Pengguna A');
});

test('firestore transport: konflik versi ditolak dalam transaksi dan menyimpan kedua versi', async () => {
  const { sdk, transport } = setup();
  await transport.push(UID, [makeOp({ payload: { id: 'task-1', ownerUid: UID, title: 'Awal' } })]);
  const ack = await transport.push(UID, [
    makeOp({
      operationId: 'op-2',
      operationKind: 'update',
      localSequence: 2,
      baseVersion: 0,
      payload: { id: 'task-1', ownerUid: UID, title: 'Local edit' },
    }),
  ]);
  assert.equal(ack[0].accepted, false);
  assert.equal(ack[0].error, 'conflict');
  assert.equal(ack[0].conflict?.kind, 'edit/edit');
  assert.equal((ack[0].conflict?.local as { title: string }).title, 'Local edit');
  assert.equal((ack[0].conflict?.remote as { title: string }).title, 'Awal');
  assert.equal(ack[0].conflict?.remoteVersion, 1);
  assert.equal(sdk.read(`users/${UID}/tasks/task-1`)?.title, 'Awal');
  assert.equal(sdk.read(`users/${UID}/tasks/task-1`)?.version, 1);

  const receipt = sdk.read(`users/${UID}/_operations/op-2`);
  assert.equal(receipt?.accepted, false);
  assert.equal(receipt?.error, 'conflict');
});

test('firestore transport: push update dengan baseVersion terbaru menaikkan versi dan mengabaikan ack tak dikenal', async () => {
  const { sdk, transport } = setup();
  await transport.push(UID, [makeOp({ payload: { id: 'task-1', ownerUid: UID, title: 'Awal' } })]);
  const ack = await transport.push(UID, [
    makeOp({
      operationId: 'op-2',
      operationKind: 'update',
      localSequence: 2,
      baseVersion: 1,
      payload: { id: 'task-1', ownerUid: UID, title: 'Update benar' },
    }),
  ]);
  assert.equal(ack[0].accepted, true);
  assert.equal(ack[0].serverVersion, 2);
  assert.equal(sdk.read(`users/${UID}/tasks/task-1`)?.title, 'Update benar');
  assert.equal(sdk.read(`users/${UID}/tasks/task-1`)?.version, 2);

  const receipts = await transport.ack?.(UID, ['op-2', 'op-tidak-ada']);
  assert.equal(receipts?.length, 1);
  assert.equal(receipts?.[0].operationId, 'op-2');
  assert.equal(receipts?.[0].accepted, true);
});

test('firestore transport: cursor opaque encode/parse dan token invalid', () => {
  const token = encodeFirestoreCursor(1767000000000, 'task-1');
  assert.deepEqual(parseFirestoreCursor(token), { updatedAtMs: 1767000000000, id: 'task-1' });
  assert.equal(parseFirestoreCursor('invalid'), null);
  assert.equal(parseFirestoreCursor(''), null);
  assert.equal(parseFirestoreCursor(null), null);
});
