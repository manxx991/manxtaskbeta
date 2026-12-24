# PHASE5B_REPORT.md

Proyek: `D:\ManxTask`
Tanggal: 23-24 Desember 2026
Tahap: Phase 5B - Core Extraction & Application Ports
Baseline Phase 4: `9c6d0f0dadbcbba6155b8cfa7a3a09d9962b5b10` (tag `phase-4-complete`), dokumen Phase 5A: `46fb8c7`
Branch: `phase-5/architecture-preparation`

## 1. Ringkasan implementasi

Phase 5B mengimplementasikan Langkah 1-7 dari `PHASE5_IMPLEMENTATION_PLAN.md`:

1. Domain murni dipindahkan ke `src/core/`.
2. `planCommit` dipisahkan dari penulisan (`applyCommit` menjadi pembungkus).
3. Konfigurasi auth dipisahkan dari `import.meta.env` menjadi `AuthRuntimeConfig` + `resolveAuthConfig` di core; `src/infrastructure/web/auth/index.ts` menjadi composition root web.
4. Workflow aplikasi diekstrak ke command builder murni di `src/core/commands/`, dan seluruh layar memakai command tersebut.
5. `StorageRepository` asinkron + adapter `localStorage` web + `CommitQueue` serial dengan generation sesi, retry berbasis intent, dan guard data rusak; store React memakai antrean tersebut (termasuk `saving`, `authConfigError`, `authSetup`/`repository` yang dapat diinjeksi).
6. Token tema universal: `typography` dan `elevation` masuk `src/core/theme/tokens.ts`, CSS `@theme` mencerminkan nilai tersebut, dan `tests/tokens.test.ts` mencegah drift.
7. Preview auth memakai port `KeyValueStore`, bukan `localStorage` langsung.

Hasil verifikasi terakhir (source final):
- `npm test`: 69 tes, 69 lulus, 0 gagal, exit 0.
- `npm run test:auth:emulator`: 15 tes, 15 lulus, exit 0.
- `npx tsc -b`: exit 0.
- `npm run build`: exit 0, 71 modules, built in 270ms.
- `npm audit`: 0 vulnerabilities.
- `node scripts/check-boundaries.mjs`: PASS, 49 file TS/TSX, 0 siklus.
- Browser: 240 sapuan rute/viewport/tema tanpa overflow/error, axe-core 0 violation, alur fungsional kritis lulus.

## 2. Struktur folder aktual

```text
D:\ManxTask
├─ src/
│  ├─ core/                              # 23 file, murni: tanpa React/DOM/Firebase/storage
│  │  ├─ types.ts
│  │  ├─ errors.ts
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
│  │  ├─ auth/
│  │  │  ├─ types.ts
│  │  │  ├─ config.ts
│  │  │  └─ memory.ts
│  │  ├─ commands/
│  │  │  ├─ taskCommands.ts
│  │  │  ├─ subjectCommands.ts
│  │  │  ├─ scheduleCommands.ts
│  │  │  ├─ transactionCommands.ts
│  │  │  ├─ walletCommands.ts
│  │  │  ├─ budgetCommands.ts
│  │  │  └─ profileCommands.ts
│  │  └─ theme/tokens.ts
│  ├─ application/                       # 2 file, murni: port + antrean commit
│  │  ├─ ports.ts
│  │  └─ commitQueue.ts
│  ├─ infrastructure/web/                # adapter platform web
│  │  ├─ storageRepository.ts             # loadState/saveState/migrasi/backup + webStorageRepository
│  │  ├─ keyValueStore.ts                 # webKeyValueStore
│  │  ├─ router.ts                        # hash router (web)
│  │  └─ auth/
│  │     ├─ index.ts                      # composition root env Vite -> resolveAuthConfig -> adapter
│  │     ├─ firebase.ts                   # Firebase Auth SDK modular (web)
│  │     └─ preview.ts                    # mode demo lokal, sesi di KeyValueStore
│  ├─ store/store.tsx                     # React Context, memakai CommitQueue + port
│  ├─ theme/useTheme.tsx                  # web-only (matchMedia + classList)
│  ├─ components/                          # 5 file (BottomNav, Icon, StorageNotice, SyncBanner, ui)
│  ├─ screens/                             # 8 file (AuthScreen, HomeScreen, MoneyScreens, ProfileScreens, ScheduleScreens, TaskDetailScreen, TaskFormScreen, TasksScreen)
│  ├─ App.tsx
│  ├─ main.tsx
│  ├─ index.css
│  └─ vite-env.d.ts
├─ scripts/check-boundaries.mjs
├─ tests/
│  ├─ core.test.ts                        # 9 tes
│  ├─ phase4.test.ts                      # 28 tes
│  ├─ phase5b.test.ts                     # 30 tes
│  ├─ tokens.test.ts                      # 2 tes
│  └─ auth.emulator.test.ts               # 15 tes
├─ .env.example, .firebaserc, firebase.json, .gitignore
├─ package.json, package-lock.json, tsconfig.json, vite.config.ts, index.html
└─ README.md, QA_REPORT.md, PHASE5_CHECKPOINT.md, PHASE5B_REPORT.md, ARCHITECTURE*.md, PHASE5_IMPLEMENTATION_PLAN.md, PRD, design docs
```

Total `src`: 50 file (49 TS/TSX + `index.css`), 6.876 baris (6.626 baris TS/TSX + 250 baris CSS).

## 3. Dependency diagram aktual

