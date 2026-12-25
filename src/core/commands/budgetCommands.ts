import type { AppState } from '../types';
import { DomainRuleError } from '../errors';
import { isValidMonthKey } from '../id';
import { AMOUNT_UNSAFE_ERROR, validateAmountMinor } from '../money';
import { upsertById } from '../upsert';

export interface BudgetInput {
  periodYearMonth: string;
  limitMinor: number;
}

/**
 * Satu anggaran per pemilik per bulan. Bila anggaran periode itu sudah ada, batasnya
 * diperbarui (bukan membuat baris baru). Command ini tidak mengubah saldo, transaksi,
 * maupun riwayat; input divalidasi dengan aturan nominal shared.
 */
export function saveBudget(state: AppState, ownerUid: string, draftId: string, input: BudgetInput, nowIso: string): AppState {
  if (!ownerUid) {
    throw new DomainRuleError('Tidak ada akun aktif. Masuk dulu sebelum menyimpan.');
  }
  if (!isValidMonthKey(input.periodYearMonth)) {
    throw new DomainRuleError('Periode anggaran tidak valid');
  }
  const amount = validateAmountMinor(input.limitMinor);
  if (!amount.ok) {
    throw new DomainRuleError(
      amount.error === AMOUNT_UNSAFE_ERROR
        ? 'Batas anggaran di luar batas angka yang didukung'
        : amount.error,
    );
  }

  const existing = state.budgets.find((b) => b.ownerUid === ownerUid && b.periodYearMonth === input.periodYearMonth && !b.deletedAt);
  if (existing) {
    return {
      ...state,
      budgets: state.budgets.map((b) => (b.id === existing.id ? { ...b, limitMinor: amount.value, updatedAt: nowIso } : b)),
    };
  }
  return {
    ...state,
    budgets: upsertById(state.budgets, {
      id: draftId,
      ownerUid,
      createdAt: nowIso,
      updatedAt: nowIso,
      periodYearMonth: input.periodYearMonth,
      limitMinor: amount.value,
      currencyCode: 'IDR',
    }),
  };
}
