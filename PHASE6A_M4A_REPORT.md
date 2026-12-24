# PHASE6A_M4A_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 24 Desember 2026
Tahap: Phase 6A M4A - Native Finance Dashboard & Wallet
Baseline: commit `cb1afde` (`docs: approve phase 6A M3B physical Android verification`)
Branch kerja: `phase-6a/native-ui-navigation`
Commit implementasi: `c148a5a` (`feat(mobile): implement finance dashboard, wallet setup, and transaction history`)
Commit tests: `8de072d` (`test(mobile): add finance integrity regression coverage`)

Delivery Gate M4A: **GO (USER-VERIFIED PASS)**.
- Physical Android QA M4A: **68/68 PASS**.
- Native regression tests: **60/60 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Akumulasi physical Android QA Phase 6A: **220/220 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Tidak ada bug yang dilaporkan.
- Screenshot belum diserahkan.
- User feedback (UI enhancement, bukan bug financial integrity): saldo total dan pemasukan bulan ini sebaiknya ditempatkan pada baris yang berbeda. Ditindaklanjuti pada M4B layout refinement.

## 1. Ringkasan

M4A selesai diimplementasikan:

1. Dashboard Keuangan native `/money` (`S-11`) dengan saldo saat ini Cash/Cashless, total saldo, periode bulan, pemasukan/pengeluaran periode, ringkasan anggaran read-only, status saldo awal, transaksi terbaru, akses riwayat dan detail.
2. Saldo awal / wallet setup `/opening` (`S-13`) dengan validasi shared `parseAmount`, preview total, pemilih tanggal native, dirty guard, retry dan error recovery.
3. Riwayat transaksi `/transactions` (`S-14`) untuk pemasukan, pengeluaran, dan transfer internal; filter jenis dan bulan; grouping tanggal; label Contoh.
4. Detail transaksi read-only `/transactionDetail?id=` (`S-16`) untuk transaksi dan transfer internal, termasuk referensi kategori arsip dan state invalid/cross-owner.
5. Integrasi Beranda-Keuangan melalui `NativeStoreProvider` yang sama.
6. Development fixture keuangan M4A terkontrol di Diagnostik Pengaturan.
7. Regression tests finance native 14 tes (memetakan 26 skenario wajib).

M4B (form/transfer/edit/hapus/kategori) dan M4C (anggaran/laporan/grafik) belum diimplementasikan.

## 2. Audit finance

Audit lengkap ada di `PHASE6A_M4_FINANCE_AUDIT.md` (commit `02ccd11`).

Temuan kunci:
- Nominal adalah integer Rupiah di field `*Minor`; tidak ada penyimpanan string Rupiah berformat.
- `walletBalances(state, uid)` menghitung saldo awal pemilik + transaksi alive milik uid + transfer masuk - transfer keluar; `balanceOf` = Cash + Cashless.
- `transactionsOfMonth(state, ym)` memakai bulan lokal dan **tidak** memfilter owner sendiri, sehingga UI wajib memakai state hasil `scopeState` dan/atau filter `ownerUid`.
- `saveOpeningBalance`, `transferWallet`, `createTransaction`, `updateTransaction`, `deleteTransaction`, `createCategory`, `updateCategory`, `removeOrArchiveCategory`, `saveBudget` adalah shared commands.
- Opening balance tersimpan di `walletSetupsByOwner[uid]`; `withWalletSetup` mempertahankan `isDemo`/`demoBatchId`.
- Transfer internal ada di koleksi `transfers` terpisah, tidak masuk `transactionsOfMonth`, `sumByType`, atau `budgetUsage`.
- Migration menyalin baris transaksi/transfer/anggaran/kategori apa adanya; tidak ada silent migration.
- `CommitQueue` serial, generation sesi, intent retry, dan tidak mengubah state committed saat `save` gagal.

## 3. Layar dan route

