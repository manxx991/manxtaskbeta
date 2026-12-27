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

## 10. Android branding assets - kebutuhan dan status

| Aset | Spesifikasi yang dibutuhkan | Status |
| --- | --- | --- |
| App icon master | PNG 1024 x 1024 px, logo resmi | **BELUM** - `mobile/assets/icon.png` (1024x1024, RGB) masih aset awal Phase 5C (commit `0335e9e`) berupa chevron biru + garis panduan di atas latar biru muda, bukan monogram MT resmi |
| Android adaptive icon foreground | 108 x 108 dp (kanvas), safe zone 66 dp, PNG transparan, logo di tengah | **BELUM** - `android-icon-foreground.png` (512x512, RGBA) berisi chevron biru, bukan monogram MT resmi |
| Android adaptive icon background | 108 x 108 dp, warna/pattern solid brand (`#FFFFFF` atau brand navy) | **BELUM** - `android-icon-background.png` (512x512, RGBA) berisi garis panduan/lingkaran konsentris |
| Monochrome icon | 108 x 108 dp, silhouette satu warna (putih) transparan | **BELUM** - `android-icon-monochrome.png` (432x432, RGBA) berisi chevron abu-abu, bukan monogram MT |
| Splash screen asset | Logo di tengah, tidak terdistorsi; background mengikuti tema/`brandSurface`; Expo SDK 58 memakai `splash-icon.png` (288 dp) atau expo-splash-screen config | **BELUM** - `splash-icon.png` (1024x1024, mode P) berisi grid dan cincin konsentris, bukan logo resmi |
| Notification icon | 24 x 24 dp (96 x 96 px xxxhdpi), putih di atas transparan (Android menolak ikon berwarna) | **BELUM** |
| Web favicon | PNG kecil logo | **BELUM** - `favicon.png` (48x48, RGBA) berisi chevron biru, bukan logo resmi |

`app.json` saat ini masih mereferensikan aset awal tersebut (bukan logo ManxTask resmi dan bukan aset
stock Expo). Finalisasi adaptive icon, splash screen production, favicon, dan notification icon
direncanakan pada fase branding/Phase 8. **Aset tersebut belum production-ready** dan tidak diklaim
siap release.

## 11. Pending branding assets

1. Varian dark-mode logo (bila project owner ingin logo tanpa kartu putih) - butuh persetujuan desain.
2. App icon 1024 x 1024 + adaptive icon foreground/background/monochrome.
3. Splash screen asset final (light/dark).
4. Notification icon silhouette putih 96 x 96 px.
5. Favicon final.

## 12. Referensi

- Implementasi komponen: `mobile/src/components/BrandLogo.tsx`.
- Dokumentasi aset: `mobile/assets/branding/README.md`.
- Integrasi QA: `MUMUPLAYER_QA_INTEGRATION_REPORT.md`.
- Laporan M5: `PHASE6A_M5_REPORT.md`.
