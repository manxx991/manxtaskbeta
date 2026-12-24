# PHASE5C_CHECKPOINT.md

Tanggal: 24 Desember 2026
Tahap: Phase 5C - Expo Scaffold & Native Foundation
Status: SELESAI - GO (runtime Android fisik USER-VERIFIED PASS via Expo Go)

## Baseline

- Branch awal: `phase-5/architecture-preparation`
- Commit baseline: `b48b2a6fff2c066756a3f5e5c69ef596a49b816b` (`b48b2a6`)
- Tag: `phase-5b-complete`
- Branch kerja: `phase-5c/native-foundation`
- Remote: tidak ada (tidak dibuat, tidak push)

Verifikasi baseline sebelum perubahan (24 Desember 2026):
- `npm test`: 69 tes, 69 lulus, 0 gagal, exit 0; boundary check PASS (49 file, 0 siklus).
- `npm run test:auth:emulator`: 15 tes, 15 lulus, exit 0.
- `npx tsc -b`: exit 0.
- `npm run build`: exit 0.
- `npm audit`: 0 vulnerabilities, exit 0.

## Milestone

| Milestone | Isi | Status |
| --- | --- | --- |
| M1 | Environment audit dan architecture decision (ADR-001, ADR-002) | SELESAI: environment audit dicatat; `ADR-001-repository-structure.md` dan `ADR-002-native-technology-stack.md` dibuat |
| M2 | Expo scaffold dan shared core integration | SELESAI: `mobile/` Expo SDK 58 (expo 58.1.5, RN 0.88.2, React 19.3.0), alias `@manxtask/core/*` dan `@manxtask/application/*` ke root `src/`, Metro `watchFolders`, boundary checker diperluas, `expo export --platform android` sukses (1212 modules, `.hbc` 2.7 MB) |
| M3 | Theme, native components, dan navigation foundation | SELESAI: `ThemeProvider` dari shared tokens, 12 komponen wajib + `ThemeSwitcher`, custom bottom tab bar (Beranda, Tugas, tambah, Jadwal, Uang), Expo Router stack + placeholder screens, `NativeStoreProvider` dengan DI memory repository/auth/IdGenerator |
| M4 | Native runtime smoke test dan regression verification | SELESAI: `runCoreSmoke` (14 pemeriksaan) + layar smoke dev-only; Node harness 14/14 PASS; Metro export ke Hermes bytecode sukses (1212 modules, `.hbc` 2.7 MB); **USER-VERIFIED PASS** pada HP Android fisik via Expo Go (pengguna mengonfirmasi seluruh checklist termasuk smoke test); Metro log tanpa error/warning. Web baseline 69/69, Auth Emulator 15/15, boundary PASS |
| M5 | Dokumentasi, Git finalization, dan cleanup | SELESAI: PHASE5C_REPORT.md, ADR-001, ADR-002, ARCHITECTURE.md, README.md, PHASE5_IMPLEMENTATION_PLAN.md, QA_REPORT.md, PRD 6.14, design.md 17.1, risk register diperbarui; commit lokal dibuat; tag `phase-5c-complete` dibuat pada commit final; Metro server dipertahankan berjalan |

## Environment audit (M1)

| Item | Hasil |
| --- | --- |
| Windows | Windows 11 |
| Node.js | v24.21.0 |
| npm | 11.19.0 |
| Git | 2.53.0.windows.3 |
| Java/JDK | Tidak ada di PATH global; hanya JRE 21 Temurin di scratch Hermes (bukan JDK, tidak cukup untuk Gradle) |
| Android SDK | Tidak terpasang (`ANDROID_HOME`/`ANDROID_SDK_ROOT` kosong, `%LOCALAPPDATA%\Android\Sdk` tidak ada) |
| Android SDK Platform Tools / adb | Tidak tersedia |
| Android Studio | Tidak terpasang |
| Android Emulator | Tidak tersedia |
| Perangkat Android | Tidak ada yang terhubung |
| Virtualisasi firmware | `VirtualizationFirmwareEnabled: False`, `SecondLevelAddressTranslationExtensions: False` |
| Ruang penyimpanan | D: 142 GB bebas, C: 93 GB bebas |
| Network | npm registry, expo.dev, docs.expo.dev dapat diakses (HTTP 200) |

