# ManxTask

Aplikasi pengelolaan tugas, jadwal belajar, dan keuangan pribadi untuk siswa dan mahasiswa. Tahap saat ini adalah **prototipe web** React + TypeScript + Vite dengan penyimpanan `localStorage`, ditambah **aplikasi Android** React Native + Expo + TypeScript di folder `mobile/`. Phase 7A-7C menambahkan SQLite persistence, Firebase Auth native (Auth Emulator), Firestore sync (fake/emulator), dan notifikasi pengingat lokal. Phase 8 menghasilkan **APK Android mandiri** (`com.manxtask.dev`, versionCode 1, versionName 0.1.0) untuk QA internal. Phase 9 mengaktifkan **runtime produksi fail-closed** berbasis `planNativeRuntime`: APK release tanpa konfigurasi Firebase berhenti di layar "Konfigurasi produksi tidak valid", sedangkan APK release dengan konfigurasi Firebase publik lengkap membuka layar masuk produksi (login jaringan Firebase production belum diverifikasi). Kode development tidak lagi disertakan di bundle release; QA fungsional tetap memakai APK debug native. Perangkat fisik belum diuji (hanya MuMuPlayer), dan Firebase Authentication production tetap belum dikerjakan.

## Stack

| | Stack |
| --- | --- |
| Saat ini (prototipe web) | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, `localStorage`, Firebase JS SDK (`firebase` 13) untuk adapter Auth |
| Mobile (Phase 5C) | Expo SDK 58 (`expo` ~58.1.5), React Native 0.88.2, React 19.3.0, TypeScript ~6.0.3 strict, Expo Router ~58.1.2, Hermes, `expo-crypto` |
| Target produk | React Native + Expo + TypeScript untuk Android, Firebase (Cloud Firestore sebagai usulan database, Firebase Authentication, APK uji coba) |

Dokumen perencanaan:

- `PRD_Aplikasi_Pelajar_MVP_v0.1.md`
- `design.md`
- `ARCHITECTURE.md` (batas arsitektur, core, application, infrastructure)
- `ADR-001-repository-structure.md`
- `ADR-002-native-technology-stack.md`
- `QA_REPORT.md` (hasil verifikasi Phase 4)
- `PHASE5B_REPORT.md` (hasil implementasi dan verifikasi Phase 5B)
- `PHASE5C_REPORT.md` (hasil Phase 5C: Expo scaffold & native foundation, status GO)
- `PHASE6A_M1_M2_REPORT.md` (hasil Phase 6A M1-M2: Beranda native & navigasi, M1/M2 GO)
- `PHASE6A_M3A_REPORT.md` (hasil Phase 6A M3A: modul Tugas native, M3A GO)
- `PHASE6A_M3B_REPORT.md` (hasil Phase 6A M3B: revisi reminder, Subjects, Schedule; M3B GO)
- `PHASE6A_M4_FINANCE_AUDIT.md` (audit shared finance architecture dan invariants)
- `PHASE6A_M4A_REPORT.md` (hasil Phase 6A M4A: dashboard keuangan, wallet setup, riwayat, detail read-only; M4A GO)
- `PHASE6A_M4B_REPORT.md` (hasil Phase 6A M4B: kategori, form transaksi, transfer, edit/hapus, layout refinement, shared balance guard; M4B GO)
- `PHASE6A_M4C_REPORT.md` (hasil Phase 6A M4C: budget management, progress/overbudget, laporan bulanan, breakdown kategori, grafik; M4C.1 chart refinement; physical Android QA 83/96 PASS, 13 pending)
- `PHASE6A_M4C_REFINEMENT_REPORT.md` (refinement M4C.1: grouped vertical bar chart, donut chart, dependency decision react-native-svg, deterministic chart fixture, 13 pending QA items, targeted visual regression QA)
- `PHASE6A_M4C_SECURITY_REVIEW.md` (audit dependency react-native-svg: 11 advisory unik, runtime reachability bundle/sourcemap, opsi remediasi, risk assessment, rekomendasi)
- `PHASE6A_M4C_RENDERING_FIX_REPORT.md` (M4C.2 physical Android chart rendering fix: grouped vertical bar, donut, probe dev, SVG guard, component render check, 13 pending QA items)
- `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_CHECKPOINT.md` (Phase 6B M1-M5 status, requirement matrix, rencana dan checkpoint)
- `PHASE6B_M2_REPORT.md`, `PHASE6B_M3_REPORT.md`, `PHASE6B_M4_REPORT.md`, `PHASE6B_M5_REPORT.md` (laporan milestone Phase 6B, termasuk risk register final dan checklist exit criteria)
- `PHASE7A_BACKEND_SPEC.md` (spesifikasi integrasi Phase 7A: SQLite `StorageRepository` + Firebase Authentication native)
- `PHASE7B_SYNC_SPEC.md` (spesifikasi ekstensi kontrak Phase 7B: `SyncOperation`/`SyncTransport`, `DeviceState`, OQ-12, catatan Firestore Security Rules)
- `PHASE7A_REPORT.md` (hasil implementasi dan verifikasi Phase 7A: SQLite persistence, DevicePreferences SQLite, Firebase Auth native adapter, F-7A-01..04, benchmark NFR-06, E2E)
- `PHASE7B_REPORT.md` (hasil implementasi dan verifikasi Phase 7B: ekstensi kontrak sync, DeviceState, sync engine, adapter Firestore, Firestore Security Rules, UI `/sync`, E2E `sync-two-device`)
- `PHASE7C_REPORT.md` (hasil implementasi dan verifikasi Phase 7C: pengingat lokal Android S-25, port/rencana pengingat murni, adapter expo-notifications, koordinator, layar `/reminders`, E2E `reminders-notifications`)
- `PHASE8_REPORT.md` (hasil Phase 8: prebuild Android, branding final, signing, APK release/debug, QA APK, lint, TalkBack/font scale, cleanup)
- `PHASE9_REPORT.md` (hasil Phase 9: aktivasi runtime produksi fail-closed, pengerasan bundle release, unit test baru, verifikasi APK, host check final, cleanup)

