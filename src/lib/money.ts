import type { PaymentType } from '../types';

/** Batas nominal yang masih aman sebagai integer JavaScript (2^53-1 jauh di atas batas ini). */
export const MAX_AMOUNT_MINOR = 1_000_000_000_000;

export type AmountResult = { ok: true; value: number } | { ok: false; error: string };

/**
 * Validasi input nominal apa adanya. Tanda minus tidak dibuang diam-diam: "-5000"
 * adalah input tidak valid, bukan 5000.
 */
export function parseAmount(raw: string, opts: { allowZero?: boolean } = {}): AmountResult {
  const text = raw.trim();
  if (!text) return { ok: false, error: 'Nominal perlu diisi' };
  if (!/^\d+$/.test(text)) return { ok: false, error: 'Nominal harus angka bulat tanpa tanda atau pemisah' };
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return { ok: false, error: 'Nominal di luar batas angka yang didukung' };
  if (value > MAX_AMOUNT_MINOR) return { ok: false, error: 'Nominal melebihi batas 1.000.000.000.000' };
  if (!opts.allowZero && value === 0) return { ok: false, error: 'Nominal harus lebih dari nol' };
  return { ok: true, value };
}

export const walletNames: Record<PaymentType, string> = { cash: 'Cash', cashless: 'Cashless' };

export function validateTransfer(
  wallets: Record<PaymentType, number>,
  from: PaymentType,
  to: PaymentType,
  rawAmount: string,
): string | null {
  if (from === to) return 'Dompet asal dan tujuan harus berbeda';
  const amount = parseAmount(rawAmount);
  if (!amount.ok) return amount.error;
  if (amount.value > wallets[from]) return `Saldo ${walletNames[from]} tidak cukup (${formatIdr(wallets[from])})`;
  return null;
}

export function formatIdr(value: number): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}Rp${Math.abs(Math.round(value)).toLocaleString('id-ID')}`;
}