| Screen ID | Layar | Route | File | Status |
| --- | --- | --- | --- | --- |
| S-11 | Keuangan (dashboard) | `/money` | `mobile/src/app/(tabs)/money.tsx` | SELESAI (M4A), menunggu verifikasi HP |
| S-13 | Saldo awal dompet | `/opening` | `mobile/src/app/opening.tsx` | SELESAI (M4A), menunggu verifikasi HP |
| S-14 | Semua transaksi | `/transactions` | `mobile/src/app/transactions.tsx` | SELESAI (M4A), menunggu verifikasi HP |
| S-16 | Detail transaksi | `/transactionDetail?id=<id>` | `mobile/src/app/transactionDetail.tsx` | SELESAI (M4A), menunggu verifikasi HP |
| S-15 | Catat/edit transaksi | `/new/transaction` | `mobile/src/app/new/transaction.tsx` | Placeholder berlabel M4B |
| S-12 | Transfer | `/transfer` | belum dibuat | M4B |
| S-17..S-21 | Kategori, anggaran, laporan | `/categories`, `/categoryForm`, `/budget`, `/budgetForm`, `/report` | belum dibuat | M4B/M4C |

Route stack baru di `mobile/src/app/_layout.tsx`: `opening`, `transactions`, `transactionDetail`.

## 4. Reusable components

Baru:
- `mobile/src/components/WalletBalanceCard.tsx`: kartu saldo Cash/Cashless dari `walletBalances`.
- `mobile/src/components/FinanceSummaryCard.tsx`: kartu ringkasan pemasukan/pengeluaran periode.
- `mobile/src/components/TransactionRow.tsx`: baris riwayat untuk transaksi atau transfer internal; membedakan jenis lewat ikon, label tipe, tanda +/-, dan meta dompet.
- `mobile/src/components/TransactionTypeTag.tsx`: tag Pemasukan/Pengeluaran/Transfer.
- `mobile/src/components/CurrencyInput.tsx`: input nominal numeric keyboard (raw digits, format hanya presentasi).
- `mobile/src/components/MonthSelector.tsx`: navigasi bulan sebelumnya/berikutnya + "Bulan ini".

Pure module:
- `mobile/src/features/finance/financeState.ts`: `validateOpeningBalanceDraft`, `buildHistoryItems`, `filterHistoryItems`, `groupHistoryByDate`, `findFinanceDetail`, `shiftMonth`, `isValidLocalDateKey`, `walletDisplayLabel`, tipe `FinanceHistoryItem`/`FinanceDetail`.
- `mobile/src/features/finance/financeFixtures.ts`: `buildFinanceFixture`, `FINANCE_FIXTURE_BATCH_ID`, `FINANCE_FIXTURE_EXPECTED`.

Komponen existing yang dipakai kembali: `ScreenContainer`, `AppCard`, `AppText`, `AppButton`, `StatusTag`, `SectionHeader`, `EmptyState`, `ErrorState`, `StoreStatusBanner`, `ProgressBar`, `MonthSelector`, `ScreenContainer`, `ThemeProvider`, `Snackbar`, `BottomSheet` (dipakai melalui select/task/schedule forms; finance tidak menambah library chart).

## 5. Shared functions dan commands yang dipakai

- `@manxtask/core/finance`: `alive`, `transactionsOfMonth`, `sumByType`, `walletBalances`, `balanceOf`, `walletLabel`, `budgetFor`, `budgetUsage`, `categoryName`, `expenseByCategory` (audit/siap M4C).
- `@manxtask/core/money`: `parseAmount`, `validateTransfer`, `MAX_AMOUNT_MINOR`, `formatIdr`.
- `@manxtask/core/format`: `formatRupiah`, `formatSigned`, `monthKey`, `monthLabel`, `monthShortLabel`, `formatDateShort`, `formatTime`, `localDateKey`.
- `@manxtask/core/commands/walletCommands`: `saveOpeningBalance`, `transferWallet`.
- `@manxtask/core/commands/transactionCommands`: `createTransaction`, `updateTransaction`, `deleteTransaction`, `createCategory`, `updateCategory`, `removeOrArchiveCategory`.
- `@manxtask/core/commands/budgetCommands`: `saveBudget`.
- `@manxtask/core/access`: `scopeState`, `findOwned`.
- `@manxtask/core/commit`: `planCommit`, `applyCommit`, `guardOwnership`.
- `@manxtask/core/migrate`: `walletSetupFor`.
- `@manxtask/core/demo`: `seedDemo`, `removeDemo`.
- `@manxtask/application/commitQueue`: `CommitQueue`.

