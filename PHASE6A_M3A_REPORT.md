# PHASE6A_M3A_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 24 Desember 2026
Tahap: Phase 6A - Native UI & Navigation, M3A - Native Tasks Module
Baseline: commit `0315c6a` (`docs: approve phase 6A M1-M2 physical Android verification`)
Branch kerja: `phase-6a/native-ui-navigation`
Commit implementasi: `f673b0e` (`feat(mobile): implement native tasks list, detail, and form`)
Commit tests: `eb8e4ec` (`test(mobile): add task workflow regression coverage`)

Status Delivery Gate M3A: **GO (USER-VERIFIED PASS)**. Implementasi, verifikasi otomatis, dan pengujian HP Android fisik telah dikonfirmasi pengguna:
- Physical Android QA: **51/51 PASS**.
- Native task regression: **16/16 PASS**.
- Error handling dan data recovery: **7/7 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Perangkat: **Redmi 10C**; **Android 13**; **Expo Go 58.0.7**.
- Seluruh skenario CRUD berhasil; simulasi gagal simpan berhasil; error banner tampil; draft tetap utuh; tidak ada false success snackbar; retry berhasil tanpa duplikasi; invalid task route menampilkan `ErrorState`; tidak ada crash.
- Tidak ada bug yang dilaporkan. Screenshot belum diserahkan.

Masukan pengguna untuk tahap berikutnya: pilihan pengingat tugas direvisi menjadi 3 jam, 6 jam, dan 1-3 hari sebelum tenggat, serta dilanjutkan dengan M3B Schedule & Subjects.

## 1. Ringkasan

M3A selesai:

1. Daftar tugas native `/tasks` dengan filter Semua/Aktif/Selesai, pengelompokan Terlambat/Mendatang/Selesai, urutan shared study rules, label Contoh, checkbox toggle, akses detail, dan akses tambah tugas.
2. Detail tugas native `/taskDetail?id=` dengan tampilan field PRD, selesai/buka kembali, edit, hapus dengan konfirmasi, dan penanganan ID tidak valid/tidak ditemukan/lintas-owner.
3. Formulir tambah/edit tugas `/new/task` (opsional `?id=`) berbasis satu `TaskForm` reusable, dengan date/time picker native, validasi, stable draft ID, retry-safe, konfirmasi keluar, dan loading/disabled state.
4. Integrasi Beranda: `TaskRow` di Beranda membuka detail tugas; selektor `homeUpcomingTasks` dan `groupTasksForList` memakai state shared yang sama.
5. Development fixtures: Muat/Hapus data contoh, simulasi gagal simpan berikutnya, route detail tugas tidak ditemukan.
6. Regression tests mobile 16 tes (termasuk seluruh skenario wajib yang dapat diotomatiskan).

M3B (Jadwal & Mata Pelajaran) belum diimplementasikan, hanya direncanakan di bagian 11.

## 2. Layar dan route baru

| Screen ID | Layar | Route | File | Status |
| --- | --- | --- | --- | --- |
| S-03 | Daftar tugas | `/tasks` | `mobile/src/app/(tabs)/tasks.tsx` | SELESAI (M3A) |
| S-04 | Detail tugas | `/taskDetail?id=<taskId>` | `mobile/src/app/taskDetail.tsx` | SELESAI (M3A) |
| S-05 | Tambah/edit tugas | `/new/task` dan `/new/task?id=<taskId>` | `mobile/src/app/new/task.tsx` + `mobile/src/features/tasks/TaskForm.tsx` | SELESAI (M3A) |

Route stack `taskDetail` ditambahkan di `mobile/src/app/_layout.tsx`.

Navigasi:
- Tab Tugas -> daftar tugas.
- Tombol `+` di header Tugas dan tombol tambah pada empty state -> `/new/task`.
- Ketuk judul/baris tugas (selain checkbox) di daftar -> `/taskDetail?id=...`.
- Ketuk baris tugas di Beranda -> `/taskDetail?id=...`.
- Detail -> tombol Edit atau ikon edit -> `/new/task?id=...`; tombol Hapus/ikon hapus -> konfirmasi.
- Tombol back header, back Android, dan tombol "Kembali ke Tugas" pada state not found.

## 3. Komponen reusable dan file yang berubah

