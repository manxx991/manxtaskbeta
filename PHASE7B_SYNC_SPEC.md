# PHASE7B_SYNC_SPEC.md - Phase 7B Firestore Synchronization - Spesifikasi Ekstensi Kontrak

- Proyek: `D:\ManxTask`
- Tanggal: 28 Desember 2026
- Branch: `main` (aktual; `phase-6b/native-feature-integration` dan `origin/phase-6b/native-feature-integration` menunjuk commit yang sama)
- HEAD kode saat spesifikasi ditulis: `559de9aec1c3710d71f73d6cd3387d1d83304730`
- Baseline/tag: `phase-6a-complete` = `338cbe09d1e99d3814dd48db2fd283b1634bd08b` (annotated tag object `f7bf694b7fb083e93b998425bd493bf26b49126b`)
- Status: **spesifikasi dan handoff. Belum ada implementasi, belum ada ekstensi tipe, belum ada rules Firestore yang dibuat.** Perilaku aplikasi tidak berubah.
- Dokumen pendamping: `PHASE7A_BACKEND_SPEC.md`, `PHASE6B_M5_REPORT.md`, `PHASE6B_FUNCTIONAL_AUDIT.md` bagian 5, `ARCHITECTURE.md` bagian 5-7, `PRD_Aplikasi_Pelajar_MVP_v0.1.md` bagian 6.11, 7, 8, 10.

## 1. Lingkup dan dasar

Dokumen ini menetapkan spesifikasi ekstensi kontrak untuk Phase 7B (Firestore Synchronization & Security Rules) tanpa mengubah kode. Semua pernyataan kondisi sekarang mengacu ke file dan baris pada commit di atas.

Acuan utama:

- `src/core/types.ts`: `SyncState` (baris 101), `SyncOperation` (baris 103-114), `AppState` (baris 134-149), `BUSINESS_COLLECTIONS` (baris 176-184), `DeviceSettings` (baris 117-121), `emptyState` (baris 159-173)
- `src/application/ports.ts`: `SyncAck` (baris 35-39), `SyncTransport` (baris 42-44), `KeyValueStore` (baris 29-33)
- `src/core/commit.ts`: `nextSequence` (baris 92-94), `diffOperations` (baris 96-141), `planCommit` (baris 143-162), `pendingCount` (baris 176-178)
- `src/core/migrate.ts`: `normalizeOperation` (baris 102-119), `migrateState` (baris 163-264)
- `src/core/access.ts`: `scopeState` (baris 8-41)
- `src/application/commitQueue.ts`: `setSession` (baris 82-89), `enqueue` (baris 126-184)
- `src/infrastructure/web/storageRepository.ts`: kunci `manxtask.v2`, `manxtask.v1`, `manxtask.v1.backup`, `manxtask.v2.backup` (baris 6-9)
- `PRD_Aplikasi_Pelajar_MVP_v0.1.md` bagian 6.11 (baris 260-275), 7 (baris 371-406), 8 (baris 408-435), 10 (baris 456-478)
- `tests/phase5b.test.ts` (commit queue), `mobile/tests/storageState.test.ts`

## 2. B1 - Kondisi kontrak sekarang (dengan file + baris)

### 2.1 `SyncOperation` (`src/core/types.ts:101-114`)

```ts
export type SyncState = 'pending' | 'synced';

export interface SyncOperation {
  operationId: string;
  ownerUid: string;
  entityType: string;
  entityId: string;
  operationKind: 'create' | 'update' | 'delete';
  payload: unknown;
  localSequence: number;
  state: SyncState;
  retryCount: number;
  lastError?: string;
}
```

Fakta yang ada di kode:

- `operationId` dibuat sekali saat `diffOperations` membuat operasi (`src/core/commit.ts:102-113`, `createId = deps.nextId ?? newId`; `newId` adalah `uid()` dari `src/core/id.ts:1-4`).
- `ownerUid` diisi `deps.uid` (baris 106), yaitu UID aktif yang meng-commit.
- `entityType` adalah string: untuk 7 koleksi bisnis nilainya `subject`, `task`, `class`, `category`, `transaction`, `budget`, `transfer` (`BUSINESS_COLLECTIONS`, `src/core/types.ts:176-184`; dipakai di `src/core/commit.ts:116-130`), ditambah `walletSetup` (`src/core/commit.ts:132-139`).
- `payload` untuk create/update adalah baris entitas utuh; untuk penghapusan baris fisik adalah `{ id, deletedAt }` (`src/core/commit.ts:128`); untuk soft delete (`deletedAt` berubah dari kosong menjadi terisi) `operationKind` menjadi `delete` dengan payload baris utuh (baris 124).
- `localSequence` = `nextSequence(next.syncQueue)` = nilai maksimum `localSequence` yang ada + 1 (`src/core/commit.ts:92-94, 99`); selalu naik per operasi dalam satu state, tetapi tidak global antar perangkat.
- `state` saat dibuat selalu `'pending'` (baris 111); `retryCount` selalu `0` (baris 112); `lastError` opsional (baris 113).
- `normalizeOperation` pada `migrateState` hanya mempertahankan `state === 'synced'`, selain itu menjadi `'pending'` (`src/core/migrate.ts:115`), dan hanya menyalin field di atas (`102-119`). Field baru pada `SyncOperation` akan dibuang oleh `normalizeOperation` sampai fungsi itu diperluas.
- Saat ini tidak ada kode produksi yang mengubah `state` menjadi `'synced'`; grep `'synced'` hanya menemukan `src/core/types.ts:101`, `src/core/migrate.ts:115`, dan test `mobile/tests/storageState.test.ts:75, 231`. Tidak ada sync worker.

