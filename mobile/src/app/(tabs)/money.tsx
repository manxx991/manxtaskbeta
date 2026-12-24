import { AppCard, AppText, EmptyState, ScreenContainer } from '@/components';

export default function MoneyScreen() {
  return (
    <ScreenContainer title="Uang">
      <AppCard>
        <AppText variant="titleMd">Keuangan</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan pada Phase 5C. Layar ini hanya kerangka navigasi native.
        </AppText>
      </AppCard>
      <EmptyState
        title="Fitur keuangan belum tersedia"
        message="Saldo, transaksi, transfer, anggaran, dan laporan dikerjakan pada tahap berikutnya."
      />
    </ScreenContainer>
  );
}