## 6. Data flow

### 6.1 Dashboard `/money`
1. `useNativeStore().state` = `scopeState(raw, uid)`.
2. `walletBalances(state, uid)` -> Cash/Cashless saat ini.
3. `balanceOf(state, uid)` -> Total saldo saat ini (label eksplisit bukan saldo historis periode).
4. Periode dipilih via `MonthSelector` (`monthKey(now)` default):
   - `transactionsOfMonth(state, period)` -> `sumByType(..., 'income')` / `sumByType(..., 'expense')`.
   - `budgetUsage(state, period)` -> ringkasan anggaran read-only (jika tidak ada anggaran, tampil catatan bahwa fitur ada di M4C).
5. `walletSetupFor(state, uid)` -> status saldo awal + akses `/opening`.
6. `buildHistoryItems(state, uid).slice(0, 3)` -> transaksi terbaru termasuk transfer internal; tap -> `/transactionDetail?id=`.

### 6.2 Saldo awal `/opening`
1. Inisialisasi dari `walletSetupFor(state, uid)`.
2. Input mentah -> `validateOpeningBalanceDraft` -> `parseAmount(..., { allowZero: true })`.
3. `update(saveOpeningBalance)` -> `CommitQueue` -> `planCommit`:
   - `guardOwnership` memeriksa perubahan `walletSetupsByOwner`
   - `diffOperations` mencatat `walletSetup` create/update
   - `repository.save` (memory development) -> `publishRaw`
4. Hanya `result === 'saved'` yang memicu `notify` dan `router.back()`.
5. Draft utuh bila gagal; `StoreStatusBanner` menampilkan error + "Coba lagi"/"Tutup".

### 6.3 Riwayat `/transactions`
1. `buildHistoryItems(state, uid)`: gabungan `transactions` alive + `transfers` alive milik uid, diurutkan `occurredAt` descending.
2. `filterHistoryItems(items, filter, period)`: filter Semua/Pemasukan/Pengeluaran/Transfer dan bulan lokal.
3. `groupHistoryByDate(items)`: section per tanggal lokal terbaru, judul `formatDateShort`.
4. `SectionList` -> `TransactionRow` -> `/transactionDetail?id=`.

### 6.4 Detail `/transactionDetail?id=`
1. `findFinanceDetail(state, id, uid)`:
   - Cari transaksi alive milik uid via `findOwned`
   - Jika tidak ada, cari transfer alive milik uid via `findOwned`
   - Jika tidak ada -> `ErrorState` "Transaksi tidak ditemukan" (ID invalid, terhapus, atau cross-owner)
2. Transaksi: tampilkan jenis, nominal, kategori (termasuk arsip), tanggal, dompet, catatan, label Contoh.
3. Transfer: tampilkan "Transfer internal", nominal, dari/ke dompet, tanggal, catatan, dan catatan bahwa tidak mengubah total saldo.
4. Tidak ada tombol edit/hapus aktif (read-only, M4B).

### 6.5 Development fixture
Settings -> Diagnostik pengembangan -> "Muat fixture keuangan M4A (dev)" -> `loadFinanceFixture` -> `buildFinanceFixture`:
- Ditolak bila owner sudah memiliki transaksi/transfer/wallet setup.
- Semua baris `isDemo: true`, `demoBatchId: 'm4a-fixture-v1'`.
- Dapat dihapus lewat "Hapus data contoh" (karena memakai `isDemo`).

## 7. Financial test fixtures: expected vs actual

Fixture development (`buildFinanceFixture`) dibuat dengan:
- Opening balance: Cash Rp200.000; Cashless Rp300.000.
- Income: Cashless Rp500.000.
- Expenses: Cash Rp25.000; Cashless Rp50.000; Cashless Rp75.000.
- Transfer internal: Rp50.000 Cash -> Cashless.
- Budget: Rp500.000.

Expected (sesuai instruksi) dan actual dari automated test `fixture keuangan M4A: saldo, pemasukan, pengeluaran, transfer, anggaran`:

| Nilai | Expected | Actual | Status |
| --- | --- | --- | --- |
| Saldo Cash setelah transfer | Rp125.000 | Rp125.000 | PASS |
| Saldo Cashless setelah transfer | Rp725.000 | Rp725.000 | PASS |
| Total saldo | Rp850.000 | Rp850.000 | PASS |
| Total pemasukan | Rp500.000 | Rp500.000 | PASS |
| Total pengeluaran | Rp150.000 | Rp150.000 | PASS |
| Transfer internal | Rp50.000 Cash -> Cashless, bukan income/expense | Rp50.000 Cash -> Cashless, bukan income/expense | PASS |
| Anggaran limit | Rp500.000 | Rp500.000 | PASS |
| Anggaran terpakai | Rp150.000 | Rp150.000 | PASS |
| Sisa anggaran | Rp350.000 | Rp350.000 | PASS |
| Progress anggaran | 30% | 30% | PASS |

Sebelum transfer, saldo fixture adalah Cash Rp175.000 dan Cashless Rp675.000; transfer Rp50.000 memindahkan ke Cash Rp125.000/Cashless Rp725.000 tanpa mengubah total Rp850.000.

## 8. Hasil verifikasi final

### 8.1 Web (root)
```text
npm test
ℹ tests 69
ℹ pass 69
ℹ fail 0
info: Import graph: 116 file (50 src + 66 mobile/src), 0 siklus
info: import.meta.env di src/infrastructure/web/auth/index.ts
info: import.meta.env di src/screens/AuthScreen.tsx
info: Mobile: 66 file diperiksa; shared core via @manxtask/core dan @manxtask/application
PASS: batas arsitektur aman (116 file, 116 modul diperiksa).
WEB_TEST_EXIT:0
WEB_TSC_EXIT:0
WEB_BUILD_EXIT:0  (72 modules, index-BByVYTBu.js 370.86 kB, index-4N038dIu.css 29.10 kB, built in 305ms)
WEB_AUDIT_EXIT:0
```

- `npm test`: 69 tes lulus, exit 0; boundary PASS 116 file (50 src + 66 mobile/src), 0 siklus.
- `npx tsc -b`: exit 0.
- `npm run build`: exit 0, 72 modules, `index-4N038dIu.css` 29.10 kB, `index-BByVYTBu.js` 370.86 kB, built in 305ms.
- `npm audit`: found 0 vulnerabilities, exit 0.
- Auth Emulator: 15 tes, 15 lulus, exit 0 (source auth tidak berubah).

### 8.2 Mobile
- `npx tsc --noEmit`: exit 0.
- `npx expo-doctor`: 20/20 checks passed, exit 0.
- `npx expo install --check`: Dependencies are up to date, exit 0.
- `npx expo export --platform android`: exit 0, `_expo/static/js/android/entry-696374ec3c06667becd2e7a4fe3b1d8b.hbc` (2.8 MB).
- Regression tests:
  - `tasks.test.ts`: 16/16 PASS
  - `reminders.test.ts`: 10/10 PASS
  - `subjects.test.ts`: 9/9 PASS
  - `schedule.test.ts`: 11/11 PASS
  - `finance.test.ts`: 14/14 PASS
  - Total: **60 tes lulus**
- Node smoke harness: 14/14 PASS, exit 0.
- `npm audit` mobile: 3 moderate vulnerabilities transitive `minimatch` via `@expo/fingerprint`/`expo`; tidak di-fix (akan menurunkan Expo ke 52); lihat `PHASE5C_REPORT.md` 13.3.
- Metro development server final (dipertahankan): session `proc_9420a07b8729`, wrapper PID 5736, node Metro PID 10556, `exp://192.168.18.21:8081`; dev bundle via LAN HTTP 200 (6.333.622 bytes); log `Android Bundled 8477ms node_modules\expo-router\entry.js (1419 modules)` tanpa WARN/ERROR.

Catatan: output Vite build final adalah `✓ 72 modules transformed.` (naik 1 modul karena `src/core/reminders.ts` dipakai oleh screen web).

## 9. Mapping 26 skenario wajib ke regression tests

