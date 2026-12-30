# PHASE6B_CHECKPOINT.md

- Proyek: `D:\ManxTask`
- Tanggal: 28 Desember 2026
- Branch: `phase-6b/native-feature-integration`
- Approved baseline / tag: `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (`phase-6a-complete`)
- Primary QA device: MuMuPlayer (`127.0.0.1:16384`)
- Status: **M1 selesai; M2-A, M2-B, dan M2-C selesai; M3 Cross-Feature Integration selesai; M4 Functional Integrity & Regression selesai; M5 Backend Readiness & Phase 7A Handoff selesai secara dokumentasi** - Profile Setup S-23 & Device-scoped Theme Preferences (bagian 8), Task Subject Filter (bagian 9), Pending Operations & Storage Issues (bagian 10), Cross-Feature Integration (bagian 11), Functional Integrity & Regression (bagian 12), Backend Readiness & Phase 7A Handoff (bagian 13).
Milestone M2 Remaining Native Features selesai; M3 Cross-Feature Integration selesai (lihat `PHASE6B_M3_REPORT.md`); M4 Functional Integrity & Regression selesai (lihat `PHASE6B_M4_REPORT.md`); M5 Backend Readiness & Phase 7A Handoff selesai secara dokumentasi (lihat `PHASE6B_M5_REPORT.md`). Phase 6B M1-M5 selesai secara dokumentasi dan menunggu review/approval pemilik. Tidak ada tag `phase-6b-complete`.
- Update 29 Desember 2026 (Phase 7A): SQLite Persistence & Firebase Authentication diimplementasikan, diuji, dan diverifikasi di MuMuPlayer; lihat bagian 14 dan `PHASE7A_REPORT.md`.
- Update 29 Desember 2026 (Phase 7B): Firestore Synchronization & Security Rules diimplementasikan, diuji, dan diverifikasi di MuMuPlayer; lihat bagian 15 dan `PHASE7B_REPORT.md`.
- Update 29 Desember 2026 (Phase 7C): Android Notifications (S-25 Pengingat) diimplementasikan, diuji, dan diverifikasi di MuMuPlayer; lihat bagian 16 dan `PHASE7C_REPORT.md`.

## 1.
Git checkpoint

Verifikasi sebelum tag/branch:
- Current branch: `phase-6a/native-ui-navigation`
- Current HEAD: `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (sesuai approved baseline)
- Working tree: bersih (`git status --porcelain` kosong)
- `git diff --check`: exit 0
- Existing tags: `phase-4-complete`, `phase-5b-complete`, `phase-5c-complete` (tidak ada `phase-6a-complete`)
- Ancestry: `git merge-base --is-ancestor 338cbe09d1e99d3814dd48db2fd283b1634bd08b HEAD` -> exit 0

Tindakan:
```bash
git tag -a phase-6a-complete 338cbe09d1e99d3814dd48db2fd283b1634bd08b -m "Phase 6A complete: native UI, navigation, auth UI, branding; GO development milestone"
git branch phase-6b/native-feature-integration 338cbe09d1e99d3814dd48db2fd283b1634bd08b
git checkout phase-6b/native-feature-integration
```

Verifikasi setelah tindakan:
- `git branch --show-current` -> `phase-6b/native-feature-integration`
- `git rev-parse HEAD` -> `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
- `git rev-parse "phase-6a-complete^{}"` -> `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
- `git merge-base --is-ancestor 338cbe09d1e99d3814dd48db2fd283b1634bd08b "phase-6a-complete^{}"` -> exit 0
- Tag `phase-6a-complete` adalah annotated tag di commit baseline; tidak ada tag yang ditimpa; tidak ada push ke remote.

## 2.
Roadmap correction

Roadmap yang berlaku:
- Phase 6B: Native Feature Integration & Backend Readiness.
- Phase 7A: SQLite Persistence & Firebase Authentication.
- Phase 7B: Firestore Synchronization & Security Rules.
- Phase 7C: Android Notifications.
- Phase 8: Android QA & APK Release.

Dokumen yang dikoreksi agar tidak lagi menggabungkan production auth/SQLite/Firestore ke Phase 6B:
- `PHASE6A_FINAL_REPORT.md` (ringkasan status, known limitations, bagian 9.9 backlog per fase, catatan update tag/branch).
- `PHASE6A_M5_REPORT.md` (known limitations dan rekomendasi).
- `NATIVE_UI_INVENTORY.md` (status M4C/M5/Phase 6B, status S-19..S-21, S-29).
- `README.md` (referensi dokumen Phase 6B M1).

Tidak ada perubahan pada `PRD_Aplikasi_Pelajar_MVP_v0.1.md` atau `design.md` terkait roadmap; istilah Phase 7C yang sudah ada tetap konsisten.

## 3.
Deliverable M1

1.
`PHASE6B_FUNCTIONAL_AUDIT.md`
   - Ruang lingkup dan metode audit.
- Ringkasan eksekutif dan daftar gap.
- Audit per area: Authentication & Profile, Task Management, Schedule & Subjects, Personal Finance, Settings & System States.
- Audit integrasi lintas fitur.
- Backend readiness audit (StorageRepository, AuthAdapter, pending ops, SyncTransport, CommitQueue, ownership, ID, migrasi, serialization, atomic commit, error propagation, session generation, injection, memory adapters, risks).
- Daftar fitur web yang belum ada di native.
- Test strategy, acceptance criteria M1, dan keputusan arsitektur yang diperlukan.
2.
`PHASE6B_REQUIREMENT_TRACEABILITY.md`
   - 81 baris requirement dengan kolom: Requirement ID, Deskripsi, Source PRD, Native screen, Domain command, Application port, Current implementation, Existing test coverage, Missing functionality, Dependency, Recommended action, Klasifikasi.
- Ringkasan klasifikasi:
     - IMPLEMENTED: 45
- PARTIALLY IMPLEMENTED: 17
- DEVELOPMENT ONLY: 2
- NOT IMPLEMENTED: 2
- DEFERRED TO PHASE 7: 14
- DEFERRED TO PHASE 8: 1
- UI ONLY: 0
- OUT OF SCOPE: 0
3.
`PHASE6B_IMPLEMENTATION_PLAN.md`
   - Milestone M1-M5, scope, acceptance criteria, test strategy, effort estimate, keputusan arsitektur, Phase 6B exit criteria.
- Total estimasi pekerjaan tersisa: 3,5-6 hari kerja (M2 2-3, M3 0,5-1, M4 0,5-1, M5 0,5-1), belum termasuk review/approval.
4.
`PHASE6B_CHECKPOINT.md` (dokumen ini).

## 4.
Temuan prioritas (untuk M2)

1.
S-23 Profil awal native belum ada; `saveProfile` sudah ada dan diuji di core.
(`NOT IMPLEMENTED`)
2.
Preferensi tema hanya React state di `ThemeProvider`; tidak membaca/menulis `AppState.settings.themePreference`.
(`PARTIALLY IMPLEMENTED`)
3.
Filter tugas berdasarkan pelajaran belum ada di native; web sudah punya.
(`TSK-04`, `PARTIALLY IMPLEMENTED`)
4.
Dialog logout belum menyebut pending operations; web sudah.
(`AUTH-07`)
5.
Native belum menangani `LoadResult.corrupt`/`persisted=false`; web punya `storageIssue`.
(`HOME-04`, backend readiness 7A)
6.
Pending operations hanya terlihat di data `syncQueue`, belum ada UI; S-26 penuh tetap Phase 7B.
7.
Manual device E2E edit transaksi lintas bulan belum ada; unit test lintas bulan sudah lulus.
8.
Kontrak Phase 7B perlu diperluas (SyncTransport push-only, tidak ada pull/ack/prune; SyncOperation belum punya `baseVersion`/`deviceId`; kebijakan konflik OQ-12 belum diputuskan).

## 5.
Kesimpulan backend readiness

- Phase 7A (SQLite Persistence & Firebase Authentication): `StorageRepository` dan `AuthAdapter` cukup sebagai titik integrasi tanpa mengubah screen.
Yang perlu ditambahkan: implementasi SQLite atomik, penanganan corrupt/persisted/backup native, adapter Firebase Auth production.
- Phase 7B (Firestore Synchronization & Security Rules): kontrak belum cukup.
Perlu perluasan `SyncTransport` (pull/download, ack lifecycle), `SyncOperation` (versi/device), queue pruning, dan keputusan kebijakan konflik `OQ-12` sebelum implementasi.
- Risiko utama yang teridentifikasi: duplicate writes (mitigasi lokal ada), partial commits (bergantung SQLite transaksi), lost updates/conflict (belum ada versi), account switching race (CommitQueue generation + scopeState, harus ditiru sync worker), stale session, corrupt local storage, offline replay, financial integrity, data migration, sync conflict.

