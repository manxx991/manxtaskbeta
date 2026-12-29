import { test } from 'node:test';
import assert from 'node:assert/strict';
import type {
  NotificationPermissionStatus,
  NotificationScheduler,
  ReminderNotificationRequest,
} from '../../src/application/ports';
import type { ReminderScheduleStatus } from '../../src/core/reminderPlan';
import { emptyState, type AppState, type Task, type WeeklyClass } from '../../src/core/types';
import {
  IDLE_REMINDER_STATUS,
  createReminderCoordinator,
  type ReminderCoordinator,
  type ReminderSessionSnapshot,
} from '../src/features/notifications/reminderCoordinator';

const UID_A = 'user-a';
const UID_B = 'user-b';
const BASE_TS = '2026-12-01T00:00:00.000Z';
const NOW = new Date(2026, 11, 29, 10, 0, 0);

function makeState(overrides: Partial<AppState> = {}): AppState {
  return {
    ...structuredClone(emptyState),
    currentUserId: UID_A,
    settings: { themePreference: 'system', remindersEnabled: true, notificationPermission: 'granted' },
    subjects: [
      { id: 'subject-1', ownerUid: UID_A, createdAt: BASE_TS, updatedAt: BASE_TS, name: 'Algoritma' },
      { id: 'subject-b', ownerUid: UID_B, createdAt: BASE_TS, updatedAt: BASE_TS, name: 'Basis Data' },
    ],
    tasks: [
      {
        id: 'task-1',
        ownerUid: UID_A,
        createdAt: BASE_TS,
        updatedAt: BASE_TS,
        title: 'Tugas satu',
        dueAt: new Date(2026, 11, 30, 13, 0, 0).toISOString(),
        priority: 'sedang',
        status: 'belum',
        reminderLeadMinutes: 180,
      },
    ],
    ...overrides,
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-2',
    ownerUid: UID_A,
    createdAt: BASE_TS,
    updatedAt: BASE_TS,
    title: 'Tugas dua',
    dueAt: new Date(2026, 11, 31, 13, 0, 0).toISOString(),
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

interface FakeSchedulerControls {
  scheduler: NotificationScheduler;
  events: string[];
  activeScheduled(): ReminderNotificationRequest[];
  scheduleCalls(): number;
  cancelAllCalls(): number;
  maxConcurrentSchedules(): number;
  setPermission(value: NotificationPermissionStatus): void;
  setRequestResult(value: NotificationPermissionStatus): void;
  setPermissionGate(gate: (() => Promise<void>) | null): void;
  setOnSchedule(callback: ((request: ReminderNotificationRequest) => void) | null): void;
  setFailKeys(keys: string[]): void;
}

function createFakeScheduler(
  initial: NotificationPermissionStatus = 'granted',
): FakeSchedulerControls {
  const events: string[] = [];
  const scheduled = new Map<string, ReminderNotificationRequest>();
  const failKeys = new Set<string>();
  let permission = initial;
  let requestResult: NotificationPermissionStatus = 'granted';
  let scheduleCalls = 0;
  let cancelAllCalls = 0;
  let activeSchedules = 0;
  let maxConcurrent = 0;
  let permissionGate: (() => Promise<void>) | null = null;
  let onSchedule: ((request: ReminderNotificationRequest) => void) | null = null;

  const scheduler: NotificationScheduler = {
    async getPermission() {
      events.push('getPermission');
      if (permissionGate) await permissionGate();
      return permission;
    },
    async requestPermission() {
      events.push('requestPermission');
      permission = requestResult;
      return permission;
    },
    async schedule(request) {
      activeSchedules += 1;
      maxConcurrent = Math.max(maxConcurrent, activeSchedules);
      scheduleCalls += 1;
      events.push(`schedule:${request.data.entityType}:${request.data.entityId}`);
      try {
        if (onSchedule) onSchedule(request);
        await Promise.resolve();
        if (failKeys.has(request.logicalKey)) return null;
        scheduled.set(request.logicalKey, request);
        return `notif-${scheduleCalls}`;
      } finally {
        activeSchedules -= 1;
      }
    },
    async cancelAll() {
      cancelAllCalls += 1;
      events.push('cancelAll');
      scheduled.clear();
    },
  };

  return {
    scheduler,
    events,
    activeScheduled: () => [...scheduled.values()],
    scheduleCalls: () => scheduleCalls,
    cancelAllCalls: () => cancelAllCalls,
    maxConcurrentSchedules: () => maxConcurrent,
    setPermission: (value) => {
      permission = value;
    },
    setRequestResult: (value) => {
      requestResult = value;
    },
    setPermissionGate: (gate) => {
      permissionGate = gate;
    },
    setOnSchedule: (callback) => {
      onSchedule = callback;
    },
    setFailKeys: (keys) => {
      failKeys.clear();
      for (const key of keys) failKeys.add(key);
    },
  };
}

function createHarness(options: {
  state?: AppState;
  uid?: string | null;
  generation?: number;
  permission?: NotificationPermissionStatus;
}) {
  const fake = createFakeScheduler(options.permission ?? 'granted');
  let state = options.state ?? makeState();
  const session: ReminderSessionSnapshot = {
    uid: options.uid === undefined ? UID_A : options.uid,
    generation: options.generation ?? 1,
  };
  const savedStatuses: ReminderScheduleStatus[] = [];
  const savedPermissions: NotificationPermissionStatus[] = [];
  const statusEvents: ReminderScheduleStatus[] = [];

  const coordinator: ReminderCoordinator = createReminderCoordinator({
    scheduler: fake.scheduler,
    getState: () => state,
    getSession: () => ({ ...session }),
    now: () => NOW,
    savePermission: (permission) => {
      savedPermissions.push(permission);
    },
    saveStatus: (status) => {
      savedStatuses.push(status);
    },
    onStatus: (status) => {
      statusEvents.push(status);
    },
  });

  return {
    fake,
    session,
    coordinator,
    savedStatuses,
    savedPermissions,
    statusEvents,
    setState: (next: AppState) => {
      state = next;
    },
    getState: () => state,
  };
}

test('N8: izin ditolak -> tidak ada yang dijadwalkan, cancelAll dipanggil, status ditolak', async () => {
  const harness = createHarness({ permission: 'denied' });
  const result = await harness.coordinator.sync();

  assert.equal(result.stale, false);
  assert.equal(result.scheduledCount, 0);
  assert.equal(harness.fake.scheduleCalls(), 0);
  assert.equal(harness.fake.cancelAllCalls(), 1);
  assert.equal(result.status.kind, 'permission-denied');
  assert.equal(result.status.permission, 'denied');
  assert.equal(result.status.scheduledCount, 0);
  assert.equal(harness.fake.activeScheduled().length, 0);
  assert.deepEqual(harness.savedPermissions, ['denied']);
  assert.equal(harness.savedStatuses.length, 1);
  assert.equal(harness.savedStatuses[0].kind, 'permission-denied');
  assert.equal(harness.coordinator.getStatus().kind, 'permission-denied');
});

test('N8b: izin belum diminta -> status permission-required, tidak pernah meminta izin otomatis', async () => {
  const harness = createHarness({ permission: 'default' });
  const result = await harness.coordinator.sync();

  assert.equal(result.status.kind, 'permission-required');
  assert.equal(harness.fake.scheduleCalls(), 0);
  assert.equal(harness.fake.cancelAllCalls(), 1);
  assert.equal(
    harness.fake.events.includes('requestPermission'),
    false,
    'sync tidak boleh membuka dialog izin',
  );
});

test('N9: aktif -> cancelAll lalu jadwalkan sesuai rencana; dua kali berturut tetap idempoten', async () => {
  const state = makeState({ classes: [makeClass()] });
  const harness = createHarness({ state });
  const expected = 1 + 8;

  const first = await harness.coordinator.sync();
  assert.equal(first.status.kind, 'scheduled');
  assert.equal(first.plannedCount, expected);
  assert.equal(first.scheduledCount, expected);
  assert.equal(harness.fake.activeScheduled().length, expected);
  assert.equal(harness.fake.cancelAllCalls(), 1);
  assert.equal(harness.fake.scheduleCalls(), expected);
  // cancelAll harus berjalan sebelum penjadwalan pertama.
  assert.equal(harness.fake.events[0], 'getPermission');
  assert.equal(harness.fake.events[1], 'cancelAll');
  assert.equal(harness.fake.events[2], 'schedule:task:task-1');

  const second = await harness.coordinator.sync();
  assert.equal(second.status.kind, 'scheduled');
  assert.equal(second.scheduledCount, expected);
  assert.equal(harness.fake.activeScheduled().length, expected);
  assert.equal(harness.fake.cancelAllCalls(), 2);
  assert.equal(harness.fake.scheduleCalls(), expected * 2);
  const keys = harness.fake.activeScheduled().map((item) => item.logicalKey);
  assert.equal(new Set(keys).size, expected, 'tidak boleh ada notifikasi ganda');
  assert.equal(harness.fake.maxConcurrentSchedules(), 1, 'penjadwalan harus berurutan');
});

test('N9b: pengingat global nonaktif -> cancelAll, tidak menjadwalkan, status disabled', async () => {
  const state = makeState({
    classes: [makeClass()],
    settings: { themePreference: 'system', remindersEnabled: false, notificationPermission: 'granted' },
  });
  const harness = createHarness({ state });
  const result = await harness.coordinator.sync();

  assert.equal(result.status.kind, 'disabled');
  assert.equal(result.scheduledCount, 0);
  assert.equal(harness.fake.scheduleCalls(), 0);
  assert.equal(harness.fake.cancelAllCalls(), 1);
});

test('N10: perubahan data (pull perangkat lain) memperbarui jadwal pengingat (REM-06)', async () => {
  const harness = createHarness({ state: makeState({ classes: [makeClass()] }) });
  await harness.coordinator.sync();
  const beforeKeys = harness.fake.activeScheduled().map((item) => item.logicalKey);
  assert.ok(beforeKeys.some((key) => key.includes(':task:task-1:')));
  assert.equal(beforeKeys.some((key) => key.includes(':task:task-2:')), false);

  // Simulasi pull: tenggat tugas 1 berubah + tugas 2 masuk dari perangkat lain.
  harness.setState(
    makeState({
      classes: [makeClass()],
      tasks: [
        makeTask({ id: 'task-1', dueAt: new Date(2026, 11, 30, 15, 0, 0).toISOString() }),
        makeTask({ id: 'task-2' }),
      ],
    }),
  );
  const result = await harness.coordinator.sync();
  const after = harness.fake.activeScheduled();
  assert.equal(result.scheduledCount, 2 + 8);
  assert.equal(after.length, 2 + 8);
  assert.equal(after.some((item) => item.data.entityId === 'task-1'), true);
  assert.equal(after.some((item) => item.data.entityId === 'task-2'), true);
  const task1 = after.find((item) => item.data.entityId === 'task-1');
  assert.ok(task1);
  assert.equal(task1.triggerAt, new Date(2026, 11, 30, 12, 0, 0).toISOString());
  // Kunci lama (tenggat 13:00) tidak tersisa.
  const oldKey = beforeKeys.find((key) => key.includes(':task:task-1:'));
  assert.ok(oldKey);
  assert.equal(after.some((item) => item.logicalKey === oldKey), false);
});

test('N11: logout/ganti akun -> pengingat akun lama dibatalkan, akun baru hanya miliknya', async () => {
  const state = makeState({
    tasks: [
      makeTask({ id: 'task-a', ownerUid: UID_A }),
      makeTask({ id: 'task-b', ownerUid: UID_B, title: 'Tugas B' }),
    ],
  });
  const harness = createHarness({ state, uid: UID_A });

  await harness.coordinator.sync();
  assert.deepEqual(
    harness.fake.activeScheduled().map((item) => item.data.ownerUid),
    [UID_A],
  );

  // Ganti akun ke B: generation naik.
  harness.session.uid = UID_B;
  harness.session.generation = 2;
  await harness.coordinator.sync();
  const afterSwitch = harness.fake.activeScheduled();
  assert.equal(afterSwitch.length, 1);
  assert.equal(afterSwitch[0].data.entityId, 'task-b');
  assert.equal(afterSwitch[0].data.ownerUid, UID_B);
  assert.equal(afterSwitch.some((item) => item.data.entityId === 'task-a'), false);

  // Logout: uid null -> semua pengingat dibatalkan.
  harness.session.uid = null;
  harness.session.generation = 3;
  const logoutResult = await harness.coordinator.sync();
  assert.equal(logoutResult.status.kind, 'no-session');
  assert.equal(logoutResult.scheduledCount, 0);
  assert.equal(harness.fake.activeScheduled().length, 0);
  assert.ok(harness.fake.cancelAllCalls() >= 3);
});

test('N12: generation berubah saat membaca izin -> hasil basi dibuang, tidak menjadwalkan/menulis status', async () => {
  const harness = createHarness({ state: makeState({ classes: [makeClass()] }) });
  let releasePermission: (() => void) | null = null;
  let gateReached = false;
  harness.fake.setPermissionGate(
    () =>
      new Promise<void>((resolve) => {
        gateReached = true;
        releasePermission = resolve;
      }),
  );

  const pending = harness.coordinator.sync();
  while (!gateReached) await new Promise((resolve) => setTimeout(resolve, 1));
  // Sesi berubah saat getPermission masih berjalan.
  harness.session.uid = UID_B;
  harness.session.generation = 2;
  releasePermission?.();
  harness.fake.setPermissionGate(null);
  const result = await pending;

  assert.equal(result.stale, true);
  assert.equal(result.status.kind, 'stale');
  assert.equal(result.scheduledCount, 0);
  assert.equal(harness.fake.scheduleCalls(), 0);
  assert.equal(harness.savedStatuses.length, 0, 'status basi tidak boleh ditulis');
  assert.equal(harness.statusEvents.length, 0);
  assert.equal(harness.fake.cancelAllCalls(), 1, 'sisa jadwal sesi lama dibatalkan');
  assert.equal(harness.coordinator.getStatus().kind, 'idle');
});

test('N12b: uid berubah di tengah penjadwalan -> penjadwalan berhenti, sisa dibatalkan, status tidak ditulis', async () => {
  const harness = createHarness({ state: makeState({ classes: [makeClass()] }) });
  harness.fake.setOnSchedule(() => {
    // Ganti akun tepat setelah notifikasi pertama akun lama mulai dijadwalkan.
    harness.session.uid = UID_B;
    harness.session.generation = 2;
  });

  const result = await harness.coordinator.sync();
  assert.equal(result.stale, true);
  assert.equal(result.status.kind, 'stale');
  assert.equal(result.scheduledCount, 0);
  assert.equal(harness.fake.scheduleCalls(), 1, 'tidak boleh lanjut menjadwalkan milik akun lama');
  assert.equal(harness.fake.activeScheduled().length, 0, 'jadwal yang sempat dibuat dibatalkan');
  assert.equal(harness.fake.cancelAllCalls(), 2, 'cancelAll awal + pembersihan hasil basi');
  assert.equal(harness.savedStatuses.length, 0);
  assert.equal(harness.coordinator.getStatus().kind, 'idle');
});

test('N12c: sync bersamaan diserialkan dan pemanggilan kedua memakai state terbaru', async () => {
  const harness = createHarness({ state: makeState({ classes: [] }) });
  let releasePermission: (() => void) | null = null;
  let gateReached = false;
  harness.fake.setPermissionGate(
    () =>
      new Promise<void>((resolve) => {
        gateReached = true;
        releasePermission = resolve;
      }),
  );

  const first = harness.coordinator.sync();
  const second = harness.coordinator.sync();
  // Panggilan kedua saat pertama masih antre digabung ke antrean yang sama.
  assert.equal(first, second);
  while (!gateReached) await new Promise((resolve) => setTimeout(resolve, 1));
  releasePermission?.();
  harness.fake.setPermissionGate(null);
  const [result1, result2] = await Promise.all([first, second]);
  assert.equal(result1.scheduledCount, 1);
  assert.equal(result2.scheduledCount, 1);
  assert.equal(harness.fake.maxConcurrentSchedules(), 1);

  // Setelah selesai, panggilan baru memakai state terbaru.
  harness.setState(makeState({ classes: [makeClass()] }));
  const third = await harness.coordinator.sync();
  assert.equal(third.scheduledCount, 1 + 8);
  assert.equal(harness.fake.activeScheduled().length, 1 + 8);
});

test('koordinator: kegagalan sebagian penjadwalan dilaporkan jujur, tidak diklaim sukses', async () => {
  const state = makeState({ classes: [] });
  const harness = createHarness({ state });
  const plan = await (async () => {
    const first = await harness.coordinator.sync();
    return first.status;
  })();
  assert.equal(plan.kind, 'scheduled');
  assert.equal(plan.scheduledCount, 1);

  harness.fake.setFailKeys(harness.fake.activeScheduled().map((item) => item.logicalKey));
  const result = await harness.coordinator.sync();
  assert.equal(result.status.kind, 'error');
  assert.equal(result.scheduledCount, 0);
  assert.equal(result.status.message, '1 pengingat gagal dijadwalkan.');
  assert.equal(result.status.plannedCount, 1);
});

test('koordinator: requestPermission dan refreshPermission meneruskan hasil OS ke penyimpanan', async () => {
  const harness = createHarness({ permission: 'default' });
  harness.fake.setRequestResult('granted');
  assert.equal(await harness.coordinator.requestPermission(), 'granted');
  assert.equal(harness.fake.events.includes('requestPermission'), true);

  harness.fake.setPermission('denied');
  assert.equal(await harness.coordinator.refreshPermission(), 'denied');
  assert.deepEqual(harness.savedPermissions, ['granted', 'denied']);
});

test('koordinator: tanpa sesi -> cancelAll dan status no-session', async () => {
  const harness = createHarness({ uid: null });
  const result = await harness.coordinator.sync();
  assert.equal(result.status.kind, 'no-session');
  assert.equal(result.scheduledCount, 0);
  assert.equal(harness.fake.scheduleCalls(), 0);
  assert.equal(harness.fake.cancelAllCalls(), 1);
  assert.equal(IDLE_REMINDER_STATUS.kind, 'idle');
});
