import { AppCard, AppText, EmptyState, ScreenContainer } from '@/components';

export default function ScheduleScreen() {
  return (
    <ScreenContainer title="Jadwal">
      <AppCard>
        <AppText variant="titleMd">Jadwal belajar</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan. Agenda harian/mingguan, detail, dan formulir jadwal dijadwalkan
          pada milestone M3 (menunggu persetujuan).
        </AppText>
      </AppCard>
      <EmptyState
        title="Fitur jadwal belum tersedia"
        message="Fitur ini akan diimplementasikan pada M3 Phase 6A."
      />
    </ScreenContainer>
  );
}
