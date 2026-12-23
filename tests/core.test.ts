import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balanceOf, budgetUsage, expenseByCategory, walletBalances } from '../src/core/finance.ts';
import { collisions, nextClass } from '../src/core/study.ts';
import { emptyState, type AppState } from '../src/core/types.ts';
import { parseAmount, validateTransfer } from '../src/core/money.ts';
import { migrateState } from '../src/core/migrate.ts';
import { applyCommit, STORAGE_ERROR } from '../src/core/commit.ts';
import { scopeState } from '../src/core/access.ts';
import { DEMO_BATCH_ID, hasDemo, removeDemo, seedDemo } from '../src/core/demo.ts';

const UID = 'u';

function fresh(): AppState {
  return { ...emptyState, currentUserId: UID, transactions: [], budgets: [], classes: [] };
}

function withWallet(state: AppState, openingCash: number): AppState {
  return { ...state, walletSetupsByOwner: { [UID]: { openingCash, openingCashless: 0 } } };
}

test('saldo dari transaksi valid, anggaran terlampaui tetap tercatat', () => {
  const state = fresh();
  const base = { ownerUid: UID, createdAt: '', updatedAt: '', currencyCode: 'IDR' as const, categoryId: 'c', paymentType: 'cash' as const };
  state.transactions = [
    { ...base, id: '1', type: 'income', amountMinor: 100_000, occurredAt: '2026-12-01T10:00:00.000Z' },
    { ...base, id: '2', type: 'expense', amountMinor: 550_000, occurredAt: '2026-12-02T10:00:00.000Z' },
    { ...base, id: '3', type: 'expense', amountMinor: 999, occurredAt: '2026-12-03T10:00:00.000Z', deletedAt: 'x' },
  ];
  state.budgets = [{ ...base, id: 'b', periodYearMonth: '2026-12', limitMinor: 500_000 }];

  assert.equal(balanceOf(state), -450_000);
  const usage = budgetUsage(state, '2026-12');
  assert.ok(usage);
  assert.equal(usage.used, 550_000);
  assert.equal(usage.over, true);
  assert.equal(usage.percent, 100);
  assert.deepEqual(expenseByCategory(state, '2026-12'), [{ categoryId: 'c', total: 550_000 }]);
});

test('transfer antar-dompet memindahkan saldo, total tidak berubah', () => {
  let state = fresh();
  const base = { ownerUid: UID, createdAt: '', updatedAt: '', currencyCode: 'IDR' as const, categoryId: 'c' };
  state = withWallet(state, 100_000);
  state.transactions = [{ ...base, id: '1', type: 'expense', amountMinor: 20_000, occurredAt: '2026-12-02T10:00:00.000Z', paymentType: 'cash' }];
  state.transfers = [{ ...base, id: 'tr', fromWallet: 'cash', toWallet: 'cashless', amountMinor: 50_000, occurredAt: '2026-12-03T10:00:00.000Z' }];

  const wallets = walletBalances(state);
  assert.equal(wallets.cash, 30_000);
  assert.equal(wallets.cashless, 50_000);
  assert.equal(balanceOf(state), 80_000);
  state.transfers = state.transfers.map((tr) => ({ ...tr, deletedAt: 'x' }));
  assert.deepEqual(walletBalances(state), { cash: 80_000, cashless: 0 });
});

test('nominal minus atau berformat ditolak apa adanya, bukan dipotong', () => {
  assert.deepEqual(parseAmount('-5000'), { ok: false, error: 'Nominal harus angka bulat tanpa tanda atau pemisah' });
  assert.equal(parseAmount('1.000').ok, false);
  assert.equal(parseAmount('0').ok, false);
  assert.deepEqual(parseAmount(' 25000 '), { ok: true, value: 25_000 });
  assert.deepEqual(parseAmount('0', { allowZero: true }), { ok: true, value: 0 });
  assert.equal(validateTransfer({ cash: 10_000, cashless: 0 }, 'cash', 'cash', '5000'), 'Dompet asal dan tujuan harus berbeda');
  assert.ok(validateTransfer({ cash: 10_000, cashless: 0 }, 'cash', 'cashless', '20000'));
});

test('migrasi v1 ke v2 memasang saldo ke pemilik tunggal dan idempoten', () => {
  const legacy = {
    version: 1,
    currentUserId: UID,
    users: [{ id: UID, displayName: 'U', email: 'u@example.com', studentType: 'mahasiswa', createdAt: '', updatedAt: '' }],
    subjects: [],
    tasks: [],
    classes: [],
    categories: [],
    transactions: [],
    budgets: [],
    walletSetup: { openingCash: 120_000, openingCashless: 30_000 },
    syncQueue: [],
    settings: { themePreference: 'dark', remindersEnabled: false, notificationPermission: 'default' },
  };
  const first = migrateState(legacy);
  assert.equal(first.corrupt, false);
  assert.equal(first.changed, true);
  assert.equal(first.legacyAttachedTo, UID);
  assert.equal(first.state.walletSetupsByOwner[UID].openingCash, 120_000);

  const second = migrateState(first.state);
  assert.equal(second.corrupt, false);
  assert.equal(second.changed, false);
  assert.deepEqual(second.state, first.state);

  const broken = migrateState({ version: 9, tasks: [] });
  assert.equal(broken.corrupt, true);
  assert.equal(broken.state.transactions.length, 0);
});

