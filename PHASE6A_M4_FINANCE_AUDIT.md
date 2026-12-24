# PHASE6A_M4_FINANCE_AUDIT.md

Tanggal: 24 Desember 2026
Tahap: Phase 6A M4A - Native Finance Dashboard & Wallet
Baseline kode: commit `cb1afde` (setelah M3B GO)
Sumber audit: `src/core/{types,money,finance,migrate,demo,commit,format}.ts`, `src/core/commands/{transactionCommands,walletCommands,budgetCommands}.ts`, `src/application/{ports,commitQueue}.ts`, `src/screens/MoneyScreens.tsx`, `mobile/src/**`, `tests/{core,phase4,phase5b}.test.ts`.

## 1. Representasi uang dan model domain

- Semua nominal adalah **integer Rupiah utuh** pada field `*Minor`:
  - `MoneyTransaction.amountMinor`
  - `WalletTransfer.amountMinor`
  - `Budget.limitMinor`
  - `WalletSetup.openingCash`, `WalletSetup.openingCashless`
- `MoneyTransaction.currencyCode` dan `Budget.currencyCode` bertipe `'IDR'`. Aplikasi tidak menyimpan string Rupiah berformat.
- `parseAmount(raw, { allowZero? })` di `src/core/money.ts`:
  - Menolak kosong (`Nominal perlu diisi`).
  - Hanya menerima digit bulat `^\d+$`; minus/desimal/pemisah ditolak (`Nominal harus angka bulat tanpa tanda atau pemisah`).
  - Menolak `!Number.isSafeInteger` (`Nominal di luar batas angka yang didukung`).
  - Menolak di atas `MAX_AMOUNT_MINOR = 1_000_000_000_000` (`Nominal melebihi batas 1.000.000.000.000`).
  - Menolak nol kecuali `allowZero: true`.
- Format presentasi:
  - `formatRupiah(amountMinor)` di `src/core/format.ts` memakai `Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })`, hasil `Rp1.234.567`, negatif `-Rp25.000`.
  - `formatSigned(amountMinor, type)` menghasilkan `+Rp500.000` untuk income dan `-Rp150.000` untuk expense.
  - `formatIdr(value)` di `src/core/money.ts` juga memakai `toLocaleString('id-ID')` untuk pesan validasi transfer.

## 2. Shared finance functions

File `src/core/finance.ts`:

| Fungsi | Perilaku |
| --- | --- |
| `alive(items)` | Menyaring baris dengan `deletedAt` kosong |
| `transactionsOfMonth(state, yearMonth)` | `alive(state.transactions)` yang bulan lokal `occurredAt`-nya sama dengan `YYYY-MM`. **Tidak memfilter `ownerUid` sendiri**; pemanggil harus memakai state hasil `scopeState` atau filter owner |
| `sumByType(txs, type)` | Menjumlahkan `amountMinor` berdasarkan `income`/`expense`; transfer tidak ada di array ini |
| `walletBalances(state, uid = state.currentUserId)` | Saldo awal `walletSetupsByOwner[uid]` + transaksi valid milik uid + transfer masuk milik uid - transfer keluar milik uid; baris akun lain di-skip |
| `balanceOf(state, uid)` | `walletBalances().cash + walletBalances().cashless` |
| `walletLabel` | `{ cash: 'Cash', cashless: 'Cashless' }` |
| `budgetFor(state, yearMonth)` | Anggaran alive pertama untuk periode |
| `budgetUsage(state, yearMonth)` | `{ limit, used, remaining, over, percent }`; `used` hanya pengeluaran periode; `percent` maksimum 100; nol bila limit 0; `null` bila belum ada anggaran |
| `expenseByCategory(state, yearMonth)` | Total pengeluaran per `categoryId`, urut terbesar ke terkecil |
| `categoryName(state, categoryId)` | Nama kategori alive (termasuk yang diarsipkan); fallback `Tanpa kategori` |
| `activeCategories(state)` | Kategori alive yang `archivedAt`-nya kosong |

File `src/core/money.ts`:

| Fungsi | Perilaku |
| --- | --- |
| `parseAmount(raw, opts)` | Validasi nominal seperti bagian 1 |
| `validateTransfer(wallets, from, to, rawAmount)` | Menolak dompet sama, nominal invalid, dan nominal > saldo dompet asal; pesan menyebut dompet dan saldo |
| `formatIdr(value)` | Format Rupiah untuk pesan |

