import { AppCard, AppText, EmptyState, ScreenContainer } from '@/components';

export default function MoneyScreen() {
  return (
    <ScreenContainer title="Uang">
      <AppCard>
        <AppText variant="titleMd">Keuangan</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan. Saldo, transaksi, transfer, anggaran, dan laporan dijadwalkan
          pada milestone M4 (menunggu persetujuan).
        </AppText>
      </AppCard>
      <EmptyState
        title="Fitur keuangan belum tersedia"
        message="Fitur ini akan diimplementasikan pada M4 Phase 6A."
      />
    </ScreenContainer>
  );
}
