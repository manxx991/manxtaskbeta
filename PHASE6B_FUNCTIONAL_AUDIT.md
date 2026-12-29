# PHASE6B_FUNCTIONAL_AUDIT.md

- Proyek: `D:\ManxTask`
- Tanggal: 28 Desember 2026
- Branch: `phase-6b/native-feature-integration`
- Baseline / approved HEAD: `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (tag `phase-6a-complete`)
- Primary QA device: MuMuPlayer (`127.0.0.1:16384`, Android 12/API 32, 720x1280 px, density 320 = 360 dp)
- Official logo: `D:\ManxTask\logo\ManxTask.png`
- Status: **Checkpoint M1 selesai** - audit source dan dokumen, tanpa perubahan production application source.
- Update 27 Desember 2026 (M2-A): gap S-23 profile setup, preferensi tema device-scoped, dan pemilih terminology siswa/mahasiswa sudah ditutup di branch yang sama; lihat `PHASE6B_M2_REPORT.md` dan `PHASE6B_REQUIREMENT_TRACEABILITY.md` (status terbaru). M2-B/M2-C belum dikerjakan.
- Update 27 Desember 2026 (M2-B): gap filter pelajaran native (`TSK-04`) sudah ditutup di branch yang sama dengan filter pelajaran pada daftar Tugas (BottomSheet, stable subject ID, pelajaran arsip historis, empty state filter, isolasi akun); lihat `PHASE6B_M2_REPORT.md` dan `PHASE6B_REQUIREMENT_TRACEABILITY.md` (status terbaru). M2-C belum dikerjakan.
- Update 27 Desember 2026 (M2-C): gap pending ops/logout warning/storage issue native (`AUTH-07`, `FIN-09`, `HOME-04`, `NFR-05`, persiapan `S-26`) sudah ditutup di branch yang sama (pending count owner-scoped, logout warning + guard, storage issue state `corrupt`/`load-error`/`persisted=false` + load retry, dev fault injection); lihat `PHASE6B_M2_REPORT.md` bagian 12. M2 Remaining Native Features selesai.
- Update 28 Desember 2026 (M3): M3 Cross-Feature Integration selesai di branch yang sama dengan unit test `mobile/tests/crossFeature.test.ts` (`M3-1` sampai `M3-8`, 8/8 PASS) dan E2E MuMuPlayer `mobile/e2e/flows/m3-cross-feature.mjs` run `2026-12-28T10-24-15-796Z` (70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error, `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`); regression `regression.mjs` 13 PASS. Detail: `PHASE6B_M3_REPORT.md`.
- Update 28 Desember 2026 (M4): regresi lengkap dan verifikasi edit transaksi lintas bulan (`REP-06`/`QA-13-CROSSMONTH`) selesai; seluruh suite E2E final pada `gitHead 74ab76ddccea0bb948e4c5ae381020a695ef7fb9` (`dirty=false`) menghasilkan 105 PASS, 0 FAIL, 6 NV visual, 0 runtime error, termasuk `m4-crossmonth` Run ID `2026-12-28T14-44-15-334Z` 20 PASS yang memverifikasi transaksi Rp50.000 berpindah Desember 2026 -> November 2026 dan kembali ke Desember 2026. Detail: `PHASE6B_M4_REPORT.md`.
- Update 28 Desember 2026 (M5): backend readiness dan handoff Phase 7A selesai secara dokumentasi. Spesifikasi integrasi SQLite `StorageRepository` dan Firebase Auth native ada di `PHASE7A_BACKEND_SPEC.md`; spesifikasi ekstensi `SyncOperation`/`SyncTransport` untuk Phase 7B ada di `PHASE7B_SYNC_SPEC.md`; laporan final, risk register 10 risiko, dan checklist exit criteria ada di `PHASE6B_M5_REPORT.md`. Tidak ada perubahan kode produksi, dependency, skema SQLite nyata, atau Firebase native. Klasifikasi requirement tidak berubah (BACKEND-READY tetap `PARTIALLY IMPLEMENTED`); keputusan OQ-01, OQ-04, OQ-06, OQ-07, OQ-12, OQ-13, OQ-14 tetap BELUM DIPUTUSKAN. Tidak ada tag `phase-6b-complete`.
- Update 29 Desember 2026 (Phase 7A): implementasi SQLite `StorageRepository` + `DevicePreferencesRepository`, Firebase Auth native adapter (Firebase JS SDK + AsyncStorage), perbaikan F-7A-01..F-7A-04, dan wiring default SQLite development selesai pada branch `phase-7a/sqlite-firebase-auth`. Test host: web 74/74, mobile 300/300 (24 file). E2E MuMuPlayer final pada `e9ed145` (`dirty=false`): 339 PASS, 0 FAIL, 6 NV visual, 0 runtime error. Benchmark NFR-06 MuMuPlayer: save median 4.536 ms, p95 6.674 ms; load median 15.656 ms, p95 27.556 ms; DB 344.064 byte. Detail: `PHASE7A_REPORT.md`.
- Update 29 Desember 2026 (Phase 7B): Firestore Synchronization & Security Rules selesai pada branch `phase-7b/firestore-sync` (kode HEAD `fe9e210c8c4e48df468ef5857bc0ec952958080a`). Kontrak `SyncOperation`/`SyncTransport` diperluas, `DeviceState` SQLite schema v2, sync engine murni `src/application/syncEngine.ts`, adapter Firestore + `firestore.rules` + `firebase.json`, UI `/sync` status/konflik/resolusi manual, fake transport dev-only. Test host final: web 74/74, boundary 174 file 0 siklus, SVG 121 file 0 pelanggaran, Auth Emulator 15/15, Firestore Emulator rules 12/12, mobile 362/362 (30 file), Expo Doctor 20/20, Android export exit 0. E2E MuMuPlayer final pada `fe9e210` (`dirty=false`): 19 run lulus, 364 PASS, 0 FAIL, 6 NV visual, 0 runtime error; `sync-two-device` 25 PASS. OQ-12 BELUM DIPUTUSKAN - default aman non-destruktif. Detail: `PHASE7B_REPORT.md`.
- Update 29 Desember 2026 (Phase 7C): gap S-25/notifikasi pengingat ditutup dengan implementasi Phase 7C pada branch `phase-7c/android-notifications` (kode HEAD `4f7868c9bc1a8973fdcd38aec631fa2a8daccff2`): port `NotificationScheduler`, `src/core/reminderPlan.ts`, adapter `expo-notifications`, koordinator serial/idempoten dengan guard sesi/generation, layar `/reminders` (S-25), kartu Pengingat di `/settings`, wiring `NativeStoreProvider`/`_layout.tsx`, dan E2E `reminders-notifications` (Run ID `2026-12-29T14-41-11-839Z`, `dirty=false`: 10 PASS, 1 FAIL, 2 NOT VERIFIED; tap notifikasi terblokir crash internal Expo Go 58.0.7). Detail dan angka terbaru: `PHASE7C_REPORT.md`; status requirement: `PHASE6B_REQUIREMENT_TRACEABILITY.md`.

## 1.
Ruang lingkup dan metode audit

Dokumen yang diaudit: `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `BRAND_GUIDELINES.md`, `ARCHITECTURE.md`, `ARCHITECTURE_AUDIT.md`, `PHASE6A_FINAL_REPORT.md`, `PHASE6A_CHECKPOINT.md`, `PHASE6A_IMPLEMENTATION_PLAN.md`, `NATIVE_UI_INVENTORY.md`, `QA_REPORT.md`, `README.md`, `mobile/e2e/README.md`.