File `src/core/format.ts`: `formatRupiah`, `formatSigned`, `monthKey`, `monthLabel`, `monthShortLabel`, `formatDateShort`, `formatTime`, `localDateKey`, dan `weekdayName` (ditambahkan pada M3B).

## 3. Shared commands

### 3.1 Transaksi dan kategori (`src/core/commands/transactionCommands.ts`)

| Command | Perilaku |
| --- | --- |
| `createTransaction(state, ownerUid, draftId, input, nowIso)` | Membuat transaksi dengan `id = draftId`; bila baris `draftId` sudah ada, `upsertById` memperbarui baris yang sama (retry-safe). `currencyCode: 'IDR'`, `note` di-trim atau `undefined` |
| `updateTransaction(state, transactionId, input, nowIso)` | Mengubah field transaksi; `updatedAt` diperbarui |
| `deleteTransaction(state, transactionId, nowIso)` | Soft delete (`deletedAt`), bukan menghapus baris |
| `createCategory(...)`, `updateCategory(...)` | CRUD kategori dengan `draftId`/`id` |
| `removeOrArchiveCategory(state, categoryId, nowIso)` | Jika masih dirujuk transaksi alive milik owner yang sama: arsipkan; jika sudah arsip: pulihkan; jika tidak dipakai: soft delete |

### 3.2 Dompet (`src/core/commands/walletCommands.ts`)

| Command | Perilaku |
| --- | --- |
| `saveOpeningBalance(state, ownerUid, { openingCash, openingCashless, startDate? })` | Memanggil `withWalletSetup`; mempertahankan `isDemo`/`demoBatchId` bila setup lama adalah data contoh. Satu setup per owner di `walletSetupsByOwner[ownerUid]` |
| `transferWallet(state, ownerUid, draftId, { fromWallet, toWallet, amountMinor, occurredAt }, nowIso)` | Menghitung `walletBalances(state, ownerUid)` terbaru, memvalidasi via `validateTransfer`, melempar `DomainRuleError` bila gagal, lalu `upsertById` transfer dengan `id = draftId` |

`TransferInput` pada shared command hanya memiliki `fromWallet`, `toWallet`, `amountMinor`, `occurredAt`. Field `note` ada pada tipe `WalletTransfer` tetapi belum didukung command transfer; form transfer M4B tidak akan menambah field yang tidak didukung tanpa review.

### 3.3 Anggaran (`src/core/commands/budgetCommands.ts`)

| Command | Perilaku |
| --- | --- |
| `saveBudget(state, ownerUid, draftId, { periodYearMonth, limitMinor }, nowIso)` | Satu anggaran per owner per bulan; bila sudah ada, update `limitMinor`; jika belum, buat baru dengan `currencyCode: 'IDR'` |

## 4. Wallet setup dan opening balance

- Struktur: `walletSetupsByOwner: Record<string, WalletSetup>` di `AppState`.
- `WalletSetup`: `openingCash`, `openingCashless`, `startDate?`, `isDemo?`, `demoBatchId?`.
- `walletSetupFor(state, uid)` di `src/core/migrate.ts` mengembalikan setup owner atau `emptyWalletSetup = { openingCash: 0, openingCashless: 0 }`.
- `withWalletSetup` (`src/core/demo.ts`) mempertahankan `isDemo`/`demoBatchId` lama saat setup disimpan ulang.
- Opening balance diperlakukan sebagai bagian saldo dompet, bukan transaksi pemasukan; `sumByType(transactionsOfMonth, 'income')` tidak memasukkannya.
- Tidak ada batas domain yang melarang perubahan opening balance saat transaksi sudah ada. UI M4A hanya memakai `saveOpeningBalance` (tidak mengubah saldo langsung dari komponen).

## 5. Ownership dan scope

