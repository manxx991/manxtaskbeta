import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';

export type CardElevation = 'none' | 'sm' | 'md' | 'lg' | 'xl';

export interface AppCardProps {
  children: ReactNode;
  elevationLevel?: CardElevation;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: ComponentProps<typeof Pressable>['accessibilityRole'];
  onPress?: () => void;
  testID?: string;
}

export function AppCard({
  children,
  elevationLevel = 'none',
  padded = true,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole,
  onPress,
  testID,
}: AppCardProps) {
  const { colors, spacing, radius, elevation } = useTheme();
  const cardStyle = [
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
  ];

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole={accessibilityRole ?? 'button'}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        style={({ pressed }) => [
          ...cardStyle,
          pressed ? { backgroundColor: colors.surfaceMuted } : null,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} accessibilityLabel={accessibilityLabel} style={cardStyle}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'stretch',
  },
});
