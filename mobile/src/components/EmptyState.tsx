import { View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface EmptyStateProps {
  title: string;
  message?: string;
  /** Padding vertikal lebih kecil agar aksi tetap terlihat pada ruang sempit. */
  compact?: boolean;
}

export function EmptyState({ title, message, compact = false }: EmptyStateProps) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        gap: spacing[2],
        paddingVertical: compact ? spacing[3] : spacing[8],
      }}
    >
      <AppText variant="titleMd" align="center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="bodySm" color="secondary" align="center">
          {message}
        </AppText>
      ) : null}
    </View>
  );
}
