import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import type { ThemePreference } from '@manxtask/core/types';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

const OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
}> = [
  { value: 'system', label: 'Ikuti sistem', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Terang', icon: 'sunny-outline' },
  { value: 'dark', label: 'Gelap', icon: 'moon-outline' },
];

export function ThemeSwitcher() {
  const { preference, setPreference, colors, spacing, radius, componentSize } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Pilihan tema" style={{ gap: spacing[2] }}>
      {OPTIONS.map((option) => {
        const selected = preference === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            onPress={() => setPreference(option.value)}
            style={({ pressed }) => [
              {
                minHeight: componentSize.touchTarget,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing[3],
                paddingHorizontal: spacing[4],
                borderRadius: radius.input,
                borderWidth: 1,
                borderColor: selected ? colors.primary : colors.borderControl,
                backgroundColor: selected
                  ? colors.primaryContainer
                  : pressed
                    ? colors.surfaceMuted
                    : colors.surface,
              },
            ]}
          >
            <Ionicons
              name={option.icon}
              size={componentSize.icon}
              color={selected ? colors.onPrimaryContainer : colors.text}
            />
            <AppText
              variant="labelLg"
              color={selected ? 'onPrimaryContainer' : 'default'}
              style={{ flex: 1 }}
            >
              {option.label}
            </AppText>
            {selected ? (
              <Ionicons name="checkmark-circle" size={componentSize.icon} color={colors.primary} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
