/**
 * Koordinator penjadwalan pengingat lokal (Phase 7C).
 *
 * Serialisasi: seluruh pemanggilan `sync()` masuk antrean berurutan sehingga tidak
 * pernah ada dua proses penjadwalan paralel (REM-05). Bila uid atau generation sesi
 * berubah di tengah proses, hasil lama dibuang dan tidak pernah ditulis sebagai jadwal
 * akun lama (prinsip sama dengan CommitQueue / sessionGenerationRef Phase 7B).
 */
import type {
  NotificationPermissionStatus,
  NotificationScheduler,
} from '@manxtask/application/ports';
import {
  buildReminderPlan,
  type ReminderScheduleKind,
  type ReminderScheduleStatus,
} from '@manxtask/core/reminderPlan';
import type { AppState } from '@manxtask/core/types';

export interface ReminderSessionSnapshot {
  uid: string | null;
  generation: number;
}

export interface ReminderCoordinatorDeps {
  scheduler: NotificationScheduler;
  getState: () => AppState;
  getSession: () => ReminderSessionSnapshot;
  now?: () => Date;
  /** Mencerminkan izin OS ke device_state.notificationPermission (opsional). */
  savePermission?: (permission: NotificationPermissionStatus) => unknown;
  /** Menyimpan status terakhir ke device_state (opsional, tidak dipanggil untuk hasil basi). */
  saveStatus?: (status: ReminderScheduleStatus) => unknown;
  onStatus?: (status: ReminderScheduleStatus) => void;
}

export interface ReminderSyncResult {
  status: ReminderScheduleStatus;
  scheduledCount: number;
  plannedCount: number;
  stale: boolean;
}

export interface ReminderCoordinator {
  /** Sinkronkan jadwal notifikasi dengan state + izin OS terbaru (berurutan, idempoten). */
  sync(): Promise<ReminderSyncResult>;
  /** Minta izin notifikasi ke OS secara eksplisit (hanya dipanggil dari aksi pengguna). */
  requestPermission(): Promise<NotificationPermissionStatus>;
  /** Baca ulang izin OS tanpa memunculkan dialog. */
  refreshPermission(): Promise<NotificationPermissionStatus>;
  /** Status terakhir yang diterbitkan koordinator. */
  getStatus(): ReminderScheduleStatus;
}

export const IDLE_REMINDER_STATUS: ReminderScheduleStatus = {
  kind: 'idle',
  permission: 'default',
  remindersEnabled: false,
  scheduledCount: 0,
  plannedCount: 0,
  updatedAt: '',
  message: null,
};

function makeStatus(
  kind: ReminderScheduleKind,
  permission: NotificationPermissionStatus,
  remindersEnabled: boolean,
  plannedCount: number,
  scheduledCount: number,
  updatedAt: string,
  message: string | null = null,
): ReminderScheduleStatus {
  return {
    kind,
    permission,
    remindersEnabled,
    scheduledCount,
    plannedCount,
    updatedAt,
    message,
  };
}

