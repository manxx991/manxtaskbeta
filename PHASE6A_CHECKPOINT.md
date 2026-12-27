# PHASE6A_CHECKPOINT.md

Tanggal: 24 Desember 2026
Tahap: Phase 6A - Native UI & Navigation
Status: M1/M2 GO; M3A GO (51/51); M3B GO (73/73); M4A GO (68/68, akumulasi Phase 6A 220/220); M4B GO (101/101, akumulasi Phase 6A 321/321); M4C UI REFINEMENT REQUIRED -> M4C.1 refinement selesai -> physical Android QA M4C pertama 83/96 PASS, 13 belum dikonfirmasi (pending, bukan failed) -> M4C.1 security review Opsi C disetujui + static SVG guard -> M4C.2 chart rendering fix selesai -> M4C.3 accessibility refinement selesai + MuMuPlayer menjadi primary QA device; M4C GO untuk development milestone -> M5 Authentication UI & branding selesai + emulator-verified; Phase 6A recommended GO untuk development milestone (conditional, physical APK validation tetap release gate); M5 bukan production authentication; M5 selesai
Catatan kronologi: bagian per milestone di bawah mempertahankan status pada saat milestone tersebut dikerjakan. Status final Phase 6A ada pada baris Status di atas, tabel Milestone, `PHASE6A_FINAL_REPORT.md`, dan dokumen `PHASE6B_*` (Checkpoint M1 audit).

## Baseline

- Branch awal: `phase-5c/native-foundation`
- Commit baseline: `09184c13f4b4dfd67094ae9ebff570d3eec9c67e` (`09184c1`)
- Tag: `phase-5c-complete`
- Branch kerja: `phase-6a/native-ui-navigation`
- Remote: tidak ada (tidak dibuat, tidak push)

Verifikasi baseline sebelum perubahan (24 Desember 2026):
- `npm test`: 69 tes, 69 lulus, 0 gagal, exit 0; boundary check PASS (83 file = 49 src + 34 mobile/src, 0 siklus).
- `npm run test:auth:emulator`: 15 tes, 15 lulus, exit 0.
- `cd mobile && npx expo-doctor`: 20/20 checks passed, exit 0.
- Android smoke test 14/14: USER-VERIFIED PASS pada HP fisik via Expo Go (Phase 5C).
- Metro development server aktif: `exp://192.168.18.21:8081` (PID 14808, port 8081).

## Milestone

| Milestone | Isi | Status |
| --- | --- | --- |
| M1 | Design System & UI Inventory | SELESAI: `NATIVE_UI_INVENTORY.md` (29 entri screen/route, komponen existing dan baru, aturan design system native) |
| M2 | Beranda & App Navigation | SELESAI: Beranda native, header gradient, kelas berikutnya, tugas terdekat (toggle + snackbar), ringkasan keuangan, jadwal hari ini, tab bar + action sheet, Profil/Tema/Data contoh, 5 komponen baru, store demo actions. Verifikasi otomatis lulus; menunggu konfirmasi HP |
| M3A | Native Tasks Module | **GO (USER-VERIFIED PASS)**: daftar tugas `/tasks`, detail `/taskDetail?id=`, form tambah/edit `/new/task` (+ `?id=`), date/time picker native, reminder UI, fixture dev, 16 regression tests. Physical Android QA 51/51 PASS, task regression 16/16, error handling/data recovery 7/7, smoke 14/14 (Redmi 10C, Android 13, Expo Go 58.0.7) |
| M3B | Native Schedule & Subjects Module | **GO (USER-VERIFIED PASS)**: Subject Management (`/subjects`, `/subjectForm`), Schedule (`/schedule` harian/mingguan, week navigation, date strip), Detail (`/classDetail?id=`), Form (`/new/class` + `?id=`), reminder revision. Physical Android QA 73/73 PASS, native regression 46/46, smoke 14/14 (Redmi 10C, Android 13, Expo Go 58.0.7) |
| M4A | Native Finance Dashboard & Wallet | **GO (USER-VERIFIED PASS)**: `/money` dashboard, `/opening` saldo awal, `/transactions` riwayat, `/transactionDetail?id=` read-only, fixture keuangan dev, 14 finance tests. Physical Android QA 68/68 PASS, native regression 60/60, smoke 14/14 (Redmi 10C, Android 13, Expo Go 58.0.7) |
| M4B | Native Transaction Management | **GO (USER-VERIFIED PASS)**: `/categories` & `/categoryForm`, transaksi `/new/transaction` (+ `?id=`), transfer `/transfer`, edit/hapus `/transactionDetail`, layout refinement, 19 M4B tests (total 79). Physical Android QA 101/101 PASS, native regression 79/79, smoke 14/14, akumulasi Phase 6A 321/321 (Redmi 10C, Android 13, Expo Go 58.0.7) |
| M4C | Budget & Financial Analytics | **GO development milestone**: M4C.3 emulator-verified di MuMuPlayer (207 automated PASS, 0 FAIL, 25 visual item PASS via inspeksi vision). Historical physical QA M4C pertama tetap 83/96 PASS, 13 pending. Detail: `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`, `PHASE6A_FINAL_REPORT.md` |
| M5 | Authentication UI & Final QA | **GO untuk development milestone (conditional)**: auth native + branding resmi + guard selesai dan emulator-verified di MuMuPlayer (auth E2E 38 PASS, targeted regression 13 PASS, 0 FAIL, 0 runtime error); production auth belum ada; physical APK validation tetap release gate |

## Verifikasi M1/M2 (24 Desember 2026)

- Web `npm test`: 69 tes, 69 lulus, 0 gagal, exit 0; boundary check PASS (88 file = 49 src + 39 mobile/src, 0 siklus).
- Web `npx tsc -b`: exit 0.
- Web `npm run build`: exit 0, 71 modules, `index-4N038dIu.css` 29.10 kB, `index-Co5li5sw.js` 368.73 kB, built in 247ms.
- Web `npm audit`: 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, exit 0 (baseline; source auth tidak berubah).
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-debfa8494149fcd96e57ad4ffff26108.hbc` (2.7 MB).
- Mobile `npm audit`: 3 moderate vulnerabilities transitive `minimatch` (tidak berubah dari Phase 5C; tidak diperbaiki sesuai instruksi).
- Metro development server (restart bersih dengan `--clear`): `proc_930fa521bd9a`, PID wrapper 7768, node Metro PID 8064, Metro `exp://192.168.18.21:8081`; dev bundle via LAN HTTP 200 (6.090.590 bytes), Metro log `Android Bundled 25325ms node_modules\expo-router\entry.js (1372 modules)` tanpa error/warning.
- Runtime UI M2 di HP: **USER-VERIFIED PASS** (pengguna, 24 Desember 2026): 28/28 PASS, smoke test 14/14 PASS, seluruh navigasi, light/dark/system theme, typography/spacing, tanpa clipping/overflow/crash/red screen, tanpa catatan bug tambahan. Visual review berdasarkan konfirmasi pengguna, bukan inspeksi screenshot independen. Detail perangkat/versi Android/versi Expo Go/screenshot tidak dicatat karena belum diserahkan.

