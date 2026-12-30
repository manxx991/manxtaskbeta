# PHASE8_REPORT.md - Phase 8 Android QA & APK Release

## 1. Kesimpulan dan rekomendasi

**Phase 8 SELESAI untuk rilis internal QA; rekomendasi GO untuk rilis internal QA** dengan catatan eksplisit: build release ini **bukan production-ready**. APK Android ManxTask berdiri sendiri sudah dibangun, ditandatangani, dan diinstal di MuMuPlayer (`emulator-5554`, Android 12/API 32). APK release (`com.manxtask.dev`, versionCode 1, versionName 0.1.0) terbuka tanpa crash dan menampilkan `ProductionGuard` fail-closed ("Mode pengembangan tidak tersedia") sesuai keputusan pemilik; QA fungsional penuh memakai APK debug native `com.manxtask.dev` (Gradle, bukan Expo Go).

Hasil utama:
- `reminders-notifications` di APK: **18 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, Run ID `2026-12-30T03-02-42-031Z`, `gitHead 80e9fef`, `dirty=false`.
- Regresi 19 suite lama di APK: **364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error**.
- Total 20 run APK: **382 PASS, 0 FAIL, 6 NOT VERIFIED, 0 runtime error**.
- Channel `reminders`, tap notifikasi (background, foreground, cold start), mode pesawat, force-stop/restart, logout, ganti akun, dan channel sound fix terbukti di APK.
- TalkBack **NOT VERIFIED** (emulator tidak memiliki paket TalkBack/TTS); audit accessibility tree 16 layar (font 1.0 dan 1.3): 0 tombol tanpa label, 0 overflow.
- Perangkat fisik: **TIDAK ADA PERANGKAT FISIK TERHUBUNG**.
- Android lintRelease: **0 error, 53 warning** (exit 0).

## 2. Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 30 Desember 2026
- Branch: `phase-8/android-qa-apk-release` (dibuat dari `0c0ef7e31bc1df06fd4fc7dbb5682b39701f7fff`)
- Commit kode Phase 8: `c0bed98`, `f0d2858`, `fe5a602`, `80e9fef` (detail di bagian 10)
- Working tree saat seluruh E2E final: bersih (`git status --porcelain` kosong, `dirty=false`)
- Perangkat QA: MuMuPlayer `emulator-5554` (`MuMuPlayerGlobal-12.0-0`, model XiaoMi M2007J17C, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp). Tidak ada perangkat fisik.
- Toolchain lokal (`.scratch/phase8/toolchain/`, tidak di-commit): Temurin JDK 17.0.21.1+2, Gradle 9.4.1, Android SDK Platform 37.0, Build-Tools 37.0.0, NDK 27.1.12297006, CMake 3.31.6.
- Dependency baru: `expo-splash-screen ~58.0.16`; pin peer dependency bundled Expo SDK 58 untuk `expo-router`: `react-native-gesture-handler ~3.3.0`, `react-native-reanimated 4.7.1`, `react-native-worklets 0.13.3`.
- Keputusan arsitektur:
  - `mobile/android/` di-commit (aturan pemilik); tidak ada `build/`, `.gradle/`, `.cxx/`, `local.properties`, keystore, atau password di commit.
  - `ProductionGuard` tetap fail-closed pada build non-`__DEV__`.
  - QA fungsional penuh memakai APK debug native, bukan Expo Go.
  - `mobile/package.json` menonaktifkan check expo-doctor `appConfigFieldsNotSyncedCheck` (`"expo": {"doctor": {"appConfigFieldsNotSyncedCheck": {"enabled": false}}}`) karena native folder sengaja di-commit. Tanpa konfigurasi ini expo-doctor menghasilkan `19/20 checks passed`, 1 check failed, exit 1 (log `.scratch/phase8/logs/pre-expo-doctor.log`). Dengan konfigurasi ini: `19/19 checks passed. No issues detected!`, exit 0, dengan pesan eksplisit "The appConfigFieldsNotSyncedCheck is disabled..." di output.
  - `AppState.settings.remindersEnabled` adalah preferensi perangkat (`src/core/types.ts` baris 138: "Preferensi perangkat, bukan milik akun"; `NativeStoreProvider.tsx` baris 178: "Saklar global pengingat"), bukan state per akun. Logout membatalkan semua alarm (R-13); akun baru punya 0 pengingat terjadwal, 0 alarm, dan 0 judul pengingat akun lama (R-14).

## 3. Status deliverable A-J

| Deliverable | Status | Bukti | Catatan |
| --- | --- | --- | --- |
| A. Persiapan native/prebuild | SELESAI | `CI=1 npx expo prebuild --platform android` exit 0 (`.scratch/phase8/logs/prebuild.log`); `mobile/app.json` + `mobile/android/` di commit `fe5a602`; Expo Doctor 19/19 exit 0; lintRelease exit 0 | Tanpa `--clean`. Splash light `#FFFFFF` / dark `#0B1220`, adaptive icon final, notification icon `#2563EB`, defaultChannel `reminders`, `versionCode` 1, `SCHEDULE_EXACT_ALARM` |
| B. Signing dan build APK | SELESAI DENGAN CATATAN | APK release 103.874.007 byte, SHA-256 `6ed95588...`, v2 signed, terpasang dan menampilkan `ProductionGuard` tanpa crash; debug APK terpasang dan berjalan sampai Beranda | APK release tidak mencapai Home karena `ProductionGuard` fail-closed (keputusan pemilik) |
| C. QA fungsional di APK | SELESAI | `reminders-notifications` 18/18 PASS + 19 suite regresi 364 PASS / 0 FAIL / 6 NV; semua 0 runtime error pada `80e9fef` (`dirty=false`) | `E2E_TARGET=apk` ditambahkan ke harness |
| D. Perangkat fisik | NOT VERIFIED | `adb devices -l` hanya `emulator-5554` | TIDAK ADA PERANGKAT FISIK TERHUBUNG |
| E. TalkBack dan font scale | SELESAI DENGAN CATATAN | `.scratch/phase8/logs/a11y-audit.log`: 16 layar, unlabeled=0, outOfBounds=0; TalkBack tidak tersedia (`.scratch/phase8/logs/talkback-availability.log`) | TalkBack NOT VERIFIED; font scale 1.0 & 1.3 diuji dan dikembalikan ke 1.0 |
| F. Lint dan pemeriksaan statis | SELESAI | `lintRelease` exit 0 (0 error, 53 warning); semua host check exit 0 (bagian 5) | Firestore emulator butuh JRE 25; percobaan JDK 17 gagal, rerun JRE 25 lulus 12/12 |
| G. Pemeriksaan APK akhir | SELESAI | Hash, permission, signing, isi APK, `git grep` security scan, dan `ProductionGuard` diverifikasi (`.scratch/phase8/logs/security-scan.log`, `.scratch/phase8/logs/final-release-verification.log`) | Tidak ada keystore/password di repo/APK |
| H. Dokumentasi | SELESAI | `PHASE8_REPORT.md` + update dokumen status (commit dokumentasi terpisah) | - |
| I. Kebersihan lingkungan | SELESAI | Bagian 9 (`.scratch/phase8/logs/final-cleanup-verification.log`) | Metro/Gradle/adb reverse stopped, airplane mode off, Wi-Fi on, font 1.0, density 320 |
| J. Laporan akhir di chat | SELESAI | Jawaban akhir | - |

