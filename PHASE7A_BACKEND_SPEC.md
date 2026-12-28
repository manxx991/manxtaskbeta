# PHASE7A_BACKEND_SPEC.md - Phase 7A SQLite Persistence & Firebase Authentication - Spesifikasi Integrasi

- Proyek: `D:\ManxTask`
- Tanggal: 28 Desember 2026
- Branch: `main` (aktual; `phase-6b/native-feature-integration` dan `origin/phase-6b/native-feature-integration` menunjuk commit yang sama)
- HEAD kode saat spesifikasi ditulis: `559de9aec1c3710d71f73d6cd3387d1d83304730`
- Baseline/tag: `phase-6a-complete` = `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (annotated tag object `f7bf694b7fb083e93b998425bd493bf26b49126b`)
- Status: **spesifikasi dan handoff M5. Belum ada implementasi.** Tidak ada dependency yang ditambahkan, tidak ada kode produksi yang diubah, tidak ada skema SQLite nyata yang dibuat, tidak ada Firebase native yang diaktifkan.
- Dokumen pendamping: `PHASE7B_SYNC_SPEC.md`, `PHASE6B_M5_REPORT.md`, `PHASE6B_FUNCTIONAL_AUDIT.md` bagian 5, `ARCHITECTURE.md` bagian 5-7, `PRD_Aplikasi_Pelajar_MVP_v0.1.md` bagian 6.11-6.13, 7, 8, dan 10.

## 1. Lingkup, dasar, dan batasan

Spesifikasi ini menjadi kontrak kerja untuk Phase 7A (SQLite Persistence & Firebase Authentication) tanpa mengubah perilaku aplikasi pada Phase 6B. Semua pernyataan tentang kondisi sekarang mengacu ke file dan baris yang ada di repo pada commit di atas.

Dasar yang dibaca dan dipakai:

- `src/application/ports.ts` (kontrak `LoadResult`, `StorageRepository`, `KeyValueStore`, `SyncAck`, `SyncTransport`, `Clock`, `IdGenerator`, `DevicePreferences`, `DevicePreferencesRepository`)
- `src/application/commitQueue.ts` (`CommitQueue`)
- `src/core/types.ts` (`AppState`, `SyncOperation`, `DeviceSettings`, `emptyState`, `BUSINESS_COLLECTIONS`)
- `src/core/commit.ts` (`planCommit`, `guardOwnership`, `diffOperations`, `pendingCount`)
- `src/core/migrate.ts` (`migrateState`, `MigrationOutcome`)
- `src/infrastructure/web/storageRepository.ts` (implementasi web yang menjadi acuan semantik)
- `src/infrastructure/web/auth/firebase.ts`, `src/infrastructure/web/auth/index.ts`, `src/infrastructure/web/auth/preview.ts`
- `src/core/auth/types.ts`, `src/core/auth/config.ts`, `src/core/auth/memory.ts`
- `mobile/src/platform/memoryStorageRepository.ts`, `memoryAuth.ts`, `memoryDevicePreferences.ts`, `idGenerator.ts`
- `mobile/src/features/storage/storageState.ts`, `storageLoadRunner.ts`, `logoutPolicy.ts`, `StorageIssueScreen.tsx`
- `mobile/src/store/NativeStoreProvider.tsx`, `mobile/src/theme/ThemeProvider.tsx`, `mobile/src/app/_layout.tsx`
- `mobile/tests/storageState.test.ts`, `mobile/tests/devicePreferences.test.ts`, `mobile/tests/integrity.test.ts`, `mobile/tests/crossFeature.test.ts`, `tests/phase5b.test.ts`, `tests/auth.emulator.test.ts`
- `ARCHITECTURE.md` bagian 5-7, `ADR-002-native-technology-stack.md`, `PRD_Aplikasi_Pelajar_MVP_v0.1.md` bagian 6.11-6.13, 7, 8, dan 10

Fakta dependency saat ini (diperiksa di repo):

| Paket | Status di repo | Bukti |
| --- | --- | --- |
| `firebase` (JS SDK) | Ada di root, versi terpasang 13.5.1 | `package.json:17` (`"firebase": "^13.5.1"`), `node_modules/firebase/package.json` versi `13.5.1` |
| `@firebase/auth` | Versi terpasang 1.13.13 (dependency `firebase`) | `node_modules/@firebase/auth/package.json` versi `1.13.13`; entry `react-native` mengekspor `getReactNativePersistence` dan `initializeAuth` (`node_modules/@firebase/auth/dist/index.rn.d.ts:30-40`) |
| `expo-sqlite` | **Belum terpasang** di `mobile/node_modules` | `ls mobile/node_modules/expo-sqlite` -> `No such file or directory`. Expo SDK 58 menyebut versi kompatibel `~58.0.20` di `mobile/node_modules/expo/bundledNativeModules.json` |
| `@react-native-async-storage/async-storage` | **Belum terpasang** di `mobile/node_modules` | `ls mobile/node_modules \| grep -iE "sqlite\|async-storage\|firebase"` -> tidak ada hasil (exit 1). Versi kompatibel Expo SDK 58: `2.2.0` (`bundledNativeModules.json`) |
| `@react-native-firebase/auth` | **Belum terpasang** | tidak ada di `mobile/package.json` |

Batasan M5 yang tetap berlaku: tidak membuat skema SQLite nyata, tidak mengaktifkan Firebase native, tidak menghubungkan backend production, tidak mengubah konfigurasi build, tidak memutuskan OQ secara sepihak.

## 2. Kontrak saat ini yang menjadi dasar

### 2.1 `LoadResult` dan `StorageRepository` (`src/application/ports.ts:3-26`)

```ts
export interface LoadResult {
  state: AppState;
  source: 'empty' | 'stored' | 'migrated' | 'corrupt';
  corrupt: boolean;
  message?: string;
  raw?: string;
  persisted: boolean;
  legacyAvailable: boolean;
}

