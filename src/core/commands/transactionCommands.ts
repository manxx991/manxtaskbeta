import type { AppState, PaymentType, TransactionType } from '../types';
import { upsertById } from '../upsert';

export interface TransactionInput {
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  occurredAt: string;
  paymentType: PaymentType;
  note?: string;
}

export interface CategoryInput {
  name: string;
  transactionType: TransactionType;
}

function cleanTransaction(input: TransactionInput) {
  return {
    type: input.type,
    amountMinor: input.amountMinor,
    categoryId: input.categoryId,
    occurredAt: input.occurredAt,
    paymentType: input.paymentType,
    note: input.note?.trim() || undefined,
  };
}

export function createTransaction(state: AppState, ownerUid: string, draftId: string, input: TransactionInput, nowIso: string): AppState {
  const existing = state.transactions.find((item) => item.id === draftId);
  return {
    ...state,
    transactions: upsertById(state.transactions, {
      id: draftId,
      ownerUid,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      currencyCode: 'IDR',
      ...cleanTransaction(input),
    }),
  };
}

export function updateTransaction(state: AppState, transactionId: string, input: TransactionInput, nowIso: string): AppState {
  return {
    ...state,
    transactions: state.transactions.map((item) =>
      item.id === transactionId ? { ...item, ...cleanTransaction(input), updatedAt: nowIso } : item,
    ),
  };
}

export function deleteTransaction(state: AppState, transactionId: string, nowIso: string): AppState {
  return {
    ...state,
    transactions: state.transactions.map((item) => (item.id === transactionId ? { ...item, deletedAt: nowIso } : item)),
  };
}

export function createCategory(state: AppState, ownerUid: string, draftId: string, input: CategoryInput, nowIso: string): AppState {
  const existing = state.categories.find((item) => item.id === draftId);
  return {
    ...state,
    categories: upsertById(state.categories, {
      id: draftId,
      ownerUid,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      name: input.name.trim(),
      transactionType: input.transactionType,
    }),
  };
}

export function updateCategory(state: AppState, categoryId: string, input: CategoryInput, nowIso: string): AppState {
  return {
    ...state,
    categories: state.categories.map((item) =>
      item.id === categoryId ? { ...item, name: input.name.trim(), transactionType: input.transactionType, updatedAt: nowIso } : item,
    ),
  };
}

/**
 * Kategori yang masih dirujuk transaksi milik pemiliknya diarsipkan; yang tidak dipakai dihapus.
 * Kategori yang sudah diarsipkan dipulihkan.
 */
export function removeOrArchiveCategory(state: AppState, categoryId: string, nowIso: string): AppState {
  const category = state.categories.find((item) => item.id === categoryId);
  if (!category) return state;
  const used = state.transactions.some((item) => item.ownerUid === category.ownerUid && !item.deletedAt && item.categoryId === category.id);
  return {
    ...state,
    categories: state.categories.map((item) => {
      if (item.id !== categoryId) return item;
      if (item.archivedAt) return { ...item, archivedAt: undefined };
      if (used) return { ...item, archivedAt: nowIso };
      return { ...item, deletedAt: nowIso };
    }),
  };
}
