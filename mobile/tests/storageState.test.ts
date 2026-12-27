import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue, SESSION_CHANGED_ERROR } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { saveProfile } from '../../src/core/commands/profileCommands';
import { createTask, type TaskInput } from '../../src/core/commands/taskCommands';
import { STORAGE_ERROR } from '../../src/core/commit';
import { emptyState, type AppState, type SyncOperation, type User } from '../../src/core/types';
import type { LoadResult, StorageRepository } from '../../src/application/ports';
import { createMemoryStorageRepository } from '../src/platform/memoryStorageRepository';
import {
  STORAGE_BLOCKED_ERROR,
  STORAGE_CORRUPT_MESSAGE,
  STORAGE_LOAD_ERROR_MESSAGE,
  STORAGE_LOADING_ERROR,
  blockedCommitError,
  describeLoadResult,
  isStorageBlocked,
  pendingOperationsFor,
  safeStorageMessage,
  storageIssueCopy,
  storageModeLabel,
  storageNotices,
  type StorageLoadStatus,
} from '../src/features/storage/storageState';
import { createStorageLoadRunner } from '../src/features/storage/storageLoadRunner';
import {
  LOGOUT_BLOCKED_SAVING_MESSAGE,
  LOGOUT_BLOCKED_UNSAVED_MESSAGE,
  canSignOut,
  logoutPrompt,
  saveRetryPending,
} from '../src/features/storage/logoutPolicy';
import {
  TASK_SUBJECT_FILTER_ALL,
  TASK_SUBJECT_FILTER_NONE,
  groupTasksForList,
  taskSubjectFilterOptions,
} from '../src/features/tasks/taskState';

const NOW = '2026-12-27T10:00:00.000Z';
const DUE = '2026-12-30T10:00:00.000Z';
const UID_A = 'user-a';
const UID_B = 'user-b';

let idSeq = 0;
const nextId = () => `test-id-${++idSeq}`;

function makeUser(uid: string): User {
  return {
    id: uid,
    ownerUid: uid,
    createdAt: NOW,
    updatedAt: NOW,
    displayName: `Akun ${uid}`,
    email: `${uid}@manxtask.test`,
    studentType: 'mahasiswa',
    timezone: 'Asia/Jakarta',
    currencyCode: 'IDR',
  };
}

function accountState(...uids: string[]): AppState {
  return {
    ...structuredClone(emptyState),
    currentUserId: uids[0] ?? null,
    users: uids.map((uid) => makeUser(uid)),
  };
}

function taskInput(overrides: Partial<TaskInput> = {}): TaskInput {
  return { title: 'Tugas uji', dueAt: DUE, priority: 'sedang', ...overrides };
}

function makeOp(ownerUid: string, id: string, state: 'pending' | 'synced' = 'pending'): SyncOperation {
  return {
    operationId: `op-${id}`,
    ownerUid,
    entityType: 'task',
    entityId: `task-${id}`,
    operationKind: 'create',
    payload: { id: `task-${id}` },
    localSequence: 1,
    state,
    retryCount: 0,
  };
}

function validLoad(owner = UID_A): LoadResult {
  return {
    state: accountState(owner),
    source: 'stored',
    corrupt: false,
    persisted: true,
    legacyAvailable: false,
  };
}

function deferredLoad() {
  let resolveLoad: (value: LoadResult) => void = () => {};
  const repository: Pick<StorageRepository, 'load'> = {
    load: () =>
      new Promise<LoadResult>((resolve) => {
        resolveLoad = resolve;
      }),
  };
  return { repository, resolve: (value: LoadResult) => resolveLoad(value) };
}

// ---------------------------------------------------------------------------
// A. Pending operations
// ---------------------------------------------------------------------------

test('A1. pendingOperationsFor: kosong, owner A, owner B, tanpa sesi', () => {
  assert.equal(pendingOperationsFor(accountState(UID_A), UID_A), 0);
  assert.equal(pendingOperationsFor(accountState(UID_A), null), 0);

  const state: AppState = {
    ...accountState(UID_A, UID_B),
    syncQueue: [makeOp(UID_A, 'a1'), makeOp(UID_A, 'a2'), makeOp(UID_B, 'b1')],
  };
  assert.equal(pendingOperationsFor(state, UID_A), 2);
  assert.equal(pendingOperationsFor(state, UID_B), 1);
  assert.equal(pendingOperationsFor(state, null), 0);
});

