# PHASE6A_M4C_ACCESSIBILITY_REPORT.md

- Proyek: `D:\ManxTask`
- Tanggal: 26 Desember 2026
- Branch: `phase-6a/native-ui-navigation`
- Baseline commit: `8e684c2` (`8e684c249b67e56f3d8cc5d770e3f9ae69717b8f`)
- Perangkat QA utama: **MuMuPlayer emulator** (`127.0.0.1:16384`, MuMuPlayerGlobal-12.0-0, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp)
- Perangkat historical: Redmi 10C (`220333QAG`, Android 13, Expo Go 58.0.7) - bukti sebelumnya tidak diubah
- Status: **M4C.3 selesai diimplementasikan dan diverifikasi pada emulator MuMuPlayer; recommended M4C GO untuk development milestone**. Physical APK validation tetap release gate. M5 belum dimulai.

Dokumen terkait:
- `MUMUPLAYER_QA_INTEGRATION_REPORT.md` - integrasi MuMuPlayer dan PoC.
- `PHYSICAL_ANDROID_AUTOMATION_REPORT.md` - historical physical Android automation (Redmi 10C).
- `PHASE6A_M4C_RENDERING_FIX_REPORT.md` - M4C.2 chart rendering fix (sumber temuan F-01..F-04).
- `PHASE6A_M4C_SECURITY_REVIEW.md` - Opsi C temporary risk acceptance.
- `mobile/e2e/README.md` - cara menjalankan seluruh runner/suite.

## 1. Root cause accessibility defect

Temuan visual M4C.2 (sebelum perbaikan):
- **F-01**: nominal ringkasan ter-wrap di tengah angka saat font scale >= 1.3 (450 dp) atau pada 360 dp: `+Rp400.0` / `00`, `+Rp500.00` / `0`, `-Rp100.00` / `0`; pada font 2.0 teks tengah donut terpecah `Total pengel` / `uaran` dan `Rp100.00` / `0`.
- **F-02**: pada font 2.0 label sumbu X grafik menyatu (`8–1415–22`) dan label sumbu Y terpecah 3 baris (`Rp5` / `00` / `rb`).
- **F-03**: pada lebar 360 dp (density 320), `Selisih bersih` ter-wrap `+Rp400.0` / `00`.
- **F-04**: pada nominal maksimum `Rp1.000.000.000.000`, baris `Selisih bersih` ter-wrap dua baris.

Penyebab di source:
1. `mobile/src/components/MonthlyReportSummary.tsx` - `SummaryRow` memakai `flexDirection: 'row'` dengan label **dan** nominal sama-sama `flexShrink: 1`. Saat ruang sempit/font besar, nominal tidak mendapat ruang intrinsik dan `Text` Android memenggal angka di tengah token.
2. `mobile/src/components/BudgetProgressCard.tsx` - `AmountRow` memiliki pola yang sama (`flexShrink: 1` pada nominal), dan blok "Terpakai 50% dari Rp200.000" memakai row yang dipaksa sesempit layar.
3. `mobile/src/components/CategoryBreakdownChart.tsx` - pusat donut memakai `paddingHorizontal: 36` tetap (lebar tersisa 148 dp) sehingga `Rp100.000` pada font 2.0 terpecah; label total dan baris total bawah juga memakai `flexShrink: 1`.
4. `mobile/src/components/FinancialTrendChart.tsx` - lebar sumbu Y tetap `Y_AXIS_WIDTH = 68` dp (label `Rp500 rb` tidak muat saat 2.0) dan semua label sumbu X ditampilkan sekaligus (5 kolom di area plot sempit).
5. `mobile/src/components/CategoryBreakdownRow.tsx` - nama dan nominal dalam satu baris dengan keduanya `flexShrink: 1`, nominal bisa ter-wrap.
6. `mobile/src/app/(tabs)/money.tsx` + `mobile/src/components/WalletBalanceCard.tsx` - kartu Cash/Cashless selalu `flexDirection: 'row'` dengan `flex: 1` hardcode; pada 360 dp/font besar kartu terlalu sempit.
7. `mobile/src/components/FinanceSummaryCard.tsx` - **diaudit, tidak terdampak**: nilai berada di baris penuh sendiri di bawah label; tidak diubah.