### 3.1 Deliverable A - konfigurasi native dan branding

- `mobile/app.json`: `android.versionCode: 1`; `android.permissions: ["android.permission.SCHEDULE_EXACT_ALARM"]`; adaptive icon background `#FFFFFF`; plugin `expo-notifications` `{ icon: "./assets/notification-icon.png", color: "#2563EB", defaultChannel: "reminders" }`; plugin `expo-splash-screen` `{ backgroundColor: "#FFFFFF", image: "./assets/splash-icon.png", imageWidth: 200, resizeMode: "contain", dark: { backgroundColor: "#0B1220", image: "./assets/splash-icon.png" } }`.
- Aset branding final dibuat dari `mobile/assets/branding/logo-mark.png` (crop resmi logo, tidak di-recolor/redraw) dengan skrip `.scratch/phase8/tools/generate_brand_assets.py`:
  - `mobile/assets/icon.png`: 1024x1024 RGB, 192.144 byte, SHA-256 `f777c1b33502ce0c3eccc3201e9a508a05b7db023950622b3430b49ef067e8ac`
  - `android-icon-foreground.png`: 1024x1024 RGBA, 154.599 byte, SHA-256 `871addfe833d4b7c5737b5d83555c581ca20f451be59be9d701f5d118dfc2b43`
  - `android-icon-background.png`: 1024x1024 RGBA `#FFFFFF`, 5.690 byte, SHA-256 `a852358ef7b15d2d3be7eb5ae0f7d1a1e3b6b8910361865ff6c5859798a10d25`
  - `android-icon-monochrome.png`: 1024x1024 RGBA silhouette putih, 21.319 byte, SHA-256 `bb275dd205e4520ed2f966052d7ca8cdfbfb1ad7de24946a1caa617f161d6556`
  - `splash-icon.png`: 1024x1024 RGBA (kartu putih rounded + emblem), 156.030 byte, SHA-256 `65344ef8e597f748653e201553fe6f3149f735495f54ea40229325175fd60a05`
  - `notification-icon.png`: 96x96 RGBA silhouette putih, 4.899 byte, SHA-256 `2d5896f7d127ab98cde8a0ef1af08242c73d977b6149d7093e8af15c6511c244`
  - `favicon.png`: 48x48 RGB, 1.672 byte, SHA-256 `a3a3b7e7428f0885cc0d37a5199272dee0bbda6040245f85b6a7ba88bf65257f`
- Manifest hasil build memuat `INTERNET`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `SCHEDULE_EXACT_ALARM`, `SYSTEM_ALERT_WINDOW`, `ACCESS_NETWORK_STATE`, `WAKE_LOCK`, storage maxSdk 32, dan permission badge launcher pihak ketiga.
- Versi final: compileSdk 37, targetSdk 36, minSdk 24, buildTools 37.0.0, NDK 27.1.12297006, Kotlin 2.2.10, Gradle 9.4.1, Hermes aktif, newArchEnabled true.
- `mobile/android/gradle.properties`: `android.enableMinifyInReleaseBuilds=true`, `android.enableShrinkResourcesInReleaseBuilds=true`, `android.cmakeVersion=3.31.6` (Ninja CMake 3.22.1 gagal di path Windows >260 karakter).
- `mobile/android/app/src/main/res/values/styles.xml`: `tools:targetApi="33"` pada `android:windowSplashScreenBehavior` untuk memperbaiki lint error NewApi.
- `mobile/android/app/build.gradle`: release signing membaca env/Gradle property `MANXTASK_RELEASE_STORE_FILE`, `MANXTASK_RELEASE_STORE_PASSWORD`, `MANXTASK_RELEASE_KEY_ALIAS`, `MANXTASK_RELEASE_KEY_PASSWORD`; debug memakai debug keystore default AGP (`~/.android/debug.keystore`), bukan keystore yang di-commit.

### 3.2 Deliverable B - signing dan build

- Keystore release internal: `D:\ManxTask\.scratch\phase8\keys\manxtask-release.jks` (alias `manxtask-release`, RSA 4096, validity 10.000 hari); password hanya di `D:\ManxTask\.scratch\phase8\keys\password.txt`. Keduanya berada di `.scratch/` yang gitignored dan tidak pernah di-commit.
- Reproduksi signing: set 4 env var di atas lalu:
  `cd mobile/android && ./gradlew :app:assembleRelease --warning-mode all --console=plain`
