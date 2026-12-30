import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCommit, NO_ACCOUNT_ERROR, planCommit, STORAGE_ERROR } from '../src/core/commit.ts';
import { BLOCKED_ERROR, CommitQueue, SESSION_CHANGED_ERROR } from '../src/application/commitQueue.ts';
import { DomainRuleError } from '../src/core/errors.ts';
import {
  createConfigErrorAuth,
  INCOMPLETE_CONFIG_ERROR,
  PREVIEW_NOTICE_DEV_FALLBACK,
  PREVIEW_NOTICE_EXPLICIT,
  PRODUCTION_DEMO_PROJECT_ERROR,
  PRODUCTION_EMULATOR_ERROR,
  PRODUCTION_PREVIEW_ERROR,
  resolveAuthConfig,
  type AuthRuntimeConfig,
} from '../src/core/auth/config.ts';
import { mapAuthError } from '../src/core/auth/types.ts';
import { emptyState, type AppState, type User } from '../src/core/types.ts';
import { balanceOf, walletBalances } from '../src/core/finance.ts';
import { createTask, deleteTask, toggleTaskDone, updateTask } from '../src/core/commands/taskCommands.ts';
import { createSubject, deleteSubject, toggleSubjectArchive, updateSubject } from '../src/core/commands/subjectCommands.ts';
import { createClass, deleteClass, updateClass } from '../src/core/commands/scheduleCommands.ts';
import {
  createCategory,
  createTransaction,
  deleteTransaction,
  removeOrArchiveCategory,
  updateCategory,
  updateTransaction,
} from '../src/core/commands/transactionCommands.ts';
import { saveOpeningBalance, transferWallet } from '../src/core/commands/walletCommands.ts';
import { saveBudget } from '../src/core/commands/budgetCommands.ts';
import { saveProfile } from '../src/core/commands/profileCommands.ts';
import { loadState, STORAGE_KEY, webStorageRepository } from '../src/infrastructure/web/storageRepository.ts';
import { scopeState } from '../src/core/access.ts';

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

/* ---------------- Auth runtime config (murni) ---------------- */

const firebaseDemo = {
  apiKey: 'demo-api-key',
  authDomain: 'demo-manxtask.firebaseapp.com',
  projectId: 'demo-manxtask',
  appId: '1:000000000000:web:0000000000000000000000',
};
const firebaseProd = { ...firebaseDemo, apiKey: 'nilai-api-key-rahasia', projectId: 'manxtask-prod' };

function authConfig(partial: Partial<AuthRuntimeConfig> = {}): AuthRuntimeConfig {
  return {
    prod: false,
    emulatorRequested: false,
    firebase: { apiKey: '', authDomain: '', projectId: '', appId: '' },
    ...partial,
  };
}

test('resolveAuthConfig: pengembangan memilih firebase atau preview dengan label eksplisit', () => {
  assert.deepEqual(resolveAuthConfig(authConfig()), { kind: 'preview', notice: PREVIEW_NOTICE_DEV_FALLBACK });
  assert.deepEqual(resolveAuthConfig(authConfig({ mode: 'preview', firebase: firebaseDemo })), { kind: 'preview', notice: PREVIEW_NOTICE_EXPLICIT });
  assert.deepEqual(resolveAuthConfig(authConfig({ emulatorRequested: true })), { kind: 'preview', notice: PREVIEW_NOTICE_DEV_FALLBACK });

  const devFirebase = resolveAuthConfig(authConfig({ emulatorRequested: true, firebase: firebaseDemo }));
  assert.equal(devFirebase.kind, 'firebase');
  if (devFirebase.kind === 'firebase') {
    assert.equal(devFirebase.emulator, true);
    assert.equal(devFirebase.config.projectId, 'demo-manxtask');
  }
});

test('resolveAuthConfig: produksi fail-closed menolak emulator, project demo, dan konfigurasi tidak lengkap', () => {
  assert.deepEqual(resolveAuthConfig(authConfig({ prod: true, emulatorRequested: true, firebase: firebaseProd })), { kind: 'error', error: PRODUCTION_EMULATOR_ERROR });
  assert.deepEqual(resolveAuthConfig(authConfig({ prod: true, firebase: { ...firebaseProd, projectId: 'demo-manxtask' } })), { kind: 'error', error: PRODUCTION_DEMO_PROJECT_ERROR });
  assert.deepEqual(resolveAuthConfig(authConfig({ prod: true, firebase: { ...firebaseProd, appId: '' } })), { kind: 'error', error: INCOMPLETE_CONFIG_ERROR });
  assert.deepEqual(resolveAuthConfig(authConfig({ prod: true })), { kind: 'error', error: INCOMPLETE_CONFIG_ERROR });

  const prodOk = resolveAuthConfig(authConfig({ prod: true, firebase: firebaseProd }));
  assert.equal(prodOk.kind, 'firebase');
  if (prodOk.kind === 'firebase') {
    assert.equal(prodOk.emulator, false);
    assert.equal(prodOk.config.projectId, 'manxtask-prod');
  }

  assert.deepEqual(resolveAuthConfig(authConfig({ prod: true, emulatorRequested: true, mode: 'preview', firebase: firebaseProd })), {
    kind: 'error',
    error: PRODUCTION_EMULATOR_ERROR,
  });
  assert.deepEqual(resolveAuthConfig(authConfig({ prod: true, mode: 'preview', firebase: firebaseProd })), {
    kind: 'error',
    error: PRODUCTION_PREVIEW_ERROR,
  });
});