Komponen baru:
- `mobile/src/components/ChoiceChip.tsx`: chip pilihan tunggal 48 dp untuk filter, prioritas, dan pengingat.
- `mobile/src/components/SelectField.tsx`: field pemicu pemilih (mata pelajaran) dengan label/error/helper.

Modul baru:
- `mobile/src/features/tasks/taskState.ts`: pure helpers untuk filter, grouping, sorting, subject options, validasi form, parsing date/time lokal, detail lookup ber-owner, dan selector Beranda.
- `mobile/src/features/tasks/TaskForm.tsx`: form reusable tambah/edit.

Komponen diperbarui:
- `mobile/src/components/AppInput.tsx`: tambah `inputStyle` untuk textarea catatan.
- `mobile/src/components/TaskRow.tsx`: memakai helper prioritas dari `taskState`, label aksesibilitas "buka detail tugas".
- `mobile/src/components/index.ts`: ekspor `ChoiceChip`, `SelectField`.

Layar diperbarui:
- `mobile/src/app/(tabs)/index.tsx`: `homeUpcomingTasks`, buka detail tugas dari Beranda.
- `mobile/src/app/(tabs)/tasks.tsx`: daftar tugas native (SectionList, filter, empty/no-match states).
- `mobile/src/app/taskDetail.tsx`: baru.
- `mobile/src/app/new/task.tsx`: memakai `TaskForm` dan `useLocalSearchParams` untuk edit.
- `mobile/src/app/settings.tsx`: fixture dev (simulasi gagal simpan, buka detail not found).
- `mobile/src/app/_layout.tsx`: route `taskDetail`.

Store/platform:
- `mobile/src/store/NativeStoreProvider.tsx`: menambah `simulateNextSaveFailure` (dev fixture).
- `mobile/src/platform/memoryStorageRepository.ts`: `failNextSave(count)` untuk fixture.
- `mobile/src/platform/idGenerator.ts`: dipakai untuk draft ID tetap.

Dependency/konfigurasi:
- `mobile/package.json` + `mobile/package-lock.json`: `@react-native-community/datetimepicker` `9.2.1` (lihat bagian 6).
- `mobile/app.json`: plugin `@react-native-community/datetimepicker` ditambahkan otomatis oleh `npx expo install`.
- `mobile/tsconfig.json`: `"exclude": ["tests"]` agar test Node (butuh `node:test`, tidak memakai `@types/node`) tidak mengganggu typecheck app; test dibundel/dijalankan terpisah dengan rolldown.
- `mobile/.gitignore`: mengabaikan `tests/.tasks.test.mjs`.

Regression test:
- `mobile/tests/tasks.test.ts` (16 tes).

## 4. Data flow dan shared commands

### 4.1 Daftar tugas
`useNativeStore().state` (hasil `scopeState(raw, uid)`) -> `groupTasksForList(state, filter)`:
- `activeTasks(state)` -> `sortTasks()` (shared `@manxtask/core/study`).
- Filter `semua` / `belum` (label "Aktif") / `selesai`.
- Split: Terlambat (`status === 'belum'` + `isOverdue`), Mendatang, Selesai.
- Setiap baris memakai `subjectName` untuk nama pelajaran (termasuk arsip yang masih `alive`), `TaskRow` untuk tampilan.
- Checkbox -> `toggleTaskDone` lewat `update()` -> `CommitQueue` -> `StorageRepository`; snackbar hanya bila `result === 'saved'`.

### 4.2 Detail tugas
- `findTaskForDetail(state, id, uid)` -> `findOwned` shared core.
- Tampilan: judul, pelajaran, tenggat, prioritas, status, pengingat, `completedAt`, catatan, label Contoh, status Terlambat.
- Aksi: `toggleTaskDone`, navigasi edit, `deleteTask` (dengan `Alert` konfirmasi). Semua lewat `update()`/CommitQueue; navigasi hanya setelah hasil `saved`.

