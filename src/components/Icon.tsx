/**
 * Satu keluarga ikon outline (stroke 1.75, kotak 24) untuk seluruh aplikasi.
 * Nama mengikuti fungsi, bukan library: tidak ada ikon sparkle/bintang/robot.
 * Ikon dekoratif harus diberi aria-hidden oleh pemakainya.
 */
const paths: Record<string, string> = {
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  check: 'M4 7h10M4 12h10M4 17h6M16 16l2.5 2.5L23 13.5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17h2',
  wallet: 'M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h2',
  plus: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  edit: 'M4 20h4L20 8l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 5.2A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.4 4.2M6.3 6.3A17 17 0 0 0 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2',
  chevronDown: 'M6 9l6 6 6-6',
  chevronRight: 'M9 6l6 6-6 6',
  book: 'M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h8M8 11h8',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  meal: 'M5 3v8a2 2 0 0 0 4 0V3M7 11v10M17 3c-1.7 1-3 3-3 5s1 3 3 3v10',
  bus: 'M5 4h14v13H5zM5 9h14M7 17v3M17 17v3M8 14h.01M16 14h.01',
  signal: 'M3 15h3v5H3zM8 11h3v9H8zM13 7h3v13h-3zM18 3h3v17h-3z',
  wifi: 'M2 9a16 16 0 0 1 20 0M5.5 12.5a11 11 0 0 1 13 0M9 16a6 6 0 0 1 6 0M12 20h.01',
  battery: 'M2 8h16v8H2zM20 11v2',
  pin: 'M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  logout: 'M15 4h4v16h-4M11 8l-4 4 4 4M7 12h9',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  filter: 'M4 5h16l-6 7v6l-4 2v-8z',
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5',
  archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
  warning: 'M12 3 22 20H2zM12 9v5M12 17h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7h.01',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  transfer: 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4',
  cloudOff: 'M3 3l18 18M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 16 7.5a4.5 4.5 0 0 1 4.5 4.5',
  cloudCheck: 'M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 10.5a3.5 3.5 0 0 1 .5 7M8 15l3 3 5-6',
  refresh: 'M20 11A8 8 0 0 0 6 6L4 8M4 13a8 8 0 0 0 14 5l2-2M4 4v4h4M20 20v-4h-4',
};

export function Icon({ name, size = 24, className = '', label }: { name: keyof typeof paths | string; size?: number; className?: string; label?: string }) {
  const d = paths[name] ?? paths.info;
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <path d={d} />
    </svg>
  );
}

export const categoryIcon = (name: string): string => {
  const n = name.toLowerCase();
  if (n.includes('makan') || n.includes('minum')) return 'meal';
  if (n.includes('transport') || n.includes('bensin')) return 'bus';
  if (n.includes('kuota') || n.includes('internet') || n.includes('pulsa')) return 'wifi';
  if (n.includes('saku') || n.includes('gaji') || n.includes('pemasukan')) return 'arrowDown';
  if (n.includes('belanja')) return 'wallet';
  return 'wallet';
};
