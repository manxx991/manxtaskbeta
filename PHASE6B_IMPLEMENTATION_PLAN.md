# PHASE6B_IMPLEMENTATION_PLAN.md

- Proyek: `D:\ManxTask`
- Tanggal: 27 Desember 2026
- Branch: `phase-6b/native-feature-integration`
- Baseline: `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (tag `phase-6a-complete`)
- Status: rencana awal Phase 6B berdasarkan hasil M1 Functional Gap Audit.
Implementasi M2 menunggu architectural review.

## 1.
Roadmap correction (mengikuti keputusan yang disetujui)

Pembagian fase yang berlaku:
- **Phase 6B**: Native Feature Integration & Backend Readiness.
  Fokus pada gap fitur native, integrasi lintas fitur, integritas fungsional, dan kesiapan backend.
Tidak mengimplementasikan backend production.
- **Phase 7A**: SQLite Persistence & Firebase Authentication.
- **Phase 7B**: Firestore Synchronization & Security Rules.
- **Phase 7C**: Android Notifications.
- **Phase 8**: Android QA & APK Release.

Dokumen yang sebelumnya memasukkan production authentication, SQLite, dan Firestore sekaligus ke "Phase 6B" sudah dikoreksi mengikuti pembagian di atas.
Tidak menggabungkan fase tersebut tanpa architectural approval.

## 2.
Prinsip yang dijaga

- React Native + Expo SDK 58 + TypeScript strict + Expo Router + React Context/Hooks + StyleSheet + shared design tokens.
- Shared domain core (`src/core/`), application ports (`src/application/`), CommitQueue, session generation, ownership isolation, existing auth guards, existing branding assets.
- Tidak menambah framework/dependency tanpa kebutuhan yang terbukti; tidak melakukan redesign besar; tidak menduplikasi business logic.
- Tidak menjalankan `npm audit fix --force`, tidak downgrade Expo, tidak downgrade `react-native-svg` breaking, tidak melemahkan SVG guard atau production auth guard.
- Phase 6A bukan production-ready release; production authentication tetap Phase 7A.

## 3.
Milestone

### M1 - Functional Gap Audit (SELESAI pada checkpoint ini)
Tujuan: menemukan gap aktual dari source, dokumen, dan evidence yang ada.

Deliverable:
- `PHASE6B_FUNCTIONAL_AUDIT.md`
- `PHASE6B_REQUIREMENT_TRACEABILITY.md`
- `PHASE6B_IMPLEMENTATION_PLAN.md`
- `PHASE6B_CHECKPOINT.md`

Hasil utama:
- 81 requirement diaudit: 45 IMPLEMENTED, 17 PARTIALLY IMPLEMENTED, 2 DEVELOPMENT ONLY, 2 NOT IMPLEMENTED, 14 DEFERRED TO PHASE 7, 1 DEFERRED TO PHASE 8.
- Gap native yang layak dikerjakan di 6B: S-23 profile setup, persistensi preferensi tema, filter pelajaran pada Tugas, dialog logout dengan pending ops, penanganan storage corrupt/persisted=false native, ringkasan pending read-only.
- Gap deferred: S-25/notifikasi (7C), S-26/sync UI (7B), backend rules/validation (7B).
- Kontrak backend: cukup untuk 7A, perlu ekstensi untuk 7B.

Acceptance criteria M1:
- Traceability matrix lengkap dengan 11 kolom yang diminta dan klasifikasi per requirement.
- Audit mencakup semua area pada instruksi (auth/profile, tasks, schedule/subjects, finance, settings/system states, cross-feature, backend readiness).
- Tidak ada perubahan production source.
- Git checkpoint: tag `phase-6a-complete` dan branch `phase-6b/native-feature-integration`.

Estimasi effort: selesai pada checkpoint ini (audit).

### M2 - Remaining Native Features (M2-A, M2-B, dan M2-C SELESAI)
Tujuan: menutup gap fungsional native yang jelas dan berujung pada PRD, tanpa menyentuh backend.

Kandidat scope (masing-masing butuh architectural review sebelum implementasi):
1.
**S-23 Profil awal** (`/profileSetup` native):
   - Form nama panggilan (wajib, trim) + pilihan Siswa/Mahasiswa dengan penjelasan istilah.
- Memakai `saveProfile` di `src/core/commands/profileCommands.ts`.
- Entry point dari `/settings`; menampilkan identitas aktif.
- Acceptance: nama kosong ditolak; pilihan siswa mengubah istilah `Mata pelajaran/Guru`, mahasiswa `Mata kuliah/Dosen`; perubahan tersimpan pada repository dan tercermin di `/settings`, `/subjects`, `/subjectForm`; ownership guard tetap berlaku.
- Test: unit test `mobile/tests/profile.test.ts` (baru) + targeted E2E `regression.mjs`/flow baru.
- Estimasi: 0,5-1 hari kerja.
2.
**Persistensi preferensi tema**:
   - `ThemeProvider` membaca `state.settings.themePreference` dan menulis perubahan lewat commit ke `AppState.settings` (reuse `DeviceSettings`), atau rancangan provider yang disetujui.
- Tidak membuat status theme tersinkron palsu.
- Acceptance: pilihan Terang/Gelap/Ikuti sistem tersimpan, dibaca ulang setelah reload state/repository, dan mode light/dark tetap berfungsi.
- Test: unit test + E2E `AUTH-15`.
- Estimasi: 0,5 hari kerja.
3.
**Filter tugas berdasarkan pelajaran** (`TSK-04`): **SELESAI (M2-B)**.
   - Mengikuti pola web `TasksScreen`: filter status + pelajaran, reset filter, empty `no-match` yang jelas.
Filter dibatasi ke pelajaran aktif + pelajaran arsip yang masih direferensikan tugas historis.
- Acceptance: memilih pelajaran hanya menampilkan tugas pelajaran tersebut; arsip tidak muncul untuk filter baru tetapi referensi historis tetap terbaca.
- Test: unit test `taskState` + E2E regression.
- Implementasi: `mobile/src/features/tasks/taskState.ts` (`TaskSubjectFilter` type-safe, `taskSubjectFilterOptions`, `isTaskSubjectFilterAvailable`, `findTaskSubjectFilterOption`, `resolveTaskSubjectFilter`, `groupTasksForList`), `mobile/src/app/(tabs)/tasks.tsx` (BottomSheet draft/applied), `mobile/tests/taskFilter.test.ts` (26 tes), `mobile/e2e/flows/m2b-task-filter.mjs` (main/responsive).
- Estimasi: 0,5 hari kerja (selesai).
4.
**Pending ops read-only + logout warning** (`AUTH-07`, `FIN-09`, persiapan `S-26`): **SELESAI (M2-C)**.
   - Menampilkan jumlah operasi pending akun aktif di `/settings` dengan bahasa jujur dan tanpa payload/ID/klaim tersinkron.
- Dialog logout menyebut jumlah pending, menjelaskan cloud sync belum tersedia dan queue tidak dihapus; save berlangsung dan failed save menunggu retry diblokir dengan aman (OQ-07 belum final; tidak ada opsi discard baru).
- Test: `mobile/tests/storageState.test.ts` (29 tes) + `mobile/e2e/flows/m2c-storage.mjs --part=pending`.
- Implementasi: `mobile/src/features/storage/{storageState,logoutPolicy}.ts`, `mobile/src/store/NativeStoreProvider.tsx`, `mobile/src/app/settings.tsx`.
- Estimasi: 0,5 hari kerja (selesai).
5.
**Native storage issue state** (persiapan Phase 7A): **SELESAI (M2-C)**.
   - Menangani `LoadResult.corrupt`, `LoadResult.persisted=false`, `message`, `raw` dari `StorageRepository`; layar blocked aman `StorageIssueScreen` dengan tombol `Coba muat ulang` (retry), tanpa reset otomatis dan tanpa menampilkan payload mentah.
Permanent backup/recovery tetap Phase 7A.
- Tidak menimpa data rusak sebelum ada load valid; mutasi diblokir saat `corrupt`/`load-error`.
- Test: `mobile/tests/storageState.test.ts` (B8-B19) + `mobile/e2e/flows/m2c-storage.mjs --part=storage`.
- Estimasi: 0,5-1 hari kerja (selesai).

Status 27 Desember 2026: **M2-A (S-23 profile setup + device-scoped theme preference) SELESAI**, **M2-B (Task Subject Filter) SELESAI**, dan **M2-C (Pending Operations & Storage Issues) SELESAI**; ketiganya terverifikasi di MuMuPlayer (lihat `PHASE6B_M2_REPORT.md`).
Seluruh kandidat M2 Remaining Native Features sudah dikerjakan; M2 selesai.

Di luar M2 (jangan dikerjakan di 6B):
- S-25 reminder management dan notifikasi Android (Phase 7C).
- S-26 sync screen penuh, sync worker, Firestore (Phase 7B).
- Firebase Auth production, Google Sign-In, email reset nyata, SQLite (Phase 7A).
- Aset branding Android final, APK, iOS (Phase 8).

Acceptance criteria M2:
- Semua item yang dipilih lulus unit tests dan targeted E2E di MuMuPlayer (explicit serial, lock, run-scoped evidence, 0 runtime error).
- Tidak ada functional placeholder yang tidak terdokumentasi.
- Existing test suite tetap 69/69 web, 203/203 native (15 file, termasuk crossFeature.test.ts 8 tes), 15/15 auth emulator, 0 pelanggaran boundary/SVG.

Estimasi total M2: 2-3 hari kerja.

### M3 - Cross-Feature Integration (SELESAI)
Tujuan: memverifikasi seluruh relasi data yang sudah ada tetap konsisten setelah M2 dan menambah bukti device untuk relasi yang belum diuji E2E.

Scope:
- Verifikasi Beranda <-> Tugas <-> Jadwal <-> Keuangan <-> Pengaturan setelah S-23/theme/filter/pending.
- Tambah test/assertion untuk: task update tercermin di Beranda; subject rename di task/schedule; archived subject tidak tersedia untuk entri baru; schedule update di Beranda; transaction update di wallet/budget/report; transfer exclusion; category rename di laporan historis; account switching dan logout scoping.
- Tambah targeted E2E baru bila memungkinkan untuk subject rename atau minimal perluas `regression.mjs` dengan penandaan yang stabil.
Tidak membuat perhitungan saldo/laporan baru di UI.

Deliverable:
- Update `PHASE6B_FUNCTIONAL_AUDIT.md`/traceability dengan bukti E2E baru.
- Targeted E2E report dengan explicit serial dan per-device lock.

Acceptance criteria:
- Semua relasi pada bagian 7 instruksi terverifikasi oleh unit test atau E2E; tidak ada FAIL; 0 runtime error.
- Ownership isolation dan financial integrity tetap lulus.

Hasil aktual (28 Desember 2026): **M3 SELESAI; rekomendasi GO.** Unit test `mobile/tests/crossFeature.test.ts` 8/8 PASS (`M3-1..M3-8`); total unit test mobile 203/203 (15 file). E2E final `m3-cross-feature.mjs --part=main` Run ID `2026-12-28T10-24-15-796Z`: **70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error** (`error: null`) pada `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e` (`dirty=false`); regression `regression.mjs` **13 PASS** (Run ID `2026-12-28T11-11-31-477Z`, `dirty=false`); optional `m4c-chart --suite=rename` 3 PASS, 0 FAIL, 1 NOT VERIFIED visual (`VR-QA12`, bukan blocker). Host tests: web 69/69, boundary 152 file, SVG guard 102 file, `tsc -b` exit 0, `npm run build` exit 0, mobile `tsc --noEmit` exit 0, `inputPolicy` 7/7, `deviceLock` 7/7, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.953 bytes). Tidak ada perubahan production source di `src/core`, `src/application`, atau `mobile/src` pada M3. Dokumentasi lengkap: `PHASE6B_M3_REPORT.md`. M4 dan M5 belum dimulai; tidak ada tag `phase-6b-complete`.

Estimasi: 0,5-1 hari kerja (selesai).

### M4 - Functional Integrity & Regression (SELESAI)
Tujuan: menjalankan regression lengkap setelah perubahan M2/M3.

Scope dan test strategy:
- Web: `npm test` (69/69), `npx tsc -b`, `npm run build`, boundary check, SVG security guard, `npm run test:auth:emulator` (15/15).
- Mobile: `npx tsc --noEmit`, 10+ mobile test files, Expo Doctor 20/20, `npx expo install --check`, Android export, `npm run test:charts`, node smoke harness 14/14.
- MuMuPlayer: `auth --part=core`, `auth --part=branding`, `regression`, `smoke`, `m4c-chart --suite=fixture`, native smoke harness 14/14; semua dengan explicit serial + exclusive lock.
- Manual/automated khusus: edit transaksi lintas bulan (M4C QA-13) minimal satu E2E atau manual terverifikasi.
- Verifikasi aset logo dan bundle tetap identik.

Acceptance criteria:
- 0 FAIL, 0 runtime error pada seluruh suite final.
Visual NV yang tersisa harus diinspeksi terpisah.
- Tidak ada regresi pada CommitQueue, ownership, financial integrity.
- Report final dengan gitHead bersih (dirty=false) dan evidence lengkap.

Hasil aktual (28 Desember 2026): **M4 SELESAI; rekomendasi GO.** Seluruh bukti final pada `gitHead 74ab76ddccea0bb948e4c5ae381020a695ef7fb9` (`dirty=false`).
Host web: `npm test` 69/69 PASS, boundary 152 file 0 siklus, SVG guard 102 file 0 pelanggaran, `npx tsc -b` exit 0, `npm run build` exit 0, Auth Emulator 15/15 PASS.
Host mobile: `npx tsc --noEmit` exit 0, unit test 203/203 PASS (15 file), Expo Doctor 20/20, `expo install --check` ok, `test:charts` PASS, node smoke harness 14/14 PASS, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.952 bytes), logo SHA-256 identik baseline.
E2E MuMuPlayer final: `auth --part=core` 22 PASS, `auth --part=branding` 16 PASS, `regression` 13 PASS, `smoke` 10 PASS + 3 NV visual, `m4c-chart --suite=fixture` 24 PASS + 3 NV visual, `m4-crossmonth` 20 PASS = **105 PASS, 0 FAIL, 6 NV visual, 0 runtime error**.
Edit transaksi lintas bulan (`REP-06`/`QA-13-CROSSMONTH`) terverifikasi E2E (Run ID `2026-12-28T14-44-15-334Z`) dan `QA-13-CROSSMONTH` menjadi `IMPLEMENTED`.
Dokumentasi lengkap: `PHASE6B_M4_REPORT.md`.
M5 belum dimulai; tidak ada tag `phase-6b-complete`.

Estimasi: 0,5-1 hari kerja (selesai).

### M5 - Backend Readiness & Phase 7A Handoff
Tujuan: menyiapkan spesifikasi integrasi Phase 7A tanpa mengimplementasikan backend production.

Deliverable:
- Spesifikasi SQLite `StorageRepository` (schema/tabel atau dokumen JSON, transaksi atomik, backup/corrupt recovery, migrasi `migrateState`).
- Spesifikasi adapter Firebase Auth native (pemetaan `AuthAdapter`, error mapping, sesi, email verification/Google decision).
- Spesifikasi ekstensi `SyncOperation`/`SyncTransport` untuk Phase 7B, termasuk daftar keputusan yang belum diambil (OQ-12).
- Daftar risiko dan rencana mitigasi final (duplicate write, partial commit, lost update, account race, stale session, corrupt storage, offline replay, financial integrity, migration, sync conflict).
- Update dokumen roadmap/handoff.
- Tidak menginstal `expo-sqlite`/Firebase native dependency pada checkpoint audit; implementasi setelah approval.

Acceptance criteria:
- Kontrak dan keputusan arsitektur tercatat; semua risiko punya status dan mitigasi.
- Tidak ada perubahan production backend/source yang tidak disetujui.
- Phase 6B exit criteria terpenuhi.

Hasil aktual (28 Desember 2026): **M5 SELESAI secara dokumentasi; rekomendasi GO untuk review/approval Phase 6B.** Deliverable: `PHASE7A_BACKEND_SPEC.md` (spesifikasi SQLite `StorageRepository` + Firebase Auth native), `PHASE7B_SYNC_SPEC.md` (ekstensi `SyncOperation`/`SyncTransport`, `DeviceState`, OQ-12, catatan Firestore Security Rules), `PHASE6B_M5_REPORT.md` (laporan final + risk register 10 risiko + checklist 13 exit criteria). Tidak ada perubahan kode produksi, dependency, skema SQLite nyata, atau Firebase native (`git diff --stat 559de9ae...HEAD -- src mobile/src mobile/app package.json mobile/package.json` kosong). Verifikasi host: `npm test` 69/69 PASS, boundary 152 file 0 siklus, SVG guard 102 file 0 pelanggaran, `npx tsc -b` exit 0, `cd mobile && npx tsc --noEmit` exit 0. E2E perangkat TIDAK DIJALANKAN karena M5 tidak mengubah production source; bukti E2E terakhir tetap M4 pada `74ab76d`. Keputusan terbuka (OQ-01, OQ-04, OQ-06, OQ-07, OQ-12, OQ-13, OQ-14) tetap BELUM DIPUTUSKAN - menunggu keputusan pemilik produk. Tidak ada tag `phase-6b-complete`.

Estimasi: 0,5-1 hari kerja (selesai secara dokumentasi).

## 4.
Ringkasan estimasi effort

| Milestone | Estimasi |
| --- | --- |
| M1 Functional Gap Audit | selesai |
| M2 Remaining Native Features | 2-3 hari kerja |
| M3 Cross-Feature Integration | 0,5-1 hari kerja |
| M4 Functional Integrity & Regression | 0,5-1 hari kerja |
| M5 Backend Readiness & Phase 7A Handoff | 0,5-1 hari kerja (selesai secara dokumentasi) |
| **Total tersisa** | **0 hari kerja untuk dokumentasi Phase 6B**; M1-M5 selesai secara dokumentasi, menunggu review/approval pemilik dan keputusan OQ sebelum Phase 7A/7B |

## 5.
Keputusan arsitektur yang diperlukan sebelum M2

1.
Sumber preferensi tema: `AppState.settings.themePreference` (rekomendasi) vs preferensi lokal perangkat; bagaimana urutan `ThemeProvider` dan `NativeStoreProvider`.
2.
Isi layar S-23: nama panggilan + studentType, apa ada keterangan istilah; apakah default tetap `mahasiswa`.
3.
Filter pelajaran tugas: sheet filter (paritas web) atau chips; apakah mencakup pelajaran arsip.
4.
Pending ops di settings: tampilkan jumlah saja atau daftar ringkas; apakah logout memblokir atau hanya memberi peringatan (OQ-07).
5.
Penanganan storage corrupt: perilaku backup/kosongkan dan apakah memakai `moveCorruptAside`/`backupText`/`corruptRaw` directly.
6.
Perluasan `AuthAdapter` untuk verifikasi email/Google dan `SyncTransport` untuk pull/ack (diputuskan sebelum 7A/7B).
7.
Kebijakan konflik `OQ-12` tetap menjadi keputusan pemilik produk sebelum Phase 7B; jangan diasumsikan.

## 6.
Proposed Phase 6B exit criteria

- Seluruh requirement Phase 6B (M1-M5) terpenuhi dan `PHASE6B_*` docs diperbarui dengan evidence final.
- Tidak ada functional placeholder yang tidak terdokumentasi (S-25/S-26/S-27 yang memang deferred ditandai jelas).
- Cross-feature consistency terverifikasi (unit + E2E).
- Ownership isolation dan financial integrity terjaga; tidak ada FAIL pada test terkait.
- Existing regression suite tetap lulus: web 69/69, mobile 127/127+, Auth Emulator 15/15, Expo Doctor 20/20, boundary 0 siklus, SVG guard 0 pelanggaran, lock tests lulus.
- MuMuPlayer targeted E2E lulus dengan explicit serial, per-device lock, run-scoped evidence, 0 runtime error.
- Backend readiness plan tersedia untuk Phase 7A/7B, termasuk risiko dan keputusan yang belum diputuskan.
- Production-only requirements tetap terpisah di Phase 7A/7B/7C/8.
- Working tree bersih, `git diff --check` PASS, tidak ada raw evidence/credential yang di-commit, tidak ada tag `phase-6b-complete` tanpa approval.

## 7.
Update Phase 7A - SQLite Persistence & Firebase Authentication (29 Desember 2026)

Status: **Phase 7A diimplementasikan dan diverifikasi pada branch `phase-7a/sqlite-firebase-auth`; rekomendasi GO untuk review Phase 7A.** Detail lengkap: `PHASE7A_REPORT.md`.

- SQLite `StorageRepository` native (`mobile/src/platform/sqliteStorageRepository.ts`, `sqliteSchema.ts`) dengan Opsi 1 (dokumen JSON `AppState` di `kv['manxtask.v2']`), PRAGMA WAL/synchronous=FULL/busy_timeout=5000/foreign_keys=ON, transaksi atomik, migrasi `migrateState`, dan CO2 backup/corrupt.
- `DevicePreferencesRepository` SQLite (`mobile/src/platform/sqliteDevicePreferences.ts`) di tabel terpisah `device_preferences`; `ThemeProvider` tetap di luar `NativeStoreProvider`.
- Firebase Auth native adapter (`mobile/src/platform/firebaseAuth.ts`, `authMode.ts`, `nativeAuth.ts`) memakai Firebase JS SDK + AsyncStorage; `google: 'unavailable'`; env `EXPO_PUBLIC_FIREBASE_*`, `EXPO_PUBLIC_AUTH_MODE`, `EXPO_PUBLIC_AUTH_EMULATOR` (emulator `http://10.0.2.2:9099`).
- Perbaikan F-7A-01, F-7A-02, F-7A-03, F-7A-04 dengan test regresi.
- Wiring default development SQLite; `EXPO_PUBLIC_STORAGE_MODE=memory` khusus E2E lama/fault injection.
- Test host: web 74/74 PASS, boundary 165 file 0 siklus, mobile 300/300 PASS (24 file), Expo Doctor 20/20, Android export exit 0.
- E2E MuMuPlayer (HEAD `e9ed145`, `dirty=false`): 18 run, 339 PASS, 0 FAIL, 6 NV visual, 0 runtime error.
- Benchmark NFR-06 (MuMuPlayer): save median 4.536 ms, p95 6.674 ms; load median 15.656 ms, p95 27.556 ms; DB 344.064 byte.
- Phase 7B (Firestore sync/rules), 7C (notifikasi), dan 8 (APK) belum dikerjakan; OQ tetap BELUM DIPUTUSKAN.

