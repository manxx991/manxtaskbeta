import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  conflictKindLabel,
  lastSyncErrorSummary,
  summarizeConflictSnapshot,
  syncConflictViews,
  syncStatusLabel,
} from '../src/features/sync/syncState';
import { resolveNativeSyncMode } from '../src/platform/syncMode';
import type { SyncOperation } from '../../src/core/types';

function conflictOp(overrides: Partial<SyncOperation> = {}): SyncOperation {
  return {
    operationId: 'op-1',
    ownerUid: 'uid-a',
    entityType: 'transaction',
    entityId: 'tx-1',
    operationKind: 'update',
    payload: { id: 'tx-1', amountMinor: 90000, note: 'Lokal' },
    localSequence: 1,
    state: 'conflict',
    retryCount: 0,
    baseVersion: 1,
    conflict: {
      operationId: 'op-1',
      entityType: 'transaction',
      entityId: 'tx-1',
      kind: 'edit/edit',
      local: { id: 'tx-1', amountMinor: 90000, note: 'Lokal' },
      remote: { id: 'tx-1', amountMinor: 75000, note: 'Server' },
      remoteVersion: 2,
      remoteUpdatedAt: '2026-12-29T01:00:00.000Z',
    },
    ...overrides,
  };
}

test('syncStatusLabel membedakan none, syncing, conflict, failed, pending, synced', () => {
  const base = { mode: 'fake' as const, running: false, unsynced: 0, failed: 0, conflicts: 0, syncedOnce: true };
  assert.equal(syncStatusLabel({ ...base, mode: 'none' }), 'Sinkronisasi cloud belum tersedia.');
  assert.equal(syncStatusLabel({ ...base, running: true }), 'Sedang sinkronisasi');
  assert.equal(syncStatusLabel({ ...base, conflicts: 2, unsynced: 2 }), 'Ada 2 konflik menunggu pilihan');
  assert.equal(syncStatusLabel({ ...base, failed: 1, unsynced: 1 }), 'Ada 1 operasi gagal');
  assert.equal(syncStatusLabel({ ...base, unsynced: 3 }), 'Menunggu sinkronisasi (3)');
  assert.equal(syncStatusLabel({ ...base, hasError: true }), 'Sinkronisasi gagal');
  assert.equal(syncStatusLabel(base), 'Tersinkron');
  assert.equal(syncStatusLabel({ ...base, syncedOnce: false }), 'Belum sinkron');
});

test('conflictKindLabel dan summarizeConflictSnapshot menampilkan jejak kedua versi', () => {
  assert.match(conflictKindLabel('edit/edit'), /edit\/edit/);
  assert.match(conflictKindLabel('delete/edit'), /hapus\/edit/);
  assert.match(conflictKindLabel('edit/delete'), /edit\/hapus/);

  const local = summarizeConflictSnapshot({ id: 'tx-1', amountMinor: 90000, note: 'Lokal' });
  assert.match(local, /amountMinor=90000/);
  assert.match(local, /note=Lokal/);
  assert.equal(summarizeConflictSnapshot(null), 'Tidak ada data di sisi ini');
  assert.equal(summarizeConflictSnapshot('teks'), 'teks');
});

test('syncConflictViews mengurutkan konflik berdasarkan localSequence dan memberi index', () => {
  const second = conflictOp({ operationId: 'op-2', localSequence: 5 });
  const first = conflictOp({ operationId: 'op-1', localSequence: 2 });
  const synced = conflictOp({ operationId: 'op-3', localSequence: 1, state: 'synced', conflict: undefined });
  const views = syncConflictViews([second, first, synced]);
  assert.deepEqual(
    views.map((view) => [view.index, view.operationId, view.entityType, view.entityId]),
    [
      [0, 'op-1', 'transaction', 'tx-1'],
      [1, 'op-2', 'transaction', 'tx-1'],
    ],
  );
  assert.match(views[0].localText, /amountMinor=90000/);
  assert.match(views[0].remoteText, /amountMinor=75000/);
});

test('lastSyncErrorSummary mengambil error terakhir atau null', () => {
  assert.equal(lastSyncErrorSummary(null), null);
  assert.equal(lastSyncErrorSummary({ errors: [] }), null);
  assert.equal(lastSyncErrorSummary({ errors: ['a', 'b'] }), 'b');
});

test('resolveNativeSyncMode: fake hanya di development; default none', () => {
  assert.equal(resolveNativeSyncMode(undefined, true), 'none');
  assert.equal(resolveNativeSyncMode('', true), 'none');
  assert.equal(resolveNativeSyncMode('fake', true), 'fake');
  assert.equal(resolveNativeSyncMode('fake', false), 'none');
  assert.equal(resolveNativeSyncMode('firebase', true), 'firebase');
  assert.equal(resolveNativeSyncMode('firebase', false), 'firebase');
  assert.equal(resolveNativeSyncMode('aneh', true), 'none');
});