### 2.2 `SyncTransport` dan `SyncAck` (`src/application/ports.ts:35-44`)

```ts
export interface SyncAck {
  operationId: string;
  accepted: boolean;
  error?: string;
}

/** Transport sinkronisasi masa depan. Belum ada implementasi pada Phase 5B. */
export interface SyncTransport {
  push(ownerUid: string, operations: SyncOperation[]): Promise<SyncAck[]>;
}
```

Fakta:

- Hanya ada `push(ownerUid, operations)`. Tidak ada `pull`, `ack`, cursor, `deviceId`, atau payload konflik.
- Tidak ada implementasi `SyncTransport` di `src/` atau `mobile/src/` (hanya tipe di `ports.ts` dan rujukan `ARCHITECTURE.md`).
- `SyncAck` hanya `{ operationId, accepted, error? }`; tidak ada versi/updatedAt server.

### 2.3 `diffOperations`, `nextSequence`, `pendingCount` (`src/core/commit.ts`)

- `diffOperations(base, next, deps)` (baris 96-141):
  - Mencatat operasi untuk 7 koleksi bisnis (baris 116-130) dan `walletSetupsByOwner` (baris 132-139).
  - `create` bila ID belum ada di base (baris 121-122); `update` bila berubah (baris 123-125); `delete` bila baris hilang atau `deletedAt` baru terisi (baris 124, 127-129).
  - Payload delete untuk baris yang hilang fisik hanya `{ id: prev.id, deletedAt: prev.deletedAt ?? timestamp }` (baris 128).
  - `nextSequence(next.syncQueue)` (baris 99) menaikkan `localSequence` mulai dari max+1.
- `pendingCount(state, uid?)` (baris 176-178): menghitung `op.state === 'pending'` dan (bila `uid` diberikan) `op.ownerUid === uid`. Ini satu-satunya selector pending; dipakai `pendingOperationsFor` (`mobile/src/features/storage/storageState.ts:113-116`) dan `NativeStoreProvider` (`mobile/src/store/NativeStoreProvider.tsx:485`).
- `planCommit` menambahkan `ops` ke `next.syncQueue` pada kandidat (baris 160) sehingga operasi pending dan data bisnis berada dalam satu dokumen `AppState` yang sama dan disimpan atomik oleh `CommitQueue.save` (`src/application/commitQueue.ts:158-173`).

### 2.4 Keterbatasan yang sudah diketahui (kontrak ini **belum cukup** untuk Phase 7B)

1. Tidak ada `baseVersion`/`baseUpdatedAt` pada `SyncOperation`, sehingga server/klien tidak dapat mendeteksi lost update (dua perangkat mengedit data yang sama). `BaseEntity` hanya memiliki `updatedAt` (`src/core/types.ts:15-21`), bukan versi yang dikirim server.
2. Tidak ada `deviceId` pada `SyncOperation` maupun `SyncTransport`.
3. Tidak ada `pull`/download, `cursor`, `serverTime`, atau `hasMore`.
4. Tidak ada mekanisme ack lifecycle di core/application: tidak ada fungsi untuk mengubah `state` operasi menjadi `'synced'`, menaikkan `retryCount`, mencatat `lastError`, atau memangkas (prune) operasi yang sudah diterima.
5. Tidak ada queue pruning: `syncQueue` tumbuh terus; `pendingCount` hanya menghitung `'pending'`, operasi `'synced'` tetap tersimpan selamanya.
6. Tidak ada kebijakan konflik (`OQ-12`) dan tidak ada UI konflik/sync (`S-26`).
7. Tidak ada binding `deviceId`/session generation untuk sync worker. `CommitQueue` sudah memakai generation (`src/application/commitQueue.ts:82-89, 126-144`), tetapi belum ada sync worker yang harus meniru pola itu untuk memenuhi `SYNC-12`.
8. `migrateState` hanya menerima `AppState.version` 1 atau 2 (`src/core/migrate.ts:166`) dan `normalizeOperation` membuang field tak dikenal (`102-119`). Penambahan field masa depan harus disertai pembaruan migrasi.

## 3. B2 - Usulan ekstensi `SyncOperation` (tanpa mengubah kode)

### 3.1 Field tambahan yang diusulkan

| Field | Tipe usulan | Default untuk data lama | Diisi oleh | Alasan |
| --- | --- | --- | --- | --- |
| `baseVersion` | `number` (opsional, integer >= 0) | `0` (atau `undefined` diperlakukan `0`) | `diffOperations` saat 7B (dari versi entitas yang terakhir dikenal) | Mendeteksi edit/edit dan delete/edit; server membandingkan baseVersion dengan versi dokumen |
| `deviceId` | `string` (opsional) | `''` atau `'unknown'` | Sync worker/commit dari `DeviceState.deviceId` | Audit asal perubahan, debugging konflik, menerapkan aturan per device |
| `createdAt` | `string` (ISO 8601, opsional) | `undefined` (atau `updatedAt` entitas) | `diffOperations` memakai `timestamp` yang sudah tersedia di baris 98 | Urutan/retensi antrean; bukan pengganti `serverTime` |
| `lastAttemptAt` | `string` (ISO 8601, opsional) | `undefined` | Sync worker setiap kali mencoba push | Backoff, diagnosa, UI status |
| `serverVersion` | `number` (opsional) | `undefined` | Sync worker setelah ack/pull | Menyimpan versi server terakhir untuk operasi berikutnya |
| `ackedAt` | `string` (ISO 8601, opsional) | `undefined` | Sync worker saat `accepted: true` | Dasar retensi/pruning |

