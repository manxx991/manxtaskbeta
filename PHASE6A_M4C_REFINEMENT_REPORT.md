# PHASE6A_M4C_REFINEMENT_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 25 Desember 2026
Tahap: Phase 6A M4C.1 - Financial Chart Visualization Refinement
Baseline: commit `f506e7b` (`docs: add phase 6A M4C anti-slop UI delivery gate`)
Branch kerja: `phase-6a/native-ui-navigation`

Commit implementasi M4C.1:
- `69672a3` `feat(core): format compact Rupiah for chart axis`
- `b2feaef` `feat(mobile): refine financial charts into grouped bars and donut`
- `47b7cd1` `test(mobile): add chart visualization regression coverage`
- Dokumentasi ini: commit setelah `47b7cd1`.

Delivery Gate M4C.1: **WAITING USER VERIFICATION**. Refinement selesai dan seluruh verifikasi otomatis lulus; 13 item physical QA M4C yang belum dikonfirmasi serta targeted visual regression QA M4C.1 menunggu pengguna. M4C belum GO dan M5 belum dimulai. Tag `phase-6a-complete` tidak dibuat.

## Pembaruan M4C.2 - Physical Android Chart Rendering Bug Fix (25 Desember 2026)

- Hasil physical Android QA M4C.1: **83/96 PASS**, **13 skenario belum dikonfirmasi** (pending verification, bukan failed tests), native regression 113/113, web 69/69, Auth Emulator 15/15, smoke 14/14, Expo Doctor 20/20 (Redmi 10C, Android 13, Expo Go 58.0.7).
- User feedback: "Bar chart dan donut chart belum tampil." Status M4C: **NO-GO FOR FINAL APPROVAL**.
- ADB wireless/Android automation tidak tersedia di mesin pengembangan (`adb: command not found`, tidak ada Android SDK), sehingga tidak ada screenshot/UI hierarchy/logcat perangkat yang dapat diambil.
- Audit menemukan: Metro yang dipakai saat M4C.1 diserahkan berjalan sejak 10:04:09 WIB, sebelum commit M4C.1 (10:56:54) dan sebelum `react-native-svg` dipasang, dan belum pernah di-restart `--clear`. Selain itu fixture grafik mengisi bulan kalender sebelumnya, sementara laporan default membuka bulan berjalan.
- Perbaikan M4C.2:
  - Metro di-restart bersih dengan `npx expo start --go --lan --clear` (session `proc_3746fa5ca923`, wrapper PID 7600, node PID 672, `exp://192.168.18.21:8081`, dev bundle 6.834.063 bytes, 1554 modules, tanpa WARN/ERROR).
  - `FinancialTrendChart`: grid lines memakai posisi numerik dp (bukan percentage string), container stretch eksplisit, bar `flexShrink: 0`, `testID="financial-trend-chart"`, dan `onLayout` diagnostic dev (lebar plot, tinggi, jumlah minggu, skala).
  - `CategoryBreakdownChart`: track donut memakai `progressTrack`, `strokeDasharray` string, `strokeDashoffset` hanya bila > 0, `testID="category-breakdown-chart"`, dan `onLayout` diagnostic dev (lebar donut, jumlah segmen).
  - Pesan sukses fixture menyebut periode aktual (mis. November 2026); `ReportScreen` menampilkan hint dev saat periode kosong.
  - `/chartProbe` development-only (production guard `__DEV__`) dengan Probe A View, Probe B Svg+Circle, Probe C donut 50/30/20; tombol "Buka probe grafik (dev)" di Pengaturan.
  - `scripts/check-svg-security.mjs`: static guard `Svg`/`Circle` saja, melarang `react-native-svg/css`, `SvgXml`, `SvgUri`, `SvgCss`, `SvgWithCss`, `LocalSvg`, `WithLocalSvg`, `inlineStyles`, serta named import lain dari `react-native-svg`. Terintegrasi ke `scripts/check-boundaries.mjs` (dijalankan `npm test`) dan memiliki negative tests di `mobile/tests/svg-security-guard.test.ts` (4 tes, termasuk CLI exit 1 untuk pelanggaran).
  - `mobile/scripts/chart-render-check.mjs` (`npm run test:charts`): component rendering check yang me-mount `ReportScreen` dan chart dengan mock primitif React Native tetapi `react-native-svg` asli; memverifikasi wiring, bar heights 140/14/8/6 dp, 4 circle donut, light/dark, empty, one/many category, invalid data, large amount.
