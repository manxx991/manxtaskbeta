# BRAND_GUIDELINES.md

Panduan identitas visual ManxTask berdasarkan aset resmi yang diberikan project owner.
Semua angka di bawah berasal dari inspeksi langsung file (Pillow/vision), bukan asumsi.

## 1. Official logo source

- File sumber: `D:\ManxTask\logo\ManxTask.png` (dipertahankan apa adanya di repository).
- SHA-256: `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae`
- Ukuran file: 742.625 bytes
- Format: PNG, 1254 x 1254 px, mode RGB (tidak memiliki kanal alpha), tanpa profil ICC, latar putih solid (`#FEFEFE`).
- Bentuk: monogram **MT** geometris bergradasi biru (navy -> royal blue -> cyan), pita orbit melengkung, bintang empat sudut di kanan atas, dan wordmark **ManxTask** di bawahnya (`Manx` navy gelap, `Task` biru terang). Huruf kapital `M` dan `T`.

Aset resmi tidak pernah diubah bentuk, warna, tipografi, atau efeknya.

## 2. Logo asset inventory

| Lokasi | Sumber | Dimensi | Mode / latar | Ukuran | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `logo/ManxTask.png` | aset original | 1254 x 1254 px | RGB, latar putih solid (tanpa alpha) | 742.625 bytes | `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae` |
| `mobile/assets/branding/logo-full.png` | salinan byte-identik dari original | 1254 x 1254 px | RGB, latar putih solid | 742.625 bytes | sama dengan original |
| `mobile/assets/branding/logo-mark.png` | crop dari original, kotak `(189,316)-(1080,892)` | 891 x 576 px | RGB, latar putih solid | 291.389 bytes | `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3` |
| `mobile/assets/branding/README.md` | dokumentasi aset | - | - | - | - |

`logo-mark.png` hanya hasil cropping monogram (tanpa wordmark); tidak ada penghapusan background,
recolor, resize ulang bentuk, atau redraw. Preview ukuran kecil dan latar gelap ada di
bukti inspeksi M5 (`.scratch/branding-preview/`).

Verifikasi Android export (`npx expo export --platform android`): kedua aset masuk ke bundle dengan
nama hashed `assets/c16d6237e872026816440e3eb8a20480` (logo-full) dan
`assets/f7cd630330f273c9d740e72049a8f653` (logo-mark), SHA-256 identik dengan aset original.
Production sourcemap juga mencantumkan `/assets/branding/logo-full.png` dan
`/assets/branding/logo-mark.png`.

## 3. Minimum display size (berdasarkan inspeksi)

- Full logo (`logo-full`): minimum **96 px lebar**; detail orbit/bintang paling tipis masih tampak,
  wordmark terbaca. Default aplikasi: `sm` 104 dp, `md` 148 dp, `lg` 184 dp.
- Logomark (`logo-mark`): minimum **64 px lebar**; pada 48 px monogram masih terlihat tetapi
  borderline/tidak jelas. Default aplikasi: `sm` 64 dp, `md` 80 dp, `lg` 96 dp.
- Logo tidak boleh ditampilkan lebih kecil dari ukuran minimum di atas.

## 4. Clear space

- Sediakan ruang kosong minimal **8 dp** di semua sisi logo di luar kartu/brand surface.
- Implementasi `BrandLogo` memberi padding `spacing[2]` (8 dp) di dalam kartu putih dan 1 dp border
  `colors.borderSubtle`; jangan menempatkan logo mepet tepi layar atau menumpuk elemen lain di atasnya.

## 5. Aspect ratio

- `logo-full` = 1:1 (1254 x 1254).
- `logo-mark` = 891:576 (~1.5469:1).
- Selalu gunakan `Image` dengan `resizeMode="contain"` dan lebar/tinggi yang dihitung dari rasio
  (tidak pernah meregang atau memotong). Implementasi: `mobile/src/components/BrandLogo.tsx`.

## 6. Light dan dark mode usage

- Aset resmi memiliki latar putih bawaan (tanpa alpha). **Jangan** menghapus background dengan
  threshold/flood-fill yang berisiko merusak anti-aliasing logo, dan jangan melakukan invert warna.
- Karena itu logo selalu ditempatkan pada **brand surface putih** (`colors.brandSurface = #FFFFFF`,
  token baru di `src/core/theme/tokens.ts` + `src/index.css`) di kedua tema. Di dark mode, kartu putih
  dengan border halus menjaga kontras monogram navy dan wordmark.
- Wordmark `Manx` yang gelap tidak pernah diletakkan langsung di atas background gelap tanpa
  brand surface.
- Varian dark-mode khusus (monogram/wordmark versi terang di atas navy) **belum ada** dan memerlukan
  persetujuan desain project owner sebelum dibuat.

## 7. Brand colors

| Nama | Hex | Sumber |
| --- | --- | --- |
| Primary Blue | `#2563EB` | token `colors.primary` (light) |
| Deep Blue | `#1D4ED8` | token `colors.primaryPressed` (light) |
| Light Blue | `#60A5FA` | token `colors.primary` (dark) |
| White | `#FFFFFF` | token `colors.brandSurface` (kedua tema) |
| Dark Navy | `#0B1220` | token `colors.background` (dark) |

Gunakan token shared (`useTheme()`); jangan menulis hardcode hex di komponen.

