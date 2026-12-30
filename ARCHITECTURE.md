# ARCHITECTURE.md

Proyek: `D:\ManxTask`
Tanggal: 23 Desember 2026 (diperbarui 24 Desember 2026)
Tahap: Phase 5A - usulan arsitektur; Phase 5B - Langkah 1-7 sudah diimplementasikan (23-24 Desember 2026); Phase 5C - Expo scaffold & native foundation (24 Desember 2026, Delivery Gate GO; runtime Android fisik USER-VERIFIED PASS via Expo Go). Ringkasan implementasi dan bukti ada di `PHASE5B_REPORT.md` dan `PHASE5C_REPORT.md`.

Dokumen ini menjawab: bagaimana logika bisnis yang sudah teruji dipakai ulang pada React Native + Expo + TypeScript + Firebase, tanpa merombak web prototype yang sudah divalidasi. Bukti kondisi saat ini ada di `ARCHITECTURE_AUDIT.md`; rencana langkah ada di `PHASE5_IMPLEMENTATION_PLAN.md`.

## 1. Tujuan dan prinsip

1. **Domain murni lebih dulu.** Logika uang, tugas, jadwal, migrasi, kepemilikan, data contoh, dan commit tidak boleh bergantung pada React, DOM, `localStorage`, atau Firebase SDK.
2. **Minimal.** Jangan membuat abstraksi, class, atau file per operasi bila fungsi murni sudah cukup.
3. **Adapter per platform.** Web memakai `localStorage` + hash router + Tailwind; native memakai SQLite/AsyncStorage + router native + primitif React Native.
4. **Tidak mengubah perilaku.** Seluruh kontrak Phase 4 (atomic commit, stable draft ID, ownership guard, pending queue, backup/migrasi, label demo, guard auth) dipertahankan.
5. **Bertahap.** Phase 5A hanya audit dan rencana; refactoring dikerjakan di Phase 5B+ setelah persetujuan.

## 2. Arah dependensi

```text
+--------------------------------------------------------+
| UI (web React DOM | native React Native)              |
| screens, components, navigation                        |
+----------------------------+----------------------------+
                             | memanggil
+----------------------------v----------------------------+
| Application layer                                      |
| commands (mutasi murni), store (React Context),        |
| hooks, pembaca port                                   |
+----------------------------+----------------------------+
                             | memakai
+----------------------------v----------------------------+
| Domain core (TypeScript murni)                        |
| entities, financial rules, validation, migration,      |
| demo rules, commit/diff, ownership scoping, invariants |
+----------------------------+----------------------------+
                             ^ implements
+----------------------------+----------------------------+
| Infrastructure adapters                                |
| web: localStorage repo, Firebase web auth, preview      |
|      auth, hash router, DOM theme                      |
| native (Phase 5B/C): SQLite/AsyncStorage repo,          |
|      Firebase RN auth, expo-router, RN theme           |
+--------------------------------------------------------+
```

Aturan arah:
- Domain tidak mengimpor UI, Application, Infrastructure, Firebase, atau DOM.
- Application mendefinisikan port (interface) dan memakai Domain.
- UI hanya memanggil Application (store/commands), tidak mengakses storage/network/auth SDK langsung.
- Infrastructure mengimplementasikan port Application.

## 3. Domain boundaries

Lokasi aktual: `src/core/` (dipindahkan pada Phase 5B).

