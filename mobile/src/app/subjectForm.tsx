import { useLocalSearchParams } from 'expo-router';
import { SubjectForm } from '@/features/subjects/SubjectForm';

export default function SubjectFormRoute() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : undefined;
  return <SubjectForm subjectId={id} />;
}