## 6.
Verifikasi yang dijalankan pada checkpoint M1

- Git: branch/HEAD/clean/diff check/tag/ancestry (lihat bagian 1) -> PASS.
- Logo verification (tidak berubah):
  - `logo/ManxTask.png` SHA-256 `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae`
- `mobile/assets/branding/logo-full.png` SHA-256 sama
- `mobile/assets/branding/logo-mark.png` SHA-256 `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3`
- Existing evidence report final (dibaca ulang, tidak diulang):
  - auth-core-2026-12-27T05-32-28-734Z.json: 22 PASS, 0 FAIL, 0 NV, 0 runtime error
- auth-branding-2026-12-27T06-05-49-969Z.json: 16 PASS, 0 FAIL, 0 NV, 0 runtime error
- regression-2026-12-27T05-51-54-493Z.json: 13 PASS, 0 FAIL, 0 NV, 0 runtime error
- smoke-2026-12-27T05-54-58-893Z.json: 10 PASS, 0 FAIL, 3 visual NV, 0 runtime error
- m4c-chart-fixture-2026-12-27T05-56-16-099Z.json: 24 PASS, 0 FAIL, 3 visual NV, 0 runtime error
- `node --test mobile/e2e/tests/deviceLock.test.mjs`: 7/7 PASS (tidak berubah).
- Tidak menjalankan ulang seluruh regression suite web/native karena tidak ada perubahan production source (sesuai kebijakan final regression Phase 6A).

## 7.
Status dan rekomendasi M1

**Rekomendasi M1: GO.** Audit lengkap selesai, requirement traceability tersedia untuk 81 baris requirement, backend readiness jelas dipisahkan antara Phase 7A dan 7B, dan tidak ada production source yang diubah.
Langkah berikut: architectural review atas keputusan di `PHASE6B_IMPLEMENTATION_PLAN.md` bagian 5 sebelum memulai M2.

## 8.
Checkpoint M2-A - Profile Setup & Theme Preferences (27 Desember 2026)

Status: **M2-A selesai**; production source diubah untuk fitur M2-A (bukan audit), M2-B/M2-C belum dimulai.
Bukan tag `phase-6b-complete`.

- Preflight: branch `phase-6b/native-feature-integration`, baseline/HEAD `626197666a284875ea94e62dc0c92ae890fd432e`, working tree bersih, `git diff --check` exit 0, tag `phase-6a-complete` di `338cbe09d1e99d3814dd48db2fd283b1634bd08b`, Metro `packager-status:running`, ADB `127.0.0.1:16384` device, font_scale `1.0`, density `320` (tanpa override).
- Keputusan D-01..D-06 dicatat di `PHASE6B_M2_REPORT.md` bagian 2.
- Implementasi:
  - `mobile/src/app/profileSetup.tsx`, `mobile/src/features/profile/profileState.ts`: S-23 `/profileSetup` (nama panggilan wajib + tipe Mahasiswa default/Siswa), `saveProfile` shared command, CommitQueue, loading/error/duplicate guard, redirect akun belum lengkap, edit dari `/settings`.
- `src/application/ports.ts` (`DevicePreferences`, `DevicePreferencesRepository`), `mobile/src/platform/memoryDevicePreferences.ts`, `mobile/src/theme/ThemeProvider.tsx` (device-scoped, di atas auth guard, memory adapter; persistence Phase 7A), `src/core/theme/tokens.ts` (`normalizeThemePreference`), `mobile/src/app/_layout.tsx`, `mobile/src/app/settings.tsx`, `mobile/src/app/(tabs)/index.tsx`, `src/core/commands/profileCommands.ts` (tolak nama kosong).
- Test baru: `mobile/tests/profile.test.ts` (5), `mobile/tests/devicePreferences.test.ts` (6), `mobile/e2e/flows/m2a-profile.mjs` (part setup/responsive).
- Host verification: web 69/69; boundary 147 file (50 `src` + 97 `mobile/src`) 0 siklus; SVG guard 97 file 0 pelanggaran; web tsc 0; web build exit 0 (`index-BmuYnc2U.js` 374,74 kB, `index-IlUqqkJj.css` 29,18 kB); Auth Emulator 15/15; mobile tsc 0; mobile tests 138/138; lock tests 7/7; Expo Doctor 20/20; expo install --check up to date; chart render check PASS; node smoke 14/14; Android export exit 0 (`entry-d0b71e94861c88cbb994320c2c653a82.hbc`, 3.154.949 bytes); web audit 0; mobile audit 7 findings (Opsi C dipertahankan).
- MuMuPlayer E2E final (gitHead `a588571`, dirty=false):
  - `m2a-profile --part=setup`: **23 PASS, 0 FAIL, 0 NV**, 0 runtime error - `.scratch/adb-qa/reports/m2a-setup-2026-12-27T08-08-48-262Z.json`
- `m2a-profile --part=responsive`: **15 PASS, 0 FAIL, 0 NV**, 0 runtime error - `.scratch/adb-qa/reports/m2a-responsive-2026-12-27T08-17-05-667Z.json`
- `regression`: **13 PASS, 0 FAIL, 0 NV**, 0 runtime error - `.scratch/adb-qa/reports/regression-2026-12-27T08-33-23-884Z.json`
- Total M2-A E2E **38 PASS**; 0 runtime error.
- System theme probe: `cmd uimode night no` -> `Tema aktif: light (preferensi: system)`; `cmd uimode night yes` -> `Tema aktif: dark (preferensi: system)`; restore ke `yes`.
- Visual verification: `m2a-profile-new-account.png`, `m2a-profile-save-failure.png`, `m2a-beranda-setelah-edit.png`, `m2a-login-light-after-logout.png`, `m2a-beranda-dev.png`, `m2a-profile-font-100/130/160/200.png`, `m2a-profile-450dp.png` diinspeksi Hermes vision: PASS, tanpa overflow horizontal; form dapat di-scroll pada font 200%.
- Catatan kegagalan run antara (tidak dihitung): run 07-24-17 dan 07-28-51 gagal karena assertion/urutan scroll pada runner (diperbaiki di flow), run 07-40-59 gagal saat logout font 2.0 menunggu `login-email` yang berada di bawah fold (helper diubah menunggu judul `Masuk ke akunmu`), run 07-52-01 dan 08-04-32 gagal karena `spawnSync adb ETIMEDOUT` pada input injection emulator (ditambahkan retry input sekali di `mobile/e2e/adb/device.mjs`; input MuMu pulih setelah reboot guest ADB). Run bersih final di atas yang dipakai sebagai bukti.
- Git commit: `104746e` (feature M2-A), `a588571` (E2E flow M2-A), ditambah commit dokumentasi M2-A.
- Rekomendasi: **M2-A GO**; M2-B/M2-C menunggu approval.

## 9.
Checkpoint M2-B - Task Subject Filter (27 Desember 2026)

Status: **M2-B selesai**; production source diubah untuk fitur M2-B.
M2-C belum dimulai.
Bukan tag `phase-6b-complete`.

- Preflight: branch `phase-6b/native-feature-integration`, baseline/approved HEAD `ebe4e477117033bc4959b5fddf8f964c0e9b97e7`, `git diff --check` exit 0, tag `phase-6a-complete` di `338cbe09d1e99d3814dd48db2fd283b1634bd08b`, Metro `packager-status:running`, ADB `127.0.0.1:16384` device, tidak ada stale device lock.
Working tree saat preflight berisi perubahan M2-B belum commit dari sesi sebelumnya yang dilanjutkan di sesi ini.
- Implementasi:
  - `mobile/src/features/tasks/taskState.ts`: `TaskSubjectFilter = { kind: 'all' } | { kind: 'none' } | { kind: 'subject'; subjectId: string }`, `TASK_SUBJECT_FILTER_ALL`, `TASK_SUBJECT_FILTER_NONE`, `TaskSubjectFilterOption`, `matchesTaskSubjectFilter`, `taskSubjectFilterOptions`, `isTaskSubjectFilterAvailable`, `findTaskSubjectFilterOption`, `resolveTaskSubjectFilter`, `groupTasksForList(state, filter, subjectFilter)` (owner-scoped via `scopeState`, `activeTasks`, `sortTasks`, grouping Terlambat/Mendatang/Selesai).
  - `mobile/src/app/(tabs)/tasks.tsx`: status filter `ChoiceChip` (`Semua/Aktif/Selesai`) + filter pelajaran (`BottomSheet` "Filter tugas", draft vs applied, indikator `Filter aktif`, tombol hapus 48 dp, empty state dapat di-scroll dengan `Ubah filter`/`Atur ulang filter`, terminology `subjectTerms`, reset saat `uid` berubah, reset otomatis + snackbar bila filter tidak tersedia).
