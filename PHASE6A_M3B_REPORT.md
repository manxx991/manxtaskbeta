# PHASE6A_M3B_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 24 Desember 2026
Tahap: Phase 6A - Native UI & Navigation, M3B - Native Schedule & Subjects + Revisi Pengingat Tugas
Baseline: commit `5af992ee447d1b15d3dc815c73f6fa555e8ae430` (setelah M3A)
Branch kerja: `phase-6a/native-ui-navigation`

Commit:
- M3A approval docs: `9464b82` (`docs: approve phase 6A M3A physical Android verification`)
- Reminder revision: `7a6a021` (`feat: revise academic task reminder preferences`)
- Subject management: `f9a05bb` (`feat(mobile): implement native subject management`)
- Schedule + Home integration: `88af77a` (`feat(mobile): implement native schedule and home integration`)
- Regression tests: `6de85e9` (`test(mobile): add reminder and schedule regression coverage`)
- Schedule date chip touch target: `4a163ed` (`fix(mobile): keep schedule date chips at 48 dp touch target`)
- Dokumentasi ini: commit setelah `4a163ed`.

Delivery Gate M3B: **GO (USER-VERIFIED PASS)**. Physical Android QA: **73/73 PASS**; native regression tests: **46/46 PASS**; runtime smoke test: **14/14 PASS**; perangkat **Redmi 10C**, Android **13**, Expo Go **58.0.7**; tidak ada bug atau catatan tambahan; screenshot belum diserahkan.

## 1. Finalisasi M3A

Pengguna menyelesaikan pengujian M3A pada perangkat fisik:

- Physical Android QA: **51/51 PASS**.
- Native task regression: **16/16 PASS**.
- Error handling dan data recovery: **7/7 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Seluruh skenario CRUD berhasil; simulasi gagal simpan berhasil; error banner tampil; draft tetap utuh; tidak ada false success snackbar; retry berhasil tanpa duplikasi; invalid task route menampilkan `ErrorState`; tidak ada crash.
- Screenshot belum diserahkan; tidak ada bug yang dilaporkan.
- Status M3A: **GO (USER-VERIFIED PASS)**.

Bukti dicatat di `PHASE6A_M3A_REPORT.md`, `PHASE6A_CHECKPOINT.md`, `PHASE6A_IMPLEMENTATION_PLAN.md`, dan `NATIVE_UI_INVENTORY.md` pada commit `9464b82`.

Masukan pengguna yang ditindaklanjuti pada M3B: pilihan pengingat tugas menjadi 3 jam, 6 jam, dan 1-3 hari sebelum tenggat.

## 2. Revisi Pengingat Tugas

### 2.1 Sumber kebenaran bersama

Dibuat `src/core/reminders.ts` sebagai satu-satunya sumber pilihan dan format label pengingat untuk web dan native:

| Ekspor | Isi |
| --- | --- |
| `TASK_REMINDER_OPTIONS` | 180 (3 jam sebelum), 360 (6 jam sebelum), 1440 (1 hari sebelum), 2880 (2 hari sebelum), 4320 (3 hari sebelum) |
| `TASK_LEGACY_REMINDER_OPTIONS` | 15 (15 menit sebelum), 30 (30 menit sebelum), 60 (1 jam sebelum) - hanya untuk kompatibilitas data lama |
| `SCHEDULE_REMINDER_OPTIONS` | 5 (5 menit sebelum), 15 (15 menit sebelum), 30 (30 menit sebelum), 60 (1 jam sebelum), 120 (2 jam sebelum) |
| `SCHEDULE_LEGACY_REMINDER_OPTIONS` | 10 (10 menit sebelum), 30 (30 menit sebelum) - kompatibilitas data lama |
| `formatReminderLabel(minutes)` | `Nonaktif` untuk 0/undefined/null, `N hari sebelum` bila kelipatan 1440, `N jam sebelum` bila kelipatan 60, selain itu `N menit sebelum` |
| `taskReminderChoices(currentMinutes?)` | Nonaktif + pilihan baru + nilai lama `(nilai lama)` bila sedang diedit |
| `scheduleReminderChoices(currentMinutes?)` | Nonaktif + pilihan jadwal + nilai lama `(nilai lama)` bila sedang diedit |
| `isTaskReminderChoice(minutes, legacyValue?)` | Validasi nilai tugas: Nonaktif, pilihan baru, atau nilai lama yang sedang diedit |
| `isScheduleReminderChoice(minutes, legacyValue?)` | Validasi nilai jadwal: Nonaktif, pilihan jadwal, atau nilai lama yang sedang diedit |
| `reminderAt(dateIso, leadMinutes)` | Menghitung waktu pengingat (`date - minutes`) atau `null` bila nonaktif/invalid |
| `isReminderTimePassed(dateIso, leadMinutes, now?)` | Apakah waktu pengingat sudah terlewati |
| `REMINDER_NOTIFICATION_NOTE` | Teks bersama: pengingat hanya preferensi; pengiriman notifikasi Android Phase 7C |
| `MAX_TASK_REMINDER_MINUTES` / `MAX_SCHEDULE_REMINDER_MINUTES` | 4320 / 120 (konstanta deskriptif pilihan; domain model tidak memiliki batas keras) |

