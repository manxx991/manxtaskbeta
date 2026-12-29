/**
 * Satu sumber pilihan dan format label pengingat untuk web dan native.
 * Nilai disimpan di field `reminderLeadMinutes` (menit sebelum tenggat/kelas).
 * Nilai lama (mis. 15/30/60 untuk tugas, 10 untuk jadwal) tetap dapat dibaca
 * dan dipertahankan tanpa migrasi diam-diam.
 */

export interface ReminderOption {
  value: number;
  label: string;
}

export const REMINDER_DISABLED_LABEL = 'Nonaktif';

export const REMINDER_NOTIFICATION_NOTE =
  'Pengingat dikirim sebagai notifikasi lokal di perangkat setelah izin notifikasi diberikan. Atur izin dan saklar global di layar Pengingat.';

/** Pilihan pengingat tugas yang berlaku (disetujui pengguna 24 Desember 2026). */
export const TASK_REMINDER_OPTIONS: readonly ReminderOption[] = [
  { value: 180, label: '3 jam sebelum' },
  { value: 360, label: '6 jam sebelum' },
  { value: 1440, label: '1 hari sebelum' },
  { value: 2880, label: '2 hari sebelum' },
  { value: 4320, label: '3 hari sebelum' },
];

/** Pilihan lama tugas yang masih valid untuk data lama. */
export const TASK_LEGACY_REMINDER_OPTIONS: readonly ReminderOption[] = [
  { value: 15, label: '15 menit sebelum' },
  { value: 30, label: '30 menit sebelum' },
  { value: 60, label: '1 jam sebelum' },
];

/** Usulan pilihan pengingat jadwal (preferensi saja; pengiriman notifikasi belum ada). */
export const SCHEDULE_REMINDER_OPTIONS: readonly ReminderOption[] = [
  { value: 5, label: '5 menit sebelum' },
  { value: 15, label: '15 menit sebelum' },
  { value: 30, label: '30 menit sebelum' },
  { value: 60, label: '1 jam sebelum' },
  { value: 120, label: '2 jam sebelum' },
];

/** Pilihan lama jadwal pada prototipe web yang masih valid untuk data lama. */
export const SCHEDULE_LEGACY_REMINDER_OPTIONS: readonly ReminderOption[] = [
  { value: 10, label: '10 menit sebelum' },
  { value: 30, label: '30 menit sebelum' },
];

export const MAX_TASK_REMINDER_MINUTES = 4320;
export const MAX_SCHEDULE_REMINDER_MINUTES = 120;
export const LEGACY_ALLOWED_LABEL_SUFFIX = ' (nilai lama)';

/** Format label menit/jam/hari; 0/undefined -> Nonaktif. */
export function formatReminderLabel(minutes?: number | null): string {
  if (
    minutes === null ||
    minutes === undefined ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    return REMINDER_DISABLED_LABEL;
  }
  if (minutes % 1440 === 0) return `${minutes / 1440} hari sebelum`;
  if (minutes % 60 === 0) return `${minutes / 60} jam sebelum`;
  return `${minutes} menit sebelum`;
}

function legacyChoice(minutes: number): ReminderOption {
  return { value: minutes, label: `${formatReminderLabel(minutes)}${LEGACY_ALLOWED_LABEL_SUFFIX}` };
}

/** Pilihan form tugas: Nonaktif + pilihan baru + nilai lama saat edit. */
export function taskReminderChoices(currentMinutes?: number | null): ReminderOption[] {
  const choices: ReminderOption[] = [
    { value: 0, label: REMINDER_DISABLED_LABEL },
    ...TASK_REMINDER_OPTIONS,
  ];
  if (
    currentMinutes !== null &&
    currentMinutes !== undefined &&
    currentMinutes > 0 &&
    !choices.some((option) => option.value === currentMinutes)
  ) {
    choices.push(legacyChoice(currentMinutes));
  }
  return choices;
}

/** Pilihan form jadwal: Nonaktif + pilihan jadwal + nilai lama saat edit. */
export function scheduleReminderChoices(currentMinutes?: number | null): ReminderOption[] {
  const choices: ReminderOption[] = [
    { value: 0, label: REMINDER_DISABLED_LABEL },
    ...SCHEDULE_REMINDER_OPTIONS,
  ];
  if (
    currentMinutes !== null &&
    currentMinutes !== undefined &&
    currentMinutes > 0 &&
    !choices.some((option) => option.value === currentMinutes)
  ) {
    choices.push(legacyChoice(currentMinutes));
  }
  return choices;
}

/** Nilai pengingat tugas valid: Nonaktif, pilihan baru, atau nilai lama yang sedang diedit. */
export function isTaskReminderChoice(minutes: number, legacyValue?: number | null): boolean {
  if (!Number.isFinite(minutes) || minutes < 0) return false;
  if (minutes === 0) return true;
  if (TASK_REMINDER_OPTIONS.some((option) => option.value === minutes)) return true;
  return legacyValue !== null && legacyValue !== undefined && minutes === legacyValue;
}

/** Nilai pengingat jadwal valid: Nonaktif, pilihan jadwal, atau nilai lama yang sedang diedit. */
export function isScheduleReminderChoice(minutes: number, legacyValue?: number | null): boolean {
  if (!Number.isFinite(minutes) || minutes < 0) return false;
  if (minutes === 0) return true;
  if (SCHEDULE_REMINDER_OPTIONS.some((option) => option.value === minutes)) return true;
  return legacyValue !== null && legacyValue !== undefined && minutes === legacyValue;
}

/** Waktu pengingat = tenggat/kelas dikurangi lead minutes; null bila nonaktif/tidak valid. */
export function reminderAt(dateIso: string, leadMinutes?: number | null): Date | null {
  if (
    leadMinutes === null ||
    leadMinutes === undefined ||
    !Number.isFinite(leadMinutes) ||
    leadMinutes <= 0
  ) {
    return null;
  }
  const target = new Date(dateIso);
  if (Number.isNaN(target.getTime())) return null;
  return new Date(target.getTime() - leadMinutes * 60_000);
}

/** true bila waktu pengingat sudah terlewati dibanding `now`. */
export function isReminderTimePassed(
  dateIso: string,
  leadMinutes?: number | null,
  now: Date = new Date(),
): boolean {
  const at = reminderAt(dateIso, leadMinutes);
  if (!at) return false;
  return at.getTime() < now.getTime();
}
