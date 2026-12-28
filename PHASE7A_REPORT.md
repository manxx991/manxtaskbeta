# PHASE7A_REPORT.md - Phase 7A SQLite Persistence & Firebase Authentication

## 1.
Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 29 Desember 2026 (sesi mulai 29 Desember 2026 00:30 WIB)
- Branch: `phase-7a/sqlite-firebase-auth` (dibuat dari `842004eba089077e1af23ac571a6c26314d27e8e` pada `main`; tidak ada push, tidak ada tag)
- Baseline/tag: `phase-6a-complete` = `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (objek annotated tag `f7bf694b7fb083e93b998425bd493bf26b49126b`)
- HEAD kode final untuk seluruh bukti host/E2E/benchmark: `e9ed145e4a8b59e7d93065fa72b086c0e869dbfe` (`test(e2e): add Phase 7A persistence, corrupt recovery, benchmark, and Firebase Auth flows`)
- Commit dokumentasi Phase 7A dibuat di atas `e9ed145`; hash commit dokumentasi tidak dapat ditulis di dalam file yang ikut di-commit oleh commit tersebut.
Hash final ada di output jawaban akhir dan dapat dibaca dengan `git log -1 --format="%H %s"`.
- Primary QA device: MuMuPlayer `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, XiaoMi `M2007J17C`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7 build 472)
- Status: **Phase 7A (SQLite Persistence & Firebase Authentication) SELESAI untuk development milestone; rekomendasi GO untuk review Phase 7A.**
- Bukan production-ready: build produksi tetap `ProductionGuard` fail-closed, Phase 7B/7C/8 belum dikerjakan, OQ belum diputuskan.

## 2.
Ringkasan eksekutif

- **Deliverable A-G selesai:**
  - A.
SQLite `StorageRepository` native (`mobile/src/platform/sqliteStorageRepository.ts`, `sqliteSchema.ts`).
- B.
`DevicePreferencesRepository` SQLite (`mobile/src/platform/sqliteDevicePreferences.ts`) dan wiring `ThemeProvider` di luar `NativeStoreProvider`.
- C.
Firebase Auth native adapter (`mobile/src/platform/firebaseAuth.ts`, `nativeAuth.ts`, `authMode.ts`).
- D.
Perbaikan `F-7A-01`, `F-7A-02`, `F-7A-03`, `F-7A-04` + test regresi.
- E.
Composition root default SQLite dengan saklar `EXPO_PUBLIC_STORAGE_MODE=memory` untuk E2E lama/fault injection; `ProductionGuard` tetap fail-closed.
- F.
Unit/contract/integration test + E2E MuMuPlayer + benchmark NFR-06.
- G.
Dokumentasi (laporan ini + update dokumen status).
- **Host verification pada HEAD `e9ed145` (`dirty=false`):**
  - Web: `npm test` **74/74 PASS**, boundary **165 file (51 src + 114 mobile/src), 0 siklus**, SVG guard **114 file 0 pelanggaran**; `node scripts/check-boundaries.mjs` exit 0; `npx tsc -b` exit 0; `npm run build` exit 0 (`index-C6VgGLGR.js` 376.62 kB); `npm run test:auth:emulator` **15/15 PASS**.
  - Mobile: `npx tsc --noEmit` exit 0; unit test **300/300 PASS di 24 file**; `npx expo install --check` -> `Dependencies are up to date`; `npx expo-doctor` **20/20 checks passed** (percobaan pertama gagal jaringan `ConnectTimeoutError exp.host:443`, percobaan kedua lulus); `npm run test:charts` PASS; node smoke harness **14/14 PASS**; `npx expo export --platform android` exit 0 (`entry-effef857e9a7db8716ac99c9a6d6ccb9.hbc`, 3.715.129 byte); SHA-256 logo identik baseline.
- **E2E MuMuPlayer final pada `e9ed145` (`dirty=false`):** 18 run, total **339 PASS, 0 FAIL, 6 NOT VERIFIED (visual), 0 runtime error**.
  - 4 flow baru Phase 7A: `phase7a-persistence` **17 PASS**, `phase7a-corrupt` **11 PASS**, `phase7a-benchmark` **10 PASS**, `phase7a-firebase-auth` **10 PASS** = **48 PASS, 0 FAIL, 0 NV, 0 runtime error**.
  - 14 run suite lama: regression 13, smoke 10 + 3 NV, auth core 22, auth branding 16, m4c-chart fixture 24 + 3 NV, m4-crossmonth 20, m2c pending 11, m2c storage 19, m2c layout 7, m3 cross-feature 70, m2a setup 23, m2a responsive 15, m2b main 30, m2b responsive 11 = **291 PASS, 0 FAIL, 6 NV, 0 runtime error**.
- **Benchmark NFR-06 di MuMuPlayer:** save median **4.536 ms**, save p95 **6.674 ms**, load median **15.656 ms**, load p95 **27.556 ms**, ukuran DB **344.064 byte**; kriteria median dan p95 <= 1.000 ms **terpenuhi**.
Ukuran sampel 20 save + 20 load setelah 5 pemanasan.
Perangkat fisik: **TIDAK DIUKUR** (tidak ada perangkat fisik terhubung; MuMuPlayer adalah perangkat QA utama).
- **Temuan F-7A-01..F-7A-04 sudah diperbaiki dan diuji** (lihat bagian 3.4).
- **OQ-01, OQ-04, OQ-06, OQ-07, OQ-12, OQ-13, OQ-14 tetap BELUM DIPUTUSKAN** - perilaku default mengikuti spesifikasi M5 (bagian 11).
- Kesimpulan: **GO untuk review/approval Phase 7A**; Phase 7B (Firestore sync/rules), 7C (notifikasi), dan 8 (APK) belum dikerjakan.

## 3.
Lingkup dan metode

### 3.1 Lingkup yang dikerjakan (A-G)

- **A.
SQLite `StorageRepository` native:**
  - `mobile/src/platform/sqliteSchema.ts`: PRAGMA, skema `kv`/`meta`/`device_preferences`, `ensureSqliteSchema` idempoten via `PRAGMA user_version`, helper transaksi (`writeKvAtomic`, `deleteKvAtomic`).
