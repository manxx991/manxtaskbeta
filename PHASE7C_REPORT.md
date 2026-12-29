# PHASE7C_REPORT.md - Phase 7C Android Notifications (S-25 Pengingat)

## 1. Kesimpulan

- **Phase 7C SELESAI untuk development milestone; rekomendasi GO untuk review Phase 7C** dengan dua catatan bukti di perangkat yang terblokir bug Expo Go SDK 58 (bukan kode ManxTask) dan satu kegagalan flow lama karena batas tanggal (bukan regresi Phase 7C).
- Semua deliverable A-J dikerjakan:
  - **A** Port `NotificationScheduler` di `src/application/ports.ts` + logika murni rencana pengingat di `src/core/reminderPlan.ts` (`nextClassOccurrences`, `buildReminderPlan`, `diffReminderPlan`, `logicalReminderKey`, `resolveReminderTarget`, `reminderPlanFingerprint`) - SELESAI.
  - **B** Adapter `expo-notifications` `mobile/src/platform/notificationScheduler.ts` (+ `expoNotificationsModule.ts`) - SELESAI.
  - **C** Koordinator `mobile/src/features/notifications/reminderCoordinator.ts` (serial, idempoten, guard sesi/generation, `cancelAll` sebelum jadwal ulang, status di `device_state`) - SELESAI.
  - **D** Layar S-25 `/reminders` + kartu Pengingat di `/settings` + catatan jujur di detail/form - SELESAI.
  - **E** Wiring `NativeStoreProvider.tsx` / `_layout.tsx` (izin, aksi, listener respons + cold start, pembatalan saat logout/ganti akun) - SELESAI.
  - **F** Test host baru (`reminderPlan.test.ts` 12, `notificationScheduler.test.ts` 10, `reminderCoordinator.test.ts` 12) + penambahan `reminders.test.ts` (1) dan `deviceState.test.ts` (1). Total mobile **398/398 PASS di 33 file** - SELESAI.
  - **G** E2E MuMuPlayer `mobile/e2e/flows/reminders-notifications.mjs`: **10 PASS, 1 FAIL, 2 NOT VERIFIED** pada commit kode final `4f7868c` (`dirty=false`). R-04/R-06b (tap notifikasi) **NOT VERIFIED** dan R-09b **FAIL** karena bug internal Expo Go 58.0.7 (`LauncherActivity` mengakses Room di main thread saat notifikasi diketuk). Regresi 19 suite lama: **364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error**. `m3-cross-feature` pada `4f7868c` sempat 66 PASS / 4 FAIL karena bug ketergantungan tanggal pada flow lama; flow diperbaiki di `73cfdcf` (production source identik) dan diulang **70 PASS, 0 FAIL** (Run ID `2026-12-29T18-54-30-257Z`). - SELESAI dengan catatan.
  - **H** Regresi host final - SELESAI (semua exit 0).
  - **I** Dokumentasi `PHASE7C_REPORT.md` + update 8 dokumen status - SELESAI.
  - **J** Laporan akhir - di jawaban akhir.
- Hal yang **tidak** diklaim lulus: tap notifikasi di perangkat (REM-04 pada Expo Go), channel `reminders` di Expo Go (fallback ke channel Expo Go), verifikasi APK standalone (Phase 8), dan OQ yang memang belum diputuskan.

