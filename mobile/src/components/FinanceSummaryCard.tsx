import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { useTheme } from '@/theme';
import { AppCard } from './AppCard';
import { AppText } from './AppText';

export interface FinanceSummaryCardProps {
  label: string;
  value: string;
  tone: 'income' | 'expense';
  iconName: ComponentProps<typeof Ionicons>['name'];
}

/** Read-only income/expense summary card for the selected period. */
export function FinanceSummaryCard({ label, value, tone, iconName }: FinanceSummaryCardProps) {
  const { colors, spacing } = useTheme();
  const color = tone === 'income' ? colors.success : colors.text;
  return (
    <AppCard padded style={{ flex: 1 }}>
      <View style={{ gap: spacing[1] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
          <Ionicons name={iconName} size={18} color={color} />
          <AppText variant="labelSm" color="muted" style={{ flex: 1 }}>
            {label}
          </AppText>
        </View>
        <AppText variant="titleMd" style={{ color }}>
          {value}
        </AppText>
      </View>
    </AppCard>
  );
}
