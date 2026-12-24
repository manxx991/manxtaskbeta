# PHASE6A_M1_M2_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 24 Desember 2026
Tahap: Phase 6A - Native UI & Navigation
Baseline: `09184c13f4b4dfd67094ae9ebff570d3eec9c67e` (tag `phase-5c-complete`)
Branch kerja: `phase-6a/native-ui-navigation`
Commit M1: `5effab3` (`docs: add phase 6A M1 UI inventory and implementation plan`)
Commit M2: `a6cbc5c` (`feat(mobile): implement phase 6A M2 home and navigation foundation`)
Scope sesi ini: M1 dan M2 saja. M3/M4/M5 direncanakan, belum diimplementasikan.

## 1. Ringkasan keputusan

- **M1: SELESAI dan GO.** Inventaris lengkap 29 entri screen/route ada di `NATIVE_UI_INVENTORY.md`.
- **M2: SELESAI dan GO.** Pengguna menyelesaikan pengujian perangkat Android fisik dengan hasil:
  - Physical Android QA: **28/28 PASS**.
  - Android runtime smoke test: **14/14 PASS**.
  - Seluruh navigasi berfungsi.
  - Light, dark, dan system theme berfungsi.
  - Typography dan spacing dinilai baik oleh pengguna.
  - Tidak ada clipping atau overflow yang dilaporkan.
  - Tidak ada crash atau red screen.
  - Tidak ada catatan bug tambahan.
- Visual review M1/M2 berdasarkan konfirmasi pengguna tersebut, **bukan inspeksi screenshot independen**. Merek/model HP, versi Android, versi Expo Go, dan screenshot tidak diserahkan sehingga tidak dicatat dan tidak dikarang.
- **GO untuk M3 diberikan** oleh pengguna setelah pengujian tersebut.
- Tag `phase-6a-complete` tetap tidak dibuat karena M3, M4, dan M5 belum selesai.

## 2. Screen inventory (M1)

Detail lengkap ada di `NATIVE_UI_INVENTORY.md`. Ringkasan:

- Total 29 entri: 26 layar web fungsional + 1 bottom tab shell native + 1 auth guard web + 1 smoke test dev-only.
- Layar M2 yang diimplementasikan:
  - `NAV-01` Bottom tab shell (`(tabs)/_layout.tsx`, `AppTabBar.tsx`).
  - `S-01` Beranda (`mobile/src/app/(tabs)/index.tsx`).
  - `S-02` Profil dan pengaturan (`mobile/src/app/settings.tsx`).
  - `S-24` Pengaturan tema: digabung ke `/settings` via `ThemeSwitcher`.
  - `S-28` Smoke test shared core (dev-only, sudah ada dari Phase 5C).
- Layar M3 dan M4 yang statusnya masih placeholder berlabel jelas:
  - `S-03` Tugas (`/tasks`), `S-05` Tambah tugas (`/new/task`), `S-06` Jadwal (`/schedule`), `S-08` Tambah jadwal (`/new/class`), `S-11` Uang (`/money`), `S-15` Catat transaksi (`/new/transaction`).

## 3. Route inventory aktual (mobile)

| Route | File | Status M2 |
| --- | --- | --- |
| `/` | `mobile/src/app/(tabs)/index.tsx` | Beranda native lengkap |
| `/tasks` | `mobile/src/app/(tabs)/tasks.tsx` | Placeholder berlabel M3 |
| `/schedule` | `mobile/src/app/(tabs)/schedule.tsx` | Placeholder berlabel M3 |
| `/money` | `mobile/src/app/(tabs)/money.tsx` | Placeholder berlabel M4 |
| `/settings` | `mobile/src/app/settings.tsx` | Profil, tema, data contoh, diagnostik |
| `/new/task` | `mobile/src/app/new/task.tsx` | Placeholder M3 (dibuka dari tombol tambah) |
| `/new/class` | `mobile/src/app/new/class.tsx` | Placeholder M3 (dibuka dari tombol tambah) |
| `/new/transaction` | `mobile/src/app/new/transaction.tsx` | Placeholder M4 (dibuka dari tombol tambah) |
| `/smoke` | `mobile/src/app/smoke.tsx` | Dev-only; redirect ke `/` pada build produksi |

