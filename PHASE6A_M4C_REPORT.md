# PHASE6A_M4C_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 25 Desember 2026
Tahap: Phase 6A M4C - Native Budget & Financial Analytics
Baseline: commit `1ed1698` (`docs: approve phase 6A M4B physical Android verification`)
Branch kerja: `phase-6a/native-ui-navigation`

Commit implementasi M4C:
- `1ed1698` `docs: approve phase 6A M4B physical Android verification`
- `7398884` `feat(core): add shared financial analytics selectors and aggregate guards`
- `2ddbe4d` `test(mobile): add financial integrity follow-up coverage`
- `7807dbd` `feat(core): expose archived category flag and net cash flow formatting`
- `2e295fa` `feat(mobile): implement native budget management and monthly report`
- `6cc6866` `test(mobile): add budget and monthly report regression coverage`
- Dokumentasi ini: commit setelah `6cc6866`.

Delivery Gate M4C: **WAITING USER VERIFICATION** (implementasi dan seluruh verifikasi otomatis lulus; physical Android QA M4C dan architectural review belum dikonfirmasi). Tag `phase-6a-complete` tidak dibuat karena M5 belum selesai.

## Pembaruan M4C.1 - Financial Chart Visualization Refinement (25 Desember 2026)

Physical Android QA M4C pertama: **83/96 PASS**, **13 skenario belum dikonfirmasi** (pending verification, bukan failed tests), native regression 113/113, web 69/69, Auth Emulator 15/15, smoke 14/14, Expo Doctor 20/20 (Redmi 10C, Android 13, Expo Go 58.0.7). User feedback: "Hanya muncul grafik garis atau batang ke samping kanan, seperti progres bar."

M4C.1 memperbaiki visualisasi:
- `FinancialTrendChart` menjadi grouped vertical bar chart lengkap: sumbu X minggu, sumbu Y Rupiah dengan skala rapi, grid lines ringan, dua bar berdampingan per minggu (pemasukan/pengeluaran), legend, label minggu, daftar nominal eksak, accessible summary, empty state.
- `CategoryBreakdownChart` menjadi donut chart `react-native-svg@15.16.0` (versi bundled Expo SDK 58, dipasang dengan `npx expo install react-native-svg`) dengan total di tengah, legenda nama/nominal/persentase, archived/missing category tetap tertangani.
- `BudgetProgressCard` dan progress bar anggaran tidak diubah.
- Fixture deterministic baru: Pengaturan -> Diagnostik pengembangan -> "Muat fixture grafik M4C (dev)" (bulan kalender sebelumnya).
- Detail lengkap, dependency decision, audit npm, dan panduan 13 item pending: `PHASE6A_M4C_REFINEMENT_REPORT.md`.

Status setelah M4C.1: implementasi + seluruh verifikasi otomatis lulus; **WAITING USER VERIFICATION** untuk 13 item physical QA yang belum dikonfirmasi dan targeted visual regression QA. M4C belum GO; M5 belum dimulai.

### Pembaruan M4C.2 - Physical Android Chart Rendering Bug Fix (25 Desember 2026)

- Hasil physical Android QA M4C.1: **83/96 PASS**, **13 skenario belum dikonfirmasi** (pending verification, bukan failed tests), native regression 113/113, web 69/69, Auth 15/15, smoke 14/14, Expo Doctor 20/20 (Redmi 10C, Android 13, Expo Go 58.0.7).
- User feedback: "Bar chart dan donut chart belum tampil." Status M4C: **NO-GO FOR FINAL APPROVAL**.
- ADB tidak tersedia (`adb: command not found`, tidak ada Android SDK), sehingga tidak ada screenshot/UI hierarchy/logcat perangkat.
- Investigasi: wiring `ReportScreen -> monthlyReportData -> FinancialTrendChart/CategoryBreakdownChart` benar; bundle Metro memuat komponen terbaru dan `react-native-svg`; tidak ditemukan NaN/Infinity/zero-size pada source. Metro M4C.1 berjalan sejak 10:04:09 sebelum commit M4C.1 (10:56:54) dan sebelum `react-native-svg` dipasang, tanpa restart `--clear`. Fixture grafik mengisi bulan kalender sebelumnya sedangkan laporan default bulan berjalan.
- Perbaikan: clean restart Metro `--clear`, hardening grid lines numeric dp dan `flexShrink`/`alignSelf`/testID/`onLayout` diagnostics pada chart, track donut `progressTrack` + dasharray string + dashoffset kondisional, pesan fixture menyebut periode aktual, hint dev laporan kosong, route dev `/chartProbe` (production guard `__DEV__`), static SVG guard `scripts/check-svg-security.mjs` + negative test 4/4, dan component rendering check `mobile/scripts/chart-render-check.mjs` (`npm run test:charts`).
- Verifikasi M4C.2: web 69/69; boundary 136 file 0 siklus + SVG guard 86 file 0 pelanggaran; Auth 15/15; mobile tests 127/127; chart render check PASS; mobile tsc 0; Expo Doctor 20/20; `expo install --check` up to date; Android export exit 0 (`entry-b5f9983ff4d9e220ddbeb7a04ea75b93.hbc`, 3.119.766 bytes); smoke 14/14; mobile npm audit 7 vulnerabilities (5 moderate, 2 high); production sourcemap 1.406 source, 113 `react-native-svg`, 0 package terdampak.
- Metro dipertahankan: session `proc_3746fa5ca923`, wrapper PID 7600, node Metro PID 672, `exp://192.168.18.21:8081`; dev bundle HTTP 200 (6.834.063 bytes, 1554 modules).
- Status: **WAITING USER VERIFICATION**. Panduan 13 item pending + targeted visual regression QA dan seluruh bukti ada di `PHASE6A_M4C_REFINEMENT_REPORT.md` dan `PHASE6A_M4C_RENDERING_FIX_REPORT.md`.

### Pembaruan M4C.3 - Accessibility Refinement & MuMuPlayer QA (26 Desember 2026)

- Temuan visual M4C.2: nominal ringkasan ter-wrap di tengah angka (font >= 1.3 / 360 dp), pusat donut ter-wrap, label sumbu X/Y bertumpuk pada font 200%, nominal maksimum ter-wrap dua baris.
- Perbaikan responsif pada `mobile/src/theme/responsive.ts` (`compact = fontScale > 1.05 || width < 380`), `MonthlyReportSummary`, `BudgetProgressCard`, `CategoryBreakdownChart`, `CategoryBreakdownRow`, `FinancialTrendChart`, `WalletBalanceCard`, `(tabs)/money.tsx`. Formula, selector, guard, token, dependency tidak diubah.
- Primary QA device pindah ke **MuMuPlayer** (`127.0.0.1:16384`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp). Redmi 10C tetap historical physical evidence; physical APK validation tetap release gate.
- Runner ADB `mobile/e2e/` mendukung `--serial=`/`ANDROID_SERIAL`, `deviceType`, identitas emulator, git snapshot/diff fingerprint, evidence run-scoped, dan parameter launcher Expo SDK 58 untuk menyembunyikan tombol "Tools".
- Hasil emulator MuMuPlayer: **207 PASS, 0 FAIL, 25 visual NV** (smoke 10 + M4C suite 55 + a11y 142); seluruh 25 visual diinspeksi Hermes vision dan PASS dengan catatan minor; 0 runtime error.
- 13 pending M4C QA: 1-12 PASS otomatis + visual di emulator; 13 PASS untuk NaN/Infinity (sub-kasus edit lintas bulan manual). 10 targeted visual regression QA: semua PASS di emulator.
- Host regression final: web 69/69, native 127/127, auth 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0, boundary 137 file 0 siklus, SVG guard 0 pelanggaran, sourcemap 1.407 source / 113 `react-native-svg` / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan).
- Status: **M4C recommended GO untuk development milestone (conditional)**; physical APK validation tetap release gate. Detail lengkap: `MUMUPLAYER_QA_INTEGRATION_REPORT.md` dan `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`.

## 1. Baseline check sebelum perubahan

Dijalankan 25 Desember 2026 pada branch `phase-6a/native-ui-navigation`, HEAD `603a60a4389b8452569ffb6d44bdad5db8c65e0c`, working tree bersih:
- Web `npm test`: 69 tes, 69 lulus, 0 gagal; boundary check PASS 124 file (50 src + 74 mobile/src), 0 siklus.
- Native regression tests: 79/79 lulus (16 tasks + 10 reminders + 9 subjects + 11 schedule + 14 finance + 19 M4B).
- Auth Emulator: 15/15 lulus.
- Expo Doctor: 20/20 checks passed.
- Architecture boundary: 124 file, 0 siklus.
- Physical Android QA M4B: 101/101 USER-VERIFIED PASS (dikonfirmasi pengguna; architectural review menyatakan M4B GO).

## 2. Finalisasi M4B

