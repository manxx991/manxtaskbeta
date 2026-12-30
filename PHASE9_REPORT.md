# PHASE9_REPORT.md - Phase 9: Aktivasi Runtime Produksi & Pengerasan Rilis (Release Candidate)

## 1. Kesimpulan dan rekomendasi

**CONDITIONAL GO untuk release candidate internal QA.** Runtime produksi kini dibuat dan dirender berdasarkan `planNativeRuntime(env, { dev: __DEV__ })`, bukan berdasarkan `__DEV__` semata. Build release tanpa konfigurasi Firebase berhenti di layar "Konfigurasi produksi tidak valid" (14 PASS, 0 FAIL di emulator), build release dengan konfigurasi Firebase dummy non-demo membuka layar masuk produksi (11 PASS, 0 FAIL di emulator, deep link `/settings` tetap butuh login), dan kode development (`memoryAuth`, `memoryStorageRepository`, fake sync, hook corrupt SQLite) tidak lagi ada di bundle release.

Kondisi yang masih terbuka dan membuat rekomendasi ini bersyarat: login jaringan Firebase production belum dapat diuji karena tidak ada kredensial/proyek production (`AUTH-08` tetap `PARTIALLY IMPLEMENTED`), dialog izin `POST_NOTIFICATIONS` Android 13+ belum dapat diuji karena hanya ada emulator Android 12/API 32, perangkat fisik Android belum terhubung, dan TalkBack belum tersedia di emulator. OQ-01, OQ-04, OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-13, dan OQ-14 tetap BELUM DIPUTUSKAN.

Ringkasan hasil utama:
- `reminders-notifications` di APK debug native dengan mode pesawat aktif: **18 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, Run ID `2026-12-30T09-41-51-163Z`, `gitHead 8bcbd53`, `dirty=false`.
- `regression` dengan Metro memory: **13 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, Run ID `2026-12-30T10-14-11-502Z`.
- `smoke` dengan Metro memory: **10 PASS, 0 FAIL, 3 NOT VERIFIED (visual lama POC-07A/B/C), 0 runtime error**, Run ID `2026-12-30T10-17-44-018Z`.
- Bundle release final: `dev-password`, `dev@manxtask.local`, `Fake server development`, `corruptStorageForDevelopment`, `dev-user-1`, `Pengguna Development`, `Mode development: autentikasi` semuanya **0** kemunculan.
- Unit test mobile: **34 file, 409 pass, 0 fail**; web **74/74**; boundary **186 file, 0 siklus**; SVG guard **132 file, 0 pelanggaran**.
- Host check final: semua 16 perintah exit 0; web 74/74; boundary 186 file 0 siklus; SVG 132 file 0 pelanggaran; Auth Emulator 15/15; Firestore 12/12 (JRE 25); mobile unit 409/409 (34 file); Expo Doctor 19/19 (1 check non-CNG dinonaktifkan); native sync 30/30; lintRelease 0 error/52 warning; assembleRelease exit 0.

## 2. Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 30 Desember 2026
- Branch: `phase-9/production-runtime-rc` (dibuat dari `11b8693b7748f16568ec79f6d059eee820528195`)
- Commit Phase 9: `8bcbd532f15bf23abdbda6eaae7109191781abef` (`feat(mobile): activate fail-closed production runtime and harden release bundle`) dan `b4bee84` (`test(mobile): add native config sync check for non-CNG Android project`); commit dokumentasi dibuat terpisah setelah laporan ini
- Working tree saat run final E2E: bersih (`git status --porcelain` kosong, `dirty=false`)
- Perangkat QA: MuMuPlayer `emulator-5554`, model XiaoMi M2007J17C, Android 12/API 32, ABI x86_64, layar 720x1280, density 320 (360 dp). Tidak ada perangkat fisik.
- Toolchain: `.scratch/phase8/toolchain/jdk/jdk-17.0.21.1+2`, `.scratch/phase8/toolchain/android-sdk` (build-tools 37.0.0, platform android-37, NDK 27.1.12297006, CMake 3.31.6). JRE 25 untuk Firestore Emulator: `.scratch/jre25/jdk-25.0.5.1+2-jre`.
- Keystore release: `.scratch/phase8/keys/manxtask-release.jks` (alias `manxtask-release`), password di `.scratch/phase8/keys/password.txt`. Keduanya tidak pernah di-commit.
- Dependency baru: **tidak ada**. `git diff 11b8693..HEAD -- package.json mobile/package.json package-lock.json mobile/package-lock.json` kosong.
- Keputusan arsitektur:
  1. `planNativeRuntime(env, { dev })` murni di `mobile/src/platform/runtimeMode.ts` menjadi satu-satunya sumber keputusan runtime (auth, storage, sync, hook dev).
  2. `readNativeRuntimeEnv()` di `mobile/src/platform/runtimeEnv.ts` membaca `process.env.EXPO_PUBLIC_*` lewat member expression langsung. Babel preset Expo hanya meng-inline nilai env publik pada build produksi untuk bentuk langsung ini; nilai dummy terbukti muncul di bundle APK config-test.
  3. Aturan produksi fail-closed ditegakkan di shared core (`resolveAuthConfig`) dan planner native (`planNativeRuntime`): `preview`, emulator, project `demo-*`, mode tidak dikenal, dan konfigurasi tidak lengkap semuanya menjadi `config-error`.
  4. `mobile/metro.config.js` mengganti modul development dengan stub produksi hanya saat bundle produksi (`expo export` atau `expo export:embed --dev false`), karena Metro tidak melakukan tree-shaking dan bundle produksi tidak boleh membawa kode development. Runtime tetap fail-closed walaupun stub tidak terpasang.
  5. Hook `corruptStorageForDevelopment` diganti nama menjadi `devCorruptStorage` dan hanya dipasang bila `plan.exposeDevHooks` true (development). String lama tidak ada di bundle release.
  6. Check expo-doctor `appConfigFieldsNotSyncedCheck` tetap dinonaktifkan secara resmi di `mobile/package.json` karena proyek native Android sengaja di-commit; kompensasinya adalah script `mobile/scripts/check-native-config-sync.mjs` (30 PASS, 0 FAIL) yang dijalankan di host check.
  7. Build produksi memakai SQLite `manxtask.db` persistent; `EXPO_PUBLIC_STORAGE_MODE=memory` diabaikan di produksi. Sync produksi hanya `firebase` (bila `EXPO_PUBLIC_SYNC_MODE=firebase`) atau `none`; `fake` tidak pernah dipilih.