Tidak ada route mati: tombol settings Beranda menuju `/settings`, action sheet menuju tiga route yang ada, section header menuju tab yang ada, dan route stack memiliki tombol kembali + dukungan back Android.

## 4. Komponen baru dan reusable

Baru:
- `mobile/src/components/SectionHeader.tsx`: judul seksi + aksi teks 48 dp (`Lihat semua`, `Jadwal`).
- `mobile/src/components/StatusTag.tsx`: label status dengan pasangan warna token (`neutral`, `primary`, `success`, `warning`, `danger`).
- `mobile/src/components/ProgressBar.tsx`: progress anggaran dengan `accessibilityRole="progressbar"` dan `accessibilityValue`.
- `mobile/src/components/TaskRow.tsx`: checkbox 48 dp, judul, metadata pelajaran/tenggat, status Terlambat/Prioritas/Contoh; reusable untuk M3.
- `mobile/src/components/StoreStatusBanner.tsx`: menampilkan `lastError` dengan aksi "Coba lagi"/"Tutup" dan indikator "Menyimpan perubahan…" dari `CommitQueue` store.

Diubah agar reusable:
- `mobile/src/components/AppCard.tsx`: sekarang mendukung `onPress` (Pressable + pressed state + role button), `accessibilityLabel`, `accessibilityHint`, `accessibilityRole`, `testID`.
- `mobile/src/components/ErrorState.tsx`: tambah `dismissLabel`/`onDismiss` opsional.
- `mobile/src/components/ScreenContainer.tsx`: menampilkan `StoreStatusBanner` secara default; prop `storeStatus={false}` untuk `ProductionGuard` yang berada di luar `NativeStoreProvider`.
- `mobile/src/components/index.ts`: mengekspor seluruh komponen baru.

## 5. Data source setiap section Beranda

| Section | Fungsi shared core | Sumber state | Perilaku |
| --- | --- | --- | --- |
| Header | `greeting`, `formatDateLong` | `useNativeStore().user`, `useNow(30_000)` | Sapaan + tanggal Indonesia; tombol "Profil dan pengaturan" menuju `/settings`; gradient hanya di Beranda |
| Kelas berikutnya | `nextClass`, `subjectName` | `state` hasil `scopeState` | Menampilkan nama pelajaran, jam mulai–selesai, ruangan, pengajar bila ada; empty "Tidak ada kelas berikutnya"; tap menuju `/schedule` |
| Tugas terdekat | `activeTasks`, `sortTasks`, `subjectName`, `isOverdue` (via `TaskRow`), `toggleTaskDone` | `state` + `update`/`notify` | Maksimal 3 tugas belum selesai; checkbox memanggil `toggleTaskDone` lewat CommitQueue; snackbar hanya bila hasil `saved` |
| Ringkasan keuangan | `walletBalances`, `balanceOf`, `transactionsOfMonth`, `sumByType`, `budgetUsage`, `monthKey`, `monthLabel`, `formatRupiah` | `state` | Saldo total, pemasukan/pengeluaran bulan berjalan, saldo Cash/Cashless, progress anggaran bila ada; empty state bila belum ada aktivitas keuangan; tap menuju `/money` |
| Jadwal hari ini | `classesForDay`, `timeKey`, `subjectName` | `state` | Hanya kelas hari ini dengan jam mulai >= waktu sekarang; menampilkan jam, pelajaran, ruangan/pengajar; empty "Tidak ada kelas lagi hari ini." |
| Bottom navigation | `AppTabBar` + `BottomSheet` + `Tabs` Expo Router | `usePathname`, `useRouter` | Beranda, Tugas, tombol tambah tengah (56 dp), Jadwal, Uang; action sheet: Tambah tugas, Tambah jadwal, Catat transaksi |

