import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { planCommit } from '../../src/core/commit';
import {
  createClass,
  deleteClass,
  updateClass,
} from '../../src/core/commands/scheduleCommands';
import { createSubject, toggleSubjectArchive } from '../../src/core/commands/subjectCommands';
import { seedDemo } from '../../src/core/demo';
import { subjectName } from '../../src/core/finance';
import { classesForDay, collisions, nextClass } from '../../src/core/study';
import { emptyState, type AppState } from '../../src/core/types';
import {
  addDays,
  dateChipParts,
  draftFromClass,
  findClassForDetail,
  isSameLocalDate,
  startOfWeek,
  validateScheduleDraft,
  weekDates,
  weekRangeLabel,
} from '../src/features/schedule/scheduleState';
import { taskSubjectOptions } from '../src/features/tasks/taskState';

const UID_A = 'user-a';
const UID_B = 'user-b';
const NOW = '2026-12-24T10:00:00.000Z';
let idCounter = 0;
const nextId = () => `sched-test-${++idCounter}`;

const SUBJECT_OPTION = { id: 'sub-1', name: 'Algoritma', archived: false };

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

function baseClass(overrides: Partial<Parameters<typeof createClass>[3]> = {}) {
  return {
    subjectId: 'sub-1',
    weekday: 1 as const,
    startLocalTime: '08:00',
    endLocalTime: '09:40',
    ...overrides,
  };
}

test('weekDates dan navigasi minggu menangani pergantian bulan dan tahun', () => {
  const date = new Date(2026, 11, 31, 15, 30);
  const week = weekDates(date);
  assert.equal(week.length, 7);
  assert.equal(week[0].getFullYear(), 2026);
  assert.equal(week[0].getMonth(), 11);
  assert.equal(week[0].getDate(), 28);
  assert.equal(week[6].getFullYear(), 2027);
  assert.equal(week[6].getMonth(), 0);
  assert.equal(week[6].getDate(), 3);
  assert.equal(weekRangeLabel(week), '28 Des 2026 - 3 Jan 2027');
  assert.equal(isSameLocalDate(startOfWeek(date), new Date(2026, 11, 28)), true);
  assert.equal(isSameLocalDate(addDays(date, -7), new Date(2026, 11, 24)), true);
  assert.equal(isSameLocalDate(addDays(date, 7), new Date(2027, 0, 7)), true);

  const newYearWeek = weekDates(new Date(2027, 0, 1));
  assert.equal(newYearWeek[0].getFullYear(), 2026);
  assert.equal(newYearWeek[0].getMonth(), 11);
  assert.equal(newYearWeek[0].getDate(), 28);
  assert.deepEqual(dateChipParts(new Date(2026, 11, 24)), { day: 'Kam', date: '24' });
});

test('validasi form jadwal: subject, hari, jam, reminder, archived subject', () => {
  const base = {
    subjectId: 'sub-1',
    weekday: 1,
    startLocalTime: '08:00',
    endLocalTime: '09:40',
    room: ' Lab 02 ',
    instructorOverride: ' Bu Dina ',
    reminderLeadMinutes: 0,
  };
  const options = { subjectOptions: [SUBJECT_OPTION] };

  const ok = validateScheduleDraft(base, options);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.input, {
      subjectId: 'sub-1',
      weekday: 1,
      startLocalTime: '08:00',
      endLocalTime: '09:40',
      room: 'Lab 02',
      instructorOverride: 'Bu Dina',
      reminderLeadMinutes: undefined,
    });
  }

  let validation = validateScheduleDraft({ ...base, subjectId: '' }, options);
  assert.equal(validation.ok, false);
  if (!validation.ok) {
    assert.equal(validation.errors.subject, 'Mata pelajaran/kuliah perlu dipilih');
  }

  validation = validateScheduleDraft({ ...base, subjectId: 'sub-archived' }, options);
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.match(validation.errors.subject ?? '', /diarsipkan/);

  validation = validateScheduleDraft({ ...base, weekday: 9 }, options);
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.weekday, 'Hari tidak valid');

  validation = validateScheduleDraft({ ...base, startLocalTime: '25:00' }, options);
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.start, 'Waktu mulai tidak valid');

  validation = validateScheduleDraft({ ...base, endLocalTime: '9:40' }, options);
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.end, 'Waktu selesai tidak valid');

  validation = validateScheduleDraft(
    { ...base, startLocalTime: '10:00', endLocalTime: '09:00' },
    options,
  );
  assert.equal(validation.ok, false);
  if (!validation.ok) {
    assert.equal(validation.errors.end, 'Waktu selesai harus setelah waktu mulai');
  }

  validation = validateScheduleDraft(
    { ...base, startLocalTime: '10:00', endLocalTime: '10:00' },
    options,
  );
  assert.equal(validation.ok, false);

  validation = validateScheduleDraft({ ...base, reminderLeadMinutes: 10 }, options);
  assert.equal(validation.ok, false);
  if (!validation.ok) assert.equal(validation.errors.reminder, 'Pilihan pengingat tidak valid');

  validation = validateScheduleDraft(
    { ...base, reminderLeadMinutes: 10 },
    { ...options, legacyReminderValue: 10 },
  );
  assert.equal(validation.ok, true);

  validation = validateScheduleDraft(
    { ...base, subjectId: 'sub-archived' },
    { subjectOptions: [{ id: 'sub-archived', name: 'Lama', archived: true }] },
  );
  assert.equal(validation.ok, true);
});