## 8. Placement di aplikasi (M5)

| Lokasi | Varian | Ukuran | Catatan |
| --- | --- | --- | --- |
| Login (`/auth/login`) | `full` | `sm` (104 dp) | Di atas judul "Masuk ke akunmu" |
| Register (`/auth/register`) | `full` | `sm` (104 dp) | Di atas judul "Buat akun" |
| Lupa kata sandi (`/auth/forgot-password`) | `mark` | `md` (80 dp) | Di atas judul "Lupa kata sandi" |
| Session loading screen | `full` | `md` (148 dp) | Sebelum sesi siap (`Menyiapkan sesi…`) |
| Settings / bagian branding (`/settings`) | `mark` | `sm` (64 dp) | Kartu "ManxTask - Versi 0.1.0" |

Logo tidak dipakai pada tab bar atau ikon navigasi lainnya, dan tidak diulang di setiap layar.

## 9. Prohibited logo modifications

- Jangan mendesain ulang logo atau mengubah bentuk monogram M dan T.
- Jangan mengganti tipografi wordmark.
- Jangan mengubah warna logo secara sepihak (termasuk invert otomatis / recolor untuk dark mode).
- Jangan menambah efek dekoratif (shadow, glow, stroke, gradient baru, animasi distorsi).
- Jangan meregangkan atau mendistorsi aspect ratio.
- Jangan memakai emoji atau teks biasa sebagai pengganti logo.
- Jangan membuat ulang logo dengan AI tanpa persetujuan project owner.
- Jangan memakai remote URL atau path absolut Windows di source aplikasi; gunakan static import Metro
  (`import logoFull from '../../assets/branding/logo-full.png'`).

## 10. Android branding assets - status final Phase 8

Phase 8 (30 Desember 2026) menyelesaikan aset branding Android dari `logo-mark.png` (crop resmi emblem, tanpa recolor, redraw, atau background removal) memakai skrip `.scratch/phase8/tools/generate_brand_assets.py`. Semua aset sudah ditanam ke APK release dan APK debug; `mobile/app.json` sudah mereferensikan aset final ini.

| Aset | Hasil final | Status |
| --- | --- | --- |
| App icon master | `mobile/assets/icon.png` 1024x1024 RGB, latar `#FFFFFF`, emblem `logo-mark.png` diskalakan; 192.144 byte; SHA-256 `f777c1b33502ce0c3eccc3201e9a508a05b7db023950622b3430b49ef067e8ac` | SELESAI |
| Android adaptive icon foreground | `android-icon-foreground.png` 1024x1024 RGBA, emblem di tengah; 154.599 byte; SHA-256 `871addfe833d4b7c5737b5d83555c581ca20f451be59be9d701f5d118dfc2b43` | SELESAI |
| Android adaptive icon background | `android-icon-background.png` 1024x1024 RGBA `#FFFFFF`; 5.690 byte; SHA-256 `a852358ef7b15d2d3be7eb5ae0f7d1a1e3b6b8910361865ff6c5859798a10d25` | SELESAI |
| Monochrome icon | `android-icon-monochrome.png` 1024x1024 RGBA silhouette putih dari emblem; 21.319 byte; SHA-256 `bb275dd205e4520ed2f966052d7ca8cdfbfb1ad7de24946a1caa617f161d6556` | SELESAI |
| Splash screen asset | `splash-icon.png` 1024x1024 RGBA, kartu putih rounded + emblem; 156.030 byte; SHA-256 `65344ef8e597f748653e201553fe6f3149f735495f54ea40229325175fd60a05`; plugin `expo-splash-screen` `imageWidth 200`, background light `#FFFFFF`, dark `#0B1220` | SELESAI |
| Notification icon | `notification-icon.png` 96x96 RGBA silhouette putih transparan; 4.899 byte; SHA-256 `2d5896f7d127ab98cde8a0ef1af08242c73d977b6149d7093e8af15c6511c244`; plugin `expo-notifications` color `#2563EB`, defaultChannel `reminders` | SELESAI |
| Web favicon | `favicon.png` 48x48 RGB dari icon; 1.672 byte; SHA-256 `a3a3b7e7428f0885cc0d37a5199272dee0bbda6040245f85b6a7ba88bf65257f` | SELESAI |

Catatan:
- Semua SHA-256 lengkap ada di `PHASE8_REPORT.md` bagian 3.1.
- Logo resmi tetap ditempatkan pada brand surface putih (`#FFFFFF`) di light maupun dark; varian logo dark-mode khusus tetap belum ada.
- Preview visual ada di `.scratch/phase8/preview/`; bukti release guard di `.scratch/phase8/evidence/`.

## 11. Pending branding assets

1. Varian dark-mode logo (bila project owner ingin logo tanpa kartu putih) - butuh persetujuan desain.
2. Aset branding Android lain sudah final (icon, adaptive foreground/background/monochrome, splash, notification icon, favicon).

## 12. Referensi

- Implementasi komponen: `mobile/src/components/BrandLogo.tsx`.
- Dokumentasi aset: `mobile/assets/branding/README.md`.
- Integrasi QA: `MUMUPLAYER_QA_INTEGRATION_REPORT.md`.
- Laporan M5: `PHASE6A_M5_REPORT.md`.
