import { useRouter } from 'expo-router';
import { AppCard, AppText, ScreenContainer } from '@/components';

export default function NewClassScreen() {
  const router = useRouter();
  return (
    <ScreenContainer title="Tambah jadwal" onBack={() => router.back()}>
      <AppCard>
        <AppText variant="titleMd">Formulir tambah jadwal</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan. Formulir jadwal dijadwalkan pada milestone M3 (menunggu
          persetujuan).
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}
