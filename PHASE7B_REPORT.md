# PHASE7B_REPORT.md - Phase 7B Firestore Synchronization & Security Rules

## 1.
Kesimpulan

- **Phase 7B SELESAI untuk development milestone; rekomendasi GO untuk review Phase 7B.**
- Semua deliverable A-I dikerjakan:
  - **A** Ekstensi kontrak `SyncOperation`/`SyncState`/`SyncTransport` + migrasi `normalizeOperation` (termasuk `in_flight -> pending`) - SELESAI.
- **B** `DeviceState` dan cursor per `(device, ownerUid)` di SQLite skema versi 2 - SELESAI.
- **C** Sync engine/worker murni di `src/application/syncEngine.ts` (pull paginasi, push batch, ack, retry/backoff, pruning, merge non-destruktif, konflik, session generation) - SELESAI.
- **D** Adapter Firestore (`mobile/src/platform/firestoreSyncTransport.ts`), `firestore.rules`, `firebase.json`, test rules di Firestore Emulator - SELESAI.
- **E** UI status sinkronisasi, daftar konflik, resolusi manual, tombol coba lagi - SELESAI.
- **F** Wiring worker di `NativeStoreProvider`/`RootLayout`, fake transport dev-only, default mode tetap aman - SELESAI.
- **G** Test host baru (`syncQueue`, `syncTransportContract`, `syncConflict`, `deviceState`, `firestoreTransport`, `syncUiState`, migrasi) - SELESAI.
- **H** E2E MuMuPlayer baru `sync-two-device` + regresi seluruh suite lama - SELESAI.
- **I** `PHASE7B_REPORT.md` + update dokumen status - SELESAI.
- **Bukti ringkas (commit kode final `fe9e210c8c4e48df468ef5857bc0ec952958080a`):**
  - Web: `npm test` **74/74 PASS**, boundary **174 file (53 src + 121 mobile/src), 0 siklus**, SVG guard **121 file 0 pelanggaran**; `npx tsc -b` exit 0; `npm run build` exit 0; `npm run test:auth:emulator` **15/15 PASS**; `npm run test:firestore` (Firestore Emulator nyata) **12/12 PASS**.
- Mobile: `npx tsc --noEmit` exit 0; unit test **362/362 PASS di 30 file**; `npx expo install --check` -> `Dependencies are up to date`; `npx expo-doctor` **20/20 checks passed**; `npm run test:charts` PASS; node smoke harness **14/14 PASS**; `npx expo export --platform android` exit 0 (`entry-d94bcead964ea5d77333290539f1c8fa.hbc`, 5.240.323 byte, 1501 modules); SHA-256 logo identik baseline.
- E2E MuMuPlayer final (`gitHead fe9e210`, `dirty=false`): **19 run lulus, 364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error**.
Termasuk flow baru `sync-two-device`: **25 PASS, 0 FAIL, 0 NV, 0 runtime error** (Run ID `2026-12-29T07-49-49-464Z`).
- Benchmark NFR-06 (dijalankan ulang pada `fe9e210` di MuMuPlayer): save median **3.843 ms**, save p95 **17.078 ms**, load median **14.427 ms**, load p95 **19.869 ms**, ukuran DB **352.256 byte**, 0 save gagal; kriteria median/p95 <= 1.000 ms terpenuhi.
Perangkat fisik: **TIDAK DIUKUR** (hanya MuMuPlayer tersedia).
- **Bukan production-ready:** `ProductionGuard` tetap fail-closed untuk build non-`__DEV__`; Firebase production project belum diuji (hanya Auth Emulator + Firestore Emulator + fake transport); Phase 7C (notifikasi) dan Phase 8 (APK) belum dikerjakan; OQ-01, OQ-04, OQ-06, OQ-07, OQ-12, OQ-13, OQ-14 tetap **BELUM DIPUTUSKAN - menunggu keputusan pemilik produk**.
- Tidak ada tag `phase-6b-complete`, `phase-7a-complete`, `phase-7b-complete`, atau tag lain; tidak ada push.

