import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppCard,
  AppText,
  DevModeBanner,
  ProgressBar,
  SectionHeader,
  StatusTag,
  StoreStatusBanner,
  TaskRow,
} from '@/components';
import { useNativeStore, useNow } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { toggleTaskDone } from '@manxtask/core/commands/taskCommands';
import {
  balanceOf,
  budgetProgress,
  budgetUsage,
  monthlySummary,
  subjectName,
  walletBalances,
} from '@manxtask/core/finance';
import {
  formatDateLong,
  formatPercent,
  formatRupiah,
  greeting,
  monthKey,
  monthLabel,
  timeKey,
} from '@manxtask/core/format';
import { activeTasks, classesForDay, nextClass } from '@manxtask/core/study';
import { homeUpcomingTasks } from '@/features/tasks/taskState';
import type { Task } from '@manxtask/core/types';

function Metric({ label, value }: { label: string; value: string }) {
  const { spacing } = useTheme();
  return (
    <View style={{ minWidth: 130, flexGrow: 1, gap: spacing[1] }}>
      <AppText variant="bodySm" color="secondary">
        {label}
      </AppText>
      <AppText variant="titleMd">{value}</AppText>
    </View>
  );
}

function WalletLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <AppText variant="bodySm" color="secondary">
        {label}
      </AppText>
      <AppText variant="labelLg">{value}</AppText>
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const now = useNow(30_000);
  const { state, uid, user, update, notify, hasDemoData } = useNativeStore();
  const { colors, spacing, radius } = useTheme();
  const horizontal = width < 360 ? spacing[4] : spacing[5];

  const name = user?.displayName?.trim() || 'Pengguna';
  const ym = monthKey(now);
  const summary = monthlySummary(state, ym, uid);
  const wallets = walletBalances(state, uid);
  const totalBalance = balanceOf(state, uid);
  const income = summary.income;
  const expense = summary.expense;
  const usage = budgetUsage(state, ym, uid);
  const progress = budgetProgress(usage);
  const following = nextClass(state, now);
  const allActiveTasks = activeTasks(state);
  const upcoming = homeUpcomingTasks(state);
  const todayClasses = classesForDay(state, now.getDay()).filter(
    (item) => item.startLocalTime >= timeKey(now),
  );
  const followingName = following ? subjectName(state, following.subjectId) ?? 'Kelas' : '';
  const hasFinanceActivity =
    state.transactions.length > 0 ||
    state.transfers.length > 0 ||
    state.budgets.length > 0 ||
    Object.keys(state.walletSetupsByOwner).length > 0;

  async function completeTask(task: Task) {
    const result = await update((current) =>
      toggleTaskDone(current, task.id, new Date().toISOString()),
    );
    if (result === 'saved') notify(`"${task.title}" ditandai selesai`);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: spacing[12] }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            backgroundColor: colors.heroStart,
            backgroundImage: `linear-gradient(180deg, ${colors.heroStart} 0%, ${colors.heroEnd} 100%)`,
            paddingTop: insets.top + spacing[8],
            paddingBottom: spacing[12],
            paddingHorizontal: horizontal,
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 390,
              alignSelf: 'center',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: spacing[3],
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="bodySm" color="onHeroMuted">
                {formatDateLong(now)}
              </AppText>
              <AppText variant="headlineLg" color="onHero" style={{ marginTop: 2 }}>
                {greeting(now)}, {name}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profil dan pengaturan"
              onPress={() => router.push('/settings')}
              style={({ pressed }) => [
                {
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: pressed ? colors.heroEnd : colors.heroControl,
                  borderWidth: 1,
                  borderColor: colors.onHeroMuted,
                },
              ]}
            >
              <Ionicons name="settings-outline" size={22} color={colors.onHero} />
            </Pressable>
          </View>
        </View>

        <View
          style={{
            marginTop: -spacing[6],
            backgroundColor: colors.background,
            borderTopLeftRadius: radius.panel,
            borderTopRightRadius: radius.panel,
            paddingHorizontal: horizontal,
            paddingTop: spacing[6],
            paddingBottom: spacing[6],
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 390,
              alignSelf: 'center',
              gap: spacing[5],
            }}
          >
            <DevModeBanner />
            <StoreStatusBanner />

            <AppCard
              accessibilityLabel={
                following
                  ? `Kelas berikutnya ${followingName}, ${following.startLocalTime} sampai ${following.endLocalTime}. Buka detail jadwal.`
                  : 'Tidak ada kelas berikutnya. Buka jadwal.'
              }
              onPress={() =>
                following
                  ? router.push(`/classDetail?id=${encodeURIComponent(following.id)}`)
                  : router.navigate('/schedule')
              }
            >
              <View style={{ gap: spacing[1] }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: spacing[2],
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing[2],
                      flexWrap: 'wrap',
                      flex: 1,
                    }}
                  >
                    <AppText variant="labelSm" color="primary">
                      Kelas berikutnya
                    </AppText>
                    {following?.isDemo ? <StatusTag label="Contoh" /> : null}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </View>
                {following ? (
                  <>
                    <AppText variant="titleMd">{followingName}</AppText>
                    <AppText variant="bodySm" color="secondary">
                      {following.startLocalTime}–{following.endLocalTime} •{' '}
                      {following.room ?? 'Ruangan belum diisi'}
                      {following.instructorOverride ? ` • ${following.instructorOverride}` : ''}
                    </AppText>
                  </>
                ) : (
                  <AppText variant="titleMd">Tidak ada kelas berikutnya</AppText>
                )}
              </View>
            </AppCard>

            <View style={{ gap: spacing[3] }}>
              <SectionHeader
                title="Tugas terdekat"
                actionLabel="Lihat semua"
                actionAccessibilityLabel="Lihat semua tugas"
                onAction={() => router.navigate('/tasks')}
              />
              {upcoming.length === 0 ? (
                <AppCard>
                  <AppText variant="bodySm" color="secondary">
                    {allActiveTasks.length === 0
                      ? 'Belum ada tugas. Tambah lewat tombol + di navigasi bawah.'
                      : 'Semua tugas sudah selesai.'}
                  </AppText>
                </AppCard>
              ) : (
                <View style={{ gap: spacing[3] }}>
                  {upcoming.map((task) => (
                    <TaskRow
                      key={task.id}
                      title={task.title}
                      dueAt={task.dueAt}
                      priority={task.priority}
                      status={task.status}
                      subject={task.subjectId ? subjectName(state, task.subjectId) : undefined}
                      isDemo={task.isDemo}
                      onToggle={() => void completeTask(task)}
                      onOpen={() => router.push(`/taskDetail?id=${encodeURIComponent(task.id)}`)}
                    />
                  ))}
                </View>
              )}
            </View>

            <AppCard
              accessibilityLabel={`Ringkasan keuangan ${monthLabel(ym)}. Saldo total ${formatRupiah(totalBalance)}. Buka halaman Uang.`}
              onPress={() => router.navigate('/money')}
            >
              <View style={{ gap: spacing[3] }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: spacing[2],
                  }}
                >
                  <AppText variant="titleMd" style={{ flex: 1 }}>
                    Ringkasan keuangan
                  </AppText>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
                    {hasDemoData ? <StatusTag label="Contoh" /> : null}
                    <AppText variant="labelSm" color="muted">
                      {monthLabel(ym)}
                    </AppText>
                  </View>
                </View>

                <View style={{ gap: spacing[3] }}>
                  <Metric label="Saldo total" value={formatRupiah(totalBalance)} />
                  <Metric label="Pemasukan bulan ini" value={formatRupiah(income)} />
                  <Metric label="Pengeluaran bulan ini" value={formatRupiah(expense)} />
                </View>

                <View style={{ gap: spacing[2] }}>
                  <WalletLine label="Cash" value={formatRupiah(wallets.cash)} />
                  <WalletLine label="Cashless" value={formatRupiah(wallets.cashless)} />
                </View>

                {hasFinanceActivity ? null : (
                  <AppText variant="bodySm" color="secondary">
                    Belum ada data keuangan. Catat transaksi atau saldo awal untuk melihat ringkasan.
                  </AppText>
                )}

                {usage && progress ? (
                  <View style={{ gap: spacing[2] }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: spacing[2],
                      }}
                    >
                      <AppText variant="bodySm" color="secondary">
                        Pemakaian anggaran
                      </AppText>
                      <AppText variant="bodySm" color={usage.over ? 'danger' : 'default'}>
                        {formatPercent(progress.percentActual)}
                      </AppText>
                    </View>
                    <ProgressBar
                      value={progress.percentBar}
                      label={`Pemakaian anggaran ${monthLabel(ym)}: ${formatPercent(progress.percentActual)}`}
                      tone={usage.over ? 'danger' : 'primary'}
                    />
                    <AppText variant="bodySm" color={usage.over ? 'danger' : 'muted'}>
                      {usage.over
                        ? `Terlampaui ${formatRupiah(progress.overAmount)}`
                        : usage.used === usage.limit && usage.limit > 0
                          ? 'Anggaran tepat terpakai; sisa Rp0'
                          : `Sisa anggaran ${formatRupiah(usage.remaining)}`}
                    </AppText>
                    <AppText variant="labelSm" color="muted">
                      Terpakai {formatRupiah(usage.used)} dari {formatRupiah(usage.limit)}
                    </AppText>
                  </View>
                ) : (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: spacing[2],
                    }}
                  >
                    <AppText variant="bodySm" color="primary" style={{ flex: 1 }}>
                      Belum ada anggaran bulan ini. Buka Keuangan untuk mengatur.
                    </AppText>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </View>
                )}
              </View>
            </AppCard>

            <View style={{ gap: spacing[3] }}>
              <SectionHeader
                title="Jadwal hari ini"
                actionLabel="Jadwal"
                actionAccessibilityLabel="Buka jadwal"
                onAction={() => router.navigate('/schedule')}
              />
              {todayClasses.length === 0 ? (
                <AppCard>
                  <AppText variant="bodySm" color="secondary">
                    Tidak ada kelas lagi hari ini.
                  </AppText>
                </AppCard>
              ) : (
                <AppCard padded={false}>
                  {todayClasses.map((item, index) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Buka detail jadwal ${subjectName(state, item.subjectId) ?? 'Kelas'}`}
                      onPress={() =>
                        router.push(`/classDetail?id=${encodeURIComponent(item.id)}`)
                      }
                      style={({ pressed }) => [
                        {
                          flexDirection: 'row',
                          gap: spacing[3],
                          padding: spacing[3],
                          borderTopWidth: index === 0 ? 0 : 1,
                          borderTopColor: colors.borderSubtle,
                          backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
                        },
                      ]}
                    >
                      <AppText variant="labelMd" color="secondary" style={{ width: 88 }}>
                        {item.startLocalTime}–{item.endLocalTime}
                      </AppText>
                      <View style={{ flex: 1, gap: 2 }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: spacing[2],
                            flexWrap: 'wrap',
                          }}
                        >
                          <AppText variant="bodyMd">
                            {subjectName(state, item.subjectId) ?? 'Kelas'}
                          </AppText>
                          {item.isDemo ? <StatusTag label="Contoh" /> : null}
                        </View>
                        <AppText variant="bodySm" color="muted">
                          {[item.room, item.instructorOverride].filter(Boolean).join(' • ') ||
                            'Ruangan belum diisi'}
                        </AppText>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                    </Pressable>
                  ))}
                </AppCard>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
