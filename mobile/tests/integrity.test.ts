import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopeState } from '../../src/core/access';
import { planCommit } from '../../src/core/commit';
import { saveBudget } from '../../src/core/commands/budgetCommands';
import { createTransaction, type TransactionInput } from '../../src/core/commands/transactionCommands';
import { transferWallet } from '../../src/core/commands/walletCommands';
import { DomainRuleError } from '../../src/core/errors';
import {
  TOTAL_BALANCE_OVERFLOW_ERROR,
  assertFinancialAggregates,
  balanceOf,
  budgetUsage,
  expenseByCategory,
  expenseCategoryBreakdown,
  financialAggregateError,
  monthlySummary,
  sumByType,
  transactionsOfMonth,
  walletBalances,
  weeklyTrendOfMonth,
} from '../../src/core/finance';
import { monthKey } from '../../src/core/format';
import { migrateState } from '../../src/core/migrate';
import {
  MAX_AMOUNT_MINOR,
  validateAmountMinor,
} from '../../src/core/money';
import {
  emptyState,
  type AppState,
  type MoneyTransaction,
} from '../../src/core/types';

const UID_A = 'user-a';
const UID_B = 'user-b';
const FIXED_NOW = new Date(2026, 11, 24, 10, 0, 0);
const NOW = FIXED_NOW.toISOString();
const YM = monthKey(FIXED_NOW);
const TS = NOW;
const base = { createdAt: TS, updatedAt: TS, currencyCode: 'IDR' as const };
let idCounter = 0;
const nextId = () => `integrity-test-${++idCounter}`;

function at(day: number, hour = 9, minute = 0): string {
  return new Date(2026, 11, day, hour, minute, 0, 0).toISOString();
}

function input(overrides: Partial<TransactionInput> = {}): TransactionInput {
  return {
    type: 'expense',
    amountMinor: 10_000,
    categoryId: 'cat-default',
    occurredAt: at(24),
    paymentType: 'cash',
    ...overrides,
  };
}

function accountState(uid = UID_A, openingCash = 0, openingCashless = 0): AppState {
  return {
    ...structuredClone(emptyState),
    currentUserId: uid,
    walletSetupsByOwner:
      openingCash !== 0 || openingCashless !== 0
        ? { [uid]: { openingCash, openingCashless, startDate: '2026-12-01' } }
        : {},
  };
}

function txRow(
  id: string,
  overrides: Partial<MoneyTransaction> = {},
): MoneyTransaction {
  return {
    ...base,
    id,
    ownerUid: UID_A,
    type: 'expense',
    amountMinor: 10_000,
    occurredAt: at(24),
    categoryId: 'cat-default',
    paymentType: 'cash',
    ...overrides,
  };
}

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => NOW, nextId });
  assert.equal(plan.ok, true, plan.error);
  assert.ok(plan.candidate);
  return plan.candidate;
}

/* ---------------- Aggregate overflow ---------------- */

test('aggregate overflow: total gabungan Cash + Cashless yang tidak safe ditolak', () => {
  const half = 4_504_000_000_000_000;
  const state: AppState = {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    walletSetupsByOwner: { [UID_A]: { openingCash: half, openingCashless: half } },
  };
  const wallets = walletBalances(state, UID_A);
  assert.equal(Number.isSafeInteger(wallets.cash), true);
  assert.equal(Number.isSafeInteger(wallets.cashless), true);
  // Reproduksi: masing-masing dompet aman, tetapi total gabungan tidak.
  assert.equal(Number.isSafeInteger(balanceOf(state, UID_A)), false);

  assert.throws(
    () =>
      createTransaction(
        state,
        UID_A,
        'tx-overflow-total',
        input({ amountMinor: 1_000, paymentType: 'cash' }),
        NOW,
      ),
    (error: unknown) =>
      error instanceof DomainRuleError && error.message === TOTAL_BALANCE_OVERFLOW_ERROR,
  );
  assert.equal(walletBalances(state, UID_A).cash, half);

  const migrated = migrateState({ ...state, version: 2 });
  assert.equal(migrated.corrupt, true);
  assert.equal(migrated.message, TOTAL_BALANCE_OVERFLOW_ERROR);
});

