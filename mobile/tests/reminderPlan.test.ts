import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASS_REMINDER_OCCURRENCES,
  REMINDER_LOGICAL_KEY_PREFIX,
  REMINDER_NOTIFICATION_ACTIVE_NOTE,
  REMINDER_NOTIFICATION_GRANTED_DISABLED_NOTE,
  REMINDER_NOTIFICATION_INACTIVE_NOTE,
  buildReminderPlan,
  diffReminderPlan,
  logicalReminderKey,
  nextClassOccurrences,
  notificationPermissionLabel,
  parseLocalTime,
  reminderNotificationNote,
  reminderPlanFingerprint,
  reminderRequestSignature,
  reminderTargetPath,
  resolveReminderTarget,
} from '../../src/core/reminderPlan';
import {
  SCHEDULE_LEGACY_REMINDER_OPTIONS,
  SCHEDULE_REMINDER_OPTIONS,
  TASK_LEGACY_REMINDER_OPTIONS,
  TASK_REMINDER_OPTIONS,
  isScheduleReminderChoice,
  isTaskReminderChoice,
} from '../../src/core/reminders';
import { emptyState, type AppState, type Task, type WeeklyClass } from '../../src/core/types';

const UID_A = 'user-a';
const UID_B = 'user-b';
const BASE_TS = '2026-12-01T00:00:00.000Z';

// Selasa, 29 Desember 2026 10:00 waktu lokal perangkat.
const NOW = new Date(2026, 11, 29, 10, 0, 0);

function makeState(overrides: Partial<AppState> = {}): AppState {
  return {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    settings: { themePreference: 'system', remindersEnabled: true, notificationPermission: 'granted' },
    ...overrides,
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    ownerUid: UID_A,
    createdAt: BASE_TS,
    updatedAt: BASE_TS,
    title: 'Tugas satu',
    dueAt: new Date(2026, 11, 30, 13, 0, 0).toISOString(),
    priority: 'sedang',
    status: 'belum',
    reminderLeadMinutes: 180,
    ...overrides,
  };
}

function makeClass(overrides: Partial<WeeklyClass> = {}): WeeklyClass {
  return {
    id: 'class-1',
    ownerUid: UID_A,
    createdAt: BASE_TS,
    updatedAt: BASE_TS,
    subjectId: 'subject-1',
    weekday: 1,
    startLocalTime: '08:00',
    endLocalTime: '09:40',
    reminderLeadMinutes: 15,
    ...overrides,
  };
}

function makeSubjects(uid = UID_A) {
  return [{ id: 'subject-1', ownerUid: uid, createdAt: BASE_TS, updatedAt: BASE_TS, name: 'Algoritma' }];
}

test('N1: tugas belum selesai dengan waktu pengingat di masa depan menghasilkan tepat 1 pengingat', () => {
  const state = makeState({ subjects: makeSubjects(), tasks: [makeTask()] });
  const plan = buildReminderPlan(state, UID_A, NOW);

  assert.equal(plan.length, 1);
  const item = plan[0];
  const expectedTrigger = new Date(2026, 11, 30, 10, 0, 0);
  assert.equal(item.triggerAt, expectedTrigger.toISOString());
  assert.equal(item.title, 'Pengingat tugas: Tugas satu');
  assert.equal(item.body, 'Tenggat 30 Des 2026 pukul 13.00 (3 jam sebelum).');
  assert.deepEqual(item.data, {
    entityType: 'task',
    entityId: 'task-1',
    ownerUid: UID_A,
  });
  assert.equal(
    item.logicalKey,
    logicalReminderKey(UID_A, 'task', 'task-1', expectedTrigger.toISOString(), 180),
  );
  assert.ok(item.logicalKey.startsWith(`${REMINDER_LOGICAL_KEY_PREFIX}:${UID_A}:task:task-1:180:`));
});

