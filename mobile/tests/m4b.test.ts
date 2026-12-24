import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { planCommit } from '../../src/core/commit';
import {
  createCategory,
  createTransaction,
  deleteTransaction,
  removeOrArchiveCategory,
  updateCategory,
  updateTransaction,
  type TransactionInput,
} from '../../src/core/commands/transactionCommands';
import { saveOpeningBalance, transferWallet } from '../../src/core/commands/walletCommands';
import { activeCategories, balanceOf, budgetUsage, categoryName, sumByType, transactionsOfMonth, walletBalances } from '../../src/core/finance';
import { monthKey } from '../../src/core/format';
import { emptyState, type AppState } from '../../src/core/types';
import { findFinanceDetail } from '../src/features/finance/financeState';
import { buildFinanceFixture } from '../src/features/finance/financeFixtures';
import {
  draftFromTransaction,
  validateTransactionDraft,
  validateTransferDraft,
  type TransactionFormDraft,
} from '../src/features/finance/transactionState';
import {
  categoryUsageCount,
  findCategoryForDetail,
  transactionCategoryOptions,
  validateCategoryDraft,
} from '../src/features/categories/categoryState';

const UID_A = 'user-a';
const UID_B = 'user-b';
const FIXED_NOW = new Date(2026, 11, 24, 10, 0, 0);
const NOW = FIXED_NOW.toISOString();
const YM = monthKey(FIXED_NOW);
let idCounter = 0;
const nextId = () => `m4b-test-${++idCounter}`;

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
  nowIso = NOW,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => nowIso, nextId });
  assert.equal(plan.ok, true, plan.error);
  assert.ok(plan.candidate);
  return plan.candidate;
}

function accountState(uid = UID_A, openingCash = 0, openingCashless = 0): AppState {
  const state: AppState = {
    ...structuredClone(emptyState),
    currentUserId: uid,
    walletSetupsByOwner:
      openingCash !== 0 || openingCashless !== 0
        ? {
            [uid]: {
              openingCash,
              openingCashless,
              startDate: '2026-12-24',
            },
          }
        : {},
  };
  return state;
}

function fixtureState(): AppState {
  const plan = buildFinanceFixture({ ...emptyState, currentUserId: UID_A }, UID_A, FIXED_NOW);
  assert.equal(plan.ok, true);
  if (!plan.ok) throw new Error('fixture harus valid');
  return plan.state;
}

function categoryIdByType(state: AppState, type: 'income' | 'expense'): string {
  const category = state.categories.find(
    (row) => row.ownerUid === UID_A && row.transactionType === type,
  );
  assert.ok(category, `kategori ${type} harus ada`);
  return category.id;
}

function occurredAt(hour: number): string {
  return new Date(2026, 11, 24, hour, 0, 0).toISOString();
}

function transactionInput(overrides: Partial<TransactionInput> = {}): TransactionInput {
  return {
    type: 'expense',
    amountMinor: 10_000,
    categoryId: 'cat-default',
    occurredAt: occurredAt(9),
    paymentType: 'cash',
    ...overrides,
  };
}

function assertSummary(
  state: AppState,
  expected: {
    cash: number;
    cashless: number;
    total: number;
    income: number;
    expense: number;
    budgetPercent: number;
  },
): void {
  const wallets = walletBalances(state, UID_A);
  assert.equal(wallets.cash, expected.cash);
  assert.equal(wallets.cashless, expected.cashless);
  assert.equal(balanceOf(state, UID_A), expected.total);
  const txs = transactionsOfMonth(state, YM);
  assert.equal(sumByType(txs, 'income'), expected.income);
  assert.equal(sumByType(txs, 'expense'), expected.expense);
  assert.equal(budgetUsage(state, YM)?.percent, expected.budgetPercent);
}

