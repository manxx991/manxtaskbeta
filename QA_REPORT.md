# QA_REPORT.md - ManxTask Phase 4: Verification, Hardening & Quality Gate

> **Pembaruan Phase 5B (24 Desember 2026):** setelah laporan ini, Phase 5B mengimplementasikan shared core (`src/core`), command builder, `StorageRepository` asinkron + `CommitQueue`, token tema universal, dan port preview auth. Jumlah tes unit sekarang 69 (9 core + 28 phase4 + 30 phase5b + 2 tokens), Auth Emulator 15, boundary check PASS. Lihat `PHASE5B_REPORT.md` untuk bukti terbaru; isi laporan di bawah tetap menjadi catatan historis Phase 4.

> **Pembaruan finalisasi Phase 5C (24 Desember 2026):** fondasi native Expo SDK 58 di `mobile/` telah dijalankan pengguna pada HP Android fisik via Expo Go dan seluruh checklist (navigasi, action sheet, tema, komponen dasar, smoke test shared core) dinyatakan berfungsi (USER-VERIFIED PASS). Metro log tanpa error/warning; koneksi perangkat `192.168.18.10` ke `192.168.18.21:8081` teramati. `mobile/npm audit` masih melaporkan 3 moderate vulnerabilities transitive `minimatch` via `@expo/fingerprint`/`expo` (tidak masuk bundle Android; lihat `PHASE5C_REPORT.md` bagian 13.3). Detail perangkat, versi Android, versi Expo Go, dan screenshot belum dicatat. Tetap NOT TESTED: APK mandiri dan Gradle build, Firebase Authentication produksi, Google Sign-In, SQLite persistence, Firestore Security Rules, Firestore synchronization, Android notifications, TalkBack, Lint, iOS.
>
> **Pembaruan Phase 6A M3A (24 Desember 2026):** modul Tugas native ditambahkan di `mobile/`: `/tasks`, `/taskDetail?id=`, `/new/task` (+ edit). Memakai shared commands `createTask`/`updateTask`/`toggleTaskDone`/`deleteTask`, `CommitQueue`, stable draft ID, archived subject handling, dan reminder preference UI (notifikasi tidak dijadwalkan). Automated verification: 16 mobile task regression tests PASS, mobile `tsc --noEmit` exit 0, Expo Doctor 20/20, Metro Android export exit 0, web baseline 69/69 + 15 Auth Emulator PASS. Physical Android QA M3A: **USER-VERIFIED PASS** (51/51 PASS, task regression 16/16, error handling/data recovery 7/7, smoke 14/14; Redmi 10C, Android 13, Expo Go 58.0.7).
>
> **Pembaruan Phase 6A M3B (24 Desember 2026):** revisi pilihan pengingat tugas (Nonaktif/180/360/1440/2880/4320 menit, legacy 15/30/60 menit tetap valid dan tidak dimigrasi diam-diam), shared `src/core/reminders.ts`, pengelolaan mata pelajaran native (`/subjects`, `/subjectForm`), jadwal native (`/schedule` harian/mingguan, `/classDetail`, `/new/class`), dan integrasi Beranda. Automated verification: 46 mobile tests PASS (16 task + 10 reminder + 9 subject + 11 schedule), mobile `tsc --noEmit` exit 0, Expo Doctor 20/20, Android export exit 0, web baseline 69/69 + boundary PASS 105 file + Auth Emulator 15/15. Physical Android QA M3B: **USER-VERIFIED PASS** (73/73 PASS, native regression 46/46, smoke 14/14; Redmi 10C, Android 13, Expo Go 58.0.7; tidak ada bug/catatan tambahan; visual review berdasarkan konfirmasi pengguna). Detail: `PHASE6A_M3B_REPORT.md`.
>
> **Pembaruan Phase 6A M4A (24 Desember 2026):** Dashboard Keuangan native (`/money`), saldo awal (`/opening`), riwayat transaksi (`/transactions`), detail transaksi read-only (`/transactionDetail`), integrasi Beranda, dan fixture development keuangan M4A. Perhitungan tetap memakai shared finance core (`walletBalances`, `balanceOf`, `transactionsOfMonth`, `sumByType`, `budgetUsage`). Automated verification: finance 14/14, total mobile regression 60/60, web 69/69, boundary PASS 116 file, Auth Emulator 15/15, mobile `tsc --noEmit` exit 0, Expo Doctor 20/20, Android export exit 0. Physical Android QA M4A: **USER-VERIFIED PASS** (68/68 PASS, native regression 60/60, smoke 14/14, akumulasi Phase 6A 220/220; Redmi 10C, Android 13, Expo Go 58.0.7; tidak ada bug; screenshot belum diserahkan; visual review berdasarkan konfirmasi pengguna). Detail: `PHASE6A_M4A_REPORT.md`.
>
> **Pembaruan Phase 6A M4B (24 Desember 2026):** layout refinement (Total saldo saat ini terpisah dari ringkasan bulanan di Keuangan dan Beranda), kategori native (`/categories`, `/categoryForm`), form pemasukan/pengeluaran (`/new/transaction` + `?id=`), transfer internal (`/transfer`), edit/hapus transaksi (`/transactionDetail`), dan shared wallet projection guard (`assertWalletProjection`). Automated verification: web 69/69, boundary PASS 124 file (50 src + 74 mobile/src), mobile tests 79/79 (16 task + 10 reminder + 9 subject + 11 schedule + 14 finance + 19 M4B), Auth Emulator 15/15, smoke 14/14, Android export exit 0. Physical Android QA M4B: **USER-VERIFIED PASS** (101/101 PASS, native regression 79/79, smoke 14/14, akumulasi Phase 6A 321/321; Redmi 10C, Android 13, Expo Go 58.0.7; tidak ada bug/catatan tambahan; screenshot belum diserahkan). Architectural review menyatakan M4B **GO**. Detail: `PHASE6A_M4B_REPORT.md`.

> **Pembaruan Phase 6A M4C (25 Desember 2026):** manajemen anggaran native (`/budget`, `/budgetForm`), laporan bulanan native (`/report`), progress dan overbudget warning (persentase aktual tanpa batas 100, bar 0-100, label `Anggaran terlampaui`), breakdown kategori, grafik mingguan berbasis React Native `View` tanpa dependency chart baru, dan integrasi Beranda/Keuangan. Shared core menambah `monthlySummary`, `budgetProgress`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`, `monthlyReportData`, `financialAggregateError`/`assertFinancialAggregates`, validasi `saveBudget`/`transferWallet`, dan guard migrasi overflow. Automated verification: web 69/69, boundary PASS 135 file (50 src + 85 mobile/src), Auth Emulator 15/15, mobile tests 113/113 (tasks 16 + reminders 10 + subjects 9 + schedule 11 + finance 14 + M4B 19 + integrity 10 + M4C 24), smoke 14/14, mobile `tsc --noEmit` exit 0, Expo Doctor 20/20, Android export exit 0. Physical Android QA M4C: **WAITING USER VERIFICATION**. Detail: `PHASE6A_M4C_REPORT.md`.
>
> **Pembaruan Phase 6A M4C.1 (25 Desember 2026):** physical Android QA M4C pertama: 83/96 PASS, 13 skenario belum dikonfirmasi (pending verification, bukan failed), native regression 113/113, web 69/69, Auth Emulator 15/15, smoke 14/14, Expo Doctor 20/20 (Redmi 10C, Android 13, Expo Go 58.0.7). User feedback: grafik tampak seperti batang horizontal/progress bar. Refinement: `FinancialTrendChart` menjadi grouped vertical bar chart (sumbu X minggu, sumbu Y Rupiah, grid lines, dua bar berdampingan, legend, daftar nominal eksak); `CategoryBreakdownChart` menjadi donut chart dengan total di tengah; `BudgetProgressCard` dipertahankan. Memakai `react-native-svg@15.16.0` (versi bundled Expo SDK 58) untuk donut. Automated verification: web 69/69, boundary PASS 135 file, Auth Emulator 15/15, mobile tests 123/123 (m4c-chart 10 test baru), smoke 14/14, mobile `tsc --noEmit` exit 0, Expo Doctor 20/20, Android export exit 0 (`entry-898ca929c7f27a98a93886541b36f604.hbc`, 3.1 MB), web npm audit 0, mobile npm audit 7 vulnerabilities transitive (5 moderate, 2 high) via `minimatch` existing + `react-native-svg/css-select` (didokumentasikan). Physical Android QA M4C.1 dan 13 item pending: **WAITING USER VERIFICATION**. Detail: `PHASE6A_M4C_REFINEMENT_REPORT.md`.

> **Pembaruan Phase 6A M4C.2 (25 Desember 2026):** physical Android QA M4C pertama: 83/96 PASS, 13 skenario belum dikonfirmasi (pending verification, bukan failed), user feedback: "Bar chart dan donut chart belum tampil". M4C.2 merefactor/hardening `FinancialTrendChart` (grouped vertical bar dengan sumbu Y Rupiah, grid lines numeric, skala, legend, daftar nominal eksak) dan `CategoryBreakdownChart` (donut `react-native-svg@15.16.0` dengan total di tengah dan legenda), mempertahankan `BudgetProgressCard`. Opsi C security review disetujui; static SVG guard `scripts/check-svg-security.mjs` + negative test 4/4 ditambahkan. Metro di-restart bersih dengan `--clear` (session `proc_3746fa5ca923`, wrapper PID 7600, node PID 672, `exp://192.168.18.21:8081`, dev bundle 6.834.063 bytes, 1554 modules). Automated verification: web 69/69, boundary 136 file 0 siklus + SVG guard 86 file 0 pelanggaran, Auth Emulator 15/15, mobile tests 127/127, chart render check PASS, smoke 14/14, mobile `tsc --noEmit` exit 0, Expo Doctor 20/20, Android export exit 0 (`entry-b5f9983ff4d9e220ddbeb7a04ea75b93.hbc`, 3.1 MB), web npm audit 0, mobile npm audit 7 vulnerabilities transitive (5 moderate, 2 high). Physical Android QA M4C.2 dan 13 item pending + targeted visual regression QA: **WAITING USER VERIFICATION**. Detail: `PHASE6A_M4C_RENDERING_FIX_REPORT.md`.
>
> **Pembaruan Phase 6A M4C.3 (26 Desember 2026):** primary QA device dipindahkan ke **MuMuPlayer** (`127.0.0.1:16384`, `MuMuPlayerGlobal-12.0-0`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7); Redmi 10C tetap historical physical evidence dan physical APK validation tetap release gate. Perbaikan accessibility responsif diterapkan pada `mobile/src/theme/responsive.ts`, `MonthlyReportSummary`, `BudgetProgressCard`, `CategoryBreakdownChart`, `CategoryBreakdownRow`, `FinancialTrendChart`, `WalletBalanceCard`, `(tabs)/money.tsx`. Hasil automated emulator MuMuPlayer: **207 PASS, 0 FAIL, 25 visual NV** (smoke 10 + M4C suite 55 + a11y 142); seluruh 25 visual diinspeksi Hermes vision dan PASS. Host regression: web 69/69, native 127/127, auth 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0, boundary 137 file 0 siklus, SVG guard 0 pelanggaran, sourcemap 1.407 source / 113 react-native-svg / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan). Status: **M4C recommended GO untuk development milestone (conditional)**. Detail: `MUMUPLAYER_QA_INTEGRATION_REPORT.md`, `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`, `PHYSICAL_ANDROID_AUTOMATION_REPORT.md`.
>
> **Pembaruan Phase 6A M5 (27 Desember 2026):** login/register/lupa kata sandi native (`/auth/login`, `/auth/register`, `/auth/forgot-password`) dengan logo resmi ManxTask, `BrandLogo` (aset `logo/ManxTask.png` -> `mobile/assets/branding/logo-full.png` byte-identik + `logo-mark.png` crop monogram 891x576), token `brandSurface`, guard `Stack.Protected` + `redirectTo`, initial state belum login (development auth tidak auto-restore), logout confirmation, session expired state, kartu branding + info storage/sync di `/settings`, tombol dev simulasi sesi berakhir, dan label tab `Beranda` responsif. Auth E2E MuMuPlayer: **38 PASS, 0 FAIL, 0 NV** (`auth-core-2026-12-27T05-32-28-734Z.json` 22 PASS; `auth-branding-2026-12-27T06-05-49-969Z.json` 16 PASS), 0 runtime error; termasuk AUTH-02b (IME), AUTH-16-130/160/200-TAB (label tab satu baris), AUTH-17-450 (450 dp), ENV-RESTORE-AUTH. Regression post-M5: targeted regression **13 PASS, 0 FAIL, 0 NV**; MuMu smoke **10 PASS, 0 FAIL, 3 visual NV**; M4C fixture **24 PASS, 0 FAIL, 3 visual NV**. Host final: web 69/69, boundary 144 file 0 siklus, SVG guard 94 file 0 pelanggaran, Auth Emulator 15/15, native 127/127, Expo Doctor 20/20, Android export exit 0 (`entry-2a3e86b6be514f29d83e435d1317c644.hbc`, 3.143.990 bytes), web build exit 0 (`index-BntA4C1k.js` 374,68 kB, `index-IlUqqkJj.css` 29,18 kB), chart check PASS, node smoke 14/14, sourcemap 1.416 source / 113 react-native-svg / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan). Status: **M5 GO development milestone (conditional)**; bukan production authentication. Detail: `PHASE6A_M5_REPORT.md`, `BRAND_GUIDELINES.md`, `PHASE6A_FINAL_REPORT.md`.
>
> **Final closure Phase 6A (27 Desember 2026):** Evidence final direkonsiliasi dari JSON report: auth E2E **38 PASS** (core 22 + branding 16), targeted regression **13 PASS**, smoke **10 PASS + 3 visual NV**, M4C fixture **24 PASS + 3 visual NV**, native smoke harness **14/14 PASS**; M4C.3 historical **207 PASS, 0 FAIL, 25 visual items** tetap terpisah. Visual verification terpisah dari automated assertion: `POC-07A/B/C` dan `VR-01/VR-02/VR-09` **PASS**. ADB exclusive per-device lock (`mobile/e2e/adb/deviceLock.mjs`, 7/7 targeted tests PASS) mencegah dua runner paralel pada device yang sama; integrasi lock terverifikasi pada run `regression-2026-12-27T06-37-28-283Z.json` (13 PASS) dan penolakan runner kedua (`DeviceLockError`). Keyboard: IME lifecycle PASS, code inspection PASS, visual keyboard avoidance **NOT VERIFIED** (MuMuPlayer IME height 0), physical validation pending. Source fingerprint: `src` `95b72f28...`, `mobile/src` `802149a2...`; production source terakhir berubah di `b92f4c2`. Status: **M5 GO; Phase 6A GO untuk development milestone**; bukan production-ready. Detail: `PHASE6A_FINAL_REPORT.md` bagian 9, `mobile/e2e/README.md`.
>
> **Pembaruan Phase 6B M2-A (27 Desember 2026):** S-23 `/profileSetup` native ditambahkan (nama panggilan wajib + tipe Mahasiswa/Siswa, memakai `saveProfile`, redirect akun belum lengkap, edit dari `/settings`) dan preferensi tema menjadi device-scoped lewat `DevicePreferencesRepository` + memory adapter (ThemeProvider di atas auth guard; berlaku saat login/logout/ganti akun; persistence lintas restart tetap Phase 7A). Targeted tests: web 69/69, mobile 138/138 (profile 5, devicePreferences 6), boundary 147 file 0 siklus, SVG guard 97 file 0 pelanggaran, lock 7/7, Expo Doctor 20/20, Android export exit 0 (`entry-d0b71e94861c88cbb994320c2c653a82.hbc`, 3.154.949 bytes). MuMuPlayer E2E M2-A: setup 23 PASS + responsive 15 PASS = 38 PASS, 0 FAIL, 0 NV, 0 runtime error. Detail: `PHASE6B_M2_REPORT.md`.
>
> **Pembaruan Phase 6B M2-B (27 Desember 2026):** filter pelajaran pada daftar Tugas native ditambahkan (`BottomSheet` "Filter tugas", stable subject ID dengan `TaskSubjectFilter` all/none/subject, draft vs applied, pelajaran arsip bertanda `Arsip`, reset pelajaran terpisah dari status, empty state filter dengan `Ubah filter`/`Atur ulang filter`, isolasi akun). Targeted tests: web **69/69**, mobile **166/166** (`taskFilter` 28), boundary **148 file** 0 siklus, SVG guard 98 file 0 pelanggaran, `inputPolicy` **7/7**, `deviceLock` **7/7**, web build exit 0, Android export exit 0 (`entry-ac62b57c6c92b453cec185723641530e.hbc`, 3.170.837 bytes). MuMuPlayer E2E M2-B pada `gitHead 33fd032` (dirty=false): `main` **30 PASS** + `responsive` **11 PASS** = **41 PASS, 0 FAIL, 0 NV, 0 runtime error**; `regression.mjs` **13 PASS**; `m2a-profile --part=setup` **23 PASS**. Detail: `PHASE6B_M2_REPORT.md`.