- `mobile/src/components/BottomSheet.tsx` (prop opsional `footer`), `ChoiceChip.tsx` (prop opsional `testID`), `SubjectOptionRow.tsx` (prop opsional `metaLabel`, `archivedTag`, `accessibilityLabel`, `testID`), `EmptyState.tsx` (prop opsional `compact`).
- `mobile/src/features/tasks/taskFixtures.ts` (20 mata kuliah aktif + 1 arsip bertugas historis, 9 tugas), `mobile/src/store/NativeStoreProvider.tsx` (`loadTaskFixture`), `mobile/src/app/settings.tsx` (tombol dev `Muat fixture tugas M2B (dev)`, hanya `isDevelopmentMemory`).
- `mobile/e2e/adb/inputPolicy.mjs` + `mobile/e2e/adb/device.mjs`: retry otomatis hanya untuk `input swipe` pada `ETIMEDOUT` (maks 3 percobaan total, jeda 1 detik); `tap`/`keyevent` tidak di-retry, `input text` di luar `runInput`.
- `mobile/tests/taskFilter.test.ts`: 28 tes.
`mobile/e2e/tests/inputPolicy.test.mjs`: 7 tes.
`mobile/e2e/flows/m2b-task-filter.mjs`: flow reusable (`--part=main`, `--part=responsive`).
- Audit follow-up M2-A: `profileNeedsSetup` hanya memeriksa nama panggilan; akun baru yang mengisi nama saat registrasi memakai default `studentType: 'mahasiswa'` dan dapat mengubahnya lewat `/settings` -> `Edit profil`.
Ini sesuai PRD `ACA-05` (pilihan hanya mengubah istilah tampilan), bukan onboarding wajib; tidak ada schema field baru.
ADB input retry sudah dibatasi ke swipe (idempoten) sehingga tidak ada blind retry untuk tap/keyevent/input teks.
- Host verification: web 69/69, boundary 148 file 0 siklus, SVG guard 98 file 0 pelanggaran, web tsc exit 0, web build exit 0, mobile tsc exit 0, mobile tests 166/166 (13 file; taskFilter 28), inputPolicy 7/7, deviceLock 7/7, Android export exit 0 (`entry-ac62b57c6c92b453cec185723641530e.hbc`, 3.170.837 bytes).
- MuMuPlayer E2E M2-B: main **30 PASS**, responsive **11 PASS** = **41 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error** pada `gitHead 33fd032` (dirty=false); report `.scratch/adb-qa/reports/m2b-main-2026-12-27T13-12-49-568Z.json` dan `m2b-responsive-2026-12-27T13-35-15-795Z.json`; regression `regression.mjs` **13 PASS** (`regression-2026-12-27T13-47-57-748Z.json`), `m2a-profile --part=setup` **23 PASS** (`m2a-setup-2026-12-27T13-51-02-555Z.json`).
- Visual evidence: 7 screenshot main + 9 screenshot responsive di `.scratch/adb-qa/runs/emulator/<runId>/screenshots/`; inspeksi vision: tanpa overflow horizontal, empty state filter menampilkan `Ubah filter` dan `Atur ulang filter`, light mode terbaca, akun B kosong tanpa data akun A.
- Catatan kegagalan run antara (tidak dihitung): run `m2b-main-2026-12-27T12-40-19-869Z` (8 PASS) dan `m2b-responsive-2026-12-27T12-45-19-956Z` (9 PASS) gagal karena MuMuPlayer membekukan input dispatch (`DispatchFrozen: true`, `Input event injection ... timed out`); dipulihkan dengan restart guest via `MuMuManager.exe control --vmindex 0 shutdown` lalu `launch`. Run `m2b-main-2026-12-27T11-52-21-798Z` (30 PASS) dan `m2b-responsive-2026-12-27T12-25-02-715Z` (11 PASS) sukses pada working tree dirty (diffSha256 `8945e97d...`) dan dipertahankan sebagai historical evidence.
- Git commit: `dc85037` (implementasi filter), `fcec8de` (unit test), `baffad3` (flow E2E + kebijakan retry input), ditambah commit dokumentasi M2-B.
- Rekomendasi: **M2-B GO**; **M2-C (Pending Operations & Storage Issues)** belum dimulai dan menunggu approval.

## 10.
Checkpoint M2-C - Pending Operations & Storage Issues (27 Desember 2026)

Status: **M2-C selesai** - checkpoint terakhir milestone M2 Remaining Native Features.
M2-A, M2-B, dan M2-C selesai di branch `phase-6b/native-feature-integration`; bukan tag `phase-6b-complete`.

- Preflight: branch `phase-6b/native-feature-integration`, baseline/approved HEAD `843206b1fb88c4a3dc504395a2c64009e0a72267`, working tree bersih, `git diff --check` exit 0, tag `phase-6a-complete` di `338cbe09d1e99d3814dd48db2fd283b1634bd08b`, tidak ada stash, dependency/lockfile tidak berubah, Metro `packager-status:running`, ADB `127.0.0.1:16384` device, lock perangkat kosong.
- Implementasi (commit `7bed874`):
  - `mobile/src/features/storage/storageState.ts`: `StorageMode`, `StorageLoadStatus` discriminated union (`loading` | `ready` | `corrupt` | `load-error`), `describeLoadResult`, `isStorageBlocked`, `safeStorageMessage`, `blockedCommitError`, `storageModeLabel`, `storageNotices`, `pendingOperationsFor`, `storageIssueCopy`.
  - `mobile/src/features/storage/storageLoadRunner.ts`: `createStorageLoadRunner` (tanpa load tumpang tindih, hasil basi sesi lama dibuang, exception -> `load-error`, hanya hasil valid diterapkan).
  - `mobile/src/features/storage/logoutPolicy.ts`: `logoutPrompt` dan `canSignOut` (pending warning, save-in-progress block, failed-save retry, tanpa opsi discard baru).
  - `mobile/src/features/storage/StorageIssueScreen.tsx`: blocked screen aman dengan tombol `Coba muat ulang` (`testID="storage-retry-load"`).
  - `mobile/src/store/NativeStoreProvider.tsx`: `storageStatus`, `storageMode`, `pendingOperationCount` (owner-scoped via `pendingCount(raw, uid)`), `retryLoad`, `hasPendingSaveRetry`, dev fault actions, `signOut` guard + double logout guard, load/retry memakai runner (fallback state corrupt tidak pernah dipublikasikan/disimpan).
  - `mobile/src/app/_layout.tsx`: `RootNavigator` merender `StorageIssueScreen` saat `isStorageBlocked(storageStatus)` dan melewati redirect guard.
  - `mobile/src/app/settings.tsx`: kartu `Penyimpanan dan sinkronisasi` (mode aktual, pending count, cloud sync belum tersedia, notice memori/belum persisten), dialog logout sesuai kebijakan, tombol dev fault injection, tombol `Keluar` disabled saat saving/loggingOut.
  - `mobile/src/components/ErrorState.tsx` (+`actionsInline`) dan `StoreStatusBanner.tsx` (aksi retry/tutup sejajar agar banner error tidak menghabiskan ruang daftar Tugas); `mobile/src/components/StatusTag.tsx` (+`testID`); `mobile/src/app/(tabs)/tasks.tsx` (`contentStyle paddingBottom: 0` agar daftar tetap terlihat saat banner error muncul).
  - `mobile/src/platform/memoryStorageRepository.ts`: fault injection `failNextLoad`, `corruptNextLoad`, `notPersistedNextLoad`, `delayNextSave`, `loadCalls`.
  - `src/application/commitQueue.ts`: method `hasPendingRetry()`.
  - `mobile/tests/storageState.test.ts`: 29 tes.
  - `mobile/e2e/flows/m2c-storage.mjs`: flow reusable (`--part=pending`, `--part=storage`, `--part=layout`).
