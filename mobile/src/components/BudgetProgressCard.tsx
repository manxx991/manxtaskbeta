import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { BudgetProgress, BudgetUsage } from '@manxtask/core/finance';
import { formatPercent, formatRupiah, monthLabel } from '@manxtask/core/format';
import { budgetStatus } from '@/features/finance/budgetState';
import { useTheme } from '@/theme';
import { useResponsiveLayout } from '@/theme/responsive';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { ProgressBar } from './ProgressBar';
import { StatusTag } from './StatusTag';

export interface BudgetProgressCardProps {
  period: string;
  usage: BudgetUsage | null;
  progress: BudgetProgress | null;
  /** Aksi opsional di bagian bawah kartu (mis. Atur/Edit anggaran). */
  action?: ReactNode;
}

function AmountRow({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'danger';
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
              gap: spacing[2],
            }
      }
    >
      <AppText variant="bodySm" color="secondary" style={compact ? undefined : { flexShrink: 1 }}>
        {label}
      </AppText>
      <AppText
        variant="labelMd"
        color={tone === 'danger' ? 'danger' : 'default'}
        style={compact ? undefined : { flexShrink: 0, textAlign: 'right' }}
      >
        {value}
      </AppText>
    </View>
  );
}

/**
 * Kartu anggaran reusable: batas, terpakai, sisa/kelebihan, persentase aktual, status teks,
 * dan bar yang dibatasi 100%. Overbudget tetap menampilkan persentase aktual dan nominal
 * kelebihan, bukan hanya warna.
 */
export function BudgetProgressCard({ period, usage, progress, action }: BudgetProgressCardProps) {
  const { spacing } = useTheme();
  const { compact } = useResponsiveLayout();
  const status = budgetStatus(usage);
  const periodLabel = monthLabel(period);

  return (
    <AppCard>
      <View style={{ gap: spacing[2] }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing[2],
            flexWrap: 'wrap',
          }}
        >
          <AppText variant="titleMd" style={{ flexShrink: 1 }}>
            Anggaran {periodLabel}
          </AppText>
          <StatusTag label={status.label} tone={status.tone} />
        </View>

        {usage && progress ? (
          <>
            <View
              style={
                compact
                  ? { gap: 2 }
                  : {
                      flexDirection: 'row',
                      alignItems: 'flex-end',
                      justifyContent: 'space-between',
                      gap: spacing[2],
                      flexWrap: 'wrap',
                    }
              }
            >
              <View style={{ gap: 2 }}>
                <AppText variant="labelSm" color="muted">
                  Terpakai
                </AppText>
                <AppText
                  variant="headlineLg"
                  color={usage.over ? 'danger' : 'default'}
                  accessibilityLabel={`Persentase pemakaian anggaran ${formatPercent(progress.percentActual)}`}
                >
                  {formatPercent(progress.percentActual)}
                </AppText>
              </View>
              <AppText variant="labelMd" color="secondary">
                dari {formatRupiah(usage.limit)}
              </AppText>
            </View>

            <ProgressBar
              value={progress.percentBar}
              label={`Pemakaian anggaran ${periodLabel}: ${formatPercent(progress.percentActual)}`}
              tone={usage.over ? 'danger' : 'primary'}
            />

            <View style={{ gap: spacing[1] }}>
              <AmountRow label="Batas anggaran" value={formatRupiah(usage.limit)} />
              <AmountRow label="Terpakai" value={formatRupiah(usage.used)} />
              {usage.over ? (
                <AmountRow
                  label="Kelebihan pengeluaran"
                  value={formatRupiah(progress.overAmount)}
                  tone="danger"
                />
              ) : (
                <AmountRow label="Sisa anggaran" value={formatRupiah(usage.remaining)} />
              )}
            </View>

            {usage.over ? (
              <AppText variant="labelMd" color="danger">
                Terlampaui {formatRupiah(progress.overAmount)} dari batas anggaran.
              </AppText>
            ) : usage.used === usage.limit && usage.limit > 0 ? (
              <AppText variant="bodySm" color="warning">
                Anggaran tepat terpakai pada {periodLabel}; sisa Rp0.
              </AppText>
            ) : usage.used === 0 ? (
              <AppText variant="bodySm" color="secondary">
                Belum ada pengeluaran pada {periodLabel}.
              </AppText>
            ) : (
              <AppText variant="bodySm" color="secondary">
                Sisa anggaran {formatRupiah(usage.remaining)} dengan {formatPercent(progress.percentActual)} terpakai.
              </AppText>
            )}
          </>
        ) : (
          <AppText variant="bodySm" color="secondary">
            Belum ada anggaran untuk {periodLabel}. Anggaran berfungsi sebagai peringatan, bukan
            larangan mencatat pengeluaran.
          </AppText>
        )}

        {action ? <View style={{ marginTop: spacing[1] }}>{action}</View> : null}
      </View>
    </AppCard>
  );
}