- Bila env tidak tersedia saat task release diminta, Gradle melempar `GradleException` (tidak fallback ke debug signing).
- Build release penuh pertama: `BUILD SUCCESSFUL in 52m`, 646 actionable tasks (594 executed, 52 up-to-date). Rebuild setelah fix `ScreenContainer` dan lint: `BUILD SUCCESSFUL in 4m 6s` (output APK tetap byte-identik). Host check final `assembleRelease`: `BUILD SUCCESSFUL in 57s`.
- Build debug (QA): `./gradlew :app:assembleDebug -PreactNativeArchitectures=x86_64 --console=plain`, `BUILD SUCCESSFUL in 1m 8s`, APK 79.703.991 byte, SHA-256 `9bb75404a8a1dc7784f99a94f650afaddec9e598927d3b829113d32bd042abb4`, signed `CN=Android Debug`.
- Verifikasi release: lihat bagian 6.1.

### 3.3 Deliverable C - perubahan harness E2E dan bukti APK

Perubahan harness (semua di commit kode Phase 8):
- `mobile/e2e/adb/device.mjs`: menambah `MANXTASK_PACKAGE = 'com.manxtask.dev'`, `getTargetMode()` (`E2E_TARGET=apk` vs default `expo-go`), `getTargetPackage()`. Saat mode APK: `getPid`/`forceStopExpo` memakai paket target, `launchExpo` menjalankan `am start -W -n com.manxtask.dev/.MainActivity`, `openRoute` memakai deep link `manxtask://`, `clearAppData()` menjalankan `pm clear com.manxtask.dev`, dan `deviceInfo().targetApp` mencatat mode/paket/versi. Mode default Expo Go tidak berubah.
- `mobile/e2e/adb/logs.mjs`: pola `/AndroidRuntime/` diganti `/\bE AndroidRuntime\b/` sehingga baris debug `D AndroidRuntime` dari `uiautomator` tidak dihitung sebagai runtime error; baris `FATAL EXCEPTION` dan `E AndroidRuntime` tetap terdeteksi.
- `mobile/e2e/tests/logs.test.mjs` (baru, 3 test): membuktikan baris debug uiautomator diabaikan, `FATAL EXCEPTION`/`E AndroidRuntime` terdeteksi, dan error `ReactNativeJS` terdeteksi.
- `mobile/e2e/tests/targetMode.test.mjs` (baru, 3 test): default Expo Go, `E2E_TARGET=apk` menargetkan `com.manxtask.dev`, nilai lain kembali ke Expo Go.
- `mobile/e2e/flows/phase7a-support.mjs`: `clearExpoData` memakai `device.clearAppData()`; `loginDevelopment` menerima opsi `{ waitFor: null }` untuk cold start notification.
- `mobile/e2e/flows/smoke.mjs`: POC-01/POC-02 sadar mode APK (memeriksa `targetApp` dan teks launch APK, bukan Expo Go 58.0.7).
- `mobile/e2e/flows/reminders-notifications.mjs`:
  - Header/instruksi mendukung APK.
  - R-04/R-06b/R-11/R-12: polling hierarchy sambil membuka ulang shade (maks 8 percobaan), fallback tap koordinat tengah kartu notifikasi (`screen.width/2`, `screen.height*0.375`) bila `uiautomator` mengembalikan window aplikasi/launcher, bukan SystemUI.
  - R-10: cek channel `reminders` di `dumpsys notification --noredact` milik paket target.
  - R-11: tap notifikasi dari cold start (proses dimatikan), login, detail tugas.
  - R-12: tap notifikasi saat aplikasi foreground.
  - R-13: logout membatalkan semua alarm (0 tersisa).
  - R-14: akun baru tidak mewarisi pengingat (count 0, alarm 0, tidak ada judul lama); saklar global perangkat tidak direset.
  - Latensi memakai jam perangkat `date '+%s%3N'` (ms), bukan jam host.
  - Offset trigger diperlonggar (4/6/4/6/4 menit) agar pembuatan entitas via UI yang lambat tidak melewatkan jendela alarm.
- `mobile/src/components/ScreenContainer.tsx`: `DevModeBanner` hanya dirender bila `storeStatus` true. Tanpa fix ini, `ProductionGuard` (yang berada di luar `NativeStoreProvider`) memanggil `useNativeStore()` lewat `DevModeBanner` dan release APK crash saat cold start (`ReactNativeJS Error: useNativeStore dipakai di luar NativeStoreProvider`, `FATAL EXCEPTION`). `ProductionGuard` tetap fail-closed.
- `mobile/src/platform/notificationScheduler.ts`: tidak mengirim `sound: 'default'` saat membuat channel. expo-notifications menganggap nilai `sound` apa pun sebagai nama file raw resource dan mencatat error "Custom sound 'default' not found in native app"; tanpa field `sound`, channel memakai suara default sistem (`mSound=content://settings/system/notification_sound`). Test `mobile/tests/notificationScheduler.test.ts` diperbarui dan tetap 10/10 PASS.

Kegagalan run antara dan perbaikannya:
- Run `2026-12-30T00-32-24-052Z` (dirty): timeout menunggu alarm tugas A karena trigger terlalu dekat; offset dinaikkan.
- Run `2026-12-30T00-39-39-612Z` (dirty): 13 PASS, 1 FAIL (R-12), 1 NV (R-07). Penyebab R-12: uiautomator mengembalikan window aplikasi, bukan SystemUI;
- Run `2026-12-30T01-23-52-492Z` (dirty): 15 PASS, 2 FAIL (R-04, R-14), 1 NV (R-07). R-04 flaky shade dump; R-14 mengungkap bahwa `remindersEnabled` adalah setting global perangkat (bukan kebocoran state).
- Run final `2026-12-30T03-02-42-031Z` pada `80e9fef` (`dirty=false`): **18 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**. Semua tap ditemukan via uiautomator dari `com.android.systemui`.

### 3.4 Deliverable D - perangkat fisik