## 2. Perubahan source

File baru:
- `mobile/src/theme/responsive.ts`
  - `COMPACT_WIDTH = 380`, `LARGE_FONT_SCALE = 1.05`.
  - `useResponsiveLayout(): { width, fontScale, compact }` dengan `compact = fontScale > 1.05 || width < 380` (menggunakan `useWindowDimensions()`).
  - `clamp` tidak diperlukan; `fontScale` non-finite jatuh ke 1.

File diubah:

| File | Perubahan |
| --- | --- |
| `mobile/src/components/MonthlyReportSummary.tsx` | `SummaryRow`: compact -> satu kolom (`gap: 2`), label di atas, nominal di bawah, nominal `numberOfLines={1}` + `adjustsFontSizeToFit` + `minimumFontScale={0.85}`. Non-compact -> tetap row, nominal `flexShrink: 0` agar label yang mengalah, bukan nominal. |
| `mobile/src/components/BudgetProgressCard.tsx` | `AmountRow`: compact -> satu kolom; non-compact nominal `flexShrink: 0`. Blok "Terpakai / 50% / dari Rp200.000" compact -> satu kolom (sebelumnya row + flexWrap). Judul, progress bar, dan status tidak diubah. |
| `mobile/src/components/CategoryBreakdownRow.tsx` | Compact -> nama di baris sendiri, nominal di baris sendiri; non-compact nominal `flexShrink: 0`. Accessibility label tetap sama. |
| `mobile/src/components/CategoryBreakdownChart.tsx` | Pusat donut: `paddingHorizontal` 8 saat `fontScale > 1.05` (sebelumnya 36), label `Total pengeluaran` dan nominal `maxWidth: 146`; nominal memakai `numberOfLines={1}` + `adjustsFontSizeToFit` + `minimumFontScale={0.85}` saat `fontScale > 1.05`. Baris total bawah compact -> satu kolom; nominal non-compact `flexShrink: 0`. |
| `mobile/src/components/FinancialTrendChart.tsx` | `Y_AXIS_WIDTH_LARGE_FONT = 112`; saat `fontScale > 1.05`, lebar sumbu Y 112 dp (normal 68 dp) dan sumbu X hanya menampilkan 3 label tersebar (pertama, tengah, terakhir), atau 2 label bila lebar plot < 240 px. Sumbu Y 3 tick saat fontScale > 1 (sudah ada). Daftar nominal mingguan lengkap tetap ditampilkan. |
| `mobile/src/components/WalletBalanceCard.tsx` | Tambah prop `style?: StyleProp<ViewStyle>`; `flex: 1` hardcode dihapus. |
| `mobile/src/app/(tabs)/money.tsx` | Memakai `useResponsiveLayout().compact`; baris kartu dompet `flexDirection: compact ? 'column' : 'row'`; `flex: 1` hanya saat non-compact. |

Tidak diubah:
- Formula dan shared financial selectors (`src/core/finance.ts`, `budgetCommands.ts`, `transactionCommands.ts`, `walletCommands.ts`).
- Financial integrity guards (`assertWalletProjection`, `assertFinancialAggregates`, overflow guards).
- Design tokens, light/dark theme, touch target 48 dp, `allowFontScaling` (tidak dinonaktifkan).
- Dependency / `package.json` / lockfile.
- Tidak ada ellipsis untuk nominal penting; tidak ada `numberOfLines` yang membuang nominal.
  `adjustsFontSizeToFit` hanya dipakai pada nilai nominal ringkasan/donut saat compact/teks besar dengan batas bawah 0.85 agar tidak pernah mengecil sampai tidak terbaca.

## 3. Bukti before/after

### Before (historical physical, Redmi 10C, commit 8e684c2 sebelum M4C.3)
Evidence flat di `.scratch/adb-qa/screenshots/` dan `.scratch/adb-qa/hierarchy/`:
- `font-200-top.png`, `font-200-chart.png`, `font-200-donut.png` (run 17:5x-18:16 WIB)
- `density-360-top.png`, `density-360-chart.png`, `density-360-donut.png`
- `long-nominal-top.png`, `long-nominal-chart.png`
- `report-nov-*`, `report-nov-light-*`, `report-nov-dark-*`, `report-dec-empty-*`, `report-nov-archived-donut.png`, `report-nov-renamed-donut.png`, `many-categories-*`, `probe-top.png`, `beranda.png`