`src/core/format.ts` juga ditambah `weekdayName(weekday)` agar nama hari konsisten di web/native.

### 2.2 Audit seluruh penggunaan reminder

| Lokasi | Temuan | Tindakan |
| --- | --- | --- |
| `src/core/types.ts` | `Task.reminderLeadMinutes?: number`, `WeeklyClass.reminderLeadMinutes?: number`, `DeviceSettings.remindersEnabled` | Tidak diubah; field dipertahankan. Tidak ada batas maksimal di domain. |
| `src/core/commands/taskCommands.ts` | Meneruskan `reminderLeadMinutes || undefined` | Dipertahankan; tidak ada perubahan perilaku. |
| `src/core/commands/scheduleCommands.ts` | Meneruskan `reminderLeadMinutes || undefined` | Dipertahankan; tidak ada perubahan perilaku. |
| `src/core/format.ts` | Belum ada formatter label pengingat | Ditambah `weekdayName`; formatter pengingat ada di `src/core/reminders.ts`. |
| `src/core/demo.ts` | Tidak mengisi `reminderLeadMinutes` (undefined = Nonaktif) | Dipertahankan; data demo tidak rusak. |
| `src/core/migrate.ts` | Menyalin baris task/class apa adanya; tidak memigrasi reminder | Dipertahankan; tidak ada silent migration. Test memastikan nilai lama tetap utuh. |
| `src/screens/TaskFormScreen.tsx` (web) | Daftar hardcoded 0/15/30/60 | Memakai `taskReminderChoices` dan `REMINDER_NOTIFICATION_NOTE`; menampilkan info bila waktu pengingat sudah terlewati. |
| `src/screens/TaskDetailScreen.tsx` (web) | `15 menit sebelum` manual | Memakai `formatReminderLabel`; info waktu terlewati dan catatan notifikasi. |
| `src/screens/ScheduleScreens.tsx` (web) | Daftar hardcoded 0/10/30 dan label manual | Memakai `scheduleReminderChoices` dan `formatReminderLabel`; legacy 10 tetap tampil saat edit. |
| `mobile/src/features/tasks/TaskForm.tsx` | Opsi 0/15/30/60 | Memakai `taskReminderChoices`, `isReminderTimePassed`, `REMINDER_NOTIFICATION_NOTE`; info deadline terlewati. |
| `mobile/src/features/tasks/taskState.ts` | Validasi reminder memakai daftar lokal | Validasi memakai `isTaskReminderChoice`; legacy hanya diterima saat edit nilai tersebut. |
| `mobile/src/app/taskDetail.tsx` | Label manual | Memakai `formatReminderLabel`; info waktu terlewati dan catatan notifikasi. |
| `mobile/src/features/schedule/*` | Baru | Memakai `scheduleReminderChoices`, `formatReminderLabel`, `REMINDER_NOTIFICATION_NOTE`. |
| `tests/phase5b.test.ts` | `reminderLeadMinutes: 15` untuk scheduleCommand | Tetap valid (nilai lama tidak diubah assertion-nya). |
| `PRD_Aplikasi_Pelajar_MVP_v0.1.md` | Tidak ada daftar interval tetap (OQ-11) | Ditambah catatan implementasi preferensi pengingat. |
| `design.md` | Hint interval belum ditetapkan | Ditambah catatan implementasi pada 17.1. |

### 2.3 Backward compatibility

