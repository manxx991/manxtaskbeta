import {
  createTransaction,
  updateTransaction,
  type TransactionInput,
} from '@manxtask/core/commands/transactionCommands';
import type { TransferInput } from '@manxtask/core/commands/walletCommands';
import { DomainRuleError } from '@manxtask/core/errors';
import { walletBalances } from '@manxtask/core/finance';
import { localDateKey } from '@manxtask/core/format';
import { parseAmount, validateTransfer } from '@manxtask/core/money';
import type {
  AppState,
  MoneyTransaction,
  PaymentType,
  TransactionType,
} from '@manxtask/core/types';
import { isValidLocalDateKey } from './financeState';

export interface TransactionFormDraft {
  type: TransactionType | string;
  amount: string;
  categoryId: string;
  paymentType: PaymentType | string;
  /** YYYY-MM-DD local date. */
  date: string;
  note: string;
}

export interface TransactionFormErrors {
  type?: string;
  amount?: string;
  category?: string;
  paymentType?: string;
  date?: string;
  general?: string;
}

export type TransactionValidation =
  | {
      ok: true;
      errors: TransactionFormErrors;
      input: TransactionInput;
      amountValue: number;
    }
  | { ok: false; errors: TransactionFormErrors };

export interface TransferFormDraft {
  fromWallet: PaymentType | string;
  toWallet: PaymentType | string;
  amount: string;
  date: string;
}

export interface TransferFormErrors {
  fromWallet?: string;
  toWallet?: string;
  amount?: string;
  date?: string;
  general?: string;
}

export type TransferValidation =
  | { ok: true; errors: TransferFormErrors; input: TransferInput; amountValue: number }
  | { ok: false; errors: TransferFormErrors };

export const TRANSACTION_TYPE_OPTIONS: Array<{ value: TransactionType; label: string }> = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
];

export function transactionTypeLabel(type: TransactionType): string {
  return type === 'income' ? 'Pemasukan' : 'Pengeluaran';
}

export function draftFromTransaction(transaction: MoneyTransaction): TransactionFormDraft {
  const date = new Date(transaction.occurredAt);
  return {
    type: transaction.type,
    amount: String(transaction.amountMinor),
    categoryId: transaction.categoryId,
    paymentType: transaction.paymentType,
    date: localDateKey(date),
    note: transaction.note ?? '',
  };
}

/**
 * Form-level validation for create/edit transaction. Field checks use shared
 * parseAmount and the final balance/category checks are executed through the
 * shared createTransaction/updateTransaction commands (no duplicated rules).
 */