## Persetujuan M1/M2 (24 Desember 2026)

- Physical Android QA: **28/28 PASS**.
- Android runtime smoke test: **14/14 PASS**.
- Seluruh navigasi berfungsi.
- Light, dark, dan system theme berfungsi.
- Typography dan spacing dinilai baik oleh pengguna.
- Tidak ada clipping atau overflow yang dilaporkan.
- Tidak ada crash atau red screen.
- Tidak ada catatan bug tambahan.
- Status: **M1 GO dan M2 GO**; pengguna menyetujui M3 dimulai.
- Catatan bukti: konfirmasi pengguna; tidak ada screenshot, merek/model HP, versi Android, atau versi Expo Go yang diserahkan, sehingga tidak dicatat dan tidak dikarang.

Laporan lengkap: `PHASE6A_M1_M2_REPORT.md`.
Commit: M1 `5effab3` (dokumen), M2 `a6cbc5c` (kode mobile), dokumentasi laporan pada commit setelahnya.
Metro development server sengaja dipertahankan berjalan untuk pengujian pengguna: session `proc_930fa521bd9a`, PID wrapper 7768, node Metro PID 8064, `exp://192.168.18.21:8081`.

## Persetujuan M3A (24 Desember 2026)

- Physical Android QA: **51/51 PASS**.
- Native task regression: **16/16 PASS**.
- Error handling dan data recovery: **7/7 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Seluruh skenario CRUD berhasil; simulasi gagal simpan berhasil; error banner tampil; draft tetap utuh; tidak ada false success snackbar; retry berhasil tanpa duplikasi; invalid task route menampilkan `ErrorState`; tidak ada crash.
- Screenshot belum diserahkan; tidak ada bug yang dilaporkan.
- Status: **M3A GO**.
- Masukan pengguna: revisi pilihan pengingat tugas menjadi 3 jam, 6 jam, dan 1-3 hari sebelum tenggat.

## M3A - Native Tasks Module (24 Desember 2026)

Status: **GO (USER-VERIFIED PASS)**. Physical Android QA 51/51 PASS, task regression 16/16, error handling/data recovery 7/7, smoke 14/14; Redmi 10C, Android 13, Expo Go 58.0.7.

Layar/route:
- `S-03` `/tasks`: `mobile/src/app/(tabs)/tasks.tsx` - filter Semua/Aktif/Selesai, section Terlambat/Mendatang/Selesai, TaskRow, toggle via `toggleTaskDone` + snackbar hanya saat saved, header add, empty/no-match state.
- `S-04` `/taskDetail?id=`: `mobile/src/app/taskDetail.tsx` - field PRD, selesai/buka kembali, edit, hapus dengan konfirmasi, state tidak ditemukan/lintas-owner.
- `S-05` `/new/task` dan `/new/task?id=`: `mobile/src/app/new/task.tsx` + `mobile/src/features/tasks/TaskForm.tsx` - validasi, date/time picker native, subject aktif/arsip lama, reminder preference, stable draft ID, retry-safe, konfirmasi keluar.

Komponen baru: `ChoiceChip.tsx`, `SelectField.tsx`. Modul baru: `features/tasks/taskState.ts`, `features/tasks/TaskForm.tsx`. Dependency baru: `@react-native-community/datetimepicker@9.2.1` (included Expo Go SDK 58, via `npx expo install`).

Verifikasi M3A:
- Web `npm test`: 69 tes, 69 lulus, exit 0; boundary check PASS 93 file (49 src + 44 mobile/src), 0 siklus.
- Web `npx tsc -b`: exit 0.
- Web `npm run build`: exit 0, 71 modules, `index-4N038dIu.css` 29.10 kB, `index-Co5li5sw.js` 368.73 kB, built in 222ms.
- Web `npm audit`: 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-0c9e12e9214f7782fc021a92f1fb0709.hbc` (2.7 MB).
- Mobile regression tests (`tests/tasks.test.ts`): 16 tes, 16 lulus, exit 0.
- Node smoke harness: 14/14 PASS, exit 0.
- Mobile `npm audit`: 3 moderate vulnerabilities transitive `minimatch` (tidak diperbaiki).
- Metro final (server dipertahankan): session `proc_6f5047e587de`, wrapper PID 11860, node Metro PID 10324, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.167.749 bytes); log `Android Bundled 21826ms node_modules\expo-router\entry.js (1393 modules)` tanpa error/warning.
- Laporan lengkap: `PHASE6A_M3A_REPORT.md`.

## M3B - Native Schedule & Subjects + Revisi Pengingat (24 Desember 2026)

Status: **GO (USER-VERIFIED PASS)**. Physical Android QA 73/73 PASS, native regression 46/46, runtime smoke 14/14; Redmi 10C, Android 13, Expo Go 58.0.7. Seluruh fitur pengingat, mata pelajaran, jadwal, error recovery, integrasi antar modul, dan visual QA dinyatakan lulus oleh pengguna; tidak ada bug atau catatan tambahan; screenshot belum diserahkan.

### Revisi pengingat tugas
- Shared source of truth: `src/core/reminders.ts`.
- Opsi baru tugas: Nonaktif, 3 jam (180), 6 jam (360), 1 hari (1440), 2 hari (2880), 3 hari (4320) sebelum tenggat.
- Legacy 15/30/60 menit tetap valid, tampil sebagai `(nilai lama)` saat edit, tidak dimigrasi otomatis, dan dipertahankan saat field lain diedit.
- Opsi pengingat jadwal terpisah: Nonaktif, 5/15/30/60/120 menit; legacy 10 menit tetap tampil saat edit.
- Form Tugas (web + native) dan detail menampilkan peringatan bila waktu pengingat sudah terlewati.
- Tidak ada permintaan izin notifikasi atau penjadwalan notifikasi; tetap preferensi (Phase 7C).
- Web TaskForm/TaskDetail/ScheduleScreens disinkronkan memakai shared `reminders.ts`.

### Subject Management
- `S-09` `/subjects`: daftar aktif + arsip, tambah, buka detail/edit.
- `S-10` `/subjectForm?id=`: nama, nama guru/dosen, status aktif/arsip, usage tasks/classes, simpan, arsip/pulihkan, hapus dengan konfirmasi (hanya bila tidak dipakai).
- Akses dari halaman Jadwal (ikon buku), Pengaturan, dan BottomSheet pemilih pelajaran pada form Tugas/Jadwal.

### Schedule
- `S-06` `/schedule`: tampilan Harian/Mingguan, week strip 7 tanggal (56 dp, scroll horizontal), navigasi minggu sebelumnya/berikutnya, tombol Hari ini, grouping Senin-Minggu, `ScheduleRow`, label Contoh, empty state.
- `S-07` `/classDetail?id=`: detail subject/hari/jam/ruangan/pengajar/pengingat, label arsip, peringatan benturan, edit, hapus dengan konfirmasi, invalid/cross-owner state.
- `S-08` `/new/class` (+ `?id=`): form reusable `ScheduleForm` dengan subject, hari, jam mulai/selesai via DateTimePickerAndroid, ruangan, guru/dosen, reminder; validasi, warning benturan dengan acknowledge, stable draft ID, retry-safe, dirty exit guard.
- `src/core/format.ts`: tambah `weekdayName`.
- Komponen baru: `PickerField`, `AppCheckbox`, `SubjectOptionRow`, `ScheduleRow`.

### Verifikasi M3B
- Web `npm test`: 69 tes, 69 lulus, exit 0; boundary check PASS 105 file (50 src + 55 mobile/src), 0 siklus.
- Web `npx tsc -b`: exit 0.
- Web `npm run build`: exit 0, 72 modules, `index-4N038dIu.css` 29.10 kB, `index-BByVYTBu.js` 370.86 kB, built in 233ms.
- Web `npm audit`: 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-29bd9783615d1f81ce14e1b9a469ad64.hbc` (2.8 MB).
- Mobile `npm audit`: 3 moderate vulnerabilities transitive `minimatch` (tidak berubah; tidak diperbaiki).
- Mobile tests: tasks 16/16, reminders 10/10, subjects 9/9, schedule 11/11 (total 46, exit 0).
- Node smoke harness: 14/14 PASS, exit 0.
- Metro final (dipertahankan): session `proc_7a1630588975`, wrapper PID 14248, node Metro PID 13496, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.253.976 bytes); log `Android Bundled 8357ms node_modules\expo-router\entry.js (1407 modules)` tanpa error/warning.
- Laporan lengkap: `PHASE6A_M3B_REPORT.md`.