## 3. Status deliverable A-G

| Deliverable | Status | Bukti | Catatan |
| --- | --- | --- | --- |
| A. Aktivasi runtime produksi fail-closed | SELESAI | `mobile/src/platform/runtimeMode.ts`, `runtimeEnv.ts`, `nativeRuntime.ts`, `src/core/auth/config.ts`, `mobile/src/app/_layout.tsx`; verifikasi perangkat fail-closed 14 PASS; config-test 11 PASS | Tidak ada bypass; storage produksi selalu SQLite persistent |
| B. Pengerasan bundle release | SELESAI | `mobile/metro.config.js`, 3 stub produksi, `mobile/.env.example`; grep bundle final 0 untuk 7 string dev | Check expo-doctor tetap dinonaktifkan dengan alasan dan script sinkronisasi kompensasi |
| C. Test baru dan regresi | SELESAI | `mobile/tests/runtimeMode.test.ts` (11 test baru), `mobile/tests/authMode.test.ts`, `tests/phase5b.test.ts`, `tests/auth.emulator.test.ts`; mobile 409/409, web 74/74 | `MOBILE_TSC:0`; tidak ada test lama dihapus |
| D. Verifikasi di perangkat | SELESAI DENGAN CATATAN | Fail-closed 14 PASS; config-test 11 PASS; `reminders-notifications` 18 PASS (mode pesawat aktif), `regression` 13 PASS, `smoke` 10 PASS + 3 NV visual | API 33+, perangkat fisik, TalkBack, Firebase production login tetap NOT VERIFIED |
| E. Host check final | SELESAI | `.scratch/phase9/logs/final-host-summary.log`; semua exit 0 (lihat bagian 6) | Evidence host check ada di `.scratch/phase9/logs/final-*.log` |
| F. Dokumentasi dan commit | SELESAI | `PHASE9_REPORT.md`; update `PHASE6B_CHECKPOINT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`, `README.md`; commit terpisah | Tidak tag, tidak push; `git status --porcelain` bersih |
| G. Cleanup | SELESAI | `.scratch/phase9/logs/final-cleanup-verification.log` | Metro/Gradle daemon/adb reverse dihentikan; airplane off, wifi on, font 1.0, density 320 |

## 4. Perubahan kode penting (file, baris, alasan)

