import { useLocalSearchParams } from 'expo-router';
import { TaskForm } from '@/features/tasks/TaskForm';

export default function NewTaskScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : undefined;
  return <TaskForm taskId={id} />;
}