## 2. Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 29-30 Desember 2026 (sesi mulai ± 19:17 WIB 29 Des; E2E terakhir selesai ± 01:31 WIB 30 Des)
- Branch: `phase-7c/android-notifications` (dibuat dari `6bb985af73e0516f3099120a57c756bd89eede3e`)
- Commit awal Phase 7C: `6bb985af73e0516f3099120a57c756bd89eede3e`
- Commit kode final Phase 7C (production source): `4f7868c9bc1a8973fdcd38aec631fa2a8daccff2`
- Commit perbaikan flow E2E: `73cfdcfe374106145befd893d9a40dfa180b0464` (`fix(e2e): make m3 weekly trend expectations date-safe`); production source tidak berubah (hash tree `src` `fe8db8ee60bf08be68cc7b0123e41607aebb6e28`, `mobile/src` `3b55a0c1dae339a40ccf1d2d7f45401c21a11d2e` identik dengan `4f7868c`).
- Commit dokumentasi Phase 7C: commit setelah `73cfdcf` (hash ada di `git log -1 --format="%H %s"` dan jawaban akhir).
- Primary QA device: MuMuPlayer `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, XiaoMi M2007J17C, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7 build 472)
- Dependency baru: `expo-notifications ~58.1.12` (`npx expo install expo-notifications`) + plugin `expo-notifications` di `mobile/app.json`. Tidak ada dependency lain.
- Working tree: bersih pada commit kode final (`git status --porcelain` kosong). Folder `arc-automation/` muncul di root repo dari proses lain (bukan Phase 7C) dan dikecualikan lokal lewat `.git/info/exclude` agar evidence E2E mencatat `dirty=false`; folder tersebut tidak dihapus/diubah dan tidak di-commit.

### 2.1 Daftar commit Phase 7C (di atas `6bb985a`)

| Commit | Pesan |
| --- | --- |
| `8c98e29` | `feat(core): add reminder plan and notification scheduler port` |
| `077689e` | `feat(mobile): add expo-notifications adapter and reminder coordinator` |
| `e71c8aa` | `feat(mobile): add reminders screen and wire local notifications` |
| `9774c14` | `test(mobile): add Phase 7C reminder plan, scheduler, and coordinator tests` |
| `1c15d4b` | `test(e2e): add Phase 7C reminders notifications flow` |
| `4f7868c` | `fix(mobile): avoid reminder permission mirror write after logout` |
| `73cfdcf` | `fix(e2e): make m3 weekly trend expectations date-safe` |

### 2.2 File baru dan diubah (`6bb985a..4f7868c`, 25 file, +4216 / -20 baris)

| File | Baris (+/-) |
| --- | --- |
| `src/core/reminderPlan.ts` | +362 / -0 |
| `src/core/reminders.ts` | +1 / -1 |
| `src/application/ports.ts` | +20 / -0 |
| `mobile/src/platform/notificationScheduler.ts` | +318 / -0 |
| `mobile/src/platform/expoNotificationsModule.ts` | +8 / -0 |
| `mobile/src/platform/deviceStateRepository.ts` | +38 / -0 |
| `mobile/src/platform/nativeRuntime.ts` | +9 / -0 |
| `mobile/src/features/notifications/reminderCoordinator.ts` | +303 / -0 |
| `mobile/src/app/reminders.tsx` | +233 / -0 |
| `mobile/src/app/_layout.tsx` | +20 / -1 |
| `mobile/src/app/settings.tsx` | +37 / -0 |
| `mobile/src/app/taskDetail.tsx` | +21 / -4 |
| `mobile/src/app/classDetail.tsx` | +16 / -4 |
| `mobile/src/features/tasks/TaskForm.tsx` | +4 / -3 |
| `mobile/src/features/schedule/ScheduleForm.tsx` | +4 / -3 |
| `mobile/src/store/NativeStoreProvider.tsx` | +261 / -3 |
| `mobile/app.json` | +2 / -1 |
| `mobile/package.json` | +1 / -0 |
| `mobile/package-lock.json` | +55 / -0 |
| `mobile/tests/reminderPlan.test.ts` | +461 / -0 |
| `mobile/tests/notificationScheduler.test.ts` | +307 / -0 |
| `mobile/tests/reminderCoordinator.test.ts` | +471 / -0 |
| `mobile/tests/reminders.test.ts` | +7 / -0 |
| `mobile/tests/deviceState.test.ts` | +44 / -0 |
| `mobile/e2e/flows/reminders-notifications.mjs` | +1213 / -0 |

Tidak diubah: `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`.

Perbaikan flow E2E setelah regresi: commit `73cfdcf` mengubah hanya `mobile/e2e/flows/m3-cross-feature.mjs` (+53 / -5). Hash tree `src` dan `mobile/src` tetap sama seperti `4f7868c`, sehingga bukti host/E2E lain tetap berlaku untuk production source yang sama.

## 3. Ringkasan implementasi per deliverable

### A. Port dan logika murni

- `src/application/ports.ts`
  - `NotificationPermissionStatus = 'granted' | 'denied' | 'default'`.
  - `ReminderNotificationRequest { logicalKey, title, body, triggerAt, data: { entityType: 'task' | 'class', entityId, ownerUid } }`.
  - `NotificationScheduler { getPermission(), requestPermission(), schedule(request): Promise<string | null>, cancelAll() }`.
  - Tipe diimpor dari `src/core/reminderPlan.ts` (core tidak mengimpor application; port tetap di application).
- `src/core/reminderPlan.ts`
  - `CLASS_REMINDER_OCCURRENCES = 8`, `REMINDER_LOGICAL_KEY_PREFIX = 'manxtask-reminder-v1'`.
  - `nextClassOccurrences(item, now, count)`: membentuk `Date` lokal dari `weekday` + `startLocalTime`, mulai pertemuan pertama yang `> now`, maju 7 hari, tidak pernah menghasilkan waktu lampau; input tidak valid -> `[]`.
  - `logicalReminderKey(ownerUid, entityType, entityId, triggerAt, leadMinutes)` deterministik untuk deduplikasi REM-05.
  - `buildReminderPlan(state, uid, now)`: kosong bila `state.settings.remindersEnabled !== true`; hanya entitas milik `uid`, belum dihapus; tugas `status !== 'selesai'`, `reminderLeadMinutes > 0`, waktu pengingat `dueAt - lead` di masa depan (TSK-07); kelas 8 pertemuan ke depan (`startLocalTime - lead`, lewati yang pengingatnya sudah lewat); diurutkan `triggerAt` lalu `logicalKey`.
  - `diffReminderPlan(desired, previouslyScheduled)` -> `{ toSchedule, toCancel, unchanged }`; idempoten.
  - `resolveReminderTarget(state, uid, data)` -> `{ ok, path, message }` untuk tap notifikasi (`/taskDetail?id=...` / `/classDetail?id=...`; pesan "Tugas ini sudah dihapus." / "Jadwal ini sudah dihapus." / "Tugas ini tidak tersedia untuk akun yang aktif." / "Masuk terlebih dahulu untuk membuka pengingat ini.").
  - `reminderPlanFingerprint(state, uid)` untuk memicu penjadwalan ulang saat data berubah (commit, pull/sync, resolusi konflik).
  - Helper teks: `notificationPermissionLabel` (`Diizinkan`/`Ditolak`/`Belum diminta`), `reminderNotificationNote`, konstanta `REMINDER_NOTIFICATION_ACTIVE_NOTE`, `REMINDER_NOTIFICATION_GRANTED_DISABLED_NOTE`, `REMINDER_NOTIFICATION_INACTIVE_NOTE`.
- `src/core/reminders.ts`
  - `REMINDER_NOTIFICATION_NOTE` tidak lagi menyebut "belum tersedia pada Phase 6A / dijadwalkan Phase 7C".
  - Pilihan pengingat tidak diubah: tugas 180/360/1440/2880/4320 menit, jadwal 5/15/30/60/120 menit, legacy tugas 15/30/60 dan jadwal 10/30 tetap dibaca dan dipertahankan saat edit.
- Boundary check PASS: `src/core` tetap bebas paket platform dan `src/application` hanya bergantung pada `src/core`/`src/application`.

### B. Adapter `mobile/src/platform/notificationScheduler.ts`

- `createExpoNotificationScheduler({ module })` menerima modul expo-notifications (atau fake) lewat dependency injection sehingga dapat diuji di Node tanpa perangkat.
- `setup()`:
  - `setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) })`.
  - `setNotificationChannelAsync('reminders', { name: 'Pengingat ManxTask', description: 'Pengingat tugas dan jadwal ManxTask', importance: AndroidImportance.HIGH (6), sound: 'default', enableVibrate: true, vibrationPattern: [0,250,250,250], showBadge: true })`, idempoten.
- `getPermission()` / `requestPermission()` memetakan respons expo-notifications ke `'granted' | 'denied' | 'default'` (`mapNotificationPermission`).
- `schedule(request)`: `scheduleNotificationAsync({ content: { title, body, sound: 'default', data: { entityType, entityId, ownerUid, logicalKey } }, trigger: { type: SchedulableTriggerInputTypes.DATE, date, channelId: 'reminders' } })`, mengembalikan identifier atau `null` bila gagal/tidak valid.
- `cancelAll()`: `cancelAllScheduledNotificationsAsync()`.
- `subscribeResponses(listener)` via `addNotificationResponseReceivedListener`; `getLastResponse()` memakai `getLastNotificationResponse()` (sinkron, SDK 58) dengan fallback `getLastNotificationResponseAsync()` (deprecated di SDK 58); `clearLastResponse()` mengikuti API yang tersedia; `getScheduledCount()` via `getAllScheduledNotificationsAsync()`.
- `parseReminderNotificationData` memvalidasi payload `data` sebelum dipakai deep link.
- `mobile/src/platform/expoNotificationsModule.ts` mengimpor modul nyata `expo-notifications` dan di-inject di `nativeRuntime.ts`.
- `mobile/package.json`: `"expo-notifications": "~58.1.12"`; `mobile/app.json`: plugin `expo-notifications`.

### C. Koordinator `mobile/src/features/notifications/reminderCoordinator.ts`

- `createReminderCoordinator({ scheduler, getState, getSession, now?, savePermission?, saveStatus?, onStatus? })`.
- `sync()`:
  - Dicatat berurutan (antrean `tail` + koalesensi `queued`), tidak pernah paralel; aman dipanggil berkali-kali dan idempoten.
  - Tanpa sesi (`uid` null) -> `cancelAll`, status `no-session`, tidak menjadwalkan.
  - Izin bukan `granted` -> `cancelAll`, status `permission-denied`/`permission-required`, tidak menjadwalkan, tidak pernah meminta izin sendiri.
  - `settings.remindersEnabled !== true` -> `cancelAll`, status `disabled`.
  - Aktif -> `cancelAll` lalu menjadwalkan setiap item `buildReminderPlan`; kegagalan sebagian -> status `error` dengan pesan jujur.
  - `uid`/`generation` berubah di tengah proses -> `cancelAll` pembersihan, hasil dibuang, `saveStatus`/`onStatus` tidak dipanggil (status `stale`).
- `requestPermission()` dan `refreshPermission()` hanya memanggil OS; izin selalu dicerminkan ke `device_state.notificationPermission`.
- Status terakhir (`ReminderScheduleStatus`: kind, permission, remindersEnabled, scheduledCount, plannedCount, updatedAt, message) disimpan ke `device_state.reminderScheduleStatus` lewat `setReminderScheduleStatus` (device-scoped, tidak pernah dikirim ke Firestore).
- `deviceStateRepository.ts`: key baru `DEVICE_STATE_KEYS.reminderScheduleStatus = 'reminderScheduleStatus'`, `getReminderScheduleStatus()`, `setReminderScheduleStatus()` dengan parsing aman (JSON rusak -> `null`).

### D. Layar S-25 `/reminders` dan integrasi Pengaturan

- `mobile/src/app/reminders.tsx`:
  - Judul "Pengingat".
  - Status izin `Diizinkan` / `Ditolak` / `Belum diminta` + teks `Status izin notifikasi perangkat: <status>.`.
  - Bila belum granted: teks "Pengingat belum aktif.", penjelasan, dan tombol "Minta izin notifikasi" (`request-notification-permission`) atau "Buka pengaturan izin" (`open-notification-settings`, memanggil `Linking.openSettings()`) saat ditolak.
  - Saklar "Pengingat tugas dan kelas" (`reminders-enabled-switch`); nilai tampil hanya aktif bila izin OS granted (`remindersActive`), mengaktifkan akan meminta izin lewat koordinator bila perlu.
  - `Pengingat terjadwal: N` + daftar ringkas hingga 6 pengingat berikutnya (judul, waktu pengingat via `formatDateTime`, body berisi waktu tenggat/kelas) + tombol "Jadwalkan ulang".
  - Kartu "Batasan pengingat Android": notifikasi lokal tanpa internet saat muncul, batasan hemat daya/force-stop/izin ditolak (REM-08), 8 pertemuan ke depan per kelas, zona waktu lokal perangkat.
  - Tidak pernah mengklaim aktif bila izin OS belum granted.
- `mobile/src/app/settings.tsx`: kartu "Pengingat" dengan `settings-reminder-status-tag`, `settings-reminder-status`, dan tombol `open-reminders-screen` ("Buka pengingat") menuju `/reminders`.
- `mobile/src/app/taskDetail.tsx`, `classDetail.tsx`, `TaskForm.tsx`, `ScheduleForm.tsx`: catatan pengingat dinamis dari `reminderNotificationNote(notificationPermission, remindersEnabled)` (aktif: "Pengingat akan dikirim sebagai notifikasi lokal di perangkat ini."; belum/ditolak: "Pengingat belum aktif. Buka Pengingat di Pengaturan untuk mengizinkan notifikasi."), plus tombol "Atur pengingat" di detail bila belum aktif.
- TestID baru: `reminder-permission-status`, `reminder-permission-text`, `reminder-inactive-message`, `request-notification-permission`, `open-notification-settings`, `reminders-enabled-switch`, `reminders-enabled-status`, `scheduled-reminder-count`, `reminder-schedule-error`, `reminder-plan-inactive`, `reminder-plan-empty`, `reschedule-reminders`, `reminder-limitations`, `open-reminders-screen`, `settings-reminder-status-tag`, `settings-reminder-status`, `task-reminder-note`, `class-reminder-note`, `open-reminders-from-task`, `open-reminders-from-class`.

### E. Wiring `NativeStoreProvider.tsx` / `_layout.tsx`

- Prop baru `notificationScheduler?: ReminderNotificationScheduler | null`.
- Nilai baru `useNativeStore()`: `notificationPermission`, `remindersEnabled`, `remindersActive`, `requestNotificationPermission`, `setRemindersEnabled`, `rescheduleReminders`, `scheduledReminderCount`, `reminderScheduleStatus`, `notificationRoute`, `clearNotificationRoute`.
- Penjadwalan ulang otomatis saat: aplikasi `ready` + `uid`, perubahan sidik data `reminderPlanFingerprint` (commit, pull/sync, resolusi konflik), `AppState` kembali `active`, perubahan `uid`/generation (logout/ganti akun), dan setelah commit pengaturan pengingat.
- Izin OS selalu dibaca ulang saat `ready`/`active`; tidak pernah meminta izin otomatis saat aplikasi dibuka/login (REM-03). Permintaan izin hanya dari aksi pengguna (`setRemindersEnabled(true)` / tombol "Minta izin notifikasi").
- `mobile/src/platform/nativeRuntime.ts` membuat `notifications` dan meneruskannya ke provider di `_layout.tsx`.
- Listener `addNotificationResponseReceivedListener` + `getLastNotificationResponse` (cold start) diteruskan ke `resolveReminderTarget`; `RootNavigator` (`_layout.tsx`) membuka `/taskDetail?id=...` atau `/classDetail?id=...`; entitas terhapus menampilkan pesan dan layar detail "tidak ditemukan".
- Saat `uid` berubah: `sessionGenerationRef` naik, `queueRef.setSession`, `reminderCoordinator.sync()` membatalkan semua pengingat lama lalu menjadwalkan akun baru.
- `'reminders'` ditambahkan ke `PROTECTED_ROUTES`; `ProductionGuard` tidak diubah (fail-closed).

### F. Test host baru

- `mobile/tests/reminderPlan.test.ts` (12 test): N1, N2, N3, N4, N4b, N5, N6, N7, urutan, resolusi tap, label/catatan izin, sidik rencana.
- `mobile/tests/notificationScheduler.test.ts` (10 test): mapping izin, setup handler+channel, payload schedule, trigger tanggal, id, kegagalan modul, cancelAll, getScheduledCount, parsing data, subscribe/unsubscribe, cold start sinkron & fallback async.
- `mobile/tests/reminderCoordinator.test.ts` (12 test): N8, N8b, N9, N9b, N10, N11, N12, N12b, N12c, kegagalan sebagian, request/refresh permission, tanpa sesi.
- `mobile/tests/reminders.test.ts`: +1 test catatan notifikasi Phase 7C.
- `mobile/tests/deviceState.test.ts`: +1 test simpan/baca status jadwal pengingat dan nilai rusak.
- Total mobile: **398/398 PASS di 33 file** (baseline 362/362 di 30 file; +36 test).

### G. E2E MuMuPlayer

- Flow baru: `mobile/e2e/flows/reminders-notifications.mjs` (1213 baris, pola phase7a flows + `phase7a-support.mjs` dengan exclusive per-device lock, `pm clear`, evidence run-scoped, logcat per PID, dan report JSON berisi `gitHead`/`dirty`).
- Cakupan check: R-01, R-02, R-03a, R-03, R-07, R-04, R-05, R-06a, R-06, R-06b, R-08, R-09, R-09b.
- Metodologi khusus:
  - R-03 + R-07 dijalankan saat perangkat sudah dalam mode pesawat (`airplane_mode_on=1`) dan Metro diakses lewat `adb reverse tcp:8081 tcp:8081` dengan `EXPO_URL=exp://127.0.0.1:8081`. Flow tidak mengubah mode pesawat/Wi-Fi karena `cmd connectivity airplane-mode enable` / `svc wifi disable` membekukan shell guest MuMuPlayer.
  - Notifikasi diverifikasi lewat `adb shell dumpsys notification --noredact` (judul, teks, `body` payload) dan AlarmManager (`dumpsys alarm`) untuk jadwal.
  - Tap notifikasi diuji dengan membuka shade notifikasi (`cmd statusbar expand-notifications`), men-tap node judul, lalu memeriksa apakah Expo Go crash.
  - Force-stop diuji dengan `am force-stop host.exp.exponent`, dibedakan dari sapuan recent apps.
