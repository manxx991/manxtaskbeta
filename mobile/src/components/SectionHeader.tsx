import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  actionAccessibilityLabel?: string;
}

/** Section title with an optional inline action (minimum 48 dp touch target). */
export function SectionHeader({
  title,
  actionLabel,
  onAction,
  actionAccessibilityLabel,
}: SectionHeaderProps) {
  const { spacing, componentSize } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing[2],
      }}
    >
      <AppText variant="titleMd" accessibilityRole="header" style={{ flex: 1 }}>
        {title}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
          onPress={onAction}
          style={({ pressed }) => [
            {
              minHeight: componentSize.touchTarget,
              minWidth: componentSize.touchTarget,
              paddingHorizontal: spacing[2],
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 8,
              opacity: pressed ? 0.6 : 1,
            },
          ]}
        >
          <AppText variant="labelMd" color="primary">
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