Dilakukan pada commit `1ed1698`:
- Physical Android QA M4B: **101/101 PASS** (USER-VERIFIED PASS).
- Native regression tests: **79/79 PASS**.
- Runtime smoke test: **14/14 PASS**.
- Akumulasi physical Android QA Phase 6A: **321/321 PASS**.
- Perangkat: **Redmi 10C**; Android **13**; Expo Go **58.0.7**.
- Layout saldo dan ringkasan bulanan telah disetujui.
- Category management, pemasukan/pengeluaran, transfer dua arah, edit/hapus transaksi berfungsi.
- Financial scenario A-E sesuai expected result; insufficient balance validation berfungsi.
- Failed save recovery berhasil; retry tidak menyebabkan duplikasi; double tap save tidak menyebabkan transaksi ganda.
- Tidak ada false success snackbar; Beranda dan Keuangan konsisten; light/dark/system theme berfungsi; tidak ada crash.
- Tidak ada bug atau catatan tambahan. Screenshot belum diserahkan.
- Dokumen diperbarui: `PHASE6A_M4B_REPORT.md`, `PHASE6A_CHECKPOINT.md`, `PHASE6A_IMPLEMENTATION_PLAN.md`, `NATIVE_UI_INVENTORY.md`, `QA_REPORT.md`, `README.md`.

## 3. Financial Integrity Follow-up

### 3.1 Aggregate overflow

Audit menemukan dan memperbaiki beberapa kelemahan pada shared finance core (`src/core/finance.ts`, `src/core/money.ts`, `src/core/commands/*`, `src/core/migrate.ts`):

| Temuan | Reproduksi | Perbaikan |
| --- | --- | --- |
| `assertWalletProjection` hanya memeriksa saldo Cash dan Cashless masing-masing, tidak total gabungan | `walletSetupsByOwner[uid] = { openingCash: 4_504_000_000_000_000, openingCashless: 4_504_000_000_000_000 }`: kedua dompet `Number.isSafeInteger`, tetapi `balanceOf` = `9_008_000_000_000_000` > `Number.MAX_SAFE_INTEGER` (9_007_199_254_740_991). Guard lama lolos untuk perubahan kecil | `assertWalletProjection` menolak dengan `DomainRuleError('Total saldo melebihi batas angka yang didukung')` (`TOTAL_BALANCE_OVERFLOW_ERROR`) |
| Agregat pemasukan/pengeluaran bulanan dan per kategori tidak pernah diperiksa safe integer | State dengan 9.008 transaksi pemasukan Rp1.000.000.000.000 dan 9.007 transaksi pengeluaran Rp1.000.000.000.000: saldo dompet dan total tetap aman, tetapi total pemasukan 9,008e15 > `MAX_SAFE_INTEGER` | `financialAggregateError(state, uid)` memeriksa total pemasukan, total pengeluaran, dan total pengeluaran per kategori per bulan lokal; `assertFinancialAggregates` dipanggil dari `assertWalletProjection`. Pesan: `Total pemasukan <Bulan YYYY> melebihi batas angka yang didukung`, `Total pengeluaran <Bulan YYYY> melebihi batas angka yang didukung`, `Total pengeluaran kategori melebihi batas angka yang didukung` |
| `migrateState` menerima state persisted yang setiap barisnya valid, tetapi agregatnya overflow | State persisted dengan total saldo gabungan tidak safe atau agregat bulanan tidak safe | Validasi load menolak sebagai `corrupt` dengan pesan agregat, tanpa menimpa data mentah (caller tetap mempertahankan raw) |
| `saveBudget` tidak memvalidasi `ownerUid`, periode, atau nominal | `limitMinor` 0, negatif, `NaN`, `Infinity`, pecahan, melebihi `MAX_AMOUNT_MINOR`, atau periode `2026-13` sebelumnya diterima | `saveBudget` memakai `isValidMonthKey` dan shared `validateAmountMinor` (`src/core/money.ts`); menolak dengan `DomainRuleError` |
| `transferWallet` tidak memvalidasi tanggal dan tidak memproyeksikan agregat | `occurredAt: 'bukan-tanggal'` sebelumnya diterima; state dengan total tidak safe tidak ditolak | Validasi `Tanggal transfer tidak valid` dan `assertWalletProjection` pada kandidat state |
| `budgetUsage.percent` dibatasi 100 sehingga persentase overbudget tidak pernah tampil (mis. 116,67%) | Anggaran Rp300.000, pengeluaran Rp350.000: `percent` lama = 100 | `percent` dipertahankan 100 untuk kompatibilitas baseline; ditambah `budgetProgress(usage)` dengan `percentActual` (tanpa batas 100, dua desimal), `percentBar` (0-100), dan `overAmount`. Scenario D menampilkan 116,67% dan kelebihan Rp50.000 |

Hasil:
- Cash dan Cashless masing-masing safe integer dan non-negatif.
- Total gabungan Cash + Cashless harus safe integer.
- Agregat pemasukan/pengeluaran bulanan dan agregat kategori harus safe integer.
- `net = income - expense` aman karena kedua operand non-negatif dan safe integer yang sudah dijaga.
- Tidak ada silent rounding: nominal disimpan integer Rupiah; pembulatan persentase hanya presentasi (`Math.round(... * 100) / 100`), dan `percentBar` hanya untuk lebar bar visual.
- Reproduction dan regression test ada di `mobile/tests/integrity.test.ts` (10 tes).

### 3.2 Historical balance policy

Audit PRD dan implementasi:
- PRD REP-03 menyebut saldo akhir mencakup saldo awal kedua dompet serta pergerakan yang relevan sampai akhir periode, dan membedakannya dari saldo saat ini dan selisih periode.
- Shared core belum memiliki selector saldo historis. `walletBalances`/`balanceOf` selalu menghitung saldo saat ini dari seluruh transaksi alive.
- `assertWalletProjection` hanya memvalidasi proyeksi saldo akhir setelah perubahan (bukan urutan kronologis per tanggal transaksi). Transaksi bertanggal mundur diterima selama saldo akhir tidak negatif; saldo berjalan pada tanggal lebih awal dapat negatif.
- Bukti otomatis: test `kebijakan saldo historis saat ini: hanya proyeksi saldo akhir yang divalidasi` pada `mobile/tests/integrity.test.ts`: pemasukan Rp100.000 bertanggal 20 Des dan pengeluaran Rp50.000 bertanggal 5 Des menghasilkan saldo akhir Rp50.000 (diterima), walaupun saldo kronologis 5 Des = -Rp50.000.
- Kebijakan ini **tidak diubah sepihak** pada M4C. Keputusan tertunda dicatat di decision register bagian 15 (D-1) untuk architectural review. Laporan bulanan native tidak menghitung atau menampilkan saldo historis akhir bulan; hanya pemasukan, pengeluaran, dan selisih bersih.

### 3.3 Transfer limitations

- Edit dan hapus transfer belum didukung shared command (tidak ada `updateTransfer`/`deleteTransfer`); detail transfer tetap read-only.
- `TransferInput` belum mendukung `note` (tipe `WalletTransfer` memiliki `note?`, tetapi command hanya menerima `fromWallet`, `toWallet`, `amountMinor`, `occurredAt`).
- Tidak dibuat workaround berupa transaksi pemasukan/pengeluaran untuk mensimulasikan transfer.
- Scope M4C tidak diperluas untuk koreksi transfer; dicatat sebagai D-2.

### 3.4 Ownership audit

- Semua layar web dan native membaca `state` yang sudah diproyeksikan `scopeState(raw, uid)` (`src/store/store.tsx`, `mobile/src/store/NativeStoreProvider.tsx`). `scopeState` memfilter `users`, `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`, `walletSetupsByOwner`, dan `syncQueue`.
- `guardOwnership` menolak pembuatan/perubahan/penghapusan data akun lain; `findOwned` dipakai untuk detail berdasarkan `id` + `ownerUid` + belum dihapus.
- Shared selector kini menerima filter owner opsional:
  - `transactionsOfMonth(state, yearMonth, uid?)`
  - `budgetFor(state, yearMonth, uid?)`
  - `budgetUsage(state, yearMonth, uid?)`
  - `expenseByCategory(state, yearMonth, uid?)`
  - `categoryName(state, categoryId, uid?)`
