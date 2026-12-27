import type { ThemeName, ThemePreference } from '../types';

export const themeColors = {
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    surfaceMuted: '#F1F5F9',
    /** Permukaan putih tetap untuk aset brand yang memiliki latar putih bawaan. */
    brandSurface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#5B6B82',
    primary: '#2563EB',
    primaryPressed: '#1D4ED8',
    onPrimary: '#FFFFFF',
    primaryContainer: '#DBEAFE',
    onPrimaryContainer: '#1E40AF',
    borderSubtle: '#E2E8F0',
    borderControl: '#64748B',
    focus: '#1D4ED8',
    success: '#166534',
    successContainer: '#DCFCE7',
    warning: '#92400E',
    warningContainer: '#FEF3C7',
    danger: '#B91C1C',
    dangerContainer: '#FEE2E2',
    disabledSurface: '#E2E8F0',
    onDisabled: '#475569',
    progressTrack: '#CBD5E1',
    heroStart: '#1D4ED8',
    heroEnd: '#2563EB',
    onHero: '#FFFFFF',
    onHeroMuted: '#EFF6FF',
    heroControl: '#1E40AF',
  },
  dark: {
    background: '#0B1220',
    surface: '#111C2F',
    surfaceRaised: '#17243B',
    surfaceMuted: '#1E2F4D',
    /** Permukaan putih tetap untuk aset brand yang memiliki latar putih bawaan. */
    brandSurface: '#FFFFFF',
    text: '#F1F5F9',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    primary: '#60A5FA',
    primaryPressed: '#93C5FD',
    onPrimary: '#0B1220',
    primaryContainer: '#172F52',
    onPrimaryContainer: '#BFDBFE',
    borderSubtle: '#2A3A53',
    borderControl: '#64748B',
    focus: '#93C5FD',
    success: '#86EFAC',
    successContainer: '#123426',
    warning: '#FCD34D',
    warningContainer: '#3A2C16',
    danger: '#FCA5A5',
    dangerContainer: '#3D1D2A',
    disabledSurface: '#26344D',
    onDisabled: '#CBD5E1',
    progressTrack: '#26344D',
    heroStart: '#172F52',
    heroEnd: '#1E3A5F',
    onHero: '#F1F5F9',
    onHeroMuted: '#BFDBFE',
    heroControl: '#1E3A5F',
  },
} as const satisfies Record<ThemeName, Record<string, string>>;

export function resolveTheme(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined,
): ThemeName {
  return preference === 'system' ? (systemScheme ?? 'light') : preference;
}

/** Menormalkan input/penyimpanan preferensi tema ke ThemePreference yang valid. */
export function normalizeThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export const spacing = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 12: 48 } as const;

export const radius = {
  tag: 8,
  input: 12,
  button: 16,
  card: 20,
  dialog: 24,
  panel: 28,
  full: 999,
} as const;

export const componentSize = {
  touchTarget: 48,
  buttonMinHeight: 52,
  inputMinHeight: 52,
  icon: 24,
  bottomBarMinHeight: 72,
  quickAddDiameter: 56,
} as const;

/**
 * Skala tipografi universal. Nilai harus sama dengan variabel `--text-*` di
 * `src/index.css`; `tests/tokens.test.ts` menjaga keduanya tetap sinkron.
 */
export const typography = {
  displayLg: { fontSize: 36, lineHeight: 44, fontWeight: 700 },
  headlineLg: { fontSize: 24, lineHeight: 32, fontWeight: 700 },
  titleMd: { fontSize: 18, lineHeight: 26, fontWeight: 700 },
  bodyMd: { fontSize: 16, lineHeight: 24, fontWeight: 400 },
  labelLg: { fontSize: 16, lineHeight: 24, fontWeight: 500 },
  labelMd: { fontSize: 14, lineHeight: 20, fontWeight: 500 },
  bodySm: { fontSize: 14, lineHeight: 20, fontWeight: 400 },
  labelSm: { fontSize: 12, lineHeight: 16, fontWeight: 500 },
} as const;

/**
 * Elevation universal (nilai box-shadow). Di web dipetakan ke utility Tailwind
 * `shadow-sm/md/lg/xl` lewat variabel `--shadow-elevation-*` di `src/index.css`.
 */
export const elevation = {
  sm: '0 1px 3px 0 #0000001a, 0 1px 2px -1px #0000001a',
  md: '0 4px 6px -1px #0000001a, 0 2px 4px -2px #0000001a',
  lg: '0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a',
  xl: '0 20px 25px -5px #0000001a, 0 8px 10px -6px #0000001a',
} as const;
