import { findOwned } from '@manxtask/core/access';
import type { TaskInput } from '@manxtask/core/commands/taskCommands';
import { localDateKey, timeKey, isOverdue } from '@manxtask/core/format';
import { activeSubjects, activeTasks, sortTasks } from '@manxtask/core/study';
import type { AppState, Priority, Subject, Task } from '@manxtask/core/types';

export type TaskFilterValue = 'semua' | 'belum' | 'selesai';

export const TASK_FILTERS: Array<{ value: TaskFilterValue; label: string }> = [
  { value: 'semua', label: 'Semua' },
  { value: 'belum', label: 'Aktif' },
  { value: 'selesai', label: 'Selesai' },
];

export const TASK_PRIORITIES: Priority[] = ['rendah', 'sedang', 'tinggi'];

export const REMINDER_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'Nonaktif' },
  { value: 15, label: '15 menit' },
  { value: 30, label: '30 menit' },
  { value: 60, label: '60 menit' },
];

export type TaskSectionKey = 'terlambat' | 'mendatang' | 'selesai';

export interface TaskSection {
  key: TaskSectionKey;
  title: string;
  data: Task[];
}

export interface TaskListResult {
  sections: TaskSection[];
  totalMatched: number;
  hasAnyTasks: boolean;
  emptyReason: 'none' | 'no-tasks' | 'no-match';
}

export interface SubjectOption {
  id: string;
  name: string;
  archived: boolean;
}

export interface TaskFormDraft {
  title: string;
  subjectId: string;
  /** YYYY-MM-DD local date. */
  dueDate: string;
  /** HH:MM 24-hour local time. */
  dueTime: string;
  priority: Priority | string;
  notes: string;
  /** 0 means disabled. */
  reminderLeadMinutes: number;
}

export interface TaskFormErrors {
  title?: string;
  subject?: string;
  deadline?: string;
  priority?: string;
  reminder?: string;
}

export type TaskFormValidation =
  | { ok: true; input: TaskInput; dueAt: string; errors: TaskFormErrors }
  | { ok: false; errors: TaskFormErrors };

export function taskPriorityLabel(priority: Priority): string {
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

export function taskPriorityTone(priority: Priority): 'neutral' | 'primary' | 'warning' {
  if (priority === 'tinggi') return 'warning';
  if (priority === 'sedang') return 'primary';
  return 'neutral';
}

/**
 * Groups tasks using shared study rules: active tasks are sorted by shared `sortTasks`,
 * then split into overdue, upcoming, and completed sections. Filter "belum" = "Aktif".
 */
export function groupTasksForList(state: AppState, filter: TaskFilterValue): TaskListResult {
  const all = activeTasks(state);
  const filtered = sortTasks(all).filter((task) =>
    filter === 'semua' ? true : task.status === filter,
  );
  const overdue = filtered.filter(
    (task) => task.status === 'belum' && isOverdue(task.dueAt, task.status),
  );
  const upcoming = filtered.filter(
    (task) => task.status === 'belum' && !isOverdue(task.dueAt, task.status),
  );
  const completed = filtered.filter((task) => task.status === 'selesai');

  const sections: TaskSection[] = [];
  if (overdue.length > 0) sections.push({ key: 'terlambat', title: 'Terlambat', data: overdue });
  if (upcoming.length > 0) sections.push({ key: 'mendatang', title: 'Mendatang', data: upcoming });
  if (completed.length > 0) sections.push({ key: 'selesai', title: 'Selesai', data: completed });

  return {
    sections,
    totalMatched: filtered.length,
    hasAnyTasks: all.length > 0,
    emptyReason: all.length === 0 ? 'no-tasks' : filtered.length === 0 ? 'no-match' : 'none',
  };
}

/**
 * Subjects selectable on the task form. New tasks only see active (non-archived) subjects;
 * when editing, the task's current archived subject stays visible so old references are kept.
 */
export function taskSubjectOptions(state: AppState, editingTask?: Task | null): SubjectOption[] {
  const active: SubjectOption[] = activeSubjects(state).map((subject) => ({
    id: subject.id,
    name: subject.name,
    archived: false,
  }));
  const currentId = editingTask?.subjectId;
  if (!currentId || active.some((item) => item.id === currentId)) return active;

  const existing: Subject | undefined = state.subjects.find(
    (subject) => subject.id === currentId && !subject.deletedAt,
  );
  if (!existing) return active;
  return [{ id: existing.id, name: existing.name, archived: true }, ...active];
}

/** Parse local date (YYYY-MM-DD) + time (HH:MM) into a valid Date, rejecting impossible dates. */
export function parseLocalDueAt(dateKey: string, time: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day ||
    parsed.getHours() !== hour ||
    parsed.getMinutes() !== minute
  ) {
    return null;
  }
  return parsed;
}

export function draftFromTask(task: Task): TaskFormDraft {
  const due = new Date(task.dueAt);
  return {
    title: task.title,
    subjectId: task.subjectId ?? '',
    dueDate: localDateKey(due),
    dueTime: timeKey(due),
    priority: task.priority,
    notes: task.notes ?? '',
    reminderLeadMinutes: task.reminderLeadMinutes ?? 0,
  };
}

/**
 * Pure validation for the native task form. Business mutations/validations that already
 * exist in shared core (createTask/updateTask/toggleTaskDone/deleteTask) stay in core;
 * this only validates form-level input and owner-scoped subject selection.
 */
export function validateTaskDraft(
  draft: TaskFormDraft,
  options: { subjectOptions: SubjectOption[] },
): TaskFormValidation {
  const errors: TaskFormErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'Judul tugas perlu diisi';

  const due = parseLocalDueAt(draft.dueDate, draft.dueTime);
  if (!due) {
    if (!draft.dueDate.trim()) errors.deadline = 'Tanggal deadline perlu diisi';
    else if (!draft.dueTime.trim()) errors.deadline = 'Waktu deadline perlu diisi';
    else errors.deadline = 'Tanggal atau waktu deadline tidak valid';
  }

  if (!TASK_PRIORITIES.includes(draft.priority as Priority)) {
    errors.priority = 'Prioritas tidak valid';
  }

  if (
    draft.reminderLeadMinutes !== 0 &&
    !REMINDER_OPTIONS.some((option) => option.value === draft.reminderLeadMinutes)
  ) {
    errors.reminder = 'Pilihan pengingat tidak valid';
  }

  const subjectId = draft.subjectId.trim();
  if (subjectId && !options.subjectOptions.some((option) => option.id === subjectId)) {
    errors.subject = 'Pelajaran tidak tersedia untuk akun ini atau sudah diarsipkan';
  }

  if (!due || Object.keys(errors).length > 0) return { ok: false, errors };

  const dueAt = due.toISOString();
  return {
    ok: true,
    errors,
    dueAt,
    input: {
      title,
      subjectId: subjectId || undefined,
      dueAt,
      priority: draft.priority as Priority,
      notes: draft.notes.trim() || undefined,
      reminderLeadMinutes: draft.reminderLeadMinutes || undefined,
    },
  };
}

/** Detail lookup that enforces ownerUid; invalid id or other owner returns undefined. */
export function findTaskForDetail(
  state: AppState,
  id: string | undefined,
  uid: string | null,
): Task | undefined {
  if (!id || !uid) return undefined;
  return findOwned(state.tasks, id, uid);
}

/** Beranda selector kept next to task selectors so both screens share the same rules. */
export function homeUpcomingTasks(state: AppState, limit = 3): Task[] {
  return sortTasks(activeTasks(state))
    .filter((task) => task.status === 'belum')
    .slice(0, limit);
}
