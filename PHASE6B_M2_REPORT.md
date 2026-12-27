# PHASE6B_M2_REPORT.md

- Proyek: `D:\ManxTask`
- Tanggal: 27 Desember 2026
- Branch: `phase-6b/native-feature-integration`
- Approved baseline M2: `626197666a284875ea94e62dc0c92ae890fd432e` (M1 GO)
- Tag `phase-6a-complete`: `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
- Primary QA device: MuMuPlayer (`127.0.0.1:16384`, MuMuPlayerGlobal-12.0-0, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7)
- Official logo: `D:\ManxTask\logo\ManxTask.png`
- Status: **Checkpoint M2-A dan M2-B selesai** - Profile Setup S-23, device-scoped Theme Preferences, dan Task Subject Filter diimplementasikan dan diverifikasi.
**M2-C (Pending Operations & Storage Issues) belum dimulai** dan menunggu approval.
Tidak ada tag `phase-6b-complete`.
Bagian 1-10 adalah laporan M2-A; bagian 11 adalah laporan M2-B (baseline `ebe4e477117033bc4959b5fddf8f964c0e9e9b97e7`).

## 1.
Preflight (sebelum perubahan)

- Branch: `phase-6b/native-feature-integration`
- HEAD: `626197666a284875ea94e62dc0c92ae890fd432e`
- Working tree: bersih (`git status --porcelain` kosong)
- `git diff --check`: exit 0
- Ancestry: `git merge-base --is-ancestor 626197666a284875ea94e62dc0c92ae890fd432e HEAD` -> exit 0
- Tag `phase-6a-complete` menunjuk `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
- Metro: `packager-status:running` (`exp://192.168.18.21:8081` saat preflight)
- ADB target: `127.0.0.1:16384` status `device`; tanpa automation process berjalan; lock directory kosong
- Perangkat: font_scale `1.0`, density fisik `320` (tanpa override), 720x1280 px
- Expo Go 58.0.7; XML `warning: ...` tidak mengubah state apa pun

## 2.
Keputusan arsitektur yang disetujui (D-01 sampai D-06)

| ID | Keputusan | Implementasi M2-A |
| --- | --- | --- |
| D-01 | Tema = preferensi lokal perangkat, ThemeProvider sebelum auth guard, berlaku lintas login/logout/akun, satu sumber kebenaran, port/repository preferensi perangkat, memory adapter di M2, persistence setelah restart Phase 7A | `DevicePreferences` + `DevicePreferencesRepository` di `src/application/ports.ts`; `mobile/src/platform/memoryDevicePreferences.ts`; `ThemeProvider` menerima `preferences` dari `RootLayout`; token `normalizeThemePreference` di `src/core/theme/tokens.ts`; `AppState.settings.themePreference` tetap untuk kompatibilitas web dan tidak dipakai mobile (tidak ada dual source of truth) |
| D-02 | Implementasikan S-23 `/profileSetup`, gunakan `saveProfile` existing, nama panggilan sesuai PRD, student type `mahasiswa` (awal) / `siswa`, dapat diubah dari settings, jangan duplikasi enum/struktur task/schedule/subject | `mobile/src/app/profileSetup.tsx`, `mobile/src/features/profile/profileState.ts`; `PROFILE_STUDENT_TYPES` memakai `StudentType`; `subjectTerms` shared untuk istilah; `saveProfile` menolak nama kosong; default `mahasiswa` |
| D-03 | Filter pelajaran tugas memakai BottomSheet | **Belum dikerjakan** (M2-B menunggu approval) |
| D-04 | Pending operations dan logout | **Belum dikerjakan** (M2-C menunggu approval); dialog logout yang ada tidak menghapus `syncQueue` |
| D-05 | Storage error handling | **Belum dikerjakan** (M2-C menunggu approval) |
| D-06 | Backend scope | Tidak ada Firebase production, expo-sqlite, Firestore sync, perluasan SyncTransport, keputusan OQ-12, atau penjadwalan notifikasi pada checkpoint ini; S-25 tetap Phase 7C |

## 3.
Temuan audit sebelum implementasi

- Native belum memiliki route/UI `/profileSetup`.
`saveProfile` sudah ada di `src/core/commands/profileCommands.ts` dan sudah diuji di `tests/phase5b.test.ts` baris 480.
- `NativeStoreProvider.makeAccount` mengisi `displayName` dari `auth.displayName` atau fallback email prefix.
Tidak ada UI untuk mengubah `displayName`/`studentType`; `studentType` selalu `mahasiswa`.
- `studentType` hanya dipakai untuk terminologi (`subjectTerms`) di `/subjects` dan `/subjectForm`.
- `ThemeProvider` (`mobile/src/theme/ThemeProvider.tsx`) sebelumnya menyimpan `preference` hanya di `useState('system')`; tidak membaca/menulis `AppState.settings.themePreference`.
Web memakai `AppState.settings.themePreference` (`src/App.tsx`, `src/store/store.tsx`).
- `ThemeProvider` sudah berada di luar `NativeStoreProvider` di `RootLayout`, sehingga dapat tetap aktif saat login/logout/ganti akun.
- `Settings` hanya menampilkan nama, email, dan tag `Akun pengembangan`; tidak ada tombol edit profil.
- Belum ada data account leak: `scopeState` memproyeksikan seluruh koleksi per `uid`; `profileSetup` component di-key dengan `uid` agar state form akun sebelumnya tidak terbawa.

## 4.
Implementasi M2-A

### 4.1 Profile Setup S-23

File baru:
- `mobile/src/app/profileSetup.tsx` - route `/profileSetup`.
- `mobile/src/features/profile/profileState.ts` - `profileNeedsSetup`, `validateProfileDraft`, `studentTypeLabel`, `PROFILE_STUDENT_TYPES`.

File diubah:
- `mobile/src/app/_layout.tsx` - menambah `profileSetup` ke `PROTECTED_ROUTES`; redirect berbasis `profileNeedsSetup(user)`; meneruskan `createMemoryDevicePreferences()` ke `ThemeProvider`.
- `mobile/src/app/settings.tsx` - menampilkan nama, tag tipe profil (`Mahasiswa`/`Siswa`), teks `Tipe profil aktif: ...`, tombol `Edit profil` (`testID="edit-profile-button"`).
- `mobile/src/store/NativeStoreProvider.tsx` - `makeAccount` tidak lagi memakai email prefix sebagai `displayName`; bila auth tidak memiliki `displayName`, user baru memiliki `displayName: ''` sehingga diarahkan ke `/profileSetup`.
- `src/core/commands/profileCommands.ts` - `saveProfile` menolak nama kosong dengan `DomainRuleError('Nama panggilan perlu diisi')`.

