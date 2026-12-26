import { Image, View } from 'react-native';
import logoFull from '../../assets/branding/logo-full.png';
import logoMark from '../../assets/branding/logo-mark.png';
import { useTheme } from '@/theme';

export type BrandLogoVariant = 'full' | 'mark';
export type BrandLogoSize = 'sm' | 'md' | 'lg';

export interface BrandLogoProps {
  /** `full` = monogram + wordmark, `mark` = monogram saja (crop aset resmi). */
  variant?: BrandLogoVariant;
  size?: BrandLogoSize;
  accessibilityLabel?: string;
}

// Lebar tampilan (dp) sebelum dibatasi lebar layar. Maintain aspect ratio aset:
// logo-full 1254x1254 (1:1), logo-mark 891x576 (~1.5469:1).
const FULL_WIDTH: Record<BrandLogoSize, number> = { sm: 104, md: 148, lg: 184 };
const MARK_WIDTH: Record<BrandLogoSize, number> = { sm: 64, md: 80, lg: 96 };
const MARK_ASPECT_RATIO = 891 / 576;

/**
 * Logo resmi ManxTask. Aset memiliki latar putih bawaan sehingga selalu ditempatkan
 * pada brand surface putih (token `brandSurface`) agar kontras terjaga di light maupun
 * dark mode tanpa mengubah warna atau bentuk logo. Gambar memakai static import lokal
 * (tersedia offline, tanpa remote URL).
 */
export function BrandLogo({
  variant = 'full',
  size = 'md',
  accessibilityLabel = 'Logo ManxTask',
}: BrandLogoProps) {
  const { colors, spacing, radius } = useTheme();
  const requested = variant === 'full' ? FULL_WIDTH[size] : MARK_WIDTH[size];
  const width = requested;
  const height = variant === 'full' ? width : Math.round(width / MARK_ASPECT_RATIO);

  return (
    <View
      testID="brand-logo"
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing[2],
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
          backgroundColor: colors.brandSurface,
        }}
      >
        <Image
          testID="brand-logo-image"
          source={variant === 'full' ? logoFull : logoMark}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
          style={{ width, height }}
        />
      </View>
    </View>
  );
}
