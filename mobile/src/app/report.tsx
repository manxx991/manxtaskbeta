import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  AppButton,
  AppCard,
  AppText,
  BudgetProgressCard,
  CategoryBreakdownChart,
  FinancialTrendChart,
  MonthSelector,
  MonthlyReportSummary,
  ScreenContainer,
} from '@/components';
import { useNativeStore, useNow } from '@/store/NativeStoreProvider';
import { monthlyReportData } from '@manxtask/core/finance';
import { isValidMonthKey, monthKey, monthLabel } from '@manxtask/core/format';

export default function ReportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ period?: string }>();
  const now = useNow(60_000);
  const { state, uid } = useNativeStore();

  const currentMonth = monthKey(now);
  const initialPeriod =
    typeof params.period === 'string' && isValidMonthKey(params.period)
      ? params.period
      : currentMonth;
  const [period, setPeriod] = useState(initialPeriod);

  const report = monthlyReportData(state, period, uid);
  const periodLabel = monthLabel(period);

  return (
    <ScreenContainer title="Laporan bulanan" onBack={() => router.back()}>
      <AppText variant="bodySm" color="muted">
        Periode laporan: {periodLabel}. Pergantian periode tidak mengubah saldo saat ini.
      </AppText>

      <AppCard>
        <MonthSelector
          value={period}
          onChange={setPeriod}
          currentValue={currentMonth}
          label="Periode laporan"
        />
      </AppCard>

      <MonthlyReportSummary
        period={period}
        summary={report.summary}
        action={
          report.isEmpty ? (
            <AppButton
              label="Catat transaksi"
              variant="primary"
              fullWidth
              onPress={() => router.push('/new/transaction')}
            />
          ) : undefined
        }
      />

      {__DEV__ && report.isEmpty ? (
        <AppText variant="labelSm" color="muted">
          Mode development: fixture grafik M4C mengisi bulan kalender sebelumnya. Pilih bulan
          tersebut pada pemilih periode di atas bila baru memuat fixture.
        </AppText>
      ) : null}

      <BudgetProgressCard
        period={period}
        usage={report.budget}
        progress={report.progress}
        action={
          report.budget ? (
            <AppButton
              label="Kelola anggaran"
              variant="secondary"
              fullWidth
              onPress={() => router.push(`/budget?period=${encodeURIComponent(period)}`)}
            />
          ) : (
            <AppButton
              label="Atur anggaran"
              variant="primary"
              fullWidth
              onPress={() => router.push(`/budgetForm?period=${encodeURIComponent(period)}`)}
            />
          )
        }
      />

      <FinancialTrendChart period={period} buckets={report.weeklyTrend} />

      <CategoryBreakdownChart
        period={period}
        items={report.categoryBreakdown}
        totalExpense={report.summary.expense}
      />
    </ScreenContainer>
  );
}