>
> **Pembaruan Phase 6B M2-C (27 Desember 2026):** pending operation count owner-scoped + informasi penyimpanan jujur di Pengaturan, peringatan logout (jumlah operasi tertunda, cloud sync belum tersedia, memory sementara, queue tidak dihapus), proteksi save berlangsung, retry save tanpa duplikasi, native storage issue state (`loading`/`ready`/`corrupt`/`load-error`), `LoadResult.corrupt` tidak ditimpa dan mutasi diblokir, `persisted=false` non-blocking, load retry, dan development-only fault injection. Targeted tests: web **69/69**, mobile **195/195** (`storageState` 29), boundary **152 file** 0 siklus, SVG guard 102 file 0 pelanggaran, `inputPolicy` **7/7**, `deviceLock` **7/7**, web build exit 0, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.953 bytes). MuMuPlayer E2E M2-C pada `gitHead 2fd16f8` (dirty=false): pending **11 PASS** + storage **19 PASS** + layout **7 PASS** = **37 PASS, 0 FAIL, 0 NV, 0 runtime error**; `m2a-profile --part=setup` **23 PASS**; `regression.mjs` **13 PASS**; `m2b-task-filter --part=main` **30 PASS**. Detail: `PHASE6B_M2_REPORT.md` bagian 12.
>
> **Pembaruan Phase 6B M3 (28 Desember 2026):** Cross-Feature Integration selesai dengan unit test `mobile/tests/crossFeature.test.ts` (**8/8 PASS**, `M3-1..M3-8`) dan E2E `mobile/e2e/flows/m3-cross-feature.mjs --part=main` (Run ID `2026-12-28T10-24-15-796Z`): **70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, `error: null`, pada `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e` (`dirty=false`). Host tests: web **69/69**, mobile **203/203** (15 file; `crossFeature` 8), boundary **152 file** 0 siklus, SVG guard **102 file** 0 pelanggaran, `inputPolicy` **7/7**, `deviceLock` **7/7**, `tsc -b` exit 0, `npm run build` exit 0, mobile `tsc --noEmit` exit 0, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.953 bytes). Regression `regression.mjs` **13 PASS** (Run ID `2026-12-28T11-11-31-477Z`, `dirty=false`); optional `m4c-chart --suite=rename` **3 PASS, 0 FAIL, 1 NOT VERIFIED** visual `VR-QA12` (bukan blocker M3; Run ID `2026-12-28T11-16-03-293Z`). M3 tidak mengubah production source. M4 dan M5 belum dimulai; tidak ada tag `phase-6b-complete`. Detail: `PHASE6B_M3_REPORT.md`.
>
> **Pembaruan Phase 6B M4 (28 Desember 2026):** Functional Integrity & Regression selesai. Host web: web **69/69**, boundary **152 file** 0 siklus, SVG guard **102 file** 0 pelanggaran, `npx tsc -b` exit 0, `npm run build` exit 0, Auth Emulator **15/15**. Host mobile: `npx tsc --noEmit` exit 0, unit **203/203** (15 file), Expo Doctor **20/20**, `expo install --check` ok, `test:charts` PASS, node smoke harness **14/14**, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.952 bytes), logo SHA-256 identik baseline. E2E MuMuPlayer final pada `gitHead 74ab76d` (`dirty=false`): auth core **22 PASS**, auth branding **16 PASS**, regression **13 PASS**, smoke **10 PASS + 3 NV visual**, m4c-chart fixture **24 PASS + 3 NV visual**, m4-crossmonth **20 PASS** = **105 PASS, 0 FAIL, 6 NV visual, 0 runtime error**. Edit transaksi lintas bulan (`REP-06`/`QA-13-CROSSMONTH`) terverifikasi E2E dan menjadi `IMPLEMENTED`. M5 belum dimulai; tidak ada tag `phase-6b-complete`. Detail: `PHASE6B_M4_REPORT.md`.
>
> **Pembaruan Phase 6B M5 (28 Desember 2026):** Backend Readiness & Phase 7A Handoff selesai secara dokumentasi. File baru: `PHASE7A_BACKEND_SPEC.md` (spesifikasi integrasi SQLite `StorageRepository` dan Firebase Authentication native), `PHASE7B_SYNC_SPEC.md` (spesifikasi ekstensi `SyncOperation`/`SyncTransport`, `DeviceState`, OQ-12, catatan Firestore Security Rules), dan `PHASE6B_M5_REPORT.md`. Tidak ada perubahan kode produksi, dependency, skema SQLite nyata, atau Firebase native. Verifikasi host: web **69/69 PASS**, boundary **152 file** 0 siklus, SVG guard **102 file** 0 pelanggaran, `npx tsc -b` exit 0, `cd mobile && npx tsc --noEmit` exit 0. E2E perangkat **TIDAK DIJALANKAN** karena M5 tidak mengubah production source; bukti E2E terakhir tetap M4 pada `74ab76d` (105 PASS, 0 FAIL, 6 NV visual, 0 runtime error). Keputusan OQ-01, OQ-04, OQ-06, OQ-07, OQ-12, OQ-13, OQ-14 tetap BELUM DIPUTUSKAN. Status Phase 6B: M1-M5 selesai secara dokumentasi, menunggu review/approval pemilik; tidak ada tag `phase-6b-complete`. Detail: `PHASE6B_M5_REPORT.md`.
>
> **Pembaruan Phase 7A (29 Desember 2026):** SQLite Persistence & Firebase Authentication diimplementasikan dan diverifikasi di branch `phase-7a/sqlite-firebase-auth` (kode HEAD `e9ed145e4a8b59e7d93065fa72b086c0e869dbfe`). Deliverable: SQLite `StorageRepository` native, `DevicePreferencesRepository` SQLite, Firebase Auth native adapter (Firebase JS SDK + AsyncStorage), perbaikan F-7A-01..F-7A-04, wiring default development SQLite dengan saklar `EXPO_PUBLIC_STORAGE_MODE=memory` untuk E2E lama/fault injection. Host web: **74/74 PASS**, boundary **165 file** 0 siklus, SVG guard **114 file** 0 pelanggaran, `npx tsc -b` exit 0, `npm run build` exit 0, Auth Emulator **15/15**. Host mobile: `npx tsc --noEmit` exit 0, unit **300/300 PASS** (24 file), Expo Doctor **20/20**, `expo install --check` ok, `test:charts` PASS, node smoke harness **14/14**, Android export exit 0 (`entry-effef857e9a7db8716ac99c9a6d6ccb9.hbc`, 3.715.129 byte). E2E MuMuPlayer final pada `e9ed145` (`dirty=false`): 18 run, **339 PASS, 0 FAIL, 6 NV visual, 0 runtime error**; flow baru `phase7a-persistence` 17 PASS, `phase7a-corrupt` 11 PASS, `phase7a-benchmark` 10 PASS, `phase7a-firebase-auth` 10 PASS. Benchmark NFR-06 MuMuPlayer: save median **4.536 ms**, p95 **6.674 ms**; load median **15.656 ms**, p95 **27.556 ms**; DB **344.064 byte**; perangkat fisik TIDAK DIUKUR. OQ-01/04/06/07/12/13/14 tetap BELUM DIPUTUSKAN. Tidak ada tag `phase-6b-complete`. Detail: `PHASE7A_REPORT.md`.
>
> **Pembaruan Phase 7B (29 Desember 2026):** Firestore Synchronization & Security Rules diimplementasikan dan diverifikasi di branch `phase-7b/firestore-sync` (kode HEAD `fe9e210c8c4e48df468ef5857bc0ec952958080a`). Deliverable: ekstensi `SyncOperation`/`SyncState`/`SyncTransport`, `DeviceState` + cursor SQLite schema v2, sync engine murni `src/application/syncEngine.ts`, adapter Firestore `mobile/src/platform/firestoreSyncTransport.ts`, `firestore.rules` + `firebase.json`, UI `/sync` (status, daftar konflik, resolusi manual, retry failed), fake sync transport dev-only (`EXPO_PUBLIC_SYNC_MODE=fake`). Host web: **74/74 PASS**, boundary **174 file** 0 siklus, SVG guard **121 file** 0 pelanggaran, `npx tsc -b` exit 0, `npm run build` exit 0, Auth Emulator **15/15**, Firestore Emulator rules **12/12 PASS**. Host mobile: `npx tsc --noEmit` exit 0, unit **362/362 PASS** (30 file), Expo Doctor **20/20**, `expo install --check` ok, `test:charts` PASS, node smoke harness **14/14**, Android export exit 0 (`entry-d94bcead964ea5d77333290539f1c8fa.hbc`, 5.240.323 byte). E2E MuMuPlayer final pada `fe9e210` (`dirty=false`): 19 run lulus, **364 PASS, 0 FAIL, 6 NV visual, 0 runtime error**; flow baru `sync-two-device` **25 PASS** (Run ID `2026-12-29T07-49-49-464Z`). Run antara `phase7a-persistence` `2026-12-29T07-19-16-161Z` gagal karena `spawnSync adb ETIMEDOUT` + Expo CLI disconnect (1 runtime error), diulang lulus 17/17. Benchmark NFR-06 final pada `fe9e210`: save median **3.843 ms**, p95 **17.078 ms**; load median **14.427 ms**, p95 **19.869 ms**; DB **352.256 byte**; perangkat fisik TIDAK DIUKUR. OQ-12 BELUM DIPUTUSKAN — implementasi memakai default aman non-destruktif. Tidak ada tag baru. Detail: `PHASE7B_REPORT.md`.
>
> **Pembaruan Phase 7C (29 Desember 2026):** Android notifications (S-25 Pengingat) diimplementasikan dan diverifikasi di branch `phase-7c/android-notifications` (kode HEAD `4f7868c9bc1a8973fdcd38aec631fa2a8daccff2`). Deliverable: port `NotificationScheduler` (`src/application/ports.ts`) + logika murni `src/core/reminderPlan.ts` (`nextClassOccurrences`, `buildReminderPlan`, `diffReminderPlan`, `logicalReminderKey`, `resolveReminderTarget`, `reminderPlanFingerprint`), adapter `expo-notifications 58.1.12` (`mobile/src/platform/notificationScheduler.ts`), koordinator `mobile/src/features/notifications/reminderCoordinator.ts` (serial, idempoten, guard sesi/generation, status di `device_state`), layar `/reminders` + kartu Pengingat di `/settings`, wiring `NativeStoreProvider`/`_layout.tsx`, dan plugin `expo-notifications` di `mobile/app.json`. Host final: web **74/74 PASS**, boundary **179 file (54 src + 125 mobile/src) 0 siklus**, SVG guard **125 file 0 pelanggaran**, `npx tsc -b` exit 0, `npm run build` exit 0, Auth Emulator **15/15 PASS**, Firestore Emulator rules **12/12 PASS**; mobile `npx tsc --noEmit` exit 0, unit **398/398 PASS** (33 file), Expo Doctor **20/20**, `expo install --check` ok, Android export exit 0 (`entry-851332dbf0909d8ca62e008f574b9ea2.hbc`, 5.391.009 byte). E2E MuMuPlayer: flow baru `reminders-notifications` Run ID `2026-12-29T14-41-11-839Z` pada `4f7868c` (`dirty=false`): **10 PASS, 1 FAIL, 2 NOT VERIFIED**, 0 error runtime JS, notifikasi lokal tugas/kelas terbukti muncul di `dumpsys notification` (latensi 2197 ms / 1890 ms / 2110 ms), mode pesawat dan force-stop/restart terjadwal ulang; R-04/R-06b tap notifikasi **NOT VERIFIED** karena Expo Go 58.0.7 crash internal (`LauncherActivity` Room main thread), R-09b FAIL karena 2 FATAL EXCEPTION dari Expo Go tersebut. Regresi 19 suite lama: **364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error**. `m3-cross-feature` pada `4f7868c` sempat 4 FAIL karena bug ketergantungan tanggal pada flow lama; flow diperbaiki test-only di `73cfdcf` (production source identik) dan diulang **70 PASS, 0 FAIL** (Run ID `2026-12-29T18-54-30-257Z`). OQ-10/OQ-11 tetap BELUM DIPUTUSKAN. Tidak ada tag baru. Detail: `PHASE7C_REPORT.md`.

