import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface AppCheckboxProps {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** Checkbox with a 48 dp touch target, explicit label, and checked state. */
export function AppCheckbox({
  label,
  checked,
  onCheckedChange,
  disabled = false,
}: AppCheckboxProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onCheckedChange(!checked)}
      style={({ pressed }) => [
        {
          minHeight: componentSize.touchTarget,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
          opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: radius.tag,
          borderWidth: 2,
          borderColor: checked ? colors.primary : colors.borderControl,
          backgroundColor: checked ? colors.primary : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <Ionicons name="checkmark" size={16} color={colors.onPrimary} /> : null}
      </View>
      <AppText variant="labelMd" style={{ flex: 1 }}>
        {label}
      </AppText>
    </Pressable>
  );
}
