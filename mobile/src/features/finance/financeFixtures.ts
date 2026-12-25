import { localDateKey, monthKey } from '@manxtask/core/format';
import {
  emptyWalletSetup,
  type AppState,
  type Budget,
  type Category,
  type MoneyTransaction,
  type WalletTransfer,
} from '@manxtask/core/types';

export const FINANCE_FIXTURE_BATCH_ID = 'm4a-fixture-v1';

/** Expected values of the controlled M4A development fixture (documented in the report). */
export const FINANCE_FIXTURE_EXPECTED = {
  openingCash: 200_000,
  openingCashless: 300_000,
  income: 500_000,
  expense: 150_000,
  cashAfter: 125_000,
  cashlessAfter: 725_000,
  total: 850_000,
  budgetLimit: 500_000,
  budgetUsed: 150_000,
  budgetRemaining: 350_000,
  budgetPercent: 30,
} as const;

export type FinanceFixturePlan =
  | { ok: true; state: AppState; added: number }
  | { ok: false; reason: string };

/**
 * Development-only controlled fixture for M4A dashboard/history.
 * It never overwrites existing finance data for the owner and marks every row
 * with isDemo/demoBatchId so it is visibly labelled and removable.
 */
export function buildFinanceFixture(
  state: AppState,
  ownerUid: string,
  now: Date = new Date(),
): FinanceFixturePlan {
  if (!ownerUid) return { ok: false, reason: 'Masuk dulu sebelum memuat fixture keuangan.' };

  const hasFinanceData =
    state.transactions.some((row) => row.ownerUid === ownerUid && !row.deletedAt) ||
    state.transfers.some((row) => row.ownerUid === ownerUid && !row.deletedAt) ||
    Boolean(state.walletSetupsByOwner[ownerUid]);
  if (hasFinanceData) {
    return {
      ok: false,
      reason:
        'Akun ini sudah memiliki data keuangan. Hapus data contoh/fixture terlebih dahulu sebelum memuat fixture M4A.',
    };
  }

  const ts = now.toISOString();
  const base = {
    ownerUid,
    createdAt: ts,
    updatedAt: ts,
    isDemo: true,
    demoBatchId: FINANCE_FIXTURE_BATCH_ID,
  };
  const id = (suffix: string) => `${FINANCE_FIXTURE_BATCH_ID}:${ownerUid}:${suffix}`;
  const day = now.getDate();
  const occurredAt = (daysAgo: number, hour: number, minute = 0) =>
    new Date(
      now.getFullYear(),
      now.getMonth(),
      Math.max(1, day - daysAgo),
      hour,
      minute,
      0,
      0,
    ).toISOString();

  const categories: Category[] = [
    { ...base, id: id('category:income'), name: 'Gaji', transactionType: 'income' },
    { ...base, id: id('category:food'), name: 'Makan', transactionType: 'expense' },
    { ...base, id: id('category:transport'), name: 'Transport', transactionType: 'expense' },
  ];

  const transactions: MoneyTransaction[] = [
    {
      ...base,
      id: id('tx:income'),
      type: 'income',
      amountMinor: FINANCE_FIXTURE_EXPECTED.income,
      currencyCode: 'IDR',
      occurredAt: occurredAt(4, 9),
      categoryId: categories[0].id,
      paymentType: 'cashless',
      note: 'Fixture dev: pemasukan',
    },
    {
      ...base,
      id: id('tx:expense:cash'),
      type: 'expense',
      amountMinor: 25_000,
      currencyCode: 'IDR',
      occurredAt: occurredAt(3, 12),
      categoryId: categories[1].id,
      paymentType: 'cash',
      note: 'Fixture dev: makan',
    },
    {
      ...base,
      id: id('tx:expense:cashless-1'),
      type: 'expense',
      amountMinor: 50_000,
      currencyCode: 'IDR',
      occurredAt: occurredAt(2, 15),
      categoryId: categories[2].id,
      paymentType: 'cashless',
      note: 'Fixture dev: transport',
    },
    {
      ...base,
      id: id('tx:expense:cashless-2'),
      type: 'expense',
      amountMinor: 75_000,
      currencyCode: 'IDR',
      occurredAt: occurredAt(1, 18),
      categoryId: categories[1].id,
      paymentType: 'cashless',
      note: 'Fixture dev: belanja',
    },
  ];

  const transfers: WalletTransfer[] = [
    {
      ...base,
      id: id('transfer:1'),
      fromWallet: 'cash',
      toWallet: 'cashless',
      amountMinor: 50_000,
      occurredAt: occurredAt(0, 10),
      note: 'Fixture dev: transfer internal',
    },
  ];

  const budget: Budget = {
    ...base,
    id: id('budget:current'),
    periodYearMonth: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    limitMinor: FINANCE_FIXTURE_EXPECTED.budgetLimit,
    currencyCode: 'IDR',
  };

  const next: AppState = {
    ...state,
    categories: [...state.categories, ...categories],
    transactions: [...state.transactions, ...transactions],
    transfers: [...state.transfers, ...transfers],
    budgets: [...state.budgets, budget],
    walletSetupsByOwner: {
      ...state.walletSetupsByOwner,
      [ownerUid]: {
        ...emptyWalletSetup,
        openingCash: FINANCE_FIXTURE_EXPECTED.openingCash,
        openingCashless: FINANCE_FIXTURE_EXPECTED.openingCashless,
        startDate: localDateKey(now),
        isDemo: true,
        demoBatchId: FINANCE_FIXTURE_BATCH_ID,
      },
    },
  };

  return { ok: true, state: next, added: categories.length + transactions.length + transfers.length + 1 };
}

