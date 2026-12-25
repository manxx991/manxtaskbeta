import type { PaymentType } from './types';

/**
 * Batas nominal yang masih aman sebagai integer JavaScript (2^53-1 jauh di atas batas ini).
 */
export const MAX_AMOUNT_MINOR = 1_000_000_000_000;

export const AMOUNT_REQUIRED_ERROR = 'Nominal perlu diisi';
export const AMOUNT_INTEGER_ERROR = 'Nominal harus angka bulat tanpa tanda atau pemisah';
export const AMOUNT_UNSAFE_ERROR = 'Nominal di luar batas angka yang didukung';
export const AMOUNT_MAX_ERROR = 'Nominal melebihi batas 1.000.000.000.000';
export const AMOUNT_ZERO_ERROR = 'Nominal harus lebih dari nol';

export type AmountResult = { ok: true; value: number } | { ok: false; error: string };

/**
 * Validasi input nominal apa adanya. Tanda minus tidak dibuang diam-diam: "-5000"
 * adalah input tidak valid, bukan 5000.
 */
export function parseAmount(raw: string, opts: { allowZero?: boolean } = {}): AmountResult {
  const text = raw.trim();
  if (!text) return { ok: false, error: AMOUNT_REQUIRED_ERROR };
  if (!/^\d+$/.test(text)) return { ok: false, error: AMOUNT_INTEGER_ERROR };
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return { ok: false, error: AMOUNT_UNSAFE_ERROR };
  if (value > MAX_AMOUNT_MINOR) return { ok: false, error: AMOUNT_MAX_ERROR };
  if (!opts.allowZero && value === 0) return { ok: false, error: AMOUNT_ZERO_ERROR };
  return { ok: true, value };
}

/**
 * Validasi nominal numerik (bukan string) untuk command domain: integer Rupiah aman,
 * lebih dari nol, dan tidak melebihi MAX_AMOUNT_MINOR. Menolak NaN, Infinity, pecahan,
 * negatif, nol, dan overflow.
 */
export function validateAmountMinor(value: unknown): AmountResult {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isSafeInteger(value)) {
    return { ok: false, error: AMOUNT_UNSAFE_ERROR };
  }
  if (value <= 0) return { ok: false, error: AMOUNT_ZERO_ERROR };
  if (value > MAX_AMOUNT_MINOR) return { ok: false, error: AMOUNT_MAX_ERROR };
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