Perilaku layar:
- Judul `Profil awal` untuk akun yang belum lengkap, `Edit profil` saat dibuka dari Settings.
- Field `Nama panggilan` (`testID="profile-name"`, helper wajib diisi), validasi trim, error `Nama panggilan perlu diisi`.
- Pilihan tipe profil (`testID="profile-student-type-mahasiswa"` default selected, `testID="profile-student-type-siswa"`), dengan deskripsi istilah dari `subjectTerms` existing.
- Tombol `Simpan profil` (`testID="profile-submit"`), loading state, disabled saat `saving`, proteksi submit ganda dengan `submittingRef`.
- Error feedback inline `Belum tersimpan` + pesan; draft tetap.
- Save lewat `update((state) => saveProfile(state, uid, validation.input, now))` -> `CommitQueue` -> `StorageRepository.save`; navigasi `router.replace('/')` hanya setelah `result === 'saved'`.
- Teks jujur: profil hanya tersimpan di memori perangkat sampai aplikasi ditutup; perubahan nama belum dikirim ke Firebase production.
- Dev-only failure injection `Simulasikan gagal simpan (dev)` (`testID="profile-simulate-save-failure"`) hanya saat `__DEV__ && isDevelopmentMemory`.

### 4.2 Routing profile setup

- `profileNeedsSetup(user)` bernilai `true` bila `user.displayName.trim()` kosong.
- Akun development `dev@manxtask.local` memiliki `displayName: 'Pengguna Development'` -> dianggap lengkap -> langsung Beranda, tidak dipaksa onboarding berulang.
- Akun baru hasil register tanpa `Nama panggilan` -> `displayName: ''` -> diarahkan ke `/profileSetup` setelah authentication guard selesai.
Akun baru dengan nama pada form register langsung lengkap dan dapat mengedit lewat Settings.
- Deep link `/profileSetup` tanpa sesi ditolak `Stack.Protected` + effect -> `/auth/login` (tidak melewati auth guard).
- Pengguna dengan profil lengkap dapat membuka `/profileSetup` dari Settings tanpa redirect loop; setelah simpan diarahkan ke Beranda.
- `profileSetup` berada dalam group `Stack.Protected guard={Boolean(uid)} redirectTo="auth/login"`; `profileSetup` form memakai `key={uid}` untuk isolasi antar akun.

### 4.3 Theme preference device-scoped

- Kontrak baru `src/application/ports.ts`:
  - `DevicePreferences { themePreference: ThemePreference }`
  - `DevicePreferencesRepository { load(): Promise<DevicePreferences>; save(preferences: DevicePreferences): Promise<boolean> }`
- Adapter memory `mobile/src/platform/memoryDevicePreferences.ts`:
  - default `{ themePreference: 'system' }`
  - `load`, `save`, `peek`, `failNextSave` (dev/test)
  - nilai tidak valid dinormalkan ke `system` lewat `normalizeThemePreference`.
- `ThemeProvider`:
  - menerima prop `preferences` (default module-level memory adapter; aplikasi menyuntikkan instance dari `RootLayout`).
  - memuat preferensi saat mount; `setPreference` menyimpan ke adapter.
  - berada di luar `NativeStoreProvider` dan auth guard, sehingga tema berlaku pada login, session loading, production guard, Beranda, logout, login ulang, dan pergantian akun.
  - `system` memakai `useColorScheme()` sehingga mengikuti perubahan tema sistem.
- Tidak ada dual source of truth: mobile hanya memakai `DevicePreferencesRepository`; `AppState.settings.themePreference` tidak dibaca/ditulis oleh mobile dan tetap dipakai web.
- **Batasan penyimpanan:** adapter memory hanya bertahan selama proses Expo Go hidup.
Preferensi tema **hilang setelah process restart / aplikasi ditutup**; persistence lintas restart tetap Phase 7A.

## 5.
Hasil automated test

### 5.1 Host (source final M2-A)

| Pemeriksaan | Hasil |
| --- | --- |
| Web unit tests `npm test` | **69/69 PASS**, exit 0 |
| Architecture boundary | **147 file** (50 `src` + 97 `mobile/src`), 0 siklus, PASS |
| SVG security guard | 97 file `mobile/src`, **0 pelanggaran** |
| Web TypeScript `npx tsc -b` | exit 0 |
| Web build `npm run build` | exit 0 (780 ms); `index-BmuYnc2U.js` 374,74 kB; `index-IlUqqkJj.css` 29,18 kB; `index.esm-DCm4AfMQ.js` 88,68 kB; `index.esm-IPIx4-7L.js` 29,73 kB; `index.esm-QRxiprgp.js` 0,14 kB |
| Firebase Auth Emulator | **15/15 PASS**, exit 0 |
| Mobile TypeScript `npx tsc --noEmit` | exit 0 |
| Native tests (12 file) | **138/138 PASS** (devicePreferences 6, finance 14, integrity 10, m4b 19, m4c 24, m4c-chart 10, profile 5, reminders 10, schedule 11, subjects 9, svg-security-guard 4, tasks 16) |
| ADB device lock tests | **7/7 PASS** (normal, second runner ditolak, device berbeda, release normal, release exception, stale lock, active lock preservation) |
| Expo Doctor | **20/20 checks passed** |
| `npx expo install --check` | Dependencies are up to date |
| Chart component rendering check `npm run test:charts` | **PASS**, exit 0 |
| Node smoke harness | **14/14 PASS, 0 FAIL**, exit 0 |
| Android export `npx expo export --platform android` | exit 0; `entry-d0b71e94861c88cbb994320c2c653a82.hbc` (3.154.949 bytes); logo-full & logo-mark tetap ada di `dist/assets` |
| Web `npm audit` | **0 vulnerabilities** |
| Mobile `npm audit` | **7 vulnerabilities (5 moderate, 2 high)** transitive; Opsi C temporary risk acceptance dipertahankan; tidak ada `npm audit fix --force` |

Source fingerprint pada HEAD `a588571`:
- `git rev-parse HEAD:src` = `8122ec73c2d2cca23e43d5880dd35969c826a82f`
- `git rev-parse HEAD:mobile/src` = `3ce31074744aff59cd555112c6c948a0fee7a397`
- Logo: `logo/ManxTask.png` dan `mobile/assets/branding/logo-full.png` SHA-256 `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae`; `logo-mark.png` SHA-256 `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3` (tidak berubah).

### 5.2 MuMuPlayer E2E

Perintah:
```bash
EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=setup --serial=127.0.0.1:16384
EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=responsive --serial=127.0.0.1:16384
EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384
```

Ringkasan run final bersih (gitHead `a588571`, dirty=false):
- `m2a-profile --part=setup`: **23 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
  Report: `.scratch/adb-qa/reports/m2a-setup-2026-12-27T08-08-48-262Z.json`
- `m2a-profile --part=responsive`: **15 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
  Report: `.scratch/adb-qa/reports/m2a-responsive-2026-12-27T08-17-05-667Z.json`
- `regression` (existing flow, re-verifikasi setelah perubahan settings/profile): **13 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
  Report: `.scratch/adb-qa/reports/regression-2026-12-27T08-33-23-884Z.json`