- Selector analitik baru selalu memfilter `ownerUid` melalui `uid` (default `state.currentUserId`): `monthlySummary`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`, `monthlyReportData`.
- `expenseCategoryBreakdown` hanya mencocokkan kategori milik owner yang sama; kategori hilang memakai fallback `Tanpa kategori`.
- Beranda, Keuangan, Anggaran, dan Laporan meneruskan `uid` dari `NativeStoreProvider` secara eksplisit untuk selector keuangan baru.
- Regression test dua akun: `selectors analytics owner-scoped: dua akun tidak saling bocor` (`integrity.test.ts`), `budget ownership: akun lain ditolak saat commit dan selector terisolasi` (`m4c.test.ts`).

## 4. Budget Management

Route dan file:
- `S-19` `/budget`: `mobile/src/app/budget.tsx`
- `S-20` `/budgetForm`: `mobile/src/app/budgetForm.tsx` + `mobile/src/features/finance/BudgetForm.tsx`
- State/validasi: `mobile/src/features/finance/budgetState.ts`
- Komponen: `mobile/src/components/BudgetProgressCard.tsx`

Fitur:
- Pemilihan bulan dan tahun dengan `MonthSelector` (bulan sebelumnya/berikutnya + tombol Bulan ini).
- Menampilkan anggaran periode terpilih: batas, terpakai, sisa atau kelebihan, persentase aktual, status anggaran, progress bar.
- Membuat anggaran bulanan untuk periode terpilih.
- Mengubah batas anggaran bulanan yang sama.
- Empty state bila belum ada anggaran, dengan CTA **Atur anggaran**.
- Tombol **Edit anggaran** bila sudah ada.
- Menampilkan pengeluaran periode dan rincian kategori periode.
- Loading/saving: tombol simpan memakai `loading={saving}` dan `disabled={saving}`; `StoreStatusBanner` menampilkan status simpan global.
- Hapus/nonaktifkan anggaran: **tidak dibuat** karena shared command hanya menyediakan `saveBudget` (tidak ada `deleteBudget`/`deactivateBudget`). Tidak ada tombol palsu.
- Tidak ada category-specific budget, rollover, atau recurring budget (tidak didukung PRD).
- Perubahan anggaran tidak mengubah saldo, pemasukan, pengeluaran, atau riwayat transaksi.

Validasi (`validateBudgetDraft` + `saveBudget`):
- Periode valid `YYYY-MM` lokal (`isValidMonthKey`), ditolak dengan `Periode anggaran tidak valid`.
- Nominal wajib diisi dan memakai shared `parseAmount` (`src/core/money.ts`).
- Hanya integer Rupiah; menolak negatif, pecahan, `NaN`, `Infinity`, nilai tidak aman, dan melebihi `MAX_AMOUNT_MINOR` (Rp1.000.000.000.000).
- Nilai nol: PRD tidak mendefinisikan anggaran Rp0 secara eksplisit; mengikuti shared `parseAmount` default dan web prototype, nilai nol ditolak dengan `Nominal harus lebih dari nol`.
- Owner aktif wajib ada; `saveBudget` menolak owner kosong.
- Duplicate budget dicegah oleh identitas domain: `saveBudget` mencari anggaran alive dengan `ownerUid` + `periodYearMonth`; bila ada, baris yang sama diperbarui (ID tetap), bukan dibuat baru.
- Stable identity: `draftId` dari `nativeIdGenerator` untuk pembuatan; `periodYearMonth` adalah kunci domain untuk update.
- Serialized commits melalui `CommitQueue`.
- Retry safety: draft ID tetap dan periode sama; retry setelah gagal tidak membuat duplikasi (test `failed budget save`, `double tap simpan anggaran`, `retry setelah update budget sukses`).
- Draft tetap tersedia ketika gagal: state form lokal tidak di-reset saat `commit` mengembalikan error; tidak ada snackbar sukses dan tidak ada navigasi sebelum `result.ok`.
- Dirty exit confirmation pada tombol back dan Android `BackHandler`.
- Snackbar sukses hanya setelah commit berhasil; navigasi `router.back()` hanya setelah commit berhasil.

## 5. Budget Progress & Overbudget

Sumber utama:
- `budgetUsage(state, yearMonth, uid?)` untuk `limit`, `used`, `remaining`, `over`, `percent` (bar 0-100).
- `budgetProgress(usage)` untuk `percentActual` (tanpa batas 100, dua desimal), `percentBar` (0-100), `overAmount`.

Formula:
- Budget used = jumlah `amountMinor` transaksi `type === 'expense'`, alive, milik owner, pada bulan lokal periode.
- Budget remaining = `limit - used`.
- Budget percentage actual = `limit > 0 ? Math.round((used / limit) * 10000) / 100 : 0`.
- Budget percentage bar = `limit > 0 ? min(100, max(0, round(used / limit * 100))) : 0`.
- Overbudget amount = `used > limit ? used - limit : 0`.

Transfer internal dan opening balance tidak pernah dihitung karena keduanya bukan `MoneyTransaction` (`transfers` dan `walletSetupsByOwner` terpisah).

Kondisi yang ditangani:
- Belum memiliki anggaran: `budgetUsage` = `null`, status `Belum ada anggaran`, CTA Atur anggaran.
- Anggaran tersedia tanpa pengeluaran: status `Belum ada pengeluaran`, persentase 0%.
- Pengeluaran di bawah anggaran: status `Dalam anggaran`, sisa ditampilkan.
- Pengeluaran tepat 100%: status `Anggaran tepat terpakai`, sisa Rp0.
- Pengeluaran melebihi 100%: status `Anggaran terlampaui`, bar maksimal 100%, persentase aktual (mis. 116,67%) dan nominal kelebihan ditampilkan sebagai teks.
- Perubahan limit anggaran: langsung memperbarui `budgetUsage`/`budgetProgress` di Beranda, Keuangan, Anggaran, Laporan.
- Perubahan transaksi pada periode terkait: langsung memperbarui semua tampilan.
- Perubahan tanggal lintas bulan: kedua periode terkait dihitung ulang (test `pindah tanggal transaksi lintas bulan`).
- Tidak ada pembagian dengan nol: limit 0 menghasilkan persentase 0 dan status `Batas anggaran Rp0` (test `zeroProgress`).
- Tidak ada persentase palsu: nol hanya ditampilkan bila limit 0.

Keputusan status "mendekati batas 80%": audit PRD BUD-01..BUD-07 hanya mendefinisikan keadaan terlampaui (`BUD-05`), tidak ada ambang 80%. Karena itu ambang 80% **tidak diterapkan** sebagai status domain. Pengeluaran 83,33% tetap berstatus `Dalam anggaran`; hanya status faktual di atas yang ditampilkan. Test `budgetStatus` menegaskan hal ini.

Overbudget tidak memblokir transaksi: `createTransaction` tetap menyimpan pengeluaran meskipun anggaran terlampaui (test Scenario D). Notifikasi Android tidak diimplementasikan (`BUD-07` tetap di luar scope).

## 6. Shared Financial Analytics

Selector yang sudah ada dan dipakai kembali:
- `walletBalances`, `balanceOf`, `transactionsOfMonth`, `sumByType`, `budgetUsage`, `categoryName`, `scopeState`, `findOwned`.

Selector/helper baru di shared core (`src/core/finance.ts`, `src/core/format.ts`, `src/core/id.ts`, `src/core/money.ts`):
- `isValidMonthKey(value)` (`src/core/id.ts`, diekspor juga dari `src/core/format.ts`).
- `validateAmountMinor(value)` (`src/core/money.ts`).
- `formatPercent(value)`, `formatNet(amountMinor)`, `monthShortName(yearMonth)` (`src/core/format.ts`).
- `financialAggregateError(state, uid)` dan `assertFinancialAggregates(state, uid)`.
- `budgetProgress(usage | null)`.
- `monthlySummary(state, yearMonth, uid?)`: `{ periodYearMonth, income, expense, net, transactionCount }`.
- `expenseCategoryBreakdown(state, yearMonth, uid?)`: `{ categoryId, name, archived, total, percent }[]`, urut total terbesar lalu `categoryId` ascending agar deterministik.
- `weeklyTrendOfMonth(state, yearMonth, uid?)`: bucket minggu tanggal 1-7, 8-14, 15-21, 22-28, 29-akhir bulan (bila ada), masing-masing `{ key, startDate, endDate, label, income, expense, transactionCount }`.
- `monthlyReportData(state, yearMonth, uid?)`: gabungan `summary`, `budget`, `progress`, `categoryBreakdown`, `weeklyTrend`, `isEmpty`.

Pemisahan yang dipertahankan:
- Current wallet balance (`balanceOf`/`walletBalances`).
- Monthly income (`monthlySummary.income`).
- Monthly expense (`monthlySummary.expense`).
- Net cash flow (`monthlySummary.net = income - expense`), bukan saldo saat ini.
- Budget usage (`budgetUsage`/`budgetProgress`).

Aturan tanggal: pengelompokan memakai komponen lokal `Date` melalui `monthKey`/`localDateKey` dari `src/core/id.ts` (bukan UTC). Pemilihan minggu memakai `new Date(occurredAt).getDate()` lokal. Test mencakup batas bulan, batas tahun, dan timezone boundary (`1 Jan 2027 00:30` lokal pada zona waktu positif memiliki tanggal UTC 31 Des 2026 dan tetap masuk Januari 2027).

Opening balance dan transfer internal tidak masuk income, expense, net cash flow, budget usage, category breakdown, atau weekly trend. Seluruh selector analitik menerima `uid` dan memfilter `ownerUid`.

## 7. Monthly Financial Report

Route: `S-21` `/report` - `mobile/src/app/report.tsx`.

Fitur:
- `MonthSelector` existing dengan navigasi bulan sebelumnya/berikutnya dan tombol Bulan ini.
- Label periode eksplisit: `Periode laporan: <Bulan YYYY>` dan `Laporan <Bulan YYYY>`.
- Total pemasukan periode, total pengeluaran periode, selisih bersih (net cash flow) melalui `MonthlyReportSummary`.
- Ringkasan anggaran periode melalui `BudgetProgressCard` + aksi Kelola/Atur anggaran.
- Grafik aktivitas keuangan mingguan melalui `FinancialTrendChart`.
- Breakdown pengeluaran berdasarkan kategori melalui `CategoryBreakdownChart`.
- Empty state periode tanpa transaksi: ringkasan bernilai Rp0, teks kosong eksplisit, grafik kosong, breakdown kosong, dan tombol Catat transaksi.
- Loading/error: root navigator menampilkan `LoadingState` sampai store siap; tidak ada fetch async di layar laporan. Error simpan global ditampilkan `StoreStatusBanner`/`ErrorState` pada form terkait.
- Pergantian periode hanya mengubah data laporan; tidak mengubah saldo saat ini dan tidak mengubah transaksi.
- Tidak menampilkan saldo saat ini sebagai saldo akhir historis. Teks menjelaskan bahwa selisih bersih bukan saldo saat ini dan bukan saldo historis akhir bulan.
- Tidak ada export PDF/Excel, AI financial advice, laporan tahunan, atau tab Quarter/Year.

## 8. Expense Category Breakdown

Implementasi: `expenseCategoryBreakdown` (shared), `CategoryBreakdownChart`, `CategoryBreakdownRow`.

Menampilkan:
- Nama kategori (kategori arsip diberi akhiran `(diarsipkan)`).
- Nominal pengeluaran.
- Persentase terhadap total pengeluaran periode.
- Urutan nominal terbesar ke terkecil.
- Diagram distribusi berupa bar horizontal per kategori.
- Total pengeluaran periode di bagian bawah.

Jaminan:
- Hanya transaksi `type === 'expense'`, alive, owner aktif, periode terpilih.
- Transfer internal tidak masuk karena berada di koleksi `transfers`.
- Opening balance tidak masuk karena bukan transaksi.
- Kategori arsip tetap memiliki referensi historis (`archived: true`, nama tetap tampil).
- Perubahan nama kategori langsung tercermin karena nama dibaca dari `state.categories` setiap render.
- Missing category memakai fallback shared `Tanpa kategori` dengan `archived: false`.
- Tidak ada division by zero: bila total pengeluaran 0, daftar kosong dan persentase tidak dihitung.
- Persentase dibulatkan dua desimal hanya untuk presentasi; total nominal breakdown sama dengan total pengeluaran periode (tested).
- Bila banyak kategori, seluruh baris daftar tetap dirender sehingga kategori kecil tidak hilang. Tidak ada pengelompokan "Lainnya" yang menyembunyikan nominal.

## 9. Chart Visualization

Evaluasi kebutuhan:
- Existing component `ProgressBar` (View + StyleSheet) sudah ada untuk progress anggaran.
- Evaluasi dependency (keputusan awal M4C): tidak ada dependency chart/SVG di `mobile/package.json` (`react-native-svg` tidak terpasang).
- **Diperbarui pada M4C.1 (25 Desember 2026):** setelah physical QA menilai visualisasi kurang sesuai, `react-native-svg@15.16.0` dipasang via `npx expo install react-native-svg` untuk donut chart. Versi ini adalah versi bundled Expo SDK 58 (`bundledNativeModules.json`), MIT, kompatibel Expo Go 58.0.7. Audit mobile berubah dari 3 moderate menjadi 7 vulnerabilities (5 moderate, 2 high) pada transitive `css-select`/`css-what`/`domutils`; tidak ada fix non-breaking upstream, `npm audit fix --force` tidak dijalankan. Detail dan evaluasi alternatif ada di `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 5.
- Kandidat library chart React Native umumnya membutuhkan `react-native-svg` (atau Skia); keduanya membutuhkan konfigurasi native/development build pada sebagian versi dan menambah bundle/audit permukaan.
- Grouped vertical bar chart tetap memakai **React Native `View` + `StyleSheet`**. Donut chart memakai `react-native-svg` untuk arc yang akurat. WebView/HTML canvas dan library chart besar tetap tidak dipakai.

