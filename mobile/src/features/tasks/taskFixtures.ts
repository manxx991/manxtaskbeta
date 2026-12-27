import type { AppState, Subject, Task } from '@manxtask/core/types';

export const TASK_FIXTURE_BATCH_ID = 'm2b-task-fixture-v1';
export const TASK_FIXTURE_LONG_SUBJECT_NAME =
  'Fisika Kuantum dan Mekanika Statistik Lanjut';
export const TASK_FIXTURE_ARCHIVED_SUBJECT_NAME = 'Sejarah Indonesia';
export const TASK_FIXTURE_ACTIVE_SUBJECT_COUNT = 20;
export const TASK_FIXTURE_TASK_COUNT = 9;

const ACTIVE_SUBJECT_NAMES: string[] = [
  'Matematika Dasar',
  'Pemrograman Mobile',
  'Bahasa Inggris Teknik',
  TASK_FIXTURE_LONG_SUBJECT_NAME,
  'Algoritma dan Struktur Data',
  'Basis Data',
  'Jaringan Komputer',
  'Sistem Operasi',
  'Kalkulus II',
  'Statistika Terapan',
  'Akuntansi Dasar',
  'Ekonomi Mikro',
  'Psikologi Belajar',
  'Metodologi Penelitian',
  'Literasi Digital',
  'Kimia Umum',
  'Biologi Dasar',
  'Hukum Bisnis',
  'Desain Antarmuka',
  'Public Speaking',
];

export type TaskFixturePlan =
  | {
      ok: true;
      state: AppState;
      added: number;
      activeSubjectIds: string[];
      archivedSubjectId: string;
      longSubjectId: string;
      activeSubjectCount: number;
      taskCount: number;
    }
  | { ok: false; reason: string };

export function taskFixtureMaybeHasData(state: AppState, ownerUid: string): boolean {
  return (
    state.tasks.some((row) => row.ownerUid === ownerUid && !row.deletedAt) ||
    state.subjects.some((row) => row.ownerUid === ownerUid && !row.deletedAt)
  );
}

/**
 * Development-only fixture untuk QA filter pelajaran Phase 6B M2-B.
 * Tidak pernah menimpa data milik owner dan tidak dipakai production runtime.
 */
export function buildTaskFixture(
  state: AppState,
  ownerUid: string,
  now: Date = new Date(),
): TaskFixturePlan {
  if (!ownerUid) return { ok: false, reason: 'Masuk dulu sebelum memuat fixture tugas.' };
  if (taskFixtureMaybeHasData(state, ownerUid)) {
    return {
      ok: false,
      reason:
        'Akun ini sudah memiliki tugas atau mata pelajaran. Kosongkan dulu sebelum memuat fixture tugas M2B.',
    };
  }

  const ts = now.toISOString();
  const base = {
    ownerUid,
    createdAt: ts,
    updatedAt: ts,
    isDemo: true,
    demoBatchId: TASK_FIXTURE_BATCH_ID,
  };
  const subjectId = (suffix: string) => `${TASK_FIXTURE_BATCH_ID}:${ownerUid}:subject:${suffix}`;
  const taskId = (suffix: string) => `${TASK_FIXTURE_BATCH_ID}:${ownerUid}:task:${suffix}`;

  const activeSubjectIds = ACTIVE_SUBJECT_NAMES.map((_, index) =>
    subjectId(String(index + 1).padStart(2, '0')),
  );
  const subjects: Subject[] = ACTIVE_SUBJECT_NAMES.map((name, index) => ({
    ...base,
    id: activeSubjectIds[index],
    name,
  }));

  const archivedSubjectId = subjectId('archived');
  subjects.push({
    ...base,
    id: archivedSubjectId,
    name: TASK_FIXTURE_ARCHIVED_SUBJECT_NAME,
    archivedAt: ts,
  });

  const dueAt = (dayOffset: number, hour = 9, minute = 0) => {
    const date = new Date(now);
    date.setDate(date.getDate() + dayOffset);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  const makeTask = (
    suffix: string,
    title: string,
    subjectIdValue: string | undefined,
    due: string,
    status: Task['status'],
    priority: Task['priority'],
  ): Task => ({
    ...base,
    id: taskId(suffix),
    ...(subjectIdValue ? { subjectId: subjectIdValue } : {}),
    title,
    dueAt: due,
    priority,
    status,
    ...(status === 'selesai' ? { completedAt: ts } : {}),
  });

  const tasks: Task[] = [
    makeTask('01', 'Latihan integral', activeSubjectIds[0], dueAt(3), 'belum', 'tinggi'),
    makeTask('02', 'Build Expo', activeSubjectIds[1], dueAt(4), 'belum', 'sedang'),
    makeTask('03', 'Essay summary', activeSubjectIds[2], dueAt(5), 'belum', 'rendah'),
    makeTask('04', 'Problem set kuantum', activeSubjectIds[3], dueAt(6), 'belum', 'sedang'),
    makeTask('05', 'Tugas tanpa pelajaran', undefined, dueAt(2), 'belum', 'sedang'),
    makeTask('06', 'Kuis terlambat', activeSubjectIds[0], dueAt(-2), 'belum', 'tinggi'),
    makeTask('07', 'Tugas selesai matematika', activeSubjectIds[0], dueAt(-1), 'selesai', 'rendah'),
    makeTask('08', 'Tugas selesai tanpa pelajaran', undefined, dueAt(-1), 'selesai', 'rendah'),
    makeTask('09', 'Tugas arsip sejarah', archivedSubjectId, dueAt(1), 'belum', 'sedang'),
  ];

  return {
    ok: true,
    state: {
      ...state,
      subjects: [...state.subjects, ...subjects],
      tasks: [...state.tasks, ...tasks],
    },
    added: subjects.length + tasks.length,
    activeSubjectIds,
    archivedSubjectId,
    longSubjectId: activeSubjectIds[3],
    activeSubjectCount: ACTIVE_SUBJECT_NAMES.length,
    taskCount: tasks.length,
  };
}