```text
src/main.tsx (react-dom/client)
  └─ src/App.tsx
       ├─ src/store/store.tsx (React Context)
       │    ├─ src/application/commitQueue.ts  ──► src/core/commit.ts (planCommit) + src/core/types.ts
       │    ├─ src/core/access.ts, demo.ts, id.ts, auth/config.ts (tipe AuthSetup)
       │    ├─ src/infrastructure/web/storageRepository.ts ──► src/application/ports.ts (StorageRepository)
       │    │      └─ localStorage: manxtask.v2 / manxtask.v1 / manxtask.v1.backup / manxtask.v2.backup
       │    ├─ src/infrastructure/web/auth/index.ts
       │    │    ├─ src/core/auth/config.ts (resolveAuthConfig, createConfigErrorAuth)
       │    │    ├─ src/infrastructure/web/auth/firebase.ts ──► firebase/app + firebase/auth (dynamic import, web persistence)
       │    │    └─ src/infrastructure/web/auth/preview.ts ──► src/application/ports.ts (KeyValueStore)
       │    │          └─ src/infrastructure/web/keyValueStore.ts ──► localStorage (manxtask.preview-session)
       │    └─ src/core/{types,errors,money,finance,study,migrate,demo,commit,access,upsert,format,id,auth/types}.ts
       ├─ src/infrastructure/web/router.ts ──► window.location.hash / hashchange (web only)
       ├─ src/theme/useTheme.tsx ──► window.matchMedia + document.documentElement (web only)
       ├─ src/components/ui.tsx ──► src/store/store.tsx (Snackbar)
       ├─ src/components/{BottomNav,Icon,StorageNotice,SyncBanner}.tsx
       ├─ src/screens/*.tsx ──► useStore() + src/core/* + src/core/commands/*
       └─ src/core/theme/tokens.ts ──► dicerminkan ke src/index.css (dijaga tests/tokens.test.ts)

Aturan (ditegakkan scripts/check-boundaries.mjs):
  src/core        -> hanya src/core, tanpa paket eksternal, tanpa API browser/import.meta.env
  src/application -> hanya src/core dan src/application, tanpa paket eksternal, tanpa API browser
  src/infrastructure/web -> boleh pakai browser/localStorage, mengimplementasikan port application
  src/screens, components, store -> lapisan UI/adapter React web
```

Hasil pemeriksaan: 49 file TS/TSX, **0 siklus**, hanya dua lokasi `import.meta.env` (keduanya lapisan web: `src/infrastructure/web/auth/index.ts` dan `src/screens/AuthScreen.tsx`).

## 4. Daftar file yang berubah (sejak commit dokumen Phase 5A `46fb8c7`)

Diubah/dipindah:
- Dipindah ke `src/core/`: `types.ts`, `money.ts`, `finance.ts`, `study.ts`, `migrate.ts`, `demo.ts`, `commit.ts`, `access.ts`, `upsert.ts`, `format.ts`, `id.ts`, `theme/tokens.ts`, `auth/types.ts`, `auth/memory.ts` (dari `src/lib/` dan `src/theme/`).
- Dipindah ke `src/infrastructure/web/`: `storage.ts` -> `storageRepository.ts`, `router.ts`, `auth/index.ts`, `auth/firebase.ts`, `auth/preview.ts`.
- Baru: `src/core/errors.ts`, `src/core/auth/config.ts`, `src/core/commands/*.ts` (7 file), `src/application/ports.ts`, `src/application/commitQueue.ts`, `src/infrastructure/web/keyValueStore.ts`, `scripts/check-boundaries.mjs`, `tests/phase5b.test.ts`, `tests/tokens.test.ts`.
- Diubah: `src/store/store.tsx`, `src/components/StorageNotice.tsx`, `src/components/SyncBanner.tsx`, `src/App.tsx`, `src/screens/{AuthScreen,HomeScreen,MoneyScreens,ProfileScreens,ScheduleScreens,TaskDetailScreen,TaskFormScreen,TasksScreen}.tsx`, `src/theme/useTheme.tsx`, `src/index.css`, `tests/{auth.emulator,core,phase4}.test.ts`, `package.json`, `.gitignore`, `PHASE5_CHECKPOINT.md`.

## 5. Commit history

```text
6583e63 refactor: allow injecting auth and storage dependencies into store
9c8e707 refactor: consolidate shared design tokens
0d7b9f1 refactor: introduce asynchronous storage repository
03ec829 refactor: extract application command builders
58c0a92 refactor: inject authentication runtime dependencies
d946da5 refactor: separate pure commit planning
e0e1864 refactor: extract platform-independent domain core
46fb8c7 docs: add phase 5A architecture audit and implementation plan
9c6d0f0 (tag: phase-4-complete, main) chore: establish verified phase 4 baseline
```

Tag akhir: `phase-5b-complete` (dibuat setelah dokumen final di-commit).

## 6. Portability matrix terbaru (49 file TS/TSX + 1 CSS)

| Klasifikasi | Jumlah | File |
| --- | --- | --- |
| REUSABLE | 25 | 23 file `src/core/**` + `src/application/ports.ts` + `src/application/commitQueue.ts` |
| ADAPTABLE | 4 | `src/store/store.tsx`, `src/infrastructure/web/auth/index.ts`, `src/infrastructure/web/auth/firebase.ts`, `src/components/Icon.tsx` |
| WEB_ONLY | 6 | `src/infrastructure/web/storageRepository.ts`, `keyValueStore.ts`, `router.ts`, `auth/preview.ts`, `src/theme/useTheme.tsx`, `src/vite-env.d.ts` |
| REWRITE_REQUIRED | 14 | `src/App.tsx`, `src/main.tsx`, `src/components/{BottomNav,StorageNotice,SyncBanner,ui}.tsx`, 8 file `src/screens/*` |
| WEB_ONLY (CSS) | 1 | `src/index.css` |