File: `mobile/tests/finance.test.ts` (14 tes, 14 lulus).

| # | Skenario wajib | Test | Status |
| --- | --- | --- | --- |
| 1 | Empty finance state | `empty finance state: saldo, transaksi, anggaran, dan riwayat kosong` | PASS |
| 2 | Wallet setup valid | `wallet setup valid mencatat saldo awal dan operasi pending walletSetup` | PASS |
| 3 | Opening balance validation | `validasi opening balance: kosong, nol, negatif, nonnumerik, safe integer, tanggal` | PASS |
| 4 | Opening balance bukan pemasukan | `fixture keuangan M4A...` (income tepat 500.000, bukan 1.000.000) | PASS |
| 5 | Cash balance calculation | `fixture keuangan M4A...` (cash 125.000) | PASS |
| 6 | Cashless balance calculation | `fixture keuangan M4A...` (cashless 725.000) | PASS |
| 7 | Total balance invariant | `fixture keuangan M4A...` (balanceOf 850.000) | PASS |
| 8 | Monthly income aggregation | `fixture keuangan M4A...` (sum income 500.000) | PASS |
| 9 | Monthly expense aggregation | `fixture keuangan M4A...` (sum expense 150.000) | PASS |
| 10 | Transfer exclusion dari income/expense | `fixture keuangan M4A...` + `transfer internal tampil sebagai transfer...` | PASS |
| 11 | Transfer tidak mengubah total saldo | `fixture keuangan M4A...` (850.000 tetap) + test transfer | PASS |
| 12 | Month boundary | `batas bulan dan tahun: Desember vs Januari, shiftMonth` | PASS |
| 13 | Year boundary | `batas bulan dan tahun: Desember vs Januari, shiftMonth` | PASS |
| 14 | Transaction sorting | `sorting, grouping, filter transfer/income/expense konsisten` | PASS |
| 15 | Transaction grouping | `sorting, grouping, filter transfer/income/expense konsisten` | PASS |
| 16 | Rupiah formatting | `Rupiah formatting dan label dompet` | PASS |
| 17 | Invalid numeric input | `validasi opening balance...` + `parseAmount menolak NaN, Infinity, negatif, dan nilai tidak aman` | PASS |
| 18 | Safe integer validation | `validasi opening balance...` + `parseAmount menolak...` | PASS |
| 19 | Ownership isolation | `ownership isolation: riwayat, detail, dan saldo hanya milik akun aktif` | PASS |
| 20 | Invalid transaction detail | `invalid transaction detail: id tidak dikenal, kosong, atau terhapus` | PASS |
| 21 | Failed wallet setup save | `gagal simpan wallet setup dan retry tidak membuat saldo/operasi ganda` (first.ok false) | PASS |
| 22 | Retry tanpa duplikasi | `gagal simpan wallet setup dan retry tidak membuat saldo/operasi ganda` | PASS |
| 23 | Tidak ada false success snackbar | Static: `opening.tsx`, `taskDetail.tsx`, `TasksScreen`, `TaskForm`, `ScheduleForm` memanggil `notify` hanya setelah `result === 'saved'`; automated: failed commit menghasilkan `ok: false`; UI runtime pending HP | STATIC + PARTIAL (manual HP) |
| 24 | Home dan Finance shared state consistency | `Beranda dan Keuangan memakai shared state yang sama` | PASS |
| 25 | Demo data tidak menimpa wallet setup | `data contoh tidak menimpa wallet setup...` | PASS |
| 26 | Penghapusan demo data mempertahankan data pengguna | `data contoh tidak menimpa wallet setup...` | PASS |

## 10. Physical Android QA M4A: USER-VERIFIED PASS