- **Total M2-A E2E: 38 PASS (23 + 15), 0 FAIL, 0 NOT VERIFIED, 0 runtime error**; plus regression 13 PASS.

Checklist QA M2-A (semua tercakup di `m2a-profile.mjs`):
- New account profile setup: `PROFILE-10`, `PROFILE-11a/b/c` (register tanpa nama -> `/profileSetup`; validasi nama kosong; save failure + retry; masuk Beranda dengan nama baru).
- Existing complete profile: `PROFILE-02` (akun development langsung Beranda tanpa onboarding).
- Invalid profile input: `PROFILE-05`, `PROFILE-11a` (`Nama panggilan perlu diisi`).
- Save failure: `PROFILE-06`, `PROFILE-06b` (error, draft tetap), `PROFILE-11b`.
- Retry tanpa duplicate write: `PROFILE-07`, `PROFILE-11c`, unit `mobile/tests/profile.test.ts` (retry -> 1 user row, 1 save).
- Profile edit: `PROFILE-03`, `PROFILE-03b`, `PROFILE-04`, `PROFILE-08`, `PROFILE-08b`.
- Student type terminology: `PROFILE-08`, `PROFILE-08b` (`Mata pelajaran`, `Belum ada mata pelajaran`, tidak ada `Mata kuliah`).
- Protected route: `PROFILE-01` (deep link `/profileSetup` tanpa sesi -> login).
- Logout/login theme consistency: `PROFILE-09a/b/c/d` (Terang/Gelap, tidak reset saat navigasi, logout, login ulang).
- Account switching: `PROFILE-12a`, `PROFILE-12b` (tema device tetap, profil dan data tidak bocor antar akun).
- System/light/dark: `PROFILE-09a/b`, `PROFILE-13`; probe sistem tambahan (lihat 5.3).
- Font scaling 100%, 130%, 160%, 200%: `PROFILE-R-100/130/160/200` + settings + overflow checks.
- Lebar 360 dp (default density 320) dan 450 dp (density 256): `PROFILE-R-450`, `ENV-RESTORE-M2A`.
- Environment restoration: `ENV-RESTORE-M2A` -> `font_scale 1.0, density 320 (override null)`.

### 5.3 Probe perubahan tema sistem

Dijalankan manual pada MuMuPlayer saat preferensi `system`:
- Awal: `Night mode: yes` -> `Tema aktif: dark (preferensi: system)`
- `adb shell cmd uimode night no` -> `Night mode: no` -> `Tema aktif: light (preferensi: system)`
- `adb shell cmd uimode night yes` -> `Night mode: yes` -> `Tema aktif: dark (preferensi: system)`
- Restore: `Night mode: yes`

Ini menunjukkan `useColorScheme()` dan `resolveTheme` mengikuti perubahan tema sistem.

## 6.
Bukti screenshot & visual verification

Screenshot PNG asli (gitignored) di `.scratch/adb-qa/runs/emulator/<runId>/screenshots/`:
- Run setup `2026-12-27T08-08-48-262Z`: `m2a-beranda-dev.png`, `m2a-profile-save-failure.png`, `m2a-beranda-setelah-edit.png`, `m2a-login-light-after-logout.png`, `m2a-profile-new-account.png`
- Run responsive `2026-12-27T08-17-05-667Z`: `m2a-profile-font-100.png`, `m2a-profile-font-130.png`, `m2a-profile-font-160.png`, `m2a-profile-font-200.png`, `m2a-profile-450dp.png`
- Probe: `.scratch/mumu-probe/system-theme-light.png`, `system-theme-dark.png`, `native-smoke.png`

Hasil inspeksi visual (Hermes vision, terpisah dari automated assertion):
- `m2a-profile-new-account.png`: form Profil awal dengan Nama panggilan kosong, Mahasiswa terpilih, Siswa tidak terpilih, tombol Simpan profil, tanpa overflow horizontal.
- `m2a-profile-save-failure.png`: panel error `Belum tersimpan` + pesan penyimpanan gagal terlihat; draft terverifikasi lewat `PROFILE-06b` (`profile-name="Pengguna Development Edit"`).
- `m2a-beranda-setelah-edit.png`: sapaan menampilkan `Pengguna Development Edit`, tanpa overflow.
- `m2a-login-light-after-logout.png`: layar login light mode setelah logout, logo resmi tampil, tanpa overflow.
- `m2a-beranda-dev.png`: akun development langsung melihat Beranda `Pengguna Development` tanpa onboarding.
- `m2a-profile-font-200.png`: teks terbaca, tanpa overflow horizontal, form dapat di-scroll (sebagian field di bawah fold seperti diharapkan pada font 200%).
- `m2a-profile-450dp.png`: form lengkap dan proporsional pada 450 dp, tanpa overflow.

## 7.
Security status

- Tidak ada dependency baru atau perubahan lockfile; tidak ada `npm audit fix --force`; tidak ada downgrade Expo/react-native-svg.
- Temporary risk acceptance Opsi C (`react-native-svg@15.16.0`) dipertahankan; bukan security clearance untuk production.
- Production fail-closed guard `__DEV__ ? NativeStoreProvider : ProductionGuard` tidak diubah; `ThemeProvider` tetap tersedia di luar guard.
- Tidak ada credential yang ditulis ke log; testing memakai akun development sintetis (`dev@manxtask.local`, `profil.e2e@manxtask.test`) dan data scratch gitignored.
- Profil dan preferensi tema hanya tersimpan di memori development; tidak ada klaim pengiriman ke Firebase production.

## 8.
Known limitations / yang belum tersedia

- Preferensi tema tidak bertahan setelah process restart sampai Phase 7A (memory adapter).
- Profil hanya nama panggilan dan tipe siswa/mahasiswa; belum ada foto/email change; perubahan belum tersinkron ke cloud (Phase 7A/7B).
- S-25 reminder management (Phase 7C), S-26 sync status (Phase 7B), dan storage corrupt/pending UI (M2-C, menunggu approval) belum dikerjakan.
- Visual keyboard avoidance tetap NOT VERIFIED karena MuMuPlayer IME height 0 (physical validation pending).
- Beberapa catatan layout global pada font 2.0 (mis. sapaan Beranda ter-wrap per kata) masih ada dan di luar scope M2-A.

## 9.
Git commits dan final HEAD

- `104746e` - `feat(mobile): add profile setup screen and device-scoped theme preference`
- `a588571` - `test(mobile): add M2-A profile and theme E2E flow`
- Commit dokumentasi M2-A ditambahkan setelah laporan ini (`docs: record Phase 6B M2-A profile setup and device theme verification`).

Final HEAD dapat dilihat dari `git log -1 --oneline` setelah commit dokumentasi.

Working tree harus bersih dan `git diff --check` exit 0.

## 10.
Rekomendasi

**M2-A: GO.**
Profile setup S-23, routing, existing development account compatibility, device-scoped theme preference, unit tests (138/138), targeted MuMuPlayer E2E (38 PASS, 0 FAIL, 0 runtime error), dan regression (13 PASS) lulus.
Lanjutkan ke review M2-B (Task Subject Filter) hanya setelah approval.

