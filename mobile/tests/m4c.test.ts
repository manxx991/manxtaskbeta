import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { planCommit } from '../../src/core/commit';
import { saveBudget } from '../../src/core/commands/budgetCommands';
import {
  createCategory,
  createTransaction,
  deleteTransaction,
  removeOrArchiveCategory,
  updateTransaction,
  type TransactionInput,
} from '../../src/core/commands/transactionCommands';
import { saveOpeningBalance, transferWallet } from '../../src/core/commands/walletCommands';
import { removeDemo, seedDemo } from '../../src/core/demo';
import {
  balanceOf,
  budgetFor,
  budgetProgress,
  budgetUsage,
  expenseByCategory,
  expenseCategoryBreakdown,
  monthlyReportData,
  monthlySummary,
  sumByType,
  transactionsOfMonth,
  walletBalances,
  weeklyTrendOfMonth,
} from '../../src/core/finance';
import {
  formatNet,
  formatPercent,
  formatRupiah,
  isValidMonthKey,
  monthKey,
  monthLabel,
  monthShortName,
} from '../../src/core/format';
import { emptyState, type AppState } from '../../src/core/types';
import { shiftMonth } from '../src/features/finance/financeState';
import { buildFinanceFixture } from '../src/features/finance/financeFixtures';
import {
  barWidthPercent,
  trendBarHeight,
  trendScaleMax,
} from '../src/features/finance/analyticsState';
import {
  budgetStatus,
  validateBudgetDraft,
} from '../src/features/finance/budgetState';

const UID_A = 'user-a';
const UID_B = 'user-b';
const FIXED_NOW = new Date(2026, 11, 24, 10, 0, 0);
const NOW = FIXED_NOW.toISOString();
const YM = monthKey(FIXED_NOW);
const TS = NOW;
const base = { createdAt: TS, updatedAt: TS, currencyCode: 'IDR' as const };
let idCounter = 0;
const nextId = () => `m4c-test-${++idCounter}`;

function occurredAt(day: number, hour = 9, minute = 0): string {
  return new Date(2026, 11, day, hour, minute, 0, 0).toISOString();
}

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
  nowIso = NOW,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => nowIso, nextId });
  assert.equal(plan.ok, true, plan.error);
  if (!plan.candidate) throw new Error('candidate harus ada');
  return plan.candidate;
}

