import type { AppState, Budget, Category, MoneyTransaction, PaymentType } from './types';
import { emptyWalletSetup } from './types';
import { formatIdr } from './money';
import { DomainRuleError } from './errors';

function inMonth(iso: string, yearMonth: string): boolean {
  const d = new Date(iso);
  const key = `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`;
  return key === yearMonth;
}

export function alive<T extends { deletedAt?: string }>(items: T[]): T[] {
  return items.filter((i) => !i.deletedAt);
}

export function transactionsOfMonth(state: AppState, yearMonth: string): MoneyTransaction[] {
  return alive(state.transactions).filter((t) => inMonth(t.occurredAt, yearMonth));
}

export function sumByType(txs: MoneyTransaction[], type: 'income' | 'expense'): number {
  return txs.filter((t) => t.type === type).reduce((acc, t) => acc + t.amountMinor, 0);
}

/**
 * Saldo per dompet = saldo awal pemilik + transaksi valid + transfer masuk - transfer keluar.
 * Dua dompet (Cash/Cashless) mengikuti varian desain p20/p30/p31, bukan dua mata uang.
 */
export function walletBalances(state: AppState, uid: string | null = state.currentUserId): Record<PaymentType, number> {
  const setup = (uid ? state.walletSetupsByOwner[uid] : undefined) ?? emptyWalletSetup;
  const result: Record<PaymentType, number> = {
    cash: setup.openingCash,
    cashless: setup.openingCashless,
  };
  if (!uid) return result;
  for (const t of alive(state.transactions)) {
    if (t.ownerUid !== uid) continue;
    result[t.paymentType] += t.type === 'income' ? t.amountMinor : -t.amountMinor;
  }
  for (const tr of alive(state.transfers)) {
    if (tr.ownerUid !== uid) continue;
    result[tr.fromWallet] -= tr.amountMinor;
    result[tr.toWallet] += tr.amountMinor;
  }
  return result;
}

/** Saldo total = jumlah kedua dompet, tidak terpengaruh transfer. */
export function balanceOf(state: AppState, uid: string | null = state.currentUserId): number {
  const wallets = walletBalances(state, uid);
  return wallets.cash + wallets.cashless;
}

export const walletLabel: Record<PaymentType, string> = { cash: 'Cash', cashless: 'Cashless' };

/**
 * Validates that a projected state keeps both wallets in the active owner's account
 * valid (non-negative and safe integer). Used by transaction commands before writing.
 * Throws DomainRuleError with a user-facing Indonesian message on violation.
 */
export function assertWalletProjection(base: AppState, next: AppState, uid: string): void {
  const before = walletBalances(base, uid);
  const after = walletBalances(next, uid);
  for (const key of ['cash', 'cashless'] as const) {
    if (!Number.isSafeInteger(after[key])) {
      throw new DomainRuleError(`Saldo ${walletLabel[key]} melebihi batas angka yang didukung`);
    }
    if (after[key] < 0) {
      throw new DomainRuleError(`Saldo ${walletLabel[key]} tidak cukup (${formatIdr(before[key])})`);
    }
  }
}

export function budgetFor(state: AppState, yearMonth: string): Budget | undefined {
  return alive(state.budgets).find((b) => b.periodYearMonth === yearMonth);
}

export interface BudgetUsage {
  limit: number;
  used: number;
  remaining: number;
  over: boolean;
  percent: number;
}

export function budgetUsage(state: AppState, yearMonth: string): BudgetUsage | null {
  const budget = budgetFor(state, yearMonth);
  if (!budget) return null;
  const used = sumByType(transactionsOfMonth(state, yearMonth), 'expense');
  const limit = budget.limitMinor;
  return {
    limit,
    used,
    remaining: limit - used,
    over: used > limit,
    percent: limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0,
  };
}

export function expenseByCategory(state: AppState, yearMonth: string): { categoryId: string; total: number }[] {
  const map = new Map<string, number>();
  for (const t of transactionsOfMonth(state, yearMonth)) {
    if (t.type !== 'expense') continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amountMinor);
  }
  return [...map.entries()]
    .map(([categoryId, total]) => ({ categoryId, total }))
    .sort((a, b) => b.total - a.total);
}

export function subjectName(state: AppState, subjectId?: string): string | undefined {
  if (!subjectId) return undefined;
  return alive(state.subjects).find((s) => s.id === subjectId)?.name;
}

export function categoryName(state: AppState, categoryId: string): string {
  return alive(state.categories).find((c) => c.id === categoryId)?.name ?? 'Tanpa kategori';
}

/** Kategori aktif untuk formulir baru: arsip tetap muncul di riwayat, bukan di pilihan. */
export function activeCategories(state: AppState): Category[] {
  return alive(state.categories).filter((c) => !c.archivedAt);
}
