import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  AppText,
  ScreenContainer,
  ThemeSwitcher,
} from '@/components';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, isDevelopmentMemory } = useNativeStore();
  const { resolvedTheme, preference } = useTheme();

  return (
    <ScreenContainer title="Profil dan pengaturan" onBack={() => router.back()}>
      <AppCard>
        <AppText variant="titleMd">Akun pengembangan</AppText>
        <AppText variant="bodySm" color="secondary">
          Nama: {user?.displayName ?? '-'}
        </AppText>
        <AppText variant="bodySm" color="secondary">
          Email: {user?.email || '-'}
        </AppText>
        <AppText variant="bodySm" color="muted">
          Autentikasi: memory adapter (development), belum memeriksa kata sandi.
        </AppText>
      </AppCard>

      <AppCard>
        <AppText variant="titleMd">Tema</AppText>
        <AppText variant="bodySm" color="secondary">
          Tema aktif: {resolvedTheme} (preferensi: {preference})
        </AppText>
        <ThemeSwitcher />
      </AppCard>

      {__DEV__ ? (
        <AppCard>
          <AppText variant="titleMd">Diagnostik pengembangan</AppText>
          <AppText variant="bodySm" color="secondary">
            Smoke test shared core hanya tersedia di development build.
          </AppText>
          <AppButton
            label="Buka smoke test core"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/smoke')}
          />
        </AppCard>
      ) : null}

      {isDevelopmentMemory ? (
        <AppCard>
          <AppText variant="labelMd" color="warning">
            Penyimpanan: memory adapter
          </AppText>
          <AppText variant="bodySm" color="secondary">
            Data tidak persisten dan hilang saat aplikasi ditutup. Bukan mode offline.
          </AppText>
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}
