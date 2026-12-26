import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { MonthlySummary } from '@manxtask/core/finance';
import {
  formatNet,
  formatRupiah,
  formatSigned,
  monthLabel,
} from '@manxtask/core/format';
import { useTheme } from '@/theme';
import { useResponsiveLayout } from '@/theme/responsive';
import { AppCard } from './AppCard';
import { AppText } from './AppText';

export interface MonthlyReportSummaryProps {
  period: string;
  summary: MonthlySummary;
  action?: ReactNode;
}

function SummaryRow({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'danger';
}) {
  const { spacing } = useTheme();
  const { compact } = useResponsiveLayout();
  return (
    <View
      style={
        compact
          ? { gap: 2 }
          : {
              flexDirection: 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: spacing[3],
            }
      }
    >
      <AppText variant="bodySm" color="secondary" style={compact ? undefined : { flexShrink: 1 }}>
        {label}
      </AppText>
      <AppText
        variant="titleMd"
        color={tone}
        numberOfLines={compact ? 1 : undefined}
        adjustsFontSizeToFit={compact}
        minimumFontScale={compact ? 0.85 : undefined}
        style={compact ? undefined : { flexShrink: 0, textAlign: 'right' }}
      >
        {value}
      </AppText>
    </View>
  );
}

/**
 * Ringkasan laporan periode: pemasukan, pengeluaran, dan selisih bersih (net cash flow).
 * Sengaja tidak menampilkan saldo saat ini sebagai saldo akhir historis karena shared core
 * belum memiliki perhitungan saldo historis per periode.
 */
export function MonthlyReportSummary({ period, summary, action }: MonthlyReportSummaryProps) {
  const { colors, spacing } = useTheme();
  const periodLabel = monthLabel(period);
  return (
    <AppCard>
      <View style={{ gap: spacing[3] }}>
        <View style={{ gap: spacing[1] }}>
          <AppText variant="titleMd">Laporan {periodLabel}</AppText>
          <AppText variant="bodySm" color="secondary">
            Hanya transaksi pemasukan dan pengeluaran periode ini. Transfer internal dan saldo
            awal tidak dihitung.
          </AppText>
        </View>

        <View style={{ gap: spacing[2] }}>
          <SummaryRow
            label="Pemasukan periode"
            value={formatSigned(summary.income, 'income')}
            tone="success"
          />
          <SummaryRow
            label="Pengeluaran periode"
            value={formatSigned(summary.expense, 'expense')}
          />
        </View>

        <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />

        <SummaryRow
          label="Selisih bersih (net cash flow)"
          value={formatNet(summary.net)}
          tone={summary.net < 0 ? 'danger' : 'default'}
        />

        <AppText variant="bodySm" color="muted">
          Selisih bersih = pemasukan periode - pengeluaran periode ({formatRupiah(summary.income)}{' '}
          - {formatRupiah(summary.expense)}). Angka ini bukan saldo saat ini dan bukan saldo
          historis akhir bulan.
        </AppText>

        {summary.transactionCount === 0 ? (
          <AppText variant="bodySm" color="secondary">
            Belum ada transaksi pemasukan atau pengeluaran pada {periodLabel}.
          </AppText>
        ) : (
          <AppText variant="labelSm" color="muted">
            {summary.transactionCount} transaksi periode ini.
          </AppText>
        )}

        {action ? <View>{action}</View> : null}
      </View>
    </AppCard>
  );
}
