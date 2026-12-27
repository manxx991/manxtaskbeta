# PHASE6A_IMPLEMENTATION_PLAN.md

Tanggal: 24 Desember 2026
Tahap: Phase 6A - Native UI & Navigation
Baseline: branch `phase-5c/native-foundation`, commit `09184c13f4b4dfd67094ae9ebff570d3eec9c67e`, tag `phase-5c-complete`
Branch kerja: `phase-6a/native-ui-navigation`
Status: M1 dan M2 **GO** (28/28). M3A **GO** (51/51). M3B **GO** (73/73). M4A **GO** (68/68, akumulasi Phase 6A 220/220). M4B **GO** (101/101, akumulasi Phase 6A 321/321; Redmi 10C, Android 13, Expo Go 58.0.7). M4C **GO development milestone (conditional)** (M4C.3 emulator-verified MuMuPlayer; physical APK validation tetap release gate). M5 **GO development milestone (conditional)** (development auth in-memory + branding resmi; bukan production authentication).

## 1. Tujuan dan batas

Mengubah placeholder native menjadi aplikasi Android nyata berdasarkan `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `prompt_generate_ui.md`, dan perilaku prototipe web, memakai React Native native components, Expo Router, TypeScript strict, shared design tokens, shared domain core, dan application ports.

Batasan yang tetap berlaku:
- Tidak memakai WebView untuk menampilkan prototipe web.
- Tidak menyalin shared core ke `mobile/`; mobile mengimpor `@manxtask/core/*` dan `@manxtask/application/*`.
- Tidak menambah dependency besar/UI framework; styling memakai React Native `StyleSheet` dan shared tokens.
- Tidak mengimplementasikan SQLite, Firebase Authentication produksi, Google Sign-In, Firestore sync, atau Android notifications pada Phase 6A.
- Tidak melakukan redesign tanpa persetujuan; urutan warna, radius, spacing, tipografi, dan komponen mengikuti `design.md`.
- Tidak mengklaim native runtime PASS sebelum ada bukti/konfirmasi pengguna.
- Tidak membuat tag `phase-6a-complete` sampai M3, M4, dan M5 selesai.

## 2. Milestone

### M1 - Design System & UI Inventory
- Audit seluruh layar dari PRD, design.md, prompt_generate_ui.md, dan web prototype.
- Buat `NATIVE_UI_INVENTORY.md` dengan kolom: Screen ID, nama layar, route, modul, referensi web, komponen dibutuhkan, data source, UI states, milestone, status.
- Identifikasi komponen existing dan komponen baru yang benar-benar dibutuhkan.
- Tetapkan aturan design system native: Roboto/system default, token shared core, light/dark/system, touch target 48 dp, font scaling, safe area, keyboard, Ionicons.

### M2 - Beranda & App Navigation
- Beranda native lengkap:
  - Header gradien (hanya Beranda) dengan sapaan, tanggal Indonesia, akses profil/pengaturan.
  - Kelas berikutnya dari `nextClass` + `subjectName`.
  - Tugas terdekat dari `activeTasks` + `sortTasks` + `isOverdue`, checkbox memakai `toggleTaskDone` lewat store/CommitQueue, snackbar hanya setelah `saved`.
  - Ringkasan keuangan dari `walletBalances`, `balanceOf`, `transactionsOfMonth`, `sumByType`, `budgetUsage`, `monthLabel`, dengan akses ke tab Uang.
  - Jadwal hari ini dari `classesForDay` + `timeKey`, empty state.
  - Bottom navigation tetap: Beranda, Tugas, tombol tambah tengah, Jadwal, Uang; action sheet tiga aksi.
  - Placeholder berlabel jelas untuk Tugas, Jadwal, Uang, dan formulir (scope M3/M4).
  - Profil dan pengaturan: info akun development, tema system/light/dark, status memory mode, aksi development (Muat/Hapus data contoh memakai shared `seedDemo`/`removeDemo`, akses smoke test dev-only).
- Komponen reusable yang ditambahkan: `AppCard` pressable optional, `SectionHeader`, `StatusTag`, `ProgressBar`, `TaskRow` (minimum), `DevModeBanner` tetap.
- Data seluruhnya dari `NativeStoreProvider` (shared core); data contoh memakai shared demo generator dan diberi label Contoh.
- Bila state belum dapat dipicu adapter saat ini, gunakan development fixture yang jelas (bukan angka hardcoded).

### M3A - Native Tasks Module (GO, USER-VERIFIED PASS)
- Daftar tugas, filter status, tugas terlambat/mendatang/selesai, detail tugas, tambah/edit tugas, reminder preference UI. Bukti: `PHASE6A_M3A_REPORT.md`.

### M3B - Jadwal & Subjects Module (GO, USER-VERIFIED PASS)
- Subjek: daftar, tambah, edit, arsip, pulihkan, hapus aman, detail pemakaian.
- Jadwal: agenda harian/mingguan, pemilihan tanggal, navigasi minggu, kembali ke hari ini, detail, tambah/edit, konfirmasi hapus, reminder preference, empty state.
- Home integration: Kelas berikutnya dan Jadwal hari ini membuka detail; semua memakai shared state/rules.
- Bukti: `PHASE6A_M3B_REPORT.md`.

### M4A - Finance Dashboard & Wallet (GO, USER-VERIFIED PASS)
- Dashboard `/money`, saldo awal `/opening`, riwayat `/transactions`, detail read-only `/transactionDetail?id=`.
- Bukti: `PHASE6A_M4A_REPORT.md`; audit: `PHASE6A_M4_FINANCE_AUDIT.md`.

### M4B - Transaction Management (GO, USER-VERIFIED PASS)
- Form transaksi pemasukan/pengeluaran, transfer internal, edit/hapus transaksi, manajemen kategori.
- Transfer internal tidak dihitung sebagai pemasukan/pengeluaran; seluruh saldo dari shared finance functions.
- Layout refinement: Total saldo saat ini terpisah dari ringkasan bulanan di Keuangan dan Beranda.
- Physical Android QA M4B: 101/101 PASS (akumulasi Phase 6A 321/321), native regression 79/79, smoke 14/14; Redmi 10C, Android 13, Expo Go 58.0.7.
- Bukti: `PHASE6A_M4B_REPORT.md`; audit: `PHASE6A_M4_FINANCE_AUDIT.md`.

### M4C - Budget & Financial Analytics (UI REFINEMENT REQUIRED -> M4C.1 SELESAI implementasi + automated tests; WAITING USER VERIFICATION)
- Manajemen anggaran: `/budget` (MonthSelector, progress, CTA), `/budgetForm` (create/update), `saveBudget` + `budgetUsage` + `budgetProgress`.
- Progress dan overbudget warning: persentase aktual tanpa batas 100, bar 0-100, status teks, nominal kelebihan; transaksi tidak diblokir. `BudgetProgressCard` dipertahankan.
- Shared analytics: `monthlySummary`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`, `monthlyReportData`, `budgetProgress`, `financialAggregateError`/`assertFinancialAggregates`.
- Laporan bulanan `/report`: pemilih bulan + Bulan ini, pemasukan, pengeluaran, net cash flow, ringkasan anggaran, grafik mingguan, breakdown kategori, empty state.
- M4C.1 refinement: `FinancialTrendChart` menjadi grouped vertical bar chart (sumbu X minggu, sumbu Y Rupiah, grid lines, dua bar berdampingan, legend, daftar nominal eksak); `CategoryBreakdownChart` menjadi donut chart `react-native-svg@15.16.0` (versi bundled Expo SDK 58) dengan total di tengah dan legenda; `CategoryBreakdownRow` tidak lagi memakai `ProgressBar`.
- Dependency chart: `react-native-svg@15.16.0` via `npx expo install react-native-svg`; tidak ada library chart besar/WebView/canvas. Bundle Android `.hbc` 2.920.473 -> 3.117.447 bytes. Mobile npm audit 3 moderate -> 7 (5 moderate, 2 high) transitive via react-native-svg/css-select (didokumentasikan).
- Fixture development deterministic: Pengaturan -> Diagnostik pengembangan -> "Muat fixture grafik M4C (dev)" (batch `m4c-chart-fixture-v1`, bulan kalender sebelumnya).
- Bukti: `PHASE6A_M4C_REFINEMENT_REPORT.md`; audit: `PHASE6A_M4_FINANCE_AUDIT.md` bagian 15.
- Physical Android QA M4C: **WAITING USER VERIFICATION** (83/96 PASS; 13 belum dikonfirmasi; targeted visual regression QA belum).
- M4C.2 update: physical QA M4C.1 melaporkan "Bar chart dan donut chart belum tampil" -> NO-GO FOR FINAL APPROVAL. M4C.2 hardening chart, clean Metro restart `--clear`, dev probe `/chartProbe`, SVG static guard + negative test, component render check `npm run test:charts`. Automated verification sekarang: web 69/69, mobile 127/127, auth 15/15, smoke 14/14, Expo Doctor 20/20, Android export exit 0. Physical QA M4C.2 masih pending. Detail: `PHASE6A_M4C_RENDERING_FIX_REPORT.md`.
- M4C.3 update (26 Desember 2026): accessibility refinement untuk wrapping nominal dan label grafik + migrasi primary QA device ke **MuMuPlayer** (`127.0.0.1:16384`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp). Implementasi: `mobile/src/theme/responsive.ts`, `MonthlyReportSummary`, `BudgetProgressCard`, `CategoryBreakdownChart`, `CategoryBreakdownRow`, `FinancialTrendChart`, `WalletBalanceCard`, `(tabs)/money.tsx`. Automated emulator MuMuPlayer: **207 PASS, 0 FAIL, 25 visual NV** (smoke 10 + M4C suite 55 + a11y 142); seluruh 25 visual diinspeksi Hermes vision dan PASS. Host regression: web 69/69, native 127/127, auth 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0, boundary 137 file 0 siklus, SVG guard 0 pelanggaran, sourcemap 1.407 source / 113 react-native-svg / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan). Status: **M4C recommended GO untuk development milestone (conditional)**; physical APK validation tetap release gate; M5 belum dimulai. Detail: `MUMUPLAYER_QA_INTEGRATION_REPORT.md` dan `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`.

### M5 - Authentication UI & Final QA (SELESAI development milestone; production auth tetap belum ada)
- Login, registrasi, password visibility, validasi, error/loading/session state, production guard.
- Regression native UI menyeluruh.
- Firebase Authentication produksi dan Google Sign-In tetap tidak diimplementasikan pada Phase 6A.
- Implementasi M5 (27 Desember 2026): `/auth/login`, `/auth/register`, `/auth/forgot-password` native, `BrandLogo` dengan aset resmi, guard `Stack.Protected` + `redirectTo`, logout confirmation, session expired state, kartu branding settings; dev auth tidak auto-restore. Auth E2E MuMuPlayer: **38 PASS, 0 FAIL, 0 NV** (core 22 + branding 16; termasuk IME, label tab Beranda satu baris, 450 dp); targeted regression 13 PASS; host regression final lengkap. ADB exclusive per-device lock ditambahkan di `mobile/e2e/adb/deviceLock.mjs` (7/7 targeted tests PASS, runner kedua ditolak `DEVICE_LOCKED`). Final closure: `PHASE6A_FINAL_REPORT.md` bagian 9.

## 3. Rencana teknis M2

### 3.1 State dan data
- Perluas `NativeStoreProvider` dengan `seedDemo`, `removeDemo`, `hasDemoData`, `saving`, `lastError` (sudah ada sebagian).
- `seedDemo`/`removeDemo` selalu memakai `queue.getRaw()` (state penuh perangkat) dan `uidRef.current`, lalu `commit(() => plan.state)` sehingga hanya menulis lewat CommitQueue dan `StorageRepository`.
- Beranda membaca `state` yang sudah diproyeksikan `scopeState(raw, uid)`.
- Theme preference disimpan di `ThemeProvider` (React state) untuk sesi ini; persistence tema native belum ada sampai adapter SQLite ditambahkan.

### 3.2 File mobile yang direncanakan
- `mobile/src/components/AppCard.tsx` (tambah `onPress`/accessibility).
- `mobile/src/components/SectionHeader.tsx` (baru).
- `mobile/src/components/StatusTag.tsx` (baru).
- `mobile/src/components/ProgressBar.tsx` (baru).
- `mobile/src/components/TaskRow.tsx` (baru, reusable M3).
- `mobile/src/components/index.ts` (ekspor).
- `mobile/src/app/(tabs)/index.tsx` (Beranda native).
- `mobile/src/app/(tabs)/tasks.tsx`, `schedule.tsx`, `money.tsx` (placeholder berlabel scope M3/M4).
- `mobile/src/app/settings.tsx` (profil dan pengaturan).
- `mobile/src/store/NativeStoreProvider.tsx` (demo actions).
- `mobile/src/app/_layout.tsx` bila perlu route/guard tambahan.

### 3.3 Design compliance
- Header Beranda: `heroStart`/`heroEnd` gradient via RN `backgroundImage` dengan fallback `backgroundColor: heroStart`; teks `onHero`/`onHeroMuted`; tombol settings `heroControl` 48x48.
- Header layar lain: datar `surface`, `borderSubtle`, `text`; tidak memakai gradient.
- Konten Beranda dibungkus panel `background` dengan radius atas `radius.panel` (28) yang masuk ke area hero.
- Kartu memakai `surface`, `borderSubtle`, `radius.card` (20), padding `spacing[4]` (16); tidak semua kartu memakai bayangan, elevation hanya pada elemen yang perlu penanda lapisan.
- Skala teks memakai `typography` shared; tidak ada emoji sebagai ikon utama; ikon memakai Ionicons.
- Touch target minimum `componentSize.touchTarget` (48); tombol `buttonMinHeight` 52; tombol tambah `quickAddDiameter` 56; tab bar 72 + safe area.
- Font scaling: tidak memotong label teks dengan `numberOfLines`; gunakan `minHeight` dan teks yang dapat membungkus.

## 4. Rencana verifikasi

Web baseline:
- `npm test` (69 tes + boundary check).
- `npx tsc -b`.
- `npm run build`.
- `npm audit`.
- Auth Emulator test (bukti sebelumnya dipakai bila source auth tidak berubah; dijalankan ulang bila memungkinkan).

Mobile:
- `cd mobile && npx tsc --noEmit`.
- `npx expo-doctor`.
- `npx expo install --check`.
- `npx expo export --platform android`.
- Node smoke harness `scripts/smoke-node.ts` (14/14).
- Metro dev server yang sama (`exp://192.168.18.21:8081`) dipakai untuk uji HP; tidak membuat server duplikat.
- Checklist pengguna di HP untuk Beranda data contoh, Beranda kosong, semua tab, tombol tambah, action sheet, profil, light/dark/system, font scaling, back button, safe area, snackbar, smoke 14/14.

## 5. Dokumentasi yang akan dibuat

- `NATIVE_UI_INVENTORY.md` (M1).
- `PHASE6A_CHECKPOINT.md` (diperbarui setiap milestone).
- `PHASE6A_M1_M2_REPORT.md` (laporan final sesi ini).
- `README.md` bila diperlukan (bagian menjalankan Android/Expo Go).

## 6. Risiko dan blocker yang sudah diketahui

- Android SDK/JDK/emulator tidak tersedia di mesin pengembangan; build APK/Gradle dan emulator tetap NOT TESTED. Pengujian runtime hanya lewat HP fisik + Expo Go.
- Expo Go SDK 58 saat ini kompatibel; Expo Go store akan pindah ke SDK 59 pada awal Januari 2027.
- `mobile/npm audit` tetap melaporkan 3 moderate vulnerabilities transitive `minimatch` (tooling only, tidak masuk bundle Android); jangan jalankan `npm audit fix --force`.
- Runtime native harus dikonfirmasi pengguna; Metro/Expo export hanya membuktikan kompilasi.