- Architectural review menyetujui **Opsi C - Temporary Risk Acceptance** untuk `react-native-svg@15.16.0`; guard statis dan negative test sudah diimplementasikan. Risiko tetap tidak diklaim nol (`npm audit` mobile: 7 findings / 11 advisory unik).
- Verifikasi M4C.2: web 69/69, boundary 136 file 0 siklus + SVG guard 86 file 0 pelanggaran; Auth 15/15; mobile tests 127/127 (termasuk svg-security-guard 4); chart render check PASS; mobile `tsc --noEmit` 0; Expo Doctor 20/20; `expo install --check` up to date; Android export exit 0 (`entry-b5f9983ff4d9e220ddbeb7a04ea75b93.hbc`, 3.119.766 bytes); smoke 14/14; mobile audit 7 vulnerabilities (5 moderate, 2 high); production sourcemap 1.406 source, 113 `react-native-svg`, 0 package terdampak.
- Status: **WAITING USER VERIFICATION** untuk 13 item pending + targeted visual regression QA. Detail lengkap, panduan QA, dan bukti ada di `PHASE6A_M4C_RENDERING_FIX_REPORT.md`.

## 1. Konteks physical Android QA M4C dan user feedback

Hasil physical Android QA M4C sebelum refinement (dilaporkan pengguna):
- Total: **83/96 PASS**.
- **13 skenario belum dikonfirmasi** (pending verification, **bukan failed tests**).
- Native regression: **113/113 PASS**.
- Web unit tests: **69/69 PASS**.
- Auth Emulator: **15/15 PASS**.
- Runtime smoke: **14/14 PASS**.
- Expo Doctor: **20/20 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.

User feedback:
> "Hanya muncul grafik garis atau batang ke samping kanan, seperti progres bar."

Status M4C sebelum refinement: **UI REFINEMENT REQUIRED**. M4C tetap **WAITING USER VERIFICATION**; tidak ada M4C GO dan M5 tidak dimulai.

## 2. Root Cause Analysis

### 2.1 Temuan faktual dari source code sebelum perubahan

1. **`FinancialTrendChart.tsx`**: menggunakan sepasang bar vertikal dengan lebar tetap 10 dp, tinggi 0-96 dp, tanpa sumbu X/Y, tanpa grid lines, tanpa label skala, dan label minggu berupa `bucket.label` ("1–7 Des") di bawah setiap kolom. Legend total pemasukan/pengeluaran dan daftar nilai per minggu sudah ada. Secara teknis bar sudah vertikal, tetapi sangat ramping dan tanpa kerangka grafik sehingga mudah terbaca seperti garis/elemen kecil, bukan grouped vertical bar chart.
2. **`CategoryBreakdownChart.tsx` + `CategoryBreakdownRow.tsx`**: menampilkan rincian kategori sebagai baris horizontal memakai komponen `ProgressBar` yang sama dengan kartu progress anggaran. Inilah elemen yang paling dekat dengan deskripsi pengguna "batang ke samping kanan, seperti progres bar".
3. **`BudgetProgressCard.tsx`**: memang memakai `ProgressBar` horizontal untuk pemakaian anggaran; ini sesuai kebutuhan (progress bar khusus anggaran).
4. **Label**: `WeeklyTrendBucket.label` tersedia ("1–7 Des"), dan nominal pemasukan/pengeluaran per minggu tersedia pada daftar teks di bawah grafik.
5. **Ketersediaan breakdown**: `CategoryBreakdownChart` sudah ada di layar `/report` (Laporan bulanan) dan `/budget` (Anggaran).
6. **Visibility/clipping/scroll**: tidak ditemukan bukti overflow horizontal pada source. Kolom trend memakai `flex: 1` + `minWidth: 0`; baris kategori memakai `flex: 1` + `flexShrink: 1`. Tidak ada lebar tetap yang melebihi lebar layar 360 dp. Karena screenshot belum diserahkan dan physical QA dilakukan pengguna, kami tidak dapat memastikan 100% elemen mana yang terlihat di layar; ini disimpulkan dari source.
7. **Sumber data grafik**: semua angka grafik berasal dari shared analytics selectors (`monthlyReportData`, `weeklyTrendOfMonth`, `expenseCategoryBreakdown`) yang membaca transaksi aktual. Tidak ada data chart hardcoded pada production UI; fixture hanya ada di jalur development Pengaturan.

### 2.2 Kesimpulan root cause (pemisahan fakta dan inferensi)

- **Fakta source**: breakdown kategori memakai horizontal progress bar; trend chart memakai vertical bar tipis tanpa sumbu, grid, dan skala; progress anggaran juga memakai progress bar horizontal.
- **Inferensi dari feedback pengguna**: pengguna melihat baris horizontal yang menyerupai progress bar sebagai "grafik", dan/atau bar vertikal trend yang terlalu tipis/minim kerangka visual. Tidak ada bukti bug perhitungan data atau crash.
- **Perbaikan yang dipilih**: pertahankan `BudgetProgressCard` (progress bar hanya untuk anggaran), ubah `FinancialTrendChart` menjadi grouped vertical bar chart lengkap, dan ubah `CategoryBreakdownChart` menjadi donut chart dengan legenda/daftar kategori. Tidak ada perubahan pada financial rules, selector perhitungan, atau lifecycle anggaran.

