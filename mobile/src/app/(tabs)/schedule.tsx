import { AppCard, AppText, EmptyState, ScreenContainer } from '@/components';

export default function ScheduleScreen() {
  return (
    <ScreenContainer title="Jadwal">
      <AppCard>
        <AppText variant="titleMd">Jadwal belajar</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan pada Phase 5C. Layar ini hanya kerangka navigasi native.
        </AppText>
      </AppCard>
      <EmptyState
        title="Fitur jadwal belum tersedia"
        message="Agenda mingguan dan formulir jadwal dikerjakan pada tahap berikutnya."
      />
    </ScreenContainer>
  );
}