test('resolveAuthConfig: mode tidak dikenal dan config parsial adalah configuration error tanpa membocorkan nilai', () => {
  const invalidMode = resolveAuthConfig(authConfig({ mode: 'ajaib', firebase: firebaseProd }));
  assert.equal(invalidMode.kind, 'error');
  if (invalidMode.kind === 'error') {
    assert.match(invalidMode.error, /VITE_AUTH_MODE tidak dikenal/);
    assert.equal(invalidMode.error.includes(firebaseProd.apiKey), false);
  }

  const partial = resolveAuthConfig(authConfig({ firebase: { apiKey: firebaseProd.apiKey, authDomain: '', projectId: '', appId: '' } }));
  assert.equal(partial.kind, 'error');
  if (partial.kind === 'error') {
    assert.equal(partial.error, INCOMPLETE_CONFIG_ERROR);
    assert.equal(partial.error.includes(firebaseProd.apiKey), false);
  }
});

test('createConfigErrorAuth menolak semua operasi masuk dengan auth/config-invalid', async () => {
  const adapter = createConfigErrorAuth('Konfigurasi uji tidak valid');
  assert.equal(adapter.kind, 'firebase');
  assert.equal(await adapter.init(), null);
  assert.equal(adapter.currentUser(), null);
  const attempts = [
    () => adapter.signIn('a@b.test', '123456'),
    () => adapter.signUp('a@b.test', '123456'),
    () => adapter.resetPassword('a@b.test'),
  ];
  for (const attempt of attempts) {
    let caught: unknown;
    try {
      await attempt();
    } catch (error) {
      caught = error;
    }
    assert.ok(caught);
    const mapped = mapAuthError(caught);
    assert.equal(mapped.code, 'auth/config-invalid');
    assert.equal(mapped.message, 'Konfigurasi uji tidak valid');
  }
});

/* ---------------- Application command builders ---------------- */

test('taskCommands: buat, ubah, selesai/buka, hapus, dan ID draf tetap', () => {
  let state = accountState(A, 'Akun A');
  state = createTask(
    state,
    A,
    'draft-1',
    { title: ' Belajar ', dueAt: '2026-12-24T10:00:00.000Z', priority: 'tinggi', notes: ' catatan ' },
    '2026-12-23T10:00:00.000Z',
  );
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].title, 'Belajar');
  assert.equal(state.tasks[0].notes, 'catatan');
  assert.equal(state.tasks[0].ownerUid, A);
  assert.equal(state.tasks[0].status, 'belum');

  state = toggleTaskDone(state, 'draft-1', '2026-12-23T11:00:00.000Z');
  assert.equal(state.tasks[0].status, 'selesai');
  assert.equal(state.tasks[0].completedAt, '2026-12-23T11:00:00.000Z');

  state = toggleTaskDone(state, 'draft-1', '2026-12-23T12:00:00.000Z');
  assert.equal(state.tasks[0].status, 'belum');
  assert.equal(state.tasks[0].completedAt, undefined);

  // Simpan ulang dengan draft ID sama: tidak menduplikasi, createdAt tetap.
  state = createTask(state, A, 'draft-1', { title: 'Belajar lagi', dueAt: '2026-12-25T10:00:00.000Z', priority: 'sedang' }, '2026-12-23T13:00:00.000Z');
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].title, 'Belajar lagi');
  assert.equal(state.tasks[0].createdAt, '2026-12-23T10:00:00.000Z');
  assert.equal(state.tasks[0].updatedAt, '2026-12-23T13:00:00.000Z');

  state = updateTask(state, 'draft-1', { title: 'Edit', dueAt: '2026-12-26T10:00:00.000Z', priority: 'rendah' }, '2026-12-23T14:00:00.000Z');
  assert.equal(state.tasks[0].title, 'Edit');
  assert.equal(state.tasks[0].updatedAt, '2026-12-23T14:00:00.000Z');

  state = deleteTask(state, 'draft-1', '2026-12-23T15:00:00.000Z');
  assert.equal(state.tasks[0].deletedAt, '2026-12-23T15:00:00.000Z');
});