test('tambah, edit, hapus jadwal memakai shared commands', () => {
  let state = commit(emptyState, (current) =>
    createClass(
      current,
      UID_A,
      'cls-1',
      {
        subjectId: 'sub-1',
        weekday: 1,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
        room: ' Lab 02 ',
        instructorOverride: ' ',
        reminderLeadMinutes: 180,
      },
      NOW,
    ),
  );
  assert.equal(state.classes.length, 1);
  assert.equal(state.classes[0].room, 'Lab 02');
  assert.equal(state.classes[0].instructorOverride, undefined);
  assert.equal(state.classes[0].reminderLeadMinutes, 180);
  assert.equal(state.syncQueue.length, 1);
  assert.equal(state.syncQueue[0].entityType, 'class');

  state = commit(
    state,
    (current) =>
      updateClass(
        current,
        'cls-1',
        {
          subjectId: 'sub-1',
          weekday: 3,
          startLocalTime: '10:00',
          endLocalTime: '11:40',
        },
        '2026-12-24T11:00:00.000Z',
      ),
    UID_A,
    '2026-12-24T11:00:00.000Z',
  );
  assert.equal(state.classes.length, 1);
  assert.equal(state.classes[0].weekday, 3);
  assert.equal(state.classes[0].room, undefined);

  state = commit(
    state,
    (current) => deleteClass(current, 'cls-1', '2026-12-24T12:00:00.000Z'),
    UID_A,
    '2026-12-24T12:00:00.000Z',
  );
  assert.ok(state.classes[0].deletedAt);
  assert.equal(findClassForDetail(state, 'cls-1', UID_A), undefined);
});