## Prasyarat

- Node.js 20+ (diuji dengan Node 24.21.0) dan npm.
- Untuk Firebase Auth Emulator: Java 11 atau lebih baru (diuji dengan Temurin JRE 21) dan akses jaringan saat `npx firebase-tools` pertama kali diunduh.
- Tidak perlu proyek Firebase cloud, akun Google, atau kredensial produksi untuk pengembangan lokal.

## Menjalankan aplikasi

```bash
npm install
npm run dev
```

Buka alamat yang dicetak Vite (bawaan `http://localhost:5173`).

Tanpa konfigurasi Firebase, pengembangan lokal memakai **mode pratinjau lokal** (mode demo):

- Tidak memeriksa kata sandi dan tidak mengirim data ke server.
- Akun perangkat dipilih dari daftar akun yang ada di perangkat; sesi disimpan di `manxtask.preview-session` (hanya `uid` dan `displayName`, tidak ada kata sandi).
- Data tiap akun tetap dipisahkan berdasarkan `ownerUid`.

Mode pratinjau ini **bukan autentikasi produksi** dan diberi label jelas di layar masuk. Mode demo juga dapat diminta eksplisit dengan `VITE_AUTH_MODE=preview`. Build produksi tidak pernah jatuh diam-diam ke mode ini (lihat bagian berikut).

## Aplikasi Android (Expo)

Fondasi native Phase 5C ada di `mobile/` dan memakai shared core dari root `src/core` dan `src/application` melalui alias `@manxtask/core/*` dan `@manxtask/application/*` (tidak ada salinan kode).