Source yang diaudit: `src/core/**`, `src/application/**`, `src/infrastructure/web/**`, `src/store/**`, `src/screens/**`, `mobile/src/**`, `mobile/e2e/**`, `tests/**`, `mobile/tests/**`.

Metode:
- Membaca source langsung (bukan asumsi dari nama layar atau status dokumen lama).
- Menghitung dan memeriksa existing automated tests serta report JSON MuMuPlayer yang sudah ada.
- Tidak mengulang seluruh regression suite native/web tanpa alasan; fokus pada bukti yang tersedia dan verifikasi kontrak/implementasi.
- Tidak mengubah production application source pada checkpoint audit ini.

Ringkasan evidence test yang ada (baseline Phase 6A final, tag `phase-6a-complete`):
- Web unit tests: 69/69 PASS (core 9, phase4 28, phase5b 30, tokens 2); boundary 144 file (50 `src` + 94 `mobile/src`), 0 siklus; SVG guard 94 file, 0 pelanggaran.
- Firebase Auth Emulator: 15/15 PASS.
- Mobile tests: 127/127 PASS (finance 14, integrity 10, m4b 19, m4c 24, m4c-chart 10, reminders 10, schedule 11, subjects 9, svg-security-guard 4, tasks 16).
- MuMuPlayer E2E: auth 38 PASS (core 22 + branding 16), targeted regression 13 PASS, smoke 10 PASS + 3 visual NV, M4C fixture 24 PASS + 3 visual NV, native smoke harness 14/14 PASS.
- ADB per-device lock tests: 7/7 PASS.

## 2.
Ringkasan eksekutif

Modul inti ManxTask (tugas, jadwal, mata pelajaran, transaksi, kategori, dompet Cash/Cashless, saldo awal, transfer, anggaran, laporan bulanan, ringkasan Beranda) sudah **functional-complete pada mode development in-memory**.
Seluruh business mutation memakai shared domain commands di `src/core/commands/` dan shared selectors di `src/core/finance.ts` / `src/core/study.ts`; tidak ada perhitungan saldo/laporan terpisah di UI.