## Persetujuan M4A (24 Desember 2026)

- Physical Android QA M4A: **68/68 PASS**.
- Native regression tests: **60/60 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Akumulasi physical Android QA Phase 6A: **220/220 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Akurasi Cash/Cashless/total saldo, pemisahan opening balance, eksklusi transfer, pemilihan periode, riwayat/detail, invalid route, wallet setup/validasi, failed save recovery, no false success snackbar, retry tanpa saldo ganda, konsistensi Beranda-Keuangan, dan light/dark/system theme dikonfirmasi.
- Tidak ada bug yang dilaporkan; screenshot belum diserahkan.
- User feedback: saldo total dan pemasukan bulan ini pada baris berbeda (UI enhancement, bukan bug financial integrity).

## M4A - Native Finance Dashboard & Wallet (24 Desember 2026)

Status: **GO (USER-VERIFIED PASS)**. Physical Android QA 68/68 PASS, native regression 60/60, smoke 14/14; Redmi 10C, Android 13, Expo Go 58.0.7.

Layar/route:
- `S-11` `/money`: total saldo saat ini, Cash, Cashless, periode bulan (prev/next/Bulan ini), pemasukan/pengeluaran periode, ringkasan anggaran read-only, status saldo awal, transaksi terbaru, akses riwayat/detail.
- `S-13` `/opening`: saldo awal Cash/Cashless, tanggal mulai, total preview, validasi `parseAmount` (allowZero), simpan via `saveOpeningBalance`, dirty guard, error/retry.
- `S-14` `/transactions`: riwayat gabungan transaksi + transfer internal, filter Semua/Pemasukan/Pengeluaran/Transfer, filter bulan, grouping tanggal, label Contoh.
- `S-16` `/transactionDetail?id=`: detail read-only transaksi dan transfer, kategori arsip, catatan, invalid/cross-owner.
- Placeholder `/new/transaction` tetap berlabel M4B.

Komponen baru: `WalletBalanceCard`, `FinanceSummaryCard`, `TransactionRow`, `TransactionTypeTag`, `CurrencyInput`, `MonthSelector`.
Modul baru: `features/finance/financeState.ts`, `features/finance/financeFixtures.ts`.
Dependency baru: tidak ada (memakai dependency yang sudah ada; `@react-native-community/datetimepicker` sudah dari M3A).

Fixture keuangan dev (`buildFinanceFixture`, semua `isDemo` + `demoBatchId: 'm4a-fixture-v1'`, hanya bila owner belum punya data keuangan):
- Opening Cash 200.000 / Cashless 300.000; income Cashless 500.000; expenses Cash 25.000, Cashless 50.000, Cashless 75.000; transfer 50.000 Cash -> Cashless; budget 500.000.
- Expected/actual: Cash 125.000, Cashless 725.000, total 850.000, income 500.000, expense 150.000, budget used 150.000, remaining 350.000, percent 30. Semua PASS di automated test.

