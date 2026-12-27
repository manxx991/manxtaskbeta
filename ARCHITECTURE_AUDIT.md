# ManxTask - Phase 5A/5B: Architecture Audit & Preparation
# (Phase 5B sudah menyelesaikan Langkah 1-7; lihat PHASE5B_REPORT.md)

Proyek: `D:\ManxTask`
Tanggal: 23 Desember 2026
Tahap: Phase 5A - Architecture Audit & Preparation

Baseline:
- Commit: `9c6d0f0dadbcbba6155b8cfa7a3a09d9962b5b10` (`chore: establish verified phase 4 baseline`)
- Tag: `phase-4-complete`
- Branch audit: `phase-5/architecture-preparation`

Tidak ada source aplikasi yang diubah selama audit ini. Seluruh temuan diambil dari isi file aktual, skrip import graph, `grep`, dan hasil perintah pada baseline commit.

Catatan path: dokumen ini memotret kondisi baseline Phase 4 (`9c6d0f0`) sebelum pemindahan Phase 5B. Path seperti `src/lib/*`, `src/types.ts`, dan `src/theme/tokens.ts` di bawah adalah kondisi historis tersebut; struktur aktual setelah Phase 5B ada di `src/core/`, `src/application/`, `src/infrastructure/web/`, dan `src/store/` (lihat `PHASE5B_REPORT.md` bagian 2 dan `ARCHITECTURE.md`).

## 1. Ruang lingkup dan metode

Yang dibaca:
- `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `prompt_generate_ui.md`, `prompt_hermes_tahap_berikutnya.md`, `README.md`, `QA_REPORT.md`, `PHASE4_CHECKPOINT.md`
- `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Seluruh `src/` (38 file, 6.158 baris) dan `tests/` (3 file, 1.453 baris)

Perintah/metode analisis:
- Pemetaan import internal dan deteksi siklus dengan skrip Python DFS atas seluruh `src/**/*.ts(x)`.
- `grep` per API browser (`window`, `document`, `localStorage`, `location`, `navigator`, `import.meta.env`, `addEventListener`, timer, `crypto.randomUUID`, `Intl`, `Blob`, `matchMedia`).
- Pemeriksaan ukuran dan jumlah baris per file.
- Baseline verification dijalankan ulang pada bagian 12.

## 2. Arsitektur saat ini

### 2.1 Entry point

| File | Peran |
| --- | --- |
| `index.html` | Dokumen tunggal, `<html lang="id">`, meta viewport, `<div id="root">`, `<script type="module" src="/src/main.tsx">` |
| `src/main.tsx` (10 baris) | `createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)` dan `import './index.css'` |
| `src/App.tsx` (212 baris) | `App` membungkus `StoreProvider`; `AppShell` menampilkan loading `Memeriksa sesi akun…`, `AuthScreen` bila belum ada user, atau shell (`skiplink`, `SaveErrorBar`, `SyncBanner`, `StorageIssuePanel`, `<div id="main">`, `Snackbar`, `BottomNav`). Fungsi `Screen` memetakan nama rute ke layar |

### 2.2 Routing

- `src/lib/router.ts` (33 baris): `useHashRoute()` membaca `location.hash`, mendengarkan `window.addEventListener('hashchange')` (baris 13), `parse()` memisahkan `#/nama?query` menjadi `{ name, params }`, dan `navigate()` menulis `location.hash = '#/nama?...'` (baris 17-21).
- `src/App.tsx` `Screen` (mulai baris 146) memetakan 25 nama rute: `home`, `tasks`, `taskDetail`, `taskForm`, `schedule`, `classDetail`, `classForm`, `money`, `transfer`, `opening`, `transactions`, `transactionForm`, `transactionDetail`, `categories`, `categoryForm`, `budget`, `budgetForm`, `report`, `profile`, `profileSetup`, `theme`, `reminders`, `sync`, `subjects`, `subjectForm`; default `HomeScreen`.
- Klasifikasi: WEB_ONLY (Hash API + React hook). Tidak ada router native.

### 2.3 State management

- `src/store/store.tsx` (278 baris):
  - `StoreProvider` memuat state sekali lewat `useState(() => loadState())` (baris 67) dan membuat adapter auth sekali lewat `useState(() => createAuthAdapter())` (baris 74).
  - Dua lapis state: `raw` (semua akun di perangkat) dan `state` = `scopeState(raw, uid)` (baris 231). Seluruh layar membaca `state` terproyeksi.
  - `commit` (baris 144-166) memanggil `applyCommit(rawRef.current, mutate, { uid: uidRef.current, save: saveState })`; bila gagal, `lastError` diisi dan `pendingRef` menyimpan kandidat untuk `retrySave` (baris 170-187).
  - `update` (baris 168) adalah pembungkus `commit` yang mengembalikan `'saved' | 'failed'`.
  - Efek sesi auth: `auth.init()` dan `auth.onChange()` (baris 93-117), lalu efek pembuatan profil akun / `currentUserId` (baris 120-140) yang ditahan saat `blockedRef.current` true.
  - `notify` menampilkan snackbar dengan `window.setTimeout` 3200 ms (baris 141); `useNow` memakai `window.setInterval` (baris 271-277).
  - Aksi demo: `loadDemo` (baris 193) dan `dropDemo` (baris 203) memanggil `seedDemo`/`removeDemo` lalu `commit`.
- Portfolio sengaja kecil: satu Context, satu provider, tanpa library state management.

### 2.4 Domain models

`src/types.ts` (186 baris) mendefinisikan:
- `ThemeName`, `ThemePreference`, `StudentType`, `Priority`, `TaskStatus`
- `DemoMeta` (`isDemo?`, `demoBatchId?`)
- `BaseEntity` (`id`, `ownerUid`, `createdAt`, `updatedAt`, `deletedAt?`)
- `User`, `Subject` (`archivedAt?`), `Task`, `Weekday`, `WeeklyClass`, `TransactionType`, `PaymentType`, `Category` (`archivedAt?`), `MoneyTransaction`, `Budget`, `WalletTransfer`, `WalletSetup` (`openingCash`, `openingCashless`, `startDate?`), `SyncState` (`pending | synced`), `SyncOperation`, `DeviceSettings`, `LegacyResidue`, `AppState` (versi 2)
- Konstanta `emptySettings`, `emptyWalletSetup`, `emptyState`, `BUSINESS_COLLECTIONS` (7 pasangan koleksi-tipe: `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`)

### 2.5 Business rules

| Modul | Fungsi | Aturan yang diimplementasikan |
| --- | --- | --- |
| `src/lib/money.ts` | `parseAmount`, `validateTransfer`, `formatIdr`, `MAX_AMOUNT_MINOR` | Regex `^\d+$` (minus/desimal/pemisah ditolak), `Number.isSafeInteger`, batas 1e12, nol ditolak kecuali `allowZero`; transfer harus beda dompet, nominal valid, dan <= saldo dompet asal; pesan menyebut dompet dan saldo |
| `src/lib/finance.ts` | `alive`, `transactionsOfMonth`, `sumByType`, `walletBalances`, `balanceOf`, `budgetFor`, `budgetUsage`, `expenseByCategory`, `subjectName`, `categoryName`, `activeCategories` | Saldo dompet = saldo awal + pemasukan - pengeluaran + transfer masuk - transfer keluar, hanya baris non-deleted dan milik `uid`; total = Cash + Cashless; anggaran hanya dari pengeluaran bulan berjalan, persen maksimal 100; transfer/saldo awal tidak dihitung sebagai pemasukan/pengeluaran/anggaran |
| `src/lib/study.ts` | `activeTasks`, `activeSubjects`, `sortTasks`, `nextClass`, `classesForDay`, `collisions` | Tugas belum selesai lebih dulu lalu tenggat terdekat; kelas berikutnya mengikuti hari dan jam; tabrakan kelas pada hari yang sama dihitung dari irisan waktu |
| `src/lib/migrate.ts` | `migrateState`, `walletSetupFor` | Migrasi v1/v2 ke v2, fallback owner hanya jika pemilik tunggal, saldo awal global menjadi residue bila ambigu, validasi baris, deteksi data rusak, idempoten |
| `src/lib/demo.ts` | `seedDemo`, `removeDemo`, `hasDemo`, `withWalletSetup`, `DEMO_BATCH_ID = 'demo-v1'` | Seed hanya pada akun kosong dan tanpa saldo awal, ID stabil `demo-v1:<uid>:<suffix>`, metadata `isDemo` + `demoBatchId` pada semua entitas dan saldo awal, hapus hanya batch milik akun |
| `src/lib/commit.ts` | `guardOwnership`, `nextSequence`, `diffOperations`, `applyCommit`, `persistCandidate`, `pendingCount`, `STORAGE_ERROR`, `NO_ACCOUNT_ERROR` | Validasi kepemilikan seluruh koleksi + profil + saldo awal, diff menjadi operasi pending (termasuk `walletSetup`), kandidat hanya menjadi committed setelah `save` berhasil, kandidat disimpan untuk retry |
| `src/lib/access.ts` | `scopeState`, `activeUser`, `findOwned`, `resolveSingleOwner` | Satu batas proyeksi seluruh koleksi bisnis, `walletSetupsByOwner`, `users`, `syncQueue` ke `ownerUid` aktif; detail hanya bisa dibuka jika `findOwned` cocok pemilik dan belum dihapus |
| `src/lib/upsert.ts` | `upsertById` | Penyimpanan ulang dengan ID draf tetap memperbarui baris yang sama, tidak menduplikasi |
| `src/lib/id.ts` | `uid`, `nowIso`, `localDateKey`, `monthKey` | `crypto.randomUUID` bila tersedia, fallback `Date.now().toString(36)-random`; tanggal lokal bukan UTC |
| `src/lib/format.ts` | `formatRupiah`, `formatSigned`, label hari/bulan, `formatTime`, `timeKey`, `isOverdue`, `greeting` | Format IDR memakai `Intl.NumberFormat('id-ID')`; status terlambat dihitung dari tenggat |