test('A2. pending count mengikuti scopeState per owner', () => {
  const state: AppState = {
    ...accountState(UID_A, UID_B),
    syncQueue: [makeOp(UID_A, 'a1'), makeOp(UID_B, 'b1'), makeOp(UID_B, 'b2')],
  };
  const scopedA = scopeState(state, UID_A);
  const scopedB = scopeState(state, UID_B);
  assert.equal(pendingOperationsFor(scopedA, UID_A), 1);
  assert.equal(pendingOperationsFor(scopedB, UID_B), 2);
  assert.equal(scopedA.syncQueue.every((op) => op.ownerUid === UID_A), true);
  assert.equal(scopedB.syncQueue.every((op) => op.ownerUid === UID_B), true);
  assert.equal(scopedA.syncQueue.some((op) => op.ownerUid === UID_B), false);
});

test('A3. successful commit menambah pending operation milik owner-nya saja', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A, UID_B));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);

  const result = await queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));
  assert.equal(result.ok, true);
  const raw = queue.getRaw();
  assert.equal(pendingOperationsFor(raw, UID_A), 1);
  assert.equal(pendingOperationsFor(raw, UID_B), 0);
  assert.equal(raw.syncQueue.length, 1);
  assert.equal(raw.syncQueue[0].ownerUid, UID_A);
  assert.equal(repository.saveCalls(), 1);
});

test('A4. failed save tidak mengubah committed pending count dan tidak menambah data', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  repository.failNextSave(1);

  const result = await queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));
  assert.equal(result.ok, false);
  assert.equal(result.error, STORAGE_ERROR);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 0);
  assert.equal(queue.getRaw().tasks.length, 0);
  assert.equal(queue.getRaw().syncQueue.length, 0);
  assert.equal(repository.saveCalls(), 0);
  assert.equal(queue.hasPendingRetry(), true);
});

test('A5. retry setelah save gagal menyimpan tepat satu operasi tanpa duplikasi', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  repository.failNextSave(1);

  const failed = await queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));
  assert.equal(failed.ok, false);
  assert.equal(queue.hasPendingRetry(), true);

  const retry = await queue.retry();
  assert.equal(retry.outcome, 'saved');
  assert.equal(queue.hasPendingRetry(), false);
  assert.equal(repository.saveCalls(), 1);
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
  assert.equal(new Set(queue.getRaw().syncQueue.map((op) => op.operationId)).size, 1);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 1);
});

test('A6. logout tidak menghapus syncQueue; antrean milik owner tetap utuh', async () => {
  const state: AppState = {
    ...accountState(UID_A, UID_B),
    syncQueue: [makeOp(UID_A, 'a1'), makeOp(UID_A, 'a2'), makeOp(UID_B, 'b1')],
  };
  const repository = createMemoryStorageRepository(state);
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  queue.setSession(null);
  assert.equal(queue.getRaw().syncQueue.length, 3);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 2);
  queue.setSession(UID_B);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_B), 1);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 2);
});

test('A7. hanya operasi state pending yang dihitung', () => {
  const state: AppState = {
    ...accountState(UID_A, UID_B),
    syncQueue: [makeOp(UID_A, 'a1'), makeOp(UID_A, 'a2', 'synced'), makeOp(UID_B, 'b1', 'synced')],
  };
  assert.equal(pendingOperationsFor(state, UID_A), 1);
  assert.equal(pendingOperationsFor(state, UID_B), 0);
});

// ---------------------------------------------------------------------------
// B. Storage load
// ---------------------------------------------------------------------------

test('B8. describeLoadResult: data tersimpan valid', () => {
  const status = describeLoadResult(validLoad());
  assert.deepEqual(status, { kind: 'ready', source: 'stored', persisted: true });
  assert.equal(isStorageBlocked(status), false);
});