test('subjectCommands: buat, ubah, arsip/pulihkan, hapus', () => {
  let state = accountState(A, 'Akun A');
  state = createSubject(state, A, 'sub-1', { name: ' Algoritma ', instructorName: ' Bu Dina ' }, TS);
  assert.equal(state.subjects[0].name, 'Algoritma');
  assert.equal(state.subjects[0].instructorName, 'Bu Dina');

  state = updateSubject(state, 'sub-1', { name: 'Algoritma 2', instructorName: '   ' }, '2026-12-23T00:00:00.000Z');
  assert.equal(state.subjects[0].name, 'Algoritma 2');
  assert.equal(state.subjects[0].instructorName, undefined);

  state = toggleSubjectArchive(state, 'sub-1', '2026-12-23T00:01:00.000Z');
  assert.equal(state.subjects[0].archivedAt, '2026-12-23T00:01:00.000Z');
  state = toggleSubjectArchive(state, 'sub-1', '2026-12-23T00:02:00.000Z');
  assert.equal(state.subjects[0].archivedAt, undefined);

  state = deleteSubject(state, 'sub-1', '2026-12-23T00:03:00.000Z');
  assert.equal(state.subjects[0].deletedAt, '2026-12-23T00:03:00.000Z');
});

test('scheduleCommands: buat, ubah, hapus', () => {
  let state = accountState(A, 'Akun A');
  state = createClass(
    state,
    A,
    'cls-1',
    { subjectId: 'sub-1', weekday: 1, startLocalTime: '08:00', endLocalTime: '09:40', room: ' Lab 02 ', instructorOverride: ' ', reminderLeadMinutes: 15 },
    TS,
  );
  assert.equal(state.classes.length, 1);
  assert.equal(state.classes[0].room, 'Lab 02');
  assert.equal(state.classes[0].instructorOverride, undefined);
  assert.equal(state.classes[0].reminderLeadMinutes, 15);

  state = updateClass(state, 'cls-1', { subjectId: 'sub-1', weekday: 2, startLocalTime: '10:00', endLocalTime: '11:40' }, '2026-12-23T00:00:00.000Z');
  assert.equal(state.classes[0].weekday, 2);
  assert.equal(state.classes[0].room, undefined);

  state = deleteClass(state, 'cls-1', '2026-12-23T00:01:00.000Z');
  assert.equal(state.classes[0].deletedAt, '2026-12-23T00:01:00.000Z');
});

test('transactionCommands: buat, ubah, hapus transaksi memperbarui saldo', () => {
  let state = accountState(A, 'Akun A');
  state.walletSetupsByOwner = { [A]: { openingCash: 100_000, openingCashless: 500_000 } };

  state = createTransaction(
    state,
    A,
    'tx-1',
    { type: 'income', amountMinor: 50_000, categoryId: 'cat-1', occurredAt: '2026-12-10T10:00:00.000Z', paymentType: 'cash', note: ' gaji ' },
    TS,
  );
  assert.equal(state.transactions[0].note, 'gaji');
  assert.equal(state.transactions[0].currencyCode, 'IDR');
  assert.equal(balanceOf(state, A), 650_000);

  state = updateTransaction(
    state,
    'tx-1',
    { type: 'expense', amountMinor: 20_000, categoryId: 'cat-1', occurredAt: '2026-12-10T10:00:00.000Z', paymentType: 'cashless' },
    '2026-12-23T00:00:00.000Z',
  );
  assert.equal(balanceOf(state, A), 580_000);

  state = deleteTransaction(state, 'tx-1', '2026-12-23T00:01:00.000Z');
  assert.equal(balanceOf(state, A), 600_000);
});

test('transactionCommands: kategori dipakai diarsipkan, tidak dipakai dihapus, arsip dipulihkan', () => {
  let state = accountState(A, 'Akun A');
  state.walletSetupsByOwner = { [A]: { openingCash: 100_000, openingCashless: 0 } };
  state = createCategory(state, A, 'cat-1', { name: ' Makan ', transactionType: 'expense' }, TS);
  assert.equal(state.categories[0].name, 'Makan');
  state = updateCategory(state, 'cat-1', { name: 'Makan siang', transactionType: 'expense' }, '2026-12-23T00:00:00.000Z');
  assert.equal(state.categories[0].name, 'Makan siang');

  state = createTransaction(
    state,
    A,
    'tx-1',
    { type: 'expense', amountMinor: 25_000, categoryId: 'cat-1', occurredAt: '2026-12-10T10:00:00.000Z', paymentType: 'cash' },
    TS,
  );

  // Dipakai transaksi -> arsip.
  let next = removeOrArchiveCategory(state, 'cat-1', '2026-12-23T00:01:00.000Z');
  assert.equal(next.categories[0].archivedAt, '2026-12-23T00:01:00.000Z');
  assert.equal(next.categories[0].deletedAt, undefined);

  // Arsip -> pulihkan.
  next = removeOrArchiveCategory(next, 'cat-1', '2026-12-23T00:02:00.000Z');
  assert.equal(next.categories[0].archivedAt, undefined);

  // Transaksi dihapus -> kategori tidak dipakai -> dihapus.
  next = deleteTransaction(next, 'tx-1', '2026-12-23T00:03:00.000Z');
  next = removeOrArchiveCategory(next, 'cat-1', '2026-12-23T00:04:00.000Z');
  assert.equal(next.categories[0].deletedAt, '2026-12-23T00:04:00.000Z');
});