- Hasil final ada di bagian 5.

### H. Regresi host final

Hasil ada di bagian 4. Semua perintah exit 0 pada commit kode final `4f7868c` (tree bersih).

### I. Dokumentasi

- `PHASE7C_REPORT.md` (dokumen ini).
- Update: `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `PHASE6B_CHECKPOINT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `README.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`, `mobile/e2e/README.md`.

## 4. Tabel perintah verifikasi (host)

### 4.1 Preflight (commit `6bb985a`, sebelum perubahan)

| # | Perintah persis | Hasil (baris nyata) | Exit | Log |
| --- | --- | --- | --- | --- |
| 1 | `npm test` | `ℹ tests 74`; `ℹ pass 74`; `ℹ fail 0`; `info: Import graph: 174 file (53 src + 121 mobile/src), 0 siklus`; `info: SVG security guard: 121 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (174 file, 174 modul diperiksa).` | 0 | `.scratch/preflight-web-test.log` |
| 2 | `npx tsc -b` | (tidak ada output) | 0 | `.scratch/preflight-tsc.log` |
| 3 | `npm run build` | `✓ 73 modules transformed.`; `✓ built in 712ms` | 0 | `.scratch/preflight-build.log` |
| 4 | `npm run test:auth:emulator` | `ℹ tests 15`; `ℹ pass 15`; `ℹ fail 0` | 0 | `.scratch/preflight-auth-emulator.log` |
| 5 | `JAVA_HOME="D:/ManxTask/.scratch/jre25/jdk-25.0.5.1+2-jre" PATH="D:/ManxTask/.scratch/jre25/jdk-25.0.5.1+2-jre/bin:$PATH" npm run test:firestore` | `ℹ tests 12`; `ℹ pass 12`; `ℹ fail 0` | 0 | `.scratch/preflight-firestore.log` |
| 6 | `cd mobile && npx tsc --noEmit` | (tidak ada output) | 0 | `.scratch/preflight-mobile-tsc.log` |
| 7 | `bash .scratch/run-mobile-tests.sh` | 30 file; `ℹ tests 362`; `ℹ pass 362`; `ℹ fail 0`; `MOBILE_TSC:0` | 0 | `.scratch/preflight-mobile-tests.log` |