Phase 6A M1/M2 menambahkan Beranda native nyata (kelas berikutnya, tugas terdekat, ringkasan keuangan, jadwal hari ini), Profil dan pengaturan dengan pilihan tema serta Muat/Hapus data contoh, 5 komponen native baru, dan placeholder berlabel untuk Tugas/Jadwal/Uang. Phase 6A M3A menambahkan modul Tugas native: daftar tugas dengan filter Semua/Aktif/Selesai, section Terlambat/Mendatang/Selesai, detail tugas, tambah/edit dengan date/time picker native, pilihan pengingat, konfirmasi hapus, dan integrasi Beranda. Phase 6A M3B menambahkan revisi pilihan pengingat tugas (3/6 jam, 1/2/3 hari; legacy 15/30/60 menit tetap terbaca), pengelolaan mata pelajaran native, dan modul Jadwal native (harian/mingguan, navigasi minggu, detail, tambah/edit). Phase 6A M4A menambahkan dashboard Keuangan native, saldo awal, riwayat transaksi, detail read-only, integrasi Beranda, dan fixture development keuangan. Phase 6A M4B menambahkan pengelolaan kategori, form pemasukan/pengeluaran, transfer internal Cash/Cashless, edit/hapus transaksi, shared balance guard, dan layout refinement (Total saldo saat ini terpisah dari ringkasan bulanan). Phase 6A M4C menambahkan manajemen anggaran native (`/budget`, `/budgetForm`), progress & overbudget warning, laporan bulanan (`/report`), breakdown pengeluaran per kategori, grafik aktivitas keuangan, serta shared analytics selectors dan aggregate overflow guards. M4C.1 menyempurnakan visualisasi: grouped vertical bar chart untuk aktivitas keuangan mingguan dan donut chart (`react-native-svg@15.16.0`, versi bundled Expo SDK 58) untuk distribusi pengeluaran, dengan progress bar khusus anggaran dipertahankan. Data contoh dimuat dari Profil dan pengaturan. Detail: `PHASE6A_M1_M2_REPORT.md`, `PHASE6A_M3A_REPORT.md`, `PHASE6A_M3B_REPORT.md`, `PHASE6A_M4A_REPORT.md`, `PHASE6A_M4B_REPORT.md`, `PHASE6A_M4C_REPORT.md`, `PHASE6A_M4C_REFINEMENT_REPORT.md`, dan `NATIVE_UI_INVENTORY.md`.

M4C.3 menambahkan perbaikan accessibility responsif (nominal tidak ter-wrap di tengah angka, label grafik responsif terhadap lebar dan font scale) serta memindahkan primary QA device ke **MuMuPlayer** (`127.0.0.1:16384`). M5 menambahkan branding resmi ManxTask (`BrandLogo`, aset `mobile/assets/branding/`, panduan `BRAND_GUIDELINES.md`), layar autentikasi native (`/auth/login`, `/auth/register`, `/auth/forgot-password`), route guard `Stack.Protected`, logout confirmation, session expired state, dan kartu branding/profil di Pengaturan. Auth development berjalan in-memory dan tidak melakukan auto-login; production authentication belum tersedia. E2E auth di MuMuPlayer: **38 PASS, 0 FAIL, 0 NV** (core 22 + branding 16; mencakup IME, label tab `Beranda` satu baris pada font besar, dan lebar 450 dp); targeted regression **13 PASS**. Ringkasan lengkap Phase 6A ada di `PHASE6A_FINAL_REPORT.md` dan `PHASE6A_M5_REPORT.md`. Phase 6B M1 mencatat audit gap fungsional dan kesiapan backend di `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, dan `PHASE6B_CHECKPOINT.md`. Phase 6B M2-A menambahkan `/profileSetup` (S-23) dengan edit profil dari `/settings` dan preferensi tema device-scoped (`ThemeProvider` di atas auth guard + `DevicePreferencesRepository` memory adapter; persistence lintas restart Phase 7A). Phase 6B M2-B menambahkan filter pelajaran pada daftar Tugas native (`BottomSheet` "Filter tugas", stable subject ID, draft/applied, pelajaran arsip historis, empty state filter, isolasi akun; tanpa operasi sinkronisasi). Phase 6B M2-C menambahkan informasi penyimpanan & jumlah operasi tertunda per akun di Pengaturan, peringatan logout, proteksi save berlangsung, native storage issue state (`corrupt`/`load-error`/`persisted=false`) dengan load retry, dan development-only fault injection. Phase 6B M3 dan M4 memverifikasi integrasi lintas fitur dan regresi penuh (E2E final M4: 105 PASS, 0 FAIL, 6 NV visual, 0 runtime error pada `gitHead 74ab76d`). Phase 6B M5 menyiapkan handoff backend: `PHASE7A_BACKEND_SPEC.md` (SQLite `StorageRepository` + Firebase Auth native), `PHASE7B_SYNC_SPEC.md` (ekstensi sync) dan `PHASE6B_M5_REPORT.md`; tidak ada perubahan kode pada M5. Phase 7A mengimplementasikan SQLite persistence (`expo-sqlite`, default development), DevicePreferences SQLite, Firebase Auth native adapter (Firebase JS SDK + AsyncStorage), perbaikan F-7A-01..F-7A-04, dan benchmark NFR-06; detail: `PHASE7A_REPORT.md`. Phase 7B mengimplementasikan ekstensi kontrak `SyncOperation`/`SyncTransport`, `DeviceState` SQLite, sync engine murni (`src/application/syncEngine.ts`), adapter Firestore (`mobile/src/platform/firestoreSyncTransport.ts`), `firestore.rules`, dan layar `/sync` (status, daftar konflik, resolusi manual); detail: `PHASE7B_REPORT.md`. Detail: `PHASE6B_M2_REPORT.md`, `PHASE6B_M3_REPORT.md`, `PHASE6B_M4_REPORT.md`, `PHASE6B_M5_REPORT.md`.

Prasyarat:
- Node.js 22.13+ atau 24.3+ (diuji Node 24.21.0).
- Untuk menjalankan via Expo Go: **MuMuPlayer** emulator (primary QA device, instance `MuMuPlayerGlobal-12.0-0`, ADB `127.0.0.1:16384`, Android 12/API 32, x86_64, 720x1280 px) atau HP Android dengan Expo Go SDK 58 dari Google Play Store.
- Untuk build native (Gradle/APK): JDK 17+ dan Android SDK (platform 37.0, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.31.6). Pada mesin ini toolchain lokal berada di `.scratch/phase8/toolchain/` (tidak di-commit); Phase 8 sudah membangun APK debug dan release dengan toolchain tersebut.
- Android SDK Platform-Tools (`adb`) 37.0.4 tersedia untuk automation QA (`mobile/e2e/`).

Menjalankan melalui Expo Go (MuMuPlayer primary / HP fisik):

```bash
cd mobile
npm install
npx expo start --go --lan
```

- Pastikan HP dan komputer memakai Wi-Fi yang sama.
- Scan QR yang muncul di terminal Expo, atau buka Expo Go, pilih **Enter URL manually**, lalu masukkan `exp://<IP-LAN>:8081`. Pada pengujian 24 Desember 2026: `exp://192.168.18.21:8081`.
- Pertahankan terminal/development server tetap berjalan.
- Jika koneksi LAN gagal, evaluasi `npx expo start --go --tunnel`. Jangan menonaktifkan Windows Firewall atau mengubah pengaturan keamanan global.
- Aplikasi dimulai dalam keadaan **belum masuk**. Login memakai development auth in-memory (`mobile/src/platform/memoryAuth.ts`); akun development awal `dev@manxtask.local` dengan kata sandi development yang tercantum di file tersebut (hanya untuk mode development, tidak ada di build produksi). Tidak ada auto-login dan tidak ada permintaan ke server. Jika env `EXPO_PUBLIC_FIREBASE_*` lengkap diisi saat Metro dijalankan, aplikasi memakai Firebase Authentication native (mis. Auth Emulator lewat `EXPO_PUBLIC_AUTH_MODE=firebase` + `EXPO_PUBLIC_AUTH_EMULATOR=1`); lihat `PHASE7A_REPORT.md`.
- MuMuPlayer primary QA: `adb connect 127.0.0.1:16384`; Metro `exp://192.168.18.21:8081`. Untuk menyembunyikan tombol "Tools" Expo Go saat automation, parameter launcher resmi Expo SDK 58 ditambahkan otomatis oleh runner (`mobile/e2e/`).