### 4.3 Tambah/edit tugas
- `TaskForm` memakai `createTask` (create) atau `updateTask` (edit) dari `@manxtask/core/commands/taskCommands`.
- Draft ID tetap dari `nativeIdGenerator.next()` (expo-crypto UUID v4) dan `createTask` memakai `upsertById` shared core, sehingga retry/simpan ulang tidak menggandakan baris.
- Validasi form murni di `taskState.ts`: judul wajib, tanggal/waktu valid, prioritas valid, reminder valid, subjek harus tersedia untuk owner aktif (arsip hanya boleh dipertahankan saat edit).
- Pilihan pelajaran:
  - Tugas baru: hanya `activeSubjects(state)` (arsip tidak bisa dipilih).
  - Mode edit: jika tugas lama merujuk subjek yang diarsipkan, subjek tersebut tetap tampil sebagai "(diarsipkan)" agar referensi lama tidak hilang; subjek arsip lain tidak dapat dipilih.
- Pengingat: opsi Nonaktif / 15 / 30 / 60 menit disimpan ke `reminderLeadMinutes`; UI menampilkan peringatan bahwa pengiriman notifikasi Android belum tersedia (Phase 7C). Tidak ada permintaan izin notifikasi dan tidak ada `expo-notifications` pada M3A.
- Bila simpan gagal: tetap di form, isian tidak hilang, `StoreStatusBanner` menampilkan error + "Coba lagi"/"Tutup", tidak ada snackbar sukses. Bila berhasil: snackbar sukses tampil lalu `router.back()`.
- Konfirmasi keluar bila form kotor: tombol back header dan `BackHandler` Android menampilkan `Alert` "Perubahan belum disimpan" dengan pilihan "Tetap mengedit" atau "Keluar tanpa menyimpan".

### 4.4 Integrasi Beranda
- Beranda memakai `homeUpcomingTasks(state)` dari `mobile/src/features/tasks/taskState.ts` yang memanggil shared `activeTasks` + `sortTasks` dan memfilter `status === 'belum'`.
- Daftar Tugas memakai `groupTasksForList(state, ...)` pada state store yang sama; tidak ada state tugas kedua.
- Tugas baru/selesai/dibuka kembali/perubahan deadline/prioritas/hapus otomatis tercermin di Beranda karena keduanya membaca `scopeState(raw, uid)`.

## 5. Status 20 skenario wajib

| # | Skenario | Jenis bukti | Hasil |
| --- | --- | --- | --- |
| 1 | Tambah tugas valid | Automated: `tambah tugas valid: validasi form, createTask, dan operasi pending` | PASS |
| 2 | Tolak judul kosong | Automated: `tolak judul kosong` | PASS |
| 3 | Tolak deadline tidak valid | Automated: `tolak deadline tidak valid` | PASS |
| 4 | Validasi prioritas | Automated: `validasi prioritas dan pilihan pengingat` | PASS |
| 5 | Edit tugas tanpa duplikasi | Automated: `edit tugas tanpa membuat duplikasi` | PASS |
| 6 | Tandai selesai | Automated: `tandai selesai lalu buka kembali tugas` | PASS |
| 7 | Buka kembali tugas | Automated: `tandai selesai lalu buka kembali tugas` | PASS |
| 8 | Hapus tugas | Automated: `hapus tugas dan invalid task route` | PASS |
| 9 | Batalkan konfirmasi hapus | Manual UI: tombol "Batal" pada `Alert` tidak memanggil `remove` | USER-VERIFIED PASS (51/51 physical Android QA) |
| 10 | Filter Semua/Aktif/Selesai | Automated: `filter Semua/Aktif/Selesai, grouping, sorting, dan status terlambat` | PASS |
| 11 | Pengurutan deadline dan prioritas | Automated: test filter/grouping (t-future-1 sebelum t-future-2; prioritas tetap pada task) | PASS |
| 12 | Status keterlambatan | Automated: test filter/grouping (section Terlambat) + `isOverdue` shared | PASS |
| 13 | Archived subject handling | Automated: `archived subject handling: tidak muncul untuk tugas baru, tetap tampil saat edit` | PASS |
| 14 | Ownership isolation | Automated: `ownership isolation: akun B tidak dapat membaca atau mengubah tugas A` | PASS |
| 15 | Stable draft ID | Automated: `stable draft ID: simpan ulang dengan ID sama memperbarui baris yang sama` | PASS |
| 16 | Failed save dan retry | Automated: `failed save + retry: tidak duplikasi dan tidak berubah menjadi sukses palsu` | PASS |
| 17 | Tidak ada false success snackbar | Static + automated + manual UI: `TaskForm`, `TasksScreen`, `taskDetail` hanya `notify` setelah `result === 'saved'`; simulasi gagal simpan di HP menampilkan error banner tanpa snackbar sukses | USER-VERIFIED PASS (51/51 physical Android QA) |
| 18 | Sinkronisasi Beranda dan Tugas melalui shared state | Automated: `Beranda dan Tugas membaca state bersama yang sama` | PASS |
| 19 | Invalid task route | Automated: `hapus tugas dan invalid task route` + static: `TaskForm`/`taskDetail` menampilkan `ErrorState` untuk ID tidak ditemukan | PASS |
| 20 | Demo data label | Automated: `demo data label: tugas contoh membawa isDemo dan demoBatchId` | PASS |

