import { useLocalSearchParams } from 'expo-router';
import { ScheduleForm } from '@/features/schedule/ScheduleForm';

export default function NewClassScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : undefined;
  return <ScheduleForm classId={id} />;
}
