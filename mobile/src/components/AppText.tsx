import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { useTheme, type ThemeColors } from '@/theme';

export type AppTextVariant =
  | 'displayLg'
  | 'headlineLg'
  | 'titleMd'
  | 'bodyMd'
  | 'labelLg'
  | 'labelMd'
  | 'bodySm'
  | 'labelSm';

export type AppTextColor =
  | 'default'
  | 'secondary'
  | 'muted'
  | 'primary'
  | 'onPrimary'
  | 'primaryContainer'
  | 'onPrimaryContainer'
  | 'danger'
  | 'success'
  | 'warning'
  | 'onHero'
  | 'onHeroMuted'
  | 'onDisabled';

const colorKeys: Record<AppTextColor, keyof ThemeColors> = {
  default: 'text',
  secondary: 'textSecondary',
  muted: 'textMuted',
  primary: 'primary',
  onPrimary: 'onPrimary',
  primaryContainer: 'primaryContainer',
  onPrimaryContainer: 'onPrimaryContainer',
  danger: 'danger',
  success: 'success',
  warning: 'warning',
  onHero: 'onHero',
  onHeroMuted: 'onHeroMuted',
  onDisabled: 'onDisabled',
};

export interface AppTextProps extends Omit<TextProps, 'style'> {
  variant?: AppTextVariant;
  color?: AppTextColor;
  align?: 'left' | 'center' | 'right';
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
}

export function AppText({ variant = 'bodyMd', color = 'default', align, style, children, ...rest }: AppTextProps) {
  const { colors, typography } = useTheme();
  const token = typography[variant];
  return (
    <Text
      {...rest}
      style={[
        {
          color: colors[colorKeys[color]],
          fontSize: token.fontSize,
          lineHeight: token.lineHeight,
          fontWeight: String(token.fontWeight) as TextStyle['fontWeight'],
          textAlign: align,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
