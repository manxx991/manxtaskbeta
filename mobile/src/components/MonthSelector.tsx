import { monthLabel } from '@manxtask/core/format';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { shiftMonth } from '@/features/finance/financeState';

export interface MonthSelectorProps {
  value: string;
  onChange: (next: string) => void;
  /** When provided, shows a "Bulan ini" reset when value differs. */
  currentValue?: string;
  label?: string;
}

/** Month period selector based on local calendar months (YYYY-MM). */
export function MonthSelector({ value, onChange, currentValue, label }: MonthSelectorProps) {
  const { colors, spacing, componentSize } = useTheme();
  return (
    <View style={{ gap: spacing[1] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[1] }}>
        <IconButton
          iconName="chevron-back"
          accessibilityLabel="Bulan sebelumnya"
          onPress={() => onChange(shiftMonth(value, -1))}
        />
        <View style={{ flex: 1, alignItems: 'center' }}>
          {label ? (
            <AppText variant="labelSm" color="muted">
              {label}
            </AppText>
          ) : null}
          <AppText variant="labelLg" align="center">
            {monthLabel(value)}
          </AppText>
        </View>
        <IconButton
          iconName="chevron-forward"
          accessibilityLabel="Bulan berikutnya"
          onPress={() => onChange(shiftMonth(value, 1))}
        />
      </View>
      {currentValue && value !== currentValue ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke bulan ini"
          onPress={() => onChange(currentValue)}
          style={{
            minHeight: componentSize.touchTarget,
            alignSelf: 'center',
            justifyContent: 'center',
            paddingHorizontal: spacing[3],
          }}
        >
          <AppText variant="labelMd" color="primary">
            Bulan ini
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
