# PHASE6A_M5_REPORT.md

- Proyek: `D:\ManxTask`
- Tanggal: 26-27 Desember 2026 (WIB)
- Branch: `phase-6a/native-ui-navigation`
- Baseline HEAD M5: `44af9ff391bd010d46408e680100eb299eb80e78`
- Primary QA device: **MuMuPlayer** (`127.0.0.1:16384`, MuMuPlayerGlobal-12.0-0, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7)
- Official logo: `D:\ManxTask\logo\ManxTask.png`
- Status: **M5 diimplementasikan (development authentication + branding) dan diverifikasi otomatis pada emulator MuMuPlayer**; production authentication belum tersedia, physical APK validation tetap release gate. M5 tidak dianggap production-ready.

Dokumen terkait:
- `BRAND_GUIDELINES.md` - aturan dan inventaris branding.
- `MUMUPLAYER_QA_INTEGRATION_REPORT.md` - environment emulator dan PoC ADB.
- `PHASE6A_M4C_ACCESSIBILITY_REPORT.md` - M4C.3.
- `PHYSICAL_ANDROID_AUTOMATION_REPORT.md` - physical Android historical.
- `mobile/e2e/README.md` - runner ADB dan auth flow.
- `PHASE6A_FINAL_REPORT.md` - ringkasan akhir Phase 6A.

## 1. Koreksi dokumentasi M4C.3 (sebelum M5)

Commit `ab62958 docs: reconcile M4C.3 emulator QA subtotals from JSON reports`:
- Subtotal "m4c-chart suite lain" dikoreksi dari 55 menjadi **31** (theme 6 + archive 2 + rename 3 + many-categories 2 + many-transactions 5 + long 8 + density 5).
- Rekonsiliasi total emulator M4C.3: smoke 10 + m4c fixture 24 + suite lain 31 + a11y 12 case 142 = **207 PASS**, 0 FAIL, 25 visual NOT VERIFIED.
- Rerun tidak dihitung sebagai tambahan coverage; laporan M4C.3 memakai satu report terbaru per suite/case.
- Sub-kasus edit transaksi lintas bulan tetap dicatat **NOT VERIFIED**.
- Tidak ada pengujian M4C yang diulang hanya untuk koreksi angka.

## 2. Audit logo resmi

Lihat `BRAND_GUIDELINES.md` untuk spesifikasi lengkap. Ringkasan inspeksi langsung:

| Item | Hasil aktual |
| --- | --- |
| File | `D:\ManxTask\logo\ManxTask.png` |
| Format/ukuran | PNG, 1254 x 1254 px, RGB (tanpa alpha) |
| Latar | Putih solid (`#FEFEFE`), tanpa transparansi |
| Profil warna | Tidak ada ICC profile |
| Ukuran file | 742.625 bytes |
| SHA-256 | `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae` |
| Isi | Monogram MT + orbit/swoosh + bintang 4 sudut + wordmark ManxTask (`Manx` navy, `Task` biru terang) |
| Kualitas | Vektor-like bersih, tajam; detail orbit/bintang tipis |
| Keterbacaan kecil | `logo-full` jelas mulai ~96 px lebar; `logo-mark` jelas mulai ~64 px (48 px borderline) |
| Light mode | Cocok (latar putih, logo biru gelap) |
| Dark mode | Tidak cocok langsung di atas navy; wajib brand surface putih |

Keputusan: tidak menghapus background, tidak invert warna, tidak membuat varian dark-mode baru. Logo selalu ditampilkan pada kartu brand surface putih (`colors.brandSurface = #FFFFFF`).

## 3. Asset management

Struktur aktual:
```text
D:\ManxTask\
├── logo\ManxTask.png                          # original, tidak diubah
└── mobile\assets\branding\
    ├── logo-full.png                          # salinan byte-identik original
    ├── logo-mark.png                          # crop monogram (189,316)-(1080,892), 891x576
    └── README.md
```

- `logo-full.png` SHA-256 sama dengan original (`589a6acd...`).
- `logo-mark.png` SHA-256 `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3`, 891 x 576 px, latar putih, hanya monogram (diverifikasi vision: tanpa wordmark, tidak terpotong).
- Static import Metro di `mobile/src/components/BrandLogo.tsx` (`import logoFull from '../../assets/branding/logo-full.png'`, `import logoMark from '../../assets/branding/logo-mark.png'`), deklarasi tipe di `mobile/src/types/assets.d.ts`. Tidak ada remote URL dan tidak ada absolute Windows path di source.
- Verifikasi Android export (`npx expo export --platform android`, exit 0): `mobile/dist/assets/` memuat PNG 1254x1254 (742.625 bytes) dan PNG 891x576 (291.389 bytes) -> logo tersedia offline di bundle.

