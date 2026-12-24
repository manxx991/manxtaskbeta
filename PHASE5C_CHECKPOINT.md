# PHASE5C_CHECKPOINT.md

Tanggal: 24 Desember 2026
Tahap: Phase 5C - Expo Scaffold & Native Foundation
Status: IN PROGRESS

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
| M2 | Expo scaffold dan shared core integration | BELUM |
| M3 | Theme, native components, dan navigation foundation | BELUM |
| M4 | Native runtime smoke test dan regression verification | BELUM |
| M5 | Dokumentasi, Git finalization, dan cleanup | BELUM |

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

Konsekuensi: build/run Android (emulator atau perangkat fisik) belum dapat dilakukan tanpa pemasangan Android SDK/emulator atau perangkat fisik. Phase 5C akan melaporkan **PARTIAL** jika runtime Android tetap tidak tersedia, dan tidak mengklaim Android runtime PASS.

## Keputusan awal (detail di ADR)

- Expo SDK 58 (`expo` 58.1.5, React Native 0.88.2, React 19.3.0) berdasarkan dist-tag `latest` npm dan dokumentasi `docs.expo.dev/versions/latest` (v58.0.0). SDK 59 baru dirilis 16 Desember 2026 dan masih di dist-tag `next`.
- Node 24.21.0 memenuhi syarat minimum Expo SDK 58 (Node 22.13+ atau 24.3+).
- Struktur repository: mengevaluasi "web tetap di root + mobile app" versus npm workspaces. Keputusan final di `ADR-001-repository-structure.md`.

## Blocker

1. Android SDK, platform-tools, emulator, dan perangkat fisik tidak tersedia. Hardware virtualization firmware juga tidak aktif. Menunggu keputusan pengguna sebelum memasang tooling native berukuran besar.
