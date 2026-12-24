import { View } from 'react-native';
import { useTheme } from '@/theme';

export interface ProgressBarProps {
  /** 0-100, clamped. */
  value: number;
  label: string;
  tone?: 'primary' | 'danger';
}

export function ProgressBar({ value, label, tone = 'primary' }: ProgressBarProps) {
  const { colors, radius } = useTheme();
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={{
        height: 8,
        width: '100%',
        borderRadius: radius.full,
        backgroundColor: colors.progressTrack,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${clamped}%`,
          borderRadius: radius.full,
          backgroundColor: tone === 'danger' ? colors.danger : colors.primary,
        }}
      />
    </View>
  );
}