Catatan: `retryCount` dan `lastError` sudah ada (`src/core/types.ts:112-113`); `payload`, `ownerUid`, `entityType`, `entityId`, `operationKind`, `localSequence` tidak berubah maknanya.

Syarat migrasi: sebelum field baru dipakai, `normalizeOperation` (`src/core/migrate.ts:102-119`) wajib dilengkapi agar tidak membuang field baru tersebut. Tanpa itu, `migrateState` akan menganggap JSON berubah (`src/core/migrate.ts:258`) dan menulis ulang state tanpa field baru.

### 3.2 Usulan nilai `state` yang lebih lengkap

Nilai sekarang: `'pending' | 'synced'` (`src/core/types.ts:101`). Usulan:

| State usulan | Padanan sekarang | Arti | Transisi yang diizinkan |
| --- | --- | --- | --- |
| `pending` | `'pending'` | Menunggu dikirim | -> `in_flight` (worker mengambil batch), -> `failed` (penolakan permanen/melebihi batas retry) |
| `in_flight` | belum ada | Sedang dikirim dalam satu batch | -> `synced` (ack `accepted: true`), -> `pending` (error sementara/retry), -> `failed` (error permanen), -> `conflict` (server melaporkan konflik) |
| `synced` | `'synced'` | Diterima server (ack `accepted: true`) | -> dihapus (prune) setelah aturan retensi terpenuhi |
| `failed` | belum ada | Gagal permanen atau retry habis; butuh tindakan pengguna atau retry manual | -> `pending` (retry manual/buka aplikasi), -> `conflict` bila ada data berselisih |
| `conflict` | belum ada | Konflik terdeteksi server; menunggu keputusan OQ-12 | -> `pending` (pengguna memilih versi lokal), -> `synced` (pengguna memilih versi server dan lokal diterima sebagai selesai), -> dihapus setelah resolusi |

Aturan pemulihan: saat aplikasi dibuka, semua operasi `in_flight` dari proses sebelumnya harus dikembalikan ke `pending` (tidak ada request yang masih hidup); operasi `synced` tidak pernah dikembalikan ke `pending`.

### 3.3 `AppState.version`: tetap 2 atau naik ke 3?

`AppState` saat ini `version: 2` (`src/core/types.ts:135`), dan `migrateState` menerima hanya versi 1 atau 2 (`src/core/migrate.ts:166`).

| Opsi | Pro | Kontra |
| --- | --- | --- |
| A. Tetap `AppState.version = 2`, tambah field opsional pada `SyncOperation` | Tidak mengubah `migrateState` versi check; web (69 test) dan semua fixture tetap valid; data lama terbaca tanpa rewrite paksa. Field baru hanya perlu dipertahankan `normalizeOperation` | Tidak ada penanda skema eksplisit untuk pembaca data; field baru harus dijaga manual di `normalizeOperation` |
| B. Naikkan `AppState.version` menjadi `3` | Penanda skema eksplisit; migrasi v2 -> v3 dapat memvalidasi field baru | `migrateState` baris 166 menolak versi 3 sampai diubah; seluruh tipe literal `version: 2` (`src/core/types.ts:135`), fixture, dan test web/mobile perlu diperbarui; data web prototype dan mobile harus kompatibel dua arah atau dimigrasi |

**Rekomendasi teknis: Opsi A (tetap versi 2)** untuk Phase 7B, dengan uji migrasi khusus untuk field baru. Alasan: perubahan hanya menambah field opsional pada antrean, sementara bentuk `AppState` v2 tetap; risiko regresi web lebih kecil. Bila pemilik produk menginginkan penanda versi eksplisit, Opsi B dapat diambil sebelum kode 7B ditulis, dan keputusan itu menambah pekerjaan migrasi v2 -> v3.

### 3.4 Aturan idempotensi

- `operationId` adalah **idempotency key**. Server wajib menyimpan `operationId` yang sudah diproses per `ownerUid` dan mengembalikan `accepted: true` pada pengiriman ulang tanpa membuat entitas/transaksi kedua (PRD `SYNC-06`, baris 267; edge case baris 418: "Sinkronisasi berhasil di server, respons hilang -> Percobaan ulang mengenali operasi/data yang sama tanpa menambah catatan baru").
- Saat retry setelah respons hilang, worker mengirim objek `SyncOperation` yang sama (operationId, payload, entityId, localSequence sama). Worker tidak boleh membuat `operationId` baru saat retry.
- Catatan penting dari kode sekarang: `CommitQueue.retry()` merencanakan ulang intent yang gagal disimpan dengan `planCommit` (`src/application/commitQueue.ts:108-124, 147`), dan `planCommit`/`diffOperations` membuat `operationId` baru melalui `createId()` (`src/core/commit.ts:102-104`). Untuk kegagalan tulis lokal ini aman karena kandidat lama tidak pernah tersimpan. Namun apabila `save()` gagal setelah sebenarnya sudah menulis (mis. crash setelah commit sebelum promise selesai), retry dapat menghasilkan operasi dengan `operationId` baru untuk perubahan yang sama. Oleh karena itu server juga perlu deduplikasi berbasis identitas entitas/operasi aplikasi (mis. `(entityType, entityId, operationKind, payload hash)` atau versi dokumen), atau klien harus menyimpan kandidat yang sudah ditulis sebelum retry.
- Ack dipetakan berdasarkan `operationId` (`SyncAck.operationId`, `src/application/ports.ts:36`). Worker harus mengabaikan/menandai error bila server mengembalikan ack untuk `operationId` yang tidak dikenal.

## 4. B3 - Usulan ekstensi `SyncTransport` (tanpa mengubah kode)

