# PHASE6A_M4B_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 24 Desember 2026
Finalisasi: 25 Desember 2026
Tahap: Phase 6A M4B - Native Transaction Management
Baseline: commit `b4fd40a` (`docs: approve phase 6A M4A physical Android verification`)
Branch kerja: `phase-6a/native-ui-navigation`

Commit implementasi M4B:
- `a0d4a4d` `fix: enforce wallet balance and transaction validation in shared finance core`
- `4159312` `feat(mobile): implement native category management`
- `f05f019` `feat(mobile): implement native transaction and transfer management`
- `b878142` `test(mobile): add finance transaction management regression coverage`
- `a4ab6ac` `fix(mobile): separate current balance and monthly finance summary`
- Dokumentasi ini: commit setelah `a4ab6ac`.

Delivery Gate M4B: **GO** (physical Android QA pengguna 101/101 PASS; architectural review menyatakan M4B GO).

## 0. Finalisasi M4B (25 Desember 2026)

Architectural review menyatakan M4B **GO** berdasarkan hasil physical Android QA pengguna.

Hasil final:
- Physical Android QA M4B: **101/101 PASS** (USER-VERIFIED PASS).
- Native regression tests: **79/79 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Akumulasi physical Android QA Phase 6A: **321/321 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Seluruh 101 skenario physical Android QA PASS.
- Layout saldo dan ringkasan bulanan telah disetujui.
- Category management berfungsi.
- Pemasukan dan pengeluaran berfungsi.
- Transfer dua arah berfungsi.
- Edit dan hapus transaksi berfungsi.
- Financial scenario A–E sesuai expected result.
- Insufficient balance validation berfungsi.
- Failed save recovery berhasil.
- Retry tidak menyebabkan duplikasi.
- Double tap save tidak menyebabkan transaksi ganda.
- Tidak ada false success snackbar.
- Beranda dan Keuangan konsisten.
- Light/dark/system theme berfungsi.
- Tidak ada crash.
- Tidak ada bug atau catatan tambahan.
- Screenshot belum diserahkan.

## 1. Finalisasi M4A

Hasil pengguna M4A:
- Physical Android QA M4A: **68/68 PASS**.
- Native regression tests: **60/60 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Akumulasi physical Android QA Phase 6A: **220/220 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Tidak ada bug yang dilaporkan.
- User feedback: saldo total dan pemasukan bulan ini sebaiknya ditempatkan pada baris yang berbeda. Dicatat sebagai UI enhancement, bukan bug financial integrity.

Dokumentasi approval M4A: commit `b4fd40a` (`docs: approve phase 6A M4A physical Android verification`). Detail ada di `PHASE6A_M4A_REPORT.md`.

## 2. Layout Refinement

Perubahan layout (commit `a4ab6ac`) tanpa mengubah financial calculations, selectors, domain model, atau persisted schema:

- Halaman Keuangan `/money` urutannya sekarang:
  1. **Total saldo saat ini** pada kartu baris penuh, label eksplisit bukan saldo historis periode.
  2. **Saldo dompet**: Cash dan Cashless pada bagian saldo.
  3. **Ringkasan bulanan** sebagai bagian terpisah.
  4. **Pemilihan periode** (`MonthSelector`, bulan sebelumnya/berikutnya + Bulan ini).
  5. **Pemasukan** pada baris tersendiri (`FinanceSummaryCard`).
  6. **Pengeluaran** pada baris tersendiri (`FinanceSummaryCard`).
  7. **Ringkasan anggaran** read-only.
  8. **Saldo awal**, aksi cepat (Catat transaksi, Transfer antar-dompet, Kelola kategori), lalu **Transaksi terbaru**.
- Beranda: baris ringkasan keuangan kini menampilkan **Saldo total**, **Pemasukan bulan ini**, dan **Pengeluaran bulan ini** masing-masing pada baris terpisah (bukan satu baris gabungan). Bagian Beranda lain tidak diubah.
- `FinanceSummaryCard` tidak lagi memaksa `flex: 1` sehingga dapat ditumpuk vertikal.
- `design.md` bagian 10.2 dan 10.6 diberi catatan implementasi native 24 Desember 2026.

