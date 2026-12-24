# PHASE5_IMPLEMENTATION_PLAN.md

Proyek: `D:\ManxTask`
Tanggal: 23 Desember 2026
Tahap: Phase 5A (rencana); Phase 5B (Langkah 1-7) sudah diimplementasikan
Baseline: commit `9c6d0f0dadbcbba6155b8cfa7a3a09d9962b5b10`, tag `phase-4-complete`, branch `phase-5/architecture-preparation`.

Status 24 Desember 2026: **Langkah 1-7 SELESAI** (commit `e0e1864`, `d946da5`, `58c0a92`, `03ec829`, `0d7b9f1`, `9c8e707`, `6583e63`), **Langkah 8 (Phase 5C) SELESAI**: scaffold Expo SDK 58, shared core integration, theme, komponen native, navigasi, composition root, dan smoke test dev sudah dibuat dan **USER-VERIFIED PASS** pada HP Android fisik via Expo Go; tag `phase-5c-complete` dibuat (`PHASE5C_REPORT.md`, `PHASE5C_CHECKPOINT.md`). Build APK/Gradle, SQLite persistence, Firebase Authentication native, dan notifikasi tetap belum dikerjakan. **Langkah 9 BELUM** (menunggu keputusan Phase 5D/6A). Bukti Phase 5B: `PHASE5B_REPORT.md`.

Catatan path: path `src/lib/*`, `src/types.ts`, dan `src/theme/tokens.ts` di bawah adalah kondisi baseline `9c6d0f0` sebelum perpindahan; struktur aktual setelah Phase 5B adalah `src/core/`, `src/application/`, `src/infrastructure/web/`, dan `src/store/` (lihat `PHASE5B_REPORT.md` bagian 2).

Rencana ini mengikuti urutan aman: memindahkan dan menegaskan batas domain terlebih dahulu, lalu mengekstrak use case, lalu menyiapkan adapter asinkron, dan baru setelah itu membuat proyek Expo. Setiap langkah adalah satu commit terpisah pada branch sehingga dapat di-rollback dengan `git revert`.

## 1. Ringkasan urutan

| Fase | Langkah | Kompleksitas | Persetujuan dibutuhkan |
| --- | --- | --- | --- |
| 5A | 0. Baseline Git, audit arsitektur, dokumen rencana | S (selesai) | Sudah disetujui untuk baseline Git |
| 5B | 1. Pindahkan domain murni ke `src/core/` | S | Ya sebelum mulai 5B |
| 5B | 2. Pecah `applyCommit` menjadi `planCommit` (murni) + penulisan | S | Ya |
| 5B | 3. Port konfigurasi auth berbasis objek (tanpa `import.meta.env`) | S/M | Ya |
| 5B | 4. Ekstrak command builder per modul + tes murni | M | Ya |
| 5B | 5. `StorageRepository` async dan store siap asinkron | M | Ya |
| 5B | 6. Token tema universal (warna + tipografi) dan tes sinkronisasi TS/CSS | S | Ya |
| 5B | 7. Preview auth memakai `KeyValueStore` port | S | Ya |
| 5C | 8. Scaffold Expo + adapter native (SQLite, router, auth) | L | Ya, terpisah |
| 5D | 9. Sinkronisasi Firestore + Security Rules | L | Ya, terpisah |

## 2. Langkah detail

### Langkah 1 - Pindahkan domain murni ke `src/core/` (tanpa perubahan perilaku)

File yang dipindahkan (isi tidak diubah dulu):
- `src/types.ts` -> `src/core/types.ts`
- `src/lib/money.ts` -> `src/core/money.ts`
- `src/lib/finance.ts` -> `src/core/finance.ts`
- `src/lib/study.ts` -> `src/core/study.ts`
- `src/lib/migrate.ts` -> `src/core/migrate.ts`
- `src/lib/demo.ts` -> `src/core/demo.ts`
- `src/lib/commit.ts` -> `src/core/commit.ts`
- `src/lib/access.ts` -> `src/core/access.ts`
- `src/lib/upsert.ts` -> `src/core/upsert.ts`
- `src/lib/format.ts` -> `src/core/format.ts`
- `src/lib/id.ts` -> `src/core/id.ts`
- `src/theme/tokens.ts` -> `src/core/theme/tokens.ts`