test('N2: tugas selesai, terhapus, lead 0, atau waktu lampau tidak menghasilkan pengingat (TSK-07)', () => {
  const now = new Date(2026, 11, 29, 10, 0, 0);
  const futureDue = new Date(2026, 11, 30, 13, 0, 0).toISOString();
  const pastDue = new Date(2026, 11, 29, 8, 0, 0).toISOString();

  const cases: Array<[string, Task]> = [
    ['selesai', makeTask({ status: 'selesai', completedAt: BASE_TS })],
    ['terhapus', makeTask({ deletedAt: '2026-12-28T00:00:00.000Z' })],
    ['lead 0', makeTask({ reminderLeadMinutes: 0 })],
    [
      'lead undefined',
      makeTask({ reminderLeadMinutes: undefined }),
    ],
    ['tenggat lampau', makeTask({ dueAt: pastDue })],
    [
      'waktu pengingat sudah lewat',
      makeTask({ dueAt: new Date(2026, 11, 29, 12, 0, 0).toISOString(), reminderLeadMinutes: 180 }),
    ],
    [
      'waktu pengingat tepat sekarang',
      makeTask({ dueAt: new Date(2026, 11, 29, 13, 0, 0).toISOString(), reminderLeadMinutes: 180 }),
    ],
    ['tenggat tidak valid', makeTask({ dueAt: 'bukan-tanggal' })],
  ];

  for (const [label, task] of cases) {
    const plan = buildReminderPlan(
      makeState({ subjects: makeSubjects(), tasks: [{ ...task, dueAt: task.dueAt || futureDue }] }),
      UID_A,
      now,
    );
    assert.equal(plan.length, 0, `kasus ${label} tidak boleh menghasilkan pengingat`);
  }
});

test('N3: nilai lama dan pilihan baru pengingat tugas tetap valid dan dijadwalkan', () => {
  for (const lead of [
    ...TASK_LEGACY_REMINDER_OPTIONS.map((option) => option.value),
    ...TASK_REMINDER_OPTIONS.map((option) => option.value),
  ]) {
    assert.equal(
      isTaskReminderChoice(lead, TASK_LEGACY_REMINDER_OPTIONS.some((option) => option.value === lead) ? lead : undefined),
      true,
      `lead tugas ${lead} harus valid`,
    );
    const dueAt = new Date(2027, 0, 10, 12, 0, 0);
    const plan = buildReminderPlan(
      makeState({
        subjects: makeSubjects(),
        tasks: [makeTask({ dueAt: dueAt.toISOString(), reminderLeadMinutes: lead })],
      }),
      UID_A,
      NOW,
    );
    assert.equal(plan.length, 1, `lead tugas ${lead} menghasilkan 1 pengingat`);
    assert.equal(
      plan[0].triggerAt,
      new Date(dueAt.getTime() - lead * 60_000).toISOString(),
      `waktu pengingat tugas lead ${lead}`,
    );
  }

  for (const lead of [
    ...SCHEDULE_LEGACY_REMINDER_OPTIONS.map((option) => option.value),
    ...SCHEDULE_REMINDER_OPTIONS.map((option) => option.value),
  ]) {
    assert.equal(
      isScheduleReminderChoice(lead, SCHEDULE_LEGACY_REMINDER_OPTIONS.some((option) => option.value === lead) ? lead : undefined),
      true,
      `lead jadwal ${lead} harus valid`,
    );
    const state = makeState({
      subjects: makeSubjects(),
      classes: [makeClass({ reminderLeadMinutes: lead })],
    });
    const plan = buildReminderPlan(state, UID_A, NOW);
    assert.equal(plan.length, CLASS_REMINDER_OCCURRENCES, `lead jadwal ${lead} dijadwalkan penuh`);
    const firstOccurrence = new Date(2027, 0, 4, 8, 0, 0); // Senin berikutnya
    assert.equal(
      plan[0].triggerAt,
      new Date(firstOccurrence.getTime() - lead * 60_000).toISOString(),
      `waktu pengingat jadwal lead ${lead}`,
    );
  }
});

