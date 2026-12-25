import type { AppState, Budget, Category, MoneyTransaction, PaymentType } from './types';
import { emptyWalletSetup } from './types';
import { formatIdr } from './money';
import { DomainRuleError } from './errors';
import { monthKey, isValidMonthKey } from './id';
import { monthLabel, monthShortName } from './format';

function monthOf(iso: string): string {
  return monthKey(new Date(iso));
}

function inMonth(iso: string, yearMonth: string): boolean {
  return monthOf(iso) === yearMonth;
}

export function alive<T extends { deletedAt?: string }>(items: T[]): T[] {
  return items.filter((i) => !i.deletedAt);
}

/**
 * Transaksi alive pada bulan lokal `yearMonth`.
 * Bila `uid` diberikan, hanya transaksi milik `uid`; bila tidak, pemanggil wajib
 * memakai state yang sudah diproyeksikan `scopeState` (perilaku lama dipertahankan).
 */
export function transactionsOfMonth(state: AppState, yearMonth: string, uid?: string | null): MoneyTransaction[] {
  const rows = alive(state.transactions).filter((t) => inMonth(t.occurredAt, yearMonth));
  if (uid === undefined) return rows;
  if (!uid) return [];
  return rows.filter((t) => t.ownerUid === uid);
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

export const TOTAL_BALANCE_OVERFLOW_ERROR = 'Total saldo melebihi batas angka yang didukung';

/**
 * Memeriksa agregat transaksi milik satu pemilik: total pemasukan/pengeluaran per bulan
 * dan total pengeluaran per kategori harus tetap safe integer. Mengembalikan pesan error
 * atau null. Dipakai guard command dan validasi migrasi agar tidak ada overflow atau
 * pembulatan diam-diam.
 */
export function financialAggregateError(state: AppState, uid: string): string | null {
  const monthly = new Map<string, { income: number; expense: number }>();
  const perCategory = new Map<string, number>();
  for (const t of alive(state.transactions)) {
    if (t.ownerUid !== uid) continue;
    if (!Number.isFinite(t.amountMinor) || !Number.isSafeInteger(t.amountMinor)) {
      return 'Nominal transaksi di luar batas angka yang didukung';
    }
    const key = monthOf(t.occurredAt);
    const bucket = monthly.get(key) ?? { income: 0, expense: 0 };
    if (t.type === 'income') {
      bucket.income += t.amountMinor;
      if (!Number.isSafeInteger(bucket.income)) {
        return `Total pemasukan ${monthLabel(key)} melebihi batas angka yang didukung`;
      }
    } else {
      bucket.expense += t.amountMinor;
      if (!Number.isSafeInteger(bucket.expense)) {
        return `Total pengeluaran ${monthLabel(key)} melebihi batas angka yang didukung`;
      }
      const categoryKey = `${key}\u0000${t.categoryId}`;
      const categoryTotal = (perCategory.get(categoryKey) ?? 0) + t.amountMinor;
      if (!Number.isSafeInteger(categoryTotal)) {
        return 'Total pengeluaran kategori melebihi batas angka yang didukung';
      }
      perCategory.set(categoryKey, categoryTotal);
    }
    monthly.set(key, bucket);
  }
  return null;
}

export function assertFinancialAggregates(state: AppState, uid: string): void {
  const error = financialAggregateError(state, uid);
  if (error) throw new DomainRuleError(error);
}

/**
 * Validates that a projected state keeps both wallets in the active owner's account
 * valid (non-negative and safe integer), the combined balance a safe integer, and all
 * monthly/category transaction aggregates safe integers. Used by finance commands before
 * writing. Throws DomainRuleError with a user-facing Indonesian message on violation.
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
  if (!Number.isSafeInteger(after.cash + after.cashless)) {
    throw new DomainRuleError(TOTAL_BALANCE_OVERFLOW_ERROR);
  }
  assertFinancialAggregates(next, uid);
}

export function budgetFor(state: AppState, yearMonth: string, uid?: string | null): Budget | undefined {
  return alive(state.budgets).find(
    (b) => b.periodYearMonth === yearMonth && (uid === undefined || b.ownerUid === uid),
  );
}

export interface BudgetUsage {
  limit: number;
  used: number;
  remaining: number;
  over: boolean;
  /** Persentase bar visual, dibatasi 0-100. Pertahankan nama ini untuk kompatibilitas. */
  percent: number;
}