Perintah lain:

```bash
cd mobile
npm run start            # Expo dev server (Expo Go / development build)
npm run android          # butuh emulator/perangkat Android + Android SDK
npm run typecheck        # tsc --noEmit
npm run doctor           # expo-doctor
npm run export:android   # bundling Android ke mobile/dist
```

Build APK (Phase 8, toolchain lokal di `.scratch/phase8/toolchain/`):
```bash
export JAVA_HOME='D:\ManxTask\.scratch\phase8\toolchain\jdk\jdk-17.0.21.1+2'
export ANDROID_HOME='D:\ManxTask\.scratch\phase8\toolchain\android-sdk'
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
cd mobile/android
./gradlew :app:assembleDebug -PreactNativeArchitectures=x86_64
./gradlew :app:assembleRelease --warning-mode all
# output release: mobile/android/app/build/outputs/apk/release/app-release.apk
```
Signing release membaca env `MANXTASK_RELEASE_STORE_FILE`, `MANXTASK_RELEASE_STORE_PASSWORD`, `MANXTASK_RELEASE_KEY_ALIAS`, `MANXTASK_RELEASE_KEY_PASSWORD`; keystore tidak di-commit. Build release membaca konfigurasi publik dari env (lihat `mobile/.env.example`): `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, dan `EXPO_PUBLIC_FIREBASE_APP_ID` wajib; `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` opsional; `EXPO_PUBLIC_AUTH_MODE=firebase` dan `EXPO_PUBLIC_SYNC_MODE=firebase` opsional. Tanpa konfigurasi valid, APK release fail-closed menampilkan "Konfigurasi produksi tidak valid"; dengan konfigurasi valid, APK membuka layar masuk produksi. Nilai `EXPO_PUBLIC_*` masuk ke bundle publik, jadi jangan pernah menaruh secret/password. `EXPO_PUBLIC_AUTH_MODE=preview`, `EXPO_PUBLIC_AUTH_EMULATOR=1`, project `demo-*`, dan `EXPO_PUBLIC_STORAGE_MODE=memory` ditolak atau diabaikan di produksi. APK debug dipakai untuk QA fungsional via `E2E_TARGET=apk`. Detail lengkap di `PHASE8_REPORT.md` dan `PHASE9_REPORT.md`.

Catatan native:
- Application ID sementara: `com.manxtask.dev` (bukan ID produksi).
- Mode pengembangan default memakai SQLite (`manxtask.db`) untuk data akun (`mobile/src/platform/sqliteStorageRepository.ts`) dan preferensi tema (`mobile/src/platform/sqliteDevicePreferences.ts`), sehingga data bertahan setelah aplikasi ditutup/restart. Auth development memakai `createMemoryAuth` (`dev@manxtask.local`) bila Firebase belum dikonfigurasi. `EXPO_PUBLIC_STORAGE_MODE=memory` dapat diset saat start Metro khusus untuk E2E lama/fault injection. Sinkronisasi cloud development memakai `EXPO_PUBLIC_SYNC_MODE=fake` (fake server AsyncStorage) atau `firebase` (adapter Firestore + `firestore.rules`; emulator Firestore di `10.0.2.2:8080` saat `EXPO_PUBLIC_AUTH_EMULATOR=1`); tanpa env tersebut perilaku tetap Phase 7A. Build produksi memakai `planNativeRuntime`: tanpa konfigurasi Firebase valid berhenti di layar "Konfigurasi produksi tidak valid" dan tidak mengaktifkan autentikasi memory; `EXPO_PUBLIC_STORAGE_MODE=memory` dan `EXPO_PUBLIC_SYNC_MODE=fake` diabaikan di produksi.
- Smoke test shared core: Beranda -> "Smoke test core (dev)" atau Pengaturan -> "Buka smoke test core" (hanya development build), sumber `mobile/src/dev/smokeCore.ts`. Route `/smoke` diarahkan ke Beranda pada build produksi.
- Runtime Android: **USER-VERIFIED PASS** (24 Desember 2026) pada HP Android fisik via Expo Go; pengguna mengonfirmasi seluruh checklist termasuk navigasi, action sheet, tema, komponen dasar, dan smoke test. Metro log tanpa error/warning. Detail perangkat, versi Android, versi Expo Go, dan screenshot belum dicatat.
- Security: `npm audit` mobile masih melaporkan 3 moderate vulnerabilities transitive `minimatch` via `@expo/fingerprint`/`expo`; dependency ini tidak masuk bundle Android (0 source di source map). Jangan menjalankan `npm audit fix --force` karena menurunkan Expo ke 52. Detail: `PHASE5C_REPORT.md` bagian 13.3.
- Phase 8 (30 Desember 2026): APK mandiri dan Gradle build sudah diuji. APK release `com.manxtask.dev` versionCode 1 versionName 0.1.0, 103.874.007 byte, SHA-256 `6ed955883a477b769f1c41d8d8f39a72c5b948d128b41c26c1c65063bff5ed82`, terpasang dan menampilkan `ProductionGuard` fail-closed tanpa crash. `lintRelease` exit 0 (0 error, 53 warning). E2E APK debug native: 20 run, 382 PASS, 0 FAIL, 6 NV visual, 0 runtime error. Tetap NOT TESTED: Firebase Authentication production (proyek Firebase nyata), Google Sign-In, verifikasi email, TalkBack (tidak ada paket TalkBack/TTS di emulator), perangkat fisik Android, iOS. Lihat `PHASE8_REPORT.md`; laporan sebelumnya: `PHASE7A_REPORT.md`, `PHASE7B_REPORT.md`, `PHASE7C_REPORT.md`.
- Phase 9 (30 Desember 2026): Runtime produksi fail-closed aktif berdasarkan `planNativeRuntime(env, { dev: __DEV__ })`. APK release tanpa env Firebase 14 PASS/0 FAIL di emulator (layar "Konfigurasi produksi tidak valid", deep link `/settings` tetap config error); APK release Firebase dummy non-demo 11 PASS/0 FAIL (layar login; login jaringan Firebase production NOT VERIFIED). E2E APK pada `8bcbd53` (`dirty=false`): 8 run, 114 PASS, 0 FAIL, 3 NV visual, 0 runtime error; `reminders-notifications` 18/18 PASS dengan mode pesawat aktif (Run ID `2026-12-30T09-41-51-163Z`), `regression` 13 PASS, `smoke` 10 PASS + 3 NV, `phase7a-persistence` 17, `phase7a-corrupt` 11, `phase7a-benchmark` 10, `sync-two-device` 25, `phase7a-firebase-auth` 10. Host check final semua exit 0: web 74/74, boundary 186 file 0 siklus, SVG 132 file 0 pelanggaran, Auth Emulator 15/15, Firestore 12/12 (JRE 25), mobile 409/409 (34 file), Expo Doctor 19/19 (1 check non-CNG dinonaktifkan resmi + script sync 30 PASS), lintRelease 0 error/52 warning, assembleRelease 0. APK final 103.856.559 byte, SHA-256 `890f5dc32ecb100d4f530bb9b8635909329018c1658f47c63f92a424144de5b1`; grep bundle string dev 0. Tetap NOT VERIFIED: login Firebase production, dialog izin Android 13+, perangkat fisik, TalkBack. Detail: `PHASE9_REPORT.md`.
- QA otomatis Android (MuMuPlayer primary): lihat `mobile/e2e/README.md` (smoke, 13 item M4C, theme, archive, rename, font scaling, many categories, long nominal, density 360 dp, a11y cases, auth core/branding, targeted regression). Laporan: `PHASE6A_M5_REPORT.md`, `PHASE6A_FINAL_REPORT.md`, `MUMUPLAYER_QA_INTEGRATION_REPORT.md`, `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`; historical physical: `PHYSICAL_ANDROID_AUTOMATION_REPORT.md`.
- Automation ADB memakai exclusive per-device lock (`mobile/e2e/adb/deviceLock.mjs`, lock di `.scratch/adb-qa/locks/`); targeted tests: `node --test mobile/e2e/tests/deviceLock.test.mjs` (7/7 PASS). Bila Expo Go menolak URL LAN, gunakan `EXPO_URL=exp://10.0.2.2:8081`.