Komponen:
- `BudgetProgressCard`: progress bar 0-100 + persentase aktual + status teks + batas/terpakai/sisa/kelebihan (tidak diubah pada M4C.1).
- `FinancialTrendChart` (M4C.1): grouped vertical bar chart mingguan dengan sumbu X rentang tanggal, sumbu Y Rupiah (`niceAxisMax` + `trendGridValues` + `formatCompactRupiah`), 5 grid lines ringan, dua bar berdampingan 12 dp per minggu, legend periode/satuan, skala maksimum, record accessibility total, daftar nilai eksak per minggu, dan empty chart state. Tinggi bar dihitung `trendBarHeight(value, axisMax, 140)`; nilai 0/NaN/Infinity/max 0 menghasilkan 0 tanpa NaN pada koordinat.
- `CategoryBreakdownChart` + `CategoryBreakdownRow` (M4C.1): donut chart 220 dp (`react-native-svg`) dengan total di tengah, segmen proporsional dihitung `donutSegments` dari proporsi aktual (bukan persentase yang sudah dibulatkan), legenda berisi penanda warna, nama, nominal, persentase, label arsip, dan accessibility label per baris.
- Data grafik selalu berasal dari `monthlyReportData` (transaksi aktual). Tidak ada data chart hardcoded pada production UI. Fixture hanya ada pada jalur development `buildFinanceFixture`/`buildChartFixture` di Pengaturan dan hanya dimuat bila akun belum punya data keuangan.
- Deterministic chart QA fixture (M4C.1): `buildChartFixture` mengisi bulan kalender sebelumnya dengan pemasukan Gaji Rp500.000 (minggu 1), pengeluaran Makanan Rp50.000 (minggu 2), Transportasi Rp30.000 (minggu 3), Pendidikan Rp20.000 (minggu 4), transfer internal Rp25.000, dan anggaran Rp200.000. Expected: pemasukan Rp500.000, pengeluaran Rp100.000, net Rp400.000, budget 50%, kategori 50/30/20. Detail di `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 6.

Alasan pemilihan granularitas mingguan: PRD tidak menetapkan granularitas harian/mingguan, design.md 10.8 mensyaratkan rangkaian tanggal yang benar dan label periode, dan layar laporan bersifat bulanan. Bucket mingguan tanggal 1-7, 8-14, 15-21, 22-28, 29-akhir bulan menjaga label terbaca pada layar 360 dp dan tetap menjawab pertanyaan "kapan pemasukan/pengeluaran terjadi dalam bulan ini". Semua nilai eksak juga ditampilkan sebagai daftar teks.

Informasi tidak hanya bergantung pada warna: legend berisi label teks, setiap baris data menampilkan nominal, dan status anggaran selalu berupa `StatusTag` teks.

## 10. Integration dan UI/UX

Integrasi:
- **Beranda** (`mobile/src/app/(tabs)/index.tsx`): memakai `monthlySummary`, `walletBalances`, `balanceOf`, `budgetUsage`, `budgetProgress` yang sama dengan Keuangan. Menampilkan persentase aktual, bar 0-100, status teks overbudget/`sisa Rp0`/`Sisa anggaran Rp...`, dan `Terpakai ... dari ...`. Pembuatan/perubahan anggaran langsung memperbarui Beranda karena store yang sama.
- **Keuangan** (`mobile/src/app/(tabs)/money.tsx`): urutan layout M4B dipertahankan. Kartu anggaran read-only diganti `BudgetProgressCard` dengan aksi Atur/Kelola anggaran ke `/budget?period=...`; ditambah tombol **Laporan bulanan** ke `/report?period=...`.
- **Anggaran** (`/budget`): pemilih periode, progress, CTA atur/edit, rincian kategori.
- **Form anggaran** (`/budgetForm`): input nominal + info periode, simpan via `saveBudget`.
- **Laporan bulanan** (`/report`): seluruh ringkasan dari `monthlyReportData`.
- **Riwayat transaksi**: tidak diubah; edit/hapus transaksi sudah ada dan analytics langsung terbarui karena dihitung dari state.
- Perubahan nama kategori: `expenseCategoryBreakdown` membaca nama terkini dari `state.categories`.
- Semua layar memakai `NativeStoreProvider` dan shared selectors; tidak ada duplikasi perhitungan bisnis di mobile.

Perilaku integrasi yang diuji otomatis:
- Pembuatan anggaran memperbarui hasil selector Beranda/Keuangan (uji store shared).
- Perubahan anggaran memperbarui progress (Scenario A/F).
- Pemasukan tidak meningkatkan budget usage; pengeluaran meningkatkan budget usage (Scenario B/C/D).
- Edit pengeluaran memperbarui chart dan breakdown.
- Hapus pengeluaran memperbarui chart dan breakdown.
- Perubahan tanggal lintas bulan memperbarui kedua periode.
- Transfer tidak mengubah income, expense, net, atau budget usage.
- Perubahan nama kategori memperbarui laporan (breakdown dibaca dari kategori hidup).
- Beranda dan Keuangan memakai angka shared yang sama.

UI/UX standards yang dipertahankan:
- Shared design tokens (`themeColors`, `typography`, `spacing`, `radius`, `componentSize`, `elevation`).
- Light mode putih dan biru; dark mode navy.
- Header datar di luar Beranda (`ScreenContainer`).
- Minimum touch target 48 dp (`AppButton` 52, `IconButton` 48).
- Safe area via `ScreenContainer`/`SafeAreaView`.
- Font scaling default aktif; teks dapat membungkus, tanpa `numberOfLines` yang memotong label utama.
- Keyboard-aware scrolling melalui `ScreenContainer` `ScrollView` (`keyboardShouldPersistTaps="handled"`).
- Accessibility label/role pada tombol, progress bar, grafik, dan baris kategori.
- Bahasa Indonesia, format Rupiah (`Rp1.234.567`), format persen Indonesia (`116,67%`).
- Status selalu berupa teks/label, bukan hanya warna.
- Tidak ada clipping/overflow yang disengaja; bar chart memakai `flex: 1` dan `minWidth: 0` agar dapat mengecil.
- Bottom navigation tidak diubah dan hanya ada pada tab utama.

Komponen baru: `BudgetProgressCard`, `MonthlyReportSummary`, `FinancialTrendChart`, `CategoryBreakdownChart`, `CategoryBreakdownRow`.
Evaluasi komponen yang disebut prompt: `BudgetSummaryCard` dan `BudgetProgressCard` digabung menjadi satu `BudgetProgressCard` agar tidak ada dua kartu yang menampilkan data sama; `CategoryBreakdownRow` dipisah agar dapat dipakai ulang di dalam `CategoryBreakdownChart`.

## 11. Scenario A-F: Expected vs Actual

Fixture M4A baseline (tanggal dalam bulan berjalan; `FIXED_NOW = 24 Des 2026` pada test otomatis):
- Opening Cash Rp200.000, Cashless Rp300.000; Income Cashless Rp500.000; Expense Cash Rp25.000, Cashless Rp50.000, Cashless Rp75.000; Transfer internal Cash -> Cashless Rp50.000; Budget Rp500.000.
- Baseline: Cash Rp125.000, Cashless Rp725.000, Total Rp850.000, Income Rp500.000, Expense Rp150.000, Net Rp350.000, Budget used Rp150.000, Remaining Rp350.000, Usage 30%.

Semua dijalankan berurutan dalam test `Scenario A-F berurutan: budget update, near limit, tepat 100%, overbudget, recovery, restore` (`mobile/tests/m4c.test.ts`) dan **PASS**:

| Scenario | Aksi | Expected | Actual |
| --- | --- | --- | --- |
| A - Update Budget | Budget Rp500.000 -> Rp300.000 | Used Rp150.000; Remaining Rp150.000; Usage 50%; Total Rp850.000; Net Rp350.000 | Sesuai (PASS) |
| B - Near Budget Limit | Tambah pengeluaran Rp100.000 dari Cashless | Cash Rp125.000; Cashless Rp625.000; Total Rp750.000; Income Rp500.000; Expense Rp250.000; Net Rp250.000; Remaining Rp50.000; Usage 83,33% | Sesuai (PASS) |
| C - Budget Exactly Reached | Tambah pengeluaran Rp50.000 dari Cashless | Cash Rp125.000; Cashless Rp575.000; Total Rp700.000; Expense Rp300.000; Net Rp200.000; Remaining Rp0; Usage 100% | Sesuai (PASS) |
| D - Overbudget | Tambah pengeluaran Rp50.000 dari Cashless | Cash Rp125.000; Cashless Rp525.000; Total Rp650.000; Income Rp500.000; Expense Rp350.000; Net Rp150.000; Overbudget Rp50.000; Usage 116,67% | Sesuai (PASS) |
| E - Recovery | Hapus pengeluaran Scenario D Rp50.000 | Cash Rp125.000; Cashless Rp575.000; Total Rp700.000; Expense Rp300.000; Net Rp200.000; Remaining Rp0; Usage 100% | Sesuai (PASS) |
| F - Restore Budget | Budget kembali Rp500.000 | Expense Rp300.000; Remaining Rp200.000; Usage 60%; Total Rp700.000 | Sesuai (PASS) |

Skenario independen tambahan (semua PASS):
- Empty period: November 2026 -> income 0, expense 0, net 0, transaksi 0, budget null, breakdown kosong, 5 bucket minggu bernilai 0, `isEmpty` true, tanpa NaN.
- No budget: `budgetUsage` null, status `Belum ada anggaran`, laporan tetap menampilkan income Rp500.000, expense Rp150.000, net Rp350.000.
- Archived category: kategori Makan diarsipkan -> tetap muncul di breakdown dengan nama Makan, total Rp100.000, `archived: true`.
- Missing category: kategori dihapus -> fallback `Tanpa kategori`, total tetap.
- Transfer exclusion: transfer Rp40.000 Cash -> Cashless -> summary 0/0/0, budget used 0, breakdown kosong, trend kosong, total saldo tetap Rp100.000, Cash Rp60.000, Cashless Rp40.000.
- Opening balance exclusion: opening Rp500.000 + Rp250.000 -> summary 0/0/0, budget used 0, breakdown kosong, saldo total Rp750.000.
- Cross-owner: akun A dan B pada raw state yang sama -> report/budget/breakdown/trend masing-masing hanya memuat data owner aktif.
- Cross-month edit: memindahkan pengeluaran Rp75.000 dari Desember ke 10 Januari -> Desember expense Rp75.000, Januari expense Rp75.000, budget Januari used Rp75.000 remaining Rp25.000 75%, bucket Januari minggu ke-2 Rp75.000.

## 12. Mandatory Regression Testing Mapping

File baru:
- `mobile/tests/integrity.test.ts`: 10 tes.
- `mobile/tests/m4c.test.ts`: 24 tes.

| # | Item wajib | Test / bukti | Jenis | Status |
| --- | --- | --- | --- | --- |
| 1 | Create budget | `create budget valid + duplicate prevention + period isolation per owner`; `Scenario A-F` | Automated | PASS |
| 2 | Update budget | `Scenario A-F`; `update budget tidak mengubah saldo...` | Automated | PASS |
| 3 | Duplicate budget prevention | `create budget valid + duplicate prevention...`; `double tap simpan anggaran...` | Automated | PASS |
| 4 | Invalid budget amount | `saveBudget menolak owner kosong, periode invalid, nominal invalid, dan overflow`; `form budget: validasi...`; `validateAmountMinor...` | Automated | PASS |
| 5 | Budget ownership | `budget ownership: akun lain ditolak saat commit dan selector terisolasi`; `selectors analytics owner-scoped...` | Automated | PASS |
| 6 | Budget period isolation | `create budget valid + duplicate prevention + period isolation per owner` | Automated | PASS |
| 7 | No budget state | `no budget state: budgetUsage null...` | Automated | PASS |
| 8 | Zero expense state | `budgetStatus dan budgetProgress...`; `transfer exclusion...` (used 0) | Automated | PASS |
| 9 | Budget usage calculation | `Scenario A-F`; `monthly summary...` | Automated | PASS |
| 10 | Exactly 100% usage | `Scenario A-F` Scenario C/E; `budgetStatus...` | Automated | PASS |
| 11 | Overbudget usage | `Scenario A-F` Scenario D; `budgetStatus...` | Automated | PASS |
| 12 | Budget update tidak mengubah saldo | `update budget tidak mengubah saldo, pemasukan, pengeluaran, atau riwayat transaksi`; Scenario A/F | Automated | PASS |
| 13 | Monthly income aggregation | `monthly summary...`; Scenario A-F; `pindah tanggal...` | Automated | PASS |
| 14 | Monthly expense aggregation | `monthly summary...`; Scenario A-F; `pindah tanggal...` | Automated | PASS |
| 15 | Net cash flow | `monthly summary...`; Scenario A-F; `net bukan saldo` | Automated | PASS |
| 16 | Category breakdown totals | `category breakdown: urutan nominal...`; `edit dan hapus transaksi...` | Automated | PASS |
| 17 | Archived category reference | `archived category tetap muncul...`; `edit/hapus transaksi...` | Automated | PASS |
| 18 | Missing category fallback | `archived category...` (fallback `Tanpa kategori`) | Automated | PASS |
| 19 | Transfer exclusion | `transfer exclusion...`; `opening balance exclusion...` | Automated | PASS |
| 20 | Opening balance exclusion | `opening balance exclusion...`; `saldo awal dan transaksi fixture...` | Automated | PASS |
| 21 | Empty monthly report | `empty period...`; `no budget state...` | Automated | PASS |
| 22 | Month boundary | `month boundary, year boundary, dan timezone boundary...` | Automated | PASS |
| 23 | Year boundary | `month boundary, year boundary, dan timezone boundary...` | Automated | PASS |
| 24 | Timezone boundary | `month boundary, year boundary, dan timezone boundary...` (1 Jan 00:30 lokal vs UTC 31 Des) | Automated | PASS |
| 25 | Safe integer aggregate | `validateAmountMinor...`; `aggregate overflow: total gabungan Cash + Cashless...` | Automated | PASS |
| 26 | Aggregate overflow rejection | `aggregate overflow: total pemasukan bulanan...`; `aggregate overflow: total pengeluaran bulanan dan kategori ditolak`; `migrasi menolak state persisted...` | Automated | PASS |
| 27 | Cross-owner analytics isolation | `selectors analytics owner-scoped...`; `budget ownership...` | Automated | PASS |
| 28 | Chart data consistency | `chart data consistency: total bucket mingguan...` | Automated | PASS |
| 29 | Zero denominator handling | `empty period...`; `budgetStatus dan budgetProgress...`; `chart data consistency...` | Automated | PASS |
| 30 | Failed budget save | `failed budget save: state tetap...` | Automated | PASS |
| 31 | Draft recovery | `failed budget save...` (validasi draft tetap ok setelah gagal) + kode `BudgetForm` tidak me-reset `amount` saat error | Automated + static | PASS (UI runtime di HP pending) |
| 32 | Retry tanpa duplikasi | `failed budget save...`; `retry setelah update budget sukses...` | Automated | PASS |
| 33 | Double tap save | `double tap simpan anggaran tidak membuat budget ganda` | Automated | PASS |
| 34 | Home dan Finance consistency | `Home dan Finance konsisten memakai selector shared yang sama` | Automated | PASS |
| 35 | Edit/delete transaction analytics consistency | `edit dan hapus transaksi memperbarui ringkasan...`; `pindah tanggal transaksi lintas bulan...` | Automated | PASS |
| 36 | Demo data safety | `demo data safety: seedDemo/removeDemo...` | Automated | PASS |
| 37 | Chart rendering | Helper murni (`barWidthPercent`, `trendBarHeight`, `trendScaleMax`) dan data trend diuji automated; rendering komponen React Native di perangkat = manual/static | Automated + manual | Automated PASS; HP pending |
| 38 | Historical balance policy | `kebijakan saldo historis saat ini...` (dokumentasi perilaku, bukan perubahan kebijakan) | Automated | PASS (perilaku terdokumentasi) |

## 13. Automated Verification Results (final M4C awal)

Catatan M4C.1: angka di bawah adalah hasil M4C sebelum refinement. Hasil verifikasi terbaru setelah donut chart dan grouped bar chart ada di `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 8 (mobile tests 123/123, Android export `entry-898ca929c7f27a98a93886541b36f604.hbc` 3.1 MB, npm audit 7 vulnerabilities transitive).