| File | Baris | Perubahan dan alasan |
| --- | --- | --- |
| `src/core/auth/config.ts` | 38-43 | `PRODUCTION_EMULATOR_ERROR` tidak lagi menyarankan `=preview`; `PRODUCTION_PREVIEW_ERROR` baru. Mencegah build produksi memakai mode pratinjau tanpa verifikasi kata sandi. |
| `src/core/auth/config.ts` | 89-142 | `resolveAuthConfig` menjalankan cek produksi (emulator, `demo-*`, `preview`) sebelum cabang preview dari dev. Preview di produksi menghasilkan error, bukan `{kind:'preview'}`. Perilaku dev (`prod=false`) tidak berubah. |
| `mobile/src/platform/storageMode.ts` | 3-13 | `resolveNativeStorageMode(value, dev = true)` mengembalikan `persistent` bila `dev=false`, sehingga `EXPO_PUBLIC_STORAGE_MODE=memory` diabaikan di produksi. |
| `mobile/src/platform/runtimeEnv.ts` | 1-21 | Pembaca env publik langsung (`process.env.EXPO_PUBLIC_*`) agar nilai ter-inline di bundle produksi. |
| `mobile/src/platform/runtimeMode.ts` | 5-63 | Planner murni `planNativeRuntime(env, { dev })`, `PRODUCTION_AUTH_REQUIRED_ENV_VARS`, tipe `NativeRuntimePlan`. |
| `mobile/src/platform/nativeRuntime.ts` | 25-27, 32-41, 58-100 | `createNativeRuntime` memakai planner; melempar error pada config-error; storage memory hanya dev; `devCorruptStorage` hanya bila `exposeDevHooks`. |
| `mobile/src/platform/nativeAuth.ts` | 8, 76-89 | Default env memakai `readNativeRuntimeEnv()`. |
| `mobile/src/platform/nativeFakeSync.ts` | 1-94 | Kode fake sync dipindahkan dari `nativeSync.ts` agar bisa di-stub pada bundle produksi. |
| `mobile/src/platform/nativeSync.ts` | 1-16, 35-... | Memakai `createFakeNativeSyncRuntime` dari modul dev dan tipe dari `syncRuntimeTypes.ts` (menghilangkan circular dependency). |
| `mobile/src/platform/syncRuntimeTypes.ts` | 1-25 | Tipe `FakeSyncSummary`, `FakeSyncControls`, `NativeSyncRuntime` dipisah agar tidak ada siklus import. |
| `mobile/src/store/NativeStoreProvider.tsx` | 228-229, 1029-1037 | Prop `corruptStorageForDevelopment` menjadi `devCorruptStorage`; hanya dibaca bila disuntikkan runtime dev. |
| `mobile/src/app/_layout.tsx` | 55-85 | `ProductionConfigError` menggantikan `ProductionGuard` generik: judul "Konfigurasi produksi tidak valid", detail error, daftar 3 env wajib, tanpa tombol/form login/akun dev. `storeStatus={false}` agar tidak memanggil hook store di luar provider. |
| `mobile/src/app/_layout.tsx` | 186-225 | `RootLayout` merencanakan runtime dengan `planNativeRuntime(env, { dev: __DEV__ })`; runtime hanya dibuat bila siap; config error memblokir seluruh aplikasi. |
| `mobile/src/app/auth/login.tsx`, `register.tsx`, `profileSetup.tsx` | masing-masing 1 baris | Notice "Mode development" di-gate `__DEV__ && isDevelopmentAuth` sehingga tidak muncul di produksi. |
| `mobile/metro.config.js` | 21-56 | Deteksi bundle produksi (`--dev false` / `export` / `export:embed`) dan alias resolver ke `memoryAuth.production.ts`, `memoryStorageRepository.production.ts`, `nativeFakeSync.production.ts`. |
| `mobile/src/platform/memoryAuth.production.ts` | 1-11 | Stub produksi: `createDevelopmentAuth` mengembalikan `createConfigErrorAuth` yang menolak semua operasi masuk; tidak memuat akun/kata sandi dev. |
| `mobile/src/platform/memoryStorageRepository.production.ts` | 1-27 | Stub produksi: load gagal dan save ditolak; tidak membawa fixture memory dev. |
| `mobile/src/platform/nativeFakeSync.production.ts` | 1-14 | Stub produksi: sync `none` tanpa fake server. |
| `mobile/.env.example` | 1-39 | Dokumentasi env mobile: 3 env wajib, opsional, peringatan bahwa `EXPO_PUBLIC_*` masuk bundle publik dan tidak boleh berisi secret. |
| `mobile/tests/runtimeMode.test.ts` | 1-175 | 11 test regresi untuk seluruh matriks planner produksi dan development. |
| `mobile/tests/authMode.test.ts`, `tests/phase5b.test.ts`, `tests/auth.emulator.test.ts` | sesuai diff | Penyesuaian ekspektasi mode produksi yang kini menolak `preview` dan tidak menyarankan preview pada pesan emulator; test dev tetap utuh. |

## 5. Matriks env produksi