## 3. Chart Design: Sebelum dan Sesudah

| Bagian | Sebelum (M4C) | Sesudah (M4C.1) |
| --- | --- | --- |
| Grafik aktivitas keuangan (`FinancialTrendChart`) | Dua bar vertikal 10 dp per minggu, tinggi maksimum 96 dp, tanpa sumbu/grid/skala | Grouped vertical bar chart: sumbu X rentang minggu ("1–7", "8–14", dst.), sumbu Y nominal Rupiah ringkas ("Rp0" sampai "Rp500 rb"), 5 grid lines ringan, dua bar berdampingan 12 dp per minggu (pemasukan hijau `success`, pengeluaran biru `primary`), ujung atas membulat, legend dengan total, skala maksimum, daftar nilai eksak per minggu, accessible summary, empty state.
| Distribusi kategori (`CategoryBreakdownChart` + `CategoryBreakdownRow`) | Daftar kategori dengan `ProgressBar` horizontal per baris | Donut chart 220 dp (react-native-svg) dengan total pengeluaran di tengah, segmen proporsional per kategori, legenda/daftar di bawah: penanda warna, nama kategori (+ "(diarsipkan)"), nominal, dan persentase. Tanpa progress bar kategori.
| Progress anggaran (`BudgetProgressCard`) | Progress bar horizontal | **Tidak diubah**. Progress bar tetap khusus pemakaian anggaran; formula, status overbudget, lifecycle, dan layout dipertahankan.
| Warna grafik | Bar pemasukan `success`, pengeluaran `primary` | Sama, ditambah palet donut dari theme token: `primary`, `success`, `warning`, `danger`, `textSecondary`, `onPrimaryContainer` (berulang bila kategori lebih dari 6; nama dan nominal tetap membedakan).
| Sumbu/kerangka | Tidak ada | Grid lines ringan dengan baseline `borderControl`, tick Y dari `niceAxisMax` + `trendGridValues`, label X dari `weekAxisLabel`, caption "Tanggal dalam <Bulan YYYY> (per minggu)".
| Aksesibilitas | Accessibility label total | Accessibility label grafik memuat total; setiap baris legenda dan daftar nominal dapat dibaca sebagai teks; status tidak bergantung warna.

## 4. Definisi Minggu dan Sumber Data

- `weeklyTrendOfMonth(state, yearMonth, uid?)` di `src/core/finance.ts` tetap mendefinisikan minggu sebagai rentang tanggal kalender lokal dalam bulan terpilih:
  - Minggu 1: tanggal 1-7
  - Minggu 2: tanggal 8-14
  - Minggu 3: tanggal 15-21
  - Minggu 4: tanggal 22-28
  - Minggu 5: tanggal 29-akhir bulan (hanya ada bila bulan memiliki tanggal >= 29)
- Tidak ada perubahan aturan pengelompokan pada M4C.1.
- Pengelompokan memakai tanggal lokal `new Date(occurredAt).getDate()` dan `monthKey` lokal, bukan UTC.
- `monthlyReportData(state, period, uid)` menjadi satu sumber untuk:
  - `summary` = `monthlySummary`: `income`, `expense`, `net = income - expense`, `transactionCount`.
  - `budget` = `budgetUsage`; `progress` = `budgetProgress`.
  - `categoryBreakdown` = `expenseCategoryBreakdown` (nama terkini kategori, `archived`, `percent` presentasi dua desimal).
  - `weeklyTrend` = `weeklyTrendOfMonth` (bucket minggu di atas).
- Transfer internal dan opening balance tidak masuk karena keduanya bukan `MoneyTransaction`; tidak ada perubahan pada filter ini.
- Presentation layer tidak menghitung ulang agregat finansial. `donutSegments` hanya mengubah daftar total kategori yang sudah dihitung shared selector menjadi geometri segmen (fraction/start/end/colorKey).

## 5. Dependency Decision: react-native-svg

### 5.1 Audit sebelum instalasi

