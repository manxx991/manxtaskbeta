# PHASE6A_M4C_RENDERING_FIX_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 25 Desember 2026
Tahap: Phase 6A M4C.2 - Physical Android Chart Rendering Bug Fix
Baseline: commit `94f11f5e84e806c7d708afcce6bc014c918d2aa5` (`docs: add M4C.1 dependency security review`)
Branch kerja: `phase-6a/native-ui-navigation`

Commit implementasi M4C.2:
- `05c7b22` `fix(mobile): harden finance chart rendering and add dev diagnostics`
- `98a88e7` `feat(security): add static react-native-svg API guard`
- `ed6626b` `test(mobile): add chart component rendering check`
- Dokumentasi ini: commit setelah `ed6626b`.

Delivery Gate M4C.2: **WAITING USER VERIFICATION**. Seluruh verifikasi otomatis dan component rendering check lulus; physical Android QA untuk 13 item pending dan targeted visual regression QA belum dapat dilakukan karena tidak ada ADB/perangkat otomatis di mesin ini. Status M4C tetap **NO-GO FOR FINAL APPROVAL / WAITING USER VERIFICATION**; M4C belum GO dan M5 tidak dimulai.

> **Pembaruan M4C.3 (26 Desember 2026):** temuan visual F-01..F-04 pada laporan ini (nominal ter-wrap di tengah angka, pusat donut ter-wrap, label sumbu X/Y bertumpuk pada font 200%, nominal maksimum dua baris) sudah diperbaiki pada source M4C.3 dan diverifikasi di emulator MuMuPlayer. Lihat `PHASE6A_M4C_ACCESSIBILITY_REPORT.md` dan `MUMUPLAYER_QA_INTEGRATION_REPORT.md`. Isi laporan M4C.2 di bawah tetap menjadi catatan historical.

## 1. Konteks dan user feedback

- Branch: `phase-6a/native-ui-navigation`.
- Baseline HEAD: `94f11f5e84e806c7d708afcce6bc014c918d2aa5`.
- Working tree bersih saat audit dimulai.
- Perangkat physical QA: Redmi 10C, Android 13, Expo Go 58.0.7, Expo SDK 58, Metro `exp://192.168.18.21:8081`.
- Hasil physical Android QA M4C pertama: **83/96 PASS**; **13 skenario belum dikonfirmasi** (pending verification, **bukan failed tests**).
- Native regression sebelum M4C.2: 123/123 PASS; web 69/69; Auth Emulator 15/15; smoke 14/14; Expo Doctor 20/20; Android export berhasil.
- User feedback:
  > "Bar chart dan donut chart belum tampil."
- Status M4C: **NO-GO FOR FINAL APPROVAL** sampai chart benar-benar terlihat pada Redmi 10C.
- Security decision: architectural review menyetujui **Opsi C - Temporary Risk Acceptance** untuk `react-native-svg@15.16.0` dengan syarat hanya primitive SVG statis yang diperlukan, tanpa `SvgXml`/`SvgUri`/`SvgCss`/`SvgWithCss`/`react-native-svg/css`, tanpa SVG/XML/CSS dari pengguna, tanpa override dependency, tanpa `npm audit fix --force`, tanpa downgrade Expo.

## 2. Physical Device Investigation

- `which adb` -> `which: no adb` (tidak ditemukan).
- `adb devices` tidak dapat dijalankan: `adb: command not found`.
- `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe` tidak ada (`NO_ADB_SDK`).
- Tidak ada Android SDK, emulator, atau automation infrastructure di mesin ini (sesuai audit environment sebelumnya).
- **Tidak ada screenshot, UI hierarchy, atau logcat perangkat yang diambil.** Tidak ada klaim melihat layar perangkat.
- Tindakan minimum yang diperlukan dari pengguna dijelaskan pada bagian 11 dan bagian 12.

## 3. Metro dan Bundle Verification

### 3.1 Kondisi sebelum M4C.2

- Metro yang dipakai pada M4C.1 adalah session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716, start **25 Des 2026 10:04:09 WIB**.
- Commit M4C.1 (grouped bar chart, donut chart, `react-native-svg`) selesai **10:56:54 WIB** dan `react-native-svg` dipasang setelahnya.
- Artinya Metro berjalan **sebelum** dependency `react-native-svg` dipasang dan **sebelum** komponen chart M4C.1 ditulis, dan **belum pernah di-restart dengan `--clear`** sebelum M4C.1 diserahkan untuk physical QA.
- Meski request HTTP bundle setelah instalasi sudah memuat kode M4C.1 + `react-native-svg` (6.823.054 bytes, 1440 modules), keadaan dev server tidak pernah dibersihkan. Ini adalah faktor risiko stale module/bundle pada perangkat pengguna yang tidak dapat disangkal dari sisi server saja.

### 3.2 Kondisi sesudah M4C.2 (bersih, satu server)

