import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface SubjectOptionRowProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  archived?: boolean;
}

/** Radio-style row for choosing a subject inside a BottomSheet. */
export function SubjectOptionRow({
  label,
  selected,
  onPress,
  archived = false,
}: SubjectOptionRowProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: componentSize.buttonMinHeight,
          paddingHorizontal: spacing[4],
          borderRadius: radius.input,
          borderWidth: 1,
          borderColor: selected ? colors.primary : colors.borderSubtle,
          backgroundColor: selected
            ? colors.primaryContainer
            : pressed
              ? colors.surfaceMuted
              : colors.surface,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
        },
      ]}
    >
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? colors.primary : colors.textMuted}
      />
      <AppText
        variant="labelLg"
        color={selected ? 'onPrimaryContainer' : archived ? 'muted' : 'default'}
        style={{ flex: 1 }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}