test('N4: kelas mingguan menghitung pertemuan berikutnya lintas minggu/bulan/tahun dan tidak pernah lampau', () => {
  const mondayClass = makeClass({ weekday: 1, startLocalTime: '08:00' });

  const fromTuesday = nextClassOccurrences(mondayClass, NOW, 3);
  assert.equal(fromTuesday.length, 3);
  assert.equal(fromTuesday[0].getTime(), new Date(2027, 0, 4, 8, 0, 0).getTime());
  assert.equal(fromTuesday[1].getTime(), new Date(2027, 0, 11, 8, 0, 0).getTime());
  assert.equal(fromTuesday[2].getTime(), new Date(2027, 0, 18, 8, 0, 0).getTime());
  for (const date of fromTuesday) assert.ok(date.getTime() > NOW.getTime());

  // Hari yang sama tetapi jam mulai sudah lewat -> mulai minggu depan, bukan hari ini.
  const tuesdayClass = makeClass({ weekday: 2, startLocalTime: '09:00' });
  const fromSameDayPast = nextClassOccurrences(tuesdayClass, NOW, 2);
  assert.equal(fromSameDayPast[0].getTime(), new Date(2027, 0, 5, 9, 0, 0).getTime());
  assert.equal(fromSameDayPast[1].getTime(), new Date(2027, 0, 12, 9, 0, 0).getTime());

  // Hari yang sama dan belum mulai -> hari ini dipilih.
  const laterClass = makeClass({ weekday: 2, startLocalTime: '13:00' });
  const fromSameDayFuture = nextClassOccurrences(laterClass, NOW, 1);
  assert.equal(fromSameDayFuture[0].getTime(), new Date(2026, 11, 29, 13, 0, 0).getTime());

  // Tepat sama dengan `now` dianggap sudah lewat.
  const exactNow = new Date(2026, 11, 29, 13, 0, 0);
  const fromExact = nextClassOccurrences(laterClass, exactNow, 1);
  assert.equal(fromExact[0].getTime(), new Date(2027, 0, 5, 13, 0, 0).getTime());

  assert.deepEqual(nextClassOccurrences(mondayClass, NOW, 0), []);
  assert.deepEqual(nextClassOccurrences(makeClass({ startLocalTime: '25:00' }), NOW, 2), []);
  assert.deepEqual(
    nextClassOccurrences(makeClass({ startLocalTime: '08:00' }), new Date(Number.NaN), 2),
    [],
  );
  assert.deepEqual(parseLocalTime('08:30'), { hours: 8, minutes: 30 });
  assert.equal(parseLocalTime('8:30'), null);
  assert.equal(parseLocalTime('24:00'), null);
});

test('N4b: rencana kelas selalu 8 pertemuan ke depan dan melewati pertemuan yang pengingatnya sudah lewat', () => {
  const state = makeState({
    subjects: makeSubjects(),
    // Selasa 10:00, kelas 10:05, lead 15 -> pengingat pertemuan hari ini (09:50) sudah lewat.
    classes: [
      makeClass({
        weekday: 2,
        startLocalTime: '10:05',
        endLocalTime: '11:40',
        reminderLeadMinutes: 15,
      }),
    ],
  });
  const plan = buildReminderPlan(state, UID_A, NOW);
  assert.equal(plan.length, CLASS_REMINDER_OCCURRENCES);
  const firstExpected = new Date(2027, 0, 5, 9, 50, 0); // Selasa minggu depan 10:05 - 15 menit
  assert.equal(plan[0].triggerAt, firstExpected.toISOString());
  for (const item of plan) {
    assert.ok(new Date(item.triggerAt).getTime() > NOW.getTime());
    assert.equal(item.data.entityType, 'class');
    assert.equal(item.data.entityId, 'class-1');
  }
  assert.equal(plan[0].title, 'Pengingat jadwal: Algoritma');
  assert.equal(plan[0].body, 'Selasa 10:05–11:40 (15 menit sebelum).');
});

test('N5: pengingat global nonaktif menghasilkan rencana kosong', () => {
  const state = makeState({
    subjects: makeSubjects(),
    tasks: [makeTask()],
    classes: [makeClass()],
    settings: { themePreference: 'system', remindersEnabled: false, notificationPermission: 'granted' },
  });
  assert.deepEqual(buildReminderPlan(state, UID_A, NOW), []);
});

