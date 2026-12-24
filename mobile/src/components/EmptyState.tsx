import { View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface EmptyStateProps {
  title: string;
  message?: string;
}

export function EmptyState({ title, message }: EmptyStateProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing[2], paddingVertical: spacing[8] }}>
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
