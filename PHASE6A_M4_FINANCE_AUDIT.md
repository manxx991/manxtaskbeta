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

## 15. Pembaruan M4C (25 Desember 2026)

Status: implementasi selesai, seluruh verifikasi otomatis lulus, menunggu physical Android QA M4C dan architectural review. Laporan lengkap: `PHASE6A_M4C_REPORT.md`.

### 15.1 Aggregate overflow

Audit `assertWalletProjection` dan seluruh shared financial selectors menemukan:
- Guard lama hanya memeriksa saldo Cash dan Cashless masing-masing. Dua dompet dapat sama-sama safe integer tetapi total `cash + cashless` tidak safe (mis. `openingCash = openingCashless = 4_504_000_000_000_000`).
- `sumByType`, `expenseByCategory`, `budgetUsage` tidak memeriksa safe integer; agregat bulanan/kategori dapat melewati `Number.MAX_SAFE_INTEGER` walau saldo akhir aman.
- `migrateState` menerima state persisted yang setiap barisnya valid tetapi agregatnya overflow.
- `saveBudget` tidak memvalidasi owner, periode, atau nominal.
- `transferWallet` tidak memvalidasi tanggal dan tidak menjalankan proyeksi agregat.
- `budgetUsage.percent` dibatasi 100 sehingga persentase overbudget tidak pernah tampil.

Perbaikan:
- `src/core/money.ts`: tambah `validateAmountMinor(value)` dan konstanta pesan nominal shared.
- `src/core/id.ts` + `src/core/format.ts`: tambah `isValidMonthKey(value)`.
- `src/core/finance.ts`:
  - `financialAggregateError(state, uid)` memeriksa nominal transaksi, total pemasukan/pengeluaran bulanan, dan total pengeluaran per kategori; `assertFinancialAggregates` melempar `DomainRuleError`.
  - `assertWalletProjection` memeriksa per-dompet, total gabungan (`TOTAL_BALANCE_OVERFLOW_ERROR = 'Total saldo melebihi batas angka yang didukung'`), lalu agregat transaksi.
  - `budgetProgress(usage)` menambah `percentActual` (tanpa batas 100, dua desimal), `percentBar` (0-100), `overAmount`; `BudgetUsage.percent` lama dipertahankan.
- `src/core/commands/budgetCommands.ts`: `saveBudget` memvalidasi owner, `isValidMonthKey`, dan `validateAmountMinor`.
- `src/core/commands/transactionCommands.ts`: memakai `validateAmountMinor`.
- `src/core/commands/walletCommands.ts`: `transferWallet` memvalidasi tanggal dan memanggil `assertWalletProjection`.
- `src/core/migrate.ts`: validasi load menolak state corrupt bila saldo/agregat tidak safe, tanpa menimpa data mentah.

Test regresi: `mobile/tests/integrity.test.ts` (10 tes), termasuk reproduksi total, monthly income, monthly expense, category, migration, dan validasi `saveBudget`.

### 15.2 Historical balance policy

Shared core hanya memiliki saldo saat ini (`walletBalances`/`balanceOf`). `assertWalletProjection` memvalidasi proyeksi saldo akhir, bukan urutan kronologis per tanggal. Transaksi mundur diterima selama saldo akhir non-negatif. Kebijakan tidak diubah pada M4C; dicatat sebagai decision register D-1 dan laporan native tidak menampilkan saldo historis akhir bulan.

### 15.3 Transfer limitations

- Tidak ada command edit/hapus transfer.
- `TransferInput` tidak memiliki `note`; `WalletTransfer.note?` belum dipakai command.
- Tidak ada workaround transaksi pemasukan/pengeluaran.

### 15.4 Ownership