Hasil pengguna (24 Desember 2026):
- Physical Android QA M4A: **68/68 PASS**.
- Native regression tests: **60/60 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Akumulasi physical Android QA Phase 6A: **220/220 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Akurasi Cash, Cashless, dan total saldo terkonfirmasi.
- Opening balance tidak dihitung sebagai pemasukan.
- Transfer tidak dihitung sebagai pemasukan atau pengeluaran.
- Pemilihan periode tidak mengubah saldo saat ini.
- Riwayat dan detail transaksi berfungsi; invalid transaction route menampilkan `ErrorState`.
- Wallet setup dan validasi berfungsi; failed save recovery berhasil.
- Tidak ada false success snackbar; retry tidak menyebabkan saldo ganda.
- Beranda dan Keuangan konsisten.
- Light/dark/system theme berfungsi; tidak ada crash.
- Screenshot belum diserahkan; tidak ada bug yang dilaporkan.
- Visual review berdasarkan konfirmasi pengguna, bukan inspeksi screenshot independen.

Checklist yang dijalankan pengguna (referensi):

1. Reload ManxTask di Expo Go.
2. Kosongkan data: jika ada data contoh/fixture sebelumnya, buka Profil -> Pengaturan -> Hapus data contoh. Pastikan tab Uang menampilkan empty state, saldo Rp0, belum ada saldo awal/transaksi.
3. Buka Profil -> Pengaturan -> Diagnostik pengembangan -> **Muat fixture keuangan M4A (dev)** -> konfirmasi.
4. Buka tab Uang:
   - Cash Rp125.000; Cashless Rp725.000; Total saldo Rp850.000.
   - Pemasukan Desember +Rp500.000; Pengeluaran Desember -Rp150.000.
   - Anggaran: progress 30%, terpakai Rp150.000 dari Rp500.000, sisa Rp350.000.
   - Transaksi terbaru menampilkan 3 item terbaru; transfer bertanda Transfer bukan Pengeluaran.
5. Ketuk "Lihat semua": pastikan 5 item (4 transaksi + 1 transfer), grouping per tanggal, filter Semua/Pemasukan/Pengeluaran/Transfer, navigasi bulan sebelumnya/berikutnya dan "Bulan ini".
6. Ketuk transaksi pemasukan/pengeluaran: detail read-only menampilkan jenis, nominal, kategori, tanggal, dompet, catatan, label Contoh. Tidak ada tombol edit/hapus aktif.
7. Ketuk transfer: detail menampilkan "Transfer internal", Rp50.000, dari Cash ke Cashless, catatan bahwa tidak mengubah total saldo.
8. Buka Pengaturan -> fixture "Buka detail transaksi tidak ditemukan": tampil `ErrorState`.
9. Buka Saldo awal (dari dashboard atau route `/opening`):
   - Cek nilai tersimpan Rp200.000 / Rp300.000 dan tanggal mulai.
   - Kosongkan salah satu nominal lalu Simpan: validasi "Nominal perlu diisi" muncul.
   - Isi nominal valid (mis. Cash 250000 / Cashless 300000) lalu Simpan: snackbar sukses, kembali ke Uang, saldo berubah dan Beranda juga berubah.
10. Uji gagal simpan: Pengaturan -> "Simulasikan gagal simpan berikutnya" -> kembali ke Saldo awal -> ubah nominal -> Simpan: error banner muncul, isian tidak hilang, tidak ada snackbar sukses; tekan "Coba lagi" -> berhasil tanpa duplikasi.
11. Cek Beranda: ringkasan keuangan dan saldo sama dengan tab Uang.
12. Cek light/dark/system theme, font scaling, keyboard pada input nominal, safe area, Android back button, dan smoke test 14/14.
13. Laporkan hasil, screenshot bila ada, dan error log bila ada.

## 11. Blocker, known limitations, dan NOT TESTED

Blocker: tidak ada blocker build/implementasi M4A. Yang menunggu: konfirmasi physical Android QA M4A.

Known limitations:
- M4A read-only untuk transaksi/transfer: belum ada form buat/edit/hapus transaksi, form transfer, manajemen kategori, anggaran, dan laporan (M4B/M4C).
- Penyimpanan native masih memory adapter development; data hilang saat aplikasi ditutup.
- Tidak ada historical balance per periode di shared core; dashboard memisahkan "Total saldo saat ini" dari ringkasan periode.
- `transferWallet` shared command belum menerima `note` walau tipe menyimpan `note?`; detail transfer menampilkan "Tidak ada catatan" bila kosong.
- Kategori yang dihapus/ tidak ditemukan tampil sebagai "Tanpa kategori"; kategori arsip tetap terbaca dan ditandai di detail.
- `mobile/npm audit` masih 3 moderate transitive `minimatch` (tooling only, tidak masuk bundle Android).
- Detail perangkat/screenshot belum diserahkan.

