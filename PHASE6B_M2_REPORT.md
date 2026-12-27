# PHASE6B_M2_REPORT.md

- Proyek: `D:\ManxTask`
- Tanggal: 27 Desember 2026
- Branch: `phase-6b/native-feature-integration`
- Approved baseline M2: `626197666a284875ea94e62dc0c92ae890fd432e` (M1 GO)
- Tag `phase-6a-complete`: `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
- Primary QA device: MuMuPlayer (`127.0.0.1:16384`, MuMuPlayerGlobal-12.0-0, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7)
- Official logo: `D:\ManxTask\logo\ManxTask.png`
- Status: **Checkpoint M2-A selesai** - Profile Setup S-23 dan device-scoped Theme Preferences diimplementasikan dan diverifikasi.
**M2-B (Task Subject Filter) dan M2-C (Pending Operations & Storage Issues) belum dimulai** dan menunggu approval.
Tidak ada tag `phase-6b-complete`.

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
