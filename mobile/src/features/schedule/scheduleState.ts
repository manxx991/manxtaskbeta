import { findOwned } from '@manxtask/core/access';
import type { ClassInput } from '@manxtask/core/commands/scheduleCommands';
import { dayNameShort, formatDateShort } from '@manxtask/core/format';
import { isScheduleReminderChoice } from '@manxtask/core/reminders';
import type { AppState, Weekday, WeeklyClass } from '@manxtask/core/types';
import type { SubjectOption } from '@/features/tasks/taskState';

export type ScheduleView = 'hari' | 'minggu';

/** Monday-first week, matching the web prototype agenda. */
export const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface ScheduleFormDraft {
  subjectId: string;
  weekday: Weekday | number;
  startLocalTime: string;
  endLocalTime: string;
  room: string;
  instructorOverride: string;
  reminderLeadMinutes: number;
}

export interface ScheduleFormErrors {
  subject?: string;
  weekday?: string;
  start?: string;
  end?: string;
  reminder?: string;
}

export type ScheduleFormValidation =
  | { ok: true; errors: ScheduleFormErrors; input: ClassInput }
  | { ok: false; errors: ScheduleFormErrors };

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

/** Local Monday of the week containing `date` (00:00 local). */
export function startOfWeek(date: Date): Date {
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (local.getDay() + 6) % 7;
  local.setDate(local.getDate() - offset);
  return local;
}

/** Seven local dates Monday..Sunday for the week containing `date`. */
export function weekDates(date: Date): Date[] {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function isSameLocalDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function weekRangeLabel(dates: Date[]): string {
  if (dates.length === 0) return '';
  return `${formatDateShort(dates[0].toISOString())} - ${formatDateShort(dates[dates.length - 1].toISOString())}`;
}

export function dateChipParts(date: Date): { day: string; date: string } {
  return { day: dayNameShort(date), date: String(date.getDate()) };
}

export function isValidLocalTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

export function draftFromClass(item: WeeklyClass): ScheduleFormDraft {
  return {
    subjectId: item.subjectId,
    weekday: item.weekday,
    startLocalTime: item.startLocalTime,
    endLocalTime: item.endLocalTime,
    room: item.room ?? '',
    instructorOverride: item.instructorOverride ?? '',
    reminderLeadMinutes: item.reminderLeadMinutes ?? 0,
  };
}

export function validateScheduleDraft(
  draft: ScheduleFormDraft,
  options: { subjectOptions: SubjectOption[]; legacyReminderValue?: number | null },
): ScheduleFormValidation {
  const errors: ScheduleFormErrors = {};
  const subjectId = draft.subjectId.trim();
  if (!subjectId) {
    errors.subject = 'Mata pelajaran/kuliah perlu dipilih';
  } else if (!options.subjectOptions.some((option) => option.id === subjectId)) {
    errors.subject = 'Pelajaran tidak tersedia untuk akun ini atau sudah diarsipkan';
  }

  const weekday = Number(draft.weekday);
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    errors.weekday = 'Hari tidak valid';
  }

  if (!isValidLocalTime(draft.startLocalTime)) {
    errors.start = 'Waktu mulai tidak valid';
  }
  if (!isValidLocalTime(draft.endLocalTime)) {
    errors.end = 'Waktu selesai tidak valid';
  }
  if (
    !errors.start &&
    !errors.end &&
    draft.endLocalTime <= draft.startLocalTime
  ) {
    errors.end = 'Waktu selesai harus setelah waktu mulai';
  }

  if (!isScheduleReminderChoice(draft.reminderLeadMinutes, options.legacyReminderValue)) {
    errors.reminder = 'Pilihan pengingat tidak valid';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors,
    input: {
      subjectId,
      weekday: weekday as Weekday,
      startLocalTime: draft.startLocalTime,
      endLocalTime: draft.endLocalTime,
      room: draft.room.trim() || undefined,
      instructorOverride: draft.instructorOverride.trim() || undefined,
      reminderLeadMinutes: draft.reminderLeadMinutes || undefined,
    },
  };
}

/** Owner-scoped lookup; invalid id, deleted class, or another owner returns undefined. */
export function findClassForDetail(
  state: AppState,
  id: string | undefined,
  uid: string | null,
): WeeklyClass | undefined {
  if (!id || !uid) return undefined;
  return findOwned(state.classes, id, uid);
}