## 8.
Update Phase 7B - Firestore Synchronization & Security Rules (29 Desember 2026)

Status: **Phase 7B selesai untuk development milestone; rekomendasi GO untuk review Phase 7B.** Detail lengkap: `PHASE7B_REPORT.md`.

- `SyncOperation`/`SyncState`/`SyncTransport` diperluas sesuai `PHASE7B_SYNC_SPEC.md` (field opsional baru, state `pending | in_flight | synced | failed | conflict`, `push`/`pull`/`ack?`, `PullCursor`, `PullResult`, `SyncConflict`); `AppState.version` tetap 2 dan `normalizeOperation` mempertahankan/memvalidasi field baru serta memulihkan `in_flight -> pending`.
- `DeviceState` + cursor di SQLite schema v2 (`device_state`), key per owner; `deviceId` tidak dikirim ke Firestore.
- Sync engine murni `src/application/syncEngine.ts`: pull paginasi sampai `hasMore` false, push batch 100 urut `localSequence`, ack/idempotensi `operationId`, retry backoff, error permanen, pruning hanya `synced`, merge non-destruktif, konflik manual, session generation.
- Adapter Firestore `mobile/src/platform/firestoreSyncTransport.ts` + `firestore.rules` + `firebase.json` (firestore rules, emulator 127.0.0.1:8080); rules diuji di Firestore Emulator (12/12 PASS, memakai `firebase.rules-test.json` port 8085 karena port 8080 di mesin ini dipakai layanan sistem MiniTool ShadowMaker).
- UI `/sync` (S-26 minimal), status di Pengaturan, daftar konflik dengan resolusi manual, tombol retry failed; fake sync server dev-only via `EXPO_PUBLIC_SYNC_MODE=fake`.
- Test host: web 74/74, boundary 174 file 0 siklus, SVG 121 file 0 pelanggaran, `tsc -b` exit 0, build exit 0, Auth Emulator 15/15, Firestore rules 12/12; mobile tsc 0, 362/362 PASS (30 file), Expo Doctor 20/20, install check ok, charts PASS, smoke 14/14, Android export exit 0 (`entry-d94bcead964ea5d77333290539f1c8fa.hbc`, 5.240.323 byte).
- E2E MuMuPlayer final pada `fe9e210` (`dirty=false`): 19 run lulus, 364 PASS, 0 FAIL, 6 NV visual, 0 runtime error; flow baru `sync-two-device` 25 PASS.
- Benchmark NFR-06 final (MuMuPlayer): save median 3.843 ms, p95 17.078 ms; load median 14.427 ms, p95 19.869 ms; DB 352.256 byte; perangkat fisik TIDAK DIUKUR.
- OQ-12: BELUM DIPUTUSKAN - default aman non-destruktif; semua OQ tetap BELUM DIPUTUSKAN.
- Phase 7C dan Phase 8 belum dikerjakan; tidak ada tag baru.