## 2.
Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 29 Desember 2026 (sesi Phase 7B mulai 10:06 WIB; E2E final berakhir 18:04 WIB)
- Branch: `phase-7b/firestore-sync` (dibuat dari `5de34625165e83f8ea4ed37523a03ba0be648444`, branch `phase-7a/sqlite-firebase-auth`)
- Commit awal Phase 7B: `5de34625165e83f8ea4ed37523a03ba0be648444`
- Commit kode final (seluruh bukti host/E2E/benchmark Phase 7B): `fe9e210c8c4e48df468ef5857bc0ec952958080a`
- Commit dokumentasi Phase 7B dibuat di atas `fe9e210`; hash final ada di output jawaban akhir dan `git log -1 --format="%H %s"`.
- Primary QA device: MuMuPlayer `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, XiaoMi `M2007J17C`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7 build 472)
- Working tree: bersih setelah commit dokumentasi (`git status --porcelain` kosong; `git diff --check` exit 0).
- Dependency baru: tidak ada (memakai `firebase` 13.5.1 yang sudah terpasang di root dan mobile).
`expo-sqlite`, `@react-native-async-storage/async-storage`, `firebase` sudah ada dari Phase 7A.

### 2.1 Daftar commit Phase 7B (di atas `5de3462`)

| Commit | Pesan |
| --- | --- |
| `bee01d17b405474860229158b80d826b4df3baaa` | `feat(core): extend sync operation contract and migration` |
| `6b813415c92ed256ab126956b55131fbb354f86d` | `feat(mobile): add device state and Firestore sync transport` |
| `29309c9b32f2ce93b2263d773c9d5ae27c5e3bd9` | `feat(mobile): add sync status and conflict resolution UI` |
| `c091dd13464357090e276889e690b842bda17804` | `feat(firestore): add security rules and emulator test config` |
| `42adc504209fa804be2d6bce188cc44fddffb14e` | `test(mobile): add Phase 7B sync engine, conflict, and device state tests` |
| `4d0ad0dd4c198bad1882d2f1e97c5b5521c3d451` | `test(e2e): add Phase 7B two-device sync flow` |
| `75067b06c4803dfb5525e1047d4a6c812a017262` | `fix(core): chain base versions for queued operations` |
| `83784b1cabc9fbb9166c7950012db956bc856639` | `fix(sync): propagate conflicts within one push batch` |
| `fe9e210c8c4e48df468ef5857bc0ec952958080a` | `test(mobile): cover lost response and SQLite reopen replay` |
| (commit dokumentasi di atas `fe9e210`) | `docs: record Phase 7B Firestore synchronization and security rules implementation and verification` |

### 2.2 File baru dan diubah (5de3462..fe9e210; 38 file, +7.498 / -79 baris)

| File | Baris (+/-) |
| --- | --- |
| `firebase.json` | +7 / -0 |
| `firebase.rules-test.json` | +19 / -0 |
| `firestore.rules` | +232 / -0 |
| `mobile/e2e/README.md` | +35 / -0 |
| `mobile/e2e/flows/sync-two-device.mjs` | +609 / -0 |
| `mobile/src/app/_layout.tsx` | +6 / -0 |
| `mobile/src/app/settings.tsx` | +33 / -4 |
| `mobile/src/app/sync.tsx` | +181 / -0 |
| `mobile/src/dev/storageBenchmark.ts` | +1 / -0 |
| `mobile/src/features/sync/syncState.ts` | +94 / -0 |
| `mobile/src/platform/deviceStateRepository.ts` | +248 / -0 |
| `mobile/src/platform/fakeSyncTransport.ts` | +414 / -0 |
| `mobile/src/platform/firestoreSyncTransport.ts` | +523 / -0 |
| `mobile/src/platform/nativeRuntime.ts` | +17 / -1 |
| `mobile/src/platform/nativeSync.ts` | +182 / -0 |
| `mobile/src/platform/sqliteDevicePreferences.ts` | +4 / -13 |
| `mobile/src/platform/sqliteSchema.ts` | +45 / -36 |
| `mobile/src/platform/syncMode.ts` | +9 / -0 |
| `mobile/src/store/NativeStoreProvider.tsx` | +331 / -3 |
| `mobile/tests/deviceState.test.ts` | +282 / -0 |
| `mobile/tests/firestoreTransport.test.ts` | +211 / -0 |
| `mobile/tests/helpers/fakeFirestoreSdk.ts` | +220 / -0 |
| `mobile/tests/helpers/storageFixtures.ts` | +1 / -0 |
| `mobile/tests/helpers/syncTestHarness.ts` | +141 / -0 |
| `mobile/tests/sqliteStorageRepository.test.ts` | +50 / -5 |
| `mobile/tests/syncConflict.test.ts` | +480 / -0 |
| `mobile/tests/syncQueue.test.ts` | +846 / -0 |
| `mobile/tests/syncTransportContract.test.ts` | +389 / -0 |
| `mobile/tests/syncUiState.test.ts` | +93 / -0 |
| `package.json` | +3 / -1 |
| `src/application/commitQueue.ts` | +76 / -1 |
| `src/application/ports.ts` | +35 / -3 |
| `src/application/syncEngine.ts` | +970 / -0 |
| `src/application/syncErrors.ts` | +79 / -0 |
| `src/core/commit.ts` | +64 / -7 |
| `src/core/migrate.ts` | +84 / -4 |
| `src/core/types.ts` | +23 / -1 |
| `tests/firestore.rules.test.ts` | +461 / -0 |

Tidak diubah: `PRD_Aplikasi_Pelajar_MVP_v0.1.md`, `design.md`, `design/prd_aplikasi_pelajar_mvp_v0_1_652783.md`.

## 3.
Ringkasan implementasi per deliverable

### A.
Ekstensi kontrak dan migrasi

- `src/core/types.ts`
  - `SyncState = 'pending' | 'in_flight' | 'synced' | 'failed' | 'conflict'`.
- `SyncConflictKind = 'edit/edit' | 'delete/edit' | 'edit/delete'`; `SyncConflict { operationId, entityType, entityId, kind, local, remote, remoteVersion?, remoteUpdatedAt? }`.
- `SyncOperation` field opsional baru: `baseVersion?`, `deviceId?`, `createdAt?`, `lastAttemptAt?`, `serverVersion?`, `ackedAt?`, `conflict?`.
- `BaseEntity.version?: number` ditambahkan opsional (default 0 bila tidak ada).
`AppState.version` tetap `2`.
- `src/application/ports.ts`
  - `SyncAck` + `serverVersion?`, `ackedAt?`, `conflict?`.
- `PullCursor { cursor: string | null; lastSyncAt?: string }`.
- `SyncConflict` (re-export dari core).
- `PullResult { entities, users?, walletSetupsByOwner?, legacy?, cursor, hasMore, conflicts, serverTime }`.
- `SyncTransport { push(ownerUid, operations, deviceId?), pull(ownerUid, cursor), ack?(ownerUid, operationIds) }`.
- `src/core/commit.ts`
  - `diffOperations` mengisi `baseVersion` (create 0; update/delete = `entity.version ?? 0` + jumlah operasi pending sebelumnya untuk entity yang sama), `createdAt`, dan `deviceId` dari `PlanDeps.deviceId`.
- `pendingCount(state, uid?)` tetap menghitung `state === 'pending'`.
- Selector baru `unsyncedCount(state, uid?)` menghitung semua non-synced (`pending`, `in_flight`, `failed`, `conflict`), plus `failedCount`, `conflictCount`.
- `src/core/migrate.ts`
  - `isIsoTimestamp` (regex ISO + `Date.parse` finite), `normalizeConflict`, `normalizeOperation` (baris 150).
- `normalizeOperation` mempertahankan/memvalidasi semua field baru: `in_flight -> pending`, state tak dikenal -> `pending`, `failed/conflict/synced` dipertahankan; `baseVersion` integer >= 0 default `0`; `serverVersion` integer >= 0; `deviceId` string non-kosong; `createdAt/lastAttemptAt/ackedAt` hanya ISO valid; conflict hanya disimpan saat state `conflict` (fallback snapshot aman bila invalid).
- `src/application/commitQueue.ts`
  - `CommitQueueOptions.deviceId?: () => string | undefined` diteruskan ke `planCommit`.
- `applyState(mutate)` (baris 202) untuk worker: serial dengan commit UI, tetap tunduk uid/generation, tidak membuat operasi pending baru; `SYNC_WRITE_ERROR` baru.

### B.
DeviceState dan cursor di SQLite

- `mobile/src/platform/sqliteSchema.ts`
  - `SQLITE_SCHEMA_VERSION` 1 -> **2**.
- Tabel baru `device_state(key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL)`.
- Migrasi v1 -> v2 idempoten dalam transaksi: `CREATE TABLE IF NOT EXISTS` seluruh tabel, update `meta.schema_version='2'`, `PRAGMA user_version=2`.
Data `kv`, `meta`, `device_preferences` tidak disentuh; tidak ada `DELETE`/drop.
- `runExclusiveTransaction` (baris 51) menserialkan seluruh transaksi pada satu koneksi `SqliteExecutor` untuk mencegah error `cannot start a transaction within a transaction` saat deviceId/theme/commit berjalan bersamaan.
- `mobile/src/platform/deviceStateRepository.ts`
  - Key: `deviceId`, `activeUid`, `lastSyncAt:<ownerUid>`, `initialDownloadState:<ownerUid>`, `notificationPermission`, `appBuild` (`DEVICE_STATE_KEYS` baris 11).
- `createDeviceStateRepository(getExecutor, { createId, appBuild? })` (baris 83); `getOrCreateDeviceId()` menyimpan sekali per instalasi, verifikasi read-back; `readLastSyncCursor`/`writeLastSyncCursor` menyimpan JSON `{cursor, lastSyncAt}`; `getInitialDownloadState`/`setInitialDownloadState`; `getDeviceState(ownerUid)`; `readAll()`.
- `createSyncCursorStore(repository)` (baris 237) menghubungkan engine ke cursor per akun.
- `deviceId` tidak pernah dikirim ke Firestore: fake transport mengabaikannya; adapter Firestore `writeDeviceMetadata` default `false`; receipt `_operations` tidak menyimpan `deviceId`; test `fake transport: deviceId tidak pernah disimpan di state server` dan `firestore transport: push ... tanpa deviceId` lulus.
- `initialDownloadState`: `'not_started' | 'in_progress' | 'complete' | 'failed'`; `notificationPermission`: `'granted' | 'denied' | 'default'`; `appBuild`: `0.1.0 (com.manxtask.dev)` dari `mobile/app.json`.

### C.
Sync engine murni

- File: `src/application/syncEngine.ts` (970 baris) dan `src/application/syncErrors.ts` (79 baris).
Hanya mengimpor `src/core` dan `src/application` (boundary PASS).
- Konstanta: `PUSH_BATCH_SIZE = 100`, `MAX_SYNC_ATTEMPTS = 5`, `SYNC_BACKOFF_MS = [2000, 4000, 8000, 16000, 32000]`, `MAX_SYNC_BACKOFF_MS = 300000`, `SYNC_RETENTION_DAYS = 7`, `SYNC_MAX_OPERATIONS = 500`, `MAX_PULL_PAGES = 1000`.
- `createSyncEngine(options)` (baris 697):
  - Satu worker per akun via `activeWorkers` map (baris 695); `run()` mengembalikan promise yang sama bila masih berjalan.
- Menangkap `SyncSession { uid, generation }`; `sessionIsCurrent` dicek sebelum pull, setelah setiap `await pull`, sebelum/after apply, sebelum push, setelah `await push`, setelah setiap `wait`.
Bila sesi berubah: buang ack/pull, `sessionChanged=true`, tidak menandai `synced`.
- `recoverInFlightOperations` memulihkan `in_flight -> pending` di awal run.
- `PullResult` diproses halaman demi halaman hingga `hasMore === false`; `initialDownloadState` di-set `in_progress` -> `complete` setelah halaman terakhir (atau `failed` bila error).
- `mergePullPage` (baris 190): mengabaikan `ownerUid` lain; untuk entity dengan operasi lokal non-synced, tidak menimpa; bila `remoteVersion > max(baseVersion lokal)` menandai `conflict` dengan snapshot lokal dan remote (`local`, `remote`, `remoteVersion`, `remoteUpdatedAt`); `walletSetupsByOwner` dan `users` juga di-merge hanya untuk `ownerUid`; `pull.conflicts` diteruskan menjadi status conflict lokal.
- Push: urut `localSequence`, hanya `op.ownerUid === ownerUid`, maksimal 100, menandai `in_flight` + `lastAttemptAt`, memanggil `transport.push(ownerUid, batch, deviceId?.())`.
- `SyncAck.accepted === true`: op menjadi `synced`, `serverVersion`/`ackedAt` diisi, versi entity lokal diperbarui.
`SyncAck` dengan `operationId` tidak dikenal diabaikan; ack hilang diperlakukan error transient.
- `accepted === false` + `conflict`/`error === 'conflict'`: op menjadi `conflict` dengan kedua versi.
Error transient: retry otomatis dengan backoff eksponensial dan `retryCount`, `lastAttemptAt`, `lastError`; setelah 5 percobaan op menjadi `failed`.
Error permanen: langsung `failed`, tanpa retry otomatis, pesan jelas, data lokal tetap.
- `pruneSyncedOperations` (baris 344): hanya state `synced`; setelah pull sukses memangkas synced dari run sebelumnya; tanpa pull sukses memakai retensi 7 hari atau batas 500 operasi, mulai `localSequence` terkecil; state lain tidak pernah dipangkas.
- `retryFailedOperations` (baris 392): `failed -> pending`, reset `retryCount`, hapus `lastError`/`lastAttemptAt`.
- `resolveSyncConflict` (baris 419): pilihan `'local'` -> op `pending` dengan `baseVersion = remoteVersion` (lalu push ulang); pilihan `'server'` -> entity lokal diganti snapshot remote (termasuk tombstone) dan op `synced`.
- `src/application/syncErrors.ts`: `extractSyncErrorCode`, `classifySyncError`, `syncMessageForCode`, `friendlySyncMessage`, `normalizeSyncErrorCode`; daftar kode transient/permanen sesuai spesifikasi.
- Tidak ada bidang platform (`window`, `document`, Firebase, React) di `src/application` (boundary checker PASS).

### D.
Adapter Firestore, rules, dan emulator

- `mobile/src/platform/firestoreSyncTransport.ts`
  - `createFirestoreSyncTransport({db, sdk, pullPageSize?, now?, writeDeviceMetadata?})` (baris 144).
- Struktur: `users/{uid}/{subjects|tasks|classes|categories|transactions|budgets|transfers}/{id}`, `users/{uid}/meta/walletSetupsByOwner`, `users/{uid}/_operations/{operationId}`, `users/{uid}/_devices/{deviceId}` (path `_devices` dicadangkan dan dilindungi rules; adapter default tidak menulis deviceId/DeviceState).
- `push`: transaksi per operasi; cek receipt `_operations/{operationId}` lebih dulu (idempotensi/retry tanpa duplikat); baca entity untuk `version`; tolak konflik tanpa menimpa remote; tulis entity dengan `serverUpdatedAt = serverTimestamp()` dan receipt dengan `ackedAt = serverTimestamp()`, `serverVersion`.
`operationId` tak dikenal diabaikan.
- `pull`: query setiap koleksi `orderBy('serverUpdatedAt')`.
`orderBy('__name__')`, `startAfter(Timestamp, id)` bila ada cursor, `limit(pageSize + 1)`; cursor opaque `updatedAtMs|id`; filter `ownerUid === ownerUid`; `hasMore`; `serverTime` dari `serverUpdatedAt` dokumen terakhir (fallback `cursor.lastSyncAt` atau jam klien hanya untuk tampilan; LWW/konflik tidak memakai jam klien, memakai `version`/`baseVersion`).
- `loadFirestoreSdk()` (baris 426) memetakan `firebase/firestore` modular SDK; `createFirebaseFirestore({config, emulator, emulatorHost?, emulatorPort?})` (baris 496) memakai `firebase/app` + `initializeFirestore`/`getFirestore` dan `connectFirestoreEmulator`; default host `10.0.2.2`, port `8080`.
- `mobile/src/platform/nativeSync.ts`: `createNativeSyncRuntime(env, {dev})` memilih `none` (default), `fake` (hanya dev), atau `firebase`; config Firebase dibaca lewat `planNativeAuth` (`EXPO_PUBLIC_FIREBASE_*`).
- `firestore.rules` (root, 232 baris): semua path di bawah `users/{uid}` hanya `request.auth != null && request.auth.uid == uid`; `ownerUid == request.auth.uid`; validasi `id == documentId`, `createdAt` immutable, `ownerUid` immutable; validasi transaksi (`amountMinor` int 1..1000000000000, `type` income/expense, `paymentType` cash/cashless, `currencyCode == 'IDR'`, `categoryId` exists milik uid); validasi subject ref untuk tugas/jadwal; validasi kategori, anggaran, transfer, wallet setup; menolak field `password`, `token`, `refreshToken`, `idToken`, `accessToken`; `_operations` create-only + read pemilik; `_devices` metadata saja dan menolak `lastSyncAt`, `activeUid`, `initialDownloadState`, `notificationPermission`, `appBuild`; default deny untuk path lain.
- `firebase.json`: menambahkan `"firestore": {"rules": "firestore.rules"}` dan emulator Firestore `127.0.0.1:8080`; Auth Emulator `127.0.0.1:9099`, UI `127.0.0.1:4000`, `singleProjectMode: true` tetap.
- `firebase.rules-test.json`: konfigurasi test dengan Firestore Emulator port **8085** (port 8080 di mesin ini dipakai layanan sistem MiniTool ShadowMaker AgentService PID 4456), rules tetap `firestore.rules`, Auth 9099, UI off.
Dipakai oleh script `npm run test:firestore`.
- `tests/firestore.rules.test.ts` (461 baris): 12 test integrasi Firestore Emulator via SDK `firebase/firestore` + Auth Emulator, mencakup kepemilikan, isolasi A/B, field immutable, validasi transaksi/kategori/subject/budget/transfer/wallet setup, field sensitif, `_operations`, `_devices`, path unknown, query terisolasi.
- Batasan rules yang dicatat: validasi agregat lintas dokumen (saldo total, anggaran terpakai, transfer berbasis saldo cukup) membutuhkan Cloud Function/validasi server dan tidak bisa dijamin oleh rules dokumen tunggal.

### E.
Konflik dan UI status sinkronisasi

- `mobile/src/features/sync/syncState.ts`: `syncStatusLabel` (`none`: "Sinkronisasi cloud belum tersedia."; `running`: "Sedang sinkronisasi"; conflicts; failed; pending; error; `Tersinkron`/`Belum sinkron`), `syncConflictViews`, `conflictKindLabel`, `summarizeConflictSnapshot`, `lastSyncErrorSummary`, `SYNC_PERIODIC_RETRY_MS = 5 * 60 * 1000`.
- `mobile/src/app/sync.tsx`: layar `/sync` dengan:
  - `sync-status-label`, `sync-mode-label`, `sync-unsynced-count` (`Belum tersinkron: N (pending N, gagal N, konflik N)`), `sync-error`, `sync-last-result`.
- Tombol `sync-run` ("Sinkronkan sekarang"), `sync-retry-failed` ("Coba lagi operasi gagal").
- Daftar konflik: `sync-conflict-<index>`, jenis, `Versi lokal: ...`, `Versi server: ...`, tombol `conflict-use-local-<index>` dan `conflict-use-server-<index>` ("Pakai versi lokal"/"Pakai versi server").
- Panel diagnostik dev-only (hanya `__DEV__ && syncMode === 'fake'`): `fake-sync-summary`, `fake-sync-refresh`, `fake-sync-offline-toggle`, `fake-sync-fail-next`, `fake-sync-inject-remote`.
- `mobile/src/app/settings.tsx`: kartu penyimpanan menampilkan `Status sinkronisasi: ...` dan `Belum tersinkron: ...` (selector non-synced) saat sync mode aktif, tombol `open-sync-screen` "Status sinkronisasi"; mode `none` tetap menampilkan teks lama "Sinkronisasi cloud belum tersedia..." agar 18 suite E2E lama tidak berubah.
- `mobile/src/store/NativeStoreProvider.tsx`: menambah status `syncMode`, `syncDescription`, `syncRunning`, `syncError`, `syncErrorMessage`, `syncLastResult`, `syncUnsyncedCount`, `syncPendingCount`, `syncFailedCount`, `syncConflictCount`, `syncConflicts`, `syncStatusLabel`, `runSync`, `retrySyncFailed`, `resolveConflict`, fake controls.
`pendingOperationCount` lama tetap counting pending only.

### F.
Wiring worker

- `mobile/src/app/_layout.tsx`: membuat runtime via `createNativeRuntime()` (sekarang juga berisi `deviceState` dan `sync`), meneruskan `syncTransport`, `syncMode`, `syncDescription`, `fakeSyncControls`, `deviceStateRepository` ke `NativeStoreProvider`.
Route `/sync` ditambahkan ke `PROTECTED_ROUTES`.
- `NativeStoreProvider`:
  - Memuat `deviceId` dari `DeviceStateRepository` dan meneruskannya ke `CommitQueueOptions.deviceId` serta engine.
- `sessionGenerationRef` naik saat uid berubah; engine memeriksa `(uid, generation)` sebelum/sesudah setiap await.
- `runSyncNow` membuat `createSyncEngine` dengan `state.applyState` = `CommitQueue.applyState`, `cursorStore = createSyncCursorStore(deviceStateRepository)`, `deviceId = () => deviceIdRef.current`.
- Auto sync saat app terbuka (setelah `ready` + `uid`, 600 ms), saat `AppState` kembali `active`, dan interval periodik 5 menit bila `unsyncedCount > 0`; tidak ada sync otomatis pada mode `none`.
- `startFreshAfterCorrupt` dan queue utama memakai `deviceId` getter.
- Mode default `EXPO_PUBLIC_SYNC_MODE` kosong = perilaku Phase 7A (tidak crash, tidak memaksa login).
Fake transport hanya `__DEV__ && EXPO_PUBLIC_SYNC_MODE=fake`; `ProductionGuard` tetap fail-closed.

### G.
Test host baru

File:
- `mobile/tests/syncQueue.test.ts` (20 test): migrasi field SyncOperation lama/baru, `baseVersion` default/validasi, `in_flight -> pending`, state tak dikenal, conflict normalize, `planCommit` baseVersion/createdAt/deviceId, `pendingCount` vs `unsyncedCount`, `CommitQueue` deviceId, push sukses, batch 100 + owner filter, error permanen, retry backoff 2/4/8/16s, recovery transient, ack hilang/tak dikenal, pruning, retry failed, pull pagination + initialDownloadState, logout saat push berjalan (S6), S2 (SQLite reopen + in_flight recovery + operationId sama).
- `mobile/tests/syncTransportContract.test.ts` (12 test): fake transport push/ack idempotent, isolasi owner, pagination cursor opaque, tombstone, pull conflicts, ack, offline/error injection, deviceId tidak tersimpan, S1 dua perangkat akun sama, S10 pagination, konflik push, S3 lost response.
- `mobile/tests/syncConflict.test.ts` (10 test): S4 edit/edit + resolve local/server, S5 delete/edit + resolve, edit/delete + resolve, S11 pull tidak menimpa pending, PullResult.conflicts, konflik non-keuangan manual, error resolve.
- `mobile/tests/deviceState.test.ts` (7 test): instalasi baru, persistensi reload, dua akun independen, migrasi skema v1 -> v2, DeviceState bukan bagian AppState/device_preferences, normalisasi nilai invalid, createSyncCursorStore.
- `mobile/tests/firestoreTransport.test.ts` (7 test): push/idempotensi/receipt/tanpa deviceId, pull + pagination + cursor opaque + filter owner, wallet setup & user, konflik versi, ack, parse cursor.
- `mobile/tests/syncUiState.test.ts` (5 test): label status, ringkasan konflik, list konflik, error summary, mode resolver.
- `mobile/tests/helpers/sqliteNodeExecutor.ts`, `storageFixtures.ts`, `syncTestHarness.ts`, `fakeFirestoreSdk.ts`.
- `mobile/tests/sqliteStorageRepository.test.ts` ditambah 1 test transaksi bersamaan (12 test total).
- `tests/firestore.rules.test.ts` (12 test, dijalankan lewat Firestore Emulator).
- Cakupan S1-S12: S1 (syncTransportContract), S2 (syncQueue + E2E P7B-03), S3 (syncTransportContract), S4/S5 (syncConflict + E2E P7B-04), S6 (syncQueue + E2E P7B-07), S7/S8 (syncQueue + E2E P7B-05), S9 (syncQueue pruning), S10 (syncTransportContract + syncQueue), S11 (syncConflict), S12 (deviceState + fake transport deviceId test).

### H.
E2E MuMuPlayer

- Flow baru: `mobile/e2e/flows/sync-two-device.mjs` (609 baris), memakai exclusive per-device lock, `pm clear host.exp.exponent` di awal, evidence run-scoped, report JSON dengan `gitHead`/`dirty`, logcat per PID.
- Metodologi "dua perangkat": hanya satu MuMuPlayer tersedia, sehingga perangkat kedua disimulasikan oleh fake sync server persisten di AsyncStorage (`mobile/src/platform/nativeSync.ts`), yang menyimpan koleksi, receipt operasi, versi dokumen, cursor, dan state offline; tidak ada klaim pengujian dua perangkat fisik.
`injectRemoteTaskEdit` mensimulasikan edit dari perangkat lain.
- Cakupan: P7B-01..P7B-07d + RT-01-RUNTIME + SEC-01-NOLOG: perubahan lokal -> pending -> push -> Tersinkron (a); offline + force-stop + restart + online replay tanpa duplikat (b); konflik edit/edit ditampilkan dengan kedua versi dan resolusi manual "Pakai versi lokal"/"Pakai versi server" (c); permission-denied menampilkan pesan aman + "Coba lagi operasi gagal" (d); jumlah pending turun setelah sinkron (e); isolasi akun A/B untuk data dan fake server (f).
- Regresi 18 suite lama dijalankan ulang (semua pada `fe9e210`, `dirty=false`).

### I.
Dokumentasi

- `PHASE7B_REPORT.md` (dokumen ini), plus update `PHASE6B_CHECKPOINT.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `README.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`, `mobile/e2e/README.md`.