File yang hanya diganti import-nya: seluruh `src/screens/*`, `src/components/*`, `src/store/store.tsx`, `src/lib/storage.ts`, `src/lib/auth/*`, `src/App.tsx`, `tests/*.ts`.

Alasan: satu batas tegas untuk domain, dapat diperiksa otomatis (tidak boleh mengimpor React/DOM/Firebase/localStorage), dan memudahkan pemakaian ulang di Expo.

Acceptance criteria:
- `npm test` -> 37 tes, 37 lulus, 0 gagal.
- `npx tsc -b` exit 0; `npm run build` exit 0; `npm audit` 0 vulnerabilities.
- Pemeriksaan statis `src/core/**` tidak menemukan `react`, `react-dom`, `firebase`, `window`, `document`, `localStorage`, `import.meta.env`.
- Tidak ada perubahan teks UI atau perilaku.

Regression testing: seluruh suite + sapuan browser 240 pemeriksaan (skrip yang sama dengan Phase 4).

Rollback: `git revert <commit>`; folder `src/lib` dan `src/types.ts` kembali seperti baseline.

Estimasi: S (1-2 jam).

### Langkah 2 - Pecah `applyCommit` menjadi `planCommit` + penulisan

File: `src/core/commit.ts`, `tests/phase4.test.ts`, `tests/core.test.ts`.

Perubahan:
- Tambah `planCommit(base, mutate, uid): CommitResult` yang hanya menghitung kandidat, guard kepemilikan, dan operasi pending tanpa menulis.
- `applyCommit(base, mutate, { uid, save })` menjadi pembungkus `planCommit` + `save(candidate)`.
- `CommitResult` tetap sama.

Alasan: native storage asinkron; Application layer perlu menunggu `repository.save()` sebelum menetapkan state committed, tanpa mengubah logika domain.

Acceptance criteria:
- Tes baru membuktikan `planCommit` tidak memanggil storage dan mengembalikan kandidat + operasi yang sama dengan `applyCommit`.
- 37 tes lama tetap lulus.

Rollback: revert commit; `applyCommit` lama tetap utuh.

Estimasi: S.

### Langkah 3 - Port konfigurasi auth tanpa `import.meta.env`

File: `src/lib/auth/index.ts` (atau `src/application/authConfig.ts` setelah Langkah 1/2), `src/store/store.tsx`, `src/vite-env.d.ts`, `tests/auth.emulator.test.ts`, `tests/phase4.test.ts`.

Perubahan:
- Definisi `AuthRuntimeConfig` (`prod`, `mode`, `emulatorRequested`, `firebase?`) seperti di `ARCHITECTURE.md` bagian 5.
- `createAuthAdapterFromConfig(config: AuthRuntimeConfig)` berisi seluruh logika saat ini (mode eksplisit, production guard, config error, demo label).
- `createAuthAdapter(env = import.meta.env)` menjadi adapter web kecil yang membentuk `AuthRuntimeConfig` dari env Vite (tetap ada untuk kompatibilitas).
- Store menerima config/adapter (bisa via props provider atau default web).
- `AuthScreen.tsx:7` tidak lagi membaca `import.meta.env` langsung.

Alasan: `import.meta.env` hanya ada di Vite; React Native/Expo tidak menyediakan bentuk yang sama.

Acceptance criteria:
- Tes unit untuk `createAuthAdapterFromConfig` dengan matriks: dev tanpa config, `VITE_AUTH_MODE=preview`, `VITE_AUTH_MODE=firebase`, produksi tanpa config, produksi emulator, produksi project demo, produksi config parsial, produksi config valid, mode tidak dikenal.
- 15 tes Auth Emulator tetap lulus; browser login emulator tetap berfungsi.
- Pesan configuration error tidak memuat nilai apiKey.

Rollback: revert commit; `createAuthAdapter(env)` lama kembali.

Estimasi: S/M.

### Langkah 4 - Ekstrak command builder per modul

Folder usulan: `src/core/commands/`. Satu modul per commit kecil:

| Sub-langkah | File usulan | Fungsi | Acceptance |
| --- | --- | --- | --- |
| 4a | `taskCommands.ts` | `saveTask`, `toggleTaskDone`, `deleteTask` | Tes murni: buat/edit/toggle/delete, ID draf tetap, payload pending; browser alur tugas |
| 4b | `subjectCommands.ts` | `saveSubject`, `toggleSubjectArchive`, `deleteSubject` | Tes murni arsip/hapus |
| 4c | `scheduleCommands.ts` | `saveClass`, `deleteClass` | Tes murni validasi jam/benturan di layer form tetap |
| 4d | `transactionCommands.ts` | `saveTransaction`, `deleteTransaction`, `toggleCategoryArchive`, `deleteCategory` | Tes murni saldo/laporan setelah edit/hapus |
| 4e | `walletCommands.ts` | `saveOpeningBalance`, `transfer` | Tes murni saldo awal + transfer, metadata demo bertahan |
| 4f | `budgetCommands.ts`, `profileCommands.ts` | `saveBudget`, `saveProfile` | Tes murni |

Alasan: workflow saat ini tersebar di layar (`TaskFormScreen.tsx:32-88`, `MoneyScreens.tsx:276-321,825-845,892-911`, `ScheduleScreens.tsx:256-300`), tidak dapat diuji tanpa React, dan duplikat (toggle tugas di 3 layar).

Aturan:
- Command hanya murni: tidak memanggil store, `crypto.randomUUID` (pakai `draftId` yang diberikan), atau localStorage.
- Layar hanya mengumpulkan input, validasi field-level, dan memanggil `update((s) => command(s, input))`.
- Ownership guard, diff operasi pending, dan persistensi tetap di `applyCommit`/store.

Acceptance criteria tiap sub-langkah:
- Tes unit murni baru lulus.
- 37 tes lama tetap lulus.
- Browser regression untuk layar yang tersentuh: buat/edit/hapus, cek saldo/laporan, cek snackbar hanya saat sukses, cek 240 sapuan rute.
- Tidak ada perubahan perilaku UI.

Rollback: revert commit per sub-langkah; layar kembali ke logika inline.

Estimasi: M (total 6 sub-langkah).

### Langkah 5 - `StorageRepository` async dan store siap asinkron

File: `src/application/ports.ts`, `src/infrastructure/web/localStorageRepository.ts`, `src/store/store.tsx`, `src/components/StorageNotice.tsx`, `src/lib/storage.ts` (menjadi implementasi web), tes baru.

Perubahan:
- `StorageRepository` dengan `load/save/moveCorruptAside/backupText/corruptRaw` async.
- Adapter web membungkus fungsi `storage.ts` yang sudah ada (tanpa mengubah kunci `manxtask.*`).
- Store: `commit` menjadi async-aware. UI yang memanggil `update` dapat menerima `'saved' | 'failed'` setelah menunggu; selama menunggu, tombol submit dapat disabled.
- `SaveErrorBar` tetap menampilkan error setelah penulisan gagal; state committed tetap tidak berubah.
- Behavior yang sama persis di web (localStorage sinkron dibungkus `Promise.resolve`).

Alasan: `src/store/store.tsx:156` memakai `save: saveState` sinkron; native storage (expo-sqlite/AsyncStorage) asinkron.

Acceptance criteria:
- Semua 37 tes lulus.
- Tes unit repository web dengan fake localStorage lulus (kegagalan, kuota, backup, korup).
- Browser: gagal simpan, retry, corrupt data, migrasi v1 tetap berperilaku sama (skenario Phase 4 dijalankan ulang).
- Tidak ada snackbar sukses saat penulisan gagal.

Rollback: revert commit; store kembali memakai `saveState` sinkron.

Estimasi: M.

### Langkah 6 - Token tema universal (warna + tipografi)

File: `src/core/theme/tokens.ts`, `src/index.css`, tes baru.

Perubahan:
- Pindahkan skala tipografi dari `@theme` CSS ke `src/core/theme/tokens.ts` (`typography` dengan fontSize, lineHeight, fontWeight untuk 8 skala).
- Tambahkan tes yang membandingkan nilai `themeColors` dengan variabel `--c-*` di `src/index.css` (kedua tema) agar tidak drift.
- `index.css` tetap menjadi konsumsi web.