test('fixture berurutan Scenario A-E sesuai expected result', () => {
  let state = fixtureState();
  const incomeCat = categoryIdByType(state, 'income');
  const expenseCat = categoryIdByType(state, 'expense');

  assertSummary(state, {
    cash: 125_000,
    cashless: 725_000,
    total: 850_000,
    income: 500_000,
    expense: 150_000,
    budgetPercent: 30,
  });

  // Scenario A - Income Rp100.000 ke Cash
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-a',
      {
        type: 'income',
        amountMinor: 100_000,
        categoryId: incomeCat,
        occurredAt: occurredAt(11),
        paymentType: 'cash',
      },
      NOW,
    ),
  );
  assertSummary(state, {
    cash: 225_000,
    cashless: 725_000,
    total: 950_000,
    income: 600_000,
    expense: 150_000,
    budgetPercent: 30,
  });

  // Scenario B - Expense Rp50.000 dari Cashless
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-b',
      {
        type: 'expense',
        amountMinor: 50_000,
        categoryId: expenseCat,
        occurredAt: occurredAt(12),
        paymentType: 'cashless',
      },
      NOW,
    ),
  );
  assertSummary(state, {
    cash: 225_000,
    cashless: 675_000,
    total: 900_000,
    income: 600_000,
    expense: 200_000,
    budgetPercent: 40,
  });

  // Scenario C - Transfer Rp75.000 dari Cashless ke Cash
  state = commit(state, (current) =>
    transferWallet(
      current,
      UID_A,
      'tr-c',
      {
        fromWallet: 'cashless',
        toWallet: 'cash',
        amountMinor: 75_000,
        occurredAt: occurredAt(13),
      },
      NOW,
    ),
  );
  assertSummary(state, {
    cash: 300_000,
    cashless: 600_000,
    total: 900_000,
    income: 600_000,
    expense: 200_000,
    budgetPercent: 40,
  });

  // Scenario D - Edit expense Scenario B dari Rp50.000 menjadi Rp80.000
  state = commit(state, (current) =>
    updateTransaction(
      current,
      'tx-b',
      {
        type: 'expense',
        amountMinor: 80_000,
        categoryId: expenseCat,
        occurredAt: occurredAt(12),
        paymentType: 'cashless',
      },
      '2026-12-24T11:00:00.000Z',
    ),
  );
  assertSummary(state, {
    cash: 300_000,
    cashless: 570_000,
    total: 870_000,
    income: 600_000,
    expense: 230_000,
    budgetPercent: 46,
  });

  // Scenario E - Delete expense Scenario D
  state = commit(
    state,
    (current) => deleteTransaction(current, 'tx-b', '2026-12-24T12:00:00.000Z'),
    UID_A,
    '2026-12-24T12:00:00.000Z',
  );
  assertSummary(state, {
    cash: 300_000,
    cashless: 650_000,
    total: 950_000,
    income: 600_000,
    expense: 150_000,
    budgetPercent: 30,
  });
});

test('create expense melebihi saldo ditolak dengan pesan domain', () => {
  const state = accountState(UID_A, 50_000, 0);
  const plan = planCommit(
    state,
    (current) =>
      createTransaction(
        current,
        UID_A,
        'tx-too-much',
        transactionInput({ amountMinor: 60_000, paymentType: 'cash' }),
        NOW,
      ),
    { uid: UID_A, now: () => NOW, nextId },
  );
  assert.equal(plan.ok, false);
  assert.equal(plan.error, 'Saldo Cash tidak cukup (Rp50.000)');
  assert.equal(plan.candidate, undefined);
  assert.equal(walletBalances(state, UID_A).cash, 50_000);
});

test('nominal invalid dan aggregate overflow ditolak', () => {
  const state = accountState(UID_A, 100_000, 0);
  for (const invalid of [0, -1000, Number.NaN, Number.POSITIVE_INFINITY, 1.5, 1_000_000_000_001]) {
    assert.throws(
      () =>
        createTransaction(
          state,
          UID_A,
          'tx-invalid',
          transactionInput({ amountMinor: invalid }),
          NOW,
        ),
      /Nominal/,
    );
  }

  const huge: AppState = {
    ...emptyState,
    currentUserId: UID_A,
    walletSetupsByOwner: {
      [UID_A]: { openingCash: Number.MAX_SAFE_INTEGER - 10, openingCashless: 0 },
    },
  };
  assert.throws(
    () =>
      createTransaction(
        huge,
        UID_A,
        'tx-overflow',
        transactionInput({
          type: 'income',
          amountMinor: 1_000_000,
          categoryId: 'cat-default',
        }),
        NOW,
      ),
    /melebihi batas angka/,
  );
});

