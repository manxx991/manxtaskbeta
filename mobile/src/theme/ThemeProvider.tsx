import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import {
  componentSize,
  elevation,
  radius,
  resolveTheme,
  spacing,
  themeColors,
  typography,
} from '@manxtask/core/theme/tokens';
import type { ThemeName, ThemePreference } from '@manxtask/core/types';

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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('system');
  const resolvedTheme = resolveTheme(preference, systemScheme);
  const colors = themeColors[resolvedTheme] as ThemeColors;

  // Root surface on Android (expo-system-ui) so the area behind screens follows the theme.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {
      // Non-fatal: native root background may be unavailable in some environments.
    });
  }, [colors.background]);

  const setPreferenceSafe = useCallback((next: ThemePreference) => setPreference(next), []);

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
      setPreference: setPreferenceSafe,
    }),
    [preference, resolvedTheme, colors, setPreferenceSafe],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme dipakai di luar ThemeProvider');
  return value;
}