function fixtureState(): AppState {
  const plan = buildFinanceFixture({ ...emptyState, currentUserId: UID_A }, UID_A, FIXED_NOW);
  assert.equal(plan.ok, true);
  if (!plan.ok) throw new Error('fixture harus valid');
  return plan.state;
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

function categoryIdByType(state: AppState, type: 'income' | 'expense'): string {
  const category = state.categories.find(
    (row) => row.ownerUid === UID_A && row.transactionType === type && !row.deletedAt,
  );
  if (!category) throw new Error(`kategori ${type} harus ada`);
  return category.id;
}

function transactionInput(overrides: Partial<TransactionInput> = {}): TransactionInput {
  return {
    type: 'expense',
    amountMinor: 10_000,
    categoryId: 'cat-default',
    occurredAt: occurredAt(24),
    paymentType: 'cash',
    ...overrides,
  };
}

/* ---------------- Scenario A-F ---------------- */

test('Scenario A-F berurutan: budget update, near limit, tepat 100%, overbudget, recovery, restore', () => {
  let state = fixtureState();
  const expenseCat = categoryIdByType(state, 'expense');
  const budgetId = state.budgets[0].id;

  // Baseline fixture M4A.
  let wallets = walletBalances(state, UID_A);
  let summary = monthlySummary(state, YM, UID_A);
  let usage = budgetUsage(state, YM, UID_A);
  let progress = budgetProgress(usage);
  assert.deepEqual(wallets, { cash: 125_000, cashless: 725_000 });
  assert.equal(balanceOf(state, UID_A), 850_000);
  assert.equal(summary.income, 500_000);
  assert.equal(summary.expense, 150_000);
  assert.equal(summary.net, 350_000);
  assert.equal(usage?.limit, 500_000);
  assert.equal(usage?.used, 150_000);
  assert.equal(usage?.remaining, 350_000);
  assert.equal(usage?.percent, 30);
  assert.equal(progress?.percentActual, 30);
  assert.equal(progress?.percentBar, 30);
  assert.equal(progress?.overAmount, 0);

  // Scenario A - Update Budget menjadi Rp300.000.
  state = commit(state, (current) =>
    saveBudget(
      current,
      UID_A,
      'draft-ignored',
      { periodYearMonth: YM, limitMinor: 300_000 },
      NOW,
    ),
  );
  assert.equal(state.budgets.length, 1);
  assert.equal(state.budgets[0].id, budgetId);
  wallets = walletBalances(state, UID_A);
  summary = monthlySummary(state, YM, UID_A);
  usage = budgetUsage(state, YM, UID_A);
  progress = budgetProgress(usage);
  assert.deepEqual(wallets, { cash: 125_000, cashless: 725_000 });
  assert.equal(balanceOf(state, UID_A), 850_000);
  assert.equal(summary.net, 350_000);
  assert.equal(usage?.limit, 300_000);
  assert.equal(usage?.used, 150_000);
  assert.equal(usage?.remaining, 150_000);
  assert.equal(usage?.percent, 50);
  assert.equal(progress?.percentActual, 50);
  assert.equal(progress?.percentBar, 50);
  assert.equal(progress?.over, false);

  // Scenario B - Near Budget Limit: tambah pengeluaran Rp100.000 dari Cashless.
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-b',
      transactionInput({
        amountMinor: 100_000,
        paymentType: 'cashless',
        categoryId: expenseCat,
        occurredAt: occurredAt(24, 11),
      }),
      NOW,
    ),
  );
  wallets = walletBalances(state, UID_A);
  summary = monthlySummary(state, YM, UID_A);
  usage = budgetUsage(state, YM, UID_A);
  progress = budgetProgress(usage);
  assert.deepEqual(wallets, { cash: 125_000, cashless: 625_000 });
  assert.equal(balanceOf(state, UID_A), 750_000);
  assert.equal(summary.income, 500_000);
  assert.equal(summary.expense, 250_000);
  assert.equal(summary.net, 250_000);
  assert.equal(usage?.remaining, 50_000);
  assert.equal(usage?.percent, 83);
  assert.equal(progress?.percentActual, 83.33);
  assert.equal(progress?.percentBar, 83);
  assert.equal(progress?.over, false);

  // Scenario C - Budget Exactly Reached: tambah pengeluaran Rp50.000 dari Cashless.
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-c',
      transactionInput({
        amountMinor: 50_000,
        paymentType: 'cashless',
        categoryId: expenseCat,
        occurredAt: occurredAt(24, 12),
      }),
      NOW,
    ),
  );
  wallets = walletBalances(state, UID_A);
  summary = monthlySummary(state, YM, UID_A);
  usage = budgetUsage(state, YM, UID_A);
  progress = budgetProgress(usage);
  assert.deepEqual(wallets, { cash: 125_000, cashless: 575_000 });
  assert.equal(balanceOf(state, UID_A), 700_000);
  assert.equal(summary.expense, 300_000);
  assert.equal(summary.net, 200_000);
  assert.equal(usage?.remaining, 0);
  assert.equal(usage?.percent, 100);
  assert.equal(progress?.percentActual, 100);
  assert.equal(progress?.percentBar, 100);
  assert.equal(progress?.over, false);
  assert.equal(progress?.overAmount, 0);

  // Scenario D - Overbudget: tambah pengeluaran Rp50.000 dari Cashless.
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-d',
      transactionInput({
        amountMinor: 50_000,
        paymentType: 'cashless',
        categoryId: expenseCat,
        occurredAt: occurredAt(24, 13),
      }),
      NOW,
    ),
  );
  wallets = walletBalances(state, UID_A);
  summary = monthlySummary(state, YM, UID_A);
  usage = budgetUsage(state, YM, UID_A);
  progress = budgetProgress(usage);
  assert.deepEqual(wallets, { cash: 125_000, cashless: 525_000 });
  assert.equal(balanceOf(state, UID_A), 650_000);
  assert.equal(summary.income, 500_000);
  assert.equal(summary.expense, 350_000);
  assert.equal(summary.net, 150_000);
  assert.equal(usage?.remaining, -50_000);
  assert.equal(usage?.over, true);
  assert.equal(usage?.percent, 100);
  assert.equal(progress?.percentActual, 116.67);
  assert.equal(progress?.percentBar, 100);
  assert.equal(progress?.overAmount, 50_000);
  assert.equal(formatPercent(progress?.percentActual ?? 0), '116,67%');

  // Scenario E - Recovery: hapus pengeluaran Scenario D sebesar Rp50.000.
  state = commit(
    state,
    (current) => deleteTransaction(current, 'tx-d', '2026-12-24T12:00:00.000Z'),
    UID_A,
    '2026-12-24T12:00:00.000Z',
  );
  wallets = walletBalances(state, UID_A);
  summary = monthlySummary(state, YM, UID_A);
  usage = budgetUsage(state, YM, UID_A);
  progress = budgetProgress(usage);
  assert.deepEqual(wallets, { cash: 125_000, cashless: 575_000 });
  assert.equal(balanceOf(state, UID_A), 700_000);
  assert.equal(summary.expense, 300_000);
  assert.equal(summary.net, 200_000);
  assert.equal(usage?.remaining, 0);
  assert.equal(usage?.percent, 100);
  assert.equal(progress?.percentActual, 100);
  assert.equal(progress?.percentBar, 100);
  assert.equal(progress?.over, false);

  // Scenario F - Restore Budget: ubah budget kembali menjadi Rp500.000.
  state = commit(state, (current) =>
    saveBudget(
      current,
      UID_A,
      'draft-ignored',
      { periodYearMonth: YM, limitMinor: 500_000 },
      NOW,
    ),
  );
  summary = monthlySummary(state, YM, UID_A);
  usage = budgetUsage(state, YM, UID_A);
  progress = budgetProgress(usage);
  assert.deepEqual(walletBalances(state, UID_A), { cash: 125_000, cashless: 575_000 });
  assert.equal(balanceOf(state, UID_A), 700_000);
  assert.equal(summary.expense, 300_000);
  assert.equal(usage?.limit, 500_000);
  assert.equal(usage?.remaining, 200_000);
  assert.equal(usage?.percent, 60);
  assert.equal(progress?.percentActual, 60);
  assert.equal(progress?.percentBar, 60);
  assert.equal(progress?.over, false);
});

/* ---------------- Budget lifecycle ---------------- */