test('transfer dua arah: total tetap, budget dan income/expense tidak berubah', () => {
  let state = accountState(UID_A, 100_000, 0);
  // tambahkan budget via mutasi state (M4C belum ada UI budget)
  state = {
    ...state,
    budgets: [
      {
        id: 'bud-1',
        ownerUid: UID_A,
        createdAt: NOW,
        updatedAt: NOW,
        periodYearMonth: YM,
        limitMinor: 500_000,
        currencyCode: 'IDR',
      },
    ],
  };

  state = commit(state, (current) =>
    transferWallet(
      current,
      UID_A,
      'tr-1',
      {
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 40_000,
        occurredAt: occurredAt(9),
      },
      NOW,
    ),
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 60_000, cashless: 40_000 });
  assert.equal(balanceOf(state, UID_A), 100_000);
  assert.equal(sumByType(transactionsOfMonth(state, YM), 'income'), 0);
  assert.equal(sumByType(transactionsOfMonth(state, YM), 'expense'), 0);
  assert.equal(budgetUsage(state, YM)?.used, 0);

  state = commit(state, (current) =>
    transferWallet(
      current,
      UID_A,
      'tr-2',
      {
        fromWallet: 'cashless',
        toWallet: 'cash',
        amountMinor: 10_000,
        occurredAt: occurredAt(10),
      },
      NOW,
    ),
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 70_000, cashless: 30_000 });
  assert.equal(balanceOf(state, UID_A), 100_000);

  assert.throws(
    () =>
      transferWallet(
        state,
        UID_A,
        'tr-3',
        {
          fromWallet: 'cash',
          toWallet: 'cash',
          amountMinor: 10_000,
          occurredAt: occurredAt(11),
        },
        NOW,
      ),
    /Dompet asal dan tujuan harus berbeda/,
  );
  assert.throws(
    () =>
      transferWallet(
        state,
        UID_A,
        'tr-4',
        {
          fromWallet: 'cash',
          toWallet: 'cashless',
          amountMinor: 100_000,
          occurredAt: occurredAt(11),
        },
        NOW,
      ),
    /Saldo Cash tidak cukup \(Rp70\.000\)/,
  );
});

test('edit nominal, dompet, dan tanggal lintas bulan memperbarui saldo serta laporan', () => {
  let state = accountState(UID_A, 100_000, 100_000);
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-edit',
      transactionInput({
        type: 'expense',
        amountMinor: 20_000,
        paymentType: 'cash',
        occurredAt: occurredAt(8),
      }),
      NOW,
    ),
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 80_000, cashless: 100_000 });

  state = commit(state, (current) =>
    updateTransaction(
      current,
      'tx-edit',
      transactionInput({
        type: 'expense',
        amountMinor: 50_000,
        paymentType: 'cash',
        occurredAt: occurredAt(8),
      }),
      '2026-12-24T11:00:00.000Z',
    ),
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 50_000, cashless: 100_000 });

  state = commit(state, (current) =>
    updateTransaction(
      current,
      'tx-edit',
      transactionInput({
        type: 'expense',
        amountMinor: 50_000,
        paymentType: 'cashless',
        occurredAt: occurredAt(8),
      }),
      '2026-12-24T11:05:00.000Z',
    ),
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 100_000, cashless: 50_000 });

  const nextMonthDate = new Date(2027, 0, 5, 9, 0, 0).toISOString();
  state = commit(state, (current) =>
    updateTransaction(
      current,
      'tx-edit',
      transactionInput({
        type: 'expense',
        amountMinor: 50_000,
        paymentType: 'cashless',
        occurredAt: nextMonthDate,
      }),
      '2026-12-24T11:10:00.000Z',
    ),
  );
  assert.equal(transactionsOfMonth(state, YM).length, 0);
  assert.equal(transactionsOfMonth(state, monthKey(new Date(nextMonthDate))).length, 1);
  assert.deepEqual(walletBalances(state, UID_A), { cash: 100_000, cashless: 50_000 });
});