/* ---------------- Deterministic chart QA fixture (M4C.1) ---------------- */

export const CHART_FIXTURE_BATCH_ID = 'm4c-chart-fixture-v1';

export const CHART_FIXTURE_CATEGORIES = [
  { key: 'food', name: 'Makanan', total: 50_000, percent: 50 },
  { key: 'transport', name: 'Transportasi', total: 30_000, percent: 30 },
  { key: 'education', name: 'Pendidikan', total: 20_000, percent: 20 },
] as const;

export const CHART_FIXTURE_WEEKS = [
  { week: 1, income: 500_000, expense: 0 },
  { week: 2, income: 0, expense: 50_000 },
  { week: 3, income: 0, expense: 30_000 },
  { week: 4, income: 0, expense: 20_000 },
  { week: 5, income: 0, expense: 0 },
] as const;

export const CHART_FIXTURE_EXPECTED = {
  income: 500_000,
  expense: 100_000,
  net: 400_000,
  budgetLimit: 200_000,
  budgetUsed: 100_000,
  budgetRemaining: 100_000,
  budgetPercent: 50,
  transfer: 25_000,
  openingCash: 200_000,
  openingCashless: 300_000,
  cashAfter: 105_000,
  cashlessAfter: 795_000,
  totalAfter: 900_000,
} as const;

/** Periode fixture grafik adalah bulan kalender sebelumnya (YYYY-MM lokal). */
export function chartFixturePeriod(now: Date = new Date()): string {
  return monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
}

/**
 * Fixture development terisolasi untuk QA grafik: mengisi bulan kalender sebelumnya
 * dengan pemasukan Rp500.000 (minggu 1), pengeluaran Makanan Rp50.000 (minggu 2),
 * Transportasi Rp30.000 (minggu 3), Pendidikan Rp20.000 (minggu 4), transfer internal
 * Rp25.000 (tidak dihitung), dan anggaran Rp200.000. Semua entri isDemo + demoBatchId.
 * Menolak bila akun sudah memiliki data keuangan apa pun.
 */
