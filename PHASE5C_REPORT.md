# PHASE5C_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 24 Desember 2026
Tahap: Phase 5C - Expo Scaffold & Native Foundation
Baseline: commit `b48b2a6fff2c066756a3f5e5c69ef596a49b816b` (tag `phase-5b-complete`)
Branch baseline: `phase-5/architecture-preparation`
Branch kerja: `phase-5c/native-foundation`

## 1. Ringkasan dan keputusan

**Delivery Gate: PARTIAL.** Seluruh deliverable scaffold, shared core integration, theme, komponen native, navigasi, composition root, smoke test, dan dokumentasi selesai. Satu kriteria belum dapat dibuktikan: **shared core smoke test pada runtime Android**, karena environment ini tidak memiliki Android SDK, adb, Android Studio, emulator, JDK, perangkat fisik, dan virtualisasi firmware tidak aktif. Sesuai batasan, tooling native berukuran besar tidak dipasang tanpa persetujuan.

Yang sudah terverifikasi:
- Expo SDK 58 scaffold ada di `mobile/`, TypeScript strict lulus, Expo Doctor 20/20 lulus, `expo install --check` up to date.
- Shared core dipakai langsung dari `D:\ManxTask\src\core` dan `src\application` tanpa salinan; Metro Android bundling sukses ke Hermes bytecode (`.hbc`, 1212 modules).
- Theme native (system/light/dark, typography, spacing, radius, elevation, disabled/error/pressed, safe area, status bar) memakai token shared core.
- 12 komponen native wajib + `ThemeSwitcher` tersedia; navigation foundation 4 tab + tombol tambah + 3 aksi sheet + placeholder screens tersedia.
- Composition root memakai `StorageRepository` memory, `createMemoryAuth`, dan `IdGenerator` native (expo-crypto), dengan guard build produksi.
- Web baseline tetap lulus: 69 unit test, 15 Auth Emulator test, TypeScript, production build, audit, boundary check; build web sudah diverifikasi di browser (light/dark).
- Smoke test shared core: 14/14 PASS pada Node harness; eksekusi pada Hermes/Android **BLOCKED / NOT TESTED**.

Karena PARTIAL, tag `phase-5c-complete` **tidak dibuat**.

## 2. Environment readiness audit (M1)

| Item | Hasil aktif |
| --- | --- |
| OS | Windows 11 (bash/MSYS) |
| Node.js | v24.21.0 |
| npm | 11.19.0 |
| Git | 2.53.0.windows.3 |
| Java/JDK | Tidak ada di PATH global. Hanya JRE 21 Temurin di scratch Hermes (`jre/jdk-21.0.13.1+2-jre`), bukan JDK, tidak cukup untuk Gradle. |
| Android SDK | Tidak terpasang. `ANDROID_HOME` dan `ANDROID_SDK_ROOT` kosong; `%LOCALAPPDATA%\Android\Sdk` tidak ada. |
| Android SDK Platform Tools / adb | Tidak tersedia. |
| Android Studio | Tidak terpasang. |
| Android Emulator | Tidak tersedia. |
| Perangkat Android | Tidak ada yang terhubung. |
| Virtualisasi firmware | `VirtualizationFirmwareEnabled: False`, `SecondLevelAddressTranslationExtensions: False`. |
| Ruang penyimpanan | D: 142 GB bebas; C: 93 GB bebas. |
| Network | `registry.npmjs.org/expo` HTTP 200, `expo.dev` HTTP 200, `docs.expo.dev` HTTP 200. |

Referensi resmi yang dibaca (24 Desember 2026):
- `https://docs.expo.dev/versions/latest/` (v58.0.0): tabel versi menunjukkan SDK 58 = React Native 0.88, React 19.3.0, minimum Node 22.13.x.
- `https://expo.dev/sdk`: SDK 58 dirilis 15 Oktober 2026; SDK 59 dirilis 16 Desember 2026.
- `https://docs.expo.dev/get-started/create-a-project/`, `https://docs.expo.dev/guides/monorepos/`, `https://docs.expo.dev/guides/typescript/`, `https://docs.expo.dev/router/installation/`.
- `npm view expo dist-tags`: `latest: 58.1.5`, `next: 59.0.7`, `sdk-57: 57.0.34`. `npm view expo-template-blank-typescript dist-tags`: `latest: 58.0.41`, `sdk-59: 59.0.0`, `next: 59.0.7`.
- `npm view expo-template-blank-typescript@58.0.41`: expo `~58.1.5`, react `19.3.0`, react-native `0.88.2`, typescript `~6.0.3`.

Kesimpulan environment: **BLOCKED** untuk build/run Android. Tidak ada pemasangan tooling native, SDK, atau perubahan environment variable global yang dilakukan.

## 3. Architecture decisions

### ADR-001-repository-structure.md
**Diterima: web tetap di root + aplikasi Expo mandiri di `mobile/` (tanpa npm workspaces).**