### 4.2 Final (commit `73cfdcf`, production source identik dengan `4f7868c`, tree bersih)

| # | Perintah persis | Hasil (baris nyata) | Exit | Log |
| --- | --- | --- | --- | --- |
| 1 | `npm test` | `ℹ tests 74`; `ℹ pass 74`; `ℹ fail 0`; `info: Import graph: 179 file (54 src + 125 mobile/src), 0 siklus`; `info: SVG security guard: 125 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (179 file, 179 modul diperiksa).` | 0 | `.scratch/phase7c/final-web-npm-test.log` |
| 2 | `node scripts/check-boundaries.mjs` | `info: Import graph: 179 file (54 src + 125 mobile/src), 0 siklus`; `info: SVG security guard: 125 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (179 file, 179 modul diperiksa).` | 0 | `.scratch/phase7c/final-web-boundaries.log` |
| 3 | `npx tsc -b` | (tidak ada output) | 0 | `.scratch/phase7c/final-web-tsc.log` |
| 4 | `npm run build` | `✓ 73 modules transformed.`; `dist/assets/index-DTXnJbjg.js 379.20 kB │ gzip: 106.53 kB`; `✓ built in 930ms` | 0 | `.scratch/phase7c/final-web-build.log` |
| 5 | `npm run test:auth:emulator` | `ℹ tests 15`; `ℹ pass 15`; `ℹ fail 0`; `+  Script exited successfully (code 0)` | 0 | `.scratch/phase7c/final-web-auth-emulator.log` |
| 6 | `JAVA_HOME="D:/ManxTask/.scratch/jre25/jdk-25.0.5.1+2-jre" PATH="D:/ManxTask/.scratch/jre25/jdk-25.0.5.1+2-jre/bin:$PATH" npm run test:firestore` | `ℹ tests 12`; `ℹ pass 12`; `ℹ fail 0` | 0 | `.scratch/phase7c/final-web-firestore-emulator.log` |
| 7 | `cd mobile && npx tsc --noEmit` | (tidak ada output) | 0 | `.scratch/phase7c/final-mobile-tsc.log` |
| 8 | `bash .scratch/run-mobile-tests.sh` | 33 file; `ℹ tests 398`; `ℹ pass 398`; `ℹ fail 0`; `MOBILE_TSC:0` | 0 | `.scratch/phase7c/final-mobile-tests.log` |
| 9 | `cd mobile && npx expo install --check` | `Dependencies are up to date` | 0 | `.scratch/phase7c/final-mobile-expo-check.log` |
| 10 | `cd mobile && npx expo-doctor` | `Running 20 checks on your project...`; `20/20 checks passed. No issues detected!` | 0 | `.scratch/phase7c/final-mobile-doctor.log` |
| 11 | `cd mobile && npm run test:charts` | `PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount.` | 0 | `.scratch/phase7c/final-mobile-charts.log` |
| 12 | `cd mobile && npx expo export --platform android` | `Android Bundled 69845ms node_modules\expo-router\entry.js (1569 modules)`; `_expo/static/js/android/entry-851332dbf0909d8ca62e008f574b9ea2.hbc (5.4MB)`; `Exported: dist` | 0 | `.scratch/phase7c/final-mobile-export.log` |

