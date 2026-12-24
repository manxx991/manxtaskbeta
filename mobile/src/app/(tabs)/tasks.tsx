import { AppCard, AppText, EmptyState, ScreenContainer } from '@/components';

export default function TasksScreen() {
  return (
    <ScreenContainer title="Tugas">
      <AppCard>
        <AppText variant="titleMd">Daftar tugas</AppText>
        <AppText variant="bodySm" color="secondary">
          Belum diimplementasikan. Daftar, filter, detail, dan formulir tugas dijadwalkan pada
          milestone M3 (menunggu persetujuan).
        </AppText>
      </AppCard>
      <EmptyState
        title="Fitur tugas belum tersedia"
        message="Fitur ini akan diimplementasikan pada M3 Phase 6A."
      />
    </ScreenContainer>
  );
}