Catatan:
- Seluruh 23 file `src/core/**` tidak memiliki import paket eksternal dan tidak memakai API browser.
- `src/application/**` hanya mengimpor `src/core/**`.
- `src/store/store.tsx` sudah dapat menerima `authSetup` dan `repository` lewat props (`StoreProvider`), sehingga dapat diuji dengan adapter palsu di React Native atau test renderer nanti.
- Firebase web (`browserLocalPersistence`, `location.hostname`, `import.meta.env`) tetap berada di `src/infrastructure/web/auth/`; adapter native perlu implementasi persistence sendiri (Phase 5C).

## 7. Hasil architecture boundary verification

Perintah:

```text
node scripts/check-boundaries.mjs
```

Output final:

```text
info: Import graph: 49 file, 0 siklus
info: import.meta.env di src/infrastructure/web/auth/index.ts
info: import.meta.env di src/screens/AuthScreen.tsx
PASS: batas arsitektur aman (49 file, 49 modul diperiksa).
exit: 0
```

Pemeriksaan yang dijalankan skrip:
- `src/core` tidak mengimpor paket apa pun (termasuk React, React DOM, React Native, Firebase), tidak mengimpor di luar `src/core`, tidak memakai `window`/`document`/`localStorage`/`sessionStorage`/`navigator`/`import.meta.env`.
- `src/application` hanya mengimpor `src/core` atau `src/application`, tanpa API browser.
- Tidak ada circular dependency di `src` (DFS).
- 18 aturan bisnis inti hanya didefinisikan satu kali dan berada di `src/core`.
- `src/infrastructure/web/storageRepository.ts` mengimplementasikan `webStorageRepository: StorageRepository`; `auth/preview.ts` memakai `KeyValueStore`.

Bukti script benar-benar mendeteksi pelanggaran (probe sementara, lalu dihapus):
- File `src/core/__boundary_probe.ts` berisi `import React from 'react'` -> FAIL: `core mengimpor paket terlarang package:react`, exit 1.
- Dua file saling mengimpor di `src/core/commands/` -> FAIL: `Circular dependency: ...`, exit 1.
- Setelah dihapus: PASS, exit 0.

## 8. Hasil concurrency testing

Seluruh 13 skenario wajib ada di `tests/phase5b.test.ts` dan lulus. Adapter storage yang dapat dikendalikan (`createControlledStorage`) memakai deferred promise sehingga urutan dapat direproduksi deterministik.

| # | Skenario | Nama tes | Hasil |
| --- | --- | --- | --- |
| 1 | Dua commit berlangsung hampir bersamaan | `concurrency 1-2` | PASS: hanya satu penulisan berjalan; penulisan kedua direncanakan dari state yang memuat hasil pertama |
| 2 | Dua transaksi ID berbeda tidak saling menimpa | `concurrency 1-2` | PASS: `transactions` = `['tx-1','tx-2']`, 2 operasi pending |
| 3 | Dua transfer bersamaan melebihi saldo gabungan | `concurrency 3` | PASS: transfer kedua ditolak `Saldo Cash tidak cukup (Rp40.000)` sebelum save; saldo 40.000/60.000; hanya 1 operasi |
| 4 | Double click tombol simpan | `concurrency 4` | PASS: tetap 1 entitas dan 1 operasi; rencana kedua identik sehingga tidak ada save kedua |
| 5 | Retry setelah persistence gagal | `concurrency 5` | PASS: simpan tepat satu kali, error bersih |
| 6 | Retry setelah perubahan lain berhasil | `concurrency 6` | PASS: direncanakan ulang di atas state terbaru; kedua entitas ada, 2 operasi |
| 7 | Logout ketika persistence berlangsung | `concurrency 7` | PASS: commit yang sedang berjalan selesai; commit yang antre ditolak `Sesi akun berubah. Perubahan ini tidak disimpan.`; commit baru `Tidak ada akun aktif. Masuk dulu sebelum menyimpan.` |
| 8 | Pergantian akun ketika commit berlangsung | `concurrency 8-9` | PASS: data A tersimpan di raw, proyeksi B tidak melihatnya; commit B hanya mengubah data B |
| 9 | Operasi A tidak dipublikasikan ke tampilan B | `concurrency 8-9` | PASS: `scopeState(raw, B)` tanpa `draft-a`; `syncQueue` B hanya milik B |
| 10 | Persistence lambat | `concurrency 10` | PASS: `queue.isBusy()` true, state committed belum berubah sampai save resolve |
| 11 | Persistence gagal (`false` maupun reject) | `concurrency 11` | PASS: hasil `ok:false`, error `STORAGE_ERROR`, state/antrean tidak berubah, promise tetap resolve (tidak melempar) |
| 12 | Queue tetap konsisten setelah reload | `concurrency 12` | PASS: `localStorage`/`loadState` memuat ulang entitas dan operasi pending yang sama |
| 13 | Data dan pending operations tidak partial commit | `concurrency 13` | PASS: kegagalan -> keduanya tidak ada; sukses -> kandidat berisi entitas dan operasi pending sekaligus |

Tes tambahan pada blok yang sama: data rusak menahan penulisan (`BLOCKED_ERROR`), retry ditolak setelah sesi berubah, dan commit yang antre sebelum pergantian sesi ditolak.

Jaminan `CommitQueue`:
- Serialisasi satu penulisan pada satu waktu (`chain`).
- Setiap permintaan menangkap `uid` dan `generation`; bila sesi berubah sebelum giliran tiba, permintaan ditolak tanpa menulis.
- Kandidat selalu dihitung dari `this.raw` terbaru di dalam giliran, bukan snapshot saat request dibuat.
- Retry menyimpan command intent (fungsi mutasi), lalu `planCommit` dijalankan ulang terhadap state terbaru (termasuk validasi saldo transfer).
- `save` yang mengembalikan `false` atau reject diperlakukan sama: gagal, state committed tetap.
- `lastError` dan `pendingRetry` dipelihara untuk tombol "Coba lagi".