test('walletCommands: transfer memvalidasi saldo terbaru dan menolak dengan pesan domain', () => {
  let state = accountState(A, 'Akun A');
  state = saveOpeningBalance(state, A, { openingCash: 100_000, openingCashless: 50_000, startDate: '2026-12-23' });
  assert.deepEqual(walletBalances(state, A), { cash: 100_000, cashless: 50_000 });
  state.walletSetupsByOwner = { [A]: { openingCash: 100_000, openingCashless: 50_000 } };

  state = transferWallet(
    state,
    A,
    'tr-1',
    { fromWallet: 'cash', toWallet: 'cashless', amountMinor: 60_000, occurredAt: '2026-12-10T10:00:00.000Z' },
    TS,
  );
  assert.deepEqual(walletBalances(state, A), { cash: 40_000, cashless: 110_000 });

  // Saldo terbaru setelah transfer pertama: Cash hanya 40.000.
  assert.throws(
    () =>
      transferWallet(
        state,
        A,
        'tr-2',
        { fromWallet: 'cash', toWallet: 'cashless', amountMinor: 50_000, occurredAt: '2026-12-10T10:00:00.000Z' },
        TS,
      ),
    (error: unknown) => error instanceof DomainRuleError && error.message === 'Saldo Cash tidak cukup (Rp40.000)',
  );
  assert.throws(
    () =>
      transferWallet(
        state,
        A,
        'tr-3',
        { fromWallet: 'cash', toWallet: 'cash', amountMinor: 10_000, occurredAt: '2026-12-10T10:00:00.000Z' },
        TS,
      ),
    /Dompet asal dan tujuan harus berbeda/,
  );

  // planCommit mengubah penolakan command menjadi hasil error yang dapat ditampilkan.
  const plan = planCommit(
    state,
    (s) =>
      transferWallet(
        s,
        A,
        'tr-2',
        { fromWallet: 'cash', toWallet: 'cashless', amountMinor: 50_000, occurredAt: '2026-12-10T10:00:00.000Z' },
        '2026-12-23T00:00:00.000Z',
      ),
    { uid: A },
  );
  assert.equal(plan.ok, false);
  assert.equal(plan.error, 'Saldo Cash tidak cukup (Rp40.000)');
  assert.equal(plan.state, state);
  assert.equal(plan.candidate, undefined);
  assert.equal(state.transfers.length, 1);
});

test('budgetCommands: satu anggaran per bulan per akun', () => {
  let state = accountState(A, 'Akun A');
  state = saveBudget(state, A, 'draft-b', { periodYearMonth: '2026-12', limitMinor: 500_000 }, TS);
  assert.equal(state.budgets.length, 1);
  assert.equal(state.budgets[0].limitMinor, 500_000);

  state = saveBudget(state, A, 'draft-lain', { periodYearMonth: '2026-12', limitMinor: 600_000 }, '2026-12-23T00:00:00.000Z');
  assert.equal(state.budgets.length, 1);
  assert.equal(state.budgets[0].id, 'draft-b');
  assert.equal(state.budgets[0].limitMinor, 600_000);

  state = saveBudget(state, A, 'draft-b2', { periodYearMonth: '2026-11', limitMinor: 400_000 }, '2026-12-23T00:01:00.000Z');
  assert.equal(state.budgets.length, 2);
});

test('profileCommands: hanya mengubah profil uid yang diminta', () => {
  let state = accountState(A, 'Akun A');
  state.users.push(account(B, 'Akun B'));
  state = saveProfile(state, A, { displayName: 'Nama Baru', studentType: 'siswa' }, TS);
  assert.equal(state.users[0].displayName, 'Nama Baru');
  assert.equal(state.users[0].studentType, 'siswa');
  assert.equal(state.users[1].displayName, 'Akun B');
  assert.equal(state.users[1].studentType, 'mahasiswa');
});

/* ---------------- Async storage + concurrency (Phase 5B) ---------------- */