- `scopeState(full, uid)` (`src/core/access.ts`) memproyeksikan `users`, `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`, `walletSetupsByOwner`, dan `syncQueue` ke `ownerUid` aktif.
- `guardOwnership(base, next, uid)` (`src/core/commit.ts`) menolak membuat/mengubah/menghapus entitas akun lain, mengubah `ownerUid`, mengubah profil akun lain, dan mengubah/menghapus `walletSetupsByOwner` akun lain.
- `findOwned(items, id, uid)` dipakai untuk lookup detail dan memastikan `ownerUid === uid` serta belum dihapus.
- `walletBalances` memfilter transaksi/transfer berdasarkan `ownerUid`.
- Risiko implementasi: `transactionsOfMonth` tidak memfilter owner sendiri. UI native selalu mengambil `state` dari `useNativeStore()` yang sudah `scopeState(raw, uid)`, dan `buildHistoryItems(state, uid)` memfilter ulang `ownerUid`.

## 6. Demo data, migrasi, dan CommitQueue

- `seedDemo(full, uid, now)` (`src/core/demo.ts`) hanya menerima akun tanpa data, tanpa demo, dan tanpa saldo awal; membuat 13 entitas bisnis + `WalletSetup` (total 14 operasi pending), semua `isDemo: true`, `demoBatchId: 'demo-v1'`.
- `removeDemo(full, uid)` hanya menghapus baris `isDemo === true` milik uid dan setup contoh; data pribadi tidak tersentuh.
- Demo data tidak mengisi `reminderLeadMinutes` (undefined = Nonaktif).
- `migrateState` menyalin array `transactions`, `transfers`, `budgets`, `categories`, `walletSetupsByOwner` apa adanya setelah validasi baris (id, ownerUid, nominal, tipe, dll.); tidak melakukan migrasi mata uang atau pembulatan diam-diam.
- `CommitQueue` (`src/application/commitQueue.ts`):
  - Satu penulisan pada satu waktu (`chain`).
  - Menangkap `uid` dan `generation` sesi; bila sesi berubah sebelum giliran, commit ditolak.
  - Menghitung kandidat dari `raw` terbaru.
  - `save` false atau reject = gagal; state committed tidak berubah.
  - `pendingRetry` menyimpan intent untuk `retrySave()`; tidak menduplikasi data bila draft ID sama.

## 7. Screen inventory keuangan

Mengacu `NATIVE_UI_INVENTORY.md`:

| Screen ID | Layar | Route | Scope |
| --- | --- | --- | --- |
| S-11 | Keuangan (dashboard) | `/money` | M4A |
| S-13 | Saldo awal dompet | `/opening` | M4A |
| S-14 | Riwayat transaksi | `/transactions` | M4A |
| S-16 | Detail transaksi (read-only) | `/transactionDetail?id=` | M4A |
| S-12 | Transfer antar-dompet | `/transfer` | M4B |
| S-15 | Catat/edit transaksi | `/new/transaction` (+ `?id=`) | M4B |
| S-17 | Kelola kategori | `/categories` | M4B |
| S-18 | Tambah/edit kategori | `/categoryForm` | M4B |
| S-19 | Anggaran | `/budget` | M4C |
| S-20 | Form anggaran | `/budgetForm` | M4C |
| S-21 | Laporan bulanan | `/report` | M4C |

## 8. Data flow M4A

```text
StorageRepository (memory development)
  -> NativeStoreProvider (scopeState raw, uid)
       -> state (owner-scoped)
          |-- MoneyScreen /money
          |     |-- walletBalances(state, uid) -> Cash/Cashless
          |     |-- balanceOf(state, uid) -> Total saldo saat ini
          |     |-- transactionsOfMonth(state, period) + sumByType -> income/expense periode
          |     |-- budgetUsage(state, period) -> read-only budget summary
          |     `-- buildHistoryItems(state, uid).slice(0,3) -> recent
          |-- TransactionsScreen /transactions
          |     `-- buildHistoryItems -> filterHistoryItems(filter, period) -> groupHistoryByDate -> SectionList
          |-- TransactionDetailScreen /transactionDetail?id=
          |     `-- findFinanceDetail(state, id, uid) -> findOwned transactions/transfers
          |-- OpeningBalanceScreen /opening
          |     `-- validateOpeningBalanceDraft(parseAmount)
          |           -> update(saveOpeningBalance) -> CommitQueue -> planCommit (guardOwnership + diffOperations walletSetup) -> repository.save -> publishRaw
          |-- Development fixture (Settings)
                `-- buildFinanceFixture (hanya bila owner belum punya data keuangan)
                       -> commit -> semua entri isDemo + demoBatchId 'm4a-fixture-v1'
