import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { categoryName, walletLabel } from '@manxtask/core/finance';
import {
  formatDateShort,
  formatRupiah,
  formatSigned,
  formatTime,
} from '@manxtask/core/format';
import type { AppState } from '@manxtask/core/types';
import type { FinanceHistoryItem } from '@/features/finance/financeState';
import { useTheme } from '@/theme';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { StatusTag } from './StatusTag';
import { TransactionTypeTag } from './TransactionTypeTag';

export interface TransactionRowProps {
  state: AppState;
  item: FinanceHistoryItem;
  onPress?: () => void;
}

/**
 * One history row for either a transaction or an internal transfer.
 * Transfers are explicitly labelled "Transfer" and show from -> to wallets,
 * never as a regular expense.
 */
export function TransactionRow({ state, item, onPress }: TransactionRowProps) {
  const { colors, spacing, componentSize } = useTheme();

  const transaction = item.kind === 'transaction' ? item.transaction : undefined;
  const transfer = item.kind === 'transfer' ? item.transfer : undefined;

  const title = transaction
    ? transaction.note || categoryName(state, transaction.categoryId)
    : 'Transfer internal';
  const meta = transaction
    ? `${formatDateShort(transaction.occurredAt)} • ${formatTime(new Date(transaction.occurredAt))} • ${walletLabel[transaction.paymentType]}`
    : `${formatDateShort(item.occurredAt)} • ${formatTime(new Date(item.occurredAt))} • ${walletLabel[transfer!.fromWallet]} → ${walletLabel[transfer!.toWallet]}`;

  const amountText = transaction
    ? formatSigned(transaction.amountMinor, transaction.type)
    : formatRupiah(transfer!.amountMinor);

  const iconName = transaction
    ? transaction.type === 'income'
      ? 'arrow-down-outline'
      : 'arrow-up-outline'
    : 'swap-horizontal-outline';
  const iconColor = transaction?.type === 'income' ? colors.success : colors.primary;
  const iconBackground =
    transaction?.type === 'income' ? colors.successContainer : colors.primaryContainer;

  const isDemo = transaction?.isDemo === true || transfer?.isDemo === true;

  const content = (
    <View
      style={{
        minHeight: componentSize.touchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        padding: spacing[3],
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: iconBackground,
          flexShrink: 0,
        }}
      >
        <Ionicons name={iconName} size={20} color={iconColor} />
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <AppText variant="labelLg">{title}</AppText>
        <AppText variant="bodySm" color="secondary">
          {meta}
        </AppText>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
            flexWrap: 'wrap',
          }}
        >
          <TransactionTypeTag kind={item.kind === 'transfer' ? 'transfer' : transaction!.type} />
          {transaction ? (
            <AppText variant="labelSm" color="muted">
              {categoryName(state, transaction.categoryId)}
            </AppText>
          ) : null}
          {isDemo ? <StatusTag label="Contoh" /> : null}
        </View>
      </View>
      <AppText
        variant="labelLg"
        style={{ color: transaction?.type === 'income' ? colors.success : colors.text }}
      >
        {amountText}
      </AppText>
    </View>
  );

  return (
    <AppCard
      padded={false}
      onPress={onPress}
      accessibilityLabel={`${title}, ${amountText}, ${meta}`}
    >
      {content}
    </AppCard>
  );
}
