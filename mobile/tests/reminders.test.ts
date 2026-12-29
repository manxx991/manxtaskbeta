import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCommit } from '../../src/core/commit';
import { createTask, updateTask, type TaskInput } from '../../src/core/commands/taskCommands';
import { migrateState } from '../../src/core/migrate';
import {
  MAX_SCHEDULE_REMINDER_MINUTES,
  MAX_TASK_REMINDER_MINUTES,
  REMINDER_DISABLED_LABEL,
  REMINDER_NOTIFICATION_NOTE,
  SCHEDULE_LEGACY_REMINDER_OPTIONS,
  SCHEDULE_REMINDER_OPTIONS,
  TASK_LEGACY_REMINDER_OPTIONS,
  TASK_REMINDER_OPTIONS,
  formatReminderLabel,
  isReminderTimePassed,
  isScheduleReminderChoice,
  isTaskReminderChoice,
  reminderAt,
  scheduleReminderChoices,
  taskReminderChoices,
} from '../../src/core/reminders';
import { emptyState, type AppState } from '../../src/core/types';
import { draftFromTask, validateTaskDraft, type TaskFormDraft } from '../src/features/tasks/taskState';
import { validateScheduleDraft } from '../src/features/schedule/scheduleState';

const UID = 'user-a';
const NOW = '2026-12-24T10:00:00.000Z';
let idCounter = 0;
const nextId = () => `rem-test-${++idCounter}`;

function baseTaskDraft(overrides: Partial<TaskFormDraft> = {}): TaskFormDraft {
  return {
    title: 'Tugas uji',
    subjectId: '',
    dueDate: '2026-12-30',
    dueTime: '10:00',
    priority: 'sedang',
    notes: '',
    reminderLeadMinutes: 0,
    ...overrides,
  };
}

function baseTaskInput(overrides: Partial<TaskInput> = {}): TaskInput {
  return {
    title: 'Tugas uji',
    dueAt: '2026-12-30T10:00:00.000Z',
    priority: 'sedang',
    ...overrides,
  };
}

test('pilihan pengingat tugas baru sesuai permintaan pengguna', () => {
  assert.deepEqual(
    TASK_REMINDER_OPTIONS.map((option) => option.value),
    [180, 360, 1440, 2880, 4320],
  );
  assert.deepEqual(
    TASK_REMINDER_OPTIONS.map((option) => option.label),
    ['3 jam sebelum', '6 jam sebelum', '1 hari sebelum', '2 hari sebelum', '3 hari sebelum'],
  );
  assert.deepEqual(
    taskReminderChoices().map((option) => option.value),
    [0, 180, 360, 1440, 2880, 4320],
  );
  assert.equal(taskReminderChoices()[0].label, REMINDER_DISABLED_LABEL);
  assert.equal(MAX_TASK_REMINDER_MINUTES, 4320);
});

test('seluruh pilihan pengingat tugas baru valid dan tersimpan', () => {
  for (const option of TASK_REMINDER_OPTIONS) {
    const validation = validateTaskDraft(baseTaskDraft({ reminderLeadMinutes: option.value }), {
      subjectOptions: [],
    });
    assert.equal(validation.ok, true, `nilai ${option.value} harus valid`);
    if (!validation.ok) continue;
    assert.equal(validation.input.reminderLeadMinutes, option.value);

    const plan = planCommit(
      emptyState,
      (state) => createTask(state, UID, `task-${option.value}`, validation.input, NOW),
      { uid: UID, now: () => NOW, nextId },
    );
    assert.equal(plan.ok, true);
    assert.equal(plan.candidate?.tasks[0].reminderLeadMinutes, option.value);
  }
});

test('reminder nonaktif disimpan sebagai undefined dan berlabel Nonaktif', () => {
  const validation = validateTaskDraft(baseTaskDraft({ reminderLeadMinutes: 0 }), {
    subjectOptions: [],
  });
  assert.equal(validation.ok, true);
  if (validation.ok) assert.equal(validation.input.reminderLeadMinutes, undefined);
  assert.equal(formatReminderLabel(0), 'Nonaktif');
  assert.equal(formatReminderLabel(undefined), 'Nonaktif');
  assert.equal(formatReminderLabel(null), 'Nonaktif');
});