> **Pembaruan Phase 8 (30 Desember 2026):** Android QA & APK Release selesai di branch `phase-8/android-qa-apk-release` (kode HEAD `80e9fefa27bb7c1109b13d48759f65b52d20d779`). Prebuild native (`npx expo prebuild --platform android`), aset branding final (icon/adaptive/monochrome/splash/favicon/notification icon dari `logo-mark.png`), konfigurasi `expo-splash-screen` light/dark, plugin `expo-notifications` (icon, color `#2563EB`, defaultChannel `reminders`), `versionCode` 1, `SCHEDULE_EXACT_ALARM`, dan `mobile/android/` di-commit. Dua bug ditemukan dan diperbaiki: (1) `ScreenContainer` merender `DevModeBanner` (memanggil `useNativeStore`) di luar `NativeStoreProvider`, membuat APK release crash saat cold start di `ProductionGuard`; sekarang `DevModeBanner` hanya dirender saat `storeStatus` true. (2) `setNotificationChannelAsync(..., { sound: 'default' })` memicu error "Custom sound 'default' not found"; sekarang `sound` tidak dikirim sehingga channel memakai suara default sistem. APK release bertanda tangan v2: `com.manxtask.dev`, versionCode 1, versionName 0.1.0, compileSdk 37, targetSdk 36, minSdk 24, 103.874.007 byte, SHA-256 `6ed955883a477b769f1c41d8d8f39a72c5b948d128b41c26c1c65063bff5ed82`; terpasang dan menampilkan `ProductionGuard` ("Mode pengembangan tidak tersedia") tanpa crash. E2E APK debug standalone (bukan Expo Go): `reminders-notifications` Run ID `2026-12-30T03-02-42-031Z` pada `80e9fef` (`dirty=false`): **18 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error, termasuk channel `reminders`, R-04, R-06b, R-09b, R-07 (mode pesawat), tap foreground (R-12), tap cold start (R-11), logout membatalkan alarm (R-13), ganti akun tidak mewarisi pengingat (R-14). Regresi 19 suite APK: **364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error**. Host check final: web 74/74, boundary 179 file, SVG 125 file, `tsc -b` 0, build 0, Auth Emulator 15/15, Firestore rules 12/12, mobile tsc 0, unit 398/398 (33 file), Expo Doctor 19/19 (1 check non-CNG dinonaktifkan resmi lewat package.json), expo check ok, charts PASS, export android 0, lintRelease 0 (0 error, 53 warning), assembleRelease 0. TalkBack TIDAK VERIFIED (tidak ada paket TalkBack/TTS di emulator); perangkat fisik TIDAK ADA PERANGKAT FISIK TERHUBUNG. Tidak ada tag baru. Detail: `PHASE8_REPORT.md`.
> **Pembaruan Phase 9 (30 Desember 2026):** Aktivasi runtime produksi dan pengerasan rilis (release candidate) selesai di branch `phase-9/production-runtime-rc` (kode runtime `8bcbd53`, script check `b4bee84`). `planNativeRuntime(env, { dev: __DEV__ })` kini menentukan runtime; build release tanpa env Firebase fail-closed di layar "Konfigurasi produksi tidak valid" (14 PASS, 0 FAIL di emulator; deep link `/settings` tetap config error), sedangkan build release dengan Firebase dummy non-demo membuka layar login produksi (11 PASS, 0 FAIL; login jaringan Firebase production NOT VERIFIED). `resolveAuthConfig` menolak `preview` di produksi; storage produksi selalu SQLite persistent; sync produksi hanya `firebase` atau `none`. Bundle release tidak lagi memuat `dev-password`, `dev@manxtask.local`, `Fake server development`, `corruptStorageForDevelopment`, `dev-user-1`, `Pengguna Development`, atau notice auth development (0 kemunculan) berkat stub resolver Metro untuk `memoryAuth`, `memoryStorageRepository`, dan `nativeFakeSync`. E2E APK pada `8bcbd53` (`dirty=false`): `reminders-notifications` 18/18 PASS (mode pesawat aktif, Run ID `2026-12-30T09-41-51-163Z`), `regression` 13 PASS (memory), `smoke` 10 PASS + 3 NV visual, `phase7a-persistence` 17, `phase7a-corrupt` 11, `phase7a-benchmark` 10, `sync-two-device` 25, `phase7a-firebase-auth` 10; total 8 run 114 PASS, 0 FAIL, 3 NV, 0 runtime error. Host check final: web 74/74, boundary 186 file 0 siklus, SVG 132 file 0 pelanggaran, Auth Emulator 15/15, Firestore 12/12 (JRE 25), mobile unit 409/409 (34 file), Expo Doctor 19/19 (check non-CNG dinonaktifkan resmi + script sync 30 PASS), lintRelease 0 error 52 warning, assembleRelease exit 0; APK final 103.856.559 byte SHA-256 `890f5dc32ecb100d4f530bb9b8635909329018c1658f47c63f92a424144de5b1`. Tetap NOT VERIFIED: login Firebase production, dialog izin Android 13+, perangkat fisik, TalkBack. Detail: `PHASE9_REPORT.md`.

