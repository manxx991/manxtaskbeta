import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import type { WeeklyTrendBucket } from '@manxtask/core/finance';
import {
  formatCompactRupiah,
  formatRupiah,
  monthLabel,
} from '@manxtask/core/format';
import {
  niceAxisMax,
  safeNonNegative,
  trendBarHeight,
  trendGridValues,
  trendScaleMax,
  weekAxisLabel,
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

const CHART_HEIGHT = 140;
const Y_AXIS_WIDTH = 68;
const Y_AXIS_WIDTH_LARGE_FONT = 112;
const Y_AXIS_STEPS = 4;
const Y_AXIS_STEPS_LARGE_FONT = 2;

/**
 * Grouped vertical bar chart mingguan: sumbu X rentang tanggal minggu dalam bulan,
 * sumbu Y nominal Rupiah dengan skala dan grid lines ringan. Memakai View + StyleSheet
 * tanpa library chart. Nilai eksak per minggu tersedia sebagai daftar teks sehingga
 * informasi tidak bergantung pada warna atau tinggi bar.
 */
export function FinancialTrendChart({ period, buckets }: FinancialTrendChartProps) {
  const { colors, spacing } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [plotWidth, setPlotWidth] = useState(0);
  const dataMax = trendScaleMax(buckets);
  const axisMax = niceAxisMax(dataMax);
  const ticks = trendGridValues(
    axisMax,
    fontScale > 1 ? Y_AXIS_STEPS_LARGE_FONT : Y_AXIS_STEPS,
  );
  const largeFont = fontScale > 1.05;
  const yAxisWidth = largeFont ? Y_AXIS_WIDTH_LARGE_FONT : Y_AXIS_WIDTH;
  // Saat teks besar, kurangi kepadatan label sumbu X: tampilkan 3 label tersebar
  // (atau 2 bila area plot sempit). Daftar nominal mingguan tetap lengkap di bawah grafik.
  const xLabelIndices = !largeFont
    ? buckets.map((_, index) => index)
    : Array.from(
        new Set(
          plotWidth > 0 && plotWidth < 240
            ? [0, buckets.length - 1]
            : [0, Math.floor((buckets.length - 1) / 2), buckets.length - 1],
        ),
      );
  const totalIncome = buckets.reduce((acc, bucket) => acc + safeNonNegative(bucket.income), 0);
  const totalExpense = buckets.reduce((acc, bucket) => acc + safeNonNegative(bucket.expense), 0);
  const periodLabel = monthLabel(period);

  return (
    <AppCard testID="financial-trend-chart">
      <View style={{ gap: spacing[3], alignSelf: 'stretch' }}>
        <View style={{ gap: spacing[1] }}>
          <AppText variant="titleMd">Grafik aktivitas keuangan</AppText>
          <AppText variant="bodySm" color="secondary">
            Periode {periodLabel} • Satuan Rupiah (IDR) • Grouped bar mingguan
          </AppText>
        </View>

        {dataMax <= 0 || axisMax <= 0 ? (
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

            <View style={{ flexDirection: 'row', gap: spacing[2] }}>
              <View
                style={{
                  width: yAxisWidth,
                  height: CHART_HEIGHT,
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                }}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
              >
                {[...ticks].reverse().map((value, index) => (
                  <AppText
                    key={`tick-${value}-${index}`}
                    variant="labelSm"
                    color="muted"
                    style={{ lineHeight: 14 }}
                    align="right"
                  >
                    {formatCompactRupiah(value)}
                  </AppText>
                ))}
              </View>

              <View
                style={{ flex: 1, minWidth: 0 }}
                onLayout={(event) => {
                  const nextWidth = Math.round(event.nativeEvent.layout.width);
                  setPlotWidth((previous) => (previous === nextWidth ? previous : nextWidth));
                }}
              >
                <View
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`Grafik batang pemasukan dan pengeluaran ${periodLabel} per minggu. Total pemasukan ${formatRupiah(totalIncome)}, total pengeluaran ${formatRupiah(totalExpense)}. Rincian lengkap per minggu tersedia di daftar di bawah grafik.`}
                  style={{ height: CHART_HEIGHT, position: 'relative' }}
                >
                  {ticks.map((value, index) => {
                    const bottomPx =
                      ticks.length > 1
                        ? (index / (ticks.length - 1)) * CHART_HEIGHT
                        : 0;
                    return (
                      <View
                        key={`grid-${value}-${index}`}
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: bottomPx,
                          height: 1,
                          backgroundColor:
                            index === 0 ? colors.borderControl : colors.borderSubtle,
                        }}
                      />
                    );
                  })}

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-end',
                      height: CHART_HEIGHT,
                    }}
                  >
                    {buckets.map((bucket) => {
                      const incomeHeight = trendBarHeight(bucket.income, axisMax, CHART_HEIGHT);
                      const expenseHeight = trendBarHeight(bucket.expense, axisMax, CHART_HEIGHT);
                      return (
                        <View
                          key={bucket.key}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            height: CHART_HEIGHT,
                            flexDirection: 'row',
                            alignItems: 'flex-end',
                            justifyContent: 'center',
                            gap: 4,
                          }}
                        >
                          <View
                            style={{
                              width: 12,
                              height: incomeHeight,
                              flexShrink: 0,
                              borderTopLeftRadius: 6,
                              borderTopRightRadius: 6,
                              backgroundColor: colors.success,
                            }}
                          />
                          <View
                            style={{
                              width: 12,
                              height: expenseHeight,
                              flexShrink: 0,
                              borderTopLeftRadius: 6,
                              borderTopRightRadius: 6,
                              backgroundColor: colors.primary,
                            }}
                          />
                        </View>
                      );
                    })}
                  </View>
                </View>

                {largeFont ? (
                  <View style={{ flexDirection: 'row', marginTop: spacing[1] }}>
                    {xLabelIndices.map((bucketIndex, position) => {
                      const bucket = buckets[bucketIndex];
                      if (!bucket) return null;
                      const isFirst = position === 0;
                      const isLast = position === xLabelIndices.length - 1;
                      return (
                        <View
                          key={`label-${bucket.key}`}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            alignItems: isFirst
                              ? 'flex-start'
                              : isLast
                                ? 'flex-end'
                                : 'center',
                          }}
                        >
                          <AppText
                            variant="labelSm"
                            color="muted"
                            align={isFirst ? 'left' : isLast ? 'right' : 'center'}
                          >
                            {weekAxisLabel(bucket)}
                          </AppText>
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', marginTop: spacing[1] }}>
                    {buckets.map((bucket) => (
                      <View
                        key={`label-${bucket.key}`}
                        style={{ flex: 1, minWidth: 0, alignItems: 'center' }}
                      >
                        <AppText variant="labelSm" color="muted" align="center">
                          {weekAxisLabel(bucket)}
                        </AppText>
                      </View>
                    ))}
                  </View>
                )}
                <AppText variant="labelSm" color="muted" style={{ marginTop: spacing[1] }}>
                  Tanggal dalam {periodLabel} (per minggu)
                </AppText>
              </View>
            </View>

            <AppText variant="labelSm" color="muted">
              Skala sumbu Y maksimum {formatRupiah(axisMax)}. Angka pasti per minggu:
            </AppText>

            {__DEV__ ? (
              <AppText variant="labelSm" color="muted">
                Diagnostik dev: lebar plot {plotWidth} dp, tinggi {CHART_HEIGHT} dp,{' '}
                {buckets.length} minggu, skala maks {axisMax}.
              </AppText>
            ) : null}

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