Tidak ada total keuangan atau statistik hardcoded. Semua angka berasal dari state store hasil `scopeState`. Data contoh memakai `seedDemo`/`removeDemo` shared core dari `@manxtask/core/demo` dan diberi label "Contoh".

## 6. Perubahan state/store

`mobile/src/store/NativeStoreProvider.tsx`:
- Tambah `retrySave()`, `hasDemoData`, `seedDemo()`, `removeDemo()`.
- Tambah `useNow(intervalMs)` hook.
- `seedDemo`/`removeDemo` selalu membaca `queue.getRaw()` (state penuh perangkat, bukan state terproyeksi) dan `uidRef.current`, lalu menulis lewat `CommitQueue` dan `StorageRepository`.
- Demo action mengembalikan pesan hasil nyata; snackbar hanya ditampilkan jika berhasil.
- Store tetap memakai `CommitQueue` dengan `nextId` dari `IdGenerator` native (expo-crypto) dan `save` dari `StorageRepository` memory development.

## 7. File yang berubah (M2, commit a6cbc5c)

File baru:
- `mobile/src/components/SectionHeader.tsx`
- `mobile/src/components/StatusTag.tsx`
- `mobile/src/components/ProgressBar.tsx`
- `mobile/src/components/TaskRow.tsx`
- `mobile/src/components/StoreStatusBanner.tsx`

File diubah:
- `mobile/src/app/(tabs)/index.tsx` (Beranda native)
- `mobile/src/app/(tabs)/tasks.tsx`, `schedule.tsx`, `money.tsx` (placeholder M3/M4)
- `mobile/src/app/settings.tsx` (Profil, tema, data contoh, diagnostik)
- `mobile/src/app/new/task.tsx`, `class.tsx`, `transaction.tsx` (placeholder M3/M4)
- `mobile/src/app/_layout.tsx` (guard produksi tidak memanggil store, status bar guard)
- `mobile/src/components/AppCard.tsx`, `ErrorState.tsx`, `ScreenContainer.tsx`, `index.ts`
- `mobile/src/store/NativeStoreProvider.tsx`

File M1 (commit 5effab3):
- `NATIVE_UI_INVENTORY.md`
- `PHASE6A_IMPLEMENTATION_PLAN.md`
- `PHASE6A_CHECKPOINT.md`

## 8. Design compliance

- **Warna**: seluruh warna berasal dari `themeColors` shared core. Light: background `#F8FAFC`, surface `#FFFFFF`, primary `#2563EB`, text `#0F172A`. Dark: background `#0B1220`, surface `#111C2F`, primary `#60A5FA`, text `#F1F5F9`.
- **Tema**: `ThemeProvider` mendukung `system`, `light`, `dark` via `useColorScheme` + `resolveTheme`; `expo-system-ui` root background; `expo-status-bar` mengikuti tema.
- **Header**: hanya Beranda memakai gradient biru (`heroStart`/`heroEnd` melalui `backgroundImage` RN 0.88 dengan fallback `backgroundColor`); layar lain memakai header datar `surface` + `borderSubtle` di `ScreenContainer`.
- **Panel Beranda**: konten dibungkus panel `background` dengan radius atas `radius.panel` (28) dan margin atas negatif, mengikuti design.md 10.2.
- **Spacing/radius**: memakai `spacing`, `radius` shared core (`card` 20, `input` 12, `button` 16, `panel` 28).
- **Tipografi**: memakai 8 varian `typography` shared; font default Android Roboto; font scaling tidak dimatikan dan tombol tidak dibatasi `numberOfLines`.
- **Ikon**: Ionicons dari `@expo/vector-icons`; tidak ada emoji sebagai ikon UI.
- **Touch target**: checkbox/tombol ikon/tab minimum 48 dp, tombol utama dan input minimum 52 dp, tombol tambah 56 dp, bar bawah 72 dp + safe area.
- **Safe area/keyboard**: `SafeAreaView` + `useSafeAreaInsets`; `ScrollView` `keyboardShouldPersistTaps="handled"`; mode keyboard Android `resize`.
- **Aksesibilitas**: role/label/state pada tombol, checkbox, tab, dialog, progressbar, alert; teks status tidak mengandalkan warna saja.
- **Bahasa**: seluruh teks pengguna berbahasa Indonesia.

