import type { ReactNode } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  AppCard,
  AppText,
  ErrorState,
  ScreenContainer,
  StatusTag,
  TransactionTypeTag,
} from '@/components';
import { findFinanceDetail } from '@/features/finance/financeState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import { categoryName, walletLabel } from '@manxtask/core/finance';
import {
  formatDateShort,
  formatRupiah,
  formatSigned,
  formatTime,
} from '@manxtask/core/format';

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing[3],
      }}
    >
      <AppText variant="bodySm" color="muted" style={{ flexShrink: 0 }}>
        {label}
      </AppText>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

export default function TransactionDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const { state, uid } = useNativeStore();
  const { spacing } = useTheme();
  const detail = findFinanceDetail(state, id, uid);

  if (!detail) {
    return (
      <ScreenContainer title="Detail transaksi" onBack={() => router.back()}>
        <ErrorState
          title="Transaksi tidak ditemukan"
          message="Transaksi ini sudah dihapus, tidak valid, atau bukan milik akun aktif."
          actionLabel="Kembali ke Keuangan"
          onAction={() => router.replace('/money')}
        />
      </ScreenContainer>
    );
  }

  if (detail.kind === 'transaction') {
    const transaction = detail.transaction;
    const category = state.categories.find(
      (row) => row.id === transaction.categoryId && !row.deletedAt,
    );
    const categoryDisplay = category?.name ?? categoryName(state, transaction.categoryId);
    const categoryArchived = Boolean(category?.archivedAt);
    const typeLabel = transaction.type === 'income' ? 'Pemasukan' : 'Pengeluaran';

    return (
      <ScreenContainer title="Detail transaksi" onBack={() => router.back()}>
        <AppCard>
          <View style={{ gap: spacing[2] }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing[2],
                flexWrap: 'wrap',
              }}
            >
              <TransactionTypeTag kind={transaction.type} />
              {transaction.isDemo ? <StatusTag label="Contoh" /> : null}
              {categoryArchived ? <StatusTag label="Kategori diarsipkan" tone="warning" /> : null}
            </View>
            <AppText variant="displayLg" color={transaction.type === 'income' ? 'success' : 'default'}>
              {formatSigned(transaction.amountMinor, transaction.type)}
            </AppText>
            <AppText variant="bodyMd" color="secondary">
              {categoryDisplay}
            </AppText>
          </View>
        </AppCard>

        <AppCard>
          <View style={{ gap: spacing[3] }}>
            <DetailRow label="Jenis">
              <AppText variant="bodyMd">{typeLabel}</AppText>
            </DetailRow>
            <DetailRow label="Nominal">
              <AppText variant="bodyMd">{formatRupiah(transaction.amountMinor)}</AppText>
            </DetailRow>
            <DetailRow label="Kategori">
              <AppText variant="bodyMd">
                {categoryDisplay}
                {categoryArchived ? ' (diarsipkan)' : ''}
              </AppText>
            </DetailRow>
            <DetailRow label="Tanggal">
              <AppText variant="bodyMd">
                {formatDateShort(transaction.occurredAt)} • {formatTime(new Date(transaction.occurredAt))}
              </AppText>
            </DetailRow>
            <DetailRow label="Dompet">
              <AppText variant="bodyMd">{walletLabel[transaction.paymentType]}</AppText>
            </DetailRow>
            <DetailRow label="Catatan">
              <AppText variant="bodyMd">{transaction.note || 'Tidak ada catatan'}</AppText>
            </DetailRow>
          </View>
        </AppCard>

        <AppText variant="bodySm" color="muted">
          Detail hanya-baca. Edit dan hapus transaksi tersedia pada M4B.
        </AppText>
      </ScreenContainer>
    );
  }

  const transfer = detail.transfer;
  return (
    <ScreenContainer title="Detail transaksi" onBack={() => router.back()}>
      <AppCard>
        <View style={{ gap: spacing[2] }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing[2],
              flexWrap: 'wrap',
            }}
          >
            <TransactionTypeTag kind="transfer" />
            {transfer.isDemo ? <StatusTag label="Contoh" /> : null}
          </View>
          <AppText variant="displayLg">{formatRupiah(transfer.amountMinor)}</AppText>
          <AppText variant="bodyMd" color="secondary">
            {walletLabel[transfer.fromWallet]} → {walletLabel[transfer.toWallet]}
          </AppText>
        </View>
      </AppCard>

      <AppCard>
        <View style={{ gap: spacing[3] }}>
          <DetailRow label="Jenis">
            <AppText variant="bodyMd">Transfer internal</AppText>
          </DetailRow>
          <DetailRow label="Nominal">
            <AppText variant="bodyMd">{formatRupiah(transfer.amountMinor)}</AppText>
          </DetailRow>
          <DetailRow label="Dari dompet">
            <AppText variant="bodyMd">{walletLabel[transfer.fromWallet]}</AppText>
          </DetailRow>
          <DetailRow label="Ke dompet">
            <AppText variant="bodyMd">{walletLabel[transfer.toWallet]}</AppText>
          </DetailRow>
          <DetailRow label="Tanggal">
            <AppText variant="bodyMd">
              {formatDateShort(transfer.occurredAt)} • {formatTime(new Date(transfer.occurredAt))}
            </AppText>
          </DetailRow>
          <DetailRow label="Catatan">
            <AppText variant="bodyMd">{transfer.note || 'Tidak ada catatan'}</AppText>
          </DetailRow>
        </View>
      </AppCard>

      <AppCard>
        <AppText variant="bodySm" color="secondary">
          Transfer internal tidak mengubah total saldo dan tidak dihitung sebagai pemasukan atau
          pengeluaran.
        </AppText>
      </AppCard>

      <AppText variant="bodySm" color="muted">
        Detail hanya-baca. Edit dan hapus transaksi tersedia pada M4B.
      </AppText>
    </ScreenContainer>
  );
}