Gap fungsional yang ditemukan:
1.
**S-23 Profil awal belum ada di native**.
Command `saveProfile` sudah ada dan teruji di core, tetapi tidak ada route `/profileSetup` dan tidak ada UI untuk mengubah `displayName`/`studentType`.
Akibatnya terminologi siswa/mahasiswa (`ACA-05`) juga belum dapat diganti pengguna native (default `mahasiswa`).
2.
**Preferensi tema tidak tersimpan ke AppState/repository**.
`mobile/src/theme/ThemeProvider.tsx` menyimpan `preference` hanya di React state (`useState('system')`), tidak membaca/menulis `state.settings.themePreference`.
Web menyimpan `settings.themePreference` lewat store.
Tema berfungsi dalam satu sesi tetapi reset saat aplikasi dimuat ulang/ditutup.
3.
**Filter tugas berdasarkan pelajaran belum ada di native**.
Native hanya punya filter status `Semua/Aktif/Selesai`; PRD `TSK-04` meminta filter berdasarkan pelajaran dan status; web `TasksScreen` sudah punya filter pelajaran.
4.
**Pending/sync status UI (`S-26`) belum ada di native**.
`syncQueue` dan operasi pending sudah dibuat di core, tetapi tidak ada tampilan jumlah/daftar pending di UI; settings hanya menampilkan teks statis bahwa cloud belum tersedia.
Ini dijadwalkan penuh pada Phase 7B.
5.
**Reminder management (`S-25`) dan pengiriman notifikasi belum ada**.
Preferensi pengingat per tugas/jadwal tersimpan, tetapi tidak ada penjadwalan/izin/pengiriman notifikasi (Phase 7C); settings tidak punya layar pengingat.
6.
**Logout confirmation belum menyebut perubahan pending**.
Dialog logout native generik; web menampilkan peringatan bila `pending > 0` (`AUTH-07`, `OQ-07`).
7.
**Native store belum menangani `LoadResult` corrupt / `persisted=false`**.
`NativeStoreProvider` hanya memakai `load.state` dan `load.corrupt`; `message`, `raw`, `persisted`, `legacyAvailable`, `moveCorruptAside`, `backupText`, `corruptRaw` tidak terpakai.
Web store memiliki `storageIssue` dan tombol cadangan.
Relevan untuk Phase 7A SQLite.
8.
**Manual device E2E edit transaksi lintas bulan belum ada**.
Fitur sudah diimplementasikan dan diuji unit (lihat bagian 6), tetapi sub-kasus manual M4C QA-13 tetap NOT VERIFIED pada perangkat.
(Update 28 Desember 2026, M4: sub-kasus edit transaksi lintas bulan sudah diverifikasi E2E device oleh `mobile/e2e/flows/m4-crossmonth.mjs`, Run ID `2026-12-28T14-44-15-334Z`, 20 PASS, 0 FAIL, 0 NV, 0 runtime error; lihat `PHASE6B_M4_REPORT.md`.)
9.
**Kontrak backend belum cukup untuk Phase 7B tanpa ekstensi**.
`SyncTransport` hanya `push`; `SyncOperation` belum punya `baseVersion`/`deviceId`; belum ada mekanisme ack/removal/pruning queue, pull/download, atau kebijakan konflik (`OQ-12`).
10.
**Release-only**: APK mandiri, physical APK validation, aset branding Android final, TalkBack, lint, iOS, visual keyboard avoidance di perangkat fisik (Phase 8 / QA lanjutan).

Kesimpulan: tidak ada defect blocker pada fitur yang sudah disetujui untuk development milestone Phase 6A; gap di atas adalah pekerjaan Phase 6B/7/8 yang memang terjadwal.
Phase 6B direkomendasikan fokus pada item 1, 2, 3, 6, dan penyiapan item 4/7/9 sebagai handoff; item 5/4 penuh tetap Phase 7B/7C.

## 3.
Audit per area fungsional

### 3.1 Authentication and Profile

| Item | Status aktual | Bukti | Gap |
| --- | --- | --- | --- |
| Login | IMPLEMENTED (development only) | `mobile/src/app/auth/login.tsx`, `AUTH-01..06` E2E | Production Firebase Phase 7A |
| Register | IMPLEMENTED (development only) | `mobile/src/app/auth/register.tsx`, `AUTH-11a..11e` | Production Firebase Phase 7A |
| Forgot password | IMPLEMENTED (development only) | `mobile/src/app/auth/forgot-password.tsx`, `AUTH-14a..14d`; `resetPassword` hanya mencatat request | Email reset nyata Phase 7A |
| Session expired | IMPLEMENTED | `NativeStoreProvider` `sessionExpired`, `AUTH-13/13b` | - |
| Protected routes | IMPLEMENTED | `mobile/src/app/_layout.tsx` `Stack.Protected` + `redirectTo`, `AUTH-10`, `AUTH-01` | - |
| Logout | IMPLEMENTED | `/settings` Alert `Batal`/`Keluar`, `AUTH-08/09`; `scopeState(raw, null)` membersihkan tampilan | Peringatan pending ops (`AUTH-07`) belum ada |
| Account switching | IMPLEMENTED (dev) | `AUTH-11d/11e/12`; `CommitQueue.setSession` generation | Sync multi-device Phase 7B |
| Profile setup S-23 | NOT IMPLEMENTED | `saveProfile` ada di `src/core/commands/profileCommands.ts` dan diuji di `tests/phase5b.test.ts`; tidak ada route/UI native | Butuh layar native + integrasi settings |
| Account identity | IMPLEMENTED | `NativeStoreProvider.makeAccount`, `activeUser`; `displayName` dari auth/email prefix, `studentType` default `mahasiswa` | Edit identitas via S-23 |
| Theme preference | PARTIALLY IMPLEMENTED | `ThemeSwitcher` + `ThemeProvider` | Tidak tersimpan ke `state.settings.themePreference`; web persist |

Catatan: `AuthAdapter` (`src/core/auth/types.ts`) sudah mencakup `kind`, `google`, `currentUser`, `init`, `onChange`, `signIn`, `signUp`, `signOut`, `resetPassword`.
Belum ada `sendEmailVerification`, login Google, atau account linking (Phase 7A).

### 3.2 Task Management