Alasan: `tokens.ts` dan `index.css` saat ini menduplikasi 29 warna + tipografi (`ARCHITECTURE_AUDIT.md` TD-09).

Acceptance criteria:
- Tidak ada perubahan warna/ukuran visual di browser (240 sapuan + axe 0 violation).
- Tes sinkronisasi token lulus.

Rollback: revert commit; CSS kembali menjadi sumber tipografi.

Estimasi: S.

### Langkah 7 - Preview auth memakai `KeyValueStore` port

File: `src/lib/auth/preview.ts`, `src/application/ports.ts`, tes.

Perubahan:
- `createPreviewAuth(store: KeyValueStore)` alih-alih `localStorage` langsung; web adapter menyediakan `localStorage`.
- Kunci sesi `manxtask.preview-session` tidak berubah.

Alasan: `src/lib/auth/preview.ts:40-46` bergantung `localStorage`; native demo mode butuh AsyncStorage.

Acceptance criteria: tes preview tetap lulus (sesi, uid, penolakan email login), browser pratinjau tetap berjalan.

Rollback: revert commit.

Estimasi: S.

### Langkah 8 - Scaffold Expo dan adapter native (Phase 5C, butuh persetujuan terpisah)

Status Phase 5C (24 Desember 2026): **SELESAI / GO**. Detail lengkap di `PHASE5C_REPORT.md`, keputusan di `ADR-001-repository-structure.md` dan `ADR-002-native-technology-stack.md`.

Keputusan yang sudah diambil:
- Struktur: web tetap di root, aplikasi Expo mandiri di `mobile/` memakai shared core root lewat alias `@manxtask/core/*` dan `@manxtask/application/*` (tanpa npm workspaces).
- Navigasi: Expo Router (`expo-router` ~58.1.2) di `mobile/src/app`.
- Storage: memory adapter development-only di Phase 5C; SQLite/AsyncStorage repo belum diimplementasikan.
- Auth: memory adapter development-only di Phase 5C; Firebase Authentication native belum diimplementasikan.
- Notifikasi: belum diimplementasikan.

Acceptance criteria:
- Proyek Expo berjalan di Android emulator/device: **USER-VERIFIED PASS** untuk HP Android fisik via Expo Go; emulator belum diuji (tidak ada Android SDK/emulator).
- `src/core` dipakai tanpa perubahan logika: **PASS** (Metro source map memuat 15 modul `../src/core`, boundary checker PASS).
- Build APK uji coba dapat diinstal: **BLOCKED / NOT TESTED** (butuh JDK + Android SDK + perangkat/emulator).

Rollback: folder `mobile/` terpisah, dapat dihapus tanpa memengaruhi web.

Estimasi: L.

### Langkah 9 - Sinkronisasi Firestore (Phase 5D, butuh keputusan produk OQ-01/06/07/12)

- Implementasi `SyncTransport` memakai `syncQueue` sebagai outbox.
- Firestore Security Rules untuk `ownerUid`.
- Kebijakan konflik mengikuti OQ-12.
- Pengujian dua perangkat, offline, retry idempotent.

Estimasi: L.

## 3. File dan modul terdampak (ringkas)

| Langkah | Domain (`src/core`) | Application | Infrastructure | UI | Tests |
| --- | --- | --- | --- | --- | --- |
| 1 | semua file murni pindah | - | import update | import update | import update |
| 2 | `commit.ts` | - | - | - | `phase4.test.ts`, `core.test.ts` |
| 3 | - | `authConfig.ts` / `ports.ts` | `auth/index.ts` web | `AuthScreen.tsx`, `vite-env.d.ts` | `auth.emulator.test.ts`, `phase4.test.ts` |
| 4 | `commands/*.ts` | - | - | `TaskFormScreen`, `TasksScreen`, `TaskDetailScreen`, `HomeScreen`, `MoneyScreens`, `ProfileScreens`, `ScheduleScreens` | tests baru per command |
| 5 | `commit.ts` (pembungkus) | `ports.ts`, `store.tsx` | `localStorageRepository.ts`, `storage.ts` | `StorageNotice.tsx` | tests repository |
| 6 | `theme/tokens.ts` | - | - | `index.css` | tes sinkronisasi token |
| 7 | - | `ports.ts` | `auth/preview.ts` | - | `phase4.test.ts` |
| 8 | - | - | `infrastructure/native/*` | `ui/native/*` | tes native |
| 9 | - | `SyncTransport` | `sync/firestore.ts` | SyncScreen | tes sync |