- `npm ls react-native-svg` di `mobile/`: kosong (belum terpasang).
- `mobile/node_modules/expo/bundledNativeModules.json` baris 115: `"react-native-svg": "15.16.0"`.
- `npm view react-native-svg@15.16.0`: version 15.16.0; license MIT; dependencies `css-tree ^1.1.3`, `css-select ^5.1.0`; peerDependencies `react *`, `react-native *`; unpacked size 3.827.726 bytes; published/modified 30 November 2026.
- Expo SDK 58 / Expo Go 58.0.7: versi bundled adalah 15.16.0, sehingga module native tersedia di Expo Go tanpa development build.
- Hermes: tidak ada API khusus Hermes; module native SVG terpasang di Expo Go. TypeScript compile, Android export, dan dev bundle berhasil.
- Alternatif tanpa dependency: grouped vertical bar memakai React Native `View` (dipakai, lebih sederhana); donut memakai `View` murni (rotated pie/segmented ring) memungkinkan tetapi geometri lebih kompleks, kurang akurat untuk segmen kecil, dan lebih sulit dijaga. Library chart besar (Victory, dsb.) ditolak karena lebih berat dan tetap membutuhkan SVG/Skia; WebView/HTML canvas tetap dilarang.

### 5.2 Instalasi

```bash
cd D:\ManxTask\mobile
npx expo install react-native-svg
```

Hasil: `react-native-svg@15.16.0` masuk ke `mobile/package.json` (dependensi exact sesuai bundledNativeModules). `npx expo install --check` -> `Dependencies are up to date`.

### 5.3 Bundle size

- Android export sebelum M4C.1: `entry-247e21819a79e611f8c9185ba3df93ab.hbc` = 2.920.473 bytes (2.9 MB).
- Android export sesudah M4C.1: `entry-898ca929c7f27a98a93886541b36f604.hbc` = 3.117.447 bytes (3.1 MB).
- Selisih: +196.974 bytes (+6,7%).
- Expo export exit 0.

### 5.4 Security audit dan evaluasi risiko

- Web `npm audit`: 0 vulnerabilities.
- Mobile sebelum M4C.1: 3 moderate (transitive `minimatch` via `@expo/fingerprint`/`expo`).
- Mobile sesudah M4C.1: **7 vulnerabilities (5 moderate, 2 high)**, exit 1:
  - `minimatch` (3 moderate, sudah ada sebelumnya) via `@expo/fingerprint`.
  - `css-what` (moderate; GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff) dan `domutils` (high; GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj, GHSA-pvqx-4ghw-x6gp, GHSA-67qx-9g9r-35qr) via `react-native-svg@15.16.0 -> css-select@5.2.2`.
- `npm audit fix --force` hanya menyarankan downgrade `react-native-svg@10.0.0` (breaking) dan `expo@52` (breaking); **tidak dijalankan**.
- Versi upstream terbaru `react-native-svg` per audit adalah 15.16.2 dan masih memakai rentang `css-select ^5.1.0`; tidak ada rilis 15.x yang menghilangkan transitive dependency tersebut. Override paksa (`css-what@8.1.0`/`domutils@4.1.2`) tidak dilakukan karena di luar rentang `css-select@5.2.2` dan berisiko crash saat runtime.
- Penilaian risiko: `css-select`/`css-tree` adalah bagian CSS support `react-native-svg`; aplikasi ManxTask hanya merender elemen `<Svg>`/`<Circle>` statis dengan properti dari kode sendiri, tidak menerima SVG/CSS dari pengguna, tidak memuat SVG eksternal, dan tidak memakai WebView. Tidak ada input tidak tepercaya yang diteruskan ke parser CSS/SVG. Risiko praktis rendah untuk aplikasi lokal ini, tetapi advisory tetap tercatat dan perlu ditinjau architectural review.
- Alternatif bila risikonya tidak diterima: donut chart tanpa dependency memakai ring segmen berbasis `View` (lebih kompleks dan kurang akurat untuk segmen sangat kecil). Keputusan akhir diserahkan ke review.
- Investigasi lengkap advisory, bukti bundle/sourcemap, dan rekomendasi keputusan: `PHASE6A_M4C_SECURITY_REVIEW.md`.

## 6. Deterministic Chart QA Fixture

Fixture development terisolasi: `buildChartFixture` di `mobile/src/features/finance/financeFixtures.ts` dengan batch `m4c-chart-fixture-v1`.

Lokasi menu:
- Profil (ikon gear di Beranda) -> Pengaturan -> Diagnostik pengembangan -> **"Muat fixture grafik M4C (dev)"** -> konfirmasi **"Muat fixture grafik"**.
- Hanya dapat dimuat bila akun belum memiliki data keuangan (transaksi, transfer, anggaran, atau saldo awal).
- Semua entri diberi `isDemo: true` dan `demoBatchId: 'm4c-chart-fixture-v1'`, dapat dihapus lewat **Hapus data contoh**.
- Periode: **bulan kalender sebelumnya**. Pada 25 Desember 2026, periode = **November 2026**.