## Firebase Authentication lokal (Auth Emulator)

1. Salin `.env.example` menjadi `.env.local` dan isi nilai proyek demo:

   ```bash
   cp .env.example .env.local
   ```

   Nilai bawaan `.env.example` sudah cocok untuk project demo `demo-manxtask` pada Auth Emulator (`127.0.0.1:9099`). Jangan pernah menaruh kredensial produksi di file ini. `.env.local` sudah diabaikan oleh `.gitignore`; hanya `.env.example` yang ikut repository.

2. Jalankan Auth Emulator (terminal 1):

   ```bash
   npm run emulator:auth
   ```

   Emulator UI: `http://127.0.0.1:4000`, Auth di `http://127.0.0.1:9099`.

3. Jalankan aplikasi (terminal 2):

   ```bash
   npm run dev
   ```

   Dengan `.env.local` aktif, layar masuk menampilkan formulir Email/Kata sandi dengan label **Auth Emulator**. Pendaftaran, login, logout, pemulihan kata sandi, dan pemulihan sesi memakai Firebase Authentication SDK (email/password). Tombol Google dinonaktifkan dengan keterangan bahwa Google belum tersedia pada build ini.

### Mode autentikasi dan guard produksi

Adapter dipilih di `createAuthAdapter` (`src/infrastructure/web/auth/index.ts`):