test('B9. describeLoadResult: fresh empty storage', () => {
  const status = describeLoadResult({
    state: accountState(),
    source: 'empty',
    corrupt: false,
    persisted: true,
    legacyAvailable: false,
  });
  assert.deepEqual(status, { kind: 'ready', source: 'empty', persisted: true });
  assert.equal(isStorageBlocked(status), false);
});

test('B10. describeLoadResult: persisted=false tetap ready (bukan error/blocked)', () => {
  const status = describeLoadResult({
    state: accountState(UID_A),
    source: 'stored',
    corrupt: false,
    persisted: false,
    legacyAvailable: false,
  });
  assert.deepEqual(status, { kind: 'ready', source: 'stored', persisted: false });
  assert.equal(isStorageBlocked(status), false);
});

test('B11. describeLoadResult: corrupt memakai pesan aman tanpa payload mentah', () => {
  const status = describeLoadResult({
    state: accountState(),
    source: 'corrupt',
    corrupt: true,
    message: '{"ownerUid":"user-a","payload":{"title":"rahasia"}}',
    raw: '{"ownerUid":"user-a"}',
    persisted: false,
    legacyAvailable: false,
  });
  assert.equal(status.kind, 'corrupt');
  if (status.kind === 'corrupt') {
    assert.equal(status.message, STORAGE_CORRUPT_MESSAGE);
    assert.equal(status.message.includes('ownerUid'), false);
  }
  assert.equal(isStorageBlocked(status), true);
  const copy = storageIssueCopy(status);
  assert.equal(copy.title, 'Data lokal belum bisa dibaca');
  assert.equal(copy.message.includes('{'), false);
  assert.equal(copy.hint.includes('tidak ditimpa'), true);

  // Pesan manusiawi tetap dipakai; yang tampak seperti JSON ditolak.
  assert.equal(
    safeStorageMessage('Data tersimpan bukan JSON yang sah. Data mentah tidak ditimpa.', 'fallback'),
    'Data tersimpan bukan JSON yang sah. Data mentah tidak ditimpa.',
  );
  assert.equal(safeStorageMessage('[{"ownerUid":"a"}]', 'fallback'), 'fallback');
});

test('B12. load exception menjadi status load-error tanpa save otomatis', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  repository.failNextLoad(1);
  const statuses: StorageLoadStatus[] = [];
  const runner = createStorageLoadRunner({
    repository,
    getUid: () => UID_A,
    onStatus: (status) => statuses.push(status),
  });

  const outcome = await runner.load();
  assert.equal(outcome.applied, true);
  if (outcome.applied) {
    assert.deepEqual(outcome.status, { kind: 'load-error', message: STORAGE_LOAD_ERROR_MESSAGE });
    assert.equal(outcome.load, null);
  }
  assert.equal(statuses.length, 1);
  assert.equal(repository.saveCalls(), 0);
  assert.equal(blockedCommitError({ kind: 'load-error', message: STORAGE_LOAD_ERROR_MESSAGE }), STORAGE_BLOCKED_ERROR);
});

test('B13. retry setelah corrupt menghasilkan valid load tanpa menimpa data', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  await repository.save(accountState(UID_A));
  assert.equal(repository.saveCalls(), 1);
  repository.corruptNextLoad(1);

  const runner = createStorageLoadRunner({ repository, getUid: () => UID_A });
  const first = await runner.load();
  assert.equal(first.applied, true);
  if (first.applied) {
    assert.equal(first.status.kind, 'corrupt');
    assert.equal(first.load, null);
  }
  // Data di repository tidak ditimpa oleh fallback state.
  assert.equal(repository.saveCalls(), 1);
  assert.equal(repository.peek()?.users[0].id, UID_A);

  const second = await runner.load();
  assert.equal(second.applied, true);
  if (second.applied) {
    assert.equal(second.status.kind, 'ready');
    assert.equal(second.load?.state.users[0].id, UID_A);
  }
  assert.equal(repository.saveCalls(), 1);
});

