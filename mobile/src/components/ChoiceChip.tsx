import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface ChoiceChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'radio';
  disabled?: boolean;
  testID?: string;
}

/** Single-choice chip with explicit selected state, 48 dp target, and text label. */
export function ChoiceChip({
  label,
  selected,
  onPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  disabled = false,
  testID,
}: ChoiceChipProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={
        accessibilityRole === 'radio'
          ? { checked: selected, disabled }
          : { selected, disabled }
      }
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: componentSize.touchTarget,
          paddingHorizontal: spacing[4],
          borderRadius: radius.full,
          borderWidth: 1,
          borderColor: selected ? colors.primary : colors.borderSubtle,
          backgroundColor: selected
            ? colors.primaryContainer
            : pressed
              ? colors.surfaceMuted
              : colors.surface,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing[1],
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      {selected ? (
        <Ionicons name="checkmark" size={16} color={colors.onPrimaryContainer} />
      ) : null}
      <AppText variant="labelMd" color={selected ? 'onPrimaryContainer' : 'default'}>
        {label}
      </AppText>
    </Pressable>
  );
}