Tanggal: 23 Desember 2026 (termasuk sesi finalisasi Phase 4)
Proyek: `D:\ManxTask`
Acuan: `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `prompt_hermes_tahap_berikutnya.md`, `README.md`

Keputusan akhir ada di bagian 13. Ringkasan: **GO untuk Phase 5: Architecture Preparation**, dengan daftar NOT TESTED yang tetap terbawa (bagian 7).

## 1. Ringkasan pekerjaan Phase 4

Phase 4 melanjutkan prototipe web React/Vite dari titik verifikasi yang terputus sebelumnya. Pekerjaan selesai:

- Konfigurasi pengembangan Firebase Authentication: `.env.example`, `firebase.json`, `.firebaserc`, script `emulator:auth`, `test:auth`, `test:auth:emulator`, dan dokumentasi `README.md`.
- Firebase Auth Emulator dijalankan dan diuji: 15 tes integrasi lulus, ditambah alur browser (daftar, login benar, password salah, email tidak terdaftar, email duplikat, validasi, tampil/sembunyikan kata sandi, logout, pemulihan sesi setelah reload, pergantian akun, kegagalan koneksi).
- Guard autentikasi produksi: build produksi tidak pernah memakai Auth Emulator dan tidak pernah beralih diam-diam ke mode pratinjau tanpa verifikasi kata sandi. Konfigurasi tidak valid (parsial, project `demo-*`, `VITE_AUTH_EMULATOR=1`, `VITE_AUTH_MODE` tidak dikenal) menghasilkan configuration error yang terlihat di layar masuk. Mode demo hanya lewat `VITE_AUTH_MODE=preview` (atau pengembangan tanpa config sama sekali) dan berlabel jelas.
- Unit test diperluas dari 9 menjadi 37 tes (9 core + 28 Phase 4) yang mencakup isolasi akun A/B, integritas/persistensi, regresi keuangan, data contoh, arsip, adapter pratinjau/memory, dan idempotensi simpan ulang.
- Browser QA: 240 pemeriksaan status UI (30 rute x 4 viewport x 2 tema), 0 horizontal overflow, 0 error konsol; pengujian keyboard Tab/Shift+Tab, focus trap, Escape, fokus kembali ke pemicu, snackbar, skip link, ARIA, kontras, dan axe-core.
- axe-core 4.14.1 (tag WCAG 2.0/2.1/2.2 A+AA): 0 violation pada 60 pemeriksaan rute+tema, 3 overlay, 4 layar auth, dan 6 build guard. Audit best-practice 30 rute: 0 violation.
- Bug nyata ditemukan dan diperbaiki (bagian 4), termasuk dua bug kritis yang baru ditemukan pada sesi finalisasi: skip link yang merusak rute, dan duplikasi transfer setelah "Coba lagi" lalu mengirim ulang formulir.
- Dokumentasi diperbarui: `README.md`, `QA_REPORT.md`, `PHASE4_CHECKPOINT.md`, `PRD_Aplikasi_Pelajar_MVP_v0.1.md` bagian 6.14, `design.md` bagian 17.1.
- Environment pengujian dibersihkan: semua dev server/preview/emulator dihentikan, artefak sementara dihapus (bagian 10).

Kepatuhan batas tahap: tidak ada migrasi React Native/Expo, tidak ada implementasi sinkronisasi Firestore, tidak ada deployment, tidak ada redesign UI, tidak ada fitur baru di luar PRD.

## 2. Daftar file yang berubah

File baru:

| File | Isi |
| --- | --- |
| `.env.example` | Placeholder konfigurasi Firebase web project demo `demo-manxtask`, `VITE_AUTH_EMULATOR=1`, dokumentasi `VITE_AUTH_MODE` |
| `firebase.json` | Auth Emulator `127.0.0.1:9099`, UI `127.0.0.1:4000`, `singleProjectMode` |
| `.firebaserc` | Project default `demo-manxtask` |
| `README.md` | Deskripsi, stack saat ini/target, prasyarat, instalasi, dev server, konfigurasi environment, Auth Emulator, test, production build, perbedaan mode pratinjau/Firebase, batasan |
| `QA_REPORT.md` | Laporan ini |
| `PHASE4_CHECKPOINT.md` | Checkpoint eksekusi Phase 4 |
| `tests/phase4.test.ts` | 28 tes regresi Phase 4 |
| `tests/auth.emulator.test.ts` | 15 tes integrasi Firebase Auth Emulator + guard konfigurasi |
| `src/lib/upsert.ts` | Helper `upsertById` untuk ID draf tetap (mencegah duplikat setelah retry) |

File yang diubah:

| File | Perubahan |
| --- | --- |
| `.gitignore` | Mengabaikan `node_modules`, `dist`, `*.tsbuildinfo`, `tests/.core.test.mjs`, `tests/.phase4.test.mjs`, `tests/.auth.emulator.test.mjs`, `.env`, `.env.local`, `.env.*.local`, `.firebase/`, log debug Firebase, `manxtask-*.json`, `.scratch/`, `skills/` |
| `package.json` | Script `emulator:auth`, `test:auth`, `test:auth:emulator`; `npm test` menjalankan core + phase4 |
| `src/lib/auth/index.ts` | Mode auth eksplisit (`VITE_AUTH_MODE`), configuration error untuk produksi/konfigurasi tidak valid, mode demo terlabel |
| `src/lib/auth/firebase.ts` | Menunda emit sesi sampai `updateProfile` selesai saat registrasi |
| `src/lib/finance.ts` | `walletBalances` memfilter `ownerUid`; tambah `activeCategories` |
| `src/lib/study.ts` | Tambah `activeSubjects`; hapus helper tak terpakai |
| `src/lib/commit.ts` | `guardOwnership` menjaga `walletSetupsByOwner`; `diffOperations` mencatat operasi `walletSetup` |
| `src/lib/migrate.ts` | Mempertahankan `transfers` v1; `walletSetupsByOwner` yang bukan objek ditolak sebagai rusak |
| `src/lib/demo.ts` | `added` dihitung nyata (13); tambah `withWalletSetup` yang mempertahankan metadata contoh |
| `src/lib/storage.ts`, `src/lib/access.ts`, `src/lib/format.ts` | Hapus helper tak terpakai |
| `src/store/store.tsx` | Menahan semua penulisan selama data lama belum terbaca (`blockedRef`); expose `authConfigError` |
| `src/components/ui.tsx` | `useEscapeAndFocus` memakai ref untuk `onClose`, dependency hanya `[open]` |
| `src/components/SyncBanner.tsx` | Memakai `pendingCount` |
| `src/App.tsx` | Skip link memindahkan fokus ke `#main` tanpa mengubah hash router; judul dokumen unik semua rute |
| `src/screens/AuthScreen.tsx` | Memakai `PasswordInput`; panel configuration error |
| `src/screens/MoneyScreens.tsx` | Label Contoh, `activeCategories`, `withWalletSetup`, perbaikan hapus/arsip kategori, hapus warna on-hero salah tempat, ID draf + `upsertById` untuk transaksi, kategori, transfer |
| `src/screens/ProfileScreens.tsx` | Label Contoh/Arsip di daftar pelajaran; `pendingCount`; ID draf + `upsertById` untuk pelajaran |
| `src/screens/ScheduleScreens.tsx` | Pilihan pelajaran aktif; ID draf + `upsertById` untuk jadwal |
| `src/screens/TaskFormScreen.tsx` | Pilihan pelajaran aktif; ID draf + `upsertById` untuk tugas |
| `src/screens/TasksScreen.tsx` | Filter pelajaran aktif |
| `src/screens/TaskDetailScreen.tsx` | Perbaikan warna header datar; label Contoh; hapus warna on-hero salah tempat |
| `src/screens/HomeScreen.tsx` | Hapus `initials`/`weekdayShort` tak terpakai |
| `src/vite-env.d.ts` | Deklarasi `VITE_AUTH_MODE` |
| `dist/*` | Build ulang produksi (`npm run build`) |
| `PRD_Aplikasi_Pelajar_MVP_v0.1.md` | Bagian 6.14 diperbarui |
| `design.md` | Bagian 17.1 diperbarui |

Catatan: `D:\ManxTask` bukan repository git (`git status` menghasilkan `fatal: not a git repository`), sehingga tidak ada `git diff`. Rincian kesiapan git ada di bagian 9.

## 3. Status enam temuan awal

| # | Temuan 16 Desember 2026 | Status | Bukti |
| --- | --- | --- | --- |
| 1 | AuthScreen mencari akun berdasarkan email tanpa memverifikasi kata sandi | **VERIFIED** untuk web/emulator | `tests/auth.emulator.test.ts` 15/15 lulus; alur browser emulator lulus; guard produksi diuji pada 6 build; mode pratinjau berlabel tidak memeriksa kata sandi. Firebase produksi dan Google Sign-In: **NOT TESTED** (di luar tahap, tanpa kredensial). |
| 2 | `walletBalances` dan daftar belum membatasi `ownerUid`; `walletSetup` global | **VERIFIED** | Unit: isolasi A/B semua koleksi/saldo awal/antrean/detail; saldo/anggaran/laporan per akun; commit menolak perubahan akun lain termasuk saldo awal. Browser: akun B tidak melihat data A (pratinjau dan emulator). |
| 3 | Transfer, saldo awal, checkbox Beranda belum konsisten mencatat `recordOperation` | **VERIFIED** | Unit: satu operasi per mutasi untuk 7 koleksi + `walletSetup`; data contoh = 14 operasi pending. Browser: data contoh 14 pending; saldo awal + transfer = 2 operasi (`walletSetup:create`, `transfer:create`). |
| 4 | `Store.update` mengubah state sebelum persist; pemanggil mengabaikan `failed` | **VERIFIED** | Unit: kegagalan/kuota mempertahankan state committed + kandidat. Browser: `QuotaExceededError` menampilkan "Belum tersimpan..." + "Coba lagi", state/localStorage tetap, retry berhasil, formulir utuh. |
| 5 | SyncScreen bisa menandai selesai tanpa server | **VERIFIED** | Source: tidak ada penulisan `state: 'synced'` di luar normalisasi migrasi. Browser `/sync`: "Tersimpan lokal", "Cloud belum terhubung pada versi ini", tanpa tombol penanda tersinkron. |
| 6 | `demoState` menimpa saldo awal; penanda Contoh belum merata | **VERIFIED** | Unit: seed hanya akun kosong, ID stabil, 14 operasi pending, hapus hanya batch contoh sendiri, metadata contoh bertahan saat saldo awal disimpan. Browser: label Contoh di semua layar terkait; hapus contoh mempertahankan tugas pribadi. |

## 4. Bug tambahan yang ditemukan dan diperbaiki

Semua bug ditemukan lewat review kode, unit test, atau browser test pada sesi ini. Masing-masing memiliki bukti di bagian 6.

