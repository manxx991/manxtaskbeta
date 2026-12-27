import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopeState } from '../../src/core/access';
import { toggleTaskDone } from '../../src/core/commands/taskCommands';
import { emptyState, type AppState, type Subject, type Task } from '../../src/core/types';
import {
  TASK_SUBJECT_FILTER_ALL,
  TASK_SUBJECT_FILTER_NONE,
  findTaskSubjectFilterOption,
  groupTasksForList,
  isTaskSubjectFilterAvailable,
  matchesTaskSubjectFilter,
  resolveTaskSubjectFilter,
  taskSubjectFilterOptions,
  type TaskSubjectFilter,
} from '../src/features/tasks/taskState';
import {
  TASK_FIXTURE_ACTIVE_SUBJECT_COUNT,
  TASK_FIXTURE_ARCHIVED_SUBJECT_NAME,
  TASK_FIXTURE_LONG_SUBJECT_NAME,
  TASK_FIXTURE_TASK_COUNT,
  buildTaskFixture,
} from '../src/features/tasks/taskFixtures';

const UID_A = 'user-a';
const UID_B = 'user-b';
const NOW = '2026-12-27T10:00:00.000Z';
const FUTURE = new Date(Date.now() + 3 * 86400000).toISOString();
const FUTURE_2 = new Date(Date.now() + 4 * 86400000).toISOString();
const PAST = new Date(Date.now() - 86400000).toISOString();
const OLD_DUE = new Date(Date.now() + 1 * 86400000).toISOString();

function makeSubject(id: string, name: string, ownerUid = UID_A, archived = false): Subject {
  return {
    id,
    ownerUid,
    createdAt: NOW,
    updatedAt: NOW,
    name,
    ...(archived ? { archivedAt: NOW } : {}),
  };
}

function makeTask(
  id: string,
  title: string,
  subjectId: string | undefined,
  overrides: Partial<Task> = {},
  ownerUid = UID_A,
): Task {
  return {
    id,
    ownerUid,
    createdAt: NOW,
    updatedAt: NOW,
    title,
    ...(subjectId !== undefined ? { subjectId } : {}),
    dueAt: FUTURE,
    priority: 'sedang',
    status: 'belum',
    ...overrides,
  };
}

function stateWith(partial: Partial<AppState>): AppState {
  return { ...structuredClone(emptyState), currentUserId: UID_A, ...partial };
}

function baseState(): AppState {
  return stateWith({
    subjects: [
      makeSubject('s1', 'Matematika Dasar'),
      makeSubject('s2', 'Pemrograman Mobile'),
      makeSubject('s-arch', 'Sejarah Indonesia', UID_A, true),
      makeSubject('s-unused-arch', 'Arsip Tanpa Tugas', UID_A, true),
    ],
    tasks: [
      makeTask('t1', 'Latihan integral', 's1', { dueAt: FUTURE }),
      makeTask('t2', 'Build Expo', 's2', { dueAt: FUTURE_2 }),
      makeTask('t3', 'Tugas tanpa pelajaran', undefined, { dueAt: FUTURE }),
      makeTask('t4', 'Tugas arsip sejarah', 's-arch', { dueAt: FUTURE }),
      makeTask('t5', 'Kuis terlambat', 's1', { dueAt: PAST }),
      makeTask('t6', 'Tugas selesai matematika', 's1', {
        dueAt: OLD_DUE,
        status: 'selesai',
        completedAt: NOW,
      }),
    ],
  });
}

function subjectFilter(subjectId: string): TaskSubjectFilter {
  return { kind: 'subject', subjectId };
}

function ids(state: AppState, status: 'semua' | 'belum' | 'selesai', filter: TaskSubjectFilter) {
  const result = groupTasksForList(state, status, filter);
  return result.sections.flatMap((section) => section.data.map((task) => task.id));
}

test('1. Semua subject mencakup seluruh tugas aktif (termasuk tanpa pelajaran dan arsip)', () => {
  const state = baseState();
  const result = groupTasksForList(state, 'semua', TASK_SUBJECT_FILTER_ALL);
  assert.equal(result.emptyReason, 'none');
  assert.equal(result.totalMatched, 6);
  assert.deepEqual(ids(state, 'semua', TASK_SUBJECT_FILTER_ALL).sort(), [
    't1',
    't2',
    't3',
    't4',
    't5',
    't6',
  ]);
});

