import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface SelectFieldProps {
  label: string;
  value: string;
  onPress: () => void;
  placeholder?: string;
  helperText?: string;
  error?: string | null;
  disabled?: boolean;
}

/** Read-only select trigger that opens a BottomSheet or picker elsewhere. */
export function SelectField({
  label,
  value,
  onPress,
  placeholder,
  helperText,
  error,
  disabled = false,
}: SelectFieldProps) {
  const { colors, spacing, radius, typography, componentSize } = useTheme();
  const hasValue = value.length > 0;

  return (
    <View style={{ gap: spacing[2] }}>
      <AppText variant="labelMd" color={disabled ? 'muted' : 'default'}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${hasValue ? value : placeholder ?? 'Belum dipilih'}`}
        accessibilityHint={helperText}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          {
            minHeight: componentSize.inputMinHeight,
            borderRadius: radius.input,
            borderWidth: error ? 2 : 1,
            borderColor: error ? colors.danger : colors.borderControl,
            backgroundColor: disabled
              ? colors.disabledSurface
              : pressed
                ? colors.surfaceMuted
                : colors.surface,
            paddingHorizontal: spacing[4],
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
          },
        ]}
      >
        <AppText
          variant="bodyMd"
          color={hasValue ? 'default' : 'muted'}
          style={{ flex: 1, fontSize: typography.bodyMd.fontSize }}
        >
          {hasValue ? value : placeholder ?? 'Belum dipilih'}
        </AppText>
        <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
      </Pressable>
      {error ? (
        <AppText variant="bodySm" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="bodySm" color="muted">
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}
