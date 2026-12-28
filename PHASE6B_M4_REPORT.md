# PHASE6B_M4_REPORT.md - Phase 6B M4 Functional Integrity & Regression

## 1.
Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 28 Desember 2026
- Branch: `phase-6b/native-feature-integration`
- Approved baseline / tag: `phase-6a-complete` = `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
- Kode HEAD untuk seluruh bukti final M4: `74ab76ddccea0bb948e4c5ae381020a695ef7fb9`
- Final HEAD setelah commit dokumentasi: commit dokumentasi `docs: record Phase 6B M4 functional integrity and regression verification` yang dibuat di atas `74ab76ddccea0bb948e4c5ae381020a695ef7fb9`.
Hash commit dokumentasi tidak dapat ditulis di dalam file yang ikut di-commit oleh commit tersebut; hash final ada di output jawaban akhir dan dapat dibaca dengan `git log -1 --format="%H %s"`.
- Primary QA device: MuMuPlayer `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, XiaoMi M2007J17C, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7 build 472)
- Status: **M4 Functional Integrity & Regression SELESAI, rekomendasi GO.** Phase 6B belum selesai karena M5 Backend Readiness & Phase 7A Handoff belum dimulai.
Tidak ada tag `phase-6b-complete`.

## 2.
Ringkasan eksekutif

- **M4 Functional Integrity & Regression: SELESAI, rekomendasi GO.**
- Host web: `npm test` **69/69 PASS**, boundary **152 file** 0 siklus, SVG guard **102 file** 0 pelanggaran, `npx tsc -b` exit 0, `npm run build` exit 0, Auth Emulator **15/15 PASS**.
- Host mobile: `npx tsc --noEmit` exit 0, unit test **203/203 PASS** (15 file), Expo Doctor **20/20**, `expo install --check` ok, `test:charts` PASS, node smoke harness **14/14 PASS**, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.952 bytes).
- E2E final MuMuPlayer pada `gitHead 74ab76ddccea0bb948e4c5ae381020a695ef7fb9`, `dirty=false`:
  - `auth --part=core`: **22 PASS, 0 FAIL, 0 NV**
  - `auth --part=branding`: **16 PASS, 0 FAIL, 0 NV**
  - `regression`: **13 PASS, 0 FAIL, 0 NV**
  - `smoke`: **10 PASS, 0 FAIL, 3 NV visual** (`POC-07A`, `POC-07B`, `POC-07C`)
  - `m4c-chart --suite=fixture`: **24 PASS, 0 FAIL, 3 NV visual** (`VR-01`, `VR-02`, `VR-09`)
  - `m4-crossmonth` (bukti `REP-06` / `QA-13-CROSSMONTH`): **20 PASS, 0 FAIL, 0 NV**
  - Total E2E final: **105 PASS, 0 FAIL, 6 NOT VERIFIED (visual), 0 runtime error**.
- Seluruh 6 run final memakai commit yang sama (`74ab76d`) dan `dirty=false`.
6 NV visual sudah diinspeksi terpisah dengan vision; report JSON tidak diubah (tetap NOT VERIFIED).
- Edit transaksi lintas bulan (`REP-06` / `QA-13-CROSSMONTH`) **terverifikasi PASS** di perangkat: transaksi Rp50.000 berpindah dari Desember 2026 ke November 2026, laporan Desember turun Rp50.000, laporan November naik Rp50.000, saldo dompet total tetap, lalu tanggal dikembalikan ke Desember 2026.
Run ID `2026-12-28T14-44-15-334Z`.
- `PHASE6B_REQUIREMENT_TRACEABILITY.md`: `QA-13-CROSSMONTH` dari `PARTIALLY IMPLEMENTED` menjadi `IMPLEMENTED` berdasarkan bukti di atas; ringkasan klasifikasi menjadi IMPLEMENTED 51, PARTIALLY IMPLEMENTED 12, UI ONLY 0, DEVELOPMENT ONLY 2, NOT IMPLEMENTED 1, DEFERRED TO PHASE 7 14, DEFERRED TO PHASE 8 1, total 81.
- Tidak ada perubahan production source di `src/core`, `src/application`, atau `mobile/src` (`git diff --name-only b0d63c8..HEAD -- src mobile/src` kosong).
- **M5 belum dimulai**; Phase 6B belum selesai dan aplikasi belum production-ready.
Tidak ada tag `phase-6b-complete`.

## 3.
Lingkup dan metode

M4 menjalankan regresi lengkap setelah perubahan M2/M3, membuktikan tidak ada regresi pada CommitQueue, ownership, dan financial integrity, serta memverifikasi edit transaksi lintas bulan di perangkat.

Metode:
1.
**Host web** dari `D:\ManxTask`, output lengkap di `.scratch/m4-host-web.log`: `npm test`, `npx tsc -b`, `npm run build`, `node scripts/check-boundaries.mjs`, `npm run test:auth:emulator`.
2.
**Host mobile** dari `D:\ManxTask\mobile`, output lengkap di `.scratch/m4-host-mobile.log`: `npx tsc --noEmit`, 15 file unit test (bundling `mobile/tests/*.test.ts` dengan rolldown ke `.scratch/mobile-tests/` lalu `node --test` dari folder `mobile`), `npx expo-doctor`, `npx expo install --check`, `npm run test:charts`, node smoke harness (`scripts/smoke-node.ts`), `npx expo export --platform android`, dan verifikasi SHA-256 aset logo.
3.
**E2E MuMuPlayer** dengan Metro `cd mobile && npx expo start --go --lan --clear` (log `.scratch/m4-metro.log`, port 8081 LISTENING).
Semua flow memakai `--serial=127.0.0.1:16384`, exclusive per-device lock di `.scratch/adb-qa/locks`, evidence run-scoped, dan logcat `--pid`.
`EXPO_URL=exp://10.0.2.2:8081` untuk MuMu, kecuali `smoke.mjs` yang melakukan HTTP fetch dari host sehingga memakai `EXPO_URL=exp://192.168.18.21:8081` (lihat bagian 11).
4.
**Cross-month khusus**: flow baru `mobile/e2e/flows/m4-crossmonth.mjs` yang mengikuti pola `m3-cross-feature.mjs` (lock perangkat, `EXPO_URL`, report JSON dengan `gitHead`/`git`/`summary`/`checks`/screenshots/hierarchy/logcat, segmen runtime).
5.
Unit regression untuk CommitQueue, ownership, dan financial integrity dibaca dari hasil `mobile/tests/integrity.test.ts` (10), `mobile/tests/finance.test.ts` (14), `mobile/tests/m4b.test.ts` (19), `mobile/tests/m4c.test.ts` (24), `mobile/tests/m4c-chart.test.ts` (10), dan `mobile/tests/crossFeature.test.ts` (8), semuanya PASS.