## 3. Temuan dan Perubahan Shared Finance Core

Audit menemukan shared transaction commands belum memvalidasi nominal/saldo. Sesuai instruksi M4B, guard ditambahkan di shared core agar web dan native memakai aturan yang sama:

- `src/core/finance.ts`:
  - Tambah `assertWalletProjection(base, next, uid)`: menghitung saldo sebelum dan sesudah via `walletBalances`; menolak bila saldo Cash/Cashless menjadi negatif atau tidak lagi safe integer.
  - Pesan saldo kurang: `Saldo Cash tidak cukup (Rp...)` / `Saldo Cashless tidak cukup (Rp...)`.
  - Pesan overflow: `Saldo <wallet> melebihi batas angka yang didukung`.
- `src/core/commands/transactionCommands.ts`:
  - Validasi input bersama untuk create/update: jenis `income|expense`, nominal positive safe integer <= `MAX_AMOUNT_MINOR` (menolak 0, negatif, NaN, Infinity, pecahan, melebihi batas), `paymentType` cash/cashless, `categoryId` wajib, `occurredAt` valid.
  - Jika kategori ada: owner harus sama dan tipe harus sesuai (`Kategori tidak sesuai dengan jenis transaksi`). Saat edit transaksi lama yang tidak mengganti kategori/tipe, referensi kategori historis tetap boleh dipertahankan.
  - `createTransaction`, `updateTransaction`, `deleteTransaction` memanggil `assertWalletProjection` pada kandidat state; kegagalan menghasilkan `DomainRuleError` yang ditangkap `planCommit` menjadi `{ok:false, error}`. State committed tidak berubah.
  - `updateTransaction`/`deleteTransaction` mencari transaksi alive; tidak ditemukan -> state tidak berubah.
- `src/core/commands/walletCommands.ts`:
  - `saveOpeningBalance` memvalidasi nominal integer >= 0 <= `MAX_AMOUNT_MINOR` dan memproyeksikan saldo agar perubahan saldo awal tidak membuat saldo negatif.
- Penyesuaian setup test yang sebelumnya membuat pengeluaran tanpa saldo awal (tidak mengurangi assertion):
  - `tests/phase5b.test.ts`: menambah saldo awal pada test kategori dan test concurrency 1-2.
  - `mobile/tests/finance.test.ts`: menambah/menyesuaikan saldo awal pada setup test, mengubah satu transaksi uji menjadi pemasukan. Semua 69 web baseline tests dan 14 finance tests tetap lulus.
- Catatan PRD: PRD WAL-08 sebelumnya menyebut pembatasan saldo negatif mengikuti OQ-06. Instruksi M4B secara eksplisit mewajibkan pengeluaran tidak melanggar aturan saldo dan edit/hapus tidak boleh menghasilkan saldo invalid; guard di atas mengimplementasikan keputusan tersebut tanpa mengubah domain model.

## 4. Category Management

Route:
- `/categories` (`mobile/src/app/categories.tsx`): daftar kategori Pengeluaran dan Pemasukan aktif, section "Diarsipkan (N)", jumlah pemakaian per kategori, akses tambah.
- `/categoryForm` dan `/categoryForm?id=<id>` (`mobile/src/app/categoryForm.tsx` + `mobile/src/features/categories/CategoryForm.tsx`): tambah/edit/detail kategori, arsip/pulihkan, hapus dengan konfirmasi.

Shared commands:
- `createCategory`, `updateCategory`, `removeOrArchiveCategory` dari `@manxtask/core/commands/transactionCommands`.