function defer<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createControlledStorage() {
  const calls: Array<{ state: AppState; deferred: ReturnType<typeof defer<boolean>> }> = [];
  let mode: 'manual' | 'ok' | 'fail' | 'reject' = 'manual';
  const save = (state: AppState): Promise<boolean> => {
    if (mode === 'ok') return Promise.resolve(true);
    if (mode === 'fail') return Promise.resolve(false);
    if (mode === 'reject') return Promise.reject(new Error('penyimpanan gagal'));
    const d = defer<boolean>();
    calls.push({ state, deferred: d });
    return d.promise;
  };
  return {
    calls,
    save,
    setMode(next: typeof mode) {
      mode = next;
    },
    resolveNext(ok = true) {
      const call = calls.shift();
      if (!call) throw new Error('tidak ada penulisan yang menunggu');
      call.deferred.resolve(ok);
    },
  };
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function makeQueue(raw: AppState, save: (state: AppState) => Promise<boolean>, startId = 0) {
  let counter = startId;
  const queue = new CommitQueue({
    raw,
    save,
    now: () => TS,
    nextId: () => `op-${++counter}`,
  });
  queue.setSession(A);
  return queue;
}

function addTask(draftId: string, title = 'Tugas', ownerUid = A) {
  return (s: AppState): AppState =>
    createTask(s, ownerUid, draftId, { title, dueAt: '2026-12-24T10:00:00.000Z', priority: 'sedang' }, TS);
}

function addTransaction(draftId: string, amountMinor: number, type: 'income' | 'expense' = 'expense') {
  return (s: AppState): AppState =>
    createTransaction(
      s,
      A,
      draftId,
      { type, amountMinor, categoryId: 'cat-1', occurredAt: '2026-12-10T10:00:00.000Z', paymentType: 'cash' },
      TS,
    );
}

function addTransfer(draftId: string, amountMinor: number) {
  return (s: AppState): AppState =>
    transferWallet(s, A, draftId, { fromWallet: 'cash', toWallet: 'cashless', amountMinor, occurredAt: TS }, TS);
}

test('concurrency 1-2: dua commit bersamaan diserialkan dan dua transaksi ber-ID beda tidak saling menimpa', async () => {
  const storage = createControlledStorage();
  const initial = accountState(A, 'Akun A');
  initial.walletSetupsByOwner = { [A]: { openingCash: 100_000, openingCashless: 0 } };
  const queue = makeQueue(initial, storage.save);

  const p1 = queue.commit(addTransaction('tx-1', 10_000, 'expense'));
  const p2 = queue.commit(addTransaction('tx-2', 5_000, 'income'));
  await flush();

  // Hanya satu penulisan berjalan.
  assert.equal(storage.calls.length, 1);
  assert.deepEqual(storage.calls[0].state.transactions.map((t) => t.id), ['tx-1']);

  storage.resolveNext(true);
  const r1 = await p1;
  await flush();

  // Penulisan kedua direncanakan dari state yang sudah memuat tx-1.
  assert.equal(storage.calls.length, 1);
  assert.deepEqual(storage.calls[0].state.transactions.map((t) => t.id), ['tx-1', 'tx-2']);

  storage.resolveNext(true);
  const r2 = await p2;
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.deepEqual(queue.getRaw().transactions.map((t) => t.id), ['tx-1', 'tx-2']);
  assert.equal(queue.getRaw().syncQueue.length, 2);
  assert.deepEqual(queue.getRaw().syncQueue.map((op) => op.entityId), ['tx-1', 'tx-2']);
});

test('concurrency 3: dua transfer bersamaan melebihi saldo gabungan, hanya satu yang tersimpan', async () => {
  const raw = accountState(A, 'Akun A');
  raw.walletSetupsByOwner = { [A]: { openingCash: 100_000, openingCashless: 0 } };
  const storage = createControlledStorage();
  const queue = makeQueue(raw, storage.save);

  const p1 = queue.commit(addTransfer('tr-1', 60_000));
  const p2 = queue.commit(addTransfer('tr-2', 60_000));
  await flush();
  assert.equal(storage.calls.length, 1);

  storage.resolveNext(true);
  const r1 = await p1;
  await flush();
  // Transfer kedua ditolak validasi saldo terbaru sebelum ada penulisan.
  assert.equal(storage.calls.length, 0);
  const r2 = await p2;

  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
  assert.equal(r2.error, 'Saldo Cash tidak cukup (Rp40.000)');
  assert.equal(queue.getRaw().transfers.length, 1);
  assert.deepEqual(walletBalances(queue.getRaw(), A), { cash: 40_000, cashless: 60_000 });
  assert.equal(queue.getRaw().syncQueue.length, 1);
});

test('concurrency 4: double click tombol simpan tidak membuat data atau operasi ganda', async () => {
  const storage = createControlledStorage();
  const queue = makeQueue(accountState(A, 'Akun A'), storage.save);

  const p1 = queue.commit(addTask('draft-1', 'Sekali simpan'));
  const p2 = queue.commit(addTask('draft-1', 'Sekali simpan'));
  await flush();
  storage.resolveNext(true);
  const r1 = await p1;
  await flush();
  // Rencana kedua identik dengan state committed, jadi tidak ada penulisan.
  assert.equal(storage.calls.length, 0);
  const r2 = await p2;

  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
});

test('concurrency 5: retry setelah persistence gagal menyimpan tepat satu kali', async () => {
  const storage = createControlledStorage();
  const queue = makeQueue(accountState(A, 'Akun A'), storage.save);

  const p1 = queue.commit(addTask('draft-x', 'Gagal dulu'));
  await flush();
  storage.resolveNext(false);
  const failed = await p1;
  assert.equal(failed.ok, false);
  assert.equal(failed.error, STORAGE_ERROR);
  assert.equal(queue.getRaw().tasks.length, 0);
  assert.equal(queue.getRaw().syncQueue.length, 0);

  const retryPromise = queue.retry();
  await flush();
  assert.equal(storage.calls.length, 1);
  storage.resolveNext(true);
  const retry = await retryPromise;
  assert.equal(retry.outcome, 'saved');
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
  assert.equal(queue.getLastError(), null);
});

test('concurrency 6: retry setelah perubahan lain berhasil direncanakan ulang di atas state terbaru', async () => {
  const storage = createControlledStorage();
  const queue = makeQueue(accountState(A, 'Akun A'), storage.save);

  const pX = queue.commit(addTask('draft-x', 'X'));
  await flush();
  storage.resolveNext(false);
  await pX;
  assert.equal(queue.getRaw().tasks.length, 0);

  // Perubahan lain berhasil sementara X masih menunggu retry.
  const pY = queue.commit(addTask('draft-y', 'Y'));
  await flush();
  storage.resolveNext(true);
  const rY = await pY;
  assert.equal(rY.ok, true);
  assert.deepEqual(queue.getRaw().tasks.map((t) => t.id), ['draft-y']);

  const retryPromise = queue.retry();
  await flush();
  assert.equal(storage.calls.length, 1);
  assert.deepEqual(storage.calls[0].state.tasks.map((t) => t.id), ['draft-y', 'draft-x']);
  storage.resolveNext(true);
  const retry = await retryPromise;
  assert.equal(retry.outcome, 'saved');
  assert.deepEqual(queue.getRaw().tasks.map((t) => t.id), ['draft-y', 'draft-x']);
  assert.equal(queue.getRaw().syncQueue.length, 2);
});

test('concurrency 7: logout ketika persistence berlangsung, commit yang sedang jalan selesai, yang antre ditolak', async () => {
  const storage = createControlledStorage();
  const queue = makeQueue(accountState(A, 'Akun A'), storage.save);

  const inFlight = queue.commit(addTask('draft-a', 'Sedang disimpan'));
  const queued = queue.commit(addTask('draft-b', 'Antre'));
  await flush();
  assert.equal(storage.calls.length, 1);

  queue.setSession(null); // logout saat penulisan pertama masih berlangsung
  storage.resolveNext(true);

  const r1 = await inFlight;
  await flush();
  const r2 = await queued;
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
  assert.equal(r2.error, SESSION_CHANGED_ERROR);
  assert.equal(storage.calls.length, 0);
  assert.deepEqual(queue.getRaw().tasks.map((t) => t.id), ['draft-a']);

  // Tanpa sesi, commit baru ditolak tanpa mengubah state.
  const noSession = await queue.commit(addTask('draft-c', 'Tanpa sesi'));
  assert.equal(noSession.ok, false);
  assert.equal(noSession.error, NO_ACCOUNT_ERROR);
  assert.deepEqual(queue.getRaw().tasks.map((t) => t.id), ['draft-a']);
});

test('concurrency 8-9: pergantian akun saat commit berlangsung tidak membocorkan operasi A ke tampilan B', async () => {
  const raw = twoAccountState();
  const storage = createControlledStorage();
  const queue = makeQueue(raw, storage.save);

  const inFlight = queue.commit(addTask('draft-a', 'Milik A'));
  await flush();
  queue.setSession(B); // ganti akun saat penulisan A belum selesai
  storage.resolveNext(true);
  const r1 = await inFlight;
  assert.equal(r1.ok, true);

  // State mentah memuat data A, proyeksi B tidak melihatnya.
  assert.equal(queue.getRaw().tasks.some((t) => t.id === 'draft-a' && t.ownerUid === A), true);
  assert.equal(scopeState(queue.getRaw(), B).tasks.some((t) => t.id === 'draft-a'), false);
  assert.equal(scopeState(queue.getRaw(), A).tasks.some((t) => t.id === 'draft-a'), true);

  // Commit berikutnya sebagai B hanya mengubah data B.
  const pB = queue.commit(addTask('draft-b', 'Milik B', B));
  await flush();
  storage.resolveNext(true);
  const rB = await pB;
  assert.equal(rB.ok, true);
  const scopedB = scopeState(queue.getRaw(), B);
  const scopedA = scopeState(queue.getRaw(), A);
  assert.equal(scopedB.tasks.some((t) => t.id === 'draft-a'), false);
  assert.equal(scopedB.tasks.some((t) => t.id === 'draft-b' && t.ownerUid === B), true);
  assert.equal(scopedA.tasks.some((t) => t.id === 'draft-b'), false);
  assert.equal(scopedA.tasks.some((t) => t.id === 'draft-a'), true);
  assert.equal(scopedB.syncQueue.every((op) => op.ownerUid === B), true);
  assert.equal(scopedA.syncQueue.every((op) => op.ownerUid === A), true);
});

test('concurrency 10: persistence lambat tidak mengubah state sebelum penulisan selesai', async () => {
  const storage = createControlledStorage();
  const queue = makeQueue(accountState(A, 'Akun A'), storage.save);

  const promise = queue.commit(addTask('draft-slow', 'Lambat'));
  await flush();
  assert.equal(queue.isBusy(), true);
  assert.equal(queue.getRaw().tasks.length, 0, 'state committed belum berubah');
  let settled = false;
  void promise.then(() => {
    settled = true;
  });
  await flush();
  assert.equal(settled, false, 'commit belum selesai sebelum save resolve');

  storage.resolveNext(true);
  const result = await promise;
  assert.equal(result.ok, true);
  assert.equal(queue.isBusy(), false);
  assert.equal(queue.getRaw().tasks.length, 1);
});

test('concurrency 11: persistence gagal (false maupun reject) tidak mengubah state dan tidak melempar error', async () => {
  for (const mode of ['fail', 'reject'] as const) {
    const storage = createControlledStorage();
    storage.setMode(mode);
    const queue = makeQueue(accountState(A, 'Akun A'), storage.save);
    const result = await queue.commit(addTask('draft-fail', 'Gagal'));
    assert.equal(result.ok, false);
    assert.equal(result.error, STORAGE_ERROR);
    assert.equal(queue.getRaw().tasks.length, 0);
    assert.equal(queue.getRaw().syncQueue.length, 0);
    assert.equal(queue.getLastError(), STORAGE_ERROR);
  }
});

test('concurrency 12: queue dan state konsisten setelah reload dari localStorage', async () => {
  const data = new Map<string, string>();
  const fakeStorage = {
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: fakeStorage, configurable: true });

  const queue = makeQueue(accountState(A, 'Akun A'), (state) => webStorageRepository.save(state));
  const result = await queue.commit(addTask('draft-reload', 'Bertahan setelah reload'));
  assert.equal(result.ok, true);

  const rawStored = JSON.parse(data.get(STORAGE_KEY) ?? '{}');
  assert.deepEqual(rawStored.tasks.map((t: { id: string }) => t.id), ['draft-reload']);
  assert.equal(rawStored.syncQueue.length, 1);
  assert.equal(rawStored.syncQueue[0].ownerUid, A);

  // Seperti reload: loadState membaca ulang data yang sama.
  const loaded = loadState();
  assert.equal(loaded.corrupt, false);
  assert.deepEqual(loaded.state.tasks.map((t) => t.id), ['draft-reload']);
  assert.equal(loaded.state.syncQueue.length, 1);
  assert.equal(loaded.state.syncQueue[0].entityType, 'task');
});