- Port 8081 dipastikan bebas (`PORT_8081_FREE`, `NO_SERVER`) sebelum start.
- Perintah:
  ```bash
  cd D:\ManxTask\mobile
  npx expo start --go --lan --clear
  ```
- Session baru: `proc_3746fa5ca923`, wrapper PID 7600, node Metro PID 672, start **25 Des 2026 11:43:32-11:43:34 WIB**.
- URL: `exp://192.168.18.21:8081`; `http://localhost:8081/status` -> `packager-status:running`.
- Tidak ada Metro server duplikat (hanya PID 672 yang listen di port 8081).
- Dev bundle via LAN:
  - HTTP 200, **6.834.063 bytes**.
  - `Android Bundled 8047ms node_modules\expo-router\entry.js (1554 modules)` tanpa WARN/ERROR.
  - Bundle memuat `Grouped bar mingguan` (1), `Donut distribusi` (1), `Diagnostik dev` (2), `RNSVGSvgAndroid` (7), `react-native-svg` (116).
- Kesimpulan Metro: dev server sekarang bersih dan memuat komponen chart terbaru. Pengguna perlu melakukan reload di Expo Go agar perangkat memuat bundle baru. Data aplikasi/fixture pengguna tidak dihapus.

## 4. Component Wiring Audit

Alur aktual yang diperiksa:

```text
mobile/src/app/report.tsx (ReportScreen)
  -> monthlyReportData(state, period, uid)            (src/core/finance.ts)
     -> summary: monthlySummary                      -> MonthlyReportSummary
     -> budget/progress: budgetUsage + budgetProgress -> BudgetProgressCard
     -> weeklyTrend: weeklyTrendOfMonth               -> FinancialTrendChart
     -> categoryBreakdown: expenseCategoryBreakdown   -> CategoryBreakdownChart
  -> mobile/src/components/index.ts (barrel export)
     -> FinancialTrendChart  (named export, default component)
     -> CategoryBreakdownChart (named export, default component)
        -> react-native-svg: import Svg, { Circle }
        -> CategoryBreakdownRow (legend list)
```

Hasil audit:
- Import path benar: `@/components` -> `mobile/src/components/index.ts` -> `./FinancialTrendChart` / `./CategoryBreakdownChart`.
- Named export dan pemakaian JSX benar; tidak ada default import yang salah.
- Tidak ada komponen chart lama yang masih dipakai. Hanya ada satu file `FinancialTrendChart.tsx` dan satu `CategoryBreakdownChart.tsx`.
- Conditional rendering:
  - `FinancialTrendChart`: menampilkan empty state hanya bila `dataMax <= 0 || axisMax <= 0`.
  - `CategoryBreakdownChart`: menampilkan empty state hanya bila `items.length === 0 || segments.length === 0`.
- Props sesuai tipe shared: `FinancialTrendChart` menerima `period: string`, `buckets: WeeklyTrendBucket[]`; `CategoryBreakdownChart` menerima `period`, `items: ExpenseCategoryBreakdownItem[]`, `totalExpense`.
- Owner scope: `ReportScreen` memakai `state` hasil `scopeState(raw, uid)` dari `NativeStoreProvider` dan meneruskan `uid` eksplisit ke `monthlyReportData`; selector memfilter `ownerUid`.
- Route `/report` terdaftar di `mobile/src/app/_layout.tsx` (`<Stack.Screen name="report" />`) dan tombol "Laporan bulanan" ada di `mobile/src/app/(tabs)/money.tsx`.
- Selected month: `ReportScreen` membaca `params.period` bila valid (`YYYY-MM`), selain itu bulan berjalan; `MonthSelector` mengubah `period`.
- Fixture month: fixture grafik M4C (`buildChartFixture`) mengisi **bulan kalender sebelumnya** (25 Des 2026 -> November 2026), sedangkan laporan default membuka bulan berjalan. Bila fixture baru dimuat dan laporan tetap di bulan berjalan, laporan akan menampilkan empty state untuk ringkasan, grafik, dan donut. M4C.2 menambahkan pesan snackbar yang menyebut periode fixture secara eksplisit dan hint dev pada laporan kosong.

Kesimpulan wiring: tidak ditemukan import salah, komponen lama, atau props salah. Komponen chart benar-benar digunakan pada halaman `/report` dan `/budget`.

## 5. Root Cause Analysis

Pemisahan tegas antara fakta source dan inferensi:

### 5.1 Fakta source sebelum M4C.2 (baseline `94f11f5`)