- `mobile/src/platform/sqliteStorageRepository.ts`: `createSqliteStorageRepository(getExecutor)` mengimplementasikan `load/save/moveCorruptAside/backupText/corruptRaw` (`src/application/ports.ts:20-26`), paritas `src/infrastructure/web/storageRepository.ts:45-131` + `migrateState` (`src/core/migrate.ts:163-264`).
- `mobile/src/platform/expoSqliteExecutor.ts`: membungkus `SQLiteDatabase` dari `expo-sqlite`.
- `src/core/storageKeys.ts`: konstanta kunci bersama (`manxtask.v2`, `manxtask.v1`, `manxtask.v1.backup`, `manxtask.v2.backup`) + `isCorruptStateText`, `selectBackupText`, `selectCorruptRaw`.
- **B.
`DevicePreferencesRepository` SQLite:**
  - `mobile/src/platform/sqliteDevicePreferences.ts`: tabel `device_preferences`, key `themePreference`, normalisasi via `normalizeThemePreference` (`src/core/theme/tokens.ts:80-82`).
- `mobile/src/app/_layout.tsx`: default runtime memakai SQLite untuk storage + device preferences; `ThemeProvider` tetap membungkus `NativeStoreProvider`.
- `mobile/src/theme/preferencePersistence.ts` + `mobile/src/theme/ThemeProvider.tsx`: F-7A-03, error simpan skema aman + retry (`theme-retry-save`).
- **C.
Firebase Auth native:
** `mobile/src/platform/firebaseAuth.ts` (`createFirebaseAuthNative`), `authMode.ts` (`planNativeAuth`), `nativeAuth.ts` (`loadFirebaseAuthSdk`, `createNativeAuth`).
- **D.
F-7A-01..04:** `src/infrastructure/web/storageRepository.ts`, `mobile/src/theme/ThemeProvider.tsx`, `mobile/src/features/storage/logoutPolicy.ts`, `mobile/src/store/NativeStoreProvider.tsx`, `mobile/src/app/settings.tsx`.
- **E.
Wiring:**
  - `mobile/src/platform/nativeRuntime.ts`: `createNativeRuntime` (default SQLite; `EXPO_PUBLIC_STORAGE_MODE=memory` -> memory adapter untuk E2E lama/fault injection).