Verifikasi M4A:
- Web `npm test`: 69 tes, 69 lulus, exit 0; boundary check PASS 116 file (50 src + 66 mobile/src), 0 siklus.
- Web `npx tsc -b`: exit 0.
- Web `npm run build`: exit 0, 72 modules, `index-BByVYTBu.js` 370.86 kB, `index-4N038dIu.css` 29.10 kB, built in 305ms.
- Web `npm audit`: 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-696374ec3c06667becd2e7a4fe3b1d8b.hbc` (2.8 MB).
- Mobile tests: tasks 16, reminders 10, subjects 9, schedule 11, finance 14 (total 60), exit 0.
- Node smoke harness: 14/14 PASS, exit 0.
- Mobile `npm audit`: 3 moderate vulnerabilities transitive `minimatch` (tidak di-fix).
- Metro final (dipertahankan): session `proc_9420a07b8729`, wrapper PID 5736, node Metro PID 10556, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.333.622 bytes); log `Android Bundled 8477ms node_modules\expo-router\entry.js (1419 modules)` tanpa WARN/ERROR.
- Laporan lengkap: `PHASE6A_M4A_REPORT.md`; audit: `PHASE6A_M4_FINANCE_AUDIT.md`.

## M4B - Native Transaction Management (24 Desember 2026)

Status: **GO (USER-VERIFIED PASS)**. Physical Android QA M4B 101/101 PASS, native regression 79/79, smoke 14/14, akumulasi Phase 6A 321/321; Redmi 10C, Android 13, Expo Go 58.0.7.

### Layout refinement (masukan pengguna M4A)
- Dashboard `/money` mengikuti hierarki: Total saldo saat ini (baris penuh) -> Saldo dompet Cash/Cashless -> Ringkasan bulanan (pemilihan periode, Pemasukan, Pengeluaran pada baris masing-masing) -> Anggaran read-only -> Saldo awal -> aksi cepat -> Transaksi terbaru.
- Beranda: Saldo total, Pemasukan bulan ini, dan Pengeluaran bulan ini pada baris terpisah.
- Tidak ada perubahan financial calculations, selectors, domain model, atau persisted schema.

### Shared finance core
- `src/core/finance.ts`: `assertWalletProjection` menolak saldo Cash/Cashless negatif atau tidak safe integer.
- `src/core/commands/transactionCommands.ts`: validasi input create/update (nominal positive safe integer, jenis, dompet, kategori wajib, tanggal valid), kategori owner/type mismatch ditolak kecuali referensi historis yang tidak diganti saat edit; create/update/delete memproyeksikan saldo.
- `src/core/commands/walletCommands.ts`: `saveOpeningBalance` memvalidasi nominal dan proyeksi saldo.
- Dua setup test web dan tiga setup test mobile disesuaikan agar memiliki saldo awal valid; tidak ada assertion yang dihapus.

### Layar/route
- `S-17` `/categories`: daftar kategori pengeluaran/pemasukan aktif + arsip, akses tambah.
- `S-18` `/categoryForm?id=`: tambah/edit kategori, arsip/pulihkan, hapus dengan konfirmasi, validasi nama, usage count.
- `S-15` `/new/transaction` (+ `?id=`): form reusable pemasukan/pengeluaran (jenis, nominal, kategori, dompet, tanggal, catatan), validasi shared, kategori arsip saat edit, stable draft ID, dirty guard, retry-safe.
- `S-12` `/transfer`: transfer Cash/Cashless dua arah, validasi shared `validateTransfer`/`transferWallet`, preview saldo, stable draft ID.
- `S-16` `/transactionDetail?id=`: edit dan hapus transaksi dengan konfirmasi, error domain bila saldo menjadi invalid; transfer tetap read-only.

### Verifikasi M4B
- Web `npm test`: 69 tes, 69 lulus, exit 0; boundary check PASS 124 file (50 src + 74 mobile/src), 0 siklus.
- Web `npx tsc -b`: exit 0.
- Web `npm run build`: exit 0, 72 modules, `index-DaDyc-_4.js` 372.56 kB, `index-4N038dIu.css` 29.10 kB, built in 246ms.
- Web `npm audit`: 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-c55993fdb34f733d21da012a95f91b48.hbc` (2.9 MB).
- Mobile tests: tasks 16, reminders 10, subjects 9, schedule 11, finance 14, m4b 19 (total 79) exit 0.
- Node smoke harness: 14/14 PASS, exit 0.
- Mobile `npm audit`: 3 moderate vulnerabilities transitive `minimatch` (tidak di-fix).
- Metro final (dipertahankan): session `proc_1f6fea4533a2`, wrapper PID 16652, node Metro PID 8376, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.402.875 bytes); log `Android Bundled 8816ms node_modules\expo-router\entry.js (1428 modules)` tanpa WARN/ERROR.
- Laporan lengkap: `PHASE6A_M4B_REPORT.md`.

## Persetujuan M4B (25 Desember 2026)

Architectural review menyatakan **M4B GO** berdasarkan hasil physical Android QA pengguna.

- Physical Android QA M4B: **101/101 PASS** (USER-VERIFIED PASS).
- Native regression tests: **79/79 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Akumulasi physical Android QA Phase 6A: **321/321 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Seluruh 101 skenario physical Android QA PASS.
- Layout saldo dan ringkasan bulanan telah disetujui.
- Category management berfungsi.
- Pemasukan dan pengeluaran berfungsi.
- Transfer dua arah berfungsi.
- Edit dan hapus transaksi berfungsi.
- Financial scenario A–E sesuai expected result.
- Insufficient balance validation berfungsi.
- Failed save recovery berhasil.
- Retry tidak menyebabkan duplikasi.
- Double tap save tidak menyebabkan transaksi ganda.
- Tidak ada false success snackbar.
- Beranda dan Keuangan konsisten.
- Light/dark/system theme berfungsi.
- Tidak ada crash.
- Tidak ada bug atau catatan tambahan.
- Screenshot belum diserahkan.

Dokumentasi approval M4B: `PHASE6A_M4B_REPORT.md` bagian 0, 12, dan 14.

## M4C - Native Budget & Financial Analytics (25 Desember 2026)

Status: **SELESAI implementasi + automated tests; WAITING USER VERIFICATION (physical Android QA M4C dan architectural review).** Tidak memulai M5.

