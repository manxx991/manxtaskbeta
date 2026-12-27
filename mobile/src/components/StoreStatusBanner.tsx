import { ActivityIndicator, View } from 'react-native';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { ErrorState } from './ErrorState';

/** Global save error and saving indicator, driven by the CommitQueue-backed store. */
export function StoreStatusBanner() {
  const { lastError, saving, retrySave, dismissError, notify } = useNativeStore();
  const { colors, spacing } = useTheme();

  if (!lastError && !saving) return null;

  return (
    <View style={{ gap: spacing[2] }}>
      {lastError ? (
        <ErrorState
          title="Belum tersimpan"
          message={lastError}
          actionsInline
          actionLabel="Coba lagi"
          onAction={() => {
            void (async () => {
              const outcome = await retrySave();
              if (outcome === 'saved') notify('Perubahan tersimpan di perangkat ini');
            })();
          }}
          dismissLabel="Tutup"
          onDismiss={dismissError}
        />
      ) : null}
      {saving ? (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Menyimpan perubahan"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
            paddingVertical: spacing[1],
          }}
        >
          <ActivityIndicator size="small" color={colors.primary} />
          <AppText variant="bodySm" color="secondary">
            Menyimpan perubahan…
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