test('format label menit, jam, dan hari', () => {
  assert.equal(formatReminderLabel(5), '5 menit sebelum');
  assert.equal(formatReminderLabel(10), '10 menit sebelum');
  assert.equal(formatReminderLabel(15), '15 menit sebelum');
  assert.equal(formatReminderLabel(30), '30 menit sebelum');
  assert.equal(formatReminderLabel(60), '1 jam sebelum');
  assert.equal(formatReminderLabel(120), '2 jam sebelum');
  assert.equal(formatReminderLabel(180), '3 jam sebelum');
  assert.equal(formatReminderLabel(360), '6 jam sebelum');
  assert.equal(formatReminderLabel(1440), '1 hari sebelum');
  assert.equal(formatReminderLabel(2880), '2 hari sebelum');
  assert.equal(formatReminderLabel(4320), '3 hari sebelum');
});

test('legacy reminder 15/30/60 tetap valid dan berlabel khusus saat edit', () => {
  assert.deepEqual(
    TASK_LEGACY_REMINDER_OPTIONS.map((option) => option.value),
    [15, 30, 60],
  );
  for (const legacy of [15, 30, 60]) {
    assert.equal(isTaskReminderChoice(legacy, legacy), true);
    assert.equal(isTaskReminderChoice(legacy), false);
    const choices = taskReminderChoices(legacy);
    const choice = choices.find((option) => option.value === legacy);
    assert.ok(choice);
    assert.match(choice.label, /\(nilai lama\)$/);
    assert.equal(choice.label, `${formatReminderLabel(legacy)} (nilai lama)`);

    const validation = validateTaskDraft(baseTaskDraft({ reminderLeadMinutes: legacy }), {
      subjectOptions: [],
      legacyReminderValue: legacy,
    });
    assert.equal(validation.ok, true, `legacy ${legacy} harus valid saat edit`);
    if (validation.ok) assert.equal(validation.input.reminderLeadMinutes, legacy);
  }
  assert.equal(taskReminderChoices().some((option) => option.value === 15), false);
});

test('edit tugas tanpa mengubah legacy reminder mempertahankan nilai lama', () => {
  const plan = planCommit(
    emptyState,
    (state) =>
      createTask(
        state,
        UID,
        'task-legacy',
        baseTaskInput({ title: 'Judul awal', reminderLeadMinutes: 15 }),
        NOW,
      ),
    { uid: UID, now: () => NOW, nextId },
  );
  assert.equal(plan.ok, true);
  assert.ok(plan.candidate);
  const task = plan.candidate.tasks[0];
  const draft = draftFromTask(task);
  assert.equal(draft.reminderLeadMinutes, 15);

  const validation = validateTaskDraft({ ...draft, title: 'Judul diubah' }, {
    subjectOptions: [],
    legacyReminderValue: task.reminderLeadMinutes,
  });
  assert.equal(validation.ok, true);
  if (!validation.ok) return;
  assert.equal(validation.input.reminderLeadMinutes, 15);

  const updatePlan = planCommit(
    plan.candidate,
    (state) => updateTask(state, 'task-legacy', validation.input, '2026-12-24T11:00:00.000Z'),
    { uid: UID, now: () => '2026-12-24T11:00:00.000Z', nextId },
  );
  assert.equal(updatePlan.ok, true);
  assert.equal(updatePlan.candidate?.tasks[0].title, 'Judul diubah');
  assert.equal(updatePlan.candidate?.tasks[0].reminderLeadMinutes, 15);
});

test('migrasi tidak mengubah nilai reminder lama secara diam-diam', () => {
  const legacyInput = {
    version: 2,
    currentUserId: UID,
    users: [],
    subjects: [],
    tasks: [
      {
        id: 'task-old',
        ownerUid: UID,
        createdAt: NOW,
        updatedAt: NOW,
        title: 'Tugas lama',
        dueAt: '2026-12-30T10:00:00.000Z',
        priority: 'sedang',
        status: 'belum',
        reminderLeadMinutes: 15,
      },
    ],
    classes: [
      {
        id: 'class-old',
        ownerUid: UID,
        createdAt: NOW,
        updatedAt: NOW,
        subjectId: 'sub-old',
        weekday: 1,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
        reminderLeadMinutes: 10,
      },
    ],
    categories: [],
    transactions: [],
    budgets: [],
    transfers: [],
    walletSetupsByOwner: {},
    syncQueue: [],
    settings: {
      themePreference: 'system',
      remindersEnabled: false,
      notificationPermission: 'default',
    },
  };
  const outcome = migrateState(legacyInput);
  assert.equal(outcome.corrupt, false);
  assert.equal(outcome.state.tasks[0].reminderLeadMinutes, 15);
  assert.equal(outcome.state.classes[0].reminderLeadMinutes, 10);
});