- Opsi npm workspaces (`apps/web`, `apps/mobile`, `packages/core`, `packages/application`) dievaluasi dan ditolak karena membutuhkan pemindahan 134 file web, perubahan seluruh import, dan berisiko meng-hoist dua versi React (web memakai `react@19.3.1`/`react-dom@19.3.1`, Expo SDK 58 memakai `react@19.3.0`/`react-dom@19.3.0`).
- Shared core tetap satu-satunya implementasi di `src/core/` dan `src/application/`; mobile mengimpornya lewat alias TypeScript `@manxtask/core/*` dan `@manxtask/application/*`.
- `mobile/metro.config.js` menambahkan `config.watchFolders` ke `../src/core` dan `../src/application` agar Metro dapat me-resolve modul di luar project root.
- `mobile/node_modules` terpisah dari `node_modules` root, sehingga React/React Native runtime tidak bercampur.

Detail lengkap ada di `ADR-001-repository-structure.md`.

### ADR-002-native-technology-stack.md
**Diterima: Expo SDK 58 (`expo` ~58.1.5), React Native 0.88.2, React 19.3.0, TypeScript ~6.0.3 strict, Expo Router ~58.1.2, Hermes.**

- SDK 59 dipilih tidak dipakai karena masih dist-tag `next` dan dokumentasi/template `latest` masih SDK 58.
- Tidak memakai NativeWind atau UI framework besar; styling memakai `StyleSheet` dan token dari `src/core/theme/tokens.ts`.
- `expo-crypto` dipakai untuk `IdGenerator` native (`Crypto.randomUUID()`), bukan fallback `Math.random`.
- Application ID Android sementara: `com.manxtask.dev` (bukan ID produksi final).
- Ikon aplikasi masih placeholder bawaan template Expo.

Detail lengkap ada di `ADR-002-native-technology-stack.md`.

## 4. Struktur repository aktual

```text
D:\ManxTask\
├─ src\core\                       # shared pure domain (23 file)
├─ src\application\              # shared ports + CommitQueue (2 file)
├─ src\infrastructure\web\        # web-only adapters
├─ src\store\, src\screens\, src\components\, src\App.tsx, src\main.tsx  # web UI
├─ tests\                        # 69 baseline unit tests
├─ scripts\check-boundaries.mjs  # boundary checker untuk src + mobile/src
├─ mobile\
│  ├─ app.json                 # Expo SDK 58, package com.manxtask.dev
│  ├─ metro.config.js         # watchFolders ke ../src/core dan ../src/application
│  ├─ tsconfig.json           # alias @/, @manxtask/core/*, @manxtask/application/*
│  ├─ package.json            # deps Expo terpisah
│  ├─ scripts\smoke-node.ts   # harness Node untuk smokeCore (bukan bundle Android)
│  └─ src\
│     ├─ app\                  # Expo Router routes (11 file)
│     ├─ components\           # 12 komponen wajib + ThemeSwitcher + DevModeBanner
│     ├─ theme\               # ThemeProvider
│     ├─ navigation\          # AppTabBar
│     ├─ store\               # NativeStoreProvider
│     ├─ platform\            # memory repository, memory auth, native IdGenerator
│     └─ dev\                 # smokeCore.ts (pure shared core checks)
├─ ADR-001-repository-structure.md
└─ ADR-002-native-technology-stack.md
```

Total `mobile/src`: 34 file, 2.386 baris.

Alias mobile:

| Alias | Target |
| --- | --- |
| `@manxtask/core/*` | `../src/core/*` |
| `@manxtask/application/*` | `../src/application/*` |
| `@/*` | `mobile/src/*` |

## 5. Expo scaffold dan dependency (M2)

`mobile/package.json`:

| Paket | Versi | Alasan |
| --- | --- | --- |
| `expo` | ~58.1.5 | SDK stabil `latest` |
| `react` | 19.3.0 | Template SDK 58 |
| `react-dom` | 19.3.0 | Peer kompatibel template; tidak masuk bundle Android |
| `react-native` | 0.88.2 | Dependency SDK 58 |
| `expo-router` | ~58.1.2 | File-based routing resmi Expo |
| `react-native-safe-area-context` | ~5.11.1 | Safe area native |
| `react-native-screens` | ~4.31.0 | Stack/tabs native |
| `expo-linking` | ~58.0.18 | Peer Expo Router |
| `expo-constants` | ~58.0.16 | Peer Expo Router |
| `expo-status-bar` | ~58.0.6 | Status bar mengikuti tema |
| `expo-system-ui` | ~58.0.7 | Root background Android mengikuti tema |
| `expo-font` | ~58.0.12 | Peer wajib `@expo/vector-icons` |
| `@expo/vector-icons` | ^15.0.2 | Ikon Ionicons |
| `expo-crypto` | ~58.0.9 | `Crypto.randomUUID()` untuk `IdGenerator` native |

Dev dependency: `typescript` ~6.0.3, `@types/react` ~19.3.0.

Verifikasi dependency:
- `npx expo install --check` -> `Dependencies are up to date`, exit 0.
- `npx expo-doctor` -> `Running 20 checks on your project... 20/20 checks passed. No issues detected!`, exit 0.
- `npm ls react react-dom react-native` -> hanya satu `react@19.3.0`, satu `react-dom@19.3.0`, satu `react-native@0.88.2` (semua `deduped`).
- `mobile/npm audit` -> 3 moderate severity vulnerabilities (transitive `minimatch` via `@expo/fingerprint`/`expo`). `npm audit fix --force` akan menurunkan Expo ke 52.0.49 (breaking), jadi tidak dijalankan. Ini tercatat sebagai technical debt.