## 4. BrandLogo component

File: `mobile/src/components/BrandLogo.tsx` (diekspor via `mobile/src/components/index.ts`).

- Props: `variant?: 'full' | 'mark'` (default `full`), `size?: 'sm' | 'md' | 'lg'` (default `md`), `accessibilityLabel?: string` (default `Logo ManxTask`).
- Ukuran lebar: full `sm 104`, `md 148`, `lg 184` dp; mark `sm 64`, `md 80`, `lg 96` dp.
- Tinggi dihitung dari rasio aset: full 1:1; mark `891/576` (~1.5469). `Image` memakai `resizeMode="contain"` dan `accessibilityIgnoresInvertColors`.
- Kartu brand surface: `backgroundColor: colors.brandSurface`, `borderRadius: radius.card`, `borderWidth: 1`, `borderColor: colors.borderSubtle`, `padding: spacing[2]` (8 dp).
- `testID="brand-logo"` pada wrapper, `testID="brand-logo-image"` pada `Image`.
- Token baru `brandSurface: '#FFFFFF'` ditambahkan ke `src/core/theme/tokens.ts` (light & dark), `src/index.css` (`--c-brand-surface` di `:root` dan `.dark`, `--color-brand-surface` di `@theme`). Tes token web (69/69) tetap lulus.

## 5. Audit arsitektur autentikasi

Dokumen yang diaudit: `PRD_Aplikasi_Pelajar_MVP_v0.1.md` (AUTH-01..AUTH-08), `design.md` bagian 10.1, 10.2, 10.4, `prompt_generate_ui.md` P02-P04, `NATIVE_UI_INVENTORY.md` (S-22 Login/registrasi, S-23 Profil awal, S-24 tema, S-25 pengingat, S-26 sinkronisasi, S-27 guard produksi), `PHASE6A_IMPLEMENTATION_PLAN.md`, `PHASE6A_CHECKPOINT.md`, `ARCHITECTURE.md`, `src/screens/AuthScreen.tsx` (web), `src/infrastructure/web/auth/*`, `src/core/auth/{types,memory}.ts`, `mobile/src/store/NativeStoreProvider.tsx`, `mobile/src/app/_layout.tsx`.

Temuan baseline:
- `AuthAdapter` kontrak sudah ada: `kind`, `google`, `currentUser`, `init`, `onChange`, `signIn`, `signUp`, `signOut`, `resetPassword`.
- `MemoryAuth` (`src/core/auth/memory.ts`) sudah mendukung email unik, verifikasi kata sandi, `signOut`, `resetPassword` (hanya mencatat request), dan `restoreSession`.
- `mobile/src/platform/memoryAuth.ts` sebelumnya otomatis `restoreSession(DEV_ACCOUNT.uid)` saat `__DEV__`, sehingga aplikasi langsung Beranda dan tidak ada layar login native.
- `mobile/src/app/_layout.tsx` sebelumnya hanya menunggu `ready` lalu langsung ke Stack tanpa route `/auth` dan tanpa guard.
- Production guard sudah fail closed: `__DEV__ ? NativeStoreProvider : ProductionGuard` (menampilkan "Mode pengembangan tidak tersedia").
- Web `AuthScreen` sudah memiliki mode signin/signup/reset dengan validasi email dan kata sandi minimal 6 karakter, toggle password, pesan error via `mapAuthError`, dan tombol Google disabled "belum tersedia".

Screen inventory yang ditentukan untuk M5:
- S-22 Login (`/auth/login`) - native, baru.
- S-22b Register (`/auth/register`) - native, baru.
- S-22c Lupa kata sandi (`/auth/forgot-password`) - native, baru.
- S-02 Profil dan pengaturan (`/settings`) - diperbarui: logout + konfirmasi, info storage/sync, kartu branding, simulasi sesi berakhir (dev).
- Session loading screen (`Menyiapkan sesi…`) - logo + LoadingState.
- Protected route guard (Stack.Protected + redirect effect).
- S-23 `/profileSetup`, S-25 `/reminders`, S-26 `/sync` - tetap belum diimplementasikan (di luar scope M5 yang dikerjakan; lihat batasan).
- S-27 production guard - tetap ada di `_layout.tsx`; web auth tidak berubah.

## 6. Perubahan source