- Keputusan desain: pending count memakai `pendingCount(state, uid)` shared (`src/core/commit.ts:176`) atas state committed; tidak ada `PendingOperationRepository` baru; `SyncTransport` tidak diperluas; logout tidak menghapus queue.
Data corrupt tidak pernah direset otomatis ke empty state, tidak di-seed demo, tidak dijalankan save; UI blocked menampilkan pesan aman tanpa payload mentah.
`persisted=false` bukan error (memory mode normal; persistent mode menampilkan notice `Belum persisten`).
- Audit follow-up M2-A: pastikan kembali tidak ada perubahan status; `profileNeedsSetup` tetap hanya memeriksa nama panggilan sesuai PRD ACA-05.
- Host verification: web 69/69, boundary 152 file 0 siklus, SVG guard 102 file 0 pelanggaran, web tsc exit 0, web build exit 0, mobile tsc exit 0, mobile tests 195/195 (14 file; storageState 29), inputPolicy 7/7, deviceLock 7/7, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.953 bytes).
- MuMuPlayer E2E M2-C: pending **11 PASS** (`m2c-pending-2026-12-27T17-11-29-945Z.json`), storage **19 PASS** (`m2c-storage-2026-12-27T17-18-14-439Z.json`), layout **7 PASS** (`m2c-layout-2026-12-27T16-56-17-980Z.json`) = **37 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error** pada `gitHead 2fd16f8` (dirty=false).
- Regression: `m2a-profile --part=setup` **23 PASS** (`m2a-setup-2026-12-27T17-03-31-734Z.json`), `regression.mjs` **13 PASS** (`regression-2026-12-27T17-29-02-957Z.json`), `m2b-task-filter --part=main` **30 PASS** (`m2b-main-2026-12-27T17-32-16-382Z.json`), semua 0 FAIL / 0 runtime error pada `gitHead 2fd16f8` (dirty=false).
- Visual evidence: screenshot pending/storage/layout di `.scratch/adb-qa/runs/emulator/<runId>/screenshots/`; inspeksi vision: kartu penyimpanan/pending tampil, logout warning lengkap, storage issue screen aman tanpa payload mentah dan tanpa overflow, empty state filter M2-B tetap baik.
- Git commit: `7bed874` (implementasi), `2df1e10` (unit tests), `2fd16f8` (flow E2E), ditambah commit dokumentasi M2-C.
- Rekomendasi: **M2-C GO** (lihat `PHASE6B_M2_REPORT.md` bagian 12).

## 11.
M3 - Cross-Feature Integration (28 Desember 2026)

Status: **M3 Cross-Feature Integration selesai; rekomendasi GO.** Bukan tag `phase-6b-complete`; M4 dan M5 belum dimulai.

- Preflight: branch `phase-6b/native-feature-integration`, kode HEAD final E2E `392d54cedcd00effe7087d366a061b3e9117e23e`, working tree bersih (`git status --porcelain` kosong), tag `phase-6a-complete` di `338cbe09d1e99d3814dd48db2fd283b1634bd08b`.
- Scope M3 hanya test/E2E/documentation; tidak ada perubahan production source di `src/core`, `src/application`, atau `mobile/src` (`git diff --name-only b0d63c8..392d54c -- src mobile/src` kosong).
- Unit test: `mobile/tests/crossFeature.test.ts` (8 tes: `M3-1` sampai `M3-8`); total unit test mobile **203/203 PASS** (15 file) pada 28 Desember 2026.
Unit test mobile harus dijalankan dari folder `mobile` (mis.
`bash .scratch/run-mobile-tests.sh`) karena `svg-security-guard.test.ts` bergantung pada `cwd`.
- Host verification (28 Desember 2026, HEAD `392d54c` bersih): web `npm test` **69/69 PASS**; boundary **152 file** (50 `src` + 102 `mobile/src`), 0 siklus; SVG guard **102 file**, 0 pelanggaran; `npx tsc -b` exit 0; `npm run build` exit 0; `cd mobile && npx tsc --noEmit` exit 0; mobile unit **203/203 PASS** (15 file; crossFeature 8/8); `inputPolicy` **7/7 PASS**; `deviceLock` **7/7 PASS**; Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.953 bytes).
- MuMuPlayer E2E final M3 (Run ID `2026-12-28T10-24-15-796Z`): **70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, `error: null`, `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`.
Perintah: `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m3-cross-feature.mjs --part=main --serial=127.0.0.1:16384`.
Report: `.scratch/adb-qa/reports/m3-main-2026-12-28T10-24-15-796Z.json`; log: `.scratch/m3-final-main2.log`; evidence: `.scratch/adb-qa/runs/emulator/2026-12-28T10-24-15-796Z/` (26 screenshot, 166 hierarchy XML, 9 log).
Rincian per relasi: A 9 PASS, B 10 PASS, C 8 PASS, D 3 PASS, E 6 PASS, F 4 PASS, G 3 PASS, H 14 PASS, I 12 PASS, RT-01-RUNTIME 1 PASS.
- Regression existing: `node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384`, Run ID `2026-12-28T11-11-31-477Z`: **13 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, `gitHead 392d54c`, `dirty=false`.
Report: `.scratch/adb-qa/reports/regression-2026-12-28T11-11-31-477Z.json`; log: `.scratch/m3-final-regression.log`.
- Optional `m4c-chart --suite=rename`: Run ID `2026-12-28T11-16-03-293Z`: **3 PASS, 0 FAIL, 1 NOT VERIFIED** (visual `VR-QA12`, bukan blocker M3), 0 runtime error, `gitHead 392d54c`, `dirty=false`.
Report: `.scratch/adb-qa/reports/m4c-chart-rename-2026-12-28T11-16-03-293Z.json`; log: `.scratch/m3-extra-m4c-rename.log`.
- Riwayat run antara dan alasan tidak dihitung sebagai bukti final ada di `PHASE6B_M3_REPORT.md` bagian 8.
Seluruh kegagalan run antara disebabkan bug flow atau transport ADB, bukan bug aplikasi.
- Git commits: `ac780ba` (cross-feature unit tests), `7265d01` (M3 E2E flow), `392d54c` (reconnect ADB transport), ditambah commit dokumentasi `docs: record Phase 6B M3 cross-feature integration verification`.
- Rekomendasi: **M3 GO**; M4 Functional Integrity & Regression dan M5 Backend Readiness & Phase 7A Handoff belum dimulai; tidak membuat tag `phase-6b-complete`.

## 12.
M4 - Functional Integrity & Regression (28 Desember 2026)

Status: **M4 Functional Integrity & Regression selesai; rekomendasi GO.** Bukan tag `phase-6b-complete`; M5 belum dimulai.

- Preflight: branch `phase-6b/native-feature-integration`, HEAD awal `5e48b745b3c427aeacd3e9cc9ec9a6658ad72df1`, working tree bersih, tag `phase-6a-complete` di `338cbe09d1e99d3814dd48db2fd283b1634bd08b`.
- Kode HEAD untuk seluruh bukti final M4: `74ab76ddccea0bb948e4c5ae381020a695ef7fb9` (`test(e2e): collect full settings screen for smoke POC-05`), working tree bersih (`dirty=false`).
- Tidak ada perubahan production source di `src/core`, `src/application`, atau `mobile/src` (`git diff --name-only b0d63c8..HEAD -- src mobile/src` kosong).
- Host web (`.scratch/m4-host-web.log`): `npm test` **69/69 PASS**, boundary **152 file** (50 `src` + 102 `mobile/src`) 0 siklus, SVG guard **102 file** 0 pelanggaran; `npx tsc -b` exit 0; `npm run build` exit 0 (`index-Dtmphxof.js` 374.79 kB); `npm run test:auth:emulator` **15/15 PASS**.
- Host mobile (`.scratch/m4-host-mobile.log`): `npx tsc --noEmit` exit 0; unit test **203/203 PASS** (15 file); `npx expo-doctor` **20/20**; `npx expo install --check` ok; `npm run test:charts` PASS; node smoke harness **14/14 PASS**; `npx expo export --platform android` exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.952 bytes); aset logo-full/logo-mark SHA-256 identik baseline.
- E2E final MuMuPlayer pada `74ab76d`, `dirty=false`:
  - `auth --part=core` Run ID `2026-12-28T15-04-56-462Z`: **22 PASS, 0 FAIL, 0 NV**, 0 runtime error - `.scratch/adb-qa/reports/auth-core-2026-12-28T15-04-56-462Z.json`
  - `auth --part=branding` Run ID `2026-12-28T15-27-40-087Z`: **16 PASS, 0 FAIL, 0 NV**, 0 runtime error - `.scratch/adb-qa/reports/auth-branding-2026-12-28T15-27-40-087Z.json`
  - `regression` Run ID `2026-12-28T15-36-15-058Z`: **13 PASS, 0 FAIL, 0 NV**, 0 runtime error - `.scratch/adb-qa/reports/regression-2026-12-28T15-36-15-058Z.json`
  - `smoke` Run ID `2026-12-28T15-40-54-985Z`: **10 PASS, 0 FAIL, 3 NV visual** (`POC-07A`, `POC-07B`, `POC-07C`), 0 runtime error - `.scratch/adb-qa/reports/smoke-2026-12-28T15-40-54-985Z.json`
  - `m4c-chart --suite=fixture` Run ID `2026-12-28T15-45-25-435Z`: **24 PASS, 0 FAIL, 3 NV visual** (`VR-01`, `VR-02`, `VR-09`), 0 runtime error - `.scratch/adb-qa/reports/m4c-chart-fixture-2026-12-28T15-45-25-435Z.json`
  - `m4-crossmonth` Run ID `2026-12-28T14-44-15-334Z`: **20 PASS, 0 FAIL, 0 NV**, 0 runtime error - `.scratch/adb-qa/reports/m4-crossmonth-2026-12-28T14-44-15-334Z.json`