Konfigurasi `mobile/app.json`:
- `name: "ManxTask"`, `slug: "manxtask"`, `scheme: "manxtask"`, `version: "0.1.0"`.
- `userInterfaceStyle: "automatic"`, `orientation: "portrait"`.
- `android.package: "com.manxtask.dev"` (sementara), `android.softwareKeyboardLayoutMode: "resize"`, `android.predictiveBackGestureEnabled: false`.
- `plugins: ["expo-router", "expo-status-bar", "expo-font"]`.
- `experiments.tsconfigPaths: true`.
- Tidak dilakukan `expo eject`/`prebuild`; folder `android/` dan `ios/` tidak ada.

Web build isolation: `src/index.css` sekarang memakai
`@import "tailwindcss" source(none); @source "../src";`
agar Tailwind hanya memindai source web `src/` dan tidak memindai `mobile/` atau dokumen markdown. Sebelum scoping, menambah `mobile/` mengubah CSS web (38.26 kB -> 38.78 kB). Setelah scoping, build web menghasilkan `index-4N038dIu.css` 29.10 kB. Browser check pada build web final: judul `Beranda • ManxTask`, tema gelap memakai body `rgb(11, 18, 32)` dan h1 `rgb(241, 245, 249)`, setelah `.dark` dihapus body `rgb(248, 250, 252)`, h1 `rgb(15, 23, 42)`, panel `rgb(255, 255, 255)`. Tidak ada class Tailwind statis dari `src/**/*.tsx` yang hilang dari CSS output (241 kandidat diperiksa; 7 token non-class seperti `type`/`v` diabaikan).

## 6. Shared core integration

Mobile mengimpor shared core melalui alias (tidak ada salinan di `mobile/`):

- Domain: `@manxtask/core/types`, `money`, `finance`, `study`, `access`, `commit`, `migrate`, `demo`, `upsert`, `format`, `id`, `errors`, `auth/memory`, `auth/types`.
- Commands: `@manxtask/core/commands/taskCommands`, `walletCommands`.
- Theme: `@manxtask/core/theme/tokens`.
- Application: `@manxtask/application/ports`, `@manxtask/application/commitQueue`.

Bukti Metro bundle (source map export Android final):
- Total source: 1219.
- `../src/core/*`: 15 modul (`access.ts`, `auth/memory.ts`, `commands/taskCommands.ts`, `commands/walletCommands.ts`, `commit.ts`, `demo.ts`, `errors.ts`, `finance.ts`, `format.ts`, `id.ts`, `money.ts`, `study.ts`, `theme/tokens.ts`, `types.ts`, `upsert.ts`).
- `../src/application/commitQueue.ts`: 1 modul runtime (`ports.ts` type-only sehingga tidak muncul di runtime).
- `mobile/src/*`: 34 file.
- `react-dom` source: 0; paket React di bundle: `['react']` (satu runtime); modul `react-native` dari `mobile/node_modules`: 461 file.
- `/src/lib/` tidak ada di source map.

Boundary checker diperluas (aturan baru 7 dan 8) agar:
- Mobile hanya boleh mengimpor `@manxtask/core/*`, `@manxtask/application/*`, `@/*`, atau relative import di dalam `mobile/src`.
- Mobile tidak boleh mengimpor `src/infrastructure/web`, `src/store`, `src/screens`, `src/components`, `src/App.tsx`, `src/main.tsx`, `react-dom`, `react-native-web`.
- Mobile tidak boleh memakai `window`, `document`, `localStorage`, `sessionStorage`, `navigator`, atau `import.meta.env`.
- Mobile tidak boleh memiliki file bernama sama dengan file core (`types.ts`, `money.ts`, `finance.ts`, `study.ts`, `migrate.ts`, `demo.ts`, `commit.ts`, `access.ts`, `upsert.ts`, `format.ts`, `id.ts`, `errors.ts`).
- Aturan bisnis (`parseAmount`, `validateTransfer`, `walletBalances`, `planCommit`, `guardOwnership`, `scopeState`, `transferWallet`, dll.) tetap harus didefinisikan tepat sekali di `src/core`.

Output final boundary checker:

```text
info: Import graph: 83 file (49 src + 34 mobile/src), 0 siklus
info: import.meta.env di src/infrastructure/web/auth/index.ts
info: import.meta.env di src/screens/AuthScreen.tsx
info: Mobile: 34 file diperiksa; shared core via @manxtask/core dan @manxtask/application
PASS: batas arsitektur aman (83 file, 83 modul diperiksa).
```

Probe negatif sementara (lalu dihapus) membuktikan checker menolak pelanggaran:

```text
FAIL: 3 pelanggaran batas arsitektur:
 - mobile/src/__probe.ts: mobile memakai API web-only "window"
 - mobile/src/money.ts: mobile mengimpor paket web-only react-dom
 - mobile/src/money.ts: nama file core tidak boleh diduplikasi di mobile/src
PROBE_EXIT: 1
```

