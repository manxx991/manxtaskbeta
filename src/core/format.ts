const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** amountMinor dalam rupiah utuh (IDR tidak punya pecahan). */
export function formatRupiah(amountMinor: number): string {
  const sign = amountMinor < 0 ? '-' : '';
  return `${sign}Rp${idr.format(Math.abs(amountMinor))}`;
}

export function formatSigned(amountMinor: number, type: 'income' | 'expense'): string {
  const prefix = type === 'income' ? '+' : '-';
  return `${prefix}${formatRupiah(Math.abs(amountMinor))}`;
}

const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const dayShort = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const monthNames = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function dayName(d: Date): string {
  return dayNames[d.getDay()];
}

/** Nama hari untuk nilai weekday domain (0 = Minggu ... 6 = Sabtu). */
export function weekdayName(weekday: number): string {
  return dayNames[weekday] ?? '';
}

export function dayNameShort(d: Date): string {
  return dayShort[d.getDay()];
}

export function formatDateLong(d: Date): string {
  return `${dayNames[d.getDay()]}, ${d.getDate()} ${monthShort[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${monthShort[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatTime(d: Date): string {
  return `${`${d.getHours()}`.padStart(2, '0')}.${`${d.getMinutes()}`.padStart(2, '0')}`;
}

/** HH:MM 24 jam, format yang dipakai data jadwal (startLocalTime/endLocalTime). */
export function timeKey(d: Date): string {
  return `${`${d.getHours()}`.padStart(2, '0')}:${`${d.getMinutes()}`.padStart(2, '0')}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${monthShort[d.getMonth()]} ${d.getFullYear()} • ${formatTime(d)}`;
}

export function monthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  return `${monthNames[m - 1]} ${y}`;
}

export function monthShortLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  return `${monthShort[m - 1]} ${y}`;
}

/** Nama bulan singkat tanpa tahun, untuk label grafik. */
export function monthShortName(yearMonth: string): string {
  const [, m] = yearMonth.split('-').map(Number);
  return monthShort[m - 1] ?? '';
}

/** Persentase untuk presentasi; tidak pernah menghasilkan NaN atau Infinity. */
export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
}

/** Selisih bersih bertanda: +Rp350.000, -Rp50.000, +Rp0. */
export function formatNet(amountMinor: number): string {
  if (amountMinor < 0) return `-${formatRupiah(Math.abs(amountMinor))}`;
  return `+${formatRupiah(amountMinor)}`;
}

const compactNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

/** Format ringkas untuk label sumbu grafik: Rp500 rb, Rp1,5 jt, Rp1 M, Rp1 T. */
export function formatCompactRupiah(amountMinor: number): string {
  if (!Number.isFinite(amountMinor)) return 'Rp0';
  const sign = amountMinor < 0 ? '-' : '';
  const abs = Math.abs(amountMinor);
  if (abs >= 1_000_000_000_000) return `${sign}Rp${compactNumber.format(abs / 1_000_000_000_000)} T`;
  if (abs >= 1_000_000_000) return `${sign}Rp${compactNumber.format(abs / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `${sign}Rp${compactNumber.format(abs / 1_000_000)} jt`;
  if (abs >= 1_000) return `${sign}Rp${compactNumber.format(abs / 1_000)} rb`;
  return `${sign}Rp${idr.format(abs)}`;
}

export function todayLong(): string {
  return formatDateLong(new Date());
}

export function isOverdue(dueAt: string, status: 'belum' | 'selesai'): boolean {
  return status === 'belum' && new Date(dueAt).getTime() < Date.now();
}

export function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 19) return 'Selamat sore';
  return 'Selamat malam';
}

export { isValidMonthKey, localDateKey, monthKey } from './id';