Isi fixture:
- Saldo awal: Cash Rp200.000, Cashless Rp300.000.
- Kategori Pemasukan: Gaji.
- Kategori Pengeluaran: Makanan, Transportasi, Pendidikan.
- Transaksi:
  - 3 November 2026: pemasukan Gaji Rp500.000 (Cashless, minggu 1).
  - 10 November 2026: pengeluaran Makanan Rp50.000 (Cash, minggu 2).
  - 17 November 2026: pengeluaran Transportasi Rp30.000 (Cashless, minggu 3).
  - 24 November 2026: pengeluaran Pendidikan Rp20.000 (Cash, minggu 4).
- Transfer internal: 12 November 2026 Rp25.000 Cash -> Cashless (minggu 2, tidak dihitung laporan).
- Anggaran periode: Rp200.000.

Expected hasil (actual automated test semuanya PASS):
- Pemasukan periode: Rp500.000.
- Pengeluaran periode: Rp100.000.
- Net cash flow: +Rp400.000.
- Jumlah transaksi laporan: 4.
- Anggaran: batas Rp200.000, terpakai Rp100.000, sisa Rp100.000, 50%, tidak terlampaui.
- Kategori (urut): Makanan Rp50.000 (50%), Transportasi Rp30.000 (30%), Pendidikan Rp20.000 (20%).
- Mingguan (November 2026, 30 hari -> 5 bucket):
  - 1–7 Nov: Pemasukan Rp500.000, Pengeluaran Rp0.
  - 8–14 Nov: Pemasukan Rp0, Pengeluaran Rp50.000.
  - 15–21 Nov: Pemasukan Rp0, Pengeluaran Rp30.000.
  - 22–28 Nov: Pemasukan Rp0, Pengeluaran Rp20.000.
  - 29–30 Nov: Pemasukan Rp0, Pengeluaran Rp0.
- Saldo setelah fixture: Cash Rp105.000, Cashless Rp795.000, total Rp900.000 (transfer Rp25.000 memindahkan dompet, tidak mengubah total).
- Total mingguan pemasukan = total pemasukan bulanan; total mingguan pengeluaran = total pengeluaran bulanan; total kategori = total pengeluaran bulanan.

Expected vs actual untuk test fixture (semua PASS): `mobile/tests/m4c-chart.test.ts`:
- `fixture grafik deterministik: ringkasan, minggu, kategori, dompet` -> PASS.
- `fixture grafik pada Februari (28 hari) tetap 4 bucket minggu yang benar` -> PASS.
- `donutSegments: 50/30/20, satu kategori, dua kategori, banyak kategori, kategori sangat kecil` -> PASS.
- `donutDash, niceAxisMax, trendGridValues, weekAxisLabel, dan formatCompactRupiah aman` -> PASS.
- `kategori arsip tetap muncul dan rename kategori tercermin pada laporan grafik` -> PASS.
- `kategori hilang memakai fallback Tanpa kategori dan tetap masuk donut` -> PASS.
- `transfer internal pada fixture tidak mengubah grafik, kategori, maupun anggaran` -> PASS.
- `periode kosong: summary nol, donut kosong, trend kosong, tidak ada NaN/Infinity` -> PASS.
- `edit tanggal lintas bulan memperbarui kedua periode dan grafik donut masing-masing` -> PASS.
- `removeDemo membersihkan fixture grafik tanpa menghapus data pribadi` -> PASS.

## 7. Edge Cases yang Ditangani

- Tidak ada pengeluaran: donut menampilkan empty state `Belum ada pengeluaran`, tidak ada segmen, tidak ada pembagian nol.
- Satu kategori 100%: satu segmen penuh (`dasharray` sirkumference penuh), legenda tetap menampilkan nama/nominal/100%.
- Dua kategori: dua segmen berurutan.
- Banyak kategori (8+): semua kategori masuk daftar; warna berulang setelah 6 kategori tetapi nama dan nominal tetap membedakan; total segmen = 100% proporsi (toleransi floating point).
- Kategori sangat kecil (1 dari 100.000 = 0,00001): tetap mendapat segmen (proporsi aktual, bukan persentase yang sudah dibulatkan), walau teks persentase menjadi 0%. Bila tidak ada `donutSegments`, kategori tetap ada di daftar.
- Archived category: `archived: true`, nama tampil dengan akhiran `(diarsipkan)`, segmen tetap ada.
- Missing category: fallback shared `Tanpa kategori`, tetap mendapat segmen.
- Perubahan nama kategori: nama di legenda berubah, nominal dan persentase tetap.
- Nominal besar: label sumbu memakai `formatCompactRupiah` (`Rp1 T`), daftar dan legenda tetap menampilkan nominal penuh (`formatRupiah`), teks dapat membungkus.
- Periode kosong: trend chart empty state, donut empty state, summary Rp0, budget null.
- Transfer internal: tidak mengubah summary, breakdown, weekly trend, atau budget; hanya saldo dompet.
- Opening balance: tidak masuk summary/breakdown/trend/budget.
- Edit tanggal lintas bulan: kedua periode (trend, donut, summary, budget) dihitung ulang.
- No NaN/Infinity: semua helper (`donutSegments`, `donutDash`, `niceAxisMax`, `trendGridValues`, `trendBarHeight`, `barWidthPercent`) menjaga input NaN/Infinity/negatif/0.
- Font scaling: `FinancialTrendChart` mengurangi jumlah tick Y (dari 5 menjadi 3) bila `fontScale > 1` agar label tidak bertabrakan; lebar 68 dp untuk sumbu Y, label dapat membungkus; tidak ada `numberOfLines` yang memotong.