## 4.
Tabel semua suite final

### 4.1 Host web

| Perintah | Hasil | Exit | Log |
| --- | --- | --- | --- |
| `npm test` | tests 69, pass 69, fail 0; `Import graph: 152 file (50 src + 102 mobile/src), 0 siklus`; `SVG security guard: 102 file mobile/src diperiksa, 0 pelanggaran`; `PASS: batas arsitektur aman (152 file, 152 modul diperiksa)` | 0 | `.scratch/m4-host-web.log` |
| `npx tsc -b` | tanpa error | 0 | `.scratch/m4-host-web.log` |
| `npm run build` | `✓ built in 658ms`; `dist/assets/index-Dtmphxof.js` 374.79 kB (gzip 105.23 kB), `index-IlUqqkJj.css` 29.18 kB, `index.esm-DCm4AfMQ.js` 88.68 kB, `index.esm-IPIx4-7L.js` 29.73 kB, `index.esm-QRxiprgp.js` 0.14 kB, `index.html` 0.46 kB | 0 | `.scratch/m4-host-web.log` |
| `node scripts/check-boundaries.mjs` | 152 file (50 `src` + 102 `mobile/src`), 0 siklus | 0 | `.scratch/m4-host-web.log` |
| `npm run test:auth:emulator` | tests 15, pass 15, fail 0; `+  Script exited successfully (code 0)` | 0 | `.scratch/m4-host-web.log` |

### 4.2 Host mobile

| Perintah | Hasil | Exit | Log |
| --- | --- | --- | --- |
| `cd mobile && npx tsc --noEmit` | tanpa error | 0 | `.scratch/m4-host-mobile.log` |
| Unit test mobile 15 file (`bash .scratch/run-mobile-tests.sh`) | **203/203 PASS**: crossFeature 8, devicePreferences 6, finance 14, integrity 10, m4b 19, m4c 24, m4c-chart 10, profile 5, reminders 10, schedule 11, storageState 29, subjects 9, svg-security-guard 4, taskFilter 28, tasks 16 | 0 | `.scratch/m4-host-mobile.log` |
| `cd mobile && npx expo-doctor` | `20/20 checks passed. No issues detected!` | 0 | `.scratch/m4-host-mobile.log` |
| `cd mobile && npx expo install --check` | `Dependencies are up to date` | 0 | `.scratch/m4-host-mobile.log` |
| `cd mobile && npm run test:charts` | `PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount.` | 0 | `.scratch/m4-host-mobile.log` |
| Node smoke harness (`rolldown scripts/smoke-node.ts` lalu `node ../.scratch/smoke-node.mjs`) | `SUMMARY 14/14 PASS, 0 FAIL` | 0 | `.scratch/m4-host-mobile.log` |
| `cd mobile && npx expo export --platform android` | `entry-a457a3a9458712f03beea860fbdc44c3.hbc` **3.190.952 bytes** (CLI menampilkan 3.2MB); `metadata.json` 2KB; `Exported: dist` | 0 | `.scratch/m4-host-mobile.log` |