### 4.1 Bentuk interface yang diusulkan

```ts
export interface PullCursor {
  cursor: string | null;
  lastSyncAt?: string;
}

export interface SyncConflict {
  operationId: string;
  entityType: string;
  entityId: string;
  kind: 'edit/edit' | 'delete/edit' | 'edit/delete';
  local: unknown;
  remote: unknown;
  remoteVersion?: number;
  remoteUpdatedAt?: string;
}

export interface PullResult {
  /** Entitas per koleksi bisnis (nama koleksi mengikuti BUSINESS_COLLECTIONS). */
  entities: Partial<Record<BusinessCollection, unknown[]>>;
  users?: User[];
  walletSetupsByOwner?: Record<string, WalletSetup>;
  legacy?: LegacyResidue;
  cursor: string | null;
  hasMore: boolean;
  conflicts: SyncConflict[];
  serverTime: string;
}

export interface SyncTransport {
  push(ownerUid: string, operations: SyncOperation[], deviceId?: string): Promise<SyncAck[]>;
  pull(ownerUid: string, cursor: string | null): Promise<PullResult>;
  ack?(ownerUid: string, operationIds: string[]): Promise<SyncAck[]>;
}
```

Penjelasan parameter:

- `push(ownerUid, operations, deviceId?)`: `operations` adalah batch operasi milik `ownerUid` (semua `op.ownerUid === ownerUid`), maksimal `PUSH_BATCH_SIZE`; `deviceId` opsional untuk audit.
- `pull(ownerUid, cursor | null)`: `cursor === null` berarti unduhan awal penuh; `cursor` string berarti ambil perubahan setelah cursor tersebut. `cursor` bersifat opaque (bisa berupa timestamp server + document id terakhir, bukan harus berupa angka).
- `ack?(ownerUid, operationIds)`: opsional, untuk server yang memisahkan penerimaan (receipt) dan pemrosesan (ack final). Bila server tidak menyediakan, worker menganggap `push` sudah final.
- `PullCursor` boleh dipakai klien untuk menyimpan `cursor` dan `lastSyncAt` di `DeviceState` (bagian 5).

### 4.2 `PullResult`

- `entities`: daftar entitas per koleksi bisnis (`subjects`, `tasks`, `classes`, `categories`, `transactions`, `budgets`, `transfers`), termasuk entitas dengan `deletedAt` (tombstone) agar penghapusan tersinkron (PRD `SYNC-07`, baris 268).
- `users`, `walletSetupsByOwner`, `legacy`: data profil dan saldo awal milik `ownerUid`; `legacy` hanya untuk data belum terselesaikan.
- `cursor`: posisi server terbaru setelah halaman ini.
- `hasMore`: `true` bila masih ada halaman; worker wajib mengulang `pull` sampai `false` sebelum menyatakan unduhan awal selesai (PRD `SYNC-03` dan edge case "Data awal baru terunduh sebagian", baris 413).
- `conflicts`: daftar konflik yang ditemukan server untuk diteruskan ke UI/kebijakan OQ-12, bukan ditimpa diam-diam.
- `serverTime`: waktu server ISO 8601; dipakai untuk `lastSyncAt` dan pembanding waktu, bukan jam perangkat.

Aturan penggabungan (usulan): `pull` tidak boleh menimpa operasi lokal yang belum terkirim (`SYNC-08`, PRD baris 269). Sebelum mengganti state lokal, worker harus memeriksa entitas yang memiliki operasi `pending`/`in_flight`/`failed`/`conflict` dan mempertahankan versi lokalnya sampai konflik selesai.

### 4.3 Ukuran batch, retry/backoff, dan error sementara vs permanen

- Ukuran batch push usulan: `PUSH_BATCH_SIZE = 100` operasi per panggilan (dapat dikonfigurasi; batas pastinya mengikuti batas Firestore/API server saat implementasi). Ukuran `pull`: `hasMore` diatur server, usulan maksimal 200-500 dokumen per panggilan agar aman di memori Android.
- Worker mengirim batch berurutan berdasarkan `localSequence` (baris `nextSequence`, `src/core/commit.ts:92-94`); tidak ada dua push untuk `ownerUid` yang sama berjalan bersamaan (satu worker per akun).
- Retry/backoff: percobaan pertama langsung; retry berikutnya dengan backoff eksponensial (mis. 2s, 4s, 8s, 16s, 32s, maksimal 5 menit), `retryCount` naik setiap gagal, `lastAttemptAt` diperbarui, `lastError` berisi pesan yang sudah dipetakan. Setelah batas percobaan (usulan 5) operasi menjadi `failed` dan UI menampilkan pesan pemulihan; pengguna dapat mencoba lagi.
- Error sementara (retry otomatis): `unavailable`, `deadline-exceeded`, `resource-exhausted`, `aborted`, `internal`, jaringan putus, `auth/network-request-failed`.
- Error permanen (tidak retry otomatis; tampilkan pesan dan langkah pemulihan): `permission-denied`, `unauthenticated` (minta login ulang), `invalid-argument`, `failed-precondition`, `out-of-range`.
- Penolakan server tidak boleh menghapus data lokal; perubahan lokal dipertahankan dan status `failed`/`lastError` ditampilkan (PRD `SYNC-10`, baris 271; `AUTH-08`, baris 141).

### 4.4 Queue pruning