## 8. Automated Verification Results

Web (root):
```text
npm test
ℹ tests 69
ℹ pass 69
ℹ fail 0
info: Import graph: 135 file (50 src + 85 mobile/src), 0 siklus
info: Mobile: 85 file diperiksa; shared core via @manxtask/core dan @manxtask/application
PASS: batas arsitektur aman (135 file, 135 modul diperiksa).
WEB_TEST_EXIT:0
WEB_TSC_EXIT:0
WEB_BUILD_EXIT:0 (✓ built in 280ms)
WEB_AUDIT_EXIT:0 (found 0 vulnerabilities)
```

Auth Emulator: `15 tes, 15 lulus, 0 gagal`, `Script exited successfully (code 0)`.

Mobile:
```text
MOBILE_TSC:0
npx expo-doctor: 20/20 checks passed. No issues detected! DOCTOR_EXIT:0
npx expo install --check: Dependencies are up to date CHECK_EXIT:0
npx expo export --platform android:
_expo/static/js/android/entry-898ca929c7f27a98a93886541b36f604.hbc (3.1MB)
Exported: dist
EXPORT_EXIT:0
npm audit: 7 vulnerabilities (5 moderate, 2 high) (exit 1; 3 moderate minimatch existing + 3 moderate css-what + 2 high domutils via react-native-svg/css-select)
```

Mobile tests (total 123):
- `tasks.test.ts`: 16/16 PASS
- `reminders.test.ts`: 10/10 PASS
- `subjects.test.ts`: 9/9 PASS
- `schedule.test.ts`: 11/11 PASS
- `finance.test.ts`: 14/14 PASS
- `m4b.test.ts`: 19/19 PASS
- `integrity.test.ts`: 10/10 PASS
- `m4c.test.ts`: 24/24 PASS
- `m4c-chart.test.ts`: 10/10 PASS
- Node smoke harness: `SUMMARY 14/14 PASS, 0 FAIL`, exit 0

Metro development server (satu-satunya, dipertahankan):
- `cd D:\ManxTask\mobile && npx expo start --go --lan --clear`
- Session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716
- URL: `exp://192.168.18.21:8081`
- Status: `packager-status:running`
- Dev bundle via LAN: HTTP 200, 6.823.054 bytes; bundle memuat `react-native-svg`
- Log final: `Android Bundled 31510ms node_modules\expo-router\entry.js (1440 modules)` tanpa WARN/ERROR
- Tidak ada server Metro duplikat (port 8081 kosong sebelum server ini dimulai).

## 9. Pending Physical QA (13 Item M4C yang Belum Dikonfirmasi)

Semua langkah berikut menggunakan fixture grafik M4C (bagian 6). Periode fixture pada 25 Desember 2026 adalah **November 2026** (bulan sebelumnya). Buka **Laporan bulanan** dari tab Uang -> tombol **Laporan bulanan**, lalu tekan chevron kiri satu kali dari Desember 2026 ke November 2026. Fixture juga dapat dilihat di **Anggaran** (tab Uang -> tombol Atur/Kelola anggaran -> bulan sebelumnya).