Catatan Android export: nama `.hbc` sama dengan M2-C/M3 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`).
Ukuran `.hbc` tidak byte-stabil antar export: export pada log M4 = 3.190.952 bytes, export ulang untuk pengecekan determinisme = 3.190.956 bytes dengan nama file sama, dan M3 mencatat 3.190.953 bytes.
Nama bundle tetap; isi Hermes bytecode sedikit bervariasi antar build.

Verifikasi aset logo:
- `logo/ManxTask.png` SHA-256 `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae` (identik baseline).
- `mobile/assets/branding/logo-full.png` SHA-256 `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae` (identik baseline).
- `mobile/assets/branding/logo-mark.png` SHA-256 `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3` (identik baseline).
- Aset hasil export: `mobile/dist/assets/c16d6237e872026816440e3eb8a20480` (logo-full) SHA-256 `589a6acd...`, `mobile/dist/assets/f7cd630330f273c9d740e72049a8f653` (logo-mark) SHA-256 `cc7dcd5a...` (identik).

### 4.3 E2E final MuMuPlayer (semua pada `74ab76ddccea0bb948e4c5ae381020a695ef7fb9`, `dirty=false`)

| Suite | Perintah persis | Run ID | gitHead | dirty | PASS/FAIL/NV | runtimeErrors | error | startedAt | finishedAt | Durasi | Report JSON | Log | Exit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| auth core | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=core --serial=127.0.0.1:16384` | `2026-12-28T15-04-56-462Z` | `74ab76d` | false | **22 / 0 / 0** | 0 | null | `2026-12-28T15:04:54.353Z` | `2026-12-28T15:09:53.010Z` | 4m 58.657s | `.scratch/adb-qa/reports/auth-core-2026-12-28T15-04-56-462Z.json` | `.scratch/m4-auth-core.log` | 0 |
| auth branding | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/auth.mjs --part=branding --serial=127.0.0.1:16384` | `2026-12-28T15-27-40-087Z` | `74ab76d` | false | **16 / 0 / 0** | 0 | null | `2026-12-28T15:27:37.179Z` | `2026-12-28T15:35:06.707Z` | 7m 29.528s | `.scratch/adb-qa/reports/auth-branding-2026-12-28T15-27-40-087Z.json` | `.scratch/m4-auth-branding.log` | 0 |
| regression | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384` | `2026-12-28T15-36-15-058Z` | `74ab76d` | false | **13 / 0 / 0** | 0 | null | `2026-12-28T15:36:12.610Z` | `2026-12-28T15:39:29.132Z` | 3m 16.522s | `.scratch/adb-qa/reports/regression-2026-12-28T15-36-15-058Z.json` | `.scratch/m4-regression.log` | 0 |
| smoke | `EXPO_URL=exp://192.168.18.21:8081 node mobile/e2e/flows/smoke.mjs --serial=127.0.0.1:16384` | `2026-12-28T15-40-54-985Z` | `74ab76d` | false | **10 / 0 / 3** (`POC-07A`, `POC-07B`, `POC-07C` visual NV) | 0 | (tidak ada field `error` di report smoke; tidak ada error) | `2026-12-28T15:40:53.042Z` | `2026-12-28T15:42:48.117Z` | 1m 55.075s | `.scratch/adb-qa/reports/smoke-2026-12-28T15-40-54-985Z.json` | `.scratch/m4-smoke.log` | 0 |
| m4c-chart fixture | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4c-chart.mjs --suite=fixture --serial=127.0.0.1:16384` | `2026-12-28T15-45-25-435Z` | `74ab76d` | false | **24 / 0 / 3** (`VR-01`, `VR-02`, `VR-09` visual NV) | 0 | (tidak ada field `error` di report m4c-chart; tidak ada error) | `2026-12-28T15:45:23.331Z` | `2026-12-28T15:49:29.591Z` | 4m 6.260s | `.scratch/adb-qa/reports/m4c-chart-fixture-2026-12-28T15-45-25-435Z.json` | `.scratch/m4-m4c-fixture.log` | 0 |
| m4 crossmonth | `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4-crossmonth.mjs --serial=127.0.0.1:16384` | `2026-12-28T14-44-15-334Z` | `74ab76d` | false | **20 / 0 / 0** | 0 | null | `2026-12-28T14:44:13.410Z` | `2026-12-28T15:02:39.937Z` | 18m 26.527s | `.scratch/adb-qa/reports/m4-crossmonth-2026-12-28T14-44-15-334Z.json` | `.scratch/m4-crossmonth-final.log` | 0 |

Total: **105 PASS, 0 FAIL, 6 NOT VERIFIED (visual), 0 runtime error**.
Seluruh `diffSha256` = `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` (working tree bersih).

### 4.4 Run antara yang TIDAK dihitung sebagai bukti final

| # | Perintah/suite | Run ID | Hasil | Alasan tidak dihitung / akar masalah |
| --- | --- | --- | --- | --- |
| 1 | `m4-crossmonth` (debug) | `2026-12-28T12-44-57-352Z` | 14 PASS | Gagal di X5 karena flow mencari hari `15 Desember 2026` (nama bulan Indonesia), sedangkan `content-desc` DatePicker Android berbahasa Inggris (`15 December 2026`). Diperbaiki di flow (`MONTH_NAMES_EN`). |
| 2 | `m4-crossmonth` (debug) | `2026-12-28T13-00-54-363Z` | 4 PASS | Expo Go native crash saat deep link `/report`: `am_crash: [14848,0,host.exp.exponent,686341700,java.lang.IllegalArgumentException,Activity client record must not be null to execute transaction item,ActivityTransactionItem.java,90]`; proses restart sebagai PID 16992, flow timeout. Bukan error JS (`runtimeErrors: []`). Tidak terulang. |
| 3 | `m4-crossmonth` (debug) | `2026-12-28T13-10-04-950Z` | 19 PASS | Gagal menunggu teks `14 PASS, 0 FAIL dari 14 pemeriksaan` di `/smoke` karena teks berada di bawah fold. Flow diperbaiki agar scroll sampai hasil ditemukan. |
| 4 | `m4-crossmonth` pada `f29e55b` | `2026-12-28T13-30-53-150Z` | 20 PASS, 0 FAIL, 0 NV, 0 runtime error | Report valid di `f29e55b` (`dirty=false`), tetapi stdout log tidak tertangkap oleh wrapper background non-`bash -c` (file log hanya berisi `stdin is not a tty`, exit 1 dari wrapper). Run dengan log lengkap diulang. |
| 5 | `m4-crossmonth` pada `f29e55b` | `2026-12-28T13-52-21-216Z` | 20 PASS, 0 FAIL, 0 NV, 0 runtime error | Lulus lengkap dengan log, tetapi bukan commit final karena commit `74ab76d` (fix flow smoke) dibuat setelahnya; aturan semua bukti final harus pada commit yang sama. |
| 6 | `auth --part=core` pada `f29e55b` | `2026-12-28T14-13-09-951Z` | 22 PASS | Bukan commit final; diulang pada `74ab76d`. |
| 7 | `auth --part=branding` pada `f29e55b` | `2026-12-28T14-20-05-703Z` | 16 PASS | Bukan commit final; diulang pada `74ab76d`. |
| 8 | `regression` pada `f29e55b` | `2026-12-28T14-28-34-853Z` | 13 PASS | Bukan commit final; diulang pada `74ab76d`. |
| 9 | `smoke` (`10.0.2.2`) | tidak ada report | gagal `SMOKE_FLOW_ERROR: TypeError: fetch failed` | `smoke.mjs` melakukan HTTP fetch `/status` dan `/` dari host; `10.0.2.2` hanya dapat dijangkau dari dalam emulator. Diulang dengan `EXPO_URL=exp://192.168.18.21:8081`. |
| 10 | `smoke` (`192.168.18.21`) pada `f29e55b` | `2026-12-28T14-35-57-329Z` | 9 PASS, 1 FAIL, 3 NV | `POC-05` gagal `Teks hilang: Gelap` karena opsi tema `Gelap` berada di bawah fold setelah kartu M2 ditambahkan di Pengaturan. Perbaikan flow `smoke.mjs` di commit `74ab76d` (memakai `collectScroll` seluruh layar; 5 teks wajib tetap sama). |
| 11 | `smoke` (debug setelah fix, working tree dirty) | `2026-12-28T14-41-53-467Z` | 10 PASS, 0 FAIL, 3 NV | Run debug pada working tree dirty sebelum commit `74ab76d`; bukan bukti final. |
| 12 | `auth --part=branding` pada `74ab76d` | `2026-12-28T15-10-15-136Z` | 10 PASS, flow error `spawnSync adb ETIMEDOUT` | Timeout input swipe ADB pada `scrollToTop` (`auth.mjs:663`, setelah `AUTH-16-130-TAB`). Retry swipe 2/3 dan 3/3 juga timeout. Lingkungan MuMu/ADB, bukan bug aplikasi. |
| 13 | `auth --part=branding` pada `74ab76d` | `2026-12-28T15-20-08-548Z` | 8 PASS, flow error `spawnSync adb ETIMEDOUT` | Timeout yang sama pada swipe ADB. Guest MuMu di-restart via `MuMuManager.exe control --vmindex 0 shutdown` lalu `launch` (font_scale 1.0, density 320, DispatchFrozen false), lalu run final `15-27-40-087Z` lulus 16/16. |

