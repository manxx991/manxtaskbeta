import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { formatDateShort, formatTime, isOverdue } from '@manxtask/core/format';
import type { Priority, TaskStatus } from '@manxtask/core/types';
import { useTheme } from '@/theme';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { StatusTag } from './StatusTag';

export interface TaskRowProps {
  title: string;
  dueAt: string;
  priority: Priority;
  status: TaskStatus;
  subject?: string;
  isDemo?: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onOpen?: () => void;
}

function priorityLabel(priority: Priority): string {
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

function priorityTone(priority: Priority): 'neutral' | 'primary' | 'warning' {
  if (priority === 'tinggi') return 'warning';
  if (priority === 'sedang') return 'primary';
  return 'neutral';
}

/**
 * Reusable task row for Beranda and the future task list: 48 dp checkbox plus
 * readable metadata and explicit status tags (never color alone).
 */
export function TaskRow({
  title,
  dueAt,
  priority,
  status,
  subject,
  isDemo,
  disabled = false,
  onToggle,
  onOpen,
}: TaskRowProps) {
  const { colors, spacing, radius, componentSize } = useTheme();
  const done = status === 'selesai';
  const overdue = isOverdue(dueAt, status);
  const toggleLabel = done ? `Buka kembali ${title}` : `Tandai ${title} selesai`;

  return (
    <AppCard padded={false} style={{ flexDirection: 'row', alignItems: 'center', padding: spacing[2] }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done, disabled }}
        accessibilityLabel={toggleLabel}
        disabled={disabled}
        onPress={onToggle}
        style={({ pressed }) => [
          {
            width: componentSize.touchTarget,
            height: componentSize.touchTarget,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: componentSize.touchTarget / 2,
            opacity: disabled ? 0.5 : pressed ? 0.6 : 1,
          },
        ]}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: radius.tag,
            borderWidth: 2,
            borderColor: done ? colors.primary : colors.borderControl,
            backgroundColor: done ? colors.primary : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {done ? <Ionicons name="checkmark" size={16} color={colors.onPrimary} /> : null}
        </View>
      </Pressable>

      <Pressable
        accessibilityRole={onOpen ? 'button' : undefined}
        accessibilityLabel={onOpen ? `${title}, buka daftar tugas` : undefined}
        disabled={!onOpen}
        onPress={onOpen}
        style={({ pressed }) => [
          {
            flex: 1,
            minHeight: componentSize.touchTarget,
            justifyContent: 'center',
            gap: 2,
            paddingVertical: spacing[1],
            paddingRight: spacing[2],
            opacity: pressed ? 0.6 : 1,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' }}>
          <AppText
            variant="labelLg"
            style={{ flexShrink: 1 }}
            color={done ? 'muted' : 'default'}
          >
            {title}
          </AppText>
          {overdue ? <StatusTag label="Terlambat" tone="danger" /> : null}
          <StatusTag label={priorityLabel(priority)} tone={priorityTone(priority)} />
          {isDemo ? <StatusTag label="Contoh" /> : null}
        </View>
        <AppText variant="bodySm" color="secondary">
          {subject ? `${subject} • ` : ''}
          {formatDateShort(dueAt)} • {formatTime(new Date(dueAt))}
        </AppText>
      </Pressable>
    </AppCard>
  );
}
