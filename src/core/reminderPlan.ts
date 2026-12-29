/**
 * Rencana pengingat murni untuk notifikasi lokal (Phase 7C).
 *
 * Semua waktu memakai zona waktu lokal perangkat: `Date` lokal dibentuk dari
 * `weekday` + `startLocalTime` kelas, lalu dikirim ke adapter sebagai ISO 8601.
 * Tidak ada impor paket platform di sini; adapter native hanya mengonversi
 * `ReminderNotificationRequest` menjadi notifikasi OS.
 */
import { formatDateShort, formatTime, weekdayName } from './format';
import { formatReminderLabel, reminderAt } from './reminders';
import type { AppState, WeeklyClass } from './types';

export type NotificationPermissionStatus = 'granted' | 'denied' | 'default';
export type ReminderEntityType = 'task' | 'class';

export interface ReminderNotificationData {
  entityType: ReminderEntityType;
  entityId: string;
  ownerUid: string;
}

export interface ReminderNotificationRequest {
  /** Kunci deterministik: satu trigger + lead minutes + entitas = satu notifikasi. */
  logicalKey: string;
  title: string;
  body: string;
  /** ISO 8601 UTC dari waktu lokal pengingat; adapter mengubahnya kembali ke Date. */
  triggerAt: string;
  data: ReminderNotificationData;
}

export type ReminderScheduleKind =
  | 'idle'
  | 'no-session'
  | 'disabled'
  | 'permission-required'
  | 'permission-denied'
  | 'scheduled'
  | 'stale'
  | 'error';

export interface ReminderScheduleStatus {
  kind: ReminderScheduleKind;
  permission: NotificationPermissionStatus;
  remindersEnabled: boolean;
  scheduledCount: number;
  plannedCount: number;
  updatedAt: string;
  message: string | null;
}

/** Jumlah pertemuan mingguan ke depan yang dijadwalkan per kelas. */
export const CLASS_REMINDER_OCCURRENCES = 8;

export const REMINDER_LOGICAL_KEY_PREFIX = 'manxtask-reminder-v1';

export const REMINDER_NOTIFICATION_ACTIVE_NOTE =
  'Pengingat akan dikirim sebagai notifikasi lokal di perangkat ini.';

export const REMINDER_NOTIFICATION_GRANTED_DISABLED_NOTE =
  'Izin notifikasi aktif, tetapi pengingat sedang nonaktif. Aktifkan di Pengingat pada Pengaturan.';

export const REMINDER_NOTIFICATION_INACTIVE_NOTE =
  'Pengingat belum aktif. Buka Pengingat di Pengaturan untuk mengizinkan notifikasi.';

export const REMINDER_PERMISSION_LABELS: Record<NotificationPermissionStatus, string> = {
  granted: 'Diizinkan',
  denied: 'Ditolak',
  default: 'Belum diminta',
};

export function notificationPermissionLabel(status: NotificationPermissionStatus): string {
  return REMINDER_PERMISSION_LABELS[status] ?? REMINDER_PERMISSION_LABELS.default;
}

/** Catatan jujur untuk form/detail: hanya menyebut aktif bila izin OS dan saklar global aktif. */
export function reminderNotificationNote(
  permission: NotificationPermissionStatus,
  remindersEnabled: boolean,
): string {
  if (permission === 'granted') {
    return remindersEnabled
      ? REMINDER_NOTIFICATION_ACTIVE_NOTE
      : REMINDER_NOTIFICATION_GRANTED_DISABLED_NOTE;
  }
  return REMINDER_NOTIFICATION_INACTIVE_NOTE;
}

/** 'HH:MM' 24 jam -> jam/menit; null bila tidak valid. */
export function parseLocalTime(value: string): { hours: number; minutes: number } | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

/**
 * Pertemuan mingguan berikutnya untuk satu kelas, dimulai dari pertemuan pertama
 * yang waktu mulainya masih di masa depan (`> now`), dalam zona waktu lokal perangkat.
 * Mengembalikan paling banyak `count` Date.
 */
export function nextClassOccurrences(item: WeeklyClass, now: Date, count: number): Date[] {
  if (!Number.isInteger(count) || count <= 0) return [];
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return [];
  const time = parseLocalTime(item.startLocalTime);
  if (!time) return [];
  const weekday = item.weekday;
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return [];

  const probe = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    time.hours,
    time.minutes,
    0,
    0,
  );
  probe.setDate(probe.getDate() + ((weekday - probe.getDay() + 7) % 7));
  while (probe.getTime() <= nowMs) probe.setDate(probe.getDate() + 7);

  const result: Date[] = [];
  while (result.length < count) {
    result.push(new Date(probe.getTime()));
    probe.setDate(probe.getDate() + 7);
  }
  return result;
}

