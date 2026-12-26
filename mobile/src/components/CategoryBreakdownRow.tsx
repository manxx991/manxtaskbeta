import { View } from 'react-native';
import { formatPercent, formatRupiah } from '@manxtask/core/format';
import { useTheme } from '@/theme';
import { useResponsiveLayout } from '@/theme/responsive';
import { AppText } from './AppText';

export interface CategoryBreakdownRowProps {
  name: string;
  total: number;
  percent: number;
  archived?: boolean;
  /** Warna penanda segmen donut (dari theme token). */
  color: string;
}

/**
 * Satu baris legenda/rincian pengeluaran kategori: penanda warna, nama, nominal, dan
 * persentase. Semua informasi tersedia sebagai teks; warna hanya penanda tambahan.
 */
export function CategoryBreakdownRow({
  name,
  total,
  percent,
  archived = false,
  color,
}: CategoryBreakdownRowProps) {
  const { spacing, radius } = useTheme();
  const { compact } = useResponsiveLayout();
  const displayName = archived ? `${name} (diarsipkan)` : name;
  return (
    <View
      accessible
      accessibilityLabel={`${displayName}: ${formatRupiah(total)}, ${formatPercent(percent)} dari total pengeluaran`}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing[2],
      }}
    >
      <View
        style={{
          width: 12,
          height: 12,
          borderRadius: radius.full,
          backgroundColor: color,
          marginTop: 4,
        }}
      />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {compact ? (
          <>
            <AppText variant="bodyMd">{displayName}</AppText>
            <AppText variant="labelMd">{formatRupiah(total)}</AppText>
          </>
        ) : (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: spacing[2],
            }}
          >
            <AppText variant="bodyMd" style={{ flexShrink: 1 }}>
              {displayName}
            </AppText>
            <AppText variant="labelMd" style={{ flexShrink: 0, textAlign: 'right' }}>
              {formatRupiah(total)}
            </AppText>
          </View>
        )}
        <AppText variant="labelSm" color="secondary">
          {formatPercent(percent)} dari total pengeluaran
        </AppText>
      </View>
    </View>
  );
}