test('hapus pengeluaran dan hapus pemasukan yang belum dipakai berhasil', () => {
  let state = accountState(UID_A, 100_000, 0);
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-expense',
      transactionInput({ type: 'expense', amountMinor: 25_000, paymentType: 'cash' }),
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-income',
      transactionInput({
        type: 'income',
        amountMinor: 40_000,
        paymentType: 'cash',
        categoryId: 'cat-default',
      }),
      NOW,
    ),
  );
  assert.equal(walletBalances(state, UID_A).cash, 115_000);

  state = commit(state, (current) =>
    deleteTransaction(current, 'tx-expense', '2026-12-24T11:00:00.000Z'),
  );
  assert.equal(walletBalances(state, UID_A).cash, 140_000);

  state = commit(state, (current) =>
    deleteTransaction(current, 'tx-income', '2026-12-24T11:05:00.000Z'),
  );
  assert.equal(walletBalances(state, UID_A).cash, 100_000);
  assert.equal(transactionsOfMonth(state, YM).length, 0);
});

test('hapus atau edit pemasukan yang sudah terpakai ditolak bila membuat saldo negatif', () => {
  let state = accountState(UID_A, 0, 0);
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-income',
      transactionInput({ type: 'income', amountMinor: 100_000, paymentType: 'cash' }),
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-expense',
      transactionInput({ type: 'expense', amountMinor: 80_000, paymentType: 'cash' }),
      NOW,
    ),
  );
  assert.equal(walletBalances(state, UID_A).cash, 20_000);

  const deletePlan = planCommit(
    state,
    (current) => deleteTransaction(current, 'tx-income', '2026-12-24T11:00:00.000Z'),
    { uid: UID_A, now: () => NOW, nextId },
  );
  assert.equal(deletePlan.ok, false);
  assert.match(deletePlan.error ?? '', /tidak cukup/i);
  assert.equal(walletBalances(deletePlan.state, UID_A).cash, 20_000);

  const editPlan = planCommit(
    state,
    (current) =>
      updateTransaction(
        current,
        'tx-income',
        transactionInput({ type: 'income', amountMinor: 50_000, paymentType: 'cash' }),
        '2026-12-24T11:05:00.000Z',
      ),
    { uid: UID_A, now: () => NOW, nextId },
  );
  assert.equal(editPlan.ok, false);
  assert.match(editPlan.error ?? '', /tidak cukup/i);
  assert.equal(walletBalances(editPlan.state, UID_A).cash, 20_000);
});

test('kategori: create/edit/usage/archive/restore/delete dan validasi', () => {
  const invalid = validateCategoryDraft({ name: '  ', transactionType: 'expense' });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.errors.name, 'Nama kategori perlu diisi');

  let state = accountState(UID_A, 100_000, 0);
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-1', { name: ' Makan ', transactionType: 'expense' }, NOW),
  );
  assert.equal(state.categories[0].name, 'Makan');
  assert.equal(categoryUsageCount(state, 'cat-1'), 0);

  state = commit(state, (current) =>
    updateCategory(current, 'cat-1', { name: 'Makan Siang', transactionType: 'expense' }, NOW),
  );
  assert.equal(categoryName(state, 'cat-1'), 'Makan Siang');

  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-cat',
      transactionInput({ categoryId: 'cat-1', amountMinor: 20_000 }),
      NOW,
    ),
  );
  assert.equal(categoryUsageCount(state, 'cat-1'), 1);

  // Dipakai -> arsip, tampil di referensi lama, tidak muncul di kategori aktif.
  state = commit(state, (current) =>
    removeOrArchiveCategory(current, 'cat-1', '2026-12-24T11:00:00.000Z'),
  );
  assert.equal(state.categories[0].archivedAt, '2026-12-24T11:00:00.000Z');
  assert.equal(activeCategories(state).length, 0);
  assert.equal(categoryName(state, 'cat-1'), 'Makan Siang');
  const detailOptions = transactionCategoryOptions(state, 'expense', state.transactions[0]);
  assert.equal(detailOptions[0].id, 'cat-1');
  assert.equal(detailOptions[0].archived, true);

  // Pulihkan.
  state = commit(state, (current) =>
    removeOrArchiveCategory(current, 'cat-1', '2026-12-24T11:05:00.000Z'),
  );
  assert.equal(state.categories[0].archivedAt, undefined);
  assert.equal(activeCategories(state).length, 1);

  // Hapus transaksi lalu kategori (tidak dipakai) -> deletedAt.
  state = commit(state, (current) => deleteTransaction(current, 'tx-cat', '2026-12-24T11:10:00.000Z'));
  state = commit(state, (current) =>
    removeOrArchiveCategory(current, 'cat-1', '2026-12-24T11:15:00.000Z'),
  );
  assert.equal(state.categories[0].deletedAt, '2026-12-24T11:15:00.000Z');
  assert.equal(findCategoryForDetail(state, 'cat-1', UID_A), undefined);
});