Temuan before yang relevan (inspeksi vision Hermes):
- 450 dp / font 2.0: nominal ringkasan ter-wrap (`+Rp400.0` / `00`); pusat donut `Total pengel` / `uaran`, `Rp100.00` / `0`; label sumbu Y 3 baris; sumbu X menyatu.
- 360 dp / font 1.0: `Selisih bersih` `+Rp400.0` / `00`.
- Nominal maksimum `Rp1.000.000.000.000`: `Selisih bersih` dua baris.

### After (MuMuPlayer emulator, source M4C.3)
Evidence run-scoped di `.scratch/adb-qa/runs/emulator/<runId>/screenshots/`:
- 450 dp / font 2.0 (`f200`, run `2026-12-26T16-07-39-295Z`):
  - summary `+Rp500.000`, `-Rp100.000`, `+Rp400.000`: masing-masing satu baris (tinggi 104 px = 26 dp x 2.0 x 2.0 px/dp);
  - `Rp100.000` (donut/total) satu baris (80 px);
  - sumbu Y: `Rp500 rb`, `Rp250 rb`, `Rp0` - masing-masing satu baris, tidak bertumpuk;
  - sumbu X: `1–7`, `15–21`, `29–30` - 3 label tersebar, tidak bertumpuk;
  - pusat donut: `Total pengeluaran` 2 baris + `Rp100.000` utuh di dalam lubang;
  - wallet Cash/Cashless bertumpuk satu kolom, nominal utuh.
- 360 dp / font 2.0 (`w360f200`, run `2026-12-26T16-53-04-656Z`):
  - nominal ringkasan dan donut satu baris (104 px / 80 px);
  - sumbu Y: `Rp500 rb`, `Rp250 rb`, `Rp0` satu baris, tidak bertumpuk;
  - sumbu X: `1–7`, `29–30` (2 label) - terbaca, tidak bertumpuk;
  - tidak ada overflow horizontal (semua node 13 snapshot dalam 720 px).
- 450 dp / font 1.0 (`base450`, run `2026-12-26T14-18-09-129Z`): nominal, chart 5 tick Y + 5 label X, donut, tidak ada overflow.
- 360 dp / font 1.0 (`w360`, run `2026-12-26T14-33-41-010Z`): ringkasan satu kolom, nominal utuh, chart 5 tick Y + 5 label X.
- Light mode (`light450`, run `2026-12-26T14-20-19-686Z`): ringkasan & chart terbaca, kontras baik.
- Nominal maksimum `Rp1.000.000.000.000`:
  - `max450` (450 dp, font 1.0, run `2026-12-26T14-57-57-327Z`): `+Rp1.000.000.000.000` satu baris.
  - `max450f200` (450 dp, font 2.0, run `2026-12-26T14-59-29-456Z`): satu baris.
  - `max360f200` (360 dp, font 2.0, run `2026-12-26T15-18-19-864Z`): satu baris (104 px) dengan `adjustsFontSizeToFit` minimum 0.85.
- Empty report (`empty450`, run `2026-12-26T14-22-08-167Z`): `Belum ada aktivitas pada Desember 2026`, `Belum ada pengeluaran`, tanpa NaN/Infinity.
- Transaksi `Rp400.000` (`rp400k`, run `2026-12-26T14-23-03-124Z`): `-Rp400.000` dan legend `Pengeluaran Rp400.000` satu baris.
- Kategori arsip (`archive`, run `2026-12-26T15-27-33-018Z`): `Pendidikan (diarsipkan)` Rp20.000 / 20%, total tetap Rp100.000.
- Kategori rename (`rename`, run `2026-12-26T15-28-55-485Z`): `Makanan & Minuman` Rp50.000 / 50%, simbol `&` benar.
- Many categories (7): donut 7 segmen, total Rp70.000, legenda 7 kategori `Uji A`..`Uji G` tersebar di lebih dari satu layar scroll; warna ke-7 berulang dari palet 6 warna. Screenshot: `many-categories-donut.png`, `many-categories-legend-1.png`, `many-categories-legend-2.png` (run `2026-12-26T15-35-34-198Z`).
- Chain chart 5 tick Y + 5 label X dan bar hijau/biru: PASS pada fixture run final `2026-12-26T16-48-06-596Z` (`report-nov-chart.png`), light/dark theme run `2026-12-26T15-24-39-552Z`.