Perilaku:
- Nama kategori wajib diisi; jenis Pengeluaran/Pemasukan; validasi di `categoryState.ts`.
- Kategori aktif dipakai di pilihan transaksi sesuai jenis; kategori arsip tidak tersedia untuk transaksi baru.
- `removeOrArchiveCategory`: kategori terpakai -> diarsipkan; kategori arsip -> dipulihkan; kategori tidak terpakai -> soft delete. UI menyediakan konfirmasi untuk hapus.
- Penghapusan/arsip kategori tidak menghapus transaksi.
- Nama kategori diubah langsung tercermin di riwayat/detail karena `categoryName(state, id)` dibaca dari state.
- Stable draft ID (`nativeIdGenerator`) + `upsertById`; retry tidak menduplikasi.
- Ownership melalui state `scopeState` + `findOwned`; command/CommitQueue menolak lintas akun.

## 5. Income & Expense Management

Route:
- `/new/transaction` dan `/new/transaction?id=<id>` (`mobile/src/app/new/transaction.tsx` + `mobile/src/features/finance/TransactionForm.tsx`).
- Form reusable tunggal untuk tambah/edit.

Field:
- Jenis transaksi (Pengeluaran/Pemasukan) via `ChoiceChip`.
- Nominal Rupiah (`CurrencyInput`, numeric keyboard, preview `formatRupiah`).
- Kategori (`SelectField` + `BottomSheet`, filter jenis; kategori arsip saat edit ditampilkan sebagai `(diarsipkan)`).
- Dompet Cash/Cashless via `ChoiceChip` dengan saldo saat ini (`walletBalances`).
- Tanggal via `PickerField` + `DateTimePickerAndroid` (tanggal masa depan ditolak).
- Catatan opsional.

Validasi:
- Memakai `validateTransactionDraft` (`features/finance/transactionState.ts`): nominal via shared `parseAmount`; jenis; kategori wajib/tersedia/tipe sesuai; dompet valid; tanggal wajib/valid/tidak masa depan; saldo dan aturan domain divalidasi melalui pemanggilan `createTransaction`/`updateTransaction` shared (bukan aturan kedua).
- `commit` mengembalikan error domain yang ditampilkan di `ErrorState` dan `StoreStatusBanner`.
- Simpan memakai `createTransaction`/`updateTransaction`, draft ID tetap, hanya navigasi + snackbar setelah `result.ok`/`saved`. Jika gagal: form tetap, isian utuh, tidak ada snackbar sukses.
- Dirty exit confirmation pada tombol back dan BackHandler Android.
- Akses "Kelola kategori" dari BottomSheet kategori; route `/categories` dibuka di atas form sehingga draft form tetap di stack.

## 6. Internal Wallet Transfer

Route:
- `/transfer` (`mobile/src/app/transfer.tsx` + `mobile/src/features/finance/TransferForm.tsx`).

Field:
- Dompet asal (Cash/Cashless) dengan saldo saat ini.
- Dompet tujuan (Cash/Cashless) dengan saldo saat ini.
- Nominal (`CurrencyInput`).
- Tanggal (`PickerField` + date picker).

Perilaku:
- Memakai shared `validateTransfer` dan `transferWallet`.
- Menolak dompet asal = tujuan (`Dompet asal dan tujuan harus berbeda`).
- Menolak nominal invalid/0/negatif/desimal/melebihi `MAX_AMOUNT_MINOR`.
- Menolak saldo asal tidak cukup dengan pesan `Saldo <Cash|Cashless> tidak cukup (Rp...)`.
- Pratinjau "Setelah transfer" menampilkan saldo Cash/Cashless hasil transfer dan total saldo tetap; hanya memakai `walletBalances` shared dan nilai validasi.
- Transfer tidak mengubah total saldo, tidak menambah pemasukan/pengeluaran bulanan, dan tidak mengubah pemakaian anggaran.
- Draft ID tetap (`nativeIdGenerator`) + `upsertById`; retry/double tap tidak menduplikasi.
- Catatan transfer tidak ditampilkan karena `TransferInput` shared command belum mendukung `note` (tipe `WalletTransfer` memiliki `note?`). Edit/hapus transfer belum didukung domain command dan tidak dibuat workaround; detail transfer tetap read-only.