## 4.
Tabel verifikasi host (final, commit `fe9e210`, dirty=false)

Semua log di `.scratch/phase7b/`.

| # | Perintah persis | Hasil (baris nyata) | Exit | Log |
| --- | --- | --- | --- | --- |
| 1 | `npm test` | `ℹ tests 74`; `ℹ pass 74`; `ℹ fail 0`; `info: Import graph: 174 file (53 src + 121 mobile/src), 0 siklus`; `info: SVG security guard: 121 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (174 file, 174 modul diperiksa).` | 0 | `.scratch/phase7b/final-web-npm-test.log` |
| 2 | `node scripts/check-boundaries.mjs` | `info: Import graph: 174 file (53 src + 121 mobile/src), 0 siklus`; `info: SVG security guard: 121 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (174 file, 174 modul diperiksa).` | 0 | `.scratch/phase7b/final-web-boundaries.log` |
| 3 | `npx tsc -b` | (tidak ada output; tanpa error) | 0 | `.scratch/phase7b/final-web-tsc.log` |
| 4 | `npm run build` | `dist/assets/index-CcNXcVMC.js 379.17 kB │ gzip: 106.51 kB`; `✓ built in 683ms` | 0 | `.scratch/phase7b/final-web-build.log` |
| 5 | `npm run test:auth:emulator` | `ℹ tests 15`; `ℹ pass 15`; `ℹ fail 0`; `+  Script exited successfully (code 0)` | 0 | `.scratch/phase7b/final-web-auth-emulator.log` |
| 6 | `JAVA_HOME="D:/ManxTask/.scratch/jre25/jdk-25.0.5.1+2-jre" PATH="D:/ManxTask/.scratch/jre25/jdk-25.0.5.1+2-jre/bin:$PATH" npm run test:firestore` | `ℹ tests 12`; `ℹ pass 12`; `ℹ fail 0`; `+  Script exited successfully (code 0)`; `firestore: Stopping Firestore Emulator` | 0 | `.scratch/phase7b/final-web-firestore-emulator.log` |
| 7 | `cd mobile && npx tsc --noEmit` | (tidak ada output) | 0 | `.scratch/phase7b/final-mobile-tsc.log` |
| 8 | `bash .scratch/run-mobile-tests.sh` | 30 file; total `ℹ tests 362`; `ℹ pass 362`; `ℹ fail 0`; `MOBILE_TSC:0`; `EXIT:0` | 0 | `.scratch/phase7b/final-mobile-tests.log` |
| 9 | `cd mobile && npx expo install --check` | `Dependencies are up to date` | 0 | `.scratch/phase7b/final-mobile-expo-check.log` |
| 10 | `cd mobile && npx expo-doctor` | `Running 20 checks on your project...`; `20/20 checks passed.
No issues detected!` | 0 | `.scratch/phase7b/final-mobile-doctor.log` |
| 11 | `cd mobile && npm run test:charts` | `PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount.` | 0 | `.scratch/phase7b/final-mobile-charts.log` |
| 12 | `cd mobile && ../node_modules/.bin/rolldown scripts/smoke-node.ts --format esm --platform node -o ../.scratch/smoke-node.mjs` lalu `node ../.scratch/smoke-node.mjs` | `SUMMARY 14/14 PASS, 0 FAIL`; `FACTS {...}` | 0 | `.scratch/phase7b/final-mobile-smoke.log` |
| 13 | `cd mobile && npx expo export --platform android` | `Android Bundled 69069ms node_modules\expo-router\entry.js (1501 modules)`; `_expo/static/js/android/entry-d94bcead964ea5d77333290539f1c8fa.hbc (5.2MB)`; `metadata.json (2KB)`; `Exported: dist` | 0 | `.scratch/phase7b/final-mobile-export.log` |
| 14 | `sha256sum logo/ManxTask.png mobile/assets/branding/logo-full.png mobile/assets/branding/logo-mark.png` | `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae` (logo + logo-full); `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3` (logo-mark) | 0 | `.scratch/phase7b/final-logo-sha256.log` |