Batas yang tetap berlaku: `localStorage` tidak menyediakan transaction isolation antar-tab. Aplikasi ini tidak mengklaim dukungan multi-tab; `CommitQueue` menjamin urutan serial di dalam satu instance aplikasi.

## 9. Hasil unit dan integration test

### 9.1 Unit test final

```text
> manxtask@0.1.0 test
> rolldown tests/core.test.ts ... && rolldown tests/phase4.test.ts ... && rolldown tests/phase5b.test.ts ... && rolldown tests/tokens.test.ts ... && node --test tests/.core.test.mjs tests/.phase4.test.mjs tests/.phase5b.test.mjs tests/.tokens.test.mjs && node scripts/check-boundaries.mjs

ℹ tests 69
ℹ suites 0
ℹ pass 69
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 623.9014
info: Import graph: 49 file, 0 siklus
info: import.meta.env di src/infrastructure/web/auth/index.ts
info: import.meta.env di src/screens/AuthScreen.tsx
PASS: batas arsitektur aman (49 file, 49 modul diperiksa).
```

Exit code: 0.

Komposisi: `core.test.ts` 9, `phase4.test.ts` 28, `phase5b.test.ts` 30, `tokens.test.ts` 2.

Cakupan baru `tests/phase5b.test.ts` (30 tes):
- 6 tes planCommit (kandidat + operasi pending tanpa menulis, tanpa perubahan tanpa kandidat, menolak akun lain, memetakan DomainRuleError, menolak tanpa akun, `applyCommit` mempertahankan kandidat).
- 4 tes `resolveAuthConfig`/`createConfigErrorAuth` murni.
- 8 tes command builder (task, subject, schedule, transaction, category, wallet, budget, profile).
- 12 tes concurrency/queue (tabel bagian 8).

Catatan: 2 tes `upsertById` dan simpan ulang transfer bersifat baseline Phase 4 dan berada di `tests/phase4.test.ts` (nomor 23-24 pada `QA_REPORT.md` 6.1), bukan di `tests/phase5b.test.ts`.

### 9.2 TypeScript, build, audit

```text
npx tsc -b
tsc exit: 0

npm run build
✓ 71 modules transformed.
dist/index.html                      0.46 kB │ gzip:   0.29 kB
dist/assets/index-BR4xEYod.css      38.26 kB │ gzip:   8.08 kB
dist/assets/index.esm-QRxiprgp.js    0.14 kB │ gzip:   0.13 kB
dist/assets/index.esm-IPIx4-7L.js   29.73 kB │ gzip:   9.82 kB
dist/assets/index.esm-DCm4AfMQ.js   88.68 kB │ gzip:  26.07 kB
dist/assets/index-DpN00lZb.js      368.73 kB │ gzip: 103.61 kB
✓ built in 270ms
build exit: 0

npm audit
found 0 vulnerabilities
audit exit: 0

npm run lint
npm error Missing script: "lint"
lint exit: 1  -> NOT CONFIGURED
```

### 9.3 Auth Emulator final (`npm run test:auth:emulator`)

```text
✔ createAuthAdapter memilih mode firebase/preview secara eksplisit di pengembangan (3.2065ms)
✔ konfigurasi Firebase parsial atau dipaksa firebase tanpa config menghasilkan configuration error (1.091ms)
✔ build produksi menolak emulator, project demo, dan fallback tanpa verifikasi (0.4828ms)
✔ host non-localhost tidak dapat menyambung ke Auth Emulator (71.8727ms)
✔ init tanpa sesi mengembalikan null dan listener terpasang (3.2475ms)
✔ registrasi akun baru berhasil dan mengisi displayName (822.8486ms)
✔ registrasi email duplikat ditolak dengan pesan yang jelas (13.0173ms)
✔ logout menghapus sesi di adapter (0.796ms)
✔ login dengan password benar berhasil (178.1574ms)
✔ login dengan password salah ditolak (7.267ms)
✔ login dengan email tidak terdaftar ditolak dengan pesan yang sama (5.3844ms)
✔ validasi email dan password dari SDK dipetakan ke pesan bahasa Indonesia (15.2672ms)
✔ pemulihan kata sandi menerima email terdaftar (163.7694ms)
✔ pergantian akun: daftar akun B lalu masuk bergantian A dan B (29.4901ms)
✔ kegagalan koneksi autentikasi ditolak dengan pesan jaringan, bukan sukses palsu (4.1244ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1524.8495
+  Script exited successfully (code 0)
```

Exit code: 0.

## 10. Hasil browser dan accessibility QA

### 10.1 Sapuan rute, viewport, tema (final)

30 rute x 4 viewport (320, 390, 430, 1280) x 2 tema = **240 pemeriksaan** pada source final:
- 0 horizontal overflow (selisih maksimum `docScrollWidth - innerWidth` = 0; pada 1280px scrollbar vertikal 15px membuat lebar dokumen 1265px, bukan overflow).
- 0 elemen di luar viewport selain skip link `left:-9999px`.
- 0 error konsol / unhandled rejection.
- 240/240 kelas `.dark` sesuai tema.
- Minimum panjang teks layar 116 karakter (semua layar ter-render).

Artefak: `C:\Users\jixxn\AppData\Local\hermes\qa_sweep_final.json`.

### 10.2 Uji fungsional browser kritis (source final)

