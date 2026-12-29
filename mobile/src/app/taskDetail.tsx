import type { ReactNode } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppText,
  ErrorState,
  IconButton,
  ScreenContainer,
  StatusTag,
} from '@/components';
import {
  findTaskForDetail,
  taskPriorityLabel,
  taskPriorityTone,
} from '@/features/tasks/taskState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { deleteTask, toggleTaskDone } from '@manxtask/core/commands/taskCommands';
import { subjectName } from '@manxtask/core/finance';
import { formatDateShort, formatTime, isOverdue } from '@manxtask/core/format';
import {
  formatReminderLabel,
  isReminderTimePassed,
} from '@manxtask/core/reminders';
import { reminderNotificationNote } from '@manxtask/core/reminderPlan';
import type { Task } from '@manxtask/core/types';

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing[3],
      }}
    >
      <AppText variant="bodySm" color="muted" style={{ flexShrink: 0 }}>
        {label}
      </AppText>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

export default function TaskDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const { state, uid, update, notify, notificationPermission, remindersEnabled } = useNativeStore();
  const { spacing } = useTheme();

  const task = findTaskForDetail(state, id, uid);

  if (!task) {
    return (
      <ScreenContainer title="Detail tugas" onBack={() => router.back()}>
        <ErrorState
          title="Tugas tidak ditemukan"
          message="Tugas ini sudah dihapus, tidak valid, atau bukan milik akun aktif."
          actionLabel="Kembali ke Tugas"
          onAction={() => router.replace('/tasks')}
        />
      </ScreenContainer>
    );
  }

  const overdue = isOverdue(task.dueAt, task.status);
  const subject = task.subjectId ? subjectName(state, task.subjectId) : undefined;
  const reminderPassed = task.reminderLeadMinutes
    ? isReminderTimePassed(task.dueAt, task.reminderLeadMinutes)
    : false;

  const toggle = async () => {
    const wasDone = task.status === 'selesai';
    const result = await update((current) =>
      toggleTaskDone(current, task.id, new Date().toISOString()),
    );
    if (result === 'saved') {
      notify(wasDone ? `"${task.title}" dibuka kembali` : `"${task.title}" ditandai selesai`);
    }
  };

  const remove = async (target: Task) => {
    const result = await update((current) =>
      deleteTask(current, target.id, new Date().toISOString()),
    );
    if (result !== 'saved') return;
    notify('Tugas dihapus');
    router.replace('/tasks');
  };

  const confirmDelete = () => {
    Alert.alert('Hapus tugas ini?', `"${task.title}" akan dihapus dari daftar.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => void remove(task) },
    ]);
  };

  return (
    <ScreenContainer
      title="Detail tugas"
      onBack={() => router.back()}
      headerRight={
        <View style={{ flexDirection: 'row' }}>
          <IconButton
            iconName="create-outline"
            accessibilityLabel="Edit tugas"
            onPress={() => router.push(`/new/task?id=${encodeURIComponent(task.id)}`)}
          />
          <IconButton
            iconName="trash-outline"
            accessibilityLabel="Hapus tugas"
            onPress={confirmDelete}
          />
        </View>
      }
    >
      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: spacing[2],
            }}
          >
            <AppText variant="bodySm" color="secondary">
              {subject ?? 'Tanpa pelajaran'}
            </AppText>
            {task.isDemo ? <StatusTag label="Contoh" /> : null}
            <StatusTag
              label={task.status === 'selesai' ? 'Selesai' : 'Belum selesai'}
              tone={task.status === 'selesai' ? 'success' : 'neutral'}
            />
            {overdue ? <StatusTag label="Terlambat" tone="danger" /> : null}
          </View>
          <AppText variant="headlineLg">{task.title}</AppText>
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[3] }}>
          <DetailRow label="Tenggat">
            <AppText variant="bodyMd">
              {formatDateShort(task.dueAt)} • {formatTime(new Date(task.dueAt))}
            </AppText>
          </DetailRow>
          <DetailRow label="Prioritas">
            <StatusTag
              label={taskPriorityLabel(task.priority)}
              tone={taskPriorityTone(task.priority)}
            />
          </DetailRow>
          <DetailRow label="Status">
            <StatusTag
              label={task.status === 'selesai' ? 'Selesai' : 'Belum selesai'}
              tone={task.status === 'selesai' ? 'success' : 'neutral'}
            />
          </DetailRow>
          <DetailRow label="Pengingat">
            <AppText variant="bodyMd">{formatReminderLabel(task.reminderLeadMinutes)}</AppText>
          </DetailRow>
          {task.completedAt ? (
            <DetailRow label="Diselesaikan">
              <AppText variant="bodyMd">
                {formatDateShort(task.completedAt)} • {formatTime(new Date(task.completedAt))}
              </AppText>
            </DetailRow>
          ) : null}
        </View>
      </AppCard>

      <AppCard>
        <AppText variant="titleMd">Catatan</AppText>
        <AppText variant="bodyMd" color="secondary">
          {task.notes || 'Tidak ada catatan.'}
        </AppText>
      </AppCard>

      {reminderPassed ? (
        <AppText variant="bodySm" color="danger">
          Waktu pengingat sudah terlewati untuk tenggat ini.
        </AppText>
      ) : null}

      {task.reminderLeadMinutes ? (
        <AppText
          variant="bodySm"
          color={
            notificationPermission === 'granted' && remindersEnabled ? 'secondary' : 'warning'
          }
          testID="task-reminder-note"
        >
          {reminderNotificationNote(notificationPermission, remindersEnabled)}
        </AppText>
      ) : null}

      {task.reminderLeadMinutes &&
      !(notificationPermission === 'granted' && remindersEnabled) ? (
        <AppButton
          testID="open-reminders-from-task"
          label="Atur pengingat"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/reminders')}
        />
      ) : null}

      <View style={{ gap: spacing[3] }}>
        <AppButton
          label={task.status === 'selesai' ? 'Buka kembali' : 'Tandai selesai'}
          variant="primary"
          fullWidth
          onPress={() => void toggle()}
        />
        <AppButton
          label="Edit tugas"
          variant="secondary"
          fullWidth
          onPress={() => router.push(`/new/task?id=${encodeURIComponent(task.id)}`)}
        />
        <AppButton
          label="Hapus tugas"
          variant="destructive"
          fullWidth
          onPress={confirmDelete}
        />
      </View>
    </ScreenContainer>
  );
}