## 7. Native runtime compatibility

Status: **BLOCKED / NOT TESTED** untuk eksekusi di Hermes/Android karena tidak ada emulator/perangkat. Yang sudah dibuktikan hanya kompilasi Metro ke bytecode Hermes, bukan eksekusi runtime.

| Pemeriksaan | Implementasi / hasil |
| --- | --- |
| `crypto.randomUUID` | Tidak diasumsikan tersedia di Hermes. `mobile/src/platform/idGenerator.ts` memakai `Crypto.randomUUID()` dari `expo-crypto` dan diinjeksi ke `CommitQueue` sebagai `nextId`. `scripts/check-boundaries.mjs` memastikan core tidak digandakan. Fallback `Math.random` di `src/core/id.ts` tidak dipakai untuk entity ID native. |
| `Intl.NumberFormat` | Dipakai shared `src/core/format.ts` (`formatRupiah`) dan `src/core/money.ts` (`formatIdr`). Node harness: `Rp1.234.567 | -Rp25.000 | Rp0`, PASS. Hermes: BLOCKED. |
| `Intl.DateTimeFormat` | Dipakai `src/core/format.ts` dan `store.tsx` (`Intl.DateTimeFormat().resolvedOptions().timeZone`). Node harness: `Asia/Jakarta`, PASS. Hermes: BLOCKED. |
| Locale `id-ID` | Node harness: `24 Des 2026`, `Desember`, `1.234.567`. Hermes: BLOCKED. |
| Date dan timezone | `localDateKey`, `formatTime` 24 jam (`19.05`), `dayName` (`Kamis`), `nextClass` lintas Minggu malam -> Senin. Node harness PASS. Hermes: BLOCKED. |
| `Number.MAX_SAFE_INTEGER` | Dicek `9007199254740991`; Node harness PASS. Hermes: BLOCKED. |
| Promise/async/await | CommitQueue async diuji di Node harness dan 12 tes concurrency web. Hermes: BLOCKED. |
| Error subclasses | `DomainRuleError extends Error`; `error instanceof DomainRuleError` diuji di Node harness; `planCommit` memetakan pesan `Saldo Cash tidak cukup (Rp150.000)`. Hermes: BLOCKED. |
| JSON serialization | State di-roundtrip `JSON.parse(JSON.stringify(...))`; Node harness PASS. Hermes: BLOCKED. |
| UUID generation | UUID v4 regex divalidasi pada 3 ID unik; Node harness PASS. Native memakai expo-crypto (Hermes execution BLOCKED). |
| `structuredClone` | Tersedia melalui Expo winter runtime (`@ungap/structured-clone`); Node harness PASS. Hermes: BLOCKED. |

Kompilasi Hermes bytecode:

```text
Using src/app as the root directory for Expo Router.
Starting Metro Bundler
Android Bundled 14647ms node_modules\expo-router\entry.js (1212 modules)
› android bundles (1):
_expo/static/js/android/entry-49dd58d124ee86a0eeb82b9956e3c2fd.hbc (2.7MB)
```

`node_modules/hermes-compiler/hermesc/win64-bin/hermesc.exe --version`:
`Hermes JavaScript compiler` (LLVM 8.0.0svn, DEBUG build). Ini hanya compiler, bukan interpreter Hermes; tidak ada interpreter Hermes di node_modules.

## 8. Native theme foundation

Implementasi di `mobile/src/theme/ThemeProvider.tsx`:

- Source of truth: `src/core/theme/tokens.ts` (`themeColors`, `resolveTheme`, `typography`, `spacing`, `radius`, `componentSize`, `elevation`).
- Light mode (sesuai `design.md`): background `#F8FAFC`, surface `#FFFFFF`, primary `#2563EB`, text `#0F172A`.
- Dark mode: background `#0B1220`, surface `#111C2F`, primary `#60A5FA`, text `#F1F5F9`.
- Preferensi tema: `system`, `light`, `dark`; `useColorScheme()` dibaca untuk mode sistem; `resolveTheme()` menentukan tema aktual.
- `expo-system-ui` menyetel root background Android mengikuti `colors.background`.
- `expo-status-bar` menyetel style `light` untuk tema gelap dan `dark` untuk tema terang.
- `ScreenContainer` memakai `SafeAreaView` `react-native-safe-area-context` (edge top/left/right), padding 16 untuk lebar < 360 dan 20 untuk lebar lainnya, serta `ScrollView` `keyboardShouldPersistTaps="handled"`.
- `AppText` memakai seluruh skala `typography` (8 varian) dan warna semantik token.
- `AppCard` memakai `radius.card` dan `elevation` string token langsung pada `boxShadow` (didukung RN 0.88 New Architecture; fallback visual belum diverifikasi di perangkat).
- State disabled/error/pressed/focus ditangani di `AppButton`, `IconButton`, `AppInput`, `ThemeSwitcher`.
- `ThemeSwitcher` tersedia di layar Pengaturan dan layar Smoke untuk mengubah `system`/`light`/`dark` saat runtime.

## 9. Native component foundation

