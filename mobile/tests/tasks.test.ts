import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { planCommit } from '../../src/core/commit';
import {
  createTask,
  deleteTask,
  toggleTaskDone,
  updateTask,
  type TaskInput,
} from '../../src/core/commands/taskCommands';
import { seedDemo } from '../../src/core/demo';
import { activeTasks, activeSubjects } from '../../src/core/study';
import { subjectName } from '../../src/core/finance';
import { emptyState, type AppState, type Subject, type Task } from '../../src/core/types';
import { createMemoryStorageRepository } from '../src/platform/memoryStorageRepository';
import {
  TASK_FILTERS,
  draftFromTask,
  findTaskForDetail,
  groupTasksForList,
  homeUpcomingTasks,
  parseLocalDueAt,
  taskPriorityLabel,
  taskSubjectOptions,
  validateTaskDraft,
  type TaskFormDraft,
} from '../src/features/tasks/taskState';

const UID_A = 'user-a';
const UID_B = 'user-b';
const NOW = '2026-12-24T10:00:00.000Z';
const PAST_ISO = new Date(Date.now() - 60 * 60 * 1000).toISOString();
const FUTURE_ISO = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
const FUTURE_2_ISO = new Date(Date.now() + 50 * 60 * 60 * 1000).toISOString();

let idCounter = 0;
const nextId = () => `test-id-${++idCounter}`;

function baseInput(overrides: Partial<TaskInput> = {}): TaskInput {
  return {
    title: 'Tugas uji',
    dueAt: FUTURE_ISO,
    priority: 'sedang',
    ...overrides,
  };
}

function baseDraft(overrides: Partial<TaskFormDraft> = {}): TaskFormDraft {
  return {
    title: 'Tugas uji',
    subjectId: '',
    dueDate: '2026-12-25',
    dueTime: '10:00',
    priority: 'sedang',
    notes: '',
    reminderLeadMinutes: 0,
    ...overrides,
  };
}

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
  nowIso = NOW,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => nowIso, nextId });
  assert.equal(plan.ok, true, plan.error);
  assert.ok(plan.candidate, 'planCommit harus menghasilkan kandidat');
  return plan.candidate;
}

function addTask(
  state: AppState,
  id: string,
  input: TaskInput,
  uid = UID_A,
  nowIso = NOW,
): AppState {
  return commit(state, (current) => createTask(current, uid, id, input, nowIso), uid, nowIso);
}

function makeSubject(id: string, name: string, archived = false): Subject {
  return {
    id,
    ownerUid: UID_A,
    createdAt: NOW,
    updatedAt: NOW,
    name,
    ...(archived ? { archivedAt: NOW } : {}),
  };
}

function getTask(state: AppState, id: string): Task {
  const found = state.tasks.find((row) => row.id === id);
  assert.ok(found, `task ${id} harus ada`);
  return found;
}

test('tambah tugas valid: validasi form, createTask, dan operasi pending', () => {
  const validation = validateTaskDraft(baseDraft({ title: '  Latihan percabangan  ' }), {
    subjectOptions: [],
  });
  assert.equal(validation.ok, true);
  if (!validation.ok) return;
  assert.equal(validation.input.title, 'Latihan percabangan');

  const state = addTask(emptyState, 'task-1', validation.input);
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].ownerUid, UID_A);
  assert.equal(state.tasks[0].status, 'belum');
  assert.equal(state.syncQueue.length, 1);
  assert.equal(state.syncQueue[0].entityType, 'task');
  assert.equal(state.syncQueue[0].operationKind, 'create');
  assert.equal(state.syncQueue[0].state, 'pending');
});

test('tolak judul kosong', () => {
  const validation = validateTaskDraft(baseDraft({ title: '   ' }), { subjectOptions: [] });
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.title, 'Judul tugas perlu diisi');
});

test('tolak deadline tidak valid', () => {
  const impossibleDate = validateTaskDraft(baseDraft({ dueDate: '2026-02-30' }), {
    subjectOptions: [],
  });
  assert.equal(impossibleDate.ok, false);
  if (!impossibleDate.ok) assert.match(impossibleDate.errors.deadline ?? '', /tidak valid/);

  const invalidTime = validateTaskDraft(baseDraft({ dueTime: '25:00' }), { subjectOptions: [] });
  assert.equal(invalidTime.ok, false);
  if (!invalidTime.ok) assert.match(invalidTime.errors.deadline ?? '', /tidak valid/);

  const emptyDate = validateTaskDraft(baseDraft({ dueDate: '' }), { subjectOptions: [] });
  assert.equal(emptyDate.ok, false);
  if (!emptyDate.ok) assert.equal(emptyDate.errors.deadline, 'Tanggal deadline perlu diisi');

  const emptyTime = validateTaskDraft(baseDraft({ dueTime: '' }), { subjectOptions: [] });
  assert.equal(emptyTime.ok, false);
  if (!emptyTime.ok) assert.equal(emptyTime.errors.deadline, 'Waktu deadline perlu diisi');

  const parsed = parseLocalDueAt('2026-12-24', '19:05');
  assert.ok(parsed instanceof Date);
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 11);
  assert.equal(parsed.getDate(), 24);
  assert.equal(parsed.getHours(), 19);
  assert.equal(parsed.getMinutes(), 5);
  assert.equal(parseLocalDueAt('2026-02-30', '10:00'), null);
  assert.equal(parseLocalDueAt('2026-12-24', '24:00'), null);
});

