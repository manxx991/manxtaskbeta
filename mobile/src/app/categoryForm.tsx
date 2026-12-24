import { useLocalSearchParams } from 'expo-router';
import { CategoryForm } from '@/features/categories/CategoryForm';

export default function CategoryFormRoute() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : undefined;
  return <CategoryForm categoryId={id} />;
}