File baru:
- `mobile/src/app/auth/login.tsx`
- `mobile/src/app/auth/register.tsx`
- `mobile/src/app/auth/forgot-password.tsx`
- `mobile/src/features/auth/authValidation.ts`
- `mobile/src/features/auth/AuthHeader.tsx`
- `mobile/src/components/BrandLogo.tsx`
- `mobile/src/types/assets.d.ts`
- `mobile/src/theme/responsive.ts` (dari M4C.3)
- `mobile/assets/branding/logo-full.png`, `logo-mark.png`, `README.md`

File diubah:
- `mobile/src/platform/memoryAuth.ts`: `createDevelopmentAuth()` tidak lagi memanggil `restoreSession`; aplikasi selalu mulai belum login. Komentar menjelaskan adapter hanya development.
- `mobile/src/store/NativeStoreProvider.tsx`: menambah `sessionExpired`, `dismissSessionExpired`, `signOut`, `simulateSessionExpiry`; listener `auth.onChange` mendeteksi hilangnya sesi non-logout sebagai sesi berakhir, tetap memanggil `queueRef.current?.setSession(nextUid)`; `scopeState(raw, uid)` mengosongkan tampilan saat uid null.
- `mobile/src/app/_layout.tsx`: route auth + protected routes didaftarkan dengan `Stack.Protected` (auth guard `!uid`, protected guard `Boolean(uid)`); efek redirect `router.replace('/auth/login')` / `router.replace('/')`; session loading screen dengan BrandLogo + `LoadingState "Menyiapkan sesi…"`; production guard tetap fail closed.
- `mobile/src/app/settings.tsx`: tombol `Keluar` + Alert konfirmasi; info storage & sinkronisasi akurat; kartu branding ManxTask dengan `BrandLogo mark sm`; tombol dev `Simulasikan sesi berakhir (dev)`.
- `mobile/src/navigation/AppTabBar.tsx`: label tab `numberOfLines={1}`, `adjustsFontSizeToFit`, `minimumFontScale={0.7}`, `align="center"` untuk mencegah `Beranda` terpotong pada font besar.
- `mobile/src/components/index.ts`: ekspor `BrandLogo`.
- `src/core/theme/tokens.ts`, `src/index.css`: token `brandSurface`.
- `mobile/e2e/adb/appSession.mjs` (baru): `ensureDevelopmentLogin`, `resetAppToBeranda`.
- `mobile/e2e/flows/auth.mjs` (baru): auth E2E.
- `mobile/e2e/adb/{device,evidence,actions}.mjs`, `mobile/e2e/flows/{smoke,m4c-chart,a11y-chart}.mjs`: adaptasi login, device type, metadata, timeout.

Tidak diubah: formula dan shared financial selectors, financial integrity guards, `CommitQueue` semantics, design tokens selain `brandSurface`, dependency/`package.json`/lockfile. Tidak ada Redux/Zustand/NativeWind.

## 7. Perilaku autentikasi

Development adapter (`mobile/src/platform/memoryAuth.ts` + `src/core/auth/memory.ts`):
- Akun awal: `uid dev-user-1`, email `dev@manxtask.local`, password development, displayName `Pengguna Development`. Kredensial hanya untuk mode development in-memory; tidak dicetak di screenshot/laporan.
- `init()` mengembalikan sesi saat ini (null pada cold start karena tidak ada restore otomatis).
- `signIn(email, password)`: email dibandingkan case-insensitive + trim, password dicek; salah -> error kode `auth/invalid-credential` -> UI menampilkan `Email atau kata sandi salah.`.
- `signUp(email, password, displayName?)`: menolak email duplikat (`auth/email-already-in-use` -> `Email ini sudah terdaftar. Masuk saja.`), membuat akun `mem-<n>`, langsung emit user.
- `signOut()`: emit `null`.
- `resetPassword(email)`: hanya mencatat ke `resetRequests`; **tidak mengirim email**. UI menjelaskan hal ini.
- `kind` = `'firebase'`, `google` = `'unavailable'`; tidak ada tombol Google palsu.

Validasi form (`mobile/src/features/auth/authValidation.ts`):
- Email wajib dan harus cocok pola email; error `Email perlu diisi.` / `Format email belum benar.`.
- Kata sandi wajib minimal 6 karakter; error `Kata sandi perlu diisi.` / `Kata sandi minimal 6 karakter.`.
- Register tidak meminta konfirmasi password (mengikuti PRD AUTH-02 dan design.md P03 yang hanya menetapkan Email, Kata sandi, toggle; nama bersifat opsional). Kebijakan kata sandi final merujuk OQ-04.