1. `CategoryBreakdownChart` pada M4C pertama memakai `ProgressBar` horizontal per kategori (penyebab langsung kesan "seperti progres bar" pada feedback sebelumnya). Pada M4C.1 sudah diganti donut `react-native-svg`, tetapi tetap belum terverifikasi di perangkat.
2. `FinancialTrendChart` pada M4C.1 sudah berupa grouped vertical bar chart berbasis `View` (dua bar per minggu, lebar 12 dp, area plot 140 dp, sumbu Y dan grid lines, legend, daftar nominal eksak). Pada baseline M4C.2 belum ada `onLayout` diagnostic, dan belum ada test yang me-render komponen.
3. `CategoryBreakdownChart` pada M4C.1 memakai `react-native-svg@15.16.0` dengan `<Svg>`, `<Circle>` track, dan `<Circle>` per segmen. Tidak ada `SvgXml`, `SvgUri`, `SvgCss`, `SvgWithCss`, atau import subpaket `react-native-svg/css`.
4. Tidak ditemukan nilai `NaN`, `Infinity`, tinggi negatif, atau container berukuran nol pada source:
   - `trendScaleMax`, `niceAxisMax`, `trendGridValues`, `trendBarHeight`, `donutSegments`, `donutDash` menjaga input tidak valid (diuji di `mobile/tests/m4c-chart.test.ts`).
   - `FinancialTrendChart` memakai `flex: 1`, `minWidth: 0`, tinggi eksplisit 140; tidak ada `overflow: 'hidden'` yang memotong; tidak ada lebar tetap yang melebihi layar 360 dp.
   - `CategoryBreakdownChart` memakai ukuran eksplisit 220 x 220, radius 88, stroke 22, `viewBox="0 0 220 220"`.