### Shared finance core
- `src/core/money.ts`: `validateAmountMinor` + konstanta pesan nominal shared.
- `src/core/id.ts` dan `src/core/format.ts`: `isValidMonthKey`, `formatPercent`, `formatNet`, `monthShortName`.
- `src/core/finance.ts`:
  - `financialAggregateError`/`assertFinancialAggregates`: nominal transaksi, total pemasukan/pengeluaran bulanan, dan total pengeluaran kategori harus safe integer.
  - `assertWalletProjection`: per-dompet + total Cash + Cashless (`TOTAL_BALANCE_OVERFLOW_ERROR`) + agregat transaksi.
  - Filter owner opsional untuk `transactionsOfMonth`, `budgetFor`, `budgetUsage`, `expenseByCategory`, `categoryName`.
  - Selector baru: `budgetProgress`, `monthlySummary`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`, `monthlyReportData`.
- `src/core/commands/budgetCommands.ts`: `saveBudget` memvalidasi owner, periode `YYYY-MM`, dan nominal shared; tetap satu anggaran per owner+periode.
- `src/core/commands/walletCommands.ts`: `transferWallet` memvalidasi tanggal dan projection.
- `src/core/migrate.ts`: state persisted dengan saldo/agregat overflow ditolak sebagai corrupt tanpa membuang data mentah.
- `budgetUsage.percent` lama (0-100) dipertahankan; `budgetProgress` menyediakan `percentActual` tanpa batas 100, `percentBar` 0-100, dan `overAmount`.

### Layar/route
- `S-19` `/budget` (`mobile/src/app/budget.tsx`): MonthSelector, `BudgetProgressCard`, CTA atur/edit anggaran, catatan domain, `CategoryBreakdownChart`.
- `S-20` `/budgetForm` (`mobile/src/app/budgetForm.tsx` + `mobile/src/features/finance/BudgetForm.tsx`): create/update anggaran, validasi, dirty exit, failed save recovery, stable draft ID, retry-safe.
- `S-21` `/report` (`mobile/src/app/report.tsx`): MonthSelector, `MonthlyReportSummary`, `BudgetProgressCard`, `FinancialTrendChart`, `CategoryBreakdownChart`, empty state.
- `S-11` `/money`: kartu anggaran memakai `BudgetProgressCard` + aksi `/budget`; tombol Laporan bulanan ke `/report`.
- `S-01` Beranda: memakai `monthlySummary`, `budgetProgress`, menampilkan persentase aktual, bar 0-100, status overbudget/teks sisa.

### Komponen baru
`BudgetProgressCard`, `MonthlyReportSummary`, `FinancialTrendChart`, `CategoryBreakdownChart`, `CategoryBreakdownRow`.

### Chart decision
Tidak ada dependency baru. Grafik memakai React Native `View` + `StyleSheet` + shared theme tokens; Expo Go SDK 58/Hermes tetap kompatibel dan tidak ada vulnerability baru.

### Verifikasi M4C
- Web `npm test`: 69 tes, 69 lulus, exit 0; boundary check PASS 135 file (50 src + 85 mobile/src), 0 siklus.
- Web `npx tsc -b`: exit 0.
- Web `npm run build`: exit 0, 277ms.
- Web `npm audit`: 0 vulnerabilities, exit 0.
- Auth Emulator: 15/15, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-247e21819a79e611f8c9185ba3df93ab.hbc` (2.9MB).
- Mobile tests: 113/113 PASS (tasks 16, reminders 10, subjects 9, schedule 11, finance 14, m4b 19, integrity 10, m4c 24), exit 0.
- Node smoke harness: 14/14 PASS, exit 0.
- Mobile `npm audit`: 3 moderate transitive `minimatch` (dipertahankan, tidak di-fix).
- Metro final (dipertahankan): session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.467.673 bytes); log `Android Bundled 7233ms node_modules\expo-router\entry.js (1440 modules)` tanpa WARN/ERROR.
- Laporan lengkap: `PHASE6A_M4C_REPORT.md`; audit: `PHASE6A_M4_FINANCE_AUDIT.md` bagian 15.

## M4C.1 - Financial Chart Visualization Refinement (25 Desember 2026)

Status: **refinement selesai + automated tests lulus; WAITING USER VERIFICATION** untuk 13 item physical QA M4C yang belum dikonfirmasi dan targeted visual regression QA. M4C belum GO; M5 tidak dimulai.

### Hasil physical QA M4C pertama
- Total: **83/96 PASS**; **13 skenario belum dikonfirmasi** (pending verification, bukan failed tests).
- Native regression 113/113, web 69/69, Auth Emulator 15/15, runtime smoke 14/14, Expo Doctor 20/20.
- Perangkat: Redmi 10C, Android 13, Expo Go 58.0.7.
- User feedback: "Hanya muncul grafik garis atau batang ke samping kanan, seperti progres bar."
- Status saat itu: UI REFINEMENT REQUIRED.

### Root cause
- `CategoryBreakdownChart`/`CategoryBreakdownRow` memakai `ProgressBar` horizontal (tampak seperti progress bar).
- `FinancialTrendChart` memakai bar vertikal tipis 10 dp tanpa sumbu, grid, skala, atau label periode/unit yang memadai.
- `BudgetProgressCard` memang memakai progress bar untuk anggaran dan dipertahankan.
- Tidak ada bukti source overflow horizontal/clipping; screenshot belum diserahkan sehingga kesimpulan visual dinyatakan sebagai inferensi dari feedback.

### Perubahan
- `FinancialTrendChart`: grouped vertical bar chart dengan sumbu X rentang minggu (`1–7`, dst.), sumbu Y Rupiah (`niceAxisMax`, `trendGridValues`, `formatCompactRupiah`), 5 grid lines ringan, dua bar berdampingan 12 dp (pemasukan `success`, pengeluaran `primary`), legend, skala maksimum, daftar nominal eksak per minggu, accessible summary, empty state. Jumlah tick Y berkurang otomatis bila `fontScale > 1`.
- `CategoryBreakdownChart`: donut chart 220 dp (`react-native-svg@15.16.0`) dengan total pengeluaran di tengah, segmen proporsional dihitung `donutSegments` dari proporsi aktual; legenda di bawah berisi nama, nominal, persentase, label arsip, penanda warna.
- `CategoryBreakdownRow`: tidak lagi memakai `ProgressBar`; menjadi baris legenda dengan penanda warna dan teks.
- `BudgetProgressCard`, formula anggaran, lifecycle, dan shared budget selectors/commands tidak diubah.
- `nativeStore.loadChartFixture` + tombol development "Muat fixture grafik M4C (dev)" di Pengaturan dengan fixture deterministic `m4c-chart-fixture-v1` (bulan kalender sebelumnya).
- Helper baru: `donutSegments`, `donutDash`, `niceAxisMax`, `trendGridValues`, `weekAxisLabel`, `formatCompactRupiah`.
- Dependency baru: `react-native-svg@15.16.0` via `npx expo install react-native-svg` (versi bundled Expo SDK 58). Bundle Android `.hbc` naik dari 2.920.473 menjadi 3.117.447 bytes (+196.974 bytes / +6,7%). Mobile `npm audit` naik dari 3 moderate menjadi 7 vulnerabilities (5 moderate, 2 high) pada transitive `css-select`/`css-what`/`domutils`; tidak ada fix non-breaking upstream, `npm audit fix --force` tidak dijalankan. Detail di `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 5.

### Fixture grafik deterministic
`buildChartFixture` (batch `m4c-chart-fixture-v1`, periode bulan kalender sebelumnya):
- Saldo awal Cash Rp200.000, Cashless Rp300.000.
- Pemasukan Gaji Rp500.000 (minggu 1), pengeluaran Makanan Rp50.000 (minggu 2), Transportasi Rp30.000 (minggu 3), Pendidikan Rp20.000 (minggu 4), transfer internal Rp25.000, anggaran Rp200.000.
- Expected: pemasukan Rp500.000; pengeluaran Rp100.000; net Rp400.000; anggaran terpakai Rp100.000 dari Rp200.000 (50%); kategori Makanan 50%, Transportasi 30%, Pendidikan 20%; total mingguan = total bulanan; saldo Cash Rp105.000, Cashless Rp795.000, total Rp900.000.

### Verifikasi M4C.1
- Web `npm test`: 69/69 PASS, boundary PASS 135 file (50 src + 85 mobile/src), 0 siklus; `tsc -b` exit 0; build exit 0; `npm audit` 0 vulnerabilities.
- Auth Emulator: 15/15, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-898ca929c7f27a98a93886541b36f604.hbc` (3.117.447 bytes / 3.1MB).
- Mobile tests: 123/123 PASS (tasks 16, reminders 10, subjects 9, schedule 11, finance 14, m4b 19, integrity 10, m4c 24, m4c-chart 10), exit 0.
- Node smoke harness: 14/14 PASS, exit 0.
- Mobile `npm audit`: 7 vulnerabilities (5 moderate, 2 high), transitive `minimatch` existing + `css-what`/`domutils` via `react-native-svg/css-select`; tidak di-fix.
- Metro final (dipertahankan): session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.823.054 bytes); log `Android Bundled 31510ms node_modules\expo-router\entry.js (1440 modules)` tanpa WARN/ERROR.
- Laporan lengkap: `PHASE6A_M4C_REFINEMENT_REPORT.md`.