test('2. Filter subject ID spesifik hanya menampilkan tugas subject tersebut', () => {
  const state = baseState();
  assert.deepEqual(ids(state, 'semua', subjectFilter('s1')).sort(), ['t1', 't5', 't6']);
  assert.deepEqual(ids(state, 'semua', subjectFilter('s2')), ['t2']);
  assert.deepEqual(ids(state, 'semua', subjectFilter('s-arch')), ['t4']);
});

test('3. Filter tanpa subject hanya menampilkan tugas tanpa subjectId', () => {
  const state = baseState();
  assert.deepEqual(ids(state, 'semua', TASK_SUBJECT_FILTER_NONE), ['t3']);
});

test('4. Status Aktif + subject dapat digabungkan', () => {
  const state = baseState();
  assert.deepEqual(ids(state, 'belum', subjectFilter('s1')).sort(), ['t1', 't5']);
});

test('5. Status Selesai + subject dapat digabungkan', () => {
  const state = baseState();
  assert.deepEqual(ids(state, 'selesai', subjectFilter('s1')), ['t6']);
});

test('6. Grouping terlambat/mendatang/selesai tetap benar saat filter subject aktif', () => {
  const state = baseState();
  const result = groupTasksForList(state, 'semua', subjectFilter('s1'));
  assert.deepEqual(
    result.sections.map((section) => section.key),
    ['terlambat', 'mendatang', 'selesai'],
  );
  assert.deepEqual(result.sections[0].data.map((task) => task.id), ['t5']);
  assert.deepEqual(result.sections[1].data.map((task) => task.id), ['t1']);
  assert.deepEqual(result.sections[2].data.map((task) => task.id), ['t6']);
});

test('7. Existing sort order (tenggat terdekat) tetap dipertahankan', () => {
  const state = baseState();
  const result = groupTasksForList(state, 'belum', subjectFilter('s1'));
  const upcoming = result.sections.find((section) => section.key === 'mendatang');
  assert.ok(upcoming);
  assert.deepEqual(upcoming.data.map((task) => task.id), ['t1']);
  assert.ok(new Date(upcoming.data[0].dueAt).getTime() <= new Date(FUTURE).getTime());
});

test('8. Archived subject yang direferensikan muncul dengan label Arsip dan dapat memfilter tugas historis', () => {
  const state = baseState();
  const options = taskSubjectFilterOptions(state, 'mata kuliah');
  const archived = options.find((option) => option.filter.kind === 'subject' && option.filter.subjectId === 's-arch');
  assert.ok(archived);
  assert.equal(archived.archived, true);
  assert.equal(archived.taskCount, 1);
  const unused = options.find((option) => option.filter.kind === 'subject' && option.filter.subjectId === 's-unused-arch');
  assert.equal(unused, undefined);
  assert.deepEqual(ids(state, 'semua', subjectFilter('s-arch')), ['t4']);
});

test('9. Subject rename mempertahankan filter ID dan memperbarui label opsi', () => {
  const before = baseState();
  const filter = subjectFilter('s1');
  const beforeOption = taskSubjectFilterOptions(before, 'mata kuliah').find(
    (option) => option.filter.kind === 'subject' && option.filter.subjectId === 's1',
  );
  assert.equal(beforeOption?.label, 'Matematika Dasar');
  const after = {
    ...before,
    subjects: before.subjects.map((subject) =>
      subject.id === 's1' ? { ...subject, name: 'Matematika Lanjut' } : subject,
    ),
  };
  const afterOption = taskSubjectFilterOptions(after, 'mata kuliah').find(
    (option) => option.filter.kind === 'subject' && option.filter.subjectId === 's1',
  );
  assert.equal(afterOption?.label, 'Matematika Lanjut');
  assert.match(filter.kind === 'subject' ? filter.subjectId : '', /^s1$/);
  assert.deepEqual(ids(after, 'semua', filter).sort(), ['t1', 't5', 't6']);
});

