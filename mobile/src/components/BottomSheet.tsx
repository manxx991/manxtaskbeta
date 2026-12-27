import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

export interface BottomSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Aksi tetap di bawah sheet (mis. Terapkan/Reset) agar tetap terjangkau saat daftar panjang. */
  footer?: ReactNode;
}

export function BottomSheet({ visible, title, onClose, children, footer }: BottomSheetProps) {
  const { colors, spacing, radius, resolvedTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const scrim = resolvedTheme === 'dark' ? 'rgba(0, 0, 0, 0.6)' : 'rgba(0, 0, 0, 0.4)';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          accessible={false}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: scrim }]}
        />
        <View
          role="dialog"
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={{
            backgroundColor: colors.surfaceRaised,
            borderTopLeftRadius: radius.panel,
            borderTopRightRadius: radius.panel,
            paddingTop: spacing[4],
            paddingHorizontal: spacing[5],
            paddingBottom: insets.bottom + spacing[5],
            maxHeight: '85%',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: spacing[3],
              gap: spacing[2],
            }}
          >
            <AppText variant="titleMd" style={{ flex: 1 }}>
              {title}
            </AppText>
            <IconButton iconName="close" accessibilityLabel="Tutup" onPress={onClose} />
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing[3] }}
          >
            {children}
          </ScrollView>
          {footer ? (
            <View
              style={{
                marginTop: spacing[3],
                paddingTop: spacing[3],
                borderTopWidth: 1,
                borderTopColor: colors.borderSubtle,
              }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
});
