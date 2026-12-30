import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ReminderNotificationRequest } from '../../src/application/ports';
import {
  ANDROID_IMPORTANCE_HIGH,
  REMINDER_CHANNEL_ID,
  REMINDER_CHANNEL_NAME,
  createExpoNotificationScheduler,
  mapNotificationPermission,
  parseReminderNotificationData,
  toReminderNotificationResponse,
  type ExpoNotificationHandlerLike,
  type ExpoNotificationRequestInputLike,
  type ExpoNotificationResponseLike,
  type ExpoNotificationsModule,
} from '../src/platform/notificationScheduler';

const UID = 'user-a';

function makeRequest(overrides: Partial<ReminderNotificationRequest> = {}): ReminderNotificationRequest {
  return {
    logicalKey: 'manxtask-reminder-v1:user-a:task:task-1:180:2026-12-30T10:00:00.000Z',
    title: 'Pengingat tugas: Tugas satu',
    body: 'Tenggat 30 Des 2026 pukul 13.00 (3 jam sebelum).',
    triggerAt: '2026-12-30T10:00:00.000Z',
    data: { entityType: 'task', entityId: 'task-1', ownerUid: UID },
    ...overrides,
  };
}

function createFakeExpo(overrides: Partial<ExpoNotificationsModule> = {}) {
  const calls = {
    handlers: [] as Array<ExpoNotificationHandlerLike | null>,
    channels: [] as Array<{ id: string; channel: Record<string, unknown> }>,
    scheduled: [] as ExpoNotificationRequestInputLike[],
    cancelAll: 0,
    cancelIds: [] as string[],
    clearLastSync: 0,
    clearLastAsync: 0,
    listenersAttached: 0,
    listenersRemoved: 0,
  };
  const responses: Array<(response: ExpoNotificationResponseLike) => void> = [];
  let lastResponse: ExpoNotificationResponseLike | null = null;

  const module: ExpoNotificationsModule = {
    setNotificationHandler: (handler) => {
      calls.handlers.push(handler);
    },
    setNotificationChannelAsync: async (id, channel) => {
      calls.channels.push({ id, channel: channel as unknown as Record<string, unknown> });
      return null;
    },
    getPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
    requestPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
    scheduleNotificationAsync: async (request) => {
      calls.scheduled.push(request);
      return `notif-${calls.scheduled.length}`;
    },
    cancelScheduledNotificationAsync: async (identifier) => {
      calls.cancelIds.push(identifier);
    },
    cancelAllScheduledNotificationsAsync: async () => {
      calls.cancelAll += 1;
    },
    getAllScheduledNotificationsAsync: async () =>
      calls.scheduled.map((_, index) => ({ identifier: `notif-${index + 1}` })),
    addNotificationResponseReceivedListener: (listener) => {
      calls.listenersAttached += 1;
      responses.push(listener);
      return {
        remove: () => {
          calls.listenersRemoved += 1;
        },
      };
    },
    getLastNotificationResponse: () => lastResponse,
    clearLastNotificationResponse: () => {
      calls.clearLastSync += 1;
      lastResponse = null;
    },
    AndroidImportance: { HIGH: ANDROID_IMPORTANCE_HIGH },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    ...overrides,
  };

  return {
    module,
    calls,
    emitResponse: (response: ExpoNotificationResponseLike) => {
      for (const listener of responses) listener(response);
    },
    setLastResponse: (response: ExpoNotificationResponseLike | null) => {
      lastResponse = response;
    },
  };
}

test('notificationScheduler: memetakan izin granted/denied/default dengan jujur', async () => {
  assert.equal(mapNotificationPermission({ granted: true, status: 'granted' }), 'granted');
  assert.equal(mapNotificationPermission({ granted: false, status: 'denied' }), 'denied');
  assert.equal(mapNotificationPermission({ granted: false, status: 'undetermined' }), 'default');
  assert.equal(mapNotificationPermission({}), 'default');
  assert.equal(mapNotificationPermission(null), 'default');

  const fake = createFakeExpo({
    getPermissionsAsync: async () => ({ granted: false, status: 'denied' }),
    requestPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  });
  const scheduler = createExpoNotificationScheduler({ module: fake.module });
  assert.equal(await scheduler.getPermission(), 'denied');
  assert.equal(await scheduler.requestPermission(), 'granted');
});