Uji ulang di browser pada source final. Sebagian perilaku yang diuji di bawah ini adalah perbaikan Phase 4 yang dipertahankan; atribusi per item ada di bagian 10.5.

- Isolasi akun A/B (pratinjau): akun `QA-B` melihat tugas kosong, saldo Rp0, tanpa banner pending; kembali ke `QA-A` menampilkan 14 operasi pending dan 2 tugas.
- Gagal simpan + retry: `QuotaExceededError` -> error bar "Belum tersimpan..." + "Coba lagi", snackbar `''`, state dan localStorage tidak berubah; setelah storage pulih, "Coba lagi" menyimpan perubahan (`Latihan percabangan` menjadi selesai).
- Transfer + snackbar: "Transfer Rp100.000 dari Cash ke Cashless tersimpan di perangkat ini"; saldo Cash Rp110.000, Cashless Rp1.200.000; operasi `transfer:create`.
- Saldo awal + snackbar: "Saldo awal dompet tersimpan di perangkat ini"; setup `{openingCash: 260000, openingCashless: 600000, isDemo: true, demoBatchId: 'demo-v1'}`; operasi `walletSetup:update`.
- Migrasi legacy v1 lewat UI: backup `manxtask.v1.backup` sama persis, Beranda Rp125.000, Cash Rp95.000, Cashless Rp30.000, pengeluaran Rp25.000.
- Data rusak: `manxtask.v2` tetap `{rusak` setelah halaman dimuat, panel "Data lama belum bisa dipakai", layar masuk tampil, "Mulai dari data kosong" menyimpan cadangan `manxtask.v2.backup = {rusak` lalu membuka akun "Akun Lama".
- Stable draft ID: gagal simpan -> 0 transfer, "Coba lagi" -> 1 transfer, klik simpan lagi -> tetap 1 transfer, navigasi ke `#/money` + snackbar.
- Skip link: Tab pertama "Lewati ke konten utama"; Enter mempertahankan hash `#/tasks`, fokus ke `#main`, Tab berikutnya ke "Profil dan pengaturan".
- Focus/keyboard: sheet filter focus trap dan Escape kembali ke "Filter"; dialog hapus tugas Tab trap (`Batal -> Hapus -> Batal`) dan Escape kembali ke tombol `aria-label="Hapus tugas"`.

Artefak: `C:\Users\jixxn\AppData\Local\hermes\qa_phase5b_browser.json`, `qa_phase5b_integrity.json`.

### 10.3 Accessibility audit (axe-core 4.14.1)

