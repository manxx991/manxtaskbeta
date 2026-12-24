import { StatusTag } from './StatusTag';

export type TransactionTagKind = 'income' | 'expense' | 'transfer';

export function TransactionTypeTag({ kind }: { kind: TransactionTagKind }) {
  if (kind === 'income') return <StatusTag label="Pemasukan" tone="success" />;
  if (kind === 'expense') return <StatusTag label="Pengeluaran" />;
  return <StatusTag label="Transfer" tone="primary" />;
}