- Total E2E final: **105 PASS, 0 FAIL, 6 NV visual, 0 runtime error**; seluruh run memakai `gitHead 74ab76d` dan `dirty=false`.
- Edit transaksi lintas bulan (`REP-06` / `QA-13-CROSSMONTH`) terverifikasi E2E: transaksi Rp50.000 dibuat di Desember 2026, tanggal diedit ke 15 November 2026, laporan Desember turun Rp50.000, laporan November naik Rp50.000, saldo dompet total tetap, tanggal dikembalikan ke 15 Desember 2026.
`QA-13-CROSSMONTH` menjadi `IMPLEMENTED`; ringkasan traceability IMPLEMENTED 51, PARTIALLY IMPLEMENTED 12, total 81.
- Inspeksi visual terpisah untuk 6 NV: `POC-07A/B/C` PASS visual; `VR-01` PASS struktur grafik; `VR-09` PASS pencapaian bawah; `VR-02` tidak dapat disimpulkan penuh dari screenshot-nya (legenda/total terlihat di screenshot `report-nov-total.png`).
Report JSON tidak diubah.
- Commit M4: `f29e55b` (`test(mobile): add M4 cross-month transaction E2E flow`), `74ab76d` (`test(e2e): collect full settings screen for smoke POC-05`), ditambah commit dokumentasi `docs: record Phase 6B M4 functional integrity and regression verification`.
- Rekomendasi: **M4 GO**; M5 Backend Readiness & Phase 7A Handoff belum dimulai; tidak membuat tag `phase-6b-complete`.

## 13.
M5 - Backend Readiness & Phase 7A Handoff (28 Desember 2026)

Status: **M5 selesai secara dokumentasi; Phase 6B M1-M5 selesai secara dokumentasi dan menunggu review/approval pemilik.** Tidak ada perubahan kode produksi, dependency, skema SQLite nyata, atau Firebase native. Tidak membuat tag `phase-6b-complete`.

- Preflight aktual: `git rev-parse HEAD` -> `559de9aec1c3710d71f73d6cd3387d1d83304730`; `git branch --show-current` -> `main` (catatan: prompt menyebut `phase-6b/native-feature-integration`, tetapi `main`, `phase-6b/native-feature-integration`, dan `origin/phase-6b/native-feature-integration` semuanya menunjuk commit yang sama); `git tag --list "phase-6b*"` -> kosong; `git status --porcelain` -> kosong sebelum pekerjaan; tag `phase-6a-complete` -> commit `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (objek annotated tag `f7bf694b7fb083e93b998425bd493bf26b49126b`).
- Deliverable baru:
  - `PHASE7A_BACKEND_SPEC.md`: spesifikasi `StorageRepository` SQLite (mapping 5 method + `DevicePreferencesRepository`, arti field `LoadResult`, 2 opsi skema + rekomendasi, atomisitas/PRAGMA/CommitQueue, migrasi & versi, korupsi & backup, `persisted=false`, test plan, NFR-06) dan adapter Firebase Auth native (mapping `AuthAdapter`, 2 opsi SDK + rekomendasi, konfigurasi `EXPO_PUBLIC_*`, error mapping, siklus sesi, email verification/Google, test plan, keamanan).
  - `PHASE7B_SYNC_SPEC.md`: kondisi kontrak sekarang, usulan ekstensi `SyncOperation` (baseVersion/deviceId/createdAt/lastAttemptAt/serverVersion/ackedAt, state lebih lengkap, opsi `AppState.version` 2 vs 3), usulan ekstensi `SyncTransport` (`push` + `pull` + `ack?`, `PullResult`, cursor, batch/backoff, pruning, binding `ownerUid` + generation), `DeviceState`, keputusan terbuka (OQ-12, OQ-07, OQ-13, OQ-06, OQ-01/04, OQ-14), catatan Firestore Security Rules, dan test plan.
  - `PHASE6B_M5_REPORT.md`: laporan final M5 termasuk risk register 10 risiko dan checklist 13 exit criteria Phase 6B.
- Ringkasan rekomendasi teknis:
  - SQLite Phase 7A: **Opsi 1** - satu dokumen JSON `AppState` di tabel `kv(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)` dengan key `manxtask.v2` (sesuai `ARCHITECTURE.md:182`), plus tabel terpisah `device_preferences` untuk preferensi tema perangkat; `save` wajib satu transaksi, `PRAGMA journal_mode = WAL`, `synchronous = FULL`, `busy_timeout = 5000`, `foreign_keys = ON`.
  - Firebase Auth native Phase 7A: **Opsi 1** - Firebase JS SDK (`firebase` 13.5.1 + `@firebase/auth` 1.13.13, entry `react-native` menyediakan `initializeAuth` + `getReactNativePersistence`) dengan AsyncStorage; React Native Firebase ditolak untuk sekarang karena butuh native build dan tidak jalan di Expo Go.
  - Phase 7B: ekstensi `SyncOperation` (tanpa menaikkan `AppState.version` ke 3 saat ini) dan `SyncTransport` (push + pull + ack opsional) diusulkan; semua tambahan field harus dipertahankan `normalizeOperation` (`src/core/migrate.ts:102-119`).
- Keputusan yang tetap BELUM DIPUTUSKAN (menunggu pemilik produk): OQ-01 (Google Sign-In), OQ-04 (verifikasi email/kebijakan kata sandi), OQ-06 (saldo negatif/koreksi saldo awal/biaya transfer), OQ-07 (logout saat ada pending), OQ-12 (kebijakan konflik sync), OQ-13 (Firestore + SQLite), OQ-14 (perangkat/versi Android).
- Temuan audit baru yang TIDAK diperbaiki di M5 (kode tidak boleh diubah): `F-7A-01` (`moveCorruptAside` web hanya menghapus `STORAGE_KEY`, tidak `LEGACY_KEY`), `F-7A-02` (`backupText`/`corruptRaw` web tidak pernah membaca `CORRUPT_BACKUP_KEY`), `F-7A-03` (kegagalan simpan preferensi tema di `ThemeProvider` diabaikan), `F-7A-04` (`auth.signOut()` rejection tidak ditangkap di `NativeStoreProvider`/`settings.tsx`).
- Verifikasi yang dijalankan (28 Desember 2026, sebelum commit dokumentasi, working tree bersih pada `559de9a`): `npm test` -> 69/69 PASS (exit 0); `node scripts/check-boundaries.mjs` -> 152 file (50 src + 102 mobile/src), 0 siklus, SVG guard 102 file 0 pelanggaran (exit 0); `npx tsc -b` exit 0; `cd mobile && npx tsc --noEmit` exit 0.
- E2E perangkat **TIDAK DIJALANKAN** karena M5 tidak mengubah production source; hasil M4 pada `74ab76d` (105 PASS, 0 FAIL, 6 NV visual, 0 runtime error) tetap menjadi bukti E2E terakhir.
- Rekomendasi: **GO untuk review/approval Phase 6B**; tag `phase-6b-complete` dan Phase 7A (SQLite + Firebase Authentication) menunggu keputusan eksplisit pemilik produk.

## 14.
Phase 7A - SQLite Persistence & Firebase Authentication (29 Desember 2026)

Status: **Phase 7A implementasi + test + verifikasi host + E2E MuMuPlayer + benchmark NFR-06 selesai; rekomendasi GO untuk review Phase 7A.** Tidak membuat tag `phase-6b-complete` atau tag lain; tidak push.

- Preflight: branch `main` pada `842004eba089077e1af23ac571a6c26314d27e8e`; dibuat branch kerja `phase-7a/sqlite-firebase-auth` dari HEAD tersebut. `git tag --list "phase-6b*"` kosong; tag `phase-6a-complete` = `338cbe09d1e99d3814dd48db2fd283b1634bd08b`. `npm test` preflight 69/69 PASS.
- Dependency (disetujui): `expo-sqlite ~58.0.20`, `@react-native-async-storage/async-storage 2.2.0`, `firebase ^13.5.1` (`mobile/package.json`); plugin `expo-sqlite` di `mobile/app.json`.
- Kode HEAD final: `e9ed145e4a8b59e7d93065fa72b086c0e869dbfe` (commit kode `ef17267`, `82c2997`, `82f310a`, `0ffe31e`, `a6bc509`, `e9ed145`).
- Implementasi:
  - `mobile/src/platform/sqliteSchema.ts`: PRAGMA WAL, synchronous=FULL, busy_timeout=5000, foreign_keys=ON; tabel `kv`, `meta`, `device_preferences`; `PRAGMA user_version=1` + `meta.schema_version`; transaksi `BEGIN IMMEDIATE`/`COMMIT`/`ROLLBACK`.
  - `mobile/src/platform/sqliteStorageRepository.ts`: `load/save/moveCorruptAside/backupText/corruptRaw` sesuai `StorageRepository`; paritas `src/infrastructure/web/storageRepository.ts` + `migrateState`; rotasi backup generasi lama; helper dev raw.
  - `mobile/src/platform/sqliteDevicePreferences.ts`: tabel `device_preferences` terpisah dari `AppState`; tema bertahan lintas login/logout/ganti akun/restart dan saat data akun corrupt.
  - `mobile/src/platform/firebaseAuth.ts`, `authMode.ts`, `nativeAuth.ts`: Firebase JS SDK (`initializeAuth` + `getReactNativePersistence(AsyncStorage)`), Auth Emulator `http://10.0.2.2:9099`, env `EXPO_PUBLIC_FIREBASE_*`, `EXPO_PUBLIC_AUTH_MODE`, `EXPO_PUBLIC_AUTH_EMULATOR`; memakai `resolveAuthConfig`.
  - `mobile/src/platform/nativeRuntime.ts` + `storageMode.ts`: default development SQLite; `EXPO_PUBLIC_STORAGE_MODE=memory` hanya untuk E2E lama/fault injection.
  - `mobile/src/app/_layout.tsx`: runtime SQLite + Firebase Auth (bila dikonfigurasi) untuk development; `ProductionGuard` tetap fail-closed untuk non-`__DEV__`.
  - `mobile/src/theme/ThemeProvider.tsx` + `preferencePersistence.ts`: F-7A-03 (error simpan tema aman + retry).
  - `mobile/src/features/storage/logoutPolicy.ts` (`performExplicitSignOut`), `NativeStoreProvider.tsx`, `settings.tsx`: F-7A-04.
  - `mobile/src/features/storage/StorageIssueScreen.tsx`: `Bagikan cadangan mentah` dan `Mulai dari data kosong` untuk corrupt.
  - `src/core/storageKeys.ts`, `src/infrastructure/web/storageRepository.ts`: F-7A-01/F-7A-02.
  - `mobile/src/dev/storageBenchmark.ts`, `mobile/src/app/storageBench.tsx`: benchmark NFR-06 dev-only `/storageBench`.
