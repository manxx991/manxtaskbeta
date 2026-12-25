import { View } from 'react-native';
import type { WeeklyTrendBucket } from '@manxtask/core/finance';
import { formatRupiah, monthLabel } from '@manxtask/core/format';
import {
  safeNonNegative,
  trendBarHeight,
  trendScaleMax,
} from '@/features/finance/analyticsState';
import { useTheme } from '@/theme';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { EmptyState } from './EmptyState';

export interface FinancialTrendChartProps {
  period: string;
  buckets: WeeklyTrendBucket[];
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const { spacing, radius } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
      <View
        style={{
          width: 12,
          height: 12,
          borderRadius: radius.tag,
          backgroundColor: color,
        }}
      />
      <AppText variant="labelSm" color="secondary">
        {label}
      </AppText>
    </View>
  );
}

const CHART_MAX_HEIGHT = 96;

/**
 * Grafik batang mingguan pemasukan dan pengeluaran berbasis View + StyleSheet
 * (tanpa dependency chart tambahan). Nilai eksak selalu tersedia sebagai daftar teks
 * sehingga informasi tidak bergantung pada warna atau tinggi bar.
 */
export function FinancialTrendChart({ period, buckets }: FinancialTrendChartProps) {
  const { colors, spacing, radius } = useTheme();
  const max = trendScaleMax(buckets);
  const totalIncome = buckets.reduce((acc, bucket) => acc + safeNonNegative(bucket.income), 0);
  const totalExpense = buckets.reduce((acc, bucket) => acc + safeNonNegative(bucket.expense), 0);
  const periodLabel = monthLabel(period);

  return (
    <AppCard>
      <View style={{ gap: spacing[3] }}>
        <View style={{ gap: spacing[1] }}>
          <AppText variant="titleMd">Grafik aktivitas keuangan</AppText>
          <AppText variant="bodySm" color="secondary">
            Periode {periodLabel} • Satuan Rupiah (IDR) • Dikelompokkan per minggu
          </AppText>
        </View>

        {max <= 0 ? (
          <EmptyState
            title={`Belum ada aktivitas pada ${periodLabel}`}
            message="Grafik akan tampil setelah ada pemasukan atau pengeluaran pada periode ini."
          />
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] }}>
              <LegendItem color={colors.success} label={`Pemasukan ${formatRupiah(totalIncome)}`} />
              <LegendItem color={colors.primary} label={`Pengeluaran ${formatRupiah(totalExpense)}`} />
            </View>

            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Grafik pemasukan dan pengeluaran ${periodLabel} per minggu. Total pemasukan ${formatRupiah(totalIncome)}, total pengeluaran ${formatRupiah(totalExpense)}.`}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                gap: spacing[2],
              }}
            >
              {buckets.map((bucket) => {
                const incomeHeight = trendBarHeight(bucket.income, max, CHART_MAX_HEIGHT);
                const expenseHeight = trendBarHeight(bucket.expense, max, CHART_MAX_HEIGHT);
                return (
                  <View
                    key={bucket.key}
                    style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: spacing[1] }}
                  >
                    <View
                      style={{
                        height: CHART_MAX_HEIGHT,
                        flexDirection: 'row',
                        alignItems: 'flex-end',
                        justifyContent: 'center',
                        gap: 4,
                      }}
                    >
                      <View
                        style={{
                          width: 10,
                          height: incomeHeight,
                          borderRadius: radius.tag,
                          backgroundColor: colors.success,
                        }}
                      />
                      <View
                        style={{
                          width: 10,
                          height: expenseHeight,
                          borderRadius: radius.tag,
                          backgroundColor: colors.primary,
                        }}
                      />
                    </View>
                    <AppText variant="labelSm" color="muted" align="center">
                      {bucket.label}
                    </AppText>
                  </View>
                );
              })}
            </View>

            <AppText variant="labelSm" color="muted">
              Skala tertinggi {formatRupiah(max)}. Bar dibatasi proporsional terhadap nilai
              tertinggi; angka pastinya ada pada daftar berikut.
            </AppText>

            <View style={{ gap: spacing[1] }}>
              {buckets.map((bucket) => (
                <AppText key={bucket.key} variant="bodySm" color="secondary">
                  {bucket.label}: Pemasukan {formatRupiah(bucket.income)} • Pengeluaran{' '}
                  {formatRupiah(bucket.expense)}
                </AppText>
              ))}
            </View>
          </>
        )}
      </View>
    </AppCard>
  );
}