Web (root):
```text
npm test
ℹ tests 69
ℹ pass 69
ℹ fail 0
info: Import graph: 135 file (50 src + 85 mobile/src), 0 siklus
info: Mobile: 85 file diperiksa; shared core via @manxtask/core dan @manxtask/application
PASS: batas arsitektur aman (135 file, 135 modul diperiksa).
WEB_TEST_EXIT:0
WEB_TSC_EXIT:0
WEB_BUILD_EXIT:0
dist/index.html                      0.46 kB │ gzip:   0.29 kB
dist/assets/index-DBbcGFS6.css      29.13 kB │ gzip:   6.61 kB
dist/assets/index.esm-QRxiprgp.js    0.14 kB │ gzip:   0.13 kB
dist/assets/index.esm-IPIx4-7L.js    29.73 kB │ gzip:   9.82 kB
dist/assets/index.esm-DCm4AfMQ.js    88.68 kB │ gzip:  26.07 kB
dist/assets/index-DdjGXkjX.js      374.63 kB │ gzip: 105.20 kB
✓ built in 277ms
WEB_AUDIT_EXIT:0 (found 0 vulnerabilities)
```

Auth Emulator: `15 tes, 15 lulus, 0 gagal`, exit 0.

Mobile:
```text
MOBILE_TSC:0
npx expo-doctor: 20/20 checks passed. No issues detected! DOCTOR_EXIT:0
npx expo install --check: Dependencies are up to date. CHECK_EXIT:0
npx expo export --platform android:
_expo/static/js/android/entry-247e21819a79e611f8c9185ba3df93ab.hbc (2.9MB)
Exported: dist
EXPORT_EXIT:0
npm audit: 3 moderate severity vulnerabilities (exit 1; transitive minimatch, tidak diperbaiki)
```