| Boundary | Entitas | Tanggung jawab dan invariant | Lokasi saat ini |
| --- | --- | --- | --- |
| Identity & ownership | `User`, `ownerUid` | Semua data bisnis milik satu `ownerUid`; profil hanya untuk uid aktif; `scopeState` memproyeksikan semua koleksi; `guardOwnership` menolak ubah/hapus data akun lain; `walletBalances` memfilter owner | `src/core/types.ts`, `src/core/access.ts`, `src/core/commit.ts`, `src/core/finance.ts` |
| Tasks | `Task` | Status `belum`/`selesai`, `deletedAt`, tenggat, prioritas, `isDemo`/`demoBatchId`; hanya non-deleted untuk tampilan | `src/core/types.ts`, `src/core/study.ts` |
| Subjects | `Subject` | Nama wajib, `archivedAt`; pelajaran arsip tidak masuk pilihan baru tetapi tetap terbaca di riwayat | `src/core/types.ts`, `src/core/study.ts` |
| Schedule | `WeeklyClass` | Hari 0-6, jam HH:MM, `end > start` divalidasi di form, deteksi tabrakan | `src/core/types.ts`, `src/core/study.ts` |
| Categories | `Category` | Jenis transaksi, `archivedAt`; kategori dirujuk transaksi diarsipkan, tidak dihapus | `src/core/types.ts`, `src/core/finance.ts` |
| Transactions | `MoneyTransaction` | `amountMinor` integer > 0, `type income/expense`, `paymentType cash/cashless`, `occurredAt`; deleted tidak dihitung | `src/core/types.ts`, `src/core/finance.ts` |
| Budget | `Budget` | Satu anggaran per `periodYearMonth`; `used` dari pengeluaran bulan itu; `percent` minimal 100; `over` boolean | `src/core/types.ts`, `src/core/finance.ts` |
| Wallets | `WalletSetup`, `WalletTransfer` | Saldo awal per dompet per pemilik; transfer antar dua dompet akun yang sama; transfer tidak mengubah total dan tidak masuk laporan/anggaran | `src/core/types.ts`, `src/core/finance.ts`, `src/core/migrate.ts` |
| Pending operations | `SyncOperation` | `operationId`, `ownerUid`, `entityType`, `entityId`, `operationKind`, `payload`, `localSequence`, `state`, `retryCount`; dibuat oleh `diffOperations` untuk 7 koleksi + `walletSetup`; tidak pernah `synced` tanpa ack backend | `src/core/types.ts`, `src/core/commit.ts` |
| Validation | - | `parseAmount`: regex `^\d+$`, `Number.isSafeInteger`, `<= 1_000_000_000_000`, nol ditolak kecuali `allowZero`; `validateTransfer`: dompet beda, saldo cukup, pesan menyebut saldo | `src/core/money.ts` |
| Persistence & migration | `AppState` versi 2 | `loadState` tidak menimpa data rusak; migrasi v1->v2 idempoten; backup `manxtask.v1.backup`; residue `legacy` untuk kepemilikan ambigu | `src/infrastructure/web/storageRepository.ts`, `src/core/migrate.ts` |
| Demo data | `DEMO_BATCH_ID = 'demo-v1'` | Guard akun kosong & tanpa saldo awal; ID stabil `demo-v1:<uid>:<suffix>`; semua entitas dan saldo awal bertanda `isDemo`/`demoBatchId`; hapus hanya batch akun | `src/core/demo.ts` |
| Formatting | - | IDR, tanggal/waktu lokal (`localDateKey` bukan UTC), status terlambat | `src/core/format.ts`, `src/core/id.ts` |

Invariant yang wajib tetap lulus tes:
- Saldo dompet = saldo awal + pemasukan - pengeluaran + transfer masuk - transfer keluar, hanya baris non-deleted milik akun.
- Saldo total = Cash + Cashless; transfer tidak mengubah total.
- Transfer dan saldo awal tidak dihitung sebagai pemasukan, pengeluaran, atau pemakaian anggaran.
- Operasi gagal tidak mengubah saldo/state committed.
- Transaksi akun lain tidak memengaruhi laporan akun aktif.
- Commit hanya menjadi state committed setelah penulisan persisten berhasil; antrean pending mewakili setiap mutasi.
- Migrasi idempoten, backup tersedia, data rusak tidak diganti data kosong.

## 4. Application layer

Prinsip: jangan membuat class per operasi. Buat **command builder murni per modul** yang menerima `AppState` dan input, lalu mengembalikan `AppState` baru. Store tetap menjadi satu-satunya yang memanggil `applyCommit` sehingga guard kepemilikan, diff operasi pending, dan persistensi selalu konsisten.

Modul `src/core/commands/` (dibuat pada Phase 5B):

| File usulan | Command | Input | Perilaku yang sama dengan sekarang |
| --- | --- | --- | --- |
| `taskCommands.ts` | `saveTask`, `toggleTaskDone`, `deleteTask` | `draftId`, `editingId?`, fields | `TaskFormScreen.tsx:32-88`, `TasksScreen.tsx:23-37`, `TaskDetailScreen.tsx:26-51`, `HomeScreen.tsx:21-28` |
| `subjectCommands.ts` | `saveSubject`, `toggleSubjectArchive`, `deleteSubject` | `draftId`, `editingId?`, nama, guru/dosen | `ProfileScreens.tsx:400-505` |
| `scheduleCommands.ts` | `saveClass`, `deleteClass` | `draftId`, `editingId?`, fields | `ScheduleScreens.tsx:150-384` |
| `transactionCommands.ts` | `saveTransaction`, `deleteTransaction`, `removeOrArchiveCategory` | `draftId`, `editingId?`, fields | `MoneyScreens.tsx:260-425`, `434-505`, `507-607` |
| `walletCommands.ts` | `saveOpeningBalance`, `transfer` | uid, nominal, dompet | `MoneyScreens.tsx:819-896`, `898-936` |
| `budgetCommands.ts` | `saveBudget` | `yearMonth`, `limitMinor` | `MoneyScreens.tsx:625-749` |
| `profileCommands.ts` | `saveProfile` | nama, `studentType` | `ProfileScreens.tsx:340-397` |
| `demoCommands.ts` | `seedDemo`, `removeDemo`, `withWalletSetup` | `uid`, `now` | sudah murni di `src/core/demo.ts` |

Aturan yang dipertahankan:
- **Stable draft ID**: UI membuat ID draf sekali per mount (`useState(() => uid())`); command memakai `upsertById` sehingga retry lalu simpan ulang tidak menduplikasi.
- **Ownership guard**: command hanya menyusun kandidat; `applyCommit` (`guardOwnership`) yang menolak perubahan akun lain.
- **Atomic commit**: `applyCommit` menghitung kandidat + operasi pending, lalu menyimpan; state committed hanya berubah bila `save` berhasil.
- **Retry**: `pendingRef` menyimpan kandidat; `retrySave` menulis ulang kandidat yang sama.
- **Snackbar** hanya setelah `update` mengembalikan `'saved'`.

