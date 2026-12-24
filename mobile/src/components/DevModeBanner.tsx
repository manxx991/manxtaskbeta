import { View } from 'react-native';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

/** Shown only in development builds that use the in-memory repository. */
export function DevModeBanner() {
  const { isDevelopmentMemory } = useNativeStore();
  const { colors, spacing } = useTheme();

  if (!__DEV__ || !isDevelopmentMemory) return null;

  return (
    <View
      accessibilityRole="text"
      style={{
        backgroundColor: colors.warningContainer,
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[2],
        borderBottomWidth: 1,
        borderBottomColor: colors.borderSubtle,
      }}
    >
      <AppText variant="labelSm" color="warning">
        Mode pengembangan: data disimpan di memori dan hilang saat aplikasi ditutup.
      </AppText>
    </View>
  );
}