Regression tests (total 113):
- `tasks.test.ts`: 16/16 PASS
- `reminders.test.ts`: 10/10 PASS
- `subjects.test.ts`: 9/9 PASS
- `schedule.test.ts`: 11/11 PASS
- `finance.test.ts`: 14/14 PASS
- `m4b.test.ts`: 19/19 PASS
- `integrity.test.ts`: 10/10 PASS
- `m4c.test.ts`: 24/24 PASS
- Node smoke harness: `SUMMARY 14/14 PASS, 0 FAIL`, exit 0

Metro development server final (sengaja dipertahankan untuk pengujian pengguna, 25 Desember 2026):
- `cd D:\ManxTask\mobile && npx expo start --go --lan --clear`
- Session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716
- URL: `exp://192.168.18.21:8081`
- Status: `packager-status:running`
- Dev bundle via LAN: HTTP 200, 6.467.673 bytes
- Log final: `Android Bundled 7233ms node_modules\expo-router\entry.js (1440 modules)` tanpa WARN/ERROR
- Hanya satu Metro server dibuat; tidak ada server duplikat (port 8081 bebas sebelum start).

Catatan dependency: tidak ada dependency baru. `package.json` dan `package-lock.json` tidak berubah. Mobile audit tetap 3 moderate transitive `minimatch` (risk register dipertahankan, tidak menjalankan `npm audit fix --force` dan tidak downgrade Expo). Web audit 0 vulnerabilities.

## 14. Physical Android QA M4C: WAITING USER VERIFICATION

Catatan M4C.1: checklist umum di bawah tetap berlaku; 13 item yang belum dikonfirmasi dan targeted visual regression QA untuk grouped vertical bar chart dan donut chart ada di `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 9 dan 10.

Perangkat target: Redmi 10C, Android 13, Expo Go 58.0.7, Metro `exp://192.168.18.21:8081` (server aktif).

Persiapan:
1. Reload ManxTask di Expo Go. Pastikan data development kosong atau memuat fixture lewat Profil -> Pengaturan -> Diagnostik pengembangan -> "Muat fixture keuangan M4A (dev)". Hapus data contoh/fixture lama bila perlu lewat Pengaturan.
2. Baseline fixture yang diharapkan di Keuangan: Cash Rp125.000, Cashless Rp725.000, Total Rp850.000, Pemasukan +Rp500.000, Pengeluaran -Rp150.000, Anggaran 30% (terpakai Rp150.000 dari Rp500.000, sisa Rp350.000).

Checklist:
1. **Budget empty state**: dari Keuangan -> Atur anggaran (atau buka Anggaran tanpa data) -> tampil `Belum ada anggaran` dan CTA `Atur anggaran`; tidak ada persentase pembagian nol.
2. **Create budget**: ketuk Atur anggaran -> isi nominal kosong (error wajib), `0` (error > nol), `-1000`/`12.5`/`abc`/`NaN`/`Infinity` (error angka bulat), `1000000000001` (error batas 1.000.000.000.000) -> isi `300000` -> simpan. Expected: kembali ke layar Anggaran, status berubah dari `Belum ada anggaran`, batas Rp300.000, terpakai Rp150.000, sisa Rp150.000, 50%.
3. **Edit budget**: Edit anggaran -> ubah ke `500000` -> simpan. Expected: batas Rp500.000, terpakai Rp150.000, sisa Rp350.000, 30%; saldo total tetap Rp850.000; riwayat transaksi tidak berubah.
4. **Pemilihan periode**: di layar Anggaran, tekan bulan sebelumnya -> tampil `Belum ada anggaran` untuk bulan itu; tekan Bulan ini -> kembali ke periode berjalan. Buat anggaran untuk bulan sebelumnya tidak boleh memengaruhi anggaran bulan ini.
5. **Budget progress**: pada periode fixture, cek bar 30% dan teks `Terpakai Rp150.000 dari Rp500.000`, `Sisa anggaran Rp350.000`, status `Dalam anggaran`.
6. **Exactly 100%**: tambah pengeluaran Rp150.000 dari Cashless pada periode fixture (atau gunakan Scenario C di bawah). Expected: status `Anggaran tepat terpakai`, sisa Rp0, persentase 100%, bar penuh.
7. **Overbudget warning**: tambah pengeluaran sehingga pengeluaran Rp350.000 dengan anggaran Rp300.000. Expected: status `Anggaran terlampaui`, label `Terlampaui Rp50.000`, persentase `116,67%`, bar tetap maksimal 100%, transaksi tetap tersimpan (tidak diblokir).
8. **Scenario A**: ubah budget menjadi Rp300.000. Expected: used Rp150.000, remaining Rp150.000, usage 50%, total Rp850.000, net Rp350.000.
9. **Scenario B**: tambah pengeluaran Rp100.000 dari Cashless. Expected: Cash Rp125.000, Cashless Rp625.000, Total Rp750.000, Income Rp500.000, Expense Rp250.000, Net Rp250.000, remaining Rp50.000, usage 83,33%.
10. **Scenario C**: tambah pengeluaran Rp50.000 dari Cashless. Expected: Cash Rp125.000, Cashless Rp575.000, Total Rp700.000, Expense Rp300.000, Net Rp200.000, remaining Rp0, usage 100%.
11. **Scenario D**: tambah pengeluaran Rp50.000 dari Cashless. Expected: Cash Rp125.000, Cashless Rp525.000, Total Rp650.000, Income Rp500.000, Expense Rp350.000, Net Rp150.000, overbudget Rp50.000, usage 116,67%.
12. **Scenario E**: hapus pengeluaran Scenario D Rp50.000 dari detail transaksi. Expected: Cash Rp125.000, Cashless Rp575.000, Total Rp700.000, Expense Rp300.000, Net Rp200.000, remaining Rp0, usage 100%.
13. **Scenario F**: ubah budget kembali Rp500.000. Expected: Expense Rp300.000, remaining Rp200.000, usage 60%, total tetap Rp700.000.
14. **Monthly report**: buka Keuangan -> Laporan bulanan (atau `/report`). Expected: Pemasukan +Rp500.000, Pengeluaran -Rp150.000, Selisih bersih +Rp350.000, tanpa angka saldo saat ini yang disebut saldo akhir bulan. Navigasi bulan sebelumnya/berikutnya dan Bulan ini berfungsi.
15. **Income/expense chart**: grafik mingguan menampilkan 5 bucket tanggal 1-7, 8-14, 15-21, 22-28, 29-akhir bulan (Desember), legend Pemasukan/Pengeluaran dengan nominal total, daftar nilai eksak di bawah grafik, bukan hanya warna. Pada fixture, pemasukan Rp500.000 berada di bucket yang memuat tanggal transaksi fixture.
16. **Category breakdown**: rincian menampilkan Makan Rp100.000 (66,67%) lalu Transport Rp50.000 (33,33%), urut terbesar, total Rp150.000.
17. **Archived category**: arsipkan kategori Makan (Kelola kategori -> Makan -> Arsipkan). Expected: di laporan, Makan tetap muncul dengan label `(diarsipkan)` dan nominal Rp100.000; tidak hilang.
18. **Empty report**: pilih bulan tanpa transaksi (mis. bulan lalu sebelum ada data). Expected: summary Rp0, teks kosong jelas, grafik kosong, breakdown kosong, tombol Catat transaksi; tidak ada NaN/Infinity atau crash.
19. **Transfer exclusion**: catat transfer Cash -> Cashless pada periode fixture. Expected: pemasukan, pengeluaran, net, budget used, breakdown, dan grafik tidak berubah; total saldo tetap.
20. **Opening balance exclusion**: ubah saldo awal Cash/Cashless (halaman Saldo awal). Expected: laporan tidak menambah pemasukan/pengeluaran/budget usage; hanya saldo dompet saat ini yang berubah.
21. **Perubahan transaksi lintas bulan**: edit satu pengeluaran dari Desember ke Januari. Expected: laporan Desember berkurang dan laporan Januari bertambah; budget usage/remaining kedua bulan berubah sesuai; grafik kedua bulan berubah.
22. **Failed save**: Pengaturan -> "Simulasikan gagal simpan berikutnya", lalu simpan anggaran. Expected: error tampil, isian nominal tetap utuh, tidak ada snackbar sukses, tidak navigasi; tekan Simpan lagi atau `Coba lagi` berhasil tanpa membuat anggaran ganda.
23. **Draft recovery**: setelah gagal simpan, ubah/ketik nominal lagi; isian tidak hilang dan dapat disimpan ulang.
24. **Retry tanpa duplikasi**: setelah gagal lalu retry, hanya ada satu anggaran untuk periode tersebut (bukan dua).
25. **Tidak ada false success snackbar**: snackbar `Anggaran ... tersimpan` hanya muncul setelah simpan sukses.
26. **Integrasi Beranda dan Keuangan**: buat/ubah anggaran di Anggaran -> kembali ke Beranda dan Keuangan; persentase, bar, sisa/kelebihan, dan status di Beranda serta Keuangan sama dengan layar Anggaran.
27. **Light/dark/system theme**: ulangi Budget, Anggaran, Laporan, grafik, breakdown, overbudget di ketiga mode; semua teks terbaca, tidak ada warna hilang.
28. **Font scaling**: uji 100%, 130%, 160%, 200% pada layar Anggaran, Form anggaran, Laporan; tidak ada teks terpotong atau overflow horizontal.
29. **Nominal panjang**: uji nominal besar (mis. Rp999.999.999.999) pada batas, breakdown, dan grafik; semua nominal dapat dibaca.
30. **Keyboard**: buka form anggaran, ketik nominal dengan keyboard numerik, tombol Simpan tetap dapat dicapai dengan gulir; tidak tertutup keyboard.
31. **Android back**: pada form anggaran yang sudah diubah, back memunculkan konfirmasi; Batal tetap mengedit; Keluar tanpa menyimpan membuang draft. Pada layar lain back kembali ke layar sebelumnya.
32. **Safe area**: header, konten, dan bottom area tidak tertutup notch/navigation bar.
33. **Smoke test 14/14**: Profil -> Diagnostik pengembangan -> Buka smoke test core; semua 14 check PASS.