test('validasi prioritas dan pilihan pengingat', () => {
  const invalidPriority = validateTaskDraft(baseDraft({ priority: 'urgent' }), {
    subjectOptions: [],
  });
  assert.equal(invalidPriority.ok, false);
  if (!invalidPriority.ok) assert.equal(invalidPriority.errors.priority, 'Prioritas tidak valid');

  const invalidReminder = validateTaskDraft(baseDraft({ reminderLeadMinutes: 10 }), {
    subjectOptions: [],
  });
  assert.equal(invalidReminder.ok, false);
  if (!invalidReminder.ok) {
    assert.equal(invalidReminder.errors.reminder, 'Pilihan pengingat tidak valid');
  }
});

test('edit tugas tanpa membuat duplikasi', () => {
  let state = addTask(emptyState, 'task-edit', baseInput({ title: 'Judul awal' }));
  state = commit(
    state,
    (current) =>
      updateTask(
        current,
        'task-edit',
        baseInput({ title: 'Judul diubah', dueAt: FUTURE_2_ISO }),
        '2026-12-24T11:00:00.000Z',
      ),
    UID_A,
    '2026-12-24T11:00:00.000Z',
  );
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].title, 'Judul diubah');
  assert.equal(state.tasks[0].createdAt, NOW);
  assert.equal(state.tasks[0].updatedAt, '2026-12-24T11:00:00.000Z');
});

test('tandai selesai lalu buka kembali tugas', () => {
  let state = addTask(emptyState, 'task-toggle', baseInput());
  state = commit(
    state,
    (current) => toggleTaskDone(current, 'task-toggle', '2026-12-24T12:00:00.000Z'),
    UID_A,
    '2026-12-24T12:00:00.000Z',
  );
  assert.equal(getTask(state, 'task-toggle').status, 'selesai');
  assert.equal(getTask(state, 'task-toggle').completedAt, '2026-12-24T12:00:00.000Z');

  state = commit(
    state,
    (current) => toggleTaskDone(current, 'task-toggle', '2026-12-24T12:05:00.000Z'),
    UID_A,
    '2026-12-24T12:05:00.000Z',
  );
  assert.equal(getTask(state, 'task-toggle').status, 'belum');
  assert.equal(getTask(state, 'task-toggle').completedAt, undefined);
});

test('hapus tugas dan invalid task route', () => {
  let state = addTask(emptyState, 'task-delete', baseInput({ title: 'Akan dihapus' }));
  state = commit(
    state,
    (current) => deleteTask(current, 'task-delete', '2026-12-24T12:10:00.000Z'),
    UID_A,
    '2026-12-24T12:10:00.000Z',
  );
  assert.equal(getTask(state, 'task-delete').deletedAt, '2026-12-24T12:10:00.000Z');
  assert.equal(activeTasks(state).length, 0);
  const scoped = scopeState(state, UID_A);
  assert.equal(findTaskForDetail(scoped, 'task-delete', UID_A), undefined);
  assert.equal(findTaskForDetail(scoped, 'tidak-ada', UID_A), undefined);
  assert.equal(findTaskForDetail(scoped, undefined, UID_A), undefined);
  assert.equal(scopeState(state, UID_A).tasks.find((row) => row.id === 'task-delete')?.deletedAt !== undefined, true);
});

