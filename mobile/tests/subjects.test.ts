import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { planCommit } from '../../src/core/commit';
import { createClass } from '../../src/core/commands/scheduleCommands';
import {
  createSubject,
  deleteSubject,
  toggleSubjectArchive,
  updateSubject,
} from '../../src/core/commands/subjectCommands';
import { createTask } from '../../src/core/commands/taskCommands';
import { subjectName } from '../../src/core/finance';
import { activeSubjects } from '../../src/core/study';
import { emptyState, type AppState } from '../../src/core/types';
import {
  activeSubjectList,
  archivedSubjectList,
  findSubjectForDetail,
  subjectTerms,
  subjectUsage,
  validateSubjectDraft,
} from '../src/features/subjects/subjectState';
import { taskSubjectOptions } from '../src/features/tasks/taskState';

const UID_A = 'user-a';
const UID_B = 'user-b';
const NOW = '2026-12-24T10:00:00.000Z';
let idCounter = 0;
const nextId = () => `subj-test-${++idCounter}`;

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
  nowIso = NOW,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => nowIso, nextId });
  assert.equal(plan.ok, true, plan.error);
  assert.ok(plan.candidate);
  return plan.candidate;
}

test('terminologi siswa dan mahasiswa mengikuti PRD ACA-05', () => {
  assert.deepEqual(subjectTerms('siswa'), {
    term: 'Mata pelajaran',
    noun: 'mata pelajaran',
    teacherLabel: 'Guru',
  });
  assert.deepEqual(subjectTerms('mahasiswa'), {
    term: 'Mata kuliah',
    noun: 'mata kuliah',
    teacherLabel: 'Dosen',
  });
});

test('validasi subject: nama wajib diisi dan di-trim', () => {
  const emptySiswa = validateSubjectDraft({ name: '   ', instructorName: '' }, 'siswa');
  assert.equal(emptySiswa.ok, false);
  if (!emptySiswa.ok) assert.equal(emptySiswa.errors.name, 'Nama pelajaran perlu diisi');

  const emptyMahasiswa = validateSubjectDraft({ name: '', instructorName: '' }, 'mahasiswa');
  assert.equal(emptyMahasiswa.ok, false);
  if (!emptyMahasiswa.ok) assert.equal(emptyMahasiswa.errors.name, 'Nama mata kuliah perlu diisi');

  const valid = validateSubjectDraft(
    { name: '  Algoritma  ', instructorName: '  Bu Dina  ' },
    'mahasiswa',
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.input, { name: 'Algoritma', instructorName: 'Bu Dina' });
  }

  const withoutInstructor = validateSubjectDraft(
    { name: 'Matematika', instructorName: '   ' },
    'siswa',
  );
  assert.equal(withoutInstructor.ok, true);
  if (withoutInstructor.ok) assert.equal(withoutInstructor.input.instructorName, undefined);
});

test('tambah dan edit subject memakai command shared', () => {
  let state = commit(emptyState, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Algoritma', instructorName: 'Bu Dina' }, NOW),
  );
  assert.equal(state.subjects.length, 1);
  assert.equal(state.subjects[0].name, 'Algoritma');
  assert.equal(state.subjects[0].ownerUid, UID_A);
  assert.equal(state.syncQueue.length, 1);
  assert.equal(state.syncQueue[0].entityType, 'subject');
  assert.equal(state.syncQueue[0].operationKind, 'create');

  state = commit(
    state,
    (current) =>
      updateSubject(current, 'sub-1', { name: 'Algoritma 2', instructorName: '' }, '2026-12-24T11:00:00.000Z'),
    UID_A,
    '2026-12-24T11:00:00.000Z',
  );
  assert.equal(state.subjects.length, 1);
  assert.equal(state.subjects[0].name, 'Algoritma 2');
  assert.equal(state.subjects[0].instructorName, undefined);
  assert.equal(state.subjects[0].createdAt, NOW);
  assert.equal(state.subjects[0].updatedAt, '2026-12-24T11:00:00.000Z');
});

