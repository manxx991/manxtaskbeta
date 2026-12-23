import type { AppState, PaymentType } from '../types';
import { withWalletSetup } from '../demo';
import { walletBalances } from '../finance';
import { validateTransfer } from '../money';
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
  return withWalletSetup(state, ownerUid, {
    openingCash: input.openingCash,
    openingCashless: input.openingCashless,
    startDate: input.startDate,
  });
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

  const existing = state.transfers.find((transfer) => transfer.id === draftId);
  return {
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
}
