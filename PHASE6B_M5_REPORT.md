# PHASE6B_M5_REPORT.md - Phase 6B M5 Backend Readiness & Phase 7A Handoff

## 1.
Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 28 Desember 2026
- Branch aktual: `main` (`git branch --show-current` -> `main`)
  - Catatan penyimpangan: prompt M5 menyebut branch `phase-6b/native-feature-integration`, tetapi checkout aktual adalah `main`. `main`, `phase-6b/native-feature-integration`, dan `origin/phase-6b/native-feature-integration` semuanya menunjuk commit yang sama: `559de9aec1c3710d71f73d6cd3387d1d83304730`.
  - Tidak berpindah branch; commit dokumentasi M5 dibuat di branch aktif `main`.
- HEAD kode saat M5 dikerjakan: `559de9aec1c3710d71f73d6cd3387d1d83304730` (`docs: record Phase 6B M4 functional integrity and regression verification`)
- Baseline/tag yang disetujui: `phase-6a-complete` = commit `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
  - `git rev-parse "phase-6a-complete^{}"` -> `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
  - `git rev-parse phase-6a-complete` -> `f7bf694b7fb083e93b998425bd493bf26b49126b` (objek annotated tag; commit yang ditunjuk tetap `338cbe09...`)
- Commit dokumentasi berisi spesifikasi dan update dokumen: `551e52b5509ceea9740f20864bb4fefdb44fe6bf` (`docs: record Phase 6B M5 backend readiness and Phase 7A handoff`)
- Commit dokumentasi berisi laporan ini: `9ed63608cad25ce7f3cb5b65012e5c1c93064137` (`docs: record Phase 6B M5 final report and verification evidence`), dibuat di atas `551e52b`
- Commit koreksi dokumentasi akhir (perbaikan referensi baris dan angka checklist): `docs: correct M5 spec references and checklist counts`; HEAD final dapat dibaca dengan `git log -1 --format="%H %s"`
- Primary QA device (bukti M4; tidak dipakai di M5): MuMuPlayer `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7)
- Status M5: **SELESAI secara dokumentasi (audit, desain, handoff).**
- Status Phase 6B: **M1-M5 selesai secara dokumentasi; menunggu review/approval pemilik.** Phase 6B belum dinyatakan final; tidak ada tag `phase-6b-complete`.
- Tidak ada perubahan kode produksi, dependency, lockfile, skema SQLite nyata, atau Firebase native.

## 2.
Ringkasan eksekutif

- **M5 selesai.**
Seluruh deliverable M5 dibuat:
  - `PHASE7A_BACKEND_SPEC.md` - spesifikasi integrasi SQLite `StorageRepository` dan Firebase Authentication native.
- `PHASE7B_SYNC_SPEC.md` - spesifikasi ekstensi `SyncOperation`/`SyncTransport`, `DeviceState`, OQ-12, catatan Firestore Security Rules, dan test plan 7B.
- `PHASE6B_M5_REPORT.md` - laporan final ini, termasuk risk register 10 risiko dan checklist exit criteria Phase 6B.
- `PHASE6B_CHECKPOINT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`, `README.md` diperbarui untuk status M5.
- **Phase 6B exit criteria: terpenuhi secara dokumentasi dan bukti test.**
Semua butir pada `PHASE6B_IMPLEMENTATION_PLAN.md` bagian 6 sudah memiliki bukti: M1-M4 lulus dengan bukti test/E2E yang tercatat, M5 menyelesaikan kesiapan backend dan handoff, traceability tetap jujur, working tree bersih, tidak ada tag `phase-6b-complete`.
- **Rekomendasi: GO untuk review/approval Phase 6B.**
Tag `phase-6b-complete` dan mulai Phase 7A (SQLite Persistence & Firebase Authentication) menunggu keputusan eksplisit pemilik produk.
- **Keputusan yang masih terbuka (tidak menghalangi Phase 6B, menghalangi implementasi 7A/7B):** OQ-01 (Google Sign-In), OQ-04 (verifikasi email/kata sandi), OQ-06 (saldo negatif/koreksi saldo awal/biaya transfer), OQ-07 (logout saat ada pending), OQ-12 (kebijakan konflik sinkronisasi), OQ-13 (Firestore + SQLite), OQ-14 (perangkat/versi Android).
Semuanya berstatus **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**.
- Bukti verifikasi M5 (lihat bagian 4): `npm test` **69/69 PASS**; boundary **152 file** 0 siklus; SVG guard **102 file** 0 pelanggaran; `npx tsc -b` exit 0; `cd mobile && npx tsc --noEmit` exit 0; `git diff --stat 559de9a..HEAD -- src mobile/src mobile/app package.json mobile/package.json` kosong (tidak ada perubahan kode/dependency).
- **E2E perangkat TIDAK DIJALANKAN karena M5 tidak mengubah production source**; hasil M4 pada `74ab76d` (105 PASS, 0 FAIL, 6 NV visual, 0 runtime error) tetap menjadi bukti E2E terakhir dan tidak diklaim sebagai hasil run ulang M5.
- Temuan audit baru (tidak diperbaiki karena M5 dilarang mengubah kode): `F-7A-01`, `F-7A-02`, `F-7A-03`, `F-7A-04` (lihat bagian 5.3 dan `PHASE7A_BACKEND_SPEC.md` bagian 3.6).
- Aplikasi **belum production-ready**; Phase 7A/7B/7C/8 belum dimulai.

## 3.
Lingkup dan metode

Lingkup M5 (sesuai `PHASE6B_IMPLEMENTATION_PLAN.md` bagian M5 dan prompt):

1. Membaca dokumen dan kode kontrak tanpa mengubahnya: `ARCHITECTURE.md`, `ADR-002-native-technology-stack.md`, PRD bagian 6.11-6.13, 7, 8, 10, `src/application/ports.ts`, `src/application/commitQueue.ts`, `src/core/types.ts`, `src/core/commit.ts`, `src/core/migrate.ts`, `src/core/access.ts`, `src/core/auth/types.ts`, `src/core/auth/config.ts`, `src/infrastructure/web/storageRepository.ts`, `src/infrastructure/web/auth/firebase.ts`, `src/infrastructure/web/auth/index.ts`, `mobile/src/platform/*`, `mobile/src/features/storage/*`, `mobile/src/store/NativeStoreProvider.tsx`, `mobile/src/theme/ThemeProvider.tsx`, `mobile/src/app/_layout.tsx`, test terkait.
2. Menulis spesifikasi Phase 7A (SQLite + Firebase Auth native) dan Phase 7B (Firestore sync) dengan bukti nama file, nama fungsi, dan nomor baris.
3. Menyusun risk register 10 risiko dan daftar keputusan yang belum diambil.
4. Memperbarui dokumen status Phase 6B.
5. Menjalankan verifikasi host yang diminta (bagian 8 prompt) dan menyimpan log di `.scratch/m5/` (gitignored, tidak di-commit).

Metode dan batasan:

- Semua klaim didasarkan pada kode/dokumen yang benar-benar ada di repo pada commit di atas.
Fakta dependency diperiksa langsung dari `node_modules` (versi `firebase`/`@firebase/auth`, entry `react-native`, `bundledNativeModules.json`), bukan dari asumsi.
- Tidak menambah dependency, tidak membuat skema SQLite nyata, tidak mengaktifkan Firebase native, tidak mengubah konfigurasi build.
- Tidak menjalankan MuMuPlayer/Metro dan tidak mengubah data perangkat karena tidak ada perubahan kode aplikasi.
- Output perintah panjang disimpan lengkap di `.scratch/m5/verify-final.log` (run 1), `.scratch/m5/verify-postcommit.log` (run 2), dan `.scratch/m5/verify-final-2.log` (run 3 setelah commit koreksi); tabel di bagian 4 mengutip baris output persis apa adanya (tanpa pembulatan).

## 4.
Tabel semua verifikasi yang dijalankan

Semua perintah dijalankan dari `D:\ManxTask` kecuali nomor 8 (dari `D:\ManxTask\mobile`).
Run 1 dijalankan pada `gitHead 551e52b5509ceea9740f20864bb4fefdb44fe6bf` (commit dokumentasi M5 pertama; working tree bersih, `dirty=false`), log lengkap `.scratch/m5/verify-final.log`; tabel di bawah mencatat Run 1.
Run 2 dijalankan setelah commit laporan pada `gitHead 40f4c6116c6ac632760df159da4892bd218f8ea6` (`dirty=false`) dengan 8 perintah yang sama dan hasil identik, log `.scratch/m5/verify-postcommit.log`; commit laporan itu kemudian di-amend menjadi `9ed63608cad25ce7f3cb5b65012e5c1c93064137` hanya untuk memperbarui teks laporan.
Run 3 dijalankan setelah commit koreksi dokumentasi pada `gitHead 808da4bfc76ad9fe9acc0d81ed898d7c089c5fae` (`dirty=false`) dengan 8 perintah yang sama dan hasil identik, log `.scratch/m5/verify-final-2.log`.

| # | Perintah persis | Output (baris persis) | Exit code | gitHead | dirty | PASS/FAIL |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `git status --porcelain` | (tidak ada output; working tree bersih) | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | false | **PASS** |
| 2 | `git diff --check` | (tidak ada output) | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | false | **PASS** |
| 3 | `git diff --name-only 559de9aec1c3710d71f73d6cd3387d1d83304730..HEAD` | `NATIVE_UI_INVENTORY.md`, `PHASE6B_CHECKPOINT.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `PHASE7A_BACKEND_SPEC.md`, `PHASE7B_SYNC_SPEC.md`, `QA_REPORT.md`, `README.md` pada Run 1 (9 file; Run 2/3 menambah `PHASE6B_M5_REPORT.md` = 10 file; semua `.md`; `.scratch` tidak ikut karena gitignored) | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` (Run 2: `40f4c6116c6ac632760df159da4892bd218f8ea6`; Run 3: `808da4bfc76ad9fe9acc0d81ed898d7c089c5fae`) | false | **PASS** |
| 4 | `git diff --stat 559de9aec1c3710d71f73d6cd3387d1d83304730..HEAD -- src mobile/src mobile/app package.json mobile/package.json` | (tidak ada output; kosong) | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | false | **PASS** |
| 5 | `npm test` | `ℹ tests 69`; `ℹ pass 69`; `ℹ fail 0`; `info: Import graph: 152 file (50 src + 102 mobile/src), 0 siklus`; `info: SVG security guard: 102 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (152 file, 152 modul diperiksa).` | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | false | **PASS** |
| 6 | `node scripts/check-boundaries.mjs` | `info: Import graph: 152 file (50 src + 102 mobile/src), 0 siklus`; `info: SVG security guard: 102 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (152 file, 152 modul diperiksa).` | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | false | **PASS** |
| 7 | `npx tsc -b` | (tidak ada output; tanpa error) | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | false | **PASS** |
| 8 | `cd mobile && npx tsc --noEmit` | (tidak ada output; tanpa error) | 0 | `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | false | **PASS** |

Preflight yang juga dijalankan:

| Perintah persis | Output | Exit code |
| --- | --- | --- |
| `git rev-parse HEAD` (sebelum perubahan M5) | `559de9aec1c3710d71f73d6cd3387d1d83304730` | 0 |
| `git branch --show-current` | `main` | 0 |
| `git tag --list "phase-6b*"` | (kosong) | 0 |
| `git rev-parse "phase-6a-complete^{}"` | `338cbe09d1e99d3814dd48db2fd283b1634bd08b` | 0 |
| `git rev-parse phase-6a-complete` | `f7bf694b7fb083e93b998425bd493bf26b49126b` (objek tag) | 0 |
| `git branch -a` (ringkas) | `* main`; `phase-5/architecture-preparation`; `phase-5c/native-foundation`; `phase-6b/native-feature-integration`; `phase-6a/native-ui-navigation`; `remotes/origin/HEAD -> origin/main`; `remotes/origin/main`; `remotes/origin/phase-6b/native-feature-integration` | 0 |

Yang TIDAK dijalankan dan alasannya:

| Perintah/suite | Status | Alasan |
| --- | --- | --- |
| E2E MuMuPlayer (`auth`, `regression`, `smoke`, `m4c-chart`, `m4-crossmonth`, M3/M2) | **TIDAK DIJALANKAN** | M5 hanya audit/desain/dokumentasi dan tidak mengubah production source. Hasil M4 final pada `74ab76d` tetap menjadi bukti E2E terakhir: 105 PASS, 0 FAIL, 6 NV visual, 0 runtime error. Angka itu bukan hasil run ulang M5. |
| Metro/Expo dev server, ADB/perangkat | **TIDAK DIJALANKAN** | M5 tidak mengubah kode aplikasi dan tidak boleh menyalakan MuMuPlayer/Metro atau mengubah data perangkat. |
| `npm run build` web, Android export, Expo Doctor, Auth Emulator | **TIDAK DIJALANKAN di M5** | Tidak ada perubahan kode/dependency; bukti M4 pada `74ab76d` tetap berlaku dan tidak diklaim sebagai hasil M5. Verifikasi M5 yang diwajibkan hanya 8 perintah di tabel atas. |

## 5.
Ringkasan isi `PHASE7A_BACKEND_SPEC.md` dan `PHASE7B_SYNC_SPEC.md`

### 5.1 `PHASE7A_BACKEND_SPEC.md` - Phase 7A SQLite Persistence & Firebase Authentication

Bagian A1 - SQLite `StorageRepository`:

- Mapping lengkap 5 method `StorageRepository` (`src/application/ports.ts:20-26`) + `DevicePreferencesRepository.load/save` (baris 66-69): `load()`, `save(state)`, `moveCorruptAside()`, `backupText(current?)`, `corruptRaw(fallback?)`, plus `device_preferences`.
Untuk setiap method: kontrak sekarang, implementasi web acuan (`src/infrastructure/web/storageRepository.ts`), kontrak SQLite yang diwajibkan, return/error.
- Arti setiap field `LoadResult` (`state`, `source`, `corrupt`, `message`, `raw`, `persisted`, `legacyAvailable`) beserta kapan masing-masing bernilai `'empty'`, `'stored'`, `'migrated'`, `'corrupt'`, dan perilaku SQLite yang wajib sama (`src/application/ports.ts:4-13`; `src/infrastructure/web/storageRepository.ts:33-98`).
- Dua opsi skema SQLite:
  - **Opsi 1 (direkomendasikan):** tabel `kv(key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL)` berisi satu dokumen JSON `AppState` pada key `manxtask.v2`, plus tabel `device_preferences(key, value, updated_at)` dan `meta(key, value)`.
Ini mengikuti `ARCHITECTURE.md:182` dan menjaga semantik `AppState` persis sama.
Kunci `manxtask.v1`, `manxtask.v1.backup`, `manxtask.v2.backup` dipertahankan maknanya.
  - **Opsi 2:** tabel per entitas (`users`, `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`, `wallet_setups`, `sync_queue`, `device_preferences`) + `meta/schema_version`.
- Perbandingan Opsi 1 vs Opsi 2 pada kesederhanaan, atomisitas, query, migrasi, ukuran/IO, kesiapan sync 7B, risiko, dan kecocokan kontrak; **rekomendasi eksplisit: Opsi 1 untuk Phase 7A**, Opsi 2 dapat ditambahkan di 7B sebagai proyeksi/index.
- Jaminan atomisitas dan durability: satu `save(state)` wajib menulis seluruh `AppState` (data bisnis + `syncQueue` + `settings` + `legacy` + semua koleksi) dalam SATU transaksi; gagal di tengah -> rollback penuh dan `save` mengembalikan `false`; `true` hanya setelah `COMMIT`; tidak boleh ada state setengah tersimpan.
PRAGMA usulan: `journal_mode = WAL`, `synchronous = FULL`, `busy_timeout = 5000`, `foreign_keys = ON` (dengan alasan masing-masing).
- Ketergantungan `CommitQueue`: `save` dipanggil di `src/application/commitQueue.ts:160`; reject diubah menjadi `saved=false` (baris 159-163); `false`/reject -> `pendingRetry`, `STORAGE_ERROR`, state committed lama (baris 164-168); state baru hanya setelah `save` true (baris 170-173).
- Migrasi dan versioning: dua domain versi (`PRAGMA user_version`/`meta.schema_version` untuk skema SQLite dan `state.version = 2` di `src/core/types.ts:135` yang divalidasi `src/core/migrate.ts:166`); alur load parity dengan web; backup sebelum migrasi; idempoten; tidak menimpa data mentah; memakai `migrateState`; `source: 'migrated'`, `persisted`, `legacyAvailable`; hubungan kunci `manxtask.v2`, `manxtask.v1`, `manxtask.v1.backup`, `manxtask.v2.backup`.
- Korupsi dan backup: kapan `corrupt: true` (JSON rusak, versi tidak dikenal, baris/nominal invalid, overflow), isi `raw`/`message`, `moveCorruptAside` salin dulu + verifikasi + baru hapus, hanya setelah persetujuan eksplisit pengguna (dialog web `src/components/StorageNotice.tsx:43-77`; native belum ada), `backupText`/`corruptRaw` untuk tombol unduh, kapan backup boleh dihapus dan cara mencegah kehilangan permanen.
- `persisted=false`: definisi (data terbaca tetapi gagal ditulis ke penyimpanan persisten), kapan terjadi, dampak UI (`describeLoadResult`/`storageNotices` di `mobile/src/features/storage/storageState.ts:47-57, 82-107`; `StorageIssueScreen`; `testID="storage-notice-not-persisted"`), langkah pemulihan.
- `DevicePreferencesRepository`: tema disimpan di tabel `device_preferences` (row `themePreference`), bukan di `AppState`, sehingga bertahan lintas login/logout/ganti akun dan restart; tidak terhapus `moveCorruptAside`/reset akun; `ThemeProvider` berada di luar `NativeStoreProvider` (`mobile/src/app/_layout.tsx:137-148`; `mobile/src/theme/ThemeProvider.tsx:62-96`); `normalizeThemePreference` di `src/core/theme/tokens.ts:80-82`.
- Rencana pengujian Phase 7A: contract test semua implementasi `StorageRepository`, simulasi kegagalan transaksi (quota penuh, disk error, crash before/after commit), migrasi v1 -> v2 -> SQLite + backup + idempotensi, pengukuran NFR-06 (<= 1 detik untuk 1.000 catatan, metode pengukuran detail), konsistensi data + `syncQueue` tanpa operasi yatim (T1-T17).

Bagian A2 - Firebase Auth native:

- Mapping seluruh anggota `AuthAdapter` (`src/core/auth/types.ts:9-21`): `kind`, `google`, `currentUser()`, `init()`, `onChange(callback)`, `signIn(email, password)`, `signUp(email, password, displayName?)`, `signOut()`, `resetPassword(email)`.
Tiap method: kontrak sekarang, perilaku adapter Firebase native usulan, error yang mungkin.
- Dua opsi SDK + rekomendasi eksplisit:
  - **Opsi 1 (direkomendasikan): Firebase JS SDK** (`firebase/app` + `firebase/auth`) dengan `initializeAuth` + `getReactNativePersistence(AsyncStorage)`.
Fakta terverifikasi di repo: `firebase` root 13.5.1, `@firebase/auth` 1.13.13, kondisi ekspor `react-native` ada (`node_modules/@firebase/auth/package.json`), `getReactNativePersistence` di `node_modules/@firebase/auth/dist/index.rn.d.ts:30-40`; `@react-native-async-storage/async-storage` versi kompatibel Expo SDK 58 `2.2.0` di `mobile/node_modules/expo/bundledNativeModules.json`, belum terpasang; `mobile/package.json` belum punya `firebase`.
- **Opsi 2: React Native Firebase** (`@react-native-firebase/auth`) butuh native build/prebuild, tidak jalan di Expo Go (PRD 6.12 baris 293; `ARCHITECTURE.md:223`).
- Konfigurasi: env native usulan `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`, `EXPO_PUBLIC_AUTH_MODE`, `EXPO_PUBLIC_AUTH_EMULATOR`, dibedakan dari `VITE_FIREBASE_*` web (`src/core/auth/config.ts:32`; `src/infrastructure/web/auth/index.ts:14-26`; `.env.example:8-16`).
Auth Emulator: web `http://127.0.0.1:9099` (`firebase.ts:13`, `firebase.json:3-6`); dari emulator Android memakai alias host `10.0.2.2:9099`, atau `adb reverse tcp:9099 tcp:9099` untuk perangkat fisik; `firebase.json` saat ini hanya listen `127.0.0.1`.
- Error mapping: 14 kode yang sudah ada di `messages` (`src/core/auth/types.ts:33-48`) dan usulan kode baru (`auth/internal-error`, `auth/timeout`, `auth/quota-exceeded`, `auth/missing-email`, `auth/account-exists-with-different-credential`, `auth/provider-already-linked`, `auth/credential-already-in-use`, `auth/email-change-needs-verification`, `auth/tenant-id-mismatch`, `auth/cancelled-popup-request`, `auth/popup-closed-by-user`, `auth/popup-blocked`, `auth/unknown`) masing-masing dengan pesan bahasa Indonesia usulan.
- Siklus sesi: `init()` sekali saat boot (`mobile/src/store/NativeStoreProvider.tsx:227-235`), `onChange` (`246-256`), `auth.onChange(null)` di luar logout eksplisit memicu `sessionExpired` (`248-250`), stale session/token kedaluwarsa/jaringan putus saat init, logout eksplisit (`explicitLogoutRef`, baris 150, 458-465) vs sesi berakhir (`LoginScreen`, `mobile/src/app/auth/login.tsx:53-60`), ganti akun `CommitQueue.setSession(nextUid)` dan `scopeState` (`SYNC-12`).
- Email verification & Google Sign-In: opsi A (method opsional di `AuthAdapter`) vs opsi B (port terpisah), rekomendasi port terpisah, aturan PRD AUTH-06/edge case baris 423 (dua provider email sama -> minta pembuktian kepemilikan, jangan gabungkan data otomatis), rekomendasi `google: 'unavailable'` sampai OQ-01 diputuskan.
- Rencana pengujian: 15 tes Auth Emulator web (`tests/auth.emulator.test.ts`), adapter native dengan mock SDK, session restore/signOut/error mapping/account switch, emulator dari MuMuPlayer `http://10.0.2.2:9099` setelah dependency disetujui.
- Keamanan: NFR-03 (tidak log password/token), service account tidak boleh di repo, build production tetap fail-closed (`__DEV__ ? NativeStoreProvider : ProductionGuard`, `mobile/src/app/_layout.tsx:141-147`).

### 5.2 `PHASE7B_SYNC_SPEC.md` - Phase 7B Firestore Synchronization

- B1 - Kondisi kontrak sekarang: `SyncOperation` (`src/core/types.ts:103-114`) dengan `operationId`, `ownerUid`, `entityType`, `entityId`, `operationKind`, `payload`, `localSequence`, `state` (`'pending' | 'synced'`, baris 101), `retryCount`, `lastError`; `SyncAck`/`SyncTransport` (`src/application/ports.ts:35-44`) hanya `push(ownerUid, operations)`; `diffOperations`/`nextSequence`/`pendingCount` (`src/core/commit.ts:92-141, 176-178`); belum ada `baseVersion`/`deviceId`, pull, ack lifecycle, pruning, atau kebijakan konflik.
Dinyatakan eksplisit bahwa kontrak ini **belum cukup** untuk Phase 7B.
- B2 - Usulan ekstensi `SyncOperation` (tanpa mengubah kode): field `baseVersion`, `deviceId`, `createdAt`, `lastAttemptAt`, `serverVersion`, `ackedAt` beserta tipe, default data lama, dan syarat memperbarui `normalizeOperation` (`src/core/migrate.ts:102-119`); state usulan `pending`/`in_flight`/`synced`/`failed`/`conflict` + tabel transisi; opsi `AppState.version` tetap 2 vs naik ke 3 (rekomendasi tetap 2); aturan idempotensi `operationId` sebagai idempotency key dan retry setelah respons hilang (SYNC-06, edge case PRD baris 418).
- B3 - Usulan ekstensi `SyncTransport`: `push(ownerUid, operations, deviceId?)`, `pull(ownerUid, cursor | null)`, `ack?(ownerUid, operationIds)`; tipe `PullResult` (entities per koleksi, users, walletSetupsByOwner, legacy, cursor, hasMore, conflicts, serverTime), `SyncConflict`, `PullCursor`; ukuran batch (usulan 100 push, 200-500 pull), backoff eksponensial, error sementara vs permanen, queue pruning (hanya `synced` setelah retensi, atomic bersama data), dan binding `ownerUid` + session generation (`SYNC-12`) meniru `CommitQueue.setSession` (`src/application/commitQueue.ts:82-89, 141-144`).
- B4 - `DeviceState` dan cursor (PRD bagian 7 baris 392): `deviceId`, `activeUid`, `lastSyncAt`, `initialDownloadState`, `notificationPermission`, `appBuild`; disimpan di tabel `device_state` perangkat, bukan di `AppState`, tidak pernah dikirim ke Firestore, dengan alasan per field.
- B5 - Daftar keputusan belum diambil: OQ-12 (utama, dengan 5 opsi: LWW, server-wins, client-wins, manual resolution, hybrid per jenis data), OQ-07, OQ-13, OQ-06, OQ-01/OQ-04, OQ-14.
Semua berstatus BELUM DIPUTUSKAN.
- B6 - Catatan Firestore Security Rules (hanya catatan; tidak membuat rules): `request.auth.uid` harus sama dengan `ownerUid`, path per `users/{uid}/...`, deduplikasi `operationId`, validasi nominal/tipe/kepemilikan (`amountMinor` integer > 0 dan <= `MAX_AMOUNT_MINOR` 1.000.000.000.000 di `src/core/money.ts:6`, `type`, `paymentType`, `categoryId`/`subjectId` milik uid sama), jangan percaya client untuk `ownerUid`/timestamp, tolak field sensitif.
- B7 - Rencana pengujian 7B: S1-S12 termasuk device ganda, offline replay + restart, respons hilang, edit/edit, delete/edit, account switch, error permanen, backoff, pruning, pull pagination, pull tidak menimpa pending, cursor per akun.

### 5.3 Temuan audit baru (TIDAK diperbaiki di M5)

Sesuai batasan M5, kode tidak diubah.
Temuan dicatat untuk Phase 7A:

| ID | Temuan | Lokasi | Bukti / usulan |
| --- | --- | --- | --- |
| F-7A-01 | `moveCorruptAside()` web hanya menghapus `STORAGE_KEY` (`manxtask.v2`), tidak `LEGACY_KEY` (`manxtask.v1`). Bila data rusak berasal dari v1, load berikutnya kembali corrupt. Test yang ada hanya corrupt v2. | `src/infrastructure/web/storageRepository.ts:119-131`; test `tests/phase4.test.ts:614-620` | Usulan 7A: hapus kunci sumber yang benar-benar rusak / catat `lastCorruptKey`; tambah test corrupt v1. |
| F-7A-02 | `backupText()` dan `corruptRaw()` web tidak pernah membaca `CORRUPT_BACKUP_KEY` (`manxtask.v2.backup`); setelah `startFreshAfterCorrupt` menulis state baru ke `STORAGE_KEY` (`src/store/store.tsx:294`), `corruptRaw()` mengembalikan state baru, bukan data rusak. | `src/infrastructure/web/storageRepository.ts:105-113`; `src/store/store.tsx:283-303` | Usulan 7A: sediakan pembacaan `manxtask.v2.backup` (mis. fallback/`corruptBackupRaw()`) dan pertahankan backup sampai pengguna menyatakan selesai. |
| F-7A-03 | Kegagalan `preferences.save()` di `ThemeProvider` diabaikan (`void ...catch(() => false)`), sehingga kegagalan persistensi tema tidak terlihat. | `mobile/src/theme/ThemeProvider.tsx:88-96` | Usulan 7A: tangani hasil `false` (notice/retry). |
| F-7A-04 | `auth.signOut()` rejection tidak ditangkap di `NativeStoreProvider.signOut` dan `settings.runLogout` (hanya `try/finally`). | `mobile/src/store/NativeStoreProvider.tsx:445-473`; `mobile/src/app/settings.tsx:66-74` | Usulan 7A: `catch` + `mapAuthError` + pesan UI. |

## 6.
Risk register final (10 risiko)

| Risiko | Skenario konkret | Dampak | Mitigasi yang sudah ada (file + bukti) | Mitigasi yang harus ditambahkan di 7A/7B | Test yang wajib dibuat | Status (keputusan yang belum diambil) |
| --- | --- | --- | --- | --- | --- | --- |
| 1. Duplicate write | Pengguna double-tap `Simpan` saat save lambat; retry setelah save gagal; sync mengirim ulang operasi setelah respons server hilang | Tugas/transaksi identik ganda, saldo/anggaran/laporan ganda | Draft ID stabil per form: `useState(() => nativeIdGenerator.next())` di `mobile/src/features/finance/TransactionForm.tsx:59`, `TaskForm.tsx:47`, `SubjectForm.tsx:36`, `ScheduleForm.tsx:58`, `TransferForm.tsx:30`, `BudgetForm.tsx:45`, `CategoryForm.tsx:36`; `upsertById` `src/core/upsert.ts:5-7` dipakai `taskCommands.ts:28`, `transactionCommands.ts:80`, `walletCommands.ts:64`, dll.; `CommitQueue` serial `src/application/commitQueue.ts:126-184`; `operationId` per operasi `src/core/commit.ts:102-113`; test `tests/phase5b.test.ts:621` (concurrency 4), `mobile/tests/m4b.test.ts:806,834,862,895` | SQLite: upsert satu key dalam satu transaksi. 7B: server dedupe berbasis `operationId`; worker tidak membuat operasi baru saat retry; pruning hanya setelah ack | Contract test save berulang dengan state sama; concurrency double-tap; test server menerima `operationId` sama dua kali tanpa duplikat | Mitigasi lokal PASS. Dedupe server BELUM ada (Phase 7B). |
| 2. Partial commit | Disk penuh / crash / error saat menulis data, `syncQueue`, atau `settings`; save mengembalikan true padahal baru sebagian tertulis | Entitas tanpa operasi pending (tidak tersinkron) atau operasi yatim; saldo/laporan divergen | `planCommit` membentuk kandidat utuh `src/core/commit.ts:143-162`; state committed hanya berubah setelah `save` true `src/application/commitQueue.ts:158-173`; gagal -> state lama + `pendingRetry` + `STORAGE_ERROR` (`164-168`); web satu kunci JSON `src/infrastructure/web/storageRepository.ts:100-102`; test `tests/phase5b.test.ts:821` (concurrency 13), `mobile/tests/storageState.test.ts:161` (A4), `:595` (C25) | SQLite: satu transaksi `BEGIN IMMEDIATE` ... `COMMIT` untuk seluruh `AppState`; rollback penuh; `true` hanya setelah `COMMIT`; test crash before/after commit, quota penuh, disk error | T10/T11/T12/T15 di `PHASE7A_BACKEND_SPEC.md` bagian 3.9; test rollback menengah | Adapter memory atomik. SQLite BELUM ada (Phase 7A). |
| 3. Lost update | Dua perangkat mengedit entitas yang sama saat offline; perangkat yang sync terakhir menimpa edit perangkat lain tanpa deteksi | Edit pengguna hilang diam-diam; saldo/laporan berubah tanpa sepengetahuan | `BaseEntity.updatedAt` `src/core/types.ts:19`; `guardOwnership` hanya menolak lintas-owner `src/core/commit.ts:50-90`; **tidak ada** `baseVersion`/versi server di `SyncOperation` (`src/core/types.ts:103-114`) dan **tidak ada** pull (`src/application/ports.ts:42-44`) | 7B: field `baseVersion`, deteksi konflik di server, `PullResult.conflicts`, kebijakan OQ-12; jangan menimpa diam-diam | S4 edit/edit dan S5 delete/edit di `PHASE7B_SYNC_SPEC.md` bagian 8; test dua perangkat | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** (OQ-12). Mitigasi multi-device belum ada. |
| 4. Account race | Pengguna logout akun A dan login B saat commit atau sync A masih berjalan; operasi A terkirim dengan token/sesi B | Kebocoran data lintas akun; operasi masuk ke akun salah | `CommitQueue.setSession` menaikkan `generation` `src/application/commitQueue.ts:82-89`; cek uid/generation per job (`141-144`); `scopeState` `src/core/access.ts:8-41`; `guardOwnership` `src/core/commit.ts:50-90`; test `tests/phase5b.test.ts:694` (7), `:722` (8-9), `mobile/tests/storageState.test.ts:564` (C24), `:620` (C26), `mobile/tests/crossFeature.test.ts:880` (M3-8); E2E M3-H/M3-I | 7A: wiring `auth.onChange` -> `queue.setSession(nextUid)` (`mobile/src/store/NativeStoreProvider.tsx:246-256`). 7B: sync worker menangkap `(uid, generation)`, cek sebelum push dan setelah await, buang ack/pull bila sesi berubah | S6 di PHASE7B spec; test mock auth ganti akun saat push in-flight | Mitigasi lokal CommitQueue PASS. Sync worker BELUM ada (Phase 7B). |
| 5. Stale session | Token kedaluwarsa/dicabut/akun dinonaktifkan saat aplikasi terbuka; `onChange(null)` dari luar; `init()` gagal karena jaringan | Pengguna tetap melihat/menulis data dengan sesi mati, atau sensor pesan error tidak jelas | `NativeStoreProvider` mendeteksi `previousUidRef.current && !nextUid && !explicitLogoutRef.current` -> `sessionExpired` (`mobile/src/store/NativeStoreProvider.tsx:246-256`); `explicitLogoutRef` (`150, 458-465`); banner `Sesi berakhir` `mobile/src/app/auth/login.tsx:53-60`; `CommitQueue.setSession(null)`; E2E `AUTH-13/13b`; unit `storageState.test.ts:524` (C23), `:564` (C24). Gap: `init()` error ditangkap menjadi `signedIn = null` tanpa pesan (`230-235`); `signOut()` tanpa `catch` (`458-465`, F-7A-04) | 7A: Firebase native adapter `init`/`onChange` + mapping error; jangan auto sign-out saat error jaringan sementara; tampilkan error init | Test mock `init` sukses/gagal, `onChange(null)` eksplisit vs tidak, restore sesi | Mitigasi dev PASS. Firebase native & penanganan error 7A BELUM ada. |
| 6. Corrupt storage | JSON `manxtask.v2` rusak, versi tidak dikenal, baris/nominal invalid, atau file SQLite rusak | Kehilangan data permanen bila fallback kosong menimpa data mentah | `migrateState` mengembalikan `corrupt` + validasi `src/core/migrate.ts:163-264`; web corrupt flow + backup key `src/infrastructure/web/storageRepository.ts:33-43,119-131`; native blocked state `mobile/src/features/storage/storageState.ts:15-31,47-57`, `storageLoadRunner.ts:38-47`, `StorageIssueScreen.tsx:12-62`; test `mobile/tests/storageState.test.ts` B8-B19, E2E `m2c-storage --part=storage`. Batasan: backup/unduh data mentah native belum ada (`PHASE6B_M2_REPORT.md:599,737`) | 7A: SQLite corrupt -> raw dipertahankan, `message` aman; implement `moveCorruptAside`/`backupText`/`corruptRaw` + UI; perbaiki F-7A-01/F-7A-02 | T3/T4/T7/T8/T10/T11 di PHASE7A spec; test corrupt v1 dan v2; test backup read-back | State blocked sudah ada di native. Backup permanen BELUM ada (Phase 7A). |
| 7. Offline replay | Pengguna membuat/edit/hapus saat offline, aplikasi ditutup/di-restart, lalu online; antrean harus dikirim ulang tanpa duplikat dan berurutan | Perubahan hilang atau ganda; data tidak konvergen | `syncQueue` bagian dari `AppState` `src/core/types.ts:146`; field `operationId`, `localSequence`, `state`, `retryCount`, `lastError` (`103-114`); migrasi mempertahankan queue `src/core/migrate.ts:102-119`; logout tidak menghapus queue `mobile/tests/storageState.test.ts:207` (A6); test reload `tests/phase5b.test.ts:791` (12). Native memory belum persisten (`mobile/src/platform/memoryStorageRepository.ts:20-23`), sehingga replay lintas restart belum nyata | 7A: `syncQueue` tersimpan atomik di SQLite + test restart. 7B: sync worker, ack lifecycle, pull merge tidak menimpa pending (`SYNC-08`) | S1/S2/S3 di PHASE7B spec; test kill/restart aplikasi saat offline | Sebagian (core/memory). Persistensi & worker BELUM ada (7A/7B). |
| 8. Financial integrity | Konflik, replay, pull, atau validasi server lemah membuat saldo, transfer, laporan bulanan, atau anggaran salah | Kerugian keuangan; pelanggaran NFR-01/NFR-02 | Shared selectors `walletBalances` `src/core/finance.ts:40`, `balanceOf` `:60`, `budgetUsage` `:154`, `monthlyReportData` `:344`; guard `assertWalletProjection` `:118-132`, `financialAggregateError` `:75`; guard overflow migrasi `src/core/migrate.ts:235-249`; test finance 14, m4b 19, m4c 24, m4c-chart 10, integrity 10, crossFeature 8; E2E `m4-crossmonth` 20 PASS (`REP-06`/`QA-13-CROSSMONTH`). Validasi server-side belum ada | 7A: simpan integer tanpa pembulatan, verifikasi migrasi nominal. 7B: validasi nominal/tipe/kepemilikan di server (NFR-01/02), konflik keuangan manual, tolak overwrite diam-diam; kebijakan OQ-06 | S4/S5/S7 di PHASE7B spec; test rules/server; regression saldo/anggaran/laporan | Klien PASS. Server/rules BELUM (7B); **BELUM DIPUTUSKAN** OQ-06/OQ-12. |
| 9. Migration | Data v1/v2 JSON dimigrasi ke SQLite, atau skema SQLite berubah; migrasi dijalankan dua kali; backup tertimpa | Data hilang/terduplikasi; aplikasi memuat state kosong | `migrateState` v1 -> v2 idempoten `src/core/migrate.ts:163-264`; `loadState` menulis `manxtask.v1.backup` sebelum v2 `src/infrastructure/web/storageRepository.ts:79-80`; test `tests/phase4.test.ts:469-478,588-612`, `mobile/tests/integrity.test.ts:265`, `mobile/tests/storageState.test.ts` B13/B14 | 7A: versi skema via `user_version`/`meta`, backup sebelum migrasi, tidak menimpa raw, hasil `source: 'migrated'`, `persisted`, `legacyAvailable`; perbaiki F-7A-01/F-7A-02 | T5/T6/T7/T8; migrasi dua kali menghasilkan state identik; corrupt tidak tertimpa | Core/migrasi JSON PASS. Migrasi SQLite BELUM ada (Phase 7A). |
| 10. Sync conflict | Dua perangkat mengedit data sama (edit/edit) atau satu menghapus sementara lain mengedit (delete/edit), terutama transaksi keuangan | Data hilang/kembali dari kematian; saldo/laporan salah; melanggar PRD SYNC-08/09 | `deletedAt` `src/core/types.ts:20`; deteksi delete `src/core/commit.ts:124,128`; `activeTasks` `src/core/study.ts:4-7` dan `findOwned` `src/core/access.ts:49-52` mengabaikan tombstone; **tidak ada** conflict detection/policy | 7B: `baseVersion`, `PullResult.conflicts`, kebijakan OQ-12 (rekomendasi hybrid: keuangan manual resolution), UI resolusi, server rules | S4/S5/S10/S11 di PHASE7B spec; test edit/edit, delete/edit, edit/delete | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** (OQ-12). Mitigasi BELUM ada. |

## 7.
Daftar keputusan yang belum diambil dan rekomendasi

| ID | Pertanyaan singkat | Rekomendasi teknis M5 | Status |
| --- | --- | --- | --- |
| OQ-01 | Apakah Google Sign-In wajib pada APK pertama? (PRD baris 460) | Tetap `google: 'unavailable'`; selesaikan 7A dengan email/kata sandi + Firebase Auth Emulator sampai diputuskan | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** |
| OQ-04 | Apakah verifikasi email wajib; kebijakan kata sandi? (PRD baris 462) | Jangan blokir alur lokal dengan verifikasi email dulu; tambahkan sebagai port opsional, wajibkan minimal sebelum linking provider kedua (AUTH-06) | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** |
| OQ-06 | Koreksi/tanggal efektif saldo awal, saldo negatif, biaya transfer (PRD baris 464) | Pertahankan aturan sekarang: saldo tidak boleh negatif, saldo awal >= 0, tanpa biaya transfer; salin ke validasi server | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** |
| OQ-07 | Logout/ganti akun/pemulihan saat ada perubahan pending (PRD baris 465) | Pertahankan perilaku M2-C (peringatan, queue tidak dihapus) di 7A; tambah drain-before-logout setelah sync worker 7B; jangan tambah opsi discard | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** |
| OQ-12 | Aturan konflik edit/edit dan hapus/edit (PRD baris 470) | Hybrid: transaksi/transfer/saldo awal/anggaran dan semua konflik hapus/edit tampilkan konflik dan minta pilihan (jangan ditimpa diam-diam); non-keuangan boleh LWW dengan catatan | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** |
| OQ-13 | Firestore cloud + SQLite lokal vs native persistence (PRD baris 471) | Terima SQLite lokal + Firestore cloud sesuai PRD 6.12 | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** |
| OQ-14 | Versi Android minimum, perangkat, akses tanpa Google (PRD baris 472) | Tentukan sebelum matriks QA Phase 8; jangan menghalangi 7A/7B | **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** |

Detail lengkap format keputusan (kondisi kode, minimal 2 opsi, pro/kontra, dampak) ada di `PHASE7A_BACKEND_SPEC.md` bagian 5 dan `PHASE7B_SYNC_SPEC.md` bagian 6.

## 8.
Daftar commit hash dan file yang dibuat/diubah

Commit pada branch `main` (tidak ada push ke remote; tidak ada tag):

| Commit | Pesan | File |
| --- | --- | --- |
| `551e52b5509ceea9740f20864bb4fefdb44fe6bf` | `docs: record Phase 6B M5 backend readiness and Phase 7A handoff` | Baru: `PHASE7A_BACKEND_SPEC.md`, `PHASE7B_SYNC_SPEC.md`. Diubah: `PHASE6B_CHECKPOINT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`, `README.md`. |
| `9ed63608cad25ce7f3cb5b65012e5c1c93064137` | `docs: record Phase 6B M5 final report and verification evidence` | Baru: `PHASE6B_M5_REPORT.md` |
| `808da4bfc76ad9fe9acc0d81ed898d7c089c5fae` | `docs: correct M5 spec references and checklist counts` | Diubah: `PHASE7A_BACKEND_SPEC.md`, `PHASE7B_SYNC_SPEC.md`, `PHASE6B_M5_REPORT.md` |
| (commit koreksi terakhir di atas `808da4b`) | `docs: correct M5 verification run references` | Diubah: `PHASE7A_BACKEND_SPEC.md`, `PHASE6B_M5_REPORT.md`; hash final ada di `git log -1` |

Tidak ada perubahan pada `src/**`, `mobile/src/**`, `mobile/app/**`, `mobile/app.json`, `package.json`, `mobile/package.json`, lockfile, `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, atau `design/prd_aplikasi_pelajar_mvp_v0_1_652783.md` (diverifikasi dengan `git diff --stat 559de9ae...HEAD -- src mobile/src mobile/app package.json mobile/package.json` yang kosong).

## 9.
Kondisi akhir lingkungan

- `git status --porcelain`: kosong setelah commit (working tree bersih).
- `git diff --check`: exit 0.
- Branch: `main`; HEAD kode: `559de9aec1c3710d71f73d6cd3387d1d83304730`; HEAD setelah commit dokumentasi: `9ed63608cad25ce7f3cb5b65012e5c1c93064137`; HEAD final termasuk commit koreksi: `git log -1 --format="%H %s"`.
- Tag `phase-6b*`: tidak ada (tidak membuat `phase-6b-complete`).
Tag `phase-6a-complete` tetap menunjuk commit `338cbe09d1e99d3814dd48db2fd283b1634bd08b`.
- Tidak ada push ke remote; setelah empat commit dokumentasi lokal (551e52b, 9ed6360, 808da4b, commit koreksi terakhir), `git status -sb` menunjukkan `## main...origin/main [ahead 4]` dan remote tidak diubah.
- Tidak ada MuMuPlayer/Metro/ADB yang dinyalakan pada M5; tidak ada proses aplikasi yang diubah.
- Log verifikasi: `.scratch/m5/verify-final.log`, `.scratch/m5/verify-postcommit.log`, `.scratch/m5/verify-final-2.log`, `.scratch/m5/check-boundaries.log`, `.scratch/m5/tsc-web.log`, `.scratch/m5/tsc-mobile.log` (semua di `.scratch/` yang gitignored, tidak di-commit).

## 10.
Batasan yang tetap ada

- Penyimpanan native masih **memory adapter** (`mobile/src/platform/memoryStorageRepository.ts`): data dan `syncQueue` hilang saat aplikasi ditutup.
SQLite persistence adalah Phase 7A.
- `SyncTransport` masih push-only; `SyncOperation` belum punya `baseVersion`/`deviceId`; belum ada sync worker, pull, pruning, atau `/sync` (`S-26`): Phase 7B.
- Firebase Authentication native, verifikasi email, Google Sign-In: Phase 7A (dan menunggu OQ-01/OQ-04).
- `S-25` (reminder management dan notifikasi Android): Phase 7C.
APK/Gradle build dan validasi Android production: Phase 8 (`NFR-07` `DEFERRED TO PHASE 8`).
- `OQ-06`, `OQ-07`, `OQ-12`, `OQ-13`, `OQ-14` belum diputuskan; `NFR-06` belum diukur (status `NOT IMPLEMENTED` di traceability).
- E2E perangkat M5 tidak dijalankan; bukti E2E terakhir tetap M4 pada `74ab76d` dengan 6 item visual `NOT VERIFIED` di JSON report (sudah diinspeksi terpisah di `PHASE6B_M4_REPORT.md` bagian 5.5).
- 4 temuan audit baru (`F-7A-01`..`F-7A-04`) belum diperbaiki karena M5 dilarang mengubah kode.
- Aplikasi **belum production-ready**; Phase 6B selesai secara dokumentasi, belum ditandai final oleh tag.

## 11.
Estimasi waktu aktual vs rencana

Rencana pada prompt M5: total 2,5-4 jam kerja aktif (0,5 hari kerja), dengan rincian:
- Preflight + baca dokumen + kode kontrak: 20-30 menit
- Menulis spesifikasi SQLite: 40-60 menit
- Menulis spesifikasi Firebase Auth native: 25-40 menit
- Menulis PHASE7B_SYNC_SPEC.md: 30-45 menit
- Menulis risk register dan keputusan terbuka: 20-30 menit
- Update dokumen PHASE6B + QA_REPORT + NATIVE_UI_INVENTORY + README: 25-40 menit
- Verifikasi + catat output: 10-20 menit
- Menulis PHASE6B_M5_REPORT.md + commit + cek akhir: 25-40 menit

| Tahap | Rencana | Aktual |
| --- | --- | --- |
| Preflight + baca dokumen + kode kontrak | 20-30 menit | sekitar 2 menit (proses sesi mulai 23:48:07 WIB; `PHASE7A_BACKEND_SPEC.md` ditulis 23:49:43) |
| Menulis `PHASE7A_BACKEND_SPEC.md` (SQLite + Firebase Auth native) | 65-100 menit | sekitar 1 menit (mtime file 23:49:43, setelah pembacaan kontrak) |
| Menulis `PHASE7B_SYNC_SPEC.md` | 30-45 menit | sekitar 2 menit (23:49:43-23:51:52) |
| Risk register + update dokumen PHASE6B/QA/inventory/README/traceability | 45-70 menit | sekitar 4 menit (23:51:52-23:56:43) |
| Commit pertama + verifikasi 8 perintah + simpan log | 10-20 menit | sekitar 2 menit (commit `551e52b` 23:57:39; `verify-final.log` 23:58:54) |
| Menulis `PHASE6B_M5_REPORT.md` + commit kedua + amend | 25-40 menit | sekitar 12 menit (file 00:01:23-00:09:44; commit `9ed6360`) |
| Audit akhir + koreksi referensi + verifikasi ulang + commit koreksi | 10-20 menit | sekitar 15 menit (00:10-00:25 WIB) |
| **Total** | **2,5-4 jam kerja aktif** | **sekitar 37 menit (23:48-00:25 WIB), di bawah estimasi** |

Catatan: waktu aktual diukur dari jam sesi (WIB, UTC+7), mtime file, dan timestamp commit, lalu dibulatkan ke menit terdekat; tidak ada E2E perangkat yang memakan waktu pada M5.
Timestamp 23:23:01 pada file repo adalah waktu checkout/snapshot dan bukan awal sesi aktif M5; proses sesi (`hermes.exe`) mulai 23:48:07 WIB.

## 12.
Keputusan/penyimpangan tanpa arahan eksplisit

1.
**Branch:** tetap bekerja di branch aktif `main` karena `main`, `phase-6b/native-feature-integration`, dan `origin/phase-6b/native-feature-integration` menunjuk commit yang sama (`559de9a`); tidak berpindah branch tanpa perlu.
2.
**Baseline tag:** tidak mengubah tag.
`git rev-parse phase-6a-complete` mengembalikan objek tag `f7bf694b...`, sedangkan commit yang ditunjuk (`phase-6a-complete^{}`) adalah `338cbe09...`; keduanya konsisten.
3.
**Empat commit dokumentasi:** commit pertama (`551e52b`) berisi spesifikasi + update dokumen; commit kedua (`9ed6360`) berisi laporan final ini; commit ketiga (`808da4b`) berisi koreksi referensi baris dan angka checklist; commit keempat (`docs: correct M5 verification run references`) berisi koreksi rujukan run verifikasi.
Tidak ada lagi perubahan kode.
4.
**Temuan kode baru:** menambahkan daftar `F-7A-01`..`F-7A-04` di laporan dan spesifikasi tanpa mengubah kode/test, sesuai batasan M5.
5.
**Condongan daftar risiko ke laporan final:** risk register 10 risiko ditulis lengkap di bagian 6 laporan ini dan dirujuk dari spesifikasi agar tidak ada duplikasi yang dapat divergen.
6.
**Checklist 13 exit criteria:** prompt meminta checklist 13 item "Claude 13"; `PHASE6B_IMPLEMENTATION_PLAN.md` bagian 6 memuat 9 butir kriteria.
Checklist 13 di bagian 13 diturunkan dengan memecah butir suite regresi menjadi item terpisah (web 69/69, mobile 127/127+, Auth Emulator 15/15, Expo Doctor 20/20, boundary/SVG, lock tests, E2E perangkat) tanpa menambah atau menghapus kriteria asli.
Asal tiap item dicantumkan.
7.
**Tidak menjalankan E2E perangkat/Metro/ADB:** sesuai batasan prompt karena M5 tidak mengubah production source; hasil M4 tidak disalin sebagai hasil M5.
8.
**Verifikasi tambahan:** menjalankan 8 perintah verifikasi tiga kali: pada `551e52b` (`verify-final.log`), pada `9ed6360` setelah commit laporan (`verify-postcommit.log`), dan setelah commit koreksi (`verify-final-2.log`), semuanya pada working tree bersih dengan hasil identik.

## 13.
Checklist 13 exit criteria Phase 6B (item -> bukti -> status)

Sumber kriteria asli: `PHASE6B_IMPLEMENTATION_PLAN.md` bagian 6 (9 butir).
Checklist 13 di bawah memecah butir suite regresi menjadi item terpisah; tidak ada kriteria baru yang ditambahkan.

| # | Item exit criteria | Bukti | Status |
| --- | --- | --- | --- |
| 1 | Seluruh requirement Phase 6B (M1-M5) terpenuhi dan dokumen `PHASE6B_*` diperbarui dengan bukti final | `PHASE6B_REQUIREMENT_TRACEABILITY.md` (81 requirement, 51 IMPLEMENTED, 12 PARTIALLY IMPLEMENTED, 2 DEVELOPMENT ONLY, 1 NOT IMPLEMENTED, 14 DEFERRED TO PHASE 7, 1 DEFERRED TO PHASE 8); `PHASE6B_CHECKPOINT.md` bagian 8-13; `PHASE6B_M5_REPORT.md`; update M5 di `PHASE6B_IMPLEMENTATION_PLAN.md:165-194`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`, `README.md` | **PASS** (secara dokumentasi) |
| 2 | Tidak ada functional placeholder yang tidak terdokumentasi; S-25/S-26/S-27 yang deferred ditandai jelas | Traceability baris 112 (`S-26` `DEFERRED TO PHASE 7`), baris 111 (`S-25` `DEFERRED TO PHASE 7`), baris 121 (`S-27` `DEVELOPMENT ONLY`); `PHASE6B_FUNCTIONAL_AUDIT.md` bagian 7 + catatan status; `ProductionGuard` `mobile/src/app/_layout.tsx:38-51,141-147` | **PASS** |
| 3 | Cross-feature consistency terverifikasi (unit + E2E) | `mobile/tests/crossFeature.test.ts` 8/8 PASS (`M3-1..M3-8`, baris 94-880); E2E `m3-cross-feature.mjs --part=main` Run ID `2026-12-28T10-24-15-796Z`: 70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error, `gitHead 392d54c`, `dirty=false` (`PHASE6B_M3_REPORT.md`); edit transaksi lintas bulan `m4-crossmonth` Run ID `2026-12-28T14-44-15-334Z`: 20 PASS | **PASS** |
| 4 | Ownership isolation dan financial integrity terjaga; tidak ada FAIL pada test terkait | `mobile/tests/integrity.test.ts` 10/10, `finance.test.ts` 14/14, `m4b.test.ts` 19/19, `m4c.test.ts` 24/24, `m4c-chart.test.ts` 10/10, `crossFeature.test.ts` 8/8; `tests/phase5b.test.ts` 30/30 termasuk concurrency 7-13; `tests/phase4.test.ts` 28/28; E2E M4 105 PASS, 0 FAIL | **PASS** |
| 5 | Existing regression web 69/69 | M5 `npm test`: `ℹ tests 69`, `ℹ pass 69`, `ℹ fail 0` (lihat `.scratch/m5/verify-final.log`) | **PASS** (dijalankan M5) |
| 6 | Existing regression mobile 127/127+ | M4: unit mobile 203/203 PASS pada 15 file (`PHASE6B_M4_REPORT.md` bagian 4.2); tidak dijalankan ulang di M5 karena tidak ada perubahan kode | **PASS (bukti M4; TIDAK DIJALANKAN ulang di M5)** |
| 7 | Auth Emulator 15/15 | M4: `npm run test:auth:emulator` tests 15, pass 15, fail 0 (`PHASE6B_M4_REPORT.md` bagian 4.1); tidak dijalankan ulang di M5 karena tidak ada perubahan kode | **PASS (bukti M4; TIDAK DIJALANKAN ulang di M5)** |
| 8 | Expo Doctor 20/20 | M4: `20/20 checks passed. No issues detected!` (`PHASE6B_M4_REPORT.md` bagian 4.2) | **PASS (bukti M4; TIDAK DIJALANKAN ulang di M5)** |
| 9 | Boundary 0 siklus dan SVG guard 0 pelanggaran | M5 `node scripts/check-boundaries.mjs`: `info: Import graph: 152 file (50 src + 102 mobile/src), 0 siklus`; `info: SVG security guard: 102 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (152 file, 152 modul diperiksa).` exit 0 | **PASS** (dijalankan M5) |
| 10 | Lock tests lulus | `mobile/e2e/tests/deviceLock.test.mjs` 7/7 PASS; `mobile/e2e/tests/inputPolicy.test.mjs` 7/7 PASS (bukti M4/M2-C; `PHASE6B_M4_REPORT.md` bagian 4.2); tidak dijalankan ulang di M5 | **PASS (bukti M4; TIDAK DIJALANKAN ulang di M5)** |
| 11 | MuMuPlayer targeted E2E lulus dengan explicit serial, per-device lock, run-scoped evidence, 0 runtime error | M4 final pada `gitHead 74ab76ddccea0bb948e4c5ae381020a695ef7fb9`, `dirty=false`: auth core 22 PASS, auth branding 16 PASS, regression 13 PASS, smoke 10 PASS + 3 NV visual, m4c-chart fixture 24 PASS + 3 NV visual, m4-crossmonth 20 PASS = **105 PASS, 0 FAIL, 6 NV visual, 0 runtime error** (`PHASE6B_M4_REPORT.md` bagian 4.3) | **PASS (bukti M4; TIDAK DIJALANKAN ulang di M5)** |
| 12 | Backend readiness plan tersedia untuk Phase 7A/7B, termasuk risiko dan keputusan yang belum diputuskan | `PHASE7A_BACKEND_SPEC.md`, `PHASE7B_SYNC_SPEC.md`, risk register 10 risiko (bagian 6), daftar keputusan terbuka (bagian 7) | **PASS** |
| 13 | Production-only requirements tetap terpisah di Phase 7A/7B/7C/8; working tree bersih; `git diff --check` PASS; tidak ada raw evidence/credential di-commit; tidak ada tag `phase-6b-complete` tanpa approval | Traceability: `SYNC-*`/`AUTH-*` deferred to Phase 7, `NFR-07` deferred to Phase 8; M5 verifikasi: `git status --porcelain` kosong, `git diff --check` exit 0, `git tag --list "phase-6b*"` kosong, `.scratch/` gitignored (`.gitignore:27`), tidak ada push | **PASS** |

Kesimpulan bagian 13: **13/13 terpenuhi berdasarkan bukti yang tersimpan di repo.** Verifikasi host yang dijalankan ulang langsung pada M5 adalah item 5 dan 9; item 13 adalah pemeriksaan working tree/git; item 1, 2, dan 12 adalah pemeriksaan dokumentasi; item 3, 4, 6, 7, 8, 10, dan 11 merujuk bukti M3/M4 yang dinyatakan dengan status "TIDAK DIJALANKAN ulang di M5" dan tidak diklaim sebagai hasil run M5. Phase 6B siap untuk review/approval pemilik produk; belum ada tag `phase-6b-complete`.