| Env | Wajib/Opsional | Nilai valid | Bila kosong | Bila salah/ditolak | Bukti |
| --- | --- | --- | --- | --- | --- |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Wajib produksi | string tidak kosong | config error "Konfigurasi Firebase Authentication tidak lengkap" | nilai apa pun tetap dianggap publik dan masuk bundle; jangan isi secret | `runtimeMode.test.ts`, `verify-fail-closed.log` |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Wajib produksi | string tidak kosong, bukan `demo-*` | config error tidak lengkap | `demo-*` -> error "Project ID demo (demo-*)..." | `runtimeMode.test.ts`, `src/core/auth/config.ts` |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Wajib produksi | string tidak kosong | config error tidak lengkap | - | `runtimeMode.test.ts`, `verify-fail-closed.log` |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Opsional | string | tetap valid tanpa authDomain | - | `runtimeMode.test.ts` (config lengkap tanpa authDomain), config-test APK |
| `EXPO_PUBLIC_AUTH_MODE` | Opsional | kosong atau `firebase` | kosong -> Firebase bila config lengkap | `preview` -> error; nilai tidak dikenal -> error; di dev `preview` tetap development auth | `runtimeMode.test.ts`, `tests/phase5b.test.ts` |
| `EXPO_PUBLIC_AUTH_EMULATOR` | Opsional (dev only) | kosong di produksi | aman | `1` di produksi -> error "Firebase Auth Emulator tidak dapat dipakai pada build produksi"; di dev boleh | `runtimeMode.test.ts`, `authMode.test.ts` |
| `EXPO_PUBLIC_AUTH_EMULATOR_URL` | Opsional (dev only) | URL emulator | default `http://10.0.2.2:9099` di dev | tidak dipakai bila emulator ditolak | `authMode.ts` |
| `EXPO_PUBLIC_SYNC_MODE` | Opsional | kosong, `firebase` (produksi); `fake` hanya dev | produksi `none` | `fake` di produksi diabaikan menjadi `none`; nilai lain -> `none` | `runtimeMode.test.ts` |
| `EXPO_PUBLIC_STORAGE_MODE` | Opsional (dev only) | kosong atau `memory` di dev | SQLite persistent | `memory` di produksi diabaikan, tetap SQLite persistent | `runtimeMode.test.ts`, `storageMode.ts` |

Catatan: seluruh nilai `EXPO_PUBLIC_*` ditanam ke bundle JavaScript publik. Hanya konfigurasi publik Firebase web yang boleh diisi; secret, service account, private key, atau kata sandi tidak boleh ditaruh di env tersebut.

## 6. Hasil host check final

Semua perintah dijalankan di commit final Phase 9 dengan env `EXPO_PUBLIC_*` di-unset. Ringkasan mesin: `.scratch/phase9/logs/final-host-summary.log`.

| Perintah | Exit | Angka / hasil | Log |
| --- | --- | --- | --- |
| `npm test` | 0 | 74 tests, 74 pass, 0 fail; boundary 186 file 0 siklus; SVG guard 132 file 0 pelanggaran | `.scratch/phase9/logs/final-web-npm-test.log` |
| `node scripts/check-boundaries.mjs` | 0 | PASS: batas arsitektur aman (186 file, 186 modul diperiksa) | `.scratch/phase9/logs/final-web-boundaries.log` |
| `npx tsc -b` | 0 | tanpa output | `.scratch/phase9/logs/final-web-tsc.log` |
| `npm run build` | 0 | 73 modules transformed; index-DjBWgWRo.js 379.47 kB (gzip 106.58 kB); built in 355ms | `.scratch/phase9/logs/final-web-build.log` |
| `npm run test:auth:emulator` | 0 | 15 tests, 15 pass, 0 fail | `.scratch/phase9/logs/final-web-auth-emulator.log` |
| `JAVA_HOME=.scratch/jre25/jdk-25.0.5.1+2-jre npm run test:firestore` | 0 | 12 tests, 12 pass, 0 fail (JAVA_HOME JRE 25.0.5.1+2) | `.scratch/phase9/logs/final-web-firestore-emulator.log` |
| `cd mobile && npm run typecheck` | 0 | tanpa output | `.scratch/phase9/logs/final-mobile-tsc.log` |
| `bash .scratch/run-mobile-tests.sh` | 0 | 34 file; 409 pass, 0 fail; MOBILE_TSC:0; runtimeMode.test.ts 11 test baru | `.scratch/phase9/logs/final-mobile-tests.log` |
| `cd mobile && npm run doctor` | 0 | 19/19 checks passed; 1 check appConfigFieldsNotSyncedCheck dinonaktifkan resmi | `.scratch/phase9/logs/final-mobile-doctor.log` |
| `node mobile/scripts/check-native-config-sync.mjs` | 0 | 30 PASS, 0 FAIL | `.scratch/phase9/logs/final-mobile-native-config-sync.log` |
| `cd mobile && npx expo install --check` | 0 | Dependencies are up to date | `.scratch/phase9/logs/final-mobile-expo-check.log` |
| `cd mobile && npm run test:charts` | 0 | PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount. | `.scratch/phase9/logs/final-mobile-charts.log` |
| `cd mobile && npm run export:android` | 0 | Exported: dist; entry-abe8d488f1866914e01a73c474e499e0.hbc (5.371.231 byte) | `.scratch/phase9/logs/final-mobile-export.log` |
| `cd mobile/android && ./gradlew :app:lintRelease --console=plain` | 0 | BUILD SUCCESSFUL in 1m 1s; 0 errors, 52 warnings | `.scratch/phase9/logs/final-gradle-lint.log` |
| `cd mobile/android && ./gradlew :app:assembleRelease --warning-mode all --console=plain` | 0 | BUILD SUCCESSFUL in 1m 12s; 646 actionable tasks: 61 executed, 585 up-to-date | `.scratch/phase9/logs/final-gradle-release.log` |
| `node --test mobile/e2e/tests/*.test.mjs` | 0 | 20 tests, 20 pass, 0 fail | `.scratch/phase9/logs/final-e2e-harness-tests.log` |