Fixture development tambahan:
- `fixture development: failNextSave menggagalkan satu save memory lalu pulih` -> PASS.
- `draftFromTask mempertahankan tanggal dan jam lokal` -> PASS.

## 6. Evaluasi date/time picker

Kebutuhan: input tanggal dan waktu deadline native yang berjalan pada Expo Go SDK 58 tanpa development build.

Evaluasi:
- React Native core tidak menyediakan date/time picker.
- `@react-native-community/datetimepicker` adalah library yang didukung di Expo Go (Expo docs "Third-party libraries supported in Expo Go").
- Versi pada `mobile/node_modules/expo/bundledNativeModules.json` adalah `9.2.1`, dan `apps/expo-go/package.json` branch `sdk-58` di repo `expo/expo` juga mencantumkan `@react-native-community/datetimepicker` `9.2.1`.
- Dipasang dengan `npx expo install @react-native-community/datetimepicker` -> versi `9.2.1`; `app.json` otomatis menambahkan plugin `@react-native-community/datetimepicker`.
- Kegunaan: `DateTimePickerAndroid.open` mode `date` dan `time` (`is24Hour: true`), dialog native Android.
- Risiko: hanya Android yang diuji/tertargetkan; Expo Go SDK 58 harus masih tersedia sampai store update ke SDK 59 (awal Januari 2027); package dapat perlu diperbarui saat upgrade SDK. Tidak memerlukan development build selama memakai Expo Go SDK 58.

Keputusan: dipakai. Hasil `npx expo install --check` -> "Dependencies are up to date".

## 7. Reminder UI

- Opsi pada saat M3A: Nonaktif, 15, 30, 60 menit. **Direvisi 24 Desember 2026** menjadi Nonaktif, 180, 360, 1440, 2880, 4320 menit melalui shared `src/core/reminders.ts`; legacy 15/30/60 tetap terbaca. Lihat `PHASE6A_M3B_REPORT.md` bagian 2.
- Disimpan pada `reminderLeadMinutes` di Task.
- Jika aktif, form dan detail menampilkan peringatan: "Pengingat disimpan sebagai preferensi. Pengiriman notifikasi Android belum tersedia pada Phase 6A dan dijadwalkan pada Phase 7C."
- Tidak ada permintaan izin notifikasi, tidak ada penjadwalan notifikasi, tidak ada dependency `expo-notifications` pada M3A.
- Tidak ada klaim bahwa pengingat aktif secara operasional.

## 8. UI states dan development fixtures

| State | Cara memicu | Status |
| --- | --- | --- |
| Empty list | Buka `/tasks` saat akun kosong | Tersedia |
| Empty filtered result | Selesaikan semua tugas lalu pilih filter "Aktif", atau filter yang tidak punya data | Tersedia |
| Loading | Layar awal "Menyiapkan sesi pengembangan…"; `StoreStatusBanner` indikator saat saving | Tersedia (memory cepat, indikator bisa sangat singkat) |
| Saving | Saat commit berlangsung, tombol Simpan loading/disabled dan banner "Menyimpan perubahan…" | Tersedia |
| Validation error | Kosongkan judul, pilih deadline tidak valid, dsb. | Tersedia |
| Storage failure | Pengaturan -> Diagnostik pengembangan -> "Simulasikan gagal simpan berikutnya", lalu simpan tugas | Tersedia (dev only) |
| Retry | Setelah storage failure, tekan "Coba lagi" pada banner error | Tersedia (dev fixture) |
| Task not found | Pengaturan -> "Buka detail tugas tidak ditemukan" atau ID dihapus/tidak valid | Tersedia (dev fixture untuk route) |
| Completed task | Toggle checkbox atau tombol "Tandai selesai" | Tersedia |
| Overdue task | Tambah tugas dengan tanggal/waktu lampau (diizinkan PRD TSK-07) | Tersedia |
| Demo data | Pengaturan -> "Muat data contoh" | Tersedia |
| Archived subject reference | Automated test; UI pengelolaan subject baru tersedia di M3B | Test PASS; UI pending M3B |