/**
 * Pemakaian anggaran periode. Bila `uid` diberikan, hanya transaksi milik `uid` yang
 * dihitung; bila tidak, state dianggap sudah diproyeksikan `scopeState`.
 */
export function budgetUsage(state: AppState, yearMonth: string, uid?: string | null): BudgetUsage | null {
  const budget = budgetFor(state, yearMonth, uid);
  if (!budget) return null;
  const used = sumByType(transactionsOfMonth(state, yearMonth, uid), 'expense');
  const limit = budget.limitMinor;
  return {
    limit,
    used,
    remaining: limit - used,
    over: used > limit,
    percent: limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0,
  };
}

export interface BudgetProgress {
  limit: number;
  used: number;
  remaining: number;
  over: boolean;
  /** Nominal kelebihan di atas batas; 0 bila tidak terlampaui. */
  overAmount: number;
  /** Persentase aktual tanpa dibatasi 100, dibulatkan dua desimal; 0 bila limit 0. */
  percentActual: number;
  /** Lebar bar visual yang dibatasi 0-100. */
  percentBar: number;
}

/** Turunan presentasi dari BudgetUsage: persentase aktual dan bagian overbudget. */
export function budgetProgress(usage: BudgetUsage | null): BudgetProgress | null {
  if (!usage) return null;
  const { limit, used, remaining, over } = usage;
  const rawPercent = limit > 0 ? (used / limit) * 100 : 0;
  const percentActual = Number.isFinite(rawPercent) ? Math.round(rawPercent * 100) / 100 : 0;
  const percentBar = Number.isFinite(rawPercent)
    ? Math.max(0, Math.min(100, Math.round(rawPercent)))
    : 0;
  return {
    limit,
    used,
    remaining,
    over,
    overAmount: over ? used - limit : 0,
    percentActual,
    percentBar,
  };
}

export function expenseByCategory(
  state: AppState,
  yearMonth: string,
  uid?: string | null,
): { categoryId: string; total: number }[] {
  const map = new Map<string, number>();
  for (const t of transactionsOfMonth(state, yearMonth, uid)) {
    if (t.type !== 'expense') continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amountMinor);
  }
  return [...map.entries()]
    .map(([categoryId, total]) => ({ categoryId, total }))
    .sort((a, b) => b.total - a.total || a.categoryId.localeCompare(b.categoryId));
}

export interface MonthlySummary {
  periodYearMonth: string;
  income: number;
  expense: number;
  /** Selisih bersih periode = pemasukan - pengeluaran. Bukan saldo saat ini. */
  net: number;
  transactionCount: number;
}

/**
 * Ringkasan periode: hanya transaksi alive milik `uid` pada bulan lokal `yearMonth`.
 * Opening balance dan transfer internal tidak pernah masuk karena keduanya bukan
 * MoneyTransaction.
 */
export function monthlySummary(
  state: AppState,
  yearMonth: string,
  uid: string | null = state.currentUserId,
): MonthlySummary {
  const txs = transactionsOfMonth(state, yearMonth, uid);
  const income = sumByType(txs, 'income');
  const expense = sumByType(txs, 'expense');
  return {
    periodYearMonth: yearMonth,
    income,
    expense,
    net: income - expense,
    transactionCount: txs.length,
  };
}

export interface ExpenseCategoryBreakdownItem {
  categoryId: string;
  name: string;
  /** True bila kategori sudah diarsipkan; transaksi historis tetap ditampilkan. */
  archived: boolean;
  total: number;
  /** Persentase terhadap total pengeluaran periode, dua desimal; 0 bila total 0. */
  percent: number;
}

/**
 * Rincian pengeluaran per kategori, urut dari nominal terbesar. Hanya transaksi
 * pengeluaran alive milik `uid`; transfer dan saldo awal tidak termasuk.
 */