test('concurrency 13: data dan pending operations tidak pernah partial commit', async () => {
  const storage = createControlledStorage();
  const queue = makeQueue(accountState(A, 'Akun A'), storage.save);

  // Gagal: tidak ada entitas maupun operasi pending yang terlihat.
  const p1 = queue.commit(addTask('draft-1', 'Partial?'));
  await flush();
  storage.resolveNext(false);
  const failed = await p1;
  assert.equal(failed.ok, false);
  assert.equal(queue.getRaw().tasks.length, 0);
  assert.equal(queue.getRaw().syncQueue.length, 0);

  // Berhasil: kandidat yang ditulis memuat entitas DAN operasi pending sekaligus.
  const p2 = queue.commit(addTask('draft-1', 'Partial?'));
  await flush();
  assert.equal(storage.calls.length, 1);
  assert.equal(storage.calls[0].state.tasks.length, 1);
  assert.equal(storage.calls[0].state.syncQueue.length, 1);
  assert.equal(storage.calls[0].state.syncQueue[0].entityId, 'draft-1');
  storage.resolveNext(true);
  const ok = await p2;
  assert.equal(ok.ok, true);
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
});

test('queue: data rusak menahan penulisan, retry ditolak setelah sesi berubah, dan commit antre sesi lama ditolak', async () => {
  const storage = createControlledStorage();
  storage.setMode('ok');
  const blocked = makeQueue(accountState(A, 'Akun A'), storage.save);
  // Simulasikan load corrupt lewat opsi blocked.
  const blockedQueue = new CommitQueue({
    raw: accountState(A, 'Akun A'),
    blocked: true,
    save: storage.save,
    now: () => TS,
  });
  blockedQueue.setSession(A);
  const blockedResult = await blockedQueue.commit(addTask('draft-blocked', 'Ditolak'));
  assert.equal(blockedResult.ok, false);
  assert.equal(blockedResult.error, BLOCKED_ERROR);
  assert.equal(blockedQueue.getRaw().tasks.length, 0);

  // Retry setelah sesi berubah tidak menulis apa pun.
  storage.setMode('manual');
  const queue = blocked; // queue normal
  const p1 = queue.commit(addTask('draft-1', 'Gagal'));
  await flush();
  storage.resolveNext(false);
  await p1;
  queue.setSession(B);
  const retry = await queue.retry();
  assert.equal(retry.outcome, 'failed');
  assert.equal(storage.calls.length, 0);

  // Commit yang antre sebelum pergantian sesi ditolak saat gilirannya tiba.
  storage.setMode('manual');
  queue.setSession(A);
  const pOld = queue.commit(addTask('draft-old', 'Sesi lama'));
  const pNew = queue.commit(addTask('draft-new', 'Sesi baru'));
  queue.setSession(B);
  await flush();
  // pOld mulai sebelum pergantian? pOld adalah job pertama, tetapi setSession terjadi
  // sebelum microtask job berjalan sehingga generation sudah berubah -> ditolak.
  const rOld = await pOld;
  const rNew = await pNew;
  assert.equal(rOld.ok, false);
  assert.equal(rOld.error, SESSION_CHANGED_ERROR);
  assert.equal(rNew.ok, false);
  assert.equal(rNew.error, SESSION_CHANGED_ERROR);
  assert.equal(storage.calls.length, 0);
});