Screenshot belum diserahkan. Physical Android QA M4C belum dikonfirmasi; gunakan hasil checklist ini untuk mengisi status final.

## 15. Decision Register dan Known Limitations

| ID | Topik | Keputusan Sesi Ini | Status / Tindak Lanjut |
| --- | --- | --- | --- |
| D-1 | Historical balance policy (saldo historis per tanggal) | Tidak diubah. Domain hanya memvalidasi proyeksi saldo akhir; backdated transaction tetap diizinkan selama saldo akhir non-negatif. Laporan native tidak menampilkan saldo historis akhir bulan. | Perlu keputusan produk/architectural review (terkait OQ-06). Jangan implementasi diam-diam. |
| D-2 | Transfer edit/hapus dan catatan transfer | Tidak didukung karena shared command belum menyediakan `updateTransfer`/`deleteTransfer` dan `TransferInput` belum memiliki `note`. Tidak dibuat workaround transaksi income/expense. | Menunggu putusan scope berikutnya; detail transfer tetap read-only. |
| D-3 | Ambang "mendekati batas" 80% | Tidak diterapkan. PRD BUD-01..07 hanya mendefinisikan keadaan terlampaui. | Usulan UX masa depan bila disetujui; saat ini hanya status faktual. |
| D-4 | Hapus/nonaktifkan anggaran | Tidak dibuat karena `saveBudget` hanya create/update. | Dapat ditambahkan nanti bila domain command disetujui. |
| D-5 | Anggaran per kategori/rollover/recurring | Tidak dibuat (OQ-08 belum diputuskan; PRD MVP BUD-02 menganjurkan satu anggaran total per bulan). | Menunggu keputusan produk. |
| D-6 | Granularitas grafik tren | Mingguan dalam bulan terpilih (tanggal 1-7, 8-14, 15-21, 22-28, 29-akhir bulan), tanpa dependency chart baru. | Dapat ditinjau bila ingin harian atau multi-bulan. |
| D-7 | Nilai anggaran nol | Ditolak mengikuti shared `parseAmount` default dan web prototype; `budgetUsage` tetap aman bila data lama berlimit 0 (persentase 0, status `Batas anggaran Rp0`). | - |

Known limitations / NOT TESTED (tetap):
- Physical Android QA M4C: **WAITING USER VERIFICATION**.
- APK mandiri dan Gradle build.
- Firebase Authentication produksi.
- Google Sign-In.
- SQLite persistence (memory adapter development; data hilang saat aplikasi ditutup).
- Firestore Security Rules.
- Firestore synchronization.
- Android notifications.
- TalkBack.
- Lint.
- iOS.
- Screenshot M4A/M4B/M4C belum diserahkan.
- Edit/hapus transfer dan catatan transfer.
- Saldo historis per periode.