Verifikasi APK final (`.scratch/phase9/logs/final-apk-verification.log`):
- `apksigner verify --print-certs --verbose`: exit 0, v2 true, 1 signer, DN `CN=ManxTask QA Release, OU=Internal QA, O=ManxTask, L=Jakarta, ST=DKI Jakarta, C=ID`.
- `aapt2 dump badging`: `package: name='com.manxtask.dev' versionCode='1' versionName='0.1.0' compileSdkVersion='37'`, `minSdkVersion:'24'`, `targetSdkVersion:'36'`.
- `aapt2 dump permissions`: exit 0; 29 `uses-permission` + 1 `permission` declaration (termasuk `INTERNET`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `WAKE_LOCK`).
- `zipalign -c -v 4`: exit 0 (`.scratch/phase9/final-apk/zipalign.log`).
- `unzip -l`: exit 0, 1.135 file; `assets/index.android.bundle` 4.359.592 byte (`.scratch/phase9/final-apk/unzip-list.txt`); scan nama file keystore/password/.env: `SENSITIVE_FILE_MATCHES= 0`.
- Bundle SHA-256 `cf275fa986520993065a426aeca775b13dba15844ab6758c21e4626d72739f8f`; string dev yang diminta 0; `Fixture dev:` 8 dan `Server dev:` 2 (label fixture/diagnostik dev yang tidak punya jalur UI di produksi karena blok `__DEV__` dihapus minifier dan `fakeSyncControls` selalu null); `AIzaTEST-DUMMY` dan `manxtask-config-test` 0.

### 6.1 Keputusan check expo-doctor appConfigFieldsNotSyncedCheck

Keputusan: **tetap dinonaktifkan secara resmi di `mobile/package.json`** (`expo.doctor.appConfigFieldsNotSyncedCheck.enabled=false`), dikompensasi script `mobile/scripts/check-native-config-sync.mjs` yang juga dapat dipanggil lewat `npm run check:native-config`.

Bukti pengujian ulang (`.scratch/phase9/logs/expo-doctor-check-enabled.log`, `.scratch/phase9/logs/expo-doctor-check-disabled.log`):
- Check aktif: `Running 20 checks on your project... 19/20 checks passed. 1 checks failed.` exit 1 dengan pesan: "This project contains native project folders but also has native configuration properties in app.json, indicating that it is configured to use Prebuild. When the android/ios folders are present, if you don't run prebuild in your build pipeline, the following properties will not be synced: scheme, orientation, icon, userInterfaceStyle, ios, android, plugins."
- Check dinonaktifkan: `Running 19 checks on your project... 19/19 checks passed. No issues detected!` exit 0, dan pesan resmi "The appConfigFieldsNotSyncedCheck is disabled. Set expo.doctor.appConfigFieldsNotSyncedCheck.enabled to true in package.json to re-enable this check." tetap dicetak.
- `mobile/package.json` dipulihkan byte-identical setelah percobaan: `BEFORE_SHA=74ae1ae4f4e8a4e49d0f054240611785e16240221a9b4d19a8e6f8757193511a`, `AFTER_SHA=74ae1ae4f4e8a4e49d0f054240611785e16240221a9b4d19a8e6f8757193511a`, `PACKAGE_RESTORED_IDENTICAL=yes` (`.scratch/phase9/logs/expo-doctor-package-restore.log`).

Alasan teknis: check `AppConfigFieldsNotSyncedToNativeProjectsCheck` gagal setiap kali `app.json` memuat salah satu field native (`ios`, `android`, `plugins`, `icon`, `scheme`, `userInterfaceStyle`, `splash`, `orientation`, `backgroundColor`, `primaryColor`, `notification`, `androidStatusBar`, `androidNavigationBar`, `locales`) dan folder native yang di-track (`android/build.gradle`) ada. Check tidak membandingkan nilai; ia hanya mendeteksi keberadaan keduanya. `mobile/android/` sengaja di-commit sejak Phase 8, dan field `scheme`, `android.package`, `versionCode`, `permissions`, plugin `expo-notifications`, serta plugin `expo-splash-screen` memang dibutuhkan untuk build dan runtime. Menghapus field tersebut akan merusak konfigurasi native.

