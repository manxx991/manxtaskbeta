import type { AppState, Priority } from '../types';
import { upsertById } from '../upsert';

export interface TaskInput {
  title: string;
  subjectId?: string;
  dueAt: string;
  priority: Priority;
  notes?: string;
  reminderLeadMinutes?: number;
}

function clean(input: TaskInput) {
  return {
    title: input.title.trim(),
    subjectId: input.subjectId || undefined,
    dueAt: input.dueAt,
    priority: input.priority,
    notes: input.notes?.trim() || undefined,
    reminderLeadMinutes: input.reminderLeadMinutes || undefined,
  };
}

export function createTask(state: AppState, ownerUid: string, draftId: string, input: TaskInput, nowIso: string): AppState {
  const existing = state.tasks.find((task) => task.id === draftId);
  return {
    ...state,
    tasks: upsertById(state.tasks, {
      id: draftId,
      ownerUid,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      ...clean(input),
      status: 'belum',
    }),
  };
}

export function updateTask(state: AppState, taskId: string, input: TaskInput, nowIso: string): AppState {
  return {
    ...state,
    tasks: state.tasks.map((task) => (task.id === taskId ? { ...task, ...clean(input), updatedAt: nowIso } : task)),
  };
}

export function toggleTaskDone(state: AppState, taskId: string, nowIso: string): AppState {
  return {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            status: task.status === 'selesai' ? 'belum' : 'selesai',
            completedAt: task.status === 'selesai' ? undefined : nowIso,
            updatedAt: nowIso,
          }
        : task,
    ),
  };
}

export function deleteTask(state: AppState, taskId: string, nowIso: string): AppState {
  return {
    ...state,
    tasks: state.tasks.map((task) => (task.id === taskId ? { ...task, deletedAt: nowIso } : task)),
  };
}