| Kondisi | Hasil |
| --- | --- |
| `VITE_AUTH_MODE=preview` | Mode demo/pratinjau lokal tanpa kata sandi, berlabel "Mode pratinjau lokal (demo) aktif secara eksplisit". Berlaku juga untuk build demo khusus. |
| `VITE_AUTH_MODE=firebase` | Wajib konfigurasi `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` lengkap; jika tidak, configuration error. |
| Pengembangan, tanpa konfigurasi Firebase sama sekali | Mode pratinjau lokal berlabel. |
| Pengembangan, konfigurasi Firebase lengkap | Firebase Authentication; `VITE_AUTH_EMULATOR=1` mengarah ke Auth Emulator di `127.0.0.1:9099`. |
| Build produksi, `VITE_AUTH_EMULATOR=1` | **Configuration error** (tidak memakai emulator, tidak beralih ke pratinjau). |
| Build produksi, project ID `demo-*` | **Configuration error** (project demo hanya untuk emulator). |
| Build produksi, konfigurasi tidak lengkap/parsial | **Configuration error** (tidak pernah beralih ke login tanpa verifikasi). |
| Build produksi, konfigurasi lengkap non-demo | Firebase Authentication. |

- Configuration error ditampilkan di layar masuk sebagai panel "Konfigurasi autentikasi tidak valid" dan adapter menolak semua operasi masuk (`auth/config-invalid`).
- `createFirebaseAuth` (`src/infrastructure/web/auth/firebase.ts`) juga menolak menyambung ke emulator bila halaman tidak dibuka dari `localhost`, `127.0.0.1`, atau `[::1]` (`auth/emulator-only`).
- Semua perilaku di atas diuji di `tests/auth.emulator.test.ts` dan di browser (enam variasi build produksi).