Semua 12 komponen wajib tersedia di `mobile/src/components/`:

| Komponen | File | Catatan |
| --- | --- | --- |
| ScreenContainer | `ScreenContainer.tsx` | Safe area, header datar + back/action, banner dev, scroll/keyboard, max padding responsif |
| AppText | `AppText.tsx` | 8 varian typography, 13 warna semantik, font scaling default aktif |
| AppButton | `AppButton.tsx` | Varian primary/secondary/destructive/ghost, minHeight 52, disabled, loading, label aksesibel |
| IconButton | `IconButton.tsx` | Min 48x48, `accessibilityLabel` wajib, varian ghost/surface/primary/danger, disabled |
| AppCard | `AppCard.tsx` | Surface, radius card, border subtle, elevation token |
| AppInput | `AppInput.tsx` | Label terlihat, minHeight 52, border fokus/error, accessible label/hint, error text, disabled |
| PasswordInput | `PasswordInput.tsx` | `secureTextEntry` + tombol toggle "Tampilkan/Sembunyikan kata sandi" |
| LoadingState | `LoadingState.tsx` | ActivityIndicator + label, role progressbar |
| EmptyState | `EmptyState.tsx` | Judul + pesan |
| ErrorState | `ErrorState.tsx` | Role alert, warna danger, aksi opsional |
| Snackbar | `Snackbar.tsx` | Global dari store, `accessibilityLiveRegion="polite"`, posisi di atas tab bar |
| BottomSheet | `BottomSheet.tsx` | Modal transparan, scrim 40%/60%, role dialog, tombol tutup, tutup via tombol back Android (`onRequestClose`), safe area bawah |

Tambahan: `DevModeBanner.tsx` (label mode memory, hanya `__DEV__`) dan `ThemeSwitcher.tsx`. Layar `/smoke` (dev-only) merender semua komponen ini untuk pengujian di perangkat. Verifikasi visual/interaksi di Android tetap BLOCKED; verifikasi statis: TypeScript strict exit 0 dan Metro membundel semuanya (source map 34 file mobile).

## 10. Navigation foundation

- File-based route Expo Router di `mobile/src/app/`:
  - `(tabs)/index.tsx`: Beranda
  - `(tabs)/tasks.tsx`: Tugas
  - `(tabs)/schedule.tsx`: Jadwal
  - `(tabs)/money.tsx`: Uang
  - `settings.tsx`: Profil dan pengaturan (dibuka lewat tombol settings di header Beranda)
  - `new/task.tsx`, `new/class.tsx`, `new/transaction.tsx`: placeholder formulir
  - `smoke.tsx`: diagnostik khusus development (redirect ke `/` di build produksi)
- Custom bottom tab bar (`mobile/src/navigation/AppTabBar.tsx`): urutan Beranda, Tugas, tombol tambah tengah, Jadwal, Uang.
  - Tinggi dasar bar 72 + safe area bawah (`componentSize.bottomBarMinHeight`), tombol tambah 56 x 56 (`componentSize.quickAddDiameter`), terangkat 20, label aksesibel "Tambah catatan".
- Tombol tambah membuka `BottomSheet` dengan tiga aksi: "Tambah tugas", "Tambah jadwal", "Catat transaksi", masing-masing ke route placeholder yang ada. Tidak ada tombol mati.
- Android back button: Modal `onRequestClose` menutup sheet; Stack screen placeholder memakai `router.back()`; tab navigator memakai perilaku default React Navigation.
- Dilarang/dihindari: WebView tidak dipakai.
- Semua screen placeholder diberi label jelas "Belum diimplementasikan pada Phase 5C" dan tidak mengklaim fitur selesai.

## 11. Native composition root

`mobile/src/store/NativeStoreProvider.tsx`:

- Menerima props DI: `repository?: StorageRepository`, `auth?: AuthAdapter`, `idGenerator?: IdGenerator`.
- Default development:
  - `createMemoryStorageRepository()` (`mobile/src/platform/memoryStorageRepository.ts`): data hanya di memori, hilang saat proses aplikasi berakhir, bukan offline persistence.
  - `createDevelopmentAuth()` (`mobile/src/platform/memoryAuth.ts`): memakai `createMemoryAuth` shared core dengan akun `dev-user-1` / `dev@manxtask.local` / `Pengguna Development`, auto-restore sesi hanya di `__DEV__`.
  - `nativeIdGenerator` (`mobile/src/platform/idGenerator.ts`): `expo-crypto` `Crypto.randomUUID()`.
- Store memakai `CommitQueue` shared application layer dengan `nextId: () => idGenerator.next()`, `blocked: load.corrupt`, dan `save: (next) => repository.save(next)`.
- `scopeState` dan `activeUser` dari shared core dipakai untuk state yang dibaca layar.
- `DevModeBanner` menampilkan "Mode pengembangan: data disimpan di memori dan hilang saat aplikasi ditutup." di setiap layar saat mode memory aktif.
- Guard produksi: `mobile/src/app/_layout.tsx` hanya memasang `NativeStoreProvider` jika `__DEV__`; build produksi menampilkan `ErrorState` "Mode pengembangan tidak tersedia" dan tidak pernah mengaktifkan auth memory tanpa kata sandi.
- Tidak ada implementasi Firestore sync, Firebase Authentication produksi, atau SQLite pada Phase 5C. Titik injeksi sudah tersedia untuk adapter tersebut.

