import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { DevModeBanner } from './DevModeBanner';
import { IconButton } from './IconButton';
import { StoreStatusBanner } from './StoreStatusBanner';

export interface ScreenContainerProps {
  title?: string;
  onBack?: () => void;
  headerRight?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  /** Set false only when rendered outside NativeStoreProvider (production guard). */
  storeStatus?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Standard screen shell: safe area, flat AppHeader (title + optional back/action),
 * development banner, and scroll/keyboard-aware content with max width 390.
 */
export function ScreenContainer({
  title,
  onBack,
  headerRight,
  children,
  scroll = true,
  storeStatus = true,
  contentStyle,
}: ScreenContainerProps) {
  const { colors, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const horizontal = width < 360 ? spacing[4] : spacing[5];

  const contentPadding = {
    paddingHorizontal: horizontal,
    paddingTop: spacing[4],
    paddingBottom: spacing[12],
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      {title ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
            paddingHorizontal: horizontal,
            paddingVertical: spacing[2],
            backgroundColor: colors.surface,
            borderBottomWidth: 1,
            borderBottomColor: colors.borderSubtle,
          }}
        >
          {onBack ? (
            <IconButton iconName="arrow-back" accessibilityLabel="Kembali" onPress={onBack} />
          ) : null}
          <AppText variant="headlineLg" style={{ flex: 1 }} accessibilityRole="header">
            {title}
          </AppText>
          {headerRight}
        </View>
      ) : null}
      {storeStatus ? <DevModeBanner /> : null}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[contentPadding, styles.content, contentStyle]}
        >
          {storeStatus ? <StoreStatusBanner /> : null}
          {children}
        </ScrollView>
      ) : (
        <View style={[contentPadding, styles.flex, contentStyle]}>
          {storeStatus ? <StoreStatusBanner /> : null}
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    gap: 16,
  },
});