## 9.
Update Phase 7C - Android Notifications (29 Desember 2026)

Status: **Phase 7C selesai untuk development milestone; rekomendasi GO untuk review Phase 7C.** Detail lengkap: `PHASE7C_REPORT.md`.

- Port `NotificationScheduler` di `src/application/ports.ts` + logika murni `src/core/reminderPlan.ts` (`nextClassOccurrences`, `buildReminderPlan`, `diffReminderPlan`, `logicalReminderKey`, `resolveReminderTarget`, `reminderPlanFingerprint`).
- Adapter `expo-notifications 58.1.12` (`mobile/src/platform/notificationScheduler.ts`) + plugin `expo-notifications` di `mobile/app.json`; channel `reminders` "Pengingat ManxTask", trigger tanggal, listener respons + cold start.
- Koordinator serial/idempoten `mobile/src/features/notifications/reminderCoordinator.ts` dengan guard sesi/generation dan status di `device_state.reminderScheduleStatus`.
- Layar S-25 `/reminders` (`mobile/src/app/reminders.tsx`), kartu Pengingat di `/settings`, catatan pengingat dinamis di detail tugas/jadwal dan form.
- Wiring `NativeStoreProvider.tsx`/`_layout.tsx`: penjadwalan ulang saat ready, perubahan data (commit/pull/konflik), resume, logout/ganti akun; izin tidak pernah diminta otomatis.
- E2E baru `reminders-notifications` Run ID `2026-12-29T14-41-11-839Z` pada `4f7868c` (`dirty=false`): 10 PASS, 1 FAIL (R-09b Expo Go), 2 NOT VERIFIED (tap notifikasi terblokir bug Expo Go).
- Regresi 19 suite lama: 364 PASS, 0 FAIL, 6 NV visual, 0 runtime error (flow `m3-cross-feature` diperbaiki test-only di `73cfdcf` lalu diulang 70/70 PASS; production source identik `4f7868c`).
- Host final: web 74/74, boundary 179 file 0 siklus, SVG 125 file 0 pelanggaran, `tsc -b` exit 0, build exit 0, Auth Emulator 15/15, Firestore Emulator 12/12, mobile `tsc --noEmit` exit 0, unit 398/398 (33 file), Expo Doctor 20/20, `expo install --check` ok, charts PASS, Android export exit 0 (`entry-851332dbf0909d8ca62e008f574b9ea2.hbc`, 5.391.009 byte).
- OQ-10/OQ-11 tetap BELUM DIPUTUSKAN; tidak ada tag baru.