Ukuran `.hbc` final: `entry-d94bcead964ea5d77333290539f1c8fa.hbc`, **5.240.323 byte** (5.2MB; naik dari 3.715.129 byte Phase 7A karena bundle sekarang memuat `firebase/firestore`).

Rincian 30 file unit mobile (362 test): authMode 8, authSession 5, crossFeature 8, devicePreferences 15, deviceState 7, finance 14, firebaseAuthNative 13, firestoreTransport 7, integrity 10, m4b 19, m4c 24, m4c-chart 10, profile 5, reminders 10, schedule 11, sqliteStorageRepository 12, storageBenchmark 5, storageContract 30, storageFailure 7, storageMigration 6, storageState 29, subjects 9, svg-security-guard 4, syncConflict 10, syncQueue 20, syncQueueAtomicity 3, syncTransportContract 12, syncUiState 5, taskFilter 28, tasks 16.

Verifikasi Java/emulator:
- `java -version` di mesin: `bash: java: command not found` (exit 127).
- JRE Temurin 21.0.13.1 diunduh/diekstrak ke `.scratch/jre21` sempat dicoba, tetapi firebase-tools 16.0.1 menolak: `firebase-tools no longer supports Java version before 25.
Please install a JDK at version 25 or above to get a compatible runtime.` (exit 1).
`jre21` kemudian dihapus.
- JRE Temurin **25.0.5.1+2** diunduh/diekstrak ke `.scratch/jre25`; `java.exe -version`: `openjdk version "25.0.5.1" 2026-11-17 LTS`.
Firestore Emulator JAR `cloud-firestore-emulator-v1.23.0.jar` (139.904.327 byte, SHA-256 `05fc86a1b77fd2c2cb145b54a23755a48fdd990699aff2916b8d560bff55867a`) tersedia di `C:/Users/jixxn/.cache/firebase/emulators/`.
- Port 8080 di mesin ini dipakai layanan sistem `MiniTool ShadowMaker AgentService` (PID 4456), sehingga test rules memakai `firebase.rules-test.json` port 8085; `firebase.json` repo tetap memakai port 8080 sesuai spesifikasi.

