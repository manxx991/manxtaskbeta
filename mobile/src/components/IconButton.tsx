import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '@/theme';

export type IconButtonVariant = 'ghost' | 'surface' | 'primary' | 'danger';

export interface IconButtonProps {
  iconName: ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
  onPress: () => void;
  variant?: IconButtonVariant;
  disabled?: boolean;
  iconSize?: number;
  testID?: string;
}

export function IconButton({
  iconName,
  accessibilityLabel,
  onPress,
  variant = 'ghost',
  disabled = false,
  iconSize,
  testID,
}: IconButtonProps) {
  const { colors, radius, componentSize } = useTheme();
  const size = iconSize ?? componentSize.icon;

  const backgroundColor =
    variant === 'primary'
      ? colors.primary
      : variant === 'surface'
        ? colors.surfaceMuted
        : variant === 'danger'
          ? colors.dangerContainer
          : 'transparent';

  const pressedBackground =
    variant === 'primary'
      ? colors.primaryPressed
      : variant === 'danger'
        ? colors.borderSubtle
        : colors.surfaceMuted;

  const iconColor = disabled
    ? colors.onDisabled
    : variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.danger
        : colors.text;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        {
          minWidth: componentSize.touchTarget,
          minHeight: componentSize.touchTarget,
          borderRadius: radius.full,
          backgroundColor: disabled
            ? colors.disabledSurface
            : pressed
              ? pressedBackground
              : backgroundColor,
        },
      ]}
    >
      <Ionicons name={iconName} size={size} color={iconColor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
