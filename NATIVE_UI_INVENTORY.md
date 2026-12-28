# NATIVE_UI_INVENTORY.md

Tanggal: 24 Desember 2026
Status M1/M2: **GO** - pengguna menyelesaikan physical Android QA 28/28 PASS dan smoke test 14/14 PASS (24 Desember 2026). Visual review berdasarkan konfirmasi pengguna, bukan inspeksi screenshot independen; detail perangkat/screenshot belum dicatat.
Status M3A: **GO (USER-VERIFIED PASS)** - Physical Android QA 51/51 PASS, task regression 16/16, error handling/data recovery 7/7, smoke 14/14 (Redmi 10C, Android 13, Expo Go 58.0.7).
Status M3B: **GO (USER-VERIFIED PASS)** - Physical Android QA 73/73 PASS, native regression 46/46, smoke 14/14 (Redmi 10C, Android 13, Expo Go 58.0.7); tidak ada bug/catatan tambahan; visual review berdasarkan konfirmasi pengguna, bukan inspeksi screenshot independen.
Status M4A: **GO (USER-VERIFIED PASS)** - Physical Android QA 68/68 PASS, native regression 60/60, smoke 14/14, akumulasi Phase 6A 220/220 (Redmi 10C, Android 13, Expo Go 58.0.7).
Status M4B: **GO (USER-VERIFIED PASS)** - Physical Android QA 101/101 PASS, native regression 79/79, smoke 14/14, akumulasi Phase 6A 321/321 (Redmi 10C, Android 13, Expo Go 58.0.7); tidak ada bug/catatan tambahan; screenshot belum diserahkan.
Status M4C: **GO development milestone** - M4C.3 emulator-verified di MuMuPlayer (207 automated PASS, 0 FAIL, 25 visual item PASS via inspeksi vision). Historical physical QA M4C pertama tetap 83/96 PASS, 13 pending. Detail: `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`, `PHASE6A_FINAL_REPORT.md`.
Status M4C.3/M5 (27 Desember 2026): **M4C.3 selesai dan GO development milestone; M5 auth UI + branding selesai dan emulator-verified di MuMuPlayer** (auth E2E 38 PASS, targeted regression 13 PASS, 0 FAIL). Primary QA device: MuMuPlayer `127.0.0.1:16384`. Auth native: `/auth/login`, `/auth/register`, `/auth/forgot-password`; `BrandLogo` resmi; `Stack.Protected` guard + `redirectTo`; ADB exclusive per-device lock (`mobile/e2e/adb/deviceLock.mjs`, 7/7 tests PASS). Detail: `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`, `PHASE6A_M5_REPORT.md`, `BRAND_GUIDELINES.md`, `PHASE6A_FINAL_REPORT.md`.
Status Phase 6B (27 Desember 2026): M1 Functional Gap Audit selesai di branch `phase-6b/native-feature-integration`; M2-A (S-23 profile setup + device-scoped theme), M2-B (filter pelajaran pada daftar Tugas), dan M2-C (pending operations + storage issue state + logout warning) selesai dan terverifikasi di MuMuPlayer.
Status Phase 6B M3 (28 Desember 2026): M3 Cross-Feature Integration selesai dan terverifikasi di MuMuPlayer (E2E final `2026-12-28T10-24-15-796Z`: 70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error pada `gitHead 392d54c`, `dirty=false`; unit test mobile 203/203 termasuk `crossFeature.test.ts` 8 tes). M4 dan M5 belum dimulai; tidak ada tag `phase-6b-complete`.
Lihat `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_CHECKPOINT.md`, `PHASE6B_M2_REPORT.md`, `PHASE6B_M3_REPORT.md`.
Sumber audit: `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `prompt_generate_ui.md`, prototipe web `src/App.tsx` dan `src/screens/*`, mobile `mobile/src/**`.

## 1. Ringkasan inventaris layar

Total entri yang diinventarisasi: 29 (26 layar web fungsional + 1 bottom tab shell native + 1 auth guard web + 1 smoke test development-only). Status 27 Desember 2026: M1/M2, M3A, M3B, M4A, M4B GO; M4C.3 GO development milestone; M5 auth UI + branding selesai (emulator-verified MuMuPlayer); Phase 6A recommended GO development milestone, physical APK validation tetap release gate. Detail: `PHASE6A_FINAL_REPORT.md`.

| Screen ID | Nama layar | Route | Modul | Referensi web | Komponen dibutuhkan | Data source | UI states | Milestone | Implementation status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NAV-01 | Bottom tab shell | `(tabs)` layout | Navigasi | `BottomNav.tsx`, `App.tsx` | `Tabs`, `AppTabBar` (custom), `BottomSheet`, `Ionicons`, safe area | `usePathname`, `useRouter` | 4 tab aktif/nonaktif, action sheet terbuka/tertutup, back button | M2 | SELESAI (M2) |
| S-01 | Beranda | `/` | Beranda | `HomeScreen.tsx` | `AppText`, `AppCard`, `SectionHeader`, `StatusTag`, `ProgressBar`, `AppTabBar`, `DevModeBanner`, `Snackbar` | `useNativeStore().state` + `nextClass`, `subjectName`, `activeTasks`, `sortTasks`, `walletBalances`, `balanceOf`, `transactionsOfMonth`, `sumByType`, `budgetUsage`, `classesForDay`, `toggleTaskDone`, `formatDateLong`, `greeting`, `monthKey`, `monthLabel`, `formatRupiah`, `formatDateShort`, `formatTime`, `isOverdue`, `timeKey` | Loading, empty, berisi data contoh, saving, error commit, snackbar sukses/gagal, dark/light/system, font scaling | M2 | SELESAI (M2) |
| S-02 | Profil dan pengaturan | `/settings` | Profil | `ProfileScreens.tsx` (`ProfileScreen`), `ThemeScreen` | `ScreenContainer`, `AppCard`, `AppText`, `ThemeSwitcher`, `AppButton`, `Alert`, `Ionicons`, `StatusTag`, `ErrorState` | `useNativeStore()` (`user`, `hasDemoData`, `seedDemo`, `removeDemo`, `storageStatus`, `storageMode`, `pendingOperationCount`, `hasPendingSaveRetry`, `retrySave`, `signOut`, dev fault actions), `useTheme()` | Mode development, data contoh aktif/tidak, error, snackbar, tema system/light/dark, pending count per akun, notice memori/belum persisten, dialog logout (normal/ada pending/saving/save gagal), diagnostik dev | M2 + 6B M2-A + 6B M2-C | SELESAI: identitas, tipe profil, edit profil (S-23), tema device-scoped, data contoh, kartu `Penyimpanan dan sinkronisasi` (mode aktual, pending count owner-scoped, cloud sync belum tersedia, notice memori/belum persisten), logout warning, diagnostik dev + fault injection |
| S-03 | Daftar tugas | `/tasks` | Tugas | `TasksScreen.tsx` | `ScreenContainer`, `ChoiceChip`, `BottomSheet`, `SubjectOptionRow`, `IconButton`, `SectionList`, `TaskRow`, `EmptyState`, `AppTabBar` | `groupTasksForList(state, filter, subjectFilter)`, `taskSubjectFilterOptions`, `isTaskSubjectFilterAvailable`, `resolveTaskSubjectFilter`, `activeTasks`, `sortTasks`, `toggleTaskDone`, `subjectName`, `subjectTerms` | Empty, filter kosong (subject/status), sheet filter (semua/tanpa/aktif/arsip), loading, error, saving, completed/uncompleted, terlambat | M3A + 6B M2-B | GO (USER-VERIFIED PASS) + M2-B: filter pelajaran type-safe (stable subject ID), draft/applied, archived, reset, account isolation; E2E M2-B main/responsive |
| S-04 | Detail tugas | `/taskDetail?id=` | Tugas | `TaskDetailScreen.tsx` | `ScreenContainer`, `AppCard`, `AppText`, `StatusTag`, `IconButton`, `AppButton`, `Alert` konfirmasi | `findTaskForDetail` (`findOwned`), `toggleTaskDone`, `deleteTask`, `subjectName` | Loading, not found/invalid/cross-owner, error, saving | M3A | GO (USER-VERIFIED PASS) |
| S-05 | Tambah/edit tugas | `/new/task` dan `/new/task?id=` | Tugas | `TaskFormScreen.tsx` | `TaskForm` reusable, `AppInput`, `SelectField`, `BottomSheet`, `ChoiceChip`, date/time picker native, `AppButton` | `createTask`, `updateTask`, `activeSubjects`, `taskSubjectOptions`, `validateTaskDraft`, `nativeIdGenerator` | Empty validation, deadline validation, priority validation, archived subject, error, saving, retry-safe draft ID, dirty exit confirmation | M3A | GO (USER-VERIFIED PASS) |
| S-06 | Jadwal | `/schedule` | Jadwal | `ScheduleScreens.tsx` (`ScheduleScreen`) | `ScreenContainer`, segmented Harian/Mingguan, week strip, `ScheduleRow`, `IconButton`, `AppButton`, `AppTabBar` | `classesForDay`, `nextClass`, `subjectName`, `formatDateLong`, `formatDateShort`, `dayName`, `weekDates`, `dateChipParts`, `isSameLocalDate`, `weekRangeLabel`, `addDays` | Empty global, empty per hari, loading, error, saving, hari ini/mingguan, navigasi minggu | M3B | GO (USER-VERIFIED PASS) |
| S-07 | Detail jadwal | `/classDetail?id=` | Jadwal | `ClassDetailScreen` | `ScreenContainer`, `AppCard`, `AppText`, `StatusTag`, `AppButton`, `IconButton`, `Alert` konfirmasi | `findClassForDetail` (`findOwned`), `deleteClass`, `subjectName`, `collisions`, `weekdayName`, `formatReminderLabel` | Loading, not found/invalid/cross-owner, archived subject, benturan, error, saving | M3B | GO (USER-VERIFIED PASS) |
| S-08 | Tambah/edit jadwal | `/new/class` dan `/new/class?id=` | Jadwal | `ClassFormScreen` | `ScheduleForm`, `SelectField`, `BottomSheet`, `SubjectOptionRow`, `ChoiceChip`, `PickerField`, `AppCheckbox`, `AppButton` | `createClass`, `updateClass`, `taskSubjectOptions`, `validateScheduleDraft`, `collisions`, `scheduleReminderChoices`, `nativeIdGenerator` | Validation, collision acknowledge, archived subject, reminder, error, saving, retry-safe draft ID, dirty exit confirmation | M3B | GO (USER-VERIFIED PASS) |
| S-09 | Daftar mata pelajaran | `/subjects` | Profil/Tugas/Jadwal | `SubjectsScreen` | `ScreenContainer`, `AppCard`, `AppText`, `StatusTag`, `EmptyState`, `SectionHeader`, `IconButton` | `activeSubjectList`, `archivedSubjectList`, `subjectTerms` | Active/archived, empty, error, loading, saving | M3B | GO (USER-VERIFIED PASS) |
| S-10 | Tambah/edit mata pelajaran | `/subjectForm?id=` | Profil/Tugas/Jadwal | `SubjectFormScreen` | `SubjectForm`, `AppInput`, `AppButton`, `AppCard`, `StatusTag`, `ErrorState`, `Alert` konfirmasi | `createSubject`, `updateSubject`, `toggleSubjectArchive`, `deleteSubject`, `subjectUsage`, `validateSubjectDraft` | Validation, active/archived, used/unused, error, saving, dirty exit confirmation | M3B | GO (USER-VERIFIED PASS) |
| S-11 | Keuangan | `/money` | Keuangan | `MoneyScreens.tsx` (`MoneyScreen`) | `ScreenContainer`, `WalletBalanceCard`, `FinanceSummaryCard`, `MonthSelector`, `ProgressBar`, `TransactionRow`, `SectionHeader`, `StatusTag` | `walletBalances`, `balanceOf`, `budgetUsage`, `transactionsOfMonth`, `sumByType`, `monthKey`, `monthLabel`, `formatRupiah`, `formatSigned`, `walletSetupFor` | Empty, loading, error, overbudget, read-only budget, demo label, period prev/next | M4A | GO (USER-VERIFIED PASS) |
| S-12 | Transfer antar-dompet | `/transfer` | Keuangan | `TransferScreen` | Wallet selector, amount input, preview saldo, `AppButton` | `transferWallet`, `walletBalances`, `validateTransfer`, `nativeIdGenerator` | Validation, insufficient balance, error, saving, retry-safe | M4B | GO (USER-VERIFIED PASS) |
| S-13 | Saldo awal | `/opening` | Keuangan | `OpeningBalanceScreen` | `CurrencyInput`, `PickerField`, `AppButton`, `StatusTag`, `AppText` | `saveOpeningBalance`, `walletSetupFor`, `validateOpeningBalanceDraft`, `parseAmount` | Validation, error, saving, retry, dirty exit | M4A | GO (USER-VERIFIED PASS) |
| S-14 | Riwayat transaksi | `/transactions` | Keuangan | `TransactionsScreen` | `ScreenContainer`, `MonthSelector`, `ChoiceChip`, `SectionList`, `TransactionRow`, `EmptyState` | `buildHistoryItems`, `filterHistoryItems`, `groupHistoryByDate` | Empty period, no-match filter, grouping tanggal, transfer distinct | M4A | GO (USER-VERIFIED PASS) |
| S-15 | Catat/edit transaksi | `/new/transaction` dan `/new/transaction?id=` | Keuangan | `TransactionFormScreen` | `TransactionForm`, `CurrencyInput`, `SelectField`, `BottomSheet`, `ChoiceChip`, `PickerField`, `AppButton` | `createTransaction`, `updateTransaction`, `transactionCategoryOptions`, `validateTransactionDraft`, `nativeIdGenerator` | Validation, insufficient balance, archived category, error, saving, retry-safe draft ID, dirty exit | M4B | GO (USER-VERIFIED PASS) |
| S-16 | Detail transaksi | `/transactionDetail?id=` | Keuangan | `TransactionDetailScreen` | `ScreenContainer`, `AppCard`, `AppText`, `StatusTag`, `TransactionTypeTag`, `AppButton`, icons | `findFinanceDetail` (`findOwned`), `deleteTransaction`, `categoryName`, `walletLabel`, `formatRupiah`, `formatSigned` | Read-only transfer, transaction edit/delete, archived category, invalid/cross-owner, delete rejected on invalid balance | M4A + M4B | GO (USER-VERIFIED PASS) |
| S-17 | Kelola kategori | `/categories` | Keuangan | `CategoriesScreen` | `ScreenContainer`, `AppCard`, `SectionHeader`, `StatusTag`, `EmptyState`, `IconButton` | `activeCategoriesByType`, `archivedCategoriesByType`, `categoryUsageCount` | Active/archived, empty, error, loading, saving | M4B | GO (USER-VERIFIED PASS) |
| S-18 | Tambah/edit kategori | `/categoryForm?id=` | Keuangan | `CategoryFormScreen` | `CategoryForm`, `AppInput`, `ChoiceChip`, `AppButton`, `AppCard`, `StatusTag`, `Alert` konfirmasi | `createCategory`, `updateCategory`, `removeOrArchiveCategory`, `validateCategoryDraft` | Validation, active/archived, used/unused, type mismatch, error, saving, dirty exit | M4B | GO (USER-VERIFIED PASS) |
| S-19 | Anggaran | `/budget` | Keuangan | `BudgetScreen` | `ScreenContainer`, `MonthSelector`, `BudgetProgressCard`, `CategoryBreakdownChart` (donut), `AppButton` | `budgetUsage`, `budgetProgress`, `monthlySummary`, `expenseCategoryBreakdown` | Empty, loading/saving, overbudget, tepat 100%, no expense, period prev/next/Bulan ini | M4C | GO development milestone (M4C.3 emulator-verified MuMuPlayer: 207 PASS, 0 FAIL, 25 visual PASS)
| S-20 | Form anggaran | `/budgetForm` | Keuangan | `BudgetFormScreen` | `BudgetForm`, `CurrencyInput`, `StatusTag`, `ErrorState`, `AppButton` | `validateBudgetDraft`, `saveBudget`, `budgetFor` | Validation, existing/new, failed save + draft recovery, dirty exit, saving | M4C | GO development milestone (M4C.3 emulator-verified MuMuPlayer: 207 PASS, 0 FAIL, 25 visual PASS)
| S-21 | Laporan bulanan | `/report` | Keuangan | `ReportScreen` | `MonthSelector`, `MonthlyReportSummary`, `BudgetProgressCard`, `FinancialTrendChart` (grouped vertical bars), `CategoryBreakdownChart` (donut) | `monthlyReportData` (`monthlySummary`, `budgetUsage`, `budgetProgress`, `expenseCategoryBreakdown`, `weeklyTrendOfMonth`) | Empty bulan, no budget, overbudget, archived/missing category, period prev/next/Bulan ini, dev diagnostics | M4C | GO development milestone (M4C.3 emulator-verified MuMuPlayer: 207 PASS, 0 FAIL, 25 visual PASS)
| S-22 | Login/registrasi | `/auth/login`, `/auth/register`, `/auth/forgot-password` (native) | Auth | `AuthScreen.tsx` | `BrandLogo`, `AuthHeader`, `AppInput`, `PasswordInput`, `AppButton`, `AppCard`, `ErrorState`, `ScreenContainer` | `useNativeStore().auth` (`signIn`/`signUp`/`resetPassword`), `mapAuthError`, `validateLoginDraft`/`validateRegisterDraft`/`validateForgotDraft` | Initial belum masuk, validation, loading, error kredensial, session expired, toggle password, reset dicatat (email belum dikirim) | M5 | SELESAI development milestone (emulator-verified MuMuPlayer: auth E2E 38 PASS, targeted regression 13 PASS); Firebase produksi dan Google Sign-In di luar scope 6A |
| S-23 | Profil awal | `/profileSetup` | Profil | `ProfileSetupScreen` | Name, student type, email display | `saveProfile` | Validation, error, saving | 6B M2-A | SELESAI development milestone: `/profileSetup` native (nama wajib + tipe Mahasiswa/Siswa), redirect akun belum lengkap, edit dari `/settings`; E2E M2-A 38 PASS |
| S-24 | Pengaturan tema (detail) | `/theme` | Profil | `ThemeScreen` | Tiga opsi radio dengan contoh permukaan | `ThemeProvider.setPreference` | 3 pilihan | M2 | DIGABUNG ke `/settings` (M2); M2-A: device-scoped `ThemeProvider` + `DevicePreferencesRepository` (memory, Phase 7A persistent) |
| S-25 | Pengingat | `/reminders` | Profil | `ReminderScreen` | Izin notifikasi, preferensi | `settings.remindersEnabled`, `settings.notificationPermission` | Belum diizinkan, ditolak, aktif | M5/later | BELUM; notifikasi Android di luar scope Phase 6A |
| S-26 | Sinkronisasi | `/sync` | Profil | `SyncScreen` | Status pending/synced | `pendingCount` | Belum terhubung, pending | M5/later | BELUM; Firestore sync di luar scope |
| S-27 | Auth Emulator/guard produksi (web) | n/a | Auth | `auth/index.ts`, `AuthScreen.tsx` | `ErrorState` | `resolveAuthConfig`, `createConfigErrorAuth` | Configuration error | Tidak berubah (web); native guard ada di `_layout.tsx` (`__DEV__ ? NativeStoreProvider : ProductionGuard`) | NOT TESTED produksi |
| S-28 | Smoke test shared core (dev-only) | `/smoke` | Development | `mobile/src/dev/smokeCore.ts` (Phase 5C) | `ScreenContainer`, `AppCard`, `AppText`, `AppButton`, `ThemeSwitcher`, `AppInput`, `PasswordInput`, `IconButton` | `runCoreSmoke(nativeIdGenerator, ...)`, `collectRuntimeFacts`, `useNativeStore().notify` | 14 checks PASS/FAIL, runtime facts, tema aktif | M2/5C | SELESAI (dev-only; produksi redirect ke Beranda) |
| S-29 | Probe grafik (dev-only) | `/chartProbe` | Development | `chartProbe.tsx` | Probe A View bars, Probe B Svg Circle, Probe C donut 50/30/20, `onLayout` sizes | `donutSegments` | Development-only, production guard `__DEV__` | M4C.2 | GO development milestone (dev-only; M4C.3 emulator-verified) |

## 2. Komponen existing di mobile (Phase 5C)

| Komponen | File | Status | Catatan Phase 6A |
| --- | --- | --- | --- |
| `ThemeProvider` + `useTheme` | `mobile/src/theme/ThemeProvider.tsx` | Tersedia | Source of truth: shared tokens (`themeColors`, `typography`, `spacing`, `radius`, `componentSize`, `elevation`, `resolveTheme`), preferensi `system`/`light`/`dark` |
| `ScreenContainer` | `mobile/src/components/ScreenContainer.tsx` | Tersedia | Safe area, header datar (title, back, headerRight), `DevModeBanner`, scroll/keyboard-aware, padding responsif 16/20 |
| `AppText` | `mobile/src/components/AppText.tsx` | Tersedia | 8 varian `typography`, 13 warna semantik; font scaling default aktif |
| `AppButton` | `mobile/src/components/AppButton.tsx` | Tersedia | primary/secondary/destructive/ghost, minHeight 52, disabled, loading, label dapat membungkus |
| `IconButton` | `mobile/src/components/IconButton.tsx` | Tersedia | 48x48 minimum, `accessibilityLabel` wajib, varian ghost/surface/primary/danger |
| `AppCard` | `mobile/src/components/AppCard.tsx` | Tersedia; akan ditambah mode pressable | Surface, radius card, border subtle, elevation token |
| `AppInput` | `mobile/src/components/AppInput.tsx` | Tersedia | Label, minHeight 52, focus/error border, error text, helper, disabled, right accessory |
| `PasswordInput` | `mobile/src/components/PasswordInput.tsx` | Tersedia | secureTextEntry + toggle aksesibel |
| `LoadingState` | `mobile/src/components/LoadingState.tsx` | Tersedia | ActivityIndicator + label, role progressbar |
| `EmptyState` | `mobile/src/components/EmptyState.tsx` | Tersedia | Judul + pesan |
| `ErrorState` | `mobile/src/components/ErrorState.tsx` | Tersedia | Role alert, danger, aksi opsional |
| `Snackbar` | `mobile/src/components/Snackbar.tsx` | Tersedia | Global dari `NativeStoreProvider`, `accessibilityLiveRegion="polite"`, di atas tab bar |
| `BottomSheet` | `mobile/src/components/BottomSheet.tsx` | Tersedia | Modal transparan, scrim 40/60%, role dialog, `onRequestClose` Android back, safe area |
| `ThemeSwitcher` | `mobile/src/components/ThemeSwitcher.tsx` | Tersedia | Radio system/light/dark dengan label |
| `DevModeBanner` | `mobile/src/components/DevModeBanner.tsx` | Tersedia | Label memory mode hanya saat `__DEV__` |

## 3. Komponen baru yang benar-benar dibutuhkan (M2)

| Komponen | Alasan |
| --- | --- |
| `SectionHeader` | Judul seksi + aksi teks ("Lihat semua", "Jadwal") dengan target 48 dp dan role header/button yang konsisten |
| `StatusTag` | Label status (Contoh, Terlambat, prioritas, overbudget) memakai pasangan warna token yang kontras, bukan warna saja |
| `ProgressBar` | Menampilkan persentase anggaran dengan `role="progressbar"`, `accessibilityValue`, dan track/fill token |
| `TaskRow` | Baris tugas reusable (checkbox 48 dp, judul, metadata tenggat/pelajaran, status, label Contoh/Terlambat) untuk Beranda dan nanti M3 |
| `AppCard` (mode `onPress`) | Kartu ringkasan dapat ditekan dengan `Pressable`, `accessibilityRole="button"`, pressed state surfaceMuted |

Komponen yang belum dibutuhkan (ditunda ke M4/M5): `ConfirmDialog`, `FormSection`, `MonthPicker`, `WalletCard`, `TransactionRow`, `ProgressBuffer`, `AuthForm`.

Komponen M3A yang sudah ditambahkan: `ChoiceChip` (chip pilihan tunggal 48 dp) dan `SelectField` (field pemicu pemilih mata pelajaran). Lihat `PHASE6A_M3A_REPORT.md`.

Komponen M3B yang sudah ditambahkan: `PickerField` (field pembuka date/time picker native), `AppCheckbox` (checkbox 48 dp), `SubjectOptionRow` (baris radio subjek di BottomSheet), `ScheduleRow` (baris agenda jadwal). Lihat `PHASE6A_M3B_REPORT.md`.

Komponen M4A yang sudah ditambahkan: `WalletBalanceCard`, `FinanceSummaryCard`, `TransactionRow`, `TransactionTypeTag`, `CurrencyInput`, `MonthSelector`. Lihat `PHASE6A_M4A_REPORT.md`.

Komponen M4C yang sudah ditambahkan: `BudgetProgressCard`, `MonthlyReportSummary`, `FinancialTrendChart` (M4C.1: grouped vertical bar chart), `CategoryBreakdownChart` (M4C.1: donut chart `react-native-svg`), `CategoryBreakdownRow` (M4C.1: baris legenda tanpa `ProgressBar`). Lihat `PHASE6A_M4C_REPORT.md` dan `PHASE6A_M4C_REFINEMENT_REPORT.md`.

## 4. Aturan design system native (M1)

- **Sumber token**: `src/core/theme/tokens.ts` (`themeColors`, `resolveTheme`, `typography`, `spacing`, `radius`, `componentSize`, `elevation`). Tidak ada hex hardcoded di screen/komponen mobile kecuali scrim transparan dan nilai alpha yang terdokumentasi.
- **Warna wajib** (design.md 4):
  - Light: background `#F8FAFC`, surface `#FFFFFF`, primary `#2563EB`, text `#0F172A`.
  - Dark: background `#0B1220`, surface `#111C2F`, primary `#60A5FA`, text `#F1F5F9`.
- **Tema**: system/light/dark melalui `useColorScheme()` + `resolveTheme`, `expo-system-ui` root background, `expo-status-bar` style.
- **Tipografi**: default sistem Android (Roboto) sesuai design.md; ukuran/line-height/weight dari `typography` (displayLg 36/44, headlineLg 24/32, titleMd 18/26, bodyMd 16/24, labelLg 16/24, labelMd 14/20, bodySm 14/20, labelSm 12/16).
- **Spacing/radius**: `spacing` 4/8/12/16/20/24/32/48; `radius` tag 8, input 12, button 16, card 20, dialog 24, panel 28, full 999.
- **Ukuran**: touchTarget 48, buttonMinHeight 52, inputMinHeight 52, icon 24, bottomBarMinHeight 72, quickAddDiameter 56.
- **Elevation**: string CSS token dari core dipakai pada `boxShadow` RN 0.88 hanya untuk kartu yang perlu penanda lapisan; tidak semua kartu.
- **Ikon**: `@expo/vector-icons/Ionicons` (sudah terpasang). Tidak memakai emoji sebagai ikon utama.
- **Aksesibilitas**: role, label, state; font scaling default aktif; tidak memotong teks dengan `numberOfLines` pada tombol/label utama; Android back via Stack/Modal `onRequestClose`; safe area top/left/right di layar, bottom di tab bar.
- **Header**: Beranda memakai hero gradient biru; layar kerja lain memakai header datar `surface` + `borderSubtle`.

## 5. Ringkasan status komponen & layar per milestone

| Milestone | Layar | Status |
| --- | --- | --- |
| M2 | NAV-01, S-01, S-02, S-24, S-28 | GO (USER-VERIFIED PASS 28/28) |
| M3A | S-03, S-04, S-05 | GO (USER-VERIFIED PASS 51/51) |
| M3B | S-06, S-07, S-08, S-09, S-10 | GO (USER-VERIFIED PASS 73/73) |
| M4A | S-11, S-13, S-14, S-16 | GO (USER-VERIFIED PASS 68/68) |
| M4B | S-12, S-15, S-16, S-17, S-18 | GO (USER-VERIFIED PASS 101/101) |
| M4C | S-19, S-20, S-21 | M4C.2/M4C.3 selesai; emulator-verified MuMuPlayer (207 PASS, 0 FAIL, 25 visual NV -> visual PASS); GO development milestone |
| M5 | S-22, S-23, S-25, S-26, S-27 | S-22 (login/register/forgot native) + branding SELESAI dan emulator-verified (auth E2E 38 PASS, regression 13 PASS, 0 FAIL; visual POC/VR PASS terpisah); S-25/S-26 belum; Firebase produksi/Google Sign-In/sync tetap di luar scope Phase 6A |
| 6B M2-A | S-23 | SELESAI development milestone: `/profileSetup` native + edit profil dari settings + device-scoped theme preference (memory adapter; persistence Phase 7A) |
| 6B M2-B | S-03 | SELESAI development milestone: filter pelajaran pada daftar Tugas (BottomSheet, stable subject ID, draft/applied, pelajaran arsip bertanda Arsip, reset terpisah dari filter status, empty state filter, isolasi akun) |
| 6B M2-C | S-02 | SELESAI development milestone: pending operations owner-scoped, informasi penyimpanan/sinkronisasi jujur, logout warning & guard, storage issue state (`corrupt`/`load-error`/`persisted=false`) + load retry + dev fault injection |
