import { useState } from 'react';
import { View } from 'react-native';
import { AppButton, AppCard, AppText, ScreenContainer } from '@/components';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { storageIssueCopy } from './storageState';

/**
 * Layar blocked saat data lokal corrupt atau load gagal.
 * Tidak pernah menampilkan payload mentah dan tidak menawarkan reset data.
 */
export function StorageIssueScreen() {
  const { storageStatus, retryLoad, isDevelopmentMemory } = useNativeStore();
  const { spacing } = useTheme();
  const [busy, setBusy] = useState(false);
  const copy = storageIssueCopy(storageStatus);

  const handleRetry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await retryLoad();
    } finally {
      setBusy(false);
    }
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
        loading={busy}
        disabled={busy}
        onPress={() => void handleRetry()}
      />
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