export function expenseCategoryBreakdown(
  state: AppState,
  yearMonth: string,
  uid: string | null = state.currentUserId,
): ExpenseCategoryBreakdownItem[] {
  const rows = expenseByCategory(state, yearMonth, uid);
  const total = sumByType(transactionsOfMonth(state, yearMonth, uid), 'expense');
  return rows.map((row) => {
    const category = alive(state.categories).find(
      (c) => c.id === row.categoryId && (uid === null || c.ownerUid === uid),
    );
    return {
      categoryId: row.categoryId,
      name: category?.name ?? 'Tanpa kategori',
      archived: Boolean(category?.archivedAt),
      total: row.total,
      percent: total > 0 ? Math.round((row.total / total) * 10000) / 100 : 0,
    };
  });
}

export interface WeeklyTrendBucket {
  key: string;
  /** YYYY-MM-DD lokal. */
  startDate: string;
  /** YYYY-MM-DD lokal. */
  endDate: string;
  label: string;
  income: number;
  expense: number;
  transactionCount: number;
}

/**
 * Rangkaian waktu mingguan dalam satu bulan lokal (tanggal 1-7, 8-14, 15-21, 22-28,
 * dan 29-akhir bulan bila ada). Setiap transaksi ditempatkan berdasarkan tanggal lokal
 * `occurredAt`, bukan UTC. Tanpa transaksi, seluruh bucket tetap dikembalikan dengan nilai 0.
 */
export function weeklyTrendOfMonth(
  state: AppState,
  yearMonth: string,
  uid: string | null = state.currentUserId,
): WeeklyTrendBucket[] {
  if (!isValidMonthKey(yearMonth)) return [];
  const [year, month] = yearMonth.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const buckets: WeeklyTrendBucket[] = [];
  for (let start = 1; start <= lastDay; start += 7) {
    const end = Math.min(start + 6, lastDay);
    buckets.push({
      key: `${yearMonth}:${start}-${end}`,
      startDate: `${yearMonth}-${String(start).padStart(2, '0')}`,
      endDate: `${yearMonth}-${String(end).padStart(2, '0')}`,
      label: `${start}–${end} ${monthShortName(yearMonth)}`,
      income: 0,
      expense: 0,
      transactionCount: 0,
    });
  }
  for (const t of transactionsOfMonth(state, yearMonth, uid)) {
    const day = new Date(t.occurredAt).getDate();
    const index = Math.min(buckets.length - 1, Math.floor((day - 1) / 7));
    if (index < 0) continue;
    const bucket = buckets[index];
    if (t.type === 'income') bucket.income += t.amountMinor;
    else bucket.expense += t.amountMinor;
    bucket.transactionCount += 1;
  }
  return buckets;
}

export interface MonthlyReportData {
  periodYearMonth: string;
  summary: MonthlySummary;
  budget: BudgetUsage | null;
  progress: BudgetProgress | null;
  categoryBreakdown: ExpenseCategoryBreakdownItem[];
  weeklyTrend: WeeklyTrendBucket[];
  /** True bila periode tidak memiliki transaksi pemasukan/pengeluaran (transfer tidak dihitung). */
  isEmpty: boolean;
}

/** Kumpulan seluruh angka laporan bulanan dari satu sumber shared. */
export function monthlyReportData(
  state: AppState,
  yearMonth: string,
  uid: string | null = state.currentUserId,
): MonthlyReportData {
  const summary = monthlySummary(state, yearMonth, uid);
  const budget = budgetUsage(state, yearMonth, uid);
  return {
    periodYearMonth: yearMonth,
    summary,
    budget,
    progress: budgetProgress(budget),
    categoryBreakdown: expenseCategoryBreakdown(state, yearMonth, uid),
    weeklyTrend: weeklyTrendOfMonth(state, yearMonth, uid),
    isEmpty: summary.transactionCount === 0,
  };
}

export function subjectName(state: AppState, subjectId?: string): string | undefined {
  if (!subjectId) return undefined;
  return alive(state.subjects).find((s) => s.id === subjectId)?.name;
}

export function categoryName(state: AppState, categoryId: string, uid?: string | null): string {
  return (
    alive(state.categories).find(
      (c) => c.id === categoryId && (uid === undefined || c.ownerUid === uid),
    )?.name ?? 'Tanpa kategori'
  );
}

/** Kategori aktif untuk formulir baru: arsip tetap muncul di riwayat, bukan di pilihan. */
export function activeCategories(state: AppState): Category[] {
  return alive(state.categories).filter((c) => !c.archivedAt);
}