Risiko residual: perubahan field native di `app.json` tidak otomatis diterapkan ke `mobile/android/` tanpa menjalankan prebuild manual. Mitigasi: `mobile/scripts/check-native-config-sync.mjs` memverifikasi 30 item (package, namespace, versionCode, versionName, scheme, orientation, userInterfaceStyle, permission `SCHEDULE_EXACT_ALARM`, plugin notifikasi color/channel/icon, plugin splash light/dark/resizeMode/icon, adaptive icon background/asset, mipmap 5 density, style API 33, serta status penonaktifan check) dan gagal exit 1 bila ada drift. Hasil di host check final: `SUMMARY: 30 PASS, 0 FAIL`, exit 0 (`.scratch/phase9/logs/final-mobile-native-config-sync.log`).

## 7. Hasil verifikasi APK di perangkat

### 7.1 APK release fail-closed (tanpa env Firebase)

- Path: `mobile/android/app/build/outputs/apk/release/app-release.apk` (final: identik dengan salinan `.scratch/phase9/apk-fail-closed/app-release-fail-closed.apk`)
- Ukuran: 103.856.559 byte
- SHA-256: `890f5dc32ecb100d4f530bb9b8635909329018c1658f47c63f92a424144de5b1`
- Package: `com.manxtask.dev`; versionCode 1; versionName 0.1.0; minSdk 24; targetSdk 36; compileSdk 37
- Signing: v2 true, DN `CN=ManxTask QA Release, OU=Internal QA, O=ManxTask, L=Jakarta, ST=DKI Jakarta, C=ID`, sertifikat SHA-256 `3e49e0d27fa71c74ddcb211a4d0033baa2c8310bbe133b099987f2e1f5b9f12f`
- Build: `BUILD SUCCESSFUL`, 646 actionable tasks (log `.scratch/phase9/logs/final-gradle-release.log`)
- Verifikasi perangkat final (`verify-apk-screen.mjs --mode=fail-closed --tag=final`, log `.scratch/phase9/logs/verify-fail-closed-final.log`): **14 PASS, 0 FAIL**, cold launch `TotalTime: 1428 ms`, deep link `TotalTime: 576 ms`. Layar menampilkan "Konfigurasi produksi tidak valid", "Detail konfigurasi", pesan "Konfigurasi Firebase Authentication tidak lengkap. Isi EXPO_PUBLIC_FIREBASE_API_KEY, EXPO_PUBLIC_FIREBASE_PROJECT_ID, EXPO_PUBLIC_FIREBASE_APP_ID (lihat .env.example).", serta ketiga nama env. Tidak ada `login-email`, tidak ada "Masuk ke akunmu", tidak ada "Beranda", tidak ada kredensial development, tidak ada pesan guard lama. Deep link `manxtask://settings` tetap config error. 0 FATAL EXCEPTION, 0 ReactNativeJS error.
- Bukti: `.scratch/phase9/logs/verify-fail-closed-final.log`, `.scratch/phase9/evidence/fail-closed-final-cold-screen.png`, `.scratch/phase9/evidence/fail-closed-final-cold-hierarchy.xml`, `.scratch/phase9/evidence/fail-closed-final-verification.json`.

### 7.2 APK release config-test (Firebase dummy non-demo)

- Env: `EXPO_PUBLIC_FIREBASE_API_KEY=AIzaTEST-DUMMY`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID=manxtask-config-test`, `EXPO_PUBLIC_FIREBASE_APP_ID=1:123456789:android:abcdef`, `EXPO_PUBLIC_AUTH_MODE=firebase`.
- Path salinan: `.scratch/phase9/apk-config-test/app-release-config-test.apk`
- Ukuran: 103.856.611 byte
- SHA-256: `cd4f58ba13aefe11a837a139fb2f92b02629aaf5a9349e20c2787158d83a33e7`
- Build: `BUILD SUCCESSFUL in 1m 37s` (`.scratch/phase9/logs/build-release-config-test.log`)
- Verifikasi perangkat (`--mode=config-test`, log `.scratch/phase9/logs/verify-config-test.log`): **11 PASS, 0 FAIL**, cold launch `TotalTime: 1261 ms`, deep link `TotalTime: 624 ms`. Layar "Masuk ke akunmu" dengan input `login-email` dan `login-password`; bukan Beranda; bukan config error; notice development tidak muncul. Deep link `manxtask://settings` tetap menampilkan login, bukan Pengaturan. 0 FATAL EXCEPTION, 0 ReactNativeJS error.
- Bundle config-test memuat ketiga nilai dummy masing-masing 1 kemunculan; seluruh string dev yang diuji 0 (`.scratch/phase9/logs/apk-config-test-bundle-strings.log`).
- **NOT VERIFIED:** login jaringan Firebase production. Nilai dummy hanya membuktikan jalur konfigurasi sampai layar masuk; tidak ada kredensial/proyek Firebase production di environment ini.
- Bukti: `.scratch/phase9/logs/verify-config-test.log`, `.scratch/phase9/evidence/config-test-cold-screen.png`, `.scratch/phase9/evidence/config-test-verification.json`.