- Nilai lama tugas 15, 30, 60 menit tetap valid dan dapat dibaca.
- Nilai lama jadwal (mis. 10 menit) tetap valid dan dapat dibaca.
- Saat edit, nilai lama yang tidak ada di daftar baru ditampilkan sebagai pilihan khusus berlabel `(nilai lama)`.
- Mengedit field lain (misalnya judul) tanpa mengubah pengingat mempertahankan nilai lama; tidak ada migrasi otomatis ke 180/360/1440 dan tidak ada penggantian diam-diam.
- Data contoh tidak memiliki reminder (Nonaktif) dan tidak diubah.
- Bila deadline terlalu dekat sehingga waktu pengingat sudah terlewati, form dan detail menampilkan: "Waktu pengingat sudah terlewati untuk tenggat ini. Pilih pengingat yang lebih singkat atau ubah tenggat." (detail menampilkan versi singkat).
- Tidak ada permintaan izin notifikasi, tidak ada penjadwalan notifikasi, dan tidak ada kelas/paket notifikasi baru. `REMINDER_NOTIFICATION_NOTE` menyatakan pengiriman notifikasi Android dijadwalkan Phase 7C.

### 2.4 Test reminder

File `mobile/tests/reminders.test.ts` (10 tes):

1. `pilihan pengingat tugas baru sesuai permintaan pengguna` - PASS.
2. `seluruh pilihan pengingat tugas baru valid dan tersimpan` - PASS.
3. `reminder nonaktif disimpan sebagai undefined dan berlabel Nonaktif` - PASS.
4. `format label menit, jam, dan hari` - PASS.
5. `legacy reminder 15/30/60 tetap valid dan berlabel khusus saat edit` - PASS.
6. `edit tugas tanpa mengubah legacy reminder mempertahankan nilai lama` - PASS.
7. `migrasi tidak mengubah nilai reminder lama secara diam-diam` - PASS.
8. `invalid reminder values ditolak` - PASS.
9. `perhitungan waktu reminder lintas hari` - PASS.
10. `pilihan pengingat jadwal terpisah dari tugas dan mempertahankan nilai lama` - PASS.

## 3. M3B - Subject Management

Route:
- `/subjects` (`mobile/src/app/subjects.tsx`): daftar mata pelajaran aktif + section "Diarsipkan (N)", akses tambah, empty state.
- `/subjectForm` dan `/subjectForm?id=<id>` (`mobile/src/app/subjectForm.tsx` + `mobile/src/features/subjects/SubjectForm.tsx`): tambah/edit/detail informasi, simpan, arsip/pulihkan, hapus.

Fitur:
- Terminology mengikuti `studentType` (`subjectTerms`): siswa = "Mata pelajaran"/"Guru", mahasiswa = "Mata kuliah"/"Dosen" (PRD ACA-05).
- Validasi nama wajib (`validateSubjectDraft`), pesan Indonesia sesuai terminology; nama guru/dosen opsional.
- Shared commands: `createSubject`, `updateSubject`, `toggleSubjectArchive`, `deleteSubject` dari `@manxtask/core/commands/subjectCommands`.
- Stable draft ID (`nativeIdGenerator`) dan `upsertById` shared core mencegah duplikasi saat retry.
- `subjectUsage` menghitung jumlah tugas dan jadwal aktif yang merujuk subjek.
- Subject yang dipakai tidak dapat dihapus dari UI; tombol Hapus hanya tampil bila `usage.used === false`; arsip/pulihkan tersedia via `toggleSubjectArchive`.
- Subjek arsip tidak muncul di pilihan tugas/jadwal baru (`activeSubjects`); referensi lama tetap menampilkan nama (`subjectName`).
- Hapus memakai konfirmasi `Alert`; arsip tidak destruktif.
- Ownership: `findSubjectForDetail` memakai `findOwned`; state store sudah `scopeState(raw, uid)`; command/CommitQueue menolak perubahan akun lain.
- Akses dari halaman Jadwal (ikon `book-outline`), dari Pengaturan, dan dari BottomSheet pemilih pelajaran di TaskForm/ScheduleForm. Navigasi ke `/subjects` mempertahankan draft TaskForm/ScheduleForm di stack.
- Storage failure: tetap di form, error banner dari `ScreenContainer`/`StoreStatusBanner`, tombol "Coba lagi" memakai `retrySave`; snackbar sukses hanya setelah `saved`.

