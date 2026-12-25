import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  AppButton,
  AppCard,
  AppText,
  BudgetProgressCard,
  CategoryBreakdownChart,
  MonthSelector,
  ScreenContainer,
} from '@/components';
import { useNativeStore, useNow } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import {
  budgetProgress,
  budgetUsage,
  expenseCategoryBreakdown,
  monthlySummary,
} from '@manxtask/core/finance';
import { isValidMonthKey, monthKey, monthLabel } from '@manxtask/core/format';

export default function BudgetScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ period?: string }>();
  const now = useNow(60_000);
  const { state, uid } = useNativeStore();
  const { spacing } = useTheme();

  const currentMonth = monthKey(now);
  const initialPeriod =
    typeof params.period === 'string' && isValidMonthKey(params.period)
      ? params.period
      : currentMonth;
  const [period, setPeriod] = useState(initialPeriod);

  const usage = budgetUsage(state, period, uid);
  const progress = budgetProgress(usage);
  const summary = monthlySummary(state, period, uid);
  const breakdown = expenseCategoryBreakdown(state, period, uid);
  const periodLabel = monthLabel(period);

  return (
    <ScreenContainer title="Anggaran" onBack={() => router.back()}>
      <AppCard>
        <MonthSelector
          value={period}
          onChange={setPeriod}
          currentValue={currentMonth}
          label="Periode anggaran"
        />
      </AppCard>

      <BudgetProgressCard period={period} usage={usage} progress={progress} />

      {usage ? (
        <AppButton
          label="Edit anggaran"
          variant="primary"
          fullWidth
          onPress={() => router.push(`/budgetForm?period=${encodeURIComponent(period)}`)}
        />
      ) : (
        <AppButton
          label="Atur anggaran"
          variant="primary"
          fullWidth
          onPress={() => router.push(`/budgetForm?period=${encodeURIComponent(period)}`)}
        />
      )}

      <AppCard>
        <AppText variant="labelMd">Cara kerja anggaran</AppText>
        <AppText variant="bodySm" color="secondary" style={{ marginTop: spacing[1] }}>
          Satu anggaran total per bulan. Penggunaan anggaran hanya berasal dari pengeluaran
          periode ini; transfer internal dan saldo awal dikecualikan. Anggaran berfungsi sebagai
          peringatan, bukan larangan mencatat pengeluaran (PRD BUD-02, BUD-03, BUD-04, BUD-05).
        </AppText>
        <AppText variant="bodySm" color="secondary" style={{ marginTop: spacing[1] }}>
          Penghapusan atau penonaktifan anggaran belum didukung oleh domain command. Batas
          anggaran dapat diubah kapan saja untuk periode {periodLabel} atau bulan lain.
        </AppText>
      </AppCard>

      <CategoryBreakdownChart
        period={period}
        items={breakdown}
        totalExpense={summary.expense}
      />
    </ScreenContainer>
  );
}