| Item | Status | Bukti | Gap |
| --- | --- | --- | --- |
| Create/read/update/delete | IMPLEMENTED | `/tasks`, `/taskDetail`, `/new/task`, `taskCommands.ts`, `mobile/tests/tasks.test.ts` | - |
| Complete / reopen | IMPLEMENTED | `toggleTaskDone`, tests baris 192 | - |
| Priority | IMPLEMENTED | `TSK-02`, `taskPriorityLabel` | - |
| Deadline + overdue | IMPLEMENTED | `isOverdue`, `groupTasksForList`, tests baris 230 | - |
| Subject association | IMPLEMENTED | `taskSubjectOptions`, archived subject handling tests baris 293 | - |
| Reminder preference | PARTIAL / UI preference | `reminderLeadMinutes`, `reminders.ts`, tests `reminders.test.ts` | Pengiriman/pembatalan notifikasi Phase 7C |
| Filtering | PARTIAL | Status filter (`Semua/Aktif/Selesai`); web punya filter subject | Subject filter native belum ada (`TSK-04`) |
| Sorting | IMPLEMENTED | `sortTasks`, grouping Terlambat/Mendatang/Selesai | - |
| Error recovery | IMPLEMENTED | Stable `draftId`, `saving` guard, `StoreStatusBanner` + `retrySave`, tests failed save/retry | `StoreStatusBanner` berada di atas ScrollView; bisa tidak terlihat saat user di bawah |

### 3.3 Schedule and Subjects

| Item | Status | Bukti | Gap |
| --- | --- | --- | --- |
| Daily schedule | IMPLEMENTED | `/schedule` view `Harian`, `classesForDay` | - |
| Weekly schedule | IMPLEMENTED | view `Mingguan`, `weekDates`, `weekRangeLabel`, navigasi minggu | - |
| Subject management | IMPLEMENTED | `/subjects`, `/subjectForm`, `subjectCommands.ts`, `subjects.test.ts` | - |
| Archived subjects | IMPLEMENTED | `activeSubjects` untuk entri baru; riwayat tetap membaca nama; tests `subjects.test.ts` baris 150, `schedule.test.ts` baris 305, `tasks.test.ts` baris 293 | - |
| Schedule collision | IMPLEMENTED | `collisions` di `src/core/study.ts`; `ScheduleForm` warning + acknowledge; tests `schedule.test.ts` baris 264; detail menampilkan benturan | - |
| Time validation | IMPLEMENTED | `TIME_PATTERN`, `endLocalTime > startLocalTime` (`scheduleState.ts`) | Kelas lintas tengah malam OQ-09 tetap open |
| Reminder preference | PARTIAL / deferred | `reminderLeadMinutes` tersimpan dan ditampilkan; `REMINDER_NOTIFICATION_NOTE` menyatakan Phase 7C | Notifikasi Phase 7C (`SCH-06`) |
| Historical references | IMPLEMENTED | Subject diarsipkan tidak dihapus; `subjectName` membaca alive subjects; tests | - |
| Terminology siswa/mahasiswa | PARTIAL | `subjectTerms(user?.studentType)` dipakai di `/subjects`, `/subjectForm` | Pengguna tidak dapat mengubah `studentType` tanpa S-23 |

### 3.4 Personal Finance

| Item | Status | Bukti | Gap |
| --- | --- | --- | --- |
| Opening balance | IMPLEMENTED | `/opening`, `saveOpeningBalance`, `opening.tsx`, tests `finance.test.ts` baris 110/127 | - |
| Cash/Cashless wallets | IMPLEMENTED | `walletBalances`, `balanceOf`, `walletSetupsByOwner`, `WAL-01..11` | - |
| Income/expense | IMPLEMENTED | `TransactionForm`, `transactionCommands.ts`, `m4b.test.ts` | - |
| Transfers | IMPLEMENTED | `/transfer`, `transferWallet`, tests `m4b.test.ts` baris 312 | - |
| Categories + archive | IMPLEMENTED | `/categories`, `/categoryForm`, `removeOrArchiveCategory`, tests `m4b.test.ts` baris 554 | - |
| Transaction edit/delete | IMPLEMENTED | `/transactionDetail`, `/new/transaction?id=`, tests `m4b.test.ts` baris 401, `m4c.test.ts` baris 813 | - |
| Budget | IMPLEMENTED | `/budget`, `/budgetForm`, `budgetCommands.ts`, tests `m4c.test.ts` | - |
| Monthly reports | IMPLEMENTED | `/report`, `monthlyReportData`, tests `m4c.test.ts` | Saldo akhir historis periode (`REP-03`) belum ada di core/UI |
| Weekly trend | IMPLEMENTED | `weeklyTrendOfMonth`, `FinancialTrendChart`, tests `m4c-chart.test.ts` | - |
| Category breakdown | IMPLEMENTED | `expenseCategoryBreakdown`, `CategoryBreakdownChart` donut, tests | - |
| Financial aggregate integrity | IMPLEMENTED | `assertWalletProjection`, `financialAggregateError`, `tests/integrity.test.ts`, `m4b.test.ts` | - |
| Edit transaksi lintas bulan (device manual) | IMPLEMENTED (unit + E2E device) | Unit: `m4b.test.ts` baris 401, `m4c.test.ts` baris 861, `m4c-chart.test.ts` baris 447; E2E: `mobile/e2e/flows/m4-crossmonth.mjs` Run ID `2026-12-28T14-44-15-334Z` (20 PASS, 0 FAIL, 0 NV, 0 runtime error) | - |