```

## 9. Invariants yang wajib dipertahankan

1. Nominal disimpan integer Rupiah; formatting hanya presentasi.
2. `walletBalances.cash + walletBalances.cashless === balanceOf`.
3. Opening balance bukan pemasukan bulanan dan tidak ikut `sumByType(transactionsOfMonth, 'income')`.
4. Transfer internal hanya memindahkan saldo antar dompet dan tidak mengubah `balanceOf`.
5. Transfer tidak masuk `transactionsOfMonth`, `sumByType`, `budgetUsage`, atau laporan sebagai pengeluaran/pemasukan.
6. `budgetUsage.used` hanya pengeluaran periode; `percent` dibatasi 100; `over` = used > limit.
7. Semua perubahan melalui `planCommit`/`applyCommit`/`CommitQueue`; state committed hanya berubah setelah `save` sukses.
8. Semua data dibaca dari state yang sudah `scopeState`; detail memakai `findOwned`; command ditolak `guardOwnership` untuk akun lain.
9. `createTransaction`/`transferWallet` dengan draft ID sama tidak membuat baris duplikat (`upsertById`).
10. Snackbar sukses hanya setelah hasil commit `saved`; kegagalan tetap mempertahankan form dan menampilkan error + retry.
11. Data contoh/fixture tidak menimpa wallet setup pengguna dan penghapusan data contoh hanya menghapus `isDemo === true`.

## 10. Existing test coverage (Phase 4/5B)

- `tests/core.test.ts`: saldo dari transaksi valid, anggaran terlampaui, transfer dua arah, migrasi v1, scopeState, commit.
- `tests/phase4.test.ts`: isolasi A/B, saldo/anggaran/laporan per akun, operasi pending untuk 7 koleksi + walletSetup, pemasukan/pengeluaran/saldo awal/transfer, transfer tidak dihitung pemasukan/pengeluaran/anggaran, validasi transfer, edit/hapus transaksi, kegagalan penulisan, data contoh, saldo awal data contoh, arsip kategori.
- `tests/phase5b.test.ts`: command transaksi/kategori/wallet/budget, concurrency 1-13, retry, session guard, blocked corrupt.

M4A menambahkan `mobile/tests/finance.test.ts` (14 tes) untuk fixture M4A, selector presentasi, history/filter/grouping, validasi opening balance, ownership, retry, dan shared state; detail hasil ada di `PHASE6A_M4A_REPORT.md`.

## 11. Known limitations audit

- Penyimpanan native masih memory adapter development; data hilang saat aplikasi ditutup sampai SQLite/AsyncStorage diimplementasikan.
- Sinkronisasi Firestore, Firebase Authentication produksi, dan notifikasi Android belum ada.
- Tidak ada historical balance per bulan di shared core: `balanceOf` selalu saldo saat ini. Dashboard M4A akan membedakan "saldo saat ini" dari ringkasan periode.
- `transactionsOfMonth` tidak memfilter owner secara internal.
- `transferWallet` hanya memperoleh empat field input dan tidak menyimpan `note` (meskipun tipe `WalletTransfer` memiliki `note?`).
- `budgetUsage.percent` dibulatkan dan dibatasi 100; kelebihan nominal ditampilkan terpisah dari `used - limit`.
- Build APK/Gradle dan emulator tidak tersedia di mesin ini; verifikasi runtime lewat HP fisik + Expo Go SDK 58.

## 12. Risiko implementasi dan mitigasi

| Risiko | Mitigasi M4A |
| --- | --- |
| UI menghitung saldo sendiri dan menyimpang dari core | Semua angka dari `walletBalances`, `balanceOf`, `transactionsOfMonth`, `sumByType`, `budgetUsage`, `expenseByCategory` |
| Membaca `rawState` dan membocorkan data akun lain | Semua layar hanya memakai `state` dari `useNativeStore()` (scoped) + `findOwned`; test ownership |
| Saldo total dianggap saldo historis periode | Label dashboard "Saldo saat ini = Cash + Cashless. Bukan saldo historis periode yang dipilih." |
| Transfer dianggap pengeluaran | `buildHistoryItems` memisahkan `kind: 'transfer'`, `TransactionTypeTag` label Transfer, test filter/sum |
| Form opening balance memakai angka formatter sebagai nilai | Input mentah `string` -> `parseAmount` -> integer; `CurrencyInput` dengan numeric keyboard |
| Retry membuat setup/transaksi ganda | `saveOpeningBalance` idempoten per owner; draft ID + `upsertById` untuk transaksi |
| Fixture mengubah data pengguna | `buildFinanceFixture` menolak bila owner punya data keuangan; semua isDemo; test penolakan kedua |
| Period filtering salah di batas bulan/tahun | `monthKey`/`transactionsOfMonth` memakai tanggal lokal; test Des 31/Jan 1 dan `shiftMonth` |
| Update UI tidak konsisten Beranda/Keuangan | Keduanya membaca `NativeStoreProvider` yang sama; test selector shared |

## 13. Rencana milestone

### M4A (sesi ini, dikerjakan)
- Dashboard `/money`: total saldo, Cash, Cashless, periode bulan, pemasukan/pengeluaran periode, ringkasan anggaran read-only, saldo awal, transaksi terbaru, akses riwayat dan detail.
- Wallet setup/opening balance `/opening` dengan validasi shared, preview total, tanggal mulai, retry dan dirty guard.
- Riwayat `/transactions`: semua transaksi + transfer internal, filter jenis, filter periode, grouping tanggal, label Contoh, empty/no-match.
- Detail read-only `/transactionDetail?id=`: transaksi dan transfer, kategori archived, catatan, invalid/cross-owner.
- Development fixture M4A (label Contoh) dalam Diagnostik Pengaturan.
- Test regresi finance native 26 skenario (dipetakan di laporan M4A).

### M4B (menunggu persetujuan)
- Form create/edit pemasukan/pengeluaran (`TransactionForm`), validasi nominal, kategori aktif, dompet Cash/Cashless, tanggal, catatan, stable draft ID, retry.
- Transfer antar-dompet dengan pratinjau saldo, validasi shared `validateTransfer`.
- Edit/hapus transaksi, kategori management (tambah/edit/arsip/pulihkan/hapus aman).
- Financial integrity testing tambahan.

### M4C (menunggu persetujuan)
- Budget management, progress, overbudget warning.
- Laporan bulanan, breakdown kategori, grafik pengeluaran (chart library hanya jika disetujui).

## 14. Pembaruan M4B (24 Desember 2026)

- Guard invariant ditambahkan ke shared core:
  - `assertWalletProjection` di `src/core/finance.ts` menolak proyeksi saldo Cash/Cashless negatif atau tidak safe integer.
  - `createTransaction`, `updateTransaction`, `deleteTransaction` memvalidasi input dan saldo kandidat; `saveOpeningBalance` memvalidasi nominal dan proyeksi saldo.
  - Ini menutup celah audit di mana command transaksi sebelumnya menerima nominal invalid/saldo negatif. Keputusan ini mengikuti instruksi M4B (pengeluaran tidak boleh melanggar saldo; edit/hapus tidak boleh memanfaatkan saldo invalid) meskipun PRD WAL-08 merujuk OQ-06.
- Category lifecycle native memakai `createCategory`, `updateCategory`, `removeOrArchiveCategory`; kategori terpakai diarsipkan, arsip dipulihkan, tidak terpakai dihapus, dan referensi transaksi lama tetap aman.
- Transaction form native memakai `createTransaction`/`updateTransaction`; transfer native memakai `validateTransfer` + `transferWallet`; detail transaksi native memakai `findOwned` + `deleteTransaction`.
- Edit/hapus transfer tidak dibuat karena tidak ada command domain; `TransferInput` belum mendukung `note`.
- Dashboard `/money` menempatkan Total saldo saat ini pada kartu penuh terpisah dari ringkasan bulanan; Beranda menempatkan Saldo total, Pemasukan bulan ini, dan Pengeluaran bulan ini pada baris terpisah.
- Regression M4B: `mobile/tests/m4b.test.ts` 19 tes, total mobile 79 tes lulus; web baseline tetap 69/69. Scenario A-E fixture menghasilkan nilai expected yang sama.