test('perubahan nama subject tercermin pada tugas dan jadwal yang merujuk', () => {
  let state = commit(emptyState, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Nama Lama' }, NOW),
  );
  state = commit(state, (current) =>
    createTask(
      current,
      UID_A,
      'task-1',
      {
        title: 'Tugas',
        subjectId: 'sub-1',
        dueAt: '2026-12-30T10:00:00.000Z',
        priority: 'sedang',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createClass(
      current,
      UID_A,
      'class-1',
      {
        subjectId: 'sub-1',
        weekday: 1,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
      },
      NOW,
    ),
  );
  state = commit(
    state,
    (current) => updateSubject(current, 'sub-1', { name: 'Nama Baru' }, '2026-12-24T12:00:00.000Z'),
  );
  assert.equal(subjectName(state, 'sub-1'), 'Nama Baru');
  assert.equal(state.tasks[0].subjectId, 'sub-1');
  assert.equal(state.classes[0].subjectId, 'sub-1');
});

test('arsip dan pemulihan subject: tidak terpilih untuk data baru, referensi lama aman', () => {
  let state = commit(emptyState, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Algoritma' }, NOW),
  );
  state = commit(state, (current) =>
    createTask(
      current,
      UID_A,
      'task-1',
      {
        title: 'Tugas lama',
        subjectId: 'sub-1',
        dueAt: '2026-12-30T10:00:00.000Z',
        priority: 'sedang',
      },
      NOW,
    ),
  );
  state = commit(
    state,
    (current) => toggleSubjectArchive(current, 'sub-1', '2026-12-24T12:00:00.000Z'),
  );
  assert.equal(state.subjects[0].archivedAt, '2026-12-24T12:00:00.000Z');
  assert.deepEqual(activeSubjects(state), []);
  assert.deepEqual(activeSubjectList(state).map((row) => row.id), []);
  assert.deepEqual(archivedSubjectList(state).map((row) => row.id), ['sub-1']);
  assert.deepEqual(taskSubjectOptions(state).map((row) => row.id), []);
  assert.deepEqual(
    taskSubjectOptions(state, state.tasks[0]).map((row) => ({ id: row.id, archived: row.archived })),
    [{ id: 'sub-1', archived: true }],
  );
  assert.equal(subjectName(state, 'sub-1'), 'Algoritma');

  const usage = subjectUsage(state, 'sub-1');
  assert.deepEqual(usage, { tasks: 1, classes: 0, used: true });

  state = commit(
    state,
    (current) => toggleSubjectArchive(current, 'sub-1', '2026-12-24T12:05:00.000Z'),
  );
  assert.equal(state.subjects[0].archivedAt, undefined);
  assert.deepEqual(activeSubjectList(state).map((row) => row.id), ['sub-1']);
  assert.deepEqual(archivedSubjectList(state), []);
});

test('subject yang tidak dipakai dapat dihapus; subject terpakai ditandai used', () => {
  let state = commit(emptyState, (current) =>
    createSubject(current, UID_A, 'sub-unused', { name: 'Tidak Dipakai' }, NOW),
  );
  assert.deepEqual(subjectUsage(state, 'sub-unused'), { tasks: 0, classes: 0, used: false });
  state = commit(
    state,
    (current) => deleteSubject(current, 'sub-unused', '2026-12-24T12:10:00.000Z'),
  );
  assert.equal(state.subjects[0].deletedAt, '2026-12-24T12:10:00.000Z');
  assert.equal(findSubjectForDetail(state, 'sub-unused', UID_A), undefined);
  assert.deepEqual(activeSubjectList(state), []);
});

test('ownership isolation untuk subject', () => {
  let raw = commit(emptyState, (current) =>
    createSubject(current, UID_A, 'sub-a', { name: 'Milik A' }, NOW),
  );
  raw = commit(
    raw,
    (current) => createSubject(current, UID_B, 'sub-b', { name: 'Milik B' }, NOW),
    UID_B,
  );
  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);
  assert.deepEqual(scopedA.subjects.map((row) => row.id), ['sub-a']);
  assert.deepEqual(scopedB.subjects.map((row) => row.id), ['sub-b']);
  assert.equal(findSubjectForDetail(scopedA, 'sub-b', UID_A), undefined);
  assert.equal(findSubjectForDetail(scopedA, 'sub-a', UID_B), undefined);

  const cross = planCommit(
    raw,
    (current) => updateSubject(current, 'sub-a', { name: 'Dibajak' }, NOW),
    { uid: UID_B, now: () => NOW, nextId },
  );
  assert.equal(cross.ok, false);
  assert.match(cross.error ?? '', /akun lain/i);
  assert.equal(raw.subjects.find((row) => row.id === 'sub-a')?.name, 'Milik A');
});

test('failed save + retry subject tidak membuat duplikasi', async () => {
  let failOnce = true;
  const queue = new CommitQueue({
    raw: emptyState,
    save: async () => {
      if (failOnce) {
        failOnce = false;
        return false;
      }
      return true;
    },
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);

  const first = await queue.commit((current) =>
    createSubject(current, UID_A, 'sub-retry', { name: 'Retry' }, NOW),
  );
  assert.equal(first.ok, false);
  assert.equal(queue.getRaw().subjects.length, 0);

  const retried = await queue.retry();
  assert.equal(retried.outcome, 'saved');
  assert.equal(queue.getRaw().subjects.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);

  const resubmit = await queue.commit((current) =>
    createSubject(current, UID_A, 'sub-retry', { name: 'Retry' }, NOW),
  );
  assert.equal(resubmit.ok, true);
  assert.equal(resubmit.appended, 0);
  assert.equal(queue.getRaw().subjects.length, 1);
});

test('invalid subject route mengembalikan undefined', () => {
  const state = commit(emptyState, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Algoritma' }, NOW),
  );
  assert.equal(findSubjectForDetail(state, undefined, UID_A), undefined);
  assert.equal(findSubjectForDetail(state, 'tidak-ada', UID_A), undefined);
  assert.equal(findSubjectForDetail(state, 'sub-1', null), undefined);
  assert.equal(findSubjectForDetail(state, 'sub-1', UID_B), undefined);
  assert.ok(findSubjectForDetail(state, 'sub-1', UID_A));
});