1. **Efek sesi menimpa data mentah yang rusak** (`src/store/store.tsx:124`): saat `manxtask.v2` berisi `{rusak` dan sesi pratinjau masih ada, efek pembuatan profil akun memanggil `replaceRaw`/`saveState` sehingga data mentah tertimpa sebelum pengguna sempat mengunduh cadangan. Sekarang semua penulisan ditahan selama `blockedRef.current` true. Bukti browser: `localStorage.getItem('manxtask.v2')` tetap `{rusak`, panel "Data lama belum bisa dipakai" tampil, dan sumber baru ditimpa setelah pengguna menekan "Mulai dari data kosong" (cadangan `manxtask.v2.backup` = `{rusak`).
2. **`walletBalances` menghitung transaksi/transfer semua akun** (`src/lib/finance.ts:26-45`): sekarang melewati baris yang `ownerUid`-nya bukan uid aktif dan mengembalikan saldo awal saja bila `uid` null. Bukti: tes `saldo, anggaran, dan laporan hanya memakai data milik akun aktif` (sebelum perbaikan menghitung transaksi B).
3. **`guardOwnership` tidak menjaga `walletSetupsByOwner`** (`src/lib/commit.ts:71-80`): sekarang menolak ubah/hapus saldo awal akun lain ("Perubahan saldo awal akun lain ditolak"/"Penghapusan saldo awal akun lain ditolak").
4. **Perubahan saldo awal tidak masuk antrean pending** (`src/lib/commit.ts:123-130`): `diffOperations` sekarang mencatat `walletSetup` create/update/delete.
5. **Migrasi v1 membuang `transfers`** (`src/lib/migrate.ts:133`): transfer kini dipertahankan untuk kedua versi.
6. **`walletSetupsByOwner` bukan objek diterima diam-diam** (`src/lib/migrate.ts:197-199`): sekarang menghasilkan state rusak, sehingga data sumber tidak ditimpa.
7. **Saldo awal akun contoh kehilangan identitas batch** (`src/lib/demo.ts:176`): `withWalletSetup` mempertahankan `isDemo`/`demoBatchId`; "Hapus data contoh" tidak menyisakan saldo contoh.
8. **`seedDemo` melaporkan `added: 12`** padahal 13 baris bisnis (`src/lib/demo.ts:139`): dihitung dari selisih nyata.
9. **Label Contoh belum merata**: ditambahkan di transaksi terbaru, semua transaksi, detail transaksi, kategori, anggaran, pelajaran, detail tugas, saldo awal, dan dompet.
10. **Fokus melompat ke elemen pertama setiap parent render** (`src/components/ui.tsx:150`): `useEscapeAndFocus` memakai `onCloseRef`, dependency hanya `[open]`. Bukti browser: klik chip "Belum selesai" di sheet filter mempertahankan fokus pada chip tersebut; sebelumnya kembali ke "Tutup".
11. **Header Detail tugas putih di atas putih pada tema terang** (`src/screens/TaskDetailScreen.tsx`): `text-on-hero`/`text-on-hero-muted` diganti `text-text`/`text-text-secondary`; warna terhitung menjadi `rgb(15, 23, 42)` di atas `rgb(255, 255, 255)`. `text-on-hero`/`hover:bg-hero-control` yang salah tempat dihapus dari tombol ikon.
12. **`document.title` beberapa rute menjadi "ManxTask • ManxTask"** (`src/App.tsx:58`): sekarang semua rute memiliki judul unik; fallback "Beranda • ManxTask".
13. **Kategori/pelajaran arsip masih muncul di pilihan baru**: `activeCategories`/`activeSubjects` memfilter `archivedAt`; riwayat tetap menampilkan nama arsip.
14. **Tombol "Hapus" kategori yang belum dipakai hanya mengarsipkan** (`src/screens/MoneyScreens.tsx`): sekarang arsip jika masih dirujuk transaksi, hapus (`deletedAt`) jika tidak; label/aria mengikuti aksi.
15. **`PasswordInput` tidak dipakai di AuthScreen**: sekarang dipakai (tampil/sembunyikan kata sandi, AUTH-02).
16. **Registrasi Firebase Auth mengirim sesi antara sebelum `updateProfile` selesai** (`src/lib/auth/firebase.ts:70-73,112`): listener ditunda sampai profil final; tes emulator memastikan listener hanya menerima `displayName: "Akun A"`.
17. **Skip link merusak rute** (`src/App.tsx`): `href="#main"` mengubah hash router menjadi `#main`, sehingga dari `#/tasks` aplikasi berpindah ke Beranda dan fokus tetap di `body`. Sekarang klik skip link memanggil `preventDefault`, fokus ke `#main` (`tabIndex={-1}`), tanpa mengubah hash. Bukti browser: hash tetap `#/tasks`, `document.activeElement.id === 'main'`, Tab berikutnya ke tombol "Profil dan pengaturan".
18. **Duplikasi setelah "Coba lagi" lalu simpan ulang** (`src/lib/upsert.ts` + formulir): setelah retry menyimpan transfer yang gagal, mengirim ulang formulir membuat transfer ganda. Formulir sekarang memakai ID draf tetap dan `upsertById`. Bukti browser sebelum perbaikan: transfers 1 -> 2 setelah retry -> 3 setelah simpan ulang. Sesudah perbaikan (QA3): 0 -> 1 setelah retry -> tetap 1 setelah simpan ulang, total operasi `walletSetup:create`, `transfer:create`, `transfer:update`.
19. **Build produksi dengan `VITE_AUTH_EMULATOR=1` atau config rusak jatuh ke mode pratinjau tanpa kata sandi** (`src/lib/auth/index.ts`): sekarang configuration error, tidak ada login tanpa verifikasi. Bukti: 6 build produksi (bagian 6.3.3).

Dead code dibersihkan: `formatRupiahShort`, `weekdayShort`, `initials` (HomeScreen), `demoBatchOf`, `hasLegacyBackup`, `legacyBackupText`, `clearState`, `classesOfSubject`, `tasksOfSubject`; `pendingCount` dipakai di SyncBanner dan ProfileScreens.

## 5. Test matrix

| Area | Jenis | Perkakas | Status |
| --- | --- | --- | --- |
| Logika inti: saldo, transfer, validasi nominal, migrasi, scope, commit, data contoh, jadwal | Unit | `npm test` (`tests/core.test.ts`, 9 tes) | VERIFIED |
| Isolasi akun A/B, persistensi, keuangan, data contoh, arsip, auth pratinjau/memory, `upsertById` | Unit | `npm test` (`tests/phase4.test.ts`, 28 tes) | VERIFIED |
| Firebase Auth: config/mode, guard produksi, signup, duplikat, login, logout, validasi, reset, ganti akun, gagal koneksi | Integrasi | `npm run test:auth` + Auth Emulator (15 tes) | VERIFIED |
| Firebase Auth lewat UI | Browser | Chrome/CDP + Auth Emulator | VERIFIED |
| Pratinjau lokal: akun, sesi, isolasi, data contoh, hapus contoh | Browser | Chrome/CDP | VERIFIED |
| Kegagalan penyimpanan: QuotaExceededError, error generik, retry, form utuh, tanpa snackbar sukses | Unit + browser | `npm test` + injeksi `Storage.prototype.setItem` | VERIFIED |
| Data rusak, legacy v1, backup, migrasi berulang | Unit + browser | `npm test` + browser | VERIFIED |
| Rute & viewport: overflow, error konsol, tema | Browser | 30 rute x 4 viewport x 2 tema = 240 | VERIFIED |
| Keyboard Tab/Shift+Tab, urutan fokus, focus trap, Escape, fokus kembali, skip link | Browser | Chrome/CDP Input | VERIFIED |
| Kontras WCAG AA light/dark | Browser | Checker WCAG AA kustom (60 rute+tema, 8 overlay, 4 auth, 2 notice) | VERIFIED |
| Audit aksesibilitas otomatis | Browser | axe-core 4.14.1 tag WCAG 2.0/2.1/2.2 A+AA (60 rute+tema, 3 overlay, 4 auth, 6 guard) + best-practice 30 rute | VERIFIED (violations 0; 2 incomplete color-contrast manual dicek) |
| Guard autentikasi produksi | Unit + browser | 6 build produksi berbeda | VERIFIED |
| TalkBack / perangkat Android fisik | Manual | belum tersedia | NOT TESTED |
| Firebase produksi (proyek cloud, Google Sign-In, verifikasi email) | Integrasi | tidak diizinkan/disediakan | NOT TESTED |
| Firestore Security Rules | Backend | belum ada backend | NOT TESTED |
| Pengingat/notifikasi (REM-01..REM-08) | Fungsional | belum diimplementasikan | NOT TESTED / belum ada fitur |
| Lint | Statis | tidak ada script `lint` | NOT CONFIGURED |

## 6. Hasil pengujian aktual

### 6.1 Unit test (`npm test`)

```text
> manxtask@0.1.0 test
> rolldown tests/core.test.ts --format esm --platform node -o tests/.core.test.mjs && rolldown tests/phase4.test.ts --format esm --platform node -o tests/.phase4.test.mjs && node --test tests/.core.test.mjs tests/.phase4.test.mjs

ℹ tests 37
ℹ suites 0
ℹ pass 37
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 341.4091
```

Exit code: 0.

Rincian `tests/core.test.ts` (9, sudah ada):
1. saldo dari transaksi valid, anggaran terlampaui tetap tercatat
2. transfer antar-dompet memindahkan saldo, total tidak berubah
3. nominal minus atau berformat ditolak apa adanya, bukan dipotong
4. migrasi v1 ke v2 memasang saldo ke pemilik tunggal dan idempoten
5. migrasi tanpa pemilik tunggal menyimpan saldo sebagai residue
6. scopeState menyembunyikan data akun lain di satu batas
7. commit menolak perubahan akun lain dan mempertahankan kandidat saat gagal tulis
8. data contoh stabil, menolak akun berisi, dan hanya menghapus milik sendiri
9. tabrakan jadwal terdeteksi, kelas berikutnya mengikuti hari dan jam

Rincian `tests/phase4.test.ts` (28, baru):

Isolasi akun/keamanan (5):
1. isolasi akun A/B: semua koleksi, saldo awal, antrean, dan detail terbatas per UID
2. saldo, anggaran, dan laporan hanya memakai data milik akun aktif
3. commit menolak perubahan ini, berubah, hapus, atau rujukan data akun lain
4. ganti akun dengan perubahan pending: antrean A tetap milik A dan tidak diproses sebagai B
5. mutasi transfer, saldo awal, anggaran, kategori, pelajaran, jadwal, dan tugas tercatat satu operasi masing-masing

Integritas data/persistensi (6):
6. penyimpanan kosong memuat state kosong; simpan lalu muat ulang mengembalikan data yang sama
7. data v1 dimigrasi, tetap punya backup, idempoten, dan mempertahankan transfer
8. JSON rusak dan data tidak lengkap tidak ditimpa diam-diam
9. kegagalan penyimpanan (termasuk kuota habis) tidak mengubah state committed dan tidak menimpa data lama
10. data lama dengan kepemilikan ambigu disimpan sebagai residue dan tidak dibagikan ke akun mana pun
11. data rusak dipindahkan ke cadangan terpisah sebelum mulai kosong

Regresi keuangan (7):
12. pemasukan, pengeluaran, saldo awal dua dompet, dan transfer dua arah
13. transfer tidak dihitung sebagai pemasukan, pengeluaran, atau pemakaian anggaran
14. saldo awal tidak dihitung sebagai pendapatan atau anggaran
15. transfer melebihi saldo, dompet sama, nol, negatif, desimal, dan di luar batas ditolak
16. edit dan hapus transaksi memperbarui saldo, anggaran, dan laporan
17. anggaran terlampaui tetap mencatat transaksi dan persentase dibatasi 100
18. kegagalan penulisan tidak mengubah saldo yang ditampilkan

Data contoh (4):
19. data contoh: akun kosong berhasil, akun berisi ditolak, muat ulang tidak menduplikasi
20. hapus data contoh hanya menghapus batch contoh milik akun ini, bukan data pribadi atau akun lain
21. saldo awal yang disimpan pada akun contoh tetap membawa identitas batch contoh
22. muat data contoh tercatat sebagai operasi pending termasuk saldo awal

Idempotensi simpan ulang (2):
23. upsertById memperbarui baris ber-ID tetap tanpa menggandakan saat disimpan berulang
24. simpan ulang transfer dengan draft ID yang sama setelah retry tidak membuat duplikat

Kategori/pelajaran/arsip/adapter/auth (4):
25. kategori dan pelajaran yang diarsipkan tidak muncul sebagai pilihan baru, tetapi tetap terbaca di riwayat
26. mode pratinjau lokal tidak memeriksa kata sandi, tidak bisa daftar/login email, dan sesi hanya di perangkat
27. adapter auth memory menolak password salah, email duplikat, dan menerima pemulihan sesi
28. backupText memuat data committed atau state aktif yang dapat diunduh

Catatan sejarah kegagalan: pada run pertama `tests/phase4.test.ts` (26 tes saat itu), 10 tes gagal: 9 menunjukkan bug implementasi (sekarang nomor 2, 3, 5, 7, 8, 19, 21, 22, 25 di atas) dan 1 adalah ekspektasi tes yang keliru tentang nilai balik `createPreviewAuth().init()` (sudah dikoreksi). Setelah perbaikan, 37/37 lulus.

### 6.2 TypeScript, build, audit, lint