test('filter Semua/Aktif/Selesai, grouping, sorting, dan status terlambat', () => {
  let state = emptyState;
  state = addTask(
    state,
    't-overdue',
    baseInput({ title: 'Terlambat', dueAt: PAST_ISO, priority: 'tinggi' }),
  );
  state = addTask(
    state,
    't-future-2',
    baseInput({ title: 'Nanti 2', dueAt: FUTURE_2_ISO, priority: 'rendah' }),
  );
  state = addTask(
    state,
    't-future-1',
    baseInput({ title: 'Nanti 1', dueAt: FUTURE_ISO, priority: 'tinggi' }),
  );
  state = addTask(state, 't-done', baseInput({ title: 'Selesai', dueAt: FUTURE_ISO }));
  state = commit(
    state,
    (current) => toggleTaskDone(current, 't-done', NOW),
    UID_A,
    NOW,
  );

  assert.deepEqual(
    TASK_FILTERS.map((item) => item.label),
    ['Semua', 'Aktif', 'Selesai'],
  );

  const all = groupTasksForList(state, 'semua');
  assert.deepEqual(
    all.sections.map((section) => section.key),
    ['terlambat', 'mendatang', 'selesai'],
  );
  assert.deepEqual(all.sections[0].data.map((row) => row.id), ['t-overdue']);
  assert.deepEqual(all.sections[1].data.map((row) => row.id), ['t-future-1', 't-future-2']);
  assert.deepEqual(all.sections[2].data.map((row) => row.id), ['t-done']);
  assert.equal(all.totalMatched, 4);
  assert.equal(all.emptyReason, 'none');
  assert.equal(taskPriorityLabel(getTask(state, 't-overdue').priority), 'Tinggi');

  const active = groupTasksForList(state, 'belum');
  assert.deepEqual(
    active.sections.map((section) => section.key),
    ['terlambat', 'mendatang'],
  );
  assert.equal(active.totalMatched, 3);

  const done = groupTasksForList(state, 'selesai');
  assert.deepEqual(done.sections.map((section) => section.key), ['selesai']);
  assert.equal(done.totalMatched, 1);

  const empty = groupTasksForList(emptyState, 'semua');
  assert.equal(empty.emptyReason, 'no-tasks');

  let onlyDone = addTask(emptyState, 'only-done', baseInput());
  onlyDone = commit(onlyDone, (current) => toggleTaskDone(current, 'only-done', NOW), UID_A, NOW);
  const noMatch = groupTasksForList(onlyDone, 'belum');
  assert.equal(noMatch.emptyReason, 'no-match');
  assert.equal(noMatch.totalMatched, 0);
});

test('archived subject handling: tidak muncul untuk tugas baru, tetap tampil saat edit', () => {
  let state: AppState = {
    ...emptyState,
    currentUserId: UID_A,
    subjects: [
      makeSubject('sub-active', 'Matematika Dasar', false),
      makeSubject('sub-archived', 'Algoritma Lama', true),
    ],
  };

  assert.deepEqual(
    activeSubjects(state).map((row) => row.id),
    ['sub-active'],
  );
  assert.deepEqual(
    taskSubjectOptions(state).map((row) => row.id),
    ['sub-active'],
  );

  const newValidation = validateTaskDraft(baseDraft({ subjectId: 'sub-archived' }), {
    subjectOptions: taskSubjectOptions(state),
  });
  assert.equal(newValidation.ok, false);
  if (!newValidation.ok) {
    assert.match(newValidation.errors.subject ?? '', /diarsipkan/);
  }

  state = addTask(state, 'task-archived', baseInput({ title: 'Tugas lama', subjectId: 'sub-archived' }));
  const editing = getTask(state, 'task-archived');
  const editOptions = taskSubjectOptions(state, editing);
  assert.deepEqual(
    editOptions.map((row) => row.id),
    ['sub-archived', 'sub-active'],
  );
  assert.equal(editOptions[0].archived, true);

  const editValidation = validateTaskDraft(draftFromTask(editing), {
    subjectOptions: editOptions,
  });
  assert.equal(editValidation.ok, true);
  assert.equal(subjectName(state, 'sub-archived'), 'Algoritma Lama');
});

test('ownership isolation: akun B tidak dapat membaca atau mengubah tugas A', () => {
  let raw = addTask(emptyState, 'task-a', baseInput({ title: 'Milik A' }), UID_A);
  raw = addTask(raw, 'task-b', baseInput({ title: 'Milik B' }), UID_B);

  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);
  assert.deepEqual(scopedA.tasks.map((row) => row.id), ['task-a']);
  assert.deepEqual(scopedB.tasks.map((row) => row.id), ['task-b']);
  assert.equal(findTaskForDetail(scopedA, 'task-b', UID_A), undefined);
  assert.equal(findTaskForDetail(scopedA, 'task-a', UID_B), undefined);

  const cross = planCommit(
    raw,
    (current) => ({
      ...current,
      tasks: current.tasks.map((row) =>
        row.id === 'task-a' ? { ...row, title: 'Dicoba diubah B' } : row,
      ),
    }),
    { uid: UID_B, now: () => NOW, nextId },
  );
  assert.equal(cross.ok, false);
  assert.match(cross.error ?? '', /akun lain/i);
  assert.equal(getTask(raw, 'task-a').title, 'Milik A');
});