| # | Skenario pending | Langkah konkret | Expected result numerik / visual |
| --- | --- | --- | --- |
| 1 | Grafik pemasukan sesuai transaksi aktual | Muat fixture grafik; buka Laporan bulanan November 2026 | Legend `Pemasukan Rp500.000`; bucket `1–7` memiliki bar hijau setinggi penuh skala (Rp500.000); daftar `1–7 Nov: Pemasukan Rp500.000 • Pengeluaran Rp0`; bucket lain pemasukan Rp0.
| 2 | Grafik pengeluaran sesuai transaksi aktual | Sama seperti #1, lihat bar biru | Legend `Pengeluaran Rp100.000`; bucket 2 `8–14` = Rp50.000, bucket 3 `15–21` = Rp30.000, bucket 4 `22–28` = Rp20.000, bucket 1 dan 5 = Rp0; tinggi bar proporsional (skala maksimum Rp500.000, tinggi plot 140 dp: 50k ≈ 14 dp, 30k ≈ 8 dp, 20k ≈ 6 dp).
| 3 | Pengelompokan grafik mingguan benar | Lihat label sumbu X dan daftar | November 2026 (30 hari) memiliki 5 bucket: `1–7`, `8–14`, `15–21`, `22–28`, `29–30`; label daftar `1–7 Nov` sampai `29–30 Nov`; transaksi tanggal 3 masuk minggu 1, tanggal 10 minggu 2, tanggal 17 minggu 3, tanggal 24 minggu 4.
| 4 | Label grafik dapat dibaca | Periksa sumbu Y, sumbu X, caption, legend | Sumbu Y: `Rp500 rb`, `Rp375 rb`, `Rp250 rb`, `Rp125 rb`, `Rp0`; sumbu X: `1–7`, `8–14`, `15–21`, `22–28`, `29–30`; caption `Tanggal dalam November 2026 (per minggu)`; `Skala sumbu Y maksimum Rp500.000`; tidak ada teks terpotong/tumpang tindih.
| 5 | Grafik periode kosong tidak crash | Tekan chevron kanan ke Desember 2026 (tidak ada data) | Ringkasan Rp0 (pemasukan/pengeluaran/net); kartu grafik menampilkan `Belum ada aktivitas pada Desember 2026`; donut menampilkan `Belum ada pengeluaran`; tidak ada teks `NaN`/`Infinity`; tidak crash.
| 6 | Breakdown kategori tampil | Kembali ke November 2026; lihat bagian `Pengeluaran per kategori` | Donut 220 dp dengan `Total pengeluaran Rp100.000` di tengah; legenda 3 kategori di bawahnya: Makanan, Transportasi, Pendidikan.
| 7 | Nominal masing-masing kategori benar | Lihat legenda/daftar kategori | Makanan `Rp50.000`; Transportasi `Rp30.000`; Pendidikan `Rp20.000`.
| 8 | Persentase kategori benar | Lihat baris persentase | Makanan `50% dari total pengeluaran`; Transportasi `30%`; Pendidikan `20%`.
| 9 | Kategori diurutkan berdasarkan pengeluaran terbesar | Lihat urutan legenda | Makanan (Rp50.000) -> Transportasi (Rp30.000) -> Pendidikan (Rp20.000).
| 10 | Jumlah nominal seluruh kategori sesuai total pengeluaran | Jumlahkan tiga nominal | 50.000 + 30.000 + 20.000 = Rp100.000, sama dengan baris `Total pengeluaran Rp100.000` dan ringkasan Pengeluaran periode `Rp100.000`.
| 11 | Kategori arsip tetap muncul pada laporan historis | Tab Uang -> Kelola kategori -> Pendidikan -> Arsipkan; kembali ke Laporan bulanan November 2026 | Pendidikan tetap tampil di legenda dengan nama `Pendidikan (diarsipkan)`, nominal `Rp20.000`, persentase `20%`; donut tetap 3 segmen; total tetap Rp100.000.
| 12 | Perubahan nama kategori tercermin pada laporan | Kelola kategori -> Makanan -> edit nama menjadi `Makanan & Minuman` -> simpan; kembali ke laporan | Legenda menampilkan `Makanan & Minuman`, `Rp50.000`, `50%`; jumlah segmen tetap 3; total tetap Rp100.000.
| 13 | Grafik tidak menampilkan NaN atau Infinity | Periksa grafik trend, sumbu, daftar, donut, ringkasan pada fixture, periode kosong, kategori arsip/rename, transfer, dan edit lintas bulan | Tidak ada teks `NaN` atau `Infinity`; semua label nominal valid; tidak ada crash.

## 10. Targeted Visual Regression QA M4C.1 (Pending)

Perangkat: Redmi 10C, Android 13, Expo Go 58.0.7, Metro `exp://192.168.18.21:8081`.

