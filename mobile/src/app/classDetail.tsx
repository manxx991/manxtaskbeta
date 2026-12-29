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
import { findClassForDetail } from '@/features/schedule/scheduleState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { deleteClass } from '@manxtask/core/commands/scheduleCommands';
import { subjectName } from '@manxtask/core/finance';
import { weekdayName } from '@manxtask/core/format';
import { formatReminderLabel } from '@manxtask/core/reminders';
import { reminderNotificationNote } from '@manxtask/core/reminderPlan';
import { collisions } from '@manxtask/core/study';
import type { WeeklyClass } from '@manxtask/core/types';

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

export default function ClassDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const { state, uid, update, notify, notificationPermission, remindersEnabled } = useNativeStore();
  const { spacing, colors } = useTheme();

  const item = findClassForDetail(state, id, uid);

  if (!item) {
    return (
      <ScreenContainer title="Detail jadwal" onBack={() => router.back()}>
        <ErrorState
          title="Jadwal tidak ditemukan"
          message="Jadwal ini sudah dihapus, tidak ditemukan, atau bukan milik akun aktif."
          actionLabel="Kembali ke Jadwal"
          onAction={() => router.replace('/schedule')}
        />
      </ScreenContainer>
    );
  }

  const subjectRow = state.subjects.find(
    (subject) => subject.id === item.subjectId && !subject.deletedAt,
  );
  const subjectDisplay =
    subjectRow?.name ?? subjectName(state, item.subjectId) ?? 'Mata pelajaran tidak tersedia';
  const subjectArchived = Boolean(subjectRow?.archivedAt);
  const clash = collisions(state, item);

  const remove = async (target: WeeklyClass) => {
    const result = await update((current) =>
      deleteClass(current, target.id, new Date().toISOString()),
    );
    if (result !== 'saved') return;
    notify('Jadwal dihapus');
    router.replace('/schedule');
  };

  const confirmDelete = () => {
    Alert.alert(
      'Hapus jadwal ini?',
      `${subjectDisplay} hari ${weekdayName(item.weekday)} pukul ${item.startLocalTime} akan dihapus.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => void remove(item) },
      ],
    );
  };

  return (
    <ScreenContainer
      title="Detail jadwal"
      onBack={() => router.back()}
      headerRight={
        <IconButton
          iconName="create-outline"
          accessibilityLabel="Edit jadwal"
          onPress={() => router.push(`/new/class?id=${encodeURIComponent(item.id)}`)}
        />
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
            <StatusTag label="Berulang setiap minggu" tone="primary" />
            {subjectArchived ? <StatusTag label="Diarsipkan" tone="warning" /> : null}
            {item.isDemo ? <StatusTag label="Contoh" /> : null}
          </View>
          <AppText variant="headlineLg">{subjectDisplay}</AppText>
          <AppText variant="bodyMd" color="secondary">
            {weekdayName(item.weekday)} • {item.startLocalTime}–{item.endLocalTime}
          </AppText>
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[3] }}>
          <DetailRow label="Hari">
            <AppText variant="bodyMd">{weekdayName(item.weekday)}</AppText>
          </DetailRow>
          <DetailRow label="Jam">
            <AppText variant="bodyMd">
              {item.startLocalTime}–{item.endLocalTime}
            </AppText>
          </DetailRow>
          <DetailRow label="Ruangan">
            <AppText variant="bodyMd">{item.room || 'Belum diisi'}</AppText>
          </DetailRow>
          <DetailRow label="Guru/dosen">
            <AppText variant="bodyMd">{item.instructorOverride || 'Belum diisi'}</AppText>
          </DetailRow>
          <DetailRow label="Pengingat">
            <AppText variant="bodyMd">{formatReminderLabel(item.reminderLeadMinutes)}</AppText>
          </DetailRow>
          <DetailRow label="Pola">
            <AppText variant="bodyMd">Setiap minggu</AppText>
          </DetailRow>
        </View>
      </AppCard>

      {item.reminderLeadMinutes ? (
        <AppCard
          style={{
            backgroundColor: colors.warningContainer,
            borderColor: colors.warning,
          }}
        >
          <AppText variant="bodySm" color="warning" testID="class-reminder-note">
            {reminderNotificationNote(notificationPermission, remindersEnabled)}
          </AppText>
        </AppCard>
      ) : null}

      {item.reminderLeadMinutes &&
      !(notificationPermission === 'granted' && remindersEnabled) ? (
        <AppButton
          testID="open-reminders-from-class"
          label="Atur pengingat"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/reminders')}
        />
      ) : null}

      {clash.length > 0 ? (
        <AppCard
          style={{
            backgroundColor: colors.warningContainer,
            borderColor: colors.warning,
          }}
        >
          <View style={{ gap: spacing[2] }}>
            <AppText variant="labelMd" color="warning">
              Benturan jadwal
            </AppText>
            {clash.map((entry) => (
              <AppText key={entry.other.id} variant="bodySm" color="warning">
                {subjectName(state, entry.other.subjectId) ?? 'Kelas'}{' '}
                {entry.other.startLocalTime}–{entry.other.endLocalTime} bertabrakan pada{' '}
                {entry.start}–{entry.end}.
              </AppText>
            ))}
          </View>
        </AppCard>
      ) : null}

      <View style={{ gap: spacing[3] }}>
        <AppButton
          label="Edit jadwal"
          variant="primary"
          fullWidth
          onPress={() => router.push(`/new/class?id=${encodeURIComponent(item.id)}`)}
        />
        <AppButton
          label="Hapus jadwal"
          variant="destructive"
          fullWidth
          onPress={confirmDelete}
        />
      </View>

      <AppText variant="bodySm" color="muted">
        Jadwal berulang setiap minggu dan hanya terlihat oleh akun aktif.
      </AppText>
    </ScreenContainer>
  );
}