test('notificationScheduler: setup memasang handler dan channel reminders sekali', async () => {
  const fake = createFakeExpo();
  const scheduler = createExpoNotificationScheduler({ module: fake.module });

  await scheduler.setup();
  await scheduler.setup();

  assert.equal(fake.calls.handlers.length, 1);
  const handler = fake.calls.handlers[0];
  assert.ok(handler);
  const behavior = await handler.handleNotification();
  assert.deepEqual(behavior, {
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  });

  assert.equal(fake.calls.channels.length, 1);
  assert.equal(fake.calls.channels[0].id, REMINDER_CHANNEL_ID);
  assert.equal(fake.calls.channels[0].id, 'reminders');
  assert.equal(fake.calls.channels[0].channel.name, REMINDER_CHANNEL_NAME);
  assert.equal(fake.calls.channels[0].channel.name, 'Pengingat ManxTask');
  assert.equal(fake.calls.channels[0].channel.importance, ANDROID_IMPORTANCE_HIGH);
  assert.equal(fake.calls.channels[0].channel.importance, 6);
  // sound tidak dikirim agar expo-notifications memakai suara default sistem tanpa error
  // "Custom sound 'default' not found" (lihat NotificationChannelManagerModule.kt).
  assert.equal('sound' in fake.calls.channels[0].channel, false);
});

test('notificationScheduler: schedule mengirim payload data, trigger tanggal, channel, dan mengembalikan id', async () => {
  const fake = createFakeExpo();
  const scheduler = createExpoNotificationScheduler({ module: fake.module });

  const request = makeRequest();
  const identifier = await scheduler.schedule(request);

  assert.equal(identifier, 'notif-1');
  assert.equal(fake.calls.scheduled.length, 1);
  const sent = fake.calls.scheduled[0];
  assert.equal(sent.content.title, request.title);
  assert.equal(sent.content.body, request.body);
  assert.equal(sent.content.sound, 'default');
  assert.deepEqual(sent.content.data, {
    entityType: 'task',
    entityId: 'task-1',
    ownerUid: UID,
    logicalKey: request.logicalKey,
  });
  assert.equal(sent.trigger.type, 'date');
  assert.equal(sent.trigger.channelId, 'reminders');
  assert.equal(sent.trigger.date.getTime(), new Date(request.triggerAt).getTime());
});

test('notificationScheduler: schedule menolak trigger tidak valid dan tidak melempar saat modul gagal', async () => {
  const fake = createFakeExpo();
  const scheduler = createExpoNotificationScheduler({ module: fake.module });

  assert.equal(await scheduler.schedule(makeRequest({ triggerAt: 'bukan-tanggal' })), null);
  assert.equal(fake.calls.scheduled.length, 0);

  const failing = createExpoNotificationScheduler({
    module: createFakeExpo({
      scheduleNotificationAsync: async () => {
        throw new Error('native error');
      },
    }).module,
  });
  assert.equal(await failing.schedule(makeRequest()), null);
});

test('notificationScheduler: cancelAll dan getScheduledCount bekerja', async () => {
  const fake = createFakeExpo();
  const scheduler = createExpoNotificationScheduler({ module: fake.module });

  assert.equal(await scheduler.getScheduledCount(), 0);
  await scheduler.schedule(makeRequest());
  await scheduler.schedule(makeRequest({ logicalKey: 'key-2' }));
  assert.equal(await scheduler.getScheduledCount(), 2);

  await scheduler.cancelAll();
  assert.equal(fake.calls.cancelAll, 1);

  const withoutList = createExpoNotificationScheduler({
    module: createFakeExpo({ getAllScheduledNotificationsAsync: undefined }).module,
  });
  assert.equal(await withoutList.getScheduledCount(), null);
});

