import type { AppState, PaymentType, TransactionType } from '../types';
import { assertWalletProjection } from '../finance';
import { DomainRuleError } from '../errors';
import { MAX_AMOUNT_MINOR } from '../money';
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

/** Domain-level validation shared by create/update transaction. */
function assertValidTransactionInput(
  state: AppState,
  ownerUid: string,
  input: TransactionInput,
  existing?: { categoryId: string; type: TransactionType },
): void {
  if (input.type !== 'income' && input.type !== 'expense') {
    throw new DomainRuleError('Jenis transaksi tidak valid');
  }
  if (
    typeof input.amountMinor !== 'number' ||
    !Number.isFinite(input.amountMinor) ||
    !Number.isSafeInteger(input.amountMinor) ||
    input.amountMinor <= 0
  ) {
    throw new DomainRuleError('Nominal transaksi harus angka bulat lebih dari nol');
  }
  if (input.amountMinor > MAX_AMOUNT_MINOR) {
    throw new DomainRuleError('Nominal melebihi batas 1.000.000.000.000');
  }
  if (input.paymentType !== 'cash' && input.paymentType !== 'cashless') {
    throw new DomainRuleError('Dompet transaksi tidak valid');
  }
  if (typeof input.categoryId !== 'string' || !input.categoryId.trim()) {
    throw new DomainRuleError('Kategori transaksi perlu dipilih');
  }
  if (!input.occurredAt || Number.isNaN(new Date(input.occurredAt).getTime())) {
    throw new DomainRuleError('Tanggal transaksi tidak valid');
  }
  const category = state.categories.find(
    (item) => item.id === input.categoryId && !item.deletedAt,
  );
  if (category) {
    if (category.ownerUid !== ownerUid) {
      throw new DomainRuleError('Kategori bukan milik akun ini');
    }
    if (
      category.transactionType !== input.type &&
      !(existing && existing.categoryId === input.categoryId && existing.type === input.type)
    ) {
      throw new DomainRuleError('Kategori tidak sesuai dengan jenis transaksi');
    }
  }
}

export function createTransaction(state: AppState, ownerUid: string, draftId: string, input: TransactionInput, nowIso: string): AppState {
  assertValidTransactionInput(state, ownerUid, input);
  const existing = state.transactions.find((item) => item.id === draftId);
  const next: AppState = {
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
  assertWalletProjection(state, next, ownerUid);
  return next;
}

export function updateTransaction(state: AppState, transactionId: string, input: TransactionInput, nowIso: string): AppState {
  const existing = state.transactions.find(
    (item) => item.id === transactionId && !item.deletedAt,
  );
  if (!existing) return state;
  assertValidTransactionInput(state, existing.ownerUid, input, existing);
  const next: AppState = {
    ...state,
    transactions: state.transactions.map((item) =>
      item.id === transactionId ? { ...item, ...cleanTransaction(input), updatedAt: nowIso } : item,
    ),
  };
  assertWalletProjection(state, next, existing.ownerUid);
  return next;
}

export function deleteTransaction(state: AppState, transactionId: string, nowIso: string): AppState {
  const existing = state.transactions.find(
    (item) => item.id === transactionId && !item.deletedAt,
  );
  if (!existing) return state;
  const next: AppState = {
    ...state,
    transactions: state.transactions.map((item) =>
      item.id === transactionId ? { ...item, deletedAt: nowIso } : item,
    ),
  };
  assertWalletProjection(state, next, existing.ownerUid);
  return next;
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