### 3.5 Settings and System States

| Item | Status | Bukti | Gap |
| --- | --- | --- | --- |
| Theme | PARTIAL | `/settings` `ThemeSwitcher`; `ThemeProvider` | Tidak persisten ke `AppState.settings.themePreference` |
| Reminder management S-25 | DEFERRED TO PHASE 7 | Tidak ada route `/reminders`; preferensi hanya di form/kartu detail | Phase 7C (`REM-01..08`) |
| Sync status S-26 | DEFERRED TO PHASE 7 | Tidak ada route `/sync`; settings menampilkan teks jujur "Sinkronisasi cloud: belum tersedia" | Phase 7B |
| Offline state | PARTIAL | DevModeBanner menandai mode memory; tidak ada deteksi koneksi/offline banner | Phase 7B (sync) |
| Save failure | IMPLEMENTED | `StoreStatusBanner` menampilkan `Belum tersimpan`, tombol `Coba lagi`/`Tutup`; form retry-safe | - |
| Retry | IMPLEMENTED | `NativeStoreProvider.retrySave` -> `CommitQueue.retry`; tests concurrency/retry | - |
| Pending operation | PARTIAL | `syncQueue` + `pendingCount` ada di core; tidak ada UI native | Phase 6B read-only info / Phase 7B penuh |
| Session failure | IMPLEMENTED | Login error map + `Sesi berakhir` state | Production network errors Phase 7A |
| Empty state | IMPLEMENTED | `EmptyState` di Tugas, Jadwal, Keuangan, Kategori, Laporan, chart; empty reason `no-tasks`/`no-match` | - |
| Loading state | IMPLEMENTED | `SessionLoadingScreen`, `saving` + spinner, `LoadingState`, button loading | - |
| Development diagnostics | IMPLEMENTED (dev only) | `/settings` kartu `Diagnostik pengembangan` di `__DEV__`: fixture, fail save, chart probe, invalid detail, `/smoke`, simulasi session expiry | - |

## 4.
Audit integrasi lintas fitur

| Relasi data | Status | Bukti test / kode |
| --- | --- | --- |
| Task update tercermin di Beranda | PASS | `mobile/tests/tasks.test.ts` baris 420 (`Beranda dan Tugas membaca state bersama`); shared `useNativeStore().state`; M3: `crossFeature.test.ts` M3-1, E2E `m3-cross-feature.mjs` M3-A1, M3-A1b, M3-A2a, M3-A2b, M3-A2c (run `2026-12-28T10-24-15-796Z`) |
| Task completion tercermin di seluruh task views | PASS | `groupTasksForList`, `sortTasks`, `tasks.test.ts` baris 192/230; Beranda memakai `homeUpcomingTasks` dari state yang sama; M3: `crossFeature.test.ts` M3-1, E2E M3-A3a, M3-A3b, M3-A4a, M3-A4b |
| Subject rename tercermin di task dan schedule | PASS | `subjects.test.ts` baris 109; M3: `crossFeature.test.ts` M3-2, E2E M3-B1a..M3-B4d (10 check) |
| Archived subject tidak tersedia untuk entri baru, referensi historis valid | PASS | `subjects.test.ts` baris 150; `schedule.test.ts` baris 305; `tasks.test.ts` baris 293; `taskSubjectOptions`; M3: `crossFeature.test.ts` M3-3, E2E M3-C1..M3-C4b (8 check) |
| Schedule update tercermin di Beranda dan agenda | PASS | `schedule.test.ts` baris 217 (`agenda harian, mingguan, dan nextClass memakai shared study rules`); `study.ts` `nextClass`/`classesForDay`; M3: `crossFeature.test.ts` M3-4, E2E M3-D1a..M3-D1c (3 check) |
| Transaction update tercermin di wallet balances | PASS | `m4b.test.ts` baris 401; `finance.test.ts` baris 560; M3: `crossFeature.test.ts` M3-5, M3-6, E2E M3-E1..M3-E4, M3-F1a, M3-F1b |
| Transaction update tercermin di budget | PASS | `m4c.test.ts` baris 813; `budgetUsage`; M3: `crossFeature.test.ts` M3-5, M3-6, E2E M3-E3, M3-E4, M3-F2b |
| Transaction update tercermin di monthly report | PASS | `m4c.test.ts` baris 529/813; `monthlyReportData`; M3: `crossFeature.test.ts` M3-5, M3-6, M3-7, E2E M3-E1b, M3-E4, M3-F2b, M3-G1..M3-G3 |
| Transfer tidak dihitung income/expense | PASS | `m4b.test.ts` baris 312; `m4c.test.ts` baris 595 (`transfer exclusion`); M3: `crossFeature.test.ts` M3-6, E2E M3-F1a, M3-F1b, M3-F2a, M3-F2b |
| Category rename tercermin di historical report | PASS | `m4c-chart.test.ts` baris 332; `m4c.test.ts` baris 572; M3: `crossFeature.test.ts` M3-7, E2E M3-G1..M3-G3 |
| Account switching tidak membocorkan data akun sebelumnya | PASS | `integrity.test.ts` baris 470; `m4b.test.ts` baris 757; `finance.test.ts` baris 395; `auth` E2E `AUTH-11d/11e/12`; `scopeState`; M3: `crossFeature.test.ts` M3-8, E2E M3-H1..M3-H13, M3-I4..M3-I6c |
| Logout tidak meninggalkan scoped state akun sebelumnya | PASS | `scopeState(raw, null)` mengosongkan seluruh koleksi; `CommitQueue.setSession(null)`; `tests/phase5b.test.ts` concurrency 7-9; `AUTH-09/10` E2E; M3: `crossFeature.test.ts` M3-8, E2E M3-H1..M3-H13, M3-I2, M3-I2b, M3-I3, M3-I3b |