## 5. Infrastructure contracts

Usulan file baru `src/application/ports.ts` (belum dibuat). Kontrak yang ada sekarang tetap dipertahankan namanya bila memungkinkan.

```ts
// Penyimpanan lokal berlapis (web: localStorage, native: expo-sqlite/AsyncStorage)
export interface StorageRepository {
  load(): Promise<LoadResult>;
  save(state: AppState): Promise<boolean>;
  moveCorruptAside(): Promise<boolean>;
  backupText(current?: AppState): Promise<string | null>;
  corruptRaw(fallback?: string): Promise<string | null>;
}

// Port minimal untuk menyimpan dokumen JSON (implementasi native bisa memakai SQLite)
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

// Autentikasi: kontrak yang sudah ada di src/core/auth/types.ts
// AuthAdapter { kind, google, currentUser(), init(), onChange(cb), signIn, signUp, signOut, resetPassword }

// Konfigurasi auth tanpa import.meta.env
export interface AuthRuntimeConfig {
  prod: boolean;
  mode?: 'firebase' | 'preview';
  emulatorRequested: boolean;
  firebase?: {
    apiKey: string;
    authDomain?: string;
    projectId: string;
    appId: string;
  };
}

// Antrean operasi pending: saat ini tertanam di AppState.syncQueue
export interface PendingOperationRepository {
  list(ownerUid: string): Promise<SyncOperation[]>;
  append(ownerUid: string, operations: SyncOperation[]): Promise<void>;
}

// Transport masa depan untuk sinkronisasi
export interface SyncTransport {
  push(ownerUid: string, operations: SyncOperation[]): Promise<SyncAck[]>;
}
export interface SyncAck {
  operationId: string;
  accepted: boolean;
  error?: string;
}

// Waktu dan ID untuk pengujian deterministik
export interface Clock {
  now(): Date;
  nowIso(): string;
}
export interface IdGenerator {
  next(): string;
}
```

Pemisahan `planCommit` dan persistensi:
- Saat ini `applyCommit(base, mutate, { uid, save })` (sinkron) menggabungkan perhitungan dan penulisan (`src/core/commit.ts:134`).
- Sudah diimplementasikan di Phase 5B: `applyCommit` tetap sinkron untuk web dan sekarang dibangun di atas `planCommit(base, mutate, deps): CommitPlan` (murni). `CommitQueue` (`src/application/commitQueue.ts`) memanggil `planCommit` lalu `await repository.save(candidate)`; bila berhasil, barulah state committed diganti. Pada native, cukup mengimplementasikan `StorageRepository.save` dengan transaksi SQLite/AsyncStorage.
  - Web: `const saved = repository.save(plan.state)` (dibungkus `Promise.resolve` untuk antarmuka async).
  - Native: `const saved = await sqliteRepository.save(plan.state)` di dalam transaksi.
- `applyCommit` sinkron tetap dipertahankan sebagai kompatibilitas web (membungkus `planCommit` + `save`).

Kebutuhan yang harus didukung:
- **Atomic local persistence**: web `localStorage.setItem` satu kunci JSON; native satu transaksi SQLite atau satu kunci AsyncStorage.
- **Data dan antrean per UID**: seluruh entitas ber-`ownerUid`, `scopeState` untuk baca, `syncQueue` difilter per uid untuk tampilan.
- **Idempotent retry**: ID draf tetap, `operationId` per operasi, `pendingRef` kandidat.
- **Migration dan backup**: `LoadResult` (source/corrupt/raw/persisted) + kunci backup `manxtask.v1.backup` / `manxtask.v2.backup`; jangan pernah menimpa data mentah.
- **Error recovery**: `SaveErrorBar` + "Coba lagi"; panel data rusak; configuration error auth.
- **Offline operation**: semua operasi lokal; tidak ada panggilan jaringan kecuali Firebase Auth.
- **Future SQLite**: skema awal yang paling aman adalah satu dokumen JSON di tabel `kv(key TEXT PRIMARY KEY, value TEXT)` agar semantik `AppState` persis sama; normalisasi tabel per entitas dilakukan saat sinkronisasi Firestore membutuhkannya.
- **Future Firestore sync**: outbox dari `syncQueue`; `operationId` sebagai idempotency key; security rules memeriksa `request.auth.uid == resource.data.ownerUid`; pull merge tidak boleh menimpa operasi lokal yang belum terkirim (SYNC-08, OQ-12).

Perbandingan operasi sinkron vs asinkron:

| Aspek | Saat ini (localStorage) | Target native (SQLite/AsyncStorage) |
| --- | --- | --- |
| `loadState` | sinkron saat init | async sebelum render shell (butuh loading state) |
| `saveState` | sinkron boolean | `Promise<boolean>`, UI perlu status `saving`/disable tombol |
| `applyCommit` | sinkron | `planCommit` sinkron + `await repository.save` |
| Gagal tulis | langsung `lastError` | setelah promise reject/resolve false, state tetap |
| Transaksi | satu kunci JSON | transaksi SQLite atau satu kunci |