test('create budget valid + duplicate prevention + period isolation per owner', () => {
  let state = accountState(UID_A, 100_000, 0);
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-dec', { periodYearMonth: '2026-12', limitMinor: 500_000 }, NOW),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-dec-2', { periodYearMonth: '2026-12', limitMinor: 400_000 }, NOW),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-nov', { periodYearMonth: '2026-11', limitMinor: 300_000 }, NOW),
  );
  assert.equal(state.budgets.length, 2);
  const dec = budgetFor(state, '2026-12', UID_A);
  const nov = budgetFor(state, '2026-11', UID_A);
  assert.equal(dec?.id, 'budget-dec');
  assert.equal(dec?.limitMinor, 400_000);
  assert.equal(nov?.id, 'budget-nov');
  assert.equal(nov?.limitMinor, 300_000);

  // Pengeluaran Desember tidak memengaruhi anggaran November.
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-dec',
      transactionInput({ amountMinor: 50_000, occurredAt: occurredAt(2) }),
      NOW,
    ),
  );
  assert.equal(budgetUsage(state, '2026-12', UID_A)?.used, 50_000);
  assert.equal(budgetUsage(state, '2026-12', UID_A)?.remaining, 350_000);
  assert.equal(budgetUsage(state, '2026-11', UID_A)?.used, 0);
  assert.equal(budgetUsage(state, '2026-11', UID_A)?.remaining, 300_000);
  assert.equal(budgetUsage(state, '2026-10', UID_A), null);
});

test('budget ownership: akun lain ditolak saat commit dan selector terisolasi', () => {
  const state = accountState(UID_A, 100_000, 0);
  const plan = planCommit(
    state,
    (current) =>
      saveBudget(
        current,
        UID_B,
        'budget-b',
        { periodYearMonth: YM, limitMinor: 500_000 },
        NOW,
      ),
    { uid: UID_A, now: () => NOW, nextId },
  );
  assert.equal(plan.ok, false);
  assert.equal(plan.error, 'Entitas budgets baru bukan milik akun aktif');
  assert.equal(state.budgets.length, 0);

  const raw: AppState = {
    ...state,
    walletSetupsByOwner: {
      [UID_A]: { openingCash: 100_000, openingCashless: 0 },
      [UID_B]: { openingCash: 200_000, openingCashless: 0 },
    },
    transactions: [
      {
        ...base,
        id: 'tx-a',
        ownerUid: UID_A,
        type: 'expense',
        amountMinor: 20_000,
        occurredAt: occurredAt(2),
        categoryId: 'cat-a',
        paymentType: 'cash',
      },
      {
        ...base,
        id: 'tx-b',
        ownerUid: UID_B,
        type: 'expense',
        amountMinor: 70_000,
        occurredAt: occurredAt(2),
        categoryId: 'cat-b',
        paymentType: 'cash',
      },
    ],
    budgets: [
      { ...base, id: 'budget-a', ownerUid: UID_A, periodYearMonth: YM, limitMinor: 100_000 },
      { ...base, id: 'budget-b', ownerUid: UID_B, periodYearMonth: YM, limitMinor: 200_000 },
    ],
  };

  assert.equal(budgetUsage(raw, YM, UID_A)?.used, 20_000);
  assert.equal(budgetUsage(raw, YM, UID_B)?.used, 70_000);
  assert.equal(budgetFor(raw, YM, UID_A)?.id, 'budget-a');
  assert.equal(budgetFor(raw, YM, UID_B)?.id, 'budget-b');

  const reportA = monthlyReportData(raw, YM, UID_A);
  const reportB = monthlyReportData(raw, YM, UID_B);
  assert.equal(reportA.summary.expense, 20_000);
  assert.equal(reportA.budget?.limit, 100_000);
  assert.equal(reportB.summary.expense, 70_000);
  assert.equal(reportB.budget?.limit, 200_000);
  assert.equal(reportA.categoryBreakdown.length, 1);
  assert.equal(reportB.categoryBreakdown.length, 1);
  assert.equal(reportA.categoryBreakdown[0].name, 'Tanpa kategori');
  assert.equal(reportB.categoryBreakdown[0].name, 'Tanpa kategori');

  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);
  assert.equal(monthlyReportData(scopedA, YM).summary.expense, 20_000);
  assert.equal(monthlyReportData(scopedB, YM).summary.expense, 70_000);
});

test('form budget: validasi nominal wajib, nol, negatif, pecahan, NaN/Infinity, overflow, periode', () => {
  const valid = validateBudgetDraft({ period: '2026-12', amount: '500000' });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.input, { periodYearMonth: '2026-12', limitMinor: 500_000 });
    assert.equal(valid.amountValue, 500_000);
  }

  const empty = validateBudgetDraft({ period: '2026-12', amount: '' });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.errors.amount, 'Nominal perlu diisi');

  const zero = validateBudgetDraft({ period: '2026-12', amount: '0' });
  assert.equal(zero.ok, false);
  if (!zero.ok) assert.equal(zero.errors.amount, 'Nominal harus lebih dari nol');

  for (const raw of ['-1000', '12.5', 'abc', 'NaN', 'Infinity']) {
    const result = validateBudgetDraft({ period: '2026-12', amount: raw });
    assert.equal(result.ok, false, raw);
    if (!result.ok) {
      assert.equal(result.errors.amount, 'Nominal harus angka bulat tanpa tanda atau pemisah');
    }
  }

  const unsafe = validateBudgetDraft({ period: '2026-12', amount: '9007199254740993' });
  assert.equal(unsafe.ok, false);
  if (!unsafe.ok) assert.equal(unsafe.errors.amount, 'Nominal di luar batas angka yang didukung');

  const tooLarge = validateBudgetDraft({ period: '2026-12', amount: '1000000000001' });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) {
    assert.equal(tooLarge.errors.amount, 'Nominal melebihi batas 1.000.000.000.000');
  }

  const invalidPeriod = validateBudgetDraft({ period: '2026-13', amount: '500000' });
  assert.equal(invalidPeriod.ok, false);
  if (!invalidPeriod.ok) {
    assert.equal(invalidPeriod.errors.period, 'Periode anggaran tidak valid');
  }

  assert.equal(isValidMonthKey('2026-12'), true);
  assert.equal(isValidMonthKey('2026-13'), false);
  assert.equal(isValidMonthKey('2026-1'), false);
  assert.equal(isValidMonthKey(''), false);
});