## M4C.1 - Dependency Security Review (25 Desember 2026)

Status: **audit dan rekomendasi selesai; menunggu architectural review.** Tidak ada perubahan dependency atau source. M4C tetap WAITING USER VERIFICATION.

- Baseline: branch `phase-6a/native-ui-navigation`, commit `d7a65601dc3450ee08186ecfefd379864948c32d`.
- `npm audit --json` mobile: **7 findings (5 moderate, 2 high)** = **11 advisory unik** pada 3 leaf package: `css-what@6.2.2` (3 moderate), `domutils@3.2.2` (2 high + 4 moderate), `minimatch@10.2.6` (2 moderate). `npm audit --omit=dev --json` identik (SHA-256 `5499793d4ad3f0beb084f12bd321bf7a2648990b8579df717f33571245e960e4`).
- Propagated findings: `css-select@5.2.2`, `react-native-svg@15.16.0`, `@expo/fingerprint@0.22.0`, `expo@58.1.5`.
- Runtime reachability: **tidak ada modul advisory di Android bundle.** Production sourcemap 1.405 source (113 `react-native-svg`, 0 `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch`); production JS, `.hbc`, dan dev bundle juga 0. Root `react-native-svg` hanya mengekspor stub CSS yang melempar error; implementasi CSS ada di subpaket `react-native-svg/css` yang tidak diimpor. Aplikasi hanya memakai `Svg` dan `Circle` dengan props numerik internal + theme token.
- `minimatch` build-time saja melalui `@expo/fingerprint`/Expo CLI dengan input proyek lokal.
- Remediation: tidak ada patch non-breaking pada Expo SDK 58 (`react-native-svg@15.16.2` masih `css-select ^5.1.0`; `css-select@5.2.2` butuh `css-what ^6.1.0`/`domutils ^3.0.1`; `@expo/fingerprint@0.22.0` butuh `minimatch ^10.2.6`). Override semver-major tidak direkomendasikan tanpa bukti kompatibilitas. Rekomendasi: **Opsi C (pembatasan API + temporary risk acceptance + monitoring)**, fallback Opsi D (donut `View` tanpa dependency) bila audit harus bersih.
- Kesimpulan: **bukan release blocker untuk kondisi saat ini**, tetapi risiko tidak diklaim nol dan `npm audit` tetap exit 1. Detail lengkap: `PHASE6A_M4C_SECURITY_REVIEW.md`.

## M4C.2 - Physical Android Chart Rendering Bug Fix (25 Desember 2026)

Status: **implementasi + automated verification selesai; WAITING USER VERIFICATION** untuk physical Android QA M4C.2 (13 item pending + targeted visual regression QA). M4C tetap **NO-GO FOR FINAL APPROVAL**; M5 tidak dimulai.

### Hasil physical QA M4C pertama (sebelum M4C.2)
- **83/96 PASS**; **13 skenario belum dikonfirmasi** (pending verification, bukan failed tests).
- Native regression 113/113, web 69/69, Auth Emulator 15/15, smoke 14/14, Expo Doctor 20/20.
- Perangkat: Redmi 10C, Android 13, Expo Go 58.0.7.
- User feedback: "Bar chart dan donut chart belum tampil."

### Investigasi perangkat
- `adb` tidak tersedia (`which adb` -> not found; tidak ada `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`), sehingga tidak ada screenshot/UI hierarchy/logcat yang dapat diambil.
- Metro M4C.1 berjalan sejak 10:04:09 WIB sebelum commit M4C.1 (10:56:54) dan sebelum `react-native-svg` dipasang; belum pernah restart `--clear`.
- Fixture grafik mengisi bulan kalender sebelumnya, laporan default membuka bulan berjalan.
- Wiring `ReportScreen -> monthlyReportData -> FinancialTrendChart/CategoryBreakdownChart` terverifikasi benar; tidak ada stale import/komponen lama.

### Perbaikan
- Metro di-restart bersih dengan `npx expo start --go --lan --clear`.
- `FinancialTrendChart`: grid lines numerik dp, `alignSelf: 'stretch'`, bar `flexShrink: 0`, `testID`, `onLayout` diagnostic dev.
- `CategoryBreakdownChart`: track `progressTrack`, `strokeDasharray` string, `strokeDashoffset` hanya bila > 0, `testID`, `onLayout` diagnostic dev.
- `BudgetProgressCard` dan financial rules tidak diubah.
- Fixture message menyebut periode aktual; hint dev pada laporan kosong.
- `/chartProbe` development-only (production guard `__DEV__`) dengan Probe A/B/C; tombol di Pengaturan.
- Static SVG guard `scripts/check-svg-security.mjs` + integrasi `scripts/check-boundaries.mjs` + negative test `mobile/tests/svg-security-guard.test.ts`.
- Component rendering check `mobile/scripts/chart-render-check.mjs` (`npm run test:charts`).

