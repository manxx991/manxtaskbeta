import { useState } from 'react';
import { Linking, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppText,
  ScreenContainer,
  StatusTag,
} from '@/components';
import { useNow, useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { formatDateTime } from '@manxtask/core/format';
import {
  buildReminderPlan,
  notificationPermissionLabel,
  reminderNotificationNote,
} from '@manxtask/core/reminderPlan';

const MAX_UPCOMING_PREVIEW = 6;

export default function RemindersScreen() {
  const router = useRouter();
  const {
    state,
    uid,
    notificationPermission,
    remindersEnabled,
    remindersActive,
    requestNotificationPermission,
    setRemindersEnabled,
    rescheduleReminders,
    scheduledReminderCount,
    reminderScheduleStatus,
  } = useNativeStore();
  const { colors, spacing } = useTheme();
  const now = useNow(30_000);
  const [busy, setBusy] = useState(false);

  const permissionLabel = notificationPermissionLabel(notificationPermission);
  const plan = uid ? buildReminderPlan(state, uid, now) : [];
  const upcoming = plan.slice(0, MAX_UPCOMING_PREVIEW);

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  const permissionTone =
    notificationPermission === 'granted'
      ? 'success'
      : notificationPermission === 'denied'
        ? 'danger'
        : 'warning';

  return (
    <ScreenContainer title="Pengingat" onBack={() => router.back()}>
      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing[2],
              flexWrap: 'wrap',
            }}
          >
            <AppText variant="titleMd" style={{ flexGrow: 1 }}>
              Izin notifikasi
            </AppText>
            <StatusTag
              testID="reminder-permission-status"
              label={permissionLabel}
              tone={permissionTone}
            />
          </View>
          <AppText variant="bodySm" color="secondary" testID="reminder-permission-text">
            {`Status izin notifikasi perangkat: ${permissionLabel}.`}
          </AppText>
          {notificationPermission !== 'granted' ? (
            <>
              <AppText variant="bodyMd" color="warning" testID="reminder-inactive-message">
                Pengingat belum aktif.
              </AppText>
              <AppText variant="bodySm" color="secondary">
                {reminderNotificationNote(notificationPermission, remindersEnabled)}
              </AppText>
              {notificationPermission === 'denied' ? (
                <AppButton
                  testID="open-notification-settings"
                  label="Buka pengaturan izin"
                  variant="primary"
                  fullWidth
                  onPress={() => void Linking.openSettings()}
                />
              ) : (
                <AppButton
                  testID="request-notification-permission"
                  label="Minta izin notifikasi"
                  variant="primary"
                  fullWidth
                  loading={busy}
                  disabled={busy}
                  onPress={() => void run(requestNotificationPermission)}
                />
              )}
            </>
          ) : (
            <AppText variant="bodySm" color="success">
              Notifikasi diizinkan di perangkat ini.
            </AppText>
          )}
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <AppText variant="titleMd">Pengingat tugas dan kelas</AppText>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing[3],
            }}
          >
            <AppText variant="bodyMd" style={{ flex: 1 }}>
              Pengingat tugas dan kelas
            </AppText>
            <Switch
              testID="reminders-enabled-switch"
              accessibilityLabel="Pengingat tugas dan kelas"
              accessibilityRole="switch"
              accessibilityState={{ checked: remindersActive, disabled: busy }}
              value={remindersActive}
              disabled={busy}
              onValueChange={(next) => void run(() => setRemindersEnabled(next))}
              trackColor={{ false: colors.borderSubtle, true: colors.primary }}
              thumbColor={colors.surface}
            />
          </View>
          <AppText variant="bodySm" color="secondary" testID="reminders-enabled-status">
            {remindersActive
              ? 'Pengingat aktif untuk akun ini.'
              : remindersEnabled && notificationPermission !== 'granted'
                ? 'Pengingat belum aktif karena izin notifikasi belum diberikan.'
                : 'Pengingat sedang nonaktif.'}
          </AppText>
          <AppText variant="bodySm" color="muted">
            Saklar hanya dapat aktif setelah izin notifikasi perangkat diberikan. Saat diaktifkan,
            aplikasi meminta izin notifikasi bila belum diizinkan.
          </AppText>
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <AppText variant="titleMd">Pengingat berikutnya</AppText>
          <AppText variant="bodySm" color="secondary" testID="scheduled-reminder-count">
            {`Pengingat terjadwal: ${scheduledReminderCount}`}
          </AppText>
          {reminderScheduleStatus.kind === 'error' && reminderScheduleStatus.message ? (
            <AppText variant="bodySm" color="danger" testID="reminder-schedule-error">
              {reminderScheduleStatus.message}
            </AppText>
          ) : null}
          {!remindersActive ? (
            <AppText variant="bodySm" color="muted" testID="reminder-plan-inactive">
              Pengingat belum aktif, belum ada pengingat yang dijadwalkan.
            </AppText>
          ) : upcoming.length === 0 ? (
            <AppText variant="bodySm" color="secondary" testID="reminder-plan-empty">
              Belum ada pengingat yang akan datang. Tambahkan pengingat pada tugas atau jadwal.
            </AppText>
          ) : (
            upcoming.map((item) => (
              <View key={item.logicalKey} style={{ gap: 2 }}>
                <AppText variant="labelMd">{item.title}</AppText>
                <AppText variant="bodySm" color="secondary">
                  {`Pengingat: ${formatDateTime(item.triggerAt)}`}
                </AppText>
                <AppText variant="bodySm" color="muted">
                  {item.body}
                </AppText>
              </View>
            ))
          )}
          {plan.length > upcoming.length ? (
            <AppText variant="bodySm" color="muted">
              {`+${plan.length - upcoming.length} pengingat lain`}
            </AppText>
          ) : null}
          <AppButton
            testID="reschedule-reminders"
            label="Jadwalkan ulang"
            variant="secondary"
            fullWidth
            loading={busy}
            disabled={busy}
            onPress={() => void run(rescheduleReminders)}
          />
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <AppText variant="titleMd">Batasan pengingat Android</AppText>
          <AppText variant="bodySm" color="secondary" testID="reminder-limitations">
            Pengingat dikirim sebagai notifikasi lokal di perangkat ini dan tidak memerlukan
            internet saat muncul. Android dapat menunda atau membatasi pengiriman saat mode hemat
            daya aktif, aplikasi di-force-stop, atau izin notifikasi ditolak. ManxTask tidak
            menjamin pengingat terkirim tepat waktu.
          </AppText>
          <AppText variant="bodySm" color="secondary">
            Pengingat jadwal mingguan dijadwalkan untuk 8 pertemuan ke depan dan diperbarui setiap
            aplikasi dibuka. Bila aplikasi tidak pernah dibuka lagi, pengingat setelah 8 pertemuan
            terakhir tidak akan dijadwalkan.
          </AppText>
          <AppText variant="bodySm" color="muted">
            Waktu pengingat mengikuti zona waktu lokal perangkat. Saat aplikasi dibuka kembali,
            pengingat dihitung ulang dan dijadwalkan ulang.
          </AppText>
        </View>
      </AppCard>
    </ScreenContainer>
  );
}