- Semua layar memakai state hasil `scopeState(raw, uid)`.
- Filter `uid` opsional ditambahkan pada `transactionsOfMonth`, `budgetFor`, `budgetUsage`, `expenseByCategory`, `categoryName`.
- Selector baru `monthlySummary`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`, `monthlyReportData` selalu memfilter `ownerUid`.
- Test dua akun: `integrity.test.ts` dan `m4c.test.ts`.

### 15.5 Budget lifecycle dan shared analytics

- Budget: `saveBudget` membuat bila belum ada atau memperbarui baris yang sama berdasarkan `ownerUid` + `periodYearMonth`; tidak ada delete/deactivate, category budget, rollover, atau recurring.
- Selector baru:
  - `monthlySummary(state, yearMonth, uid?)` -> `{ periodYearMonth, income, expense, net, transactionCount }`.
  - `budgetProgress(usage)` -> `{ limit, used, remaining, over, overAmount, percentActual, percentBar }`.
  - `expenseCategoryBreakdown(state, yearMonth, uid?)` -> `{ categoryId, name, archived, total, percent }[]`.
  - `weeklyTrendOfMonth(state, yearMonth, uid?)` -> bucket tanggal 1-7/8-14/15-21/22-28/29-akhir bulan.
  - `monthlyReportData(state, yearMonth, uid?)` -> gabungan lengkap untuk layar laporan.
- Formulir budget (`mobile/src/features/finance/budgetState.ts`): `validateBudgetDraft` memakai shared `parseAmount` + `isValidMonthKey`; `budgetStatus` menghasilkan label/status faktual (tanpa ambang 80% karena PRD tidak mendefinisikannya).
- Form/route native: `/budget`, `/budgetForm`, `/report`; komponen `BudgetProgressCard`, `MonthlyReportSummary`, `FinancialTrendChart`, `CategoryBreakdownChart`, `CategoryBreakdownRow`.

### 15.6 Chart dependency decision

Keputusan awal M4C: tidak menambah dependency; grafik memakai React Native `View` + `StyleSheet` + token tema.

**Diperbarui pada M4C.1 (25 Desember 2026):** physical Android QA M4C menilai grafik tampak seperti batang horizontal/progress bar. Refinement:
- `FinancialTrendChart` tetap React Native `View` + `StyleSheet`, ditingkatkan menjadi grouped vertical bar chart lengkap (sumbu X minggu, sumbu Y Rupiah, grid lines, dua bar berdampingan, legend, daftar nilai eksak, accessible summary, empty state).
- `CategoryBreakdownChart` memakai `react-native-svg@15.16.0` (versi bundled Expo SDK 58) untuk donut chart dengan total di tengah dan legenda nama/nominal/persentase. `CategoryBreakdownRow` tidak lagi memakai `ProgressBar`.
- `BudgetProgressCard`/progress bar khusus anggaran dipertahankan tanpa perubahan.
- Bundle Android `.hbc`: 2.920.473 -> 3.117.447 bytes (+196.974 bytes / +6,7%).
- Mobile `npm audit`: 3 moderate -> 7 vulnerabilities (5 moderate, 2 high) transitive via `react-native-svg -> css-select -> css-what/domutils`; tidak ada fix non-breaking upstream, `npm audit fix --force` tidak dijalankan. Evaluasi risiko: SVG statis dari kode sendiri, tidak ada input SVG/CSS pengguna, tidak ada WebView. Detail dan alternatif ada di `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 5.
- Deterministic chart QA fixture: `buildChartFixture` (batch `m4c-chart-fixture-v1`, bulan kalender sebelumnya). Expected: income Rp500.000, expense Rp100.000, net Rp400.000, budget Rp200.000 terpakai 50%, kategori Makanan 50% / Transportasi 30% / Pendidikan 20%.

### 15.7 Decision register tambahan

| ID | Topik | Status |
| --- | --- | --- |
| D-1 | Historical balance policy | Belum diputuskan; jangan ubah kebijakan tanpa persetujuan. |
| D-2 | Transfer edit/hapus & catatan transfer | Tidak didukung domain; tidak dibuat workaround. |
| D-3 | Ambang dekat batas 80% | Tidak diterapkan; PRD hanya mendefinisikan terlampaui. |
| D-4 | Hapus/nonaktifkan anggaran | Tidak didukung `saveBudget`; tidak dibuat UI palsu. |
| D-5 | Anggaran per kategori/rollover/recurring | Menunggu OQ-08; tidak dibuat. |
| D-6 | Granularitas grafik tren | Mingguan dalam bulan terpilih. |
| D-7 | Nilai anggaran nol | Ditolak saat simpan; data lama berlimit 0 tetap aman (persentase 0). |

### 15.8 Verifikasi M4C

- Web: `npm test` 69/69 PASS, boundary PASS 135 file (50 src + 85 mobile/src), 0 siklus; `tsc -b` exit 0; build exit 0; `npm audit` 0 vulnerabilities.
- Auth Emulator: 15/15 PASS.
- Mobile: `tsc --noEmit` exit 0; Expo Doctor 20/20; `expo install --check` up to date; Android export exit 0 (`entry-247e21819a79e611f8c9185ba3df93ab.hbc`, 2.9MB); `npm audit` 3 moderate transitive `minimatch` (dipertahankan).
- Mobile tests: 113/113 PASS (tasks 16, reminders 10, subjects 9, schedule 11, finance 14, m4b 19, integrity 10, m4c 24).
- Node smoke harness: 14/14 PASS.
- Metro dipertahankan: session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.467.673 bytes), 1440 modules, tanpa WARN/ERROR.
- Scenario A-F expected vs actual: lihat `PHASE6A_M4C_REPORT.md` bagian 11.
- Physical Android QA M4C: **WAITING USER VERIFICATION**.