Test `mobile/tests/subjects.test.ts` (9 tes) semuanya PASS:
- terminologi, validasi, tambah/edit, perubahan nama tercermin pada tugas/jadwal, arsip/pulihkan + referensi lama, usage/delete, ownership, failed save + retry, invalid route.

## 4. M3B - Schedule Management

Route:
- `/schedule` (`mobile/src/app/(tabs)/schedule.tsx`): agenda harian dan mingguan.
- `/classDetail?id=<id>` (`mobile/src/app/classDetail.tsx`): detail jadwal.
- `/new/class` dan `/new/class?id=<id>` (`mobile/src/app/new/class.tsx` + `mobile/src/features/schedule/ScheduleForm.tsx`): tambah/edit jadwal.

Fitur daftar:
- Header datar "Jadwal" dengan aksi "Mata pelajaran" dan "Tambah jadwal".
- Toggle Harian/Mingguan (touch target 48 dp).
- Navigasi minggu sebelumnya/berikutnya (`addDays` +-7 hari), label rentang minggu, tombol "Hari ini".
- Week strip 7 hari (Senin sampai Minggu) dengan lebar 56 dp per tanggal, dapat digulir horizontal, indikator tanggal terpilih, label aksesibilitas hari + tanggal.
- Agenda harian memakai `classesForDay`; agenda mingguan dikelompokkan per hari Senin-Minggu memakai `classesForDay`.
- Setiap baris memakai `ScheduleRow`: waktu mulai/selesai, nama subjek, ruangan, pengajar, label Contoh, akses detail.
- Empty state: "Belum ada jadwal" + tombol tambah bila tidak ada jadwal; "Belum ada jadwal pada <hari>" bila hari terpilih kosong.
- Pergantian minggu/bulan/tahun ditangani lewat Date lokal; test mencakup 28 Des 2026 - 3 Jan 2027.

Detail jadwal:
- Menampilkan nama mata pelajaran (atau "Mata pelajaran tidak tersedia"), label Contoh, label "Diarsipkan" bila subjeknya diarsipkan, "Berulang setiap minggu", hari, jam, ruangan, guru/dosen, pengingat, dan peringatan benturan dari shared `collisions`.
- Aksi Edit jadwal dan Hapus jadwal dengan konfirmasi.
- Invalid ID, jadwal tidak ditemukan, cross-owner: `ErrorState` dengan tombol kembali ke Jadwal.
- Catatan: model `WeeklyClass` tidak memiliki field catatan, sehingga tidak ditambahkan field baru.

Form jadwal:
- Reusable `ScheduleForm` untuk tambah/edit.
- Field: mata pelajaran (SelectField + BottomSheet; `activeSubjects` + subject arsip saat edit), hari (7 ChoiceChip), jam mulai dan selesai (DateTimePickerAndroid mode time, 24 jam), ruangan, nama guru/dosen, pengingat.
- Validasi murni `validateScheduleDraft`: subject wajib dan tersedia untuk owner, hari 0-6, format jam `HH:MM`, waktu selesai harus setelah waktu mulai, reminder valid.
- Jadwal lintas tengah malam tidak diterima; mengikuti PRD SCH-02/OQ-09 yang belum menetapkan dukungan lintas tengah malam dan prototipe web (`end > start`).
- Benturan jadwal memakai shared `collisions`; peringatan ditampilkan dan pengguna harus mencentang "Tetap simpan meski benturan" sebelum tombol Simpan aktif (PRD SCH-05). Tidak ada larangan overlap baru di luar aturan shared.
- Pengingat jadwal terpisah dari pengingat tugas: Nonaktif/5/15/30/60/120 menit. Nilai lama (mis. 10 menit) tetap tampil sebagai `(nilai lama)` saat edit dan dipertahankan tanpa migrasi.
- Stable draft ID, `createClass`/`updateClass` shared commands, loading/disabled, keyboard-aware scroll, konfirmasi keluar jika kotor (termasuk BackHandler), retry tanpa duplikasi, navigasi hanya setelah `saved`, snackbar hanya setelah `saved`.

Test `mobile/tests/schedule.test.ts` (11 tes) semuanya PASS:
- weekDates/navigasi lintas bulan-tahun, validasi form, tambah/edit/hapus, agenda harian/mingguan + `nextClass`, `collisions`, archived subject, ownership, stable draft + failed save/retry, demo label, legacy reminder 10, invalid route.