Route guards:
- `Stack.Protected guard={!uid} redirectTo="(tabs)"` untuk `/auth/login`, `/auth/register`, `/auth/forgot-password`.
- `Stack.Protected guard={Boolean(uid)} redirectTo="auth/login"` untuk `(tabs)`, `settings`, `taskDetail`, `classDetail`, `subjects`, `subjectForm`, `opening`, `transactions`, `transactionDetail`, `transfer`, `categories`, `categoryForm`, `budget`, `budgetForm`, `report`, `chartProbe`, `new/task`, `new/class`, `new/transaction`, `smoke`.
- `redirectTo` memakai nama route root layout yang sama (`(tabs)` dan `auth/login`), bukan href eksternal, sehingga tidak memicu peringatan deprecation expo-router (commit `b92f4c2`).
- Efek tambahan `router.replace` memastikan deep link protected saat belum login diarahkan ke login dan route auth ditinggalkan saat sudah login.
- `!ready` -> `SessionLoadingScreen` (logo + LoadingState), mencegah flicker/protected screen sebelum auth init selesai.
- `sessionExpired` di-set saat uid berubah dari non-null ke null bukan karena `signOut()` eksplisit; layar login menampilkan ErrorState `Sesi berakhir` dengan pesan `Sesi sebelumnya sudah tidak aktif. Silakan masuk kembali untuk melanjutkan.` dan tombol `Tutup`.
- Logout memanggil `signOut()` yang menandai logout eksplisit, memanggil `auth.signOut()`, membersihkan `sessionExpired`; `scopeState(raw, null)` mengosongkan state, `queue.setSession(null)` menjaga sesi CommitQueue.

## 8. Hasil automated E2E MuMuPlayer (auth)

Perintah:
```bash
node mobile/e2e/flows/auth.mjs --part=core --serial=127.0.0.1:16384
node mobile/e2e/flows/auth.mjs --part=branding --serial=127.0.0.1:16384
```

Ringkasan (run final pada source bersih, satu proses pada satu waktu):
- **auth --part=core**: `22 PASS, 0 FAIL, 0 NOT VERIFIED`, 0 runtime error.
  Report: `.scratch/adb-qa/reports/auth-core-2026-12-27T05-32-28-734Z.json` (git `cf782ba`, dirty=false)
- **auth --part=branding**: `16 PASS, 0 FAIL, 0 NOT VERIFIED`, 0 runtime error.
  Report: `.scratch/adb-qa/reports/auth-branding-2026-12-27T06-05-49-969Z.json` (git `ffbfd9d`, dirty=false)
- **Total auth E2E: 38 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error.**

Catatan run: run yang gagal/tercampur karena dua proses auth berjalan bersamaan atau karena gangguan infrastruktur ADB/Expo Go (`spawnSync adb ETIMEDOUT`, timeout reload setelah ganti font scale) tidak dihitung sebagai PASS. Hanya run bersih di atas yang dipakai sebagai bukti.

Checklist cakupan §10:

| Cakupan | Assertion ID | Status | Bukti ringkas |
| --- | --- | --- | --- |
| Initial auth state | `AUTH-01`, `AUTH-01b` | PASS | `login-email` tampil, tab `Beranda` tidak ada |
| Login validation | `AUTH-03`, `AUTH-03b` | PASS | `Email perlu diisi.`, `Kata sandi perlu diisi.`, `Format email belum benar.`, `Kata sandi minimal 6 karakter.` |
| Keyboard behavior | `AUTH-02b` | PASS (dengan catatan) | `imeShown=true`, `imeHidden=true`, `login-email=true`; MuMuPlayer melaporkan IME height 0 (hardware keyboard) sehingga avoidance visual tidak dapat diukur; kode memakai `softwareKeyboardLayoutMode: "resize"` + `keyboardShouldPersistTaps="handled"` |
| Password visibility | `AUTH-04` | PASS | `Tampilkan kata sandi` -> `Sembunyikan kata sandi` -> kembali `Tampilkan kata sandi` |
| Failure state | `AUTH-05` | PASS | `Belum berhasil masuk`, `Email atau kata sandi salah.` |
| Development auth success | `AUTH-06` | PASS | Login `dev@manxtask.local` -> Beranda `Pengguna Development`, saldo Rp0 |
| Loading state | `AUTH-01`/session loading screen | PASS (code + minimal) | `SessionLoadingScreen` + `Stack.Protected`; transisi terlalu cepat untuk screenshot, tidak ada flicker yang teramati |
| Development fixture / data dev | `AUTH-07` | PASS | Setelah muat fixture: `Rp900.000`, `Cash Rp105.000`, `Cashless Rp795.000` |
| Protected navigation | `AUTH-10` | PASS | Deep link `/report?period=2026-11` saat belum login -> layar login, tidak ada teks grafik |
| Logout confirmation | `AUTH-08`, `AUTH-09` | PASS | `Batal` tetap di Pengaturan; `Keluar` -> login |
| Account isolation | `AUTH-11d`, `AUTH-11e`, `AUTH-12` | PASS | Akun baru `Pengguna Uji` -> saldo Rp0, tidak ada Rp900.000; login dev kembali -> Rp900.000 milik dev |
| Session guard / expired | `AUTH-13`, `AUTH-13b` | PASS | Simulasi sesi berakhir -> login + `Sesi berakhir`; `Tutup` menghilangkan banner |
| Light dan dark mode | `AUTH-15a`, `AUTH-15b`, `AUTH-15c` | PASS | Tema Terang aktif, logout -> login light mode tetap menampilkan logo; dikembalikan ke Ikuti sistem |
| Font scaling (100% default, 130%, 160%, 200%) | `AUTH-16-130`, `AUTH-16-160`, `AUTH-16-200` | PASS | Logo tetap 208x208 px (104 dp @320dpi), 0 node overflow, email & submit tetap dapat dicapai |
| Label tab Beranda pada font besar | `AUTH-16-130-TAB`, `AUTH-16-160-TAB`, `AUTH-16-200-TAB` | PASS | label 119x42 px (<=56.2), 137x52 px (<=69.1), 137x64 px (<=86.4); overflow 0 |
| Lebar 450 dp | `AUTH-17-450` | PASS | density 256 (450 dp), logo 166x167 px (104 dp), 0 node overflow, login-email dan login-submit ditemukan |
| Pemulihan environment | `ENV-RESTORE-AUTH` | PASS | `font_scale 1.0, density 320 (override null)` |
| Official logo rendering | `AUTH-02`, `AUTH-11b`, `AUTH-14b` | PASS | `brand-logo`, `brand-logo-image` 208x208 px (ratio 1.0) di login/register; logo mark di forgot |
| Offline logo availability | export check + static import | PASS | PNG logo-full 1254x1254 dan logo-mark 891x576 ada di `mobile/dist/assets/` hasil `expo export --platform android` (SHA-256 identik original); tidak ada remote URL |
| Logo aspect ratio | `AUTH-02`, `AUTH-17-450` + component math | PASS | Login 208/208 px (ratio 1.000); 450 dp 166x167 px; mark 891/576 ratio |
| Logo visibility both themes | `AUTH-15b` + visual | PASS | Light & dark logo pada kartu putih tetap kontras |
| Screenshot evidence | lihat bagian 10 | PASS | File PNG aktual di `.scratch/adb-qa/runs/emulator/<runId>/screenshots/` |
| App-scoped runtime logs | `RT-01-RUNTIME` | PASS | 0 error logcat `--pid` Expo Go; branding mencakup 5 segmen proses + PID final |

Catatan: `AUTH-16-200` sempat gagal sebelum runner diperbaiki karena `login-email` berada di bawah fold pada font 2.0 di layar MuMu 1280 px; flow diubah menunggu teks judul `Masuk ke akunmu` lalu mengumpulkan seluruh layar dengan `collectScroll`. Bukan bug aplikasi (tidak ada error runtime; layout memang scrollable).

## 9. Regression targeted pada MuMuPlayer setelah M5

Karena auth guard mengubah state awal aplikasi, flow lama dijalankan ulang pada source final (setelah guard `redirectTo` ditambahkan) dan diadaptasi dengan `resetAppToBeranda` (login development otomatis via testID):

- `node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384`
  -> **13 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error.
  Report: `.scratch/adb-qa/reports/regression-2026-12-27T05-51-54-493Z.json`
  Mencakup Beranda + 4 tab, tab Tugas (filter + empty state), tab Jadwal (Harian/Mingguan + empty state), tab Uang/Keuangan (saldo, dompet, ringkasan bulanan), kembali ke Beranda, Pengaturan + kartu branding + logo mark, tombol Kembali, 0 node overflow, 0 runtime error.
- `node mobile/e2e/flows/smoke.mjs --serial=127.0.0.1:16384`
  -> **10 PASS, 0 FAIL, 3 visual NV**, 0 runtime error.
  Report: `.scratch/adb-qa/reports/smoke-2026-12-27T05-54-58-893Z.json`