- Test host (HEAD `e9ed145`, dirty=false): web `npm test` **74/74 PASS**, boundary **165 file** (51 src + 114 mobile/src) 0 siklus, SVG guard 114 file 0 pelanggaran, `tsc -b` exit 0, `npm run build` exit 0, Auth Emulator **15/15 PASS**; mobile `tsc --noEmit` exit 0, unit **300/300 PASS** (24 file), `expo install --check` ok, `expo-doctor` **20/20** (retry setelah kegagalan jaringan), `test:charts` PASS, node smoke harness **14/14 PASS**, Android export exit 0 (`entry-effef857e9a7db8716ac99c9a6d6ccb9.hbc`, 3.715.129 byte), SHA-256 logo identik baseline.
- E2E MuMuPlayer final (HEAD `e9ed145`, `dirty=false`): 18 run, **339 PASS, 0 FAIL, 6 NOT VERIFIED (visual), 0 runtime error**.
  - Flow baru: `phase7a-persistence` 17 PASS (`2026-12-28T20-33-17-393Z`), `phase7a-corrupt` 11 PASS (`2026-12-28T20-44-48-063Z`), `phase7a-benchmark` 10 PASS (`2026-12-28T20-53-20-949Z`), `phase7a-firebase-auth` 10 PASS (`2026-12-28T20-57-04-986Z`).
  - Suite lama (Metro `EXPO_PUBLIC_STORAGE_MODE=memory`): regression 13, smoke 10 + 3 NV, auth core 22, auth branding 16, m4c-chart fixture 24 + 3 NV, m4-crossmonth 20, m2c pending 11, m2c storage 19, m2c layout 7, m3 cross-feature 70, m2a setup 23, m2a responsive 15, m2b main 30, m2b responsive 11.
- Benchmark NFR-06 (MuMuPlayer, dataset 1.000 entitas + 100 pending + 1 saldo awal, 5 pemanasan + 20 pengukuran): save median **4.536 ms**, save p95 **6.674 ms**, save max 9.034 ms; load median **15.656 ms**, load p95 **27.556 ms**, load max 33.714 ms; ukuran DB **344.064 byte**; 0 save gagal; verdict kriteria median/p95 <= 1.000 ms terpenuhi. Perangkat fisik: TIDAK DIUKUR (hanya MuMuPlayer tersedia).
- F-7A-01, F-7A-02, F-7A-03, F-7A-04 sudah diperbaiki dengan test regresi.
- OQ-01, OQ-04, OQ-06, OQ-07, OQ-12, OQ-13, OQ-14 tetap BELUM DIPUTUSKAN.
- Rekomendasi: **GO untuk review Phase 7A**; Phase 7B/7C/8 belum dikerjakan; tidak ada tag `phase-6b-complete`.

## 15.
Phase 7B - Firestore Synchronization & Security Rules (29 Desember 2026)

Status: **Phase 7B selesai untuk development milestone; rekomendasi GO untuk review Phase 7B.** Tidak membuat tag baru dan tidak push.

