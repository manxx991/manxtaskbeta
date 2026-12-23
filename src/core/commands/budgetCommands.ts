import type { AppState } from '../types';
import { upsertById } from '../upsert';

export interface BudgetInput {
  periodYearMonth: string;
  limitMinor: number;
}

export function saveBudget(state: AppState, ownerUid: string, draftId: string, input: BudgetInput, nowIso: string): AppState {
  const existing = state.budgets.find((b) => b.ownerUid === ownerUid && b.periodYearMonth === input.periodYearMonth && !b.deletedAt);
  if (existing) {
    return {
      ...state,
      budgets: state.budgets.map((b) => (b.id === existing.id ? { ...b, limitMinor: input.limitMinor, updatedAt: nowIso } : b)),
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
      limitMinor: input.limitMinor,
      currencyCode: 'IDR',
    }),
  };
}