## 5.
Hasil verifikasi edit transaksi lintas bulan (`REP-06` / `QA-13-CROSSMONTH`)

### 5.1 Bukti final

- Flow: `mobile/e2e/flows/m4-crossmonth.mjs`
- Perintah persis: `EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4-crossmonth.mjs --serial=127.0.0.1:16384`
- Run ID: `2026-12-28T14-44-15-334Z`
- Report: `.scratch/adb-qa/reports/m4-crossmonth-2026-12-28T14-44-15-334Z.json`
- Log: `.scratch/m4-crossmonth-final.log`
- `gitHead`: `74ab76ddccea0bb948e4c5ae381020a695ef7fb9`, `dirty=false`
- `startedAt`: `2026-12-28T14:44:13.410Z`; `finishedAt`: `2026-12-28T15:02:39.937Z`; durasi 18 menit 26,5 detik
- `SUMMARY`: **20 PASS, 0 FAIL, 0 NOT VERIFIED**; `runtimeErrors: []`; `error: null`
- `RT-01-RUNTIME`: PASS, 0 error pada 5 segmen proses + PID `28582` sejak `12-28 21:44:17.000`
- Periode: bulan berjalan `2026-12` (Desember 2026), bulan sebelumnya `2026-11` (November 2026)
- Evidence: `.scratch/adb-qa/runs/emulator/2026-12-28T14-44-15-334Z/` (16 screenshot, 78 hierarchy XML, 6 log: `m4-crossmonth-logcat.txt` dan `m4-runtime-setelah-{X1,X3,X4,X5,SMOKE}.txt`)
- Screenshot: `m4-x1-riwayat-bulan-n.png`, `m4-x1-detail-transaksi-bulan-n.png`, `m4-x2-uang-sebelum-edit.png`, `m4-x2-laporan-bulan-n-sebelum-edit.png`, `m4-x2-laporan-bulan-n-sebelum-edit-breakdown.png`, `m4-x2-laporan-bulan-n-1-sebelum-edit.png`, `m4-x3-form-tanggal-bulan-n-1.png`, `m4-x3-detail-transaksi-bulan-n-1.png`, `m4-x4-uang-setelah-pindah.png`, `m4-x4-laporan-bulan-n-setelah-pindah.png`, `m4-x4-laporan-bulan-n-1-setelah-pindah.png`, `m4-x4-riwayat-bulan-n-1.png`, `m4-x5-detail-transaksi-bulan-n.png`, `m4-x5-laporan-bulan-n-setelah-restore.png`, `m4-x5-laporan-bulan-n-1-setelah-restore.png`, `m4-smoke-core.png`

### 5.2 Skenario vs check

- `M4-X1` / `M4-X1b`: buat transaksi pengeluaran Rp50.000, kategori `Makan`, dompet `Cash`, catatan `Uji lintas bulan M4`, tanggal default hari ini (28 Desember 2026).
Tampil di riwayat bulan N dan detail transaksi.
- `M4-X2` / `M4-X2b` / `M4-X2c`: catat saldo dompet (total Rp800.000, Cash Rp75.000, Cashless Rp725.000) dan laporan bulan N sebelum edit (pengeluaran -Rp200.000, pemasukan +Rp500.000, net +Rp300.000, 5 transaksi, Makan Rp150.000 / 75%, Transport Rp50.000 / 25%, anggaran 40%); laporan bulan N-1 masih kosong.
- `M4-X3a` / `M4-X3` / `M4-X3b`: buka Detail -> `Edit transaksi`; form menampilkan `Tanggal: Senin, 28 Des 2026`; buka date picker Android, tekan `Previous month`, pilih `15 November 2026`, tekan `OK`; form menampilkan `Tanggal: Minggu, 15 Nov 2026`; simpan; detail menampilkan `15 Nov 2026 •`, nominal tetap `-Rp50.000`, kategori `Makan`, dompet `Cash`.
- `M4-X4` / `M4-X4b` / `M4-X4c` / `M4-X4d` / `M4-X4e`:
  - Laporan bulan N: -Rp150.000 (turun Rp50.000), +Rp350.000, 4 transaksi, Makan Rp100.000 (66,67%), Transport Rp50.000 (33,33%), anggaran 30%, sisa Rp350.000.
