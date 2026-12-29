import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppText,
  BrandLogo,
  ErrorState,
  ScreenContainer,
  StatusTag,
  ThemeSwitcher,
} from '@/components';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { studentTypeLabel } from '@/features/profile/profileState';
import { logoutPrompt } from '@/features/storage/logoutPolicy';
import { storageModeLabel, storageNotices } from '@/features/storage/storageState';
import { mapAuthError } from '@manxtask/core/auth/types';
import { notificationPermissionLabel } from '@manxtask/core/reminderPlan';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function SettingsScreen() {
  const router = useRouter();
  const {
    user,
    isDevelopmentMemory,
    isDevelopmentAuth,
    hasDemoData,
    seedDemo,
    removeDemo,
    notify,
    saving,
    signOut,
    simulateSessionExpiry,
    simulateNextSaveFailure,
    simulateSlowSave,
    simulateLoadError,
    simulateCorruptLoad,
    simulateNotPersistedLoad,
    simulateCorruptSqlite,
    loadFinanceFixture,
    loadChartFixture,
    loadTaskFixture,
    storageStatus,
    storageMode,
    pendingOperationCount,
    hasPendingSaveRetry,
    retrySave,
    readCorruptBackup,
    syncMode,
    syncStatusLabel,
    syncUnsyncedCount,
    syncPendingCount,
    syncFailedCount,
    syncConflictCount,
    syncErrorMessage,
    notificationPermission,
    remindersActive,
    scheduledReminderCount,
  } = useNativeStore();
  const {
    resolvedTheme,
    preference,
    colors,
    spacing,
    preferenceSaveError,
    retrySavePreference,
  } = useTheme();
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [fixtureError, setFixtureError] = useState<string | null>(null);
  const [fixtureBusy, setFixtureBusy] = useState(false);
  const [chartFixtureError, setChartFixtureError] = useState<string | null>(null);
  const [chartFixtureBusy, setChartFixtureBusy] = useState(false);
  const [taskFixtureError, setTaskFixtureError] = useState<string | null>(null);
  const [taskFixtureBusy, setTaskFixtureBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [backupInfo, setBackupInfo] = useState<string | null>(null);

  const name = user?.displayName?.trim() || 'Pengguna';

  const runLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOut();
    } catch (caught) {
      notify(mapAuthError(caught).message);
    } finally {
      setLoggingOut(false);
    }
  };

  const checkCorruptBackup = async () => {
    const text = await readCorruptBackup();
    setBackupInfo(
      text
        ? `Cadangan data rusak tersedia: ${text.length} karakter`
        : 'Belum ada cadangan data rusak',
    );
  };

  const confirmLogout = () => {
    const prompt = logoutPrompt({
      pendingCount: pendingOperationCount,
      isMemory: isDevelopmentMemory,
      saving,
      hasPendingSaveRetry,
    });
    if (prompt.kind === 'saving') {
      Alert.alert(prompt.title, prompt.message);
      return;
    }
    if (prompt.kind === 'unsaved') {
      Alert.alert(prompt.title, prompt.message, [
        { text: prompt.cancelLabel, style: 'cancel' },
        {
          text: prompt.retryLabel,
          onPress: () => {
            void (async () => {
              const outcome = await retrySave();
              if (outcome === 'saved') notify('Perubahan tersimpan di perangkat ini');
            })();
          },
        },
      ]);
      return;
    }
    Alert.alert(prompt.title, prompt.message, [
      { text: prompt.cancelLabel, style: 'cancel' },
      {
        text: prompt.confirmLabel,
        style: 'destructive',
        onPress: () => void runLogout(),
      },
    ]);
  };

  const runDemoAction = async (mode: 'seed' | 'remove') => {
    setDemoError(null);
    setDemoBusy(true);
    try {
      const result = mode === 'seed' ? await seedDemo() : await removeDemo();
      if (!result.ok) setDemoError(result.message);
      else notify(result.message);
    } finally {
      setDemoBusy(false);
    }
  };

  const confirmSeed = () => {
    Alert.alert(
      'Muat data contoh?',
      'Data contoh hanya dimuat pada akun kosong: 2 pelajaran, 2 jadwal, 2 tugas, 3 kategori, 3 transaksi, 1 anggaran, serta saldo awal Cash Rp250.000 dan Cashless Rp600.000. Saldo awal yang sudah terisi tidak ditimpa.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Muat data contoh', onPress: () => void runDemoAction('seed') },
      ],
    );
  };

  const confirmRemove = () => {
    Alert.alert(
      'Hapus data contoh?',
      'Semua entri bertanda Contoh milik akun ini akan dihapus, termasuk saldo awal contoh. Data pribadi tidak dihapus.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus data contoh',
          style: 'destructive',
          onPress: () => void runDemoAction('remove'),
        },
      ],
    );
  };

  const runFinanceFixture = async () => {
    setFixtureError(null);
    setFixtureBusy(true);
    try {
      const result = await loadFinanceFixture();
      if (!result.ok) setFixtureError(result.message);
      else notify(result.message);
    } finally {
      setFixtureBusy(false);
    }
  };

  const runChartFixture = async () => {
    setChartFixtureError(null);
    setChartFixtureBusy(true);
    try {
      const result = await loadChartFixture();
      if (!result.ok) setChartFixtureError(result.message);
      else notify(result.message);
    } finally {
      setChartFixtureBusy(false);
    }
  };

  const confirmChartFixture = () => {
    Alert.alert(
      'Muat fixture grafik M4C?',
      'Fixture development mengisi bulan kalender sebelumnya: pemasukan Gaji Rp500.000 (minggu 1), pengeluaran Makanan Rp50.000 (minggu 2), Transportasi Rp30.000 (minggu 3), Pendidikan Rp20.000 (minggu 4), transfer internal Rp25.000, dan anggaran Rp200.000. Hanya dapat dimuat bila akun belum memiliki data keuangan. Semua entri diberi tanda Contoh.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Muat fixture grafik',
          onPress: () => void runChartFixture(),
        },
      ],
    );
  };

  const confirmFinanceFixture = () => {
    Alert.alert(
      'Muat fixture keuangan M4A?',
      'Fixture development berisi saldo awal Cash Rp200.000, Cashless Rp300.000, pemasukan Cashless Rp500.000, pengeluaran Cash Rp25.000, Cashless Rp50.000 dan Rp75.000, transfer internal Cash ke Cashless Rp50.000, serta anggaran Rp500.000. Hanya dapat dimuat bila akun belum memiliki data keuangan. Semua entri diberi tanda Contoh.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Muat fixture keuangan',
          onPress: () => void runFinanceFixture(),
        },
      ],
    );
  };

  const runTaskFixture = async () => {
    setTaskFixtureError(null);
    setTaskFixtureBusy(true);
    try {
      const result = await loadTaskFixture();
      if (!result.ok) setTaskFixtureError(result.message);
      else notify(result.message);
    } finally {
      setTaskFixtureBusy(false);
    }
  };

  const confirmTaskFixture = () => {
    Alert.alert(
      'Muat fixture tugas M2B?',
      'Fixture development berisi 20 mata kuliah aktif + 1 arsip dengan tugas historis, tugas tanpa pelajaran, aktif, selesai, terlambat, dan nama panjang. Hanya dapat dimuat bila akun belum memiliki tugas atau mata pelajaran. Semua entri diberi tanda Contoh.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Muat fixture tugas',
          onPress: () => void runTaskFixture(),
        },
      ],
    );
  };

  return (
    <ScreenContainer title="Profil dan pengaturan" onBack={() => router.back()}>
      <AppCard>
        <View style={{ gap: spacing[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppText variant="titleMd" color="onPrimary">
                {initials(name)}
              </AppText>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <AppText variant="titleMd">{name}</AppText>
              <AppText variant="bodySm" color="secondary">
                {user?.email || 'Belum masuk'}
              </AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
                <StatusTag
                  label={isDevelopmentAuth ? 'Akun pengembangan' : 'Akun Firebase'}
                  tone={isDevelopmentAuth ? 'warning' : 'primary'}
                />
                <StatusTag label={studentTypeLabel(user?.studentType)} tone="primary" />
              </View>
              <AppText variant="bodySm" color="muted">
                Tipe profil aktif: {studentTypeLabel(user?.studentType)}. Perubahan profil hanya
                tersimpan di perangkat ini, belum dikirim ke Firebase production.
              </AppText>
            </View>
          </View>
          <AppButton
            testID="edit-profile-button"
            label="Edit profil"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/profileSetup')}
          />
          <AppButton
            testID="logout-button"
            label="Keluar"
            variant="destructive"
            fullWidth
            disabled={saving || loggingOut}
            onPress={confirmLogout}
          />
          {saving ? (
            <AppText variant="bodySm" color="muted">
              Menyimpan perubahan… tombol Keluar aktif setelah penyimpanan selesai.
            </AppText>
          ) : null}
        </View>
      </AppCard>

      <AppCard>
        <AppText variant="titleMd">Tema</AppText>
        <AppText variant="bodySm" color="secondary">
          Tema aktif: {resolvedTheme} (preferensi: {preference})
        </AppText>
        <ThemeSwitcher />
        {preferenceSaveError ? (
          <View style={{ gap: spacing[2] }}>
            <ErrorState title="Tema belum tersimpan" message={preferenceSaveError} />
            <AppButton
              testID="theme-retry-save"
              label="Coba simpan tema lagi"
              variant="secondary"
              fullWidth
              onPress={() => void retrySavePreference()}
            />
          </View>
        ) : null}
      </AppCard>

      <AppCard>
        <AppText variant="titleMd">Mata pelajaran</AppText>
        <AppText variant="bodySm" color="secondary">
          Kelola daftar mata pelajaran/kuliah yang dipakai tugas dan jadwal.
        </AppText>
        <AppButton
          label="Kelola mata pelajaran"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/subjects')}
        />
      </AppCard>

      <AppCard>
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
            Pengingat
          </AppText>
          <StatusTag
            testID="settings-reminder-status-tag"
            label={remindersActive ? 'Aktif' : 'Belum aktif'}
            tone={remindersActive ? 'success' : 'warning'}
          />
        </View>
        <AppText variant="bodySm" color="secondary" testID="settings-reminder-status">
          {remindersActive
            ? `Pengingat tugas dan kelas aktif. Pengingat terjadwal: ${scheduledReminderCount}.`
            : `Pengingat belum aktif. Izin notifikasi: ${notificationPermissionLabel(notificationPermission)}.`}
        </AppText>
        <AppButton
          testID="open-reminders-screen"
          label="Buka pengingat"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/reminders')}
        />
      </AppCard>

      <AppCard>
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
            Data contoh
          </AppText>
          <StatusTag
            label={hasDemoData ? 'Aktif' : 'Kosong'}
            tone={hasDemoData ? 'success' : 'neutral'}
          />
        </View>
        <AppText variant="bodySm" color="secondary">
          Memakai generator data contoh shared core. Setiap entri diberi tanda Contoh dan hanya
          dimuat pada akun kosong.
        </AppText>
        {demoError ? (
          <ErrorState
            title="Data contoh gagal diproses"
            message={demoError}
            dismissLabel="Tutup"
            onDismiss={() => setDemoError(null)}
          />
        ) : null}
        {hasDemoData ? (
          <AppButton
            label="Hapus data contoh"
            variant="destructive"
            fullWidth
            loading={demoBusy}
            disabled={saving}
            onPress={confirmRemove}
          />
        ) : (
          <AppButton
            label="Muat data contoh"
            variant="primary"
            fullWidth
            loading={demoBusy}
            disabled={saving}
            onPress={confirmSeed}
          />
        )}
        <AppText variant="bodySm" color="muted">
          Data contoh berisi 13 entri + saldo awal dan tersimpan{' '}
          {isDevelopmentMemory
            ? 'di memori development sampai aplikasi ditutup.'
            : 'di penyimpanan perangkat ini.'}
        </AppText>
      </AppCard>

      <AppCard>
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
            Penyimpanan dan sinkronisasi
          </AppText>
          <StatusTag
            testID="storage-mode-tag"
            label={storageMode === 'memory' ? 'Memori sementara' : 'Penyimpanan perangkat'}
            tone={storageMode === 'memory' ? 'warning' : 'success'}
          />
        </View>
        <AppText variant="bodySm" color="secondary" testID="storage-mode-label">
          Mode penyimpanan: {storageModeLabel(storageMode)}.
        </AppText>
        <AppText variant="bodySm" color="secondary" testID="pending-operations-count">
          Operasi tertunda akun ini: {pendingOperationCount}
        </AppText>
        {syncMode === 'none' ? (
          <AppText variant="bodySm" color="secondary">
            Sinkronisasi cloud belum tersedia. Operasi tertunda tetap disimpan di perangkat ini dan
            belum dikirim ke server.
          </AppText>
        ) : (
          <View style={{ gap: 4 }}>
            <AppText variant="bodySm" color="secondary" testID="sync-status-label">
              Status sinkronisasi: {syncStatusLabel}
            </AppText>
            <AppText variant="bodySm" color="secondary" testID="unsynced-operations-count">
              Belum tersinkron: {syncUnsyncedCount} (pending {syncPendingCount}, gagal{' '}
              {syncFailedCount}, konflik {syncConflictCount})
            </AppText>
            {syncErrorMessage ? (
              <ErrorState title="Sinkronisasi gagal" message={syncErrorMessage} />
            ) : null}
          </View>
        )}
        <AppButton
          testID="open-sync-screen"
          label="Status sinkronisasi"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/sync')}
        />
        {storageNotices(storageMode, storageStatus).map((notice) => (
          <View key={notice.key} style={{ gap: 2 }}>
            <StatusTag
              testID={`storage-notice-${notice.key}`}
              label={notice.label}
              tone={notice.tone === 'warning' ? 'warning' : 'primary'}
            />
            <AppText variant="bodySm" color="muted">
              {notice.message}
            </AppText>
          </View>
        ))}
      </AppCard>

      {__DEV__ ? (
        <AppCard>
          <AppText variant="titleMd">Diagnostik pengembangan</AppText>
          <AppText variant="bodySm" color="secondary">
            Fixture dan smoke test hanya tersedia di development build.
          </AppText>
          {isDevelopmentMemory ? (
            <AppButton
              testID="simulate-next-save-failure"
              label="Simulasikan gagal simpan berikutnya"
              variant="secondary"
              fullWidth
              onPress={() => {
                simulateNextSaveFailure();
                notify('Fixture dev: simpan berikutnya akan gagal sekali');
              }}
            />
          ) : null}
          {isDevelopmentMemory ? (
            <AppButton
              testID="simulate-slow-save"
              label="Simulasikan simpan lambat 30 detik (dev)"
              variant="secondary"
              fullWidth
              onPress={() => {
                simulateSlowSave();
                notify('Fixture dev: simpan berikutnya akan lambat 30 detik');
              }}
            />
          ) : null}
          {isDevelopmentMemory ? (
            <AppButton
              testID="simulate-load-error"
              label="Simulasikan gagal muat (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void simulateLoadError()}
            />
          ) : null}
          {isDevelopmentMemory ? (
            <AppButton
              testID="simulate-corrupt-load"
              label="Simulasikan data lokal rusak (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void simulateCorruptLoad()}
            />
          ) : null}
          {isDevelopmentMemory ? (
            <AppButton
              testID="simulate-not-persisted"
              label="Simulasikan penyimpanan tidak persisten (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void simulateNotPersistedLoad()}
            />
          ) : null}
          {!isDevelopmentMemory ? (
            <AppButton
              testID="simulate-corrupt-sqlite"
              label="Simulasikan data SQLite rusak (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void simulateCorruptSqlite()}
            />
          ) : null}
          {!isDevelopmentMemory ? (
            <AppButton
              testID="check-corrupt-backup"
              label="Periksa cadangan data rusak (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void checkCorruptBackup()}
            />
          ) : null}
          {backupInfo ? (
            <AppText variant="bodySm" color="secondary" testID="corrupt-backup-info">
              {backupInfo}
            </AppText>
          ) : null}
          {isDevelopmentMemory ? (
            <AppButton
              label="Muat fixture keuangan M4A (dev)"
              variant="secondary"
              fullWidth
              loading={fixtureBusy}
              disabled={fixtureBusy || saving}
              onPress={confirmFinanceFixture}
            />
          ) : null}
          {fixtureError ? (
            <ErrorState
              title="Fixture keuangan gagal dimuat"
              message={fixtureError}
              dismissLabel="Tutup"
              onDismiss={() => setFixtureError(null)}
            />
          ) : null}
          {isDevelopmentMemory ? (
            <AppButton
              label="Muat fixture grafik M4C (dev)"
              variant="secondary"
              fullWidth
              loading={chartFixtureBusy}
              disabled={chartFixtureBusy || saving}
              onPress={confirmChartFixture}
            />
          ) : null}
          {chartFixtureError ? (
            <ErrorState
              title="Fixture grafik gagal dimuat"
              message={chartFixtureError}
              dismissLabel="Tutup"
              onDismiss={() => setChartFixtureError(null)}
            />
          ) : null}
          {isDevelopmentMemory ? (
            <AppButton
              testID="load-task-fixture-button"
              label="Muat fixture tugas M2B (dev)"
              variant="secondary"
              fullWidth
              loading={taskFixtureBusy}
              disabled={taskFixtureBusy || saving}
              onPress={confirmTaskFixture}
            />
          ) : null}
          {taskFixtureError ? (
            <ErrorState
              title="Fixture tugas gagal dimuat"
              message={taskFixtureError}
              dismissLabel="Tutup"
              onDismiss={() => setTaskFixtureError(null)}
            />
          ) : null}
          <AppButton
            label="Buka probe grafik (dev)"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/chartProbe')}
          />
          <AppButton
            testID="open-storage-bench"
            label="Buka benchmark penyimpanan NFR-06 (dev)"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/storageBench')}
          />
          <AppButton
            label="Buka detail tugas tidak ditemukan"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/taskDetail?id=tidak-ada')}
          />
          <AppButton
            label="Buka detail transaksi tidak ditemukan"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/transactionDetail?id=tidak-ada')}
          />
          <AppButton
            label="Buka smoke test core"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/smoke')}
          />
          <AppButton
            testID="simulate-session-expiry"
            label="Simulasikan sesi berakhir (dev)"
            variant="secondary"
            fullWidth
            onPress={() => void simulateSessionExpiry()}
          />
        </AppCard>
      ) : null}

      <AppCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], flexWrap: 'wrap' }}>
          <BrandLogo variant="mark" size="sm" accessibilityLabel="Logo ManxTask" />
          <View style={{ flex: 1, minWidth: 160, gap: 2 }}>
            <AppText variant="titleMd">ManxTask</AppText>
            <AppText variant="bodySm" color="secondary">
              Versi 0.1.0 •{' '}
              {isDevelopmentMemory
                ? 'Mode pengembangan lokal (memory)'
                : 'Mode pengembangan lokal (SQLite)'}
            </AppText>
            <AppText variant="labelSm" color="muted">
              Monogram MT dan wordmark ManxTask.
            </AppText>
          </View>
        </View>
      </AppCard>
    </ScreenContainer>
  );
}
