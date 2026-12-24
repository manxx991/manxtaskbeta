import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppText,
  EmptyState,
  FinanceSummaryCard,
  MonthSelector,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
  StatusTag,
  TransactionRow,
  WalletBalanceCard,
} from '@/components';
import { buildHistoryItems } from '@/features/finance/financeState';
import { useNativeStore, useNow } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import {
  balanceOf,
  budgetUsage,
  sumByType,
  transactionsOfMonth,
  walletBalances,
} from '@manxtask/core/finance';
import {
  formatDateShort,
  formatRupiah,
  formatSigned,
  monthKey,
  monthLabel,
} from '@manxtask/core/format';
import { walletSetupFor } from '@manxtask/core/migrate';

export default function MoneyScreen() {
  const router = useRouter();
  const now = useNow(60_000);
  const { state, uid } = useNativeStore();
  const { spacing } = useTheme();

  const currentMonth = monthKey(now);
  const [period, setPeriod] = useState(currentMonth);

  const wallets = walletBalances(state, uid);
  const totalBalance = balanceOf(state, uid);
  const periodTransactions = transactionsOfMonth(state, period);
  const income = sumByType(periodTransactions, 'income');
  const expense = sumByType(periodTransactions, 'expense');
  const usage = budgetUsage(state, period);
  const setup = walletSetupFor(state, uid);
  const setupExists =
    setup.openingCash !== 0 ||
    setup.openingCashless !== 0 ||
    Boolean(setup.startDate) ||
    Boolean(setup.isDemo);

  const history = useMemo(() => buildHistoryItems(state, uid), [state, uid]);
  const recent = history.slice(0, 3);

  return (
    <ScreenContainer title="Keuangan">
      <AppText variant="labelSm" color="muted">
        Semua nominal dalam Rupiah (IDR).
      </AppText>

      <AppCard>
        <View style={{ gap: spacing[1] }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing[2],
            }}
          >
            <AppText variant="labelMd" color="secondary">
              Total saldo saat ini
            </AppText>
            {setup.isDemo ? <StatusTag label="Contoh" /> : null}
          </View>
          <AppText variant="headlineLg">{formatRupiah(totalBalance)}</AppText>
          <AppText variant="bodySm" color="muted">
            Saldo saat ini = Cash + Cashless. Bukan saldo historis periode yang dipilih.
          </AppText>
        </View>
      </AppCard>

      <View style={{ gap: spacing[2] }}>
        <AppText variant="labelMd" color="secondary">
          Saldo dompet
        </AppText>
        <View style={{ flexDirection: 'row', gap: spacing[3] }}>
          <WalletBalanceCard label="Cash" amountMinor={wallets.cash} iconName="cash-outline" />
          <WalletBalanceCard
            label="Cashless"
            amountMinor={wallets.cashless}
            iconName="card-outline"
          />
        </View>
      </View>

      <View style={{ gap: spacing[3] }}>
        <SectionHeader title="Ringkasan bulanan" />

        <AppCard>
          <MonthSelector
            value={period}
            onChange={setPeriod}
            currentValue={currentMonth}
            label="Periode"
          />
        </AppCard>

        <FinanceSummaryCard
          label={`Pemasukan ${monthLabel(period)}`}
          value={formatSigned(income, 'income')}
          tone="income"
          iconName="arrow-down-outline"
        />

        <FinanceSummaryCard
          label={`Pengeluaran ${monthLabel(period)}`}
          value={formatSigned(expense, 'expense')}
          tone="expense"
          iconName="arrow-up-outline"
        />

        <AppText variant="bodySm" color="muted">
          Pemasukan dan pengeluaran di atas hanya untuk periode {monthLabel(period)}. Transfer
          internal tidak dihitung sebagai pemasukan atau pengeluaran.
        </AppText>
      </View>

      {usage ? (
        <AppCard>
          <View style={{ gap: spacing[2] }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing[2],
              }}
            >
              <AppText variant="titleMd" style={{ flex: 1 }}>
                Anggaran {monthLabel(period)}
              </AppText>
              <AppText variant="labelMd" color={usage.over ? 'danger' : 'primary'}>
                {usage.percent}%
              </AppText>
            </View>
            <ProgressBar
              value={usage.percent}
              label={`Pemakaian anggaran ${monthLabel(period)}`}
              tone={usage.over ? 'danger' : 'primary'}
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing[2],
                flexWrap: 'wrap',
              }}
            >
              <AppText variant="bodySm" color="secondary">
                Terpakai {formatRupiah(usage.used)} dari {formatRupiah(usage.limit)}
              </AppText>
              <AppText variant="labelSm" color={usage.over ? 'danger' : 'default'}>
                {usage.over
                  ? `Terlampaui ${formatRupiah(usage.used - usage.limit)}`
                  : `Sisa ${formatRupiah(usage.remaining)}`}
              </AppText>
            </View>
          </View>
        </AppCard>
      ) : (
        <AppCard>
          <AppText variant="bodySm" color="secondary">
            Belum ada anggaran untuk {monthLabel(period)}. Pengaturan anggaran tersedia pada M4C.
          </AppText>
        </AppCard>
      )}

      <AppCard>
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
              Saldo awal
            </AppText>
            <StatusTag
              label={setupExists ? 'Sudah diatur' : 'Belum diatur'}
              tone={setupExists ? 'success' : 'neutral'}
            />
          </View>
          <AppText variant="bodySm" color="secondary">
            {setupExists
              ? `Saldo awal Cash ${formatRupiah(setup.openingCash)} • Cashless ${formatRupiah(setup.openingCashless)}${setup.startDate ? ` • mulai ${formatDateShort(`${setup.startDate}T00:00:00`)}` : ''}`
              : 'Belum ada saldo awal pada akun ini. Saldo awal bukan pemasukan bulanan.'}
          </AppText>
          <AppButton
            label="Atur saldo awal"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/opening')}
          />
        </View>
      </AppCard>

      <View style={{ gap: spacing[2] }}>
        <AppButton
          label="Catat transaksi"
          variant="primary"
          fullWidth
          onPress={() => router.push('/new/transaction')}
        />
        <AppButton
          label="Transfer antar-dompet"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/transfer')}
        />
        <AppButton
          label="Kelola kategori"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/categories')}
        />
      </View>

      <View style={{ gap: spacing[3] }}>
        <SectionHeader
          title="Transaksi terbaru"
          actionLabel="Lihat semua"
          actionAccessibilityLabel="Lihat semua transaksi"
          onAction={() => router.push('/transactions')}
        />
        {recent.length === 0 ? (
          <AppCard>
            <EmptyState
              title="Belum ada transaksi"
              message="Riwayat pemasukan, pengeluaran, dan transfer akan tampil di sini."
            />
            <AppButton
              label="Catat transaksi"
              variant="primary"
              fullWidth
              onPress={() => router.push('/new/transaction')}
            />
          </AppCard>
        ) : (
          <View style={{ gap: spacing[2] }}>
            {recent.map((item) => (
              <TransactionRow
                key={item.id}
                state={state}
                item={item}
                onPress={() =>
                  router.push(`/transactionDetail?id=${encodeURIComponent(item.id)}`)
                }
              />
            ))}
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}
