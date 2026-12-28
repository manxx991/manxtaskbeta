import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue, SESSION_CHANGED_ERROR } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { createMemoryAuth } from '../../src/core/auth/memory';
import { createTask } from '../../src/core/commands/taskCommands';
import {
  isUnexpectedSessionEnd,
  performExplicitSignOut,
} from '../src/features/storage/logoutPolicy';
import { createSqliteStorageRepository } from '../src/platform/sqliteStorageRepository';
import { createNodeSqliteExecutor } from './helpers/sqliteNodeExecutor';
import { makeAccountState } from './helpers/storageFixtures';

const UID_A = 'uid-a';
const UID_B = 'uid-b';
const NOW = '2026-12-28T10:00:00.000Z';
const TASK_INPUT = {
  title: 'Tugas sesi',
  dueAt: '2026-12-30T10:00:00.000Z',
  priority: 'sedang' as const,
};

function nextOperationId() {
  let index = 0;
  return () => {
    index += 1;
    return `op-session-${index}`;
  };
}

function tick(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

test('isUnexpectedSessionEnd: hanya null tanpa logout eksplisit setelah ada sesi', () => {
  assert.equal(isUnexpectedSessionEnd(UID_A, null, false), true);
  assert.equal(isUnexpectedSessionEnd(UID_A, null, true), false);
  assert.equal(isUnexpectedSessionEnd(null, null, false), false);
  assert.equal(isUnexpectedSessionEnd(UID_A, UID_B, false), false);
  assert.equal(isUnexpectedSessionEnd(UID_A, UID_B, true), false);
});

test('performExplicitSignOut: sukses dan gagal dipetakan tanpa unhandled rejection', async () => {
  const successful = createMemoryAuth({
    initial: [{ uid: UID_A, email: 'a@manxtask.test', password: 'rahasia123' }],
  });
  await successful.signIn('a@manxtask.test', 'rahasia123');
  const events: string[] = [];
  const ok = await performExplicitSignOut(successful, {
    onStart: () => events.push('start'),
    onComplete: () => events.push('complete'),
    onError: (message) => events.push(`error:${message}`),
  });
  assert.equal(ok, true);
  assert.deepEqual(events, ['start', 'complete']);

  const failing = {
    async signOut(): Promise<void> {
      throw Object.assign(new Error('Firebase error'), { code: 'auth/network-request-failed' });
    },
  };
  const failureEvents: string[] = [];
  const failed = await performExplicitSignOut(failing, {
    onStart: () => failureEvents.push('start'),
    onComplete: () => failureEvents.push('complete'),
    onError: (message) => failureEvents.push(`error:${message}`),
  });
  assert.equal(failed, false);
  assert.deepEqual(failureEvents, [
    'start',
    'error:Jaringan bermasalah. Periksa koneksi lalu coba lagi.',
    'complete',
  ]);
});

test('sesi berakhir: onChange(null) dari adapter ditandai berbeda dari logout eksplisit', async () => {
  const auth = createMemoryAuth({
    initial: [{ uid: UID_A, email: 'a@manxtask.test', password: 'rahasia123' }],
  });
  await auth.signIn('a@manxtask.test', 'rahasia123');
  let previousUid: string | null = auth.currentUser()?.uid ?? null;
  let explicitLogout = false;
  const seen: Array<{ event: string; expired: boolean }> = [];
  auth.onChange((user) => {
    const nextUid = user?.uid ?? null;
    const expired = isUnexpectedSessionEnd(previousUid, nextUid, explicitLogout);
    seen.push({ event: nextUid ?? 'null', expired });
    previousUid = nextUid;
  });

  explicitLogout = true;
  await auth.signOut();
  explicitLogout = false;

  await auth.signIn('a@manxtask.test', 'rahasia123');
  await auth.signOut();

  assert.deepEqual(seen, [
    { event: 'null', expired: false },
    { event: UID_A, expired: false },
    { event: 'null', expired: true },
  ]);
});

test('ganti akun saat commit berjalan: antrean sesi lama ditolak, data dan queue terpisah', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const initial = makeAccountState(UID_A);
    assert.equal(await repository.save(initial), true);

    let releaseGate: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      releaseGate = resolve;
    });
    let saveCalls = 0;
    const queue = new CommitQueue({
      raw: initial,
      save: async (state) => {
        saveCalls += 1;
        if (saveCalls === 2) await gate;
        return repository.save(state);
      },
      nextId: nextOperationId(),
    });
    queue.setSession(UID_A);

    const firstTask = await queue.commit((state) =>
      createTask(state, UID_A, 'task-a1', { ...TASK_INPUT, title: 'Tugas A1' }, NOW),
    );
    assert.equal(firstTask.ok, true);

    const inFlightA2 = queue.commit((state) =>
      createTask(state, UID_A, 'task-a2', { ...TASK_INPUT, title: 'Tugas A2' }, NOW),
    );
    const queuedA3 = queue.commit((state) =>
      createTask(state, UID_A, 'task-a3', { ...TASK_INPUT, title: 'Tugas A3' }, NOW),
    );
    await tick();
    queue.setSession(UID_B);
    releaseGate();

    const resultA2 = await inFlightA2;
    assert.equal(resultA2.ok, true);
    const resultA3 = await queuedA3;
    assert.equal(resultA3.ok, false);
    assert.equal(resultA3.error, SESSION_CHANGED_ERROR);

    const bTask = await queue.commit((state) =>
      createTask(state, UID_B, 'task-b1', { ...TASK_INPUT, title: 'Tugas B1' }, NOW),
    );
    assert.equal(bTask.ok, true);

    const stored = await repository.load();
    assert.deepEqual(
      scopeState(stored.state, UID_A).tasks.map((task) => task.id).sort(),
      ['task-a1', 'task-a2'],
    );
    assert.deepEqual(
      scopeState(stored.state, UID_B).tasks.map((task) => task.id),
      ['task-b1'],
    );
    assert.equal(
      scopeState(stored.state, UID_A).syncQueue.every((op) => op.ownerUid === UID_A),
      true,
    );
    assert.equal(
      scopeState(stored.state, UID_B).syncQueue.every((op) => op.ownerUid === UID_B),
      true,
    );
    assert.equal(scopeState(stored.state, null).syncQueue.length, 0);

    queue.setSession(null);
    assert.equal(queue.getSessionUid(), null);
  } finally {
    executor.close();
  }
});

test('logout membatalkan pendingRetry sesi lama tanpa menghapus antrean tersimpan', async () => {
  const executor = createNodeSqliteExecutor();
  try {
    const repository = createSqliteStorageRepository(async () => executor);
    const initial = makeAccountState(UID_A);
    assert.equal(await repository.save(initial), true);
    const queue = new CommitQueue({
      raw: initial,
      save: (state) => repository.save(state),
      nextId: nextOperationId(),
    });
    queue.setSession(UID_A);
    executor.faults.throwOnKvWrite = 1;
    const failed = await queue.commit((state) =>
      createTask(state, UID_A, 'task-fail', TASK_INPUT, NOW),
    );
    assert.equal(failed.ok, false);
    assert.equal(queue.hasPendingRetry(), true);

    queue.setSession(null);
    assert.equal(queue.hasPendingRetry(), false);
    assert.equal(queue.getSessionUid(), null);
    const stored = await repository.load();
    assert.equal(stored.state.tasks.length, 0);
    assert.equal(stored.state.syncQueue.length, 0);
  } finally {
    executor.close();
  }
});
