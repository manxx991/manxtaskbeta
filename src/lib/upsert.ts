/**
 * Menyimpan satu baris berdasarkan ID tetap: perbarui bila ID sudah ada, tambahkan bila belum.
 * Dipakai formulir agar percobaan simpan berulang setelah pemulihan penyimpanan tidak membuat duplikat.
 */
export function upsertById<T extends { id: string }>(items: T[], row: T): T[] {
  return items.some((item) => item.id === row.id) ? items.map((item) => (item.id === row.id ? row : item)) : [...items, row];
}