export function validateTransactionDraft(
  state: AppState,
  uid: string | null,
  draft: TransactionFormDraft,
  options: { editing?: MoneyTransaction | null; draftId: string; now?: Date },
): TransactionValidation {
  const errors: TransactionFormErrors = {};
  if (!uid) {
    return {
      ok: false,
      errors: { general: 'Tidak ada akun aktif. Masuk dulu sebelum menyimpan.' },
    };
  }
  if (draft.type !== 'income' && draft.type !== 'expense') {
    errors.type = 'Jenis transaksi tidak valid';
  }
  const parsed = parseAmount(draft.amount);
  if (!parsed.ok) errors.amount = parsed.error;

  const categoryId = draft.categoryId.trim();
  if (!categoryId) {
    errors.category = 'Kategori perlu dipilih';
  } else {
    const category = state.categories.find(
      (item) => item.id === categoryId && !item.deletedAt,
    );
    const editing = options.editing;
    if (category) {
      if (category.ownerUid !== uid) {
        errors.category = 'Kategori bukan milik akun ini';
      } else {
        const keepLegacy = Boolean(
          editing && editing.categoryId === categoryId && editing.type === draft.type,
        );
        if (category.transactionType !== draft.type && !keepLegacy) {
          errors.category = 'Kategori tidak sesuai jenis transaksi';
        } else if (category.archivedAt && categoryId !== editing?.categoryId) {
          errors.category = 'Kategori sudah diarsipkan';
        }
      }
    } else if (categoryId !== editing?.categoryId) {
      errors.category = 'Kategori tidak ditemukan';
    }
  }

  if (draft.paymentType !== 'cash' && draft.paymentType !== 'cashless') {
    errors.paymentType = 'Dompet transaksi tidak valid';
  }

  const now = options.now ?? new Date();
  const today = localDateKey(now);
  if (!draft.date) errors.date = 'Tanggal perlu diisi';
  else if (!isValidLocalDateKey(draft.date)) errors.date = 'Tanggal tidak valid';
  else if (draft.date > today) errors.date = 'Tanggal tidak boleh di masa depan';

  if (Object.keys(errors).length > 0 || !parsed.ok) return { ok: false, errors };

  const base = options.editing ? new Date(options.editing.occurredAt) : now;
  const [year, month, day] = draft.date.split('-').map(Number);
  const occurred = new Date(year, month - 1, day, base.getHours(), base.getMinutes(), 0, 0);
  if (Number.isNaN(occurred.getTime())) {
    return { ok: false, errors: { date: 'Tanggal tidak valid' } };
  }

  const input: TransactionInput = {
    type: draft.type as TransactionType,
    amountMinor: parsed.value,
    categoryId,
    occurredAt: occurred.toISOString(),
    paymentType: draft.paymentType as PaymentType,
    note: draft.note.trim() || undefined,
  };

  try {
    if (options.editing) {
      updateTransaction(state, options.editing.id, input, now.toISOString());
    } else {
      createTransaction(state, uid, options.draftId, input, now.toISOString());
    }
  } catch (error) {
    if (error instanceof DomainRuleError) {
      return { ok: false, errors: { general: error.message } };
    }
    return { ok: false, errors: { general: 'Transaksi tidak dapat divalidasi.' } };
  }

  return { ok: true, errors, input, amountValue: parsed.value };
}

/**
 * Form-level validation for internal transfer. Transfer rules and wallet balance
 * are validated by shared validateTransfer; transferWallet revalidates at commit time.
 */
export function validateTransferDraft(
  state: AppState,
  uid: string | null,
  draft: TransferFormDraft,
  options: { now?: Date } = {},
): TransferValidation {
  const errors: TransferFormErrors = {};
  if (!uid) {
    return {
      ok: false,
      errors: { general: 'Tidak ada akun aktif. Masuk dulu sebelum menyimpan.' },
    };
  }
  if (draft.fromWallet !== 'cash' && draft.fromWallet !== 'cashless') {
    errors.fromWallet = 'Dompet asal tidak valid';
  }
  if (draft.toWallet !== 'cash' && draft.toWallet !== 'cashless') {
    errors.toWallet = 'Dompet tujuan tidak valid';
  }
  const parsed = parseAmount(draft.amount);
  if (!parsed.ok) errors.amount = parsed.error;

  const now = options.now ?? new Date();
  const today = localDateKey(now);
  if (!draft.date) errors.date = 'Tanggal perlu diisi';
  else if (!isValidLocalDateKey(draft.date)) errors.date = 'Tanggal tidak valid';
  else if (draft.date > today) errors.date = 'Tanggal tidak boleh di masa depan';

  if (Object.keys(errors).length > 0 || !parsed.ok) return { ok: false, errors };

  const wallets = walletBalances(state, uid);
  const problem = validateTransfer(
    wallets,
    draft.fromWallet as PaymentType,
    draft.toWallet as PaymentType,
    draft.amount,
  );
  if (problem) return { ok: false, errors: { general: problem } };

  const [year, month, day] = draft.date.split('-').map(Number);
  const occurredAt = new Date(
    year,
    month - 1,
    day,
    now.getHours(),
    now.getMinutes(),
    0,
    0,
  ).toISOString();

  return {
    ok: true,
    errors,
    amountValue: parsed.value,
    input: {
      fromWallet: draft.fromWallet as PaymentType,
      toWallet: draft.toWallet as PaymentType,
      amountMinor: parsed.value,
      occurredAt,
    },
  };
}