test('stable draft ID: simpan ulang dengan ID sama memperbarui baris yang sama', () => {
  let state = addTask(emptyState, 'draft-1', baseInput({ title: 'Draf' }));
  state = addTask(state, 'draft-1', baseInput({ title: 'Draf diubah' }));
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].title, 'Draf diubah');
  assert.equal(state.tasks[0].id, 'draft-1');

  const opsBefore = state.syncQueue.length;
  const identical = planCommit(
    state,
    (current) => createTask(current, UID_A, 'draft-1', baseInput({ title: 'Draf diubah' }), NOW),
    { uid: UID_A, now: () => NOW, nextId },
  );
  assert.equal(identical.ok, true);
  assert.equal(identical.appended, 0);
  assert.equal(identical.state.syncQueue.length, opsBefore);
});

test('failed save + retry: tidak duplikasi dan tidak berubah menjadi sukses palsu', async () => {
  let failOnce = true;
  let saves = 0;
  const queue = new CommitQueue({
    raw: emptyState,
    save: async () => {
      if (failOnce) {
        failOnce = false;
        return false;
      }
      saves += 1;
      return true;
    },
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);

  const first = await queue.commit((current) =>
    createTask(current, UID_A, 'draft-retry', baseInput({ title: 'Retry aman' }), NOW),
  );
  assert.equal(first.ok, false);
  assert.equal(queue.getRaw().tasks.length, 0);
  assert.equal(queue.getLastError() !== null, true);

  const retried = await queue.retry();
  assert.equal(retried.outcome, 'saved');
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);

  const resubmitted = await queue.commit((current) =>
    createTask(current, UID_A, 'draft-retry', baseInput({ title: 'Retry aman' }), NOW),
  );
  assert.equal(resubmitted.ok, true);
  assert.equal(resubmitted.appended, 0);
  assert.equal(queue.getRaw().tasks.length, 1);
  assert.equal(queue.getRaw().syncQueue.length, 1);
  assert.equal(saves, 1);
});

test('Beranda dan Tugas membaca state bersama yang sama', () => {
  let state = addTask(emptyState, 'task-shared', baseInput({ title: 'Muncul di dua layar' }));
  assert.deepEqual(homeUpcomingTasks(state).map((row) => row.id), ['task-shared']);
  assert.deepEqual(
    groupTasksForList(state, 'belum').sections.flatMap((section) =>
      section.data.map((row) => row.id),
    ),
    ['task-shared'],
  );

  state = commit(state, (current) => toggleTaskDone(current, 'task-shared', NOW), UID_A, NOW);
  assert.equal(homeUpcomingTasks(state).length, 0);
  const all = groupTasksForList(state, 'semua');
  assert.deepEqual(all.sections.map((section) => section.key), ['selesai']);
  assert.equal(all.sections[0].data[0].id, 'task-shared');
});

test('demo data label: tugas contoh membawa isDemo dan demoBatchId', () => {
  const plan = seedDemo({ ...emptyState, currentUserId: UID_A }, UID_A, new Date(NOW));
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  const scoped = scopeState(plan.state, UID_A);
  const tasks = groupTasksForList(scoped, 'semua').sections.flatMap((section) => section.data);
  assert.equal(tasks.length, 2);
  assert.equal(tasks.every((row) => row.isDemo === true), true);
  assert.equal(tasks.every((row) => row.demoBatchId === 'demo-v1'), true);
  assert.equal(seedDemo(plan.state, UID_A, new Date(NOW)).ok, false);
});

test('draftFromTask mempertahankan tanggal dan jam lokal', () => {
  const state = addTask(
    emptyState,
    'task-draft',
    baseInput({ title: 'Draf', dueAt: '2026-12-25T13:45:00.000Z' }),
  );
  const draft = draftFromTask(getTask(state, 'task-draft'));
  const due = new Date('2026-12-25T13:45:00.000Z');
  assert.equal(draft.title, 'Draf');
  assert.equal(draft.dueDate, `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`);
  assert.equal(draft.dueTime, `${String(due.getHours()).padStart(2, '0')}:${String(due.getMinutes()).padStart(2, '0')}`);
});

test('fixture development: failNextSave menggagalkan satu save memory lalu pulih', async () => {
  const repository = createMemoryStorageRepository();
  repository.failNextSave(1);
  assert.equal(await repository.save({ ...emptyState, currentUserId: UID_A }), false);
  assert.equal(repository.peek(), null);
  assert.equal(await repository.save({ ...emptyState, currentUserId: UID_A }), true);
  assert.equal(repository.peek()?.currentUserId, UID_A);
  assert.equal(repository.saveCalls(), 1);
});