test('B14. retry tetap corrupt sampai fault habis; tidak ada save otomatis', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  await repository.save(accountState(UID_A));
  repository.corruptNextLoad(2);
  const runner = createStorageLoadRunner({ repository, getUid: () => UID_A });

  const first = await runner.load();
  const second = await runner.load();
  const third = await runner.load();
  assert.equal(first.applied, true);
  assert.equal(second.applied, true);
  assert.equal(third.applied, true);
  if (first.applied) assert.equal(first.status.kind, 'corrupt');
  if (second.applied) assert.equal(second.status.kind, 'corrupt');
  if (third.applied) {
    assert.equal(third.status.kind, 'ready');
    assert.equal(third.load?.state.users[0].id, UID_A);
  }
  assert.equal(repository.saveCalls(), 1);
});

test('B15. mutasi diblokir saat penyimpanan corrupt/load-error/loading', () => {
  assert.equal(
    blockedCommitError({ kind: 'corrupt', message: STORAGE_CORRUPT_MESSAGE }),
    STORAGE_BLOCKED_ERROR,
  );
  assert.equal(
    blockedCommitError({ kind: 'load-error', message: STORAGE_LOAD_ERROR_MESSAGE }),
    STORAGE_BLOCKED_ERROR,
  );
  assert.equal(blockedCommitError({ kind: 'loading' }), STORAGE_LOADING_ERROR);
});

test('B16. persisted=false bukan error; notice membedakan memory vs persisten', () => {
  const persistedOk: StorageLoadStatus = { kind: 'ready', source: 'stored', persisted: true };
  const notPersisted: StorageLoadStatus = { kind: 'ready', source: 'stored', persisted: false };

  assert.deepEqual(storageNotices('memory', persistedOk).map((n) => n.key), ['memory']);
  assert.deepEqual(storageNotices('memory', notPersisted).map((n) => n.key), ['not-persisted', 'memory']);
  assert.deepEqual(storageNotices('persistent', persistedOk), []);
  assert.deepEqual(storageNotices('persistent', notPersisted).map((n) => n.key), ['not-persisted']);
  assert.equal(storageNotices('persistent', notPersisted)[0].tone, 'warning');
  assert.equal(storageModeLabel('memory'), 'Memori sementara (development)');
  assert.equal(storageModeLabel('persistent'), 'Penyimpanan perangkat');
});

test('B17. hasil load basi setelah sesi berubah tidak menimpa sesi baru', async () => {
  let uid: string | null = UID_A;
  const { repository, resolve } = deferredLoad();
  const statuses: StorageLoadStatus[] = [];
  const runner = createStorageLoadRunner({
    repository,
    getUid: () => uid,
    onStatus: (status) => statuses.push(status),
  });

  const promise = runner.load();
  uid = UID_B;
  resolve(validLoad(UID_A));
  const outcome = await promise;
  assert.deepEqual(outcome, { applied: false });
  assert.equal(statuses.length, 0);
});

test('B18. permintaan load bersamaan memakai satu pemanggilan repository.load', async () => {
  let calls = 0;
  let resolveLoad: (value: LoadResult) => void = () => {};
  const repository: Pick<StorageRepository, 'load'> = {
    load: () => {
      calls += 1;
      return new Promise<LoadResult>((resolve) => {
        resolveLoad = resolve;
      });
    },
  };
  const runner = createStorageLoadRunner({ repository, getUid: () => UID_A });
  const first = runner.load();
  const second = runner.load();
  assert.equal(calls, 1);
  resolveLoad(validLoad(UID_A));
  const [a, b] = await Promise.all([first, second]);
  assert.deepEqual(a, b);
  assert.equal(calls, 1);
  assert.equal(runner.isLoading(), false);
});

test('B19. fault injection memory repository sekali pakai dan dapat di-reset', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));

  repository.failNextLoad(1);
  await assert.rejects(() => repository.load(), /Simulasi/);
  const afterFail = await repository.load();
  assert.equal(afterFail.corrupt, false);
  assert.equal(afterFail.source, 'stored');

  repository.notPersistedNextLoad(1);
  assert.equal((await repository.load()).persisted, false);
  assert.equal((await repository.load()).persisted, true);

  repository.corruptNextLoad(1);
  const corrupt = await repository.load();
  assert.equal(corrupt.corrupt, true);
  assert.equal(corrupt.source, 'corrupt');
  assert.equal((await repository.load()).corrupt, false);

  repository.delayNextSave(40);
  const started = Date.now();
  assert.equal(await repository.save(accountState(UID_A)), true);
  assert.ok(Date.now() - started >= 20);
  assert.equal(repository.saveCalls(), 1);
  assert.ok(repository.loadCalls() >= 6);
});

