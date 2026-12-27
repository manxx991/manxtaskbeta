import { View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export type StatusTagTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

export interface StatusTagProps {
  label: string;
  tone?: StatusTagTone;
  testID?: string;
}

/** Small status label with a token color pair; never color alone because label is always text. */
export function StatusTag({ label, tone = 'neutral', testID }: StatusTagProps) {
  const { colors, spacing, radius } = useTheme();
  const background = {
    neutral: colors.surfaceMuted,
    primary: colors.primaryContainer,
    success: colors.successContainer,
    warning: colors.warningContainer,
    danger: colors.dangerContainer,
  }[tone];
  const textColor = {
    neutral: colors.textSecondary,
    primary: colors.onPrimaryContainer,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
  }[tone];

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      style={{
        paddingHorizontal: spacing[2],
        paddingVertical: 2,
        borderRadius: radius.tag,
        backgroundColor: background,
        alignSelf: 'flex-start',
      }}
    >
      <AppText variant="labelSm" style={{ color: textColor }}>
        {label}
      </AppText>
    </View>
  );
}
