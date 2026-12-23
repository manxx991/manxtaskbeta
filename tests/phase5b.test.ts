import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCommit, planCommit, STORAGE_ERROR } from '../src/core/commit.ts';
import { DomainRuleError } from '../src/core/errors.ts';
import { emptyState, type AppState, type User } from '../src/core/types.ts';

/* ---------------- Helper data uji ---------------- */

const A = 'uid-a';
const B = 'uid-b';
const TS = '2026-12-01T00:00:00.000Z';
const base = { createdAt: TS, updatedAt: TS };

function account(id: string, name: string): User {
  return {
    ...base,
    id,
    ownerUid: id,
    displayName: name,
    email: `${name.replace(/\s+/g, '-').toLowerCase()}@manxtask.test`,
    studentType: 'mahasiswa',
    timezone: 'Asia/Jakarta',
    currencyCode: 'IDR',
  };
}

function accountState(id: string, name = 'Akun'): AppState {
  return { ...structuredClone(emptyState), currentUserId: id, users: [account(id, name)] };
}

function twoAccountState(): AppState {
  const state = accountState(A, 'Akun A');
  state.users.push(account(B, 'Akun B'));
  state.tasks = [
    { ...base, id: 'task-a', ownerUid: A, title: 'Tugas A', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' },
    { ...base, id: 'task-b', ownerUid: B, title: 'Tugas B', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' },
  ];
  return state;
}

/* ---------------- planCommit murni ---------------- */

test('planCommit menghasilkan kandidat dan operasi pending tanpa menulis penyimpanan', () => {
  const state = accountState(A, 'Akun A');
  const plan = planCommit(
    state,
    (s) => ({
      ...s,
      tasks: [
        ...s.tasks,
        { ...base, id: 'task-1', ownerUid: A, title: 'Belajar', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' },
      ],
    }),
    { uid: A, now: () => '2026-12-23T10:00:00.000Z', nextId: () => 'op-1' },
  );
  assert.equal(plan.ok, true);
  assert.equal(plan.appended, 1);
  assert.equal(plan.state.tasks.length, 1);
  assert.equal(plan.candidate, plan.state);
  assert.equal(plan.state.syncQueue.length, 1);
  assert.equal(plan.state.syncQueue[0].operationId, 'op-1');
  assert.equal(plan.state.syncQueue[0].entityId, 'task-1');
  assert.equal(plan.state.syncQueue[0].ownerUid, A);
  assert.equal(plan.state.syncQueue[0].state, 'pending');
  // Base tidak dimutasi.
  assert.equal(state.tasks.length, 0);
  assert.equal(state.syncQueue.length, 0);
});

test('planCommit tanpa perubahan tidak menghasilkan kandidat', () => {
  const state = accountState(A, 'Akun A');
  const plan = planCommit(state, (s) => s, { uid: A });
  assert.equal(plan.ok, true);
  assert.equal(plan.appended, 0);
  assert.equal(plan.candidate, undefined);
  assert.equal(plan.state, state);
});

test('planCommit menolak perubahan akun lain tanpa mengubah base', () => {
  const state = twoAccountState();
  const plan = planCommit(state, (s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === 'task-b' ? { ...t, title: 'Dibajak' } : t)) }), { uid: A });
  assert.equal(plan.ok, false);
  assert.match(plan.error ?? '', /akun lain/i);
  assert.equal(plan.state, state);
  assert.equal(plan.candidate, undefined);
  assert.equal(state.tasks.find((t) => t.id === 'task-b')?.title, 'Tugas B');
});

test('planCommit memetakan DomainRuleError menjadi pesan validasi yang dapat ditampilkan', () => {
  const state = accountState(A, 'Akun A');
  const plan = planCommit(
    state,
    () => {
      throw new DomainRuleError('Saldo Cash tidak cukup (Rp0)');
    },
    { uid: A },
  );
  assert.equal(plan.ok, false);
  assert.equal(plan.error, 'Saldo Cash tidak cukup (Rp0)');
  assert.equal(plan.state, state);
});

test('planCommit menolak tanpa akun aktif', () => {
  const state = accountState(A, 'Akun A');
  const plan = planCommit(state, (s) => ({ ...s, tasks: [] }), { uid: '' });
  assert.equal(plan.ok, false);
  assert.match(plan.error ?? '', /Tidak ada akun aktif/);
});

test('applyCommit memakai planCommit dan mempertahankan kandidat saat penyimpanan gagal', () => {
  const state = accountState(A, 'Akun A');
  const mutate = (s: AppState): AppState => ({
    ...s,
    tasks: [
      ...s.tasks,
      { ...base, id: 'task-1', ownerUid: A, title: 'Belajar', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' },
    ],
  });
  let savedCalls = 0;
  const failed = applyCommit(state, mutate, {
    uid: A,
    save: () => {
      savedCalls += 1;
      return false;
    },
  });
  assert.equal(savedCalls, 1);
  assert.equal(failed.ok, false);
  assert.equal(failed.error, STORAGE_ERROR);
  assert.equal(failed.state, state);
  assert.equal(failed.candidate?.tasks.length, 1);
  assert.equal(failed.candidate?.syncQueue.length, 1);

  let received: AppState | undefined;
  const saved = applyCommit(state, mutate, {
    uid: A,
    save: (candidate) => {
      received = candidate;
      return true;
    },
  });
  assert.equal(saved.ok, true);
  assert.equal(saved.state, received);
  assert.equal(saved.state.tasks.length, 1);
});