axe-core dimuat dari server statis lokal scratch (tidak ditambahkan ke dependensi proyek). Tag yang dipakai: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`.

| Cakupan | Jumlah | Hasil |
| --- | --- | --- |
| 30 rute x 2 tema (390px) | 60 | 0 violation; 4 node `color-contrast` incomplete (teks hero di atas gradien, sudah diverifikasi manual dengan checker kontras kustom: lulus) |
| Best-practice 30 rute (terang) | 30 | 0 violation |
| Sheet filter, sheet tambah cepat, dialog hapus tugas | 3 | 0 violation |
| Layar auth pratinjau + Auth Emulator masuk/daftar/lupa sandi | 4 | 0 violation |
| Layar guard build produksi | 6 | 0 violation |

Checker kontras WCAG AA kustom:
- 30 rute x 2 tema: 0 gagal (sebelum perbaikan Phase 4: 1 rute `light:taskDetail` gagal).
- 4 overlay x 2 tema: 0 gagal.
- Layar auth, bar error, panel data rusak: 0 gagal.
- Kontrol tanpa nama aksesibel: 0 dari 74 keadaan layar yang diperiksa.

### 10.4 Guard autentikasi produksi (final)

Dua build produksi kode final diuji ulang:
- `VITE_AUTH_EMULATOR=1` + config demo -> configuration error "Firebase Auth Emulator tidak dapat dipakai pada build produksi...", tanpa input email/password maupun input pratinjau.
- `VITE_AUTH_MODE=preview` + `VITE_AUTH_EMULATOR=1` -> mode demo eksplisit berlabel; input pratinjau ada, input email/password tidak ada.

Unit test auth (`tests/auth.emulator.test.ts`) juga mencakup 6 variasi mode/konfigurasi pada `resolveAuthConfig` dan `createAuthAdapter`.

### 10.5 Atribusi perbaikan: Phase 4 vs Phase 5B

Kesimpulan: sepuluh item yang diperiksa di bawah ini adalah perbaikan Phase 4 yang dipertahankan (INHERITED FIX), bukan temuan baru Phase 5B. Semuanya sudah ada pada baseline Phase 4 `9c6d0f0` (tag `phase-4-complete`) dan tercatat di `QA_REPORT.md` bagian 4 dan 6.6. Tidak ada REGRESSION FIX maupun NEW FIX untuk item-item ini.

Bukti Git:
- `git diff --stat 9c6d0f0 46fb8c7`: hanya 4 dokumen Phase 5A (`ARCHITECTURE.md`, `ARCHITECTURE_AUDIT.md`, `PHASE5_CHECKPOINT.md`, `PHASE5_IMPLEMENTATION_PLAN.md`); source tidak berubah.
- `git diff --stat 46fb8c7 6583e63`: 55 file, seluruh 7 commit source `e0e1864`..`6583e63` bertipe `refactor:` (tidak ada commit `fix:`).
- Perbandingan isi (mengabaikan komentar, baris kosong, dan baris import) antara `9c6d0f0` dan HEAD:
  - Logika identik: `src/lib/finance.ts` -> `src/core/finance.ts`, `src/lib/migrate.ts` -> `src/core/migrate.ts`, `src/lib/demo.ts` -> `src/core/demo.ts`, `src/lib/study.ts` -> `src/core/study.ts`, `src/lib/upsert.ts` -> `src/core/upsert.ts`, `src/components/ui.tsx` (tidak berubah), `src/App.tsx` (hanya path import router), `src/lib/auth/firebase.ts` -> `src/infrastructure/web/auth/firebase.ts` (hanya tipe konfigurasi menjadi alias `FirebaseRuntimeConfig`).
  - `src/lib/commit.ts` -> `src/core/commit.ts`: isi `guardOwnership` dan `diffOperations` tidak berubah; commit `d946da5` hanya menambahkan `PlanDeps`/`planCommit` dan pemetaan `DomainRuleError`.
  - `src/store/store.tsx`: ditulis ulang pada `0d7b9f1`/`6583e63` untuk `StorageRepository` asinkron dan `CommitQueue`; penahanan penulisan saat data rusak tetap ada (`blocked: load.corrupt` di `src/store/store.tsx:115`, guard `this.blocked` di `src/application/commitQueue.ts:128`) dan diuji ulang oleh `queue: data rusak menahan penulisan...` serta alur browser data rusak.
  - `src/infrastructure/web/auth/preview.ts`: sesi dipindah dari `localStorage` langsung ke `KeyValueStore` (async) pada `0d7b9f1`; perilaku sesi pratinjau diuji oleh `tests/phase4.test.ts` test 26.

| # | Item | Klasifikasi | Lokasi baseline Phase 4 | Bukti Phase 4 | Perubahan Phase 5B | Bukti terkini |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `walletBalances` ownerUid filtering | INHERITED FIX | `src/lib/finance.ts` (`walletBalances`) | `QA_REPORT.md` 4 no. 2, 6.6 | Dipindah ke `src/core/finance.ts` (`e0e1864`); logika identik | `tests/phase4.test.ts`: `saldo, anggaran, dan laporan hanya memakai data milik akun aktif`, `isolasi akun A/B: ...`; browser 10.2 |
| 2 | WalletSetup ownership guard | INHERITED FIX | `src/lib/commit.ts` (`guardOwnership`) | `QA_REPORT.md` 4 no. 3, 6.6 | `d946da5`: tipe deps menjadi `PlanDeps`; isi `guardOwnership` tidak berubah | `tests/phase4.test.ts`: `commit menolak perubahan ini, berubah, hapus, atau rujukan data akun lain` |
| 3 | WalletSetup pending operations | INHERITED FIX | `src/lib/commit.ts` (`diffOperations`) | `QA_REPORT.md` 4 no. 4 | `d946da5`: tipe parameter `diffOperations`; logika identik | `tests/phase4.test.ts`: `mutasi transfer, saldo awal, anggaran, kategori, pelajaran, jadwal, dan tugas tercatat satu operasi masing-masing`, `muat data contoh tercatat sebagai operasi pending termasuk saldo awal` |
| 4 | Migrasi transfer v1 | INHERITED FIX | `src/lib/migrate.ts` | `QA_REPORT.md` 4 no. 5-6 | Dipindah ke `src/core/migrate.ts` (`e0e1864`); logika identik | `tests/phase4.test.ts`: `data v1 dimigrasi, tetap punya backup, idempoten, dan mempertahankan transfer`, `JSON rusak dan data tidak lengkap tidak ditimpa diam-diam`; browser migrasi v1 (10.2) |
| 5 | Metadata demo | INHERITED FIX | `src/lib/demo.ts` (`withWalletSetup`, `seedDemo`) | `QA_REPORT.md` 4 no. 7-8, 6.6 | Dipindah ke `src/core/demo.ts` (`e0e1864`); logika identik | `tests/phase4.test.ts`: `saldo awal yang disimpan pada akun contoh tetap membawa identitas batch contoh`, `data contoh: akun kosong berhasil, akun berisi ditolak, muat ulang tidak menduplikasi`, `muat data contoh tercatat sebagai operasi pending termasuk saldo awal` |
| 6 | Focus management | INHERITED FIX | `src/components/ui.tsx` (`useEscapeAndFocus`) | `QA_REPORT.md` 4 no. 10, 6.4.2 | Tidak berubah (`git diff` logika identik) | Browser 10.2: focus trap dan Escape sheet filter, dialog hapus tugas; bukti khusus browser (tidak ada unit test) |
| 7 | Skip link | INHERITED FIX | `src/App.tsx` | `QA_REPORT.md` 4 no. 17, 6.4.2 | Hanya import router berubah (`src/lib/router` -> `src/infrastructure/web/router`) | Browser 10.2: Tab pertama `Lewati ke konten utama`; Enter mempertahankan `#/tasks` dan fokus ke `#main` |
| 8 | Stable draft ID dan retry | INHERITED FIX | `src/lib/upsert.ts` (`upsertById`) dan formulir layar | `QA_REPORT.md` 4 no. 18, 6.4.3 | `upsert.ts` dipindah ke `src/core/upsert.ts` (identik); `03ec829` memindahkan pemakaian ke `src/core/commands/*` dengan parameter `draftId` tetap | `tests/phase4.test.ts`: `upsertById memperbarui baris ber-ID tetap tanpa menggandakan saat disimpan berulang`, `simpan ulang transfer dengan draft ID yang sama setelah retry tidak membuat duplikat`; `tests/phase5b.test.ts`: `taskCommands: buat, ubah, selesai/buka, hapus, dan ID draf tetap`; browser stable draft ID (10.2) |
| 9 | Firebase signup lifecycle | INHERITED FIX | `src/lib/auth/firebase.ts` (`profileWrite`, penundaan emit) | `QA_REPORT.md` 4 no. 16, 6.3.1 | Dipindah ke `src/infrastructure/web/auth/firebase.ts` (`58c0a92`); logika identik, konfigurasi memakai `FirebaseRuntimeConfig` | `tests/auth.emulator.test.ts`: `registrasi akun baru berhasil dan mengisi displayName` (15/15 lulus 24 Desember 2026) |
| 10 | Archived categories dan subjects | INHERITED FIX | `src/lib/finance.ts` (`activeCategories`), `src/lib/study.ts` (`activeSubjects`), `src/screens/MoneyScreens.tsx` | `QA_REPORT.md` 4 no. 13-14, 6.1 test 25 | File core identik; `03ec829` menambahkan `transactionCommands`/`subjectCommands` dengan perilaku arsip yang sama | `tests/phase4.test.ts`: `kategori dan pelajaran yang diarsipkan tidak muncul sebagai pilihan baru, tetapi tetap terbaca di riwayat`; `tests/phase5b.test.ts`: `transactionCommands: kategori dipakai diarsipkan, tidak dipakai dihapus, arsip dipulihkan`, `subjectCommands: buat, ubah, arsip/pulihkan, hapus` |