test('aggregate overflow: total pemasukan bulanan melebihi safe integer ditolak', () => {
  const rows: MoneyTransaction[] = [];
  for (let i = 0; i < 9008; i += 1) {
    rows.push(
      txRow(`income-${i}`, {
        type: 'income',
        amountMinor: MAX_AMOUNT_MINOR,
        categoryId: 'cat-income',
        occurredAt: at(2),
      }),
    );
  }
  for (let i = 0; i < 9007; i += 1) {
    rows.push(
      txRow(`expense-${i}`, {
        type: 'expense',
        amountMinor: MAX_AMOUNT_MINOR,
        categoryId: 'cat-expense',
        occurredAt: at(3),
      }),
    );
  }
  const state: AppState = {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    walletSetupsByOwner: { [UID_A]: { openingCash: MAX_AMOUNT_MINOR, openingCashless: 0 } },
    transactions: rows,
  };
  // Saldo masing-masing dompet dan total tetap aman, tetapi agregat pemasukan tidak.
  assert.deepEqual(walletBalances(state, UID_A), { cash: 2 * MAX_AMOUNT_MINOR, cashless: 0 });
  assert.equal(Number.isSafeInteger(balanceOf(state, UID_A)), true);
  assert.equal(
    financialAggregateError(state, UID_A),
    'Total pemasukan Desember 2026 melebihi batas angka yang didukung',
  );

  assert.throws(
    () =>
      createTransaction(
        state,
        UID_A,
        'tx-overflow-income',
        input({ amountMinor: 1_000, paymentType: 'cash' }),
        NOW,
      ),
    /Total pemasukan Desember 2026 melebihi batas angka yang didukung/,
  );

  const migrated = migrateState({ ...state, version: 2 });
  assert.equal(migrated.corrupt, true);
  assert.match(migrated.message ?? '', /Total pemasukan Desember 2026/);
});

test('aggregate overflow: total pengeluaran bulanan dan kategori ditolak', () => {
  const expenseRows: MoneyTransaction[] = [];
  for (let i = 0; i < 9008; i += 1) {
    expenseRows.push(
      txRow(`expense-only-${i}`, {
        type: 'expense',
        amountMinor: MAX_AMOUNT_MINOR,
        categoryId: 'cat-expense',
        occurredAt: at(4),
      }),
    );
  }
  for (let i = 0; i < 9006; i += 1) {
    expenseRows.push(
      txRow(`income-offset-${i}`, {
        type: 'income',
        amountMinor: MAX_AMOUNT_MINOR,
        categoryId: 'cat-income',
        occurredAt: at(5),
      }),
    );
  }
  const expenseState: AppState = {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    walletSetupsByOwner: { [UID_A]: { openingCash: 3 * MAX_AMOUNT_MINOR, openingCashless: 0 } },
    transactions: expenseRows,
  };
  assert.equal(Number.isSafeInteger(balanceOf(expenseState, UID_A)), true);
  assert.equal(balanceOf(expenseState, UID_A), MAX_AMOUNT_MINOR);
  assert.equal(
    financialAggregateError(expenseState, UID_A),
    'Total pengeluaran Desember 2026 melebihi batas angka yang didukung',
  );
  assert.throws(
    () =>
      createTransaction(
        expenseState,
        UID_A,
        'tx-x',
        input({ type: 'expense', amountMinor: 1_000 }),
        NOW,
      ),
    /Total pengeluaran Desember 2026/,
  );

  // Kategori: total pengeluaran bulanan tetap aman karena ada baris negatif,
  // tetapi akumulasi satu kategori melewati batas safe integer.
  const categoryRows: MoneyTransaction[] = [
    txRow('offset-negative', {
      type: 'expense',
      amountMinor: -9_007_000_000_000_000,
      categoryId: 'cat-offset',
      occurredAt: at(6),
    }),
    ...Array.from({ length: 9008 }, (_, i) =>
      txRow(`category-a-${i}`, {
        type: 'expense',
        amountMinor: MAX_AMOUNT_MINOR,
        categoryId: 'cat-a',
        occurredAt: at(7),
      }),
    ),
  ];
  const categoryState: AppState = {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    transactions: categoryRows,
  };
  assert.equal(
    financialAggregateError(categoryState, UID_A),
    'Total pengeluaran kategori melebihi batas angka yang didukung',
  );
  assert.throws(
    () => assertFinancialAggregates(categoryState, UID_A),
    /Total pengeluaran kategori melebihi batas angka yang didukung/,
  );
});