## 6. State management evaluation

| Kriteria | React Context + hooks (sekarang) | Zustand | Redux Toolkit |
| --- | --- | --- | --- |
| Kompleksitas aplikasi | Cukup: 1 provider, 278 baris, 12 pemakai | Cukup | Berlebih untuk skala ini |
| Kemudahan pengujian | Perlu render React untuk store; saat ini logika murni sudah di `lib` | Store mudah diuji tanpa provider | Mature, boilerplate lebih banyak |
| Portabilitas React Native | Penuh (React Context tersedia di RN) | Penuh | Penuh |
| Pengelolaan async | Manual via callbacks | Manual via actions | Middleware/thunk |
| Re-render behavior | Semua konsumen Context re-render saat `value` berubah | Selector granular | Selector granular |
| Dependency overhead | 0 | +1 paket | +2 paket + boilerplate |
| Biaya migrasi | 0 | Sedang | Besar |

**Rekomendasi:** pertahankan React Context + hooks untuk Phase 5B. Alasan: aplikasi kecil, belum ada keluhan performa, tidak perlu dependency baru, dan seluruh logika domain sudah terpisah di `src/core/*`. Revisit Zustand hanya jika store bertambah besar atau masalah re-render terbukti lewat pengukuran.

## 7. Web dan native adapter strategy

| Opsi | Kelebihan | Kekurangan | Putusan |
| --- | --- | --- | --- |
| A. Konversi aplikasi sekarang menjadi Expo di tempat | satu kode | menghapus prototipe web yang sudah lolos QA browser, risiko regresi tinggi | Tidak disarankan |
| B. Shared core + web tetap; nanti Expo app terpisah | domain dipakai ulang, web tetap menjadi referensi/QA | perlu disiplin boundary + struktur paket | **Disarankan** |
| C. Mobile app terpisah menyalin kode | cepat dimulai | duplikasi logika, bug mudah berbeda | Tidak disarankan |

Rencana adapter:

- **Web (sekarang):** `src/infrastructure/web/storageRepository.ts` (localStorage), `src/infrastructure/web/auth/firebase.ts` + `preview.ts`, `src/infrastructure/web/router.ts` (hash), `src/theme/useTheme.tsx` (DOM class + matchMedia), komponen/Tailwind di `src/components` dan `src/screens`.
- **Native (Phase 5B/C):** `src/core` dipakai apa adanya; tambahkan `src/infrastructure/native/` yang mengimplementasikan `StorageRepository`, `AuthAdapter` (Firebase JS SDK + AsyncStorage persistence, atau React Native Firebase bila dipilih setelah spike), navigasi Expo Router/React Navigation, dan tema React Native. Jangan mengunci versi SDK sebelum diperiksa.
- **Navigasi:** web tetap hash router (`src/infrastructure/web/router.ts`); native menggunakan router native, bukan hash.
- **Design tokens:** `src/core/theme/tokens.ts` sebagai sumber nilai universal; tipografi dipindahkan dari `@theme` CSS ke TS saat Phase 5B; `index.css` web dapat memakai nilai TS atau dibiarkan sinkron dengan tes.
- **Firebase di native:** Firebase JS SDK mendukung React Native untuk Auth dengan persistensi AsyncStorage, sedangkan React Native Firebase butuh native build dan tidak jalan di Expo Go. Keputusan dibuat setelah spike Phase 5B/C, bukan dikunci di sini.

## 8. Proposed folder structure

```text
D:\ManxTask
├─ src/
│  ├─ core/                         # murni, tanpa React/DOM/Firebase
│  │  ├─ types.ts
│  │  ├─ money.ts
│  │  ├─ finance.ts
│  │  ├─ study.ts
│  │  ├─ migrate.ts
│  │  ├─ demo.ts
│  │  ├─ commit.ts
│  │  ├─ access.ts
│  │  ├─ upsert.ts
│  │  ├─ format.ts
│  │  ├─ id.ts
│  │  ├─ theme/tokens.ts
│  │  └─ commands/                  # Phase 5B
│  │     ├─ taskCommands.ts
│  │     ├─ subjectCommands.ts
│  │     ├─ scheduleCommands.ts
│  │     ├─ transactionCommands.ts
│  │     ├─ walletCommands.ts
│  │     ├─ budgetCommands.ts
│  │     └─ profileCommands.ts
│  ├─ application/                  # Phase 5B
│  │  ├─ ports.ts                   # StorageRepository, KeyValueStore, AuthRuntimeConfig, SyncTransport, Clock, IdGenerator
│  │  ├─ authConfig.ts              # logika createAuthAdapter tanpa import.meta.env
│  │  └─ store/                     # store React saat ini (dipindah dari src/store)
│  ├─ infrastructure/
│  │  ├─ web/
│  │  │  ├─ localStorageRepository.ts
│  │  │  ├─ firebaseWebAuth.ts
│  │  │  ├─ previewAuth.ts
│  │  │  └─ hashRouter.ts
│  │  └─ native/                    # dibuat di Phase 5B/C
│  ├─ ui/web/                       # components & screens web saat ini
│  └─ theme/useTheme.tsx           # web-only
├─ tests/
│  ├─ core.test.ts
│  ├─ phase4.test.ts
│  └─ auth.emulator.test.ts
└─ (mobile/ atau apps/mobile/ ditambahkan di Phase 5B/C setelah persetujuan)
```