export interface StorageRepository {
  load(): Promise<LoadResult>;
  save(state: AppState): Promise<boolean>;
  moveCorruptAside(): Promise<boolean>;
  backupText(current?: AppState): Promise<string | null>;
  corruptRaw(fallback?: string): Promise<string | null>;
}
```

Komentar kontrak di `src/application/ports.ts:15-19` menyatakan: web memakai `localStorage` dan membungkus operasi sinkron menjadi Promise; native dapat memakai expo-sqlite/AsyncStorage; `save` **harus atomik**: data bisnis dan antrean pending tersimpan bersama.

### 2.2 Implementasi web yang menjadi acuan semantik

`src/infrastructure/web/storageRepository.ts`:

- Kunci: `STORAGE_KEY = 'manxtask.v2'` (baris 6), `LEGACY_KEY = 'manxtask.v1'` (baris 7), `LEGACY_BACKUP_KEY = 'manxtask.v1.backup'` (baris 8), `CORRUPT_BACKUP_KEY = 'manxtask.v2.backup'` (baris 9).
- `loadState()` (baris 45-98), `saveState()` (baris 100-102), `backupText()` (baris 105-108), `corruptRaw()` (baris 111-113), `moveCorruptAside()` (baris 119-131), `webStorageRepository` (baris 137-143).
- `writeKey()` (baris 23-31) menyimpan cadangan di variabel modul `memoryFallback` (baris 13) bila `localStorage.setItem` gagal, dan mengembalikan `false`. Artinya kegagalan tulis tidak dilempar sebagai exception, melainkan `false`.

### 2.3 `CommitQueue` dan ketergantungannya pada `save` (`src/application/commitQueue.ts`)

- Opsi konstruktor `save: (state: AppState) => Promise<boolean>` (baris 14) dan `blocked?: boolean` (baris 9).
- `setSession(uid)` menaikkan `generation` setiap UID berubah, membuang `pendingRetry`, dan membersihkan `lastError` (baris 82-89).
- `commit(mutate)` hanya bisa berjalan bila tidak blocked (baris 133-136), ada sesi `requestedUid` (baris 137-140), dan `requestedUid` + `requestedGeneration` masih sama dengan sesi saat ini (baris 141-144).
- `planCommit(base, mutate, { uid, now, nextId })` menghitung kandidat utuh tanpa menulis (baris 146-147; implementasi `src/core/commit.ts:143-162`).
- `save` dipanggil di baris 160.

- `saved = await this.save(plan.candidate);` di dalam `try/catch` (baris 158-163): **promise reject dianggap `saved = false`**.

- Bila `!saved`: `pendingRetry = { mutate, uid, generation }`, `lastError = STORAGE_ERROR`, mengembalikan `{ ok: false, state: base (state committed lama), error: STORAGE_ERROR, appended: 0, candidate: plan.candidate }` (baris 164-168). **State committed tidak berubah.**
- Bila `saved === true`: baru `this.raw = plan.candidate` (baris 170), `lastError = null`, dan hasil `{ ok: true, state: candidate, appended }` (baris 171-173).
- Retry memakai intent yang sama, direncanakan ulang di atas state terbaru (`retry()`, baris 108-124), dan ditolak bila sesi sudah berubah (`SESSION_CHANGED_ERROR`, baris 114-119).
- Bukti perilaku: `tests/phase5b.test.ts` (13 skenario concurrency, termasuk baris 777 `persistence gagal (false maupun reject) tidak mengubah state`, baris 821 `data dan pending operations tidak pernah partial commit`), `mobile/tests/storageState.test.ts` (A4 baris 161, A5 baris 182, C25 baris 595).

### 2.4 Migrasi (`src/core/migrate.ts`)

- `MigrationOutcome` (baris 23-29): `{ state, changed, corrupt, message?, legacyAttachedTo? }`.
- `migrateState(input, opts)` (baris 163-264):
  - `null`/`undefined` -> state kosong, `changed: false`, `corrupt: false` (baris 164).
  - Bukan objek JSON -> `fail('Data tersimpan bukan objek JSON yang sah')` (baris 165), `fail()` mengembalikan `corrupt: true` dengan `emptyState` (baris 45-47).
  - `input.version !== 1 && input.version !== 2` -> `fail(\`Versi data ${String(input.version)} tidak dikenal\`)` (baris 166).
  - `baseFrom()` hanya menyalin field yang dikenal (`users`, 7 koleksi bisnis, `syncQueue` lewat `normalizeOperation`, `settings`) dan `version: 2` (baris 122-152). Field lain di luar itu tidak ikut ke state (baris 132-138 untuk koleksi, baris 140-142 untuk `syncQueue`, baris 143-150 untuk `settings`).
  - Validasi baris: id non-kosong, `ownerUid` string, judul tugas string, nama kategori/pelajaran string, `amountMinor`/`limitMinor` safe integer >= 0, tipe transaksi `income`/`expense`, transfer tidak boleh dompet sama (baris 65-85).
  - Migrasi v1: `walletSetup` ditempel ke `walletSetupsByOwner` hanya bila pemiliknya tunggal dan jelas, selain itu disimpan sebagai `LegacyResidue` di `state.legacy` (baris 184-200). v2 menyalin `walletSetupsByOwner` dan `legacy` tervalidasi (baris 201-222).
  - Guard overflow agregat memakai `walletBalances`, `TOTAL_BALANCE_OVERFLOW_ERROR`, dan `financialAggregateError` (baris 235-249; `src/core/finance.ts:40,67,75,118`).
  - `arrayLengthMismatch` menolak bila array input dan hasil validasi panjangnya berbeda (baris 154-161, 251).
  - `changed` = `version === 1 || JSON.stringify(state) !== JSON.stringify(input)` (baris 258).
- `emptyState` (`src/core/types.ts:159-173`) memiliki `version: 2`, semua koleksi kosong, `walletSetupsByOwner: {}`, `syncQueue: []`, `settings: emptySettings` (`themePreference: 'system'`, `remindersEnabled: false`, `notificationPermission: 'default'`, baris 151-155).
- `AppState` (`src/core/types.ts:134-149`) memuat: `version: 2`, `currentUserId`, `users`, `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`, `walletSetupsByOwner`, `syncQueue`, `settings`, `legacy?`.

## 3. A1 - Spesifikasi SQLite `StorageRepository`

### 3.1 Mapping 5 method kontrak dan `DevicePreferencesRepository`

| Method | Kontrak sekarang (`src/application/ports.ts`) | Implementasi web saat ini | Kontrak SQLite Phase 7A yang diwajibkan | Return / error |
| --- | --- | --- | --- | --- |
| `load()` | `Promise<LoadResult>` (baris 21) | `loadState()` (`src/infrastructure/web/storageRepository.ts:45-98`) membaca `manxtask.v2`, lalu `manxtask.v1`, lalu empty; migrasi lewat `migrateState`; data rusak tidak ditimpa | Membaca `kv` key `manxtask.v2` (dokumen `AppState` JSON). Bila tidak ada, baca `manxtask.v1` dan migrasikan. Bila tidak ada keduanya, kembalikan `emptyState`. Semua aturan `LoadResult` (bagian 3.2) wajib sama dengan web. Jika terjadi error SQLite (IO/DB corrupt di tingkat file), `load()` **reject** agar UI menampilkan `load-error` | `Promise<LoadResult>`; reject hanya untuk kegagalan I/O/SQLite, bukan untuk data JSON rusak |
| `save(state)` | `Promise<boolean>` (baris 22) | `saveState(state)` -> `localStorage.setItem('manxtask.v2', JSON.stringify(state))` (baris 100-102) | Satu transaksi SQLite tulis penuh `AppState` ke `kv['manxtask.v2']` (lihat 3.4). `true` hanya setelah `COMMIT` sukses. `false` bila gagal di titik mana pun dan transaksi sudah di-rollback | `Promise<boolean>`; tidak boleh melempar error untuk kegagalan tulis yang terdeteksi (`return false`), dan reject tetap dianggap gagal oleh `CommitQueue` |
| `moveCorruptAside()` | `Promise<boolean>` (baris 23) | `moveCorruptAside()`: salin `manxtask.v2 ?? manxtask.v1` ke `manxtask.v2.backup`, lalu `removeItem(STORAGE_KEY)` (baris 119-131) | Salin dulu (verifikasi baca balik) data rusak ke `kv['manxtask.v2.backup']`, baru hapus kunci sumber yang rusak. `false` bila salinan gagal dibuat; data sumber tidak boleh dihapus dalam kondisi itu. Hanya boleh dipanggil setelah persetujuan eksplisit pengguna (lihat 3.6) | `Promise<boolean>`; `true` juga bila tidak ada data rusak untuk dipindahkan (perilaku web baris 123) |
| `backupText(current?)` | `Promise<string \| null>` (baris 24) | `backupText(current?)`: bila `current` diberikan -> `JSON.stringify(current, null, 2)`; else `manxtask.v2 ?? manxtask.v1 ?? manxtask.v1.backup` (baris 105-108) | Bila `current` diberikan -> pretty JSON dari state tersebut. Else raw string `manxtask.v2 ?? manxtask.v1 ?? manxtask.v1.backup`. Tidak boleh mengubah data | `Promise<string \| null>`; `null` bila tidak ada sumber |
| `corruptRaw(fallback?)` | `Promise<string \| null>` (baris 25) | `corruptRaw(fallback?)`: `manxtask.v2 ?? manxtask.v1 ?? fallback ?? null` (baris 111-113) | Raw string `manxtask.v2 ?? manxtask.v1 ?? fallback ?? null`. Untuk pemulihan data rusak, implementasi native wajib mempertimbangkan `manxtask.v2.backup` (temuan F-7A-02) | `Promise<string \| null>` |
| `DevicePreferencesRepository.load()` | `Promise<DevicePreferences>` (baris 67) | `createMemoryDevicePreferences().load()` (`mobile/src/platform/memoryDevicePreferences.ts:30-32`) | Baca tabel `device_preferences` (lihat 3.8). Row tidak ada -> `{ themePreference: 'system' }` | `Promise<{ themePreference: ThemePreference }>`; nilai dinormalkan oleh `normalizeThemePreference` (`src/core/theme/tokens.ts:80-82`) |
| `DevicePreferencesRepository.save(preferences)` | `Promise<boolean>` (baris 68) | `createMemoryDevicePreferences().save()` (baris 33-40): menormalkan nilai lalu menyimpan; `failNextSave` mengembalikan `false` tanpa mengubah nilai lama | Upsert `device_preferences['themePreference'] = normalizeThemePreference(preferences.themePreference)` dalam transaksi kecil sendiri. Tidak boleh menyentuh `kv` atau data akun | `Promise<boolean>`; `true` hanya setelah commit; `false` bila gagal, nilai lama tetap |

Catatan penting: `save()` menerima seluruh `AppState` (`src/core/types.ts:134-149`), termasuk `syncQueue` dan `settings`, bukan argumen per-koleksi. Implementasi SQLite tidak boleh mengubah kontrak `StorageRepository` atau `CommitQueue` untuk Phase 7A; semua adapter (web, memory, SQLite) harus memenuhi port yang sama (`src/application/ports.ts:20-26`).

### 3.2 Arti setiap field `LoadResult`

| Field | Tipe (`src/application/ports.ts`) | Arti | Kapan bernilai tertentu (perilaku web acuan) | Yang wajib dilakukan SQLite |
| --- | --- | --- | --- | --- |
| `state` | `AppState` (baris 5) | State hasil load yang siap dipakai | `source: 'stored'`: hasil `migrateState` atas `manxtask.v2`. `source: 'migrated'`: hasil migrasi v1. `source: 'empty'`: salinan `emptyState`. `source: 'corrupt'`: `structuredClone(emptyState)` | Sama persis; untuk corrupt jangan pernah mengembalikan state sebagian |
| `source` | `'empty' \| 'stored' \| 'migrated' \| 'corrupt'` (baris 6) | Asal data | `empty`: tidak ada `manxtask.v2` dan tidak ada `manxtask.v1` (baris 91-97). `stored`: ada `manxtask.v2` (baris 48-67). `migrated`: tidak ada `manxtask.v2`, ada `manxtask.v1`, migrasi sukses (baris 69-89). `corrupt`: JSON rusak atau `migrateState` mengembalikan `corrupt` (baris 33-43, 53, 56, 75, 78) | Sama |
| `corrupt` | `boolean` (baris 7) | True bila data tersimpan tidak bisa dibaca/dimigrasikan dan tidak boleh ditimpa | `true` pada semua jalur `corrupt()` (baris 33-43); `false` untuk empty/stored/migrated | Sama; juga `true` bila `source === 'corrupt'` |
| `message` | `string?` (baris 8) | Pesan aman untuk pengguna / diagnostik; tidak boleh berisi payload mentah | Diisi pada corrupt: pesan JSON tidak sah, atau `migrated.message` (`src/core/migrate.ts:45-47`) | Sama; pesan dari `migrateState` harus diteruskan, dengan fallback `'Data tersimpan tidak lengkap.'` untuk v2 dan `'Data lama (v1) tidak lengkap.'` untuk v1 (baris 56, 78) |
| `raw` | `string?` (baris 9) | String mentah yang dibaca dari penyimpanan pada saat load | `stored`: string `manxtask.v2` sebelum migrasi (baris 65). `migrated`: string `manxtask.v1` (baris 87). `corrupt`: string mentah yang gagal dibaca (baris 33-43). `empty`: `undefined` | Sama; `raw` harus byte-identik dengan isi `value` di DB |
| `persisted` | `boolean` (baris 11) | `false` = data berhasil dibaca tetapi tidak berhasil ditulis ke penyimpanan persisten | `empty`: `true` (baris 95). `stored`: `true`, kecuali `migrated.changed` true dan penulisan ulang `manxtask.v2` gagal -> `false` (baris 57-58). `migrated`: hasil `writeKey(STORAGE_KEY, ...)` (baris 80). `corrupt`: `false` (baris 40) | Sama; lihat bagian 3.7 |
| `legacyAvailable` | `boolean` (baris 12) | Apakah data lama (v1) atau backup-nya masih ada di penyimpanan | `readKey(LEGACY_BACKUP_KEY) !== null \|\| readKey(LEGACY_KEY) !== null` (baris 41, 64, 96) dan `true` pada jalur migrated (baris 86) | Sama; untuk SQLite = ada row `manxtask.v1` atau `manxtask.v1.backup` |

Konsumen saat ini: `describeLoadResult` (`mobile/src/features/storage/storageState.ts:47-57`) memetakan `corrupt || source === 'corrupt'` menjadi `{ kind: 'corrupt', message: safeStorageMessage(...) }`; source lain menjadi `{ kind: 'ready', source, persisted }`; `StorageLoadSource` hanya mengizinkan `'empty' | 'stored' | 'migrated'` (baris 13). `storageNotices` (baris 82-107) menampilkan notice `not-persisted` bila `ready` dan `persisted === false`.

### 3.3 Opsi skema SQLite

#### Opsi 1 - Satu dokumen JSON (tabel `kv`)

Mengikuti catatan `ARCHITECTURE.md:182`: "skema awal yang paling aman adalah satu dokumen JSON di tabel `kv(key TEXT PRIMARY KEY, value TEXT)` agar semantik `AppState` persis sama".

Nama database usulan: `manxtask.db` (dibuka sebelum render shell; tidak dikonfigurasi sekarang).

```sql
-- Opsi 1 (rekomendasi):
CREATE TABLE IF NOT EXISTS kv (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS device_preferences (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
```

Isi `kv`:

| key | Isi | Dibaca oleh |
| --- | --- | --- |
| `manxtask.v2` | JSON `AppState` v2 (satu-satunya data bisnis kanonik; termasuk `syncQueue`, `settings`, `legacy`, `walletSetupsByOwner`) | `load`, `save` |
| `manxtask.v1` | JSON lama v1, tidak pernah ditimpa | `load` cadangan migrasi, `backupText`, `corruptRaw` |
| `manxtask.v1.backup` | Salinan mentah v1 sebelum migrasi | `backupText`, `legacyAvailable` |
| `manxtask.v2.backup` | Salinan mentah data rusak sebelum dipindahkan | `moveCorruptAside`, `corruptRaw` (usulan perbaikan F-7A-02) |

`device_preferences` menyimpan row `('themePreference', 'system' | 'light' | 'dark', <iso>)`. `meta` menyimpan `schema_version` (mis. `'1'`) dan `created_at`.

#### Opsi 2 - Tabel per entitas

Tabel: `users`, `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`, `wallet_setups`, `sync_queue`, `device_preferences`, `meta` (dengan `schema_version`). Setiap tabel entitas memuat kolom kunci dan payload, misalnya:

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY NOT NULL,
  owner_uid TEXT NOT NULL,
  deleted_at TEXT,
  updated_at TEXT NOT NULL,
  data TEXT NOT NULL          -- JSON entity utuh
);
CREATE INDEX IF NOT EXISTS idx_tasks_owner ON tasks(owner_uid);