Catatan (update 28 Desember 2026, M3): test integrasi di atas adalah unit/contract test shared core dan store state; E2E device yang tersedia sekarang termasuk `mobile/e2e/flows/m3-cross-feature.mjs` (run final `2026-12-28T10-24-15-796Z`: 70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error pada `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`), yang mencakup task update/completion, rename pelajaran, arsip pelajaran, update jadwal, update transaksi, transfer internal, rename kategori, logout/ganti akun, dan regresi M2; selain `regression.mjs` (Beranda, Tugas, Jadwal, Uang, Pengaturan) dan `auth.mjs`.
- Update 28 Desember 2026 (M4): edit transaksi lintas bulan (`REP-06`/`QA-13-CROSSMONTH`) sudah diverifikasi E2E di perangkat oleh `mobile/e2e/flows/m4-crossmonth.mjs` (Run ID `2026-12-28T14-44-15-334Z`: 20 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error pada `gitHead 74ab76ddccea0bb948e4c5ae381020a695ef7fb9`, `dirty=false`), sehingga `QA-13-CROSSMONTH` menjadi `IMPLEMENTED`. Detail: `PHASE6B_M4_REPORT.md`.

## 5.
Backend readiness audit (untuk Phase 7A dan 7B)

### 5.1 Kontrak dan implementasi yang ada

| Kontrak | Lokasi | Isi / perilaku | Kesiapan |
| --- | --- | --- | --- |
| `StorageRepository` | `src/application/ports.ts` | `load(): Promise<LoadResult>`, `save(state): Promise<boolean>`, `moveCorruptAside()`, `backupText()`, `corruptRaw()` | Cukup untuk SQLite Phase 7A. `save` seluruh `AppState` (data + `syncQueue`) wajib atomik; error detail hanya boolean + `LoadResult.message`. |
| `AuthAdapter` | `src/core/auth/types.ts` | `kind`, `google`, `currentUser`, `init`, `onChange`, `signIn`, `signUp`, `signOut`, `resetPassword` | Cukup untuk email/password dasar; perlu ekstensi untuk `sendEmailVerification`, Google Sign-In, dan account linking (PRD `AUTH-03`, `AUTH-06`). |
| `PendingOperationRepository` | tidak ada port terpisah | Antrean adalah `AppState.syncQueue: SyncOperation[]`, ikut dipersist atomik bersama data lewat `StorageRepository.save`. | Cukup untuk penyimpanan; belum ada API ack/fail/prune/retry di core untuk sync worker. |
| `SyncTransport` | `src/application/ports.ts` | `push(ownerUid, operations): Promise<SyncAck[]>` | Minimal push saja; belum ada pull/download/cursor/conflict payload. Perlu diperluas untuk Phase 7B. |
| `CommitQueue` | `src/application/commitQueue.ts` | Serialisasi commit, re-plan intent saat retry, pengikatan `uid` + `generation` sesi, blokir saat data corrupt, `pendingRetry` tunggal. | Siap dipakai; 13 skenario concurrency diuji di `tests/phase5b.test.ts`. |
| `planCommit` / `guardOwnership` / `diffOperations` | `src/core/commit.ts` | Candidate murni, validasi kepemilikan, pembuatan `SyncOperation` dengan `operationId`, `localSequence`, `state` pending. | Siap untuk local commit; belum ada kompaksi operasi. |
| `scopeState` / `activeUser` / `findOwned` | `src/core/access.ts` | Proyeksi per `ownerUid` untuk seluruh koleksi bisnis, user, `walletSetupsByOwner`, dan `syncQueue`. | Lengkap. |
| `migrateState` | `src/core/migrate.ts` | Migrasi v1 -> v2 idempoten, validasi row, nominal, overflow agregat; `corrupt` untuk data tidak sah; legacy residue. | Lengkap untuk core; native belum menampilkan `corrupt`/`persisted=false`. |
| `IdGenerator` / `nativeIdGenerator` | `src/application/ports.ts`, `mobile/src/platform/idGenerator.ts` | UUID v4 dari `expo-crypto`. | Lengkap. |
| Memory adapters | `mobile/src/platform/{memoryStorageRepository,memoryAuth}.ts` | `createMemoryStorageRepository` (clone + `failNextSave`), `createDevelopmentAuth`. | Development only. |

### 5.2 Kesimpulan kesiapan
- **Phase 7A (SQLite Persistence & Firebase Authentication)**: kontrak `StorageRepository` dan `AuthAdapter` **cukup sebagai titik integrasi** tanpa mengubah screen.
  Pekerjaan 7A: implementasi SQLite `StorageRepository` yang memenuhi `save` atomik (satu transaksi untuk data bisnis + `syncQueue`), pemulihan data/`persisted`/`legacyAvailable`, backup/corrupt UI, dan adapter Firebase Auth production.
  STATUS 29 Desember 2026: sudah diimplementasikan di branch `phase-7a/sqlite-firebase-auth` (SQLite repository, DevicePreferences SQLite, Firebase Auth native adapter, F-7A-01..04, wiring default development SQLite); bukti lengkap di `PHASE7A_REPORT.md`.
  Temuan M1 di atas tetap menjadi catatan historis dan tidak dihapus.