test('invalid reminder values ditolak', () => {
  for (const invalid of [10, 999, -1, 0.5, Number.NaN]) {
    const validation = validateTaskDraft(baseTaskDraft({ reminderLeadMinutes: invalid }), {
      subjectOptions: [],
    });
    assert.equal(validation.ok, false, `nilai ${String(invalid)} harus ditolak`);
    if (!validation.ok) {
      assert.equal(validation.errors.reminder, 'Pilihan pengingat tidak valid');
    }
  }
});

test('perhitungan waktu reminder lintas hari', () => {
  assert.equal(reminderAt('2026-12-25T10:00:00.000Z', 180)?.toISOString(), '2026-12-25T07:00:00.000Z');
  assert.equal(reminderAt('2026-12-25T10:00:00.000Z', 360)?.toISOString(), '2026-12-25T04:00:00.000Z');
  assert.equal(reminderAt('2026-12-25T10:00:00.000Z', 1440)?.toISOString(), '2026-12-24T10:00:00.000Z');
  assert.equal(reminderAt('2026-12-25T10:00:00.000Z', 2880)?.toISOString(), '2026-12-23T10:00:00.000Z');
  assert.equal(reminderAt('2026-12-25T10:00:00.000Z', 4320)?.toISOString(), '2026-12-22T10:00:00.000Z');
  assert.equal(reminderAt('2026-12-25T10:00:00.000Z', 0), null);
  assert.equal(reminderAt('bukan-tanggal', 180), null);

  assert.equal(
    isReminderTimePassed('2026-12-25T10:00:00.000Z', 180, new Date('2026-12-25T07:01:00.000Z')),
    true,
  );
  assert.equal(
    isReminderTimePassed('2026-12-25T10:00:00.000Z', 180, new Date('2026-12-25T06:59:00.000Z')),
    false,
  );
  assert.equal(
    isReminderTimePassed('2026-12-25T10:00:00.000Z', 0, new Date('2026-12-25T10:01:00.000Z')),
    false,
  );

  // Deadline 00:30 lokal dengan pengingat 1 hari -> 00:30 lokal hari sebelumnya.
  const lateMidnight = new Date(2026, 11, 26, 0, 30, 0);
  const at = reminderAt(lateMidnight.toISOString(), 1440);
  assert.ok(at);
  assert.equal(at.getDate(), 25);
  assert.equal(at.getHours(), 0);
  assert.equal(at.getMinutes(), 30);
});

test('pilihan pengingat jadwal terpisah dari tugas dan mempertahankan nilai lama', () => {
  assert.deepEqual(
    SCHEDULE_REMINDER_OPTIONS.map((option) => option.value),
    [5, 15, 30, 60, 120],
  );
  assert.deepEqual(
    scheduleReminderChoices().map((option) => option.value),
    [0, 5, 15, 30, 60, 120],
  );
  assert.equal(scheduleReminderChoices(10).some((option) => option.value === 10), true);
  assert.match(
    scheduleReminderChoices(10).find((option) => option.value === 10)?.label ?? '',
    /10 menit sebelum \(nilai lama\)/,
  );
  assert.equal(isScheduleReminderChoice(10, 10), true);
  assert.equal(isScheduleReminderChoice(10), false);
  assert.equal(isScheduleReminderChoice(120), true);
  assert.equal(MAX_SCHEDULE_REMINDER_MINUTES, 120);
  assert.deepEqual(
    SCHEDULE_LEGACY_REMINDER_OPTIONS.map((option) => option.value),
    [10, 30],
  );

  for (const option of SCHEDULE_REMINDER_OPTIONS) {
    const validation = validateScheduleDraft(
      {
        subjectId: 'sub-1',
        weekday: 1,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
        room: '',
        instructorOverride: '',
        reminderLeadMinutes: option.value,
      },
      { subjectOptions: [{ id: 'sub-1', name: 'Algoritma', archived: false }] },
    );
    assert.equal(validation.ok, true, `reminder jadwal ${option.value} harus valid`);
  }
});

test('catatan notifikasi pengingat sudah sesuai Phase 7C, bukan catatan Phase 6A', () => {
  assert.match(REMINDER_NOTIFICATION_NOTE, /notifikasi lokal/);
  assert.equal(REMINDER_NOTIFICATION_NOTE.includes('Phase 6A'), false);
  assert.equal(REMINDER_NOTIFICATION_NOTE.includes('dijadwalkan pada Phase 7C'), false);
});
