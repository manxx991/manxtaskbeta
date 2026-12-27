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
  const touchedRef = useRef(false);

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
      setPreferenceState(normalized);
      void preferences.save({ themePreference: normalized }).catch(() => false);
    },
    [preferences],
  );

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
    }),
    [preference, resolvedTheme, colors, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme dipakai di luar ThemeProvider');
  return value;
}