test('kategori beda jenis ditolak oleh shared command', () => {
  let state = accountState(UID_A, 100_000, 0);
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-expense', { name: 'Makan', transactionType: 'expense' }, NOW),
  );
  assert.throws(
    () =>
      createTransaction(
        state,
        UID_A,
        'tx-wrong-type',
        transactionInput({ type: 'income', categoryId: 'cat-expense' }),
        NOW,
      ),
    /Kategori tidak sesuai dengan jenis transaksi/,
  );
});

test('edit transaksi dengan kategori arsip tanpa mengganti kategori tetap berhasil', () => {
  let state = accountState(UID_A, 100_000, 100_000);
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-1', { name: 'Makan', transactionType: 'expense' }, NOW),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-1',
      transactionInput({ categoryId: 'cat-1', amountMinor: 20_000, paymentType: 'cash' }),
      NOW,
    ),
  );
  state = commit(state, (current) =>
    removeOrArchiveCategory(current, 'cat-1', '2026-12-24T11:00:00.000Z'),
  );
  const editing = state.transactions[0];
  const draft = draftFromTransaction(editing);
  const validation = validateTransactionDraft(state, UID_A, { ...draft, amount: '30000' }, {
    editing,
    draftId: 'temp',
    now: FIXED_NOW,
  });
  assert.equal(validation.ok, true);
  if (!validation.ok) return;
  assert.equal(validation.input.categoryId, 'cat-1');

  state = commit(state, (current) =>
    updateTransaction(current, 'tx-1', validation.input, '2026-12-24T11:05:00.000Z'),
  );
  assert.equal(state.transactions[0].amountMinor, 30_000);
  assert.equal(walletBalances(state, UID_A).cash, 70_000);
});

test('form transaksi: validasi nominal, kategori, tanggal, saldo, dan draft recovery', () => {
  let state = accountState(UID_A, 50_000, 0);
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-1', { name: 'Makan', transactionType: 'expense' }, NOW),
  );
  const validDraft: TransactionFormDraft = {
    type: 'expense',
    amount: '60000',
    categoryId: 'cat-1',
    paymentType: 'cash',
    date: '2026-12-24',
    note: 'Makan siang',
  };
  let validation = validateTransactionDraft(state, UID_A, validDraft, {
    draftId: 'draft-1',
    now: FIXED_NOW,
  });
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.match(validation.errors.general ?? '', /Saldo Cash tidak cukup/);

  validation = validateTransactionDraft(state, UID_A, { ...validDraft, amount: '0' }, {
    draftId: 'draft-1',
    now: FIXED_NOW,
  });
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.ok(validation.errors.amount);

  validation = validateTransactionDraft(
    state,
    UID_A,
    { ...validDraft, amount: '20000', categoryId: '' },
    { draftId: 'draft-1', now: FIXED_NOW },
  );
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.category, 'Kategori perlu dipilih');

  validation = validateTransactionDraft(
    state,
    UID_A,
    { ...validDraft, amount: '20000', date: '2026-12-25' },
    { draftId: 'draft-1', now: FIXED_NOW },
  );
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.date, 'Tanggal tidak boleh di masa depan');

  validation = validateTransactionDraft(state, UID_A, { ...validDraft, amount: '20000' }, {
    draftId: 'draft-1',
    now: FIXED_NOW,
  });
  assert.equal(validation.ok, true);
  if (validation.ok) {
    assert.equal(validation.amountValue, 20_000);
    assert.equal(validation.input.note, 'Makan siang');
  }
});