## Menjalankan tes dan pemeriksaan

```bash
npm test          # 74 tes unit (9 core + 31 phase4 + 32 phase5b + 2 tokens) + cek batas arsitektur
npx tsc -b       # pemeriksaan tipe (tidak ada konfigurasi lint terpisah)
npm run build   # build produksi
npm audit       # pemeriksaan dependensi
```

Pemeriksaan batas arsitektur juga dapat dijalankan terpisah:

```bash
npm run check:boundaries   # node scripts/check-boundaries.mjs
```

Struktur kode saat ini:

- `src/core/` - domain murni: tipe, aturan keuangan, validasi, migrasi, data contoh, commit planning, ownership, command builder (`src/core/commands/`), kontrak + konfigurasi auth, token tema. Tidak boleh mengimpor React, DOM, Firebase, atau storage.
- `src/application/` - port (`src/application/ports.ts`) dan antrean commit serial (`src/application/commitQueue.ts`).
- `src/infrastructure/web/` - adapter web: `localStorage` repository, hash router, Firebase web auth, preview auth (`KeyValueStore`), `keyValueStore.ts`.
- `src/store/` - React Context yang memakai `CommitQueue` dan port.
- `src/components/`, `src/screens/` - UI web React + Tailwind.
- `mobile/` - aplikasi Android Expo SDK 58 (`src/app` Expo Router, `src/components`, `src/theme`, `src/store`, `src/platform`, `src/dev`); shared core diimpor dari root `src/core` dan `src/application`.
- `tests/` - tes Node murni + integrasi Auth Emulator.


Tes integrasi Firebase Auth Emulator (emulator harus sedang berjalan):

```bash
npm run test:auth
```

Atau satu perintah yang menyalakan emulator, menjalankan tes, lalu mematikannya:

```bash
npm run test:auth:emulator
```

Tidak ada konfigurasi lint terpisah pada proyek ini; `tsc -b` dipakai sebagai pemeriksaan statis.

## Production build

```bash
npm run build      # tsc -b && vite build -> dist/
npm run preview    # menyajikan hasil build secara lokal
```

- Hasil build ada di `dist/` dan diabaikan `.gitignore`.
- Build produksi **tidak** memakai Auth Emulator walau `VITE_AUTH_EMULATOR=1` terbawa; hasilnya configuration error yang terlihat di layar masuk.
- Build produksi dengan konfigurasi Firebase tidak lengkap, project ID `demo-*`, atau `VITE_AUTH_MODE` tidak dikenal juga menghasilkan configuration error, bukan login tanpa verifikasi.
- Build demo khusus dapat memakai `VITE_AUTH_MODE=preview` dan akan diberi label mode pratinjau.

## Perbedaan mode pratinjau dan mode Firebase