- Laporan bulan N-1: -Rp50.000 (naik Rp50.000), net -Rp50.000, 1 transaksi, Makan Rp50.000 (100%), belum ada anggaran.
- Saldo dompet tidak berubah: total Rp800.000, Cash Rp75.000, Cashless Rp725.000.
- Riwayat bulan N tidak lagi memuat transaksi; riwayat bulan N-1 memuat transaksi bertanggal `15 Nov 2026 •`.
- `M4-X5` / `M4-X5b` / `M4-X5c` / `M4-X5d` / `M4-X5e`: buka edit lagi, tekan `Next month`, pilih `15 December 2026`, `OK`; form menampilkan `Tanggal: Selasa, 15 Des 2026`; simpan; detail menampilkan `15 Des 2026 •`; saldo tetap Rp800.000 (Cash Rp75.000 / Cashless Rp725.000); laporan Desember kembali -Rp200.000, 5 transaksi, Makan Rp150.000 (75%), Transport Rp50.000 (25%), anggaran 40%; laporan November kembali kosong.
- `M4-SMOKE`: layar `/smoke` menampilkan `14 PASS, 0 FAIL dari 14 pemeriksaan`, `Hermes: true (99)`, `Timezone: Asia/Jakarta`.

### 5.3 Tabel 20 check final