Ukuran `.hbc` final: `entry-851332dbf0909d8ca62e008f574b9ea2.hbc`, **5.391.009 byte** (ukuran `.hbc` dapat berbeda ±1 byte antar export; naik dari 5.240.323 byte Phase 7B karena bundle memuat `expo-notifications`).

Rincian 33 file unit mobile (398 test): authMode 8, authSession 5, crossFeature 8, devicePreferences 15, deviceState 8, finance 14, firebaseAuthNative 13, firestoreTransport 7, integrity 10, m4b 19, m4c 24, m4c-chart 10, notificationScheduler 10, profile 5, reminderCoordinator 12, reminderPlan 12, reminders 11, schedule 11, sqliteStorageRepository 12, storageBenchmark 5, storageContract 30, storageFailure 7, storageMigration 6, storageState 29, subjects 9, svg-security-guard 4, syncConflict 10, syncQueue 20, syncQueueAtomicity 3, syncTransportContract 12, syncUiState 5, taskFilter 28, tasks 16.

## 5. Hasil E2E MuMuPlayer

Semua run di bawah `dirty=false` pada production source `4f7868c9bc1a8973fdcd38aec631fa2a8daccff2`; run `m3-cross-feature` diulang pada commit `73cfdcf` yang hanya mengubah flow E2E (hash tree `src`/`mobile/src` identik). Report JSON ada di `.scratch/adb-qa/reports/`.