1. **Grouped vertical bar chart**: buka Laporan bulanan November 2026 dengan fixture. Pastikan bar vertikal (naik ke atas) berpasangan dua per minggu, warna hijau (pemasukan) dan biru (pengeluaran) berbeda, legenda dan sumbu terbaca, grid lines terlihat ringan, tidak ada bar yang terpotong.
2. **Donut chart**: pastikan donut tampil, total `Rp100.000` berada di tengah, tiga segmen berurutan proporsi 50/30/20 (warna berbeda), legenda bernomor/nama/nominal/persentase di bawah, tidak ada teks yang menutupi donut.
3. **Light mode**: Tema Terang. Latar putih, teks gelap, bar hijau/biru dan segmen donut terlihat, grid lines ringan tetapi terlihat, label sumbu terbaca.
4. **Dark mode**: Tema Gelap. Latar navy, kartu lebih terang, bar/segmen tetap kontras, sumbu dan grid terbaca, tidak ada kombinasi teks gelap di atas gelap.
5. **Font scaling**: ubah ukuran font sistem ke 100%, 130%, 160%, 200% lalu buka Laporan bulanan. Label sumbu Y berkurang menjadi 3 tick pada fontScale > 1, teks dapat membungkus, tidak ada teks terpotong/overflow horizontal; tombol tetap dapat dicapai.
6. **Nominal panjang**: buat transaksi pemasukan besar (mis. Rp1.000.000.000.000 pada bulan tanpa data lain) lalu buka laporan. Sumbu Y menampilkan `Rp1 T`/nilai ringkas; legenda/daftar menampilkan `Rp1.000.000.000.000` lengkap; teks membungkus dan tidak terpotong.
7. **Empty chart**: buka bulan tanpa transaksi; lihat empty state grafik dan donut, tanpa `NaN`/`Infinity`.
8. **Banyak kategori**: buat 7+ kategori pengeluaran dalam satu bulan. Pastikan semua kategori muncul di legenda (scroll), warna berulang setelah 6 kategori tetapi nama dan nominal tetap membedakan, total donut sama dengan total pengeluaran.
9. **Scroll**: scroll layar Laporan bulanan sampai bawah; semua kartu (ringkasan, anggaran, grafik, donut, total) dapat dicapai, tidak tertutup elemen lain.
10. **Layar Redmi 10C**: pastikan tidak ada horizontal overflow, teks sumbu tidak bertabrakan, donut berada di tengah, tombol/aksi tetap nyaman disentuh (minimal 48 dp).
11. **Smoke test 14/14**: Profil -> Diagnostik pengembangan -> Buka smoke test core; semua 14 check PASS.

## 11. Delivery Gate M4C.1

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Vertical grouped bar chart berfungsi | PASS (automated/static; visual HP pending) | `FinancialTrendChart.tsx`: grouped bars per minggu, sumbu Y, grid, label X, legend, daftar eksak; `m4c-chart.test.ts` data/axis helpers PASS |
| Donut chart berfungsi | PASS (automated/static; visual HP pending) | `CategoryBreakdownChart.tsx` + `CategoryBreakdownRow.tsx`; `donutSegments`/`donutDash` tests PASS |
| Progress bar anggaran tetap berfungsi | PASS (tidak diubah) | `BudgetProgressCard.tsx`, `budgetUsage`, `budgetProgress` tidak diubah; baseline m4c.test 24/24 PASS |
| Chart data akurat | PASS (automated) | fixture 500k income / 100k expense / 400k net; weekly sum = monthly; category total = expense; tests PASS |
| Seluruh automated regression tests lulus | PASS | web 69/69; auth 15/15; mobile 123/123; smoke 14/14; boundary 135 file 0 siklus |
| Android export berhasil | PASS | `entry-898ca929c7f27a98a93886541b36f604.hbc` 3.1MB exit 0 |
| Tidak ada dependency compatibility blocker | PASS dengan catatan audit | `react-native-svg@15.16.0` = Expo SDK 58 bundledNativeModules; Expo Doctor 20/20; expo install --check up to date; audit 7 vulnerabilities transitive didokumentasikan bagian 5.4 |
| 13 pending physical QA items dikonfirmasi | **WAITING USER VERIFICATION** | Bagian 9 |
| Targeted visual regression QA dikonfirmasi | **WAITING USER VERIFICATION** | Bagian 10 |
| Dokumentasi lengkap | PASS | report ini + pembaruan `PHASE6A_M4C_REPORT.md`, checkpoint, plan, inventory, QA report, design.md |
| Working tree bersih | PASS setelah commit final | `git status --short` kosong |

**Keputusan: WAITING USER VERIFICATION.** Implementasi refinement dan verifikasi otomatis selesai; M4C menunggu konfirmasi physical Android QA untuk 13 item pending dan targeted visual regression QA, serta architectural review. M5 tidak dimulai.

## 12. Known Limitations

- Physical Android QA M4C.1 belum dikonfirmasi pengguna; semua klaim visual masih pending.
- Screenshot belum diserahkan.
- `react-native-svg@15.16.0` menambah 7 advisory transitive (5 moderate, 2 high) pada `npm audit`; lihat bagian 5.4. Tidak ada fix non-breaking dari upstream per audit.
- Belum ada interaksi memilih segmen/tooltip; sesuai instruksi, prioritaskan akurasi, keterbacaan, dan stabilitas.
- Belum ada link silang dari ringkasan ke detail minggu; nilai per minggu tersedia pada daftar di bawah grafik.
- BudgetProgressCard tetap memakai progress bar horizontal sesuai prompt bagian 7.
- Saldo historis per periode tetap belum ada (decision register D-1).
- Edit/hapus transfer dan catatan transfer tetap belum didukung (decision register D-2).
- Persistensi tetap memory adapter development; data hilang saat aplikasi ditutup.
