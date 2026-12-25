import { isValidMonthKey, monthKey } from '@manxtask/core/format';
import type { BudgetUsage } from '@manxtask/core/finance';
import { parseAmount } from '@manxtask/core/money';

export interface BudgetFormDraft {
  period: string;
  amount: string;
}

export interface BudgetFormErrors {
  period?: string;
  amount?: string;
  general?: string;
}

export type BudgetFormValidation =
  | {
      ok: true;
      errors: BudgetFormErrors;
      input: { periodYearMonth: string; limitMinor: number };
      amountValue: number;
    }
  | { ok: false; errors: BudgetFormErrors };

/**
 * Validasi formulir anggaran. Nominal memakai shared `parseAmount` sehingga aturan
 * kosong, nol, negatif, pecahan, NaN, Infinity, dan batas maksimum sama dengan modul
 * keuangan lain. Periode harus YYYY-MM lokal yang valid.
 */
export function validateBudgetDraft(draft: BudgetFormDraft): BudgetFormValidation {
  const errors: BudgetFormErrors = {};
  if (!isValidMonthKey(draft.period)) errors.period = 'Periode anggaran tidak valid';
  const parsed = parseAmount(draft.amount);
  if (!parsed.ok) errors.amount = parsed.error;
  if (Object.keys(errors).length > 0 || !parsed.ok) return { ok: false, errors };
  return {
    ok: true,
    errors,
    amountValue: parsed.value,
    input: { periodYearMonth: draft.period, limitMinor: parsed.value },
  };
}

export type BudgetStatusKind =
  | 'none'
  | 'available'
  | 'within'
  | 'reached'
  | 'over'
  | 'zero-limit';

export type BudgetStatusTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

export interface BudgetStatus {
  kind: BudgetStatusKind;
  label: string;
  tone: BudgetStatusTone;
}

/**
 * Status anggaran berbasis angka shared: belum ada, belum ada pengeluaran, di bawah batas,
 * tepat 100%, atau terlampaui. Tidak ada ambang "mendekati batas" karena PRD (BUD-01..07)
 * hanya mendefinisikan keadaan terlampaui.
 */
export function budgetStatus(usage: BudgetUsage | null): BudgetStatus {
  if (!usage) return { kind: 'none', label: 'Belum ada anggaran', tone: 'neutral' };
  if (usage.over) return { kind: 'over', label: 'Anggaran terlampaui', tone: 'danger' };
  if (usage.limit <= 0) return { kind: 'zero-limit', label: 'Batas anggaran Rp0', tone: 'warning' };
  if (usage.used === 0) {
    return { kind: 'available', label: 'Belum ada pengeluaran', tone: 'primary' };
  }
  if (usage.used === usage.limit) {
    return { kind: 'reached', label: 'Anggaran tepat terpakai', tone: 'warning' };
  }
  return { kind: 'within', label: 'Dalam anggaran', tone: 'success' };
}

export function currentBudgetPeriod(now: Date = new Date()): string {
  return monthKey(now);
}