5. Semua data chart berasal dari shared analytics selectors (`monthlyReportData` -> `monthlySummary`, `budgetUsage`, `budgetProgress`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`). Tidak ada data chart hardcoded pada production UI.
6. Sumber `react-native-svg` yang dipakai hanya `CategoryBreakdownChart.tsx`: `import Svg, { Circle } from 'react-native-svg';`.

### 5.2 Bukti runtime yang dapat dikumpulkan tanpa perangkat

- Component render check (Node, React SSR, mock primitif RN, `react-native-svg` asli):
  - `ReportScreen` dengan fixture November 2026 berhasil dirender.
  - Markup memuat judul, pemasukan `+Rp500.000`, pengeluaran `-Rp100.000`, selisih bersih `+Rp400.000`, `Grafik aktivitas keuangan`, `Pengeluaran per kategori`, `Makanan`, `Transportasi`, `Pendidikan`, dan nominal masing-masing.
  - Bar geometry yang dihasilkan: pemasukan Rp500.000 = 140 dp; pengeluaran Rp50.000 = 14 dp; Rp30.000 = 8 dp; Rp20.000 = 6 dp.
  - Donut menghasilkan 4 elemen `RNSVGCircle`: 1 track + 3 segmen.
  - Tidak ada `NaN` atau `Infinity` pada markup light/dark/empty.
- Artinya pada level JavaScript/React, komponen dan wiring tidak melempar error dan menghasilkan elemen grafik yang benar.

### 5.3 Kesimpulan root cause

- **Fakta yang terbukti:**
  - Visualisasi M4C pertama menggunakan bar horizontal `ProgressBar` untuk kategori, sehingga pengguna melihat "progres bar".
  - Dev server Metro yang dipakai saat M4C.1 diserahkan sudah berjalan sebelum dependency `react-native-svg` dipasang dan sebelum kode chart M4C.1 dibuat, tanpa restart `--clear`. Kondisi ini dapat membuat Expo Go/perangkat mempertahankan module graph/bundle lama sehingga grouped bar chart dan donut M4C.1 tidak muncul.
  - Fixture grafik mengisi bulan sebelumnya; bila laporan masih pada bulan berjalan, grafik menampilkan empty state (tidak ada bar/donut) walaupun data fixture ada.
  - Regression test sebelumnya (123 tes) adalah pure data/selector tests; tidak ada yang me-render component `ReportScreen`/chart, sehingga kegagalan mount/wiring/visual tidak terdeteksi.
- **Inferensi yang belum dapat dibuktikan tanpa perangkat:**
  - Karena tidak ada ADB/logcat/screenshot dari Redmi 10C, tidak dapat dipastikan apakah perangkat pengguna benar-benar memuat bundle M4C lama (stale bundle), apakah pengguna membuka bulan yang salah, atau apakah ada masalah native `react-native-svg` di Expo Go 58.0.7. Source, bundle server, sourcemap, dan render JS tidak menunjukkan error.
- **Tindakan M4C.2:**
  - Metro di-restart bersih dengan `--clear` dan dipertahankan.
  - Chart di-hardening agar rendering tidak bergantung pada percentage positioning absolute dan agar ukuran terukur dapat dilihat lewat `onLayout`.
  - Probe development A/B/C ditambahkan untuk mengisolasi masalah native SVG vs layout View vs geometri.
  - Fixture message dan dev hint periode diperjelas.
  - Component rendering check ditambahkan agar wiring/mounting/geometri teruji otomatis.

## 6. Perubahan Sebelum vs Sesudah

| Area | Sebelum (M4C.1 baseline `94f11f5`) | Sesudah (M4C.2) |
| --- | --- | --- |
| `FinancialTrendChart` | Grouped vertical bars 12 dp, tinggi plot 140 dp, sumbu Y, grid lines dengan `bottom: '<n>%'`, label minggu `bucket.label` lengkap. | Tetap grouped vertical bar chart. Grid lines memakai posisi numerik dp (bukan percentage string). Container eksplisit `alignSelf: 'stretch'`; bar `flexShrink: 0`. `testID="financial-trend-chart"`. Ditambah `onLayout` yang mengukur lebar plot dan menampilkan `Diagnostik dev: lebar plot X dp, tinggi 140 dp, N minggu, skala maks ...` (production guard `__DEV__`). |
| `CategoryBreakdownChart` | Donut `react-native-svg` 220 dp, radius 88, stroke 22; track `surfaceMuted`; `strokeDasharray` array; `strokeDashoffset` selalu diberikan termasuk `-0`. | Tetap donut 220 dp/radius 88/stroke 22. Track memakai `progressTrack` agar lebih terlihat di light/dark. `strokeDasharray` string (`"<dash> <gap>"`); `strokeDashoffset` hanya diberikan bila `startFraction > 0` (tidak mengirim nilai kosong/0). `alignSelf: 'stretch'`, `testID="category-breakdown-chart"`, `onLayout` -> `Diagnostik dev: donut X dp, N segmen.` (production guard `__DEV__`). |
| `BudgetProgressCard` | Progress bar khusus anggaran. | **Tidak diubah.** Formula, overbudget, lifecycle, selector, command, dan layout dipertahankan. |
| `CategoryBreakdownRow` | Baris legenda dengan color swatch, nama, nominal, persentase. | Tetap sama (M4C.1 sudah menghapus `ProgressBar`). |
| Route development | Tidak ada probe. | `/chartProbe` (`mobile/src/app/chartProbe.tsx`) dengan Probe A `View` dua bar, Probe B `Svg` + `Circle`, Probe C donut 3 segmen 50/30/20; production guard `if (!__DEV__)`; tombol "Buka probe grafik (dev)" di Pengaturan. |
| Fixture | `loadChartFixture` hanya menyebut "bulan lalu". | Pesan menyebut periode eksplisit (mis. `Fixture grafik M4C dimuat untuk November 2026 ... Buka Laporan bulanan lalu pilih November 2026`). `ReportScreen` menampilkan hint dev saat periode kosong. |
| Regression tests | 123 pure core tests. | 127 mobile tests (+4 SVG guard) + `npm run test:charts` (component rendering check dengan `react-native-svg` asli). |
| Security guard | Belum ada guard statis SVG. | `scripts/check-svg-security.mjs` + integrasi ke `check-boundaries.mjs` (`npm test`) + negative tests di `mobile/tests/svg-security-guard.test.ts`. |

## 7. File yang Diubah / Ditambahkan

Diubah:
- `mobile/src/components/FinancialTrendChart.tsx` - hardening grid lines, flex, testID, onLayout diagnostic.
- `mobile/src/components/CategoryBreakdownChart.tsx` - track color, dasharray string, dashoffset condition, testID, onLayout diagnostic.
- `mobile/src/app/report.tsx` - dev hint periode fixture saat laporan kosong.
- `mobile/src/app/settings.tsx` - tombol "Buka probe grafik (dev)".
- `mobile/src/store/NativeStoreProvider.tsx` - pesan fixture menyebut periode aktual.
- `mobile/src/app/_layout.tsx` - registrasi route `chartProbe`.
- `mobile/package.json` - script `test:charts` (tidak ada dependency baru).
- `scripts/check-boundaries.mjs` - menjalankan SVG security guard dan gagal bila ada pelanggaran.

Baru:
- `mobile/src/app/chartProbe.tsx`
- `scripts/check-svg-security.mjs`
- `mobile/tests/svg-security-guard.test.ts`
- `mobile/scripts/chart-render-check.mjs`
- `mobile/scripts/chart-render/entry.tsx`
- `mobile/scripts/chart-render/mock-react-native.tsx`
- `mobile/scripts/chart-render/mock-theme.ts`
- `mobile/scripts/chart-render/mock-store.ts`
- `mobile/scripts/chart-render/mock-expo-router.ts`
- `mobile/scripts/chart-render/mock-icons.tsx`
- `mobile/scripts/chart-render/mock-safe-area.tsx`
- `mobile/scripts/chart-render/mock-components.tsx`

Tidak diubah: `src/core/finance.ts`, financial selectors, `budgetCommands.ts`, `CommitQueue`, `BudgetProgressCard.tsx`, formula anggaran, dependency `react-native-svg@15.16.0`.

## 8. Regression Coverage Gap

Kenapa 123 regression tests sebelumnya tidak mendeteksi chart yang tidak tampil:
- Seluruh tes sebelumnya adalah pure unit tests terhadap core/selectors/fixture (`mobile/tests/*.test.ts`): memeriksa angka, bukan elemen React yang dirender.
- Tidak ada test yang me-import `ReportScreen`, `FinancialTrendChart`, atau `CategoryBreakdownChart`; sehingga tidak ada yang memverifikasi:
  - report benar-benar me-mount kedua komponen;
  - props yang diterima chart benar;
  - conditional empty/non-empty;
  - output elemen bar (tinggi 140/14/8/6 dp);
  - jumlah circle donut (track + segmen);
  - token warna light/dark;
  - `react-native-svg` JS module dapat di-resolve dan dirender.
- Tidak ada static guard yang mencegah pemakaian API SVG terlarang.

Coverage baru:
1. **Pure unit tests** (`mobile/tests/m4c-chart.test.ts`, 10 tes): fixture deterministik, weekly buckets, donutSegments, donutDash, axis helpers, archived/rename/missing category, transfer exclusion, empty period, cross-month edit, removeDemo.
2. **Component rendering test** (`mobile/scripts/chart-render-check.mjs`, dijalankan lewat `npm run test:charts`): membundel `ReportScreen` dengan mock primitif React Native tetapi `react-native-svg` asli, lalu memeriksa markup untuk wiring, mounting, bar heights, circle count, light/dark, empty, single category, many categories, invalid data, large amount. Ini bukan bukti visual perangkat.
3. **Security static guard tests** (`mobile/tests/svg-security-guard.test.ts`, 4 tes): allowed `Svg`/`Circle`, semua named import terlarang, subpaket css/require/JSX, komentar diabaikan, CLI exit 1 untuk pelanggaran.
4. **Physical device E2E**: masih pending user verification (bagian 11-12).

## 9. Security Guard Implementation

File: `scripts/check-svg-security.mjs`.

Aturan:
- Hanya mengizinkan named import `Svg` dan `Circle` dari root `react-native-svg`.
- Melarang import/require subpaket `react-native-svg/css`.
- Melarang named import: `SvgXml`, `SvgUri`, `SvgCss`, `SvgCssUri`, `SvgWithCss`, `SvgWithCssUri`, `LocalSvg`, `WithLocalSvg`, `inlineStyles`.
- Melarang named import lain dari `react-native-svg` selain `Svg` dan `Circle`.
- Melarang JSX `<SvgXml>`, `<SvgUri>`, `<SvgCss>`, `<SvgCssUri>`, `<SvgWithCss>`, `<SvgWithCssUri>`, `<LocalSvg>`, `<WithLocalSvg>`.
- Mengabaikan komentar, memeriksa semua file `.ts`/`.tsx` di `mobile/src`.

Integrasi:
- `scripts/check-boundaries.mjs` bagian 9 memanggil `scanSvgDirectory(mobileRoot)`, menambah failure bila ada pelanggaran, dan mencetak:
  ```text
  info: SVG security guard: 86 file mobile/src diperiksa, 0 pelanggaran
  ```
- `npm test` root menjalankan `node scripts/check-boundaries.mjs`, sehingga pelanggaran akan menggagalkan web test suite.
- CLI langsung:
  ```bash
  node scripts/check-svg-security.mjs
  ```
  Output: `PASS: SVG security guard aman (86 file .ts/.tsx diperiksa; hanya Svg/Circle statis diizinkan).` exit 0.

Negative test:
- `mobile/tests/svg-security-guard.test.ts` membuat folder sementara berisi:
  ```tsx
  import { SvgXml } from 'react-native-svg';
  export const Bad = () => <SvgXml xml="<svg/>" />;
  ```
- Menjalankan CLI `scripts/check-svg-security.mjs <folder>`, memastikan exit code 1 dan stderr memuat `FAIL: 3 pelanggaran SVG security guard`, `svg-forbidden-import`, `svg-forbidden-jsx`, `SvgXml`.
- Test juga memastikan source nyata `mobile/src` menghasilkan 0 pelanggaran.

Catatan: temporary risk acceptance Opsi C **bukan** pernyataan bahwa dependency bebas kerentanan. `npm audit` mobile tetap melaporkan 7 findings (5 moderate, 2 high) dari 11 advisory unik (3 `css-what` moderate, 6 `domutils` termasuk 2 high, 2 `minimatch` moderate). Bundle production M4C.2 tetap tidak memuat `css-select`, `css-what`, `domutils`, `css-tree`, atau `minimatch` (sourcemap: 1.406 source, 113 `react-native-svg`, 0 untuk package terdampak).

## 10. Automated Verification Results (M4C.2)

Web (root):
```text
npm test
ℹ tests 69
ℹ pass 69
ℹ fail 0
info: Import graph: 136 file (50 src + 86 mobile/src), 0 siklus
info: SVG security guard: 86 file mobile/src diperiksa, 0 pelanggaran
PASS: batas arsitektur aman (136 file, 136 modul diperiksa).
WEB_TEST_EXIT:0
WEB_TSC_EXIT:0
WEB_BUILD_EXIT:0 (✓ built in 232ms)
WEB_AUDIT_EXIT:0 (found 0 vulnerabilities)
```

Auth Emulator:
```text
ℹ tests 15
ℹ pass 15
ℹ fail 0
AUTH_EXIT:0
```

Mobile:
```text
MOBILE_TSC:0
npx expo-doctor: 20/20 checks passed. No issues detected! DOCTOR_EXIT:0
npx expo install --check: Dependencies are up to date CHECK_EXIT:0
npm audit: 7 vulnerabilities (5 moderate, 2 high)
MOBILE_AUDIT_EXIT:1
npx expo export --platform android:
_expo/static/js/android/entry-b5f9983ff4d9e220ddbeb7a04ea75b93.hbc (3.1MB)
Exported: dist
EXPORT_EXIT:0
```
Ukuran `.hbc` final: **3.119.766 bytes** (M4C.1: 3.117.447 bytes; delta +2.319 bytes karena probe dan diagnostics dev). Production sourcemap M4C.2: `entry-9a68e8359f275243b89a864bef3cee1a.js` 2.029.192 bytes, 1.406 source, 113 `react-native-svg`, 0 `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch`/`react-native-svg/src/css`.

Mobile native regression tests (total **127/127 PASS**):
- `finance.test.ts`: 14/14
- `integrity.test.ts`: 10/10
- `m4b.test.ts`: 19/19
- `m4c.test.ts`: 24/24
- `m4c-chart.test.ts`: 10/10
- `reminders.test.ts`: 10/10
- `schedule.test.ts`: 11/11
- `subjects.test.ts`: 9/9
- `svg-security-guard.test.ts`: 4/4
- `tasks.test.ts`: 16/16

Component rendering check (`cd mobile && npm run test:charts`):
```text
PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount.
NPM_TEST_CHARTS_EXIT:0
```

Node smoke harness:
```text
SUMMARY 14/14 PASS, 0 FAIL
SMOKE_EXIT:0
```

Metro final (dipertahankan):
- Session `proc_3746fa5ca923`, wrapper PID 7600, node Metro PID 672.
- `exp://192.168.18.21:8081`, status `packager-status:running`.
- Dev bundle HTTP 200, 6.834.063 bytes, 1554 modules.
- Log: `Android Bundled 8047ms node_modules\expo-router\entry.js (1554 modules)` tanpa WARN/ERROR.
- Tidak ada server duplikat.

## 11. Physical Android Verification (Pending)

- ADB tidak tersedia di mesin ini, sehingga screenshot, UI hierarchy, dan logcat **tidak dapat diambil**.
- Belum ada screenshot aktual yang diterima dalam sesi ini.
- Langkah minimum untuk pengguna:
  1. Pastikan Metro `exp://192.168.18.21:8081` (session `proc_3746fa5ca923`) tetap berjalan.
  2. Di Expo Go, buka/reload proyek ManxTask. Bila masih ragu bundle lama, tekan Reload (shake menu) tanpa menghapus data aplikasi.
  3. Bila perlu data fixture: Profil -> Pengaturan -> "Hapus data contoh" bila akun sudah berisi fixture lama, lalu "Muat fixture grafik M4C (dev)" -> konfirmasi. Pesan sukses akan menyebut periode (bulan kalender sebelumnya).
  4. Buka tab Uang -> **Laporan bulanan** -> pilih periode fixture dengan chevron kiri (mis. November 2026).
  5. Verifikasi 13 item pending dan targeted visual regression pada bagian 12 di bawah.
  6. Bila grafik masih tidak tampil: buka Profil -> Pengaturan -> Diagnostik pengembangan -> **Buka probe grafik (dev)** dan laporkan hasil Probe A (View), Probe B (SVG Circle), Probe C (donut 50/30/20), serta baris "Diagnostik dev" pada kartu grafik.

## 12. Panduan 13 Pending Physical QA + Targeted Visual Regression

Gunakan fixture grafik M4C (`m4c-chart-fixture-v1`, bulan kalender sebelumnya). Pada 25 Desember 2026 periode fixture = **November 2026**.
Expected ringkasan fixture: pemasukan Rp500.000; pengeluaran Rp100.000; arus kas bersih Rp400.000; anggaran Rp200.000; budget usage 50% (terpakai Rp100.000, sisa Rp100.000); Makanan Rp50.000/50%; Transportasi Rp30.000/30%; Pendidikan Rp20.000/20%.
Expected mingguan: Minggu 1 `1–7` pemasukan Rp500.000/pengeluaran Rp0; Minggu 2 `8–14` pemasukan Rp0/pengeluaran Rp50.000; Minggu 3 `15–21` pemasukan Rp0/pengeluaran Rp30.000; Minggu 4 `22–28` pemasukan Rp0/pengeluaran Rp20.000; Minggu 5 `29–akhir` Rp0/Rp0.

| # | Item pending | Langkah konkret | Expected numerik / visual |
| --- | --- | --- | --- |
| 1 | Grafik pemasukan sesuai transaksi aktual | Buka Laporan bulanan periode fixture | Legend `Pemasukan Rp500.000`; bar hijau minggu 1 (= Rp500.000) setinggi 140 dp; bar hijau minggu 2-5 = 0; daftar `1–7 Nov: Pemasukan Rp500.000 • Pengeluaran Rp0`. |
| 2 | Grafik pengeluaran sesuai transaksi aktual | Lihat bar biru | Legend `Pengeluaran Rp100.000`; bar biru minggu 2 = 14 dp (Rp50.000), minggu 3 = 8 dp (Rp30.000), minggu 4 = 6 dp (Rp20.000), minggu 1 & 5 = 0; daftar nominal eksak sesuai. |
| 3 | Pengelompokan grafik mingguan benar | Lihat sumbu X dan daftar | November 2026 (30 hari) -> 5 bucket: `1–7`, `8–14`, `15–21`, `22–28`, `29–30`; daftar `1–7 Nov` ... `29–30 Nov`; transaksi tanggal 3 di minggu 1, 10 di minggu 2, 17 di minggu 3, 24 di minggu 4. |
| 4 | Label grafik dapat dibaca | Lihat sumbu Y, sumbu X, caption | Sumbu Y: `Rp0`, `Rp125 rb`, `Rp250 rb`, `Rp375 rb`, `Rp500 rb`; sumbu X: `1–7` ... `29–30`; caption `Tanggal dalam November 2026 (per minggu)`; `Skala sumbu Y maksimum Rp500.000`; tidak ada teks terpotong. |
| 5 | Grafik periode kosong tidak crash | Tekan chevron kanan ke bulan tanpa data (mis. Desember 2026) | Ringkasan Rp0; grafik `Belum ada aktivitas pada Desember 2026`; donut `Belum ada pengeluaran`; tidak ada `NaN`/`Infinity`; tidak crash. |
| 6 | Breakdown kategori tampil | Kembali ke periode fixture; lihat bagian `Pengeluaran per kategori` | Donut 220 dp tampil dengan `Total pengeluaran Rp100.000` di tengah; daftar legenda di bawah: Makanan, Transportasi, Pendidikan. |
| 7 | Nominal masing-masing kategori benar | Lihat daftar legenda | Makanan `Rp50.000`; Transportasi `Rp30.000`; Pendidikan `Rp20.000`. |
| 8 | Persentase kategori benar | Lihat teks persentase | Makanan `50% dari total pengeluaran`; Transportasi `30%`; Pendidikan `20%`. |
| 9 | Kategori diurutkan berdasarkan pengeluaran terbesar | Lihat urutan legenda | Makanan (Rp50.000) -> Transportasi (Rp30.000) -> Pendidikan (Rp20.000). |
| 10 | Jumlah nominal seluruh kategori sesuai total pengeluaran | Jumlahkan nominal kategori | 50.000 + 30.000 + 20.000 = Rp100.000; sama dengan baris `Total pengeluaran Rp100.000` dan ringkasan Pengeluaran periode `-Rp100.000`. |
| 11 | Kategori arsip tetap muncul pada laporan historis | Tab Uang -> Kelola kategori -> Pendidikan -> Arsipkan; kembali ke Laporan bulanan periode fixture | Pendidikan tetap tampil sebagai `Pendidikan (diarsipkan)`, `Rp20.000`, `20%`; donut tetap 3 segmen; total tetap Rp100.000. |
| 12 | Perubahan nama kategori tercermin pada laporan | Kelola kategori -> Makanan -> edit nama `Makanan & Minuman` -> simpan; kembali ke laporan | Legenda menampilkan `Makanan & Minuman`, `Rp50.000`, `50%`; segmen tetap 3; total tetap Rp100.000. |
| 13 | Grafik tidak menampilkan NaN atau Infinity | Periksa semua teks grafik pada fixture, periode kosong, arsip/rename, transfer, edit lintas bulan | Tidak ada teks `NaN` atau `Infinity`; tidak ada label kosong/aneh; tidak crash. |

Targeted visual regression QA (chart baru):
- Grouped vertical bar chart: bar vertikal berpasangan per minggu; sumbu Y dan grid lines terlihat; legend/daftar nominal ada; tinggi proporsional.
- Donut chart: ring 3 segmen sesuai proporsi 50/30/20; total di tengah; legenda dengan swatch warna, nama, nominal, persentase.
- Light mode: latar putih, teks gelap, bar hijau `#166534` dan biru `#2563EB`, track donut `#CBD5E1`.
- Dark mode: latar navy, bar hijau `#86EFAC` dan biru `#60A5FA`, track donut `#26344D`, teks terbaca.
- Font scaling 100%, 130%, 160%, 200%: label membungkus tanpa terpotong/overflow horizontal; jumlah tick Y berkurang otomatis menjadi 3 saat fontScale > 1.
- Nominal panjang: buat pemasukan Rp1.000.000.000.000 pada bulan uji; sumbu Y menampilkan `Rp1 T`, daftar menampilkan `Rp1.000.000.000.000` tanpa terpotong.
- Empty chart: mengikuti item #5.
- Banyak kategori: buat 7+ kategori pengeluaran; semua muncul di legenda yang dapat di-scroll, warna berulang setelah 6 kategori tetapi nama/nominal membedakan; total donut sama dengan total pengeluaran.
- Scroll: seluruh kartu Laporan bulanan dapat dicapai sampai bawah; tidak ada elemen tertutup.
- Layar Redmi 10C (360 dp): tidak ada horizontal overflow; bar/donut berada di tengah area kartu; tombol dan teks nyaman dibaca.
- Probe development (bila perlu): Profil -> Pengaturan -> Diagnostik pengembangan -> "Buka probe grafik (dev)". Probe A harus menunjukkan dua bar vertikal (hijau 80 dp, biru 40 dp); Probe B harus menunjukkan lingkaran biru garis tebal; Probe C harus menunjukkan donut 3 segmen 50/30/20 dengan total Rp100.000. Baris "Diagnostik dev" di kartu grafik menampilkan lebar plot/donut terukur (mis. lebar plot 212 dp untuk layar 360 dp).

## 13. Delivery Gate M4C.2

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Grouped vertical bar chart terlihat di Redmi 10C | **WAITING USER VERIFICATION** | Source + component render check PASS; physical evidence belum ada (ADB tidak tersedia, screenshot belum diterima) |
| Donut chart terlihat di Redmi 10C | **WAITING USER VERIFICATION** | Source + component render check PASS (react-native-svg asli, 4 circle); physical evidence belum ada |
| Nominal dan proporsi sesuai fixture | PASS (automated) | `m4c-chart.test.ts` 10/10; `chart-render-check.mjs`; expected 50/30/20, Rp500.000/Rp100.000/Rp400.000 |
| Budget progress tetap berfungsi | PASS (tidak diubah) | `BudgetProgressCard.tsx` tidak diubah; `m4c.test.ts` 24/24 |
| Light/dark mode berfungsi | PASS (static/component render); physical pending | Token light/dark diverifikasi di `chart-render-check.mjs`; `useTheme` token dipakai semua komponen |
| Tidak ada clipping atau crash | PASS (static/component); physical pending | Layout flex/minWidth 0, tanpa numberOfLines; render check tanpa error; physical belum |
| Automated regression tests lulus | PASS | web 69/69; mobile 127/127; smoke 14/14; auth 15/15; boundary 136 file 0 siklus |
| SVG security guard lulus | PASS | `node scripts/check-svg-security.mjs` exit 0; `svg-security-guard.test.ts` 4/4; boundary check mencetak 0 pelanggaran |
| 13 pending physical QA dikonfirmasi | **WAITING USER VERIFICATION** | Bagian 12 |
| Targeted visual regression QA dikonfirmasi | **WAITING USER VERIFICATION** | Bagian 12 |
| Dokumentasi lengkap | PASS | Report ini + pembaruan dokumen terkait |
| Working tree bersih | PASS setelah commit final | `git status --short` kosong |

**Keputusan: WAITING USER VERIFICATION.** Perbaikan source, static guard, component rendering check, dan seluruh automated verification lulus. M4C belum GO sampai pengguna mengonfirmasi 13 item pending dan targeted visual regression QA pada Redmi 10C, serta architectural review selesai. Tidak ada tag `phase-6a-complete`, tidak ada push/deployment, M5 tidak dimulai.

## 14. Known Limitations

- Physical Android QA M4C.2 belum dilakukan; semua klaim visual perangkat menunggu konfirmasi pengguna.
- Tidak ada screenshot perangkat yang tersedia. Screenshot light/dark/empty/budget progress diminta dari pengguna melalui checklist bagian 12.
- ADB wireless / UI hierarchy / logcat tidak tersedia di mesin pengembangan.
- `react-native-svg@15.16.0` tetap membawa 11 advisory transitive (7 findings: 5 moderate, 2 high) pada `npm audit`; sesuai Opsi C tidak di-override dan tidak di-downgrade. Review keamanan ulang tetap diperlukan sebelum standalone APK release.
- Probe `/chartProbe` adalah development-only dan dilindungi `__DEV__`; bukan bagian production UI.
- Component rendering check memakai mock primitif React Native (bukan renderer native); ia membuktikan mount/wiring/geometri/props, bukan hasil piksel di Android.
- Batas fitur M4C sebelumnya tetap: belum ada hapus/nonaktifkan anggaran, belum ada anggaran per kategori/rollover/recurring, belum ada saldo historis per periode, edit/hapus transfer dan catatan transfer belum didukung.