## 9. Hasil verifikasi

### 9.1 Web baseline (root)

- `npm test`: **69 tes, 69 lulus, 0 gagal**, exit 0; boundary check PASS **88 file** (49 src + 39 mobile/src), 0 siklus.
- `npx tsc -b`: exit 0.
- `npm run build`: exit 0, 71 modules, `index-4N038dIu.css` 29.10 kB, `index-Co5li5sw.js` 368.73 kB, built in 247ms.
- `npm audit`: found 0 vulnerabilities, exit 0.
- `npm run test:auth:emulator`: 15 tes, 15 lulus, exit 0 (dijalankan pada baseline sesi ini; source autentikasi tidak berubah pada M1/M2).

### 9.2 Mobile

- `cd mobile && npx tsc --noEmit`: exit 0.
- `npx expo-doctor`: 20/20 checks passed, exit 0.
- `npx expo install --check`: Dependencies are up to date, exit 0.
- `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-debfa8494149fcd96e57ad4ffff26108.hbc` (2.7 MB).
- Node smoke harness (`scripts/smoke-node.ts`): 14/14 PASS, exit 0.
- `npm audit` mobile: 3 moderate vulnerabilities transitive `minimatch` via `@expo/fingerprint`/`expo`; fix force menurunkan Expo ke 52 sehingga tidak dijalankan.
- Metro development server: `cd mobile && npx expo start --go --lan --clear`, session `proc_930fa521bd9a`, PID wrapper 7768, node Metro PID 8064, Metro `exp://192.168.18.21:8081`; dev bundle via LAN HTTP 200 (6.090.590 bytes); Metro log `Android Bundled 25325ms node_modules\expo-router\entry.js (1372 modules)` tanpa error/warning.

Catatan: saat file diedit (hot reload), Metro sempat mencatat error sementara karena file route/komponen sedang diganti. Setelah semua file selesai, Metro di-restart bersih dengan `--clear` dan log final tidak menunjukkan error/warning.

### 9.3 Native runtime verification (M2)

Status: **USER-VERIFIED PASS** (konfirmasi pengguna, 24 Desember 2026): Physical Android QA 28/28 PASS, smoke test 14/14 PASS, seluruh navigasi berfungsi, light/dark/system theme berfungsi, typography/spacing dinilai baik, tidak ada clipping/overflow, tidak ada crash/red screen, tidak ada catatan bug tambahan.

Evidence:
- User confirmation pada HP Android fisik via Expo Go melalui Metro `exp://192.168.18.21:8081`.
- Phase 5C/final Metro log sesi M1/M2: `Android Bundled 25325ms node_modules\expo-router\entry.js (1372 modules)` tanpa error/warning.
- Visual review berdasarkan konfirmasi pengguna, bukan inspeksi screenshot independen. Screenshot, merek/model HP, versi Android, dan versi Expo Go belum dicatat.

## 10. Blocker dan known limitations

Blocker M1/M2: tidak ada blocker build/implementasi. Yang masih menunggu: konfirmasi pengguna pada HP untuk GO ke M3.