### 7.3 APK debug native (QA fungsional)

- Path: `mobile/android/app/build/outputs/apk/debug/app-debug.apk` dan salinan `.scratch/phase9/apk-debug/app-debug.apk`
- Ukuran: 79.709.059 byte
- SHA-256: `a1c1d4852d9c82667abc8981fe8696f4c1ebe6ea1ca4df33cce3754c42966de5`
- Build: `BUILD SUCCESSFUL in 26s`, 371 actionable tasks (`.scratch/phase9/logs/build-debug-apk.log`)
- Debug APK memuat JS dari Metro melalui `adb reverse tcp:8081 tcp:8081`; hasil E2E ada di bagian 8.

## 8. Hasil E2E per flow

Semua run memakai APK debug native `com.manxtask.dev` di `emulator-5554`, `E2E_TARGET=apk`, `EXPO_URL=exp://127.0.0.1:8081`, `--serial=emulator-5554`, pada commit `8bcbd53` dengan `dirty=false`. Report JSON ada di `.scratch/adb-qa/reports/`.

| Suite | Hasil | Runtime error | Run ID | gitHead | dirty | Report / Log |
| --- | --- | --- | --- | --- | --- | --- |
| `reminders-notifications` (mode pesawat aktif) | 18 PASS, 0 FAIL, 0 NV | 0 | `2026-12-30T09-41-51-163Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/reminders-notifications-2026-12-30T09-41-51-163Z.json`; `.scratch/phase9/logs/e2e-reminders-notifications-offline.log` |
| `regression` (Metro memory) | 13 PASS, 0 FAIL, 0 NV | 0 | `2026-12-30T10-14-11-502Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/regression-2026-12-30T10-14-11-502Z.json`; `.scratch/phase9/logs/e2e-regression-memory.log` |
| `smoke` (Metro memory) | 10 PASS, 0 FAIL, 3 NV (POC-07A/B/C visual lama) | 0 | `2026-12-30T10-17-44-018Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/smoke-2026-12-30T10-17-44-018Z.json`; `.scratch/phase9/logs/e2e-smoke-memory.log` |
| `phase7a-persistence` (Metro SQLite) | 17 PASS, 0 FAIL, 0 NV | 0 | `2026-12-30T10-20-48-421Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/phase7a-persistence-2026-12-30T10-20-48-421Z.json`; `.scratch/phase9/logs/apk-phase7a-persistence.log` |
| `phase7a-corrupt` (Metro SQLite) | 11 PASS, 0 FAIL, 0 NV | 0 | `2026-12-30T10-31-42-318Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/phase7a-corrupt-2026-12-30T10-31-42-318Z.json`; `.scratch/phase9/logs/apk-phase7a-corrupt.log` |
| `phase7a-benchmark` (Metro SQLite) | 10 PASS, 0 FAIL, 0 NV | 0 | `2026-12-30T10-40-27-937Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/phase7a-benchmark-2026-12-30T10-40-27-937Z.json`; `.scratch/phase9/logs/apk-phase7a-benchmark.log` |
| `sync-two-device` (Metro sync fake) | 25 PASS, 0 FAIL, 0 NV | 0 | `2026-12-30T10-44-39-248Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/sync-two-device-2026-12-30T10-44-39-248Z.json`; `.scratch/phase9/logs/apk-sync-two-device.log` |
| `phase7a-firebase-auth` (Metro Firebase Emulator) | 10 PASS, 0 FAIL, 0 NV | 0 | `2026-12-30T11-02-26-918Z` | `8bcbd53` | false | `.scratch/adb-qa/reports/phase7a-firebase-auth-2026-12-30T11-02-26-918Z.json`; `.scratch/phase9/logs/apk-phase7a-firebase-auth.log` |

Total 8 run APK Phase 9 pada `8bcbd53` (`dirty=false`): **114 PASS, 0 FAIL, 3 NOT VERIFIED (visual lama POC-07A/B/C), 0 runtime error**.