| | Mode pratinjau lokal (demo) | Mode Firebase (Auth Emulator / proyek Firebase) |
| --- | --- | --- |
| Login | Pilih akun perangkat yang ada atau buat nama akun | Email + kata sandi (atau Google bila diaktifkan) |
| Verifikasi kata sandi | Tidak ada (bukan autentikasi) | Diserahkan ke Firebase Authentication SDK |
| Sesi | `localStorage` `manxtask.preview-session` (uid, displayName) | Persistensi Firebase Authentication (localStorage/IndexedDB browser) |
| Jaringan | Tidak dibutuhkan | Dibutuhkan untuk daftar/login/pemulihan; sesi dapat dipulihkan |
| Label | "Mode pratinjau lokal tidak memeriksa kata sandi..." | Label "Auth Emulator" saat memakai emulator |
| Kegunaan | Pengembangan UI, demo lokal | Verifikasi alur autentikasi email/kata sandi |

Catatan: pada kedua mode, pemisahan data akun di prototipe ini tetap memakai `ownerUid` di `localStorage` dan bukan batas keamanan backend.

## Penyimpanan lokal dan migrasi

| Kunci `localStorage` | Isi |
| --- | --- |
| `manxtask.v2` | Data aplikasi terbaru (`AppState` versi 2) |
| `manxtask.v1` | Data lama sebelum migrasi dompet per akun |
| `manxtask.v1.backup` | Salinan mentah data v1 yang dibuat otomatis sebelum migrasi |
| `manxtask.v2.backup` | Salinan mentah data rusak yang dipindahkan sebelum mulai dari data kosong |
| `manxtask.preview-session` | Sesi mode pratinjau lokal (hanya `uid` dan `displayName`) |

Aturan yang berlaku:

- Semua mutasi lewat `applyCommit` (`src/core/commit.ts`): kandidat dihitung dari state committed, kepemilikan diperiksa, operasi pending ditambahkan, lalu ditulis. State committed hanya berubah bila penulisan persisten berhasil.
- Kegagalan penulisan (misalnya `QuotaExceededError`) mempertahankan state lama, isi formulir, dan menampilkan bar "Belum tersimpan" dengan tombol "Coba lagi".
- Migrasi v1 ke v2 idempoten. Saldo awal global lama hanya dikaitkan otomatis bila pemiliknya tunggal dan jelas; selain itu disimpan sebagai `legacy` untuk pemulihan manual.
- Data yang rusak tidak ditimpa diam-diam: aplikasi menahan penulisan, menampilkan panel "Data lama belum bisa dipakai", dan menyediakan unduhan data mentah serta tombol "Mulai dari data kosong" yang lebih dulu memindahkan data mentah ke cadangan.

## Isolasi akun

- `scopeState` (`src/core/access.ts`) memproyeksikan seluruh koleksi bisnis, saldo awal (`walletSetupsByOwner`), pengguna, dan antrean pending ke `ownerUid` akun aktif. Semua layar membaca state terproyeksi ini.
- `guardOwnership` (`src/core/commit.ts`) menolak perubahan/penghapusan data akun lain pada jalur commit, termasuk saldo awal.
- `walletBalances` (`src/core/finance.ts`) memfilter transaksi dan transfer berdasarkan `ownerUid` akun aktif.
- **Batas keamanan:** isolasi `localStorage` ini adalah pemisahan data di perangkat, bukan batas keamanan terhadap pengguna yang memiliki akses langsung ke penyimpanan browser perangkat tersebut. Aturan keamanan server (Firestore Security Rules) belum dibuat dan belum diuji.

## Batasan yang diketahui

- Belum ada sinkronisasi cloud. Operasi pending berstatus "Tersimpan lokal" dan tidak pernah ditandai tersinkron tanpa pengakuan backend.
- Firebase Authentication produksi, Google Sign-In, verifikasi email, dan kebijakan kata sandi (OQ-04) belum dikerjakan.
- Pengingat (REM-01 sampai REM-08) sudah dijadwalkan lewat expo-notifications dan diverifikasi di APK debug native: Phase 8 Run ID `2026-12-30T03-02-42-031Z`: 18 PASS, 0 FAIL, 0 NV; Phase 9 Run ID `2026-12-30T09-41-51-163Z` pada `8bcbd53`: 18 PASS, 0 FAIL, 0 NV. APK release Phase 9 fail-closed menampilkan "Konfigurasi produksi tidak valid" tanpa konfigurasi Firebase valid; lihat `PHASE8_REPORT.md` dan `PHASE9_REPORT.md`.
- APK Android sudah ada (release internal dan debug), tetapi belum diuji di perangkat fisik; TalkBack belum terverifikasi.
- Pengujian browser otomatis memakai Chrome desktop dengan emulasi viewport 320, 390, 430, dan 1280 piksel; TalkBack dan keyboard perangkat keras Android belum diuji.