## 5.
Tabel semua run E2E final (MuMuPlayer, `gitHead fe9e210`, `dirty=false`)

| Suite | Perintah persis | Run ID | gitHead | dirty | PASS/FAIL/NV | runtimeErrors | Durasi | Report JSON | Log |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sync-two-device (BARU) | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/sync-two-device.mjs --serial=127.0.0.1:16384` (Metro `EXPO_PUBLIC_SYNC_MODE=fake`) | `2026-12-29T07-49-49-464Z` | `fe9e210` | false | **25 / 0 / 0** | 0 | 1016.3 s | `.scratch/adb-qa/reports/sync-two-device-2026-12-29T07-49-49-464Z.json` | `.scratch/phase7b/final-sync-two-device.log` |
| phase7a-persistence | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-persistence.mjs --serial=127.0.0.1:16384` (Metro default SQLite) | `2026-12-29T07-37-25-610Z` | `fe9e210` | false | **17 / 0 / 0** | 0 | 650.1 s | `.scratch/adb-qa/reports/phase7a-persistence-2026-12-29T07-37-25-610Z.json` | `.scratch/phase7b/final-phase7a-persistence.log` |
| phase7a-corrupt | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-corrupt.mjs --serial=127.0.0.1:16384` | `2026-12-29T07-24-40-875Z` | `fe9e210` | false | **11 / 0 / 0** | 0 | 527.7 s | `.scratch/adb-qa/reports/phase7a-corrupt-2026-12-29T07-24-40-875Z.json` | `.scratch/phase7b/final-phase7a-corrupt.log` |
| phase7a-benchmark | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-benchmark.mjs --serial=127.0.0.1:16384` | `2026-12-29T07-33-29-379Z` | `fe9e210` | false | **10 / 0 / 0** | 0 | 75.3 s | `.scratch/adb-qa/reports/phase7a-benchmark-2026-12-29T07-33-29-379Z.json` | `.scratch/phase7b/final-phase7a-benchmark.log` |
| phase7a-firebase-auth | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-firebase-auth.mjs --serial=127.0.0.1:16384` (Metro Firebase env + Auth Emulator) | `2026-12-29T08-10-19-541Z` | `fe9e210` | false | **10 / 0 / 0** | 0 | 338.4 s | `.scratch/adb-qa/reports/phase7a-firebase-auth-2026-12-29T08-10-19-541Z.json` | `.scratch/phase7b/final-phase7a-firebase-auth.log` |
| regression | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384` (Metro memory) | `2026-12-29T08-19-20-864Z` | `fe9e210` | false | **13 / 0 / 0** | 0 | 231.0 s | `.scratch/adb-qa/reports/regression-2026-12-29T08-19-20-864Z.json` | `.scratch/phase7b/final-regression.log` |
| smoke | `EXPO_URL=exp://192.168.18.21:8081 node mobile/e2e/flows/smoke.mjs --serial=127.0.0.1:16384` | `2026-12-29T08-23-12-399Z` | `fe9e210` | false | **10 / 0 / 3** (POC-07A/B/C) | 0 | 121.1 s | `.scratch/adb-qa/reports/smoke-2026-12-29T08-23-12-399Z.json` | `.scratch/phase7b/final-smoke.log` |
| auth core | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=core --serial=127.0.0.1:16384` | `2026-12-29T08-25-13-807Z` | `fe9e210` | false | **22 / 0 / 0** | 0 | 299.9 s | `.scratch/adb-qa/reports/auth-core-2026-12-29T08-25-13-807Z.json` | `.scratch/phase7b/final-auth-core.log` |
| auth branding | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=branding --serial=127.0.0.1:16384` | `2026-12-29T08-30-13-932Z` | `fe9e210` | false | **16 / 0 / 0** | 0 | 417.3 s | `.scratch/adb-qa/reports/auth-branding-2026-12-29T08-30-13-932Z.json` | `.scratch/phase7b/final-auth-branding.log` |
| m4c-chart fixture | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4c-chart.mjs --suite=fixture --serial=127.0.0.1:16384` | `2026-12-29T08-37-11-876Z` | `fe9e210` | false | **24 / 0 / 3** (VR-01/02/09) | 0 | 237.4 s | `.scratch/adb-qa/reports/m4c-chart-fixture-2026-12-29T08-37-11-876Z.json` | `.scratch/phase7b/final-m4c-chart-fixture.log` |
| m4-crossmonth | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4-crossmonth.mjs --serial=127.0.0.1:16384` | `2026-12-29T08-41-09-433Z` | `fe9e210` | false | **20 / 0 / 0** | 0 | 1101.6 s | `.scratch/adb-qa/reports/m4-crossmonth-2026-12-29T08-41-09-433Z.json` | `.scratch/phase7b/final-m4-crossmonth.log` |
| m2c pending | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=pending --serial=127.0.0.1:16384` | `2026-12-29T08-59-31-548Z` | `fe9e210` | false | **11 / 0 / 0** | 0 | 407.7 s | `.scratch/adb-qa/reports/m2c-pending-2026-12-29T08-59-31-548Z.json` | `.scratch/phase7b/final-m2c-pending.log` |
| m2c storage | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=storage --serial=127.0.0.1:16384` | `2026-12-29T09-06-19-631Z` | `fe9e210` | false | **19 / 0 / 0** | 0 | 649.2 s | `.scratch/adb-qa/reports/m2c-storage-2026-12-29T09-06-19-631Z.json` | `.scratch/phase7b/final-m2c-storage.log` |
| m2c layout | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2c-storage.mjs --part=layout --serial=127.0.0.1:16384` | `2026-12-29T09-17-09-306Z` | `fe9e210` | false | **7 / 0 / 0** | 0 | 419.5 s | `.scratch/adb-qa/reports/m2c-layout-2026-12-29T09-17-09-306Z.json` | `.scratch/phase7b/final-m2c-layout.log` |
| m3 cross-feature | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m3-cross-feature.mjs --part=main --serial=127.0.0.1:16384` | `2026-12-29T09-24-09-295Z` | `fe9e210` | false | **70 / 0 / 0** | 0 | 2705.0 s | `.scratch/adb-qa/reports/m3-main-2026-12-29T09-24-09-295Z.json` | `.scratch/phase7b/final-m3-cross-feature.log` |
| m2a setup | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=setup --serial=127.0.0.1:16384` | `2026-12-29T10-09-14-757Z` | `fe9e210` | false | **23 / 0 / 0** | 0 | 469.3 s | `.scratch/adb-qa/reports/m2a-setup-2026-12-29T10-09-14-757Z.json` | `.scratch/phase7b/final-m2a-setup.log` |
| m2a responsive | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2a-profile.mjs --part=responsive --serial=127.0.0.1:16384` | `2026-12-29T10-17-04-489Z` | `fe9e210` | false | **15 / 0 / 0** | 0 | 735.6 s | `.scratch/adb-qa/reports/m2a-responsive-2026-12-29T10-17-04-489Z.json` | `.scratch/phase7b/final-m2a-responsive.log` |
| m2b main | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=main --serial=127.0.0.1:16384` | `2026-12-29T10-29-20-383Z` | `fe9e210` | false | **30 / 0 / 0** | 0 | 1200.8 s | `.scratch/adb-qa/reports/m2b-main-2026-12-29T10-29-20-383Z.json` | `.scratch/phase7b/final-m2b-main.log` |
| m2b responsive | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m2b-task-filter.mjs --part=responsive --serial=127.0.0.1:16384` | `2026-12-29T10-49-21-727Z` | `fe9e210` | false | **11 / 0 / 0** | 0 | 722.4 s | `.scratch/adb-qa/reports/m2b-responsive-2026-12-29T10-49-21-727Z.json` | `.scratch/phase7b/final-m2b-responsive.log` |