// ---------------------------------------------------------------------------
// C. Logout / session
// ---------------------------------------------------------------------------

test('C20. logoutPrompt tanpa pending: konfirmasi normal + informasi memory', () => {
  const prompt = logoutPrompt({
    pendingCount: 0,
    isMemory: true,
    saving: false,
    hasPendingSaveRetry: false,
  });
  assert.equal(prompt.kind, 'confirm');
  if (prompt.kind === 'confirm') {
    assert.equal(prompt.title, 'Keluar dari akun?');
    assert.equal(prompt.confirmLabel, 'Keluar');
    assert.equal(prompt.pendingCount, 0);
    assert.match(prompt.message, /layar masuk/);
    assert.match(prompt.message, /memori/);
  }
});

test('C21. logoutPrompt dengan pending operations: jumlah, cloud sync belum ada, queue tidak dihapus', () => {
  const prompt = logoutPrompt({
    pendingCount: 30,
    isMemory: true,
    saving: false,
    hasPendingSaveRetry: false,
  });
  assert.equal(prompt.kind, 'confirm');
  if (prompt.kind === 'confirm') {
    assert.match(prompt.message, /30 operasi tertunda/);
    assert.match(prompt.message, /Sinkronisasi cloud belum tersedia/);
    assert.match(prompt.message, /tidak dihapus/);
    assert.match(prompt.message, /memori/);
    assert.equal(prompt.pendingCount, 30);
  }
});

test('C22. logoutPrompt saat save berlangsung / gagal menunggu, tanpa opsi buang perubahan', () => {
  const savingPrompt = logoutPrompt({
    pendingCount: 3,
    isMemory: true,
    saving: true,
    hasPendingSaveRetry: false,
  });
  assert.equal(savingPrompt.kind, 'saving');
  if (savingPrompt.kind === 'saving') {
    assert.match(savingPrompt.message, /Tunggu sampai penyimpanan selesai/);
  }

  const unsavedPrompt = logoutPrompt({
    pendingCount: 3,
    isMemory: true,
    saving: false,
    hasPendingSaveRetry: true,
  });
  assert.equal(unsavedPrompt.kind, 'unsaved');
  if (unsavedPrompt.kind === 'unsaved') {
    assert.equal(unsavedPrompt.retryLabel, 'Coba simpan lagi');
    assert.equal(unsavedPrompt.cancelLabel, 'Batal');
    assert.equal(/tanpa menyimpan|buang|tetap keluar/i.test(unsavedPrompt.message), false);
  }
});

test('C23. canSignOut menolak saat saving atau failed save menunggu retry', () => {
  assert.deepEqual(canSignOut({ saving: true, hasPendingSaveRetry: false }), {
    allowed: false,
    message: LOGOUT_BLOCKED_SAVING_MESSAGE,
  });
  assert.deepEqual(canSignOut({ saving: false, hasPendingSaveRetry: true }), {
    allowed: false,
    message: LOGOUT_BLOCKED_UNSAVED_MESSAGE,
  });
  assert.deepEqual(canSignOut({ saving: false, hasPendingSaveRetry: false }), { allowed: true });
});

test('C29. saveRetryPending: error yang sudah terselesaikan commit baru tidak menahan logout', async () => {
  assert.equal(saveRetryPending(null, true), false);
  assert.equal(saveRetryPending('', true), false);
  assert.equal(saveRetryPending(STORAGE_ERROR, false), false);
  assert.equal(saveRetryPending(STORAGE_ERROR, true), true);

  const repository = createMemoryStorageRepository(accountState(UID_A));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  repository.failNextSave(1);
  const failed = await queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));
  assert.equal(failed.ok, false);
  assert.equal(queue.hasPendingRetry(), true);

  // Commit baru berhasil (mis. pengguna mengirim ulang formulir): pendingRetry lama tetap ada di
  // CommitQueue (lihat tests/phase5b.test.ts concurrency 6), tetapi kegagalan sudah terselesaikan.
  const next = await queue.commit((s) =>
    createTask(s, UID_A, 'task-b', taskInput({ title: 'Kedua' }), NOW),
  );
  assert.equal(next.ok, true);
  assert.equal(queue.hasPendingRetry(), true);
  assert.equal(saveRetryPending(null, queue.hasPendingRetry()), false);
});

