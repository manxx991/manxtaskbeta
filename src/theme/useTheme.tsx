import { useEffect, useState, type ReactNode } from 'react';
import type { ThemeName } from '../core/types';

/** Mengikuti sistem, dengan pilihan manual lokal di atasnya (design.md bagian 5). */
export function useResolvedTheme(preference: 'system' | ThemeName): ThemeName {
  const [system, setSystem] = useState<'light' | 'dark' | null>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : null,
  );

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystem(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const resolved = preference === 'system' ? (system ?? 'light') : preference;
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolved === 'dark' ? '#172F52' : '#2563EB');
  }, [preference, system]);

  return preference === 'system' ? (system ?? 'light') : preference;
}

export function ThemeProvider({ preference, children }: { preference: 'system' | ThemeName; children: ReactNode }) {
  useResolvedTheme(preference);
  return <>{children}</>;
}