test('10. Task yang dipindahkan ke subject lain berpindah mengikuti filter ID', () => {
  const state = baseState();
  const moved = {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === 't1' ? { ...task, subjectId: 's2' } : task,
    ),
  };
  assert.deepEqual(ids(moved, 'semua', subjectFilter('s1')).sort(), ['t5', 't6']);
  assert.deepEqual(ids(moved, 'semua', subjectFilter('s2')).sort(), ['t1', 't2']);
});

test('11. Task completion dan reopen konsisten dengan filter status + subject', () => {
  const state = baseState();
  const done = toggleTaskDone(state, 't1', NOW);
  assert.deepEqual(ids(done, 'belum', subjectFilter('s1')).sort(), ['t5']);
  assert.deepEqual(ids(done, 'selesai', subjectFilter('s1')).sort(), ['t1', 't6']);
  const reopened = toggleTaskDone(done, 't1', NOW);
  assert.deepEqual(ids(reopened, 'belum', subjectFilter('s1')).sort(), ['t1', 't5']);
  assert.deepEqual(ids(reopened, 'selesai', subjectFilter('s1')), ['t6']);
});

test('12. Empty result: kombinasi filter tanpa kecocokan mengembalikan no-match', () => {
  const state = baseState();
  const result = groupTasksForList(state, 'selesai', subjectFilter('s2'));
  assert.equal(result.totalMatched, 0);
  assert.deepEqual(result.sections, []);
  assert.equal(result.emptyReason, 'no-match');
});

test('13. Invalid/stale subject selection terdeteksi tidak tersedia', () => {
  const state = baseState();
  const options = taskSubjectFilterOptions(state, 'mata kuliah');
  assert.equal(isTaskSubjectFilterAvailable(TASK_SUBJECT_FILTER_ALL, options), true);
  assert.equal(isTaskSubjectFilterAvailable(TASK_SUBJECT_FILTER_NONE, options), true);
  assert.equal(isTaskSubjectFilterAvailable(subjectFilter('s1'), options), true);
  assert.equal(isTaskSubjectFilterAvailable(subjectFilter('s-arch'), options), true);
  assert.equal(isTaskSubjectFilterAvailable(subjectFilter('tidak-ada'), options), false);
  assert.equal(isTaskSubjectFilterAvailable(subjectFilter(''), options), false);
});

test('14. Cross-owner subject isolation: opsi hanya subject milik akun aktif', () => {
  const state = stateWith({
    subjects: [
      makeSubject('s-a', 'Mata Kuliah A', UID_A),
      makeSubject('s-b', 'Mata Kuliah B', UID_B),
    ],
    tasks: [makeTask('t-a', 'Tugas A', 's-a', {}, UID_A)],
  });
  const scopedA = scopeState(state, UID_A);
  const optionsA = taskSubjectFilterOptions(scopedA, 'mata kuliah');
  assert.ok(optionsA.some((option) => option.filter.kind === 'subject' && option.filter.subjectId === 's-a'));
  assert.equal(optionsA.some((option) => option.filter.kind === 'subject' && option.filter.subjectId === 's-b'), false);

  const scopedB = scopeState(state, UID_B);
  const optionsB = taskSubjectFilterOptions(scopedB, 'mata kuliah');
  assert.ok(optionsB.some((option) => option.filter.kind === 'subject' && option.filter.subjectId === 's-b'));
  assert.equal(optionsB.some((option) => option.filter.kind === 'subject' && option.filter.subjectId === 's-a'), false);
});

test('15. Cross-owner task isolation: filter tidak pernah menampilkan tugas akun lain', () => {
  const state = stateWith({
    subjects: [makeSubject('s-a', 'Mata Kuliah A', UID_A), makeSubject('s-b', 'Mata Kuliah B', UID_B)],
    tasks: [
      makeTask('t-a', 'Tugas A', 's-a', {}, UID_A),
      makeTask('t-b', 'Tugas B', 's-b', {}, UID_B),
    ],
  });
  const scopedA = scopeState(state, UID_A);
  assert.deepEqual(ids(scopedA, 'semua', TASK_SUBJECT_FILTER_ALL), ['t-a']);
  assert.deepEqual(ids(scopedA, 'semua', subjectFilter('s-b')), []);
  const scopedB = scopeState(state, UID_B);
  assert.deepEqual(ids(scopedB, 'semua', TASK_SUBJECT_FILTER_ALL), ['t-b']);
});

