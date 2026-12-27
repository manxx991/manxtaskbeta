import type {
  DevicePreferences,
  DevicePreferencesRepository,
} from '@manxtask/application/ports';
import { normalizeThemePreference } from '@manxtask/core/theme/tokens';

export const DEFAULT_DEVICE_PREFERENCES: DevicePreferences = { themePreference: 'system' };

export interface MemoryDevicePreferences extends DevicePreferencesRepository {
  /** Nilai tersimpan saat ini (bukan Promise) untuk diagnostik/test. */
  peek(): DevicePreferences;
  /** Development/QA: paksa N save berikutnya gagal tanpa mengubah nilai tersimpan. */
  failNextSave(count?: number): void;
}

/**
 * Adapter preferensi perangkat berbasis memory untuk Phase 6B M2.
 * Bertahan selama proses hidup (melewati login/logout/account switching) dan TIDAK
 * bertahan setelah process restart; persistence datang pada Phase 7A.
 */
export function createMemoryDevicePreferences(
  initial?: Partial<DevicePreferences>,
): MemoryDevicePreferences {
  let current: DevicePreferences = {
    themePreference: normalizeThemePreference(initial?.themePreference),
  };
  let pendingFailures = 0;

  return {
    async load() {
      return { ...current };
    },
    async save(preferences) {
      if (pendingFailures > 0) {
        pendingFailures -= 1;
        return false;
      }
      current = { themePreference: normalizeThemePreference(preferences?.themePreference) };
      return true;
    },
    peek() {
      return { ...current };
    },
    failNextSave(count = 1) {
      pendingFailures += count;
    },
  };
}