- `node mobile/e2e/flows/m4c-chart.mjs --suite=fixture --serial=127.0.0.1:16384`
  -> **24 PASS, 0 FAIL, 3 visual NV**, 0 runtime error.
  Report: `.scratch/adb-qa/reports/m4c-chart-fixture-2026-12-27T05-56-16-099Z.json`
- Native smoke harness di MuMu (`/smoke`, source final): `14 PASS, 0 FAIL dari 14 pemeriksaan`; `Hermes: true (99)`; `Timezone: Asia/Jakarta`; screenshot `.scratch/mumu-probe/native-smoke.png`.

Catatan: 3 visual NV pada smoke dan M4C fixture adalah item visual (POC-07A/B/C dan VR-01/VR-02/VR-09) yang membutuhkan inspeksi gambar; tidak dihitung PASS otomatis. Item visual tersebut sudah dinilai PASS dengan catatan minor pada inspeksi 26 Desember 2026 (komponen chart tidak berubah).

## 10. Screenshot evidence M5

Semua screenshot adalah PNG aktual dari `adb exec-out screencap -p`, tersimpan di `.scratch/adb-qa/runs/emulator/<runId>/screenshots/` (gitignored):
- `auth-login-dark.png` - login dark mode dengan logo resmi, form Email/Kata sandi/Masuk, tanpa overflow.
- `auth-login-light.png` - login light mode dengan logo tetap terlihat.
- `auth-login-font-130.png`, `auth-login-font-160.png`, `auth-login-font-200.png` - font scaling; logo tetap proporsional, tanpa overflow.
- `auth-beranda-font-200.png` - Beranda pada font 2.0; label tab `Beranda` satu baris (137x64 px), tanpa overflow horizontal.
- `auth-login-450dp.png` - lebar 450 dp (density 256); logo lengkap dan proporsional, tanpa overflow.
- `auth-register.png` - form register dengan logo.
- `auth-forgot.png` - form lupa kata sandi dengan logomark.
- `auth-forgot-sent.png` - status `Permintaan dicatat` dan penjelasan email belum dikirim.
- `auth-session-expired.png` - login dengan ErrorState `Sesi berakhir`.
- `auth-beranda-after-login.png`, `auth-beranda-akun-baru.png`, `auth-login-after-logout.png` - transisi sesi.
- Regression screenshots (run `2026-12-27T05-51-54-493Z`): `regression-beranda.png`, `regression-tugas.png`, `regression-jadwal.png`, `regression-keuangan.png`, `regression-pengaturan.png`.
- Manual evidence settings: `.scratch/adb-qa/mumu-probe/settings-top.png`, `settings-bottom.png` (kartu Keluar + kartu branding), `native-smoke.png`.

Hasil inspeksi visual (Hermes vision):
- Login dark: logo resmi di kartu putih, proporsional (~1/3 lebar), form rapi, tombol Masuk terlihat tanpa scroll, tanpa overflow horizontal.
- Login light: logo, teks gelap, form rapi, tanpa overflow.
- Register: logo + Nama panggilan (opsional), Email; field lain dapat dicapai dengan scroll, tanpa overflow.
- Forgot: logo mark, field Email, tombol kirim, tanpa overflow.
- Forgot sent: judul `Permintaan dicatat`, menyebut `dev@manxtask.local`, menjelaskan email belum dikirim, tombol kembali.
- Session expired: ErrorState merah `Sesi berakhir` + penjelasan + `Tutup`, logo tetap tampil.
- Font 2.0: logo tetap di kartu putih, judul `Masuk ke akunmu` terbaca, teks membungkus, tanpa overflow horizontal.
- Beranda font 2.0: label tab `Beranda` satu baris dan terlihat penuh; catatan: teks sapaan `Pengguna Development` masih ter-wrap di tengah kata (perilaku Beranda di luar scope M5).
- 450 dp: logo resmi lengkap dan proporsional di kartu putih, form dan tautan rapi, tanpa overflow.
- Regression screenshots: Beranda, Tugas, Jadwal, Keuangan, dan Pengaturan (kartu branding + logo mark 128x82 px) tampil rapi tanpa overflow.
- Settings top: identitas `Pengguna Development`, `dev@manxtask.local`, tag `Akun pengembangan`, tombol `Keluar`, kartu Tema; tanpa overflow.
- Settings bottom: kartu branding dengan logo mark putih, `ManxTask`, `Versi 0.1.0 • Mode pengembangan lokal (memory)`, tombol dev; logo proporsional.

## 11. Regression gate M5 (host)

Semua dijalankan pada source final M5:

| Pemeriksaan | Hasil |
| --- | --- |
| Web unit tests (`npm test`) | **69/69 PASS**, exit 0; boundary PASS **144 file** (50 `src` + 94 `mobile/src`), 0 siklus; SVG guard 94 file, 0 pelanggaran |
| Web TypeScript (`npx tsc -b`) | exit 0 |
| Web build (`npm run build`) | exit 0 (692 ms); `index-BntA4C1k.js` 374,68 kB; `index-IlUqqkJj.css` 29,18 kB; `index.esm-DCm4AfMQ.js` 88,68 kB; `index.esm-IPIx4-7L.js` 29,73 kB; `index.esm-QRxiprgp.js` 0,14 kB |
| Architecture boundary check | PASS (144 file, 144 modul, 0 siklus) |
| SVG security guard | 0 pelanggaran |
| Firebase Auth Emulator (`npm run test:auth:emulator`) | **15/15 PASS**, exit 0 |
| Mobile TypeScript (`npx tsc --noEmit`) | exit 0 |
| Native regression tests (10 file) | **127/127 PASS** (tasks 16, reminders 10, subjects 9, schedule 11, finance 14, m4b 19, m4c 24, m4c-chart 10, svg-security-guard 4, integrity 10) |
| Expo Doctor | **20/20 checks passed** |
| `npx expo install --check` | Dependencies are up to date, exit 0 |
| Android export (`npx expo export --platform android`) | exit 0; `entry-2a3e86b6be514f29d83e435d1317c644.hbc` (3.143.990 bytes); logo-full & logo-mark ada di `dist/assets` dengan SHA-256 identik aset original |
| Chart component rendering check (`npm run test:charts`) | **PASS**, exit 0 |
| Node smoke harness | **14/14 PASS, 0 FAIL**, exit 0 |
| Auth E2E MuMuPlayer | **38 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error (core 22 + branding 16) |
| ADB concurrency lock tests (`node --test mobile/e2e/tests/deviceLock.test.mjs`) | **7/7 PASS**, exit 0; integration run `regression-2026-12-27T06-37-28-283Z.json` 13 PASS dengan lock aktif, runner kedua ditolak `DEVICE_LOCKED` |
| MuMuPlayer targeted regression (post-M5) | **13 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error |
| MuMuPlayer smoke (post-M5) | **10 PASS, 0 FAIL, 3 visual NV**, 0 runtime error |
| MuMuPlayer M4C fixture (post-M5) | **24 PASS, 0 FAIL, 3 visual NV**, 0 runtime error |
| Web `npm audit` | **0 vulnerabilities**, exit 0 |
| Mobile `npm audit` | **7 vulnerabilities (5 moderate, 2 high)** transitive `minimatch` / `css-what` / `domutils` via Expo/react-native-svg; **Opsi C temporary risk acceptance dipertahankan**; tidak ada `npm audit fix --force` |
| Production sourcemap reachability | 1.416 sources; shared core 22, application 1, mobile src 94 (+2 branding asset); `react-native-svg` 113; `react-native-svg/css` 0; `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch` 0; `react-dom`/`react-native-web` 0 |

## 12. Security & privacy

- Opsi C (`react-native-svg@15.16.0` temporary risk acceptance) dipertahankan; static SVG guard hanya mengizinkan `Svg`/`Circle`; 0 pelanggaran.
- Tidak ada dependency baru atau perubahan lockfile; tidak ada `npm audit fix --force`.
- Production build tetap fail closed: `__DEV__ ? NativeStoreProvider : ProductionGuard`.
- Kredensial development hanya ada di adapter in-memory; tidak disimpan ke local storage, log, screenshot, atau report.
  `DEV_LOGIN` di runner e2e memakai akun development in-memory yang sama.
- Tidak ada password di dokumen ini atau di screenshot (field password kosong/bertitik).
- Evidence/screenshot/log ada di `.scratch/` yang di-ignore; tidak di-commit.

## 13. Known limitations & pekerjaan tersisa