**TIDAK ADA PERANGKAT FISIK TERHUBUNG.** `adb devices -l` hanya menampilkan `emulator-5554` (MuMuPlayer/Android 12, x86_64, 720x1280, density 320). MuMuPlayer/emulator tidak diklaim sebagai perangkat fisik.

Belum diuji di perangkat fisik: login/daftar, Home, Tugas, Jadwal, Keuangan, Pengaturan, Pengingat, notifikasi, rotation/portrait, keyboard, back gesture, cold start.

### 3.5 Deliverable E - TalkBack dan font scale

- TalkBack: **NOT VERIFIED.** Bukti:
  - `adb shell "pm list packages | grep -i -E 'talkback|marvin|tts|accessibility|speech'"` -> tidak ada hasil (exit 1).
  - `settings get secure enabled_accessibility_services` = `null`; `accessibility_enabled` = `0`; `tts_default_synth` = `null`.
  - Emulator hanya memiliki `com.android.vending` (Play Store tanpa akun) dan total 66 paket.
  - Log: `.scratch/phase8/logs/talkback-availability.log`.
- Audit accessibility tree (sumber label yang dibaca TalkBack):
  - Perintah: `E2E_TARGET=apk node .scratch/phase8/tools/a11y-audit.mjs`
  - Hasil: `A11Y_SUMMARY screens=16 unlabeled=0 outOfBounds=0`
  - Layar diuji pada font 1.0 dan 1.3: Beranda, Tugas, Jadwal, Keuangan, Pengaturan, Pengingat, Tambah tugas, dialog logout.
  - 0 tombol clickable tanpa label text/content-desc; 0 node overflow horizontal pada kedua skala font.
  - Temuan kecil (BACKLOG, tidak menghalangi): pada font 1.0, chip hari `Sabtu 2 Jan 2027` di strip jadwal berlebar 36 px (sebagian terpotong di tepi scroll horizontal) dan dua chip interval pengingat (`6 jam sebelum`, `1 hari sebelum`) terlihat 12 px tinggi karena terlipat viewport sebelum di-scroll. Keduanya memiliki label dan dapat dijangkau dengan scroll.
  - Bukti: `.scratch/phase8/logs/a11y-audit.log`, `.scratch/phase8/logs/a11y-audit.json`, `.scratch/phase8/evidence/a11y/font-1.0-*.png`, `font-1.3-*.png`, `*.xml`.
- Penolakan izin notifikasi (Android 12):
  - Toggle sistem "All ManxTask notifications" dimatikan lewat Settings (`APP_NOTIFICATION_SETTINGS`).
  - Aplikasi menampilkan: `Izin notifikasi` = `Ditolak`, `Status izin notifikasi perangkat: Ditolak.`, `Pengingat belum aktif.`, tombol `Buka pengaturan izin`, `Pengingat belum aktif karena izin notifikasi belum diberikan.`, `Pengingat terjadwal: 0`, switch `checked=false`.
  - Mengetuk saklar pengingat saat izin ditolak tidak mengaktifkan pengingat; 0 alarm pending.
  - Setelah toggle sistem dinyalakan kembali: `Diizinkan`, `Pengingat aktif untuk akun ini.`, 0 terjadwal.
  - Bukti: `.scratch/phase8/logs/notif-settings-off.xml`, `.scratch/phase8/logs/notif-settings-on.xml`, `.scratch/phase8/logs/permission-denied-switch.log`, `.scratch/phase8/logs/permission-denied-alarm-count.log`, `.scratch/phase8/evidence/permission-denied.png`.
  - Android 13+ runtime permission dialog: **NOT VERIFIED** (perangkat hanya Android 12/API 32, tidak memiliki runtime permission `POST_NOTIFICATIONS`).

### 3.6 Deliverable F - lint Android

- Perintah: `cd mobile/android && ./gradlew :app:lintRelease --console=plain`
- Exit: **0** (`LINT_RELEASE_EXIT=0`)
- Hasil: **0 error, 53 warning** (`mobile/android/app/build/reports/lint-results-release.txt`)
- Error yang diperbaiki: `styles.xml:12: Error: android:windowSplashScreenBehavior requires API level 33 (current min is 24) [NewApi]` -> `<item name="android:windowSplashScreenBehavior" tools:targetApi="33">icon_preferred</item>`.
- Rincian warning (tidak diperbaiki karena bukan error; sebagian dari resource generated/library): 25 `IconExtension`, 6 `UnusedResources`, 6 `PrivateResource`, 5 `IconLauncherShape`, 5 `IconDuplicatesConfig`, 1 `UnusedAttribute`, 1 `ScopedStorage`, 1 `LockedOrientationActivity`, 1 `IconXmlAndPng`, 1 `DiscouragedApi`, 1 `AndroidGradlePluginVersion`.
- Build release warning (`--warning-mode all`, total 6 baris `WARNING:`): `android.builtInKotlin=false` deprecated, `android.newDsl=false` deprecated, API `applicationVariants`/`testVariants`/`unitTestVariants`/`libraryVariants` obsolete (dari plugin/library), plus deprecation sintaks penugasan Groovy DSL dari plugin.

### 3.7 Deliverable G - keamanan dan isi APK

- `git ls-files` tidak memuat `.jks`, `.keystore`, `.env`, `local.properties`, atau file password. Pencarian `BEGIN PRIVATE KEY`, `AIza...`, `MANXTASK_RELEASE_STORE_PASSWORD=...` di repo: tidak ada hasil.
- Keystore release dan password berada di `.scratch/phase8/keys/` dan terkonfirmasi di-ignore oleh `.gitignore` (`git check-ignore`).
- `unzip -l app-release.apk`: 1.135 file; 0 file `.env`, keystore, `.jks`, `local.properties`, atau password.
- Bundle JS release memuat `Mode pengembangan tidak tersedia` (guard) dan `dev-password` (kredensial development `memoryAuth.ts` yang tidak dapat diakses karena `ProductionGuard` selalu dirender saat `__DEV__` false). Tidak ada API key Firebase (`AIza...` = 0) di bundle.
- Release APK: install sukses, launch `COLD` `TotalTime: 1293 ms`, PID 16996, hierarchy menampilkan `ManxTask`, `Mode pengembangan tidak tersedia`, dan pesan guard; `FATAL EXCEPTION` = 0. Screenshot: `.scratch/phase8/evidence/final-release-production-guard.png`; log: `.scratch/phase8/logs/final-release-verification.log`.