test('migrasi menolak state persisted dengan total saldo tidak safe tanpa membuang baris', () => {
  const half = 4_504_000_000_000_000;
  const persisted = {
    version: 2,
    currentUserId: UID_A,
    users: [],
    subjects: [],
    tasks: [],
    classes: [],
    categories: [],
    transactions: [],
    budgets: [],
    transfers: [],
    walletSetupsByOwner: {
      [UID_A]: { openingCash: half, openingCashless: half },
    },
    syncQueue: [],
    settings: { themePreference: 'system', remindersEnabled: false, notificationPermission: 'default' },
  };
  const outcome = migrateState(persisted);
  assert.equal(outcome.corrupt, true);
  assert.equal(outcome.state.transactions.length, 0);
  assert.equal(outcome.state.walletSetupsByOwner[UID_A], undefined);
  assert.equal(outcome.message, TOTAL_BALANCE_OVERFLOW_ERROR);
});

/* ---------------- Budget input validation ---------------- */

test('saveBudget menolak owner kosong, periode invalid, nominal invalid, dan overflow', () => {
  const state = accountState(UID_A, 500_000, 0);
  const cases: Array<{ input: { periodYearMonth: string; limitMinor: number }; pattern: RegExp }> = [
    { input: { periodYearMonth: '2026-12', limitMinor: 0 }, pattern: /Nominal harus lebih dari nol/ },
    { input: { periodYearMonth: '2026-12', limitMinor: -1 }, pattern: /Nominal harus lebih dari nol/ },
    { input: { periodYearMonth: '2026-12', limitMinor: Number.NaN }, pattern: /batas angka yang didukung/ },
    { input: { periodYearMonth: '2026-12', limitMinor: Number.POSITIVE_INFINITY }, pattern: /batas angka yang didukung/ },
    { input: { periodYearMonth: '2026-12', limitMinor: 1.5 }, pattern: /batas angka yang didukung/ },
    { input: { periodYearMonth: '2026-12', limitMinor: Number.MAX_SAFE_INTEGER + 1 }, pattern: /batas angka yang didukung/ },
    { input: { periodYearMonth: '2026-12', limitMinor: MAX_AMOUNT_MINOR + 1 }, pattern: /melebihi batas 1\.000\.000\.000\.000/ },
    { input: { periodYearMonth: '2026-13', limitMinor: 500_000 }, pattern: /Periode anggaran tidak valid/ },
    { input: { periodYearMonth: '2026-1', limitMinor: 500_000 }, pattern: /Periode anggaran tidak valid/ },
    { input: { periodYearMonth: '', limitMinor: 500_000 }, pattern: /Periode anggaran tidak valid/ },
  ];
  for (const item of cases) {
    assert.throws(
      () => saveBudget(state, UID_A, 'draft-invalid', item.input, NOW),
      item.pattern,
    );
  }
  assert.throws(
    () => saveBudget(state, '', 'draft-invalid', { periodYearMonth: '2026-12', limitMinor: 500_000 }, NOW),
    /Tidak ada akun aktif/,
  );
  assert.equal(state.budgets.length, 0);
  assert.deepEqual(walletBalances(state, UID_A), { cash: 500_000, cashless: 0 });
});

test('validateAmountMinor: batas shared, menolak nol/negatif/NaN/Infinity/pecahan/overflow', () => {
  assert.deepEqual(validateAmountMinor(MAX_AMOUNT_MINOR), { ok: true, value: MAX_AMOUNT_MINOR });
  assert.deepEqual(validateAmountMinor(1), { ok: true, value: 1 });
  assert.equal(validateAmountMinor(0).ok, false);
  assert.equal(validateAmountMinor(-1).ok, false);
  assert.equal(validateAmountMinor(Number.NaN).ok, false);
  assert.equal(validateAmountMinor(Number.POSITIVE_INFINITY).ok, false);
  assert.equal(validateAmountMinor(1.5).ok, false);
  assert.equal(validateAmountMinor('1000').ok, false);
  assert.equal(validateAmountMinor(MAX_AMOUNT_MINOR + 1).ok, false);
});