## 11.
Phase 6B M2-B - Task Subject Filter (27 Desember 2026)

### 11.1 Status, baseline, dan preflight

- Baseline / approved HEAD: `ebe4e477117033bc4959b5fddf8f964c0e9b97e7` (commit dokumentasi M2-A), branch `phase-6b/native-feature-integration`, tag `phase-6a-complete` `338cbe09d1e99d3814dd48db2fd283b1634bd08b`.
- Preflight: branch dan HEAD sesuai baseline, `git merge-base --is-ancestor` baseline HEAD exit 0, `git diff --check` exit 0, Metro `packager-status:running` (`exp://10.0.2.2:8081` untuk MuMu), ADB `127.0.0.1:16384` status `device`, tidak ada lock perangkat maupun automation process lain, dependency tidak berubah (`expo ~58.1.5`, `react-native 0.88.2`, `react-native-svg 15.16.0`).
- Working tree saat preflight sudah berisi perubahan M2-B yang belum di-commit dari sesi sebelumnya (implementasi, test, flow E2E); seluruhnya direview, diperbaiki, dan diselesaikan pada sesi ini.
- Primary QA device: MuMuPlayer `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7).
- Status implementasi: **SELESAI** - D-03 Task Subject Filter terpasang di daftar Tugas native, filter status lama (`Semua/Aktif/Selesai`) dipertahankan, dan keduanya dapat digunakan bersamaan.
- Source commit untuk evidence final: `33fd03293da360807ffb91e30993dd5602255d5b` (implementation `dc85037`, unit tests `fcec8de`, E2E flow + input policy `33fd032`).

### 11.2 Audit follow-up M2-A (read-only)

#### 11.2.1 Profile completeness

Fakta source yang diperiksa:
- `mobile/src/features/profile/profileState.ts:35-38`: `profileNeedsSetup(user)` hanya mengembalikan `user.displayName.trim().length === 0`.
- `mobile/src/app/auth/register.tsx:38`: form registrasi mengirim `name.trim() || undefined` ke `auth.signUp`; field nama bersifat opsional.
- `mobile/src/store/NativeStoreProvider.tsx:70-84` (`makeAccount`): `displayName` diambil dari `auth.displayName` (trim) atau string kosong; `studentType` selalu `'mahasiswa'`.
- `mobile/src/app/profileSetup.tsx:37`: nilai awal pilihan tipe profil adalah `user?.studentType ?? 'mahasiswa'`.
- `src/core/migrate.ts:96`: data lama dinormalkan, `studentType` hanya `'siswa'` atau `'mahasiswa'` (selain itu `'mahasiswa'`).
- `src/store/store.tsx:64`: default web juga `studentType: 'mahasiswa'`; layar web `ProfileSetupScreen` (`src/screens/ProfileScreens.tsx:343-400`) dibuka dari Profil, bukan gate wajib.
- PRD `PRD_Aplikasi_Pelajar_MVP_v0.1.md` baris 68: "pilihan profil siswa/mahasiswa hanya mengubah istilah tampilan, bukan hak akses atau cakupan fitur"; PRD `ACA-05` (baris 151) mengulang hal yang sama; model `User` (baris 379) memuat `studentType`.

Kesimpulan:
1. Akun baru yang mengisi nama saat registrasi **ya**, melewati pemilihan `studentType` dan memakai default `mahasiswa`; tetap dapat diubah kapan saja lewat `/settings` -> `Edit profil`.
2. Default `mahasiswa` **sesuai** default web dan normalisasi migrasi domain; PRD tidak menetapkan default lain.
3. Pemilihan `studentType` **bukan** onboarding requirement wajib menurut PRD; ia preferensi terminologi. Keputusan M2-A yang disetujui memang menjadikan nama panggilan satu-satunya gate (`PHASE6B_M2_REPORT.md` bagian 4.2).
4. Akun legacy/development **tetap kompatibel**: `dev@manxtask.local` memiliki `displayName: 'Pengguna Development'` dan `studentType: 'mahasiswa'`, sehingga tidak dipaksa onboarding berulang.

Tidak ditemukan requirement gap.
Tidak ada `onboardingCompleted` atau schema field baru yang ditambahkan.
Rekomendasi: tidak ada fix wajib.
Bila pemilik produk ingin semua akun baru melewati pemilihan tipe profil, itu harus menjadi keputusan produk terpisah dan tidak diimplementasikan tanpa architectural approval.

#### 11.2.2 ADB input retry

- Masalah yang diaudit: retry input injection yang ditambahkan pada M2-A (`mobile/e2e/adb/device.mjs`) mengulang **semua** command `input` pada `ETIMEDOUT`.
Command non-idempoten seperti `input tap` dan `input keyevent` beresiko double tap, double submit, atau navigasi ganda, dan dapat membuat hasil test tidak valid.
- Perbaikan yang sekarang ada di `mobile/e2e/adb/inputPolicy.mjs`:
  - `INPUT_RETRY_MAX_ATTEMPTS = 3` (retry otomatis hingga 2 kali).
- `shouldRetryInput({ command, error, attempt, maxAttempts })` hanya `true` bila `attempt < maxAttempts`, `error.code === 'ETIMEDOUT'`, dan `isRetryableInputCommand(command)` yaitu `/^input\s+swipe(?:\s|$)/`.
- `runInput` (`mobile/e2e/adb/device.mjs:187-198`) memakai policy tersebut, memberi jeda 1 detik (`syncSleep(1000)`) sebelum retry, dan hanya swipe yang dapat diulang.
- `tapXY` dan `keyevent` tidak pernah di-retry otomatis.
`typeText` dan `clearText` (`mobile/e2e/adb/actions.mjs:250-257`) memakai `device.shell` langsung, tidak lewat `runInput`.
- Risiko yang diperiksa: double tap (tidak, tap tanpa retry), duplicate text input (tidak, `input text` di luar `runInput`), duplicate form submission (tidak, tap submit tanpa retry), unexpected navigation (tidak, keyevent tanpa retry), false test result (tidak, kegagalan tap/keyevent menghentikan test, bukan dilaporkan PASS; swipe yang di-retry hanya scroll yang toleran).
- Targeted test: `mobile/e2e/tests/inputPolicy.test.mjs` **7/7 PASS** (swipe attempt pertama di-retry; attempt sebelum terakhir di-retry; attempt terakhir tidak; tap tidak; keyevent tidak; error non-ETIMEDOUT tidak; hanya command swipe yang dikenali).
- Catatan lingkungan: selama sesi MuMuPlayer beberapa kali mengalami `InputManager: Input event injection ... timed out` dengan `DispatchFrozen: true` dan Expo Go black screen; pemulihan dilakukan dengan restart guest lewat `MuMuManager.exe control --vmindex 0 shutdown` lalu `launch`.
Run yang gagal karena kondisi emulator ini tidak dihitung sebagai evidence.
- Kesimpulan: kebijakan retry non-idempoten sudah aman; tidak diperlukan state verification tambahan sebelum retry.

### 11.3 Arsitektur filter

- **Kunci filter:** stable `subjectId` (bukan nama pelajaran).
`Subject.id` adalah ID entity yang tidak berubah saat rename.
- **Representasi type-safe** (`mobile/src/features/tasks/taskState.ts:21-27`):

  ```ts
  export type TaskSubjectFilter =
    | { kind: 'all' }
    | { kind: 'none' }
    | { kind: 'subject'; subjectId: string };
  ```

  `TASK_SUBJECT_FILTER_ALL = { kind: 'all' }`, `TASK_SUBJECT_FILTER_NONE = { kind: 'none' }`.
Tidak ada sentinel string (mis.
`'semua'`, `''`, `'__none__'`) yang dapat bertabrakan dengan entity ID.
- **Pure selectors:**
  - `matchesTaskSubjectFilter(task, filter)` (`taskState.ts:90`) - all / none (`!task.subjectId`) / exact `subjectId`.
- `taskSubjectFilterOptions(state, noun)` (`taskState.ts:104`) - membangun `TaskSubjectFilterOption { key, filter, label, archived, taskCount }` dengan urutan: Semua, Tanpa, pelajaran aktif terurut nama, pelajaran arsip yang masih direferensikan tugas aktif terurut nama.
Jumlah tugas dihitung dari `activeTasks(state)` (non-deleted, semua status).
- `isTaskSubjectFilterAvailable(filter, options)` (`taskState.ts:157`) - apakah filter subject masih ada di opsi (aktif atau arsip yang direferensikan).
- `findTaskSubjectFilterOption(filter, options)` (`taskState.ts:168`) - opsi yang cocok untuk label/indikator dan penanda arsip.
- `resolveTaskSubjectFilter(filter, options)` (`taskState.ts:190`) - mengembalikan `{ filter, reset }`; filter yang tidak tersedia lagi direset ke Semua (`reset: true`).
- `groupTasksForList(state, filter, subjectFilter = TASK_SUBJECT_FILTER_ALL)` (`taskState.ts:210`) - pipeline: `activeTasks` -> `sortTasks` -> filter status (`semua`/`belum`/`selesai`) -> filter subject -> grouping Terlambat/Mendatang/Selesai.
Hasil `{ sections, totalMatched, hasAnyTasks, emptyReason: 'none' | 'no-tasks' | 'no-match' }`.
- **Reuse selector/komponen existing:** `activeTasks`, `activeSubjects`, `sortTasks` (`src/core/study.ts:4-19`), `isOverdue` (`src/core/format.ts`), `alive` (`src/core/finance.ts:16`), `subjectName` (`src/core/finance.ts`), `scopeState`/`activeUser` di `NativeStoreProvider`, `subjectTerms` (`mobile/src/features/subjects/subjectState.ts:32`), serta komponen `BottomSheet`, `ChoiceChip`, `SubjectOptionRow`, `IconButton`, `EmptyState`, `AppButton`, `AppText`, `StatusTag`.
Tidak ada duplikasi filtering/sorting/grouping/ownership antar screen.
- **Tanpa efek samping:** filter hanya state tampilan (`useState` di `TasksScreen`); tidak ada command/commit, tidak ada perubahan `AppState`, tidak ada operasi `syncQueue`, tidak ada penyimpanan ke database/cloud.
- **No schema change:** tipe `Task`, `Subject`, `AppState` tidak diubah.

### 11.4 UI dan interaksi

- **Daftar Tugas (`mobile/src/app/(tabs)/tasks.tsx`):**
  - Filter status memakai `ChoiceChip` existing: `Semua`, `Aktif` (accessibility label `Aktif, belum selesai`), `Selesai`; baris chip memakai `flexWrap` agar ketiga chip tetap terlihat pada font 160%/200%.
- Tombol filter pelajaran (`testID="task-subject-filter-button"`, minHeight 48) menampilkan `Filter <pelajaran>` saat tidak aktif, `Tanpa <pelajaran>`, atau `<Mata kuliah>: <nama>` saat aktif.
Tombol hapus (`testID="task-subject-filter-clear"`, `IconButton` 48x48) hanya muncul saat filter pelajaran aktif.
- Indikator `Filter aktif` (`StatusTag`) + deskripsi filter (`mata kuliah <nama>`, `mata kuliah <nama> (arsip)`, atau `tanpa <pelajaran>`) saat daftar berisi hasil.
Saat empty state, baris indikator disembunyikan karena pesan empty state sudah menyebut filter aktif.
- Empty state dibungkus `ScrollView` sehingga aksi tetap dapat dijangkau pada layar sempit dan font besar.
- **Bottom sheet "Filter tugas"** memakai `BottomSheet` existing (dengan prop opsional `footer` agar tombol aksi tetap di bawah daftar yang dapat di-scroll):
  - `Semua <pelajaran>`, `Tanpa <pelajaran>`, seluruh pelajaran aktif milik akun saat ini (dengan jumlah tugas), dan pelajaran arsip yang masih direferensikan tugas historis (tag `Arsip`).
- Pelajaran milik akun lain tidak pernah ditampilkan karena state yang masuk layar sudah `scopeState(raw, uid)`.
- `Reset filter` (hanya mengubah draft menjadi Semua pelajaran) dan `Terapkan filter` di footer tetap.
- Teks bantuan: "Menutup sheet tanpa Terapkan tidak mengubah filter aktif." (disembunyikan pada font > 150% agar daftar lebih lega).
- Pada `fontScale > 1.5`, tombol footer disusun vertikal agar label tidak terpotong di tengah kata.
- **Draft vs applied:** membuka sheet menyalin applied filter ke draft; memilih opsi hanya mengubah draft; `Terapkan filter` menyalin draft ke applied dan menutup sheet; menutup sheet (ikon `Tutup`, scrim, atau tombol Back Android melalui `Modal.onRequestClose`) tidak mengubah applied filter; `Reset filter` di sheet hanya mengubah draft; `Hapus filter` di layar menghapus filter pelajaran tanpa mengubah filter status; `Atur ulang filter` di empty state mengembalikan status dan pelajaran ke Semua (satu-satunya aksi reset seluruh filter).
- **Istilah:** `subjectTerms(user?.studentType)` - mahasiswa memakai "mata kuliah", siswa memakai "mata pelajaran"; semua label UI memakai istilah tersebut.
- **Isolasi akun:** state filter (status, applied, draft, sheet) direset lewat `useEffect([uid])`; layar unmount saat logout karena auth guard; test E2E membuktikan filter akun A tidak terbawa ke akun B dan sebaliknya.
- **Accessibility:** target sentuh minimal 48 dp (chip, tombol filter, tombol hapus 48x48, baris opsi minHeight 52), accessible label dan state (`accessibilityState.selected` pada chip, `checked` pada radio baris opsi, `expanded` pada tombol filter, `radiogroup` pada daftar opsi), selected state dikenali dari ikon centang/radio (bukan warna saja), label `Filter aktif`/nama pelajaran, safe area lewat `ScreenContainer` dan `BottomSheet` (`insets.bottom`).
Font scaling tidak dinonaktifkan.

### 11.5 Penanganan pelajaran arsip dan data dinamis

| Peristiwa | Perilaku |
| --- | --- |
| Subject diubah namanya | Opsi dan label indikator memakai nama terbaru; applied filter tetap ID yang sama sehingga tidak hilang (unit #9, E2E FILTER-09). |
| Subject diarsipkan | Bila masih direferensikan tugas historis, tetap muncul sebagai opsi dengan tag `Arsip`, urut setelah pelajaran aktif; tetap dapat memfilter tugas historis (unit #8, E2E FILTER-08/08b). Arsip tidak muncul untuk pembuatan tugas baru (`taskSubjectOptions` existing, unit `tasks.test.ts` baris 293). |
| Subject dipulihkan | Kembali menjadi opsi aktif; filter ID tetap cocok (unit #23). |
| Subject dihapus sesuai domain policy | Tugas historis tidak dihapus; opsi hilang dan filter pelajaran basi direset ke Semua dengan snackbar "Filter <pelajaran> direset karena pilihan sudah tidak tersedia" (unit #24, `resolveTaskSubjectFilter`).
Domain deletion policy tidak diubah. |
| Task dipindahkan ke subject lain | Tugas berpindah mengikuti filter ID; filter lama dapat menjadi empty state (unit #10, E2E FILTER-10a/b/c). |
| Task tidak lagi memiliki subject | Tugas muncul di filter `Tanpa <pelajaran>` (unit #3, #27). |
| Task diselesaikan / dibuka kembali | Tugas keluar/masuk filter status + subject secara konsisten (unit #11, E2E FILTER-11a/b). |
| Task dihapus | Tugas hilang dari hasil dan hitungan; bila itu satu-satunya tugas pelajaran arsip, opsi arsip hilang dan filter direset (unit #28). |
| Filter menunjuk subject historis yang tidak lagi memiliki tugas | Opsi arsip hanya ada bila masih ada tugas aktif yang merujuknya; bila tidak ada, `resolveTaskSubjectFilter` mereset ke Semua dan pengguna diberi tahu lewat snackbar.
Bila pelajaran arsip masih punya tugas tetapi kombinasi status filter membuat hasil kosong, empty state menampilkan `(arsip)` pada deskripsi filter. |
| Akun berubah / logout | Filter direset; akun lain tidak melihat data atau filter akun sebelumnya (unit #14/#15, E2E FILTER-14a..e). |

Empty state dibedakan:
1. `Belum ada tugas` (pengguna belum punya tugas) + aksi `Tambah tugas`.
2. `Tidak ada tugas yang sesuai` + deskripsi filter aktif + aksi `Ubah filter` dan `Atur ulang filter` (bukan CTA tambah tugas).
3. `Belum ada <pelajaran> aktif.` di dalam sheet filter + petunjuk tambah lewat Profil dan pengaturan.
4. Pelajaran arsip yang masih direferensikan ditandai `(arsip)` pada indikator/deskripsi empty state bila tidak ada hasil.
5. Pelajaran historis tanpa tugas lagi direset otomatis dengan snackbar.

### 11.6 Isolasi kepemilikan

- `NativeStoreProvider` memproyeksikan `state = scopeState(raw, uid)` dan `user = activeUser(raw, uid)`; layar Tugas tidak pernah membaca raw state.
- `taskSubjectFilterOptions` hanya membaca `state.subjects` dan `state.tasks` yang sudah ter-scope; unit #14 dan #15 memverifikasi opsi dan hasil filter tidak pernah memuat data akun lain.
- Tidak ada perubahan pada `scopeState`, `CommitQueue`, session generation, atau production fail-closed guard.

### 11.7 Hasil unit & integration test (host)

Semua dijalankan pada source commit `33fd032` (working tree bersih):

| Pemeriksaan | Perintah | Hasil |
| --- | --- | --- |
| Web unit tests | `npm test` | **69/69 PASS**, exit 0; boundary **148 file** (50 `src` + 98 `mobile/src`), 0 siklus; SVG guard 98 file `mobile/src`, **0 pelanggaran** |
| Web TypeScript | `npx tsc -b` | exit 0 |
| Web production build | `npm run build` | exit 0 (701 ms); `dist/assets/index-BmuYnc2U.js` 374,74 kB, `index-IlUqqkJj.css` 29,18 kB, `index.esm-DCm4AfMQ.js` 88,68 kB, `index.esm-IPIx4-7L.js` 29,73 kB, `index.esm-QRxiprgp.js` 0,14 kB (identik dengan M2-A; web source tidak berubah) |
| Mobile TypeScript | `cd mobile && npx tsc --noEmit` | exit 0 |
| Native unit tests (13 file) | bundling `mobile/tests/*.test.ts` + `node --test` | **166/166 PASS** (devicePreferences 6, finance 14, integrity 10, m4b 19, m4c 24, m4c-chart 10, profile 5, reminders 10, schedule 11, subjects 9, svg-security-guard 4, taskFilter 28, tasks 16) |
| ADB input policy tests | `node --test mobile/e2e/tests/inputPolicy.test.mjs` | **7/7 PASS** |
| ADB device lock tests | `node --test mobile/e2e/tests/deviceLock.test.mjs` | **7/7 PASS** |
| Android export | `cd mobile && npx expo export --platform android` | exit 0; `_expo/static/js/android/entry-ac62b57c6c92b453cec185723641530e.hbc` (3.170.837 bytes); aset `logo-full` (589a6acd...) dan `logo-mark` (cc7dcd5a...) tetap ada dan hash-nya sama di `dist/assets` |

Cakupan 18 kategori test yang diminta (semua ada di `mobile/tests/taskFilter.test.ts`):
1.
Semua subject (#1), 2.
Specific subject ID (#2), 3.
Tanpa subject (#3), 4.
Status aktif + subject (#4), 5.
Status selesai + subject (#5), 6.
Overdue grouping (#6), 7.
Existing sort order (#7), 8.
Archived subject (#8), 9.
Subject rename dengan ID tetap (#9), 10.
Task berpindah subject (#10), 11.
Task completion dan reopen (#11), 12.
Empty result (#12), 13.
Invalid/stale subject selection (#13, #21), 14.
Cross-owner subject isolation (#14), 15.
Cross-owner task isolation (#15), 16.
Filter tidak mengubah AppState (#16), 17.
Filter tidak membuat pending operation (#17), 18.
Reset behavior (#18), ditambah terminology (#19), fixture (#20), restore arsip (#23), soft delete subject (#24), arsip tanpa tugas (#25), hitungan/urutan (#26), task kehilangan subject (#27), task dihapus (#28).

### 11.8 MuMuPlayer E2E (targeted M2-B)

Perintah:
```bash
EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=main --serial=127.0.0.1:16384
EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=responsive --serial=127.0.0.1:16384
```

Hasil final (working tree bersih, `gitHead 33fd03293da360807ffb91e30993dd5602255d5b`, `dirty=false`):
- `--part=main`: **30 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
Run ID `2026-12-27T13-12-49-568Z`, mulai `2026-12-27T13:12:47.391Z`, selesai `2026-12-27T13:32:53.593Z`.
Report: `.scratch/adb-qa/reports/m2b-main-2026-12-27T13-12-49-568Z.json`.
Check: `FILTER-01`, `FILTER-01b`, `FILTER-02`, `FILTER-02b`, `FILTER-03`, `FILTER-03b`, `FILTER-03c`, `FILTER-04`, `FILTER-04b`, `FILTER-05a`, `FILTER-05b`, `FILTER-06`, `FILTER-07`, `FILTER-08`, `FILTER-08b`, `FILTER-09`, `FILTER-10a`, `FILTER-10b`, `FILTER-10c`, `FILTER-11a`, `FILTER-11b`, `FILTER-12`, `FILTER-13a`, `FILTER-13b`, `FILTER-14a`, `FILTER-14b`, `FILTER-14c`, `FILTER-14d`, `FILTER-14e`, `RT-01-RUNTIME`.
- `--part=responsive`: **11 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
Run ID `2026-12-27T13-35-15-795Z`, mulai `2026-12-27T13:35:13.757Z`, selesai `2026-12-27T13:46:49.296Z`.
Report: `.scratch/adb-qa/reports/m2b-responsive-2026-12-27T13-35-15-795Z.json`.
Check: `FILTER-R-100-BUTTON`, `FILTER-R-100`, `FILTER-R-130-BUTTON`, `FILTER-R-130`, `FILTER-R-160-BUTTON`, `FILTER-R-160`, `FILTER-R-200-BUTTON`, `FILTER-R-200`, `FILTER-R-450`, `ENV-RESTORE-M2B`, `RT-01-RUNTIME` (`font_scale 1.0`, `density 320`, override `null`).
- **Total M2-B E2E: 41 PASS (30 + 11), 0 FAIL, 0 NOT VERIFIED, 0 runtime error.**

Cakupan checklist E2E yang diminta:
- Open filter sheet (FILTER-02/02b), draft selection (FILTER-03), cancel tanpa apply (FILTER-03b), reset draft di sheet (FILTER-03c), apply subject filter (FILTER-04/04b), combine status + subject (FILTER-05a/b), reset subject filter + status tetap (FILTER-06), clear active filter indicator (FILTER-03b/06, deskripsi tombol kembali `Filter mata kuliah`), filter tanpa subject (FILTER-07), archived subject filter (FILTER-08/08b), subject rename (FILTER-09), task edit pindah subject (FILTER-10a/b/c), task completion (FILTER-11a/b), empty result + aksi filter (FILTER-10b), logout/account switching (FILTER-14a..e), light/dark mode (FILTER-13a/b), Android back (FILTER-12), responsive layout 360 dp/450 dp dan font 100/130/160/200% (FILTER-R-*), long subject list (20 aktif + 1 arsip, FILTER-02), environment restoration (ENV-RESTORE-M2B).
- Fixture sintetis: 20 mata kuliah aktif (termasuk `Fisika Kuantum dan Mekanika Statistik Lanjut`), 1 arsip (`Sejarah Indonesia`) dengan tugas historis, tugas tanpa pelajaran, aktif, selesai, terlambat, dan akun kedua (`filter.e2e@manxtask.test`) untuk uji isolasi.
Fixture dimuat lewat tombol development-only `Muat fixture tugas M2B (dev)` (`testID="load-task-fixture-button"`, hanya saat `isDevelopmentMemory`) dan tidak masuk production runtime.
Akun pribadi tidak digunakan; data pengguna tidak dihapus.
- Catatan kegagalan run antara (tidak dihitung): sebelum reboot/restart MuMuPlayer, beberapa run gagal karena `spawnSync adb ETIMEDOUT` / `Input event injection ... timed out` (`DispatchFrozen: true`), bukan karena assertion aplikasi; run `m2b-main-2026-12-27T12-40-19-869Z` (8 PASS) gagal saat membuka sheet (tap tidak diproses saat emulator mulai macet); run `m2b-responsive-2026-12-27T12-45-19-956Z` (9 PASS) gagal saat ganti ke 450 dp karena emulator macet.
Setelah restart guest lewat `MuMuManager.exe`, kedua run final di atas lulus bersih.
- Run E2E sukses sebelumnya pada working tree dirty (diffSha256 `8945e97d...`): `m2b-main-2026-12-27T11-52-21-798Z.json` 30 PASS dan `m2b-responsive-2026-12-27T12-25-02-715Z.json` 11 PASS; keduanya dipertahankan sebagai historical evidence dan tidak menggantikan run clean di atas.

### 11.9 Bukti visual

Screenshot PNG asli (gitignored) di `.scratch/adb-qa/runs/emulator/2026-12-27T13-12-49-568Z/screenshots/` (main) dan `.scratch/adb-qa/runs/emulator/2026-12-27T13-35-15-795Z/screenshots/` (responsive).
Hasil inspeksi vision (terpisah dari automated assertion):
- `m2b-tasks-initial.png`: layar Tugas dark mode; chip status satu baris, tombol `Filter mata kuliah`; tidak ada overflow horizontal.
- `m2b-sheet-top.png`: sheet `Filter tugas`; opsi Semua/Tanpa/pelajaran aktif; footer `Reset filter`/`Terapkan filter` terlihat; daftar dapat di-scroll.
- `m2b-subject-mat.png`: filter `Mata kuliah: Matematika Dasar` aktif; tombol hapus `×`; indikator `Filter aktif`; daftar hanya tugas pelajaran tersebut.
- `m2b-empty-filter.png`: empty state filter menampilkan `Tidak ada tugas yang sesuai`, deskripsi filter, dan kedua aksi `Ubah filter` + `Atur ulang filter` sepenuhnya terlihat di atas bottom nav.
- `m2b-tasks-light.png`, `m2b-sheet-light.png`: light mode terbaca, selected state jelas, tidak ada overflow.
- `m2b-account-b-empty.png`: akun B menampilkan `Belum ada mata kuliah aktif` dan tidak menampilkan pelajaran akun A.
- Responsive: `m2b-tasks-font-100/130/160/200.png`, `m2b-sheet-font-100/130/160/200.png`, `m2b-sheet-450dp.png`.
Pada font 200% chip status wrap ke dua baris dan tombol footer sheet tertumpuk dengan label terbaca.
- Catatan visual global pre-existing di luar scope M2-B: metadata tanggal tugas kadang memotong bullet `•` ke baris kedua, checkbox `TaskRow` sejajar tengah kartu, judul `TaskRow` terpotong pada font 200%, dan label tab bawah padat pada font 200% (dicatat juga di M2-A bagian 8).

### 11.10 Regression

- `regression.mjs` (existing navigation/task/schedule/finance regression): **13 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
Run ID `2026-12-27T13-47-57-748Z`, mulai `2026-12-27T13:47:55.649Z`, selesai `2026-12-27T13:51:00.191Z`.
Report: `.scratch/adb-qa/reports/regression-2026-12-27T13-47-57-748Z.json`.
Mencakup NAV-01/01b Beranda, NAV-02/02b tab Tugas (empty state `Belum ada tugas` + `Tambah tugas`), NAV-03/03b Jadwal, NAV-04/04b Keuangan, NAV-05 kembali ke Beranda, NAV-06/06b Pengaturan + branding, NAV-07 tombol Kembali, RT-01 runtime.
- `m2a-profile.mjs --part=setup` (relevant M2-A regression): **23 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
Run ID `2026-12-27T13-51-02-555Z`, mulai `2026-12-27T13:51:00.436Z`, selesai `2026-12-27T13:58:52.928Z`.
Report: `.scratch/adb-qa/reports/m2a-setup-2026-12-27T13-51-02-555Z.json`.
- Kedua run berjalan pada `gitHead 33fd03293da360807ffb91e30993dd5602255d5b`, `dirty=false`.
- Setelah seluruh run: `font_scale 1.0`, `wm density` physical 320 tanpa override, tidak ada lock perangkat yang tertinggal.
- Tidak mengulang seluruh M4C chart suite karena shared core dan web source tidak berubah; historical evidence M4C/M5 tetap di dokumen masing-masing.

### 11.11 Status keamanan

- Tidak ada dependency baru atau perubahan lockfile (`mobile/package.json` dan `package-lock.json` tidak berubah); tidak ada `npm audit fix --force`; tidak ada downgrade Expo/react-native-svg.
- Shared core `src/` tidak berubah pada M2-B (`git diff ebe4e47..33fd032 -- src` kosong); ownership isolation (`scopeState`), session generation, `CommitQueue`, dan shared domain integrity tetap.
- Production authentication fail-closed guard `__DEV__ ? NativeStoreProvider : ProductionGuard` tidak diubah; fixture development hanya tampil/berjalan saat `isDevelopmentMemory`.
- Temporary SVG risk acceptance Opsi C (`react-native-svg@15.16.0`) dipertahankan; `scripts/check-boundaries.mjs` dan SVG guard tetap lulus.
- Tidak ada credential yang ditulis ke log atau commit; akun E2E memakai akun development in-memory (`dev@manxtask.local`) dan akun sintetis (`filter.e2e@manxtask.test`).
- Screenshot, hierarchy XML, logcat, report JSON tetap di `.scratch/adb-qa/` (gitignored) dan tidak di-commit.
- Logo resmi tidak berubah: `logo/ManxTask.png` dan `mobile/assets/branding/logo-full.png` SHA-256 `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae`; `logo-mark.png` SHA-256 `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3`.

### 11.12 Batasan yang diketahui

- State filter adalah state tampilan layar (React state), tidak dipersist ke database/cloud atau disimpan lintas process restart; M2-B memang tidak meminta persistence.
Filter kembali ke Semua saat aplikasi ditutup/dibuka ulang.
- Pelajaran arsip yang tidak lagi memiliki tugas historis tidak muncul di sheet; bila filter sedang menunjuk pelajaran tersebut, filter direset ke Semua dengan snackbar.
- Pada font 200%, area daftar sheet kecil (tombol footer menumpuk, teks bantuan disembunyikan) sehingga hanya 1-2 opsi terlihat sekaligus; daftar dapat di-scroll dan semua opsi/aksi tetap terjangkau (diverifikasi FILTER-R-200).
- Daftar opsi sheet tidak menampilkan scrollbar/fade di Android; perilaku ini sama dengan BottomSheet lain.
- Pilihan pelajaran dengan 0 tugas tetap dapat dipilih dan menghasilkan empty state dengan aksi ubah/reset filter.
- Beberapa isu layout global pada font 200% (judul `TaskRow`, label tab bawah) adalah perilaku pre-existing di luar scope M2-B dan sudah dicatat pada M2-A bagian 8.
- MuMuPlayer sesekali mengalami pembekuan input dispatch (`DispatchFrozen: true`); pemulihan dengan restart guest lewat `MuMuManager.exe`. Ini kondisi lingkungan QA, bukan aplikasi.

### 11.13 Perubahan requirement traceability

- `PHASE6B_REQUIREMENT_TRACEABILITY.md`: `TSK-04` berubah dari `PARTIALLY IMPLEMENTED` menjadi `IMPLEMENTED` dengan bukti `groupTasksForList(..., subjectFilter)`, `taskSubjectFilterOptions`, `isTaskSubjectFilterAvailable`, `findTaskSubjectFilterOption`, `resolveTaskSubjectFilter`, test `mobile/tests/taskFilter.test.ts` (28) dan flow `m2b-task-filter` (`main`/`responsive`).
- Ringkasan klasifikasi: IMPLEMENTED 48 -> **49**, PARTIALLY IMPLEMENTED 15 -> **14**, total 81 tetap.
- Requirement lain tidak diubah statusnya tanpa bukti.

### 11.14 Git commits dan final HEAD

Commit M2-B (sebelum commit dokumentasi ini):
- `dc85037` - `feat(mobile): add task subject filter with archived subject support`
- `fcec8de` - `test(mobile): add task subject filter unit tests`
- `33fd032` - `test(mobile): add M2-B task filter E2E flow and restrict ADB input retry`
- Commit dokumentasi M2-B ditambahkan setelah laporan ini (`docs: record Phase 6B M2-B task subject filter verification`).

Final HEAD: lihat `git log -1 --oneline` (commit dokumentasi M2-B).
Working tree bersih, `git diff --check` exit 0.

### 11.15 Rekomendasi

**M2-B: GO.**
Implementasi D-03 Task Subject Filter sesuai scope, menggunakan stable subject ID dengan tipe `TaskSubjectFilter` (all/none/subject), pure selector yang dipakai ulang lintas layar, mempertahankan filter status, sorting, grouping, dan ownership isolation.
Unit/integration tests 166/166 (taskFilter 28/28), web 69/69, boundary 148 file 0 siklus, SVG guard 98 file 0 pelanggaran, web build exit 0, Android export exit 0.
MuMuPlayer E2E final pada commit bersih (`33fd032`, dirty=false): M2-B main **30 PASS**, responsive **11 PASS** (total **41 PASS**, 0 FAIL, 0 NOT VERIFIED, 0 runtime error), `regression.mjs` **13 PASS**, `m2a-profile --part=setup` **23 PASS**.
M2-C (Pending Operations & Storage Issues) belum dimulai dan menunggu approval.