- **Production authentication belum tersedia**: Firebase Authentication production, Google Sign-In, verifikasi email, dan reset email nyata belum diimplementasikan/diuji (Phase 7A/7B).
- `MemoryAuth` hanya menyimpan akun di memori proses Expo Go; semua akun hilang saat aplikasi ditutup/force-stop. Tidak ada persistence SQLite/AsyncStorage.
- Tidak ada update profil (nama/ganti password) pada layar ini; `/profileSetup` (S-23) belum dibuat. Identitas berasal dari `auth.currentUser()` dan baris `users` lokal.
- `/reminders` (S-25) dan `/sync` (S-26) belum dibuat; sinkronisasi cloud belum tersedia.
- `google` adapter selalu `'unavailable'`; UI tidak menampilkan tombol Google palsu.
- Aset Android branding final (app icon 1024, adaptive foreground/background, monochrome, splash, notification icon, favicon) belum tersedia - lihat `BRAND_GUIDELINES.md`.
- Physical APK validation belum dilakukan; build APK/Gradle belum diuji (tidak ada JDK/Android SDK di mesin ini).
- Keyboard avoidance visual belum dapat diverifikasi di MuMuPlayer karena IME dilaporkan tanpa tinggi (hardware keyboard, mImeHeight=0); `AUTH-02b` memverifikasi permintaan/penutupan IME dan kode memakai `softwareKeyboardLayoutMode: "resize"` + `keyboardShouldPersistTaps="handled"`.
- Production guard (`__DEV__ ? NativeStoreProvider : ProductionGuard`) terverifikasi lewat code inspection; APK produksi belum dapat dibangun/dijalankan di mesin ini.
- Sub-kasus edit transaksi lintas bulan (M4C QA-13) tetap NOT VERIFIED manual.

## 14. Rekomendasi

M5 development authentication UI + branding + guard **selesai dan lulus seluruh automated test pada MuMuPlayer** (auth E2E 38 PASS, targeted regression 13 PASS, smoke 10 PASS + 3 visual NV, M4C fixture 24 PASS + 3 visual NV, 0 runtime error), tetapi Phase 6A belum boleh disebut production-ready. Rekomendasi: **M5 GO untuk development milestone (conditional)**, lanjut ke finalisasi Phase 6A/architectural review, dengan physical APK validation tetap release gate dan Phase 7A/7B untuk authentication/storage/sync produksi (Phase 6B = Native Feature Integration & Backend Readiness).

## 15. Final closure Phase 6A (27 Desember 2026)

- Expected HEAD instruksi: `ffbfd9da152d27a6e8b5778d25bacd5efa278d41`; HEAD final mencakup commit lock runner `a3cbe12` dan commit dokumentasi final. Production source (`src/`, `mobile/src/`) terakhir berubah di `b92f4c2` (`mobile/src/app/_layout.tsx`, `redirectTo`); source fingerprint: `src` tree `95b72f28afb070ea9ea3e3fe5a370550ba89433b`, `mobile/src` tree `802149a2d16679878caf72c28796acba74e5edd6`.
- Rekonsiliasi evidence final (detail di `PHASE6A_FINAL_REPORT.md` bagian 9): auth core **22 PASS**, auth branding **16 PASS**, total auth **38 PASS**, targeted regression **13 PASS**, smoke **10 PASS + 3 visual NV**, M4C fixture **24 PASS + 3 visual NV**, native smoke harness **14/14 PASS**; seluruhnya 0 FAIL dan 0 runtime error. M4C.3 historical **207 PASS, 0 FAIL, 25 visual items** tetap terpisah.
- Visual verification PASS terpisah dari automated assertion: `POC-07A`, `POC-07B`, `POC-07C`, `VR-01`, `VR-02`, `VR-09` (screenshot aktual dari report, tanpa screenshot ulang).
- Keyboard: IME lifecycle PASS (`AUTH-02b`), keyboard avoidance code inspection PASS (`softwareKeyboardLayoutMode: "resize"` + `keyboardShouldPersistTaps="handled"`), visual keyboard avoidance **NOT VERIFIED** (MuMuPlayer IME height 0), physical Android validation **PENDING**.
- ADB concurrency protection: `mobile/e2e/adb/deviceLock.mjs` (lock per resolved serial, atomic `wx`, stale-safe, release via `finally` + signal handlers); 7/7 targeted tests PASS; semua flow memakai lock; lock files di `.scratch/adb-qa/locks/` (gitignored).
- Failed run / environment race dan perbedaan metode hitung 94 vs 75 didokumentasikan lengkap di `PHASE6A_FINAL_REPORT.md` bagian 9.6 dan 9.7.
- Status: **M5 GO**; **Phase 6A GO untuk development milestone**; bukan production authentication dan bukan production-ready. Update 27 Desember 2026: Phase 6A disetujui GO; tag `phase-6a-complete` dibuat pada `338cbe09d1e99d3814dd48db2fd283b1634bd08b`; Phase 6B dimulai pada branch `phase-6b/native-feature-integration` (lihat `PHASE6B_CHECKPOINT.md`).
