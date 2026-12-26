import { useWindowDimensions } from 'react-native';

/** Lebar (dp) di bawah ini dianggap ruang sempit untuk baris label/nominal. */
export const COMPACT_WIDTH = 380;
/** Font scale di atas ini dianggap teks besar. */
export const LARGE_FONT_SCALE = 1.05;

export interface ResponsiveLayout {
  width: number;
  fontScale: number;
  /** True bila ruang sempit atau teks besar: baris ringkasan memakai satu kolom. */
  compact: boolean;
}

/**
 * Layout responsif berdasarkan lebar tersedia dan fontScale perangkat.
 * Dipakai untuk mengubah baris multi-kolom menjadi satu kolom saat ruang terbatas,
 * sehingga nominal mendapat lebar penuh dan tidak terpotong di tengah angka.
 */
export function useResponsiveLayout(): ResponsiveLayout {
  const { width, fontScale } = useWindowDimensions();
  const safeFontScale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  return {
    width,
    fontScale: safeFontScale,
    compact: safeFontScale > LARGE_FONT_SCALE || width < COMPACT_WIDTH,
  };
}
