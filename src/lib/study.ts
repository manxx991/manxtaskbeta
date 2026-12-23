import type { AppState, Subject, Task, WeeklyClass } from '../types';
import { alive } from './finance';

export function activeTasks(state: AppState): Task[] {
  return alive(state.tasks);
}

/** Pelajaran/kuliah aktif untuk formulir baru: arsip tetap terbaca di riwayat. */
export function activeSubjects(state: AppState): Subject[] {
  return alive(state.subjects).filter((s) => !s.archivedAt);
}

/** Belum selesai diurutkan tenggat terdekat, lalu selesai di akhir. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'belum' ? -1 : 1;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });
}

export function nextClass(state: AppState, from = new Date()): WeeklyClass | undefined {
  const weekday = from.getDay();
  const hhmm = `${`${from.getHours()}`.padStart(2, '0')}:${`${from.getMinutes()}`.padStart(2, '0')}`;
  const sorted = alive(state.classes).sort((a, b) => {
    const dayDiff = (a.weekday - weekday + 7) % 7 - ((b.weekday - weekday + 7) % 7);
    return dayDiff !== 0 ? dayDiff : a.startLocalTime.localeCompare(b.startLocalTime);
  });
  return sorted.find((c) => (c.weekday === weekday ? c.endLocalTime > hhmm : true));
}

export function classesForDay(state: AppState, weekday: number): WeeklyClass[] {
  return alive(state.classes)
    .filter((c) => c.weekday === weekday)
    .sort((a, b) => a.startLocalTime.localeCompare(b.startLocalTime));
}

export interface Collision {
  other: WeeklyClass;
  start: string;
  end: string;
}

/** Tabrakan waktu kelas pada hari yang sama. */
export function collisions(state: AppState, candidate: Pick<WeeklyClass, 'id' | 'weekday' | 'startLocalTime' | 'endLocalTime'>): Collision[] {
  const result: Collision[] = [];
  for (const other of classesForDay(state, candidate.weekday)) {
    if (other.id === candidate.id) continue;
    const start = other.startLocalTime > candidate.startLocalTime ? other.startLocalTime : candidate.startLocalTime;
    const end = other.endLocalTime < candidate.endLocalTime ? other.endLocalTime : candidate.endLocalTime;
    if (start < end) result.push({ other, start, end });
  }
  return result;
}
