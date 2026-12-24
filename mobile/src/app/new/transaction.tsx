import { useRouter } from 'expo-router';
import { AppCard, AppText, ScreenContainer } from '@/components';

export default function NewTransactionScreen() {
  const router = useRouter();
  return (
    <ScreenContainer title="Catat transaksi" onBack={() => router.back()}>
      <AppCard>
        <AppText variant="titleMd">Formulir catat transaksi</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan pada Phase 5C. Formulir transaksi dikerjakan pada tahap berikutnya.
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}