- Operasi boleh dihapus dari `syncQueue` **hanya** berstatus `synced` (sudah ack server) dan setelah memenuhi retensi: minimal setelah satu `pull` sukses berikutnya (cursor server sudah melewati ack tersebut) atau setelah jendela retensi (usulan: 7 hari atau 500 operasi tersimpan, mana yang lebih dulu), dengan memangkas `localSequence` terkecil.
- Operasi `pending`, `in_flight`, `failed`, dan `conflict` tidak boleh dipangkas.
- Implementasi usulan: satu commit khusus pruning yang hanya mengubah `syncQueue` (tidak mengubah koleksi bisnis). `planCommit` akan menghasilkan `ops.length === 0` karena `diffOperations` hanya membandingkan koleksi bisnis dan wallet setup (`src/core/commit.ts:116-139`), lalu `candidate = next` (baris 160) dan `save` menulis `AppState` baru. Ini tetap atomic bersama data.
- Menyimpan operasi `synced` terlalu lama menambah ukuran dokumen JSON (Opsi 1 di `PHASE7A_BACKEND_SPEC.md` bagian 3.3) dan memperlambat `save`; menyimpan minimal beberapa operasi terakhir membantu audit.

### 4.5 Bind `ownerUid` + session generation (`SYNC-12`)

- Sync worker harus menangkap `(uid, generation)` saat mulai; pola generation sudah ada di `CommitQueue`: `setSession` menaikkan `generation` (`src/application/commitQueue.ts:82-89`), dan setiap job membandingkan `requestedUid !== this.uid || requestedGeneration !== this.generation` (`141-144`). Worker harus memiliki generation sendiri yang dinaikkan saat `auth.onChange` terjadi.
- Sebelum `push`: pastikan `ownerUid === auth.currentUser()?.uid` dan semua `op.ownerUid === ownerUid`; jangan mengirim operasi yang dicampur akun.
- Setelah `await push/pull`: periksa lagi `uid === ownerUid` dan generation sama. Bila berbeda, buang hasil ack/pull tersebut dan jangan menandai operasi sebagai `synced`; akun baru tidak boleh menerima data akun lama.
- `scopeState(raw, uid)` (`src/core/access.ts:8-41`) tetap menjadi batas tampilan; `scopeState(raw, null)` mengosongkan seluruh koleksi, user, wallet setup, dan `syncQueue`.
- Bukti mitigasi yang sudah ada untuk `CommitQueue`: `tests/phase5b.test.ts` concurrency 7 (baris 694), 8-9 (baris 722), `mobile/tests/storageState.test.ts` C24 (baris 564) dan C26 (baris 620), `mobile/tests/crossFeature.test.ts` M3-8 (baris 880). Sync worker di 7B harus memiliki test setara.

## 5. B4 - `DeviceState` dan cursor (PRD bagian 7)

`DeviceState` di PRD baris 392: `deviceId, activeUid, lastSyncAt, initialDownloadState, notificationPermission, appBuild`.

| Field | Tipe/usulan nilai | Disimpan di | Alasan bukan data akun |
| --- | --- | --- | --- |
| `deviceId` | UUID sekali per instalasi (bisa memakai `nativeIdGenerator.next()`, `mobile/src/platform/idGenerator.ts:9-11`) | Tabel `device_state` SQLite (device-scoped), tidak pernah di Firestore | Identitas perangkat/instalasi, bukan milik akun; berubah bila aplikasi diuninstall/data dihapus |
| `activeUid` | `string \| null` (cache sesi terakhir) | `device_state` | Hanya pointer lokal; sumber kebenaran sesi tetap `auth.currentUser()` dan `scopeState(raw, uid)` |
| `lastSyncAt` | ISO 8601 `serverTime` terakhir per `(deviceId, activeUid)` | `device_state` | Cursor sinkronisasi spesifik perangkat dan akun; perangkat lain punya posisi berbeda |
| `initialDownloadState` | `'not_started' \| 'in_progress' \| 'complete' \| 'failed'` | `device_state` | Status unduhan awal per instalasi (`SYNC-03`, PRD baris 413) |
| `notificationPermission` | `'granted' \| 'denied' \| 'default'` | `device_state` | Izin OS per perangkat; perlu dikoordinasikan dengan `AppState.settings.notificationPermission` (`src/core/types.ts:120`) yang dipakai web saat ini |
| `appBuild` | `string` (mis. `mobile/app.json:4` `version` + `android.package` `com.manxtask.dev` baris 14) | `device_state` | Versi build terpasang, bukan data akun |

Skema usulan untuk Opsi 1 (`PHASE7A_BACKEND_SPEC.md` bagian 3.3):

```sql
CREATE TABLE IF NOT EXISTS device_state (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
-- key: 'deviceId' | 'activeUid' | 'lastSyncAt:<ownerUid>' | 'initialDownloadState:<ownerUid>' | 'notificationPermission' | 'appBuild'
```

`lastSyncAt` dan `initialDownloadState` diberi prefix `ownerUid` karena perangkat bisa dipakai lebih dari satu akun. Tidak ada field `DeviceState` yang dikirim ke Firestore; ini memenuhi prinsip pemisahan per device.

## 6. B5 - Daftar keputusan yang belum diambil (BELUM DIPUTUSKAN)

### OQ-12 - Aturan konflik edit/edit dan hapus/edit pada dua perangkat

