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
}

export function ErrorState({
  title = 'Terjadi kesalahan',
  message,
  actionLabel,
  onAction,
  dismissLabel,
  onDismiss,
}: ErrorStateProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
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
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} variant="secondary" />
      ) : null}
      {dismissLabel && onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
          onPress={onDismiss}
          style={{
            minHeight: componentSize.touchTarget,
            justifyContent: 'center',
            alignSelf: 'flex-start',
            paddingHorizontal: spacing[2],
          }}
        >
          <AppText variant="labelMd" color="danger">
            {dismissLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
