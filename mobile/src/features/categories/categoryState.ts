import type { AppState, Category, TransactionType } from '@manxtask/core/types';
import { findOwned } from '@manxtask/core/access';
import { activeCategories, alive } from '@manxtask/core/finance';

export interface CategoryDraft {
  name: string;
  transactionType: TransactionType | string;
}

export interface CategoryErrors {
  name?: string;
  transactionType?: string;
}

export type CategoryValidation =
  | {
      ok: true;
      errors: CategoryErrors;
      input: { name: string; transactionType: TransactionType };
    }
  | { ok: false; errors: CategoryErrors };

export const CATEGORY_TYPE_OPTIONS: Array<{ value: TransactionType; label: string }> = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
];

export function categoryTypeLabel(type: TransactionType): string {
  return type === 'income' ? 'Pemasukan' : 'Pengeluaran';
}

export function validateCategoryDraft(draft: CategoryDraft): CategoryValidation {
  const errors: CategoryErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Nama kategori perlu diisi';
  if (draft.transactionType !== 'expense' && draft.transactionType !== 'income') {
    errors.transactionType = 'Jenis kategori tidak valid';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    input: { name, transactionType: draft.transactionType as TransactionType },
  };
}

export function categoryUsageCount(state: AppState, categoryId: string | undefined): number {
  if (!categoryId) return 0;
  return alive(state.transactions).filter((transaction) => transaction.categoryId === categoryId)
    .length;
}

export function activeCategoriesByType(state: AppState, type: TransactionType): Category[] {
  return activeCategories(state).filter((category) => category.transactionType === type);
}

export function archivedCategoriesByType(state: AppState, type: TransactionType): Category[] {
  return alive(state.categories).filter(
    (category) => Boolean(category.archivedAt) && category.transactionType === type,
  );
}

/** Owner-scoped lookup; invalid id, deleted category, or another owner returns undefined. */
export function findCategoryForDetail(
  state: AppState,
  id: string | undefined,
  uid: string | null,
): Category | undefined {
  if (!id || !uid) return undefined;
  return findOwned(state.categories, id, uid);
}

export interface TransactionCategoryOption {
  id: string;
  name: string;
  archived: boolean;
  typeMismatch: boolean;
}

/**
 * Categories selectable on a new transaction (active + matching type).
 * When editing, the transaction's current category stays available even if it
 * was archived or had its type changed later, so other fields can still be edited.
 */
export function transactionCategoryOptions(
  state: AppState,
  type: TransactionType,
  editing?: { categoryId?: string } | null,
): TransactionCategoryOption[] {
  const active: TransactionCategoryOption[] = activeCategoriesByType(state, type).map(
    (category) => ({
      id: category.id,
      name: category.name,
      archived: false,
      typeMismatch: false,
    }),
  );
  const currentId = editing?.categoryId;
  if (!currentId || active.some((option) => option.id === currentId)) return active;
  const existing = state.categories.find(
    (category) => category.id === currentId && !category.deletedAt,
  );
  if (!existing) return active;
  return [
    {
      id: existing.id,
      name: existing.name,
      archived: Boolean(existing.archivedAt),
      typeMismatch: existing.transactionType !== type,
    },
    ...active,
  ];
}