## 7. Edit & Delete Transaction

Route:
- `/transactionDetail?id=<id>` (`mobile/src/app/transactionDetail.tsx`).

Perubahan:
- Transaksi kini memiliki tombol Edit transaksi (header dan bawah) yang membuka `/new/transaction?id=<id>`, serta Hapus transaksi dengan konfirmasi `Alert`.
- Hapus memakai shared `deleteTransaction` melalui `commit`; snackbar sukses hanya setelah `result.ok`. Jika guard saldo menolak (mis. menghapus pemasukan yang sudah terpakai), detail tetap tampil dan pesan error domain tampil; state tidak berubah.
- Transfer tetap read-only dengan catatan bahwa edit/hapus transfer belum didukung domain command.
- Edit memperhitungkan nilai transaksi lama karena `updateTransaction` mengganti baris lama; tidak ada debit/kredit manual di UI.
- Ringkasan perubahan saldo setelah edit/hapus dihitung ulang oleh shared selectors pada render berikutnya.

## 8. Integrasi Beranda dan Keuangan

- Beranda dan Keuangan memakai `NativeStoreProvider` yang sama (`scopeState(raw, uid)`).
- Tombol "Catat transaksi" pada dashboard/form action sheet mengarah ke `/new/transaction` yang sebenarnya.
- Tombol "Transfer antar-dompet" mengarah ke `/transfer`; tombol "Kelola kategori" mengarah ke `/categories`.
- Perubahan saldo awal, transaksi, transfer, kategori langsung tercermin di Beranda karena keduanya membaca state store yang sama.
- `AppTabBar` tombol tambah tengah: Tambah tugas, Tambah jadwal, Catat transaksi semuanya route nyata.
- Fixture M4A dan data contoh safety tetap utuh: `buildFinanceFixture` hanya mengisi bila owner belum punya data keuangan; `removeDemo` hanya menghapus `isDemo === true`.

## 9. Financial Test Fixtures: Expected vs Actual

Baseline fixture M4A (`buildFinanceFixture`, tanggal dalam bulan berjalan):
- Opening Cash Rp200.000, Cashless Rp300.000
- Income Cashless Rp500.000
- Expenses Cash Rp25.000, Cashless Rp50.000, Cashless Rp75.000
- Transfer internal Cash -> Cashless Rp50.000
- Budget Rp500.000
- Baseline expected/actual: Cash Rp125.000, Cashless Rp725.000, Total Rp850.000, Income Rp500.000, Expense Rp150.000, Budget 30%.

Urutan Scenario A-E pada fixture yang sama (test `fixture berurutan Scenario A-E sesuai expected result`, semua PASS):

| Scenario | Aksi | Expected | Actual |
| --- | --- | --- | --- |
| Baseline | - | Cash 125.000; Cashless 725.000; Total 850.000; Income 500.000; Expense 150.000; Budget 30% | Sama (PASS) |
| A | Income Rp100.000 ke Cash | Cash 225.000; Cashless 725.000; Total 950.000; Income 600.000; Expense 150.000; Budget 30% | Sama (PASS) |
| B | Expense Rp50.000 dari Cashless | Cash 225.000; Cashless 675.000; Total 900.000; Income 600.000; Expense 200.000; Budget 40% | Sama (PASS) |
| C | Transfer Rp75.000 Cashless -> Cash | Cash 300.000; Cashless 600.000; Total 900.000; Income 600.000; Expense 200.000; Budget 40% | Sama (PASS) |
| D | Edit expense B Rp50.000 -> Rp80.000 | Cash 300.000; Cashless 570.000; Total 870.000; Income 600.000; Expense 230.000; Budget 46% | Sama (PASS) |
| E | Delete expense D Rp80.000 | Cash 300.000; Cashless 650.000; Total 950.000; Income 600.000; Expense 150.000; Budget 30% | Sama (PASS) |

