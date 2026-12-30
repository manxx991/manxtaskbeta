/**
 * Adapter penjadwal notifikasi lokal berbasis expo-notifications (Phase 7C).
 *
 * Modul expo-notifications disuntikkan lewat `module` agar adapter dapat diuji
 * dengan modul palsu di Node tanpa perangkat. Tidak ada push server/FCM (REM-01).
 */
import type {
  NotificationPermissionStatus,
  NotificationScheduler,
  ReminderNotificationData,
  ReminderNotificationRequest,
} from '@manxtask/application/ports';

export const REMINDER_CHANNEL_ID = 'reminders';
export const REMINDER_CHANNEL_NAME = 'Pengingat ManxTask';
export const REMINDER_CHANNEL_DESCRIPTION = 'Pengingat tugas dan jadwal ManxTask';

export const ANDROID_IMPORTANCE_HIGH = 6;
export const ANDROID_IMPORTANCE_DEFAULT = 5;

export interface ExpoNotificationBehaviorLike {
  shouldShowBanner: boolean;
  shouldShowList: boolean;
  shouldPlaySound: boolean;
  shouldSetBadge: boolean;
}

export interface ExpoNotificationHandlerLike {
  handleNotification: () => Promise<ExpoNotificationBehaviorLike>;
}

export interface ExpoNotificationChannelInputLike {
  name: string;
  importance: number;
  sound?: string | null;
  description?: string;
  enableVibrate?: boolean;
  vibrationPattern?: number[];
  showBadge?: boolean;
}

export interface ExpoNotificationPermissionsLike {
  granted?: boolean;
  status?: string;
  canAskAgain?: boolean;
}

export interface ExpoNotificationResponseLike {
  notification?: {
    request?: {
      identifier?: string;
      content?: {
        data?: Record<string, unknown> | null;
      };
    };
  };
}

export interface ExpoNotificationRequestInputLike {
  content: {
    title: string;
    body: string;
    sound?: string | null;
    data: Record<string, unknown>;
  };
  trigger: {
    type: string;
    date: Date;
    channelId: string;
  };
}

export interface ExpoNotificationsModule {
  setNotificationHandler(handler: ExpoNotificationHandlerLike | null): void;
  setNotificationChannelAsync?(
    channelId: string,
    channel: ExpoNotificationChannelInputLike,
  ): Promise<unknown>;
  getPermissionsAsync(): Promise<ExpoNotificationPermissionsLike>;
  requestPermissionsAsync(): Promise<ExpoNotificationPermissionsLike>;
  scheduleNotificationAsync(request: ExpoNotificationRequestInputLike): Promise<string>;
  cancelScheduledNotificationAsync(identifier: string): Promise<void>;
  cancelAllScheduledNotificationsAsync(): Promise<void>;
  getAllScheduledNotificationsAsync?(): Promise<Array<{ identifier: string }>>;
  addNotificationResponseReceivedListener?(
    listener: (response: ExpoNotificationResponseLike) => void,
  ): { remove(): void };
  getLastNotificationResponse?(): ExpoNotificationResponseLike | null;
  getLastNotificationResponseAsync?(): Promise<ExpoNotificationResponseLike | null>;
  clearLastNotificationResponse?(): void;
  clearLastNotificationResponseAsync?(): Promise<void>;
  AndroidImportance?: { HIGH?: number; DEFAULT?: number };
  SchedulableTriggerInputTypes?: { DATE?: string };
}

export interface ReminderNotificationResponse {
  logicalKey: string | null;
  identifier: string | null;
  data: ReminderNotificationData;
}

export interface ReminderNotificationScheduler extends NotificationScheduler {
  setup(): Promise<void>;
  subscribeResponses(listener: (response: ReminderNotificationResponse) => void): () => void;
  getLastResponse(): Promise<ReminderNotificationResponse | null>;
  clearLastResponse(): Promise<void>;
  getScheduledCount(): Promise<number | null>;
}

export interface CreateExpoNotificationSchedulerOptions {
  module: ExpoNotificationsModule;
}

/** Memetakan status izin expo-notifications ke 'granted' | 'denied' | 'default'. */
export function mapNotificationPermission(
  raw: ExpoNotificationPermissionsLike | null | undefined,
): NotificationPermissionStatus {
  if (!raw) return 'default';
  if (raw.granted === true) return 'granted';
  const status = typeof raw.status === 'string' ? raw.status.toLowerCase() : '';
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  return 'default';
}

/** Membaca payload `data` notifikasi dengan validasi ketat (tidak pernah melempar). */
export function parseReminderNotificationData(raw: unknown): ReminderNotificationData | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const entityType = value.entityType;
  const entityId = value.entityId;
  const ownerUid = value.ownerUid;
  if (entityType !== 'task' && entityType !== 'class') return null;
  if (typeof entityId !== 'string' || !entityId.trim()) return null;
  if (typeof ownerUid !== 'string' || !ownerUid.trim()) return null;
  return { entityType, entityId, ownerUid };
}

