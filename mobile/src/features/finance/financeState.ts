import { findOwned } from '@manxtask/core/access';
import { alive, walletLabel } from '@manxtask/core/finance';
import { formatDateShort, localDateKey, monthKey } from '@manxtask/core/format';
import { parseAmount } from '@manxtask/core/money';
import type {
  AppState,
  MoneyTransaction,
  PaymentType,
  WalletTransfer,
} from '@manxtask/core/types';

export type FinanceHistoryKind = 'transaction' | 'transfer';
export type HistoryTypeFilter = 'semua' | 'income' | 'expense' | 'transfer';

export const HISTORY_TYPE_FILTERS: Array<{ value: HistoryTypeFilter; label: string }> = [
  { value: 'semua', label: 'Semua' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'transfer', label: 'Transfer' },
];

export interface FinanceHistoryItem {
  id: string;
  kind: FinanceHistoryKind;
  occurredAt: string;
  transaction?: MoneyTransaction;
  transfer?: WalletTransfer;
}

export interface FinanceHistorySection {
  dateKey: string;
  title: string;
  data: FinanceHistoryItem[];
}

export type FinanceDetail =
  | { kind: 'transaction'; transaction: MoneyTransaction }
  | { kind: 'transfer'; transfer: WalletTransfer };

export interface OpeningBalanceDraft {
  cash: string;
  cashless: string;
  startDate: string;
}

export interface OpeningBalanceErrors {
  cash?: string;
  cashless?: string;
  startDate?: string;
}

export type OpeningBalanceValidation =
  | {
      ok: true;
      errors: OpeningBalanceErrors;
      openingCash: number;
      openingCashless: number;
      startDate: string;
      total: number;
    }
  | { ok: false; errors: OpeningBalanceErrors };

export function shiftMonth(yearMonth: string, delta: number): string {
  const [year, month] = yearMonth.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return monthKey(date);
}

export function isValidLocalDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * Opening balance form validation. Uses shared `parseAmount(..., { allowZero: true })`
 * so empty/invalid/negative/unsafe values get the same messages as the rest of core.
 */
export function validateOpeningBalanceDraft(draft: OpeningBalanceDraft): OpeningBalanceValidation {
  const errors: OpeningBalanceErrors = {};
  const cash = parseAmount(draft.cash, { allowZero: true });
  const cashless = parseAmount(draft.cashless, { allowZero: true });
  if (!cash.ok) errors.cash = cash.error;
  if (!cashless.ok) errors.cashless = cashless.error;
  if (!isValidLocalDateKey(draft.startDate)) {
    errors.startDate = draft.startDate.trim()
      ? 'Tanggal mulai tidak valid'
      : 'Tanggal mulai pencatatan perlu diisi';
  }
  if (!cash.ok || !cashless.ok || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    errors,
    openingCash: cash.value,
    openingCashless: cashless.value,
    startDate: draft.startDate,
    total: cash.value + cashless.value,
  };
}

/**
 * Combined owner-scoped history of transactions and internal transfers.
 * Transfers stay separate items (`kind: 'transfer'`) so they are never treated as expenses.
 */
export function buildHistoryItems(
  state: AppState,
  uid: string | null = state.currentUserId,
): FinanceHistoryItem[] {
  if (!uid) return [];
  const transactions: FinanceHistoryItem[] = alive(state.transactions)
    .filter((transaction) => transaction.ownerUid === uid)
    .map((transaction) => ({
      id: transaction.id,
      kind: 'transaction',
      occurredAt: transaction.occurredAt,
      transaction,
    }));
  const transfers: FinanceHistoryItem[] = alive(state.transfers)
    .filter((transfer) => transfer.ownerUid === uid)
    .map((transfer) => ({
      id: transfer.id,
      kind: 'transfer',
      occurredAt: transfer.occurredAt,
      transfer,
    }));
  return [...transactions, ...transfers].sort(
    (a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.id.localeCompare(a.id),
  );
}

export function filterHistoryItems(
  items: FinanceHistoryItem[],
  filter: HistoryTypeFilter,
  yearMonth: string,
): FinanceHistoryItem[] {
  return items.filter((item) => {
    if (monthKey(new Date(item.occurredAt)) !== yearMonth) return false;
    if (filter === 'semua') return true;
    if (filter === 'transfer') return item.kind === 'transfer';
    return item.kind === 'transaction' && item.transaction?.type === filter;
  });
}

export function groupHistoryByDate(items: FinanceHistoryItem[]): FinanceHistorySection[] {
  const groups = new Map<string, FinanceHistoryItem[]>();
  for (const item of items) {
    const key = localDateKey(new Date(item.occurredAt));
    const current = groups.get(key);
    if (current) current.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, data]) => ({
      dateKey,
      title: formatDateShort(`${dateKey}T00:00:00`),
      data,
    }));
}

export function findFinanceDetail(
  state: AppState,
  id: string | undefined,
  uid: string | null,
): FinanceDetail | null {
  if (!id || !uid) return null;
  const transaction = findOwned(state.transactions, id, uid);
  if (transaction) return { kind: 'transaction', transaction };
  const transfer = findOwned(state.transfers, id, uid);
  if (transfer) return { kind: 'transfer', transfer };
  return null;
}

export function walletDisplayLabel(paymentType: PaymentType): string {
  return walletLabel[paymentType];
}
