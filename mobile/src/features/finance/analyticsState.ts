/**
 * Helper visualisasi berbasis View/StyleSheet. Semua rasio dijaga aman:
 * nilai negatif, NaN, Infinity, atau pembagi nol menghasilkan 0.
 */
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