- **Total 19 run final: 364 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error.**
- 6 NV visual adalah `POC-07A`, `POC-07B`, `POC-07C`, `VR-01`, `VR-02`, `VR-09` yang sudah diinspeksi terpisah di `PHASE6B_M4_REPORT.md` bagian 5.5; report JSON tidak diubah.
`smoke` dan `m4c-chart` tidak memiliki field `error` di format reportnya (sama seperti M4) dan tidak ada error flow.
- Run final yang TIDAK dihitung sebagai bukti final:
  - `phase7a-persistence` Run ID `2026-12-29T07-19-16-161Z` (gitHead `fe9e210`, dirty=false): **5 PASS, 1 FAIL**, `spawnSync adb ETIMEDOUT` dan 1 baris `ReactNativeJS: Error: undefined` ("Cannot connect to Expo CLI", URL 10.0.2.2:8081) - kegagalan lingkungan MuMu/Expo CLI, bukan logika aplikasi; diulang dan lulus 17/17 pada Run ID `2026-12-29T07-37-25-610Z`.
Log: `.scratch/phase7b/final-phase7a-persistence-fail1.log`.
- Beberapa run dirty sebelum commit (`fe9e210`) tidak dihitung; detail ada di `.scratch/phase7b/e2e-sync-two-device*.log` dan report dirty.