export function createReminderCoordinator(deps: ReminderCoordinatorDeps): ReminderCoordinator {
  const now = deps.now ?? (() => new Date());
  let currentStatus: ReminderScheduleStatus = { ...IDLE_REMINDER_STATUS };
  let tail: Promise<void> = Promise.resolve();
  let queued: Promise<ReminderSyncResult> | null = null;

  const isSameSession = (snapshot: ReminderSessionSnapshot): boolean => {
    const latest = deps.getSession();
    return latest.uid === snapshot.uid && latest.generation === snapshot.generation;
  };

  const pushStatus = async (next: ReminderScheduleStatus): Promise<void> => {
    currentStatus = next;
    try {
      deps.onStatus?.(next);
    } catch {
      // Callback UI tidak boleh menghentikan penjadwalan.
    }
    try {
      await deps.saveStatus?.(next);
    } catch {
      // Gagal menyimpan status perangkat tidak membatalkan notifikasi yang sudah terjadwal.
    }
  };

  const savePermissionSafe = async (
    permission: NotificationPermissionStatus,
  ): Promise<void> => {
    try {
      await deps.savePermission?.(permission);
    } catch {
      // Pencerminan status izin bersifat pelengkap; sumber kebenaran tetap OS.
    }
  };

  const cancelAllSafe = async (): Promise<boolean> => {
    try {
      await deps.scheduler.cancelAll();
      return true;
    } catch {
      return false;
    }
  };

  const staleResult = async (
    permission: NotificationPermissionStatus,
    remindersEnabled: boolean,
  ): Promise<ReminderSyncResult> => {
    // Batalkan sisa jadwal sesi lama; status tidak ditulis ke device_state.
    await cancelAllSafe();
    const status = makeStatus(
      'stale',
      permission,
      remindersEnabled,
      0,
      0,
      now().toISOString(),
      'Sesi berubah saat pengingat dijadwalkan; hasil lama dibuang.',
    );
    return { status, scheduledCount: 0, plannedCount: 0, stale: true };
  };

  const execute = async (): Promise<ReminderSyncResult> => {
    const session = deps.getSession();
    const stateSnapshot = deps.getState();
    const remindersEnabled = stateSnapshot.settings?.remindersEnabled === true;

    if (!session.uid) {
      await cancelAllSafe();
      if (!isSameSession(session)) {
        return staleResult(currentStatus.permission, false);
      }
      const status = makeStatus(
        'no-session',
        currentStatus.permission,
        false,
        0,
        0,
        now().toISOString(),
      );
      await pushStatus(status);
      return { status, scheduledCount: 0, plannedCount: 0, stale: false };
    }

    let permission: NotificationPermissionStatus = 'default';
    try {
      permission = await deps.scheduler.getPermission();
    } catch {
      permission = 'default';
    }
    if (!isSameSession(session)) return staleResult(permission, remindersEnabled);
    await savePermissionSafe(permission);

    if (permission !== 'granted' || !remindersEnabled) {
      const cancelled = await cancelAllSafe();
      if (!isSameSession(session)) return staleResult(permission, remindersEnabled);
      const baseKind: ReminderScheduleKind =
        permission !== 'granted'
          ? permission === 'denied'
            ? 'permission-denied'
            : 'permission-required'
          : 'disabled';
      const status = makeStatus(
        cancelled ? baseKind : 'error',
        permission,
        remindersEnabled,
        0,
        0,
        now().toISOString(),
        cancelled ? null : 'Pengingat lama belum berhasil dibatalkan.',
      );
      await pushStatus(status);
      return { status, scheduledCount: 0, plannedCount: 0, stale: false };
    }
    const state = deps.getState();
    const plan = buildReminderPlan(state, session.uid, now());

    // Selalu batalkan dulu agar penjadwalan ulang tidak menghasilkan notifikasi ganda.
    const cancelled = await cancelAllSafe();
    if (!isSameSession(session)) return staleResult(permission, remindersEnabled);
    if (!cancelled) {
      const status = makeStatus(
        'error',
        permission,
        remindersEnabled,
        plan.length,
        0,
        now().toISOString(),
        'Pengingat lama belum berhasil dibatalkan.',
      );
      await pushStatus(status);
      return { status, scheduledCount: 0, plannedCount: plan.length, stale: false };
    }

    let scheduledCount = 0;
    let failures = 0;
    for (const request of plan) {
      if (!isSameSession(session)) return staleResult(permission, remindersEnabled);
      let identifier: string | null = null;
      try {
        identifier = await deps.scheduler.schedule(request);
      } catch {
        identifier = null;
      }
      if (!isSameSession(session)) return staleResult(permission, remindersEnabled);
      if (identifier) scheduledCount += 1;
      else failures += 1;
    }

    const status = makeStatus(
      failures > 0 ? 'error' : 'scheduled',
      permission,
      remindersEnabled,
      plan.length,
      scheduledCount,
      now().toISOString(),
      failures > 0 ? `${failures} pengingat gagal dijadwalkan.` : null,
    );
    await pushStatus(status);
    return { status, scheduledCount, plannedCount: plan.length, stale: false };
  };

  const sync = (): Promise<ReminderSyncResult> => {
    if (queued) return queued;
    const run = tail.then(async (): Promise<ReminderSyncResult> => {
      queued = null;
      try {
        return await execute();
      } catch {
        const status = makeStatus(
          'error',
          currentStatus.permission,
          false,
          0,
          0,
          now().toISOString(),
          'Pengingat gagal dijadwalkan ulang.',
        );
        await pushStatus(status);
        return { status, scheduledCount: 0, plannedCount: 0, stale: false };
      }
    });
    queued = run;
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  const requestPermission = async (): Promise<NotificationPermissionStatus> => {
    let permission: NotificationPermissionStatus = 'default';
    try {
      permission = await deps.scheduler.requestPermission();
    } catch {
      permission = 'default';
    }
    await savePermissionSafe(permission);
    return permission;
  };

  const refreshPermission = async (): Promise<NotificationPermissionStatus> => {
    let permission: NotificationPermissionStatus = 'default';
    try {
      permission = await deps.scheduler.getPermission();
    } catch {
      permission = 'default';
    }
    await savePermissionSafe(permission);
    return permission;
  };

  return {
    sync,
    requestPermission,
    refreshPermission,
    getStatus: () => currentStatus,
  };
}