## 12. Native core smoke test

Lokasi:
- `mobile/src/dev/smokeCore.ts`: `runCoreSmoke(idGenerator, activeTheme)` dan `collectRuntimeFacts()`.
- `mobile/src/app/smoke.tsx`: layar dev-only; di build produksi `if (!__DEV__) return <Redirect href="/" />;`. Masuk lewat Beranda -> "Smoke test core (dev)" atau Pengaturan -> "Buka smoke test core".
- `mobile/scripts/smoke-node.ts`: harness Node untuk menjalankan fungsi yang sama di luar Android.

Cakupan 14 check (sesuai daftar tugas):
1. `id-generation`: pembuatan entity ID UUID v4 unik dari IdGenerator.
2. `task-command`: membuat tugas melalui `createTask` + `planCommit`.
3. `money-validation`: `parseAmount` untuk nominal valid, minus, desimal, nol.
4. `opening-balances`: saldo awal Cash/Cashless melalui `saveOpeningBalance`.
5. `internal-transfer`: transfer Cash -> Cashless + invariant total saldo tetap.
6. `transfer-validation`: transfer melebihi saldo ditolak `DomainRuleError`.
7. `ownership-isolation`: `scopeState` akun B kosong + `guardOwnership`/commit silang ditolak.
8. `commit-queue`: `CommitQueue` serial, kegagalan pertama, `retry()`, dan commit kedua dengan memory save.
9. `format-rupiah`: format Rupiah tanpa desimal.
10. `format-date-time`: tanggal Indonesia, jam 24 jam, `localDateKey`, locale `id-ID` + `Asia/Jakarta`.
11. `schedule-cross-date`: `nextClass` dari Minggu malam ke kelas Senin.
12. `runtime-compat`: Promise, MAX_SAFE_INTEGER, Intl, structuredClone, `DomainRuleError instanceof`.
13. `json-serialization`: roundtrip state.
14. `theme-tokens`: warna light/dark sesuai design.md, `resolveTheme`, typography/spacing/radius/componentSize/elevation.

Hasil Node harness (bukan runtime Hermes):

```text
PASS id-generation: Pembuatan entity ID (UUID v4 dari IdGenerator native) -> 3 UUID v4 unik, contoh fa11e03c-1071-4426-a309-210d153c9216
PASS task-command: Membuat tugas melalui command builder + planCommit -> id c0cb3fd1-58a5-4aa9-b279-a9b6ddbd047e, 1 operasi pending task:create
PASS money-validation: Validasi nominal (parseAmount) -> 50000 valid; -5000 ditolak (Nominal harus angka bulat tanpa tanda atau pemisah); 12.5 ditolak (Nominal harus angka bulat tanpa tanda atau pemisah); 0 ditolak
PASS opening-balances: Saldo awal Cash dan Cashless (saveOpeningBalance) -> Cash Rp250.000, Cashless Rp600.000, total Rp850.000
PASS internal-transfer: Transfer internal + invariant total saldo -> Cash Rp150.000, Cashless Rp700.000, total tetap Rp850.000
PASS transfer-validation: Transfer melebihi saldo ditolak DomainRuleError -> Saldo Cash tidak cukup (Rp150.000)
PASS ownership-isolation: Ownership isolation (scopeState + guardOwnership) -> Akun B: 0 tugas, 0 user, 0 antrean; commit silang ditolak (Perubahan data akun lain ditolak)
PASS commit-queue: CommitQueue serial + retry dengan storage memory -> gagal -> retry -> 2 commit serial; 2 tugas, 2 operasi pending, 2 save berhasil
PASS format-rupiah: Format Rupiah tanpa desimal -> Rp1.234.567 | -Rp25.000 | Rp0
PASS format-date-time: Format tanggal Indonesia, jam 24 jam, locale id-ID -> Kamis, 24 Des 2026, 19.05, 2026-12-24, Desember
PASS schedule-cross-date: nextClass lintas tanggal (Minggu malam -> kelas Senin) -> Dari Minggu 23.00 -> Senin 08:00-09:40
PASS runtime-compat: Runtime: Promise, MAX_SAFE_INTEGER, Intl, structuredClone, Error subclass -> Hermes=false (versi tidak terbaca), TZ=Asia/Jakarta, Intl ok, structuredClone=true, crypto.randomUUID=true, MAX_SAFE_INTEGER=9007199254740991
PASS json-serialization: JSON serialization roundtrip -> 1 tugas, 3 operasi pending setelah roundtrip
PASS theme-tokens: Token tema light/dark dan resolveTheme -> light #F8FAFC/#FFFFFF/#2563EB/#0F172A; dark #0B1220/#111C2F/#60A5FA/#F1F5F9; resolveTheme ok; tema aktif=light (system)
SUMMARY 14/14 PASS, 0 FAIL
FACTS {"isHermes":false,"hermesVersion":null,"timezone":"Asia/Jakarta","hasIntlNumberFormat":true,"hasIntlDateTimeFormat":true,"hasCryptoRandomUUID":true,"maxSafeInteger":9007199254740991,"hasStructuredClone":true,"hasPromise":true,"localeSample":"1.234.567"}
```

