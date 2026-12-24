# ADR-002: Stack Teknologi Native (Expo/React Native)

Tanggal: 24 Desember 2026
Status: Diterima
Konteks tahap: Phase 5C - Expo Scaffold & Native Foundation

## Konteks

Phase 5C membangun fondasi Android tanpa mengimplementasikan seluruh fitur produk. Target:
React Native + Expo + TypeScript strict, Hermes, Android sebagai target utama, Expo Router bila
kompatibel, dan shared core dari `D:\ManxTask\src\core` + `src/application`.

## Versi yang dipilih

| Komponen | Versi | Sumber / alasan |
| --- | --- | --- |
| Expo SDK | **58** (`expo` ~58.1.5) | Dist-tag npm `latest` saat audit (24 Des 2026) dan dokumentasi `docs.expo.dev/versions/latest` (v58.0.0). SDK 59 baru dirilis 16 Des 2026 dan masih di dist-tag `next` (`expo@59.0.7`), template `latest` masih SDK 58. |
| React Native | **0.88.2** | Dependency template resmi `expo-template-blank-typescript@58.0.41`. |
| React | **19.3.0** | Template Expo SDK 58. `react-dom` 19.3.0 juga dipasang agar peer dependency konsisten (tidak masuk bundle Android; diverifikasi dari source map). |
| TypeScript | **~6.0.3** | Template Expo SDK 58, strict mode (`expo/tsconfig.base` + `"strict": true`). |
| Expo Router | **~58.1.2** | Router file-based resmi Expo; kompatibel dengan SDK 58 (`app.json` plugin `expo-router`, `main: expo-router/entry`). |
| react-native-safe-area-context | ~5.11.1 | Diperlukan Expo Router dan safe area native. |
| react-native-screens | ~4.31.0 | Diperlukan Expo Router/Stack native. |
| expo-linking | ~58.0.18 | Peer/opsi Expo Router. |
| expo-constants | ~58.0.16 | Peer Expo Router. |
| expo-status-bar | ~58.0.6 | Status bar mengikuti tema. |
| expo-system-ui | ~58.0.7 | Root background Android mengikuti tema. |
| expo-font | ~58.0.12 | Peer wajib `@expo/vector-icons` (Expo Doctor). |
| @expo/vector-icons | ^15.0.2 | Ikon tab/tombol (Ionicons); tanpa native module tambahan di luar Expo Go. |
| expo-crypto | ~58.0.9 | `IdGenerator` native memakai `Crypto.randomUUID()` (CSPRNG platform), bukan fallback `Math.random`. |

Verifikasi versi dilakukan dengan `npm view`, `npx expo install --check`
("Dependencies are up to date"), dan `npx expo-doctor` (20/20 checks passed).

## Engine dan target Android

- **Hermes**: default React Native 0.88 pada Expo SDK 58. Ekspor Android menghasilkan berkas
  bytecode Hermes `.hbc` (`expo export --platform android`) sehingga sintaks dan transformasi
  terkompilasi ke bytecode Hermes. Eksekusi runtime Hermes tetap harus diuji di perangkat/emulator.
- **Android package ID sementara**: `com.manxtask.dev` di `mobile/app.json`. Ini bukan
  application ID produksi dan dapat diganti setelah persetujuan.
- `orientation: portrait`, `userInterfaceStyle: automatic`,
  `android.softwareKeyboardLayoutMode: resize`, `android.predictiveBackGestureEnabled: false`.
- `newArchEnabled` mengikuti default Expo SDK 58 (New Architecture aktif).

## Opsi yang ditolak

1. **Expo SDK 59**: masih `next`, dokumentasi `latest` dan template default masih SDK 58;
   Expo Go stabil saat audit mengikuti `latest`.
2. **Bare React Native tanpa Expo**: butuh konfigurasi native, Babel, dan build lokal; tidak
   sesuai permintaan "React Native + Expo".
3. **React Navigation manual di luar Expo Router**: menambah boilerplate dan tidak diperlukan
   karena Expo Router kompatibel.
4. **NativeWind atau UI framework besar**: tidak dipakai. Styling memakai `StyleSheet` dan token
   dari `src/core/theme/tokens.ts`. Alasan: fondasi minimum, tidak menambah runtime berat,
   dan menjaga token sebagai source of truth.
5. **WebView untuk prototipe web**: dilarang oleh batasan Phase 5C.

## Konsekuensi

- `mobile/node_modules` terpisah dari root; install dependency mobile dilakukan di `mobile/`.
- Ikon aplikasi/adaptive icon di `mobile/assets/` masih placeholder bawaan template Expo, belum
  logo final. Tidak ada keputusan branding yang dibuat pada tahap ini.
- `npm run test:auth:emulator` dan seluruh tooling web tetap berjalan dari root.
- Build native (Gradle/APK) membutuhkan JDK, Android SDK, dan perangkat/emulator. Audit 24 Des
  2026 menemukan JDK, Android SDK, adb, Android Studio, dan emulator belum tersedia; virtualisasi
  firmware juga tidak aktif. Diperbarui 24 Desember 2026: HP Android fisik dengan Expo Go SDK 58
  sudah digunakan untuk pengujian runtime dan hasilnya **USER-VERIFIED PASS** (lihat
  `PHASE5C_REPORT.md`). Build APK/Gradle dan emulator tetap **BLOCKED / NOT TESTED** sampai
  tooling native disediakan.