test('migrasi tanpa pemilik tunggal menyimpan saldo sebagai residue', () => {
  const outcome = migrateState({
    version: 1,
    currentUserId: null,
    users: [
      { id: 'a', displayName: 'A', email: '', studentType: 'siswa', createdAt: '', updatedAt: '' },
      { id: 'b', displayName: 'B', email: '', studentType: 'siswa', createdAt: '', updatedAt: '' },
    ],
    walletSetup: { openingCash: 50_000, openingCashless: 0 },
    settings: {},
  });
  assert.equal(outcome.corrupt, false);
  assert.equal(outcome.state.walletSetupsByOwner.a, undefined);
  assert.equal(outcome.state.legacy?.walletSetup.openingCash, 50_000);
});

test('scopeState menyembunyikan data akun lain di satu batas', () => {
  const full = fresh();
  full.tasks = [
    { id: 't1', ownerUid: UID, createdAt: '', updatedAt: '', title: 'Milik U', dueAt: '', priority: 'sedang', status: 'belum' },
    { id: 't2', ownerUid: 'lain', createdAt: '', updatedAt: '', title: 'Milik lain', dueAt: '', priority: 'sedang', status: 'belum' },
  ];
  full.walletSetupsByOwner = { [UID]: { openingCash: 1, openingCashless: 2 }, lain: { openingCash: 9, openingCashless: 9 } };
  const scoped = scopeState(full, UID);
  assert.deepEqual(scoped.tasks.map((t) => t.id), ['t1']);
  assert.deepEqual(Object.keys(scoped.walletSetupsByOwner), [UID]);
  assert.deepEqual(scopeState(full, null).tasks, []);
});

test('commit menolak perubahan akun lain dan mempertahankan kandidat saat gagal tulis', () => {
  const base = fresh();
  base.tasks = [{ id: 't1', ownerUid: 'lain', createdAt: '', updatedAt: '', title: 'Milik lain', dueAt: '', priority: 'sedang', status: 'belum' }];
  const violation = applyCommit(base, (s) => ({ ...s, tasks: s.tasks.map((t) => ({ ...t, title: 'Diubah' })) }), { uid: UID, save: () => true });
  assert.equal(violation.ok, false);
  assert.equal(violation.state, base);

  const failed = applyCommit(
    base,
    (s) => ({ ...s, tasks: [...s.tasks, { id: 't2', ownerUid: UID, createdAt: '', updatedAt: '', title: 'Baru', dueAt: '', priority: 'sedang', status: 'belum' }] }),
    { uid: UID, save: () => false },
  );
  assert.equal(failed.ok, false);
  assert.equal(failed.error, STORAGE_ERROR);
  assert.equal(failed.state, base);
  assert.ok(failed.candidate);
  assert.equal(failed.candidate?.tasks.length, 2);
  assert.equal(failed.candidate?.syncQueue.at(-1)?.entityId, 't2');

  const saved = applyCommit(
    base,
    (s) => ({ ...s, tasks: [...s.tasks, { id: 't3', ownerUid: UID, createdAt: '', updatedAt: '', title: 'Baru', dueAt: '', priority: 'sedang', status: 'belum' }] }),
    { uid: UID, save: () => true },
  );
  assert.equal(saved.ok, true);
  assert.equal(saved.appended, 1);
  assert.equal(saved.state.syncQueue.at(-1)?.state, 'pending');
});

test('data contoh stabil, menolak akun berisi, dan hanya menghapus milik sendiri', () => {
  let full = fresh();
  full.users = [
    { id: UID, ownerUid: UID, displayName: 'U', email: 'u@example.com', studentType: 'mahasiswa', timezone: 'Asia/Jakarta', currencyCode: 'IDR', createdAt: '', updatedAt: '' },
  ];
  const first = seedDemo(full, UID);
  assert.equal(first.ok, true);
  if (!first.ok) return;
  full = first.state;
  assert.equal(hasDemo(full, UID), true);
  assert.equal(full.tasks.every((t) => t.demoBatchId === DEMO_BATCH_ID), true);
  assert.equal(seedDemo(full, UID).ok, false);

  full.tasks.push({ id: 'own', ownerUid: UID, createdAt: '', updatedAt: '', title: 'Nyata', dueAt: '', priority: 'sedang', status: 'belum' });
  full.tasks.push({ id: 'other', ownerUid: 'lain', createdAt: '', updatedAt: '', title: 'Akun lain', dueAt: '', priority: 'sedang', status: 'belum', isDemo: true });
  const cleaned = removeDemo(full, UID);
  assert.equal(cleaned.state.tasks.some((t) => t.isDemo && t.ownerUid === UID), false);
  assert.equal(cleaned.state.tasks.some((t) => t.id === 'own'), true);
  assert.equal(cleaned.state.tasks.some((t) => t.id === 'other'), true);
  assert.equal(hasDemo(cleaned.state, UID), false);
});

test('tabrakan jadwal terdeteksi, kelas berikutnya mengikuti hari dan jam', () => {
  const state = fresh();
  const base = { ownerUid: UID, createdAt: '', updatedAt: '', subjectId: 's', weekday: 1 as const };
  state.classes = [
    { ...base, id: 'a', startLocalTime: '08:00', endLocalTime: '09:40' },
    { ...base, id: 'b', startLocalTime: '09:00', endLocalTime: '10:00' },
  ];
  const clash = collisions(state, { id: 'baru', weekday: 1, startLocalTime: '09:30', endLocalTime: '11:00' });
  assert.equal(clash.length, 2);

  const mondayMorning = new Date(2026, 11, 21, 7, 0);
  assert.equal(nextClass(state, mondayMorning)?.id, 'a');
  const mondayLate = new Date(2026, 11, 21, 9, 45);
  assert.equal(nextClass(state, mondayLate)?.id, 'b');
});
