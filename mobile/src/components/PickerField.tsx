import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export type PickerFieldIcon = ComponentProps<typeof Ionicons>['name'];

export interface PickerFieldProps {
  label: string;
  value: string;
  iconName: PickerFieldIcon;
  onPress: () => void;
  accessibilityHint?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Tappable read-only field that opens a native date/time/subject picker. */
export function PickerField({
  label,
  value,
  iconName,
  onPress,
  accessibilityHint,
  disabled = false,
  style,
}: PickerFieldProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  return (
    <View style={[{ gap: spacing[2] }, style]}>
      <AppText variant="labelMd" color={disabled ? 'muted' : 'default'}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          {
            minHeight: componentSize.inputMinHeight,
            borderRadius: radius.input,
            borderWidth: 1,
            borderColor: colors.borderControl,
            backgroundColor: disabled
              ? colors.disabledSurface
              : pressed
                ? colors.surfaceMuted
                : colors.surface,
            paddingHorizontal: spacing[3],
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
          },
        ]}
      >
        <Ionicons name={iconName} size={18} color={colors.textMuted} />
        <AppText variant="bodySm" style={{ flex: 1 }}>
          {value}
        </AppText>
      </Pressable>
    </View>
  );
}
