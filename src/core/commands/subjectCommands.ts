import type { AppState } from '../types';
import { upsertById } from '../upsert';

export interface SubjectInput {
  name: string;
  instructorName?: string;
}

export function createSubject(state: AppState, ownerUid: string, draftId: string, input: SubjectInput, nowIso: string): AppState {
  const existing = state.subjects.find((subject) => subject.id === draftId);
  return {
    ...state,
    subjects: upsertById(state.subjects, {
      id: draftId,
      ownerUid,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      name: input.name.trim(),
      instructorName: input.instructorName?.trim() || undefined,
    }),
  };
}

export function updateSubject(state: AppState, subjectId: string, input: SubjectInput, nowIso: string): AppState {
  return {
    ...state,
    subjects: state.subjects.map((subject) =>
      subject.id === subjectId
        ? { ...subject, name: input.name.trim(), instructorName: input.instructorName?.trim() || undefined, updatedAt: nowIso }
        : subject,
    ),
  };
}

export function toggleSubjectArchive(state: AppState, subjectId: string, nowIso: string): AppState {
  return {
    ...state,
    subjects: state.subjects.map((subject) =>
      subject.id === subjectId ? { ...subject, archivedAt: subject.archivedAt ? undefined : nowIso } : subject,
    ),
  };
}

export function deleteSubject(state: AppState, subjectId: string, nowIso: string): AppState {
  return {
    ...state,
    subjects: state.subjects.map((subject) => (subject.id === subjectId ? { ...subject, deletedAt: nowIso } : subject)),
  };
}