Struktur di atas adalah target. Implementasi aktual Phase 5B mempertahankan `src/store/store.tsx`, `src/theme/useTheme.tsx`, `src/components/`, dan `src/screens/` pada lokasi semula; yang dipindahkan adalah domain murni ke `src/core/` dan adapter web ke `src/infrastructure/web/` (`storageRepository.ts`, `keyValueStore.ts`, `router.ts`, `auth/{index,firebase,preview}.ts`). Pemisahan UI web ke `src/ui/web/` dan pembuatan folder `src/infrastructure/native/` tetap menjadi pekerjaan tahap berikutnya.

Struktur aktual setelah Phase 5C: aplikasi Expo berada di `D:\ManxTask\mobile` (bukan `src/infrastructure/native/`). Shared core tetap di root `src/core` dan `src/application` dan diimpor mobile melalui alias `@manxtask/core/*` dan `@manxtask/application/*` (lihat `ADR-001-repository-structure.md` dan `PHASE5C_REPORT.md` bagian 4).

## 9. Data flow diagrams

### 9.1 Load aplikasi
```text
main.tsx
  -> StoreProvider
       -> loadState() [storage.ts]
            -> migrateState(raw) [migrate.ts]
            -> bila corrupt: state kosong, blockedRef = true, raw mentah tetap
            -> bila changed: saveState(migrated)
       -> createAuthAdapter() [auth/index.ts]
            -> preview: baca manxtask.preview-session
            -> firebase: init SDK, onAuthStateChanged
       -> scopeState(raw, uid) -> state
  -> AppShell -> Screen (layar membaca state terproyeksi)
```

### 9.2 Mutasi dan commit
```text
Screen (mis. TaskFormScreen.submit)
  -> store.update(mutate) / store.commit(mutate)
       -> applyCommit(rawRef.current, mutate, { uid: uidRef.current, save: saveState })
            -> mutate(base)                                 // kandidat
            -> guardOwnership(base, next, uid)             // tolak akun lain
            -> diffOperations(base, next)                  // 7 koleksi + walletSetup
            -> candidate = { ...next, syncQueue: [...] }
            -> saveState(candidate)                        // localStorage
                 ├─ true:  raw = candidate, error = null
                 └─ false: raw tetap, pendingRef = candidate,
                             lastError = STORAGE_ERROR, SaveErrorBar tampil
```

### 9.3 Autentikasi
```text
AuthScreen -> auth.signIn/signUp/signOut/resetPassword
  -> preview adapter (tanpa verifikasi kata sandi, sesi localStorage)
  -> firebase adapter (SDK, Auth Emulator/localhost saat development, browserLocalPersistence)
  -> auth.onChange -> store uid/uidRef -> scopeState(raw, uid) -> shell
```

### 9.4 Data contoh
```text
ProfileScreen "Muat data contoh"
  -> store.loadDemo()
       -> seedDemo(raw, uid, now) [demo.ts]
            -> tolak bila sudah ada demo / akun berisi / punya saldo awal
            -> tambah 13 entitas + wallet setup, ID stabil demo-v1:<uid>:<suffix>
            -> semua ber-isDemo + demoBatchId
       -> store.commit(() => plan.state)
            -> diffOperations mencatat 14 operasi pending
  "Hapus data contoh" -> removeDemo(raw, uid) -> hapus hanya isDemo milik uid + wallet setup demo
```

### 9.5 Sinkronisasi masa depan (belum diimplementasikan)
```text
syncQueue (pending, ownerUid) -> SyncTransport.push(ownerUid, ops)
   -> ack per operationId
       -> accepted: op.state = 'synced', retryCount tetap
       -> rejected: simpan lastError, retry dengan operationId yang sama
   -> Firestore rules: request.auth.uid == resource.data.ownerUid
```

## 10. Error handling strategy

| Lapisan | Strategi | Bukti/kontrak |
| --- | --- | --- |
| Domain validasi | Mengembalikan hasil eksplisit (`{ok:false,error}`), tidak melempar untuk input pengguna | `parseAmount`, `validateTransfer`, `migrateState` |
| Commit | `applyCommit` mengembalikan `{ok, state, error?, candidate?}`; state committed tidak berubah saat gagal | `src/core/commit.ts:134` |
| Storage | `LoadResult` membedakan `empty/stored/migrated/corrupt`, `persisted`, `raw`; panel data rusak; tidak pernah menimpa raw | `src/infrastructure/web/storageRepository.ts:54` |
| UI | Error validasi dekat field; error global `SaveErrorBar` + Coba lagi/Tutup; snackbar hanya setelah `saved` | `StorageNotice.tsx:81-95` |
| Auth | `AuthError` + `mapAuthError` pesan Indonesia; `configError` untuk konfigurasi tidak valid; emulator ditolak di produksi | `src/core/auth/types.ts`, `src/infrastructure/web/auth/index.ts` |
| Async native (nanti) | `try/catch` di sekitar `await repository.save`; state tetap sampai sukses; disable tombol saat menyimpan | rencana Phase 5B |