- **Pertanyaan:** Apa aturan konflik edit/edit dan hapus/edit pada dua perangkat? (PRD baris 470; lihat juga PRD 6.11 `SYNC-08`/`SYNC-09` baris 269-270 dan edge case baris 419-420.)
- **Kondisi saat ini di kode:**
  - `SyncOperation` tidak memiliki `baseVersion`/`deviceId`/`serverVersion` (`src/core/types.ts:103-114`).
  - `SyncTransport` hanya `push` (`src/application/ports.ts:42-44`).
  - `diffOperations` mengubah perubahan `deletedAt` menjadi `operationKind: 'delete'` (`src/core/commit.ts:124`) dan penghapusan fisik menjadi `delete` dengan payload `{ id, deletedAt }` (`src/core/commit.ts:128`). Tombstone sudah ada (`BaseEntity.deletedAt`, `src/core/types.ts:20`; `activeTasks` dan `findOwned` mengabaikan `deletedAt`, `src/core/study.ts:4-7`, `src/core/access.ts:49-52`).
  - Belum ada pull/conflict/UI konflik (`S-26` deferred).
- **Opsi:**
  1. **Last-write-wins (LWW)** berdasarkan waktu server: versi dengan `updatedAt`/`serverTime` terbaru menang. Pro: paling sederhana, tanpa UI. Kontra: edit pengguna lain hilang diam-diam; berbahaya untuk saldo/transaksi keuangan; melanggar semangat PRD baris 270/419 bila salah satu versi tertimpa tanpa pernyataan.
  2. **Server-wins**: data remote selalu menimpa lokal. Pro: konsistensi server mudah. Kontra: perubahan offline lokal hilang tanpa pilihan; buruk untuk pengalaman pengguna.
  3. **Client-wins**: operasi pending lokal menimpa remote. Pro: tidak ada pekerjaan lokal yang hilang. Kontra: menimpa edit perangkat lain; konflik hapus/edit bisa menghidupkan kembali data yang dihapus atau sebaliknya.
  4. **Manual resolution**: simpan kedua versi (local dan remote) dan tampilkan dialog pilihan pengguna. Pro: tidak ada kehilangan diam-diam; sesuai usulan awal PRD untuk transaksi keuangan (baris 270). Kontra: butuh UI resolusi, test, dan penyimpanan konflik; pengguna harus memilih.
  5. **Hybrid per jenis data**: transaksi keuangan, transfer, saldo awal, dan anggaran (atau semua entitas keuangan) memakai manual resolution; tugas/pelajaran/jadwal/kategori memakai LWW dengan catatan konflik. Pro: keamanan data keuangan maksimal, UI lebih ringan untuk data non-keuangan. Kontra: aturan lebih kompleks dan harus diuji per tipe.
- **Rekomendasi teknis:** Opsi 5 (hybrid), dengan minimal: konflik edit/edit pada transaksi/transfer/saldo awal/anggaran tidak pernah ditimpa diam-diam; simpan kedua versi, minta pilihan pengguna; konflik hapus/edit wajib dilaporkan (data tidak boleh muncul kembali atau hilang tanpa keputusan). Alasan: PRD menekankan integritas keuangan dan tidak menyatakan kedua versi tersimpan bila salah satu tertimpa (PRD baris 419), dan usulan awal PRD meminta pilihan pengguna terutama untuk transaksi keuangan (baris 270).
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak ke Phase 7B:** menentukan apakah `SyncConflict` perlu menyimpan dua snapshot lengkap (ya untuk manual resolution), apakah `baseVersion` wajib (ya untuk mendeteksi), bagaimana `migrateState` menangani data konflik, dan skenario test wajib. Tanpa keputusan ini implementasi 7B tidak boleh dimulai (PRD baris 470: "wajib diputuskan sebelum uji konflik").

### OQ-07 - Logout/pergantian akun saat ada perubahan belum tersinkron

- **Pertanyaan:** Bagaimana logout, pergantian akun, dan pemulihan ketika ada perubahan belum tersinkron? (PRD baris 465; AUTH-07 baris 140; edge case baris 421.)
- **Kondisi saat ini di kode:** `logoutPrompt`/`canSignOut` (`mobile/src/features/storage/logoutPolicy.ts:54-111`) menampilkan jumlah pending, menjelaskan cloud sync belum tersedia, dan tidak menghapus `syncQueue`; `CommitQueue.setSession` menaikkan generation dan membuang `pendingRetry` (`src/application/commitQueue.ts:82-89`); `scopeState(raw, null)` mengosongkan tampilan (`src/core/access.ts:8-24`). Test: `mobile/tests/storageState.test.ts` A6, C20-C26; `mobile/tests/crossFeature.test.ts` M3-8.
- **Opsi:** (1) tetap mengizinkan logout dengan peringatan dan mempertahankan queue lokal; (2) menunda logout sampai semua pending terkirim (usulan awal PRD); (3) menawarkan buang perubahan (dilarang PRD baris 421 secara diam-diam; membutuhkan konfirmasi destruktif tambahan).
- **Rekomendasi teknis:** pertahankan opsi 1 untuk Phase 7A, tambahkan opsi 2 setelah sync worker 7B berjalan; jangan menambah opsi 3. Alasan: tanpa sync worker, menunda logout tidak menjamin pengiriman.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak ke Phase 7B:** menentukan apakah worker harus drain queue sebelum `signOut`, apakah operasi akun lama boleh terus berjalan setelah logout, dan bagaimana UI menampilkan pending lintas akun.

### OQ-13 - Firestore sebagai database cloud dan SQLite local (atau native persistence)

- **Pertanyaan:** Apakah Firestore sebagai database cloud dan SQLite sebagai penyimpanan lokal diterima, atau memilih pendekatan native persistence? (PRD baris 471.)
- **Kondisi saat ini di kode:** belum ada adapter SQLite (`mobile/package.json`), belum ada Firestore (tidak ada impor `firebase/firestore` di `src/` atau `mobile/src/`; Firebase yang dipakai hanya `firebase/auth` di `src/infrastructure/web/auth/firebase.ts`).
- **Opsi:** (1) SQLite local + Firestore cloud (sesuai PRD 6.12 baris 284; rekomendasi di `PHASE7A_BACKEND_SPEC.md` 3.3); (2) AsyncStorage untuk seluruh `AppState`; (3) React Native Firebase + cache offline Firestore native.
- **Rekomendasi teknis:** Opsi 1.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak ke Phase 7B:** menentukan apakah `pull` menulis ke SQLite (Opsi 1) atau cache Firestore native (Opsi 3), serta apakah operasi pending tetap outbox manual.

