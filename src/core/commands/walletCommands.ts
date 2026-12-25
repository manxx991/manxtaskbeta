import type { AppState, PaymentType } from '../types';
import { withWalletSetup } from '../demo';
import { assertWalletProjection, walletBalances } from '../finance';
import { MAX_AMOUNT_MINOR, validateTransfer } from '../money';
import { upsertById } from '../upsert';
import { DomainRuleError } from '../errors';

export interface OpeningBalanceInput {
  openingCash: number;
  openingCashless: number;
  startDate?: string;
}

export interface TransferInput {
  fromWallet: PaymentType;
  toWallet: PaymentType;
  amountMinor: number;
  occurredAt: string;
}

/** Saldo awal disimpan per pemilik; identitas batch contoh dipertahankan oleh withWalletSetup. */
export function saveOpeningBalance(state: AppState, ownerUid: string, input: OpeningBalanceInput): AppState {
  for (const [label, value] of [
    ['Cash', input.openingCash],
    ['Cashless', input.openingCashless],
  ] as const) {
    if (!Number.isFinite(value) || !Number.isSafeInteger(value) || value < 0) {
      throw new DomainRuleError(`Saldo awal ${label} harus angka bulat 0 atau lebih`);
    }
    if (value > MAX_AMOUNT_MINOR) {
      throw new DomainRuleError('Nominal melebihi batas 1.000.000.000.000');
    }
  }
  const next = withWalletSetup(state, ownerUid, {
    openingCash: input.openingCash,
    openingCashless: input.openingCashless,
    startDate: input.startDate,
  });
  assertWalletProjection(state, next, ownerUid);
  return next;
}

/**
 * Validasi memakai saldo terbaru dari state yang diberikan (bukan saldo saat form dibuka),
 * sehingga dua transfer bersamaan tidak dapat membuat saldo negatif.
 */
export function transferWallet(
  state: AppState,
  ownerUid: string,
  draftId: string,
  input: TransferInput,
  nowIso: string,
): AppState {
  const wallets = walletBalances(state, ownerUid);
  const problem = validateTransfer(wallets, input.fromWallet, input.toWallet, String(input.amountMinor));
  if (problem) throw new DomainRuleError(problem);
  if (!input.occurredAt || Number.isNaN(new Date(input.occurredAt).getTime())) {
    throw new DomainRuleError('Tanggal transfer tidak valid');
  }

  const existing = state.transfers.find((transfer) => transfer.id === draftId);
  const next: AppState = {
    ...state,
    transfers: upsertById(state.transfers, {
      id: draftId,
      ownerUid,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      fromWallet: input.fromWallet,
      toWallet: input.toWallet,
      amountMinor: input.amountMinor,
      occurredAt: input.occurredAt,
    }),
  };
  assertWalletProjection(state, next, ownerUid);
  return next;
}