### 2.6 Application workflows (lokasi saat ini)

| Workflow | Lokasi saat ini | Catatan |
| --- | --- | --- |
| Create/update task | `src/screens/TaskFormScreen.tsx` `submit` (baris 32-88) | Validasi, susun objek, ID draf, `update` |
| Complete/uncomplete task | `HomeScreen.completeTask` (baris 21-28), `TasksScreen.toggleDone` (baris 23-37), `TaskDetailScreen.toggleDone` (baris 26-41) | Logika duplikat di 3 layar |
| Delete task | `TaskDetailScreen.remove` (baris 43-51) | `deletedAt` |
| Manage subject | `ProfileScreens.tsx` `SubjectsScreen` + `SubjectFormScreen` `submit` (baris 448-461) | Arsip bila masih dipakai, hapus bila tidak |
| Manage schedule | `ScheduleScreens.tsx` `ScheduleScreen`, `ClassDetailScreen`, `ClassFormScreen` `submit` (baris 256-300) | Validasi jam selesai > mulai, ack benturan |
| Create/update/delete transaction | `MoneyScreens.tsx` `TransactionFormScreen` `submit` (baris 276-321), `TransactionDetailScreen` (delete baris 478-486) | Validasi nominal, tanggal tidak masa depan |
| Transfer wallet | `MoneyScreens.tsx` `TransferScreen` `submit` (baris 825-845) | `validateTransfer`, ID draf, snackbar |
| Update opening balance | `MoneyScreens.tsx` `OpeningBalanceScreen` `submit` (baris 892-911) | `withWalletSetup`, ID empotent per uid |
| Manage budget | `MoneyScreens.tsx` `BudgetScreen` + `BudgetFormScreen` `submit` (baris 687-705) | Satu anggaran per bulan |
| Load/remove demo | `ProfileScreens.tsx` dialogs + `store.loadDemo`/`dropDemo` (baris 193-211) | Guard dari `seedDemo`, commit |
| Restore session / switch account | `src/store/store.tsx` efek 93-140 + `src/lib/auth/*` | Preview: pilih akun perangkat; Firebase: sesi SDK |
| Commit/retry local change | `store.commit`/`retrySave` (baris 144-187), `SaveErrorBar` (`StorageNotice.tsx` baris 81-95) | Bar global + tombol Coba lagi/Tutup |

Kesimpulan: belum ada lapisan use case. Validasi, pembentukan objek domain, dan pemanggilan store tersebar di komponen layar; logika yang sama (toggle selesai, `Row`, `capitalize`) terduplikasi.

### 2.7 Storage implementation

`src/lib/storage.ts` (140 baris):
- Kunci: `manxtask.v2` (`STORAGE_KEY`), `manxtask.v1` (`LEGACY_KEY`), `manxtask.v1.backup` (`LEGACY_BACKUP_KEY`), `manxtask.v2.backup` (`CORRUPT_BACKUP_KEY`), `manxtask.preview-session` (`SESSION_KEY`).
- `loadState()` (baris 54): membaca JSON v2, menjalankan `migrateState`, menulis hasil migrasi bila berubah, mengembalikan `{ state, source: 'empty' | 'stored' | 'migrated' | 'corrupt', corrupt, message?, raw?, persisted, legacyAvailable }`. Data korup tidak ditimpa.
- `saveState(state): boolean` (baris 109) menulis JSON ke `localStorage.setItem`; gagal mengembalikan `false` (dan mengisi `memoryFallback`).
- `backupText` (baris 114), `corruptRaw` (baris 120), `moveCorruptAside` (baris 128) untuk unduhan cadangan dan "Mulai dari data kosong".
- Semua API sinkron dan bergantung `localStorage` (3 referensi).

### 2.8 Authentication implementation

