import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

/** Global snackbar. Success messages are only shown after a real save result. */
export function Snackbar() {
  const { snackbar } = useNativeStore();
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();

  if (!snackbar) return null;

  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.wrapper,
        {
          bottom: insets.bottom + 96,
          left: spacing[4],
          right: spacing[4],
        },
      ]}
    >
      <View
        style={{
          backgroundColor: colors.text,
          borderRadius: radius.input,
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[3],
        }}
      >
        <AppText variant="bodySm" style={{ color: colors.background }}>
          {snackbar}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    zIndex: 50,
  },
});