Skenario independen yang juga diuji (semua PASS):
- Expense melebihi saldo ditolak (`Saldo Cash tidak cukup (Rp50.000)`).
- Nominal 0, negatif, NaN, Infinity, pecahan, dan melebihi `MAX_AMOUNT_MINOR` ditolak.
- Aggregate overflow ditolak (`Saldo Cash melebihi batas angka yang didukung`).
- Transfer dua arah, transfer dompet sama ditolak, transfer melebihi saldo ditolak, total tetap, budget dan income/expense tetap 0.
- Edit nominal, edit dompet, edit tanggal lintas bulan.
- Hapus pengeluaran; hapus pemasukan belum dipakai; hapus/edit pemasukan yang membuat saldo negatif ditolak.
- Kategori CRUD, usage count, arsip/pulihkan/hapus, kategori beda jenis ditolak, referensi kategori arsip tetap terbaca dan dapat diedit tanpa ganti kategori.
- Ownership isolation dua akun untuk transaksi dan kategori.
- Double tap save tidak menggandakan data atau save call.
- Dua pengeluaran bersamaan pada saldo terbatas: hanya satu tersimpan.
- Dua transfer bersamaan pada saldo terbatas: hanya satu tersimpan.
- Failed save + draft recovery + retry + retry setelah sukses tidak menduplikasi.
- Saldo awal tidak dapat diturunkan sampai membuat saldo negatif.
- Home dan Finance memakai shared selector yang sama.

## 10. Mapping Mandatory Integrity Testing

| # | Item | Bukti | Status |
| --- | --- | --- | --- |
| 1 | Create income | Scenario A; `m4b.test.ts` | PASS (automated) |
| 2 | Create expense | Scenario B; `m4b.test.ts` | PASS (automated) |
| 3 | Expense melebihi saldo | `create expense melebihi saldo ditolak dengan pesan domain` | PASS (automated) |
| 4 | Transfer dua arah | `transfer dua arah: total tetap, budget dan income/expense tidak berubah` | PASS (automated) |
| 5 | Transfer ke dompet yang sama | `assert.throws ... /Dompet asal dan tujuan harus berbeda/` | PASS (automated) |
| 6 | Transfer melebihi saldo | `assert.throws ... /Saldo Cash tidak cukup/` | PASS (automated) |
| 7 | Transfer tidak mengubah total saldo | test transfer dua arah | PASS (automated) |
| 8 | Transfer tidak memengaruhi budget | test transfer dua arah (`budgetUsage.used === 0`) | PASS (automated) |
| 9 | Edit nominal transaksi | Scenario D; `edit nominal, dompet, dan tanggal...` | PASS (automated) |
| 10 | Edit dompet transaksi | `edit nominal, dompet, dan tanggal...` | PASS (automated) |
| 11 | Edit tanggal lintas bulan | `edit nominal, dompet, dan tanggal...` | PASS (automated) |
| 12 | Delete expense | Scenario E; `hapus pengeluaran...` | PASS (automated) |
| 13 | Delete income | `hapus pengeluaran dan hapus pemasukan yang belum dipakai berhasil` | PASS (automated) |
| 14 | Delete income yang menyebabkan saldo invalid | `hapus atau edit pemasukan yang sudah terpakai ditolak...` | PASS (automated) |
| 15 | Category CRUD sesuai domain | `kategori: create/edit/usage/archive/restore/delete dan validasi` | PASS (automated) |
| 16 | Archived category reference | `edit transaksi dengan kategori arsip tanpa mengganti kategori tetap berhasil` | PASS (automated) |
| 17 | Category type mismatch | `kategori beda jenis ditolak oleh shared command` | PASS (automated) |
| 18 | Ownership isolation dua akun | `ownership isolation dua akun untuk transaksi dan kategori` | PASS (automated) |
| 19 | Safe integer dan aggregate overflow | `nominal invalid dan aggregate overflow ditolak` | PASS (automated) |
| 20 | Invalid transaction route | `invalid transaction detail...` (finance.test.ts) + `TransactionForm`/detail ErrorState static | PASS (automated + static) |
| 21 | Double tap save | `double tap simpan dengan draft ID sama...` | PASS (automated) |
| 22 | Concurrent expenses saldo terbatas | `dua pengeluaran bersamaan...` | PASS (automated) |
| 23 | Concurrent transfer saldo terbatas | `dua transfer bersamaan...` | PASS (automated) |
| 24 | Failed save | `failed save, draft recovery, retry...` | PASS (automated) |
| 25 | Draft recovery | Form validation gagal tidak menghapus state input (static + automated validator); UI di HP pending | STATIC + WAITING HP |
| 26 | Retry setelah kegagalan | `failed save, draft recovery, retry...` | PASS (automated) |
| 27 | Retry setelah operasi berhasil | `failed save...` (commit ulang appended 0) + double tap test | PASS (automated) |
| 28 | Tidak ada debit/kredit ganda | Scenario D/E, edit/delete tests, double tap | PASS (automated) |
| 29 | Tidak ada false success snackbar | Static: semua form hanya `notify` setelah `result.ok`/`saved`; error path tidak notify. UI runtime pending HP | STATIC + WAITING HP |
| 30 | Home dan Finance consistency | `Home dan Finance konsisten memakai shared selector`; existing finance tests | PASS (automated) |
| 31 | Demo data safety | `finance.test.ts`: `data contoh tidak menimpa wallet setup...`, `removeDemo` preserves user data; seed demo never overwrites finance | PASS (automated) |
| 32 | Monthly aggregation consistency | Scenario A-E + `batas bulan dan tahun` | PASS (automated) |

