import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { AppButton } from './AppButton';

export interface ErrorStateProps {
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  dismissLabel?: string;
  onDismiss?: () => void;
  /** Tampilkan aksi utama dan tutup dalam satu baris agar hemat ruang vertikal. */
  actionsInline?: boolean;
}

export function ErrorState({
  title = 'Terjadi kesalahan',
  message,
  actionLabel,
  onAction,
  dismissLabel,
  onDismiss,
  actionsInline = false,
}: ErrorStateProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  const action =
    actionLabel && onAction ? (
      <AppButton label={actionLabel} onPress={onAction} variant="secondary" />
    ) : null;
  const dismiss =
    dismissLabel && onDismiss ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dismissLabel}
        onPress={onDismiss}
        style={{
          minHeight: componentSize.touchTarget,
          justifyContent: 'center',
          alignSelf: actionsInline ? 'center' : 'flex-start',
          paddingHorizontal: spacing[2],
        }}
      >
        <AppText variant="labelMd" color="danger">
          {dismissLabel}
        </AppText>
      </Pressable>
    ) : null;
  return (
    <View
      accessibilityRole="alert"
      style={{
        gap: spacing[2],
        padding: spacing[4],
        borderRadius: radius.input,
        borderWidth: 1,
        borderColor: colors.danger,
        backgroundColor: colors.dangerContainer,
      }}
    >
      <AppText variant="labelMd" color="danger">
        {title}
      </AppText>
      <AppText variant="bodySm" color="danger">
        {message}
      </AppText>
      {actionsInline && (action || dismiss) ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: spacing[2],
          }}
        >
          {action}
          {dismiss}
        </View>
      ) : (
        <>
          {action}
          {dismiss}
        </>
      )}
    </View>
  );
}
