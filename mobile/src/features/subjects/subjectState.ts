import { findOwned } from '@manxtask/core/access';
import { alive } from '@manxtask/core/finance';
import { activeSubjects } from '@manxtask/core/study';
import type { AppState, StudentType, Subject } from '@manxtask/core/types';

export interface SubjectTerms {
  term: string;
  noun: string;
  teacherLabel: string;
}

export interface SubjectDraft {
  name: string;
  instructorName: string;
}

export interface SubjectErrors {
  name?: string;
}

export interface SubjectUsage {
  tasks: number;
  classes: number;
  used: boolean;
}

export type SubjectValidation =
  | { ok: true; errors: SubjectErrors; input: { name: string; instructorName?: string } }
  | { ok: false; errors: SubjectErrors };

/** Terminology follows PRD ACA-05 (siswa: mata pelajaran/guru; mahasiswa: mata kuliah/dosen). */
export function subjectTerms(studentType?: StudentType | null): SubjectTerms {
  const siswa = studentType === 'siswa';
  return {
    term: siswa ? 'Mata pelajaran' : 'Mata kuliah',
    noun: siswa ? 'mata pelajaran' : 'mata kuliah',
    teacherLabel: siswa ? 'Guru' : 'Dosen',
  };
}

export function validateSubjectDraft(
  draft: SubjectDraft,
  studentType?: StudentType | null,
): SubjectValidation {
  const errors: SubjectErrors = {};
  const name = draft.name.trim();
  if (!name) {
    errors.name =
      studentType === 'siswa' ? 'Nama pelajaran perlu diisi' : 'Nama mata kuliah perlu diisi';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    input: {
      name,
      instructorName: draft.instructorName.trim() || undefined,
    },
  };
}

export function subjectUsage(state: AppState, subjectId: string | undefined): SubjectUsage {
  if (!subjectId) return { tasks: 0, classes: 0, used: false };
  const tasks = alive(state.tasks).filter((task) => task.subjectId === subjectId).length;
  const classes = alive(state.classes).filter((item) => item.subjectId === subjectId).length;
  return { tasks, classes, used: tasks + classes > 0 };
}

export function activeSubjectList(state: AppState): Subject[] {
  return activeSubjects(state);
}

export function archivedSubjectList(state: AppState): Subject[] {
  return alive(state.subjects).filter((subject) => Boolean(subject.archivedAt));
}

/** Owner-scoped lookup; invalid id, deleted subject, or another owner returns undefined. */
export function findSubjectForDetail(
  state: AppState,
  id: string | undefined,
  uid: string | null,
): Subject | undefined {
  if (!id || !uid) return undefined;
  return findOwned(state.subjects, id, uid);
}