| File | Peran |
| --- | --- |
| `src/lib/auth/types.ts` (59 baris) | Kontrak `AuthUser`, `AuthKind` (`firebase | preview`), `AuthAdapter` (`google`, `currentUser`, `init`, `onChange`, `signIn`, `signUp`, `signOut`, `resetPassword`), `AuthError`, `mapAuthError` (14 kode pesan Indonesia), `friendlyAuthMessage` |
| `src/lib/auth/index.ts` (99 baris) | `createAuthAdapter(env = import.meta.env)` baris 60: mode `preview`/`firebase` (`VITE_AUTH_MODE`), config dari `VITE_FIREBASE_*`, guard production: tolak `VITE_AUTH_EMULATOR=1`, project `demo-*`, config parsial dengan `configError`; mode demo eksplisit berlabel |
| `src/lib/auth/firebase.ts` (149 baris) | `createFirebaseAuth` memakai `firebase/app` + `firebase/auth` via dynamic import (baris 43-44, 67, 99, 109, 133, 142), `browserLocalPersistence` (baris 55), `connectAuthEmulator` dengan cek `location.hostname` localhost (baris 49-52), penundaan emit saat `profileWrite` (baris 69-77) |
| `src/lib/auth/preview.ts` (97 baris) | Mode demo lokal: sesi di `localStorage` kunci `manxtask.preview-session`, uid `local-<uuid>`, menolak `signIn`/`signUp` email dengan `preview/no-password` |
| `src/lib/auth/memory.ts` (75 baris) | Adapter in-memory untuk tes |
| `src/vite-env.d.ts` (18 baris) | Tipe `ImportMetaEnv`: `PROD`, `DEV`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_AUTH_MODE`, `VITE_AUTH_EMULATOR` |

### 2.9 Ownership validation

- Baca: `scopeState` (`src/lib/access.ts:8`) memfilter `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`, `walletSetupsByOwner`, `users`, `syncQueue`; `findOwned` (`access.ts:49`) untuk detail berdasarkan id + `ownerUid` + belum dihapus.
- Tulis: `guardOwnership` (`src/lib/commit.ts:41`) menolak buat/ubah/hapus entitas akun lain, perubahan `ownerUid`, perubahan profil akun lain, perubahan/penghapusan saldo awal akun lain.
- Perhitungan: `walletBalances` (`src/lib/finance.ts:26`) hanya menjumlahkan transaksi/transfer ber-`ownerUid` aktif.
- Store: seluruh layar memakai `state` hasil `scopeState` (`src/store/store.tsx:231`).
- Catatan: isolasi `localStorage` bukan batas keamanan terhadap pengguna dengan akses langsung ke penyimpanan browser perangkat.

### 2.10 Financial calculations

- `walletBalances(state, uid)`: saldo awal per dompet dari `walletSetupsByOwner[uid]`, tambah/kurang transaksi non-deleted milik `uid`, tambah transfer masuk, kurangi transfer keluar.
- `balanceOf(state, uid)`: `cash + cashless`.
- `budgetUsage(state, ym)`: `used` = jumlah pengeluaran bulan itu; `remaining = limit - used`; `over = used > limit`; `percent = min(100, round(used/limit*100))`.
- `expenseByCategory(state, ym)`: agregasi pengeluaran per `categoryId`, diurutkan menurun.
- Invariant yang diuji di `tests/core.test.ts` dan `tests/phase4.test.ts`: transfer tidak mengubah total, tidak masuk pemasukan/pengeluaran/anggaran, saldo awal bukan pendapatan, operasi gagal tidak mengubah saldo, transaksi akun lain tidak memengaruhi laporan.

### 2.11 Pending operation queue

- Tipe `SyncOperation` (`src/types.ts:103-114`): `operationId`, `ownerUid`, `entityType`, `entityId`, `operationKind` (`create|update|delete`), `payload`, `localSequence`, `state` (`pending|synced`), `retryCount`, `lastError?`.
- `diffOperations` (`src/lib/commit.ts:86`) membandingkan `base` dan `next` untuk 7 koleksi + `walletSetup`; `nextSequence` (`commit.ts:83`) menjaga urutan global.
- `applyCommit` (`commit.ts:134`) menambahkan operasi ke `syncQueue` kandidat, lalu menyimpan; `state` operasi selalu `pending`.
- Tidak ada kode yang menulis `state: 'synced'` di luar normalisasi `src/lib/migrate.ts:110`. Tidak ada transport/kirim ke server.
- UI: `SyncBanner` (hitung pending via `pendingCount`), `SyncScreen` (daftar antrean, teks "Tersimpan lokal", "Cloud belum terhubung pada versi ini").

### 2.12 UI components

| File | Isi |
| --- | --- |
| `src/components/ui.tsx` (333 baris) | `Button`, `IconButton`, `Field`, `TextInput`, `PasswordInput`, `SelectInput`, `TextArea`, `Tag`, `Chip`, `useEscapeAndFocus`, `Sheet`, `Dialog`, `ProgressBar`, `EmptyState`, `Snackbar`, `HeroHeader`, `Panel`, `SectionTitle`, `Card` |
| `src/components/Icon.tsx` (78 baris) | 39 path ikon SVG inline; `Icon` merender `<svg>`; `categoryIcon(name)` memilih ikon dari nama kategori |
| `src/components/BottomNav.tsx` (102 baris) | Navigasi bawah 4 tab + tombol tambah cepat (sheet 3 aksi) |
| `src/components/StorageNotice.tsx` (95 baris) | `StorageIssuePanel` (unduh data mentah, mulai dari data kosong), `SaveErrorBar` (Belum tersimpan + Coba lagi + Tutup) |
| `src/components/SyncBanner.tsx` (50 baris) | Banner offline/pending; `useOnline` memakai `navigator.onLine` + event `online`/`offline` |
| `src/screens/AuthScreen.tsx` (236 baris) | Layar masuk Firebase/preview + panel configuration error |
| `src/screens/HomeScreen.tsx` (189 baris) | Beranda: kelas berikutnya, 3 tugas terdekat, ringkasan keuangan, jadwal hari ini |
| `src/screens/TasksScreen.tsx` (190 baris) | Daftar tugas, filter status/pelajaran (sheet) |
| `src/screens/TaskDetailScreen.tsx` (140 baris) | Detail, toggle selesai, edit, hapus (dialog) |
| `src/screens/TaskFormScreen.tsx` (173 baris) | Tambah/edit tugas |
| `src/screens/ScheduleScreens.tsx` (392 baris) | `ScheduleScreen` (harian/mingguan), `ClassDetailScreen`, `ClassFormScreen` |
| `src/screens/MoneyScreens.tsx` (971 baris) | 11 komponen: `MoneyScreen`, `TransactionsScreen`, `TransactionFormScreen`, `TransactionDetailScreen`, `CategoriesScreen`, `CategoryFormScreen`, `BudgetScreen`, `BudgetFormScreen`, `ReportScreen`, `TransferScreen`, `OpeningBalanceScreen` |
| `src/screens/ProfileScreens.tsx` (523 baris) | 7 komponen: `ProfileScreen`, `ThemeScreen`, `ReminderScreen`, `SyncScreen`, `ProfileSetupScreen`, `SubjectsScreen`, `SubjectFormScreen` |

### 2.13 Design tokens

- `src/theme/tokens.ts` (94 baris): `themeColors.light` dan `themeColors.dark` masing-masing 29 kunci warna, `resolveTheme`, `spacing` (8 langkah), `radius` (7 langkah: tag 8, input 12, button 16, card 20, dialog 24, panel 28, full 999), `componentSize` (touchTarget 48, buttonMinHeight 52, inputMinHeight 52, icon 24, bottomBarMinHeight 72, quickAddDiameter 56).
- `src/index.css` (244 baris): `@import "tailwindcss"`, `@custom-variant dark`, `@theme` memetakan token ke utilitas Tailwind (`--color-*`, `--radius-*`, `--spacing-*`, `--text-*`), `:root` dan `.dark` berisi 30 variabel `--c-*` per tema (29 warna + `--c-scrim`), font stack `Roboto, "Segoe UI", system-ui, sans-serif`, aturan fokus `:focus-visible`, skip link, `prefers-reduced-motion`, animasi `sheet-in`/`fade-in`.
- Duplikasi nilai: `themeColors` di TS dan variabel CSS di `index.css` harus dijaga sama secara manual (belum ada generator).
- Tipografi: 8 skala (`display-lg` 36/44/700, `headline-lg` 24/32/700, `title-md` 18/26/700, `body-md` 16/24, `label-lg` 16/24/500, `label-md` 14/20/500, `body-sm` 14/20, `label-sm` 12/16/500).

### 2.14 Platform-specific dependencies

| Dependensi | Dipakai di | Keterangan platform |
| --- | --- | --- |
| `react-dom/client` | `src/main.tsx:2` | Web only |
| `react` | seluruh komponen/store | Kompatibel RN |
| `firebase/app`, `firebase/auth` | `src/lib/auth/firebase.ts` | SDK web; `browserLocalPersistence` web only |
| DOM (`window`, `document`, `localStorage`, `location`, `navigator`, `matchMedia`, `Blob`, `URL`) | lihat bagian 4.2 | Web only |
| Tailwind CSS 4 | semua JSX + `src/index.css` | Web only |
| `import.meta.env` | `src/lib/auth/index.ts:60`, `src/screens/AuthScreen.tsx:7` | Vite only |
| SVG inline | `src/components/Icon.tsx` | Perlu `react-native-svg` di native |
| `Intl` | `src/lib/format.ts:1`, `src/store/store.tsx:59` | Didukung sebagian oleh Hermes; perlu verifikasi |

## 3. Modul portability matrix

Klasifikasi: REUSABLE (dipakai di RN tanpa perubahan berarti), ADAPTABLE (setelah pemisahan dependency), WEB_ONLY (bergantung browser/DOM), REWRITE_REQUIRED (harus diimplementasikan ulang di native).

| File | Baris | Ekspor kunci / dependency | Klasifikasi | Bukti |
| --- | --- | --- | --- | --- |
| `src/types.ts` | 186 | `AppState`, entity types, `BUSINESS_COLLECTIONS` | REUSABLE | Tidak ada import |
| `src/lib/money.ts` | 41 | `parseAmount`, `validateTransfer`, `formatIdr`, `MAX_AMOUNT_MINOR` | REUSABLE | Hanya import `../types` (type) |
| `src/lib/finance.ts` | 102 | `walletBalances`, `balanceOf`, `budgetUsage`, `expenseByCategory`, `activeCategories`, dll. | REUSABLE | Hanya import `../types` |
| `src/lib/study.ts` | 53 | `activeTasks`, `activeSubjects`, `sortTasks`, `nextClass`, `classesForDay`, `collisions` | REUSABLE | Import `../types`, `./finance` |
| `src/lib/migrate.ts` | 246 | `migrateState`, `walletSetupFor` | REUSABLE | Tidak ada DOM/Firebase/React |
| `src/lib/demo.ts` | 182 | `seedDemo`, `removeDemo`, `hasDemo`, `withWalletSetup`, `DEMO_BATCH_ID` | REUSABLE | Import `../types`, `./id` |
| `src/lib/commit.ts` | 163 | `applyCommit`, `guardOwnership`, `diffOperations`, `persistCandidate`, `pendingCount`, `nextSequence` | REUSABLE | Import `../types`, `./id`; penyimpanan lewat callback `save` |
| `src/lib/access.ts` | 63 | `scopeState`, `activeUser`, `findOwned`, `resolveSingleOwner` | REUSABLE | Hanya import `../types` |
| `src/lib/upsert.ts` | 7 | `upsertById` | REUSABLE | Tidak ada import |
| `src/lib/format.ts` | 79 | `formatRupiah`, `formatSigned`, `formatDate*`, `isOverdue`, `greeting`, `localDateKey`, `monthKey` | REUSABLE | Import `./id`; `Intl` perlu verifikasi Hermes |
| `src/lib/id.ts` | 20 | `uid`, `nowIso`, `localDateKey`, `monthKey` | REUSABLE | `crypto.randomUUID` dengan fallback |
| `src/lib/auth/types.ts` | 59 | `AuthAdapter`, `AuthUser`, `AuthError`, `mapAuthError` | REUSABLE | Tidak ada import |
| `src/lib/auth/memory.ts` | 75 | `createMemoryAuth` (test helper) | REUSABLE | Hanya dipakai tes |
| `src/theme/tokens.ts` | 94 | `themeColors` (29 kunci/tema), `resolveTheme`, `spacing`, `radius`, `componentSize` | REUSABLE | Hanya import `../types` (type) |
| `src/store/store.tsx` | 278 | `StoreProvider`, `useStore`, `useNow`, `StoreValue` | ADAPTABLE | React Context kompatibel RN, tetapi `window.setTimeout` (baris 141), `window.setInterval` (baris 274-275), `saveState` sinkron/lokalStorage (baris 156), `createAuthAdapter()` langsung (baris 74) |
| `src/lib/auth/index.ts` | 99 | `createAuthAdapter`, `AuthSetup`, `CONFIG_ENV_VARS` | ADAPTABLE | `import.meta.env` di baris 60; butuh config injection di RN |
| `src/lib/auth/firebase.ts` | 149 | `createFirebaseAuth` | ADAPTABLE | Dynamic import `firebase/app`/`firebase/auth` (baris 43-44); `browserLocalPersistence` (baris 55) dan cek `location.hostname` (baris 49) khusus web; kontrak dan `mapAuthError` dapat dipakai ulang |
| `src/components/Icon.tsx` | 78 | 39 path SVG + `categoryIcon` | ADAPTABLE | Data path dapat dipakai `react-native-svg`; elemen `<svg>` harus diganti |
| `src/lib/router.ts` | 33 | `useHashRoute`, `Route` | WEB_ONLY | `window.addEventListener('hashchange')` (baris 13), `location.hash` (baris 19) |
| `src/lib/storage.ts` | 140 | `loadState`, `saveState`, `backupText`, `corruptRaw`, `moveCorruptAside` | WEB_ONLY | `localStorage` (baris 11-12, 54-109) |
| `src/lib/auth/preview.ts` | 97 | `createPreviewAuth` | WEB_ONLY | `localStorage` (baris 40-46), sesi web |
| `src/theme/useTheme.tsx` | 36 | `useResolvedTheme`, `ThemeProvider` | WEB_ONLY | `window.matchMedia` + `document.documentElement.classList` (baris 15-28) |
| `src/vite-env.d.ts` | 18 | Tipe `ImportMetaEnv` | WEB_ONLY | Tipe Vite |
| `src/App.tsx` | 212 | `App`, `AppShell`, `Screen` | REWRITE_REQUIRED | `document.title`, `document.getElementById`, `window.scrollTo`, hash route, HTML/Tailwind |
| `src/main.tsx` | 10 | Entry `createRoot` | REWRITE_REQUIRED | `react-dom/client` (baris 2) |
| `src/index.css` | 244 | Tailwind `@theme`, variabel tema, animasi | REWRITE_REQUIRED | CSS/Tailwind |
| `src/components/ui.tsx` | 333 | 15 komponen UI | REWRITE_REQUIRED | HTML + Tailwind + `document.activeElement`/`document.addEventListener('keydown')` (baris 158-183) |
| `src/components/BottomNav.tsx` | 102 | `BottomNav`, `TabName` | REWRITE_REQUIRED | HTML/Tailwind |
| `src/components/StorageNotice.tsx` | 95 | `StorageIssuePanel`, `SaveErrorBar` | REWRITE_REQUIRED | `document.createElement('a')`, `Blob`, `URL.createObjectURL` (baris 6-17) |
| `src/components/SyncBanner.tsx` | 50 | `SyncBanner`, `useOnline` | REWRITE_REQUIRED | `navigator.onLine` (baris 7), `window.addEventListener` (baris 11-15) |
| `src/screens/AuthScreen.tsx` | 236 | `AuthScreen` | REWRITE_REQUIRED | Form HTML/Tailwind; `import.meta.env` (baris 7) |
| `src/screens/HomeScreen.tsx` | 189 | `HomeScreen` | REWRITE_REQUIRED | HTML/Tailwind |
| `src/screens/TasksScreen.tsx` | 190 | `TasksScreen` | REWRITE_REQUIRED | HTML/Tailwind |
| `src/screens/TaskDetailScreen.tsx` | 140 | `TaskDetailScreen` | REWRITE_REQUIRED | HTML/Tailwind |
| `src/screens/TaskFormScreen.tsx` | 173 | `TaskFormScreen` | REWRITE_REQUIRED | HTML/Tailwind; `crypto.randomUUID` untuk draft |
| `src/screens/ScheduleScreens.tsx` | 392 | `ScheduleScreen`, `ClassDetailScreen`, `ClassFormScreen` | REWRITE_REQUIRED | HTML/Tailwind; `crypto.randomUUID` |
| `src/screens/MoneyScreens.tsx` | 971 | 11 komponen layar | REWRITE_REQUIRED | HTML/Tailwind; `crypto.randomUUID` (4x); 12 import internal |
| `src/screens/ProfileScreens.tsx` | 523 | 7 komponen layar | REWRITE_REQUIRED | HTML/Tailwind; `crypto.randomUUID` |

Ringkasan: 14 REUSABLE, 4 ADAPTABLE, 5 WEB_ONLY, 15 REWRITE_REQUIRED (total 38 file).

Catatan: `src/store/store.tsx` adalah satu-satunya file React yang diharapkan dapat dibawa ke native setelah dependency injection; semua komponen/screens adalah lapisan UI web yang perlu ditulis ulang memakai primitif React Native.

## 4. Dependency mapping

### 4.1 Graf import internal (skrip DFS, seluruh 38 file)

- **Siklus: tidak ada** (DFS tidak menemukan back-edge).
- Fan-in tertinggi:
  - `src/types.ts`: 16
  - `src/store/store.tsx`: 12
  - `src/components/ui.tsx`: 11
  - `src/lib/router.ts`: 8
  - `src/components/Icon.tsx`: 8
  - `src/lib/finance.ts`: 7
  - `src/lib/auth/types.ts`: 6
  - `src/lib/format.ts`: 6
  - `src/lib/id.ts`: 5
- Lapisan import aktual:
  - `types.ts` (tanpa import internal)
  - `lib/*` murni -> `types.ts`, `./id`, `./finance`
  - `lib/auth/*` -> `auth/types.ts`; `auth/index.ts` -> `auth/firebase.ts`, `auth/preview.ts`; `auth/preview.ts` -> `storage.ts`
  - `store/store.tsx` -> `access`, `auth`, `auth/types`, `commit`, `demo`, `id`, `storage`, `types`
  - `components/*` -> `ui.tsx`, `Icon.tsx`, `store.tsx`, `storage.ts`, `commit.ts`
  - `screens/*` -> `store.tsx` + beberapa `lib/*` + `components/*`
  - `App.tsx` -> semua screens + store + theme + components
  - `main.tsx` -> `App.tsx`

Diagram kondisi saat ini (ASCII):

```text
index.html
  └─ src/main.tsx (react-dom/client)
       └─ src/App.tsx
            ├─ src/store/store.tsx
            │    ├─ src/lib/storage.ts ──► localStorage (manxtask.v2 / v1 / backups)
            │    ├─ src/lib/auth/index.ts ──► src/lib/auth/firebase.ts ──► firebase/app + firebase/auth (dynamic import, browserLocalPersistence)
            │    │                           └─► src/lib/auth/preview.ts ──► localStorage (manxtask.preview-session)
            │    ├─ src/lib/commit.ts (applyCommit, guardOwnership, diffOperations)
            │    ├─ src/lib/demo.ts
            │    ├─ src/lib/access.ts (scopeState)
            │    └─ src/types.ts
            ├─ src/lib/router.ts ──► window.location.hash / hashchange
            ├─ src/theme/useTheme.tsx ──► window.matchMedia + document.documentElement
            ├─ src/components/ui.tsx ──► src/store/store.tsx (Snackbar)
            ├─ src/components/{StorageNotice,SyncBanner,BottomNav,Icon}.tsx
            ├─ src/screens/*.tsx ──► useStore() + src/lib/{finance,money,study,format,upsert,id} + components
            └─ src/theme/tokens.ts

Alur data:
  raw (semua akun) ──scopeState(uid)──► state (akun aktif) ──► screens
  screens.update(fn) ──► store.commit ──► applyCommit(raw, fn, {uid, save: saveState})
       ├─ sukses: raw/state = kandidat, antrean pending bertambah
       └─ gagal: raw/state tetap, pendingRef = kandidat, SaveErrorBar tampil + Coba lagi
```

### 4.2 Penggunaan API browser langsung

| API | Lokasi | Klasifikasi |
| --- | --- | --- |
| `window` | `src/App.tsx:142` (`scrollTo`), `src/components/SyncBanner.tsx:11-15`, `src/lib/router.ts:13-14`, `src/store/store.tsx:141,274-275`, `src/theme/useTheme.tsx:7-27` | WEB_ONLY |
| `document` | `src/App.tsx:85` (`title`), `src/App.tsx:115` (`getElementById('main')`), `src/components/StorageNotice.tsx:11` (`createElement('a')`), `src/main.tsx:6` (`getElementById('root')`), `src/components/ui.tsx:158-183` (focus trap/keydown), `src/theme/useTheme.tsx:24` (`classList`) | WEB_ONLY |
| `localStorage` | `src/lib/storage.ts:11-12,54-109`; `src/lib/auth/preview.ts:40-46` (3 referensi masing-masing) | WEB_ONLY |
| `sessionStorage` | tidak dipakai | - |
| `navigator.onLine` | `src/components/SyncBanner.tsx:7` | WEB_ONLY |
| `location` / hash routing | `src/lib/router.ts:10,13,19`; `src/lib/auth/firebase.ts:49` (`location.hostname`) | WEB_ONLY |
| DOM events | `src/lib/router.ts:13` (`hashchange`), `src/components/SyncBanner.tsx:11-15` (`online`/`offline`), `src/components/ui.tsx:181` (`keydown`), `src/theme/useTheme.tsx:14-19` (`matchMedia change`) | WEB_ONLY |
| `import.meta.env` | `src/lib/auth/index.ts:60`; `src/screens/AuthScreen.tsx:7` | Vite only |
| `crypto.randomUUID` | `src/lib/id.ts:2`; `src/lib/auth/preview.ts`; `src/screens/MoneyScreens.tsx` (4x); `src/screens/ProfileScreens.tsx`; `src/screens/ScheduleScreens.tsx`; `src/screens/TaskFormScreen.tsx` | Perlu `uid()`/polyfill di RN |
| `Intl` | `src/lib/format.ts:1` (`Intl.NumberFormat('id-ID')`); `src/store/store.tsx:59` (`Intl.DateTimeFormat().resolvedOptions().timeZone`) | Perlu verifikasi Hermes |
| `setTimeout`/`setInterval` | `src/store/store.tsx:141,274-275` | RN setara via `globalThis` |
| `Blob`/`URL.createObjectURL` | `src/components/StorageNotice.tsx:9-15` | WEB_ONLY |
| `matchMedia` | `src/theme/useTheme.tsx:7-19` (4 referensi) | WEB_ONLY |
| `scrollIntoView` | `src/App.tsx` (skip link, 2 referensi) | WEB_ONLY |
| `react-dom/client` | `src/main.tsx:2` | WEB_ONLY |
| Firebase dynamic import | `src/lib/auth/firebase.ts:43,44,67,99,109,133,142` | SDK web |

### 4.3 Dependency eksternal

| Paket | Versi | Dipakai oleh | Portabilitas |
| --- | --- | --- | --- |
| `react` | ^19.3.1 | semua komponen, store, router, theme | Kompatibel RN |
| `react-dom` | ^19.3.1 | `src/main.tsx` | Web hanya |
| `firebase` | ^13.5.1 | `src/lib/auth/firebase.ts` (namespace `firebase/app`, `firebase/auth`) | Perlu adapter RN (persistence native) |
| `vite` | ^8.4.4 | dev server/build | Tooling web |
| `@vitejs/plugin-react` | ^6.3.1 | `vite.config.ts` | Tooling web |
| `tailwindcss` + `@tailwindcss/vite` | ^4.3.5 | `src/index.css` + class JSX | Web hanya |
| `typescript` | ^7.0.2 | pemeriksaan tipe | Tooling |
| `@types/react`, `@types/react-dom` | ^19.3.x | tipe | Tooling |

Tidak ada dependency baru yang ditambahkan pada Phase 5A.

### 4.4 Duplikasi, coupling, dan side effect

- Duplikasi:
  - `Row` didefinisikan 3 kali: `src/screens/TaskDetailScreen.tsx:126`, `src/screens/MoneyScreens.tsx` (helper `Row` di akhir file), `src/screens/ScheduleScreens.tsx:386`.
  - `capitalize` 3 kali: `HomeScreen.tsx`, `TasksScreen.tsx`, `TaskDetailScreen.tsx`.
  - `initials` di `ProfileScreens.tsx:511`.
  - Logika toggle status tugas di 3 layar (`HomeScreen`, `TasksScreen`, `TaskDetailScreen`).
  - Nilai warna/tipografi diduplikasi antara `src/theme/tokens.ts` dan `src/index.css`.
- Coupling:
  - `src/components/ui.tsx` mengimpor `../store/store` (karena `Snackbar`), sehingga komponen UI dasar terikat pada store aplikasi.
  - `src/components/StorageNotice.tsx` mengimpor store dan storage.
  - `src/lib/auth/preview.ts` mengimpor `src/lib/storage.ts` hanya untuk `SESSION_KEY`.
  - `src/store/store.tsx` adalah hub dengan 12 pemakai; mengubah bentuk `StoreValue` berdampak luas.
  - `src/screens/MoneyScreens.tsx` 971 baris berisi 11 layar dengan 12 import internal; `ProfileScreens.tsx` 523 baris (7 layar); `ScheduleScreens.tsx` 392 baris (3 layar).
- Side effect yang menghambat pengujian:
  - `StoreProvider` memanggil `loadState()` dan `createAuthAdapter()` di initializer `useState` (baris 67, 74); tidak dapat diinjeksi dari tes.
  - `storage.ts` dan `preview.ts` memakai `localStorage` global langsung.
  - `AuthScreen.tsx:7` membaca `import.meta.env` di level modul.
  - `useTheme.tsx` mengubah `document.documentElement.classList`; `Snackbar`/`useNow` memakai `window.setTimeout/setInterval`.
  - `MoneyScreens`, `ProfileScreens`, `ScheduleScreens`, `TaskFormScreen`, `preview.ts` memanggil `crypto.randomUUID` langsung alih-alih `src/lib/id.ts` (fallback tidak terpakai di sana).
  - Tidak ada dependency injection untuk clock, ID generator, atau storage.

## 5. Technical debt dan risk register

Prioritas: P0 = risiko kehilangan data, kebocoran akun, salah saldo; P1 = menghambat fungsi utama/migrasi; P2 = maintainability/kualitas; P3 = improvement opsional.

| ID | Item | Prioritas | Bukti | Dampak | Rekomendasi |
| --- | --- | --- | --- | --- | --- |
| TD-01 | Storage sinkron `saveState(): boolean` terikat localStorage; native storage asinkron | P1 | `src/store/store.tsx:156`, `src/lib/storage.ts:109` | Menghambat migrasi RN; transaksi asinkron butuh state "menyimpan" | Perkenalkan `StorageRepository` async (`load/save`), adapter web wrap fungsi lama |
| TD-02 | `createAuthAdapter()` dipanggil langsung dalam store; mode dibaca dari `import.meta.env` | P1 | `src/store/store.tsx:74`, `src/lib/auth/index.ts:60` | Store tidak dapat diuji dengan adapter palsu; Vite-specific | Injeksi `AuthAdapter`/config ke store |
| TD-03 | `localStorage` langsung di `storage.ts` dan `auth/preview.ts` | P1 | `src/lib/storage.ts:11-12`, `src/lib/auth/preview.ts:40-46` | Tidak bisa dipakai di RN | Ganti dengan `KeyValueStore` adapter |
| TD-04 | `browserLocalPersistence` + cek `location.hostname` di adapter Firebase | P1 | `src/lib/auth/firebase.ts:49,55` | Firebase JS SDK di RN butuh persistensi AsyncStorage dan tidak punya `location` | Implementasi `createReactNativeFirebaseAuth` di Phase 5B/C atau abstraksi persistence |
| TD-05 | Validasi dan mutasi tersebar di layar; use case tidak dapat diuji tanpa React | P2 | `TaskFormScreen.tsx:32-88`, `MoneyScreens.tsx:276-321,825-845,892-911`, `ScheduleScreens.tsx:256-300` | Regresi UI hanya teruji lewat browser | Ekstrak command builder murni per modul (lihat `ARCHITECTURE.md`) |
| TD-06 | `crypto.randomUUID` dipanggil langsung di 5 layar/adapter | P2 | `grep`: `MoneyScreens` (4), `ProfileScreens`, `ScheduleScreens`, `TaskFormScreen`, `auth/preview.ts` | Fallback `src/lib/id.ts` tidak terpakai; RN/Hermes mungkin tidak menyediakan `crypto` | Ganti dengan `uid()` dari `src/lib/id.ts` |
| TD-07 | `MoneyScreens.tsx` 971 baris (11 layar), `ProfileScreens.tsx` 523 (7), `ScheduleScreens.tsx` 392 (3) | P2 | `wc -l` | Sulit ditinjau, diuji, dan dipindahkan |
| TD-08 | Duplikasi `Row`, `capitalize`, logic toggle task, `initials` | P2 | lokasi di bagian 4.4 | Perubahan harus dilakukan berkali-kali | Pindahkan ke komponen/helper bersama saat split layar |
| TD-09 | Nilai warna/tipografi diduplikasi TS (`tokens.ts`) dan CSS (`index.css`) | P2 | 29 warna TS vs 30 variabel CSS per tema | Drift token web/native | Jadikan TS satu-satunya sumber atau generate CSS vars dari TS |
| TD-10 | `useTheme` bergantung DOM class + `matchMedia` | P2 | `src/theme/useTheme.tsx:15-28` | Tidak bisa dipakai RN | Pakai `useColorScheme` dari react-native di adapter native; pisahkan resolusi tema (`resolveTheme` sudah murni) |
| TD-11 | `AuthScreen.tsx:7` membaca `import.meta.env` di level modul | P2 | baris 7 | Vite-specific | Pindahkan nilai ke config yang diinjeksi |
| TD-12 | `Intl` di `format.ts`/`store.tsx` belum diuji di Hermes | P2 | `src/lib/format.ts:1`, `src/store/store.tsx:59` | Format Rupiah/zona waktu bisa berbeda di Android | Verifikasi di Expo/Hermes; fallback manual jika perlu |
| TD-13 | Pengingat belum menjadwalkan notifikasi (REM-01..REM-08) | P2 | `ProfileScreens.tsx:230-278` hanya minta izin + preferensi | Fitur PRD belum berfungsi | Implementasi expo-notifications di tahap native; dokumentasikan |
| TD-14 | Tidak ada lint/format/CI | P2 | `npm run lint` -> Missing script | Kualitas statis terbatas pada `tsc` | Tambah eslint/CI bila disetujui (tidak ditambahkan sekarang) |
| TD-15 | Pesan reset kata sandi untuk email belum terdaftar di emulator | P3 | `src/lib/auth/types.ts:42` (maps `auth/user-not-found` -> "Email atau kata sandi salah.") | Pesan kurang tepat konteks reset | Pesan khusus reset di Phase 5B |
| TD-16 | `ReminderScreen.ask` tanpa try/catch | P3 | `src/screens/ProfileScreens.tsx:233-241` | Potensi unhandled rejection bila `requestPermission` gagal | Bungkus try/catch |
| TD-17 | `replaceRaw` mengabaikan hasil `saveState` | P3 | `src/store/store.tsx:91-95` | Penulisan profil sesi bisa gagal tanpa notice | Set `storageIssue` bila gagal |
| TD-18 | Tombol hapus transaksi/tugas menavigasi walau commit gagal | P3 | `TransactionDetailScreen` baris 478-486, `TaskDetailScreen.remove` | UI kembali ke daftar, error bar tetap tampil | Navigasi hanya bila `saved` atau tampilkan error di layar |
| TD-19 | `src/components/ui.tsx` mengimpor store (Snackbar); `StorageNotice` mengimpor store | P2 | import graph | Reusability komponen menurun | Pisahkan Snackbar container dari primitif UI |

### 5.1 NOT TESTED yang dibawa dari Phase 4

| Item | Status | Prioritas | Catatan |
| --- | --- | --- | --- |
| Firebase Authentication produksi | NOT TESTED | P1 | Tidak memakai proyek/kredensial produksi; perlu proyek uji nyata sebelum rilis |
| Google Sign-In | NOT TESTED / belum diimplementasikan | P2 | Tombol disabled dengan keterangan "Google belum tersedia pada build ini" |
| Firestore Security Rules | NOT TESTED | P0 untuk rilis | Backend belum ada; aturan belum dapat diuji |
| Sinkronisasi Firestore | NOT TESTED / belum diimplementasikan | P1 | Hanya antrean pending lokal |
| Notifikasi Android (REM-01..REM-08) | NOT TESTED / belum ada fitur | P2 | expo-notifications belum ada |
| TalkBack | NOT TESTED | P2 | Butuh perangkat/simulator Android |
| Perangkat Android fisik | NOT TESTED | P1 | Belum ada APK/Expo project |
| Lint | NOT TESTED / NOT CONFIGURED | P3 | Tidak ada script lint |

## 6. Temuan berdasarkan source aktual (ringkasan)

1. Seluruh logika domain inti (`types`, `money`, `finance`, `study`, `migrate`, `demo`, `commit`, `access`, `upsert`, `format`, `id`, `auth/types`) dapat dipakai ulang di React Native tanpa DOM, localStorage, React, atau Firebase.
2. Tidak ada siklus import internal.
3. Lapisan UI (15 file: 10 screens, 5 components, App, main, index.css, theme hook, vite-env) sepenuhnya web-only dan harus ditulis ulang untuk native.
4. Titik yang paling menghambat migrasi adalah storage sinkron dan auth adapter yang langsung memakai `localStorage`, `import.meta.env`, `browserLocalPersistence`, dan `location`.
5. State management Context saat ini memadai untuk skala aplikasi (1 provider, 278 baris, 12 pemakai) dan dapat dipertahankan pada Phase 5B.
6. Design token universal sudah ada di `src/theme/tokens.ts` (29 warna/tema, spacing, radius, ukuran komponen), tetapi tipografi masih berupa CSS `@theme` di `src/index.css` dan nilainya diduplikasi dari TS.
7. Technical debt kritis untuk migrasi (P1): TD-01, TD-02, TD-03, TD-04. Tidak ada temuan P0 baru pada sumber saat ini; P0 hanya berlaku untuk keamanan backend yang belum dibuat (Firestore Rules).

## 7. Batas audit

- Klasifikasi portabilitas berdasarkan pembacaan source dan simulasi browser; belum ada runtime React Native/Expo yang tersedia, sehingga perilaku `Intl`, `crypto.randomUUID`, dan persistensi Firebase di Hermes belum diuji.
- Hasil pengujian sebelumnya tetap berlaku untuk commit baseline ini; baseline verification dijalankan ulang pada bagian 12. Hasil lama tidak dipakai otomatis untuk perubahan setelah commit ini.

## 8. Pembaruan setelah Phase 5B

Audit di atas adalah kondisi baseline `9c6d0f0`. Phase 5B mengimplementasikan Langkah 1-7 pada `PHASE5_IMPLEMENTATION_PLAN.md`; bukti lengkap ada di `PHASE5B_REPORT.md`.

Perubahan yang menjawab temuan audit:
- Domain murni sudah berada di `src/core/` (23 file) dan bebas dari React/DOM/Firebase/localStorage/`import.meta.env`; `src/application/` (2 file) hanya bergantung pada `src/core/`.
- Adapter web dipindah ke `src/infrastructure/web/`: `storageRepository.ts` (load/save/migrasi/backup + `webStorageRepository`), `keyValueStore.ts`, `router.ts`, `auth/{index,firebase,preview}.ts`.
- `planCommit` murni dipisahkan dari persistensi (`src/core/commit.ts`); `CommitQueue` (`src/application/commitQueue.ts`) menyediakan serialisasi commit, generation sesi, retry berbasis intent, dan guard data rusak. 13 skenario concurrency wajib lulus di `tests/phase5b.test.ts`.
- `StorageRepository` + `KeyValueStore` port ada di `src/application/ports.ts`; web memakai `localStorage`, preview auth memakai `KeyValueStore`, sehingga shared core tidak menyentuh storage browser.
- Workflow aplikasi diekstrak ke 7 file command builder di `src/core/commands/`.
- Token universal: `typography` dan `elevation` ditambahkan ke `src/core/theme/tokens.ts`; `tests/tokens.test.ts` memastikan `tokens.ts` dan `src/index.css` tidak drift.
- Pemeriksaan batas otomatis: `scripts/check-boundaries.mjs` (49 file TS/TSX, 0 siklus; terdaftar di `npm test`).
- Matrix portabilitas terbaru: 25 REUSABLE, 4 ADAPTABLE, 6 WEB_ONLY, 14 REWRITE_REQUIRED (+1 CSS web-only) dari 49 file TS/TSX. Rincian per file ada di `PHASE5B_REPORT.md` bagian 6.
- TD-01, TD-02, TD-03, TD-05, TD-06, TD-09, TD-17 selesai; TD-04 (persistensi Firebase native), TD-07, TD-08 (sisa), TD-10, TD-11, TD-12, TD-13, TD-14, TD-15, TD-16, TD-18, TD-19 (sisa), TD-20, TD-21 masih terbuka. Daftar lengkap di `PHASE5B_REPORT.md` bagian 12.
- Seluruh NOT TESTED Phase 4 (Firebase produksi, Google Sign-In, Firestore Rules/sync, notifikasi Android, TalkBack, lint) tetap NOT TESTED. Perangkat Android fisik sudah **USER-VERIFIED PASS** pada Phase 5C via Expo Go (lihat `PHASE5C_REPORT.md`).

## 8.1 Risk register setelah Phase 5C (24 Desember 2026)

| ID | Risiko | Prioritas | Bukti | Dampak | Mitigasi / rekomendasi |
| --- | --- | --- | --- | --- | --- |
| TD-22 | JDK, Android SDK, adb, Android Studio, dan emulator tidak tersedia di mesin pengembangan | P1 | Environment audit Phase 5C: `ANDROID_HOME` kosong, `%LOCALAPPDATA%\Android\Sdk` tidak ada, `adb`/`emulator`/`sdkmanager` tidak ada, virtualisasi firmware `False` | Build APK/Gradle, `expo run:android`, emulator, dan uji install APK belum dapat dilakukan | Pengujian runtime memakai HP fisik + Expo Go. Untuk APK/development build perlu JDK + Android SDK (dengan persetujuan) atau EAS Build pada tahap berikutnya |
| TD-23 | Expo Go hanya mendukung satu versi SDK pada satu waktu | P2 | Expo SDK 59 beta changelog: Expo Go Play Store/App Store tetap SDK 58 sampai awal Januari 2027, lalu update ke SDK 59 | Setelah Expo Go store update ke SDK 59, proyek SDK 58 dapat membutuhkan development build atau upgrade SDK | Gunakan development build/EAS atau upgrade SDK dengan persetujuan sebelum Expo Go berhenti mendukung SDK 58 |
| TD-24 | 3 moderate vulnerabilities pada `minimatch@10.2.6` (transitive) | P3 | `npm ls minimatch`: `expo@58.1.5 -> @expo/fingerprint@0.22.0 -> minimatch@10.2.6`; advisories GHSA-g3hv-75wg-m249 dan GHSA-c859-jr93-m5j4; `npm audit` mobile exit 1 (setelah M4C.1 total 7 findings; lihat TD-27) | Hanya tooling CLI/fingerprint; tidak masuk bundle Android (0 source di source map). Potensi DoS/perlambatan proses build atau salah pencocokan glob | Jangan jalankan `npm audit fix --force` (menurunkan Expo ke 52). Jangan proses glob/path tidak tepercaya. Monitor patch upstream `@expo/fingerprint` (0.22.0 masih meminta `minimatch: ^10.2.6`). Detail security review: `PHASE6A_M4C_SECURITY_REVIEW.md` |
| TD-25 | Persistensi dan autentikasi native belum nyata | P1 untuk produksi | `mobile/src/platform/memoryStorageRepository.ts`, `memoryAuth.ts` | Data hilang saat aplikasi ditutup; login memory tanpa password hanya development | Implementasi `StorageRepository` SQLite/AsyncStorage dan `AuthAdapter` Firebase native pada tahap berikutnya; build produksi sudah diblokir guard |
| TD-26 | Detail perangkat/screenshot runtime belum dicatat | P3 | Belum ada merek/model HP, versi Android, versi Expo Go, screenshot 14/14, atau nilai teks runtime | Bukti runtime mengandalkan konfirmasi pengguna + Metro log; tidak ada bukti visual tersimpan | Minta detail perangkat/screenshot bila diperlukan untuk arsip rilis |
| TD-27 | 11 advisory transitif pada `react-native-svg@15.16.0 -> css-select@5.2.2 -> css-what@6.2.2 / domutils@3.2.2`; `npm audit` mobile naik dari 3 moderate menjadi 7 findings (5 moderate, 2 high) | P3 (runtime tidak terjangkau) | `npm audit --json` dan `npm audit --omit=dev --json` identik (SHA-256 `5499793d...`): 7 findings dari 11 advisory unik (css-what 3 moderate; domutils 2 high + 4 moderate). Production sourcemap 1.405 source: 113 `react-native-svg`, **0** `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch`; production JS, `.hbc`, dan dev bundle juga 0 untuk package tersebut. `CategoryBreakdownChart.tsx` hanya imports `Svg`/`Circle`; root `react-native-svg` mengekspor stub CSS yang melempar error (`deprecated.tsx`), implementasi CSS hanya di subpaket `react-native-svg/css` yang tidak diimpor | `npm audit` exit 1 (tidak bisa dipakai sebagai gate `audit --audit-level=high` tanpa risk acceptance). Bila future code mengimpor `react-native-svg/css` atau memproses SVG/XML/CSS tidak tepercaya, DoS/stack overflow (high CVSS 7.5) dapat relevan. Tidak ada data exposure yang dilaporkan pada advisory | Architectural review menyetujui Opsi C (temporary risk acceptance). Static guard `scripts/check-svg-security.mjs` (diintegrasikan ke `scripts/check-boundaries.mjs`/`npm test`) hanya mengizinkan `Svg`/`Circle`, melarang `react-native-svg/css`, `SvgXml`, `SvgUri`, `SvgCss`, `SvgWithCss`, `LocalSvg`, `WithLocalSvg`, `inlineStyles`, dan named import lain. Negative tests 4/4 di `mobile/tests/svg-security-guard.test.ts`. Sourcemap M4C.2 tetap 0 package terdampak. Detail: `PHASE6A_M4C_SECURITY_REVIEW.md` dan `PHASE6A_M4C_RENDERING_FIX_REPORT.md` |
| TD-28 | Chart native tidak tampil pada physical Android M4C/M4C.1 dan tidak terdeteksi regression test | P2 sampai physical QA M4C.2 | User feedback M4C: "batang ke samping kanan, seperti progres bar"; feedback M4C.1: "Bar chart dan donut chart belum tampil". Physical QA M4C pertama: 83/96 PASS, 13 pending confirmation (bukan failed). ADB tidak tersedia sehingga tidak ada screenshot/logcat. Audit source: `CategoryBreakdownChart` M4C memakai `ProgressBar` horizontal; Metro M4C.1 berjalan sejak 10:04 sebelum commit M4C.1 10:56 dan sebelum `react-native-svg` dipasang tanpa restart `--clear`; fixture mengisi bulan sebelumnya sedangkan laporan default bulan berjalan; 123 tests hanya pure core tests tanpa render component | Visual chart tidak muncul / tidak terbaca pada perangkat; kepercayaan pengguna turun dan approval tertunda | M4C.2: clean restart Metro `--clear` (session `proc_3746fa5ca923`, `exp://192.168.18.21:8081`), hardening grouped vertical bar (grid numeric dp, stretch, flexShrink 0) dan donut (track `progressTrack`, dasharray string, dashoffset kondisional), dev `onLayout` diagnostics, route dev `/chartProbe` dengan production guard `__DEV__`, pesan fixture menyebut periode, hint dev laporan kosong, component render check `mobile/scripts/chart-render-check.mjs` (`npm run test:charts`), dan package.json script. Physical verification masih pending pengguna; lihat `PHASE6A_M4C_RENDERING_FIX_REPORT.md` bagian 11-12 |

Catatan: daftar TD-01..TD-19 di bagian 5 tetap berlaku sebagai kondisi baseline `9c6d0f0`; status penyelesaiannya ada di `PHASE5B_REPORT.md`. Risiko TD-04, TD-13, TD-14, TD-15, TD-16, TD-18, TD-20, TD-21 masih terbuka seperti tercatat di `PHASE5B_REPORT.md` bagian 12.

## 8.2 Pembaruan Phase 6A M4C (25 Desember 2026)

- `src/core/finance.ts` menambah shared analytics selectors (`monthlySummary`, `budgetProgress`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`, `monthlyReportData`) dan aggregate guards (`financialAggregateError`, `assertFinancialAggregates`, perluasan `assertWalletProjection` untuk total saldo + agregat bulanan/kategori).
- `src/core/money.ts` menambah `validateAmountMinor`; `src/core/id.ts` menambah `isValidMonthKey`; `src/core/format.ts` menambah `formatPercent`, `formatNet`, `monthShortName`.
- `src/core/commands/budgetCommands.ts` memvalidasi owner, periode, dan nominal; `src/core/commands/walletCommands.ts` memvalidasi tanggal transfer dan proyeksi agregat.
- `src/core/migrate.ts` menolak state persisted dengan saldo/agregat overflow sebagai corrupt tanpa menimpa data mentah.
- Filter `uid` opsional ditambahkan pada `transactionsOfMonth`, `budgetFor`, `budgetUsage`, `expenseByCategory`, `categoryName`; selector analitik baru selalu owner-scoped.
- Mobile menambah route `/budget`, `/budgetForm`, `/report` dan komponen `BudgetProgressCard`, `MonthlyReportSummary`, `FinancialTrendChart`, `CategoryBreakdownChart`, `CategoryBreakdownRow`. Tidak ada dependency baru; architecture boundary PASS 135 file, 0 siklus.
- Tidak ada perubahan pada `src/application/*` dan tidak ada duplikasi shared core di `mobile/`.
- Laporan lengkap: `PHASE6A_M4C_REPORT.md`; audit keuangan: `PHASE6A_M4_FINANCE_AUDIT.md` bagian 15.

## 8.3 Pembaruan Phase 6A M4C.1 Security Review (25 Desember 2026)

Audit dependency `react-native-svg@15.16.0` (setelah M4C.1) menyimpulkan:
- `npm audit` mobile: 7 findings (5 moderate, 2 high) yang berasal dari 11 advisory unik pada 3 leaf package (`css-what` 3 moderate, `domutils` 2 high + 4 moderate, `minimatch` 2 moderate). `npm audit --omit=dev` identik.
- **Tidak ada modul dengan advisory yang masuk Android bundle**: production sourcemap 1.405 source (113 `react-native-svg`, 0 `css-select`/`css-what`/`domutils`/`css-tree`/`minimatch`); production JS, `.hbc`, dan dev bundle 0 untuk package tersebut. Root `react-native-svg` hanya mengekspor stub CSS; implementasi CSS ada di subpaket `react-native-svg/css` yang tidak diimpor.
- `minimatch` hanya dipakai build-time oleh `@expo/fingerprint` pada Expo CLI dengan input proyek lokal, bukan input pengguna aplikasi.
- Rekomendasi: **temporary risk acceptance dengan pembatasan API (Opsi C)** dan monitoring upstream; tidak ada override dependency, tidak ada downgrade Expo, tidak ada `npm audit fix --force`. Jika kebijakan mengharuskan audit bersih, fallback adalah Opsi D (donut berbasis `View` tanpa `react-native-svg`), bukan override semver-major.
- Laporan lengkap: `PHASE6A_M4C_SECURITY_REVIEW.md`.

### 8.4 Pembaruan Phase 6A M4C.2 (25 Desember 2026)

- Physical Android QA M4C pertama: 83/96 PASS, 13 skenario belum dikonfirmasi (pending verification, bukan failed tests); user feedback "Bar chart dan donut chart belum tampil". ADB tidak tersedia sehingga tidak ada screenshot/logcat.
- Metro yang dipakai saat M4C.1 diserahkan berjalan sejak 10:04:09 sebelum commit M4C.1 (10:56:54) dan sebelum `react-native-svg` dipasang tanpa restart `--clear`. Metro kini di-restart bersih: session `proc_3746fa5ca923`, wrapper PID 7600, node Metro PID 672, `exp://192.168.18.21:8081`, dev bundle 6.834.063 bytes / 1554 modules.
- Chart hardening: `FinancialTrendChart` memakai grid numeric dp, `alignSelf: 'stretch'`, `flexShrink: 0`, `testID`, dan `onLayout` diagnostic dev; `CategoryBreakdownChart` memakai track `progressTrack`, `strokeDasharray` string, `strokeDashoffset` kondisional, `testID`, dan `onLayout` diagnostic dev. `BudgetProgressCard` tidak diubah.
- Development probe `/chartProbe` (production guard `__DEV__`) dan pesan fixture dengan periode aktual ditambahkan.
- Static SVG security guard `scripts/check-svg-security.mjs` diintegrasikan ke `scripts/check-boundaries.mjs`; negative tests `mobile/tests/svg-security-guard.test.ts` 4/4 PASS.
- Component rendering check `mobile/scripts/chart-render-check.mjs` (`npm run test:charts`) memverifikasi wiring `ReportScreen`, bar heights 140/14/8/6 dp, 4 circle donut, light/dark, empty, one/many category, invalid data, large amount.
- Verifikasi: web 69/69; boundary 136 file 0 siklus; SVG guard 86 file 0 pelanggaran; Auth 15/15; mobile tests 127/127; chart render check PASS; mobile tsc 0; Expo Doctor 20/20; `expo install --check` up to date; Android export exit 0 (`entry-b5f9983ff4d9e220ddbeb7a04ea75b93.hbc`, 3.119.766 bytes); smoke 14/14; mobile npm audit tetap 7 vulnerabilities (5 moderate, 2 high).
- Status M4C tetap **WAITING USER VERIFICATION / NO-GO FOR FINAL APPROVAL** sampai physical Android QA M4C.2 (13 item pending + targeted visual regression QA) dikonfirmasi pengguna. Detail: `PHASE6A_M4C_RENDERING_FIX_REPORT.md`.

### 8.5 Pembaruan Phase 6A M4C.3 dan MuMuPlayer (26 Desember 2026)

- Primary QA device dipindahkan dari Redmi 10C ke **MuMuPlayer** (`127.0.0.1:16384`, instance `MuMuPlayerGlobal-12.0-0`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7 versionCode 472). MuMuPlayer 5.30.2.3616 di `D:\Program Files\Netease\MuMuPlayerGlobal-12.0`, hypervisor `C:\Program Files\MuMuVMMVbox`, cpu 6, memory 4 GB, adb host port 16384 -> guest 10.0.2.15. Redmi 10C tetap historical physical evidence; physical APK validation tetap release gate.
- Perbaikan accessibility M4C.3: hook `useResponsiveLayout()` (`compact = fontScale > 1.05 || width < 380`) di `mobile/src/theme/responsive.ts`; stacking satu kolom pada `MonthlyReportSummary.SummaryRow`, `BudgetProgressCard.AmountRow` dan blok persentase, `CategoryBreakdownRow`, baris total `CategoryBreakdownChart`, serta kartu dompet di `(tabs)/money.tsx`; nominal compact memakai `numberOfLines={1}` + `adjustsFontSizeToFit` + `minimumFontScale={0.85}`; nominal non-compact `flexShrink: 0`; pusat donut `paddingHorizontal: 8` + `maxWidth: 146`; `FinancialTrendChart` memakai lebar sumbu Y 112 dp saat font besar dan hanya 3 label sumbu X (2 bila plot < 240 px), daftar nominal mingguan tetap lengkap. Tidak ada perubahan pada formula, shared selectors, financial integrity guards, design tokens, atau dependency.
- Runner `mobile/e2e/`: pemilihan perangkat eksplisit (`--serial=`/`ANDROID_SERIAL`), pengelompokan transport aman (tidak menggabungkan dua emulator/perangkat hanya karena model/device sama), `deviceType` (`emulator`/`physical`), identitas emulator, metadata `git` (`head`, `dirty`, `statusShort`, `diffSha256`), evidence run-scoped `runs/<deviceType>/<runId>`, parameter launcher resmi Expo SDK 58 untuk menyembunyikan tombol "Tools" Expo Go, retry/restore `try/finally`, dan screenshot dari snapshot `collectScroll`.
- Hasil MuMuPlayer: `smoke` 10 PASS/0 FAIL/3 visual NV (`smoke-2026-12-26T16-40-36-132Z.json`); `m4c-chart fixture` 24 PASS/0 FAIL/3 visual NV (`m4c-chart-fixture-2026-12-26T16-48-06-596Z.json`); suite m4c lain 55 PASS/0 FAIL/10 visual NV; `a11y-chart` 12 case 142 PASS/0 FAIL/12 visual NV. Total latest per kasus/suite: **207 PASS, 0 FAIL, 25 visual NV**; seluruh visual diinspeksi Hermes vision dan PASS dengan catatan minor; 0 runtime error.
- Host regression final: web 69/69, native 127/127, auth 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0 (`entry-1f812047c862a4bc6c6ab24e2b2e23fa.hbc`, 3.121.824 bytes), boundary 137 file 0 siklus, SVG guard 0 pelanggaran, sourcemap 1.407 source / 113 `react-native-svg` / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C `react-native-svg@15.16.0` tetap berlaku).
- Laporan lengkap: `MUMUPLAYER_QA_INTEGRATION_REPORT.md` dan `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`; historical physical: `PHYSICAL_ANDROID_AUTOMATION_REPORT.md`.

### 8.6 Pembaruan Phase 6A M5 - Authentication UI, Branding, dan Final QA (27 Desember 2026)

- Branding: logo resmi `logo/ManxTask.png` (1254x1254, RGB, latar putih, SHA-256 `589a6acd...`) disalin byte-identik ke `mobile/assets/branding/logo-full.png`; `logo-mark.png` adalah crop monogram 891x576 (SHA-256 `cc7dcd5a...`), tanpa perubahan bentuk/warna. Komponen `BrandLogo` memakai static import Metro dan brand surface putih `colors.brandSurface`; token `brandSurface` ditambahkan di `src/core/theme/tokens.ts` dan `src/index.css`. Panduan: `BRAND_GUIDELINES.md`.
- Autentikasi native: route `/auth/login`, `/auth/register`, `/auth/forgot-password`; `mobile/src/features/auth/{authValidation.ts,AuthHeader.tsx}`. `createDevelopmentAuth()` tidak lagi memanggil `restoreSession` sehingga aplikasi mulai belum masuk. `NativeStoreProvider` menambah `sessionExpired`, `dismissSessionExpired`, `signOut`, `simulateSessionExpiry`, tetap memanggil `queue.setSession` pada perubahan auth. `_layout.tsx` memakai `Stack.Protected` (`!uid` untuk auth dengan `redirectTo="(tabs)"`, `Boolean(uid)` untuk protected routes dengan `redirectTo="auth/login"`), redirect effect, `SessionLoadingScreen` dengan logo, dan production guard fail closed tetap utuh.
- Profil/Pengaturan: tombol `Keluar` dengan konfirmasi Alert, info storage & sinkronisasi yang akurat, kartu branding `ManxTask` dengan `BrandLogo mark sm`, tombol dev simulasi sesi berakhir; `AppTabBar` label `numberOfLines={1}` + `adjustsFontSizeToFit` + `minimumFontScale={0.7}` untuk `Beranda` pada font besar.
- Runner `mobile/e2e/`: `appSession.mjs` (`ensureDevelopmentLogin`, `resetAppToBeranda`), `flows/auth.mjs` (core + branding), `resetAppToBeranda` dipakai flow smoke/m4c/a11y. Report menyimpan `deviceType`, `emulator`, `git.diffSha256`, `runId`.
- Verifikasi MuMuPlayer (run final bersih): auth core **22 PASS, 0 FAIL, 0 NV** (`auth-core-2026-12-27T05-32-28-734Z.json`); auth branding **16 PASS, 0 FAIL, 0 NV** (`auth-branding-2026-12-27T06-05-49-969Z.json`); total **38 PASS, 0 FAIL, 0 NV**, 0 runtime error. Targeted regression **13 PASS, 0 FAIL, 0 NV** (`regression-2026-12-27T05-51-54-493Z.json`); post-M5 smoke **10 PASS, 0 FAIL, 3 visual NV** (`smoke-2026-12-27T05-54-58-893Z.json`); M4C fixture **24 PASS, 0 FAIL, 3 visual NV** (`m4c-chart-fixture-2026-12-27T05-56-16-099Z.json`).
- Host final: web 69/69, boundary 144 file (50 src + 94 mobile/src) 0 siklus, SVG guard 94 file 0 pelanggaran, web tsc 0, web build exit 0 (`index-BntA4C1k.js` 374,68 kB, `index-IlUqqkJj.css` 29,18 kB), Auth Emulator 15/15, mobile tsc 0, native tests 127/127, Expo Doctor 20/20, expo install --check ok, Android export exit 0 (`entry-2a3e86b6be514f29d83e435d1317c644.hbc`, 3.143.990 bytes; logo-full & logo-mark SHA-256 identik original), chart render check PASS, node smoke 14/14, sourcemap 1.416 source / 113 react-native-svg / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan).
- Batasan: production auth (Firebase/Google Sign-In), SQLite, Firestore sync, notifikasi Android belum ada; aset Android branding final (icon 1024, adaptive icon, splash, notification icon, favicon) belum tersedia; physical APK validation tetap release gate.
- Laporan lengkap: `PHASE6A_M5_REPORT.md`, `BRAND_GUIDELINES.md`, `PHASE6A_FINAL_REPORT.md`.
- Final closure (27 Desember 2026): exclusive per-device ADB lock di `mobile/e2e/adb/deviceLock.mjs` (7/7 targeted tests PASS) mencegah dua runner mengendalikan device yang sama; visual verification `POC-07A/B/C` dan `VR-01/VR-02/VR-09` PASS terpisah dari automated assertion; keyboard visual NOT VERIFIED (MuMu IME height 0); evidence reconciliation lengkap di `PHASE6A_FINAL_REPORT.md` bagian 9.

### 8.8 Pembaruan Phase 6B M2-A - Profile Setup & Device Theme Preferences (27 Desember 2026)

- Port baru `DevicePreferences { themePreference }` dan `DevicePreferencesRepository { load, save }` di `src/application/ports.ts`; adapter development `mobile/src/platform/memoryDevicePreferences.ts`; `normalizeThemePreference` di `src/core/theme/tokens.ts`.
- `mobile/src/theme/ThemeProvider.tsx` kini menerima `preferences` dari `RootLayout`, berada di luar auth guard, dan memakai preferensi perangkat yang sama untuk login, Beranda, logout, dan pergantian akun. `AppState.settings.themePreference` tetap dipakai web untuk backward compatibility dan tidak dibaca/ditulis mobile (tidak ada dual source of truth). Persistence setelah process restart tetap Phase 7A.
- Route protected `/profileSetup` (`mobile/src/app/profileSetup.tsx`) memakai `saveProfile` (`src/core/commands/profileCommands.ts`, kini menolak nama kosong), `mobile/src/features/profile/profileState.ts` (`profileNeedsSetup`, `validateProfileDraft`, `studentTypeLabel`), dan entry `Edit profil` di `/settings`. Akun development lengkap tidak diarahkan onboarding; akun baru tanpa nama diarahkan ke `/profileSetup`; deep link tanpa sesi tetap ke login.
- Verifikasi host: web 69/69, mobile 138/138 (profile 5 + devicePreferences 6), boundary 147 file (50 src + 97 mobile/src) 0 siklus, SVG guard 97 file 0 pelanggaran, web tsc 0, mobile tsc 0, Expo Doctor 20/20, Android export exit 0 (`entry-d0b71e94861c88cbb994320c2c653a82.hbc`, 3.154.949 bytes).
- Verifikasi MuMuPlayer: `m2a-setup-2026-12-27T08-08-48-262Z.json` 23 PASS, 0 FAIL, 0 NV; `m2a-responsive-2026-12-27T08-17-05-667Z.json` 15 PASS, 0 FAIL, 0 NV (font 100/130/160/200, lebar 450 dp, restore environment); total 38 PASS, 0 runtime error.
- Laporan lengkap: `PHASE6B_M2_REPORT.md`.