test('notificationScheduler: payload data tidak valid ditolak tanpa melempar', () => {
  assert.deepEqual(parseReminderNotificationData({ entityType: 'task', entityId: 't1', ownerUid: UID }), {
    entityType: 'task',
    entityId: 't1',
    ownerUid: UID,
  });
  assert.equal(parseReminderNotificationData(null), null);
  assert.equal(parseReminderNotificationData('task'), null);
  assert.equal(parseReminderNotificationData({ entityType: 'lain', entityId: 't1', ownerUid: UID }), null);
  assert.equal(parseReminderNotificationData({ entityType: 'task', entityId: '', ownerUid: UID }), null);
  assert.equal(parseReminderNotificationData({ entityType: 'task', entityId: 't1', ownerUid: '' }), null);
});

test('notificationScheduler: subscribeResponses meneruskan data deep link dan berhenti saat unsubscribe', () => {
  const fake = createFakeExpo();
  const scheduler = createExpoNotificationScheduler({ module: fake.module });
  const received: Array<{ entityType: string; entityId: string; ownerUid: string }> = [];
  const unsubscribe = scheduler.subscribeResponses((response) => {
    received.push(response.data);
  });

  fake.emitResponse({
    notification: {
      request: {
        identifier: 'notif-1',
        content: {
          data: {
            entityType: 'task',
            entityId: 'task-1',
            ownerUid: UID,
            logicalKey: 'key-1',
          },
        },
      },
    },
  });
  fake.emitResponse({ notification: { request: { content: { data: { entityType: 'task' } } } } });

  assert.deepEqual(received, [{ entityType: 'task', entityId: 'task-1', ownerUid: UID }]);
  assert.equal(fake.calls.listenersAttached, 1);
  unsubscribe();
  assert.equal(fake.calls.listenersRemoved, 1);
});

test('notificationScheduler: cold start membaca getLastNotificationResponse (sinkron) lalu clear', async () => {
  const fake = createFakeExpo();
  const scheduler = createExpoNotificationScheduler({ module: fake.module });
  fake.setLastResponse({
    notification: {
      request: {
        identifier: 'notif-cold',
        content: {
          data: { entityType: 'class', entityId: 'class-1', ownerUid: UID, logicalKey: 'cold-key' },
        },
      },
    },
  });

  const response = await scheduler.getLastResponse();
  assert.ok(response);
  assert.equal(response.identifier, 'notif-cold');
  assert.equal(response.logicalKey, 'cold-key');
  assert.deepEqual(response.data, { entityType: 'class', entityId: 'class-1', ownerUid: UID });

  await scheduler.clearLastResponse();
  assert.equal(fake.calls.clearLastSync, 1);
  assert.equal(await scheduler.getLastResponse(), null);
});

test('notificationScheduler: fallback ke getLastNotificationResponseAsync dan clear async bila API sinkron tidak ada', async () => {
  let cleared = 0;
  const fake = createFakeExpo({
    getLastNotificationResponse: undefined,
    clearLastNotificationResponse: undefined,
    getLastNotificationResponseAsync: async () => ({
      notification: {
        request: {
          identifier: 'notif-async',
          content: {
            data: { entityType: 'task', entityId: 'task-9', ownerUid: UID, logicalKey: 'async-key' },
          },
        },
      },
    }),
    clearLastNotificationResponseAsync: async () => {
      cleared += 1;
    },
  });
  const scheduler = createExpoNotificationScheduler({ module: fake.module });
  const response = await scheduler.getLastResponse();
  assert.ok(response);
  assert.equal(response.identifier, 'notif-async');
  assert.equal(response.logicalKey, 'async-key');
  await scheduler.clearLastResponse();
  assert.equal(cleared, 1);
});

test('notificationScheduler: respons tanpa data aplikasi diabaikan', () => {
  assert.equal(toReminderNotificationResponse(null), null);
  assert.equal(
    toReminderNotificationResponse({
      notification: { request: { identifier: 'x', content: { data: { foo: 'bar' } } } },
    }),
    null,
  );
});
