import {
  componentSize,
  elevation,
  radius,
  spacing,
  themeColors,
  typography,
} from '../../../src/core/theme/tokens';

type ThemeGlobal = typeof globalThis & {
  __REPORT_TEST_THEME__?: string;
};

export const useTheme = () => {
  const mode = (globalThis as ThemeGlobal).__REPORT_TEST_THEME__ === 'dark' ? 'dark' : 'light';
  return {
    preference: mode,
    resolvedTheme: mode,
    colors: themeColors[mode],
    spacing,
    radius,
    typography,
    componentSize,
    elevation,
    setPreference: () => {},
  };
};