```text
npx tsc -b
tsc exit: 0

npm run build
vite v8.4.4 building client environment for production...
✓ 59 modules transformed.
dist/index.html                      0.46 kB │ gzip:   0.29 kB
dist/assets/index-CbFDARYz.css      37.98 kB │ gzip:   8.04 kB
dist/assets/index.esm-QRxiprgp.js    0.14 kB │ gzip:   0.13 kB
dist/assets/index.esm-IPIx4-7L.js   29.73 kB │ gzip:   9.82 kB
dist/assets/index.esm-DCm4AfMQ.js   88.68 kB │ gzip:  26.07 kB
dist/assets/index-D8WeMcaL.js      362.33 kB │ gzip: 101.55 kB
✓ built in 856ms
build exit: 0

npm audit
found 0 vulnerabilities
audit exit: 0

npm run lint
npm error Missing script: "lint"
lint exit: 1  -> NOT CONFIGURED (tidak ada eslint/konfigurasi lint; tidak menambah tooling besar)
```

### 6.3 Auth Emulator

#### 6.3.1 Tes integrasi (`npm run test:auth`)

Lingkungan: mesin tidak punya Java/Firebase CLI global. Temurin JRE 21 dan `firebase-tools` 16.0.1 ada di folder scratch Hermes (`C:\Users\jixxn\AppData\Local\hermes\cache\scratch\manxtask-emulator`). Emulator dijalankan dengan `firebase emulators:start --only auth --project demo-manxtask`; endpoint `http://127.0.0.1:9099/` melaporkan `{"authEmulator":{"ready":true}}`.

```text
✔ rolldown v1.5.0 Finished in 103.03 ms
✔ createAuthAdapter memilih mode firebase/preview secara eksplisit di pengembangan (3.0494ms)
✔ konfigurasi Firebase parsial atau dipaksa firebase tanpa config menghasilkan configuration error (1.0227ms)
✔ build produksi menolak emulator, project demo, dan fallback tanpa verifikasi (0.6504ms)
✔ host non-localhost tidak dapat menyambung ke Auth Emulator (138.231ms)
✔ init tanpa sesi mengembalikan null dan listener terpasang (2.6353ms)
✔ registrasi akun baru berhasil dan mengisi displayName (160.9614ms)
✔ registrasi email duplikat ditolak dengan pesan yang jelas (16.1696ms)
✔ logout menghapus sesi di adapter (1.4759ms)
✔ login dengan password benar berhasil (46.5296ms)
✔ login dengan password salah ditolak (8.4482ms)
✔ login dengan email tidak terdaftar ditolak dengan pesan yang sama (9.1874ms)
✔ validasi email dan password dari SDK dipetakan ke pesan bahasa Indonesia (38.7736ms)
✔ pemulihan kata sandi menerima email terdaftar (56.875ms)
✔ pergantian akun: daftar akun B lalu masuk bergantian A dan B (29.0505ms)
✔ kegagalan koneksi autentikasi ditolak dengan pesan jaringan, bukan sukses palsu (4.044ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 720.674
```

Exit code: 0.

`npm run test:auth:emulator` (menyalakan emulator sendiri, menjalankan tes, mematikan emulator) juga dijalankan: **15 tes, 15 lulus, 0 gagal**, exit code 0 (`+ Script exited successfully (code 0)`).

#### 6.3.2 Skenario yang diminta

| Skenario | Status | Bukti |
| --- | --- | --- |
| Registrasi akun baru | VERIFIED | Tes emulator + UI (Rani, Beranda "Selamat malam, Rani"; setelah perbaikan terakhir "Rani Guard") |
| Registrasi email duplikat | VERIFIED | Tes emulator + UI ("Email ini sudah terdaftar. Masuk saja.") |
| Login password benar | VERIFIED | Tes emulator + UI |
| Login password salah | VERIFIED | Tes emulator (`auth/wrong-password`, "Email atau kata sandi salah.") + UI |
| Login email tidak terdaftar | VERIFIED | Tes emulator (`auth/user-not-found`, pesan sama) + UI |
| Validasi email dan password | VERIFIED | Unit + UI: "Email perlu diisi.", "Format email belum benar.", "Kata sandi minimal 6 karakter.", toggle "Tampilkan/Sembunyikan kata sandi" |
| Logout | VERIFIED | Tes emulator + UI (kembali ke layar masuk) |
| Pemulihan sesi setelah reload | VERIFIED | UI: reload setelah daftar/login tetap di Beranda dengan nama yang sama |
| Pergantian akun | VERIFIED | Tes emulator A/B + UI (Rani dan Budi; data terpisah) |
| Kegagalan koneksi autentikasi | VERIFIED | Tes emulator port mati (`auth/network-request-failed`) + UI fetch ke 127.0.0.1:9099 dipaksa gagal: "Jaringan bermasalah. Periksa koneksi lalu coba lagi.", isian tetap |
| Google Sign-In | NOT TESTED / belum diimplementasikan | Tombol "Masuk dengan Google" disabled, keterangan "Google belum tersedia pada build ini" |
| Firebase produksi | NOT TESTED | Tidak memakai akun produksi; tidak ada deployment cloud |

#### 6.3.3 Guard build produksi (browser, 6 build berbeda)

Setiap kasus dibangun dengan `vite build` (mode produksi) ke folder terpisah di scratch, disajikan lokal, lalu dibuka di browser. Hasil:

| Port | Env build | Hasil di layar masuk |
| --- | --- | --- |
| 5181 | config demo lengkap + `VITE_AUTH_EMULATOR=1` | Configuration error: "Firebase Auth Emulator tidak dapat dipakai pada build produksi. Hapus VITE_AUTH_EMULATOR atau set VITE_AUTH_MODE=preview untuk build demo." Tanpa input email/password. |
| 5182 | hanya `VITE_FIREBASE_API_KEY` (parsial) | Configuration error: "Konfigurasi Firebase Authentication tidak lengkap. Isi VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID (lihat .env.example)." |
| 5183 | config demo lengkap (`projectId: demo-manxtask`) tanpa emulator | Configuration error: "Project ID demo (demo-*) hanya untuk Auth Emulator dan tidak dapat dipakai pada build produksi." |
| 5184 | config demo + `VITE_AUTH_EMULATOR=1` + `VITE_AUTH_MODE=preview` | Mode demo eksplisit: "Mode pratinjau lokal (demo) aktif secara eksplisit: kata sandi tidak diperiksa dan data tidak dikirim ke server." Input `#preview-name` ada; tidak ada input email/password. |
| 5185 | config non-demo lengkap (`projectId: manxtask-prod`) | Formulir masuk Firebase (input email + kata sandi, tombol "Masuk") tampil; tidak ada configuration error. |
| 5186 | config non-demo + `VITE_AUTH_MODE=ajaib` | Configuration error: "Nilai VITE_AUTH_MODE tidak dikenal: \"ajaib\". Gunakan \"firebase\" atau \"preview\"." |

Keenam layar guard juga lulus axe-core WCAG 2.0/2.1/2.2 A+AA dengan 0 violation.

Catatan privasi: `.env.example` hanya berisi placeholder (`demo-api-key`, `demo-manxtask`); tidak ada kredensial asli. `.env.local` diabaikan `.gitignore`. Pesan configuration error hanya menyebut nama variabel, bukan nilainya (diuji: nilai apiKey tidak muncul di pesan error).

### 6.4 Hasil browser test

Lingkungan: Chrome headless via CDP (`browser_exec`), Vite dev `http://localhost:5178` (pratinjau) dan `http://localhost:5179` (Auth Emulator), enam build produksi guard di 5181-5186. Penangkap `window.__qaErrors` dipasang via `Page.addScriptToEvaluateOnNewDocument` untuk `error`, `unhandledrejection`, dan `console.error`.

#### 6.4.1 Sapuan rute, viewport, tema (final, setelah semua perubahan kode)

30 keadaan rute: `home`, `tasks`, `taskDetail`, `taskForm` (buat/edit), `schedule`, `classDetail`, `classForm` (buat/edit), `money`, `transfer`, `opening`, `transactions`, `transactionForm` (buat/edit), `transactionDetail`, `categories`, `categoryForm` (buat/edit), `budget`, `budgetForm`, `report`, `profile`, `profileSetup`, `theme`, `reminders`, `sync`, `subjects`, `subjectForm` (buat/edit).

Viewport: 320x640, 390x844, 430x932, 1280x900. Tema: terang dan gelap. Total: 240 pemeriksaan.

| Pemeriksaan | Hasil |
| --- | --- |
| Horizontal overflow (`scrollWidth > innerWidth`) | 0 dari 240; selisih maksimum `docScrollWidth - innerWidth` = 0 |
| Elemen di luar viewport (kecuali skip link yang memang `left:-9999px`) | 0 dari 240 |
| Error konsol / unhandled rejection | 0 dari 240 |
| Kelas `.dark` sesuai tema | 240/240 |
| Konten layar dirender (panjang teks > 40) | 240/240; minimum 116 karakter |

Catatan: pada viewport desktop 1280px, `document.documentElement.scrollWidth` = 1265 px karena scrollbar vertikal 15 px; tidak ada elemen yang melebihi lebar layar. Artefak mentah: `C:\Users\jixxn\AppData\Local\hermes\qa_sweep_final.json`.

#### 6.4.2 Keyboard, urutan fokus, Shift+Tab, focus trap, Escape, fokus kembali

| Skenario | Tindakan | Hasil |
| --- | --- | --- |
| Skip link | Tab pertama di `#/tasks`, lalu Enter | Fokus pada "Lewati ke konten utama" (`href="#main"`, outline `solid 2px rgb(29, 78, 216)`). Setelah Enter: hash tetap `#/tasks`, `document.activeElement.id === 'main'`, h1 tetap "Tugas". Tab berikutnya ke tombol "Profil dan pengaturan". |
| Urutan Tab | 7x Tab dari `#/tasks` | `["Lewati ke konten utama", "Lihat", "Profil dan pengaturan", "Semua", "Belum selesai", "Selesai", "Filter"]` |
| Shift+Tab | 5x Shift+Tab setelahnya | `["Selesai", "Belum selesai", "Semua", "Profil dan pengaturan", "Lihat"]` (kebalikan persis urutan Tab) |
| Sheet filter: fokus awal | Klik "Filter" | Fokus masuk ke tombol "Tutup" di dalam sheet (`role=dialog`, `aria-modal=true`, `aria-labelledby` -> "Filter tugas") |
| Sheet filter: Tab trap | 8x Tab dari "Tutup" | Fokus berputar di dalam sheet: Tutup, Semua, Belum selesai, Selesai, Semua (pelajaran), Algoritma dan Pemrograman, Matematika Dasar, Atur ulang, Terapkan filter; tetap di dalam sheet |
| Sheet filter: Shift+Tab | 3x Shift+Tab | `Atur ulang -> Matematika Dasar -> Algoritma dan Pemrograman`; tetap di dalam sheet |
| Sheet filter: Escape | Tekan Escape | Sheet tertutup; fokus kembali ke tombol "Filter" pemicu |
| Dialog hapus tugas: fokus awal | Klik tombol `aria-label="Hapus tugas"` | Fokus masuk ke "Batal" di dialog `role=alertdialog`, `aria-modal=true` |
| Dialog: Tab trap | 4x Tab | `Batal -> Hapus -> Batal -> Hapus -> Batal`; tetap di dalam dialog |
| Dialog: Shift+Tab | 3x Shift+Tab | `Hapus -> Batal -> Hapus`; tetap di dalam dialog |
| Dialog: Escape | Tekan Escape | Dialog tertutup; fokus kembali ke tombol `aria-label="Hapus tugas"` |

Artefak mentah: `C:\Users\jixxn\AppData\Local\hermes\qa_interaction_focus.json`.

#### 6.4.3 Snackbar sukses dan gagal