test('budgetStatus dan budgetProgress: available, within, tepat 100%, over, limit nol', () => {
  assert.deepEqual(budgetStatus(null), {
    kind: 'none',
    label: 'Belum ada anggaran',
    tone: 'neutral',
  });
  assert.equal(budgetProgress(null), null);

  const available = budgetStatus({ limit: 500_000, used: 0, remaining: 500_000, over: false, percent: 0 });
  assert.equal(available.kind, 'available');
  assert.equal(available.label, 'Belum ada pengeluaran');

  const within = budgetStatus({ limit: 500_000, used: 150_000, remaining: 350_000, over: false, percent: 30 });
  assert.equal(within.kind, 'within');
  assert.equal(within.label, 'Dalam anggaran');

  // Tidak ada ambang "mendekati batas" 80%: PRD hanya mendefinisikan keadaan terlampaui.
  const nearLimit = budgetStatus({ limit: 300_000, used: 250_000, remaining: 50_000, over: false, percent: 83 });
  assert.equal(nearLimit.kind, 'within');
  assert.equal(nearLimit.label, 'Dalam anggaran');

  const reached = budgetStatus({ limit: 500_000, used: 500_000, remaining: 0, over: false, percent: 100 });
  assert.equal(reached.kind, 'reached');
  assert.equal(reached.label, 'Anggaran tepat terpakai');

  const over = budgetStatus({ limit: 300_000, used: 350_000, remaining: -50_000, over: true, percent: 100 });
  assert.equal(over.kind, 'over');
  assert.equal(over.label, 'Anggaran terlampaui');

  const zeroLimit = budgetStatus({ limit: 0, used: 0, remaining: 0, over: false, percent: 0 });
  assert.equal(zeroLimit.kind, 'zero-limit');

  const overProgress = budgetProgress({ limit: 300_000, used: 350_000, remaining: -50_000, over: true, percent: 100 });
  assert.equal(overProgress?.percentActual, 116.67);
  assert.equal(overProgress?.percentBar, 100);
  assert.equal(overProgress?.overAmount, 50_000);

  const zeroProgress = budgetProgress({ limit: 0, used: 0, remaining: 0, over: false, percent: 0 });
  assert.equal(zeroProgress?.percentActual, 0);
  assert.equal(zeroProgress?.percentBar, 0);
  assert.equal(Number.isFinite(zeroProgress?.percentActual ?? Number.NaN), true);
  assert.equal(Number.isFinite(zeroProgress?.percentBar ?? Number.NaN), true);
});

test('update budget tidak mengubah saldo, pemasukan, pengeluaran, atau riwayat transaksi', () => {
  let state = fixtureState();
  const before = {
    wallets: walletBalances(state, UID_A),
    total: balanceOf(state, UID_A),
    summary: monthlySummary(state, YM, UID_A),
    transactions: state.transactions.map((row) => row.id),
    transfers: state.transfers.length,
  };
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'draft-x', { periodYearMonth: YM, limitMinor: 750_000 }, NOW),
  );
  assert.deepEqual(walletBalances(state, UID_A), before.wallets);
  assert.equal(balanceOf(state, UID_A), before.total);
  assert.deepEqual(monthlySummary(state, YM, UID_A), before.summary);
  assert.deepEqual(state.transactions.map((row) => row.id), before.transactions);
  assert.equal(state.transfers.length, before.transfers);
  assert.equal(state.budgets[0].limitMinor, 750_000);
});

/* ---------------- Analytics ---------------- */

test('monthly summary: pemasukan, pengeluaran, net cash flow, dan net bukan saldo', () => {
  const state = fixtureState();
  const summary = monthlySummary(state, YM, UID_A);
  assert.deepEqual(summary, {
    periodYearMonth: YM,
    income: 500_000,
    expense: 150_000,
    net: 350_000,
    transactionCount: 4,
  });
  assert.equal(summary.net, summary.income - summary.expense);
  assert.notEqual(summary.net, balanceOf(state, UID_A));
  assert.equal(balanceOf(state, UID_A), 850_000);
  assert.equal(formatNet(summary.net), '+Rp350.000');
  assert.equal(formatNet(-25_000), '-Rp25.000');
  assert.equal(formatNet(0), '+Rp0');
});

test('category breakdown: urutan nominal, persentase, total sama dengan pengeluaran periode', () => {
  const state = fixtureState();
  const report = monthlyReportData(state, YM, UID_A);
  assert.deepEqual(report.categoryBreakdown, [
    {
      categoryId: 'm4a-fixture-v1:user-a:category:food',
      name: 'Makan',
      archived: false,
      total: 100_000,
      percent: 66.67,
    },
    {
      categoryId: 'm4a-fixture-v1:user-a:category:transport',
      name: 'Transport',
      archived: false,
      total: 50_000,
      percent: 33.33,
    },
  ]);
  const breakdownTotal = report.categoryBreakdown.reduce((acc, row) => acc + row.total, 0);
  assert.equal(breakdownTotal, report.summary.expense);
  assert.equal(breakdownTotal, 150_000);
  assert.equal(formatPercent(report.categoryBreakdown[0].percent), '66,67%');
});