Hasil Android Emulator/perangkat fisik: **BLOCKED / NOT TESTED**. Tidak ada klaim bahwa Hermes runtime sudah terverifikasi.

## 13. Hasil verifikasi

### 13.1 Web baseline (root)

- `npm test`: 69 tes, 69 lulus, 0 gagal, exit 0; boundary check PASS (83 file = 49 src + 34 mobile/src, 0 siklus).
- `npx tsc -b`: exit 0.
- `npm run build`: exit 0, 71 modules, `index-4N038dIu.css` 29.10 kB, `index-Co5li5sw.js` 368.73 kB, built in 195ms.
- `npm audit`: found 0 vulnerabilities, exit 0.
- `npm run test:auth:emulator`: 15 tes, 15 lulus, exit 0.
- Browser check build web: halaman dapat dibuka, judul `Beranda • ManxTask`; tema gelap: body `rgb(11, 18, 32)`, h1 `rgb(241, 245, 249)`; tema terang setelah `.dark` dihapus: body `rgb(248, 250, 252)`, h1 `rgb(15, 23, 42)`, panel `rgb(255, 255, 255)`; tidak ada error yang terlihat.
- Catatan: build web memakai `@source "../src"` scoping di `src/index.css`; output CSS berubah dari 38.26 kB (sebelum scoping) menjadi 29.10 kB karena file referensi/dokumen tidak lagi dipindai Tailwind. Semua 241 kandidat class statis dari `src/**/*.tsx` ditemukan di CSS hasil build (7 token non-class seperti `type`/`v` diabaikan).

### 13.2 Mobile

- `npx tsc --noEmit` (di `mobile/`): exit 0.
- `npx expo-doctor`: 20/20 checks passed, exit 0.
- `npx expo install --check`: Dependencies are up to date, exit 0.
- `npx expo export --platform android`: exit 0; `Android Bundled 14647ms node_modules\expo-router\entry.js (1212 modules)`; bundle `_expo/static/js/android/entry-49dd58d124ee86a0eeb82b9956e3c2fd.hbc (2.7MB)`.
- Source map analysis: 1219 sources; 15 core modules dari `../src/core`, 1 application runtime module (`commitQueue.ts`), 34 file `mobile/src`, 0 `react-dom`, hanya paket React `react`.
- Node harness smoke core: 14/14 PASS, exit 0.
- `npm audit` mobile: 3 moderate severity vulnerabilities (transitive `minimatch` via `@expo/fingerprint`/`expo`), exit 1. Tidak diperbaiki karena `npm audit fix --force` menurunkan Expo ke 52.0.49.
- Android runtime: **BLOCKED / NOT TESTED**.

## 14. Known limitations dan daftar NOT TESTED

Yang dibawa dari Phase 4 dan Phase 5B (tetap NOT TESTED):
1. Firebase Authentication produksi: **NOT TESTED** (tidak memakai proyek/kredensial produksi).
2. Google Sign-In: **NOT TESTED / belum diimplementasikan**.
3. Firestore Security Rules: **NOT TESTED** (backend belum ada).
4. Sinkronisasi Firestore: **NOT TESTED / belum diimplementasikan**; antrean pending hanya lokal.
5. Notifikasi Android (REM-01..REM-08): **NOT TESTED / belum ada fitur**.
6. TalkBack: **NOT TESTED**.
7. Perangkat Android fisik: **NOT TESTED**.
8. Lint: **NOT CONFIGURED** (`npm run lint` tidak ada; pemeriksaan statis hanya `tsc -b`/`tsc --noEmit`).
9. `localStorage` / batas keamanan: isolasi akun di perangkat bukan batas keamanan terhadap akses langsung ke penyimpanan; Firestore Security Rules belum dibuat.
10. Audit aksesibilitas otomatis (axe-core + checker kontras) bukan bukti kepatuhan WCAG 2.2 AA menyeluruh.
11. Firebase Auth Emulator membutuhkan Java 11+; JRE 21 dan firebase-tools 16.0.1 disimpan di scratch Hermes.

Tambahan Phase 5C:
12. Android runtime smoke test: **BLOCKED / NOT TESTED** (tidak ada Android SDK/adb/emulator/Android Studio/JDK/perangkat fisik; virtualisasi firmware tidak aktif).
13. Build APK / Gradle / `expo run:android` / development build di perangkat: **BLOCKED / NOT TESTED**.
14. Eksekusi Hermes untuk `Intl` `id-ID`, `DateTimeFormat`, `Date`/timezone, `Error` subclass, `crypto.randomUUID`: **BLOCKED / NOT TESTED** (Metro bytecode sukses hanya membuktikan kompilasi).
15. UI native, navigasi, bottom sheet, back button, safe area, status bar, font scaling, keyboard, komponen dasar di perangkat: **NOT TESTED** pada runtime Android.
16. Persistensi SQLite/AsyncStorage native: **belum diimplementasikan** (memory adapter development only, hilang saat aplikasi ditutup).
17. Firebase Authentication native dan Firestore sync: **belum diimplementasikan**.
18. iOS: tidak ditargetkan pada Phase 5C; **NOT TESTED**.
19. `mobile/npm audit`: 3 moderate vulnerabilities pada build tooling transitive (`minimatch` via `@expo/fingerprint`/`expo`); fix force menurunkan Expo ke 52.
20. Ikon aplikasi masih placeholder template Expo, bukan branding final.