test('saveBudget valid: satu anggaran per periode, update id tetap, tidak mengubah keuangan', () => {
  let state = accountState(UID_A, 200_000, 300_000);
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-income',
      input({ type: 'income', amountMinor: 100_000, paymentType: 'cashless' }),
      NOW,
    ),
  );
  const before = {
    wallets: walletBalances(state, UID_A),
    total: balanceOf(state, UID_A),
    income: sumByType(transactionsOfMonth(state, YM, UID_A), 'income'),
    expense: sumByType(transactionsOfMonth(state, YM, UID_A), 'expense'),
    transactions: state.transactions.length,
  };
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-draft-1', { periodYearMonth: YM, limitMinor: 500_000 }, NOW),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-draft-2', { periodYearMonth: YM, limitMinor: 300_000 }, NOW),
  );
  assert.equal(state.budgets.length, 1);
  assert.equal(state.budgets[0].id, 'budget-draft-1');
  assert.equal(state.budgets[0].limitMinor, 300_000);
  assert.equal(state.budgets[0].currencyCode, 'IDR');
  assert.deepEqual(walletBalances(state, UID_A), before.wallets);
  assert.equal(balanceOf(state, UID_A), before.total);
  assert.equal(sumByType(transactionsOfMonth(state, YM, UID_A), 'income'), before.income);
  assert.equal(sumByType(transactionsOfMonth(state, YM, UID_A), 'expense'), before.expense);
  assert.equal(state.transactions.length, before.transactions);
});

test('transfer memvalidasi tanggal dan proyeksi agregat', () => {
  const state = accountState(UID_A, 100_000, 0);
  assert.throws(
    () =>
      transferWallet(
        state,
        UID_A,
        'tr-invalid-date',
        {
          fromWallet: 'cash',
          toWallet: 'cashless',
          amountMinor: 10_000,
          occurredAt: 'bukan-tanggal',
        },
        NOW,
      ),
    /Tanggal transfer tidak valid/,
  );

  const half = 4_504_000_000_000_000;
  const overflowState: AppState = {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    walletSetupsByOwner: { [UID_A]: { openingCash: half, openingCashless: half } },
  };
  assert.throws(
    () =>
      transferWallet(
        overflowState,
        UID_A,
        'tr-overflow',
        {
          fromWallet: 'cash',
          toWallet: 'cashless',
          amountMinor: 1_000,
          occurredAt: NOW,
        },
        NOW,
      ),
    new RegExp(TOTAL_BALANCE_OVERFLOW_ERROR),
  );
});

/* ---------------- Historical balance policy ---------------- */

test('kebijakan saldo historis saat ini: hanya proyeksi saldo akhir yang divalidasi', () => {
  const state = accountState(UID_A, 0, 0);
  // Pemasukan bertanggal 20 Desember, pengeluaran bertanggal 5 Desember (mundur).
  const withBackdated = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-income-later',
      input({ type: 'income', amountMinor: 100_000, paymentType: 'cash', occurredAt: at(20) }),
      NOW,
    ),
  );
  const afterBackdated = commit(withBackdated, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-expense-earlier',
      input({ type: 'expense', amountMinor: 50_000, paymentType: 'cash', occurredAt: at(5) }),
      NOW,
    ),
  );
  assert.deepEqual(walletBalances(afterBackdated, UID_A), { cash: 50_000, cashless: 0 });

  // Saldo berjalan kronologis pada 5 Desember tetap -50.000, tetapi domain saat ini
  // hanya memvalidasi saldo akhir (50.000). Kebijakan historis belum diputuskan (OQ-06).
  const chronological = afterBackdated.transactions
    .slice()
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  let running = 0;
  let minRunning = 0;
  for (const row of chronological) {
    running += row.type === 'income' ? row.amountMinor : -row.amountMinor;
    minRunning = Math.min(minRunning, running);
  }
  assert.equal(running, 50_000);
  assert.equal(minRunning, -50_000);

  // Pengeluaran mundur yang membuat saldo akhir negatif tetap ditolak.
  const plan = planCommit(
    withBackdated,
    (current) =>
      createTransaction(
        current,
        UID_A,
        'tx-expense-too-much',
        input({ type: 'expense', amountMinor: 120_000, paymentType: 'cash', occurredAt: at(5) }),
        NOW,
      ),
    { uid: UID_A, now: () => NOW, nextId },
  );
  assert.equal(plan.ok, false);
  assert.equal(plan.error, 'Saldo Cash tidak cukup (Rp100.000)');
  assert.equal(walletBalances(withBackdated, UID_A).cash, 100_000);
});

