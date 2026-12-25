import { View } from 'react-native';
import { formatPercent, formatRupiah } from '@manxtask/core/format';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { ProgressBar } from './ProgressBar';

export interface CategoryBreakdownRowProps {
  name: string;
  total: number;
  percent: number;
  archived?: boolean;
}

/**
 * Satu baris rincian pengeluaran kategori: nama, nominal, persentase, dan bar distribusi.
 * Semua informasi tersedia sebagai teks (tidak hanya warna).
 */
export function CategoryBreakdownRow({
  name,
  total,
  percent,
  archived = false,
}: CategoryBreakdownRowProps) {
  const { spacing } = useTheme();
  const displayName = archived ? `${name} (diarsipkan)` : name;
  return (
    <View
      accessible
      accessibilityLabel={`${displayName}: ${formatRupiah(total)}, ${formatPercent(percent)} dari total pengeluaran`}
      style={{ gap: spacing[1] }}
    >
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
        <AppText variant="labelMd" style={{ flexShrink: 1, textAlign: 'right' }}>
          {formatRupiah(total)}
        </AppText>
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[2],
        }}
      >
        <View style={{ flex: 1 }}>
          <ProgressBar
            value={percent}
            label={`Distribusi pengeluaran ${displayName}: ${formatPercent(percent)}`}
          />
        </View>
        <AppText variant="labelSm" color="secondary" style={{ minWidth: 52, textAlign: 'right' }}>
          {formatPercent(percent)}
        </AppText>
      </View>
    </View>
  );
}
