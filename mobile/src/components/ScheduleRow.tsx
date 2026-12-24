import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { StatusTag } from './StatusTag';

export interface ScheduleRowProps {
  startLocalTime: string;
  endLocalTime: string;
  subjectName: string;
  room?: string;
  instructorOverride?: string;
  isDemo?: boolean;
  onPress?: () => void;
}

/** Agenda row used by daily and weekly schedule views. */
export function ScheduleRow({
  startLocalTime,
  endLocalTime,
  subjectName,
  room,
  instructorOverride,
  isDemo,
  onPress,
}: ScheduleRowProps) {
  const { colors, spacing, componentSize } = useTheme();
  const meta = [room, instructorOverride].filter(Boolean).join(' • ') || 'Ruangan belum diisi';

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${subjectName}, ${startLocalTime} sampai ${endLocalTime}${room ? `, ruangan ${room}` : ''}${instructorOverride ? `, ${instructorOverride}` : ''}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: componentSize.touchTarget,
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: spacing[3],
          padding: spacing[3],
          backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
        },
      ]}
    >
      <View style={{ width: 88, flexShrink: 0 }}>
        <AppText variant="labelMd">{startLocalTime}</AppText>
        <AppText variant="bodySm" color="muted">
          {endLocalTime}
        </AppText>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
            flexWrap: 'wrap',
          }}
        >
          <AppText variant="bodyMd">{subjectName}</AppText>
          {isDemo ? <StatusTag label="Contoh" /> : null}
        </View>
        <AppText variant="bodySm" color="muted">
          {meta}
        </AppText>
      </View>
      {onPress ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}
