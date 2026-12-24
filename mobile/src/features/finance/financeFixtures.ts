import { localDateKey } from '@manxtask/core/format';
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