/* ---------------- Ownership ---------------- */

test('selectors analytics owner-scoped: dua akun tidak saling bocor', () => {
  const raw: AppState = {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    walletSetupsByOwner: {
      [UID_A]: { openingCash: 100_000, openingCashless: 0 },
      [UID_B]: { openingCash: 900_000, openingCashless: 0 },
    },
    categories: [
      { ...base, id: 'cat-a', ownerUid: UID_A, name: 'Makan A', transactionType: 'expense' },
      { ...base, id: 'cat-b', ownerUid: UID_B, name: 'Makan B', transactionType: 'expense' },
    ],
    transactions: [
      txRow('tx-a-1', {
        ownerUid: UID_A,
        type: 'expense',
        amountMinor: 20_000,
        categoryId: 'cat-a',
        occurredAt: at(2),
      }),
      txRow('tx-a-2', {
        ownerUid: UID_A,
        type: 'income',
        amountMinor: 100_000,
        categoryId: 'cat-a',
        occurredAt: at(3),
      }),
      txRow('tx-b-1', {
        ownerUid: UID_B,
        type: 'expense',
        amountMinor: 400_000,
        categoryId: 'cat-b',
        occurredAt: at(2),
      }),
      txRow('tx-b-2', {
        ownerUid: UID_B,
        type: 'income',
        amountMinor: 900_000,
        categoryId: 'cat-b',
        occurredAt: at(3),
      }),
    ],
    budgets: [
      { ...base, id: 'bud-a', ownerUid: UID_A, periodYearMonth: YM, limitMinor: 100_000 },
      { ...base, id: 'bud-b', ownerUid: UID_B, periodYearMonth: YM, limitMinor: 500_000 },
    ],
  };

  assert.equal(transactionsOfMonth(raw, YM, UID_A).length, 2);
  assert.equal(transactionsOfMonth(raw, YM, UID_B).length, 2);
  assert.equal(transactionsOfMonth(raw, YM, null).length, 0);

  assert.deepEqual(monthlySummary(raw, YM, UID_A), {
    periodYearMonth: YM,
    income: 100_000,
    expense: 20_000,
    net: 80_000,
    transactionCount: 2,
  });
  assert.deepEqual(monthlySummary(raw, YM, UID_B), {
    periodYearMonth: YM,
    income: 900_000,
    expense: 400_000,
    net: 500_000,
    transactionCount: 2,
  });

  assert.equal(budgetUsage(raw, YM, UID_A)?.used, 20_000);
  assert.equal(budgetUsage(raw, YM, UID_A)?.limit, 100_000);
  assert.equal(budgetUsage(raw, YM, UID_B)?.used, 400_000);
  assert.equal(budgetUsage(raw, YM, UID_B)?.limit, 500_000);

  assert.deepEqual(expenseByCategory(raw, YM, UID_A), [{ categoryId: 'cat-a', total: 20_000 }]);
  assert.deepEqual(expenseByCategory(raw, YM, UID_B), [{ categoryId: 'cat-b', total: 400_000 }]);
  assert.deepEqual(expenseCategoryBreakdown(raw, YM, UID_A), [
    { categoryId: 'cat-a', name: 'Makan A', archived: false, total: 20_000, percent: 100 },
  ]);
  assert.deepEqual(expenseCategoryBreakdown(raw, YM, UID_B), [
    { categoryId: 'cat-b', name: 'Makan B', archived: false, total: 400_000, percent: 100 },
  ]);

  const trendA = weeklyTrendOfMonth(raw, YM, UID_A);
  const trendB = weeklyTrendOfMonth(raw, YM, UID_B);
  assert.equal(trendA.reduce((acc, row) => acc + row.expense, 0), 20_000);
  assert.equal(trendB.reduce((acc, row) => acc + row.expense, 0), 400_000);

  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);
  assert.equal(scopedA.transactions.every((row) => row.ownerUid === UID_A), true);
  assert.equal(scopedB.transactions.every((row) => row.ownerUid === UID_B), true);
  assert.equal(scopedA.budgets.length, 1);
  assert.equal(scopedA.budgets[0].ownerUid, UID_A);
});