export function toReminderNotificationResponse(
  response: ExpoNotificationResponseLike | null | undefined,
): ReminderNotificationResponse | null {
  if (!response) return null;
  const request = response.notification?.request;
  const data = parseReminderNotificationData(request?.content?.data);
  if (!data) return null;
  const rawKey = request?.content?.data?.logicalKey;
  return {
    logicalKey: typeof rawKey === 'string' && rawKey ? rawKey : null,
    identifier: request?.identifier ?? null,
    data,
  };
}

export function createExpoNotificationScheduler(
  options: CreateExpoNotificationSchedulerOptions,
): ReminderNotificationScheduler {
  const expo = options.module;
  let setupPromise: Promise<void> | null = null;
  let handlerSet = false;

  const setup = (): Promise<void> => {
    if (setupPromise) return setupPromise;
    setupPromise = (async () => {
      if (!handlerSet) {
        expo.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });
        handlerSet = true;
      }
      if (typeof expo.setNotificationChannelAsync === 'function') {
        try {
          await expo.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
            name: REMINDER_CHANNEL_NAME,
            description: REMINDER_CHANNEL_DESCRIPTION,
            importance: expo.AndroidImportance?.HIGH ?? ANDROID_IMPORTANCE_HIGH,
            // Jangan kirim sound: 'default' ke setNotificationChannelAsync. expo-notifications
            // memperlakukan nilai sound apa pun sebagai nama file raw resource dan mencatat
            // error "Custom sound 'default' not found"; nilai tidak diisi = suara default sistem.
            enableVibrate: true,
            vibrationPattern: [0, 250, 250, 250],
            showBadge: true,
          });
        } catch {
          // Channel 'reminders' hanya dapat dibuat di Android/development build.
          // Di Expo Go SDK 58 setNotificationChannelAsync gagal (expo/expo#53907) dan
          // expo-notifications memakai channel fallback importance tinggi; penjadwalan tetap jalan.
        }
      }
    })().catch((error) => {
      setupPromise = null;
      throw error;
    });
    return setupPromise;
  };

  const getPermission = async (): Promise<NotificationPermissionStatus> => {
    try {
      return mapNotificationPermission(await expo.getPermissionsAsync());
    } catch {
      return 'default';
    }
  };

  const requestPermission = async (): Promise<NotificationPermissionStatus> => {
    try {
      return mapNotificationPermission(await expo.requestPermissionsAsync());
    } catch {
      return 'default';
    }
  };

  const schedule = async (request: ReminderNotificationRequest): Promise<string | null> => {
    const triggerDate = new Date(request.triggerAt);
    if (Number.isNaN(triggerDate.getTime())) return null;
    try {
      await setup();
    } catch {
      // Tetap coba jadwalkan: handler hanya memengaruhi tampilan saat aplikasi aktif.
    }
    try {
      const identifier = await expo.scheduleNotificationAsync({
        content: {
          title: request.title,
          body: request.body,
          sound: 'default',
          data: {
            entityType: request.data.entityType,
            entityId: request.data.entityId,
            ownerUid: request.data.ownerUid,
            logicalKey: request.logicalKey,
          },
        },
        trigger: {
          type: expo.SchedulableTriggerInputTypes?.DATE ?? 'date',
          date: triggerDate,
          channelId: REMINDER_CHANNEL_ID,
        },
      });
      return typeof identifier === 'string' && identifier ? identifier : null;
    } catch {
      return null;
    }
  };

  const cancelAll = async (): Promise<void> => {
    await expo.cancelAllScheduledNotificationsAsync();
  };

  const getScheduledCount = async (): Promise<number | null> => {
    if (typeof expo.getAllScheduledNotificationsAsync !== 'function') return null;
    try {
      const list = await expo.getAllScheduledNotificationsAsync();
      return Array.isArray(list) ? list.length : null;
    } catch {
      return null;
    }
  };

  const subscribeResponses = (
    listener: (response: ReminderNotificationResponse) => void,
  ): (() => void) => {
    if (typeof expo.addNotificationResponseReceivedListener !== 'function') return () => {};
    const subscription = expo.addNotificationResponseReceivedListener((response) => {
      const parsed = toReminderNotificationResponse(response);
      if (parsed) listener(parsed);
    });
    return () => {
      try {
        subscription.remove();
      } catch {
        // Subscription sudah dilepas.
      }
    };
  };

  const getLastResponse = async (): Promise<ReminderNotificationResponse | null> => {
    try {
      if (typeof expo.getLastNotificationResponse === 'function') {
        return toReminderNotificationResponse(expo.getLastNotificationResponse());
      }
      if (typeof expo.getLastNotificationResponseAsync === 'function') {
        return toReminderNotificationResponse(await expo.getLastNotificationResponseAsync());
      }
      return null;
    } catch {
      return null;
    }
  };

  const clearLastResponse = async (): Promise<void> => {
    try {
      if (typeof expo.clearLastNotificationResponse === 'function') {
        expo.clearLastNotificationResponse();
        return;
      }
      if (typeof expo.clearLastNotificationResponseAsync === 'function') {
        await expo.clearLastNotificationResponseAsync();
      }
    } catch {
      // Tidak fatal: respons yang sama tidak akan dipakai lagi karena store sudah memprosesnya.
    }
  };

  return {
    setup,
    getPermission,
    requestPermission,
    schedule,
    cancelAll,
    getScheduledCount,
    subscribeResponses,
    getLastResponse,
    clearLastResponse,
  };
}
