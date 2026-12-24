import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';

export type CardElevation = 'none' | 'sm' | 'md' | 'lg' | 'xl';

export interface AppCardProps {
  children: ReactNode;
  elevationLevel?: CardElevation;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function AppCard({
  children,
  elevationLevel = 'none',
  padded = true,
  style,
  accessibilityLabel,
}: AppCardProps) {
  const { colors, spacing, radius, elevation } = useTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
          padding: padded ? spacing[4] : 0,
          boxShadow: elevationLevel === 'none' ? undefined : elevation[elevationLevel],
        },
        styles.base,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'stretch',
  },
});
