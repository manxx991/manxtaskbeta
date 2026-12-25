import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { ExpenseCategoryBreakdownItem } from '@manxtask/core/finance';
import { formatRupiah, monthLabel } from '@manxtask/core/format';
import { useTheme } from '@/theme';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { CategoryBreakdownRow } from './CategoryBreakdownRow';

export interface CategoryBreakdownChartProps {
  period: string;
  items: ExpenseCategoryBreakdownItem[];
  totalExpense: number;
  action?: ReactNode;
}

/**
 * Distribusi pengeluaran per kategori: bar horizontal + nama + nominal + persentase,
 * urut nominal terbesar. Bila tidak ada pengeluaran, tampilkan keadaan kosong.
 */
export function CategoryBreakdownChart({
  period,
  items,
  totalExpense,
  action,
}: CategoryBreakdownChartProps) {
  const { colors, spacing } = useTheme();
  const periodLabel = monthLabel(period);

  return (
    <AppCard>
      <View style={{ gap: spacing[3] }}>
        <View style={{ gap: spacing[1] }}>
          <AppText variant="titleMd">Pengeluaran per kategori</AppText>
          <AppText variant="bodySm" color="secondary">
            Periode {periodLabel} • Urut dari nominal terbesar
          </AppText>
        </View>

        {items.length === 0 ? (
          <AppText variant="bodySm" color="secondary">
            Belum ada pengeluaran pada {periodLabel}.
          </AppText>
        ) : (
          <>
            <View style={{ gap: spacing[3] }}>
              {items.map((item) => (
                <CategoryBreakdownRow
                  key={item.categoryId}
                  name={item.name}
                  total={item.total}
                  percent={item.percent}
                  archived={item.archived}
                />
              ))}
            </View>
            <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: spacing[2],
              }}
            >
              <AppText variant="labelMd" color="secondary" style={{ flexShrink: 1 }}>
                Total pengeluaran
              </AppText>
              <AppText variant="labelMd" style={{ flexShrink: 1, textAlign: 'right' }}>
                {formatRupiah(totalExpense)}
              </AppText>
            </View>
            <AppText variant="labelSm" color="muted">
              Persentase dibulatkan untuk tampilan; total nominal kategori sama dengan total
              pengeluaran periode. Transfer internal dan saldo awal tidak termasuk.
            </AppText>
          </>
        )}

        {action ? <View>{action}</View> : null}
      </View>
    </AppCard>
  );
}