## 4. Hasil automated regression M4C.3

### 4.1 A11y cases (MuMuPlayer, final source untuk f200/w360f200)

Total 12 case: **142 PASS, 0 FAIL, 12 NOT VERIFIED (visual)**. Semua 12 visual sudah diinspeksi Hermes vision dan terklasifikasi **PASS** (dengan catatan minor di bagian 5).

| Case | Konfigurasi | Run ID | PASS | FAIL | NV | Report |
| --- | --- | --- | --- | --- | --- | --- |
| base450 | 450 dp, font 1.0, sistem (dark) | 2026-12-26T14-18-09-129Z | 13 | 0 | 1 | `a11y-chart-base450-2026-12-26T14-18-09-129Z.json` |
| light450 | 450 dp, font 1.0, light | 2026-12-26T14-20-19-686Z | 15 | 0 | 1 | `a11y-chart-light450-2026-12-26T14-20-19-686Z.json` |
| empty450 | report kosong | 2026-12-26T14-22-08-167Z | 7 | 0 | 1 | `a11y-chart-empty450-2026-12-26T14-22-08-167Z.json` |
| rp400k | transaksi Rp400.000 | 2026-12-26T14-23-03-124Z | 8 | 0 | 1 | `a11y-chart-rp400k-2026-12-26T14-23-03-124Z.json` |
| f130 | 450 dp, font 1.3 | 2026-12-26T14-28-24-993Z | 14 | 0 | 1 | `a11y-chart-f130-2026-12-26T14-28-24-993Z.json` |
| f160 | 450 dp, font 1.6 | 2026-12-26T14-29-40-554Z | 14 | 0 | 1 | `a11y-chart-f160-2026-12-26T14-29-40-554Z.json` |
| f200 | 450 dp, font 2.0 | 2026-12-26T16-07-39-295Z | 15 | 0 | 1 | `a11y-chart-f200-2026-12-26T16-07-39-295Z.json` |
| w360 | 360 dp, font 1.0 | 2026-12-26T14-33-41-010Z | 13 | 0 | 1 | `a11y-chart-w360-2026-12-26T14-33-41-010Z.json` |
| w360f200 | 360 dp, font 2.0 | 2026-12-26T16-53-04-656Z | 14 | 0 | 1 | `a11y-chart-w360f200-2026-12-26T16-53-04-656Z.json` |
| max450 | nominal maksimum, 450 dp, font 1.0 | 2026-12-26T14-57-57-327Z | 9 | 0 | 1 | `a11y-chart-max450-2026-12-26T14-57-57-327Z.json` |
| max450f200 | nominal maksimum, 450 dp, font 2.0 | 2026-12-26T14-59-29-456Z | 10 | 0 | 1 | `a11y-chart-max450f200-2026-12-26T14-59-29-456Z.json` |
| max360f200 | nominal maksimum, 360 dp, font 2.0 | 2026-12-26T15-18-19-864Z | 10 | 0 | 1 | `a11y-chart-max360f200-2026-12-26T15-18-19-864Z.json` |

Assertion kunci yang diverifikasi otomatis (contoh dari `w360f200` run final):
- `A11Y-AMOUNT-500K`: 2 node terukur; tinggi maksimum 104 px (batas 140,4 px) -> satu baris.
- `A11Y-AMOUNT-100K`: 104 px -> satu baris.
- `A11Y-AMOUNT-400K`: 104 px -> satu baris.
- `A11Y-TOTAL-100K`: 3 node terukur; maksimum 80 px (batas 108 px) -> satu baris.
- `A11Y-CAT-50K`: 80 px -> satu baris.
- `A11Y-TICKS-3`: `Rp500 rb`, `Rp250 rb`, `Rp0` ada; `A11Y-TICKS-DENSE`: `Rp375 rb`, `Rp125 rb` tidak ada.
- `A11Y-NO-NAN`: tidak ada `NaN`/`Infinity`.
- `A11Y-NO-OVERFLOW`: semua node 13 snapshot dalam lebar 720 px.
- `ENV-RESTORE-FONT`: 1.0; `ENV-RESTORE-DENSITY`: override null, effective 320.
- `RT-01-RUNTIME`: 0 error pada logcat PID 11953 sejak `23:53:02` (waktu run final w360f200).