## 11. Testing strategy

- Domain: tes Node (`node:test`) dengan rolldown bundling, tanpa DOM/localStorage/React/Firebase (69 tes saat ini).
- Commands (Phase 5B): tes murni untuk setiap command.
- Infrastructure web: tes `storage.ts` dengan fake `localStorage`; integrasi `test:auth` dengan Auth Emulator (15 tes).
- UI web: browser QA (240 sapuan rute + keyboard + kontras + axe) tetap dipakai sebagai regression gate; pada native nanti diganti pengujian perangkat/emulator Android.
- Guard auth: 6 variasi build produksi + tes unit adapter.

## 12. Keputusan yang sengaja belum dikunci

- ~~Expo Router vs React Navigation.~~ Diputuskan Phase 5C: **Expo Router** (`expo-router` ~58.1.2) untuk foundation native.
- Firebase JS SDK vs React Native Firebase untuk Auth native.
- SQLite (normalized) vs single JSON document pada tahap pertama.
- Penggantian Context ke Zustand (hanya bila ada alasan terukur).
- Kebijakan konflik sinkronisasi (OQ-12), metode login (OQ-01), dan aturan backend Firestore.

## 13. Implementasi Phase 5C (24 Desember 2026)

- **Repository:** `mobile/` adalah aplikasi Expo mandiri (bukan npm workspaces) sehingga web tetap di root; shared core diimpor lewat path alias, bukan disalin. Lihat `ADR-001-repository-structure.md`.
- **Stack:** Expo SDK 58 (`expo` ~58.1.5), React Native 0.88.2, React 19.3.0, TypeScript ~6.0.3 strict, Expo Router ~58.1.2, Hermes default, `expo-crypto` untuk `IdGenerator` native. Lihat `ADR-002-native-technology-stack.md`.
- **Shared core terpasang di bundle Metro:** 15 modul `../src/core`, 1 modul aplikasi (`commitQueue.ts`), 34 file `mobile/src`; 0 `react-dom`; hanya satu paket React. Boundary checker diperluas ke `mobile/src` dan tetap menegakkan larangan impor paket/API platform di core/application.
- **Theme provider:** `mobile/src/theme/ThemeProvider.tsx` memakai `themeColors`, `typography`, `spacing`, `radius`, `componentSize`, `elevation` dari `src/core/theme/tokens.ts`; preferensi `system`/`light`/`dark`; `useColorScheme`, `expo-system-ui`, dan `expo-status-bar` sinkron.
- **Komponen native:** `ScreenContainer`, `AppText`, `AppButton`, `IconButton`, `AppCard`, `AppInput`, `PasswordInput`, `LoadingState`, `EmptyState`, `ErrorState`, `Snackbar`, `BottomSheet`, ditambah `ThemeSwitcher` dan `DevModeBanner`.
- **Navigasi:** custom bottom tab bar (Beranda, Tugas, tombol tambah tengah, Jadwal, Uang), profil lewat tombol settings di Beranda, action sheet "Tambah catatan" dengan tiga route placeholder; Expo Router `src/app`.
- **Composition root:** `NativeStoreProvider` menerima `repository`, `auth`, `idGenerator` via props; default development memakai memory repository, memory auth, dan expo-crypto IdGenerator; build produksi menampilkan guard dan tidak mengaktifkan auth memory.
- **Smoke test:** `runCoreSmoke` (14 pemeriksaan) di `mobile/src/dev/smokeCore.ts` + layar dev-only `mobile/src/app/smoke.tsx`; Node harness `mobile/scripts/smoke-node.ts` 14/14 PASS. Runtime Android: **USER-VERIFIED PASS** pada HP Android fisik via Expo Go (24 Desember 2026); Metro log tanpa error/warning. Detail perangkat/screenshot belum dicatat.
- **Web tetap lulus:** 69 unit test, 15 Auth Emulator test, `tsc -b`, production build, audit 0, boundary PASS. `src/index.css` di-scope ke `@source "../src"` agar mobile/dokumen tidak memengaruhi CSS web.

## 14.
Implementasi Phase 6B M2-A (27 Desember 2026)

