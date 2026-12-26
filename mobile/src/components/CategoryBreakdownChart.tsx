import type { ReactNode } from 'react';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { ExpenseCategoryBreakdownItem } from '@manxtask/core/finance';
import { formatPercent, formatRupiah, monthLabel } from '@manxtask/core/format';
import {
  DONUT_COLOR_KEYS,
  DONUT_PALETTE_SIZE,
  donutSegments,
} from '@/features/finance/analyticsState';
import { useTheme } from '@/theme';
import { useResponsiveLayout } from '@/theme/responsive';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { CategoryBreakdownRow } from './CategoryBreakdownRow';
import { EmptyState } from './EmptyState';

export interface CategoryBreakdownChartProps {
  period: string;
  items: ExpenseCategoryBreakdownItem[];
  totalExpense: number;
  action?: ReactNode;
}

const DONUT_SIZE = 220;
const DONUT_CENTER = DONUT_SIZE / 2;
const DONUT_RADIUS = 88;
const DONUT_STROKE = 22;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

/**
 * Distribusi pengeluaran per kategori sebagai donut chart (react-native-svg) dengan
 * total pengeluaran di tengah, lalu daftar legenda/rincian di bawahnya: nama kategori,
 * nominal, dan persentase. Urutan dari nominal terbesar. Segmen dihitung dari proporsi
 * aktual (bukan persentase yang sudah dibulatkan), sehingga kategori kecil tidak hilang.
 */
export function CategoryBreakdownChart({
  period,
  items,
  totalExpense,
  action,
}: CategoryBreakdownChartProps) {
  const { colors, spacing } = useTheme();
  const { fontScale } = useWindowDimensions();
  const { compact } = useResponsiveLayout();
  const periodLabel = monthLabel(period);
  const [donutWidth, setDonutWidth] = useState(0);
  const segments = donutSegments(
    items.map((item) => ({ categoryId: item.categoryId, total: item.total })),
    totalExpense,
  );
  const summaryLabel =
    items.length === 0
      ? `Donut distribusi pengeluaran ${periodLabel}. Belum ada pengeluaran.`
      : `Donut distribusi pengeluaran ${periodLabel}. Total ${formatRupiah(totalExpense)}. ${items
          .map(
            (item) =>
              `${item.name}${item.archived ? ' (diarsipkan)' : ''} ${formatRupiah(item.total)} (${formatPercent(item.percent)})`,
          )
          .join(', ')}.`;

  return (
    <AppCard testID="category-breakdown-chart">
      <View style={{ gap: spacing[3], alignSelf: 'stretch' }}>
        <View style={{ gap: spacing[1] }}>
          <AppText variant="titleMd">Pengeluaran per kategori</AppText>
          <AppText variant="bodySm" color="secondary">
            Periode {periodLabel} • Urut dari nominal terbesar
          </AppText>
        </View>

        {items.length === 0 || segments.length === 0 ? (
          <EmptyState
            title="Belum ada pengeluaran"
            message={`Donut dan rincian kategori akan tampil setelah ada pengeluaran pada ${periodLabel}.`}
          />
        ) : (
          <>
            <View style={{ alignItems: 'center', paddingVertical: spacing[2] }}>
              <View
                accessible
                accessibilityRole="image"
                accessibilityLabel={summaryLabel}
                onLayout={(event) => {
                  const nextWidth = Math.round(event.nativeEvent.layout.width);
                  setDonutWidth((previous) => (previous === nextWidth ? previous : nextWidth));
                }}
                style={{
                  width: DONUT_SIZE,
                  height: DONUT_SIZE,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Svg width={DONUT_SIZE} height={DONUT_SIZE} viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}>
                  <Circle
                    cx={DONUT_CENTER}
                    cy={DONUT_CENTER}
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke={colors.progressTrack}
                    strokeWidth={DONUT_STROKE}
                  />
                  {segments.map((segment) => {
                    const dash = segment.fraction * DONUT_CIRCUMFERENCE;
                    if (dash <= 0) return null;
                    const gap = Math.max(0, DONUT_CIRCUMFERENCE - dash);
                    const dashArray =
                      segment.fraction >= 1
                        ? `${DONUT_CIRCUMFERENCE} ${DONUT_CIRCUMFERENCE}`
                        : `${dash} ${gap}`;
                    return (
                      <Circle
                        key={segment.categoryId}
                        cx={DONUT_CENTER}
                        cy={DONUT_CENTER}
                        r={DONUT_RADIUS}
                        fill="none"
                        stroke={colors[segment.colorKey]}
                        strokeWidth={DONUT_STROKE}
                        strokeDasharray={dashArray}
                        strokeDashoffset={
                          segment.startFraction > 0
                            ? -segment.startFraction * DONUT_CIRCUMFERENCE
                            : undefined
                        }
                        transform={`rotate(-90 ${DONUT_CENTER} ${DONUT_CENTER})`}
                      />
                    );
                  })}
                </Svg>
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 0,
                    bottom: 0,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: fontScale > 1.05 ? 8 : 36,
                  }}
                >
                  <AppText
                    variant="labelSm"
                    color="muted"
                    align="center"
                    style={{ maxWidth: 146 }}
                  >
                    Total pengeluaran
                  </AppText>
                  <AppText
                    variant="labelMd"
                    align="center"
                    numberOfLines={fontScale > 1.05 ? 1 : undefined}
                    adjustsFontSizeToFit={fontScale > 1.05}
                    minimumFontScale={fontScale > 1.05 ? 0.85 : undefined}
                    style={{ maxWidth: 146 }}
                  >
                    {formatRupiah(totalExpense)}
                  </AppText>
                </View>
              </View>
            </View>

            <View style={{ gap: spacing[3] }}>
              {items.map((item, index) => {
                const segment = segments.find(
                  (row) => row.categoryId === item.categoryId,
                );
                const colorKey =
                  segment?.colorKey ?? DONUT_COLOR_KEYS[index % DONUT_PALETTE_SIZE];
                return (
                  <CategoryBreakdownRow
                    key={item.categoryId}
                    name={item.name}
                    total={item.total}
                    percent={item.percent}
                    archived={item.archived}
                    color={colors[colorKey]}
                  />
                );
              })}
            </View>

            <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
            <View
              style={
                compact
                  ? { gap: 2 }
                  : {
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: spacing[2],
                    }
              }
            >
              <AppText variant="labelMd" color="secondary" style={compact ? undefined : { flexShrink: 1 }}>
                Total pengeluaran
              </AppText>
              <AppText variant="labelMd" style={compact ? undefined : { flexShrink: 0, textAlign: 'right' }}>
                {formatRupiah(totalExpense)}
              </AppText>
            </View>
            <AppText variant="labelSm" color="muted">
              Persentase dibulatkan untuk tampilan; segmen donut memakai proporsi aktual.
              Total nominal kategori sama dengan total pengeluaran periode. Transfer internal
              dan saldo awal tidak termasuk.
            </AppText>
            {__DEV__ ? (
              <AppText variant="labelSm" color="muted">
                Diagnostik dev: donut {donutWidth} dp, {segments.length} segmen.
              </AppText>
            ) : null}
          </>
        )}

        {action ? <View>{action}</View> : null}
      </View>
    </AppCard>
  );
}
