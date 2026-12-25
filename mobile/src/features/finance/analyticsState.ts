/**
 * Helper visualisasi untuk grafik keuangan native. Semua rasio dijaga aman:
 * nilai negatif, NaN, Infinity, atau pembagi nol tidak pernah menghasilkan NaN/Infinity.
 */

/** Urutan warna segmen donut; diulang bila jumlah kategori lebih banyak dari palet. */
export const DONUT_COLOR_KEYS = [
  'primary',
  'success',
  'warning',
  'danger',
  'textSecondary',
  'onPrimaryContainer',
] as const;

export type DonutColorKey = (typeof DONUT_COLOR_KEYS)[number];
export const DONUT_PALETTE_SIZE = DONUT_COLOR_KEYS.length;

export interface DonutSegment {
  categoryId: string;
  total: number;
  /** Proporsi persis terhadap total pengeluaran (0..1), dipakai untuk menggambar arc. */
  fraction: number;
  /** Persentase presentasi dua desimal (boleh 0 untuk kategori sangat kecil). */
  percent: number;
  colorKey: DonutColorKey;
  /** Posisi awal/akhir kumulatif 0..1 pada lingkaran. */
  startFraction: number;
  endFraction: number;
}

/**
 * Menyusun segmen donut dari daftar total kategori. Segmen dihitung dari proporsi
 * `total / totalExpense` yang belum dibulatkan, sehingga kategori sangat kecil tetap
 * mendapat segmen walau persentase presentasinya 0%. Bila total 0 atau tidak valid,
 * tidak ada segmen (tidak ada pembagian dengan nol).
 */
export function donutSegments(
  items: Array<{ categoryId: string; total: number }>,
  totalExpense: number,
): DonutSegment[] {
  if (!Number.isFinite(totalExpense) || totalExpense <= 0) return [];
  const segments: DonutSegment[] = [];
  let cursor = 0;
  for (const item of items) {
    if (!Number.isFinite(item.total) || item.total <= 0) continue;
    const fraction = Math.min(1, item.total / totalExpense);
    const startFraction = Math.min(1, Math.max(0, cursor));
    const endFraction = Math.min(1, startFraction + fraction);
    if (endFraction <= startFraction) continue;
    cursor = endFraction;
    segments.push({
      categoryId: item.categoryId,
      total: item.total,
      fraction,
      percent: Math.round(fraction * 10000) / 100,
      colorKey: DONUT_COLOR_KEYS[segments.length % DONUT_PALETTE_SIZE],
      startFraction,
      endFraction,
    });
  }
  return segments;
}

/** Panjang dash dan gap stroke donut; aman untuk 0, NaN, dan Infinity. */
export function donutDash(
  fraction: number,
  circumference: number,
): { dash: number; gap: number } {
  if (
    !Number.isFinite(fraction) ||
    !Number.isFinite(circumference) ||
    fraction <= 0 ||
    circumference <= 0
  ) {
    return { dash: 0, gap: 0 };
  }
  const clamped = Math.min(1, fraction);
  const dash = clamped * circumference;
  return { dash, gap: Math.max(0, circumference - dash) };
}

/** Skala sumbu Y yang dibulatkan ke angka rapi (1, 2, 2.5, 5 x 10^n). */
export function niceAxisMax(max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 0;
  const exponent = Math.floor(Math.log10(max));
  const base = Math.pow(10, exponent);
  const fraction = max / base;
  const nice =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  const result = nice * base;
  return Number.isFinite(result) ? result : 0;
}

/** Nilai tick sumbu Y dari 0 sampai max (inklusif), ascending. */
export function trendGridValues(max: number, steps = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0];
  const safeSteps = Number.isFinite(steps) && steps >= 1 ? Math.floor(steps) : 4;
  return Array.from({ length: safeSteps + 1 }, (_, index) => (max / safeSteps) * index);
}

/** Label pendek rentang tanggal untuk sumbu X, mis. "1–7" atau "29–31". */
export function weekAxisLabel(bucket: { startDate: string; endDate: string }): string {
  const start = Number(bucket.startDate.slice(8, 10));
  const end = Number(bucket.endDate.slice(8, 10));
  if (!Number.isFinite(start) || !Number.isFinite(end)) return '';
  return `${start}–${end}`;
}

export function barWidthPercent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || value <= 0 || max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

export function trendScaleMax(buckets: Array<{ income: number; expense: number }>): number {
  return buckets.reduce((max, bucket) => {
    const income = Number.isFinite(bucket.income) ? bucket.income : 0;
    const expense = Number.isFinite(bucket.expense) ? bucket.expense : 0;
    return Math.max(max, income, expense);
  }, 0);
}

export function safeNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** Tinggi bar grafik (0..maxHeight) yang aman dari NaN/Infinity dan pembagi nol. */
export function trendBarHeight(value: number, max: number, maxHeight = 96): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || value <= 0 || max <= 0) return 0;
  return Math.max(4, Math.min(maxHeight, Math.round((value / max) * maxHeight)));
}
