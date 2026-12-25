import { useLocalSearchParams } from 'expo-router';
import { BudgetForm } from '@/features/finance/BudgetForm';

export default function BudgetFormRoute() {
  const params = useLocalSearchParams<{ period?: string }>();
  const period =
    typeof params.period === 'string' && params.period.length > 0 ? params.period : undefined;
  return <BudgetForm initialPeriod={period} />;
}