| No | Check ID | Nama | Status | Hasil aktual | Expected |
| --- | --- | --- | --- | --- | --- |
| 1 | M4-X1 | Transaksi pengeluaran Rp50.000 bulan N (Desember 2026) tampil di riwayat | PASS | Semua 5 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Semua transaksi \| Desember 2026 \| Uji lintas bulan M4 \| -Rp50.000 \| 28 Des 2026 • \|\| TIDAK ADA: Belum ada transaksi pada Desember 2026 |
| 2 | M4-X1b | Detail transaksi baru menampilkan nominal Rp50.000, kategori Makan, dompet Cash, tanggal bulan N | PASS | Semua 6 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Uji lintas bulan M4 \| -Rp50.000 \| Pengeluaran \| Makan \| Cash \| 28 Des 2026 • \|\| TIDAK ADA: 15 Nov 2026 • |
| 3 | M4-X2 | Saldo dompet sebelum edit: total Rp800.000, Cash Rp75.000, Cashless Rp725.000, anggaran 40% | PASS | Semua 9 kondisi ada; 0 kondisi terlarang tidak ada | ADA: Total saldo saat ini \| Rp800.000 \| Cash Rp75.000 \| Cashless Rp725.000 \| +Rp500.000 \| -Rp200.000 \| Anggaran Desember 2026 \| 40% \| Sisa anggaran Rp300.000 dengan 40% terpakai. \|\| TIDAK ADA: - |
| 4 | M4-X2b | Laporan bulan N sebelum edit: pengeluaran Rp200.000, 5 transaksi, Makan Rp150.000 (75%), Transport Rp50.000 (25%), anggaran 40% | PASS | Semua 14 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Laporan Desember 2026 \| +Rp500.000 \| -Rp200.000 \| +Rp300.000 \| 5 transaksi periode ini. \| Anggaran Desember 2026 \| 40% \| Rp200.000 \| Sisa anggaran \| Rp300.000 \| Makan: Rp150.000, 75% dari total pengeluaran \| Transport: Rp50.000, 25% dari total pengeluaran \| Pemasukan Rp500.000 \| Pengeluaran Rp200.000 \|\| TIDAK ADA: 4 transaksi periode ini. |
| 5 | M4-X2c | Laporan bulan N-1 (November 2026) sebelum edit kosong | PASS | Semua 7 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Laporan November 2026 \| +Rp0 \| -Rp0 \| Belum ada transaksi pemasukan atau pengeluaran pada November 2026. \| Belum ada anggaran untuk November 2026. \| Belum ada aktivitas pada November 2026 \| Belum ada pengeluaran \|\| TIDAK ADA: Makan: Rp50.000 |
| 6 | M4-X3a | Form edit sebelum edit tanggal menampilkan Tanggal Senin, 28 Des 2026, nominal 50000, kategori Makan, dompet Cash | PASS | Semua 5 kondisi ada; 0 kondisi terlarang tidak ada | ADA: Tanggal: Senin, 28 Des 2026 \| 50000 \| Kategori: Makan \| Cash • Rp75.000 \| Uji lintas bulan M4 \|\| TIDAK ADA: - |
| 7 | M4-X3 | Edit tanggal ke Minggu, 15 Nov 2026 tanpa mengubah nominal Rp50.000 dan kategori Makan | PASS | Semua 5 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Tanggal: Minggu, 15 Nov 2026 \| 50000 \| Kategori: Makan \| Cash • Rp75.000 \| Uji lintas bulan M4 \|\| TIDAK ADA: Tanggal: Senin, 28 Des 2026 |
| 8 | M4-X3b | Detail transaksi setelah edit menampilkan tanggal 15 Nov 2026 dan nominal tetap Rp50.000 | PASS | Semua 5 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Uji lintas bulan M4 \| -Rp50.000 \| Makan \| Cash \| 15 Nov 2026 • \|\| TIDAK ADA: 28 Des 2026 • |
| 9 | M4-X4c | Saldo dompet tidak berubah setelah pindah tanggal: total Rp800.000, Cash Rp75.000, Cashless Rp725.000 | PASS | Semua 9 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Total saldo saat ini \| Rp800.000 \| Cash Rp75.000 \| Cashless Rp725.000 \| +Rp500.000 \| -Rp150.000 \| Anggaran Desember 2026 \| 30% \| Sisa anggaran Rp350.000 dengan 30% terpakai. \|\| TIDAK ADA: -Rp200.000 |
| 10 | M4-X4 | Laporan bulan N berkurang Rp50.000: pengeluaran Rp150.000, 4 transaksi, Makan Rp100.000 (66,67%), Transport Rp50.000 (33,33%), anggaran 30% | PASS | Semua 12 kondisi ada; 2 kondisi terlarang tidak ada | ADA: Laporan Desember 2026 \| +Rp500.000 \| -Rp150.000 \| +Rp350.000 \| 4 transaksi periode ini. \| Anggaran Desember 2026 \| 30% \| Rp150.000 \| Sisa anggaran \| Rp350.000 \| Makan: Rp100.000, 66,67% dari total pengeluaran \| Transport: Rp50.000, 33,33% dari total pengeluaran \|\| TIDAK ADA: 5 transaksi periode ini. \| Makan: Rp150.000 |
| 11 | M4-X4b | Laporan bulan N-1 bertambah Rp50.000: pengeluaran Rp50.000, 1 transaksi, Makan Rp50.000 (100%) | PASS | Semua 9 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Laporan November 2026 \| +Rp0 \| -Rp50.000 \| -Rp50.000 \| 1 transaksi periode ini. \| Belum ada anggaran untuk November 2026. \| Makan: Rp50.000, 100% dari total pengeluaran \| Pemasukan Rp0 \| Pengeluaran Rp50.000 \|\| TIDAK ADA: Belum ada transaksi pemasukan atau pengeluaran pada November 2026. |
| 12 | M4-X4d | Riwayat bulan N tidak lagi memuat transaksi lintas bulan setelah tanggal dipindah | PASS | Semua 4 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Semua transaksi \| Desember 2026 \| Fixture dev: makan \| Fixture dev: belanja \|\| TIDAK ADA: Uji lintas bulan M4 |
| 13 | M4-X4e | Riwayat bulan N-1 memuat transaksi lintas bulan bertanggal 15 Nov 2026 | PASS | Semua 5 kondisi ada; 0 kondisi terlarang tidak ada | ADA: November 2026 \| Uji lintas bulan M4 \| -Rp50.000 \| 15 Nov 2026 • \| Makan \|\| TIDAK ADA: - |
| 14 | M4-X5 | Form edit menampilkan tanggal Selasa, 15 Des 2026 setelah dikembalikan ke bulan N | PASS | Semua 5 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Tanggal: Selasa, 15 Des 2026 \| 50000 \| Kategori: Makan \| Cash • Rp75.000 \| Uji lintas bulan M4 \|\| TIDAK ADA: Tanggal: Minggu, 15 Nov 2026 |
| 15 | M4-X5b | Detail transaksi menampilkan tanggal 15 Des 2026 setelah dikembalikan ke bulan N | PASS | Semua 5 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Uji lintas bulan M4 \| -Rp50.000 \| Makan \| Cash \| 15 Des 2026 • \|\| TIDAK ADA: 15 Nov 2026 • |
| 16 | M4-X5c | Saldo dompet tetap sama setelah tanggal dikembalikan: total Rp800.000, Cash Rp75.000, Cashless Rp725.000, anggaran 40% | PASS | Semua 7 kondisi ada; 0 kondisi terlarang tidak ada | ADA: Total saldo saat ini \| Rp800.000 \| Cash Rp75.000 \| Cashless Rp725.000 \| -Rp200.000 \| 40% \| Sisa anggaran Rp300.000 dengan 40% terpakai. \|\| TIDAK ADA: - |
| 17 | M4-X5d | Laporan bulan N kembali ke kondisi sebelum pindah: pengeluaran Rp200.000, 5 transaksi, Makan Rp150.000 (75%), anggaran 40% | PASS | Semua 7 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Laporan Desember 2026 \| -Rp200.000 \| +Rp300.000 \| 5 transaksi periode ini. \| Makan: Rp150.000, 75% dari total pengeluaran \| Transport: Rp50.000, 25% dari total pengeluaran \| 40% \|\| TIDAK ADA: 4 transaksi periode ini. |
| 18 | M4-X5e | Laporan bulan N-1 kembali kosong setelah tanggal dikembalikan ke bulan N | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada | ADA: Laporan November 2026 \| Belum ada transaksi pemasukan atau pengeluaran pada November 2026. \|\| TIDAK ADA: Makan: Rp50.000 |
| 19 | M4-SMOKE | Native smoke harness 14/14 PASS, Hermes true (99), Timezone Asia/Jakarta | PASS | Semua 6 kondisi ada; 0 kondisi terlarang tidak ada | ADA: Smoke test core (dev) \| Ringkasan \| 14 PASS, 0 FAIL dari 14 pemeriksaan \| Runtime \| Hermes: true (99) \| Timezone: Asia/Jakarta \|\| TIDAK ADA: - |
| 20 | RT-01-RUNTIME | Runtime error logcat kosong | PASS | 0 error pada 5 segmen proses + PID 28582 sejak 12-28 21:44:17.000 | 0 baris FATAL EXCEPTION / ReactNativeJS Error |

### 5.4 Status requirement setelah bukti

- `REP-06`: tetap `IMPLEMENTED`; kolom Existing test coverage ditambah bukti E2E `m4-crossmonth` Run ID `2026-12-28T14-44-15-334Z`; missing functionality `Manual device sub-case edit lintas bulan` dihapus karena sudah diverifikasi.
- `QA-13-CROSSMONTH`: berubah dari `PARTIALLY IMPLEMENTED` menjadi `IMPLEMENTED` karena sub-kasus manual edit transaksi lintas bulan sekarang terverifikasi otomatis di MuMuPlayer oleh `m4-crossmonth` (`M4-X1` sampai `M4-X5e`, 20 PASS).
- Ringkasan traceability diperbarui: IMPLEMENTED 50 -> **51**, PARTIALLY IMPLEMENTED 13 -> **12**, UI ONLY 0, DEVELOPMENT ONLY 2, NOT IMPLEMENTED 1, DEFERRED TO PHASE 7 14, DEFERRED TO PHASE 8 1, total **81**.