### 4.2 Suite M4C.2 pada MuMuPlayer

Total: **55 PASS, 0 FAIL, 10 NOT VERIFIED (visual)** (fixture 24 + suite lain 31 = 55; tidak dihitung ganda dengan smoke/a11y).

| Suite | Run ID | PASS | FAIL | NV | Report |
| --- | --- | --- | --- | --- | --- |
| fixture | 2026-12-26T16-48-06-596Z | 24 | 0 | 3 | `m4c-chart-fixture-2026-12-26T16-48-06-596Z.json` |
| theme | 2026-12-26T15-24-39-552Z | 6 | 0 | 2 | `m4c-chart-theme-2026-12-26T15-24-39-552Z.json` |
| archive | 2026-12-26T15-27-33-018Z | 2 | 0 | 1 | `m4c-chart-archive-2026-12-26T15-27-33-018Z.json` |
| rename | 2026-12-26T15-28-55-485Z | 3 | 0 | 1 | `m4c-chart-rename-2026-12-26T15-28-55-485Z.json` |
| many-categories | 2026-12-26T15-33-04-240Z | 2 | 0 | 0 | `m4c-chart-many-categories-2026-12-26T15-33-04-240Z.json` |
| many-transactions | 2026-12-26T15-35-34-198Z | 5 | 0 | 1 | `m4c-chart-many-transactions-2026-12-26T15-35-34-198Z.json` |
| long | 2026-12-26T15-40-22-859Z | 8 | 0 | 1 | `m4c-chart-long-2026-12-26T15-40-22-859Z.json` |
| density | 2026-12-26T15-45-09-481Z | 5 | 0 | 1 | `m4c-chart-density-2026-12-26T15-45-09-481Z.json` |

`npm run test:charts` (component render check) dijalankan setelah perubahan `flexShrink` dan `maxWidth`: **PASS**, exit 0.
`npx tsc --noEmit` (mobile): exit 0.

### 4.3 Ringkasan angka per kategori (tidak dicampur)

| Kategori | Jumlah | Catatan |
| --- | --- | --- |
| Historical physical user QA (Redmi 10C, M4C pertama) | **83/96 PASS**, 13 pending | Dilaporkan pengguna sebelum M4C.1; tidak diubah, tidak dinaikkan menjadi 96/96 |
| Historical physical automated ADB reports (Redmi 10C) | **83 PASS, 0 FAIL, 16 visual NV** | Dari report flat `.scratch/adb-qa/reports/*-report.json` (smoke 10 + m4c 73), terpisah dari 83/96 user QA |
| MuMuPlayer automated QA (latest per flow/suite/case) | **207 PASS, 0 FAIL, 25 visual NV** | smoke 10 + m4c 55 + a11y 142; semua 25 visual diinspeksi Hermes vision -> PASS dengan catatan |
| Host regression | web 69/69, mobile 127/127, auth 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0 | lihat bagian 6 |

Rerun tidak dihitung sebagai tambahan coverage. Untuk a11y, angka 142 hanya berasal dari satu report terbaru per case.

Source fingerprint (`git.diffSha256` di report):
- Final working tree: `ac2b7f6754645d471b89f094648cb3c84c1952937f4faec9e11c343a5723bf1b` (HEAD `8e684c2`, dirty).
- Report dengan fingerprint final: `smoke` (16:40:36), `m4c-chart fixture` (16:48:06), `a11y f200` (16:07:39), `a11y w360f200` (16:53:04).
- Report emulator lain memiliki fingerprint `79dfa69e15e7...`; selisihnya hanya perubahan terakhir pada `CategoryBreakdownChart.tsx` (menambah `maxWidth: 146` untuk label/nominal pusat donut; hanya berdampak saat teks besar). Regression relevan untuk perubahan tersebut sudah dijalankan ulang pada fingerprint final: `a11y f200`, `a11y w360f200`, `npm run test:charts`, `mobile tsc`, `web npm test` (boundary/SVG), dan `m4c fixture`.