test('C24. save berlangsung saat logout: commit berjalan selesai, commit antre ditolak (session generation)', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A, UID_B));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  repository.delayNextSave(40);

  const inFlight = queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));
  const queued = queue.commit((s) =>
    createTask(s, UID_A, 'task-b', taskInput({ title: 'Kedua' }), NOW),
  );
  assert.equal(queue.isBusy(), true);
  await new Promise((resolve) => setImmediate(resolve)); // commit pertama mulai menulis
  queue.setSession(null); // logout dicoba saat save berlangsung

  const first = await inFlight;
  assert.equal(first.ok, true);
  assert.equal(first.state.tasks.length, 1);
  const second = await queued;
  assert.equal(second.ok, false);
  assert.equal(second.error, SESSION_CHANGED_ERROR);
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 1);
  assert.equal(repository.saveCalls(), 1);
});

test('C25. save failure mempertahankan retry intent; retry menyimpan satu operasi tanpa duplikasi', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  repository.failNextSave(1);

  const failed = await queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));
  assert.equal(failed.ok, false);
  assert.equal(queue.hasPendingRetry(), true);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 0);
  assert.equal(repository.saveCalls(), 0);

  const retry = await queue.retry();
  assert.equal(retry.outcome, 'saved');
  assert.equal(queue.hasPendingRetry(), false);
  assert.equal(repository.saveCalls(), 1);
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
});

test('C26. ganti akun: pending count tidak bocor; kembali ke akun semula tetap utuh', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A, UID_B));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  await queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));

  queue.setSession(UID_B);
  await queue.commit((s) => createTask(s, UID_B, 'task-b1', taskInput(), NOW));
  await queue.commit((s) => createTask(s, UID_B, 'task-b2', taskInput(), NOW));

  const raw = queue.getRaw();
  assert.equal(pendingOperationsFor(raw, UID_A), 1);
  assert.equal(pendingOperationsFor(raw, UID_B), 2);
  assert.deepEqual(
    scopeState(raw, UID_A).tasks.map((task) => task.id),
    ['task-a'],
  );
  assert.deepEqual(
    scopeState(raw, UID_B).tasks.map((task) => task.id),
    ['task-b1', 'task-b2'],
  );

  queue.setSession(null);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 1);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_B), 2);
});

// ---------------------------------------------------------------------------
// D. Regression
// ---------------------------------------------------------------------------

test('D27. regresi M2-B: filter daftar tugas tidak menambah pending operations atau save', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);
  await queue.commit((s) => createTask(s, UID_A, 'task-a', taskInput(), NOW));
  const savesBefore = repository.saveCalls();
  const pendingBefore = pendingOperationsFor(queue.getRaw(), UID_A);

  const scoped = scopeState(queue.getRaw(), UID_A);
  groupTasksForList(scoped, 'semua', TASK_SUBJECT_FILTER_ALL);
  groupTasksForList(scoped, 'belum', TASK_SUBJECT_FILTER_NONE);
  taskSubjectFilterOptions(scoped, 'mata kuliah');

  assert.equal(repository.saveCalls(), savesBefore);
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), pendingBefore);
});

test('D28. regresi M2-A: saveProfile tetap tersimpan dan tidak membuat pending operation', async () => {
  const repository = createMemoryStorageRepository(accountState(UID_A));
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
    nextId,
  });
  queue.setSession(UID_A);

  const result = await queue.commit((s) =>
    saveProfile(s, UID_A, { displayName: 'Rani', studentType: 'siswa' }, NOW),
  );
  assert.equal(result.ok, true);
  assert.equal(queue.getRaw().users[0].displayName, 'Rani');
  assert.equal(queue.getRaw().users[0].studentType, 'siswa');
  assert.equal(pendingOperationsFor(queue.getRaw(), UID_A), 0);
  assert.equal(queue.getRaw().syncQueue.length, 0);
  assert.equal(repository.saveCalls(), 1);
});