test('mapAuthError memetakan kode error Firebase native baru ke pesan Indonesia', () => {
  const expected = new Map<string, string>([
    ['auth/internal-error', 'Layanan autentikasi sedang bermasalah. Coba lagi beberapa saat lagi.'],
    ['auth/timeout', 'Permintaan masuk terlalu lama. Periksa koneksi lalu coba lagi.'],
    ['auth/quota-exceeded', 'Batas percobaan habis. Coba lagi nanti.'],
    ['auth/missing-email', 'Email perlu diisi.'],
    ['auth/account-exists-with-different-credential', 'Email ini sudah terdaftar dengan metode masuk lain. Masuk dengan metode tersebut lalu coba lagi.'],
    ['auth/provider-already-linked', 'Akun ini sudah terhubung dengan Google.'],
    ['auth/credential-already-in-use', 'Akun Google ini sudah terhubung ke akun lain.'],
    ['auth/email-change-needs-verification', 'Email baru perlu diverifikasi terlebih dahulu.'],
    ['auth/tenant-id-mismatch', 'Konfigurasi akun tidak cocok. Hubungi pengelola aplikasi.'],
    ['auth/cancelled-popup-request', 'Proses masuk dibatalkan. Coba lagi.'],
    ['auth/popup-closed-by-user', 'Jendela masuk ditutup sebelum selesai. Coba lagi.'],
    ['auth/popup-blocked', 'Jendela masuk diblokir. Izinkan popup lalu coba lagi.'],
    ['auth/unknown', 'Autentikasi gagal. Coba lagi.'],
  ]);
  for (const [code, message] of expected) {
    const mapped = mapAuthError(Object.assign(new Error('Firebase error'), { code }));
    assert.equal(mapped.code, code);
    assert.equal(mapped.message, message);
  }
});

