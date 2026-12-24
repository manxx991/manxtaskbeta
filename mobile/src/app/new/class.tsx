import { useRouter } from 'expo-router';
import { AppCard, AppText, ScreenContainer } from '@/components';

export default function NewClassScreen() {
  const router = useRouter();
  return (
    <ScreenContainer title="Tambah jadwal" onBack={() => router.back()}>
      <AppCard>
        <AppText variant="titleMd">Formulir tambah jadwal</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan pada Phase 5C. Formulir jadwal dikerjakan pada tahap berikutnya.
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}