## 4. Tabel E2E APK

Semua run memakai APK debug native `com.manxtask.dev` di `emulator-5554` dengan `E2E_TARGET=apk EXPO_URL=exp://127.0.0.1:8081 node <flow> --serial=emulator-5554`, Metro via `adb reverse tcp:8081 tcp:8081`, pada commit `80e9fef` (`dirty=false`). Report JSON ada di `.scratch/adb-qa/reports/`.

| Flow | Hasil | Jumlah check (P/F/NV) | Runtime error | Run ID | gitHead | dirty | Log / Report |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `reminders-notifications` (final) | **18 PASS, 0 FAIL, 0 NOT VERIFIED** | 18 (18/0/0) | 0 | `2026-12-30T03-02-42-031Z` | `80e9fef` | false | `.scratch/phase8/logs/final2-reminders-notifications.log`; `.scratch/adb-qa/reports/reminders-notifications-2026-12-30T03-02-42-031Z.json` |
| `regression` | 13 PASS, 0 FAIL, 0 NV | 13 (13/0/0) | 0 | `2026-12-30T03-37-36-082Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-regression.log`; `.scratch/adb-qa/reports/regression-2026-12-30T03-37-36-082Z.json` |
| `smoke` | 10 PASS, 0 FAIL, 3 NV | 13 (10/0/3) | 0 | `2026-12-30T03-41-00-353Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-smoke.log`; `.scratch/adb-qa/reports/smoke-2026-12-30T03-41-00-353Z.json` |
| `auth --part=core` | 22 PASS, 0 FAIL, 0 NV | 22 (22/0/0) | 0 | `2026-12-30T03-42-59-401Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-auth-core.log`; `.scratch/adb-qa/reports/auth-core-2026-12-30T03-42-59-401Z.json` |
| `auth --part=branding` | 16 PASS, 0 FAIL, 0 NV | 16 (16/0/0) | 0 | `2026-12-30T03-47-46-683Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-auth-branding.log`; `.scratch/adb-qa/reports/auth-branding-2026-12-30T03-47-46-683Z.json` |
| `m4c-chart --suite=fixture` | 24 PASS, 0 FAIL, 3 NV | 27 (24/0/3) | 0 | `2026-12-30T03-54-17-613Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m4c-chart-fixture.log`; `.scratch/adb-qa/reports/m4c-chart-fixture-2026-12-30T03-54-17-613Z.json` |
| `m4-crossmonth` | 20 PASS, 0 FAIL, 0 NV | 20 (20/0/0) | 0 | `2026-12-30T03-58-09-764Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m4-crossmonth.log`; `.scratch/adb-qa/reports/m4-crossmonth-2026-12-30T03-58-09-764Z.json` |
| `m2c-storage --part=pending` | 11 PASS, 0 FAIL, 0 NV | 11 (11/0/0) | 0 | `2026-12-30T04-15-41-703Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m2c-pending.log`; `.scratch/adb-qa/reports/m2c-pending-2026-12-30T04-15-41-703Z.json` |
| `m2c-storage --part=storage` | 19 PASS, 0 FAIL, 0 NV | 19 (19/0/0) | 0 | `2026-12-30T04-22-09-703Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m2c-storage.log`; `.scratch/adb-qa/reports/m2c-storage-2026-12-30T04-22-09-703Z.json` |
| `m2c-storage --part=layout` | 7 PASS, 0 FAIL, 0 NV | 7 (7/0/0) | 0 | `2026-12-30T04-32-41-536Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m2c-layout.log`; `.scratch/adb-qa/reports/m2c-layout-2026-12-30T04-32-41-536Z.json` |
| `m3-cross-feature --part=main` | 70 PASS, 0 FAIL, 0 NV | 70 (70/0/0) | 0 | `2026-12-30T04-39-31-239Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m3-cross-feature.log`; `.scratch/adb-qa/reports/m3-main-2026-12-30T04-39-31-239Z.json` |
| `m2a-profile --part=setup` | 23 PASS, 0 FAIL, 0 NV | 23 (23/0/0) | 0 | `2026-12-30T05-22-32-195Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m2a-setup.log`; `.scratch/adb-qa/reports/m2a-setup-2026-12-30T05-22-32-195Z.json` |
| `m2a-profile --part=responsive` | 15 PASS, 0 FAIL, 0 NV | 15 (15/0/0) | 0 | `2026-12-30T05-30-00-349Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m2a-responsive.log`; `.scratch/adb-qa/reports/m2a-responsive-2026-12-30T05-30-00-349Z.json` |
| `m2b-task-filter --part=main` | 30 PASS, 0 FAIL, 0 NV | 30 (30/0/0) | 0 | `2026-12-30T05-41-48-431Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m2b-main.log`; `.scratch/adb-qa/reports/m2b-main-2026-12-30T05-41-48-431Z.json` |
| `m2b-task-filter --part=responsive` | 11 PASS, 0 FAIL, 0 NV | 11 (11/0/0) | 0 | `2026-12-30T06-00-44-406Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-m2b-responsive.log`; `.scratch/adb-qa/reports/m2b-responsive-2026-12-30T06-00-44-406Z.json` |
| `phase7a-persistence` | 17 PASS, 0 FAIL, 0 NV | 17 (17/0/0) | 0 | `2026-12-30T06-15-02-484Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-phase7a-persistence.log`; `.scratch/adb-qa/reports/phase7a-persistence-2026-12-30T06-15-02-484Z.json` |
| `phase7a-corrupt` | 11 PASS, 0 FAIL, 0 NV | 11 (11/0/0) | 0 | `2026-12-30T06-25-50-085Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-phase7a-corrupt.log`; `.scratch/adb-qa/reports/phase7a-corrupt-2026-12-30T06-25-50-085Z.json` |
| `phase7a-benchmark` | 10 PASS, 0 FAIL, 0 NV | 10 (10/0/0) | 0 | `2026-12-30T06-34-33-409Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-phase7a-benchmark.log`; `.scratch/adb-qa/reports/phase7a-benchmark-2026-12-30T06-34-33-409Z.json` |
| `sync-two-device` | 25 PASS, 0 FAIL, 0 NV | 25 (25/0/0) | 0 | `2026-12-30T06-38-09-882Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-sync-two-device.log`; `.scratch/adb-qa/reports/sync-two-device-2026-12-30T06-38-09-882Z.json` |
| `phase7a-firebase-auth` | 10 PASS, 0 FAIL, 0 NV | 10 (10/0/0) | 0 | `2026-12-30T06-55-30-229Z` | `80e9fef` | false | `.scratch/phase8/logs/apk-phase7a-firebase-auth.log`; `.scratch/adb-qa/reports/phase7a-firebase-auth-2026-12-30T06-55-30-229Z.json` |