- **Device preferences port:** `src/application/ports.ts` menambahkan `DevicePreferences { themePreference: ThemePreference }` dan `DevicePreferencesRepository { load(): Promise<DevicePreferences>; save(preferences: DevicePreferences): Promise<boolean> }`.
Ini adalah kontrak preferensi tingkat perangkat, bukan preferensi akun.
- **Adapter development:** `mobile/src/platform/memoryDevicePreferences.ts` (`createMemoryDevicePreferences`) menyimpan satu nilai preferensi di memori selama proses hidup.
Bertahan melewati login, logout, dan pergantian akun; TIDAK bertahan setelah process restart (persistence Phase 7A).
- **ThemeProvider:** `mobile/src/theme/ThemeProvider.tsx` menerima `preferences` (disuntikkan `RootLayout` lewat `useState`) dan berada di luar auth guard sehingga tema tersedia pada login, loading, dan production guard.
`normalizeThemePreference` ditambahkan di `src/core/theme/tokens.ts`.
`AppState.settings.themePreference` tetap dipakai web untuk backward compatibility; mobile tidak membaca/menulis field tersebut agar tidak ada dual source of truth.
- **Profile setup S-23:** route protected `/profileSetup` (`mobile/src/app/profileSetup.tsx`) memakai `saveProfile` dari `src/core/commands/profileCommands.ts` (sekarang menolak nama kosong dengan `DomainRuleError`).
`mobile/src/features/profile/profileState.ts` berisi `profileNeedsSetup` (true jika `displayName` kosong), `validateProfileDraft`, `studentTypeLabel`.
Akun development dengan nama lengkap langsung ke Beranda; akun baru tanpa nama diarahkan ke `/profileSetup`.
Settings menyediakan tombol `Edit profil` dan menampilkan tipe profil aktual.
Istilah siswa/mahasiswa memakai `subjectTerms` yang sudah ada.
- **Auth guard:** `mobile/src/app/_layout.tsx` menambahkan `profileSetup` ke `PROTECTED_ROUTES`, redirect berbasis `profileNeedsSetup`, dan tetap mempertahankan `Stack.Protected` + redirectTo. Phase 9: runtime diputuskan oleh `planNativeRuntime(env, { dev: __DEV__ })` (`mobile/src/platform/runtimeMode.ts`) dan layar `ProductionConfigError` memblokir aplikasi bila konfigurasi produksi tidak valid.

## 15.
Implementasi Phase 6B M2-B (27 Desember 2026)

- **Representasi filter type-safe:** `mobile/src/features/tasks/taskState.ts` mengekspor `TaskSubjectFilter = { kind: 'all' } | { kind: 'none' } | { kind: 'subject'; subjectId: string }` beserta konstanta `TASK_SUBJECT_FILTER_ALL` dan `TASK_SUBJECT_FILTER_NONE`.
Tidak ada sentinel string (mis.
`'semua'`/`''`) yang dapat bertabrakan dengan ID entitas; identitas pelajaran selalu stable `subjectId`.
- **Pure selectors:** `matchesTaskSubjectFilter(task, filter)`, `taskSubjectFilterOptions(state, noun)` (Semua, Tanpa, pelajaran aktif terurut nama, pelajaran arsip yang masih direferensikan tugas aktif; masing-masing dengan jumlah tugas), `isTaskSubjectFilterAvailable(filter, options)`, `findTaskSubjectFilterOption(filter, options)`, dan `resolveTaskSubjectFilter(filter, options)` (filter sah dipertahankan; filter basi direset ke semua dengan `reset: true`).
Semua dipakai bersama oleh layar dan unit test, tanpa duplikasi logika filter.
- **Pipeline daftar:** `groupTasksForList(state, filterStatus, subjectFilter)` tetap memakai shared `activeTasks`, `sortTasks`, dan `isOverdue` dari `src/core/study.ts`/`src/core/format.ts`, lalu membagi hasil menjadi section Terlambat/Mendatang/Selesai.
State yang masuk layar sudah owner-scoped lewat `scopeState` di `NativeStoreProvider`.
Filter hanya memproyeksikan tampilan: tidak mengubah `AppState`, tidak memanggil command/commit, dan tidak membuat `syncQueue` operation.
- **Layer UI:** `mobile/src/app/(tabs)/tasks.tsx` menyimpan tiga state lokal: `filter` (status), `subjectFilter` (applied), `draftSubjectFilter` (sheet) + `filterSheetOpen`.
Effect reset saat `uid` berubah menjaga isolasi antar akun; effect kedua mereset filter pelajaran yang sudah tidak tersedia dan memberi snackbar.
Komponen existing dipakai ulang: `BottomSheet` (prop baru opsional `footer` agar tombol aksi tetap terjangkau), `ChoiceChip` (prop opsional `testID`), `SubjectOptionRow` (prop opsional `metaLabel`, `archivedTag`, `accessibilityLabel`, `testID`), `IconButton`, `EmptyState` (prop opsional `compact`), `AppButton`, `AppText`, `StatusTag`; istilah dari `subjectTerms`.
- **Fixture development (bukan runtime production):** `mobile/src/features/tasks/taskFixtures.ts` (`buildTaskFixture`) dan action `loadTaskFixture` di `NativeStoreProvider` hanya dimuat lewat tombol `Muat fixture tugas M2B (dev)` (`testID="load-task-fixture-button"`) di `/settings` ketika `isDevelopmentMemory` true.
Fixture berisi 20 mata kuliah aktif + 1 arsip dengan tugas historis, 9 tugas (tanpa pelajaran, aktif, selesai, terlambat, nama panjang), semua bertanda `isDemo`/`demoBatchId`; fixture menolak menimpa akun yang sudah memiliki tugas atau pelajaran.
- **Test:** `mobile/tests/taskFilter.test.ts` (28 tes) dan flow MuMuPlayer `mobile/e2e/flows/m2b-task-filter.mjs` (`--part=main` dan `--part=responsive`).
- **Kebijakan input ADB:** `mobile/e2e/adb/inputPolicy.mjs` membatasi retry otomatis hanya untuk `input swipe` pada `ETIMEDOUT` (maks 3 percobaan, retry hingga 2 kali, jeda 1 detik); `tap`/`keyevent` tidak pernah di-retry otomatis untuk mencegah double tap, double submit, atau navigasi ganda.
Test: `mobile/e2e/tests/inputPolicy.test.mjs` (7 tes).