### OQ-06 - Kebijakan saldo negatif, koreksi saldo awal, dan biaya transfer

- **Pertanyaan:** PRD baris 464; saat ini `assertWalletProjection` (`src/core/finance.ts:118-132`) menolak saldo negatif dan overflow; saldo awal divalidasi `migrateState` (`src/core/migrate.ts:65-85, 235-249`).
- **Opsi:** (1) pertahankan aturan sekarang (saldo tidak boleh negatif, tanpa biaya transfer); (2) izinkan saldo negatif dengan penanda; (3) modelkan biaya transfer sebagai transaksi `expense` terpisah.
- **Rekomendasi teknis:** pertahankan aturan sekarang sampai keputusan; aturan ini harus disalin ke validasi server Firestore (NFR-02) agar hasil lokal dan server konsisten.
- **Status:** **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**
- **Dampak ke Phase 7B:** menentukan validasi Firestore Rules dan bentuk konflik keuangan.

### OQ-01/OQ-04 - Metode login dan verifikasi email

Berlaku untuk Phase 7A (detail di `PHASE7A_BACKEND_SPEC.md` bagian 5). Untuk Phase 7B, `request.auth.uid` hanya dapat dipercaya setelah Firebase Auth production berjalan; tanpa itu rules tidak dapat diuji dengan sesi nyata. Status keduanya: **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**.

### OQ-14 - Perangkat/versi Android minimum dan akses perangkat tanpa Google

Tidak menghalangi 7B, tetapi menentukan matriks uji perangkat ganda (emulator MuMuPlayer vs perangkat fisik). Status: **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**.

## 7. B6 - Catatan Firestore Security Rules untuk Phase 7B (spesifikasi saja)

**Ini catatan desain, bukan rules yang dibuat sekarang.** `firebase.json` hanya berisi konfigurasi Auth Emulator (`firebase.json:1-13`); tidak ada `firestore.rules` di repo.

Prinsip yang wajib dipenuhi aturan nanti:

1. **Kepemilikan**: setiap dokumen data memiliki `ownerUid` dan harus sama dengan `request.auth.uid`. Untuk create/update, `request.resource.data.ownerUid == request.auth.uid`; untuk read/update/delete, `resource.data.ownerUid == request.auth.uid`. Jangan pernah mempercayai `ownerUid` dari client.
   - Usulan struktur path yang membuat pengecekan lebih sederhana: `users/{uid}/subjects/{id}`, `users/{uid}/tasks/{id}`, `users/{uid}/classes/{id}`, `users/{uid}/categories/{id}`, `users/{uid}/transactions/{id}`, `users/{uid}/budgets/{id}`, `users/{uid}/transfers/{id}`, `users/{uid}/meta/walletSetupsByOwner`, atau koleksi top-level dengan pemeriksaan `ownerUid` di setiap dokumen.
   - Contoh sketsa (belum diterapkan):

```text
match /databases/{database}/documents {
  match /users/{uid}/{document=**} {
    allow read, write: if request.auth != null && request.auth.uid == uid;
  }
}
```

2. **Deduplikasi berbasis `operationId`**: rules memperbolehkan create receipt `users/{uid}/_operations/{operationId}` hanya jika belum ada, dan/atau server memakai transaksi Cloud Function/Admin SDK untuk memproses batch outbox secara idempoten. Catatan: rules tidak menggunakan query; pengecekan `exists()` di rules harus dibatasi jumlahnya sesuai limit Firestore yang berlaku dan diverifikasi saat implementasi. Idempotensi final tetap membutuhkan transaksi server.
3. **Validasi nominal/tipe/kepemilikan di server** (NFR-01/NFR-02, PRD baris 303-304):
   - `amountMinor` integer positif, `<= 1_000_000_000_000` (mengikuti `MAX_AMOUNT_MINOR` di `src/core/money.ts:6`), bukan float/string.
   - `type in ['income', 'expense']`, `paymentType in ['cash', 'cashless']`, `currencyCode == 'IDR'`.
   - `categoryId` harus menunjuk kategori milik `request.auth.uid` yang sama; `subjectId` (bila ada) milik uid yang sama.
   - Transfer: `fromWallet != toWallet`, nominal valid, saldo cukup (pemeriksaan saldo membutuhkan data agregat; lepaskan ke Cloud Function/validasi server, bukan rules dokumen tunggal).
   - Tolak perubahan field yang immutable seperti `ownerUid`, `createdAt` asli, dan ID.
4. **Jangan percaya client untuk `ownerUid` atau timestamp**: server harus mengisi `serverUpdatedAt`/`serverTime` dari `request.time`/timestamp server; `updatedAt`/`occurredAt` dari klien hanya disimpan sebagai waktu kejadian, bukan dasar LWW/konflik.
5. **Data sensitif**: kredensial/password/token tidak boleh ada di Firestore (AUTH-05, PRD baris 405); rules menolak field seperti `password`, `token`, `refreshToken`.
6. **Isolasi akun**: user A tidak boleh membaca/menulis data user B; `_operations` dan `_devices` juga harus dibatasi per `request.auth.uid`.
7. **Rules belum dapat mengamankan logika agregat keuangan lintas dokumen** (saldo, anggaran, laporan) tanpa Cloud Function. Keputusan apakah validasi agregat dilakukan server-side harus dicatat di 7B.