Ringkasan:
- 19 suite regresi lama: **364 PASS, 0 FAIL, 6 NOT VERIFIED (POC-07A/B/C dan VR-01/02/09 - visual lama), 0 runtime error**.
- Ditambah `reminders-notifications`: **382 PASS, 0 FAIL, 6 NOT VERIFIED, 0 runtime error**.

### 4.1 Detail run final `reminders-notifications` (`2026-12-30T03-02-42-031Z`)

- Mulai `2026-12-30T03:02:40.900Z`, selesai `2026-12-30T03:31:00.209Z` (1.699 detik), `error: null`, `RUNTIME_ERRORS: 0`, exit 0.
- R-01 PASS: `Status izin: Diizinkan; saklar off; Pengingat terjadwal: 0`.
- R-02 PASS: `status="Pengingat aktif untuk akun ini.", checked=true, "Pengingat terjadwal: 0"`.
- R-10 PASS: `NotificationChannel{mId='reminders', mName=Pengingat ManxTask, mImportance=4, mSound=content://settings/system/notification_sound, mVibration=[0, 250, 250, 250], mVibrationEnabled=true, mShowBadge=true, mDeleted=false}`.
- R-03a PASS: count 1, alarm `2026-12-30 10:08:00`.
- R-03 PASS: notifikasi tugas muncul, latensi **690 ms**.
- R-07 PASS: `airplane_mode_on=1, notifikasi=muncul`.
- R-04 PASS: tap notifikasi tugas via uiautomator -> "Detail tugas" `Pengingat E2E tugas`.
- R-05 PASS: alarm baru `2026-12-30 10:18:00`; notifikasi lama tidak muncul; setelah selesai alarm kosong.
- R-06a PASS: 8 alarm mingguan mulai `2026-12-30 10:19:00`.
- R-06 PASS: notifikasi kelas muncul, latensi **907 ms**.
- R-06b PASS: tap notifikasi kelas -> "Detail jadwal" `Pengingat E2E Kuliah`.
- R-08 PASS: 9 alarm -> 0 setelah force-stop -> 9 setelah restart; notifikasi muncul, latensi **418 ms**.
- R-12 PASS: tap notifikasi saat foreground -> detail tugas D; `pid 23843->23843`; tanpa crash.
- R-11 PASS: proses mati (`pid null`), notifikasi tetap ada, tap -> login -> detail tugas E; tanpa crash.
- R-13 PASS: setelah logout 0 alarm tersisa.
- R-14 PASS: `count="Pengingat terjadwal: 0", checked=true, alarm=0, bocor=0`.
- R-09 PASS: 0 JS error; 0 kata sandi uji bocor.
- R-09b PASS: 0 `FATAL EXCEPTION`.

### 4.2 Mode pesawat/offline

Bukti `.scratch/phase8/logs/final-offline-proof.log`:
- `settings get global airplane_mode_on` = `1`
- `ping -c 1 -W 2 8.8.8.8` -> `connect: Network is unreachable`
- `dumpsys connectivity` -> `Active default network: none`
- Status bar menampilkan ikon pesawat (screenshot `.scratch/phase8/logs/final-offline-status.png`)
- Flow run final berjalan dengan Metro via `adb reverse tcp:8081 tcp:8081` dan R-07 PASS.

## 5. Tabel host check final

Semua dijalankan pada commit `80e9fef` dengan log di `.scratch/phase8/logs/`. Ringkasan mesin: `.scratch/phase8/logs/final-host-summary.log`.