## 5. Shared State & Home Integration

- Semua layar membaca `NativeStoreProvider` yang sama; tidak ada state bisnis kedua.
- `homeUpcomingTasks` (Beranda) dan `groupTasksForList` (Tugas) sama-sama memakai state `scopeState(raw, uid)`.
- Beranda:
  - Kartu "Kelas berikutnya" membuka `/classDetail?id=<id>` bila ada kelas; jika tidak ada membuka `/schedule`.
  - Baris "Jadwal hari ini" dapat ditekan dan membuka detail jadwal.
  - Baris tugas membuka detail tugas.
- Perubahan jadwal (tambah/edit/hapus) langsung memperbarui agenda, `nextClass`, dan `classesForDay` di Beranda karena semuanya memakai shared `study` rules dan store yang sama.
- Perubahan nama subjek langsung tercermin di tugas dan jadwal (`subjectName` membaca state terbaru).
- `AppTabBar` tombol tambah tengah membuka aksi "Tambah jadwal" yang menuju `/new/class` (form native sebenarnya).
- Ownership isolation, session generation guard, serialized CommitQueue, atomic logical commit, stable draft ID, dan retry safety tetap melalui shared core/application.

## 6. Komponen Reusable

Baru pada M3B:
- `mobile/src/components/PickerField.tsx`: field tanggal/jam yang membuka native picker, touch 52 dp.
- `mobile/src/components/AppCheckbox.tsx`: checkbox 48 dp dengan role/state/label (dipakai acknowledge benturan).
- `mobile/src/components/SubjectOptionRow.tsx`: baris radio subjek di BottomSheet (dipakai TaskForm dan ScheduleForm).
- `mobile/src/components/ScheduleRow.tsx`: baris agenda jadwal (waktu, subjek, Contoh, ruangan/pengajar, chevron).

Diperbarui:
- `mobile/src/components/index.ts`, `AppCard.tsx` (dari M2), `ErrorState.tsx`, `ScreenContainer.tsx`.

Dipakai kembali:
- `AppInput`, `AppButton`, `AppCard`, `AppText`, `ChoiceChip`, `SelectField`, `BottomSheet`, `StatusTag`, `SectionHeader`, `EmptyState`, `ErrorState`, `StoreStatusBanner`, `ScreenContainer`, `ThemeProvider`.

## 7. Hasil Verifikasi

### 7.1 Web baseline (root)

```text
npm test
ℹ tests 69
ℹ pass 69
ℹ fail 0
info: Import graph: 105 file (50 src + 55 mobile/src), 0 siklus
info: import.meta.env di src/infrastructure/web/auth/index.ts
info: import.meta.env di src/screens/AuthScreen.tsx
info: Mobile: 55 file diperiksa; shared core via @manxtask/core dan @manxtask/application
PASS: batas arsitektur aman (105 file, 105 modul diperiksa).
WEB_TEST_EXIT:0
```

- `npx tsc -b`: exit 0.
- `npm run build`: exit 0, 72 modules, `index-4N038dIu.css` 29.10 kB, `index-BByVYTBu.js` 370.86 kB, built in 233ms.
- `npm audit`: found 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, 0 gagal, exit 0.

### 7.2 Mobile

```text
npx tsc --noEmit
MOBILE_TSC_EXIT:0

npx expo-doctor
Running 20 checks on your project...
20/20 checks passed. No issues detected!
DOCTOR_EXIT:0

npx expo install --check
Dependencies are up to date
CHECK_EXIT:0

npx expo export --platform android
_expo/static/js/android/entry-29bd9783615d1f81ce14e1b9a469ad64.hbc (2.8MB)
EXPORT_EXIT:0

mobile/tests/tasks.test.ts: tests 16, pass 16, fail 0 (exit 0)
mobile/tests/reminders.test.ts: tests 10, pass 10, fail 0 (exit 0)
mobile/tests/subjects.test.ts: tests 9, pass 9, fail 0 (exit 0)
mobile/tests/schedule.test.ts: tests 11, pass 11, fail 0 (exit 0)
scripts/smoke-node.ts: SUMMARY 14/14 PASS, 0 FAIL (exit 0)
npm audit: 3 moderate severity vulnerabilities (exit 1)
```