test('16. Filter tidak mengubah AppState (pure projection)', () => {
  const state = baseState();
  const before = JSON.stringify(state);
  groupTasksForList(state, 'belum', subjectFilter('s1'));
  groupTasksForList(state, 'semua', TASK_SUBJECT_FILTER_NONE);
  taskSubjectFilterOptions(state, 'mata kuliah');
  assert.equal(JSON.stringify(state), before);
  assert.equal(state.tasks.length, 6);
  assert.equal(state.subjects.length, 4);
});

test('17. Filter tidak membuat pending operation / syncQueue', () => {
  const state = baseState();
  assert.equal(state.syncQueue.length, 0);
  groupTasksForList(state, 'semua', subjectFilter('s1'));
  const options = taskSubjectFilterOptions(state, 'mata kuliah');
  assert.ok(options.length > 0);
  assert.equal(state.syncQueue.length, 0);
  const withExisting = stateWith({
    ...state,
    syncQueue: [
      {
        operationId: 'op-1',
        ownerUid: UID_A,
        entityType: 'task',
        entityId: 't1',
        operationKind: 'create',
        payload: { id: 't1' },
        localSequence: 1,
        state: 'pending',
        retryCount: 0,
      },
    ],
  });
  const before = JSON.stringify(withExisting.syncQueue);
  groupTasksForList(withExisting, 'semua', subjectFilter('s1'));
  assert.equal(JSON.stringify(withExisting.syncQueue), before);
});

test('18. Reset behavior: kembali ke semua subject dan status tetap terpisah', () => {
  const state = baseState();
  assert.deepEqual(ids(state, 'semua', TASK_SUBJECT_FILTER_ALL).sort(), [
    't1',
    't2',
    't3',
    't4',
    't5',
    't6',
  ]);
  // Menghapus filter subject tidak mengubah status yang sudah dipilih.
  assert.deepEqual(ids(state, 'selesai', TASK_SUBJECT_FILTER_ALL), ['t6']);
  assert.equal(
    matchesTaskSubjectFilter(state.tasks[0], TASK_SUBJECT_FILTER_ALL),
    true,
  );
  assert.equal(
    matchesTaskSubjectFilter(state.tasks[2], TASK_SUBJECT_FILTER_NONE),
    true,
  );
});

test('19. Label opsi mengikuti terminology studentType', () => {
  const state = baseState();
  const mahasiswa = taskSubjectFilterOptions(state, 'mata kuliah');
  assert.equal(mahasiswa[0].label, 'Semua mata kuliah');
  assert.equal(mahasiswa[1].label, 'Tanpa mata kuliah');
  const siswa = taskSubjectFilterOptions(state, 'mata pelajaran');
  assert.equal(siswa[0].label, 'Semua mata pelajaran');
  assert.equal(siswa[1].label, 'Tanpa mata pelajaran');
});

test('20. Fixture M2B: 20 subject aktif + 1 arsip bertugas + tugas tanpa pelajaran/terlambat/selesai/panjang', () => {
  const plan = buildTaskFixture(emptyState, UID_A, new Date('2026-12-27T10:00:00.000Z'));
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.activeSubjectCount, TASK_FIXTURE_ACTIVE_SUBJECT_COUNT);
  assert.equal(plan.taskCount, TASK_FIXTURE_TASK_COUNT);
  assert.equal(plan.state.subjects.length, TASK_FIXTURE_ACTIVE_SUBJECT_COUNT + 1);
  assert.equal(plan.state.tasks.length, TASK_FIXTURE_TASK_COUNT);
  assert.ok(
    plan.state.subjects.some(
      (subject) => subject.id === plan.archivedSubjectId && subject.archivedAt && subject.name === TASK_FIXTURE_ARCHIVED_SUBJECT_NAME,
    ),
  );
  assert.ok(
    plan.state.subjects.some(
      (subject) => subject.id === plan.longSubjectId && subject.name === TASK_FIXTURE_LONG_SUBJECT_NAME,
    ),
  );
  assert.ok(plan.state.tasks.some((task) => !task.subjectId));
  assert.ok(plan.state.tasks.some((task) => task.status === 'selesai'));
  assert.ok(plan.state.tasks.some((task) => task.status === 'belum' && new Date(task.dueAt).getTime() < Date.now()));
  assert.ok(plan.state.tasks.some((task) => task.subjectId === plan.archivedSubjectId));

  const second = buildTaskFixture(plan.state, UID_A, new Date('2026-12-27T10:00:00.000Z'));
  assert.equal(second.ok, false);
  if (!second.ok) assert.match(second.reason, /sudah memiliki tugas atau mata pelajaran/);
});

