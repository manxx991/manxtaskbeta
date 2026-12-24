import { useRouter } from 'expo-router';
import { AppCard, AppText, ScreenContainer } from '@/components';

export default function NewTransactionScreen() {
  const router = useRouter();
  return (
    <ScreenContainer title="Catat transaksi" onBack={() => router.back()}>
      <AppCard>
        <AppText variant="titleMd">Formulir catat transaksi</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan. Formulir transaksi dijadwalkan pada milestone M4 (menunggu
          persetujuan).
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}