## 10.
Update Phase 8 - Android QA & APK Release (30 Desember 2026)

Status: **Phase 8 selesai untuk internal QA release; rekomendasi GO untuk QA internal dengan catatan.** Detail lengkap: `PHASE8_REPORT.md`.

- Prebuild native `npx expo prebuild --platform android` (tanpa `--clean`), `mobile/android/` di-commit (`fe5a602`) dengan release signing env/Gradle property `MANXTASK_RELEASE_*` (keystore tidak di-commit), `android.enableShrinkResourcesInReleaseBuilds=true`, `android.cmakeVersion=3.31.6`, dan `tools:targetApi="33"` pada `windowSplashScreenBehavior`.
- `mobile/app.json`: versionCode 1, `SCHEDULE_EXACT_ALARM`, adaptive icon final, plugin `expo-notifications` (icon, color `#2563EB`, defaultChannel `reminders`), plugin `expo-splash-screen` (light `#FFFFFF`, dark `#0B1220`, `imageWidth` 200).
- Branding final: icon, foreground/background/monochrome, splash, notification icon, favicon dibuat dari `logo-mark.png` dengan `.scratch/phase8/tools/generate_brand_assets.py`; hash ada di `PHASE8_REPORT.md` bagian 3.1.
- Bug aplikasi ditemukan dan diperbaiki: `ScreenContainer` merender `DevModeBanner` (yang memanggil `useNativeStore`) di luar `NativeStoreProvider` sehingga APK release crash saat cold start di `ProductionGuard`; sekarang `DevModeBanner` hanya dirender saat `storeStatus` true. `notificationScheduler` tidak lagi mengirim `sound: 'default'` ke `setNotificationChannelAsync` karena expo-notifications menganggapnya file raw custom.
- Harness E2E: `E2E_TARGET=apk` target `com.manxtask.dev` (`mobile/e2e/adb/device.mjs`); `logs.mjs` hanya menghitung `E AndroidRuntime`/`FATAL EXCEPTION`; `reminders-notifications.mjs` menambah R-10 channel, R-11 cold start, R-12 foreground, R-13 logout cancel, R-14 ganti akun, polling shade deterministik + fallback koordinat, latensi jam perangkat.
- E2E APK final pada `80e9fef` (`dirty=false`): `reminders-notifications` 18 PASS, 0 FAIL, 0 NV, 0 runtime error (Run ID `2026-12-30T03-02-42-031Z`); regresi 19 suite 364 PASS, 0 FAIL, 6 NV visual, 0 runtime error.
- Host final: web 74/74, boundary 179 file, SVG 125 file, `tsc -b` 0, build 0, Auth Emulator 15/15, Firestore rules 12/12, mobile tsc 0, unit 398/398 (33 file), Expo Doctor 19/19 (1 check non-CNG dinonaktifkan resmi lewat package.json), expo install check ok, charts PASS, export android 0, lintRelease 0 (0 error, 53 warning), assembleRelease 0.
- APK release: `com.manxtask.dev` versionCode 1 versionName 0.1.0, 103.874.007 byte, SHA-256 `6ed955883a477b769f1c41d8d8f39a72c5b948d128b41c26c1c65063bff5ed82`; APK release menampilkan `ProductionGuard` fail-closed; QA fungsional memakai APK debug native.
- Tidak ada tag baru; OQ tidak berubah.