test('21. resolveTaskSubjectFilter: filter sah dipertahankan, filter tidak tersedia direset ke semua', () => {
  const state = baseState();
  const options = taskSubjectFilterOptions(state, 'mata kuliah');

  assert.deepEqual(resolveTaskSubjectFilter(TASK_SUBJECT_FILTER_ALL, options), {
    filter: TASK_SUBJECT_FILTER_ALL,
    reset: false,
  });
  assert.deepEqual(resolveTaskSubjectFilter(TASK_SUBJECT_FILTER_NONE, options), {
    filter: TASK_SUBJECT_FILTER_NONE,
    reset: false,
  });
  assert.deepEqual(resolveTaskSubjectFilter(subjectFilter('s-arch'), options), {
    filter: subjectFilter('s-arch'),
    reset: false,
  });
  assert.deepEqual(resolveTaskSubjectFilter(subjectFilter('tidak-ada'), options), {
    filter: TASK_SUBJECT_FILTER_ALL,
    reset: true,
  });
});

test('22. findTaskSubjectFilterOption: menemukan opsi all/none/aktif/arsip dan undefined untuk ID basi', () => {
  const state = baseState();
  const options = taskSubjectFilterOptions(state, 'mata kuliah');

  assert.equal(findTaskSubjectFilterOption(TASK_SUBJECT_FILTER_ALL, options)?.label, 'Semua mata kuliah');
  assert.equal(findTaskSubjectFilterOption(TASK_SUBJECT_FILTER_NONE, options)?.label, 'Tanpa mata kuliah');
  const active = findTaskSubjectFilterOption(subjectFilter('s1'), options);
  assert.equal(active?.label, 'Matematika Dasar');
  assert.equal(active?.archived, false);
  const archived = findTaskSubjectFilterOption(subjectFilter('s-arch'), options);
  assert.equal(archived?.label, 'Sejarah Indonesia');
  assert.equal(archived?.archived, true);
  assert.equal(findTaskSubjectFilterOption(subjectFilter('tidak-ada'), options), undefined);
});

test('23. Subject dipulihkan dari arsip: kembali menjadi opsi aktif dan filter ID tetap cocok', () => {
  const state = baseState();
  const archivedFilter = subjectFilter('s-arch');
  assert.equal(
    findTaskSubjectFilterOption(archivedFilter, taskSubjectFilterOptions(state, 'mata kuliah'))?.archived,
    true,
  );

  const restored: AppState = {
    ...state,
    subjects: state.subjects.map((subject) =>
      subject.id === 's-arch' ? { ...subject, archivedAt: undefined } : subject,
    ),
  };
  const options = taskSubjectFilterOptions(restored, 'mata kuliah');
  const option = findTaskSubjectFilterOption(archivedFilter, options);
  assert.equal(option?.archived, false);
  assert.equal(resolveTaskSubjectFilter(archivedFilter, options).reset, false);
  assert.deepEqual(ids(restored, 'semua', archivedFilter), ['t4']);
});