## 4. Regression testing plan

Untuk setiap langkah:
1. `npm test` (37 tes baseline; tambahan lulus sesuai langkah).
2. `npx tsc -b` exit 0.
3. `npm run build` exit 0.
4. `npm audit` 0 vulnerabilities.
5. Bila menyentuh auth: `npm run test:auth:emulator` (15 tes).
6. Browser regression untuk layar terdampak: buat/edit/hapus, snackbar, gagal simpan, reload, ganti akun.
7. Sapuan rute 30 x 4 viewport x 2 tema = 240 pemeriksaan; axe WCAG tags 0 violation; checker kontras 0 gagal.
8. Dokumentasi diperbarui (`ARCHITECTURE*.md`, `QA_REPORT.md`, `PHASE5_CHECKPOINT.md`).

Baseline angka yang harus tetap sama di akhir Phase 5B: 37 unit lulus, 15 Auth Emulator lulus, tsc 0, build sukses, audit 0, 240 sapuan tanpa overflow/error konsol, 0 axe violation.

## 5. Rollback strategy

- Baseline tag `phase-4-complete` selalu tersedia dan menunjuk ke commit `9c6d0f0`.
- Setiap langkah dikerjakan pada satu commit di branch feature masing-masing; rollback = `git revert <commit>` atau `git reset --hard` ke commit sebelumnya hanya bila belum dibagikan.
- Tidak ada perubahan skema localStorage pada Langkah 1-7, sehingga tidak diperlukan migrasi data untuk rollback.
- Jika perubahan menyebabkan regresi UI, revert commit tersebut lalu jalankan ulang baseline verification.
- Tidak ada push ke remote, sehingga tidak ada dampak ke pengguna lain.

## 6. Estimasi kompleksitas

| Langkah | Kompleksitas | Perkiraan |
| --- | --- | --- |
| 1. Pindah `src/core` | S | 1-2 jam |
| 2. `planCommit` | S | 1 jam |
| 3. Config auth port | S/M | 2 jam |
| 4. Commands (6 sub-langkah) | M | 4-6 jam |
| 5. Async `StorageRepository` | M | 3-4 jam |
| 6. Token tema | S | 1 jam |
| 7. Preview auth port | S | 1 jam |
| 8. Expo scaffold + adapter native | L | terpisah, beberapa hari |
| 9. Firestore sync | L | terpisah, membutuhkan keputusan OQ |

## 7. Definition of Done (Phase 5B)

- `src/core/` tidak mengimpor React, DOM, Firebase, `localStorage`, atau `import.meta.env` (diverifikasi dengan tes/grep).
- `npm test` minimal 37 tes lulus + tes command/port baru; `npm run test:auth:emulator` 15/15.
- `npx tsc -b` exit 0, `npm run build` exit 0, `npm audit` 0 vulnerabilities.
- 240 sapuan rute tanpa overflow/error konsol; axe 0 violation; 0 kontrol tanpa nama aksesibel.
- Semua perilaku Phase 4 tetap (commit atomik, draft ID, ownership guard, pending queue, migrasi/backup, demo guard/label, auth guard).
- Dokumentasi (`ARCHITECTURE_AUDIT.md`, `ARCHITECTURE.md`, `PHASE5_IMPLEMENTATION_PLAN.md`, `PHASE5_CHECKPOINT.md`, `QA_REPORT.md`, `PRD` 6.14, `design.md` 17.1) sesuai implementasi.
- Tidak ada perubahan UI/design sepihak; tidak ada dependency aplikasi baru tanpa persetujuan.

## 8. Hal yang sengaja tidak dikerjakan pada Phase 5A/5B awal

- Membuat proyek Expo/Android.
- Implementasi SQLite/Firestore sync.
- Notifikasi Android.
- Refactoring file source (Phase 5A hanya audit + dokumen).
- Update dependency massal.