Ringkasan atribusi untuk 10 item: **10 INHERITED FIX, 0 REGRESSION FIX, 0 NEW FIX**. Tidak ada perbaikan Phase 4 yang diklaim sebagai temuan baru Phase 5B, dan tidak ada regresi yang belum ditangani pada item-item ini. Kemampuan baru Phase 5B (`planCommit`, `AuthRuntimeConfig`, command builder, `StorageRepository` asinkron + `CommitQueue`, token tema universal, preview auth `KeyValueStore`) adalah refactoring/ekstraksi, bukan perbaikan bug lama di atas.

## 11. Technical debt yang terselesaikan

| ID | Item | Status setelah 5B |
| --- | --- | --- |
| TD-01 | Storage sinkron terikat localStorage | SELESAI: `StorageRepository` async (web adapter), `CommitQueue`, store async dengan indikator "Menyimpan perubahan…" |
| TD-02 | Store membuat `createAuthAdapter()` langsung; `import.meta.env` di store | SELESAI: `AuthRuntimeConfig`/`resolveAuthConfig` di core; `StoreProvider` menerima `authSetup` |
| TD-03 | `localStorage` langsung di `storage.ts`/`preview.ts` | SELESAI untuk shared core (0 akses); web adapter tetap di `src/infrastructure/web/` dan preview memakai `KeyValueStore` |
| TD-05 | Validasi dan mutasi tersebar di layar | SELESAI: 7 file command builder; layar memanggil command |
| TD-06 | `crypto.randomUUID` langsung di 5 layar/adapter | SELESAI: hanya `src/core/id.ts` yang memanggil `crypto.randomUUID` (dengan fallback) |
| TD-08 (sebagian) | Logika toggle task duplikat di 3 layar | SELESAI: `toggleTaskDone` |
| TD-09 | Nilai warna/tipografi diduplikasi TS vs CSS | SELESAI: `typography` + `elevation` di tokens.ts; `tests/tokens.test.ts` mencegah drift (terbukti gagal saat `--c-primary` diubah) |
| TD-17 | `replaceRaw` mengabaikan hasil save | SELESAI: store memakai `CommitQueue` dan `repository.save` |
| TD-19 (sebagian) | UI primitif terikat store | DIKURANGI: `StoreProvider` kini menerima `repository` dan `authSetup`; Snackbar masih memakai `useStore` |

## 12. Technical debt yang masih terbuka

| ID | Item | Prioritas | Catatan |
| --- | --- | --- | --- |
| TD-04 | Persistensi Firebase di React Native (`browserLocalPersistence`, `location`) | P1 | Perlu adapter native (AsyncStorage/React Native Firebase) di Phase 5C |
| TD-07 | File layar besar (`MoneyScreens.tsx` 971 baris, `ProfileScreens.tsx` 523, `ScheduleScreens.tsx` 392) | P2 | Command sudah dipisah, tetapi komponen UI masih digabung |
| TD-08 (sisa) | Duplikasi `Row` (3 file), `capitalize` (3 file), `initials` | P2 | Perbaiki saat split layar |
| TD-10 | `useTheme.tsx` bergantung DOM/matchMedia | P2 | Web-only; native memakai `useColorScheme` |
| TD-11 | `AuthScreen.tsx:7` masih membaca `import.meta.env` | P2 | Layar web; pindahkan ke config saat adapter native |
| TD-12 | `Intl` belum diuji di Hermes | P2 | Verifikasi saat Expo tersedia |
| TD-13 | Pengingat/notifikasi belum dijadwalkan (REM-01..REM-08) | P2 | expo-notifications di Phase 5C/5D |
| TD-14 | Tidak ada lint/CI | P2 | `npm run lint` NOT CONFIGURED; CI belum ada |
| TD-15 | Pesan reset password untuk email tidak terdaftar di emulator | P3 | Memberi "Email atau kata sandi salah." |
| TD-16 | `ReminderScreen.ask` tanpa try/catch | P3 | Potensi unhandled rejection |
| TD-18 | Hapus transaksi/tugas menavigasi walau commit gagal | P3 | Error bar tetap tampil |
| TD-19 (sisa) | `components/ui.tsx` (Snackbar) dan `StorageNotice` import store | P2 | Fokus di komponen UI |
| TD-20 | `UI` web belum dipecah per layar di folder `src/ui/web` | P3 | Struktur target ada di ARCHITECTURE.md |
| TD-21 | `AuthScreen` eslint-like warning? tidak ada lint | P3 | - |

## 13. Known limitations (termasuk daftar NOT TESTED Phase 4)