### 5.5 Inspeksi terpisah atas 6 item NOT VERIFIED (visual)

Hasil inspeksi vision terpisah; report JSON tidak diubah dan status `NOT VERIFIED` tetap ada di JSON.

Smoke (`smoke-2026-12-28T15-40-54-985Z`):
- `POC-07A` (`probe-top.png`): PASS visual.
Kotak 200 x 100 dp berisi dua batang vertikal: batang hijau lebih tinggi (80 dp) di kiri dan batang biru lebih pendek (40 dp) di kanan, keduanya berada di dalam kartu, tidak terpotong, tidak tumpang tindih.
Catatan kosmetik: caption menyebut “latar abu”, sedangkan tema aktif saat run adalah dark sehingga kartu tampak navy gelap (bukan cacat layout).
- `POC-07B` (`probe-top.png`): PASS visual.
Cincin biru stroke tebal dengan tengah kosong, utuh, tidak terpotong dan tidak tumpang tindih.
Caption di bawahnya terpotong tepi bawah layar karena posisi scroll (bukan masalah komponen).
- `POC-07C` (`probe-snap-1.png`): PASS visual.
Donut tiga segmen 50/30/20 (biru 50%, hijau 30%, kuning 20%) dengan teks `Total` dan `Rp100.000` di tengah, tidak terpotong, tidak tumpang tindih.

M4C fixture (`m4c-chart-fixture-2026-12-28T15-45-25-435Z`):
- `VR-01` (`report-nov-chart.png`): PASS visual untuk struktur grafik: grouped vertical bar per minggu, sumbu Y Rp0-Rp500 rb dengan gridline, legend `Pemasukan Rp500.000` dan `Pengeluaran Rp100.000`, bar hijau minggu 1-7 (Rp500.000) serta bar biru minggu 8-14/15-21/22-28.
Namun daftar `Angka pasti per minggu:` terpotong di bawah viewport pada screenshot ini; daftar nominal mingguan terlihat pada screenshot berikutnya (`report-nov-donut.png` bagian atas: `1–7 Nov: Pemasukan Rp500.000 • Pengeluaran Rp0`, `8–14 Nov: ... Rp50.000`, `15–21 Nov: ... Rp30.000`, `22–28 Nov: ... Rp20.000`, `29–30 Nov: ... Rp0`).
Tidak ada overflow horizontal atau teks tumpang tindih.
- `VR-02` (`report-nov-donut.png`): **TIDAK dapat disimpulkan penuh dari screenshot ini**; hanya bagian atas donut (kuning, biru, segmen hijau kecil) yang terlihat di tepi bawah layar, sedangkan teks tengah dan legenda berada di bawah fold.
Legenda dan total terverifikasi pada `report-nov-total.png` (Makanan Rp50.000 50%, Transportasi Rp30.000 30%, Pendidikan Rp20.000 20%, `Total pengeluaran Rp100.000`, `Diagnostik dev: donut 220 dp, 3 segmen.`), dan assertion otomatis `QA-01`..`QA-10` lulus.
Bukti piksel untuk seluruh ring donut 220 dp tidak tersedia pada screenshot ini.
- `VR-09` (`report-nov-total.png`): PASS visual untuk pencapaian bagian bawah laporan: legenda tiga kategori, `Total pengeluaran Rp100.000`, catatan persentase, dan `Diagnostik dev: donut 220 dp, 3 segmen.`; tidak ada teks terpotong/overflow.
Bagian atas donut tertutup banner development karena posisi scroll (perilaku flow yang sudah ada).

Catatan: screenshot NV diambil oleh `captureReportScreens` tepat setelah node grafik ditemukan saat scroll, sehingga posisi scroll tidak selalu menampilkan seluruh kartu.
Ini bukan kegagalan aplikasi dan tidak diubah menjadi PASS di JSON.

## 6.
Daftar file dibuat/diubah dan commit hash

Commit M4 dalam tugas ini:

| Commit | Pesan | File |
| --- | --- | --- |
| `f29e55bb9a573fb4812f87b9bace17eee3efa41e` | `test(mobile): add M4 cross-month transaction E2E flow` | baru: `mobile/e2e/flows/m4-crossmonth.mjs`; diubah: `mobile/e2e/README.md` |
| `74ab76ddccea0bb948e4c5ae381020a695ef7fb9` | `test(e2e): collect full settings screen for smoke POC-05` | diubah: `mobile/e2e/flows/smoke.mjs` (`collectScroll` untuk POC-05, 9 insertions / 2 deletions) |

Commit dokumentasi:
- `docs: record Phase 6B M4 functional integrity and regression verification`
- File: `PHASE6B_M4_REPORT.md` (baru), `PHASE6B_CHECKPOINT.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`.
- Hash commit dokumentasi ada di output jawaban akhir; tidak ada push ke remote dan tidak ada tag `phase-6b-complete`.

Tidak ada perubahan pada `src/core`, `src/application`, atau `mobile/src` (`git diff --name-only b0d63c8..HEAD -- src mobile/src` kosong).
Tidak ada dependency baru.

## 7.
Kondisi akhir repo dan lingkungan

Diverifikasi nyata pada 28 Desember 2026 setelah seluruh run dan sebelum/sesudah commit dokumentasi:

- `git status --porcelain`: kosong (working tree bersih).
- `git diff --check`: exit 0.
- Tag `phase-6b*`: tidak ada (tidak membuat `phase-6b-complete`).
- Tidak ada push ke remote.
- `adb devices`: `127.0.0.1:16384 device` dan `emulator-5554 device` (dua transport untuk perangkat XiaoMi M2007J17C, Android 12/API 32).
- `adb -s 127.0.0.1:16384 shell settings get system font_scale` -> `1.0`.
- `adb -s 127.0.0.1:16384 shell wm density` -> `Physical density: 320` (tanpa override).
- `adb -s 127.0.0.1:16384 shell am force-stop host.exp.exponent` -> exit 0; `pidof host.exp.exponent` -> kosong (exit 1).
- `.scratch/adb-qa/locks/` kosong; tidak ada proses automation/flow tersisa.
- Metro/Expo dev server dihentikan setelah run final (port 8081 tidak listening).
- Host verification dijalankan pada HEAD `74ab76d` dengan working tree bersih; E2E final memakai `dirty=false`.

## 8.
Batasan yang tetap ada

- Penyimpanan native masih **memory adapter** (`mobile/src/platform/memoryStorageRepository.ts`): data dan pending queue hilang saat aplikasi ditutup.
SQLite persistence tetap Phase 7A.
- `SyncTransport` belum diperluas (push-only, tanpa pull/ack/prune); `SyncOperation` belum punya `baseVersion`/`deviceId`; sync worker dan `/sync` (`S-26`) tetap Phase 7B.
- `S-25` (reminder management dan notifikasi Android) tetap Phase 7C.
- `OQ-07` dan `OQ-12` belum diputuskan.
- Phase 7A (SQLite Persistence & Firebase Authentication), Phase 7B (Firestore Synchronization & Security Rules), Phase 7C (Android Notifications), dan Phase 8 (Android QA & APK Release) belum dimulai.
- **M5 Backend Readiness & Phase 7A Handoff belum dimulai**; Phase 6B belum selesai dan aplikasi belum production-ready.
- M4 dijalankan pada mode development in-memory; verifikasi cross-month memakai fixture keuangan development (Desember 2026 -> November 2026) dan satu arah pengembalian ke Desember 2026.
- 6 item visual tetap `NOT VERIFIED` di report JSON (sudah diinspeksi terpisah di bagian 5.5); `VR-02` tidak dapat disimpulkan penuh dari screenshot-nya.
- MuMuPlayer sesekali menyebabkan `spawnSync adb ETIMEDOUT` pada input swipe; pemulihan dengan restart guest `MuMuManager.exe control --vmindex 0 shutdown` lalu `launch`.
Ini kondisi lingkungan QA, bukan aplikasi.
- Ukuran `.hbc` Android export dapat berbeda beberapa byte antar export dengan nama file yang sama.

## 9.
Estimasi waktu aktual vs rencana

| Tahap | Rencana | Aktual |
| --- | --- | --- |
| Preflight | 5 menit | sekitar 9 menit |
| Host web + auth emulator | 5-15 menit | sekitar 10 menit |
| Host mobile + Android export + logo hash | 7-15 menit | sekitar 10 menit |
| Penulisan + debug flow cross-month (3 run debug + run final) | 20-40 menit | sekitar 75 menit (final run 18m 27s) |
| E2E auth core + branding + regression + smoke + m4c fixture | 24-43 menit | sekitar 45 menit (termasuk 2 retry auth branding, 1 retry smoke, restart guest MuMu) |
| Dokumentasi + commit | 20-30 menit | sekitar 30 menit |
| **Total** | **2-3 jam normal; 4-8 jam realistis** | **sekitar 3 jam 45 menit (19:25-23:10 WIB) termasuk seluruh debug/retry** |

## 10.
Keputusan/penyimpangan tanpa arahan eksplisit

- Menambahkan check `M4-SMOKE` (layar `/smoke`) di dalam flow `m4-crossmonth.mjs` selain skenario minimal X1-X5, agar native smoke harness punya screenshot/hierarchy/report JSON resmi.
- Mengubah `mobile/e2e/flows/smoke.mjs` `POC-05` (commit `74ab76d`) agar mengumpulkan seluruh layar Pengaturan dengan `collectScroll` (maks 8 scroll), karena setelah kartu M2 ditambahkan opsi `Gelap` berada di bawah fold.
Lima teks wajib yang diperiksa tetap sama (`Profil dan pengaturan`, `Akun pengembangan`, `Tema`, `Terang`, `Gelap`); tidak ada assertion yang dihapus atau dilemahkan.
- Menjalankan `smoke.mjs` dengan `EXPO_URL=exp://192.168.18.21:8081` karena flow melakukan HTTP fetch `/status` dan `/` dari host; `10.0.2.2` hanya valid dari dalam emulator.
Flow lain memakai `EXPO_URL=exp://10.0.2.2:8081`.
- Men-tap node date picker Android (hari, `Previous month`/`Next month`, `OK`) langsung dengan koordinat bounds, bukan `tapSelector`, karena logika swipe-avoidance `tapSelector` dapat mengganggu state `DatePicker`; nama bulan pada `content-desc` hari memakai bahasa Inggris (`December 2026`, `November 2026`).
- Daftar transaksi `/transactions` dapat mempertahankan periode dari kunjungan sebelumnya, sehingga flow memeriksa label bulan dan mengetuk `Bulan sebelumnya`/`Bulan berikutnya` bila perlu (`ensureTransactionsMonth`/`openTransactionsForMonth`).
- Menjalankan ulang host verification dan Android export untuk mencatat output nyata; ukuran `.hbc` dilaporkan apa adanya (3.190.952 bytes pada run log, 3.190.956 bytes pada export ulang, M3 3.190.953 bytes; nama file sama).
- Restart guest MuMuPlayer via `MuMuManager.exe control --vmindex 0 shutdown` lalu `launch` setelah dua kegagalan `spawnSync adb ETIMEDOUT` pada auth branding; setelah restart device kembali `DispatchFrozen: false`, `font_scale 1.0`, `wm density Physical density: 320`.
- Inspeksi visual 6 NV dilakukan dengan vision terpisah; report JSON tidak diubah dan status NV tidak diubah menjadi PASS.
`VR-02` dilaporkan tidak dapat disimpulkan penuh dari screenshot-nya.