test('archived category tetap muncul di laporan dan missing category memakai fallback', () => {
  let state = fixtureState();
  const foodId = 'm4a-fixture-v1:user-a:category:food';
  state = commit(state, (current) =>
    removeOrArchiveCategory(current, foodId, '2026-12-24T11:00:00.000Z'),
  );
  let breakdown = expenseCategoryBreakdown(state, YM, UID_A);
  assert.equal(breakdown[0].categoryId, foodId);
  assert.equal(breakdown[0].name, 'Makan');
  assert.equal(breakdown[0].archived, true);
  assert.equal(breakdown[0].total, 100_000);

  // Kategori yang sudah tidak ada (deleted) -> fallback shared "Tanpa kategori".
  state = {
    ...state,
    categories: state.categories.filter((row) => row.id !== foodId),
  };
  breakdown = expenseCategoryBreakdown(state, YM, UID_A);
  assert.equal(breakdown[0].name, 'Tanpa kategori');
  assert.equal(breakdown[0].archived, false);
  assert.equal(breakdown[0].total, 100_000);
});

test('transfer exclusion: transfer internal tidak masuk income, expense, net, budget, breakdown, trend', () => {
  let state = accountState(UID_A, 100_000, 0);
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-1', { periodYearMonth: YM, limitMinor: 500_000 }, NOW),
  );
  state = commit(state, (current) =>
    transferWallet(
      current,
      UID_A,
      'tr-1',
      {
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 40_000,
        occurredAt: occurredAt(10),
      },
      NOW,
    ),
  );
  const report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.summary.income, 0);
  assert.equal(report.summary.expense, 0);
  assert.equal(report.summary.net, 0);
  assert.equal(report.summary.transactionCount, 0);
  assert.equal(report.isEmpty, true);
  assert.equal(report.budget?.used, 0);
  assert.equal(report.progress?.percentActual, 0);
  assert.deepEqual(report.categoryBreakdown, []);
  assert.equal(report.weeklyTrend.every((bucket) => bucket.income === 0 && bucket.expense === 0), true);
  assert.deepEqual(walletBalances(state, UID_A), { cash: 60_000, cashless: 40_000 });
  assert.equal(balanceOf(state, UID_A), 100_000);
});

test('opening balance exclusion: saldo awal tidak masuk income, expense, net, budget, breakdown', () => {
  const state: AppState = {
    ...accountState(UID_A, 500_000, 250_000),
    budgets: [
      {
        ...base,
        id: 'budget-opening',
        ownerUid: UID_A,
        periodYearMonth: YM,
        limitMinor: 500_000,
      },
    ],
  };
  const report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.summary.income, 0);
  assert.equal(report.summary.expense, 0);
  assert.equal(report.summary.net, 0);
  assert.equal(report.isEmpty, true);
  assert.equal(report.budget?.used, 0);
  assert.equal(report.progress?.percentActual, 0);
  assert.deepEqual(report.categoryBreakdown, []);
  assert.equal(balanceOf(state, UID_A), 750_000);
});

test('empty period: ringkasan nol, grafik kosong, breakdown kosong, tanpa pembagian nol', () => {
  const state = fixtureState();
  const empty = monthlyReportData(state, '2026-11', UID_A);
  assert.deepEqual(empty.summary, {
    periodYearMonth: '2026-11',
    income: 0,
    expense: 0,
    net: 0,
    transactionCount: 0,
  });
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.budget, null);
  assert.equal(empty.progress, null);
  assert.deepEqual(empty.categoryBreakdown, []);
  assert.equal(empty.weeklyTrend.length, 5);
  assert.equal(empty.weeklyTrend.every((bucket) => bucket.income === 0 && bucket.expense === 0), true);
  assert.equal(empty.weeklyTrend.every((bucket) => bucket.transactionCount === 0), true);
  assert.equal(empty.weeklyTrend.some((bucket) => bucket.label.includes('NaN')), false);

  // Februari 2026 (28 hari) -> 4 bucket minggu, tanpa bucket 29-31.
  const feb = weeklyTrendOfMonth(state, '2026-02', UID_A);
  assert.equal(feb.length, 4);
  assert.equal(feb[3].startDate, '2026-02-22');
  assert.equal(feb[3].endDate, '2026-02-28');
  assert.equal(weeklyTrendOfMonth(state, 'bukan-periode', UID_A).length, 0);
});

test('no budget state: budgetUsage null, status belum ada anggaran, laporan tetap berjalan', () => {
  const state: AppState = { ...fixtureState(), budgets: [] };
  assert.equal(budgetUsage(state, YM, UID_A), null);
  assert.equal(budgetFor(state, YM, UID_A), undefined);
  const report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.budget, null);
  assert.equal(report.progress, null);
  assert.equal(report.summary.income, 500_000);
  assert.equal(report.summary.expense, 150_000);
  assert.equal(report.summary.net, 350_000);
  assert.equal(report.isEmpty, false);
  assert.equal(budgetStatus(report.budget).label, 'Belum ada anggaran');
  assert.equal(expenseCategoryBreakdown(state, YM, UID_A).length, 2);
});