export function buildChartFixture(
  state: AppState,
  ownerUid: string,
  now: Date = new Date(),
): FinanceFixturePlan {
  if (!ownerUid) return { ok: false, reason: 'Masuk dulu sebelum memuat fixture grafik.' };

  const hasFinanceData =
    state.transactions.some((row) => row.ownerUid === ownerUid && !row.deletedAt) ||
    state.transfers.some((row) => row.ownerUid === ownerUid && !row.deletedAt) ||
    state.budgets.some((row) => row.ownerUid === ownerUid && !row.deletedAt) ||
    Boolean(state.walletSetupsByOwner[ownerUid]);
  if (hasFinanceData) {
    return {
      ok: false,
      reason:
        'Akun ini sudah memiliki data keuangan. Hapus data contoh/fixture terlebih dahulu sebelum memuat fixture grafik M4C.',
    };
  }

  const ts = now.toISOString();
  const base = {
    ownerUid,
    createdAt: ts,
    updatedAt: ts,
    isDemo: true,
    demoBatchId: CHART_FIXTURE_BATCH_ID,
  };
  const id = (suffix: string) => `${CHART_FIXTURE_BATCH_ID}:${ownerUid}:${suffix}`;
  const period = chartFixturePeriod(now);
  const [year, month] = period.split('-').map(Number);
  const at = (day: number, hour: number, minute = 0) =>
    new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();

  const categories: Category[] = [
    { ...base, id: id('category:income'), name: 'Gaji', transactionType: 'income' },
    { ...base, id: id('category:food'), name: 'Makanan', transactionType: 'expense' },
    { ...base, id: id('category:transport'), name: 'Transportasi', transactionType: 'expense' },
    { ...base, id: id('category:education'), name: 'Pendidikan', transactionType: 'expense' },
  ];

  const transactions: MoneyTransaction[] = [
    {
      ...base,
      id: id('tx:income'),
      type: 'income',
      amountMinor: CHART_FIXTURE_EXPECTED.income,
      currencyCode: 'IDR',
      occurredAt: at(3, 9),
      categoryId: id('category:income'),
      paymentType: 'cashless',
      note: 'Fixture grafik: pemasukan minggu 1',
    },
    {
      ...base,
      id: id('tx:food'),
      type: 'expense',
      amountMinor: CHART_FIXTURE_CATEGORIES[0].total,
      currencyCode: 'IDR',
      occurredAt: at(10, 12),
      categoryId: id('category:food'),
      paymentType: 'cash',
      note: 'Fixture grafik: makanan minggu 2',
    },
    {
      ...base,
      id: id('tx:transport'),
      type: 'expense',
      amountMinor: CHART_FIXTURE_CATEGORIES[1].total,
      currencyCode: 'IDR',
      occurredAt: at(17, 15),
      categoryId: id('category:transport'),
      paymentType: 'cashless',
      note: 'Fixture grafik: transportasi minggu 3',
    },
    {
      ...base,
      id: id('tx:education'),
      type: 'expense',
      amountMinor: CHART_FIXTURE_CATEGORIES[2].total,
      currencyCode: 'IDR',
      occurredAt: at(24, 10),
      categoryId: id('category:education'),
      paymentType: 'cash',
      note: 'Fixture grafik: pendidikan minggu 4',
    },
  ];

  const transfers: WalletTransfer[] = [
    {
      ...base,
      id: id('transfer:1'),
      fromWallet: 'cash',
      toWallet: 'cashless',
      amountMinor: CHART_FIXTURE_EXPECTED.transfer,
      occurredAt: at(12, 8),
      note: 'Fixture grafik: transfer internal',
    },
  ];

  const budget: Budget = {
    ...base,
    id: id('budget:period'),
    periodYearMonth: period,
    limitMinor: CHART_FIXTURE_EXPECTED.budgetLimit,
    currencyCode: 'IDR',
  };

  const next: AppState = {
    ...state,
    categories: [...state.categories, ...categories],
    transactions: [...state.transactions, ...transactions],
    transfers: [...state.transfers, ...transfers],
    budgets: [...state.budgets, budget],
    walletSetupsByOwner: {
      ...state.walletSetupsByOwner,
      [ownerUid]: {
        ...emptyWalletSetup,
        openingCash: CHART_FIXTURE_EXPECTED.openingCash,
        openingCashless: CHART_FIXTURE_EXPECTED.openingCashless,
        startDate: `${period}-01`,
        isDemo: true,
        demoBatchId: CHART_FIXTURE_BATCH_ID,
      },
    },
  };

  return {
    ok: true,
    state: next,
    added: categories.length + transactions.length + transfers.length + 1,
  };
}
