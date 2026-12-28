import type { DevicePreferencesRepository } from '@manxtask/application/ports';
import { normalizeThemePreference } from '@manxtask/core/theme/tokens';
import type { ThemePreference } from '@manxtask/core/types';

export const THEME_PREFERENCE_SAVE_ERROR =
  'Preferensi tema belum tersimpan ke perangkat. Coba lagi.';

export interface ThemePreferenceSaveOutcome {
  ok: boolean;
  error: string | null;
}

export async function persistThemePreference(
  preferences: DevicePreferencesRepository,
  value: ThemePreference,
): Promise<ThemePreferenceSaveOutcome> {
  const themePreference = normalizeThemePreference(value);
  try {
    const saved = await preferences.save({ themePreference });
    return saved ? { ok: true, error: null } : { ok: false, error: THEME_PREFERENCE_SAVE_ERROR };
  } catch {
    return { ok: false, error: THEME_PREFERENCE_SAVE_ERROR };
  }
}