### Verifikasi M4C.2
- Web `npm test`: 69/69 PASS; boundary 136 file, 0 siklus; SVG security guard 86 file mobile/src, 0 pelanggaran; exit 0.
- Web `npx tsc -b`: exit 0; `npm run build`: exit 0 (232ms); `npm audit`: 0 vulnerabilities.
- Auth Emulator: 15/15, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-b5f9983ff4d9e220ddbeb7a04ea75b93.hbc` (3.119.766 bytes / 3.1MB).
- Mobile tests: **127/127 PASS** (tasks 16, reminders 10, subjects 9, schedule 11, finance 14, m4b 19, m4c 24, m4c-chart 10, svg-security-guard 4), exit 0.
- Component render check (`npm run test:charts`): PASS.
- Node smoke harness: 14/14 PASS, exit 0.
- Mobile `npm audit`: 7 vulnerabilities (5 moderate, 2 high), transitive `minimatch` existing + `css-what`/`domutils` via `react-native-svg/css-select`; tidak di-fix.
- Production sourcemap audit: 1.406 source, 113 `react-native-svg`, 0 `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch`/`react-native-svg/src/css`.
- Metro final (dipertahankan): session `proc_3746fa5ca923`, wrapper PID 7600, node Metro PID 672, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.834.063 bytes); log `Android Bundled 8047ms node_modules\expo-router\entry.js (1554 modules)` tanpa WARN/ERROR.
- Laporan lengkap: `PHASE6A_M4C_RENDERING_FIX_REPORT.md`.

## M4C.3 - Accessibility Refinement & MuMuPlayer QA (26 Desember 2026)

Status: **selesai diimplementasikan dan diverifikasi pada emulator MuMuPlayer; recommended M4C GO untuk development milestone (conditional)**. Physical APK validation tetap release gate. M5 tidak dimulai.

- Perangkat QA utama dipindahkan dari Redmi 10C ke **MuMuPlayer** (`127.0.0.1:16384`, instance `MuMuPlayerGlobal-12.0-0`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7/versionCode 472). Instalasi: MuMuPlayer 5.30.2.3616 di `D:\Program Files\Netease\MuMuPlayerGlobal-12.0`; vm_config cpu 6, memory 4 GB, adb host port 16384 -> guest 10.0.2.15. Host: i5-12450H, RAM 7.885 MB, disk C 81,7 GB / D 136,1 GB bebas.
- Root cause wrapping: `SummaryRow`/`AmountRow` memakai row dengan `flexShrink: 1` pada nominal; pusat donut padding 36 tetap; sumbu Y 68 dp tetap dan semua label X ditampilkan saat font besar; `CategoryBreakdownRow` kedua kolom `flexShrink: 1`; kartu dompet dipaksa row.
- Perbaikan: `mobile/src/theme/responsive.ts` (`compact = fontScale > 1.05 || width < 380`), stacking satu kolom + `numberOfLines={1}` + `adjustsFontSizeToFit` (min 0.85) pada nominal compact, nominal non-compact `flexShrink: 0`, pusat donut `paddingHorizontal 8` + `maxWidth 146`, sumbu Y 112 dp saat font besar, sumbu X 3 label (2 bila plot < 240 px), kartu dompet bertumpuk saat compact. Formula/selector/guard/token/dependency tidak diubah.
- Runner `mobile/e2e/`: `--serial=`/`ANDROID_SERIAL`, `deviceType` (emulator/physical), identitas emulator, `git` snapshot (head/dirty/statusShort/diffSha256), evidence `runs/<deviceType>/<runId>`, parameter launcher resmi Expo SDK 58 (`__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1`), retry/restore `try/finally`, screenshot dari snapshot collectScroll.
- Hasil emulator MuMuPlayer (semua 0 runtime error):
  - `smoke`: 10 PASS, 0 FAIL, 3 visual NV (run `2026-12-26T16-40-36-132Z`, diff `ac2b7f67`)
  - `m4c-chart fixture`: 24 PASS, 0 FAIL, 3 visual NV (run `2026-12-26T16-48-06-596Z`, diff `ac2b7f67`)
  - `m4c-chart` suite lain (theme, archive, rename, many-categories, many-transactions, long, density): 31 PASS, 0 FAIL, 10 visual NV (subtotal 10 + 24 + 31 + 142 = 207)
  - `a11y-chart` 12 case (base450, light450, empty450, rp400k, f130, f160, f200, w360, w360f200, max450, max450f200, max360f200): 142 PASS, 0 FAIL, 12 visual NV
  - Total latest per kasus/suite: **207 PASS, 0 FAIL, 25 visual NV**; seluruh 25 item visual diinspeksi Hermes vision -> PASS dengan catatan minor.
- 13 pending M4C QA: 1-12 PASS otomatis + visual pada emulator; 13 PASS untuk NaN/Infinity, tetapi sub-kasus edit transaksi lintas bulan tetap **NOT VERIFIED** sampai benar-benar diuji manual. 10 targeted visual regression QA: semua PASS pada emulator.
- Host regression final: web 69/69, mobile 127/127, Auth Emulator 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0 (`entry-1f812047c862a4bc6c6ab24e2b2e23fa.hbc`, 3.121.824 bytes), boundary 137 file 0 siklus, SVG guard 0 pelanggaran, sourcemap 1.407 source / 113 `react-native-svg` / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan).
- Laporan: `MUMUPLAYER_QA_INTEGRATION_REPORT.md`, `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`, `PHYSICAL_ANDROID_AUTOMATION_REPORT.md` (historical physical tetap utuh), `mobile/e2e/README.md`.

## M5 - Authentication UI, Branding & Final Native QA (27 Desember 2026)

Status: **selesai pada mode development in-memory; emulator-verified di MuMuPlayer; recommended GO untuk development milestone (conditional)**. Bukan production authentication; physical APK validation tetap release gate.

- Koreksi dokumentasi M4C.3: commit `ab62958` (subtotal suite lain 55 -> 31; total 207 = smoke 10 + fixture 24 + suite lain 31 + a11y 142; sub-kasus edit lintas bulan tetap NOT VERIFIED).
- Branding: aset resmi `logo/ManxTask.png` (1254x1254, RGB, latar putih, SHA-256 `589a6acd...`) disalin byte-identik ke `mobile/assets/branding/logo-full.png`; `logo-mark.png` hasil crop monogram 891x576 (SHA-256 `cc7dcd5a...`). `BrandLogo` (variant full/mark, size sm/md/lg, static import, brand surface putih `colors.brandSurface`) ditambahkan; token `brandSurface` ditambahkan ke tokens.ts dan index.css. Detail: `BRAND_GUIDELINES.md`.
- Autentikasi native: `/auth/login`, `/auth/register`, `/auth/forgot-password`; `AuthHeader`, validasi `authValidation.ts`; `createDevelopmentAuth` tidak auto-restore (aplikasi mulai belum login); `NativeStoreProvider` menambah `sessionExpired`, `dismissSessionExpired`, `signOut`, `simulateSessionExpiry`; `_layout.tsx` memakai `Stack.Protected` (auth vs protected), redirect effect, `SessionLoadingScreen` dengan logo, production guard tetap fail closed.
- Profil/Pengaturan: tombol `Keluar` dengan konfirmasi, info storage/sync akurat, kartu branding ManxTask, tombol dev simulasi sesi berakhir; `AppTabBar` label `numberOfLines={1}` + `adjustsFontSizeToFit` untuk memperbaiki wrapping `Beranda`.
- Auth E2E MuMuPlayer (run final bersih): `auth --part=core` **22 PASS, 0 FAIL** (`auth-core-2026-12-27T05-32-28-734Z.json`), `auth --part=branding` **16 PASS, 0 FAIL** (`auth-branding-2026-12-27T06-05-49-969Z.json`) -> total **38 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error; cakupan tambahan AUTH-02b (IME), AUTH-16-130/160/200-TAB (label tab `Beranda` satu baris), AUTH-17-450 (lebar 450 dp), ENV-RESTORE-AUTH.
- Regression post-M5 di MuMuPlayer (source final): `regression` (baru) **13 PASS, 0 FAIL, 0 NV**; `smoke` **10 PASS, 0 FAIL, 3 visual NV**; `m4c-chart --suite=fixture` **24 PASS, 0 FAIL, 3 visual NV**; native smoke harness 14/14 PASS; 0 runtime error.
- Host regression final: web 69/69, boundary 144 file 0 siklus, SVG guard 94 file 0 pelanggaran, web tsc 0, web build exit 0 (`index-BntA4C1k.js` 374,68 kB, `index-IlUqqkJj.css` 29,18 kB), Auth Emulator 15/15, mobile tsc 0, native tests 127/127, Expo Doctor 20/20, expo install --check ok, Android export exit 0 (`entry-2a3e86b6be514f29d83e435d1317c644.hbc`, 3.143.990 bytes; logo-full & logo-mark SHA-256 identik original), chart render check PASS, node smoke harness 14/14, sourcemap 1.416 source / 113 react-native-svg / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan).
- Laporan: `PHASE6A_M5_REPORT.md`, `PHASE6A_FINAL_REPORT.md`, `BRAND_GUIDELINES.md`, `mobile/e2e/README.md`.
- Final closure (27 Desember 2026): ADB exclusive per-device lock di `mobile/e2e/adb/deviceLock.mjs` dipakai semua flow (7/7 targeted tests PASS; runner kedua ditolak `DEVICE_LOCKED`); visual verification `POC-07A/B/C` dan `VR-01/VR-02/VR-09` PASS terpisah dari automated assertion; keyboard visual NOT VERIFIED (MuMu IME height 0); source fingerprint `src` `95b72f28...`, `mobile/src` `802149a2...`; detail lengkap di `PHASE6A_FINAL_REPORT.md` bagian 9.

## Environment

- Windows 11, Node v24.21.0, npm 11.19.0, Git 2.53.0.windows.3.
- Android SDK Platform-Tools 37.0.4 (`adb`) terpasang via winget `Google.PlatformTools`; MuMuPlayer 5.30.2.3616 (`MuMuPlayerGlobal-12.0-0`) berjalan sebagai emulator QA. Tidak ada Android Studio/JDK/AVD emulator; build APK/Gradle tetap NOT TESTED.
- Pengujian native: MuMuPlayer (primary, `127.0.0.1:16384`) + Redmi 10C (historical, `192.168.18.10:41945`) dengan Expo Go SDK 58 via Metro `exp://192.168.18.21:8081`.
- Runner automation: `mobile/e2e/` (Node.js built-in + ADB; lihat `mobile/e2e/README.md`).
- Wi-Fi IP: `192.168.18.21` (subnet /24); perangkat pengguna terlihat dari `192.168.18.10` pada Phase 5C.
- Mobile dependency: Expo SDK 58 (`expo` ~58.1.5), RN 0.88.2, React 19.3.0, Expo Router ~58.1.2, TypeScript ~6.0.3, `@react-native-community/datetimepicker` 9.2.1, `react-native-svg` 15.16.0 (M4C.1).
- Metro development server final M4A: session `proc_9420a07b8729`, wrapper PID 5736, node Metro PID 10556, `exp://192.168.18.21:8081`.
- Metro development server final M4B: session `proc_1f6fea4533a2`, wrapper PID 16652, node Metro PID 8376, `exp://192.168.18.21:8081`.
- Metro development server final M4C: session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716, `exp://192.168.18.21:8081` (dihentikan saat M4C.2; diganti server bersih).
- Metro development server final M4C.2 (bersih, dipertahankan): session `proc_3746fa5ca923`, wrapper PID 7600, node Metro PID 672, `exp://192.168.18.21:8081`; dev bundle 6.834.063 bytes, 1554 modules.