## 11. Automated Verification Results (final)

Web (root):
```text
npm test
ℹ tests 69
ℹ pass 69
ℹ fail 0
info: Import graph: 124 file (50 src + 74 mobile/src), 0 siklus
info: import.meta.env di src/infrastructure/web/auth/index.ts
info: import.meta.env di src/screens/AuthScreen.tsx
info: Mobile: 74 file diperiksa; shared core via @manxtask/core dan @manxtask/application
PASS: batas arsitektur aman (124 file, 124 modul diperiksa).
WEB_TEST_EXIT:0
WEB_TSC_EXIT:0
WEB_BUILD_EXIT:0 (72 modules, index-DaDyc-_4.js 372.56 kB, index-4N038dIu.css 29.10 kB, built in 246ms)
WEB_AUDIT_EXIT:0 (found 0 vulnerabilities)
```

Auth Emulator: `15 tes, 15 lulus, 0 gagal`, exit 0.

Mobile:
```text
MOBILE_TSC_EXIT:0
npx expo-doctor: 20/20 checks passed. No issues detected! DOCTOR_EXIT:0
npx expo install --check: Dependencies are up to date. CHECK_EXIT:0
npx expo export --platform android:
_expo/static/js/android/entry-c55993fdb34f733d21da012a95f91b48.hbc (2.9MB)
EXPORT_EXIT:0
npm audit: 3 moderate severity vulnerabilities (exit 1)
```

Regression tests (total 79):
- `tasks.test.ts`: 16/16 PASS
- `reminders.test.ts`: 10/10 PASS
- `subjects.test.ts`: 9/9 PASS
- `schedule.test.ts`: 11/11 PASS
- `finance.test.ts`: 14/14 PASS
- `m4b.test.ts`: 19/19 PASS
- Node smoke harness: `SUMMARY 14/14 PASS, 0 FAIL`, exit 0

Metro development server final (sengaja dipertahankan):
- `cd D:\ManxTask\mobile && npx expo start --go --lan --clear`
- Session `proc_1f6fea4533a2`, wrapper PID 16652, node Metro PID 8376
- URL: `exp://192.168.18.21:8081`
- Dev bundle via LAN: HTTP 200, 6.402.875 bytes
- Log final: `Android Bundled 8816ms node_modules\expo-router\entry.js (1428 modules)` tanpa WARN/ERROR
- Status: `packager-status:running`