- **Phase 7B (Firestore Synchronization & Security Rules)**: kontrak saat ini **belum cukup** untuk sinkronisasi penuh tanpa ekstensi: `SyncTransport` perlu pull/download, ack lifecycle, dan penanganan konflik; `SyncOperation` perlu mempertimbangkan `baseVersion`/`deviceId` (sketsa PRD bagian 7) dan pruning operasi yang sudah berhasil; kebijakan konflik `OQ-12` harus diputuskan sebelum implementasi.
  STATUS 29 Desember 2026: sudah diimplementasikan di branch `phase-7b/firestore-sync` (ekstensi kontrak, `DeviceState`, sync engine, adapter Firestore, `firestore.rules`, UI `/sync`); bukti lengkap di `PHASE7B_REPORT.md`.
  Temuan M1 di atas tetap menjadi catatan historis dan tidak dihapus.

### 5.3 Risiko yang diidentifikasi

| Risiko | Temuan saat ini | Mitigasi yang sudah ada | Kebutuhan berikutnya |
| --- | --- | --- | --- |
| Duplicate writes | ID draf stabil + `upsertById` + `operationId`; double-tap test lulus | `draftId` per form, `saving` guard, test double-tap | Server/7B harus dedupe berbasis `operationId`; queue belum dipangkas |
| Partial commits | `save(state)` menerima state utuh; memory repo atomic; SQLite belum ada | `planCommit` membentuk candidate utuh, `CommitQueue` hanya mengubah state setelah `save` true | Implementasi SQLite wajib transaksi tunggal + test crash/rollback |
| Lost updates | Belum ada `baseVersion` / pemeriksaan versi pada `SyncOperation` | `updatedAt` entity | Putuskan mekanisme versi/konflik di 7B (OQ-12) |
| Account switching race | `CommitQueue.setSession` menaikkan generation; antrean sesi lama ditolak; `scopeState` memproyeksikan | Test concurrency 7-9, auth E2E | Sync worker 7B juga harus bind `ownerUid` + generation |
| Stale session | `auth.onChange(null)` memicu `setSession(null)`, `pendingRetry` dibersihkan; UI menampilkan `Sesi berakhir` | `NativeStoreProvider`, CommitQueue | Token/izin server 7A/7B |
| Corrupted local storage | `migrateState` mengembalikan `corrupt`; native mengabaikan `message`/`raw`/`persisted` | `CommitQueue` blocked mencegah menimpa | Tambahkan `storageIssue`/backup UI native sebelum 7A |
| Offline operation replay | `syncQueue` ada di state dan ikut tersimpan bersama data; `SyncOperation` punya `operationId`, `localSequence`, `retryCount`, `lastError` | Field tersedia, migrasi mempertahankan queue | Ack/prune dan replay worker di 7B |
| Financial integrity | `assertWalletProjection`, `financialAggregateError`, transfer exclusion, owner check | 127 native tests termasuk `integrity` dan `m4b/m4c` | Server-side validation 7B (NFR-02) |
| Data migration | `migrateState` v1 -> v2 idempoten, validasi dan residue | Tests di `mobile/tests/integrity.test.ts`/`core` | Skema SQLite + backup sebelum migrasi di 7A |
| Synchronization conflict | Belum ada kebijakan final (OQ-12) | Tidak ada | **Keputusan arsitektur diperlukan sebelum 7B**; jangan memilih sepihak |

### 5.4 Keputusan arsitektur yang diperlukan sebelum implementasi fitur
1.
Penyimpanan preferensi tema: apakah `ThemeProvider` membaca/menulis `AppState.settings.themePreference` lewat store, atau ada sumber preferensi terpisah.
Rekomendasi: jadikan `AppState.settings.themePreference` sumber utama (paritas web) dan susun ulang urutan provider.
2.
S-23 Profil awal: layar `/profileSetup` native mengikuti web (Nama panggilan, pilihan Siswa/Mahasiswa, penjelasan istilah), memakai `saveProfile`; entry point dari `/settings`.
3.
Filter tugas pelajaran: tambahkan di native sesuai web (`Filter` sheet atau chip), tetap menggunakan `activeSubjects` dan `taskSubjectOptions`.
4.
Pending ops UI: tampilkan jumlah/daftar pending read-only secara jujur di settings (tanpa klaim synced) sebelum sync worker 7B.
5.
Logout pending policy (`OQ-07`): apakah dialog logout menampilkan jumlah pending dan menawarkan tetap keluar/batal.
6.
Corrupt storage recovery: tambahkan state dan tombol backup di native sebelum SQLite (port perilaku `storageIssue` dari web).
7.
Ekstensi `AuthAdapter` dan `SyncTransport`/`SyncOperation` untuk Phase 7A/7B.

## 6.
Cross-feature and integrity findings detail

