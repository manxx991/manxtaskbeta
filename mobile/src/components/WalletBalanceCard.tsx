import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { formatRupiah } from '@manxtask/core/format';
import { useTheme } from '@/theme';
import { AppCard } from './AppCard';
import { AppText } from './AppText';

export interface WalletBalanceCardProps {
  label: string;
  amountMinor: number;
  iconName: ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
}

/** One wallet (Cash or Cashless) balance card. Value comes from shared walletBalances(). */
export function WalletBalanceCard({ label, amountMinor, iconName, style }: WalletBalanceCardProps) {
  const { colors, spacing } = useTheme();
  return (
    <AppCard padded style={style}>
      <View style={{ gap: spacing[2] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.primaryContainer,
            }}
          >
            <Ionicons name={iconName} size={18} color={colors.primary} />
          </View>
          <AppText variant="labelMd" color="secondary" style={{ flex: 1 }}>
            {label}
          </AppText>
        </View>
        <AppText variant="titleMd" accessibilityLabel={`${label} ${formatRupiah(amountMinor)}`}>
          {formatRupiah(amountMinor)}
        </AppText>
      </View>
    </AppCard>
  );
}