Catatan: Metro log sebelumnya menampilkan error sementara saat file sedang diganti (hot reload). Restart bersih dengan `--clear` pada state final tidak menunjukkan WARN/ERROR.

## 12. Physical Android QA M4B: USER-VERIFIED PASS (101/101)

Status final: **USER-VERIFIED PASS** oleh pengguna pada Redmi 10C, Android 13, Expo Go 58.0.7. Seluruh 101 skenario lulus, tidak ada bug atau catatan tambahan, dan screenshot belum diserahkan.

Checklist yang diverifikasi (Redmi 10C, Android 13, Expo Go 58.0.7), Metro `exp://192.168.18.21:8081`:

1. Reload ManxTask di Expo Go. Hapus data contoh/fixture lama lewat Profil -> Pengaturan -> Hapus data contoh.
2. Buka tab Keuangan dan cek empty state (saldo Rp0). Pastikan layout dashboard: Total saldo saat ini pada kartu sendiri, Cash/Cashless terpisah, Ringkasan bulanan terpisah dengan Pemasukan dan Pengeluaran pada baris masing-masing.
3. Uji layout Beranda: Saldo total tidak satu baris dengan Pemasukan bulan ini.
4. Buat kategori: dari Keuangan -> Kelola kategori -> Tambah kategori. Tambah kategori Pengeluaran "Makan" dan Pemasukan "Gaji". Coba nama kosong (validasi), edit nama, arsipkan, pulihkan, dan hapus kategori kosong dengan konfirmasi.
5. Muat fixture dari Profil -> Pengaturan -> Diagnostik pengembangan -> "Muat fixture keuangan M4A (dev)".
   - Expected dashboard: Cash Rp125.000, Cashless Rp725.000, Total Rp850.000, Pemasukan +Rp500.000, Pengeluaran -Rp150.000, Anggaran 30% (terpakai Rp150.000 dari Rp500.000, sisa Rp350.000).
   - Pastikan ada 4 transaksi dan 1 transfer pada riwayat.
6. Scenario A: Tambah pemasukan Rp100.000 ke Cash (dengan kategori Pemasukan aktif).
   - Expected: Cash Rp225.000; Cashless Rp725.000; Total Rp950.000; Pemasukan +Rp600.000; Pengeluaran -Rp150.000.
7. Scenario B: Tambah pengeluaran Rp50.000 dari Cashless.
   - Expected: Cash Rp225.000; Cashless Rp675.000; Total Rp900.000; Pemasukan +Rp600.000; Pengeluaran -Rp200.000; Anggaran 40%.
8. Scenario C: Transfer Rp75.000 dari Cashless ke Cash di menu Transfer antar-dompet.
   - Expected: Cash Rp300.000; Cashless Rp600.000; Total Rp900.000; Pemasukan +Rp600.000; Pengeluaran -Rp200.000; Anggaran 40%.
9. Scenario D: Edit pengeluaran Scenario B dari Rp50.000 menjadi Rp80.000.
   - Expected: Cash Rp300.000; Cashless Rp570.000; Total Rp870.000; Pemasukan +Rp600.000; Pengeluaran -Rp230.000; Anggaran 46%.
10. Scenario E: Hapus pengeluaran Scenario D (Rp80.000) dari detail transaksi dan konfirmasi.
    - Expected: Cash Rp300.000; Cashless Rp650.000; Total Rp950.000; Pemasukan +Rp600.000; Pengeluaran -Rp150.000; Anggaran 30%.