| Suite | Perintah persis | Run ID | gitHead | dirty | PASS/FAIL/NV | runtimeErrors | Durasi | Report JSON | Log |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reminders-notifications (BARU) | `EXPO_URL=exp://127.0.0.1:8081 node mobile/e2e/flows/reminders-notifications.mjs --serial=127.0.0.1:16384` (Metro default SQLite; perangkat mode pesawat + `adb reverse tcp:8081 tcp:8081`) | `2026-12-29T14-41-11-839Z` | `4f7868c` | false | **10 / 1 / 2** | 68 (2 FATAL EXCEPTION Expo Go, 0 JS error) | 953.24 s | `.scratch/adb-qa/reports/reminders-notifications-2026-12-29T14-41-11-839Z.json` | `.scratch/phase7c/reminders-notifications-final.log` |
| phase7a-persistence | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-persistence.mjs --serial=127.0.0.1:16384` | `2026-12-29T14-58-02-066Z` | `4f7868c` | false | **17 / 0 / 0** | 0 | 671.64 s | `.scratch/adb-qa/reports/phase7a-persistence-2026-12-29T14-58-02-066Z.json` | `.scratch/phase7c/phase7a-persistence.log` |
| phase7a-corrupt | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-corrupt.mjs --serial=127.0.0.1:16384` | `2026-12-29T15-09-14-249Z` | `4f7868c` | false | **11 / 0 / 0** | 0 | 551.84 s | `.scratch/adb-qa/reports/phase7a-corrupt-2026-12-29T15-09-14-249Z.json` | `.scratch/phase7c/phase7a-corrupt.log` |
| phase7a-benchmark | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-benchmark.mjs --serial=127.0.0.1:16384` | `2026-12-29T15-18-26-399Z` | `4f7868c` | false | **10 / 0 / 0** | 0 | 72.35 s | `.scratch/adb-qa/reports/phase7a-benchmark-2026-12-29T15-18-26-399Z.json` | `.scratch/phase7c/phase7a-benchmark.log` |
| phase7a-firebase-auth | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-firebase-auth.mjs --serial=127.0.0.1:16384` (Metro Firebase env + Auth Emulator) | `2026-12-29T15-21-50-662Z` | `4f7868c` | false | **10 / 0 / 0** | 0 | 338.85 s | `.scratch/adb-qa/reports/phase7a-firebase-auth-2026-12-29T15-21-50-662Z.json` | `.scratch/phase7c/phase7a-firebase-auth.log` |
| sync-two-device | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/sync-two-device.mjs --serial=127.0.0.1:16384` (Metro `EXPO_PUBLIC_SYNC_MODE=fake`) | `2026-12-29T15-29-39-403Z` | `4f7868c` | false | **25 / 0 / 0** | 0 | 1018.33 s | `.scratch/adb-qa/reports/sync-two-device-2026-12-29T15-29-39-403Z.json` | `.scratch/phase7c/sync-two-device.log` |
| regression | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384` (Metro memory) | `2026-12-29T15-47-50-251Z` | `4f7868c` | false | **13 / 0 / 0** | 0 | 232.83 s | `.scratch/adb-qa/reports/regression-2026-12-29T15-47-50-251Z.json` | `.scratch/phase7c/regression.log` |
| smoke | `EXPO_URL=exp://192.168.18.21:8081 node mobile/e2e/flows/smoke.mjs --serial=127.0.0.1:16384` | `2026-12-29T15-51-43-490Z` | `4f7868c` | false | **10 / 0 / 3** (POC-07A/B/C) | 0 | 123.42 s | `.scratch/adb-qa/reports/smoke-2026-12-29T15-51-43-490Z.json` | `.scratch/phase7c/smoke.log` |
| auth core | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=core --serial=127.0.0.1:16384` | `2026-12-29T15-53-47-287Z` | `4f7868c` | false | **22 / 0 / 0** | 0 | 302.80 s | `.scratch/adb-qa/reports/auth-core-2026-12-29T15-53-47-287Z.json` | `.scratch/phase7c/auth-core.log` |
| auth branding | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=branding --serial=127.0.0.1:16384` | `2026-12-29T15-58-50-543Z` | `4f7868c` | false | **16 / 0 / 0** | 0 | 412.37 s | `.scratch/adb-qa/reports/auth-branding-2026-12-29T15-58-50-543Z.json` | `.scratch/phase7c/auth-branding.log` |
| m4c-chart fixture | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4c-chart.mjs --suite=fixture --serial=127.0.0.1:16384` | `2026-12-29T16-05-43-364Z` | `4f7868c` | false | **24 / 0 / 3** (VR-01/02/09) | 0 | 243.94 s | `.scratch/adb-qa/reports/m4c-chart-fixture-2026-12-29T16-05-43-364Z.json` | `.scratch/phase7c/m4c-chart-fixture.log` |
| m4-crossmonth | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4-crossmonth.mjs --serial=127.0.0.1:16384` | `2026-12-29T16-09-47-790Z` | `4f7868c` | false | **20 / 0 / 0** | 0 | 1107.26 s | `.scratch/adb-qa/reports/m4-crossmonth-2026-12-29T16-09-47-790Z.json` | `.scratch/phase7c/m4-crossmonth.log` |
| m2c pending | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=pending --serial=127.0.0.1:16384` | `2026-12-29T16-28-15-467Z` | `4f7868c` | false | **11 / 0 / 0** | 0 | 410.35 s | `.scratch/adb-qa/reports/m2c-pending-2026-12-29T16-28-15-467Z.json` | `.scratch/phase7c/m2c-pending.log` |
| m2c storage | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=storage --serial=127.0.0.1:16384` | `2026-12-29T16-35-06-320Z` | `4f7868c` | false | **19 / 0 / 0** | 0 | 666.76 s | `.scratch/adb-qa/reports/m2c-storage-2026-12-29T16-35-06-320Z.json` | `.scratch/phase7c/m2c-storage.log` |
| m2c layout | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=layout --serial=127.0.0.1:16384` | `2026-12-29T16-46-13-739Z` | `4f7868c` | false | **7 / 0 / 0** | 0 | 438.20 s | `.scratch/adb-qa/reports/m2c-layout-2026-12-29T16-46-13-739Z.json` | `.scratch/phase7c/m2c-layout.log` |
| m3 cross-feature | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m3-cross-feature.mjs --part=main --serial=127.0.0.1:16384` | `2026-12-29T18-54-30-257Z` | `73cfdcf` | false | **70 / 0 / 0** | 0 | 2766.92 s | `.scratch/adb-qa/reports/m3-main-2026-12-29T18-54-30-257Z.json` | `.scratch/phase7c/m3-rerun.log` |
| m2a setup | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=setup --serial=127.0.0.1:16384` | `2026-12-29T17-38-56-382Z` | `4f7868c` | false | **23 / 0 / 0** | 0 | 475.27 s | `.scratch/adb-qa/reports/m2a-setup-2026-12-29T17-38-56-382Z.json` | `.scratch/phase7c/m2a-setup.log` |
| m2a responsive | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=responsive --serial=127.0.0.1:16384` | `2026-12-29T17-46-52-222Z` | `4f7868c` | false | **15 / 0 / 0** | 0 | 755.69 s | `.scratch/adb-qa/reports/m2a-responsive-2026-12-29T17-46-52-222Z.json` | `.scratch/phase7c/m2a-responsive.log` |
| m2b main | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=main --serial=127.0.0.1:16384` | `2026-12-29T17-59-28-628Z` | `4f7868c` | false | **30 / 0 / 0** | 0 | 1195.99 s | `.scratch/adb-qa/reports/m2b-main-2026-12-29T17-59-28-628Z.json` | `.scratch/phase7c/m2b-main.log` |
| m2b responsive | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=responsive --serial=127.0.0.1:16384` | `2026-12-29T18-19-25-035Z` | `4f7868c` | false | **11 / 0 / 0** | 0 | 724.98 s | `.scratch/adb-qa/reports/m2b-responsive-2026-12-29T18-19-25-035Z.json` | `.scratch/phase7c/m2b-responsive.log` |

### 5.1 Ringkasan angka

- Flow baru `reminders-notifications` (`2026-12-29T14-41-11-839Z`): **10 PASS, 1 FAIL, 2 NOT VERIFIED**, `error: null`.
  - PASS: R-01, R-02, R-03a, R-03 (latensi 2197 ms), R-07 (`airplane_mode_on=1`), R-05, R-06a (8 pertemuan), R-06 (latensi 1890 ms), R-08 (9 alarm -> 0 setelah force-stop -> 9 setelah restart; notifikasi 2110 ms), R-09 (0 JS error; 0 kata sandi bocor).
  - NOT VERIFIED: R-04 (tap notifikasi tugas), R-06b (tap notifikasi kelas) karena crash internal Expo Go.
  - FAIL: R-09b (2 baris `FATAL EXCEPTION` di `host.exp.exponent` saat tap notifikasi; bukan kode ManxTask).
- Regresi 19 suite lama: **364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama: POC-07A/B/C, VR-01/02/09), 0 runtime error** (18 suite pada `4f7868c`; `m3-cross-feature` diulang 70/70 PASS pada `73cfdcf`, Run ID `2026-12-29T18-54-30-257Z`).
- Total gabungan E2E final: **374 PASS, 1 FAIL (R-09b Expo Go), 8 NOT VERIFIED (2 tap Expo Go + 6 visual lama)**.

### 5.2 Kegagalan dan penjelasannya

1. **R-04 / R-06b (tap notifikasi) NOT VERIFIED + R-09b FAIL**
   - Penyebab: bug internal Expo Go SDK 58 pada Android. Saat notifikasi diketuk, `NotificationForwarderActivity` membuka `host.exp.exponent/.LauncherActivity` dengan action `expo.modules.notifications.OPEN_APP_ACTION`; `Kernel.openExperienceFromNotificationIntent` memanggil `ExponentDB.experienceScopeKeyToExperienceSync` (Room) di main thread, lalu melempar:
     `java.lang.IllegalStateException: Cannot access database on the main thread since it may potentially lock the UI for a long period of time.`
   - Logcat: `E AndroidRuntime: FATAL EXCEPTION: main`, `E AndroidRuntime: Process: host.exp.exponent, PID: <pid>`, `at host.exp.exponent.LauncherActivity.onCreate(...)`. Bukti lengkap: `.scratch/adb-qa/runs/emulator/2026-12-29T14-41-11-839Z/logs/tap-task-a.log` dan `tap-class.log`.
   - Kode ManxTask belum berjalan saat crash (stack 100% `host.exp.exponent`), sehingga bukan runtime error aplikasi. Mitigasi yang sudah ada: unit test `resolveReminderTarget`, `toReminderNotificationResponse`, `subscribeResponses`, `getLastResponse`; wiring provider -> `notificationRoute` -> `RootNavigator` sudah ditulis.
   - Status: tap notifikasi tetap harus diverifikasi ulang di APK development/production build (Phase 8) atau setelah Expo Go diperbaiki.