test('form transfer: validasi dompet sama, saldo kurang, tanggal, dan valid', () => {
  const state = accountState(UID_A, 50_000, 10_000);
  let validation = validateTransferDraft(
    state,
    UID_A,
    { fromWallet: 'cash', toWallet: 'cash', amount: '10000', date: '2026-12-24' },
    { now: FIXED_NOW },
  );
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.match(validation.errors.general ?? '', /harus berbeda/);

  validation = validateTransferDraft(
    state,
    UID_A,
    { fromWallet: 'cash', toWallet: 'cashless', amount: '60000', date: '2026-12-24' },
    { now: FIXED_NOW },
  );
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.match(validation.errors.general ?? '', /tidak cukup/);

  validation = validateTransferDraft(
    state,
    UID_A,
    { fromWallet: 'cash', toWallet: 'cashless', amount: '10000', date: '2026-12-25' },
    { now: FIXED_NOW },
  );
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.date, 'Tanggal tidak boleh di masa depan');

  validation = validateTransferDraft(
    state,
    UID_A,
    { fromWallet: 'cash', toWallet: 'cashless', amount: '20000', date: '2026-12-24' },
    { now: FIXED_NOW },
  );
  assert.equal(validation.ok, true);
  if (validation.ok) assert.equal(validation.input.amountMinor, 20_000);
});

test('ownership isolation dua akun untuk transaksi dan kategori', () => {
  let raw = accountState(UID_A, 100_000, 0);
  raw = {
    ...raw,
    walletSetupsByOwner: {
      ...raw.walletSetupsByOwner,
      [UID_B]: { openingCash: 100_000, openingCashless: 0 },
    },
  };
  raw = commit(
    raw,
    (current) => createCategory(current, UID_A, 'cat-a', { name: 'A', transactionType: 'expense' }, NOW),
    UID_A,
  );
  raw = commit(
    raw,
    (current) => createCategory(current, UID_B, 'cat-b', { name: 'B', transactionType: 'expense' }, NOW),
    UID_B,
  );
  raw = commit(
    raw,
    (current) =>
      createTransaction(current, UID_A, 'tx-a', transactionInput({ categoryId: 'cat-a', amountMinor: 10_000 }), NOW),
    UID_A,
  );
  raw = commit(
    raw,
    (current) =>
      createTransaction(current, UID_B, 'tx-b', transactionInput({ categoryId: 'cat-b', amountMinor: 30_000 }), NOW),
    UID_B,
  );

  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);
  assert.deepEqual(walletBalances(scopedA, UID_A), { cash: 90_000, cashless: 0 });
  assert.deepEqual(walletBalances(scopedB, UID_B), { cash: 70_000, cashless: 0 });
  assert.equal(findFinanceDetail(scopedA, 'tx-b', UID_A), null);
  assert.equal(findFinanceDetail(scopedA, 'tx-a', UID_B), null);
  assert.equal(findCategoryForDetail(scopedA, 'cat-b', UID_A), undefined);

  const cross = planCommit(
    raw,
    (current) => deleteTransaction(current, 'tx-a', NOW),
    { uid: UID_B, now: () => NOW, nextId },
  );
  assert.equal(cross.ok, false);
  assert.match(cross.error ?? '', /akun lain/i);
});