- `mobile/src/platform/storageMode.ts`: `resolveNativeStorageMode`.
- `mobile/src/store/NativeStoreProvider.tsx`: prop `storageMode`, `corruptStorageForDevelopment`, `isDevelopmentAuth`, `readCorruptBackup`, `startFreshAfterCorrupt`, `simulateCorruptSqlite`; signOut memakai `performExplicitSignOut`.
- `mobile/src/features/storage/StorageIssueScreen.tsx`: tombol `Bagikan cadangan mentah` (React Native `Share`) dan `Mulai dari data kosong` (konfirmasi eksplisit; backup dulu) untuk kondisi corrupt.
- `mobile/src/app/settings.tsx`: label mode dinamis (memory vs SQLite), teks data contoh dinamis, error/retry tema, tombol diagnostik SQLite (`simulate-corrupt-sqlite`, `check-corrupt-backup`, `open-storage-bench`), catch error logout.
- `mobile/src/app/auth/login.tsx`, `register.tsx`, `profileSetup.tsx`: notice auth in-memory memakai `isDevelopmentAuth` (jujur saat storage SQLite + dev auth).
- **F.
Test/benchmark/E2E:** lihat bagian 4 dan 5.
- **G.
Dokumentasi:** laporan ini + update `PHASE6B_CHECKPOINT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `README.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`, `mobile/e2e/README.md`.

Tidak dikerjakan (sesuai batasan): ekstensi `SyncTransport`/`SyncOperation`, Firestore, sync worker, pruning, `/sync` (S-26), Firestore Security Rules, OQ-12 conflict, notifikasi (S-25), APK/Gradle (Phase 8), perubahan PRD/design, tag `phase-6b-complete`, push.

### 3.2 Metode

- Membaca `PHASE7A_BACKEND_SPEC.md` lengkap, `PHASE6B_M5_REPORT.md` (bagian 5-7, 13), `ARCHITECTURE.md` bagian 5-7, `ADR-002-native-technology-stack.md`, PRD 6.11-6.13/7/8/10, dan kode kontrak yang dirujuk.
- Implementasi adapter dengan seam yang dapat diuji:
  - SQLite: antarmuka `SqliteExecutor` minimal; unit test memakai driver nyata `node:sqlite` (`DatabaseSync`) di Node v24.21.0 sehingga transaksi, rollback, WAL, `PRAGMA user_version`, dan reopen file DB benar-benar diuji.
Driver test mendukung injeksi kegagalan (`throwOnKvWrite`, `throwOnPreferenceWrite`, `throwOnCommit`, `throwAfterCommit`, `throwOnBegin`).
- Firebase Auth: `NativeAuthSdk` diinjeksi; unit test memakai fake SDK deterministik (tanpa native module).
- Web `webStorageRepository` diuji di Node dengan polyfill `localStorage` (sama seperti `tests/phase4.test.ts`).
- E2E MuMuPlayer memakai runner existing (exclusive per-device lock, evidence run-scoped, report JSON dengan `gitHead`/`git.dirty`, logcat `--pid`), ditambah flow baru `mobile/e2e/flows/phase7a-*.mjs`.
Flow lama dijalankan dengan Metro `EXPO_PUBLIC_STORAGE_MODE=memory` karena bergantung pada memory adapter, fault injection, dan fixture dev; flow Phase 7A dijalankan dengan Metro default SQLite.
- Semua run final dijalankan pada commit bersih `e9ed145` (`dirty=false`).
Run dirty awal (sebelum commit) tidak dihitung sebagai bukti final.

### 3.3 Dependency yang ditambahkan (sesuai izin)

| Paket | Versi | Perintah | Bukti |
| --- | --- | --- | --- |
| `expo-sqlite` | `~58.0.20` | `cd mobile && npx expo install expo-sqlite @react-native-async-storage/async-storage` | `mobile/package.json`; `mobile/node_modules/expo/bundledNativeModules.json`; plugin `expo-sqlite` ditambahkan otomatis ke `mobile/app.json` |
| `@react-native-async-storage/async-storage` | `2.2.0` | idem | `mobile/package.json`; versi bundled Expo SDK 58 |
| `firebase` (JS SDK) | `^13.5.1` (terpasang 13.5.1) | `cd mobile && npm install firebase@^13.5.1` | `mobile/package.json`; sama dengan root `package.json:17` |

Tidak ada dependency lain yang ditambahkan.
`@react-native-firebase/*`, `expo-secure-store`, dan library Google Sign-In/notifikasi tidak dipasang.

### 3.4 Ringkasan implementasi F-7A-01..F-7A-04

| ID | Masalah | Perbaikan | Test regresi |
| --- | --- | --- | --- |
| F-7A-01 | `moveCorruptAside()` web hanya menghapus `STORAGE_KEY` (`manxtask.v2`), tidak `LEGACY_KEY` (`manxtask.v1`). | `src/infrastructure/web/storageRepository.ts:133-159` menghapus kunci sumber yang benar-benar dipindahkan (`fromStorage ? STORAGE_KEY : LEGACY_KEY`) dan memverifikasi read-back backup. | `tests/phase4.test.ts` ("F-7A-01: data rusak v1 dipindahkan ke cadangan lalu kunci v1 dihapus"); contract test SQLite (`F-7A-01 moveCorruptAside menghapus sumber v1`) |
| F-7A-02 | `backupText()`/`corruptRaw()` web tidak pernah membaca `CORRUPT_BACKUP_KEY`; `corruptRaw()` mengembalikan state baru setelah `startFreshAfterCorrupt`. | `src/core/storageKeys.ts` (`selectBackupText`, `selectCorruptRaw`); `src/infrastructure/web/storageRepository.ts:109-131`; backup lama yang berbeda dirotasi ke `manxtask.v2.backup.<timestamp>` sebelum ditimpa. | `tests/phase4.test.ts` ("F-7A-02: corruptRaw dan backupText membaca CORRUPT_BACKUP_KEY setelah data valid ditulis", "F-7A-01/F-7A-02: backup lama yang berbeda dipertahankan sebagai generasi sebelum ditimpa"); contract test web+SQLite |
| F-7A-03 | `ThemeProvider` mengabaikan hasil `preferences.save()`. | `mobile/src/theme/preferencePersistence.ts` (`persistThemePreference`, `THEME_PREFERENCE_SAVE_ERROR`); `ThemeProvider.tsx` menyimpan `preferenceSaveError` dan `retrySavePreference`; `/settings` menampilkan error aman + tombol `Coba simpan tema lagi`. | `mobile/tests/devicePreferences.test.ts` (3 test F-7A-03: false/reject/retry/normalisasi) |
| F-7A-04 | Rejection `auth.signOut()` tidak ditangkap di `NativeStoreProvider.signOut` dan `settings.runLogout`. | `mobile/src/features/storage/logoutPolicy.ts:135-153` (`performExplicitSignOut`, memakai `mapAuthError`); `NativeStoreProvider.tsx:530-538` (snackbar error); `settings.tsx:75-86` (catch + notify). | `mobile/tests/authSession.test.ts` ("performExplicitSignOut: sukses dan gagal dipetakan tanpa unhandled rejection") |

## 4.
Tabel semua suite final

Semua run di bawah memakai `gitHead e9ed145e4a8b59e7d93065fa72b086c0e869dbfe` dan `dirty=false` kecuali disebut lain.
Log host ada di `.scratch/phase7a/` (gitignored, tidak di-commit).

### 4.1 Host web (dari `D:\ManxTask`)

| Perintah persis | Output ringkas (baris nyata) | Exit code | Log |
| --- | --- | --- | --- |
| `npm test` | `ℹ tests 74`; `ℹ pass 74`; `ℹ fail 0`; `info: Import graph: 165 file (51 src + 114 mobile/src), 0 siklus`; `info: SVG security guard: 114 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (165 file, 165 modul diperiksa).` | 0 | `.scratch/phase7a/web-npm-test.log` |
| `node scripts/check-boundaries.mjs` | `info: Import graph: 165 file (51 src + 114 mobile/src), 0 siklus`; `info: SVG security guard: 114 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (165 file, 165 modul diperiksa).` | 0 | `.scratch/phase7a/web-boundaries.log` |
| `npx tsc -b` | (tidak ada output; tanpa error) | 0 | `.scratch/phase7a/web-tsc.log` |
| `npm run build` | `✓ built in 694ms`; `dist/assets/index-C6VgGLGR.js 376.62 kB │ gzip: 105.79 kB`; `dist/assets/index-IlUqqkJj.css 29.18 kB │ gzip: 6.62 kB`; `dist/assets/index.esm-DCm4AfMQ.js 88.68 kB`; `dist/assets/index.esm-IPIx4-7L.js 29.73 kB`; `dist/assets/index.esm-QRxiprgp.js 0.14 kB`; `dist/index.html 0.46 kB` | 0 | `.scratch/phase7a/web-build.log` |
| `npm run test:auth:emulator` | `ℹ tests 15`; `ℹ pass 15`; `ℹ fail 0`; `+  Script exited successfully (code 0)`; `i  emulators: Shutting down emulators.` | 0 | `.scratch/phase7a/web-auth-emulator.log` |

Rincian test web: `tests/core.test.ts` 9, `tests/phase4.test.ts` 31, `tests/phase5b.test.ts` 32, `tests/tokens.test.ts` 2 = 74.

### 4.2 Host mobile (dari `D:\ManxTask\mobile`)

| Perintah persis | Output ringkas (baris nyata) | Exit code | Log |
| --- | --- | --- | --- |
| `npx tsc --noEmit` | (tidak ada output; tanpa error) | 0 | `.scratch/phase7a/mobile-tsc.log` |
| `bash .scratch/run-mobile-tests.sh` (dari root; loop `tests/*.test.ts`, rolldown bundling lalu `node --test`) | 24 file, total `ℹ tests 300`, `ℹ pass 300`, `ℹ fail 0`; `MOBILE_TSC:0` | 0 | `.scratch/phase7a/mobile-tests.log` |
| `npx expo install --check` | `Dependencies are up to date` | 0 | `.scratch/phase7a/mobile-expo-check.log` |
| `npx expo-doctor` | Percobaan 1: `18/20 checks passed.
2 checks failed.
` dengan `ConnectTimeoutError ...
exp.host:443`; percobaan 2: `Running 20 checks on your project...
` lalu `20/20 checks passed.
No issues detected!` | 1 (percobaan 1, gagal jaringan); 0 (percobaan 2) | `.scratch/phase7a/mobile-doctor.log` (hasil percobaan 2) |
| `npm run test:charts` | `PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount.` | 0 | `.scratch/phase7a/mobile-charts.log` |
| `../node_modules/.bin/rolldown scripts/smoke-node.ts --format esm --platform node -o ../.scratch/smoke-node.mjs` lalu `node ../.scratch/smoke-node.mjs` | `SUMMARY 14/14 PASS, 0 FAIL`; `FACTS {...}` | 0 | `.scratch/phase7a/mobile-smoke.log` |
| `npx expo export --platform android` | `Android Bundled 58805ms node_modules\expo-router\entry.js (1482 modules)`; `_expo/static/js/android/entry-effef857e9a7db8716ac99c9a6d6ccb9.hbc (3.7MB)`; `metadata.json (2KB)`; `Exported: dist` | 0 | `.scratch/phase7a/mobile-export.log` |
| `sha256sum logo/ManxTask.png mobile/assets/branding/logo-full.png mobile/assets/branding/logo-mark.png` | `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae` untuk `logo/ManxTask.png` dan `logo-full.png`; `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3` untuk `logo-mark.png` (identik baseline) | 0 | `.scratch/phase7a/logo-sha256.log` |

Rincian 24 file unit mobile (total 300): authMode 8, authSession 5, crossFeature 8, devicePreferences 15, finance 14, firebaseAuthNative 13, integrity 10, m4b 19, m4c 24, m4c-chart 10, profile 5, reminders 10, schedule 11, sqliteStorageRepository 11, storageBenchmark 5, storageContract 30, storageFailure 7, storageMigration 6, storageState 29, subjects 9, svg-security-guard 4, syncQueueAtomicity 3, taskFilter 28, tasks 16.

Ukuran `.hbc` final: `entry-effef857e9a7db8716ac99c9a6d6ccb9.hbc`, **3.715.129 byte** (3.7MB).

### 4.3 E2E baru Phase 7A (MuMuPlayer, `gitHead e9ed145`, `dirty=false`)

Semua perintah dijalankan dari `D:\ManxTask` dengan `--serial=127.0.0.1:16384`.
Untuk flow SQLite, Metro dijalankan tanpa `EXPO_PUBLIC_STORAGE_MODE=memory`; untuk `phase7a-firebase-auth`, Metro dijalankan dengan env Firebase + Auth Emulator (`http://10.0.2.2:9099`), emulator di host `127.0.0.1:9099`.

| Suite | Perintah persis | Run ID | gitHead | dirty | PASS/FAIL/NV | runtimeErrors | Durasi | Report JSON | Log | Exit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| phase7a-persistence | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-persistence.mjs --serial=127.0.0.1:16384` | `2026-12-28T20-33-17-393Z` | `e9ed145` | false | **17 / 0 / 0** | 0 | 690.1 s (11m 30.2s) | `.scratch/adb-qa/reports/phase7a-persistence-2026-12-28T20-33-17-393Z.json` | `.scratch/phase7a/e2e-phase7a-persistence.log` | 0 |
| phase7a-corrupt | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-corrupt.mjs --serial=127.0.0.1:16384` | `2026-12-28T20-44-48-063Z` | `e9ed145` | false | **11 / 0 / 0** | 0 | 512.6 s (8m 32.6s) | `.scratch/adb-qa/reports/phase7a-corrupt-2026-12-28T20-44-48-063Z.json` | `.scratch/phase7a/e2e-phase7a-corrupt.log` | 0 |
| phase7a-benchmark | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-benchmark.mjs --serial=127.0.0.1:16384` | `2026-12-28T20-53-20-949Z` | `e9ed145` | false | **10 / 0 / 0** | 0 | 75.8 s (1m 15.8s) | `.scratch/adb-qa/reports/phase7a-benchmark-2026-12-28T20-53-20-949Z.json` | `.scratch/phase7a/e2e-phase7a-benchmark.log` | 0 |
| phase7a-firebase-auth | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-firebase-auth.mjs --serial=127.0.0.1:16384` | `2026-12-28T20-57-04-986Z` | `e9ed145` | false | **10 / 0 / 0** | 0 | 334.1 s (5m 34.1s) | `.scratch/adb-qa/reports/phase7a-firebase-auth-2026-12-28T20-57-04-986Z.json` | `.scratch/phase7a/e2e-phase7a-firebase-auth.log` | 0 |

Ringkasan isi tiap flow baru:

- `phase7a-persistence` (`P7A-01`..`P7A-14`, `RT-01-RUNTIME`): setelah `pm clear host.exp.exponent` dan login dev, label penyimpanan `Penyimpanan perangkat`, mode `Penyimpanan perangkat`, versi `Mode pengembangan lokal (SQLite)`, tombol diagnostik SQLite ada; muat data contoh (14 pending); tema Terang; force-stop/relaunch -> data contoh dan tema Terang tetap ada; logout A -> register B -> B kosong dan tema tetap Terang; logout B -> login A -> data A utuh; force-stop/relaunch kedua -> tema Terang dan data A tetap ada; tema dikembalikan ke Ikuti sistem.
- `phase7a-corrupt` (`P7A-C0`..`P7A-C9`, `RT-01-RUNTIME`): muat data contoh + tema Gelap; tulis JSON rusak via `simulate-corrupt-sqlite`; layar `Data lokal belum bisa dibaca` dengan pesan/hint aman, tombol `Coba muat ulang`, `Bagikan cadangan mentah`, `Mulai dari data kosong`, tanpa payload `{data-rusak`; retry tetap corrupt; konfirmasi `Mulai dari data kosong` -> backup dulu -> state kosong; tema Gelap tetap; `Periksa cadangan data rusak (dev)` -> `Cadangan data rusak tersedia: 11 karakter`; restart -> tema Gelap, pending 0, backup masih 11 karakter, data kosong (tidak ada data lama muncul kembali).
- `phase7a-benchmark` (`P7A-B0`..`P7A-B8`, `RT-01-RUNTIME`): layar `/storageBench`, dataset 1.000 entitas + 100 pending + 1 saldo awal, 5 pemanasan + 20 pengukuran, semua median/p95 <= 1.000 ms, save gagal 0, ukuran DB 344.064 byte, 20 sampel save + 20 sampel load, verdict terpenuhi.
- `phase7a-firebase-auth` (`P7A-A1`..`P7A-A8`, `RT-01-RUNTIME`, `SEC-01-NOLOG`): login screen tanpa notice auth memory; register akun Firebase via Auth Emulator; settings menampilkan email lowercase, `Akun Firebase`, `Penyimpanan perangkat`, pending 0; logout; password salah -> `Email atau kata sandi salah.`; login benar -> Beranda; force-stop + relaunch -> sesi Firebase dipulihkan otomatis dari AsyncStorage; logout eksplisit + restart -> kembali ke layar login; logcat tidak memuat kata sandi uji.

### 4.4 E2E suite lama yang dijalankan ulang (Metro `EXPO_PUBLIC_STORAGE_MODE=memory`, `gitHead e9ed145`, `dirty=false`)

| Suite | Perintah persis | Run ID | gitHead | dirty | PASS/FAIL/NV | runtimeErrors | Durasi | Report JSON | Log | Exit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| regression | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384` | `2026-12-28T21-05-06-049Z` | `e9ed145` | false | **13 / 0 / 0** | 0 | 225.6 s | `.scratch/adb-qa/reports/regression-2026-12-28T21-05-06-049Z.json` | `.scratch/phase7a/e2e-regression.log` | 0 |
| smoke | `EXPO_URL=exp://192.168.18.21:8081 node mobile/e2e/flows/smoke.mjs --serial=127.0.0.1:16384` | `2026-12-28T21-08-51-956Z` | `e9ed145` | false | **10 / 0 / 3** (`POC-07A`, `POC-07B`, `POC-07C` visual) | 0 | 117.6 s | `.scratch/adb-qa/reports/smoke-2026-12-28T21-08-51-956Z.json` | `.scratch/phase7a/e2e-smoke.log` | 0 |
| auth core | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=core --serial=127.0.0.1:16384` | `2026-12-28T21-10-50-008Z` | `e9ed145` | false | **22 / 0 / 0** | 0 | 298.3 s | `.scratch/adb-qa/reports/auth-core-2026-12-28T21-10-50-008Z.json` | `.scratch/phase7a/e2e-auth-core.log` | 0 |
| auth branding | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=branding --serial=127.0.0.1:16384` | `2026-12-28T21-15-48-612Z` | `e9ed145` | false | **16 / 0 / 0** | 0 | 416.5 s | `.scratch/adb-qa/reports/auth-branding-2026-12-28T21-15-48-612Z.json` | `.scratch/phase7a/e2e-auth-branding.log` | 0 |
| m4c-chart fixture | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4c-chart.mjs --suite=fixture --serial=127.0.0.1:16384` | `2026-12-28T21-22-45-568Z` | `e9ed145` | false | **24 / 0 / 3** (`VR-01`, `VR-02`, `VR-09` visual) | 0 | 243.4 s | `.scratch/adb-qa/reports/m4c-chart-fixture-2026-12-28T21-22-45-568Z.json` | `.scratch/phase7a/e2e-m4c-chart-fixture.log` | 0 |
| m4-crossmonth | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4-crossmonth.mjs --serial=127.0.0.1:16384` | `2026-12-28T21-26-49-335Z` | `e9ed145` | false | **20 / 0 / 0** | 0 | 1100.7 s | `.scratch/adb-qa/reports/m4-crossmonth-2026-12-28T21-26-49-335Z.json` | `.scratch/phase7a/e2e-m4-crossmonth.log` | 0 |
| m2c pending | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=pending --serial=127.0.0.1:16384` | `2026-12-28T21-45-10-499Z` | `e9ed145` | false | **11 / 0 / 0** | 0 | 403.6 s | `.scratch/adb-qa/reports/m2c-pending-2026-12-28T21-45-10-499Z.json` | `.scratch/phase7a/e2e-m2c-pending.log` | 0 |
| m2c storage | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=storage --serial=127.0.0.1:16384` | `2026-12-28T21-51-54-440Z` | `e9ed145` | false | **19 / 0 / 0** | 0 | 648.2 s | `.scratch/adb-qa/reports/m2c-storage-2026-12-28T21-51-54-440Z.json` | `.scratch/phase7a/e2e-m2c-storage.log` | 0 |
| m2c layout | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=layout --serial=127.0.0.1:16384` | `2026-12-28T22-02-43-064Z` | `e9ed145` | false | **7 / 0 / 0** | 0 | 418.9 s | `.scratch/adb-qa/reports/m2c-layout-2026-12-28T22-02-43-064Z.json` | `.scratch/phase7a/e2e-m2c-layout.log` | 0 |
| m3 cross-feature | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m3-cross-feature.mjs --part=main --serial=127.0.0.1:16384` | `2026-12-28T22-09-42-451Z` | `e9ed145` | false | **70 / 0 / 0** | 0 | 2712.6 s | `.scratch/adb-qa/reports/m3-main-2026-12-28T22-09-42-451Z.json` | `.scratch/phase7a/e2e-m3-cross-feature.log` | 0 |
| m2a setup | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=setup --serial=127.0.0.1:16384` | `2026-12-28T22-54-55-320Z` | `e9ed145` | false | **23 / 0 / 0** | 0 | 472.6 s | `.scratch/adb-qa/reports/m2a-setup-2026-12-28T22-54-55-320Z.json` | `.scratch/phase7a/e2e-m2a-setup.log` | 0 |
| m2a responsive | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=responsive --serial=127.0.0.1:16384` | `2026-12-28T23-02-48-368Z` | `e9ed145` | false | **15 / 0 / 0** | 0 | 731.3 s | `.scratch/adb-qa/reports/m2a-responsive-2026-12-28T23-02-48-368Z.json` | `.scratch/phase7a/e2e-m2a-responsive.log` | 0 |
| m2b main | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=main --serial=127.0.0.1:16384` | `2026-12-28T23-15-00-088Z` | `e9ed145` | false | **30 / 0 / 0** | 0 | 1190.5 s | `.scratch/adb-qa/reports/m2b-main-2026-12-28T23-15-00-088Z.json` | `.scratch/phase7a/e2e-m2b-main.log` | 0 |
| m2b responsive | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=responsive --serial=127.0.0.1:16384` | `2026-12-28T23-34-51-095Z` | `e9ed145` | false | **11 / 0 / 0** | 0 | 721.5 s | `.scratch/adb-qa/reports/m2b-responsive-2026-12-28T23-34-51-095Z.json` | `.scratch/phase7a/e2e-m2b-responsive.log` | 0 |

Total seluruh E2E clean (4 flow baru + 14 suite lama): **339 PASS, 0 FAIL, 6 NOT VERIFIED (visual), 0 runtime error**.
6 NV visual adalah `POC-07A`, `POC-07B`, `POC-07C`, `VR-01`, `VR-02`, `VR-09` yang sudah diinspeksi terpisah di `PHASE6B_M4_REPORT.md` bagian 5.5; report JSON tidak diubah.
`smoke` dan `m4c-chart` tidak memiliki field `error` di format reportnya (sama seperti M4), dan tidak ada error flow.

Run antara yang tidak dihitung sebagai bukti final (working tree dirty, sebelum commit):
- `phase7a-persistence` Run ID `2026-12-28T19-26-28-104Z`: 17 PASS (dirty=true).
- `phase7a-corrupt` Run ID `2026-12-28T19-40-23-920Z`: dihentikan timeout tool; tidak ada report final.
- `phase7a-corrupt` Run ID `2026-12-28T19-52-55-742Z`: 11 PASS (dirty=true).
- `phase7a-benchmark` Run ID `2026-12-28T20-02-49-045Z`: 10 PASS (dirty=true; save median 4.507 ms, p95 6.944 ms, load median 16.717 ms, p95 33.413 ms).
- `phase7a-firebase-auth` Run ID `2026-12-28T19-12-37-316Z`: 8 PASS, 1 FAIL karena bug flow (email lowercase dan tombol Keluar belum dibuka lewat `/settings`); diperbaiki sebelum commit.
- `phase7a-firebase-auth` Run ID `2026-12-28T19-19-46-727Z`: 10 PASS (dirty=true).

## 5.
Hasil benchmark NFR-06

- Flow: `mobile/e2e/flows/phase7a-benchmark.mjs` pada layar `/storageBench` (`mobile/src/app/storageBench.tsx`, logika `mobile/src/dev/storageBenchmark.ts`).
- Run ID final: `2026-12-28T20-53-20-949Z`; `gitHead e9ed145e4a8b59e7d93065fa72b086c0e869dbfe`; `dirty=false`.
- Tempat pengukuran: **MuMuPlayer** `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, XiaoMi `M2007J17C`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7 build 472).
- Database: **database benchmark terpisah** `manxtask-nfr06-bench.db` (dihapus lalu dibuat ulang tiap run), bukan database akun.
- Dataset: 1.000 entitas bisnis: 700 transaksi, 150 tugas, 100 jadwal, 25 kategori, 25 pelajaran; + 100 operasi pending di `syncQueue`; + 1 `walletSetupsByOwner`.
- Metode: `performance.now()` di sekitar `await repository.save(state)` dan `await repository.load()`.
5 pemanasan + 20 pengukuran.
p95 memakai nearest-rank (`sorted[ceil(0.95*n)-1]`).
Ukuran DB dari `PRAGMA page_count * PRAGMA page_size`.
Kriteria lulus: median dan p95 `save` <= 1.000 ms (dan `load` <= 1.000 ms dicatat).
- Hasil nyata (dibaca dari report JSON/flow log):

| Metrik | Nilai |
| --- | --- |
| save median | **4.536 ms** |
| save p95 | **6.674 ms** |
| save max | **9.034 ms** |
| load median | **15.656 ms** |
| load p95 | **27.556 ms** |
| load max | **33.714 ms** |
| Ukuran DB | **344.064 byte** |
| save gagal | **0** |
| Jumlah sampel | 20 save + 20 load |
| Verdict | `Kriteria NFR-06 terpenuhi (median dan p95 <= 1000 ms)` |
| Durasi tap sampai hasil | 4.972 ms |
| Kriteria NFR-06 (median & p95 <= 1.000 ms) | **PASS** |

20 sampel save (ms): `4.885, 4.712, 3.957, 9.034, 5.773, 3.909, 3.779, 3.177, 4.769, 5.032, 3.517, 3.129, 3.600, 4.281, 4.360, 6.674, 6.577, 3.509, 5.759, 4.829`

20 sampel load (ms): `17.714, 26.557, 14.225, 14.959, 33.714, 15.787, 15.084, 14.359, 16.738, 15.256, 14.184, 13.746, 14.726, 15.356, 15.978, 17.713, 15.971, 17.185, 15.525, 27.556`

- Perangkat fisik: **TIDAK DIUKUR di perangkat fisik**.
Alasan: sesi ini hanya memiliki MuMuPlayer (`127.0.0.1:16384`); Redmi 10C historical tidak terhubung.
Validasi perangkat fisik/final reference device (OQ-14) tetap Phase 8.
- Test host untuk logika benchmark: `mobile/tests/storageBenchmark.test.ts` (5 tes: bentuk dataset, perhitungan statistik, jumlah pemanasan/pengukuran, kegagalan save, format ms).

## 6.
Daftar commit hash dan file dibuat/diubah

Commit kode (branch `phase-7a/sqlite-firebase-auth`, di atas `842004e`):

| Commit | Pesan | File utama |
| --- | --- | --- |
| `ef172679b4b8e3ff269fe67806376589baf520f7` | `feat(core): share storage keys and fix corrupt backup reads` | baru `src/core/storageKeys.ts`; diubah `src/infrastructure/web/storageRepository.ts`, `tests/phase4.test.ts` |
| `82c299718c18670c456a2dac4bcddf8321231dee` | `feat(core): add native Firebase auth error mapping and config labels` | `src/core/auth/types.ts`, `src/core/auth/config.ts`, `src/core/auth/memory.ts`, `tests/phase5b.test.ts` |
| `82f310ab1887113411e22334789c437ba5432f17` | `feat(mobile): add SQLite storage and Firebase Auth native adapters` | baru `mobile/src/platform/{sqliteSchema,sqliteStorageRepository,sqliteDevicePreferences,expoSqliteExecutor,storageMode,nativeRuntime,authMode,firebaseAuth,nativeAuth}.ts`; `mobile/package.json`, `mobile/package-lock.json`, `mobile/app.json` |
| `0ffe31e5700d46ae10b947a1c3089ca0b7e9dc93` | `feat(mobile): wire SQLite persistence, theme recovery, and sign-out error handling` | `mobile/src/app/{_layout,settings,storageBench}.tsx`, `mobile/src/app/auth/{login,register}.tsx`, `mobile/src/app/profileSetup.tsx`, `mobile/src/features/storage/{StorageIssueScreen.tsx,logoutPolicy.ts}`, `mobile/src/store/NativeStoreProvider.tsx`, `mobile/src/theme/{ThemeProvider.tsx,preferencePersistence.ts}`, `mobile/src/dev/storageBenchmark.ts` |
| `a6bc50955f5f7801b4bb16c0ae4c56912be79c7f` | `test(mobile): add Phase 7A SQLite, auth, and storage regression tests` | baru `mobile/tests/{storageContract,sqliteStorageRepository,storageMigration,storageFailure,syncQueueAtomicity,firebaseAuthNative,authMode,authSession,storageBenchmark}.test.ts`, `mobile/tests/helpers/{sqliteNodeExecutor,storageFixtures}.ts`; diubah `mobile/tests/devicePreferences.test.ts` |
| `e9ed145e4a8b59e7d93065fa72b086c0e869dbfe` | `test(e2e): add Phase 7A persistence, corrupt recovery, benchmark, and Firebase Auth flows` | baru `mobile/e2e/flows/phase7a-{support,persistence,corrupt,benchmark,firebase-auth}.mjs`; diubah `mobile/e2e/README.md` |

Commit dokumentasi (dibuat setelah commit kode):
- Pesan: `docs: record Phase 7A SQLite persistence and Firebase authentication implementation and verification`
- File: baru `PHASE7A_REPORT.md`; diubah `PHASE6B_CHECKPOINT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `README.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`.

Tidak diubah: `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `design/prd_aplikasi_pelajar_mvp_v0_1_652783.md`; tidak ada perubahan kontrak sync (`src/application/ports.ts`, `src/core/commit.ts`, `src/core/types.ts` `SyncOperation`/`SyncTransport`).

## 7.
Kondisi akhir lingkungan

- Branch: `phase-7a/sqlite-firebase-auth`; HEAD kode: `e9ed145e4a8b59e7d93065fa72b086c0e869dbfe`; HEAD dokumentasi: commit di atasnya (`git log -1 --format="%H %s"`).
- `git status --porcelain`: kosong setelah commit dokumentasi.
- `git diff --check`: exit 0.
- Tag `phase-6b*`: tidak ada.
Tag `phase-6a-complete` tetap menunjuk `338cbe09d1e99d3814dd48db2fd283b1634bd08b`.
- Tidak ada push ke remote.
- Metro/Expo dev server dihentikan (port 8081 tidak listening).
- Auth Emulator dihentikan (port 9099/4000 tidak listening).
- Perangkat MuMuPlayer: `font_scale=1.0`, `wm density` `Physical density: 320`, Expo Go `am force-stop host.exp.exponent` exit 0, `pidof host.exp.exponent` exit 1; lock directory `.scratch/adb-qa/locks/` kosong.
- Log verifikasi host ada di `.scratch/phase7a/`; log E2E ada di `.scratch/phase7a/e2e-*.log`; report JSON di `.scratch/adb-qa/reports/` (semua gitignored, tidak di-commit).

## 8.
Batasan yang tetap ada

- **Bukan production-ready:** `RootLayout` masih memakai `ProductionGuard` saat `__DEV__` false (`mobile/src/app/_layout.tsx:38-51, 140-155`); build produksi tidak mengaktifkan SQLite/Firebase adapter sampai diizinkan dan diuji terpisah.
- **Perangkat fisik tidak diukur:** benchmark dan E2E hanya di MuMuPlayer (Android 12/API 32).
Perangkat fisik/APK adalah Phase 8; OQ-14 (versi Android minimum, perangkat acuan) belum diputuskan.
- **Firebase production project belum diuji:** adapter Firebase JS SDK diuji terhadap Auth Emulator (`demo-manxtask`), bukan proyek Firebase production.
`EXPO_PUBLIC_*` config belum diisi untuk production.
- **Token Firebase disimpan di AsyncStorage (tidak terenkripsi):** `@react-native-async-storage/async-storage` adalah persistensi yang dipilih; `expo-secure-store` tidak dipasang (keputusan terbuka bila pemilik produk mensyaratkan secure storage).
- **Sync/Cloud:** `SyncTransport` belum diperluas; belum ada sync worker, pull, ack lifecycle, pruning, `/sync` (S-26), Firestore Security Rules, atau kebijakan konflik OQ-12 (Phase 7B).
`SyncOperation` belum punya `baseVersion`/`deviceId`.
- **Notifikasi:** S-25 dan pengiriman notifikasi Android tetap Phase 7C.
- **OQ belum diputuskan:** OQ-01, OQ-04, OQ-06, OQ-07, OQ-12, OQ-13, OQ-14 (bagian 11).
- **6 item visual NV** pada M4 report JSON (`POC-07A/B/C`, `VR-01/02/09`) tetap berstatus NV di JSON; inspeksi visual terpisah ada di `PHASE6B_M4_REPORT.md` bagian 5.5.
- **Web vs native keys:** data web `localStorage` tidak dapat dibaca langsung oleh SQLite native; migrasi impor JSON manual belum memiliki UI di aplikasi.
- **F-7A-01/F-7A-02** sudah diperbaiki di web; `StorageIssueScreen` native menambahkan `Bagikan cadangan mentah` (React Native `Share`) dan `Mulai dari data kosong` untuk corrupt.

## 9.
Estimasi waktu aktual vs rencana

Rencana prompt: 8-12 jam kerja aktif (1-1,5 hari kerja); realistis 1-2 hari kerja bila ada debug Expo Go/Firebase Emulator.

| Tahap | Rencana | Aktual |
| --- | --- | --- |
| Preflight + baca spec + pasang dependency | 20-30 menit | sekitar 35 menit (00:30-01:05 WIB; instalasi npm dua kali masing-masing ~4 menit, termasuk verifikasi spec) |
| Adapter SQLite + skema/migrasi/backup | 90-150 menit | sekitar 60 menit (01:05-02:05 WIB, termasuk helper test node:sqlite dan tes early) |
| DevicePreferences SQLite + wiring `_layout`/`ThemeProvider` | 30-45 menit | sekitar 25 menit (02:05-02:30 WIB) |
| Firebase Auth native adapter + config/error mapping | 90-120 menit | sekitar 40 menit (02:30-03:10 WIB, termasuk probe MuMuPlayer) |
| Perbaikan F-7A-01..F-7A-04 + test | 30-45 menit | sekitar 20 menit (termasuk dalam rentang di atas) |
| Unit/contract tests T1-T17 + auth tests | 90-120 menit | sekitar 45 menit (97 test baru/extension; total 24 file 300 test) |
| E2E MuMuPlayer + regresi + flow persistence/auth | 120-180 menit | sekitar 190 menit (03:33-06:48 WIB; 4 flow baru ~25 menit, 14 suite lama ~165 menit) |
| Benchmark NFR-06 + dokumentasi + commit | 60-90 menit | sekitar 30 menit (benchmark di dalam E2E; dokumentasi/commit 06:48-07:2x WIB) |
| **Total** | **8-12 jam kerja aktif** | **sekitar 6-7 jam waktu berjalan (00:30-07:2x WIB)**, di bawah estimasi; termasuk seluruh run E2E clean dan 6 commit kode |

Catatan: sebagian besar waktu adalah menunggu run E2E existing (m3-cross-feature 45 menit, m4-crossmonth 18 menit, dll.) yang dijalankan berurutan pada satu perangkat.
Tidak ada pekerjaan pengembangan lain di luar lingkup Phase 7A yang dikerjakan.

## 10.
Keputusan/penyimpangan tanpa arahan eksplisit

1.
**Branch kerja:** dibuat `phase-7a/sqlite-firebase-auth` dari HEAD `842004e`; tidak push dan tidak membuat tag.
2.
**Dependency:** `npx expo install` menambahkan plugin `expo-sqlite` ke `mobile/app.json` secara otomatis; tidak ada dependency lain di luar tiga yang disetujui.
3.
**Default storage development = SQLite:** sesuai Tugas E.
`EXPO_PUBLIC_STORAGE_MODE=memory` ditambahkan khusus untuk menjalankan flow E2E lama yang mengandalkan memory adapter, fault injection, dan fixture dev; tanpa env itu runtime memakai SQLite (`manxtask.db`).
4.
**Default auth development:** tanpa konfigurasi Firebase lengkap, `createNativeAuth` mempertahankan `createDevelopmentAuth()` (`dev@manxtask.local` / `dev-password`) agar E2E lama tetap jalan; dengan konfigurasi Firebase lengkap + `EXPO_PUBLIC_AUTH_MODE=firebase`, adapter Firebase native dipakai.
Tidak ada tombol Google dan tidak ada layar verifikasi email palsu.
5.
**Diagnostik SQLite development-only:** menambah tombol `Simulasikan data SQLite rusak (dev)`, `Periksa cadangan data rusak (dev)` (HANYA menampilkan panjang karakter, bukan payload), dan route dev `/storageBench` + tombol `Buka benchmark penyimpanan NFR-06 (dev)`.
Semua hanya di `__DEV__`; route `/storageBench` ditambahkan ke `PROTECTED_ROUTES`.
6.
**`StorageIssueScreen`:** menambah aksi `Bagikan cadangan mentah` (React Native `Share`) dan `Mulai dari data kosong` (Alert konfirmasi, `moveCorruptAside` dulu, baru `save` state kosong) khusus status `corrupt`; tombol `Coba muat ulang` (`storage-retry-load`) tetap ada.
7.
**`isDevelopmentAuth`:** ditambahkan ke store (berdasarkan flag `development: true` pada `MemoryAuth`) agar notice "auth in-memory" tetap jujur saat storage SQLite aktif.
Teks "Akun pengembangan" menjadi "Akun Firebase" hanya bila adapter Firebase aktif.
8.
**Penanganan error auth:** `resolveAuthConfig` mendapat parameter opsional `labels` agar pesan configuration error native memakai nama `EXPO_PUBLIC_*`; default web tidak berubah.
`createConfigErrorAuth` dipakai untuk konfigurasi invalid di native.
9.
**File tambahan `mobile/src/platform/expoSqliteExecutor.ts`:** memisahkan wrapper expo-sqlite dari logika repository agar repository dapat diuji dengan `node:sqlite` tanpa native module.
10.
**Nomor baris/angka pada dokumen M5 dikoreksi** (mis.
`PHASE7A_BACKEND_SPEC.md` merujuk rincian 7B bagian 6, `index.rn.d.ts:30-40`, `mobile/app.json:6`) pada commit kode/dokumentasi Phase 7A; tidak mengubah keputusan desain M5.
11.
**`EXPO_PUBLIC_AUTH_EMULATOR_URL`** ditambahkan sebagai override opsional (default `http://10.0.2.2:9099`) untuk kebutuhan perangkat fisik dengan `adb reverse`; tidak mengubah env wajib yang diminta.

## 11.
Status OQ (semua tetap BELUM DIPUTUSKAN)

| ID | Status | Default yang dipakai di Phase 7A |
| --- | --- | --- |
| OQ-01 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** | Google Sign-In tidak diimplementasikan; `AuthAdapter.google = 'unavailable'`; tidak ada tombol Google.
| OQ-04 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** | Verifikasi email tidak memblokir daftar/login; tidak ada layar verifikasi palsu.
| OQ-06 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** | Aturan saldo tetap: saldo tidak boleh negatif, saldo awal >= 0, tanpa biaya transfer (`assertWalletProjection`, `src/core/finance.ts:118-132`).
| OQ-07 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** | Perilaku logout M2-C dipertahankan: peringatan jumlah pending, queue tidak dihapus, blok saat saving/failed save; tanpa opsi discard.
Catatan: backup/Firestore sync belum ada di 7A.
| OQ-12 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** | Konflik sync tidak diimplementasikan di Phase 7A; tidak ada perubahan kontrak `SyncOperation`/`SyncTransport`.
| OQ-13 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** | Implementasi memakai SQLite lokal (`expo-sqlite`) + Firebase Auth JS SDK (`firebase` 13.5.1) sesuai rekomendasi `PHASE7A_BACKEND_SPEC.md`.
| OQ-14 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** | Perangkat acuan tetap MuMuPlayer untuk QA; benchmark perangkat fisik TIDAK DIUKUR; APK/versi Android minimum Phase 8.

Tidak ada status OQ yang diubah menjadi diputuskan.
