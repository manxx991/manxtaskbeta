import { View } from 'react-native';
import { AppText, BrandLogo, type BrandLogoSize, type BrandLogoVariant } from '@/components';
import { useTheme } from '@/theme';

export interface AuthHeaderProps {
  title: string;
  subtitle?: string;
  logoVariant?: BrandLogoVariant;
  logoSize?: BrandLogoSize;
}

/** Header layar autentikasi: logo resmi ManxTask + judul + subjudul. */
export function AuthHeader({
  title,
  subtitle,
  logoVariant = 'full',
  logoSize = 'sm',
}: AuthHeaderProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing[3] }}>
      <BrandLogo variant={logoVariant} size={logoSize} />
      <View style={{ gap: spacing[1], alignItems: 'center' }}>
        <AppText variant="headlineLg" align="center">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="bodySm" color="secondary" align="center">
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