## 5. Hasil inspeksi visual (Hermes vision) dan temuan

Seluruh item `NOT VERIFIED` otomatis adalah pemeriksaan visual (runner Node tidak menilai piksel). Hasil inspeksi:

- Probe A/B/C (MuMu, 720x1280): **PASS** - batang hijau lebih tinggi dari biru, cincin biru tebal, donut 50/30/20 bertuliskan Total Rp100.000.
- Grouped bar chart: **PASS** - 5 tick Y (`Rp500 rb`..`Rp0`), 5 label X (`1–7`..`29–30`), bar hijau 1–7 dan biru 8–14/15–21/22–28, legend terbaca, tanpa label bertumpuk.
- Donut chart: **PASS** - 3 segmen 50/30/20, total Rp100.000 di tengah, legenda lengkap.
- Light mode: **PASS** - latar putih, teks gelap, bar hijau/biru, label terbaca.
- Dark mode: **PASS** - latar navy, bar hijau terang/biru terang, kontras baik.
- Empty state: **PASS** - `Belum ada aktivitas pada Desember 2026` dan `Belum ada pengeluaran`.
- Font 1.3: **PASS** - nominal satu baris; chart 3 tick Y, 3 label X, tanpa overlap.
- Font 1.6: **PASS** - nominal satu baris; chart 3 tick Y, 3 label X, tanpa overlap.
- Font 2.0: **PASS** - nominal ringkasan/donut satu baris; Y labels single line di sumbu 112 dp; X labels `1–7`, `15–21`, `29–30` (450 dp) dan `1–7`, `29–30` (360 dp) terbaca tanpa overlap.
- Nominal maksimum `Rp1.000.000.000.000`: **PASS** pada 450 dp font 1.0, 450 dp font 2.0, 360 dp font 2.0 - selalu satu baris.
- 360 dp font 1.0: **PASS** - ringkasan satu kolom, nominal utuh.
- 360 dp font 2.0: **PASS** - nominal utuh (104 px), tanpa overflow horizontal.
- Kategori arsip: **PASS** - `Pendidikan (diarsipkan)` Rp20.000 20%, total Rp100.000.
- Kategori rename: **PASS** - `Makanan & Minuman` Rp50.000 50%, simbol `&` benar.
- Many categories: **PASS** - 7 segmen, total Rp70.000, 7 legenda tersebar di scroll, warna berulang setelah 6 kategori.

Catatan minor (bukan FAIL, perlu kesadaran):
1. `adjustsFontSizeToFit` pada ringkasan compact dapat mengecilkan nominal panjang hingga 85% ukuran normal (mis. nominal maksimum pada 360 dp + font 200%); teks tetap besar dan terbaca, tidak ada digit hilang.
2. Label sumbu X dikurangi menjadi 3 (450 dp) atau 2 (360 dp) saat font > 1.05 sesuai instruksi; daftar nominal mingguan lengkap tetap tersedia di bawah grafik.
3. Pada font 2.0, legenda donut dan daftar mingguan membutuhkan scroll karena tinggi layar MuMu 1280 px (640 dp); tidak ada clipping horizontal.
4. Label tab bar `Beranda` pada font 2.0 ter-wrap menjadi dua baris (`Berand` / `a`) - di luar scope komponen laporan yang diubah, tidak menyebabkan overflow.
5. Overlay Expo Go "Tools" dapat disembunyikan dengan parameter launcher resmi; overlay berasal dari Expo Go (`package="host.exp.exponent"`), bukan ManxTask.

## 6. Regression evidence (host)

Semua dijalankan pada source final (setelah perubahan M4C.3):