/** Kunci logis deterministik untuk deduplikasi REM-05. */
export function logicalReminderKey(
  ownerUid: string,
  entityType: ReminderEntityType,
  entityId: string,
  triggerAt: string,
  leadMinutes: number,
): string {
  return `${REMINDER_LOGICAL_KEY_PREFIX}:${ownerUid}:${entityType}:${entityId}:${leadMinutes}:${triggerAt}`;
}

function validLead(value: number | undefined | null): number | null {
  if (value === undefined || value === null) return null;
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

function subjectLabel(state: AppState, subjectId: string, uid: string): string {
  const row = state.subjects.find(
    (subject) => subject.id === subjectId && subject.ownerUid === uid && !subject.deletedAt,
  );
  const name = row?.name?.trim();
  return name ? name : 'Kelas';
}

/**
 * Daftar pengingat yang seharusnya aktif untuk akun `uid` pada waktu `now`.
 * Kosong bila pengingat global nonaktif (`settings.remindersEnabled !== true`).
 */
export function buildReminderPlan(
  state: AppState,
  uid: string,
  now: Date,
): ReminderNotificationRequest[] {
  if (!state || !uid) return [];
  if (state.settings?.remindersEnabled !== true) return [];
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return [];

  const requests: ReminderNotificationRequest[] = [];

  for (const task of state.tasks) {
    if (task.ownerUid !== uid || task.deletedAt) continue;
    if (task.status === 'selesai') continue;
    const lead = validLead(task.reminderLeadMinutes);
    if (lead === null) continue;
    const at = reminderAt(task.dueAt, lead);
    if (!at || at.getTime() <= nowMs) continue; // TSK-07: tidak menjadwalkan waktu yang sudah lewat.
    const triggerAt = at.toISOString();
    requests.push({
      logicalKey: logicalReminderKey(uid, 'task', task.id, triggerAt, lead),
      title: `Pengingat tugas: ${task.title}`,
      body: `Tenggat ${formatDateShort(task.dueAt)} pukul ${formatTime(new Date(task.dueAt))} (${formatReminderLabel(lead)}).`,
      triggerAt,
      data: { entityType: 'task', entityId: task.id, ownerUid: uid },
    });
  }

  for (const item of state.classes) {
    if (item.ownerUid !== uid || item.deletedAt) continue;
    const lead = validLead(item.reminderLeadMinutes);
    if (lead === null) continue;
    const label = subjectLabel(state, item.subjectId, uid);
    const room = item.room?.trim();
    let added = 0;
    // Ambil satu ekstra karena pertemuan terdekat bisa sudah lewat waktu pengingatnya.
    const occurrences = nextClassOccurrences(item, now, CLASS_REMINDER_OCCURRENCES + 1);
    for (const occurrence of occurrences) {
      if (added >= CLASS_REMINDER_OCCURRENCES) break;
      const triggerMs = occurrence.getTime() - lead * 60_000;
      if (triggerMs <= nowMs) continue;
      const triggerAt = new Date(triggerMs).toISOString();
      requests.push({
        logicalKey: logicalReminderKey(uid, 'class', item.id, triggerAt, lead),
        title: `Pengingat jadwal: ${label}`,
        body: `${weekdayName(item.weekday)} ${item.startLocalTime}–${item.endLocalTime}${room ? ` • ${room}` : ''} (${formatReminderLabel(lead)}).`,
        triggerAt,
        data: { entityType: 'class', entityId: item.id, ownerUid: uid },
      });
      added += 1;
    }
  }

  requests.sort((a, b) => {
    const diff = new Date(a.triggerAt).getTime() - new Date(b.triggerAt).getTime();
    return diff !== 0 ? diff : a.logicalKey.localeCompare(b.logicalKey);
  });
  return requests;
}

/** Sidik lengkap satu request untuk mendeteksi perubahan isi pada kunci logis yang sama. */
export function reminderRequestSignature(request: ReminderNotificationRequest): string {
  return JSON.stringify([
    request.logicalKey,
    request.title,
    request.body,
    request.triggerAt,
    request.data.entityType,
    request.data.entityId,
    request.data.ownerUid,
  ]);
}

export interface ReminderPlanDiff {
  toSchedule: ReminderNotificationRequest[];
  toCancel: ReminderNotificationRequest[];
  unchanged: ReminderNotificationRequest[];
}

/**
 * Selisih rencana yang diinginkan vs yang sudah terjadwal. Idempoten: rencana yang
 * sama persis menghasilkan `toSchedule` dan `toCancel` kosong.
 */
export function diffReminderPlan(
  desired: readonly ReminderNotificationRequest[],
  previouslyScheduled: readonly ReminderNotificationRequest[],
): ReminderPlanDiff {
  const previousByKey = new Map<string, ReminderNotificationRequest>();
  for (const item of previouslyScheduled) previousByKey.set(item.logicalKey, item);
  const desiredByKey = new Map<string, ReminderNotificationRequest>();
  for (const item of desired) desiredByKey.set(item.logicalKey, item);

  const toSchedule: ReminderNotificationRequest[] = [];
  const unchanged: ReminderNotificationRequest[] = [];
  for (const item of desired) {
    const previous = previousByKey.get(item.logicalKey);
    if (previous && reminderRequestSignature(previous) === reminderRequestSignature(item)) {
      unchanged.push(item);
    } else {
      toSchedule.push(item);
    }
  }
  const toCancel = previouslyScheduled.filter((item) => {
    const next = desiredByKey.get(item.logicalKey);
    return !next || reminderRequestSignature(next) !== reminderRequestSignature(item);
  });
  return { toSchedule, toCancel, unchanged };
}

/** Rute detail untuk satu data notifikasi. */
export function reminderTargetPath(data: ReminderNotificationData): string {
  const id = encodeURIComponent(data.entityId);
  return data.entityType === 'task' ? `/taskDetail?id=${id}` : `/classDetail?id=${id}`;
}

export interface ReminderTargetResolution {
  ok: boolean;
  path: string;
  message: string | null;
}

/**
 * Resolusi tap notifikasi (REM-04): hanya membuka entitas milik akun aktif yang masih ada.
 * Entitas terhapus/tidak ditemukan menghasilkan pesan jelas berbahasa Indonesia.
 */
export function resolveReminderTarget(
  state: AppState,
  uid: string | null,
  data: ReminderNotificationData,
): ReminderTargetResolution {
  const path = reminderTargetPath(data);
  const taskMessage = 'Tugas ini sudah dihapus.';
  const classMessage = 'Jadwal ini sudah dihapus.';
  if (!uid) {
    return { ok: false, path, message: 'Masuk terlebih dahulu untuk membuka pengingat ini.' };
  }
  if (data.ownerUid !== uid) {
    return {
      ok: false,
      path,
      message:
        data.entityType === 'task'
          ? 'Tugas ini tidak tersedia untuk akun yang aktif.'
          : 'Jadwal ini tidak tersedia untuk akun yang aktif.',
    };
  }
  const exists =
    data.entityType === 'task'
      ? state.tasks.some(
          (task) => task.id === data.entityId && task.ownerUid === uid && !task.deletedAt,
        )
      : state.classes.some(
          (item) => item.id === data.entityId && item.ownerUid === uid && !item.deletedAt,
        );
  if (!exists) {
    return { ok: false, path, message: data.entityType === 'task' ? taskMessage : classMessage };
  }
  return { ok: true, path, message: null };
}

/**
 * Sidik data yang memengaruhi rencana pengingat untuk akun aktif. Dipakai provider
 * untuk memicu penjadwalan ulang setelah commit, pull, atau resolusi konflik.
 */
export function reminderPlanFingerprint(state: AppState, uid: string | null): string {
  if (!uid) return 'no-session';
  const tasks = state.tasks
    .filter((task) => task.ownerUid === uid)
    .map((task) => [
      task.id,
      task.title,
      task.dueAt,
      task.status,
      task.deletedAt ?? '',
      task.reminderLeadMinutes ?? 0,
    ]);
  const classes = state.classes
    .filter((item) => item.ownerUid === uid)
    .map((item) => [
      item.id,
      item.subjectId,
      item.weekday,
      item.startLocalTime,
      item.endLocalTime,
      item.room ?? '',
      item.deletedAt ?? '',
      item.reminderLeadMinutes ?? 0,
    ]);
  const subjects = state.subjects
    .filter((subject) => subject.ownerUid === uid)
    .map((subject) => [subject.id, subject.name, subject.deletedAt ?? '']);
  return JSON.stringify([
    state.settings?.remindersEnabled === true,
    tasks,
    classes,
    subjects,
  ]);
}
