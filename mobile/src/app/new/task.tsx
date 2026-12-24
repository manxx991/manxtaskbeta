import { useRouter } from 'expo-router';
import { AppCard, AppText, ScreenContainer } from '@/components';

export default function NewTaskScreen() {
  const router = useRouter();
  return (
    <ScreenContainer title="Tambah tugas" onBack={() => router.back()}>
      <AppCard>
        <AppText variant="titleMd">Formulir tambah tugas</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan. Formulir tugas dijadwalkan pada milestone M3 (menunggu
          persetujuan).
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}