| Pemeriksaan | Hasil |
| --- | --- |
| Web unit tests (`npm test`) | **69/69 PASS**, exit 0; boundary PASS **137 file** (50 src + 87 mobile/src), 0 siklus; SVG guard 87 file mobile/src, 0 pelanggaran |
| Web TypeScript (`npx tsc -b`) | exit 0 |
| Web build (`npm run build`) | exit 0, built in 277 ms; `index-DBbcGFS6.css` 29,13 kB; `index-DZT0b1m8.js` 374,68 kB |
| Auth Emulator (`npm run test:auth:emulator`) | **15/15 PASS**, exit 0 |
| Mobile TypeScript (`npx tsc --noEmit`) | exit 0 |
| Chart component render check (`npm run test:charts`) | **PASS**, exit 0 |
| Expo Doctor (`npx expo-doctor`) | **20/20 checks passed** |
| Expo install check (`npx expo install --check`) | Dependencies are up to date, exit 0 |
| Android export (`npx expo export --platform android`) | exit 0; `entry-1f812047c862a4bc6c6ab24e2b2e23fa.hbc` (3.121.824 bytes) |
| Mobile native tests | **127/127 PASS** (finance 14, integrity 10, m4b 19, m4c 24, m4c-chart 10, reminders 10, schedule 11, subjects 9, svg-security-guard 4, tasks 16) |
| Node smoke harness | **14/14 PASS**, exit 0 |
| Production sourcemap reachability | 1.407 sources; shared core 21, application 1, mobile UI 71; `react-native-svg` 113; `react-native-svg/css` 0; `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch` 0; `react-dom`/`react-native-web` 0 |
| Web `npm audit` | 0 vulnerabilities, exit 0 |
| Mobile `npm audit` | **7 vulnerabilities (5 moderate, 2 high)** - transitive `minimatch`/`css-what`/`domutils` via Expo/react-native-svg; **Opsi C temporary risk acceptance dipertahankan**; tidak ada `npm audit fix --force` |
| `git diff --check` | exit 0 (hanya peringatan LF/CRLF Git for Windows) |

## 7. Runtime errors

- Seluruh run final emulator (smoke, 12 a11y case, 8 m4c suite) melaporkan `RT-01-RUNTIME: 0 error` pada logcat app-scoped (`logcat -d --pid=<Expo Go PID>`).
- Tidak ada `FATAL EXCEPTION`, `ReactNativeJS Error/TypeError/ReferenceError`, `Unable to load script`, atau `EventEmitter` error pada run final.
- Selama pengembangan ditemui error reload Expo Go (`Cannot read property 'EventEmitter' of undefined` dari `expo-modules-core/build/EventEmitter.js` karena `ExpoModulesCore` gagal attach JSI saat beberapa reload beruntun). Ini error Expo Go/React Host, bukan kode ManxTask; flow `a11y-chart.mjs` sekarang menerapkan density/font saat aplikasi berhenti (satu cold start), melakukan retry case, dan membatasi logcat sejak attempt terakhir.
- Kegagalan runner yang ditemukan dan diperbaiki selama M4C.3:
  - `rename` timeout snackbar `Kategori diperbarui`: akar masalah adalah snackbar hanya 3,2 detik sedangkan `uiautomator dump` lambat; diperbaiki dengan memverifikasi state persisten (baris kategori baru / tombol `Pulihkan dari arsip`), bukan memperpanjang timeout.
  - `many-categories` FAIL di MuMu: daftar kategori lebih panjang dari satu layar; diperbaiki memakai `collectScroll`.
  - `tapSelector` mengetuk area FAB/tab bar saat tombol `Laporan bulanan` berada di zona bawah; diperbaiki dengan swipe lambat menghindari overlay dan fallback titik x di luar FAB.
  - `bringIntoView` menangani node terpotong atas/bawah dan node [0,0][0,0].
  - Case restore `font_scale null` -> `1.0`: getFontScale menormalisasi nilai default; restore membandingkan nilai efektif.
  - Case 360/450 dp memakai `widthDp` sehingga konsisten antara MuMu (720 px, density 320) dan Redmi (720 px, density 256/320).

## 8. Security status

- Opsi C tetap berlaku: hanya `Svg` dan `Circle` dari root `react-native-svg`; `scripts/check-svg-security.mjs` + `scripts/check-boundaries.mjs` memastikan 0 pelanggaran.
- Tidak ada dependency baru atau perubahan lockfile; tidak ada downgrade Expo; tidak ada `npm audit fix --force`.
- Re-audit reachability pada source final: production sourcemap 1.407 source, 113 `react-native-svg`, 0 `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch`/`react-native-svg/css`; 0 di bundle JS.
- Evidence/screenshot/log berada di `.scratch/` yang di-ignore; tidak ada pairing code atau data pribadi yang disimpan.
- Akses perangkat dibatasi ke Expo Go (`host.exp.exponent`); daftar aplikasi pihak ketiga di MuMu hanya paket tersebut. Tidak ada root, tidak ada perubahan firewall/keamanan Windows/BIOS.