Tetap NOT TESTED:
- APK mandiri dan Gradle build.
- Firebase Authentication produksi.
- Google Sign-In.
- SQLite persistence.
- Firestore Security Rules.
- Firestore synchronization.
- Android notifications.
- TalkBack.
- Lint.
- iOS.
- Physical Android QA M4A (menunggu pengguna).

## 12. Rencana M4B dan M4C

M4B (menunggu persetujuan):
- Form transaksi pemasukan/pengeluaran (`/new/transaction` + `?id=`): nominal `CurrencyInput`, tipe, kategori `activeCategories`, dompet Cash/Cashless, tanggal, catatan, validasi, stable draft ID, retry.
- Form transfer antar-dompet: saldo asal/tujuan, validasi shared `validateTransfer`, preview saldo, stable draft ID.
- Edit/hapus transaksi dengan konfirmasi.
- Manajemen kategori: daftar, tambah/edit, arsip/pulihkan, hapus aman.
- Regression tests tambahan untuk form, validasi, retry, dan integritas.

M4C (menunggu persetujuan):
- Manajemen anggaran, progress, overbudget warning.
- Laporan bulanan, breakdown kategori, grafik pengeluaran (chart library hanya jika disetujui).

## 13. Delivery Gate M4A

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Finance dashboard selesai | PASS (implementasi + automated/static) | `mobile/src/app/(tabs)/money.tsx`; test selector finance |
| Wallet setup berfungsi | PASS (implementasi + automated) | `mobile/src/app/opening.tsx`; test wallet setup/validasi/retry |
| Saldo awal tervalidasi | PASS (automated) | `validateOpeningBalanceDraft` + test kosong/nol/negatif/non-numerik/safe integer/tanggal |
| Total saldo, Cash, dan Cashless akurat | PASS (automated) | fixture cash 125.000, cashless 725.000, total 850.000 |
| Opening balance tidak dihitung sebagai pemasukan | PASS (automated) | fixture income 500.000, bukan 1.000.000 |
| Transfer tidak mengubah total saldo | PASS (automated) | fixture total 850.000 setelah transfer 50.000 |
| Transfer tidak dihitung sebagai pengeluaran | PASS (automated) | fixture expense 150.000; transfer detail test |
| Riwayat transaksi berfungsi | PASS (implementasi + automated) | `transactions.tsx`; sorting/grouping/filter tests |
| Detail transaksi berfungsi | PASS (implementasi + automated/static) | `transactionDetail.tsx`; invalid/detail tests |
| Beranda dan Keuangan konsisten | PASS (automated + static) | test `Beranda dan Keuangan memakai shared state yang sama`; keduanya `useNativeStore().state` |
| Ownership dan retry safety terjaga | PASS (automated) | ownership test, failed save + retry test |
| Seluruh baseline tests lulus | PASS | web 69/69; auth 15/15; reminders 10; subjects 9; schedule 11; tasks 16; smoke 14/14 |
| Finance regression tests lulus | PASS | finance 14/14 |
| Mobile TypeScript dan Expo Doctor lulus | PASS | tsc exit 0; expo-doctor 20/20 |
| Android export berhasil | PASS | `.hbc` 2.8 MB exit 0 |
| Physical Android QA dikonfirmasi pengguna | PASS (USER-VERIFIED) | 68/68 physical Android QA, 60/60 native regression, 14/14 runtime smoke, akumulasi 220/220; Redmi 10C, Android 13, Expo Go 58.0.7; tidak ada bug |
| Dokumentasi lengkap | PASS | report ini, audit, checkpoint, plan, inventory, QA report |
| Working tree bersih | PASS setelah commit final | `git status --short` kosong |

**Keputusan: GO untuk M4A.** Implementasi, verifikasi otomatis, dan physical Android QA dinyatakan lulus. Tag `phase-6a-complete` tidak dibuat karena M4B, M4C, dan M5 belum selesai.