## Blocker

- Tidak ada blocker untuk M1/M2 di level source/build.
- M1/M2 sudah diverifikasi pengguna pada HP Android fisik: 28/28 PASS dan smoke 14/14 PASS.
- M3A sudah diverifikasi pengguna pada HP Android fisik: Physical Android QA 51/51 PASS, task regression 16/16, error handling/data recovery 7/7, smoke 14/14 (Redmi 10C, Android 13, Expo Go 58.0.7).
- M3B sudah diverifikasi pengguna pada HP Android fisik: Physical Android QA 73/73 PASS, native regression 46/46, smoke 14/14 (Redmi 10C, Android 13, Expo Go 58.0.7). Visual review berdasarkan konfirmasi pengguna, bukan inspeksi screenshot independen.
- M4A sudah diverifikasi pengguna pada HP Android fisik: Physical Android QA 68/68 PASS, native regression 60/60, smoke 14/14, akumulasi Phase 6A 220/220 (Redmi 10C, Android 13, Expo Go 58.0.7).
- M4B sudah diverifikasi pengguna pada HP Android fisik: Physical Android QA 101/101 PASS, native regression 79/79, smoke 14/14, akumulasi Phase 6A 321/321 (Redmi 10C, Android 13, Expo Go 58.0.7); architectural review menyatakan M4B GO.
- M4C: implementasi M4C.2 dan seluruh automated verification selesai; physical Android QA M4C pertama 83/96 PASS, 13 skenario belum dikonfirmasi (pending verification, bukan failed), menunggu konfirmasi pengguna untuk 13 item tersebut + targeted visual regression QA (Redmi 10C, Android 13, Expo Go 58.0.7); architectural review M4C belum selesai. Checklist di `PHASE6A_M4C_RENDERING_FIX_REPORT.md` bagian 11-12. Tidak ada screenshot perangkat karena ADB tidak tersedia.
- Update 27 Desember 2026 (final): Phase 6A disetujui GO development milestone; M4C/M5 selesai dan emulator-verified; tag `phase-6a-complete` dibuat pada `338cbe09d1e99d3814dd48db2fd283b1634bd08b`. Pekerjaan lanjut pindah ke Phase 6B (Native Feature Integration & Backend Readiness), Phase 7A (SQLite Persistence & Firebase Authentication), Phase 7B (Firestore Synchronization & Security Rules), Phase 7C (Android Notifications), Phase 8 (Android QA & APK Release). Lihat `PHASE6B_CHECKPOINT.md`.
- Tetap NOT TESTED: APK mandiri dan Gradle build, Firebase Authentication produksi, Google Sign-In, SQLite persistence, Firestore Security Rules, Firestore synchronization, Android notifications, TalkBack, Lint, iOS, screenshot M4A/M4B/M4C, edit/hapus transfer & catatan transfer, saldo historis per periode.