- Branch: `phase-7b/firestore-sync` dari `5de34625165e83f8ea4ed37523a03ba0be648444`; kode HEAD final: `fe9e210c8c4e48df468ef5857bc0ec952958080a`.
Detail lengkap: `PHASE7B_REPORT.md`.
- Deliverable A: `SyncState` diperluas (`pending | in_flight | synced | failed | conflict`), `SyncOperation` field opsional `baseVersion`, `deviceId`, `createdAt`, `lastAttemptAt`, `serverVersion`, `ackedAt`, `conflict`; `SyncTransport` diperluas (`push(ownerUid, operations, deviceId?)`, `pull(ownerUid, cursor)`, `ack?`); `normalizeOperation` memvalidasi field baru, `in_flight -> pending`, state tak dikenal -> `pending`; `AppState.version` tetap 2.
`BaseEntity.version?: number` opsional ditambahkan.
- Deliverable B: SQLite schema versi 2 dengan tabel `device_state` (key `deviceId`, `activeUid`, `lastSyncAt:<ownerUid>`, `initialDownloadState:<ownerUid>`, `notificationPermission`, `appBuild`), migrasi v1 -> v2 idempoten tanpa menghapus data lama; `mobile/src/platform/deviceStateRepository.ts`, `createSyncCursorStore`.
`deviceId` tidak pernah dikirim ke Firestore.
- Deliverable C: `src/application/syncEngine.ts` - pull paginasi sampai `hasMore === false`, push batch 100 urut `localSequence`, ack mapping, retry backoff 2/4/8/16/32 detik (maks 5 menit, 5 percobaan), error permanen -> `failed`, pruning hanya `synced` (pull sukses / retensi 7 hari / 500 operasi), merge pull non-destruktif (SYNC-08), konflik `edit/edit`, `delete/edit`, `edit/delete` dengan kedua versi, session generation `(uid, generation)` dicek sebelum/sesudah await.
- Deliverable D: `mobile/src/platform/firestoreSyncTransport.ts` (Firebase JS SDK `firebase/firestore`, transaksi + `_operations/{operationId}` idempotensi, `serverTimestamp`, cursor opaque `updatedAtMs|id`, paginasi `startAfter` + `hasMore`); `firestore.rules` (ownerUid == auth.uid, immutable fields, validasi nominal/tipe/dompet/currency/kategori/subject/budget/transfer, field sensitif ditolak, `_operations` create-only, `_devices` metadata-only, default deny); `firebase.json` memuat firestore rules + emulator 127.0.0.1:8080.
- Deliverable E: layar `/sync` (S-26 minimal) dengan status jujur, jumlah non-synced (`unsyncedCount`), daftar konflik (jenis, versi lokal, versi server, tombol `Pakai versi lokal`/`Pakai versi server`), tombol `Coba lagi operasi gagal`; status juga tampil di kartu Pengaturan.
- Deliverable F: wiring `NativeStoreProvider`/`RootLayout`, auto-sync saat app terbuka, AppState `active`, interval periodik 5 menit, session generation; `EXPO_PUBLIC_SYNC_MODE=fake` (dev-only) untuk E2E tanpa Firebase; default kosong = perilaku Phase 7A; `ProductionGuard` tetap fail-closed.
- Deliverable G: test baru `mobile/tests/syncQueue.test.ts` (20), `syncTransportContract.test.ts` (12), `syncConflict.test.ts` (10), `deviceState.test.ts` (7), `firestoreTransport.test.ts` (7), `syncUiState.test.ts` (5), `tests/firestore.rules.test.ts` (12 di Firestore Emulator).
- Deliverable H: flow baru `mobile/e2e/flows/sync-two-device.mjs` (25 check):
  - Run final `2026-12-29T07-49-49-464Z`: **25 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, `gitHead fe9e210`, `dirty=false`.
  - Metodologi: hanya satu MuMuPlayer; "perangkat kedua" disimulasikan oleh fake sync server persisten di AsyncStorage (dev-only), bukan klaim dua perangkat fisik.
- Deliverable I: `PHASE7B_REPORT.md` + update dokumen status Phase 6B/README/QA/inventory/e2e README.
- Host verification final (commit `fe9e210`, dirty=false): web `npm test` **74/74 PASS**, boundary **174 file (53 src + 121 mobile/src) 0 siklus**, SVG guard **121 file 0 pelanggaran**, `npx tsc -b` exit 0, `npm run build` exit 0 (`index-CcNXcVMC.js` 379.17 kB), Auth Emulator **15/15 PASS**, Firestore Emulator rules **12/12 PASS** (JRE portable Temurin 25.0.5.1+2; `firebase.rules-test.json` port 8085 karena 8080 dipakai MiniTool ShadowMaker); mobile `npx tsc --noEmit` exit 0, unit **362/362 PASS** (30 file), `expo install --check` ok, `expo-doctor` **20/20**, `test:charts` PASS, node smoke harness **14/14 PASS**, Android export exit 0 (`entry-d94bcead964ea5d77333290539f1c8fa.hbc`, 5.240.323 byte, 1501 modules), SHA-256 logo identik baseline.
- E2E final MuMuPlayer pada `fe9e210` (`dirty=false`): 19 run lulus, **364 PASS, 0 FAIL, 6 NOT VERIFIED visual, 0 runtime error** (4 flow Phase 7A 48 PASS + flow sync 25 PASS + 14 suite lama 291 PASS).
- Run antara: `phase7a-persistence` `2026-12-29T07-19-16-161Z` gagal 5 PASS / 1 FAIL karena `spawnSync adb ETIMEDOUT` dan 1 baris `ReactNativeJS: Error: undefined` ("Cannot connect to Expo CLI"); diulang lulus 17/17 pada `2026-12-29T07-37-25-610Z`.
Kegagalan lingkungan MuMu/Expo CLI, bukan bug logika aplikasi.
- Benchmark NFR-06 final pada `fe9e210`: save median **3.843 ms**, save p95 **17.078 ms**, save max 44.163 ms; load median **14.427 ms**, load p95 **19.869 ms**, load max 31.761 ms; ukuran DB **352.256 byte**; save gagal 0; 20 sampel save + 20 load; kriteria <= 1.000 ms terpenuhi.
Perangkat fisik: TIDAK DIUKUR.
- OQ-12: **BELUM DIPUTUSKAN - implementasi memakai default aman non-destruktif, menunggu keputusan pemilik produk** (semua konflik disimpan dua versi, dipilih manual).
Semua OQ lain tetap BELUM DIPUTUSKAN.
- Rekomendasi: **GO untuk review Phase 7B**; Phase 7C (Android Notifications) dan Phase 8 (Android QA & APK Release) belum dikerjakan; tidak ada tag `phase-6b-complete`, `phase-7a-complete`, atau `phase-7b-complete`.

## 16.
Phase 7C - Android Notifications (S-25 Pengingat) (29 Desember 2026)

Status: **Phase 7C selesai untuk development milestone; rekomendasi GO untuk review Phase 7C.** Tidak membuat tag baru dan tidak push.

- Branch: `phase-7c/android-notifications` dari `6bb985af73e0516f3099120a57c756bd89eede3e`; kode HEAD final: `4f7868c9bc1a8973fdcd38aec631fa2a8daccff2`. Detail lengkap: `PHASE7C_REPORT.md`.
- Deliverable A: port `NotificationScheduler` di `src/application/ports.ts`; logika murni `src/core/reminderPlan.ts`: `nextClassOccurrences` (8 pertemuan ke depan, waktu lokal perangkat, tidak pernah lampau), `buildReminderPlan`, `diffReminderPlan`, `logicalReminderKey`, `resolveReminderTarget`, `reminderPlanFingerprint`.
- Deliverable B: adapter `mobile/src/platform/notificationScheduler.ts` (`expo-notifications 58.1.12`): `setNotificationHandler`, channel `reminders` "Pengingat ManxTask" importance HIGH suara default, mapping izin, `scheduleNotificationAsync` trigger tanggal + `content.data`, `cancelAllScheduledNotificationsAsync`, listener respons + cold start.
- Deliverable C: `mobile/src/features/notifications/reminderCoordinator.ts`: serial, idempoten (`cancelAll` sebelum jadwal ulang), guard uid/generation, hasil basi tidak ditulis, status `reminderScheduleStatus` di `device_state`.
- Deliverable D: `mobile/src/app/reminders.tsx` (S-25), kartu Pengingat di `settings.tsx`, catatan dinamis di detail/form.
- Deliverable E: wiring `NativeStoreProvider.tsx`/`_layout.tsx`; `'reminders'` di `PROTECTED_ROUTES`; `ProductionGuard` tetap fail-closed.
- Deliverable F: test baru `mobile/tests/reminderPlan.test.ts` (12), `notificationScheduler.test.ts` (10), `reminderCoordinator.test.ts` (12); `reminders.test.ts` +1; `deviceState.test.ts` +1. Total mobile 398/398 PASS di 33 file.
- Deliverable G: flow baru `mobile/e2e/flows/reminders-notifications.mjs`: Run ID `2026-12-29T14-41-11-839Z`, `gitHead 4f7868c`, `dirty=false`: **10 PASS, 1 FAIL, 2 NOT VERIFIED**, `error: null`. R-01/R-02/R-03/R-03a/R-05/R-06/R-06a/R-07/R-08/R-09 PASS (latensi 2197 ms / 1890 ms / 2110 ms); R-04/R-06b NOT VERIFIED dan R-09b FAIL karena bug internal Expo Go 58.0.7 (`LauncherActivity` Room main thread saat tap notifikasi).
- Regresi 19 suite lama (`dirty=false`): **364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error**. `m3-cross-feature` pada `4f7868c` sempat 66 PASS / 4 FAIL karena bug ketergantungan tanggal pada flow lama; flow diperbaiki test-only di `73cfdcf` (production source hash `src`/`mobile/src` identik) dan diulang **70 PASS, 0 FAIL** (Run ID `2026-12-29T18-54-30-257Z`).
- Host final pada `4f7868c`/`73cfdcf` (production source identik): web 74/74, boundary 179 file (54 src + 125 mobile/src) 0 siklus, SVG 125 file 0 pelanggaran, `tsc -b` exit 0, build exit 0 (73 modules, 930ms), Auth Emulator 15/15, Firestore Emulator 12/12, mobile `tsc --noEmit` exit 0, unit 398/398 (33 file), Expo Doctor 20/20, `expo install --check` ok, `test:charts` PASS, Android export exit 0 (`entry-851332dbf0909d8ca62e008f574b9ea2.hbc`, 5.391.009 byte).
- OQ-10, OQ-11 tetap **BELUM DIPUTUSKAN**; tidak ada tag `phase-6b-complete`, `phase-7a-complete`, `phase-7b-complete`, atau `phase-7c-complete`.