2. **m3-cross-feature 4 FAIL (M3-E1b, M3-E4, M3-F2b, M3-G1)**
   - Semua 4 kegagalan adalah string yang sama: `22–28 Des: Pemasukan Rp500.000 • Pengeluaran Rp150.000` (atau Rp165.000) tidak ditemukan.
   - Penyebab: flow berjalan melewati tengah malam 29 -> 30 Des 2026. Fixture keuangan (`mobile/src/features/finance/financeFixtures.ts` baris 66-124) membuat transaksi pada `hari ini - 4..0` hari; pada 30 Des transaksi Rp75.000 (H-1) jatuh di tanggal 29 Des sehingga masuk bucket mingguan `29–31 Des`, bukan `22–28 Des`. Ekspektasi flow memakai `weekBucketLabel(new Date(), 3)` (`22–28 Des`) dan mengharapkan seluruh pengeluaran Rp150.000 di bucket itu (`mobile/e2e/flows/m3-cross-feature.mjs` baris 1334/1357/1461/1572/1627).
   - Bukti (`.scratch/phase7c/m3-week-proof.log`):
     ```
     now 2026-12-29T16:00:00 txDates 2026-12-25=500000,2026-12-26=25000,2026-12-27=50000,2026-12-28=75000
         22–28 Des income 500000 expense 150000
     now 2026-12-30T00:10:00 txDates 2026-12-26=500000,2026-12-27=25000,2026-12-28=50000,2026-12-29=75000
         22–28 Des income 500000 expense 75000
         29–31 Des income 0 expense 75000
     ```
   - Hierarki layar dari run gagal (`.scratch/adb-qa/runs/emulator/2026-12-29T16-53-32-493Z/hierarchy/m3-e-report-initial-3.xml`) menunjukkan laporan aplikasi benar: `22–28 Des: Pemasukan Rp500.000 • Pengeluaran Rp75.000` dan `29–31 Des: Pemasukan Rp0 • Pengeluaran Rp75.000`.
   - Bukan regresi Phase 7C: `git diff 6bb985a..4f7868c` tidak menyentuh `financeFixtures.ts`, `m3-cross-feature.mjs`, atau layar laporan. Ini bug ketergantungan tanggal pada flow lama yang hanya valid selain tanggal 30–31.
   - **Diperbaiki (test-only) di `73cfdcf`**: flow kini menangkap tanggal perangkat tepat sebelum fixture dimuat (`deviceNowDate`) dan menghitung baris tren mingguan per bucket dari tanggal fixture yang sama (`expectedWeeklyTrendLines`, termasuk aturan `Math.max(1, day - daysAgo)`), lalu dipakai di M3-E1b, M3-E4, M3-F2b, M3-G1. Dijalankan ulang pada 30 Des 2026: Run ID `2026-12-29T18-54-30-257Z`, `gitHead 73cfdcf`, `dirty=false`, **70 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error (`.scratch/phase7c/m3-rerun.log`). Hash tree `src`/`mobile/src` tetap `fe8db8ee...` / `3b55a0c1...`, identik dengan `4f7868c`.

3. **6 NOT VERIFIED visual lama**: `POC-07A`, `POC-07B`, `POC-07C`, `VR-01`, `VR-02`, `VR-09` (sama seperti baseline Phase 7B; sudah diinspeksi terpisah di `PHASE6B_M4_REPORT.md` bagian 5.5, report JSON tidak diubah).

4. **Run antara (tidak dihitung sebagai bukti final)**:
   - `phase7a-persistence` Run ID `2026-12-29T14-07-57-097Z` dan `2026-12-29T14-27-44-922Z` pada commit `1c15d4b`/sebelum fix: 11 PASS lalu `Timeout 15000 ms menunggu elemen: form register`. Penyebab ditemukan: mirror izin `AppState.settings.notificationPermission` menulis saat logout (uid null) sehingga banner "Tidak ada akun aktif. Masuk dulu sebelum menyimpan." mendorong field register ke luar viewport. Diperbaiki di `4f7868c`; diulang lulus 17/17 pada `2026-12-29T14-58-02-066Z`.
   - `reminders-notifications` Run ID `2026-12-29T13-48-56-374Z` pada `1c15d4b` (sebelum fix `4f7868c`) lulus 10 PASS/1 FAIL/2 NV dengan pola sama; bukti final memakai run `2026-12-29T14-41-11-839Z` pada `4f7868c`.
   - `reminders-notifications` trial Run ID `2026-12-29T13-27-40-594Z` (dirty) dipakai untuk debug: R-05 gagal karena timing uji terlalu rapat dan R-08 timeout karena trigger lewat sebelum restart; timing flow diperbaiki sebelum commit.

## 6. Benchmark/ukuran

Latensi notifikasi lokal terukur di MuMuPlayer (dari waktu pengingat terjadwal di `AlarmManager` sampai terdeteksi di `dumpsys notification --noredact`, polling 1 detik) pada Run ID `2026-12-29T14-41-11-839Z` (`gitHead 4f7868c`, `dirty=false`):
- Notifikasi tugas (R-03): **2197 ms** (trigger 2026-12-29 21:45:00)
- Notifikasi kelas (R-06): **1890 ms** (trigger 2026-12-29 21:52:00)
- Notifikasi setelah force-stop/restart (R-08): **2110 ms** (trigger 2026-12-29 21:57:00)
- Perangkat fisik: **TIDAK DIUKUR** (hanya MuMuPlayer tersedia).
- Benchmark NFR-06 dijalankan ulang oleh flow `phase7a-benchmark` pada commit `4f7868c` (Run ID `2026-12-29T15-18-26-399Z`, 10 PASS, 0 FAIL, 0 runtime error); angka detail ada di report JSON `.scratch/adb-qa/reports/phase7a-benchmark-2026-12-29T15-18-26-399Z.json`.

## 7. Temuan/bug baru

