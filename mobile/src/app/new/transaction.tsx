import { useLocalSearchParams } from 'expo-router';
import { TransactionForm } from '@/features/finance/TransactionForm';
import type { TransactionType } from '@manxtask/core/types';

export default function NewTransactionScreen() {
  const params = useLocalSearchParams<{ id?: string; type?: string }>();
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : undefined;
  const initialType: TransactionType | undefined =
    params.type === 'income' ? 'income' : params.type === 'expense' ? 'expense' : undefined;
  return <TransactionForm transactionId={id} initialType={initialType} />;
}