test('month boundary, year boundary, dan timezone boundary memakai tanggal lokal', () => {
  let state = accountState(UID_A, 1_000_000, 0);
  const dec31 = new Date(2026, 11, 31, 23, 59, 0).toISOString();
  const jan1 = new Date(2027, 0, 1, 0, 1, 0).toISOString();
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-dec31',
      transactionInput({ type: 'income', amountMinor: 100_000, occurredAt: dec31 }),
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-jan1',
      transactionInput({ type: 'expense', amountMinor: 40_000, occurredAt: jan1 }),
      NOW,
    ),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-dec', { periodYearMonth: '2026-12', limitMinor: 200_000 }, NOW),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-jan', { periodYearMonth: '2027-01', limitMinor: 100_000 }, NOW),
  );

  const dec = monthlyReportData(state, '2026-12', UID_A);
  const jan = monthlyReportData(state, '2027-01', UID_A);
  assert.equal(dec.summary.income, 100_000);
  assert.equal(dec.summary.expense, 0);
  assert.equal(dec.summary.net, 100_000);
  assert.equal(dec.budget?.used, 0);
  assert.equal(dec.weeklyTrend[4].startDate, '2026-12-29');
  assert.equal(dec.weeklyTrend[4].income, 100_000);

  assert.equal(jan.summary.income, 0);
  assert.equal(jan.summary.expense, 40_000);
  assert.equal(jan.summary.net, -40_000);
  assert.equal(jan.budget?.used, 40_000);
  assert.equal(jan.budget?.remaining, 60_000);
  assert.equal(jan.progress?.percentActual, 40);
  assert.equal(jan.weeklyTrend[0].startDate, '2027-01-01');
  assert.equal(jan.weeklyTrend[0].expense, 40_000);

  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(monthShortName('2026-12'), 'Des');
  assert.equal(monthShortName('2027-01'), 'Jan');

  // Timezone boundary: tanggal lokal 1 Jan 2027 00:30. Di zona waktu positif, tanggal UTC
  // masih 31 Des 2026; pengelompokan harus tetap Januari 2027 (tanggal lokal).
  const localJanFirst = new Date(2027, 0, 1, 0, 30, 0);
  const iso = localJanFirst.toISOString();
  assert.equal(monthKey(localJanFirst), '2027-01');
  let tzState = accountState(UID_A, 100_000, 0);
  tzState = commit(tzState, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-tz',
      transactionInput({ type: 'income', amountMinor: 50_000, occurredAt: iso }),
      NOW,
    ),
  );
  assert.equal(monthlyReportData(tzState, '2027-01', UID_A).summary.income, 50_000);
  assert.equal(monthlyReportData(tzState, '2026-12', UID_A).summary.income, 0);
  assert.equal(weeklyTrendOfMonth(tzState, '2027-01', UID_A)[0].income, 50_000);
  if (iso.slice(0, 7) !== '2027-01') {
    assert.equal(monthlyReportData(tzState, iso.slice(0, 7), UID_A).summary.income, 0);
  }
});

test('chart data consistency: total bucket mingguan sama dengan total bulanan', () => {
  const state = fixtureState();
  const report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.weeklyTrend.length, 5);
  assert.equal(report.weeklyTrend[0].startDate, '2026-12-01');
  assert.equal(report.weeklyTrend[0].endDate, '2026-12-07');
  assert.equal(report.weeklyTrend[4].startDate, '2026-12-29');
  assert.equal(report.weeklyTrend[4].endDate, '2026-12-31');

  const bucketIncome = report.weeklyTrend.reduce((acc, bucket) => acc + bucket.income, 0);
  const bucketExpense = report.weeklyTrend.reduce((acc, bucket) => acc + bucket.expense, 0);
  const bucketCount = report.weeklyTrend.reduce((acc, bucket) => acc + bucket.transactionCount, 0);
  assert.equal(bucketIncome, report.summary.income);
  assert.equal(bucketExpense, report.summary.expense);
  assert.equal(bucketCount, report.summary.transactionCount);
  assert.equal(bucketIncome, 500_000);
  assert.equal(bucketExpense, 150_000);
  assert.equal(bucketCount, 4);

  // Fixture FIXED_NOW 24 Des: transaksi tanggal 20-23 Des.
  assert.equal(report.weeklyTrend[2].income, 500_000);
  assert.equal(report.weeklyTrend[2].expense, 25_000);
  assert.equal(report.weeklyTrend[3].expense, 50_000 + 75_000);
  assert.equal(report.weeklyTrend[4].income, 0);
  assert.equal(report.weeklyTrend[4].expense, 0);

  // Helper grafik aman dari NaN, Infinity, nol.
  assert.equal(barWidthPercent(0, 100), 0);
  assert.equal(barWidthPercent(Number.NaN, 100), 0);
  assert.equal(barWidthPercent(100, 0), 0);
  assert.equal(barWidthPercent(-5, 100), 0);
  assert.equal(barWidthPercent(50, 100), 50);
  assert.equal(barWidthPercent(200, 100), 100);
  assert.equal(trendBarHeight(0, 0), 0);
  assert.equal(trendBarHeight(Number.NaN, 5), 0);
  assert.equal(trendBarHeight(5, 0), 0);
  assert.equal(trendBarHeight(100, 100, 96), 96);
  assert.equal(trendBarHeight(1, 1000, 96), 4);
  assert.equal(trendScaleMax([
    { income: 500_000, expense: 150_000 },
    { income: Number.NaN, expense: Number.POSITIVE_INFINITY },
  ]), 500_000);
});

