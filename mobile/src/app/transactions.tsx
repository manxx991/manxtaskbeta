import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, SectionList, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppText,
  ChoiceChip,
  EmptyState,
  MonthSelector,
  ScreenContainer,
  TransactionRow,
} from '@/components';
import {
  HISTORY_TYPE_FILTERS,
  buildHistoryItems,
  filterHistoryItems,
  groupHistoryByDate,
  type HistoryTypeFilter,
} from '@/features/finance/financeState';
import { useNativeStore, useNow } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { monthKey, monthLabel } from '@manxtask/core/format';

export default function TransactionsScreen() {
  const router = useRouter();
  const now = useNow(60_000);
  const { state, uid } = useNativeStore();
  const { spacing } = useTheme();

  const currentMonth = monthKey(now);
  const [period, setPeriod] = useState(currentMonth);
  const [filter, setFilter] = useState<HistoryTypeFilter>('semua');

  const allItems = useMemo(() => buildHistoryItems(state, uid), [state, uid]);
  const periodItems = useMemo(
    () => filterHistoryItems(allItems, 'semua', period),
    [allItems, period],
  );
  const filtered = useMemo(
    () => filterHistoryItems(allItems, filter, period),
    [allItems, filter, period],
  );
  const sections = useMemo(() => groupHistoryByDate(filtered), [filtered]);
  const filterLabel =
    HISTORY_TYPE_FILTERS.find((item) => item.value === filter)?.label ?? filter;

  return (
    <ScreenContainer
      title="Semua transaksi"
      onBack={() => router.back()}
      scroll={false}
      contentStyle={{ paddingBottom: 0 }}
    >
      <View style={{ flex: 1, gap: spacing[3] }}>
        <AppCard>
          <MonthSelector
            value={period}
            onChange={setPeriod}
            currentValue={currentMonth}
            label="Periode"
          />
        </AppCard>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Filter jenis transaksi"
          contentContainerStyle={{ gap: spacing[2] }}
        >
          {HISTORY_TYPE_FILTERS.map((item) => (
            <ChoiceChip
              key={item.value}
              label={item.label}
              selected={filter === item.value}
              onPress={() => setFilter(item.value)}
            />
          ))}
        </ScrollView>

        {filtered.length === 0 ? (
          <AppCard>
            <EmptyState
              title={
                periodItems.length === 0
                  ? `Belum ada transaksi pada ${monthLabel(period)}`
                  : 'Tidak ada transaksi yang sesuai'
              }
              message={
                periodItems.length === 0
                  ? 'Pemasukan, pengeluaran, dan transfer internal akan tampil di sini.'
                  : `Tidak ada transaksi berjenis ${filterLabel} pada ${monthLabel(period)}.`
              }
            />
            {periodItems.length > 0 && filter !== 'semua' ? (
              <AppButton
                label="Atur ulang filter"
                variant="secondary"
                fullWidth
                onPress={() => setFilter('semua')}
              />
            ) : null}
          </AppCard>
        ) : (
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: spacing[12] }}
            ItemSeparatorComponent={() => <View style={{ height: spacing[2] }} />}
            renderSectionHeader={({ section }) => (
              <View style={{ paddingTop: spacing[3], paddingBottom: spacing[2] }}>
                <AppText variant="labelMd" color="muted" accessibilityRole="header">
                  {section.title}
                </AppText>
              </View>
            )}
            renderItem={({ item }) => (
              <TransactionRow
                state={state}
                item={item}
                onPress={() =>
                  router.push(`/transactionDetail?id=${encodeURIComponent(item.id)}`)
                }
              />
            )}
          />
        )}

        <AppText variant="bodySm" color="muted">
          Transfer internal tampil terpisah dan tidak dihitung sebagai pemasukan atau pengeluaran.
        </AppText>
      </View>
    </ScreenContainer>
  );
}