- Saldo bukan angka tersinkron: seluruh UI memakai `walletBalances`/`balanceOf`/`walletSetupFor` dari shared core; tidak ditemukan perhitungan saldo terpisah di komponen.
- Laporan bulanan memakai `monthlyReportData` (summary, budget, progress, breakdown, weekly trend) dan bukan menghitung ulang di UI.
- Transfer masuk riwayat sebagai `kind: 'transfer'`, tidak masuk `income`/`expense` summary, budget, breakdown, atau trend.
- Saldo awal disimpan di `walletSetupsByOwner[uid]` dan dikecualikan dari laporan/anggaran.
- Kategori diarsipkan tetap muncul di laporan historis; fallback `Tanpa kategori` untuk kategori hilang.
- ID draf stabil per form (`useState(() => nativeIdGenerator.next())`) mencegah duplikasi saat retry/double-tap.
- `CommitQueue` menolak operasi sesi lama dan mempertahankan state committed saat `save` gagal; UI menampilkan `Belum tersimpan` dengan `Coba lagi`.

## 7.
Fitur yang tersedia di web tetapi belum di native

| Web | Native | Status |
| --- | --- | --- |
| ProfileSetupScreen (`/profileSetup`) | Tidak ada | Gap Phase 6B M2 |
| ReminderScreen (`/reminders`) | Tidak ada | Deferred Phase 7C (notifikasi) |
| SyncScreen (`/sync`) | Tidak ada | Deferred Phase 7B (sync); settings hanya teks statis jujur |
| ThemeScreen yang menulis `state.settings.themePreference` | `ThemeSwitcher` hanya state lokal | Gap Phase 6B M2 |
| Filter pelajaran pada daftar tugas | Hanya filter status | Gap Phase 6B M2 |
| Peringatan pending saat logout | Tidak ada | Gap Phase 6B M2 (readiness 7A) |
| `storageIssue` untuk data corrupt/persisted=false | Tidak ada | Gap Phase 6B M2/M5 (readiness 7A) |
| Pilihan siswa/mahasiswa terlihat di settings sebagai nilai | Tag statis `Akun pengembangan`, default mahasiswa | Bergantung S-23 |

Catatan status per 28 Desember 2026 (tanpa menghapus temuan M1 di atas): baris `ProfileSetupScreen`, `ThemeScreen`, `Filter pelajaran`, `Peringatan pending saat logout`, `storageIssue`, dan `Pilihan siswa/mahasiswa` sudah ditutup pada Phase 6B M2-A/M2-B/M2-C (lihat `PHASE6B_M2_REPORT.md` dan update di bagian atas). Item yang masih terbuka tetap `ReminderScreen` (Phase 7C), `SyncScreen` (Phase 7B), dan handoff backend (Phase 7A/7B) yang spesifikasinya ada di `PHASE7A_BACKEND_SPEC.md` dan `PHASE7B_SYNC_SPEC.md`.

Catatan status per 29 Desember 2026: `ReminderScreen` ditutup pada Phase 7C (lihat `PHASE7C_REPORT.md`; tap notifikasi di perangkat terblokir bug Expo Go 58.0.7); `SyncScreen` ditutup pada Phase 7B (lihat `PHASE7B_REPORT.md`).

## 8.
Test strategy dan acceptance criteria checklist M1

Strategi test yang direkomendasikan untuk milestone berikutnya:
- Unit/contract test shared core (`npm test`, `mobile/tests/*.test.ts`) untuk setiap perubahan domain/store.
- Targeted E2E ADB pada MuMuPlayer dengan explicit serial + per-device lock + run-scoped evidence: `regression.mjs` untuk navigasi, `auth.mjs` untuk auth, `smoke.mjs`, `m4c-chart.mjs --suite=fixture` untuk laporan.
- Setiap gap yang diperbaiki harus punya assertion stabil berbasis `testID`/state persisten, bukan snackbar sementara.
- Evidence tidak boleh dihitung ganda: hasil final dihitung per suite/ case terbaru; run gagal/tercampur dicatat terpisah.

Acceptance criteria M1 (checkpoint ini):
- Requirement traceability matrix lengkap untuk seluruh area pada instruksi (task, schedule/subjects, finance, settings/system states, auth/profile, cross-feature, backend readiness).
- Setiap requirement memiliki requirement ID, deskripsi, source PRD, native screen, domain command, application port, current implementation, existing test coverage, missing functionality, dependency, recommended action, dan klasifikasi.
- Backend readiness audit mencakup seluruh kontrak di bagian 8 instruksi.
- Implementasi plan M1-M5, effort estimate, keputusan arsitektur, dan exit criteria tersedia.
- Tidak ada perubahan production source pada checkpoint ini.

## 9.
Referensi dokumen

- Requirement matrix: `PHASE6B_REQUIREMENT_TRACEABILITY.md`
- Rencana implementasi: `PHASE6B_IMPLEMENTATION_PLAN.md`
- Checkpoint: `PHASE6B_CHECKPOINT.md`
- Baseline Phase 6A: `PHASE6A_FINAL_REPORT.md`, `PHASE6A_M5_REPORT.md`
- Panduan mobile E2E: `mobile/e2e/README.md`
- Roadmap: Phase 6B (Native Feature Integration & Backend Readiness), Phase 7A (SQLite Persistence & Firebase Authentication), Phase 7B (Firestore Synchronization & Security Rules), Phase 7C (Android Notifications), Phase 8 (Android QA & APK Release)