test('agenda harian, mingguan, dan nextClass memakai shared study rules', () => {
  let state = emptyState;
  state = commit(state, (current) =>
    createClass(
      current,
      UID_A,
      'cls-mon-late',
      baseClass({ weekday: 1, startLocalTime: '10:00', endLocalTime: '11:00' }),
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createClass(
      current,
      UID_A,
      'cls-mon-early',
      baseClass({ weekday: 1, startLocalTime: '08:00', endLocalTime: '09:40' }),
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createClass(
      current,
      UID_A,
      'cls-wed',
      baseClass({ weekday: 3, startLocalTime: '08:00', endLocalTime: '09:00' }),
      NOW,
    ),
  );

  assert.deepEqual(
    classesForDay(state, 1).map((item) => item.id),
    ['cls-mon-early', 'cls-mon-late'],
  );
  assert.deepEqual(
    classesForDay(state, 3).map((item) => item.id),
    ['cls-wed'],
  );

  // Kamis 24 Des 2026 -> kelas Senin paling awal
  assert.equal(nextClass(state, new Date(2026, 11, 24, 12, 0))?.id, 'cls-mon-early');
  // Senin 09:50 -> kelas Senin 10:00
  assert.equal(nextClass(state, new Date(2026, 11, 28, 9, 50))?.id, 'cls-mon-late');
  // Minggu malam -> kelas Senin paling awal
  assert.equal(nextClass(state, new Date(2026, 11, 27, 23, 0))?.id, 'cls-mon-early');
});

test('collisions shared core dipakai untuk peringatan benturan', () => {
  const state = commit(emptyState, (current) =>
    createClass(current, UID_A, 'cls-1', baseClass(), NOW),
  );

  let clash = collisions(state, {
    id: '__new__',
    weekday: 1,
    startLocalTime: '09:00',
    endLocalTime: '10:00',
  });
  assert.equal(clash.length, 1);
  assert.equal(clash[0].other.id, 'cls-1');
  assert.equal(clash[0].start, '09:00');
  assert.equal(clash[0].end, '09:40');

  clash = collisions(state, {
    id: 'cls-1',
    weekday: 1,
    startLocalTime: '08:00',
    endLocalTime: '09:40',
  });
  assert.equal(clash.length, 0);

  clash = collisions(state, {
    id: '__new__',
    weekday: 2,
    startLocalTime: '09:00',
    endLocalTime: '10:00',
  });
  assert.equal(clash.length, 0);

  clash = collisions(state, {
    id: '__new__',
    weekday: 1,
    startLocalTime: '09:40',
    endLocalTime: '10:40',
  });
  assert.equal(clash.length, 0);
});

test('referensi subject arsip pada jadwal tetap terbaca dan opsi baru mengecualikannya', () => {
  let state = commit(emptyState, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Algoritma' }, NOW),
  );
  state = commit(state, (current) =>
    createClass(current, UID_A, 'cls-1', baseClass(), NOW),
  );
  state = commit(
    state,
    (current) => toggleSubjectArchive(current, 'sub-1', '2026-12-24T11:00:00.000Z'),
  );
  const item = findClassForDetail(state, 'cls-1', UID_A);
  assert.ok(item);
  assert.equal(subjectName(state, item.subjectId), 'Algoritma');
  assert.deepEqual(taskSubjectOptions(state).map((option) => option.id), []);
  assert.deepEqual(
    taskSubjectOptions(state, item).map((option) => ({ id: option.id, archived: option.archived })),
    [{ id: 'sub-1', archived: true }],
  );
});

test('ownership isolation untuk jadwal', () => {
  let raw = commit(
    emptyState,
    (current) => createClass(current, UID_A, 'cls-a', baseClass(), NOW),
    UID_A,
  );
  raw = commit(
    raw,
    (current) => createClass(current, UID_B, 'cls-b', baseClass(), NOW),
    UID_B,
  );
  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);
  assert.deepEqual(scopedA.classes.map((row) => row.id), ['cls-a']);
  assert.deepEqual(scopedB.classes.map((row) => row.id), ['cls-b']);
  assert.equal(findClassForDetail(scopedA, 'cls-b', UID_A), undefined);
  assert.equal(findClassForDetail(scopedA, 'cls-a', UID_B), undefined);

  const cross = planCommit(
    raw,
    (current) =>
      updateClass(current, 'cls-a', { ...baseClass(), weekday: 5 }, NOW),
    { uid: UID_B, now: () => NOW, nextId },
  );
  assert.equal(cross.ok, false);
  assert.match(cross.error ?? '', /akun lain/i);
});

test('stable draft ID dan failed save retry jadwal tidak duplikasi', async () => {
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
    createClass(current, UID_A, 'draft-class', baseClass(), NOW),
  );
  assert.equal(first.ok, false);
  assert.equal(queue.getRaw().classes.length, 0);

  const retried = await queue.retry();
  assert.equal(retried.outcome, 'saved');
  assert.equal(queue.getRaw().classes.length, 1);

  const again = await queue.commit((current) =>
    createClass(current, UID_A, 'draft-class', baseClass(), NOW),
  );
  assert.equal(again.ok, true);
  assert.equal(again.appended, 0);
  assert.equal(queue.getRaw().classes.length, 1);
  assert.equal(saves, 1);
});

test('data contoh jadwal membawa isDemo dan demoBatchId', () => {
  const plan = seedDemo({ ...emptyState, currentUserId: UID_A }, UID_A, new Date(NOW));
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  const classes = plan.state.classes.filter((row) => row.ownerUid === UID_A);
  assert.equal(classes.length, 2);
  assert.equal(classes.every((row) => row.isDemo === true), true);
  assert.equal(classes.every((row) => row.demoBatchId === 'demo-v1'), true);
});

test('edit jadwal mempertahankan reminder lama 10 menit tanpa migrasi diam-diam', () => {
  let state = commit(emptyState, (current) =>
    createClass(
      current,
      UID_A,
      'cls-legacy',
      baseClass({ reminderLeadMinutes: 10 }),
      NOW,
    ),
  );
  const draft = draftFromClass(state.classes[0]);
  assert.equal(draft.reminderLeadMinutes, 10);

  const validation = validateScheduleDraft(
    { ...draft, room: 'Ruang 1' },
    { subjectOptions: [SUBJECT_OPTION], legacyReminderValue: 10 },
  );
  assert.equal(validation.ok, true);
  if (!validation.ok) return;
  assert.equal(validation.input.reminderLeadMinutes, 10);

  const plan = planCommit(
    state,
    (current) =>
      updateClass(current, 'cls-legacy', validation.input, '2026-12-24T12:00:00.000Z'),
    { uid: UID_A, now: () => NOW, nextId },
  );
  assert.equal(plan.ok, true);
  assert.equal(plan.candidate?.classes[0].reminderLeadMinutes, 10);
});

test('invalid class route mengembalikan undefined', () => {
  const state = commit(emptyState, (current) =>
    createClass(current, UID_A, 'cls-1', baseClass(), NOW),
  );
  assert.equal(findClassForDetail(state, undefined, UID_A), undefined);
  assert.equal(findClassForDetail(state, 'tidak-ada', UID_A), undefined);
  assert.equal(findClassForDetail(state, 'cls-1', null), undefined);
  assert.equal(findClassForDetail(state, 'cls-1', UID_B), undefined);
  assert.ok(findClassForDetail(state, 'cls-1', UID_A));
});