test('edit dan hapus transaksi memperbarui ringkasan, breakdown, trend, dan budget', () => {
  let state = fixtureState();
  const transportId = 'm4a-fixture-v1:user-a:tx:expense:cashless-1';
  state = commit(state, (current) =>
    updateTransaction(
      current,
      transportId,
      transactionInput({
        type: 'expense',
        amountMinor: 80_000,
        categoryId: 'm4a-fixture-v1:user-a:category:transport',
        occurredAt: occurredAt(22, 15),
        paymentType: 'cashless',
      }),
      '2026-12-24T11:00:00.000Z',
    ),
  );
  let report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.summary.expense, 180_000);
  assert.equal(report.summary.net, 320_000);
  assert.equal(report.budget?.used, 180_000);
  assert.equal(report.budget?.remaining, 320_000);
  assert.equal(report.budget?.percent, 36);
  assert.deepEqual(
    report.categoryBreakdown.map((row) => [row.name, row.total]),
    [['Makan', 100_000], ['Transport', 80_000]],
  );
  assert.equal(report.weeklyTrend.reduce((acc, row) => acc + row.expense, 0), 180_000);

  state = commit(
    state,
    (current) => deleteTransaction(current, transportId, '2026-12-24T11:05:00.000Z'),
    UID_A,
    '2026-12-24T11:05:00.000Z',
  );
  report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.summary.expense, 100_000);
  assert.equal(report.summary.net, 400_000);
  assert.equal(report.budget?.used, 100_000);
  assert.equal(report.budget?.remaining, 400_000);
  assert.equal(report.budget?.percent, 20);
  assert.equal(report.categoryBreakdown.length, 1);
  assert.equal(report.categoryBreakdown[0].name, 'Makan');
  assert.equal(report.categoryBreakdown[0].total, 100_000);
  assert.equal(report.categoryBreakdown[0].percent, 100);
  assert.equal(report.weeklyTrend.reduce((acc, row) => acc + row.expense, 0), 100_000);
});

test('pindah tanggal transaksi lintas bulan memperbarui kedua periode dan anggaran', () => {
  let state = fixtureState();
  // Tambah anggaran Januari untuk membuktikan laporan Januari ikut berubah.
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-jan', { periodYearMonth: '2027-01', limitMinor: 100_000 }, NOW),
  );
  const foodId = 'm4a-fixture-v1:user-a:category:food';
  const targetId = 'm4a-fixture-v1:user-a:tx:expense:cashless-2';
  const janDate = new Date(2027, 0, 10, 12, 0, 0).toISOString();
  state = commit(state, (current) =>
    updateTransaction(
      current,
      targetId,
      transactionInput({
        type: 'expense',
        amountMinor: 75_000,
        categoryId: foodId,
        occurredAt: janDate,
        paymentType: 'cashless',
      }),
      '2026-12-24T11:10:00.000Z',
    ),
  );
  const dec = monthlyReportData(state, '2026-12', UID_A);
  const jan = monthlyReportData(state, '2027-01', UID_A);
  assert.equal(dec.summary.expense, 75_000);
  assert.equal(dec.budget?.used, 75_000);
  assert.equal(dec.budget?.remaining, 425_000);
  assert.equal(jan.summary.expense, 75_000);
  assert.equal(jan.summary.income, 0);
  assert.equal(jan.summary.net, -75_000);
  assert.equal(jan.budget?.used, 75_000);
  assert.equal(jan.budget?.remaining, 25_000);
  assert.equal(jan.progress?.percentActual, 75);
  assert.equal(jan.categoryBreakdown[0].name, 'Makan');
  assert.equal(jan.weeklyTrend[1].expense, 75_000);
  assert.equal(dec.weeklyTrend.reduce((acc, row) => acc + row.expense, 0), 75_000);
});

/* ---------------- Save, retry, double tap ---------------- */

test('failed budget save: state tetap, draft valid kembali, retry sekali, tidak duplikasi', async () => {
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
  const draft = { period: YM, amount: '500000' };
  const validation = validateBudgetDraft(draft);
  assert.equal(validation.ok, true);
  if (!validation.ok) return;

  const mutate = (current: AppState) =>
    saveBudget(current, UID_A, 'budget-retry', validation.input, NOW);

  const first = await queue.commit(mutate);
  assert.equal(first.ok, false);
  assert.equal(queue.getRaw().budgets.length, 0);
  assert.equal(queue.getRaw().syncQueue.length, 0);
  // Draft masih utuh dan valid untuk dicoba lagi (tidak dihapus saat gagal simpan).
  assert.equal(validateBudgetDraft(draft).ok, true);

  const retried = await queue.retry();
  assert.equal(retried.outcome, 'saved');
  assert.equal(queue.getRaw().budgets.length, 1);
  assert.equal(queue.getRaw().budgets[0].limitMinor, 500_000);
  assert.equal(queue.getRaw().budgets[0].ownerUid, UID_A);
  assert.equal(queue.getRaw().syncQueue.length, 1);

  const again = await queue.commit(mutate);
  assert.equal(again.ok, true);
  assert.equal(again.appended, 0);
  assert.equal(queue.getRaw().budgets.length, 1);
  assert.equal(saves, 1);
});

test('double tap simpan anggaran tidak membuat budget ganda', async () => {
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
    saveBudget(
      current,
      UID_A,
      'budget-double',
      { periodYearMonth: YM, limitMinor: 500_000 },
      NOW,
    );
  const [first, second] = await Promise.all([queue.commit(mutate), queue.commit(mutate)]);
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(queue.getRaw().budgets.length, 1);
  assert.equal(queue.getRaw().budgets[0].id, 'budget-double');
  assert.equal(queue.getRaw().syncQueue.filter((op) => op.entityType === 'budget').length, 1);
  assert.equal(saves, 1);
});