test('double tap simpan dengan draft ID sama tidak menggandakan transaksi', async () => {
  let saves = 0;
  const queue = new CommitQueue({
    raw: accountState(UID_A, 100_000, 0),
    save: async () => {
      saves += 1;
      return true;
    },
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);
  const mutate = (current: AppState) =>
    createTransaction(
      current,
      UID_A,
      'draft-double',
      transactionInput({ amountMinor: 10_000, paymentType: 'cash' }),
      NOW,
    );
  const [first, second] = await Promise.all([queue.commit(mutate), queue.commit(mutate)]);
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(queue.getRaw().transactions.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
  assert.equal(saves, 1);
});

test('dua pengeluaran bersamaan pada saldo terbatas: hanya satu tersimpan', async () => {
  const queue = new CommitQueue({
    raw: accountState(UID_A, 100_000, 0),
    save: async () => true,
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);
  const make = (id: string) => (current: AppState) =>
    createTransaction(
      current,
      UID_A,
      id,
      transactionInput({ amountMinor: 80_000, paymentType: 'cash' }),
      NOW,
    );
  const [first, second] = await Promise.all([
    queue.commit(make('tx-c1')),
    queue.commit(make('tx-c2')),
  ]);
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.match(second.error ?? '', /Saldo Cash tidak cukup/);
  assert.equal(queue.getRaw().transactions.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
  assert.deepEqual(walletBalances(queue.getRaw(), UID_A), { cash: 20_000, cashless: 0 });
});

test('dua transfer bersamaan pada saldo terbatas: hanya satu tersimpan dan total tetap', async () => {
  const queue = new CommitQueue({
    raw: accountState(UID_A, 100_000, 0),
    save: async () => true,
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);
  const make = (id: string) => (current: AppState) =>
    transferWallet(
      current,
      UID_A,
      id,
      {
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 60_000,
        occurredAt: occurredAt(9),
      },
      NOW,
    );
  const [first, second] = await Promise.all([
    queue.commit(make('tr-c1')),
    queue.commit(make('tr-c2')),
  ]);
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.match(second.error ?? '', /Saldo Cash tidak cukup/);
  assert.equal(queue.getRaw().transfers.length, 1);
  assert.deepEqual(walletBalances(queue.getRaw(), UID_A), { cash: 40_000, cashless: 60_000 });
  assert.equal(balanceOf(queue.getRaw(), UID_A), 100_000);
});

test('failed save, draft recovery, retry, dan retry setelah sukses tidak menduplikasi', async () => {
  let failOnce = true;
  let saves = 0;
  const queue = new CommitQueue({
    raw: accountState(UID_A, 100_000, 0),
    save: async () => {
      if (failOnce) {
        failOnce = false;
        return false;
      }
      saves += 1;
      return true;
    },
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);
  const mutate = (current: AppState) =>
    createTransaction(
      current,
      UID_A,
      'tx-retry',
      transactionInput({ amountMinor: 20_000, paymentType: 'cash' }),
      NOW,
    );

  const first = await queue.commit(mutate);
  assert.equal(first.ok, false);
  assert.equal(queue.getRaw().transactions.length, 0);
  assert.equal(walletBalances(queue.getRaw(), UID_A).cash, 100_000);

  const retried = await queue.retry();
  assert.equal(retried.outcome, 'saved');
  assert.equal(queue.getRaw().transactions.length, 1);
  assert.equal(walletBalances(queue.getRaw(), UID_A).cash, 80_000);

  const again = await queue.commit(mutate);
  assert.equal(again.ok, true);
  assert.equal(again.appended, 0);
  assert.equal(queue.getRaw().transactions.length, 1);
  assert.equal(walletBalances(queue.getRaw(), UID_A).cash, 80_000);
  assert.equal(saves, 1);
});

test('saldo awal tidak dapat diturunkan sampai membuat saldo negatif', () => {
  let state = accountState(UID_A, 100_000, 0);
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-1',
      transactionInput({ amountMinor: 80_000, paymentType: 'cash' }),
      NOW,
    ),
  );
  assert.equal(walletBalances(state, UID_A).cash, 20_000);
  assert.throws(
    () =>
      saveOpeningBalance(state, UID_A, {
        openingCash: 10_000,
        openingCashless: 0,
        startDate: '2026-12-24',
      }),
    /Saldo Cash tidak cukup \(Rp20\.000\)/,
  );
  const next = saveOpeningBalance(state, UID_A, {
    openingCash: 80_000,
    openingCashless: 0,
    startDate: '2026-12-24',
  });
  assert.equal(walletBalances(next, UID_A).cash, 0);
});

test('Home dan Finance konsisten memakai shared selector', () => {
  const state = scopeState(fixtureState(), UID_A);
  const wallets = walletBalances(state, UID_A);
  assert.deepEqual(wallets, { cash: 125_000, cashless: 725_000 });
  assert.equal(balanceOf(state, UID_A), 850_000);
  assert.equal(sumByType(transactionsOfMonth(state, YM), 'income'), 500_000);
  assert.equal(sumByType(transactionsOfMonth(state, YM), 'expense'), 150_000);
  assert.equal(budgetUsage(state, YM)?.used, 150_000);
});