## 16.
Implementasi Phase 6B M2-C (27 Desember 2026)

- **Pending operations:** `pendingOperationsFor(state, uid)` di `mobile/src/features/storage/storageState.ts` membungkus shared `pendingCount(state, uid)` (`src/core/commit.ts:176`).
Hanya operation `state === 'pending'` milik `uid` yang dihitung; `null` uid menghasilkan 0.
`NativeStoreProvider` menghitung `pendingOperationCount` dari raw state + uid aktif (setara `scopeState`), sehingga tidak ada hitungan global lintas akun dan failed save tidak menambah hitungan karena hanya state committed yang dipakai.
- **Storage load state:** `StorageLoadStatus = { kind: 'loading' } | { kind: 'ready'; source: 'empty' | 'stored' | 'migrated'; persisted: boolean } | { kind: 'corrupt'; message: string } | { kind: 'load-error'; message: string }`.
`isStorageBlocked` true untuk `corrupt`/`load-error`.
`describeLoadResult` memetakan kontrak `LoadResult` aktual; `safeStorageMessage` menolak pesan yang tampak seperti JSON/payload.
`persisted=false` tidak memblokir (memory mode normal; persistent mode menampilkan notice `Belum persisten`).
- **Load runner:** `createStorageLoadRunner` (`mobile/src/features/storage/storageLoadRunner.ts`) mencegah dua `repository.load()` bersamaan, membuang hasil yang selesai setelah sesi berubah, mengubah exception menjadi `load-error`, dan hanya mengembalikan `load` untuk hasil valid.
`NativeStoreProvider.loadStorage` menerapkan hasil valid ke `CommitQueue` baru dan tidak pernah mempublikasikan fallback state saat corrupt/load-error.
- **Corrupt handling:** tidak ada reset otomatis ke empty state, tidak ada `seedDemo`, tidak ada save terhadap fallback; `queueRef` dikosongkan sehingga `commitInternal`/`retrySave` mengembalikan `STORAGE_BLOCKED_ERROR`; `RootNavigator` (`mobile/src/app/_layout.tsx`) merender `StorageIssueScreen` dengan `Coba muat ulang` (`testID="storage-retry-load"`), tanpa payload mentah.
- **Logout policy:** `mobile/src/features/storage/logoutPolicy.ts` - `logoutPrompt` memilih dialog normal (tanpa pending), dialog peringatan pending (jumlah, cloud sync belum tersedia, queue tidak dihapus, memory temporary), penolakan saat saving, atau dialog `Perubahan belum tersimpan` dengan `Coba simpan lagi` (tanpa opsi discard baru); `canSignOut` dan `saveRetryPending` menjaga `signOut` di `NativeStoreProvider` (tidak memotong save berlangsung, tidak membuang failed intent yang masih terlihat, mencegah double logout).
`CommitQueue.hasPendingRetry()` ditambahkan.
- **Settings UI:** kartu `Penyimpanan dan sinkronisasi` di `mobile/src/app/settings.tsx` menampilkan mode penyimpanan aktual, `Operasi tertunda akun ini: N`, informasi sinkronisasi cloud belum tersedia, notice memori/belum persisten (`testID="storage-mode-tag"`, `storage-mode-label`, `pending-operations-count`, `storage-notice-*`).
Tidak menampilkan payload, ID operasi, credential, atau data akun lain; layar S-26 tidak dibuat.
- **Error banner:** `ErrorState` mendapat prop opsional `actionsInline`; `StoreStatusBanner` memakainya agar tombol `Coba lagi`/`Tutup` sejajar dan banner tidak menghabiskan ruang daftar pada layar Tugas (`tasks.tsx` memakai `contentStyle={{ paddingBottom: 0 }}`).
- **Fault injection development:** `mobile/src/platform/memoryStorageRepository.ts` (`failNextLoad`, `corruptNextLoad`, `notPersistedNextLoad`, `delayNextSave`, `loadCalls`) dan tombol diagnostik di `/settings` hanya saat `__DEV__ && isDevelopmentMemory` (`testID="simulate-next-save-failure"`, `simulate-slow-save`, `simulate-load-error`, `simulate-corrupt-load`, `simulate-not-persisted`).
- **Test:** `mobile/tests/storageState.test.ts` (29 tes), `mobile/e2e/flows/m2c-storage.mjs` (`--part=pending`, `--part=storage`, `--part=layout`), `mobile/e2e/tests/inputPolicy.test.mjs` (7 tes).