test('24. Subject dihapus (soft delete) tidak menghapus tugas historis; filter basi direset', () => {
  const state = baseState();
  const deleted: AppState = {
    ...state,
    subjects: state.subjects.map((subject) =>
      subject.id === 's-arch' ? { ...subject, deletedAt: NOW } : subject,
    ),
  };
  const options = taskSubjectFilterOptions(deleted, 'mata kuliah');
  assert.equal(findTaskSubjectFilterOption(subjectFilter('s-arch'), options), undefined);
  assert.deepEqual(resolveTaskSubjectFilter(subjectFilter('s-arch'), options), {
    filter: TASK_SUBJECT_FILTER_ALL,
    reset: true,
  });
  // Tugas tidak ikut terhapus; tanpa filter subject tugas tetap tampil.
  assert.deepEqual(ids(deleted, 'semua', TASK_SUBJECT_FILTER_ALL).sort(), [
    't1',
    't2',
    't3',
    't4',
    't5',
    't6',
  ]);
});

test('25. Pelajaran arsip tanpa tugas historis tidak menjadi opsi; filter direset', () => {
  const state = baseState();
  const tasksWithoutArchived: AppState = {
    ...state,
    tasks: state.tasks.filter((task) => task.id !== 't4'),
  };
  const options = taskSubjectFilterOptions(tasksWithoutArchived, 'mata kuliah');
  assert.equal(findTaskSubjectFilterOption(subjectFilter('s-arch'), options), undefined);
  assert.deepEqual(resolveTaskSubjectFilter(subjectFilter('s-arch'), options), {
    filter: TASK_SUBJECT_FILTER_ALL,
    reset: true,
  });
  // Filter arsip yang sudah direset menampilkan seluruh tugas yang tersisa.
  assert.equal(ids(tasksWithoutArchived, 'semua', TASK_SUBJECT_FILTER_ALL).length, 5);
});

test('26. Opsi filter: hitungan per subject, urutan aktif lalu arsip, terminology studentType', () => {
  const state = baseState();
  const options = taskSubjectFilterOptions(state, 'mata kuliah');
  assert.deepEqual(
    options.map((option) => [option.key, option.taskCount, option.archived]),
    [
      ['all', 6, false],
      ['none', 1, false],
      ['subject:s1', 3, false],
      ['subject:s2', 1, false],
      ['subject:s-arch', 1, true],
    ],
  );
});

test('27. Task yang pelajarannya dilepas berpindah ke filter Tanpa pelajaran', () => {
  const state = baseState();
  const cleared: AppState = {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === 't1' ? { ...task, subjectId: undefined } : task,
    ),
  };
  assert.deepEqual(ids(cleared, 'semua', subjectFilter('s1')).sort(), ['t5', 't6']);
  assert.deepEqual(ids(cleared, 'semua', TASK_SUBJECT_FILTER_NONE).sort(), ['t1', 't3']);
  const noneOption = findTaskSubjectFilterOption(
    TASK_SUBJECT_FILTER_NONE,
    taskSubjectFilterOptions(cleared, 'mata kuliah'),
  );
  assert.equal(noneOption?.taskCount, 2);
});

test('28. Task dihapus (soft delete) hilang dari hasil dan hitungan filter', () => {
  const state = baseState();
  const deleted: AppState = {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === 't5' ? { ...task, deletedAt: NOW } : task,
    ),
  };
  assert.deepEqual(ids(deleted, 'semua', subjectFilter('s1')).sort(), ['t1', 't6']);
  const options = taskSubjectFilterOptions(deleted, 'mata kuliah');
  assert.equal(findTaskSubjectFilterOption(subjectFilter('s1'), options)?.taskCount, 2);
  assert.equal(findTaskSubjectFilterOption(TASK_SUBJECT_FILTER_ALL, options)?.taskCount, 5);

  // Menghapus satu-satunya tugas pelajaran arsip membuat opsinya hilang dan filter direset.
  const archDeleted: AppState = {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === 't4' ? { ...task, deletedAt: NOW } : task,
    ),
  };
  const archOptions = taskSubjectFilterOptions(archDeleted, 'mata kuliah');
  assert.equal(findTaskSubjectFilterOption(subjectFilter('s-arch'), archOptions), undefined);
  assert.equal(resolveTaskSubjectFilter(subjectFilter('s-arch'), archOptions).reset, true);
});