- Total regression test mobile: **46 tes lulus** (16 task + 10 reminder + 9 subject + 11 schedule).
- Web baseline: **69 tes lulus**.
- Auth Emulator: **15 tes lulus**.
- Android export bundle: `entry-29bd9783615d1f81ce14e1b9a469ad64.hbc` (2.8 MB).
- Mobile `npm audit`: tetap 3 moderate vulnerabilities transitive `minimatch` via `@expo/fingerprint@0.22.0` / `expo@58.1.5`; tidak masuk bundle Android; tidak di-fix dengan `npm audit fix --force` karena menurunkan Expo ke 52. Detail di `PHASE5C_REPORT.md` bagian 13.3.

Metro development server final (dipertahankan untuk pengguna):
- `cd D:\ManxTask\mobile && npx expo start --go --lan --clear`
- Session `proc_7a1630588975`, wrapper PID 14248, node Metro PID 13496
- URL: `exp://192.168.18.21:8081`
- Dev bundle via LAN: HTTP 200, 6.253.976 bytes
- Log: `Android Bundled 8357ms node_modules\expo-router\entry.js (1407 modules)`, tanpa error/warning
- Status: `packager-status:running`

### 7.3 Physical Android QA (M3B)

Status: **USER-VERIFIED PASS / GO** (konfirmasi pengguna, 24 Desember 2026).

- Physical Android QA: **73/73 PASS**.
- Native regression tests: **46/46 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Seluruh pilihan pengingat tugas baru berfungsi.
- Pengelolaan mata pelajaran berfungsi, termasuk arsip dan pemulihan subjek.
- Referensi data lama tetap tersedia.
- Agenda harian dan mingguan berfungsi; CRUD jadwal berfungsi.
- Validasi waktu dan collision warning berfungsi.
- Simulasi gagal simpan dan retry berfungsi.
- Tidak ada false success snackbar.
- Integrasi Beranda, Tugas, dan Jadwal berfungsi.
- Light/dark/system theme berfungsi.
- Tidak ada crash.
- Tidak ada bug atau catatan tambahan.
- Screenshot belum diserahkan; merek/model HP, versi Android, dan versi Expo Go di atas berasal dari laporan pengguna.
- Visual review berdasarkan konfirmasi pengguna, bukan inspeksi screenshot independen.

## 8. Checklist Physical Android QA M3B

1. Revisi reminder tugas:
   - Buka Tambah tugas; pilihan pengingat menampilkan Nonaktif, 3 jam sebelum, 6 jam sebelum, 1 hari sebelum, 2 hari sebelum, 3 hari sebelum.
   - Simpan tugas dengan tiap pilihan; buka detail dan pastikan label tampil benar.
   - Edit tugas lama (bila ada nilai legacy 15/30/60 menit) tanpa mengubah reminder; pastikan nilai lama tidak berubah dan tampil sebagai `(nilai lama)` saat memilih.
   - Pilih deadline terlalu dekat dengan reminder besar; pastikan peringatan "Waktu pengingat sudah terlewati..." tampil.
   - Pastikan tidak ada permintaan izin notifikasi dan catatan Phase 7C tampil.
2. Subject management:
   - Tab Jadwal -> ikon buku (Mata pelajaran) -> daftar kosong -> Tambah mata kuliah.
   - Validasi nama kosong; simpan nama + nama dosen; edit; arsipkan; pulihkan; lihat section Diarsipkan.
   - Coba hapus subject kosong via konfirmasi; coba subject yang dipakai tugas/jadwal (tombol hapus tidak tersedia).
3. Task & Subject integration:
   - Form tugas -> pilih pelajaran -> pastikan subject arsip tidak muncul untuk tugas baru; subjek aktif dapat dipilih.
   - Form jadwal -> pilih pelajaran; pastikan subject arsip tidak muncul untuk jadwal baru.
4. Jadwal:
   - Tab Jadwal: tampilan Harian dan Mingguan; week strip; pilih tanggal; navigasi minggu sebelumnya/berikutnya; tombol Hari ini.
   - Tambah jadwal dengan semua field; validasi subject wajib, jam selesai harus setelah mulai, benturan jadwal meminta centang.
   - Detail jadwal; edit; hapus dan batalkan hapus.
   - Pastikan nama subject berubah tercermin di daftar/detail/tugas.