## 6.
Benchmark / ukuran

- Benchmark NFR-06 dijalankan ulang di MuMuPlayer pada commit `fe9e210` (`dirty=false`) lewat flow `phase7a-benchmark`, Run ID `2026-12-29T07-33-29-379Z`:
  - Dataset: 1.000 entitas bisnis (700 transaksi, 150 tugas, 100 jadwal, 25 kategori, 25 pelajaran) + 100 operasi pending + 1 saldo awal.
- 5 pemanasan + 20 pengukuran `performance.now()` di sekitar `await repository.save(state)` dan `await repository.load()`.
p95 nearest-rank.
- save median **3.843 ms**, save p95 **17.078 ms**, save max **44.163 ms**
- load median **14.427 ms**, load p95 **19.869 ms**, load max **31.761 ms**
- Ukuran DB **352.256 byte**, save gagal **0**, 20 sampel save + 20 sampel load
- Verdict UI: `Kriteria NFR-06 terpenuhi (median dan p95 <= 1000 ms)`; durasi tap sampai hasil 4.943 ms.
- Perangkat fisik: **TIDAK DIUKUR** (hanya MuMuPlayer tersedia di sesi ini).
- Benchmark khusus sync (latensi push/pull nyata ke Firestore) **tidak diukur**; belum ada target NFR terpisah dan Firestore production belum diuji.

## 7.
Temuan/bug baru dan perbaikannya

1.
**Transaksi SQLite bersamaan pada satu koneksi** (ditemukan saat probe E2E Phase 7B: banner "Belum tersimpan" muncul saat deviceId effect dan commit UI berjalan bersamaan).
- Perbaikan: `runExclusiveTransaction` di `mobile/src/platform/sqliteSchema.ts`, dipakai semua operasi tulis (`writeKvAtomic`, `deleteKvAtomic`, migrasi skema, `sqliteDevicePreferences.save`, `deviceStateRepository.writeValue`).
- Bukti: test `transaksi bersamaan pada satu koneksi diserialkan: save, deviceId, dan preferensi semuanya sukses` (12/12 sqliteStorageRepository PASS); probe berikutnya tidak lagi menampilkan "Belum tersimpan".
2.
**Pelanggaran boundary**: `firestoreSyncTransport.ts` memakai nama variabel `document` yang ditandai `check-boundaries.mjs` sebagai API web-only.
- Perbaikan: rename ke `docSnapshot`; boundary PASS 174 file 0 siklus.
3.
**`baseVersion` untuk operasi berantai pada entity yang sama** (create lalu update/delete sebelum sync): op kedua semula memakai versi entitas lama sehingga fake/server menganggapnya konflik.
- Perbaikan: `diffOperations` menambahkan `pendingForEntity(...)` ke `baseVersion` (`src/core/commit.ts`), test `S2` dan `planCommit` diperbarui.
4.
**Propagasi konflik dalam satu batch**: bila operasi pertama untuk entity dikonflikkan server, operasi berikutnya untuk entity yang sama tidak boleh diterapkan.
- Perbaikan: `fakeSyncTransport` dan `firestoreSyncTransport` melacak `conflictedEntities` per push; test `S2`/`S3`/`syncConflict` lulus.
5.
**Bug flow E2E** (bukan aplikasi): pembacaan status saat layar sudah ter-scroll (tambah `scrollToTop` di `waitForStatus`), navigasi ke `/sync` lewat UI (bukan deep link) agar AppState tidak memicu auto-sync sebelum assertion pending, dan membuka `/sync` ulang sebelum tap tombol konflik.
6.
**Java/emulator**: sistem tidak punya Java; JRE 21 ditolak firebase-tools 16 (`requires Java 25+`); JRE 25 portable berhasil menjalankan Firestore Emulator dan test rules 12/12 PASS.
Port 8080 terpakai `MiniTool ShadowMaker AgentService`, sehingga test rules memakai `firebase.rules-test.json` port 8085.
7.
**Typing `getReactNativePersistence`**: deklarasi publik `firebase/auth` tidak mengekspor fungsi tersebut; adapter native membacanya lewat cast runtime (entry `react-native` @firebase/auth menyediakannya).
8.
**Catatan `serverTimestamp` dan fallback waktu**: pada Firestore adapter, `serverUpdatedAt` dan `ackedAt` yang disimpan di dokumen memakai `serverTimestamp()`.
`PullResult.serverTime` mengambil `serverUpdatedAt` dokumen server terakhir; fallback ke cursor terakhir atau jam klien hanya untuk label waktu tampilan.
Deteksi konflik dan resolusi tidak memakai jam klien, melainkan `version`/`baseVersion`.

Tidak ada bug aplikasi yang diketahui belum diperbaiki untuk lingkup Phase 7B.

## 8.
Estimasi waktu vs aktual

- Rencana prompt: **16-24 jam kerja aktif** (2-3 hari kerja).
- Aktual sesi Phase 7B: mulai 29 Desember 2026 10:06 WIB, selesai verifikasi E2E final 29 Desember 2026 18:04 WIB = sekitar **8 jam waktu berjalan** (termasuk menunggu 14 suite E2E lama ~3 jam dan unduhan JRE/Firestore emulator).
Lebih cepat dari estimasi atas.
- Waktu utama habis di E2E device (18:04 selesai; sync flow 16,9 menit; regresi 14 suite ~2,7 jam) dan penulisan/verifikasi engine/test.

## 9.
Keputusan/penyimpangan tanpa arahan eksplisit

