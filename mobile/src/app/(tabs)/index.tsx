import { useRouter } from 'expo-router';
import { AppButton, AppCard, AppText, IconButton, ScreenContainer } from '@/components';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isDevelopmentMemory } = useNativeStore();
  const { resolvedTheme, preference } = useTheme();

  return (
    <ScreenContainer
      title="Beranda"
      headerRight={
        <IconButton
          iconName="settings-outline"
          accessibilityLabel="Profil dan pengaturan"
          onPress={() => router.push('/settings')}
        />
      }
    >
      <AppCard>
        <AppText variant="titleMd">Halo, {user?.displayName ?? 'Pengguna'}</AppText>
        <AppText variant="bodySm" color="secondary">
          Fondasi native Phase 5C sudah berjalan. Fitur produk belum diimplementasikan pada tahap ini.
        </AppText>
      </AppCard>

      <AppCard>
        <AppText variant="labelLg">Status fondasi</AppText>
        <AppText variant="bodySm" color="secondary">
          Tema aktif: {resolvedTheme} (preferensi: {preference})
        </AppText>
        <AppText variant="bodySm" color="secondary">
          Penyimpanan: {isDevelopmentMemory ? 'memory adapter (development)' : 'adapter eksternal'}
        </AppText>
        <AppText variant="bodySm" color="secondary">
          Akun pengembangan: {user?.email || '-'}
        </AppText>
      </AppCard>

      <AppCard>
        <AppText variant="titleMd">Navigasi</AppText>
        <AppButton
          label="Profil dan pengaturan"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/settings')}
        />
        {__DEV__ ? (
          <AppButton
            label="Smoke test core (dev)"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/smoke')}
          />
        ) : null}
      </AppCard>

      <AppText variant="bodySm" color="muted">
        Layar Tugas, Jadwal, dan Uang masih placeholder dan belum memiliki formulir atau data nyata.
      </AppText>
    </ScreenContainer>
  );
}
