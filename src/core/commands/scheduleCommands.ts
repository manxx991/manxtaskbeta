import type { AppState, Weekday } from '../types';
import { upsertById } from '../upsert';

export interface ClassInput {
  subjectId: string;
  weekday: Weekday;
  startLocalTime: string;
  endLocalTime: string;
  room?: string;
  instructorOverride?: string;
  reminderLeadMinutes?: number;
}

function clean(input: ClassInput) {
  return {
    subjectId: input.subjectId,
    weekday: input.weekday,
    startLocalTime: input.startLocalTime,
    endLocalTime: input.endLocalTime,
    room: input.room?.trim() || undefined,
    instructorOverride: input.instructorOverride?.trim() || undefined,
    reminderLeadMinutes: input.reminderLeadMinutes || undefined,
  };
}

export function createClass(state: AppState, ownerUid: string, draftId: string, input: ClassInput, nowIso: string): AppState {
  const existing = state.classes.find((item) => item.id === draftId);
  return {
    ...state,
    classes: upsertById(state.classes, {
      id: draftId,
      ownerUid,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      ...clean(input),
    }),
  };
}

export function updateClass(state: AppState, classId: string, input: ClassInput, nowIso: string): AppState {
  return {
    ...state,
    classes: state.classes.map((item) => (item.id === classId ? { ...item, ...clean(input), updatedAt: nowIso } : item)),
  };
}

export function deleteClass(state: AppState, classId: string, nowIso: string): AppState {
  return {
    ...state,
    classes: state.classes.map((item) => (item.id === classId ? { ...item, deletedAt: nowIso } : item)),
  };
}