5. Beranda:
   - Tambah jadwal baru; pastikan Kelas berikutnya dan Jadwal hari ini tertaut ke detail jadwal.
   - Tambah/edit/hapus jadwal dan pastikan Beranda ikut berubah.
6. Umum: light/dark/system theme, font scaling, keyboard, Android back button, safe area, snackbar, tidak ada red screen/crash, smoke test 14/14 PASS.
7. Laporkan hasil, screenshot bila ada, dan error log bila ada.

## 9. Known Limitations / NOT TESTED

Dipertahankan:
- APK mandiri dan Gradle build: **NOT TESTED** (tidak ada JDK/Android SDK di mesin).
- Firebase Authentication produksi: **NOT TESTED**.
- Google Sign-In: **NOT TESTED / belum diimplementasikan**.
- SQLite persistence: **belum diimplementasikan** (memory adapter development).
- Firestore Security Rules: **NOT TESTED**.
- Firestore synchronization: **NOT TESTED / belum diimplementasikan**.
- Android notifications: **NOT TESTED / belum ada fitur** (reminder hanya preferensi; Phase 7C).
- TalkBack: **NOT TESTED**.
- Lint: **NOT CONFIGURED**.
- iOS: **NOT TESTED**.
- Screenshot dan detail device M3A/M3B belum diserahkan.
- `mobile/npm audit`: 3 moderate vulnerabilities transitive `minimatch` (tooling only, tidak masuk bundle Android).

## 10. Rencana M4 (menunggu persetujuan)

Sesuai `NATIVE_UI_INVENTORY.md`:
- `S-11` Keuangan: dashboard Cash/Cashless, saldo awal, ringkasan, progress anggaran, transaksi terbaru, laporan.
- `S-12` Transfer antar-dompet, `S-13` Saldo awal.
- `S-14` Riwayat transaksi, `S-15` Catat/edit transaksi, `S-16` Detail transaksi.
- `S-17`/`S-18` Kategori, `S-19`/`S-20` Anggaran, `S-21` Laporan bulanan.
- Tetap memakai shared finance functions dan financial invariants; tidak memulai M4 sebelum M3B disetujui.

## 11. Delivery Gate M3B

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Revisi reminder tugas selesai dan backward compatible | PASS (automated) | 10 tes reminder lulus; opsi 180/360/1440/2880/4320; legacy 15/30/60 dipertahankan |
| Subject management berfungsi | PASS (automated + implementasi) | 9 tes subject lulus; route `/subjects`, `/subjectForm` |
| Agenda harian dan mingguan berfungsi | PASS (automated + implementasi) | 11 tes schedule; `classesForDay`, `weekDates`, `nextClass` |
| Detail dan formulir jadwal berfungsi | PASS (automated + implementasi) | `classDetail.tsx`, `ScheduleForm.tsx` |
| CRUD jadwal berfungsi dalam memory mode | PASS (automated) | test tambah/edit/hapus; runtime HP pending |
| Beranda, Tugas, dan Jadwal konsisten | PASS (automated + implementasi) | shared `NativeStoreProvider`/`scopeState`; Home links ke detail jadwal |
| Ownership dan retry safety terjaga | PASS (automated) | test ownership, stable draft, failed save/retry |
| Seluruh baseline test lulus | PASS | web 69/69; auth 15/15; node smoke 14/14 |
| Mobile TypeScript dan Expo Doctor lulus | PASS | `tsc --noEmit` exit 0; expo-doctor 20/20 |
| Android export berhasil | PASS | `.hbc` 2.8 MB exit 0 |
| Physical Android QA dikonfirmasi pengguna | PASS (USER-VERIFIED) | 73/73 physical Android QA, 46/46 native regression, 14/14 runtime smoke; Redmi 10C, Android 13, Expo Go 58.0.7; tidak ada bug/catatan tambahan |
| Dokumentasi lengkap | PASS | report ini, checkpoint, inventory, plan, QA report, PRD/design |
| Working tree bersih | PASS setelah commit final | `git status --short` kosong |

**Keputusan: GO untuk M3B.** Implementasi, verifikasi otomatis, dan physical Android QA dinyatakan lulus. Tag `phase-6a-complete` tidak dibuat karena M4 dan M5 belum selesai.