| Skenario | Hasil |
| --- | --- |
| Snackbar sukses transfer | Transfer Rp100.000 Cash -> Cashless menampilkan `Transfer Rp100.000 dari Cash ke Cashless tersimpan di perangkat ini` di region `[aria-live=polite]`; saldo Cash Rp110.000, Cashless Rp1.200.000; operasi `transfer:create` tercatat; snackbar kosong setelah 3,4 detik |
| Snackbar sukses perubahan saldo awal | Simpan saldo awal Cash Rp260.000 menampilkan `Saldo awal dompet tersimpan di perangkat ini`; `walletSetupsByOwner[uid]` = `{openingCash: 260000, openingCashless: 600000, startDate: '2026-12-23', isDemo: true, demoBatchId: 'demo-v1'}`; operasi `walletSetup:update` tercatat |
| Tidak ada snackbar sukses saat persistensi gagal | Saat `Storage.prototype.setItem` melempar `QuotaExceededError` pada submit transfer: tetap di `#/transfer`, snackbar `''`, error bar `Belum tersimpan: penyimpanan perangkat gagal. Data lama dan isian formulir tidak diubah. \| Coba lagi \| Tutup`, jumlah transfer di localStorage tidak berubah, input `5000`/`7000` tetap ada |
| Retry setelah storage pulih | Klik "Coba lagi": operasi tersimpan, error bar hilang, snackbar tetap `''` (tidak ada notifikasi sukses palsu) |
| Retry lalu simpan ulang (regresi bug duplikasi) | QA3: sebelum 0 transfer; setelah "Coba lagi" 1; setelah klik "Simpan transfer" lagi tetap 1 (delta 1), navigasi ke `#/money`, snackbar sukses, antrean `walletSetup:create`, `transfer:create`, `transfer:update` |
| Snackbar aksi sukses lain | Menandai tugas selesai di Beranda menampilkan `"Latihan percabangan" ditandai selesai`; status tugas berubah; operasi `task:update` tercatat |

Artefak mentah: `C:\Users\jixxn\AppData\Local\hermes\qa_interaction_snackbar.json`.

#### 6.4.4 Alur fungsional dan state UI (browser)

- Akun pratinjau, reload sesi, isolasi akun A/B, data contoh (14 operasi pending, saldo total Rp1.310.000), hapus data contoh: seperti pada laporan sebelumnya; diverifikasi ulang dengan state baru.
- Saldo awal baru: Cash Rp250.000, Cashless Rp600.000 (snackbar tampil, 1 operasi `walletSetup:create`).
- Transfer Rp100.000 Cash -> Cashless: Cash Rp150.000, Cashless Rp700.000 (total Rp850.000, sesuai contoh PRD WAL-05); 2 operasi pending.
- Transfer melebihi saldo: pesan "Saldo Cash tidak cukup (Rp150.000)"; tetap di form; state tidak berubah.
- Empty state: "Belum ada tugas", "Belum ada jadwal", "Belum ada transaksi. Catat pemasukan atau pengeluaran pertamamu.", "Belum ada anggaran bulan ini.", "Belum ada kategori.", "Belum ada mata kuliah."
- Loading state: "Memeriksa sesi akun…" terlihat sebelum auth siap.
- Error state: bar "Belum tersimpan" + "Coba lagi", panel "Data lama belum bisa dipakai" + "Unduh data mentah" + "Mulai dari data kosong".
- Toggle jadwal Mingguan: `aria-pressed="true"`, semua hari tampil.
- Tambah cepat: sheet berisi Tambah tugas, Tambah jadwal, Catat transaksi; memilih Tambah jadwal membuka `#/classForm`.
- Judul dokumen: "Beranda • ManxTask", "Tugas • ManxTask", "Jadwal • ManxTask", "Uang • ManxTask", "Profil • ManxTask", "Sinkronisasi • ManxTask", "Tampilan • ManxTask", "Detail tugas • ManxTask".
- Data rusak: `manxtask.v2` = `{rusak` tetap utuh setelah halaman dimuat (panel tampil, layar masuk ditampilkan), lalu "Mulai dari data kosong" -> cadangan `manxtask.v2.backup` = `{rusak` dan state baru tersimpan.
- Migrasi v1 lewat UI: backup `manxtask.v1.backup` identik dengan data asli; Cash Rp95.000, Cashless Rp30.000, total Rp125.000.
- Auth Emulator lewat UI: layar masuk berlabel "Auth Emulator"; validasi, toggle kata sandi, daftar, reload, logout, password salah, email tidak terdaftar, login benar, email duplikat, ganti akun Rani/Budi, kegagalan koneksi; setelah perubahan guard, daftar akun baru "Rani Guard" -> Beranda, reload tetap masuk, logout kembali ke layar masuk.

### 6.5 Hasil accessibility audit

Alat: axe-core 4.14.1 (dimuat dari server statis lokal scratch, tidak ditambahkan ke dependensi proyek) dengan `runOnly` tag `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`; ditambah checker kontras WCAG AA kustom untuk gradien/latar yang tidak dapat dihitung axe.

| Cakupan | Jumlah | Hasil |
| --- | --- | --- |
| axe-core 30 rute x 2 tema (390px) | 60 pemeriksaan | 0 violation |
| axe-core overlay: sheet filter tugas, sheet tambah catatan, dialog hapus tugas | 3 pemeriksaan | 0 violation |
| axe-core layar auth: pratinjau, emulator masuk/daftar/lupa sandi | 4 pemeriksaan | 0 violation |
| axe-core 6 layar guard build produksi | 6 pemeriksaan | 0 violation |
| axe-core best-practice 30 rute (terang) | 30 pemeriksaan | 0 violation |
| axe-core incomplete `color-contrast` | 4 node (Beranda terang & gelap, 2 node masing-masing) | Dilaporkan "could not be determined due to a background gradient" (teks hero di atas gradien); sudah dicek manual dengan checker kontras kustom yang memakai semua warna gradien: lulus |
| Checker kontras kustom: 30 rute x 2 tema | 60 | 0 gagal setelah 1 bug diperbaiki (sebelumnya `light:taskDetail` 2 teks putih di atas putih) |
| Checker kontras kustom: 4 overlay x 2 tema | 8 | 0 gagal |
| Checker kontras kustom: layar auth (4), bar error, panel data rusak | 6 | 0 gagal |
| Kontrol tanpa nama aksesibel (button/link/input/select/textarea) | 74 keadaan layar (60 rute+tema, 8 overlay, 4 auth, 2 notice) | 0 ditemukan |

Atribut ARIA utama yang diverifikasi di browser:

- `nav[aria-label="Navigasi utama"]`, item aktif `aria-current="page"` ("Beranda").
- Region snackbar `aria-live="polite"` dan `aria-atomic="true"`.
- Skip link `href="#main"`, target `#main` ada dan `tabindex="-1"`.
- Tombol ikon memiliki `aria-label`: "Profil dan pengaturan", "Hapus tugas", "Edit tugas", "Tambah catatan" (`aria-haspopup="dialog"`), "Tutup", "Kembali", "Tampilkan kata sandi", dll.
- `svg.icon` dekoratif `aria-hidden="true"`.
- Chip filter `aria-pressed` (`Semua: true`, `Belum selesai: false`, `Selesai: false`), tombol view jadwal `aria-pressed`.
- Sheet/dialog: `role="dialog"`/`role="alertdialog"`, `aria-modal="true"`, `aria-labelledby` menunjuk elemen label yang ada ("Filter tugas", dll).
- Form: semua input/textarea/select memiliki `label` yang terhubung (contoh `#tx-amount`, `#tx-date`, `#tx-note`).
- `ProgressBar` memakai `role="progressbar"` dengan `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-label` saat anggaran tersedia.

Catatan kepatuhan: hasil di atas adalah audit otomatis (axe-core + checker kontras) dan pengujian keyboard di Chrome desktop. **Ini bukan klaim kepatuhan WCAG 2.2 AA menyeluruh**; pembaca layar TalkBack, perangkat Android fisik, zoom 200%, dan preferensi pengguna lain belum diuji (NOT TESTED).

### 6.6 Hasil security review

Prinsip yang diperiksa: SOLID, KISS, DRY, YAGNI, Separation of Concerns, Security by Design.

| Pemeriksaan | Temuan | Tindakan / bukti |
| --- | --- | --- |
| Ownership validation baca | `walletBalances` tidak memfilter `ownerUid` | Diperbaiki (`src/lib/finance.ts`); tes `saldo, anggaran, dan laporan hanya memakai data milik akun aktif` |
| Ownership validation tulis | `guardOwnership` tidak memeriksa `walletSetupsByOwner` | Diperbaiki (`src/lib/commit.ts`); tes `commit menolak perubahan ini, berubah, hapus, atau rujukan data akun lain` |
| Batas akses | `scopeState` memproyeksikan semua koleksi bisnis, `walletSetupsByOwner`, users, syncQueue | Diverifikasi unit + browser A/B |
| Integritas antrean pending | `walletSetup` belum dicatat | Diperbaiki (`src/lib/commit.ts`); tes mutasi dan data contoh |
| Kehilangan data saat data rusak | Efek sesi menulis ke localStorage saat data rusak belum ditangani | Diperbaiki (`src/store/store.tsx:124`); bukti browser `{rusak` tetap utuh |
| Kehilangan data migrasi | `transfers` v1 dibuang; `walletSetupsByOwner` bukan objek dianggap kosong | Diperbaiki (`src/lib/migrate.ts`); tes migrasi |
| Duplikasi mutasi setelah retry | Formulir membuat UUID baru setiap submit | Diperbaiki dengan ID draf tetap + `upsertById` (`src/lib/upsert.ts`); tes unit + browser |
| Kebocoran state saat error | Pesan error tidak memuat token/kata sandi; `grep` tidak menemukan secret/hardcoded key di `src` | Pesan config error hanya menyebut nama variabel; tes memastikan apiKey tidak muncul |
| Guard produksi | Build produksi dengan emulator/parsial/demo project jatuh ke pratinjau tanpa kata sandi | Diperbaiki (`src/lib/auth/index.ts`); 6 build produksi diuji di browser |
| Penanganan error | `applyCommit` mengembalikan `{ok:false,error}`; store menampilkan error global; form menahan input | Unit + browser |
| Race condition | `useEscapeAndFocus` refocus tiap render; `signUp` emit sebelum `updateProfile`; store memakai ref terbaru | Diperbaiki; bukti unit + browser |
| Siklus hidup sesi | Logout preview menghapus `manxtask.preview-session`; logout Firebase memakai SDK; antrean akun lama tetap milik akun lama | Diverifikasi unit + browser |
| Password/token storage | Tidak ada penyimpanan kata sandi buatan sendiri; mode pratinjau hanya menyimpan `uid` + `displayName` | Diperiksa `src/lib/auth/*` |
| Dependensi | `npm audit` | `found 0 vulnerabilities` (23 Des 2026) |
| Env lokal sensitif | `.env`, `.env.local`, `.env.*.local` di `.gitignore`; `.env.example` hanya placeholder | Diverifikasi |
| Type safety | `tsc -b` strict (`strict`, `noUnusedLocals`, `noUnusedParameters`) | Exit 0 |
| Dead code | 9 helper/ekspor tak terpakai | Dihapus; `pendingCount` dipakai |

Catatan keamanan yang tetap berlaku:

- Isolasi `localStorage` adalah pemisahan data per akun di perangkat, BUKAN batas keamanan terhadap pengguna yang dapat membuka DevTools/penyimpanan browser perangkat yang sama.
- Tidak ada klaim bahwa Firestore Security Rules sudah memenuhi NFR-01; backend belum dibuat.

## 7. Known limitations

