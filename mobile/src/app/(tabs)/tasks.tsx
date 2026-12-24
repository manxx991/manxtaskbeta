import { AppCard, AppText, EmptyState, ScreenContainer } from '@/components';

export default function TasksScreen() {
  return (
    <ScreenContainer title="Tugas">
      <AppCard>
        <AppText variant="titleMd">Daftar tugas</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan pada Phase 5C. Layar ini hanya kerangka navigasi native.
        </AppText>
      </AppCard>
      <EmptyState
        title="Fitur tugas belum tersedia"
        message="Daftar, detail, dan formulir tugas dikerjakan pada tahap berikutnya."
      />
    </ScreenContainer>
  );
}