Konsekuensi: build APK/Gradle dan Android Emulator tetap BLOCKED karena tooling native mesin belum ada. Pengujian runtime dilakukan lewat HP Android fisik + Expo Go SDK 58 dan hasilnya **USER-VERIFIED PASS** (24 Desember 2026); tidak ada pemasangan tooling native atau perubahan environment global yang dilakukan.

## Keputusan awal (detail di ADR)

- Expo SDK 58 (`expo` 58.1.5, React Native 0.88.2, React 19.3.0) berdasarkan dist-tag `latest` npm dan dokumentasi `docs.expo.dev/versions/latest` (v58.0.0). SDK 59 baru dirilis 16 Desember 2026 dan masih di dist-tag `next`.
- Node 24.21.0 memenuhi syarat minimum Expo SDK 58 (Node 22.13+ atau 24.3+).
- Struktur repository: **web tetap di root + aplikasi Expo mandiri di `mobile/`** (tanpa npm workspaces), shared core diakses via alias `@manxtask/core/*` dan `@manxtask/application/*` ke `../src/core/*` dan `../src/application/*`. Detail di `ADR-001-repository-structure.md`.
- Application ID Android sementara: `com.manxtask.dev` (belum final untuk produksi).
- Web `src/index.css` di-scope ke `@source "../src"` agar `mobile/` dan dokumen tidak masuk ke CSS web.

## Verifikasi final (24 Desember 2026)

- Web `npm test`: 69 tes, 69 lulus, 0 gagal, exit 0; boundary check PASS (83 file, 49 src + 34 mobile/src, 0 siklus).
- Web `npx tsc -b`: exit 0.
- Web `npm run build`: exit 0, 71 modules, `index-4N038dIu.css` 29.10 kB, `index-Co5li5sw.js` 368.73 kB, built in 284ms.
- Web `npm audit`: 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, exit 0.
- Mobile `npx tsc --noEmit`: exit 0.
- Mobile `npx expo-doctor`: 20/20 checks passed, exit 0.
- Mobile `npx expo install --check`: Dependencies are up to date, exit 0.
- Mobile `npx expo export --platform android`: exit 0, 1212 modules, `_expo/static/js/android/entry-ed5e68d6dd741e65a30f6e07ada52684.hbc` (2.7 MB).
- Mobile Node harness (`scripts/smoke-node.ts`): 14/14 PASS, exit 0 (bukan bukti runtime Hermes).
- Mobile `npm audit`: 3 moderate severity vulnerabilities (transitive `minimatch` via `@expo/fingerprint`/`expo`; fix requires breaking downgrade ke Expo 52), exit 1.
- Android runtime (HP fisik via Expo Go): **USER-VERIFIED PASS**; Metro log: `Android Bundled 2747ms ... (1367 modules)`, `Android Bundled 64ms ... (1 module)`, tanpa error/warning; koneksi aktif dari `192.168.18.10` ke `192.168.18.21:8081`.
- Detail perangkat (merek/model, versi Android, versi Expo Go), screenshot, dan nilai teks runtime Hermes/Intl/timezone/UUID tidak diserahkan; tidak dicatat dan tidak dikarang.
- Tag `phase-5c-complete`: **dibuat** pada commit final Phase 5C.

## Blocker

Tidak ada blocker untuk fondasi Phase 5C. Yang tetap NOT TESTED: APK mandiri dan Gradle build, Firebase Authentication produksi, Google Sign-In, SQLite persistence, Firestore Security Rules, Firestore synchronization, Android notifications, TalkBack, Lint, iOS.