Known limitations yang tetap berlaku:
- Expo Go SDK 58 hanya didukung sampai Expo Go di Play Store beralih ke SDK 59 (dijadwalkan awal Januari 2027 menurut changelog resmi).
- Data mobile hanya di memori development (`createMemoryStorageRepository`), bukan offline persistence.
- Firebase Authentication produksi, Google Sign-In, Firestore sync, SQLite, dan notifikasi Android tetap belum diimplementasikan.
- Android SDK/JDK/emulator tidak tersedia di mesin ini; build APK/Gradle tetap NOT TESTED.
- `mobile/npm audit` 3 moderate transitive `minimatch` (tooling; tidak masuk bundle Android).
- Detail perangkat/versi Android/versi Expo Go/screenshot belum dicatat.

Daftar NOT TESTED yang dipertahankan dari Phase 5C: APK mandiri dan Gradle build, Firebase Authentication produksi, Google Sign-In, SQLite persistence, Firestore Security Rules, Firestore synchronization, Android notifications, TalkBack, Lint, iOS.

## 11. Checklist verifikasi pengguna di HP (M2)

**Hasil pengguna (24 Desember 2026): 28/28 PASS, smoke test 14/14 PASS, seluruh checklist lulus.**

1. Buka Expo Go di HP (SDK 58), scan QR server `exp://192.168.18.21:8081` atau pilih Enter URL manually.
2. Pastikan Beranda tampil tanpa red screen/error.
3. Beranda tanpa data: header sapaan + tanggal Indonesia, "Tidak ada kelas berikutnya", "Belum ada tugas...", ringkasan keuangan kosong, "Tidak ada kelas lagi hari ini."
4. Buka Profil (ikon settings) -> Muat data contoh -> konfirmasi. Pastikan snackbar sukses muncul.
5. Kembali ke Beranda: Kelas berikutnya menampilkan pelajaran/jam/ruangan, Tugas terdekat menampilkan 2 tugas berlabel Contoh, ringkasan keuangan menampilkan saldo Cash/Cashless dan budget, Jadwal hari ini sesuai hari aktual (contoh: Kamis kosong; jadwal Senin/Rabu).
6. Tekan checkbox tugas: tugas hilang dari daftar terdekat (status selesai) dan snackbar `"..." ditandai selesai` tampil.
7. Tekan semua tab: Beranda, Tugas, Jadwal, Uang; pastikan placeholder berlabel M3/M4.
8. Tekan tombol `+` tengah: sheet "Tambah catatan" muncul; pilih masing-masing aksi -> route placeholder terbuka; tombol back Android menutup sheet/kembali.
9. Profil dan pengaturan: coba tema Ikuti sistem, Terang, Gelap; pastikan seluruh permukaan mengikuti; coba Hapus data contoh -> Beranda kembali kosong.
10. Cek font scaling Android besar (Settings > Display > Font size), back button Android, dan safe area.
11. Buka "Buka smoke test core" dan pastikan 14/14 PASS.
12. Laporkan hasil, merek/model HP, versi Android, versi Expo Go, dan screenshot bila ada.

## 12. Rencana M3 (menunggu persetujuan)

Sesuai `NATIVE_UI_INVENTORY.md` bagian 1, M3 akan mengisi:
- `S-03` Daftar tugas: filter status/pelajaran, urutan tenggat, terlambat, selesai, empty/filter kosong, loading/error/saving.
- `S-04` Detail tugas: edit, tandai selesai/buka, hapus dengan konfirmasi.
- `S-05` Tambah/edit tugas: judul, pelajaran, tenggat, prioritas, catatan; stable draft ID + `upsertById`; retry-safe.
- `S-06` Jadwal: agenda hari ini/mingguan, pemilihan hari.
- `S-07` Detail jadwal: edit/hapus.
- `S-08` Tambah/edit jadwal: pelajaran, hari, jam, ruangan, pengajar, peringatan benturan.
- `S-09`/`S-10` Kelola mata pelajaran: daftar, tambah/edit, arsip/pulihkan, hapus.
- Mereuse `TaskRow`, `AppInput`, `StatusTag`, `SectionHeader`, `BottomSheet`, `ScreenContainer`, `CommitQueue`.

M3 disetujui (GO) pada 24 Desember 2026 setelah pengujian pengguna.