| Perintah persis | Exit | Angka / hasil nyata | Log |
| --- | --- | --- | --- |
| `npm test` | 0 | `ℹ tests 74`, `ℹ pass 74`, `ℹ fail 0`; boundary 179 file (54 src + 125 mobile/src), 0 siklus; SVG guard 125 file, 0 pelanggaran; `PASS: batas arsitektur aman (179 file, 179 modul diperiksa).` | `.scratch/phase8/logs/final-web-npm-test.log` |
| `node scripts/check-boundaries.mjs` | 0 | 179 file, 0 siklus; 125 file SVG, 0 pelanggaran | `.scratch/phase8/logs/final-web-boundaries.log` |
| `npx tsc -b` | 0 | tanpa output | `.scratch/phase8/logs/final-web-tsc.log` |
| `npm run build` | 0 | `✓ 73 modules transformed.`; `dist/assets/index-DTXnJbjg.js 379.20 kB │ gzip: 106.53 kB`; `✓ built in 301ms` | `.scratch/phase8/logs/final-web-build.log` |
| `npm run test:auth:emulator` | 0 | `ℹ tests 15`, `ℹ pass 15`, `ℹ fail 0` | `.scratch/phase8/logs/final-web-auth-emulator.log` |
| `JAVA_HOME=.scratch/jre25/... npm run test:firestore` | 0 | `ℹ tests 12`, `ℹ pass 12`, `ℹ fail 0` | `.scratch/phase8/logs/final-web-firestore-emulator.log` |
| `npm run test:firestore` dengan JDK 17 (percobaan pertama) | 1 | `Error: firebase-tools no longer supports Java version before 25. Please install a JDK at version 25 or above` | `.scratch/phase8/logs/final-web-firestore-emulator-jdk17-first-attempt.log` |
| `cd mobile && npm run typecheck` | 0 | tanpa output | `.scratch/phase8/logs/final-mobile-tsc.log` |
| `bash .scratch/run-mobile-tests.sh` | 0 | 33 file; `tests 398`, `pass 398`, `fail 0`; `MOBILE_TSC:0` | `.scratch/phase8/logs/final-mobile-tests.log` |
| `cd mobile && npm run doctor` | 0 | `Running 19 checks...`; `19/19 checks passed. No issues detected!` (1 check disabled via package.json, pesan dicetak) | `.scratch/phase8/logs/final-mobile-doctor.log` |
| `cd mobile && npx expo install --check` | 0 | `Dependencies are up to date` | `.scratch/phase8/logs/final-mobile-expo-check.log` |
| `cd mobile && npm run test:charts` | 0 | `PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount.` | `.scratch/phase8/logs/final-mobile-charts.log` |
| `cd mobile && npm run export:android` | 0 | `Exported: dist`; `entry-dad47b4b3b7427b92f735387ddbd7d35.hbc` (5.4MB; 5.391.297 byte) | `.scratch/phase8/logs/final-mobile-export.log` |
| `cd mobile/android && ./gradlew :app:lintRelease --console=plain` | 0 | `BUILD SUCCESSFUL in 1m 7s`; 0 error, 53 warning | `.scratch/phase8/logs/final-gradle-lint.log` |
| `cd mobile/android && ./gradlew :app:assembleRelease --warning-mode all --console=plain` | 0 | `BUILD SUCCESSFUL in 57s`; 646 actionable tasks (57 executed, 589 up-to-date) | `.scratch/phase8/logs/final-gradle-release.log` |
| `node --test mobile/e2e/tests/*.test.mjs` | 0 | 20 test, 20 pass (deviceLock 7, inputPolicy 7, logs 3, targetMode 3) | `.scratch/phase8/logs/final-e2e-tests.log` |
| `aapt2 dump badging/permissions`, `apksigner verify`, `zipalign -c -v 4` | 0 | lihat bagian 6.1 | `.scratch/phase8/logs/release-apk-*.log` |

## 6. Metadata APK

### 6.1 APK release (deliverable utama)

