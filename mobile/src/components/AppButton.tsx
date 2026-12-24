import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { AppText, type AppTextColor } from './AppText';

export type AppButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost';

export interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  fullWidth = false,
  accessibilityHint,
  testID,
  style,
}: AppButtonProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  const inactive = disabled || loading;

  const backgroundColor =
    disabled
      ? colors.disabledSurface
      : variant === 'primary'
        ? colors.primary
        : variant === 'secondary'
          ? colors.surfaceMuted
          : variant === 'destructive'
            ? colors.dangerContainer
            : 'transparent';

  const pressedBackground =
    variant === 'primary'
      ? colors.primaryPressed
      : variant === 'secondary'
        ? colors.borderSubtle
        : variant === 'destructive'
          ? colors.surfaceMuted
          : colors.surfaceMuted;

  const labelColor: AppTextColor = disabled
    ? 'onDisabled'
    : variant === 'primary'
      ? 'onPrimary'
      : variant === 'destructive'
        ? 'danger'
        : variant === 'secondary'
          ? 'default'
          : 'primary';
  const labelColorValue = labelColor === 'default' ? colors.text : colors[labelColor];

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: componentSize.buttonMinHeight,
          paddingHorizontal: spacing[5],
          paddingVertical: spacing[3],
          borderRadius: radius.button,
          backgroundColor: pressed && !inactive ? pressedBackground : backgroundColor,
          borderColor: variant === 'primary' ? backgroundColor : colors.borderSubtle,
          opacity: variant === 'ghost' && disabled ? 0.6 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={labelColorValue} />
      ) : icon ? (
        <View style={styles.icon}>{icon}</View>
      ) : null}
      <AppText variant="labelLg" color={labelColor} numberOfLines={1} adjustsFontSizeToFit={false}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    gap: 8,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
