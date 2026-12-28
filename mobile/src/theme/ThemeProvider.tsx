import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import type { DevicePreferencesRepository } from '@manxtask/application/ports';
import {
  componentSize,
  elevation,
  normalizeThemePreference,
  radius,
  resolveTheme,
  spacing,
  themeColors,
  typography,
} from '@manxtask/core/theme/tokens';
import type { ThemeName, ThemePreference } from '@manxtask/core/types';
import { createMemoryDevicePreferences } from '@/platform/memoryDevicePreferences';
import { persistThemePreference } from './preferencePersistence';

export type ThemeColors = Record<keyof typeof themeColors.light, string>;

export interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ThemeName;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  componentSize: typeof componentSize;
  elevation: typeof elevation;
  setPreference: (preference: ThemePreference) => void;
  /** Pesan aman bila preferensi gagal disimpan ke penyimpanan perangkat. */
  preferenceSaveError: string | null;
  retrySavePreference: () => Promise<boolean>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// Default adapter untuk pemakaian standalone/test; aplikasi menyuntikkan adapter dari RootLayout.
const fallbackPreferences = createMemoryDevicePreferences();

export interface ThemeProviderProps {
  children: ReactNode;
  /** Preferensi tingkat perangkat (bukan akun). Default: memory adapter development. */
  preferences?: DevicePreferencesRepository;
}

export function ThemeProvider({
  children,
  preferences = fallbackPreferences,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [preferenceSaveError, setPreferenceSaveError] = useState<string | null>(null);
  const touchedRef = useRef(false);
  const lastRequestedRef = useRef<ThemePreference>('system');

  // Muat preferensi perangkat sekali; ThemeProvider berada di luar auth guard sehingga
  // preferensi tetap berlaku pada login, logout, dan pergantian akun.
  useEffect(() => {
    let active = true;
    void preferences
      .load()
      .then((loaded) => {
        if (!active || touchedRef.current) return;
        setPreferenceState(normalizeThemePreference(loaded?.themePreference));
      })
      .catch(() => {
        // Gagal memuat preferensi: tetap gunakan 'system' agar UI tidak blank.
      });
    return () => {
      active = false;
    };
  }, [preferences]);

  const resolvedTheme = resolveTheme(preference, systemScheme);
  const colors = themeColors[resolvedTheme] as ThemeColors;

  // Root surface on Android (expo-system-ui) so the area behind screens follows the theme.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {
      // Non-fatal: native root background may be unavailable in some environments.
    });
  }, [colors.background]);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      touchedRef.current = true;
      const normalized = normalizeThemePreference(next);
      lastRequestedRef.current = normalized;
      setPreferenceState(normalized);
      void persistThemePreference(preferences, normalized).then((outcome) => {
        setPreferenceSaveError(outcome.error);
      });
    },
    [preferences],
  );

  const retrySavePreference = useCallback(async () => {
    const outcome = await persistThemePreference(preferences, lastRequestedRef.current);
    setPreferenceSaveError(outcome.error);
    return outcome.ok;
  }, [preferences]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedTheme,
      colors,
      spacing,
      radius,
      typography,
      componentSize,
      elevation,
      setPreference,
      preferenceSaveError,
      retrySavePreference,
    }),
    [
      preference,
      resolvedTheme,
      colors,
      setPreference,
      preferenceSaveError,
      retrySavePreference,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme dipakai di luar ThemeProvider');
  return value;
}