1. Hanya prototipe web React/Vite + `localStorage`; belum ada aplikasi Android/Expo, APK, atau uji perangkat fisik.
2. Firebase Authentication produksi belum diuji (tidak diizinkan tanpa persetujuan; tidak ada kredensial). Google Sign-In belum diimplementasikan (tombol disabled dan diberi keterangan).
3. Sinkronisasi cloud belum dibangun. Semua operasi pending berstatus lokal ("Tersimpan lokal", "Cloud belum terhubung pada versi ini") dan tidak pernah ditandai tersinkron tanpa backend.
4. Pengingat/notifikasi (REM-01..REM-08) belum menjadwalkan notifikasi; layar Pengingat baru meminta izin dan menyimpan preferensi.
5. `localStorage` bukan batas keamanan terhadap akses langsung ke penyimpanan browser.
6. Pengujian browser otomatis memakai Chrome desktop dengan emulasi viewport; TalkBack, pembaca layar Android, dan keyboard perangkat keras fisik belum diuji.
7. Audit aksesibilitas otomatis (axe-core + checker kontras kustom) tidak membuktikan kepatuhan WCAG menyeluruh; axe melaporkan 4 node `color-contrast` incomplete di teks hero bergradien (sudah dicek manual dengan checker kustom).
8. Tidak ada script lint pada proyek (`npm run lint` -> Missing script); pemeriksaan statis hanya `tsc -b`.
9. Firebase Auth Emulator membutuhkan Java 11+; pada mesin ini Java tidak tersedia secara global, jadi JRE 21 dan `firebase-tools` 16.0.1 disimpan di folder scratch Hermes untuk pengujian.
10. Proyek belum menjadi repository git; belum ada baseline commit (bagian 9).

## 8. Remaining technical debt

- Pesan error reset kata sandi untuk email yang belum terdaftar di emulator memakai pemetaan umum "Email atau kata sandi salah." (perilaku Firebase produksi biasanya menutupi status email; bisa dibuat pesan khusus reset).
- `ReminderScreen.ask` belum dibungkus `try/catch`; `Notification.requestPermission()` yang gagal akan menghasilkan penolakan promise tanpa penanganan.
- Setelah "Coba lagi" berhasil, pesan inline "Belum tersimpan..." di TaskForm/ClassForm/ProfileSetup belum otomatis hilang sampai pengguna mengirim ulang atau berpindah layar (data sudah tersimpan; resubmit aman karena `upsertById`).
- Formulir belum melakukan deduplikasi bila pengguna mengubah data lalu menekan simpan berkali-kali tanpa kegagalan; `upsertById` memakai ID draf per mount sehingga aman untuk skenario retry, tetapi bukan kunci idempotensi persisten lintas mount.
- `src/lib/auth/firebase.ts` masih bergantung pada konfigurasi env publik Firebase web; manajemen kunci produksi dan pembatasan domain perlu ditetapkan saat deployment.
- Belum ada CI untuk `npm test`, `test:auth`, `tsc`, `build`, `audit`.
- Belum ada lint/format tool; tidak ditambahkan karena tidak diminta dan tidak perlu untuk gate ini.
- `PHASE4_CHECKPOINT.md` adalah dokumen kerja; putuskan apakah ikut di-commit atau diabaikan.
- `design/` (1,8 MB, 75 file), `prototipe.html` (97 KB), `referensi desain.webp` (76 KB), dan `skills/` (2,7 MB) adalah referensi/alat bantu, bukan kode runtime; lihat bagian 9.

## 9. Version control readiness

Pemeriksaan 23 Desember 2026:

- `git status` -> `fatal: not a git repository (or any of the parent directories): .git`. Belum ada `.git`.
- `.gitignore` sekarang mengabaikan: `node_modules`, `dist`, `*.tsbuildinfo`, `tests/.core.test.mjs`, `tests/.phase4.test.mjs`, `tests/.auth.emulator.test.mjs`, `.env`, `.env.local`, `.env.*.local`, `.firebase/`, `firebase-debug.log`, `firestore-debug.log`, `ui-debug.log`, `database-debug.log`, `pubsub-debug.log`, `manxtask-*.json`, `.scratch/`, `skills/`.
- File sensitif: tidak ada `.env`/`.env.local` di proyek saat ini (hanya `.env.example` berisi placeholder). Tidak ada API key/token asli di source; `grep` untuk pola `AIza...`, `sk-...`, `PRIVATE KEY` di `src`/`tests`/`.env.example` hanya menemukan placeholder `demo-api-key`.
- Generated artifacts: `dist/` (522 KB), `tsconfig.tsbuildinfo`, `tests/.core.test.mjs`, `tests/.phase4.test.mjs`, `tests/.auth.emulator.test.mjs`, `firebase-debug.log`.
- File besar yang tidak perlu dilacak: `node_modules` (305 MB, sudah diabaikan); `skills/` (2,7 MB: `impeccable` 2,3 MB termasuk `font-index.json` 1,1 MB dan `live-browser.js` 563 KB, ditambah 7 skill antislop ~379 KB); `design/` (1,8 MB, 75 file: 69 HTML ekspor layar, 5 MD, 1 WEBP); `design/referensi_desain_4c1df0.webp/screen.webp` (555 KB); `prototipe.html` (97 KB); `referensi desain.webp` (76 KB). `skills/` dan `.scratch/` sudah diabaikan; `design/`, `prototipe.html`, dan `referensi desain.webp` perlu diputuskan (rekomendasi: tidak di-commit ke repo aplikasi, atau dipindahkan ke arsip terpisah bila ingin disimpan).
- File yang wajib ikut baseline commit: `.env.example`, `.firebaserc`, `.gitignore`, `firebase.json`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `README.md`, `QA_REPORT.md`, `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `src/**`, `tests/core.test.ts`, `tests/phase4.test.ts`, `tests/auth.emulator.test.ts`, `PHASE4_CHECKPOINT.md`.

Rekomendasi (belum dijalankan, menunggu persetujuan):

```bash
cd D:\ManxTask
git init -b main
git add .env.example .firebaserc .gitignore firebase.json index.html package.json package-lock.json tsconfig.json vite.config.ts README.md QA_REPORT.md PHASE4_CHECKPOINT.md PRD_Aplikasi_Pelajar_MVP_v0.1.md design.md prompt_generate_ui.md prompt_hermes_tahap_berikutnya.md
git add src tests/core.test.ts tests/phase4.test.ts tests/auth.emulator.test.ts
git commit -m "Phase 4: verifikasi, hardening, dan quality gate prototipe ManxTask"
```

Tidak ada `git init`, commit, push, atau remote yang dibuat pada sesi ini.

## 10. Environment cleanup

Tindakan yang dilakukan:

- Proses uji dihentikan setelah kepemilikan dicek dengan `Get-CimInstance Win32_Process`:
  - Vite dev `5178` (PID 16476, `node ... vite.js --port 5178 --strictPort`) — dihentikan.
  - Vite dev `5179` (PID 11364, `node ... vite.js --port 5179 --strictPort --bypass-lock`) — dihentikan.
  - Server statis build guard `5181-5186` (PID 7788, `python serve_cases.py`) — dihentikan.
  - Server statis axe `8765` (PID 3572, `python -m http.server 8765`) — dihentikan.
  - Auth Emulator `9099/4000/4400/4500` (PID 13068, proses Java) — dihentikan.
  - `netstat -ano | grep LISTENING` untuk port 5178-5186, 8765, 9099, 4000, 4400, 4500: tidak ada yang tersisa.
- Artefak dihapus: `dist-emulator-check/`, `firebase-debug.log`, `.firebase/`, `tests/.core.test.mjs`, `tests/.phase4.test.mjs`, `tests/.auth.emulator.test.mjs`, folder build uji `builds/` di scratch.
- Dipertahankan sesuai instruksi: JRE 21 dan `firebase-tools` 16.0.1 di `C:\Users\jixxn\AppData\Local\hermes\cache\scratch\manxtask-emulator` untuk pengujian berikutnya, plus `axe.min.js` dan `sweep_routes.py` di scratch. Artefak bukti JSON (`qa_*.json`) ada di `C:\Users\jixxn\AppData\Local\hermes\` dan tidak masuk proyek.
- `dist/` berisi build produksi terbaru dari source final (`npm run build` exit 0).

## 11. Rekomendasi tahap berikutnya (Phase 5)

1. Inisialisasi Git lokal dan baseline commit sesuai bagian 9 setelah persetujuan.
2. Pindahkan modul murni (`src/lib/*`) ke arsitektur React Native/Expo, ganti `localStorage` dengan expo-sqlite/AsyncStorage, pertahankan kontrak `applyCommit`/`scopeState`/`AuthAdapter`.
3. Putuskan OQ yang tersisa sebelum sinkronisasi Firestore (OQ-01, OQ-06, OQ-07, OQ-12) dan bangun Firestore Security Rules yang mengikuti `ownerUid`.
4. Uji manual perangkat Android (TalkBack, keyboard, ukuran huruf 200%, viewport 320-430px) setelah APK tersedia; jadwalkan notifikasi pengingat.
5. Tambahkan CI (tsc, test, test:auth dengan emulator, build, audit).

## 12. Delivery Gate

| Kriteria finalisasi Phase 4 | Status | Bukti |
| --- | --- | --- |
| Seluruh unit test lulus | PASS | `npm test`: 37 tes, 37 lulus, 0 gagal, exit 0 |
| Auth Emulator test lulus | PASS | `npm run test:auth`: 15/15; `npm run test:auth:emulator`: 15/15, exit 0; browser emulator lulus |
| TypeScript bersih | PASS | `npx tsc -b` exit 0 |
| Production build terbaru berhasil | PASS | `npm run build` exit 0, 59 modules, built in 856ms, `dist/` dari source final |
| Audit dependensi | PASS | `npm audit` 0 vulnerabilities |
| Account isolation terverifikasi | PASS | Unit A/B + browser pratinjau dan emulator |
| Storage failure recovery terverifikasi | PASS | Unit quota/error + browser QuotaExceededError, retry, form utuh, tidak ada snackbar sukses, retry + simpan ulang tidak menduplikasi |
| Financial invariants terverifikasi | PASS | Unit regresi keuangan + browser saldo awal/transfer/validasi melebihi saldo |
| Browser interaction testing selesai | PASS | Tab/Shift+Tab, focus trap, Escape, fokus kembali, skip link, snackbar transfer & saldo awal, tidak ada snackbar saat gagal, ARIA, 240 sapuan rute |
| Accessibility audit | PASS untuk audit otomatis; manual NOT TESTED | axe-core 0 violation (60 rute+tema, 3 overlay, 4 auth, 6 guard, 30 best-practice); checker kontras kustom 0 gagal; TalkBack/perangkat fisik NOT TESTED |
| Production authentication guard bekerja | PASS | 6 build produksi diuji; unit + browser; pesan error tidak memuat nilai rahasia |
| Dokumentasi sesuai implementasi aktual | PASS | README, QA_REPORT, PHASE4_CHECKPOINT, PRD 6.14, design.md 17.1 |
| Environment pengujian dibersihkan | PASS | Semua port uji bebas; artefak sementara dihapus (bagian 10) |
| Tidak ada masalah kritis kehilangan data/kebocoran/salah saldo | PASS | Bug penimpaan data rusak, filter saldo, guard wallet, duplikasi retry, dan guard auth ditemukan dan diperbaiki; semua tes lulus |

Kriteria yang tetap NOT TESTED dan tidak diklaim lulus: Firebase Authentication produksi, Google Sign-In, Firestore Security Rules/sinkronisasi cloud, notifikasi pengingat Android, TalkBack/perangkat fisik, lint (NOT CONFIGURED).

## 13. Keputusan

**GO untuk Phase 5: Architecture Preparation**, dengan syarat daftar NOT TESTED di bagian 7 dibawa ke rencana Phase 5 dan diuji sebelum rilis APK. Belum ada klaim bahwa sinkronisasi Firestore, keamanan backend, atau APK Android sudah selesai.