## 16. Delivery Gate M4C

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Budget management berfungsi | PASS (automated + static) | `m4c.test.ts` create/update/duplicate/ownership/period/validation; `/budget`, `/budgetForm` |
| Budget progress akurat | PASS (automated) | Scenario A-F; `budgetUsage` + `budgetProgress`; `percentActual` 116,67% pada Scenario D |
| Overbudget warning berfungsi | PASS (automated + static) | `BudgetProgressCard` `StatusTag` `Anggaran terlampaui`, teks `Terlampaui Rp...`, bar tetap 0-100; Scenario D; Beranda & Keuangan memakai status teks |
| Monthly financial report berfungsi | PASS (automated + static) | `/report`, `monthlyReportData`, `MonthlyReportSummary`; test Scenario & boundary |
| Grafik sesuai data aktual | PASS (automated untuk data/helper; rendering manual pending) | `weeklyTrendOfMonth`, `FinancialTrendChart`; total bucket = total bulanan; tanpa data hardcoded |
| Category breakdown akurat | PASS (automated) | `expenseCategoryBreakdown`; total breakdown = total expense; archived/missing tests |
| Transfer dan opening balance dikecualikan | PASS (automated) | `transfer exclusion`, `opening balance exclusion`, existing tests |
| Financial aggregates aman | PASS (automated) | `integrity.test.ts`: total, income, expense, category overflow; migration load guard |
| Ownership isolation terjaga | PASS (automated) | `selectors analytics owner-scoped`, `budget ownership`, `scopeState` |
| Failed save recovery berhasil | PASS (automated; UI runtime pending) | `failed budget save...`; `BudgetForm` mempertahankan draft dan hanya navigate setelah ok |
| Retry tidak menyebabkan duplikasi | PASS (automated) | `failed budget save...`, `double tap...`, `retry setelah update...` |
| Beranda dan Keuangan konsisten | PASS (automated + static) | `Home dan Finance konsisten...`; both screens import shared selectors |
| Seluruh baseline dan regression tests lulus | PASS | web 69/69; auth 15/15; mobile 123/123 (termasuk m4c-chart 10/10); smoke 14/14; boundary 135 file |
| Mobile TypeScript dan Expo Doctor lulus | PASS | `tsc --noEmit` exit 0; expo-doctor 20/20 |
| Android export berhasil | PASS | `entry-898ca929c7f27a98a93886541b36f604.hbc` 3.1 MB exit 0 (M4C.1) |
| Physical Android QA dikonfirmasi pengguna | **WAITING USER VERIFICATION** | Physical QA M4C pertama: 83/96 PASS, 13 belum dikonfirmasi (pending, bukan failed); checklist M4C.1 di `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 9-10 |
| Dokumentasi lengkap | PASS | report ini, audit, checkpoint, plan, inventory, QA report, README, design.md |
| Working tree bersih | PASS setelah commit final | `git status --short` kosong |

**Keputusan: WAITING USER VERIFICATION.** Implementasi M4C dan seluruh verifikasi otomatis lulus; GO M4C menunggu physical Android QA pengguna dan architectural review. M5 tidak dimulai sebelum M4C disetujui.

## 17. Rencana M5 (belum dimulai)

M5 (Authentication UI & Final QA) tetap pending approval:
- Login dan registrasi native, password visibility, validasi, error/loading/session state, production guard.
- Regression native UI menyeluruh.
- Firebase Authentication produksi dan Google Sign-In tetap tidak diimplementasikan pada Phase 6A.
- Menunggu persetujuan M4C sebelum dimulai.

## 18. Anti-Slop Delivery Gate (UI M4C)

Catatan M4C.1: keputusan dependency di bagian ini diperbarui; donut chart sekarang memakai `react-native-svg@15.16.0`. Grouped vertical bar chart tetap View + StyleSheet. Detail refinement: `PHASE6A_M4C_REFINEMENT_REPORT.md`.

Mode: `during` (global preference). Design Read: layar Anggaran dan Laporan untuk aplikasi keuangan pelajar native, mengikuti `design.md` dan layout M4B yang sudah disetujui, dial `ENERGY 2 / RHYTHM 2 / MOTION 1` (bukan redesign).

### Block 1 - Hard Gate (semua bukan yes)

- R-02 Copywriting: PASS - tidak ada karakter em dash pada file M4C baru; teks memakai hyphen/en dash yang sudah dipakai aplikasi, bahasa Indonesia.
- R-03 Mobile responsiveness: PASS (static) - `ScreenContainer` ScrollView, kolom grafik `flex: 1` + `minWidth: 0`, `AppText` tanpa `numberOfLines`, touch target `IconButton` 48 dan `AppButton` 52; runtime HP = WAITING USER VERIFICATION (bagian 14).
- R-17 Data & numbers: PASS - tidak ada statistik tanpa sumber; hanya angka transaksi aktual dari store/shared selector.
- R-18 Testimonials: PASS - tidak ada testimoni atau avatar fiktif.
- R-23 Visual assets: PASS - tidak membuat logo/avatar/foto/statistik karangan; fixture development berlabel Contoh dan hanya dimuat lewat Pengaturan.
- R-24 Navigation: PASS - semua tombol menuju route nyata (`/budget`, `/budgetForm`, `/report`, `/money`, `/new/transaction`) yang terdaftar di `_layout.tsx`.
- R-25 Color contrast: PASS (static) - seluruh warna memakai token `themeColors` yang sudah diverifikasi di `design.md` bagian 4.4; tidak ada hex hardcoded baru; status memakai teks + warna.
- R-26 Interactive elements: PASS - tidak ada tombol mati; setiap aksi memiliki handler nyata; tombol disabled saat `saving`; tidak ada placeholder button.
- R-27 UI states: PASS - empty state (belum ada anggaran, belum ada pengeluaran, periode kosong), loading/saving (root `LoadingState`, tombol loading, `StoreStatusBanner`), error (`ErrorState`/`StoreStatusBanner`), dirty exit, retry.
- R-28 FAQ: PASS (N/A) - tidak ada FAQ yang ditambahkan.
- R-32 Keyboard accessibility: PASS (static/automated) - kontrol native RN, `IconButton`/`AppButton` berlabel, `BackHandler` untuk dirty form, `ProgressBar` memiliki role/value; tidak ada `outline: none`.
- R-33 No file/CSS patching via script: PASS - seluruh perubahan ditulis langsung pada source; tidak ada script patch yang tersisa di repo.
- R-34 Every theme works: PASS (static) - semua komponen baru memakai `useTheme()` token light/dark/system; tidak ada warna hardcoded.
- R-35 Verify before deliver: PASS untuk automated/static - web 69/69, mobile 123/123, smoke 14/14, tsc 0, expo-doctor 20/20, expo export android 0, dev bundle HTTP 200; click-through fisik = WAITING USER VERIFICATION (bagian 14 dan `PHASE6A_M4C_REFINEMENT_REPORT.md` bagian 9-10).
- R-36 No fabricated claims: PASS - tidak ada klaim keamanan/kompatibilitas/statistik karangan; laporan membedakan automated, static, dan manual.
- R-37 Design direction: PASS - `design.md` tersedia; layout M4B dipertahankan; tidak ada redesign; tidak ada fallback steril.
- R-38 Real content or honest placeholder: PASS - belum ada laporan/grafik hardcoded; semua data dari transaksi aktual; fixture hanya development.
- R-39 Semantics & affordances: PASS - `AppButton`/`Pressable` native, label aksesibilitas pada kontrol ikon/progress/baris kategori/grafik, tidak ada ARIA yang bertentangan, motion tidak ditambahkan; N/A untuk elemen HTML (`lang`, `title`, landmark, `user-scalable`) karena target React Native.
- R-40 Performance mechanisms: PASS (N/A untuk media) - tidak ada `<img>`, `<video>`, `<iframe>`, third-party script, atau klaim skor Lighthouse/Web Vitals pada UI M4C.

### Block 2 - Purpose-Gate (teknik + alasan tertulis)

- R-01 Color/gradients: PASS - tidak ada gradient/glow baru; bar pemasukan memakai `colors.success`, pengeluaran `colors.primary`, overbudget `colors.danger` dengan label teks; alasan: membedakan seri dan status dengan token kontras.
- R-04 Icons: PASS - tidak ada ikon dekoratif baru; tidak memakai sparkle/star/magic/lightning/diamond/robot/orb.
- R-06 Typography: PASS - memakai skala `typography` existing (default sistem), tanpa monospace besar/uppercase tracking.
- R-07 Background: PASS - latar polos `colors.background`/`surface`, tanpa grid/dot/blueprint.
- R-08 Button arrows: PASS - tombol M4C berlabel teks tanpa panah dekoratif.
- R-09 Badges: PASS - `StatusTag` hanya untuk status fungsional (status anggaran, Contoh, arsip), bukan badge "AI Powered"/dekoratif; tanpa glow.
- R-10 Glassmorphism: PASS - tidak dipakai.
- R-12 Shadow: PASS - tidak menambah shadow/elevasi; `AppCard` default elevation none.
- R-13 Glow: PASS - tidak dipakai.
- R-14 Feature cards: PASS - tidak ada grid kartu fitur identik; kartu adalah bagian data dengan hierarki berbeda (ringkasan, anggaran, grafik, breakdown).
- R-19 Animations: PASS - tidak ada animasi baru; hanya state pressed/selected native, sesuai MOTION 1.
- R-22 Illustrations: PASS - tidak ada ilustrasi generik/3D blob.

### Block 3 - Liveliness (semua yes)

- Dials explicit: YES - ENERGY 2 / RHYTHM 2 / MOTION 1, mengikuti aplikasi existing dan bukan redesign.
- Konsisten dengan dial: YES - halaman Anggaran dan Laporan memiliki blok berbeda (selector, ringkasan, progress, grafik, breakdown) dengan ritme seragam sesuai komponen design system.
- Focal point per screen: YES - periode + ringkasan anggaran/laporan menjadi fokus utama; aksi berada di bawah data.
- Whitespace struktural: YES - jarak antar seksi memakai `spacing` dan `ScreenContainer` `gap: 16`, bukan ruang sisa acak.
- Satu aksen yang disengaja: YES - aksen `primary` untuk aksi/progress, `success` hanya untuk pemasukan, `danger` hanya untuk error/overbudget.
- Identity motif: YES - header datar + kartu `AppCard` + angka Rupiah tabular + label status teks, konsisten dengan M4A/M4B.
- Design Read dinyatakan sebelum implementasi: YES - mengikuti `design.md` dan layout M4B yang sudah user-approved; hasil tersalin di atas.

### Block 4 - Craftsmanship & Quality Locks (semua bukan yes)

- C-1 Intentionality: PASS - alasan setiap keputusan ada di laporan bagian 7-10 dan audit bagian 15 (tanpa dependency chart karena kebutuhan batang sederhana, bucket mingguan karena layar bulanan, status hanya faktual karena PRD tidak punya ambang 80%).
- C-2 Functional completeness: PASS - semua kontrol/aksi berfungsi atau disabled saat saving; tidak ada tombol placeholder.
- C-3 Content-driven composition: PASS - setiap bagian menjawab kebutuhan PRD BUD/REP (batas, terpakai, sisa/kelebihan, ringkasan, breakdown, grafik).
- C-4 Resilience: PASS (static/automated) - empty/no budget/zero expense/tepat 100%/overbudget/error/saving/dirty exit/retry; tema token; keyboard-aware.
- C-5 Evidence over claims: PASS - angka dari transaksi aktual; tidak ada testimoni/statistik fiktif.
- R-05 Layout & page structure: PASS - tidak memakai template hero+cards, "How It Works" 3 langkah, pricing 3 kolom, bento, terminal palsu; struktur mengikuti inventaris layar keuangan existing.
- R-11 Border radius: PASS - memakai token radius existing (`card`, `input`, `tag`, `full` hanya untuk progress/ikon); tidak semua elemen pill.
- R-15 CTA: PASS - "Atur anggaran", "Edit anggaran", "Kelola anggaran", "Catat transaksi", "Laporan bulanan", bukan CTA generik.
- R-16 Copywriting: PASS - tidak ada buzzword "AI Powered"/"Seamless"/"Revolutionary"/"Cutting Edge" dll.; teks spesifik dan operasional.
- R-20 Visual identity: PASS - identitas ManxTask (light putih-biru, dark navy, header datar, `AppCard`) dipertahankan.
- R-21 Dark mode: PASS (static) - `useTheme` + token light/dark untuk semua komponen baru; `ThemeSwitcher` existing tetap system/light/dark.
- R-29 Color palette: PASS - hanya memakai token palette existing; tidak ada penambahan warna non-token.
- R-30 No clone of popular products: PASS - mengikuti design system ManxTask, bukan meniru Linear/Vercel/Stripe/Notion.
- R-31 Every decision has a reason: PASS - alasan satu baris untuk setiap keputusan utama tercatat di laporan bagian 7-10 dan audit bagian 15.