test('N6: perubahan tenggat/kelas/lead mengubah kunci logis dan rencana lama dibatalkan (TSK-06, SCH-06)', () => {
  const base = makeState({ subjects: makeSubjects(), tasks: [makeTask()], classes: [makeClass()] });
  const before = buildReminderPlan(base, UID_A, NOW);
  assert.equal(before.length, 1 + CLASS_REMINDER_OCCURRENCES);

  // Ubah tenggat tugas +1 jam.
  const newDue = new Date(2026, 11, 30, 14, 0, 0).toISOString();
  const afterDue = buildReminderPlan(
    { ...base, tasks: [makeTask({ dueAt: newDue })] },
    UID_A,
    NOW,
  );
  const taskBefore = before.find((item) => item.data.entityType === 'task');
  const taskAfter = afterDue.find((item) => item.data.entityType === 'task');
  assert.ok(taskBefore && taskAfter);
  assert.notEqual(taskBefore.logicalKey, taskAfter.logicalKey);
  const diffDue = diffReminderPlan(afterDue, before);
  assert.equal(diffDue.toSchedule.length, 1);
  assert.equal(diffDue.toCancel.length, 1);
  assert.equal(diffDue.toCancel[0].logicalKey, taskBefore.logicalKey);
  assert.equal(diffDue.toSchedule[0].logicalKey, taskAfter.logicalKey);

  // Ubah lead tugas 180 -> 360.
  const afterLead = buildReminderPlan(
    { ...base, tasks: [makeTask({ reminderLeadMinutes: 360 })] },
    UID_A,
    NOW,
  );
  const taskAfterLead = afterLead.find((item) => item.data.entityType === 'task');
  assert.ok(taskAfterLead);
  assert.notEqual(taskAfterLead.logicalKey, taskBefore.logicalKey);
  const diffLead = diffReminderPlan(afterLead, before);
  assert.equal(diffLead.toSchedule.length, 1);
  assert.equal(diffLead.toCancel.length, 1);

  // Ubah jam mulai kelas: seluruh kunci kelas berubah dan yang lama dibatalkan.
  const afterClassTime = buildReminderPlan(
    { ...base, classes: [makeClass({ startLocalTime: '09:00', endLocalTime: '10:40' })] },
    UID_A,
    NOW,
  );
  const diffClass = diffReminderPlan(afterClassTime, before);
  assert.equal(diffClass.toSchedule.length, CLASS_REMINDER_OCCURRENCES);
  assert.equal(diffClass.toCancel.length, CLASS_REMINDER_OCCURRENCES);

  // Idempoten: rencana sama tidak menghasilkan jadwal/batal.
  const same = diffReminderPlan(before, before);
  assert.equal(same.toSchedule.length, 0);
  assert.equal(same.toCancel.length, 0);
  assert.equal(same.unchanged.length, before.length);

  // Perubahan isi pada kunci yang sama (judul tugas) tetap menjadwalkan ulang.
  const renamed = buildReminderPlan(
    { ...base, tasks: [makeTask({ title: 'Tugas diganti nama' })] },
    UID_A,
    NOW,
  );
  const renamedDiff = diffReminderPlan(renamed, before);
  assert.equal(renamedDiff.toSchedule.length, 1);
  assert.equal(renamedDiff.toCancel.length, 1);
  assert.equal(renamedDiff.toSchedule[0].logicalKey, taskBefore.logicalKey);
  assert.notEqual(
    reminderRequestSignature(renamedDiff.toSchedule[0]),
    reminderRequestSignature(taskBefore),
  );
});

test('N7: dua akun tidak saling bocor; hanya uid aktif yang direncanakan', () => {
  const state = makeState({
    subjects: [...makeSubjects(UID_A), ...makeSubjects(UID_B)],
    tasks: [
      makeTask({ id: 'task-a', ownerUid: UID_A, title: 'Tugas A' }),
      makeTask({ id: 'task-b', ownerUid: UID_B, title: 'Tugas B' }),
    ],
    classes: [
      makeClass({ id: 'class-a', ownerUid: UID_A }),
      makeClass({ id: 'class-b', ownerUid: UID_B }),
    ],
  });

  const planA = buildReminderPlan(state, UID_A, NOW);
  const planB = buildReminderPlan(state, UID_B, NOW);
  assert.ok(planA.every((item) => item.data.ownerUid === UID_A));
  assert.ok(planB.every((item) => item.data.ownerUid === UID_B));
  assert.equal(planA.some((item) => item.data.entityId === 'task-b'), false);
  assert.equal(planB.some((item) => item.data.entityId === 'task-a'), false);
  assert.equal(planA.length, 1 + CLASS_REMINDER_OCCURRENCES);
  assert.equal(planB.length, 1 + CLASS_REMINDER_OCCURRENCES);
  assert.deepEqual(buildReminderPlan(state, 'user-lain', NOW), []);
});

test('rencana diurutkan berdasarkan waktu pengingat lalu kunci logis', () => {
  const state = makeState({
    subjects: makeSubjects(),
    tasks: [
      makeTask({ id: 'task-late', dueAt: new Date(2026, 11, 31, 12, 0, 0).toISOString() }),
      makeTask({ id: 'task-early', dueAt: new Date(2026, 11, 30, 12, 0, 0).toISOString() }),
    ],
  });
  const plan = buildReminderPlan(state, UID_A, NOW);
  assert.equal(plan.length, 2);
  assert.equal(plan[0].data.entityId, 'task-early');
  assert.equal(plan[1].data.entityId, 'task-late');
});