## 9. Environment final check

| Item | Nilai terakhir |
| --- | --- |
| ADB target | `127.0.0.1:16384 device product:M2007J17C model:M2007J17C device:M2007J17C transport_id:3` |
| Font scale MuMu | `1.0` (nilai awal efektif 1.0; setting MuMu semula `null`) |
| Density override | tidak ada; effective `Physical density: 320` (720x1280 = 360 dp) |
| Automation process tertinggal | tidak ada (`Get-CimInstance` filter `a11y-chart`/`m4c-chart`/`smoke.mjs` kosong) |
| Metro | session `proc_698404cbf327`, node PID 20672, `exp://192.168.18.21:8081`, `packager-status:running`, satu listener port 8081 |
| Dependency berubah | tidak ada (`git diff --stat -- package.json package-lock.json mobile/package.json mobile/package-lock.json` kosong) |
| Data pribadi | tidak diakses; MuMu hanya berisi `host.exp.exponent`; Redmi tidak lagi terhubung |
| Redmi 10C | tidak terjangkau sejak sekitar 23:0x WIB (ping timeout); transport ADB sudah diputus; pairing authorization tidak dihapus. Pengaturan terakhir yang terverifikasi sebelum offline: font_scale 1.0, density override 256 |

## 10. Known limitations & remaining physical validation

- MuMuPlayer adalah emulator VirtualBox API 32 x86_64; bukan bukti fisik. **Physical APK validation tetap release gate** (APK mandiri/Gradle build, Firebase Auth production, Google Sign-In, SQLite persistence, Firestore rules/sync, Android notifications, TalkBack, Lint, iOS tetap NOT TESTED).
- Physical Android M4C user QA masih 83/96 PASS dengan 13 item pending; tidak dinaikkan tanpa bukti physical baru. Semua item tersebut kini **emulator-verified PASS** di MuMuPlayer.
- Resolusi MuMu 720x1280 (tinggi 640 dp) lebih pendek dari rekomendasi 720x1600; scroll lebih banyak.
- `globalThis.crypto.randomUUID` false di Expo Go MuMu; aplikasi memakai `expo-crypto`.
- Optimasi MuMuPlayer (CPU 4 core, RAM 3072 MB, FPS 30) belum diterapkan; perlu persetujuan dan restart instance.
- Edit lintas bulan (date picker manual) belum diotomatiskan; masih manual verification.
- Screenshot evidence tidak di-commit; hanya path/SHA di report JSON.

## 11. Rekomendasi M4C GO/NO-GO

**Recommended: M4C GO untuk development milestone** (conditional GO).

Alasan:
- Root cause wrapping nominal dan label sumbu sudah diperbaiki di komponen yang terdampak, dengan responsive layout berbasis lebar tersedia dan `fontScale`, tanpa mengubah formula, selector, financial guards, token, atau dependency.
- Automated regression pada MuMuPlayer: **207 PASS, 0 FAIL** (25 visual NV seluruhnya sudah diinspeksi Hermes vision dan PASS dengan catatan minor), 0 runtime error.
- 13 item pending QA: 12 PASS otomatis + visual, item 13 PASS untuk NaN/Infinity (sub-kasus edit lintas bulan manual).
- 10 targeted visual regression QA: semuanya PASS pada emulator (visual + automated).
- Host regression: web 69/69, native 127/127, auth 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0, boundary 137 file 0 siklus, SVG guard 0 pelanggaran, sourcemap advisory 0.
- Tidak ada temuan kegagalan visual yang memblokir; catatan minor (auto-fit 85% pada nominal maksimum 360 dp + 200%, pengurangan label sumbu X saat font besar, wrapping tab label pada 200%) sudah sesuai toleransi yang diminta atau di luar scope komponen laporan.

Syarat yang tetap berlaku: review/approval pengguna/architectural, dan **physical APK validation sebelum release**. M4C belum boleh disebut production-ready dan M5 belum dimulai.