11. Validasi saldo: coba pengeluaran melebihi saldo dompet; harus ditolak dengan pesan saldo tidak cukup.
12. Transfer dua arah dan validasi: coba transfer ke dompet yang sama, transfer melebihi saldo; harus ditolak. Coba transfer valid dan pastikan total saldo tetap.
13. Edit/hapus pemasukan yang sudah terpakai sehingga saldo menjadi negatif; harus ditolak dengan pesan jelas dan data tidak berubah.
14. Batalkan hapus (Batal) tidak mengubah data.
15. Uji failed save: Pengaturan -> "Simulasikan gagal simpan berikutnya", lalu simpan transaksi/saldo awal; error banner tampil, draft utuh, tidak ada snackbar sukses; "Coba lagi" berhasil tanpa duplikasi.
16. Uji tombol tambah tengah: Tambah tugas, Tambah jadwal, Catat transaksi semuanya membuka form nyata. Tombol Catat transaksi juga membuka form yang sama.
17. Uji invalid route: Pengaturan -> "Buka detail transaksi tidak ditemukan" menampilkan ErrorState.
18. Uji light/dark/system theme, font scaling, keyboard nominal, Android back, safe area, dan smoke test 14/14.

## 13. Known Limitations / NOT TESTED

Tetap NOT TESTED dan tidak diklaim selesai:
- APK mandiri dan Gradle build.
- Firebase Authentication produksi.
- Google Sign-In.
- SQLite persistence (memory adapter development).
- Firestore Security Rules.
- Firestore synchronization.
- Android notifications.
- TalkBack.
- Lint.
- iOS.
- Screenshot M4A/M4B belum diserahkan.
- Budget management dan laporan/grafik lengkap (M4C).
- Edit/hapus transfer belum didukung domain command.
- Catatan transfer belum didukung `TransferInput`.

## 14. Delivery Gate M4B

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Revisi layout saldo selesai | PASS (implementasi + static) | `/money` hierarchy and Beranda vertical metrics; design.md updated |
| Category management berfungsi sesuai domain | PASS (automated + implementasi) | category tests in `m4b.test.ts`; `/categories`, `/categoryForm` |
| Pemasukan dan pengeluaran berfungsi | PASS (automated) | Scenario A/B; TransactionForm; Transaction commands |
| Transfer dua arah berfungsi | PASS (automated) | test transfer dua arah; `/transfer` |
| Edit dan hapus transaksi berfungsi sesuai domain | PASS (automated) | Scenario D/E; transactionDetail edit/delete |
| Seluruh financial invariants terjaga | PASS (automated) | Scenario A-E; wallet projection guard; 69 web tests |
| Tidak ada duplicate transaction | PASS (automated) | double tap test, stable draft ID, retry test |
| Tidak ada debit/kredit ganda | PASS (automated) | Scenario D/E, edit/delete tests |
| Ownership isolation terjaga | PASS (automated) | ownership test; scoped selectors |
| Concurrent commits aman | PASS (automated) | concurrent expense/transfer tests |
| Failed save recovery berhasil | PASS (automated) | failed save + retry test |
| Beranda dan Keuangan konsisten | PASS (automated) | Home/Finance consistency test |
| Seluruh baseline dan regression tests lulus | PASS | web 69/69; auth 15/15; mobile 79/79; smoke 14/14 |
| Mobile TypeScript dan Expo Doctor lulus | PASS | `tsc --noEmit` exit 0; expo-doctor 20/20 |
| Android export berhasil | PASS | `.hbc` 2.9 MB exit 0 |
| Physical Android QA dikonfirmasi pengguna | PASS | **USER-VERIFIED PASS 101/101** (Redmi 10C, Android 13, Expo Go 58.0.7; akumulasi Phase 6A 321/321; tidak ada bug/catatan tambahan; screenshot belum diserahkan) |
| Dokumentasi lengkap | PASS | report ini, checkpoint, plan, inventory, QA report, audit, PRD/design |
| Working tree bersih | PASS setelah commit final | `git status --short` kosong |

**Keputusan: GO.** Implementasi M4B, verifikasi otomatis, dan physical Android QA pengguna (101/101 PASS) telah dikonfirmasi; architectural review menyatakan M4B GO. Tag `phase-6a-complete` tidak dibuat karena M4C dan M5 belum selesai.