## 11.
Update Phase 9 - Aktivasi Runtime Produksi & Pengerasan Rilis (Release Candidate) (30 Desember 2026)

Status: **Phase 9 selesai untuk release candidate internal QA; rekomendasi CONDITIONAL GO.** Detail lengkap: `PHASE9_REPORT.md`.

- Runtime produksi aktif berdasarkan `planNativeRuntime(env, { dev: __DEV__ })` (`mobile/src/platform/runtimeMode.ts`), bukan `__DEV__` semata. Produksi fail-closed: menolak `EXPO_PUBLIC_AUTH_MODE=preview`, `EXPO_PUBLIC_AUTH_EMULATOR=1`, project `demo-*`, mode tidak dikenal, dan konfigurasi Firebase tidak lengkap. Konfigurasi valid membuka layar login produksi; storage produksi selalu SQLite persistent; sync produksi hanya `firebase` atau `none`; `devCorruptStorage` hanya ada di development.
- `resolveAuthConfig` shared core kini menolak `preview` saat `prod=true` dan pesan emulator tidak lagi menyarankan preview. Perilaku web development tidak berubah (web 74/74 PASS).
- `mobile/metro.config.js` mengganti modul development dengan stub produksi (`memoryAuth.production.ts`, `memoryStorageRepository.production.ts`, `nativeFakeSync.production.ts`). Bundle release final: `dev-password`, `dev@manxtask.local`, `Fake server development`, `corruptStorageForDevelopment`, `dev-user-1`, `Pengguna Development`, `Mode development: autentikasi` semuanya 0.
- Verifikasi perangkat: APK release tanpa env fail-closed 14 PASS/0 FAIL; APK release Firebase dummy non-demo 11 PASS/0 FAIL (login jaringan Firebase production NOT VERIFIED). E2E debug APK pada `8bcbd53` (`dirty=false`): 8 run, 114 PASS, 0 FAIL, 3 NV visual, 0 runtime error; `reminders-notifications` 18/18 PASS dengan mode pesawat aktif (Run ID `2026-12-30T09-41-51-163Z`), `regression` 13 PASS, `smoke` 10 PASS + 3 NV, `phase7a-persistence` 17, `phase7a-corrupt` 11, `phase7a-benchmark` 10, `sync-two-device` 25, `phase7a-firebase-auth` 10.
- Host check final semua exit 0: web 74/74, boundary 186 file 0 siklus, SVG 132 file, Auth Emulator 15/15, Firestore 12/12 (JRE 25), mobile unit 409/409 (34 file), Expo Doctor 19/19 (check non-CNG dinonaktifkan resmi + `check-native-config-sync` 30 PASS), `expo install --check` ok, charts PASS, export:android exit 0, lintRelease 0 error/52 warning, assembleRelease exit 0, e2e harness 20/20.
- APK final fail-closed: 103.856.559 byte, SHA-256 `890f5dc32ecb100d4f530bb9b8635909329018c1658f47c63f92a424144de5b1`, signed v2 `CN=ManxTask QA Release`, `com.manxtask.dev` versionCode 1 versionName 0.1.0, minSdk 24/targetSdk 36/compileSdk 37.
- Tetap NOT VERIFIED: login jaringan Firebase production (AUTH-08 tetap PARTIALLY IMPLEMENTED), dialog izin Android 13+ (hanya API 32), perangkat fisik (TIDAK ADA PERANGKAT FISIK TERHUBUNG), TalkBack. OQ tidak diputuskan sendiri. Tidak ada tag baru.
