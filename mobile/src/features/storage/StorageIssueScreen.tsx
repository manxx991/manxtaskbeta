import { useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { AppButton, AppCard, AppText, ScreenContainer } from '@/components';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { storageIssueCopy } from './storageState';

/**
 * Layar blocked saat data lokal corrupt atau load gagal.
 * Tidak pernah menampilkan payload mentah dan tidak menawarkan reset otomatis.
 */
export function StorageIssueScreen() {
  const {
    storageStatus,
    retryLoad,
    isDevelopmentMemory,
    readCorruptBackup,
    startFreshAfterCorrupt,
    notify,
  } = useNativeStore();
  const { spacing } = useTheme();
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<'retry' | 'backup' | 'fresh' | null>(null);
  const copy = storageIssueCopy(storageStatus);
  const isCorrupt = storageStatus.kind === 'corrupt';

  const handleRetry = async () => {
    if (busy) return;
    setBusy(true);
    setBusyAction('retry');
    try {
      await retryLoad();
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const handleShareBackup = async () => {
    if (busy) return;
    setBusy(true);
    setBusyAction('backup');
    try {
      const text = await readCorruptBackup();
      if (!text) {
        notify('Belum ada data mentah yang dapat dibagikan.');
        return;
      }
      await Share.share({ title: 'Cadangan ManxTask', message: text });
    } catch {
      notify('Cadangan data belum berhasil dibagikan. Coba lagi.');
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const confirmStartFresh = () => {
    if (busy) return;
    Alert.alert(
      'Mulai dari data kosong?',
      'Data yang tidak terbaca disalin ke cadangan terlebih dahulu lalu aplikasi mulai dengan data kosong. Tindakan ini tidak menghapus cadangan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Mulai dari data kosong',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              if (busy) return;
              setBusy(true);
              setBusyAction('fresh');
              try {
                await startFreshAfterCorrupt();
              } finally {
                setBusy(false);
                setBusyAction(null);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <ScreenContainer title="ManxTask" storeStatus={false}>
      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <AppText variant="titleMd" color="danger" testID="storage-issue-title">
            {copy.title}
          </AppText>
          <AppText variant="bodySm" color="secondary" testID="storage-issue-message">
            {copy.message}
          </AppText>
          <AppText variant="bodySm" color="muted">
            {copy.hint}
          </AppText>
        </View>
      </AppCard>
      <AppButton
        testID="storage-retry-load"
        label="Coba muat ulang"
        variant="primary"
        fullWidth
        loading={busyAction === 'retry'}
        disabled={busy}
        onPress={() => void handleRetry()}
      />
      {isCorrupt ? (
        <>
          <AppButton
            testID="storage-share-backup"
            label="Bagikan cadangan mentah"
            variant="secondary"
            fullWidth
            loading={busyAction === 'backup'}
            disabled={busy}
            onPress={() => void handleShareBackup()}
          />
          <AppButton
            testID="storage-start-fresh"
            label="Mulai dari data kosong"
            variant="destructive"
            fullWidth
            loading={busyAction === 'fresh'}
            disabled={busy}
            onPress={confirmStartFresh}
          />
        </>
      ) : null}
      {isDevelopmentMemory ? (
        <AppCard>
          <AppText variant="bodySm" color="muted">
            Mode pengembangan: data uji hanya ada di memori perangkat ini dan tidak dihapus saat
            data gagal dimuat.
          </AppText>
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}