1. **Expo Go SDK 58: `setNotificationChannelAsync` gagal** - `java.lang.NullPointerException: Attempt to invoke virtual method 'java.lang.Class java.lang.Object.getClass()' on a null object reference`; logcat: `E notifications: Channel 'reminders' doesn't exist. Fallback to 'expo_notifications_fallback_notification_channel' channel`. Terkait issue publik Expo `expo/expo#53907` ("Android notification channel reads and writes fail in Expo Go", open, sdk-58). Dampak: channel `reminders` tidak dapat dibuat di Expo Go; expo-notifications memakai channel fallback importance tinggi (4), notifikasi lokal tetap terkirim. Implementasi tetap memanggil `setNotificationChannelAsync('reminders', { name: 'Pengingat ManxTask', importance: HIGH, sound: 'default', ... })` sehingga channel akan dibuat pada development/production build (Phase 8).
2. **Expo Go SDK 58: mengetuk notifikasi membuat Expo Go crash** - `LauncherActivity.onCreate` -> `Kernel.handleIntent` -> `openExperienceFromNotificationIntent` -> `ExponentDB.experienceScopeKeyToExperienceSync` (Room di main thread) -> `IllegalStateException: Cannot access database on the main thread...`. Ini kode internal Expo Go, bukan kode ManxTask. Akibat: R-04 dan R-06b NOT VERIFIED di device, R-09b FAIL.
3. **MuMuPlayer freeze saat mode pesawat/Wi-Fi diubah lewat adb** - `cmd connectivity airplane-mode enable` dan `svc wifi disable` membuat shell guest tidak merespons hingga VM MuMu di-restart. Untuk menguji R-07, flow dijalankan saat perangkat sudah dalam mode pesawat (airplane_mode_on=1) dengan `adb reverse tcp:8081 tcp:8081` dan `EXPO_URL=exp://127.0.0.1:8081`.
4. **Bug aplikasi ditemukan dan diperbaiki (NEW FIX, `4f7868c`)**: mirror izin OS ke `AppState.settings.notificationPermission` di `NativeStoreProvider` bisa menulis saat logout (uid null) sehingga banner "Tidak ada akun aktif. Masuk dulu sebelum menyimpan." menutupi form register (membuat `phase7a-persistence` gagal di `waitFor register-email`). Perbaikan: guard `uidRef.current` + `uid` dependency pada efek, dan tidak lagi memakai izin dari cache `device_state` (OS selalu sumber kebenaran saat ready/resume).
5. **Bug ketergantungan tanggal pada flow lama `m3-cross-feature.mjs`** (INHERITED, bukan Phase 7C): ekspektasi tren mingguan mengasumsikan fixture 5 hari selalu dalam satu bucket minggu; gagal pada tanggal 30-31. Diperbaiki test-only di `73cfdcf` dan diverifikasi ulang 70/70 PASS. Bukti di bagian 5.2.

## 8. Estimasi waktu

- Estimasi rencana di prompt: 14-22 jam kerja aktif (± 2-3 hari kerja).
- Aktual sesi: mulai ± 19:17 WIB 29 Des 2026, selesai ± 02:50 WIB 30 Des 2026 = **± 7 jam 33 menit waktu berjalan**, termasuk waktu tunggu E2E otomatis ± 5 jam (final reminders flow 16 menit, regresi 19 suite ± 3 jam 40 menit, ulang `m3-cross-feature` ± 46 menit, host check ± 5 menit). Estimasi aktif ± 2,5 jam. Lebih pendek dari rencana karena harness E2E Phase 7B sudah tersedia dan implementasi mengikuti pola yang sama.

## 9. Keputusan/penyimpangan

- Branch dibuat dari `main` di `6bb985a` karena repo tidak punya branch `phase-7b/firestore-sync` (hanya `main`/`origin/main` pada commit yang sama).
- Satu pengingat per tugas (OQ-11 tetap BELUM DIPUTUSKAN) dan 8 pertemuan ke depan per kelas (`CLASS_REMINDER_OCCURRENCES = 8`).
- Zona waktu mengikuti waktu lokal perangkat (OQ-10 tetap BELUM DIPUTUSKAN).
- Koordinator selalu `cancelAll()` sebelum menjadwalkan ulang (idempoten REM-05) alih-alih memakai ID OS; `diffReminderPlan` tetap tersedia sebagai fungsi murni.
- `getLastNotificationResponse()` (sinkron) dipakai lebih dulu karena `getLastNotificationResponseAsync()` deprecated di SDK 58, dengan fallback async.
- Flow E2E tidak mengubah mode pesawat/Wi-Fi karena membekukan MuMuPlayer; R-07 diuji dengan perangkat sudah offline.
- `arc-automation/` (muncul dari proses lain di root repo) dikecualikan lokal lewat `.git/info/exclude` agar evidence mencatat `dirty=false`; tidak dihapus dan tidak di-commit.

## 10. Batasan & OQ

- OQ-01, OQ-04, OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-13, OQ-14: **BELUM DIPUTUSKAN** (tidak diubah).
- Zona waktu: mengikuti waktu lokal perangkat; perubahan zona waktu memerlukan pembukaan/resume aplikasi agar jadwal dihitung ulang (REM-07).
- Jadwal kelas hanya 8 pertemuan ke depan; bila aplikasi tidak pernah dibuka lagi, pertemuan setelahnya tidak dijadwalkan.
- Kegagalan channel dan crash tap adalah batasan Expo Go SDK 58 (bukan production build); verifikasi APK tetap Phase 8.
- `ProductionGuard` tetap fail-closed: perilaku build non-`__DEV__` tidak diubah.
- `BUD-07` (notifikasi ambang anggaran) tidak dibuat karena bukan bagian pengingat tugas/kelas yang disepakati; tetap menunggu keputusan produk.

## 11. Lingkungan akhir

- Metro: dihentikan; port 8081 tidak mendengarkan.
- Auth Emulator / Firestore Emulator: dihentikan; port 9099/4000/4400/4500 dan 8080/8085 tidak mendengarkan.
- Expo Go: `am force-stop host.exp.exponent` dijalankan; `pidof host.exp.exponent` kosong.
- Perangkat: `font_scale` = `1.0`; `wm density` = `Physical density: 320` (tidak ada override); `airplane_mode_on` = `0`; `adb reverse --list` kosong.
- Lock antrean perangkat `.scratch/adb-qa/locks/` kosong.
- Tidak ada tag baru, tidak ada `git push`.
- Folder `arc-automation/` (bukan Phase 7C) tetap ada di root dan dikecualikan lokal lewat `.git/info/exclude`.
