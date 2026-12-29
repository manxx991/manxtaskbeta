import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppButton, AppCard, AppText, ErrorState, ScreenContainer } from '@/components';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';

export default function SyncScreen() {
  const router = useRouter();
  const {
    syncMode,
    syncDescription,
    syncRunning,
    syncError,
    syncErrorMessage,
    syncLastResult,
    syncUnsyncedCount,
    syncPendingCount,
    syncFailedCount,
    syncConflictCount,
    syncConflicts,
    syncStatusLabel,
    runSync,
    retrySyncFailed,
    resolveConflict,
    fakeSyncOffline,
    setFakeSyncOffline,
    fakeSyncFailNext,
    fakeSyncInjectRemoteEdit,
    fakeSyncSummaryText,
    refreshFakeSyncSummary,
  } = useNativeStore();
  const { spacing } = useTheme();

  return (
    <ScreenContainer title="Sinkronisasi" onBack={() => router.back()}>
      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <AppText variant="titleMd" testID="sync-status-label">
            {syncStatusLabel}
          </AppText>
          <AppText variant="bodySm" color="secondary" testID="sync-mode-label">
            {`Mode: ${syncDescription}`}
          </AppText>
          <AppText variant="bodySm" color="secondary" testID="sync-unsynced-count">
            {`Belum tersinkron: ${syncUnsyncedCount} (pending ${syncPendingCount}, gagal ${syncFailedCount}, konflik ${syncConflictCount})`}
          </AppText>
          {syncErrorMessage ? (
            <View testID="sync-error">
              <ErrorState title="Sinkronisasi gagal" message={syncErrorMessage} />
            </View>
          ) : null}
          {syncLastResult ? (
            <AppText variant="bodySm" color="secondary" testID="sync-last-result">
              {`Hasil terakhir: push ${syncLastResult.pushedOperations} operasi (${syncLastResult.ackedOperations} ack), pull ${syncLastResult.pulledEntities} entitas, ${syncLastResult.pruned} dipangkas, cursor ${syncLastResult.cursor?.lastSyncAt ?? '-'}`}
            </AppText>
          ) : null}
          <AppButton
            testID="sync-run"
            label={syncRunning ? 'Sedang sinkronisasi...' : 'Sinkronkan sekarang'}
            variant="primary"
            fullWidth
            loading={syncRunning}
            disabled={syncRunning || syncMode === 'none'}
            onPress={() => void runSync()}
          />
          <AppButton
            testID="sync-retry-failed"
            label="Coba lagi operasi gagal"
            variant="secondary"
            fullWidth
            disabled={syncRunning || syncMode === 'none'}
            onPress={() => void retrySyncFailed()}
          />
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <AppText variant="titleMd">{`Konflik (${syncConflictCount})`}</AppText>
          {syncConflicts.length === 0 ? (
            <AppText variant="bodySm" color="secondary" testID="sync-no-conflicts">
              Tidak ada konflik.
            </AppText>
          ) : (
            syncConflicts.map((conflict) => (
              <View
                key={conflict.operationId}
                testID={`sync-conflict-${conflict.index}`}
                style={{ gap: spacing[2] }}
              >
                <AppText variant="labelLg" testID={`sync-conflict-title-${conflict.index}`}>
                  {`Konflik ${conflict.index + 1}: ${conflict.entityType} ${conflict.entityId}`}
                </AppText>
                <AppText
                  variant="bodySm"
                  color="secondary"
                  testID={`sync-conflict-kind-${conflict.index}`}
                >
                  {`Jenis: ${conflict.kindLabel}`}
                </AppText>
                <AppText
                  variant="bodySm"
                  color="secondary"
                  testID={`sync-conflict-local-${conflict.index}`}
                >
                  {`Versi lokal: ${conflict.localText}`}
                </AppText>
                <AppText
                  variant="bodySm"
                  color="secondary"
                  testID={`sync-conflict-remote-${conflict.index}`}
                >
                  {`Versi server: ${conflict.remoteText}`}
                </AppText>
                <AppButton
                  testID={`conflict-use-local-${conflict.index}`}
                  label="Pakai versi lokal"
                  variant="secondary"
                  fullWidth
                  disabled={syncRunning}
                  onPress={() => void resolveConflict(conflict.operationId, 'local')}
                />
                <AppButton
                  testID={`conflict-use-server-${conflict.index}`}
                  label="Pakai versi server"
                  variant="secondary"
                  fullWidth
                  disabled={syncRunning}
                  onPress={() => void resolveConflict(conflict.operationId, 'server')}
                />
              </View>
            ))
          )}
        </View>
      </AppCard>

      {__DEV__ && syncMode === 'fake' ? (
        <AppCard>
          <View style={{ gap: spacing[2] }}>
            <AppText variant="titleMd">Diagnostik server dev (fake)</AppText>
            <AppText variant="bodySm" color="secondary" testID="fake-sync-summary">
              {fakeSyncSummaryText || 'Server dev: memuat...'}
            </AppText>
            <AppButton
              testID="fake-sync-refresh"
              label="Muat ulang ringkasan server dev (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void refreshFakeSyncSummary()}
            />
            <AppButton
              testID="fake-sync-offline-toggle"
              label={
                fakeSyncOffline
                  ? 'Nyalakan server dev (online)'
                  : 'Matikan server dev (offline)'
              }
              variant="secondary"
              fullWidth
              onPress={() => void setFakeSyncOffline(!fakeSyncOffline)}
            />
            <AppButton
              testID="fake-sync-fail-next"
              label="Penolakan server berikutnya (permission-denied) (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void fakeSyncFailNext('permission-denied')}
            />
            <AppButton
              testID="fake-sync-inject-remote"
              label="Buat edit server untuk konflik (dev)"
              variant="secondary"
              fullWidth
              onPress={() => void fakeSyncInjectRemoteEdit()}
            />
          </View>
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}