Run antara yang tidak dipakai sebagai hasil final:
- `reminders-notifications` Run ID `2026-12-30T08-28-14-922Z`: 17 PASS, 0 FAIL, 1 NOT VERIFIED (R-07 karena `airplane_mode_on=0`), 0 runtime error. Diulang dengan mode pesawat aktif dan menghasilkan 18/18 PASS.
- `regression` Run ID `2026-12-30T08-24-46-506Z`: 12 PASS, 1 FAIL (NAV-06 mengharapkan "Mode pengembangan lokal (memory)"), 0 runtime error. Penyebab: Metro dijalankan dengan SQLite default, sedangkan flow ini termasuk grup `suites-memory`. Diulang dengan `EXPO_PUBLIC_STORAGE_MODE=memory`: 13 PASS, 0 FAIL.
- `smoke` Run ID `2026-12-30T08-22-37-868Z`: 10 PASS, 0 FAIL, 3 NOT VERIFIED dengan Metro SQLite. Final memakai run memory `2026-12-30T10-17-44-018Z` (10 PASS, 0 FAIL, 3 NV).

## 9. Hal yang belum diverifikasi dan alasannya

1. **Login/registrasi/reset jaringan Firebase production**: NOT VERIFIED. Tidak ada kredensial/proyek Firebase production di environment ini. Bukti jalur konfigurasi memakai APK dummy non-demo (layar login tampil, deep link butuh login), bukan login nyata. `AUTH-08` tetap `PARTIALLY IMPLEMENTED`.
2. **Dialog izin notifikasi Android 13+ (API 33+)**: NOT VERIFIED. Perangkat hanya Android 12/API 32. `$ANDROID_HOME/system-images` tidak ada dan SDK tidak memiliki emulator/system image; tidak ada AVD API 33+ yang bisa dijalankan secara wajar.
3. **Perangkat fisik Android**: TIDAK ADA PERANGKAT FISIK TERHUBUNG. `adb devices -l` hanya emulator `emulator-5554` (MuMuPlayer). Semua hasil perangkat di laporan ini adalah emulator, bukan perangkat fisik.
4. **TalkBack**: NOT VERIFIED. Paket TalkBack/TTS/accessibility service tidak tersedia di emulator.
5. **Suite APK yang tidak dijalankan ulang di Phase 9**: 12 suite memory lain (auth core, auth branding, m4c-chart fixture, m4-crossmonth, m2c-storage pending/storage/layout, m3-cross-feature, m2a-profile setup/responsive, m2b-task-filter main/responsive) tidak diulang di Phase 9. Hanya dibuktikan di Phase 8 (commit `80e9fef`) dan tidak diklaim ulang untuk `8bcbd53`.
6. **Expo Doctor 20/20 tanpa check yang dinonaktifkan**: tidak tercapai karena proyek native sengaja di-commit. Check `appConfigFieldsNotSyncedCheck` tetap dinonaktifkan resmi; kompensasi script sinkronisasi 30 PASS.
7. **OQ belum diputuskan**: OQ-01, OQ-04, OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-13, OQ-14.
8. **iOS**: tidak dibangun.
9. **Push ke remote/tag**: tidak dilakukan sesuai instruksi.

## 10. Estimasi waktu vs aktual dan rekomendasi berikutnya

Estimasi sisa yang diberikan: 5-9 jam kerja aktif tanpa 20 run penuh, atau 8-13 jam dengan 20 run penuh. Aktual sesi: mulai ±14:40 WIB, selesai ±18:26 WIB (30 Desember 2026) = ±3 jam 46 menit waktu berjalan, termasuk menunggu build Gradle dan E2E Android. Delapan dari 20 run APK diulang (114 PASS, 0 FAIL, 3 NV visual, 0 runtime error). Sebagian besar waktu adalah menunggu proses otomatis (build Gradle, E2E Android, emulator), bukan interaksi manual.

Rekomendasi berikutnya:
1. Siapkan proyek Firebase production asli, isi env publiknya, lalu uji login, registrasi, reset kata sandi, dan error jaringan di perangkat fisik Android 12 dan 13+; perbarui `AUTH-08` hanya setelah ada bukti nyata.
2. Uji dialog runtime `POST_NOTIFICATIONS` di Android 13+ (izinkan dan tolak) dan verifikasi pengingat setelah izin diberikan/dicabut.
3. Jalankan TalkBack dan accessibility audit di perangkat yang memiliki paket TalkBack + TTS.
4. Putuskan OQ-01, OQ-04, OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-13, OQ-14 sebelum rilis production.
5. Pertahankan `mobile/scripts/check-native-config-sync.mjs` di host check setiap kali `app.json` atau file native berubah, karena check expo-doctor non-CNG tetap dinonaktifkan.
6. Tambahkan CI untuk host check dan build release gagal-tutup sebelum mengganti `ProductionConfigError` menjadi alur production penuh.