test('resolveAuthConfig memakai label env native bila diberikan', () => {
  const labels = {
    envVars: 'EXPO_PUBLIC_FIREBASE_API_KEY, EXPO_PUBLIC_FIREBASE_PROJECT_ID, EXPO_PUBLIC_FIREBASE_APP_ID',
    emulatorVar: 'EXPO_PUBLIC_AUTH_EMULATOR',
    modeVar: 'EXPO_PUBLIC_AUTH_MODE',
  };
  const incomplete = resolveAuthConfig(
    {
      prod: false,
      mode: 'firebase',
      emulatorRequested: false,
      firebase: { apiKey: 'x', authDomain: '', projectId: '', appId: '' },
    },
    labels,
  );
  assert.equal(incomplete.kind, 'error');
  if (incomplete.kind === 'error') assert.match(incomplete.error, /EXPO_PUBLIC_FIREBASE_API_KEY/);

  const prodEmulator = resolveAuthConfig(
    {
      prod: true,
      mode: 'firebase',
      emulatorRequested: true,
      firebase: { apiKey: 'x', authDomain: '', projectId: 'manxtask-prod', appId: 'y' },
    },
    labels,
  );
  assert.equal(prodEmulator.kind, 'error');
  if (prodEmulator.kind === 'error') {
    assert.match(prodEmulator.error, /EXPO_PUBLIC_AUTH_EMULATOR/);
    assert.equal(prodEmulator.error.includes('=preview'), false);
  }

  const prodPreview = resolveAuthConfig(
    {
      prod: true,
      mode: 'preview',
      emulatorRequested: false,
      firebase: { apiKey: 'nilai-api-key-prod', authDomain: '', projectId: 'manxtask-prod', appId: 'y' },
    },
    labels,
  );
  assert.equal(prodPreview.kind, 'error');
  if (prodPreview.kind === 'error') {
    assert.match(prodPreview.error, /EXPO_PUBLIC_AUTH_MODE=preview/);
    assert.match(prodPreview.error, /tidak dapat dipakai pada build produksi/);
  }
});