CREATE TABLE IF NOT EXISTS sync_queue (
  operation_id TEXT PRIMARY KEY NOT NULL,
  owner_uid TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation_kind TEXT NOT NULL,
  local_sequence INTEGER NOT NULL,
  state TEXT NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sync_queue_owner_state ON sync_queue(owner_uid, state);
```

#### Perbandingan

| Kriteria | Opsi 1: satu dokumen JSON di `kv` | Opsi 2: tabel per entitas |
| --- | --- | --- |
| Kesederhanaan | Tinggi: satu UPSERT per `save`, mapping `AppState` 1:1, tidak ada mismatch tipe/kolom | Rendah: 11+ tabel, mapping dua arah untuk setiap field opsional (`legacy`, `walletSetupsByOwner`, `settings`, `syncQueue`), rawan drift |
| Atomisitas | `save` = satu transaksi dengan satu baris; rollback otomatis | `save` harus `DELETE`/`INSERT` pada 11+ tabel dalam satu transaksi; lebih banyak titik gagal, tetapi tetap bisa atomik bila dibungkus benar |
| Query | Tidak ada query per entitas (seluruh state dibaca ke memori); cukup untuk aplikasi yang memang memakai `scopeState` di memori (`src/core/access.ts:8-41`) | Query SQL per owner/entitas/tanggal bisa dilakukan, tetapi aplikasi saat ini tidak membutuhkannya |
| Migrasi | `migrateState` langsung atas JSON; `AppState.version` 1/2 tetap berlaku; import/export JSON = raw string yang sama | Migrasi SQL perlu memetakan tiap kolom; `migrateState` tetap perlu dijalankan atas rekonstruksi `AppState` |
| Ukuran / IO | Seluruh dokumen ditulis ulang setiap commit; tumbuh seiring riwayat (7B perlu pruning operasi `synced`) | Hanya baris berubah yang ditulis; lebih hemat untuk dataset besar, tetapi ada overhead transaksi multi-tabel |
| Kesiapan 7B (Firestore sync) | Dokumen mentah tetap satu sumber; 7B dapat menambahkan tabel normalisasi/proyeksi untuk sinkronisasi tanpa mengubah kontrak `save` | Langsung dekat ke skema Firestore per koleksi; pull bisa menulis per dokumen |
| Risiko utama | Ukuran dokumen besar, tidak bisa query SQL per entitas | Ketidakcocokan `AppState` dengan tabel, bug mapping field opsional, lebih banyak kode dan test |
| Kecocokan dengan kontrak sekarang | Persis: `AppState` adalah unit commit (`planCommit` -> `CommitQueue.save(candidate)`, `src/application/commitQueue.ts:147-160`) | Perlu rekonstruksi `AppState` setiap load |
| Kecocokan dengan `ARCHITECTURE.md:182` | Sesuai rekomendasi tertulis | Tidak disebut sebagai skema awal |

**Rekomendasi eksplisit: Opsi 1 untuk Phase 7A.** Alasan:

1. Unit commit aplikasi adalah satu `AppState` utuh (`planCommit` di `src/core/commit.ts:143-162`, `CommitQueue.save` di `src/application/commitQueue.ts:14,160`), sehingga menyimpan satu dokumen JSON membuat atomisitas sama dengan atomisitas satu baris.
2. Semantik `LoadResult`, `raw`, `corrupt`, `legacyAvailable`, dan backup key Map persis sama dengan web (`src/infrastructure/web/storageRepository.ts:45-131`), mengurangi risiko regresi.
3. `migrateState` (`src/core/migrate.ts:163-264`) sudah menjadi satu-satunya tempat aturan validasi dan migrasi v1 -> v2; tidak perlu menduplikasi aturan di lapisan SQL.
4. Opsi 2 dapat ditambahkan di Phase 7B sebagai proyeksi/index untuk sinkronisasi setelah skema Firestore dan kebijakan konflik (`OQ-12`) diputuskan, tanpa mengubah `StorageRepository` (port tetap `load/save`).

### 3.4 Jaminan atomisitas dan durability

Kontrak wajib:

- Satu `save(state)` menulis **seluruh** `AppState` (`users`, `subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`, `walletSetupsByOwner`, `syncQueue`, `settings`, `legacy`, `currentUserId`, `version`) dalam **satu transaksi** SQLite. Tidak boleh ada state setengah tersimpan.
- Jika gagal di tengah (disk penuh, I/O error, proses mati sebelum commit): transaksi di-rollback penuh, baris `manxtask.v2` tetap berisi state sebelumnya, dan `save` mengembalikan `false` (atau reject, yang oleh `CommitQueue` juga dianggap gagal).
- `save` mengembalikan `true` hanya setelah `COMMIT` sukses. Jangan mengembalikan `true` setelah `INSERT` sebelum `COMMIT`.
- `save` tidak boleh memutasi objek `state` yang diberikan.
- Serialisasi in-process sudah dijamin `CommitQueue` (satu job berjalan pada satu waktu lewat `this.chain`, `src/application/commitQueue.ts:44, 126-183`). SQLite tetap harus memakai transaksi eksplisit agar atomik juga apabila ada koneksi lain.

Pseudokode usulan (bukan kode yang dibuat di M5; nama API expo-sqlite harus diverifikasi saat implementasi setelah dependency disetujui):

```ts
// Ilustrasi kontrak, bukan implementasi.
async function save(state: AppState): Promise<boolean> {
  let json: string;
  try {
    json = JSON.stringify(state);
  } catch {
    return false;
  }
  const now = new Date().toISOString();
  let inTransaction = false;
  try {
    await db.execAsync('BEGIN IMMEDIATE');
    inTransaction = true;
    await db.runAsync(
      `INSERT INTO kv(key, value, updated_at) VALUES ('manxtask.v2', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [json, now],
    );
    await db.execAsync('COMMIT');
    inTransaction = false;
    return true;
  } catch {
    if (inTransaction) {
      try {
        await db.execAsync('ROLLBACK');
      } catch {
        // Rollback gagal tetap dianggap gagal tulis.
      }
    }
    return false;
  }
}
```

Untuk Opsi 2, seluruh `DELETE` dan `INSERT` pada semua tabel harus berada dalam blok transaksi yang sama; kegagalan satu tabel -> rollback dan `false`.

PRAGMA yang diusulkan (dijalankan saat membuka koneksi, sebelum operasi pertama):

| PRAGMA | Nilai usulan | Alasan |
| --- | --- | --- |
| `journal_mode` | `WAL` | Write-ahead logging: transaksi tetap aman saat proses crash, pembaca dan penulis tidak saling blokir, dan rollback otomatis saat pemulihan. Catatan: WAL membuat file pendamping `-wal` dan `-shm`; backup file DB harus melakukan checkpoint (`PRAGMA wal_checkpoint(TRUNCATE)`) atau menyalin ketiga file. |
| `synchronous` | `FULL` | Commit baru dilaporkan sukses setelah data ditulis ke media, tahan terhadap mati daya untuk data keuangan. Alternatif `NORMAL` lebih cepat tetapi pada mati daya bisa kehilangan transaksi terakhir (tidak korup); bila `NORMAL` dipilih, keputusan dan hasil pengukuran NFR-06 harus dicatat. |
| `busy_timeout` | `5000` (ms) | Menunggu lock daripada langsung gagal `SQLITE_BUSY` bila ada koneksi/job lain. Serialisasi utama tetap `CommitQueue`. |
| `foreign_keys` | `ON` | Menegakkan integritas referensial bila Opsi 2 dipakai; pada Opsi 1 tidak berpengaruh (tidak ada foreign key). Aman diaktifkan. |

Ketergantungan pada `CommitQueue`:

- `CommitQueue` memanggil `save(plan.candidate)` dan menunggu sampai selesai (`await`, `src/application/commitQueue.ts:160`).
- Hasil `true` -> state committed diganti (`170`), UI menerima state baru.
- Hasil `false` atau promise reject -> `saved = false` (`159-163`), `pendingRetry` disimpan (`165`), `lastError = STORAGE_ERROR` (`166`), state committed lama dipertahankan (`167`), dan `CommitQueue.hasPendingRetry()` true sehingga UI menampilkan `Belum tersimpan` + `Coba lagi` (`mobile/src/features/storage/logoutPolicy.ts:46-51`, `mobile/src/app/settings.tsx` kartu/dialog).
- Setelah aplikasi dimatikan paksa di tengah transaksi, SQLite harus pulih ke state sebelum transaksi; setelah aplikasi dibuka ulang, `load()` tidak boleh pernah mengembalikan state setengah tertulis. Ini harus dibuktikan dengan test crash (bagian 3.9).

### 3.5 Migrasi dan versioning skema

Ada **dua domain versi** yang harus dibedakan:

| Versi | Lokasi | Nilai sekarang | Fungsi |
| --- | --- | --- | --- |
| Versi skema SQLite | `PRAGMA user_version` dan `meta['schema_version']` | `1` (usulan awal) | Struktur tabel fisik (mis. tabel `kv`, `device_preferences`, `meta`) |
| Versi dokumen `AppState` | `state.version` (`src/core/types.ts:135`), divalidasi `migrateState` (`src/core/migrate.ts:166`) | `2` | Bentuk data domain (`AppState` v1/v2) |

Strategi:

1. Saat membuka DB: baca `PRAGMA user_version`. Bila `0`, buat tabel-tabel Opsi 1 (`CREATE TABLE IF NOT EXISTS ...`), isi `meta('schema_version','1')`, set `PRAGMA user_version = 1` dalam satu transaksi. Idempoten.
2. Bila `user_version` lebih kecil dari versi kode, jalankan migrasi skema bertahap. Sebelum migrasi: salin isi `kv` ke backup (`manxtask.v2.backup` atau key berversi seperti `manxtask.schema.v<old>.backup`), jalankan migrasi dalam transaksi, baru naikkan `user_version`. Jika gagal: rollback, data mentah tetap.
3. Migrasi data v1 -> v2 tetap memakai `migrateState` (`src/core/migrate.ts:163-264`), bukan aturan baru di adapter SQLite.

Alur `load()` versi SQLite (harus sepadan dengan `src/infrastructure/web/storageRepository.ts:45-98`):

1. Pastikan skema siap (langkah 1-2 di atas).
2. Baca `kv['manxtask.v2']`.
   - Ada: `JSON.parse`. Gagal -> `LoadResult{ state: emptyState, source: 'corrupt', corrupt: true, message: 'Data tersimpan bukan JSON yang sah. Data mentah tidak ditimpa.', raw: <nilai mentah>, persisted: false, legacyAvailable }` (acuan baris 53). Lalu `migrateState(parsed)`. Bila `migrated.corrupt` -> `corrupt()` dengan `migrated.message ?? 'Data tersimpan tidak lengkap.'` (baris 56). Bila `migrated.changed` -> tulis ulang `manxtask.v2` = `JSON.stringify(migrated.state)` dalam transaksi; `persisted` = hasil tulis (baris 57-58). Kembalikan `source: 'stored'`, `corrupt: false`, `raw: <nilai mentah asli>`, `persisted`, `legacyAvailable` (baris 59-66).
3. Tidak ada `manxtask.v2`, tetapi ada `manxtask.v1`: `JSON.parse`. Gagal -> `corrupt()` dengan `message: 'Data lama (v1) bukan JSON yang sah. Data mentah tidak ditimpa.'`, `raw: <nilai v1>` (baris 75). `migrateState(parsed)`. Bila `migrated.corrupt` -> `corrupt()` dengan `migrated.message ?? 'Data lama (v1) tidak lengkap.'` (baris 78). Bila `manxtask.v1.backup` belum ada, tulis salinan mentah v1 ke `manxtask.v1.backup` (acuan baris 79). Tulis `manxtask.v2` = JSON state hasil migrasi; `persisted` = hasil tulis (baris 80). Kembalikan `source: 'migrated'`, `corrupt: false`, `raw: <nilai v1>`, `legacyAvailable: true` (baris 81-88).
4. Tidak ada keduanya: `structuredClone(emptyState)`, `source: 'empty'`, `corrupt: false`, `persisted: true`, `legacyAvailable: <boolean>`. (baris 91-97).

Kaitan dengan kunci/variabel yang sudah ada:

| Kunci | Asal di kode | Peran pada SQLite |
| --- | --- | --- |
| `manxtask.v2` | `STORAGE_KEY`, `src/infrastructure/web/storageRepository.ts:6` | Dokumen kanonik `AppState` v2 |
| `manxtask.v1` | `LEGACY_KEY`, baris 7 | Data v1; hanya dibaca bila `manxtask.v2` tidak ada; tidak pernah ditimpa |
| `manxtask.v1.backup` | `LEGACY_BACKUP_KEY`, baris 8 | Salinan mentah v1 sebelum migrasi; membuat `legacyAvailable` true |
| `manxtask.v2.backup` | `CORRUPT_BACKUP_KEY`, baris 9 | Salinan mentah data rusak hasil `moveCorruptAside`; tidak boleh ditimpa data lain |
| `manxtask.preview-session` | `PREVIEW_SESSION_KEY`, `src/infrastructure/web/auth/preview.ts:12` | Hanya untuk adapter preview web (auth dev), tidak dipakai Firebase native |

Catatan migrasi awal dari data web/JSON: data `localStorage` web tidak dapat dibaca langsung oleh SQLite native (storage berbeda). Import dari file backup JSON (hasil `backupText`) harus diperlakukan sebagai data v2: baca string -> `JSON.parse` -> `migrateState`, backup raw dulu, baru simpan. Belum ada UI import backup di aplikasi; ini hanya spesifikasi untuk Phase 7A bila fitur itu dibutuhkan.

### 3.6 Korupsi data dan backup

#### Kapan `LoadResult{ corrupt: true }` dikembalikan

1. `manxtask.v2` ada tetapi `JSON.parse` gagal -> `message: 'Data tersimpan bukan JSON yang sah. Data mentah tidak ditimpa.'` (`src/infrastructure/web/storageRepository.ts:53`).
2. `manxtask.v2` valid JSON tetapi `migrateState` mengembalikan `corrupt: true` -> `message = migrated.message ?? 'Data tersimpan tidak lengkap.'` (baris 56). Contoh `migrated.message` dari `src/core/migrate.ts`: `'Data tersimpan bukan objek JSON yang sah'` (baris 165), `'Versi data <x> tidak dikenal'` (baris 166), `'Saldo awal per akun tidak valid'` (baris 203, 207), `'Ada entri data yang tidak dapat dibaca'` (baris 251), `'Saldo dompet melebihi batas angka yang didukung'` (baris 242), `'Total saldo melebihi batas angka yang didukung'` (baris 245), atau pesan dari `financialAggregateError` (baris 247-248).
3. `manxtask.v2` tidak ada, `manxtask.v1` ada tetapi `JSON.parse` gagal -> `message: 'Data lama (v1) bukan JSON yang sah. Data mentah tidak ditimpa.'` (baris 75).
4. `manxtask.v1` valid JSON tetapi `migrateState` corrupt -> `message = migrated.message ?? 'Data lama (v1) tidak lengkap.'` (baris 78).

Isi `raw` untuk corrupt adalah string mentah yang gagal (byte-identik dengan isi penyimpanan); `message` tidak boleh memuat payload, stack trace, atau data bisnis. UI native memakai `safeStorageMessage` (`mobile/src/features/storage/storageState.ts:37-44`) yang menolak pesan yang mengandung `{`, `}`, `[`, `]`, atau pola `"key":`, dan membatasi 240 karakter.

Bukan `corrupt`: kegagalan SQLite/I/O saat membaca database (file DB hilang, permission, disk error) harus membuat `load()` reject -> `storageLoadRunner` mengubahnya menjadi `{ kind: 'load-error' }` (`mobile/src/features/storage/storageLoadRunner.ts:40-47`), bukan state kosong diam-diam.

#### `moveCorruptAside()`

Kontrak: salin dulu, baru hapus.

1. Tentukan sumber yang akan dipindahkan: `manxtask.v2` bila ada, else `manxtask.v1`. Bila tidak ada keduanya, kembalikan `true` (web baris 123).
2. Tulis salinan ke `manxtask.v2.backup` (web `CORRUPT_BACKUP_KEY`, baris 124) dan verifikasi isi yang tertulis sama dengan yang dibaca (read-back).
3. Bila penulisan salinan gagal -> don't delete apa pun, kembalikan `false` (web baris 124). Web `startFreshAfterCorrupt` menampilkan pesan `'Cadangan data lama gagal dibuat. Muat ulang halaman dan coba unduh cadangan dulu.'` (`src/store/store.tsx:285`).
4. Bila salinan berhasil -> hapus kunci sumber yang rusak, kembalikan `true` (web baris 125-130).
5. **Hanya boleh dipanggil setelah persetujuan eksplisit pengguna**, tidak pernah otomatis saat boot/load/logout. Di web, dialog konfirmasi ada di `src/components/StorageNotice.tsx:43-77` (`Mulai dari data kosong`, teks menjelaskan cadangan mentah disimpan lebih dulu), dan `store.startFreshAfterCorrupt` (`src/store/store.tsx:283-303`) memanggil `repository.moveCorruptAside()` baru kemudian `repository.save(next)`. Di native M2-C, `moveCorruptAside()` belum dipanggil di mana pun (lihat `PHASE6B_M2_REPORT.md` baris 594) dan `StorageIssueScreen` baru punya tombol `Coba muat ulang` (`mobile/src/app/settings.tsx` tidak relevan; `mobile/src/features/storage/StorageIssueScreen.tsx:43-51`).

#### `backupText()` dan `corruptRaw()` untuk tombol unduh cadangan

- Web memakai keduanya di `src/components/StorageNotice.tsx:34-38`: untuk `issue.kind === 'corrupt'` -> `corruptRaw()`, untuk `issue.kind === 'write'` -> `backupText()`, lalu file diunduh sebagai `manxtask-cadangan-mentah-<tanggal>.json`.
- Native Phase 7A harus menyediakan tombol unduh/ekspor cadangan minimal untuk data corrupt sebelum menawarkan `Mulai dari data kosong`. Belum ada di M2-C (batasan yang dicatat di `PHASE6B_M2_REPORT.md` baris 737).

Temuan yang harus dibaca implementator Phase 7A:

- **F-7A-01 - `moveCorruptAside()` web hanya menghapus `STORAGE_KEY`.** `src/infrastructure/web/storageRepository.ts:125-127` memanggil `localStorage.removeItem(STORAGE_KEY)` tanpa menghapus `LEGACY_KEY`. Bila data rusak berasal dari `manxtask.v1` (bukan `manxtask.v2`), `moveCorruptAside()` menyalin v1 ke `manxtask.v2.backup` lalu mengembalikan `true`, tetapi `loadState()` berikutnya kembali membaca `manxtask.v1` dan mengembalikan corrupt lagi sampai `startFreshAfterCorrupt` menulis `manxtask.v2` baru. Test yang ada hanya mencakup corrupt `manxtask.v2` (`tests/phase4.test.ts:614-620`). Usulan 7A: hapus kunci sumber yang benar-benar rusak (atau catat `lastCorruptKey` di hasil load), dan tambah test corrupt v1.
- **F-7A-02 - `backupText()`/`corruptRaw()` web tidak pernah membaca `CORRUPT_BACKUP_KEY`.** `src/infrastructure/web/storageRepository.ts:105-113` hanya membaca `STORAGE_KEY`, `LEGACY_KEY`, `LEGACY_BACKUP_KEY`. Setelah `startFreshAfterCorrupt` berhasil, `repository.save(next)` menulis state kosong baru ke `STORAGE_KEY` (`src/store/store.tsx:294`), sehingga `corruptRaw()` mengembalikan state baru, bukan data rusak; satu-satunya salinan data rusak ada di `manxtask.v2.backup` yang tidak punya API baca. Usulan 7A: sediakan pembacaan `manxtask.v2.backup` (mis. `corruptRaw()` fallback ke `CORRUPT_BACKUP_KEY` bila `STORAGE_KEY` sudah bukan data rusak, atau method tambahan `corruptBackupRaw()`), dan pertahankan backup sampai pengguna menyatakan selesai.
- **F-7A-03 - kegagalan simpan preferensi tema tidak terlihat.** `mobile/src/theme/ThemeProvider.tsx:88-96`: `void preferences.save({ themePreference: normalized }).catch(() => false);` mengabaikan hasil `false` dari adapter. Dengan adapter SQLite, kegagalan tulis tema akan hilang diam-diam dan tema kembali ke default setelah restart. Usulan 7A: tangani hasil `false` (mis. notice non-blocking atau retry).
- **F-7A-04 - `auth.signOut()` rejection tidak ditangkap pada jalur logout native.** `mobile/src/store/NativeStoreProvider.tsx:458-465` memakai `try { await auth.signOut(); } finally { ... }` tanpa `catch`; `mobile/src/app/settings.tsx:66-74` juga hanya `try/finally`. Dengan error Firebase native yang mungkin terjadi (mis. `auth/network-request-failed`), promise rejection tidak ditampilkan ke pengguna. Web menyimpan penanganan error di layar. Usulan 7A: `catch` di `signOut` dan tampilkan pesan via `mapAuthError`.

#### Kapan backup boleh dihapus dan bagaimana mencegah kehilangan data permanen

- Backup (`manxtask.v1.backup`, `manxtask.v2.backup`) **tidak boleh dihapus otomatis** saat boot, logout, clear data, atau setelah migrasi sukses.
- Backup boleh dihapus hanya setelah: (a) pengguna secara eksplisit meminta hapus setelah mengunduh/ekspor cadangan, atau (b) kebijakan retensi yang disetujui pemilik produk menetapkannya, dan ditampilkan ke pengguna.
- Pencegahan kehilangan permanen: salin + verifikasi read-back sebelum menghapus sumber; jangan pernah menimpa backup yang sudah ada tanpa menyimpan generasi sebelumnya (mis. suffix timestamp); jangan memakai satu key backup untuk dua makna berbeda; tampilkan path/ukuran cadangan di UI; pertahankan `manxtask.v1.backup` setelah migrasi v1 -> v2.

### 3.7 `persisted = false`

Definisi tepatnya (komentar `src/application/ports.ts:10`): **data berhasil dibaca tetapi tidak berhasil ditulis ke penyimpanan persisten.**

Kapan terjadi pada implementasi acuan:

- `source: 'stored'`: `migrated.changed === true` dan penulisan ulang `manxtask.v2` gagal (`src/infrastructure/web/storageRepository.ts:57-58`).
- `source: 'migrated'`: penulisan `manxtask.v2` gagal setelah migrasi v1 (`baris 80`).
- `source: 'corrupt'`: selalu `false` (`baris 40`), tetapi status corrupt yang memblokir, bukan `persisted=false` yang ditampilkan.
- `source: 'empty'`: `true` (`baris 95`).
- Adapter memory: `notPersistedNextLoad` hanya fixture pengembangan (`mobile/src/platform/memoryStorageRepository.ts:55-58`).

Dampak ke UI:

- `describeLoadResult` (`mobile/src/features/storage/storageState.ts:47-57`) mengembalikan `{ kind: 'ready', source, persisted }`. `persisted=false` **tidak** memblokir mutasi (`isStorageBlocked` hanya `corrupt` atau `load-error`, baris 29-31).
- `storageNotices` (baris 82-107) menambahkan notice `key: 'not-persisted'`, `label: 'Belum persisten'`, `tone: 'warning'`, dengan pesan `'Data terbaca di memori, tetapi belum tersimpan ke penyimpanan persisten.'` bila mode memory, atau `'Data terbaca, tetapi belum berhasil ditulis ke penyimpanan perangkat.'` bila mode persistent. Notice ini dirender di `/settings` (`mobile/src/app/settings.tsx:390-401`, `testID="storage-notice-not-persisted"`).
- Mode memory (`storageMode === 'memory'`) selalu menambah notice info `'Memori sementara'` (`baris 98-105`); pada memory mode `persisted=false` bukan error, sedangkan pada penyimpanan persisten ia peringatan.
- `StorageIssueScreen` hanya dirender saat `isStorageBlocked(status)` (`mobile/src/app/_layout.tsx:75,101-108`), jadi `persisted=false` tidak membuka layar blocked.

Langkah pemulihan untuk Phase 7A: periksa ruang penyimpanan perangkat; coba lagi `load()` (atau biarkan `CommitQueue` menulis pada commit berikutnya); tawarkan unduh cadangan; jangan pernah mengklaim data sudah tersimpan permanen selama `persisted=false`. `loadStorage()` tidak boleh menandai state sebagai berhasil persisten bila penulisan gagal.

### 3.8 `DevicePreferencesRepository` (device-scoped)

Kebutuhan: tema harus bertahan melewati login, logout, ganti akun, dan restart aplikasi. `DevicePreferences` dideskripsikan sebagai preferensi tingkat perangkat, bukan milik akun (`src/application/ports.ts:57-60`).

Kondisi sekarang:

- `createMemoryDevicePreferences` menyimpan `themePreference` di variabel closure; bertahan selama proses hidup, hilang saat process restart (`mobile/src/platform/memoryDevicePreferences.ts:16-20, 21-48`; komentar `src/application/ports.ts:62-65`).
- `RootLayout` membuat satu instance `useState(() => createMemoryDevicePreferences())` lalu memberikannya ke `ThemeProvider` yang membungkus `NativeStoreProvider` (`mobile/src/app/_layout.tsx:137-148`). Urutan ini membuat tema tetap ada pada login, logout, loading, dan ProductionGuard.
- `ThemeProvider` memuat preferensi sekali lewat `preferences.load()` (`mobile/src/theme/ThemeProvider.tsx:62-76`), menormalkan dengan `normalizeThemePreference` (`src/core/theme/tokens.ts:80-82`), dan menyimpan perubahan lewat `preferences.save()` (baris 88-96).
- Tidak ada akses ke `AppState.settings.themePreference` di mobile: `AppState.settings` hanya dipakai web untuk `themePreference` (catatan `ARCHITECTURE.md:385`); mobile tidak membaca/menulis field itu agar tidak ada dual source of truth.

Spesifikasi SQLite Phase 7A:

- Tabel terpisah `device_preferences(key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL)`.
- Row: `key = 'themePreference'`, `value = 'system' | 'light' | 'dark'` (sudah dinormalkan).
- Tidak boleh disimpan di dokumen `kv['manxtask.v2']` (`AppState`) karena: (a) `AppState` adalah data akun yang ikut `scopeState` per `ownerUid` (`src/core/access.ts:8-41`), sedangkan tema berlaku lintas akun; (b) `moveCorruptAside()` dan reset data akun tidak boleh menghapus preferensi tema; (c) `ThemeProvider` berada di luar `NativeStoreProvider` dan harus dapat memuat tema meskipun data akun corrupt/blocked.
- Adapter harus idempoten: `load()` tanpa row mengembalikan `{ themePreference: 'system' }` (`DEFAULT_DEVICE_PREFERENCES`, `mobile/src/platform/memoryDevicePreferences.ts:7`); `save()` menormalkan input tidak valid menjadi `'system'` (perilaku yang diuji di `mobile/tests/devicePreferences.test.ts:20-30`).
- Nilai `AppState.settings.themePreference` masih ada di tipe (`src/core/types.ts:117-121`) untuk kompatibilitas data web/migrasi. Implementasi SQLite harus mempertahankan field tersebut apa adanya di dokumen JSON dan tidak menjadikannya sumber preferensi tema native.

### 3.9 Rencana pengujian Phase 7A (SQLite)

Nama file usulan (belum dibuat):

1. `mobile/tests/storageContract.test.ts` - contract test generik untuk semua implementasi `StorageRepository` (`webStorageRepository`, `createMemoryStorageRepository`, `createSqliteStorageRepository`).
2. `mobile/tests/sqliteStorageRepository.test.ts` - perilaku spesifik SQLite (transaksi, rollback, backup, recovery).
3. `mobile/tests/storageMigration.test.ts` - migrasi v1 -> v2 -> SQLite, corrupt, idempotensi.
4. `mobile/tests/storageFailure.test.ts` - simulasi quota penuh, disk error, crash before/after commit.
5. `mobile/tests/devicePreferencesPersistence.test.ts` - persistensi tema lintas logout/ganti akun/restart.
6. `mobile/tests/syncQueueAtomicity.test.ts` - konsistensi data + `syncQueue`.
7. `mobile/scripts/bench-storage.mjs` (atau test terpisah) - pengukuran NFR-06.

Skenario minimal dan expected result:

| # | Skenario | Expected result |
| --- | --- | --- |
| T1 | `load()` pada DB kosong | `source: 'empty'`, `corrupt: false`, `persisted: true`, `legacyAvailable: false`, `state` deep-equal `emptyState` (`src/core/types.ts:159-173`) |
| T2 | `save(state)` lalu `load()` | `save` mengembalikan `true`; `load` `source: 'stored'`, `corrupt: false`, `state` deep-equal state termasuk `syncQueue`, `settings`, `legacy`, `walletSetupsByOwner` |
| T3 | `load()` saat `manxtask.v2` berisi JSON rusak | `corrupt: true`, `source: 'corrupt'`, `raw` sama persis dengan isi DB, `persisted: false`, `state` = `emptyState`; DB tidak berubah (tidak ada save otomatis) |
| T4 | `load()` saat JSON valid tetapi `version: 99` atau baris tidak valid | `corrupt: true`, `message` dari `migrateState` (`src/core/migrate.ts:166` atau `65-85`), `raw` tetap utuh |
| T5 | `manxtask.v1` ada, `manxtask.v2` tidak | `source: 'migrated'`, `legacyAvailable: true`, `persisted: true`; `manxtask.v1.backup` identik dengan v1; `manxtask.v2` berisi state v2; `load()` kedua `source: 'stored'` dan state identik (idempoten, `migrateState` `changed: false`) |
| T6 | Migrasi v1 ketika penulisan `manxtask.v2` gagal | `source: 'migrated'`, `persisted: false`, `manxtask.v1` dan `manxtask.v1.backup` tidak tertimpa; load berikutnya mencoba lagi |
| T7 | `moveCorruptAside()` sukses | `manxtask.v2.backup` berisi byte-identik data rusak; kunci sumber rusak terhapus; `load()` berikutnya tidak corrupt (empty atau state baru yang disetujui pengguna) |
| T8 | `moveCorruptAside()` saat penulisan backup gagal | Mengembalikan `false`; data rusak asli tetap ada; tidak ada penghapusan |
| T9 | `backupText(current)` dan `corruptRaw(fallback)` | `backupText(current)` = pretty JSON `current`; `backupText()` mengembalikan raw terbaru; `corruptRaw('fallback')` mengembalikan raw atau fallback; tidak pernah melempar untuk data tidak ada (mengembalikan `null`) |
| T10 | `save()` gagal karena quota penuh / disk error (mock error pada `runAsync` atau `COMMIT`) | Promise resolve `false` (atau reject yang ditangani `CommitQueue`); `load()` masih mengembalikan state sebelumnya; tidak ada baris setengah tertulis |
| T11 | Crash sebelum `COMMIT` (throw di dalam transaksi) | Rollback; `save` mengembalikan `false`; state sebelumnya utuh |
| T12 | Crash setelah `COMMIT` tetapi sebelum promise selesai | Setelah restart `load()` membaca state baru; retry commit yang sama (candidate identik) tidak menggandakan data (`operationId`/ID entitas sama) |
| T13 | `CommitQueue` menerima `save` reject | `result.ok === false`, `state` committed lama, `lastError === STORAGE_ERROR`, `hasPendingRetry() === true`; retry memakai intent yang sama (`tests/phase5b.test.ts:777`, `:641`) |
| T14 | Gagal simpan saat ada 1.000 tugas/transaksi | Tidak ada state setengah; `pendingCount` tidak bertambah; UI menampilkan `Belum tersimpan` |
| T15 | Dua penyimpanan data + `syncQueue` | Setelah setiap `save` sukses: setiap operasi `syncQueue` menunjuk `entityId` yang ada di koleksi (untuk create/update) atau merupakan operasi `delete` untuk entitas yang dihapus; tidak ada operasi yatim; setelah `save` gagal: jumlah entitas dan `syncQueue` tidak berubah |
| T16 | `DevicePreferencesRepository` | `save({themePreference:'dark'})` -> `load()` dark; `signOut`/ganti akun tidak mengubah; buat ulang provider/DB -> tetap dark; nilai `'neon'` -> `'system'` (`normalizeThemePreference`) |
| T17 | NFR-06 benchmark | Lihat di bawah; hasil aktual dicatat, bukan angka perkiraan |

Pengukuran NFR-06 (`save` lokal <= 1 detik untuk 1.000 catatan):

- Dataset: 1.000 entitas bisnis total, misalnya 700 `transactions`, 150 `tasks`, 100 `classes`, 25 `categories`, 25 `subjects`, ditambah 100 operasi `pending` di `syncQueue` dan 1 `walletSetupsByOwner`. Dataset deterministik disimpan di fixture test.
- Alat: `performance.now()` di sekitar `await repository.save(state)` dan `await repository.load()`. Lakukan 5 pemanasan, lalu 20 pengukuran, laporkan median, p95, dan maksimum.
- Tempat pengukuran: MuMuPlayer (`127.0.0.1:16384`, Android 12/API 32) dan minimal satu perangkat Android fisik; catat model, versi Android, jenis build (development/APK), dan ukuran file DB.
- Kriteria lulus: median dan p95 `save` <= 1.000 ms, `load` <= 1.000 ms untuk dataset di atas; jika gagal, catat angka apa adanya dan pilih mitigasi (mis. indeks, pruning operasi synced, Opsi 2).
- Status sekarang: **BELUM DIUKUR** (NFR-06 berstatus `NOT IMPLEMENTED` di `PHASE6B_REQUIREMENT_TRACEABILITY.md` baris 117).

### 3.10 Temuan tambahan yang tidak diperbaiki di M5

Temuan di atas (F-7A-01..F-7A-04) adalah catatan audit. Sesuai batasan M5, kode dan test tidak diubah. Rekomendasi perbaikan masuk Phase 7A.

## 4. A2 - Spesifikasi adapter Firebase Auth native (Phase 7A)

### 4.1 Mapping eksplisit setiap anggota `AuthAdapter`

Kontrak: `src/core/auth/types.ts:9-21`. `AuthUser`: `{ uid: string; email: string | null; displayName?: string | null }` (baris 1-5). `AuthKind = 'firebase' | 'preview'` (baris 7).

| Anggota | Kontrak saat ini | Perilaku adapter Firebase native yang diusulkan | Error yang mungkin (dipetakan `mapAuthError`) |
| --- | --- | --- | --- |
| `kind` | `'firebase' \| 'preview'` (baris 10). Web firebase `'firebase'` (`src/infrastructure/web/auth/firebase.ts:85`); memory `'firebase'` (`src/core/auth/memory.ts:31`); preview `'preview'` (`src/infrastructure/web/auth/preview.ts:60`); config error `'firebase'` (`src/core/auth/config.ts:51`) | `'firebase'` | - |
| `google` | `'available' \| 'unavailable'` (baris 12); `'unavailable'` berarti tombol provider tampil jujur belum tersedia. Semua adapter sekarang `'unavailable'` (`firebase.ts:86`, `memory.ts:33`, `preview.ts:61`, `config.ts:52`) | Tetap `'unavailable'` sampai OQ-01 dan kebijakan linking diputuskan (lihat 4.6) | - |
| `currentUser()` | Sinkron, `AuthUser \| null` (baris 13). Web mengembalikan cache `current` (`firebase.ts:29,87`) | Mengembalikan cache `AuthUser \| null` terakhir dari `init()`/listener; tidak boleh async dan tidak boleh membaca storage langsung | - |
| `init()` | `Promise<AuthUser \| null>` (baris 15). Wajib dipanggil sekali saat boot. Web: `authStateReady()`, ambil `currentUser`, pasang `onAuthStateChanged`, lempar `mapAuthError` bila gagal (`firebase.ts:57-82`). `NativeStoreProvider` memanggil sekali di effect boot (`mobile/src/store/NativeStoreProvider.tsx:227-235`) dan menangkap error menjadi `signedIn = null` | Inisialisasi Firebase app + `initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })`; tunggu initial state; pasang listener; kembalikan `AuthUser` atau `null`. Idempoten: panggilan kedua mengembalikan promise in-flight yang sama (pola `initPromise` web, baris 27, 58-59) | `auth/network-request-failed`, `auth/internal-error`, `auth/timeout`, `auth/config-invalid`; error tanpa `code` -> `auth/unknown`, kode tak dikenal memakai `error.message` sebagai fallback (`src/core/auth/types.ts:52-54`) |
| `onChange(callback)` | Mendaftarkan listener perubahan sesi dan mengembalikan fungsi unsubscribe (baris 16). Web memanggil listener pada setiap `onAuthStateChanged`, menunda pemberitahuan saat `profileWrite` berlangsung (`firebase.ts:64-75`) | Memetakan callback ke listener SDK; selalu memanggil `callback(null)` saat sesi hilang (logout eksplisit atau kedaluwarsa) agar `NativeStoreProvider` dapat membedakan sesi berakhir; unsubscribe idempoten | Tidak melempar; error listener tidak boleh menjatuhkan aplikasi (dibungkus try/catch di adapter bila perlu) |
| `signIn(email, password)` | `Promise<AuthUser>` (baris 17). Web: `signInWithEmailAndPassword` (`firebase.ts:93-102`) | `signInWithEmailAndPassword(auth, email.trim(), password)`; kembalikan `{ uid, email, displayName }`; tidak pernah menyimpan password | `auth/invalid-credential`, `auth/invalid-login-credentials`, `auth/wrong-password`, `auth/user-not-found`, `auth/invalid-email`, `auth/missing-password`, `auth/too-many-requests`, `auth/user-disabled`, `auth/operation-not-allowed`, `auth/network-request-failed` |
| `signUp(email, password, displayName?)` | `Promise<AuthUser>` (baris 18). Web: `createUserWithEmailAndPassword` lalu `updateProfile({ displayName })` dengan gate `profileWrite` agar listener tidak menerima nama kosong sementara (`firebase.ts:103-126`) | Sama: buat akun, `updateProfile` bila `displayName?.trim()`, kembalikan `AuthUser` final. Bila OQ-04 memutuskan verifikasi email wajib, panggil pengiriman verifikasi di sini atau setelahnya (belum diputuskan) | `auth/email-already-in-use`, `auth/weak-password`, `auth/invalid-email`, `auth/missing-password`, `auth/operation-not-allowed`, `auth/too-many-requests`, `auth/network-request-failed` |
| `signOut()` | `Promise<void>` (baris 19). Web: `signOut(instanceAuth)` (`firebase.ts:127-135`) | `signOut(auth)`; listener akan memanggil `onChange(null)`. `NativeStoreProvider` menandai logout eksplisit lewat `explicitLogoutRef` (`NativeStoreProvider.tsx:150, 458-465`), sehingga `onChange(null)` tidak memicu `sessionExpired` | `auth/network-request-failed`, `auth/internal-error`, `auth/unknown` |
| `resetPassword(email)` | `Promise<void>` (baris 20). Web: `sendPasswordResetEmail` (`firebase.ts:136-144`) | `sendPasswordResetEmail(auth, email.trim())`; tidak mengubah sesi lokal | `auth/invalid-email`, `auth/user-not-found`, `auth/missing-email`, `auth/too-many-requests`, `auth/network-request-failed`, `auth/internal-error` |

Catatan implementasi: `createFirebaseAuth` web saat ini mengimpor `firebase/app` dan `firebase/auth` secara dinamis (`firebase.ts:40-41`) dan memakai `browserLocalPersistence` (baris 41, 52) serta memeriksa `location.hostname` untuk emulator (baris 45-50). Adapter native **tidak** boleh memakai `createFirebaseAuth` apa adanya karena `location` tidak ada di React Native (pemeriksaan baris 46 akan selalu gagal) dan `browserLocalPersistence` tidak tersedia di React Native. Adapter native membutuhkan modul sendiri, misalnya `mobile/src/platform/firebaseAuth.ts` yang mengimpor entry React Native `firebase/auth` dan memakai `initializeAuth` + `getReactNativePersistence`.

### 4.2 Opsi SDK Firebase Auth native

Fakta yang sudah diverifikasi di repo:

- Root `package.json:17` memasang `firebase` `^13.5.1`; versi terpasang `13.5.1`.
- `@firebase/auth` terpasang `1.13.13`; `package.json`-nya mengekspor kondisi `react-native` -> `./dist/rn/index.js`, dan `node_modules/@firebase/auth/dist/index.rn.d.ts:30-40` mengekspor `getReactNativePersistence(storage)` serta `initializeAuth(app, deps?)`.
- `@firebase/auth` mendeklarasikan peer dependency opsional `@react-native-async-storage/async-storage` `^2.2.0 || ^3.0.0` (`node_modules/@firebase/auth/package.json`).
- Expo SDK 58 `mobile/node_modules/expo/bundledNativeModules.json` mencantumkan `@react-native-async-storage/async-storage` `2.2.0` dan `expo-sqlite` `~58.0.20`.
- `mobile/package.json` belum memiliki `firebase`, `@react-native-async-storage/async-storage`, `expo-sqlite`, atau `@react-native-firebase/*`.

| Aspek | Opsi 1: Firebase JS SDK (`firebase/app` + `firebase/auth`) + AsyncStorage | Opsi 2: React Native Firebase (`@react-native-firebase/app` + `@react-native-firebase/auth`) |
| --- | --- | --- |
| Jalan di Expo Go SDK 58 | Ya, asalkan `@react-native-async-storage/async-storage` dan `firebase` ditambahkan di `mobile/package.json` pada Phase 7A; Expo SDK 58 menyediakan versi kompatibel AsyncStorage 2.2.0. Verifikasi runtime tetap wajib saat implementasi | Tidak. PRD 6.12 baris 293 [S2] dan `ARCHITECTURE.md:223` menyatakan React Native Firebase butuh native build dan tidak berjalan di Expo Go |
| Perubahan konfigurasi build | Minimal: dependency JS + AsyncStorage; tanpa `expo prebuild`/dev client | Wajib native build/prebuild, `google-services.json`, plugin Gradle/app.json; bertabrakan dengan batasan Phase 6B/7A yang belum boleh mengubah build |
| Konsistensi dengan kode web | Tinggi: API modular sama dengan `src/infrastructure/web/auth/firebase.ts`; mapping error sama | Berbeda: API namespaced native, error code sama tetapi adapter terpisah penuh |
| Persistensi sesi | `getReactNativePersistence(AsyncStorage)` (entry RN terverifikasi ada) | Native SDK menyimpan sesi sendiri |
| Sesi offline | Bergantung pada persistensi AsyncStorage; Firebase JS SDK di RN memakai kode JS | Native SDK punya cache token native yang lebih integratif, tetapi butuh APK dev |
| Google Sign-In (jika OQ-01 = ya) | Perlu solusi tambahan (native module Google Sign-In atau expo-auth-session) yang juga butuh konfigurasi | Lebih langsung dengan `@react-native-google-signin/google-signin` / Firebase Auth |
| Dampak ke Phase 8 (APK) | APK tetap perlu build Gradle di Phase 8; JS SDK tetap dapat dipakai di APK nanti | Menambah pekerjaan native build lebih awal |
| Pro | Implementasi cepat, bisa diuji di Expo Go + Auth Emulator sekarang, konsisten dengan web | Fitur native lengkap, offline sesi native |
| Kontra | Menambah dua dependency JS/native (`firebase`, AsyncStorage); perlu verifikasi kompatibilitas Expo Go; token disimpan di AsyncStorage (bukan secure storage) | Tidak dapat dipakai di Expo Go; mengubah konfigurasi build; ruang lingkup lebih besar dari M5/7A |

**Rekomendasi eksplisit: Opsi 1 (Firebase JS SDK + AsyncStorage) untuk Phase 7A.** Alasan: proyek berjalan di Expo Go SDK 58 (lihat `mobile/e2e/README.md:6-8`, `ADR-002-native-technology-stack.md:35-44`), batasan tidak mengubah konfigurasi build tetap berlaku, dan API modular sama dengan adapter web yang sudah teruji (`src/infrastructure/web/auth/firebase.ts`). Opsi 2 dievaluasi ulang pada Phase 8 saat APK/build native sudah menjadi bagian pekerjaan.

Catatan keamanan token: AsyncStorage bukan secure storage. Firebase ID token/refresh token adalah credential sesi; `@firebase/auth` menyimpannya lewat persistence yang diberikan. Bila pemilik produk mensyaratkan secure storage, perlu dependency `expo-secure-store` (tercantum di `bundledNativeModules.json` sebagai `~58.0.4`) dan `getReactNativePersistence` dengan adapter KeyValueStore ke secure store; ini keputusan tambahan yang harus disetujui.

### 4.3 Konfigurasi

Web sekarang (`src/core/auth/config.ts:12-42`, `src/infrastructure/web/auth/index.ts:14-26`, `.env.example:8-16`):

| Variabel web | Kegunaan |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `firebase.apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `firebase.authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `firebase.projectId` |
| `VITE_FIREBASE_APP_ID` | `firebase.appId` |
| `VITE_AUTH_MODE` | `'preview'` atau `'firebase'` (nilai lain = configuration error, `config.ts:86-88`) |
| `VITE_AUTH_EMULATOR` | `'1'` = arahkan ke Auth Emulator; dilarang pada build produksi (`config.ts:94-96`) |

Usulan untuk native (Phase 7A):

| Variabel native usulan | Kegunaan |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | `firebase.apiKey` |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | `firebase.authDomain` |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | `firebase.projectId` |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | `firebase.appId` |
| `EXPO_PUBLIC_AUTH_MODE` | `'preview'` atau `'firebase'` (opsional; kosong = keputusan development/production mengikuti `resolveAuthConfig`) |
| `EXPO_PUBLIC_AUTH_EMULATOR` | `'1'` untuk Auth Emulator; ditolak pada build produksi |

Aturan:

- Gunakan `resolveAuthConfig` (`src/core/auth/config.ts:80-110`) agar keputusan mode sama dengan web: development tanpa konfigurasi -> preview berlabel; mode `firebase` parsial -> configuration error; production + emulator -> error; production + project `demo-*` -> error.
- Jangan menaruh service account, private key, atau `google-services.json` rahasia di repo; Firebase web config (apiKey/projectId/appId) bukan secret tetapi harus dibatasi di Firebase Console saat proyek production dibuat.
- Nilai `EXPO_PUBLIC_*` di-inline Expo ke bundle; jangan pernah memakainya untuk rahasia.

Auth Emulator dari perangkat Android:

- Web/dev host: `http://127.0.0.1:9099` (default `DEFAULT_EMULATOR_URL`, `src/infrastructure/web/auth/firebase.ts:13`; `firebase.json` host `127.0.0.1`, port `9099`).
- Di dalam emulator Android (termasuk MuMuPlayer), `127.0.0.1` menunjuk perangkat itu sendiri, bukan host. Alias host loopback standar emulator Android adalah `10.0.2.2`, sehingga URL emulator native yang diusulkan untuk MuMu/emulator adalah `http://10.0.2.2:9099`; khusus Expo di repo ini sudah dipakai `EXPO_URL=exp://10.0.2.2:8081` untuk MuMu (`mobile/e2e/README.md:163-165` dan `PHASE6B_M4_REPORT.md` bagian 4.3).
- Alternatif untuk perangkat fisik: `adb reverse tcp:9099 tcp:9099` lalu pakai `http://127.0.0.1:9099`, atau ubah host emulator di `firebase.json`/jalankan emulator di `0.0.0.0` lalu pakai IP LAN host. `firebase.json` saat ini hanya mendengarkan `127.0.0.1` (`firebase.json:3-6`).
- Adapter native tidak boleh membawa aturan `location.hostname` web (tidak ada `location`); guard emulator native harus berbasis `__DEV__` + `EXPO_PUBLIC_AUTH_EMULATOR` + build production check di `resolveAuthConfig`.

### 4.4 Error mapping

Sudah ditangani oleh `messages` di `src/core/auth/types.ts:33-48` (dipakai `mapAuthError` baris 50-55 dan `friendlyAuthMessage` baris 57-59):

| Kode | Pesan sekarang |
| --- | --- |
| `auth/invalid-credential` | `Email atau kata sandi salah.` |
| `auth/invalid-login-credentials` | `Email atau kata sandi salah.` |
| `auth/wrong-password` | `Email atau kata sandi salah.` |
| `auth/user-not-found` | `Email atau kata sandi salah.` |
| `auth/invalid-email` | `Format email belum benar.` |
| `auth/missing-password` | `Kata sandi perlu diisi.` |
| `auth/weak-password` | `Kata sandi terlalu lemah. Gunakan minimal 6 karakter.` |
| `auth/email-already-in-use` | `Email ini sudah terdaftar. Masuk saja.` |
| `auth/too-many-requests` | `Terlalu banyak percobaan. Coba lagi beberapa saat lagi.` |
| `auth/network-request-failed` | `Jaringan bermasalah. Periksa koneksi lalu coba lagi.` |
| `auth/operation-not-allowed` | `Metode email/kata sandi belum diaktifkan pada proyek Firebase ini.` |
| `auth/user-disabled` | `Akun ini dinonaktifkan.` |
| `auth/requires-recent-login` | `Masuk ulang untuk melanjutkan tindakan ini.` |
| `auth/emulator-only` | `Emulator hanya boleh dipakai di localhost.` |

Fallback saat ini (`types.ts:53`): `messages[code] ?? (error instanceof Error ? error.message : 'Autentikasi gagal. Coba lagi.')`; kode kosong menjadi `auth/unknown` (baris 54). Karena fallback menampilkan `error.message` mentah (bisa berbahasa Inggris dari SDK), semua kode native yang mungkin muncul harus dipetakan eksplisit.

Kode baru yang perlu ditambahkan (usulan pesan bahasa Indonesia):

| Kode Firebase | Pesan usulan |
| --- | --- |
| `auth/internal-error` | `Layanan autentikasi sedang bermasalah. Coba lagi beberapa saat lagi.` |
| `auth/timeout` | `Permintaan masuk terlalu lama. Periksa koneksi lalu coba lagi.` |
| `auth/quota-exceeded` | `Batas percobaan habis. Coba lagi nanti.` |
| `auth/missing-email` | `Email perlu diisi.` |
| `auth/account-exists-with-different-credential` | `Email ini sudah terdaftar dengan metode masuk lain. Masuk dengan metode tersebut lalu coba lagi.` |
| `auth/provider-already-linked` | `Akun ini sudah terhubung dengan Google.` |
| `auth/credential-already-in-use` | `Akun Google ini sudah terhubung ke akun lain.` |
| `auth/email-change-needs-verification` | `Email baru perlu diverifikasi terlebih dahulu.` |
| `auth/tenant-id-mismatch` | `Konfigurasi akun tidak cocok. Hubungi pengelola aplikasi.` |
| `auth/cancelled-popup-request` | `Proses masuk dibatalkan. Coba lagi.` |
| `auth/popup-closed-by-user` | `Jendela masuk ditutup sebelum selesai. Coba lagi.` |
| `auth/popup-blocked` | `Jendela masuk diblokir. Izinkan popup lalu coba lagi.` |
| `auth/unknown` | `Autentikasi gagal. Coba lagi.` |

(Kode popup hanya relevan bila Google Sign-In web dipakai; kode Google/email-linking relevan bila OQ-01/OQ-04 diputuskan mengaktifkannya.)

### 4.5 Siklus sesi

1. **Boot: `init()` dipanggil sekali.** `NativeStoreProvider` memanggil `auth.init()` di effect pertama (`mobile/src/store/NativeStoreProvider.tsx:227-235`), sebelum `loadStorage()` (baris 243). Hasil `signedIn?.uid ?? null` disimpan ke `uidRef`, `previousUidRef`, dan `setUid` (baris 238-241). Adapter native harus idempoten: panggilan berikutnya mengembalikan promise yang sama (pola `initPromise` di `src/infrastructure/web/auth/firebase.ts:27,57-59`).
2. **Perubahan sesi lewat `onChange`.** Listener dipasang di `NativeStoreProvider.tsx:246-256`:
   - Bila `previousUidRef.current` ada, UID baru `null`, dan `explicitLogoutRef.current` false -> `setSessionExpired(true)` (baris 248-250). Ini yang dipakai untuk sesi kedaluwarsa/token tidak valid/dikeluarkan dari luar.
   - Bila ada UID baru -> `setSessionExpired(false)` (baris 251).
   - `previousUidRef`, `uidRef`, `setUid` diperbarui (baris 252-254).
   - `queueRef.current?.setSession(nextUid)` (baris 255) menaikkan `generation` `CommitQueue` sehingga commit yang antre dari sesi lama ditolak dengan `SESSION_CHANGED_ERROR` (`src/application/commitQueue.ts:82-89, 141-144`).
3. **Stale session / token kedaluwarsa / jaringan putus saat `init()`.** Usulan perilaku native:
   - `init()` mengembalikan `null` bila memang tidak ada sesi tersimpan (tanpa error).
   - Bila SDK masih memiliki sesi tersimpan tetapi refresh token gagal karena jaringan, usulkan jangan memaksa `signOut` otomatis; tampilkan pengguna sebagai belum masuk hanya bila SDK benar-benar tidak mengembalikan sesi, dan jangan mengklaim login palsu. Perilaku Firebase JS SDK pada RN untuk kasus ini harus diuji pada Phase 7A dan dicatat; spesifikasi ini tidak mengklaim hasil yang belum diukur.
   - Bila `init()` melempar error, saat ini `NativeStoreProvider` menangkap dan menyetel `signedIn = null` tanpa pesan (baris 232-235). Web store menyimpan `authInitError` dan menampilkannya di `AuthScreen.tsx:227`. Usulan 7A: tambahkan state setara di native agar alasan kegagalan terlihat, atau minimal catat error tanpa membocorkan token/password.
   - `storageLoadRunner` membuang hasil load yang selesai setelah UID berubah (`mobile/src/features/storage/storageLoadRunner.ts:43,48`).
4. **Logout eksplisit vs sesi berakhir.** `signOut()` di `NativeStoreProvider` menyetel `explicitLogoutRef.current = true` sebelum `auth.signOut()` dan mengembalikannya di `finally`, lalu `setSessionExpired(false)` (baris 458-465). `onChange(null)` selama flag aktif tidak memicu banner. Sebaliknya, `onChange(null)` di luar `signOut()` (mis. token dicabut) memicu `sessionExpired`, dan `LoginScreen` menampilkan `ErrorState` `Sesi berakhir` (`mobile/src/app/auth/login.tsx:53-60`). Development bisa mensimulasikan dengan `simulateSessionExpiry()` (`NativeStoreProvider.tsx:475-478`). E2E: `AUTH-13/13b`; unit: `mobile/tests/storageState.test.ts` C24 (baris 564-594).
5. **Pergantian akun.** Setelah `signIn` akun B, `onChange(B)` menaikkan generation queue; commit akun A yang belum berjalan ditolak. `scopeState(raw, uid)` (`src/core/access.ts:8-41`) memproyeksikan seluruh koleksi, user, wallet setup, dan `syncQueue` hanya milik UID aktif. `scopeState(raw, null)` mengosongkan semua koleksi saat logout. Bukti: `tests/phase5b.test.ts` concurrency 7-9 (baris 694, 722), `mobile/tests/storageState.test.ts` C26 (baris 620), `mobile/tests/crossFeature.test.ts` M3-8 (baris 880), E2E auth AUTH-11d/11e/12 dan M3-H/M3-I.
6. **SYNC-12 untuk Phase 7B.** Sync worker nanti wajib menangkap `(uid, generation)` saat mulai, memeriksa `auth.currentUser()?.uid === ownerUid` sebelum push dan sebelum menerapkan ack/pull, serta membatalkan hasil yang sesinya sudah berubah. Jangan pernah mengirim operasi akun A memakai token sesi B. `CommitQueue` sudah memakai pola generation ini (`src/application/commitQueue.ts:82-89, 127-144`); sync worker harus meniru pola yang sama (`PHASE7B_SYNC_SPEC.md` bagian 4.5).

### 4.6 Email verification dan Google Sign-In

Kondisi saat ini:

- `AuthAdapter` tidak memiliki `sendEmailVerification`, `reload`, atau metode Google Sign-In selain flag `google: 'available' | 'unavailable'` (`src/core/auth/types.ts:9-21`).
- `AuthUser` tidak memiliki `emailVerified` (`types.ts:1-5`).
- Semua adapter memakai `google: 'unavailable'`.
- PRD: `AUTH-03` (Google: pembatalan pemilihan akun kembali ke login tanpa profil setengah jadi, PRD baris 136), `AUTH-06` (dua provider dengan email sama tidak digabung tanpa verifikasi kepemilikan, PRD baris 139), edge case baris 423 (`Dua provider memakai email sama`: minta pembuktian kepemilikan untuk linking, jangan gabungkan data otomatis), `OQ-01` (metode login, PRD baris 460), `OQ-04` (apakah verifikasi email wajib, PRD baris 462).

Opsi ekstensi kontrak (tidak diubah sekarang):

| Opsi | Bentuk | Pro | Kontra |
| --- | --- | --- | --- |
| A. Method opsional di `AuthAdapter` | `sendEmailVerification?(): Promise<void>`, `reloadUser?(): Promise<AuthUser>`, `signInWithGoogle?(): Promise<AuthUser>`; kapabilitas dibaca dari keberadaan method atau flag tambahan (mis. `emailVerification: 'available' \| 'unavailable'`) | Satu port auth; adapter lama (`createConfigErrorAuth`, `createMemoryAuth`, `createPreviewAuth`) tidak wajib diubah karena opsional; `NativeStoreProvider` sudah memegang `auth` | Interface membesar; adapter bisa lupa mengimplementasikan; perlu guard `typeof auth.signInWithGoogle === 'function'`; risiko fitur tampil padahal method tidak tersedia jika kapabilitas tidak eksplisit |
| B. Port terpisah | Mis. `EmailVerificationPort { send(): Promise<void>; reload(): Promise<AuthUser> }` dan `GoogleSignInPort { available: boolean; signIn(): Promise<AuthUser> }` di `src/application/ports.ts` atau `src/core/auth/types.ts`, diinjeksikan opsional ke provider | Kapabilitas eksplisit; adapter lama tidak berubah sama sekali; mudah di-mock dan diuji terpisah; tidak memaksa `AuthAdapter` memikul fitur provider | Wiring tambahan di `NativeStoreProvider` dan komponen; dua objek auth untuk dikelola |

**Rekomendasi teknis: Opsi B (port terpisah) untuk fitur yang belum diputuskan (email verification dan Google), sementara `AuthAdapter` tetap stabil.** Alasan: `AuthAdapter` sudah merupakan kontrak dasar yang diimplementasikan 4 adapter (`firebase`, `preview`, `memory`, `config-error`) dan sudah diuji emulator 15 tes; memisahkan kapabilitas provider yang belum pasti menghindari perubahan breaking pada kontrak inti dan membuat flag `google` tetap jujur. **Status: BELUM DIPUTUSKAN - menunggu keputusan pemilik produk** (OQ-01/OQ-04).

Rekomendasi Google Sign-In: **tetap `google: 'unavailable'` sampai OQ-01 diputuskan** dan sampai solusi Google Sign-In native yang tidak membutuhkan perubahan build disetujui. Di Expo Go, Google Sign-In native biasanya membutuhkan konfigurasi/deep link/native module yang belum ada di repo; jangan menampilkan tombol yang tidak berfungsi. Untuk linking (AUTH-06), jangan pernah menggabungkan data dua provider berdasarkan email saja: minta pengguna login dengan provider asal untuk membuktikan kepemilikan, baru tawarkan linking.

### 4.7 Rencana pengujian Phase 7A (Auth)

1. **Web Auth Emulator yang sudah ada:** `tests/auth.emulator.test.ts` (15 tes) dijalankan dengan `npm run test:auth:emulator` (script `package.json:14`). Cakupan: pemilihan mode firebase/preview/configuration error (baris 67, 88, 104), penolakan emulator non-localhost (128), init tanpa sesi (139), registrasi + displayName (149), email duplikat (163), logout (167), login benar/salah/email tidak terdaftar (176, 182, 188), validasi email/password (193), reset password (201), pergantian akun A/B (205), kegagalan koneksi (222).
2. **Adapter native dengan mock SDK (usulan file `mobile/tests/firebaseAuthNative.test.ts`):** mock modul `firebase/auth` (atau inject factory): `init()` sekali dan idempoten; `init()` mengembalikan user tersimpan; `onChange(null)` memicu `sessionExpired` hanya bila bukan logout eksplisit; `signIn` memetakan semua kode error di 4.4 ke pesan Indonesia; `signUp` mengirim displayName; `signOut` mengembalikan `onChange(null)`; `resetPassword`; tidak ada password/token yang ditulis ke console/log.
3. **Session restore + signOut + account switch (usulan `mobile/tests/authSession.test.ts`):** boot dengan sesi A -> state terproyeksi A; `signOut` eksplisit -> tidak ada banner `Sesi berakhir`; `onChange(null)` dari luar -> banner muncul; login B -> data A tidak terlihat (`scopeState`), commit antrean A ditolak (`SESSION_CHANGED_ERROR`).
4. **Auth Emulator native (setelah dependency disetujui):** jalankan `npm run emulator:auth` di host, arahkan adapter native ke `http://10.0.2.2:9099` dari MuMuPlayer, uji daftar/masuk/keluar/reset/ganti akun sama seperti 15 tes web; catat hasil aktual.
5. **Kegagalan jaringan:** mock `auth/network-request-failed` saat `init`, `signIn`, `signUp`, `resetPassword`, `signOut`; pastikan pesan Indonesia tampil, tidak ada data lokal yang terhapus (AUTH-08), dan state tidak diklaim tersimpan.

### 4.8 Keamanan

- NFR-03 (PRD baris 305): log dan telemetry tidak boleh memuat password, token, judul tugas, catatan transaksi, atau nominal pribadi. Jangan pernah `console.log` credential, refresh token, atau ID token; jangan menaruh `auth.currentUser` mentah di log.
- Service account Firebase (private key) tidak boleh ada di repo, `EXPO_PUBLIC_*`, atau bundle aplikasi. Aplikasi hanya memakai Firebase web config (apiKey, authDomain, projectId, appId).
- Password tidak boleh disimpan di `AppState`/`User` (AUTH-05; lihat `src/core/types.ts:23-29` yang tidak memiliki field password).
- Build production harus tetap fail-closed: `__DEV__ ? NativeStoreProvider : ProductionGuard` (`mobile/src/app/_layout.tsx:141-147`) sampai adapter production disetujui dan diuji. `ProductionGuard` menampilkan `Mode pengembangan tidak tersedia` (baris 38-51).

## 5. Keputusan terbuka untuk Phase 7A (BELUM DIPUTUSKAN)

### OQ-01 - Apakah Google Sign-In wajib pada APK pertama?

- **Pertanyaan:** Apakah "semuanya" pada metode login juga berarti email/kata sandi dan Google sama-sama wajib pada APK pertama? (PRD baris 460.)
- **Kondisi saat ini di kode:** `AuthAdapter.google` bertipe `'available' | 'unavailable'` (`src/core/auth/types.ts:12`) dan semua adapter mengembalikan `'unavailable'` (`src/infrastructure/web/auth/firebase.ts:86`, `src/core/auth/memory.ts:33`, `src/infrastructure/web/auth/preview.ts:61`, `src/core/auth/config.ts:52`). Tidak ada tombol Google di UI native maupun web; tidak ada method Google di `AuthAdapter` (`src/core/auth/types.ts:9-21`). Dependency Google Sign-In native tidak terpasang (`mobile/package.json`).
- **Opsi:**
  1. **Google tidak wajib untuk APK pertama (email/kata sandi saja).** Pro: ruang lingkup lebih kecil, tidak perlu native module/deep link baru, bisa memakai Firebase JS SDK + Auth Emulator sekarang. Kontra: bila OQ-01 ternyata wajib, UI/tombol dan linking harus ditambah di 7A sebelum APK.
  2. **Google wajib.** Pro: sesuai interpretasi "semuanya". Kontra: di Expo Go SDK 58 Google Sign-In native membutuhkan konfigurasi tambahan/native build; menambah dependency dan konfigurasi yang belum boleh diubah; butuh keputusan desain tombol/provider dan linking AUTH-06.
- **Rekomendasi teknis:** tetap `google: 'unavailable'` dan selesaikan 7A dengan email/kata sandi + Firebase Auth Emulator sampai pemilik produk memutuskan OQ-01. Alasan: tidak memalsukan fitur, tidak mengubah konfigurasi build, dan inti auth native sudah dapat diuji tanpa Google.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak:** bila dijawab "tidak wajib": 7A tidak perlu Google/linking; bila "wajib": 7A perlu menambah port/method Google, dependency/konfigurasi native, dan uji emulator/perangkat sebelum APK.

### OQ-04 - Apakah verifikasi email wajib; bagaimana kebijakan kata sandi?

- **Pertanyaan:** Apakah verifikasi email wajib dan bagaimana kebijakan kata sandi? (PRD baris 462.)
- **Kondisi saat ini di kode:** `AuthAdapter` tidak memiliki `sendEmailVerification`/`reload` dan `AuthUser` tidak memiliki `emailVerified` (`src/core/auth/types.ts:1-21`). Pesan kode error password sudah ada (`auth/weak-password`, `auth/missing-password`, `src/core/auth/types.ts:38-40`). Auth Emulator web belum menguji verifikasi email (`tests/auth.emulator.test.ts`).
- **Opsi:**
  1. **Verifikasi email tidak wajib untuk MVP; kata sandi minimal 6 karakter (mengikuti `auth/weak-password` Firebase).** Pro: tidak mengubah `AuthAdapter`/UI alur masuk; pendaftaran langsung bisa dipakai; sesuai status sekarang. Kontra: akun bisa memakai email yang belum terbukti miliknya; risiko untuk reset/linking.
  2. **Verifikasi email wajib sebelum fitur tertentu (atau sebelum masuk).** Pro: keamanan lebih baik, memenuhi AUTH-06 untuk linking. Kontra: butuh method/port baru, state `emailVerified`, layar menunggu verifikasi, pengiriman email nyata, dan penanganan offline; menambah lingkup 7A.
- **Rekomendasi teknis:** untuk 7A awal, tidak memblokir alur lokal dengan verifikasi email; tambahkan kapabilitas opsional (`EmailVerificationPort`, lihat 4.6) dan putuskan gerbangnya setelah keputusan produk, minimal wajibkan verifikasi sebelum linking provider kedua (AUTH-06). Alasan: menjaga 7A tetap dapat diuji dengan Auth Emulator dan tidak membuat UI palsu untuk email yang belum dikirim.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak:** bila wajib: 7A harus menambah method/port, pesan, test emulator, dan layar penanganan; bila tidak: 7A cukup email/password dan reset password.

### OQ-07 - Bagaimana logout, pergantian akun, dan pemulihan ketika ada perubahan belum tersinkron?

- **Pertanyaan:** Kebijakan logout, pergantian akun, dan pemulihan ketika ada perubahan belum tersinkron (PRD baris 465). Usulan awal PRD (AUTH-07 baris 140): menunda logout sampai perubahan terkirim, dengan pilihan membatalkan logout.
- **Kondisi saat ini di kode:**
  - Pending operations disimpan di `AppState.syncQueue` (`src/core/types.ts:103-114, 146`) dan `pendingCount` dihitung per `ownerUid` (`src/core/commit.ts:176-178`).
  - Dialog logout native: `logoutPrompt` di `mobile/src/features/storage/logoutPolicy.ts:74-111` (menampilkan jumlah pending, cloud sync belum tersedia, queue tidak dihapus, memory sementara; blok saat saving/failed save menunggu retry); `canSignOut` baris 54-64; dipakai `mobile/src/app/settings.tsx:76-110`.
  - Logout tidak menghapus `syncQueue`; `CommitQueue.setSession(null)` hanya menaikkan generation (`src/application/commitQueue.ts:82-89`). Test: `mobile/tests/storageState.test.ts` A6 (baris 207), C20-C26.
  - Saat ini tidak ada sinkronisasi cloud sehingga pending tidak pernah terkirim; semua pending tetap di perangkat.
- **Opsi:**
  1. **Tetap seperti sekarang (peringatan + izinkan keluar tanpa mengirim, queue dipertahankan lokal).** Pro: tidak pernah membuang perubahan, tidak memblokir pengguna saat offline; queue milik akun lama tetap aman dan hanya tampil saat akun itu masuk kembali. Kontra: perubahan belum ada di server; bila aplikasi diuninstall/data dihapus sebelum sync, perubahan hilang (PRD baris 435).
  2. **Tunda logout sampai semua pending terkirim (usulan awal PRD), dengan tombol batal.** Pro: sesuai usulan PRD, mengurangi risiko data belum terkirim. Kontra: saat offline atau server gagal, pengguna tidak bisa logout; membutuhkan sync worker 7B dan kebijakan timeout; tidak dapat diuji penuh di 7A tanpa sync.
  3. **Tawarkan "keluar tanpa menyimpan" / buang perubahan.** Pro: pengguna bisa keluar cepat. Kontra: PRD baris 421 melarang membuang perubahan secara diam-diam; harus konfirmasi destruktif ekstra; saat ini sengaja tidak ditawarkan (`logoutPolicy.ts:66-73`).
- **Rekomendasi teknis:** pertahankan opsi 1 untuk Phase 7A (peringatan + queue tidak dihapus), dan implementasikan opsi 2 sebagai pilihan tambahan setelah sync worker 7B tersedia; jangan menambahkan opsi discard. Alasan: 7A belum punya `SyncTransport` yang berfungsi, sehingga menunda logout tidak bisa menjamin pengiriman.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak:** bila 7A sudah wajib menunda logout, 7A harus menambah sync/drain queue sebelum `signOut`; bila tidak, 7A cukup mempertahankan perilaku M2-C dan 7B menambah kebijakan final.

### OQ-13 - Firestore sebagai database cloud dan SQLite sebagai penyimpanan lokal diterima, atau memilih native persistence?

- **Pertanyaan:** Firestore sebagai database cloud dan SQLite sebagai penyimpanan lokal diterima, atau memilih pendekatan native persistence? (PRD baris 471.)
- **Kondisi saat ini di kode:** tidak ada adapter SQLite (`mobile/package.json`), tidak ada Firestore (tidak ada dependency `firebase/firestore` di kode aplikasi; root hanya memakai `firebase/auth` di `src/infrastructure/web/auth/firebase.ts`). `StorageRepository` sudah dirancang untuk native (`src/application/ports.ts:15-19`).
- **Opsi:**
  1. **SQLite local + Firestore cloud (sesuai PRD 6.12 baris 284).** Pro: offline-first, sesuai kontrak `StorageRepository`, `expo-sqlite` tersedia di daftar modul Expo SDK 58; spec ini siap. Kontra: butuh dependency `expo-sqlite` dan implementasi adapter.
  2. **AsyncStorage/KeyValueStore untuk seluruh `AppState` (tanpa SQLite).** Pro: lebih sederhana, dependency AsyncStorage sudah diperlukan untuk Firebase Auth persistence. Kontra: tidak ada transaksi SQLite yang jelas, ukuran besar satu nilai berisiko, PRD menyebut expo-sqlite sebagai usulan, kurang cocok untuk 7B.
  3. **Pendekatan native Firestore (React Native Firebase) dengan cache offline.** Pro: caching native. Kontra: butuh native build, tidak jalan di Expo Go, konflik dengan roadmap 7A SQLite.
- **Rekomendasi teknis:** Opsi 1 (SQLite + Firestore), sesuai PRD 6.12 dan `ARCHITECTURE.md:182`. Alasan: kontrak `StorageRepository` dan `loadState/saveState` sudah disusun untuk seluruh `AppState` dan transaksi lokal; SQLite memberi transaksi/rollback yang dibutuhkan.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak:** menentukan dependency yang dipasang di Phase 7A (`expo-sqlite`) dan bentuk adapter; bila ditolak, spesifikasi 3.3 harus direvisi ke adapter alternatif.

### OQ-12 - Aturan konflik edit/edit dan hapus/edit pada dua perangkat?

- **Pertanyaan:** Kebijakan konflik edit/edit dan hapus/edit pada dua perangkat (PRD baris 470; juga PRD 6.11 SYNC-08/09 baris 269-270 dan edge case baris 419-420).
- **Kondisi saat ini di kode:** `SyncOperation` tidak memiliki `baseVersion`/`deviceId` (`src/core/types.ts:103-114`); `SyncTransport` hanya `push` (`src/application/ports.ts:42-44`); `diffOperations` mencatat `delete` dari `deletedAt` (`src/core/commit.ts:124, 128`); belum ada pull/conflict. Status terperinci ada di `PHASE7B_SYNC_SPEC.md` bagian 6.
- **Rekomendasi teknis awal:** konflik edit/edit ditampilkan ke pengguna (simpan kedua versi) untuk transaksi keuangan, minimal tidak menimpa diam-diam; detail opsi dan dampak ada di `PHASE7B_SYNC_SPEC.md` bagian 6.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak:** menentukan desain `baseVersion`, bentuk `PullResult`, dan UI resolusi di Phase 7B.

### OQ-06 - Kebijakan saldo negatif/koreksi saldo awal/biaya transfer?

- **Pertanyaan:** PRD baris 464: transfer melebihi saldo asal sudah ditolak; bagaimana koreksi/tanggal efektif saldo awal, saldo negatif akibat pengeluaran, dan biaya transfer?
- **Kondisi saat ini di kode:** `assertWalletProjection` (`src/core/finance.ts:118-132`) menolak saldo negatif dan overflow; `migrateState` menolak nominal/overflow; kebijakan saat ini teruji di `mobile/tests/integrity.test.ts` (baris 413) dan `mobile/tests/m4b.test.ts` (baris 252, 507, 939).
- **Opsi:** (a) pertahankan aturan sekarang (saldo tidak boleh negatif, saldo awal >= 0, tanpa biaya transfer); (b) izinkan saldo negatif dengan aturan khusus; (c) tambahkan biaya transfer sebagai transaksi expense terpisah.
- **Rekomendasi teknis:** pertahankan aturan sekarang untuk 7A/7B sampai ada keputusan; aturan ini memudahkan validasi server-side di Firestore rules.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak:** bila berubah, `src/core/finance.ts`, rules Firestore, dan test keuangan harus diperbarui sebelum 7B.

## 6. Indeks bukti file dan baris

- `src/application/ports.ts`: `LoadResult` 4-13, `StorageRepository` 20-26, `KeyValueStore` 29-33, `SyncAck` 35-39, `SyncTransport` 42-44, `Clock` 47-50, `IdGenerator` 53-55, `DevicePreferences` 58-60, `DevicePreferencesRepository` 66-69.
- `src/application/commitQueue.ts`: `blocked`/`save` option 7-17, `setSession` 82-89, `retry` 108-124, `enqueue` 126-184, `save` call 158-168, commit state 170-173.
- `src/core/commit.ts`: `STORAGE_ERROR` 36, `NO_ACCOUNT_ERROR` 37, `guardOwnership` 50-90, `nextSequence` 92-94, `diffOperations` 96-141, `planCommit` 143-162, `pendingCount` 176-178.
- `src/core/migrate.ts`: `MigrationOutcome` 23-29, `fail` 45-47, `validateRows` 65-85, `normalizeOperation` 102-119, `migrateState` 163-264.
- `src/core/types.ts`: `BaseEntity` 15-21, `AppState` 134-149, `emptySettings` 151-155, `emptyState` 159-173, `BUSINESS_COLLECTIONS` 176-184, `SyncOperation` 103-114.
- `src/core/auth/types.ts`: `AuthUser` 1-5, `AuthAdapter` 9-21, `AuthError` 23-31, `messages` 33-48, `mapAuthError` 50-55, `friendlyAuthMessage` 57-59.
- `src/core/auth/config.ts`: `FirebaseRuntimeConfig` 12-17, `CONFIG_ENV_VARS` 32, `createConfigErrorAuth` 48-61, `resolveAuthConfig` 80-110.
- `src/infrastructure/web/storageRepository.ts`: keys 6-9, `corrupt` 33-43, `loadState` 45-98, `saveState` 100-102, `backupText` 105-108, `corruptRaw` 111-113, `moveCorruptAside` 119-131, `webStorageRepository` 137-143.
- `src/infrastructure/web/auth/firebase.ts`: `DEFAULT_EMULATOR_URL` 13, `createFirebaseAuth` 25, `instance` 38-55, `init` 57-82, `google` 86, `signIn` 93-102, `signUp` 103-126, `signOut` 127-135, `resetPassword` 136-144.
- `mobile/src/platform/memoryStorageRepository.ts`: `load` 36-75, `save` 76-92, `moveCorruptAside` 93-95, `backupText` 96-99, `corruptRaw` 100-102, fixture fault injection 106-121.
- `mobile/src/platform/memoryDevicePreferences.ts`: `DEFAULT_DEVICE_PREFERENCES` 7, `createMemoryDevicePreferences` 21-48.
- `mobile/src/features/storage/storageState.ts`: messages 21-26, `isStorageBlocked` 29-31, `safeStorageMessage` 37-44, `describeLoadResult` 47-57, `storageNotices` 82-107, `pendingOperationsFor` 113-116, `storageIssueCopy` 125-135.
- `mobile/src/features/storage/storageLoadRunner.ts`: `createStorageLoadRunner` 26-69.
- `mobile/src/features/storage/logoutPolicy.ts`: `saveRetryPending` 46-51, `canSignOut` 54-64, `logoutPrompt` 74-111.
- `mobile/src/store/NativeStoreProvider.tsx`: props 113-121, repository/auth defaults 129-135, `loadStorage` 170-219, auth init/listener 227-262, `commitInternal` 282-304, `retrySave` 311-332, `signOut` 445-473, `simulateSessionExpiry` 475-478.
- `mobile/src/theme/ThemeProvider.tsx`: fallback 44, load effect 62-76, `setPreference` 88-96.
- `mobile/src/app/_layout.tsx`: `ProductionGuard` 38-51, `RootNavigator` 66-133, `RootLayout` 135-151.