## 8. B7 - Rencana pengujian Phase 7B

Nama file usulan (belum dibuat):

1. `mobile/tests/syncQueue.test.ts` - ekstensi state, transisi status, ack, retry, pruning.
2. `mobile/tests/syncTransportContract.test.ts` - kontrak `push/pull/ack` dengan fake server in-memory.
3. `mobile/tests/syncConflict.test.ts` - skenario OQ-12.
4. `mobile/tests/deviceState.test.ts` - DeviceState dan cursor per device/akun.
5. `mobile/e2e/flows/sync-two-device.mjs` - E2E dua perangkat (Phase 7B, setelah Auth + Firestore tersedia).

Skenario minimal dan expected result:

| # | Skenario | Expected result |
| --- | --- | --- |
| S1 | Dua perangkat offline: A membuat tugas, B membuat transaksi; keduanya online lalu push/pull | Kedua perangkat berakhir dengan data gabungan; tidak ada duplikat; `localSequence` per device tetap; `pendingCount` sesuai |
| S2 | Offline replay: A membuat/edit/hapus saat offline, force-stop, buka lagi, online | `syncQueue` dipulihkan dari SQLite; semua operasi terkirim dengan `operationId` sama seperti sebelum restart; data konvergen; tidak ada operasi yatim |
| S3 | Respons hilang: server menerima operasi lalu koneksi putus sebelum ack | Retry mengirim `operationId` sama; server tidak membuat entitas kedua; klien akhirnya menerima `accepted: true` dan menandai `synced`; `pendingCount` turun |
| S4 | Edit/edit: A dan B mengubah transaksi yang sama saat offline, lalu sinkron bergantian | `PullResult.conflicts` berisi kedua versi; tidak ada versi yang ditimpa diam-diam; UI menampilkan konflik sesuai keputusan OQ-12 |
| S5 | Delete/edit: A menghapus transaksi, B mengeditnya offline | Tombstone tidak hilang diam-diam; konflik `delete/edit` dilaporkan; tidak ada kebangkitan data tanpa keputusan |
| S6 | Account switch saat push sedang berjalan: akun A logout, B login | Ack/pull dari sesi A dibuang; tidak ada operasi A yang ditandai `synced` di sesi B; tidak ada data A tampil di B (`scopeState`) |
| S7 | Push ditolak server permanen (permission-denied) | Operasi menjadi `failed` dengan pesan yang dapat ditindaklanjuti; data lokal tetap; tidak ada retry otomatis tak berujung |
| S8 | Error sementara (unavailable/timeout) | Retry dengan backoff; `retryCount` dan `lastAttemptAt` naik; setelah pulih operasi terkirim |
| S9 | Pruning: 100 operasi `synced` + 1 `pending` | Hanya operasi `synced` yang boleh dipangkas sesuai retensi; operasi `pending` tidak pernah hilang |
| S10 | `pull` paginasi `hasMore: true` beberapa halaman | Worker mengulang sampai `hasMore: false` sebelum menandai unduhan awal selesai (`SYNC-03`) |
| S11 | Pull tidak menimpa lokal pending (`SYNC-08`) | Entitas dengan operasi pending lokal mempertahankan versi lokal sampai push/konflik selesai |
| S12 | Dua akun pada satu perangkat: cursor `lastSyncAt` per `(deviceId, ownerUid)` | Akun B tidak memakai cursor akun A; `DeviceState` tidak terkirim ke Firestore |

## 9. Indeks bukti file dan baris

- `src/core/types.ts`: `BaseEntity` 15-21, `SyncState` 101, `SyncOperation` 103-114, `DeviceSettings` 117-121, `AppState` 134-149, `emptyState` 159-173, `BUSINESS_COLLECTIONS` 176-184.
- `src/application/ports.ts`: `KeyValueStore` 29-33, `SyncAck` 35-39, `SyncTransport` 42-44.
- `src/core/commit.ts`: `guardOwnership` 50-90, `nextSequence` 92-94, `diffOperations` 96-141, `planCommit` 143-162, `pendingCount` 176-178.
- `src/core/migrate.ts`: `normalizeOperation` 102-119, `migrateState` 163-264 (versi check baris 166, changed baris 258).
- `src/core/access.ts`: `scopeState` 8-41, `activeUser` 43-46, `findOwned` 49-52.
- `src/application/commitQueue.ts`: `setSession` 82-89, `retry` 108-124, `enqueue` 126-184, `save` call 158-168.
- `src/core/money.ts`: `MAX_AMOUNT_MINOR` 6.
- `src/infrastructure/web/storageRepository.ts`: kunci 6-9, `loadState` 45-98, `saveState` 100-102, `backupText` 105-108, `corruptRaw` 111-113, `moveCorruptAside` 119-131.
- `mobile/src/features/storage/storageState.ts`: `pendingOperationsFor` 113-116.
- `mobile/src/store/NativeStoreProvider.tsx`: `pendingOperationCount` 485.
- `mobile/src/platform/idGenerator.ts`: `nativeIdGenerator` 9-11.
- `mobile/package.json`: dependency list 5-22.
- `mobile/app.json`: `version` 4, `android.package` 14.
- `firebase.json`: emulators 1-13.
- `tests/phase5b.test.ts`: concurrency 7 694, 8-9 722; `mobile/tests/storageState.test.ts`: C24 564, C26 620; `mobile/tests/crossFeature.test.ts`: M3-8 880.