1. Hanya prototipe web React/Vite + `localStorage`; belum ada aplikasi Android/Expo, APK, atau uji perangkat fisik.
2. Firebase Authentication produksi: **NOT TESTED** (tidak memakai proyek/kredensial produksi).
3. Google Sign-In: **NOT TESTED / belum diimplementasikan** (tombol disabled, berlabel).
4. Firestore Security Rules: **NOT TESTED** (backend belum ada).
5. Sinkronisasi Firestore: **NOT TESTED / belum diimplementasikan**; antrean pending hanya lokal.
6. Notifikasi Android (REM-01..REM-08): **NOT TESTED / belum ada fitur**.
7. TalkBack: **NOT TESTED**.
8. Perangkat Android fisik: **NOT TESTED**.
9. Lint: **NOT CONFIGURED**.
10. `localStorage` bukan batas keamanan terhadap akses langsung ke penyimpanan browser.
11. Audit aksesibilitas otomatis (axe-core + checker kontras) bukan bukti kepatuhan WCAG 2.2 AA menyeluruh.
12. Firebase Auth Emulator membutuhkan Java 11+; JRE 21 dan firebase-tools 16.0.1 disiapkan di scratch Hermes.

## 14. Rollback strategy

- Baseline Phase 4 tetap di tag `phase-4-complete` (commit `9c6d0f0`), branch `main` tidak diubah.
- Setiap langkah Phase 5B adalah commit terpisah di `phase-5/architecture-preparation`; rollback satu langkah = `git revert <commit>`.
- Rollback penuh ke Phase 4 = `git checkout phase-4-complete` atau `git reset --hard phase-4-complete` (belum ada remote, aman).
- Tidak ada perubahan skema data: `manxtask.v2` tetap versi 2, kunci `manxtask.v2`, `manxtask.v1`, `manxtask.v1.backup`, `manxtask.v2.backup`, `manxtask.preview-session` tidak berubah. Data pengguna yang sudah ada tetap dapat dibaca oleh baseline maupun kode 5B.
- Tidak ada perubahan visual yang disengaja; 240 sapuan browser + axe dilakukan setelah perubahan final.

## 15. Rekomendasi tahap berikutnya

Phase 5C: Native Adapter Implementation (setelah persetujuan):
1. Buat proyek Expo/React Native di folder terpisah (opsi B shared core) yang mengimpor `src/core` dan `src/application`.
2. Implementasikan `StorageRepository` native (expo-sqlite satu dokumen JSON dulu, atau AsyncStorage) yang mengimplementasikan port yang sama.
3. Implementasikan `AuthAdapter` native (Firebase JS SDK + AsyncStorage persistence, atau React Native Firebase setelah spike) dengan `resolveAuthConfig` yang sama.
4. Bangun UI RN memakai `typography`, spacing, radius, `themeColors` dari `src/core/theme/tokens.ts`, dan `useColorScheme` untuk tema.
5. Verifikasi: unit test core tetap sama, integration test emulator, build APK uji coba, uji perangkat fisik.
6. Selesaikan technical debt P2/P3 yang masih terbuka (TD-07, TD-08, TD-10, TD-12, TD-14, TD-15, TD-16, TD-18).

## 16. Delivery Gate

| Kriteria Phase 5B | Status | Bukti |
| --- | --- | --- |
| Shared core independen terhadap platform | PASS | `node scripts/check-boundaries.mjs`: 49 file TS/TSX, 0 siklus, `src/core` tanpa paket eksternal/API browser |
| Application workflows dapat digunakan kembali | PASS | 7 file command builder murni + 8 tes command; layar memakai command |
| Infrastructure contracts tersedia | PASS | `src/application/ports.ts` (`StorageRepository`, `KeyValueStore`, `SyncTransport`, `Clock`, `IdGenerator`) |
| Async persistence terverifikasi | PASS | `webStorageRepository` + `CommitQueue`; tes unit dan browser (gagal simpan, retry, data rusak, reload) |
| Concurrency tests lulus | PASS | 13 skenario di `tests/phase5b.test.ts` (bagian 8) |
| Ownership dan financial invariants tetap terjaga | PASS | 69/69 unit test (9 core + 28 phase4 + 30 phase5b + 2 tokens), termasuk 37 tes baseline Phase 4 |
| Production auth guard bekerja | PASS | 15 tes auth + 6 build guard (Phase 4) + 2 build final (emulator ditolak, preview eksplisit berlabel) |
| Tidak ada regresi UI yang belum ditangani | PASS | 240 sapuan rute 0 overflow/0 error; axe 0 violation; alur fungsional kritis lulus |
| Seluruh regression test lulus | PASS | `npm test` 69/69; `npm run test:auth:emulator` 15/15; `tsc` 0; build exit 0; audit 0 |
| Dokumentasi sesuai source aktual | PASS | `ARCHITECTURE_AUDIT.md`, `ARCHITECTURE.md`, `PHASE5_IMPLEMENTATION_PLAN.md`, `PHASE5_CHECKPOINT.md`, `README.md`, `QA_REPORT.md`, `PRD` 6.14, `design.md` 17.1, dan laporan ini |
| Git history dan rollback tersedia | PASS | Baseline `9c6d0f0` (tag `phase-4-complete`), 7 commit terfokus, tag `phase-5b-complete` |
| Working tree bersih | PASS | `git status --short` kosong setelah commit dokumen |

**Keputusan: GO untuk Phase 5C: Native Adapter Implementation** (setelah architectural review). Kriteria NOT TESTED (Firebase produksi, Google Sign-In, Firestore Rules/sync, notifikasi Android, TalkBack, perangkat fisik, lint) tetap berstatus NOT TESTED dan tidak diklaim selesai.