## 9. Hasil verifikasi

Web (root):

```text
npm test
ℹ tests 69
ℹ pass 69
ℹ fail 0
info: Import graph: 93 file (49 src + 44 mobile/src), 0 siklus
info: import.meta.env di src/infrastructure/web/auth/index.ts
info: import.meta.env di src/screens/AuthScreen.tsx
info: Mobile: 44 file diperiksa; shared core via @manxtask/core dan @manxtask/application
PASS: batas arsitektur aman (93 file, 93 modul diperiksa).
WEB_TEST_EXIT:0
WEB_TSC_EXIT:0
npm run build: exit 0, 71 modules, index-4N038dIu.css 29.10 kB, index-Co5li5sw.js 368.73 kB
WEB_BUILD_EXIT:0
npm audit: found 0 vulnerabilities
WEB_AUDIT_EXIT:0
```

Auth Emulator: `15 tes, 15 lulus, 0 gagal`, exit 0.

Mobile:

```text
MOBILE_TSC_EXIT:0
npx expo-doctor: Running 20 checks on your project... 20/20 checks passed. No issues detected! DOCTOR_EXIT:0
npx expo install --check: Dependencies are up to date. CHECK_EXIT:0
npx expo export --platform android: exit 0
_expo/static/js/android/entry-0c9e12e9214f7782fc021a92f1fb0709.hbc (2.7MB)
EXPORT_EXIT:0
node --test tests/.tasks.test.mjs: tests 16, pass 16, fail 0, TASKS_TEST_EXIT:0
scripts/smoke-node.ts: SUMMARY 14/14 PASS, 0 FAIL, SMOKE_EXIT:0
npm audit: 3 moderate severity vulnerabilities, MOBILE_AUDIT_EXIT:1 (minimatch transitive)
```

Metro development server final (dipertahankan berjalan untuk pengujian pengguna):
- `cd D:\ManxTask\mobile && npx expo start --go --lan --clear`
- Session `proc_6f5047e587de`, wrapper PID 11860, node Metro PID 10324 (listener 8081).
- Metro URL: `exp://192.168.18.21:8081`
- Dev bundle via LAN HTTP 200, 6.167.749 bytes.
- Metro log: `Android Bundled 21826ms node_modules\expo-router\entry.js (1393 modules)` tanpa error/warning.

Catatan: Metro log sebelumnya sempat menampilkan error sementara saat file sedang diganti (hot reload); setelah semua perubahan selesai, Metro di-restart dengan `--clear` dan log final bersih.

## 10. Native runtime verification

Status: **USER-VERIFIED PASS / GO** (konfirmasi pengguna, 24 Desember 2026).

- Physical Android QA: **51/51 PASS**.
- Native task regression: **16/16 PASS**.
- Error handling dan data recovery: **7/7 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Seluruh skenario CRUD berhasil, termasuk tambah, detail, edit, hapus, batalkan hapus, complete, reopen, filter, prioritas, deadline, date/time picker, keyboard, snackbar, integrasi Beranda, light/dark/system theme, font scaling, back button, safe area, scroll, dan smoke test 14/14.
- Simulasi gagal simpan berhasil: error banner tampil, draft utuh, tidak ada false success snackbar, retry berhasil tanpa duplikasi.
- Invalid task route menampilkan `ErrorState`. Tidak ada crash atau red screen.
- Screenshot: belum diserahkan.
- Tidak ada bug yang dilaporkan pengguna.

## 11. Rencana M3B (belum diimplementasikan)

Cakupan M3B sesuai instruksi, akan dikerjakan hanya setelah M3A disetujui:

### Jadwal
- Agenda harian dan mingguan (`/schedule`), pemilihan tanggal, navigasi minggu sebelumnya dan berikutnya, tombol kembali ke hari ini.
- Detail jadwal (`/classDetail?id=`): pelajaran, hari, jam mulai/selesai, ruangan, pengajar, pengingat, edit/hapus dengan konfirmasi.
- Tambah/edit jadwal (`/classForm` atau `/new/class` + `?id=`): pelajaran, hari, waktu, ruangan, pengajar, peringatan benturan memakai `collisions` shared core, validasi waktu selesai > mulai.
- Empty state dan label data contoh.

### Mata pelajaran
- Daftar mata pelajaran, tambah, edit, arsip/pulihkan, hapus dengan aturan shared core (`activeSubjects`, `toggleSubjectArchive`, `deleteSubject`).
- Pemilihan mata pelajaran di form jadwal.
- Informasi pengajar dan ruangan sesuai domain model.

### Shared rules
- `nextClass`, `classesForDay`, `collisions`, `activeSubjects`, ownership, archived subject handling.
- Perubahan jadwal akan tercermin di Beranda (`nextClass`, `classesForDay`) melalui `NativeStoreProvider`.
- Tidak menambah kalender eksternal, Google Calendar, atau fitur di luar PRD.

## 12. Known limitations dan NOT TESTED

Dipertahankan:

- APK mandiri dan Gradle build: **NOT TESTED** (tidak ada JDK/Android SDK).
- Firebase Authentication produksi: **NOT TESTED**.
- Google Sign-In: **NOT TESTED / belum diimplementasikan**.
- SQLite persistence: **belum diimplementasikan** (memory adapter development; data hilang saat aplikasi ditutup).
- Firestore Security Rules: **NOT TESTED**.
- Firestore synchronization: **NOT TESTED / belum diimplementasikan**.
- Android notifications: **NOT TESTED / belum ada fitur** (reminder hanya preferensi; Phase 7C).
- TalkBack: **NOT TESTED**.
- Lint: **NOT CONFIGURED**.
- iOS: **NOT TESTED**.
- `mobile/npm audit`: 3 moderate vulnerabilities transitive `minimatch` via `@expo/fingerprint`/`expo`; tidak masuk bundle Android; jangan jalankan `npm audit fix --force`; lihat `PHASE5C_REPORT.md` 13.3.
- Visual review terbatas pada konfirmasi pengguna (tanpa screenshot).
- M3B (Jadwal & Subjects) belum diimplementasikan.

## 13. Delivery Gate M3A

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Daftar tugas native selesai | PASS (implementasi + automated) | `mobile/src/app/(tabs)/tasks.tsx`, test `filter Semua/Aktif/Selesai...` |
| Detail tugas berfungsi | PASS (implementasi + automated/static) | `mobile/src/app/taskDetail.tsx`, test invalid route/ownership |
| Tambah, edit, hapus, complete, reopen berfungsi dalam memory mode | PASS (implementasi + automated) | `TaskForm.tsx`, test create/edit/delete/toggle; runtime HP pending |
| Filter dan pengurutan konsisten | PASS (automated) | `groupTasksForList` + 16 mobile tests |
| Beranda dan Tugas memakai shared state | PASS (automated) | test `Beranda dan Tugas membaca state bersama yang sama` |
| Tidak ada duplikasi business rules | PASS | boundary check 93 file, 0 siklus; core rule definitions tetap 1 di `src/core` |
| Ownership dan retry safety terjaga | PASS (automated) | test ownership isolation, stable draft ID, failed save + retry |
| Web baseline tetap lulus | PASS | 69/69 unit, 15/15 Auth Emulator, tsc 0, build 0, audit 0 |
| Mobile TypeScript dan Expo Doctor lulus | PASS | `tsc --noEmit` 0; `expo-doctor` 20/20 |
| Android bundle export berhasil | PASS | `.hbc` 2.7 MB, exit 0 |
| Pengujian perangkat dikonfirmasi pengguna | PASS (USER-VERIFIED) | Physical Android QA 51/51 PASS, task regression 16/16, error handling/data recovery 7/7, smoke 14/14; Redmi 10C, Android 13, Expo Go 58.0.7 |
| Dokumentasi lengkap | PASS | report ini + checkpoint + inventory + plan |
| Working tree bersih | PASS | setelah commit final |

**Keputusan: GO untuk M3A.** Implementasi, verifikasi otomatis, dan pengujian HP Android fisik dinyatakan lulus. Tag `phase-6a-complete` tidak dibuat karena M4 dan M5 belum selesai.