## 15. Remaining technical debt

Dari Phase 5B (masih berlaku): TD-04 (Firebase persistence native), TD-07 (file layar besar web), TD-08 (duplikasi Row/capitalize/initials), TD-10 (useTheme web-only), TD-11 (AuthScreen web membaca import.meta.env), TD-12 (Intl di Hermes), TD-13 (pengingat/notifikasi), TD-14 (lint/CI), TD-15 (pesan reset password email tidak terdaftar), TD-16 (ReminderScreen.ask tanpa try/catch), TD-18 (hapus transaksi/tugas menavigasi walau commit gagal), TD-19 (Snackbar/StorageNotice web import store), TD-20 (pecah UI web per layar), TD-21 (tidak ada lint).

Baru / tersisa untuk Phase 5C lanjutan:
- Android runtime verification dilakukan setelah Android SDK/emulator atau perangkat fisik tersedia.
- Implementasi `StorageRepository` SQLite/AsyncStorage dan `AuthAdapter` Firebase native.
- Uji visual/aksesibilitas native di perangkat (TalkBack, font 200%, landscape/keyboard).
- Ganti ikon placeholder dan tetapkan application ID final setelah persetujuan.
- Pertimbangkan penanganan `npm audit` mobile bila Expo merilis patch.

## 16. Rollback strategy

- Baseline Phase 5B tetap di tag `phase-5b-complete` (commit `b48b2a6`); branch `phase-5/architecture-preparation` tidak diubah.
- Semua perubahan Phase 5C berada di branch `phase-5c/native-foundation` dan belum di-push.
- Rollback penuh: hapus `mobile/`, `ADR-001-repository-structure.md`, `ADR-002-native-technology-stack.md`, `PHASE5C_CHECKPOINT.md`, `PHASE5C_REPORT.md`, lalu revert `src/index.css` (scoping Tailwind) dan `scripts/check-boundaries.mjs` (aturan mobile) ke baseline.
- Tidak ada perubahan skema data web (`manxtask.v2` tetap versi 2) dan tidak ada perubahan dependency web.
- Rollback per commit: `git revert <commit>`.

## 17. Delivery Gate

| Kriteria Phase 5C | Status | Bukti |
| --- | --- | --- |
| Expo project tersedia | PASS | `mobile/` Expo SDK 58; `npx expo config --type public` menghasilkan `sdkVersion: '58.0.0'` |
| Shared core berhasil digunakan tanpa duplikasi | PASS | Boundary check 83 file (49 src + 34 mobile/src), 0 siklus; 15 core + 1 application module di Metro source map; tidak ada `src/lib` di bundle |
| Web prototype tetap berfungsi | PASS | `npm test` 69/69, `tsc -b` 0, build 71 modules, audit 0, browser load OK |
| Native navigation foundation tersedia | PASS (implementasi + build; runtime Android BLOCKED) | `src/app/(tabs)/*`, `AppTabBar.tsx`, 3 aksi bottom sheet, route placeholder ada |
| Light/dark theme berfungsi | PASS (implementasi + build; runtime Android BLOCKED) | `ThemeProvider` memakai `themeColors`/`resolveTheme` shared core; Node smoke theme token PASS; browser web light/dark OK |
| Native components dasar tersedia | PASS (implementasi + build; runtime Android BLOCKED) | 12 komponen wajib + ThemeSwitcher/DevModeBanner |
| Expo Doctor dan TypeScript lulus | PASS | `npx expo-doctor` 20/20; mobile `npx tsc --noEmit` exit 0 |
| Metro bundling berhasil | PASS | `expo export --platform android` exit 0, 1212 modules, `.hbc` 2.7 MB |
| Shared core smoke test lulus pada runtime Android | **BLOCKED / NOT TESTED** | Tidak ada emulator/perangkat/SDK; Node harness 14/14 hanya bukti logika |
| Tidak ada regresi baseline yang belum ditangani | PASS | Web 69/69, Auth Emulator 15/15, boundary PASS, web browser OK |
| Dokumentasi lengkap | PASS | `PHASE5C_CHECKPOINT.md`, `PHASE5C_REPORT.md`, ADR-001, ADR-002, `ARCHITECTURE.md`, `README.md`, `PHASE5_IMPLEMENTATION_PLAN.md` |
| Working tree bersih | PASS | `git status --short` kosong setelah commit final |

**Keputusan: PARTIAL.** Fondasi native siap untuk review arsitektur, tetapi Phase 5C belum dapat dinyatakan GO sampai Android runtime smoke test dijalankan pada emulator/perangkat fisik. Tag `phase-5c-complete` belum dibuat.
