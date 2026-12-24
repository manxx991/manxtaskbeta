import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Memuat…' }: LoadingStateProps) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[styles.container, { padding: spacing[6], gap: spacing[3] }]}
    >
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText variant="bodyMd" color="secondary" align="center">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