test('resolusi tap notifikasi: entitas ada, terhapus, akun lain, dan tanpa sesi', () => {
  const state = makeState({
    subjects: makeSubjects(),
    tasks: [makeTask()],
    classes: [makeClass()],
  });

  const taskData = { entityType: 'task' as const, entityId: 'task-1', ownerUid: UID_A };
  const classData = { entityType: 'class' as const, entityId: 'class-1', ownerUid: UID_A };

  assert.equal(reminderTargetPath(taskData), '/taskDetail?id=task-1');
  assert.equal(reminderTargetPath(classData), '/classDetail?id=class-1');
  assert.deepEqual(resolveReminderTarget(state, UID_A, taskData), {
    ok: true,
    path: '/taskDetail?id=task-1',
    message: null,
  });
  assert.deepEqual(resolveReminderTarget(state, UID_A, classData), {
    ok: true,
    path: '/classDetail?id=class-1',
    message: null,
  });

  const deletedTask = resolveReminderTarget(
    { ...state, tasks: [makeTask({ deletedAt: '2026-12-29T00:00:00.000Z' })] },
    UID_A,
    taskData,
  );
  assert.equal(deletedTask.ok, false);
  assert.equal(deletedTask.message, 'Tugas ini sudah dihapus.');

  const deletedClass = resolveReminderTarget({ ...state, classes: [] }, UID_A, classData);
  assert.equal(deletedClass.ok, false);
  assert.equal(deletedClass.message, 'Jadwal ini sudah dihapus.');

  const otherAccount = resolveReminderTarget(state, UID_B, taskData);
  assert.equal(otherAccount.ok, false);
  assert.equal(otherAccount.message, 'Tugas ini tidak tersedia untuk akun yang aktif.');

  const noSession = resolveReminderTarget(state, null, taskData);
  assert.equal(noSession.ok, false);
  assert.equal(noSession.message, 'Masuk terlebih dahulu untuk membuka pengingat ini.');

  const encoded = reminderTargetPath({
    entityType: 'task',
    entityId: 'id dengan spasi',
    ownerUid: UID_A,
  });
  assert.equal(encoded, '/taskDetail?id=id%20dengan%20spasi');
});

test('label izin dan catatan pengingat jujur sesuai izin OS + saklar global', () => {
  assert.equal(notificationPermissionLabel('granted'), 'Diizinkan');
  assert.equal(notificationPermissionLabel('denied'), 'Ditolak');
  assert.equal(notificationPermissionLabel('default'), 'Belum diminta');

  assert.equal(reminderNotificationNote('granted', true), REMINDER_NOTIFICATION_ACTIVE_NOTE);
  assert.equal(reminderNotificationNote('granted', false), REMINDER_NOTIFICATION_GRANTED_DISABLED_NOTE);
  assert.equal(reminderNotificationNote('denied', true), REMINDER_NOTIFICATION_INACTIVE_NOTE);
  assert.equal(reminderNotificationNote('default', false), REMINDER_NOTIFICATION_INACTIVE_NOTE);
  assert.match(REMINDER_NOTIFICATION_ACTIVE_NOTE, /notifikasi lokal/);
  assert.match(REMINDER_NOTIFICATION_INACTIVE_NOTE, /Pengingat belum aktif\./);
});

test('sidik rencana berubah saat data pengingat berubah dan mengabaikan akun lain', () => {
  const base = makeState({ subjects: makeSubjects(), tasks: [makeTask()] });
  const fingerprint = reminderPlanFingerprint(base, UID_A);
  assert.equal(reminderPlanFingerprint(base, UID_A), fingerprint);

  const changedDue = reminderPlanFingerprint(
    { ...base, tasks: [makeTask({ dueAt: new Date(2026, 11, 30, 15, 0, 0).toISOString() })] },
    UID_A,
  );
  assert.notEqual(changedDue, fingerprint);

  const changedLead = reminderPlanFingerprint(
    { ...base, tasks: [makeTask({ reminderLeadMinutes: 360 })] },
    UID_A,
  );
  assert.notEqual(changedLead, fingerprint);

  const changedEnabled = reminderPlanFingerprint(
    { ...base, settings: { ...base.settings, remindersEnabled: false } },
    UID_A,
  );
  assert.notEqual(changedEnabled, fingerprint);

  const otherAccountTask = reminderPlanFingerprint(
    { ...base, tasks: [makeTask(), makeTask({ id: 'task-b', ownerUid: UID_B })] },
    UID_A,
  );
  assert.equal(otherAccountTask, fingerprint);

  assert.equal(reminderPlanFingerprint(base, null), 'no-session');
});