## 17.
Phase 8 - Android QA & APK Release (30 Desember 2026)

Status: **Phase 8 selesai untuk internal QA release; rekomendasi GO untuk QA internal dengan catatan.** Tidak membuat tag baru dan tidak push.

- Branch: `phase-8/android-qa-apk-release` dari `0c0ef7e31bc1df06fd4fc7dbb5682b39701f7fff`; commit kode: `c0bed98`, `f0d2858`, `fe5a602`, `80e9fef`. Detail lengkap: `PHASE8_REPORT.md`.
- Deliverable A: `npx expo prebuild --platform android` (tanpa `--clean`); `mobile/android/` di-commit (`fe5a602`); `mobile/app.json` versionCode 1, permission `SCHEDULE_EXACT_ALARM`, adaptive icon final, plugin `expo-notifications` (icon/color `#2563EB`/defaultChannel `reminders`), plugin `expo-splash-screen` light `#FFFFFF`/dark `#0B1220`. Dependency baru: `expo-splash-screen ~58.0.16`; pin peer `expo-router` ke versi bundled SDK 58: `react-native-gesture-handler ~3.3.0`, `react-native-reanimated 4.7.1`, `react-native-worklets 0.13.3`.
- Deliverable B: release signing lewat env/Gradle property `MANXTASK_RELEASE_STORE_FILE`, `MANXTASK_RELEASE_STORE_PASSWORD`, `MANXTASK_RELEASE_KEY_ALIAS`, `MANXTASK_RELEASE_KEY_PASSWORD`; keystore di `.scratch/phase8/keys/` tidak di-commit. APK release: 103.874.007 byte, SHA-256 `6ed955883a477b769f1c41d8d8f39a72c5b948d128b41c26c1c65063bff5ed82`, package `com.manxtask.dev`, versionCode 1, versionName 0.1.0, compileSdk 37/targetSdk 36/minSdk 24, signed v2.
- Deliverable C: E2E `reminders-notifications` di APK debug native (`E2E_TARGET=apk`) Run ID `2026-12-30T03-02-42-031Z`, `gitHead 80e9fef`, `dirty=false`: **18 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error. Regresi 19 suite lama di APK: **364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama)**, 0 runtime error. Total 20 run: 382 PASS, 0 FAIL, 6 NV, 0 runtime error.
- Deliverable D: tidak ada perangkat fisik terhubung; hanya MuMuPlayer `emulator-5554` Android 12/API 32.
- Deliverable E: TalkBack NOT VERIFIED (tidak ada paket TalkBack/TTS); audit accessibility tree 16 layar (font 1.0/1.3): 0 unlabeled clickable, 0 overflow.
- Deliverable F: `lintRelease` exit 0 (0 error, 53 warning; 1 error NewApi diperbaiki). Host final: web 74/74, boundary 179 file 0 siklus, SVG 125 file 0 pelanggaran, `tsc -b` exit 0, build exit 0, Auth Emulator 15/15, Firestore rules 12/12 (JRE 25), mobile `tsc` exit 0, unit 398/398 (33 file), Expo Doctor 19/19 (check non-CNG dinonaktifkan lewat `mobile/package.json`), `expo install --check` ok, charts PASS, Android export exit 0 (`entry-dad47b4b3b7427b92f735387ddbd7d35.hbc`), lint exit 0, release exit 0.
- Deliverable G: fix release crash `ScreenContainer`/`DevModeBanner` -> APK release menampilkan `ProductionGuard` tanpa crash (0 FATAL EXCEPTION). Fix channel `sound: 'default'` -> tidak ada error "Custom sound 'default' not found".
- Deliverable H/I: `PHASE8_REPORT.md` + update dokumen status; cleanup: airplane off, Wi-Fi on, font 1.0, density 320, Metro/Gradle/adb reverse stopped.
- OQ tidak berubah; tidak ada tag `phase-6b-complete`, `phase-7a-complete`, `phase-7b-complete`, `phase-7c-complete`, atau `phase-8-complete`.


## 18.
Phase 9 - Aktivasi Runtime Produksi & Pengerasan Rilis (Release Candidate) (30 Desember 2026)

Status: **Phase 9 selesai untuk release candidate internal QA; rekomendasi CONDITIONAL GO.** Tidak membuat tag baru dan tidak push.

- Branch: `phase-9/production-runtime-rc` dari `11b8693b7748f16568ec79f6d059eee820528195`; commit kode runtime: `8bcbd53`; commit script check: `b4bee84`. Detail lengkap: `PHASE9_REPORT.md`.
- Deliverable A: `planNativeRuntime(env, { dev })` murni di `mobile/src/platform/runtimeMode.ts`; `readNativeRuntimeEnv()` di `runtimeEnv.ts`; `createNativeRuntime` memakai planner; `ProductionConfigError` di `_layout.tsx` memblokir seluruh aplikasi dengan daftar 3 env wajib. Produksi menolak `preview`, emulator, `demo-*`, mode tidak dikenal, dan konfigurasi parsial; storage selalu SQLite persistent; sync hanya `firebase` atau `none`; `devCorruptStorage` tidak diekspos.
- Deliverable B: `mobile/metro.config.js` mengganti `memoryAuth.ts`, `memoryStorageRepository.ts`, dan `nativeFakeSync.ts` dengan stub produksi saat bundle produksi; `mobile/.env.example` dibuat. Grep bundle release final: `dev-password`, `dev@manxtask.local`, `Fake server development`, `corruptStorageForDevelopment`, `dev-user-1`, `Pengguna Development`, `Mode development: autentikasi` = 0.
- Deliverable C: `mobile/tests/runtimeMode.test.ts` (11 test baru); mobile 34 file 409/409 PASS, `MOBILE_TSC:0`; web 74/74; boundary 186 file 0 siklus; SVG 132 file 0 pelanggaran.
- Deliverable D: APK release fail-closed tanpa env 14 PASS/0 FAIL di emulator (deep link `/settings` tetap config error); APK release Firebase dummy non-demo 11 PASS/0 FAIL (layar login, deep link `/settings` butuh login); debug QA E2E pada `8bcbd53` (`dirty=false`): 8 run, 114 PASS, 0 FAIL, 3 NV visual, 0 runtime error, termasuk `reminders-notifications` 18/18 PASS dengan mode pesawat aktif (Run ID `2026-12-30T09-41-51-163Z`), `regression` 13 PASS, `smoke` 10 PASS + 3 NV, `phase7a-persistence` 17, `phase7a-corrupt` 11, `phase7a-benchmark` 10, `sync-two-device` 25, `phase7a-firebase-auth` 10.
- Deliverable E: seluruh host check exit 0: web 74/74, boundary 186 file, SVG 132 file, Auth Emulator 15/15, Firestore 12/12 (JRE 25), mobile unit 409/409, Expo Doctor 19/19 (1 check non-CNG dinonaktifkan resmi + `check-native-config-sync` 30 PASS), lintRelease 0 error/52 warning, assembleRelease exit 0.
- Deliverable F: APK final fail-closed `mobile/android/app/build/outputs/apk/release/app-release.apk`, 103.856.559 byte, SHA-256 `890f5dc32ecb100d4f530bb9b8635909329018c1658f47c63f92a424144de5b1`, signed v2 `CN=ManxTask QA Release`; `PHASE9_REPORT.md` dan dokumen status diperbarui.
- Deliverable G: cleanup terdokumentasi di `.scratch/phase9/logs/final-cleanup-verification.log`; Metro, Gradle daemon, adb reverse dihentikan; airplane off, wifi on, font 1.0, density 320.
- NOT VERIFIED: login jaringan Firebase production, dialog izin notifikasi Android 13+, perangkat fisik (TIDAK ADA PERANGKAT FISIK TERHUBUNG), TalkBack. OQ-01, OQ-04, OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-13, OQ-14 tetap BELUM DIPUTUSKAN.