1.
**JRE portable**: mengunduh Temurin JRE 25.0.5.1+2 ke `.scratch/jre25` (gitignored) karena tidak ada Java di sistem dan firebase-tools 16 menolak Java < 25.
Tidak mengubah PATH sistem atau service; hanya dipakai untuk menjalankan Firestore Emulator.
2.
**Port test rules**: `firebase.json` tetap memakai Firestore emulator `127.0.0.1:8080` sesuai instruksi; test rules memakai `firebase.rules-test.json` port `8085` karena port 8080 dipakai layanan sistem MiniTool ShadowMaker.
Script `npm run test:firestore` memakai config test tersebut; `firebase.json` tetap menjadi konfigurasi utama repo.
3.
**`BaseEntity.version?: number`**: ditambahkan opsional (default `0` bila tidak ada) agar `baseVersion`/deteksi konflik tidak membutuhkan field terpisah di luar entity; data lama tetap valid.
4.
**`deviceId` tidak dikirim ke Firestore**: Deliverable B melarang deviceId dikirim ke Firestore, sedangkan Deliverable D menyebut path `_devices/{deviceId}`.
Implementasi memilih melindungi `deviceId` secara lokal (adapter default `writeDeviceMetadata=false`; path `_devices` tetap dilindungi rules dan menolak field DeviceState) - tidak ada penulisan deviceId oleh aplikasi.
5.
**Fake sync mode**: env `EXPO_PUBLIC_SYNC_MODE=fake` (hanya `__DEV__`) untuk E2E tanpa Firebase production; default kosong/none menjaga perilaku Phase 7A.
6.
**Layar `/sync`**: ditambahkan sebagai implementasi S-26 minimal (status + konflik + retry) dan ditambahkan ke `PROTECTED_ROUTES`; panel fake dev hanya muncul saat mode fake.
7.
**Selector non-synced**: `unsyncedCount`, `failedCount`, `conflictCount` ditambahkan di `src/core/commit.ts`; `pendingCount` lama tidak diubah.
8.
**Retry periodik**: interval 5 menit (`SYNC_PERIODIC_RETRY_MS`) selain trigger app open/foreground, agar tidak memicu race dengan pending UI dan tetap memenuhi retry periodik.
9.
**Port `_devices` di rules**: disiapkan untuk metadata pemilik; aplikasi tidak menulis deviceId.
10.
**Laporan estimasi/angka**: benchmark NFR-06 dijalankan ulang pada commit final Phase 7B karena kode Phase 7B menambah Firestore SDK ke bundle (ukuran `.hbc` naik 3.715.129 -> 5.240.323 byte); angka benchmark final yang dipakai adalah run `2026-12-29T07-33-29-379Z`.

## 10.
Batasan yang tersisa dan status OQ

- **Bukan production-ready**: `ProductionGuard` tetap fail-closed (`mobile/src/app/_layout.tsx:38-51`); build non-`__DEV__` tidak memakai SQLite/Firebase adapter.
- **Firebase production project belum diuji**: adapter Firestore diuji dengan fake SDK in-memory dan Firestore Emulator (rules 12/12 PASS); belum terhadap proyek Firebase production.
- **Custom token/secure storage**: session Firebase disimpan di AsyncStorage (Phase 7A); `expo-secure-store` tidak dipasang.
- **Offline persistence Firestore JS SDK tidak diasumsikan**; sumber data lokal tetap SQLite; sinkronisasi terjadi saat online.
- **Validasi agregat lintas dokumen** (saldo cukup, anggaran terpakai, laporan) tidak bisa dijamin oleh Firestore rules dokumen tunggal; butuh Cloud Function/validasi server.
- **Perangkat fisik**: E2E dan benchmark hanya di MuMuPlayer (XiaoMi M2007J17C, Android 12/API 32); perangkat fisik/APK tetap Phase 8.
- **Notifikasi (S-25)**: belum dikerjakan (Phase 7C).
`expo-notifications` tidak dipasang.
- **APK/Gradle (NFR-07)**: belum dikerjakan (Phase 8).
- **6 NV visual lama** (`POC-07A/B/C`, `VR-01/02/09`) tetap NV di report JSON M4; inspeksi visual terpisah sudah ada di `PHASE6B_M4_REPORT.md` bagian 5.5.
- **Status OQ (tidak diubah, semua BELUM DIPUTUSKAN - menunggu keputusan pemilik produk):**
  - **OQ-01**: Google Sign-In tidak diimplementasikan; `AuthAdapter.google` tetap `'unavailable'`.
- **OQ-04**: verifikasi email tidak memblokir daftar/login; tidak ada layar verifikasi palsu.
- **OQ-06**: aturan saldo tetap (tidak boleh negatif, tanpa biaya transfer).
- **OQ-07**: logout mengikuti perilaku M2-C (peringatan pending, antrean tidak dihapus, blok saat saving/failed save, tanpa opsi discard).
- **OQ-12**: **BELUM DIPUTUSKAN - implementasi memakai default aman non-destruktif, menunggu keputusan pemilik produk** (semua konflik edit/edit, delete/edit, edit/delete disimpan dengan kedua versi dan dipilih manual; tidak ada overwrite diam-diam).
- **OQ-13**: SQLite lokal + Firestore cloud (default implementasi).
- **OQ-14**: perangkat/versi Android minimum belum ditetapkan; perangkat acuan Phase 8.
- Traceability Phase 7B: `SYNC-01..03`, `SYNC-04..05`, `SYNC-06..09`, `SYNC-10..11`, `NFR-01/02` ditandai sesuai bukti (lihat `PHASE6B_REQUIREMENT_TRACEABILITY.md`); `SYNC-12` tetap `IMPLEMENTED`; `BACKEND-READY` tetap `PARTIALLY IMPLEMENTED`; `S-26` menjadi `IMPLEMENTED`; ringkasan akhir: IMPLEMENTED 52, PARTIALLY IMPLEMENTED 17, UI ONLY 0, DEVELOPMENT ONLY 2, NOT IMPLEMENTED 0, DEFERRED TO PHASE 7 9, DEFERRED TO PHASE 8 1, total 81.

## 11.
Lingkungan akhir

- Branch: `phase-7b/firestore-sync`; kode HEAD: `fe9e210c8c4e48df468ef5857bc0ec952958080a`; commit dokumentasi dibuat setelahnya (hash di `git log -1`).
- `git status --porcelain`: kosong setelah commit dokumentasi; `git diff --check`: exit 0.
- Tag `phase-*`: `phase-4-complete`, `phase-5b-complete`, `phase-5c-complete`, `phase-6a-complete`.
Tidak ada tag `phase-6b-complete`, `phase-7a-complete`, `phase-7b-complete`.
- Tidak ada push ke remote.
- Metro/Expo dev server: dihentikan (port 8081 bebas).
- Auth/Firestore Emulator: dihentikan (port 9099/8085/4000 bebas; port 8080 tetap dipakai layanan sistem MiniTool ShadowMaker, bukan proses proyek).
- MuMuPlayer: `font_scale=1.0`; `wm density` `Physical density: 320`; Expo Go `am force-stop host.exp.exponent` exit 0; `pidof host.exp.exponent` exit 1; `.scratch/adb-qa/locks/` kosong.
- Semua log verifikasi ada di `.scratch/phase7b/` dan `.scratch/adb-qa/reports/` (gitignored, tidak di-commit).