- Path: `D:\ManxTask\mobile\android\app\build\outputs\apk\release\app-release.apk`
- Ukuran: **103.874.007 byte**
- SHA-256: **`6ed955883a477b769f1c41d8d8f39a72c5b948d128b41c26c1c65063bff5ed82`**
- Package: **`com.manxtask.dev`**; versionCode: **1**; versionName: **0.1.0**; label: `ManxTask`
- compileSdk: **37**; targetSdk: **36**; minSdk: **24**; buildTools: 37.0.0; NDK 27.1.12297006; Kotlin 2.2.10; Gradle 9.4.1; Hermes aktif; newArchEnabled=true
- Signing (`apksigner verify --verbose --print-certs`): v1 false, **v2 true**, v3 false; 1 signer; DN `CN=ManxTask QA Release, OU=Internal QA, O=ManxTask, L=Jakarta, ST=DKI Jakarta, C=ID`; certificate SHA-256 `3e49e0d27fa71c74ddcb211a4d0033baa2c8310bbe133b099987f2e1f5b9f12f`; RSA 4096 bit
- Permission: **29 `uses-permission`** + 1 permission declaration. Yang relevan: `android.permission.INTERNET`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `SCHEDULE_EXACT_ALARM`, `ACCESS_NETWORK_STATE`, `WAKE_LOCK`, `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`/`WRITE_EXTERNAL_STORAGE` (maxSdkVersion 32), `com.google.android.c2dm.permission.RECEIVE`, permission badge launcher pihak ketiga.
- Native libraries: 27 `.so` per ABI untuk `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64` (108 library). Contoh x86_64: `libappmodules.so`, `libexpo-modules-core.so`, `libexpo-sqlite.so`, `libhermesvm.so`, `libreactnative.so`, `libreanimated.so`, `libworklets.so`, `librnscreens.so`, `libgesturehandler.so`, `libreact_codegen_rnsvg.so`, dll.
- Isi APK: 1.135 file; `assets/index.android.bundle` 4.377.040 byte; `assets/app.config` 1.204 byte; 0 keystore/password/.env.
- Manifest notifikasi: `expo.modules.notifications.service.NotificationsService` (receiver), `ExpoFirebaseMessagingService` (service), `NotificationForwarderActivity` (activity); meta-data icon `@drawable/notification_icon`, color `@color/notification_icon_color` (#2563EB), `com.google.firebase.messaging.default_notification_channel_id` = `reminders`.
- Verifikasi perangkat: terpasang via `adb install app-release.apk` (exit 0), launch `LaunchState: COLD`, `TotalTime: 1293 ms`, layar `ManxTask` + `Mode pengembangan tidak tersedia`, 0 `FATAL EXCEPTION`; log `.scratch/phase8/logs/final-release-verification.log`.

### 6.2 APK debug (QA)

- Path: `D:\ManxTask\mobile\android\app\build\outputs\apk\debug\app-debug.apk`
- Ukuran: 79.703.991 byte
- SHA-256: `9bb75404a8a1dc7784f99a94f650afaddec9e598927d3b829113d32bd042abb4`
- Signing: `CN=Android Debug` dari `~/.android/debug.keystore` (tidak ada keystore di repo)
- ABI: `x86_64` saja (`-PreactNativeArchitectures=x86_64`)
- JS dimuat dari Metro via `adb reverse tcp:8081 tcp:8081`

### 6.3 Lint dan warning

Lihat bagian 3.6: `lintRelease` exit 0, 0 error, 53 warning. Tidak ada error yang disembunyikan; warning berasal dari resource generated/library dan konfigurasi template.

## 7. Temuan TalkBack dan font scale

- TalkBack: **NOT VERIFIED** - tidak ada paket TalkBack/TTS/accessibility service di emulator (`.scratch/phase8/logs/talkback-availability.log`). Tidak diklaim lulus.
- Audit accessibility tree: 16 layar (8 layar x font 1.0 dan 1.3), **0 tombol clickable tanpa label**, **0 node overflow**; 2 temuan kecil touch-size/partial-clipping dicatat sebagai BACKLOG (`.scratch/phase8/logs/a11y-audit.log`, `.scratch/phase8/logs/a11y-audit.json`).
- Font scale 1.3: tidak ada overflow horizontal pada layar yang diuji; nilai dikembalikan ke 1.0 (`.scratch/phase8/logs/final-cleanup-verification.log`).

## 8. Hal yang belum diverifikasi dan alasannya

1. **Perangkat fisik Android**: TIDAK ADA PERANGKAT FISIK TERHUBUNG. Belum diuji: login/daftar, Home, Tugas, Jadwal, Keuangan, Pengaturan, Pengingat, notifikasi, rotation/portrait, keyboard, back gesture, cold start.
2. **TalkBack**: NOT VERIFIED; emulator tidak memiliki paket TalkBack/TTS/accessibility service dan tidak ada akun Google Play Store.
3. **Izin notifikasi Android 13+**: NOT VERIFIED; perangkat hanya Android 12/API 32. Penolakan notifikasi level aplikasi di Android 12 sudah diuji lewat Settings.
4. **APK release mencapai Home**: tidak berlaku; `ProductionGuard` fail-closed menampilkan "Mode pengembangan tidak tersedia" dan tidak boleh dilewati.
5. **AUTH-08 / Firebase production**: tidak ada kredensial/proyek Firebase production; status tetap PARTIALLY IMPLEMENTED.
6. **NFR-06 perangkat fisik**: TIDAK DIUKUR; benchmark APK di MuMuPlayer: save median 5.484 ms, p95 8.285 ms; load median 20.372 ms, p95 29.362 ms; DB 352.256 byte (Run ID `2026-12-30T06-34-33-409Z`).
7. **Splash screen visual on-device**: aset dan konfigurasi diverifikasi lewat build/resource dan splash terpasang di APK; tidak ada screenshot khusus splash karena durasinya singkat.
8. **iOS**: tidak dibangun.

## 9. Cleanup lingkungan dan estimasi waktu

Bukti: `.scratch/phase8/logs/final-cleanup-verification.log`.

- `emulator-5554` terhubung; `font_scale=1.0`; `wm density` = Physical density 320, tanpa override; `wm size` = 720x1280; `airplane_mode_on=0`; `wifi_on=1`; koneksi Wi-Fi aktif dan `ping 8.8.8.8` berhasil.
- Aplikasi `com.manxtask.dev` (release APK final) terpasang, sudah di-force-stop (`pidof` kosong).
- `adb reverse --list` kosong.
- Locks: `.scratch/adb-qa/locks/` kosong.
- Port 8081, 8085, 9099, 4000, 4400, 4500 bebas.
- Gradle daemon dihentikan (`./gradlew --stop`, `1 Daemon stopped`).
- Working tree bersih pada commit kode `80e9fef`; commit dokumentasi dibuat terpisah setelah laporan ini ditulis.
- Tidak ada tag baru, tidak ada `git push`.

Estimasi waktu:
- Estimasi prompt: 11-19 jam kerja aktif (total), 8-14 jam untuk sisa pekerjaan.
- Aktual sesi: mulai ± 05:35 WIB, selesai ± 14:30 WIB (30 Des 2026) = **± 8 jam 55 menit waktu berjalan**, termasuk waktu tunggu otomatis: build Gradle release pertama 52 menit, build lainnya ± 15 menit, E2E APK 20 run ± 4 jam 35 menit, host check ± 5 menit. Sebagian besar waktu adalah menunggu proses otomatis, bukan interaksi aktif. Lebih pendek dari estimasi karena toolchain, prebuild, aset branding, dan build APK awal sudah diselesaikan pada bagian sebelumnya dari sesi yang sama.

## 10. Daftar commit Phase 8 dan rekomendasi berikutnya

| Commit | Pesan |
| --- | --- |
| `c0bed98` | `feat(mobile): configure Android release build, final branding, and guard fixes` |
| `f0d2858` | `test(e2e): support standalone APK target and extend reminder checks` |
| `fe5a602` | `feat(android): commit native Android project with release signing config` |
| `80e9fef` | `test(e2e): make notification tap wait deterministic and harden new-account check` |
| commit dokumentasi | commit terakhir yang menambahkan `PHASE8_REPORT.md` dan memperbarui dokumen status; lihat `git log -- PHASE8_REPORT.md` |

Rekomendasi berikutnya:
1. Uji APK di perangkat Android fisik (minimal Android 12 dan 13+) untuk menutup Deliverable D/E dan permintaan izin notifikasi Android 13+.
2. Bila ingin TalkBack diverifikasi, pasang TalkBack + TTS di perangkat/emulator yang mendukung.
3. Putuskan apakah preferensi `remindersEnabled` tetap perangkat (saat ini) atau perlu per akun; perubahan ini menyentuh model `DeviceSettings` dan semua test pengingat.
4. Siapkan adapter autentikasi/penyimpanan produksi sebelum melepas `ProductionGuard`; jangan melemahkan guard sampai adapter production tersedia.
5. Putuskan apakah `mobile/android/` tetap di-commit atau dikelola lewat config plugin; bila `npx expo prebuild --clean` dijalankan, edit manual Gradle (signing, shrinkResources, tools:targetApi/CMake) harus diterapkan ulang.