test('retry setelah update budget sukses tidak membuat baris atau operasi baru', async () => {
  let failNext = false;
  const queue = new CommitQueue({
    raw: accountState(UID_A, 100_000, 0),
    save: async () => !failNext,
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);
  const create = (current: AppState) =>
    saveBudget(current, UID_A, 'budget-once', { periodYearMonth: YM, limitMinor: 500_000 }, NOW);
  const created = await queue.commit(create);
  assert.equal(created.ok, true);
  const update = (current: AppState) =>
    saveBudget(current, UID_A, 'budget-other-draft', { periodYearMonth: YM, limitMinor: 300_000 }, '2026-12-24T11:00:00.000Z');
  failNext = true;
  const failed = await queue.commit(update);
  assert.equal(failed.ok, false);
  assert.equal(queue.getRaw().budgets.length, 1);
  assert.equal(queue.getRaw().budgets[0].limitMinor, 500_000);
  failNext = false;
  const retried = await queue.retry();
  assert.equal(retried.outcome, 'saved');
  assert.equal(queue.getRaw().budgets.length, 1);
  assert.equal(queue.getRaw().budgets[0].id, 'budget-once');
  assert.equal(queue.getRaw().budgets[0].limitMinor, 300_000);
  assert.equal(queue.getRaw().syncQueue.filter((op) => op.entityType === 'budget').length, 2);
});

/* ---------------- Integration & demo safety ---------------- */

test('Home dan Finance konsisten memakai selector shared yang sama', () => {
  const state = scopeState(fixtureState(), UID_A);
  const home = {
    wallets: walletBalances(state, UID_A),
    total: balanceOf(state, UID_A),
    summary: monthlySummary(state, monthKey(FIXED_NOW), UID_A),
    usage: budgetUsage(state, monthKey(FIXED_NOW), UID_A),
    progress: budgetProgress(budgetUsage(state, monthKey(FIXED_NOW), UID_A)),
  };
  const money = {
    wallets: walletBalances(state, UID_A),
    total: balanceOf(state, UID_A),
    summary: monthlySummary(state, monthKey(FIXED_NOW), UID_A),
    usage: budgetUsage(state, monthKey(FIXED_NOW), UID_A),
    progress: budgetProgress(budgetUsage(state, monthKey(FIXED_NOW), UID_A)),
  };
  assert.deepEqual(home, money);
  assert.deepEqual(home.wallets, { cash: 125_000, cashless: 725_000 });
  assert.equal(home.total, 850_000);
  assert.equal(home.summary.income, 500_000);
  assert.equal(home.summary.expense, 150_000);
  assert.equal(home.summary.net, 350_000);
  assert.equal(home.usage?.limit, 500_000);
  assert.equal(home.progress?.percentActual, 30);

  const report = monthlyReportData(state, monthKey(FIXED_NOW), UID_A);
  assert.equal(report.summary.income, home.summary.income);
  assert.equal(report.summary.expense, home.summary.expense);
  assert.equal(report.summary.net, home.summary.net);
  assert.equal(report.budget?.used, home.usage?.used);
  assert.equal(report.progress?.percentActual, home.progress?.percentActual);
});

test('demo data safety: seedDemo/removeDemo mempertahankan data pribadi dan analytics konsisten', () => {
  const seeded = seedDemo({ ...emptyState, currentUserId: UID_A }, UID_A, FIXED_NOW);
  assert.equal(seeded.ok, true);
  if (!seeded.ok) return;
  const ym = monthKey(FIXED_NOW);
  let state = seeded.state;
  const demoReport = monthlyReportData(state, ym, UID_A);
  assert.equal(demoReport.summary.income, 500_000);
  assert.equal(demoReport.summary.expense, 40_000);
  assert.equal(demoReport.summary.net, 460_000);
  assert.equal(demoReport.budget?.limit, 500_000);
  assert.equal(demoReport.budget?.used, 40_000);
  assert.equal(balanceOf(state, UID_A), 1_310_000);

  // Data pribadi pengguna (kategori + transaksi non-demo) tidak ikut terhapus.
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'personal-cat', { name: 'Pribadi', transactionType: 'expense' }, NOW),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'personal-tx',
      transactionInput({
        amountMinor: 10_000,
        categoryId: 'personal-cat',
        paymentType: 'cash',
        occurredAt: occurredAt(24),
      }),
      NOW,
    ),
  );
  const cleaned = removeDemo(state, UID_A);
  assert.equal(cleaned.state.transactions.length, 1);
  assert.equal(cleaned.state.transactions[0].id, 'personal-tx');
  assert.equal(cleaned.state.budgets.length, 0);
  assert.equal(cleaned.state.categories.length, 1);
  assert.equal(cleaned.state.categories[0].id, 'personal-cat');
  const personalReport = monthlyReportData(cleaned.state, ym, UID_A);
  assert.equal(personalReport.summary.income, 0);
  assert.equal(personalReport.summary.expense, 10_000);
  assert.equal(personalReport.summary.net, -10_000);
  assert.equal(personalReport.budget, null);
  assert.equal(personalReport.categoryBreakdown.length, 1);
  assert.equal(personalReport.categoryBreakdown[0].name, 'Pribadi');
  assert.equal(personalReport.categoryBreakdown[0].total, 10_000);
  assert.equal(personalReport.categoryBreakdown[0].percent, 100);
});

test('saldo awal dan transaksi fixture tetap konsisten setelah saveOpeningBalance', () => {
  let state = accountState(UID_A, 0, 0);
  state = commit(state, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-01',
    }),
  );
  const report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.isEmpty, true);
  assert.equal(report.summary.income, 0);
  assert.equal(report.summary.expense, 0);
  assert.equal(report.summary.net, 0);
  assert.equal(balanceOf(state, UID_A), 500_000);
});

test('label periode dan format Rupiah/persen konsisten', () => {
  assert.equal(monthLabel('2026-12'), 'Desember 2026');
  assert.equal(monthLabel('2027-01'), 'Januari 2027');
  assert.equal(formatRupiah(850_000), 'Rp850.000');
  assert.equal(formatRupiah(-50_000), '-Rp50.000');
  assert.equal(formatPercent(116.67), '116,67%');
  assert.equal(formatPercent(0), '0%');
});
