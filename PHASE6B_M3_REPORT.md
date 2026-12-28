# PHASE6B_M3_REPORT.md - Phase 6B M3 Cross-Feature Integration

## 1.
Metadata

- Proyek: `D:\ManxTask`
- Tanggal: 28 Desember 2026
- Branch: `phase-6b/native-feature-integration`
- Approved baseline / tag: `phase-6a-complete` = `338cbe09d1e99d3814dd48db2fd283b1634bd08b`
- Kode HEAD untuk E2E final: `392d54cedcd00effe7087d366a061b3e9117e23e`
- Final HEAD setelah commit dokumentasi: commit dokumentasi `docs: record Phase 6B M3 cross-feature integration verification` yang dibuat di atas `392d54cedcd00effe7087d366a061b3e9117e23e`.
Hash commit dokumentasi tidak dapat ditulis di dalam file yang ikut di-commit oleh commit tersebut; hash final ada di output jawaban akhir dan dapat dibaca dengan `git log -1 --format="%H %s"`.
- Primary QA device: MuMuPlayer `127.0.0.1:16384` (`MuMuPlayerGlobal-12.0-0`, XiaoMi M2007J17C, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7 build 472)
- Status: **M3 Cross-Feature Integration SELESAI, rekomendasi GO.** Phase 6B belum selesai karena M4 dan M5 belum dimulai.
Tidak ada tag `phase-6b-complete`.

## 2.
Ringkasan eksekutif

- **M3 Cross-Feature Integration: SELESAI, rekomendasi GO.**
- Unit test `mobile/tests/crossFeature.test.ts`: **8/8 PASS** (`M3-1` sampai `M3-8`).
Total unit test mobile: **203/203 PASS** pada 15 file.
- E2E MuMuPlayer final `m3-cross-feature.mjs --part=main`: **70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error** (`error: null`) pada `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`, Run ID `2026-12-28T10-24-15-796Z`.
- Regression existing `regression.mjs`: **13 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error** pada `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`, Run ID `2026-12-28T11-11-31-477Z`.
- Optional `m4c-chart.mjs --suite=rename`: **3 PASS, 0 FAIL, 1 NOT VERIFIED** (visual `VR-QA12`, bukan blocker M3), 0 runtime error, Run ID `2026-12-28T11-16-03-293Z`.
- M3 tidak mengubah production source di `src/core`, `src/application`, maupun `mobile/src`.
- **Phase 6B belum selesai**: M4 Functional Integrity & Regression dan M5 Backend Readiness & Phase 7A Handoff belum dimulai.
Aplikasi belum production-ready.
- **Tidak ada tag `phase-6b-complete`.**

## 3.
Lingkup dan metode

M3 memverifikasi konsistensi relasi data lintas fitur setelah M2 tanpa menambah atau mengubah logika aplikasi.
Perubahan kode M3 hanya test, flow E2E, dokumentasi E2E, dan hardening transport ADB (`git diff --name-only b0d63c8..392d54c -- src mobile/src` kosong):

- `mobile/tests/crossFeature.test.ts` (unit/integration test shared core + selector layar)
- `mobile/e2e/flows/m3-cross-feature.mjs` (flow E2E MuMuPlayer, `--part=main`)
- `mobile/e2e/adb/device.mjs` (reconnect otomatis transport ADB pada putus sementara, ditambah di commit `392d54c`)
- `mobile/e2e/README.md` (dokumentasi flow dan kebijakan reconnect)

Metode:

1.
**Unit test mobile** `mobile/tests/crossFeature.test.ts` dengan 8 tes:
   - `M3-1`: update dan completion tugas tercermin di Beranda dan daftar Tugas dengan ID sama.
- `M3-2`: rename pelajaran mempertahankan ID dan tercermin di tugas, filter, jadwal, agenda, dan Beranda.
- `M3-3`: pelajaran arsip tidak tersedia di form baru, referensi lama tetap terbaca, filter arsip tetap memilih.
- `M3-4`: update jadwal memindahkan hari/waktu dan tercermin di agenda, `nextClass` Beranda, dan detail.
- `M3-5`: update nominal dan tanggal transaksi memperbarui dompet, anggaran, dan laporan bulanan.
- `M3-6`: transfer internal mengubah dompet tanpa mengubah pemasukan, pengeluaran, anggaran, breakdown, atau tren.
- `M3-7`: rename kategori tercermin pada laporan historis tanpa mengubah total atau dompet.
- `M3-8`: logout dan ganti akun tidak membocorkan data lintas fitur.
- Catatan menjalankan: unit test mobile harus dijalankan dengan working directory `mobile` (bundling `mobile/tests/*.test.ts` dengan rolldown ke `.scratch/mobile-tests/` lalu `node --test` dari folder `mobile`, mis.
`bash .scratch/run-mobile-tests.sh`), karena `svg-security-guard.test.ts` bergantung pada `cwd`.
Menjalankan dari repo root membuat `svg-security-guard.test.ts` gagal palsu.
2.
**E2E device** `mobile/e2e/flows/m3-cross-feature.mjs --part=main` dengan serial eksplisit, exclusive per-device lock, evidence run-scoped, logcat `--pid`, dan 8 segmen runtime (setelah A, B, D, C, E, F, G, HI).
3.
**Regression existing** `mobile/e2e/flows/regression.mjs`.
4.
**Optional visual finance regression** `mobile/e2e/flows/m4c-chart.mjs --suite=rename`.

Pemetaan relasi (sesuai header flow `m3-cross-feature.mjs`):
- A.
Task update + completion -> Beranda dan Tugas
- B.
Subject rename -> Tugas, detail, filter pelajaran, Jadwal, detail jadwal, Beranda
- C.
Subject arsip -> form baru, referensi historis, filter arsip
- D.
Schedule update -> Beranda, agenda mingguan, detail jadwal
- E.
Transaction update -> dompet Cash/Cashless, anggaran, laporan bulanan
- F.
Transfer internal -> dompet berpindah, total tetap, laporan tidak berubah
- G.
Category rename -> laporan historis
- H.
Logout + account switching -> tidak ada data bocor
- I.
Regresi M2: tema perangkat, filter M2-B, pending count M2-C, dialog logout

## 4.
Status per relasi

Seluruh baris E2E di bawah berasal dari run final `2026-12-28T10-24-15-796Z` (report `.scratch/adb-qa/reports/m3-main-2026-12-28T10-24-15-796Z.json`), `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`.

| Relasi | Unit test ID | E2E check IDs | Jumlah check | Status | Run ID | Bukti |
| --- | --- | --- | --- | --- | --- | --- |
| A. Task update/completion -> Beranda & Tugas | M3-1 | M3-A1, M3-A1b, M3-A2a, M3-A2b, M3-A2c, M3-A3a, M3-A3b, M3-A4a, M3-A4b | 9 | **9 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-1; report JSON checks 1-9 |
| B. Subject rename -> Tugas, detail, filter, Jadwal, Beranda | M3-2 | M3-B1a, M3-B1b, M3-B2a, M3-B2b, M3-B3a, M3-B3b, M3-B4a, M3-B4b, M3-B4c, M3-B4d | 10 | **10 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-2; report JSON checks 10-19 |
| C. Subject arsip -> form baru, referensi historis, filter arsip | M3-3 | M3-C1, M3-C2a, M3-C2b, M3-C3a, M3-C3b, M3-C3c, M3-C4a, M3-C4b | 8 | **8 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-3; report JSON checks 23-30 |
| D. Schedule update -> Beranda, agenda, detail | M3-4 | M3-D1a, M3-D1b, M3-D1c | 3 | **3 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-4; report JSON checks 20-22 |
| E. Transaction update -> dompet, anggaran, laporan | M3-5 | M3-E1, M3-E1b, M3-E2a, M3-E2b, M3-E3, M3-E4 | 6 | **6 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-5; report JSON checks 31-36 |
| F. Transfer internal -> dompet berpindah, total/laporan tetap | M3-6 | M3-F1a, M3-F1b, M3-F2a, M3-F2b | 4 | **4 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-6; report JSON checks 37-40 |
| G. Category rename -> laporan historis | M3-7 | M3-G1, M3-G2, M3-G3 | 3 | **3 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-7; report JSON checks 41-43 |
| H. Logout/ganti akun/tidak ada data bocor | M3-8 | M3-H1, M3-H2, M3-H3, M3-H3b, M3-H4, M3-H5, M3-H6, M3-H7, M3-H8, M3-H9, M3-H10, M3-H11, M3-H12, M3-H13 | 14 | **14 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | `crossFeature.test.ts` M3-8; report JSON checks 49-65 |
| I. Regresi M2-A theme, M2-B filter, M2-C pending/logout | Existing: `devicePreferences.test.ts` (6), `taskFilter.test.ts` (28), `storageState.test.ts` (29); tidak ada tes khusus di `crossFeature.test.ts` | M3-I1, M3-I2, M3-I2b, M3-I3, M3-I3b, M3-I4, M3-I5, M3-I6, M3-I6b, M3-I6c, M3-I7, M3-I8 | 12 | **12 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | Unit test M2 existing; report JSON checks 44-48 dan 57-69 |
| RT-01 Runtime | - | RT-01-RUNTIME | 1 | **1 PASS, 0 FAIL** | 2026-12-28T10-24-15-796Z | 0 error pada 8 segmen proses + PID 14251 sejak 12-28 17:24:14.000 |
| **Total** | **M3-1..M3-8 (8/8 PASS)** | **69 check M3/H/I + RT-01-RUNTIME** | **70** | **70 PASS, 0 FAIL, 0 NOT VERIFIED** | 2026-12-28T10-24-15-796Z | `.scratch/adb-qa/reports/m3-main-2026-12-28T10-24-15-796Z.json` |

## 5.
Bukti E2E final lengkap

- Flow: `mobile/e2e/flows/m3-cross-feature.mjs`
- Perintah persis:
  ```bash
  EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m3-cross-feature.mjs --part=main --serial=127.0.0.1:16384
  ```
- Run ID: `2026-12-28T10-24-15-796Z`
- Report: `.scratch/adb-qa/reports/m3-main-2026-12-28T10-24-15-796Z.json`
- Log: `.scratch/m3-final-main2.log`
- `gitHead`: `392d54cedcd00effe7087d366a061b3e9117e23e`
- `dirty`: `false` (`statusShort: []`)
- `diffSha256`: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
- `startedAt`: `2026-12-28T10:24:13.585Z`
- `finishedAt`: `2026-12-28T11:09:42.008Z`
- Durasi: sekitar 45 menit 28 detik
- `SUMMARY`: **70 PASS, 0 FAIL, 0 NOT VERIFIED**
- `RUNTIME_ERRORS`: **0** (`runtimeErrors: []`)
- `error`: `null`
- `RT-01-RUNTIME`: **PASS**, 0 error pada 8 segmen proses + PID `14251` sejak `12-28 17:24:14.000` (segmen: setelah A, B, D, C, E, F, G, HI; seluruhnya `errorLines: 0`).
- Perangkat: MuMuPlayer `127.0.0.1:16384`, XiaoMi M2007J17C, Android 12 (SDK 32), ABI x86_64, 720x1280 px @ density 320, `fontScale 1.0`, Expo Go `58.0.7` (`versionCode 472`).
- `expoUrl`: `exp://10.0.2.2:8081`; `part`: `main`.

Lokasi evidence (gitignored):
- `.scratch/adb-qa/runs/emulator/2026-12-28T10-24-15-796Z/screenshots/` (26 PNG)
- `.scratch/adb-qa/runs/emulator/2026-12-28T10-24-15-796Z/hierarchy/` (166 XML)
- `.scratch/adb-qa/runs/emulator/2026-12-28T10-24-15-796Z/logs/` (9 file: `m3-main-logcat.txt` dan `m3-runtime-setelah-{A,B,C,D,E,F,G,HI}.txt`)

Daftar screenshot utama (26 file, urut sesuai report):
- A: `m3-a-beranda-task-created.png`, `m3-a-beranda-task-edited.png`, `m3-a-tugas-completed.png`
- B: `m3-b-task-detail-renamed.png`, `m3-b-filter-renamed.png`, `m3-b-jadwal-renamed.png`, `m3-b-beranda-kelas-renamed.png`
- D: `m3-d-jadwal-updated.png`, `m3-d-beranda-kelas-updated.png`
- C: `m3-c-form-task-no-archived.png`, `m3-c-form-jadwal-no-archived.png`, `m3-c-class-detail-archived.png`, `m3-c-filter-archived.png`
- E: `m3-e-money-initial.png`, `m3-e-money-after-edit.png`, `m3-e-report-after-edit.png`, `m3-e-report-after-edit-breakdown.png`
- F: `m3-f-money-after-transfer.png`, `m3-f-report-after-transfer.png`, `m3-f-report-after-transfer-breakdown.png`
- G: `m3-g-report-renamed-category.png`
- H: `m3-h-logout-dialog-a.png`, `m3-h-akun-b-beranda.png`, `m3-h-akun-b-uang.png`, `m3-h-akun-a-beranda-kembali.png`
- I: `m3-i-filter-arsip-after-relogin.png`

### 5.1 Tabel 70 check final

Tabel berikut disalin dari report JSON final `2026-12-28T10-24-15-796Z` dan cocok dengan `.scratch/m3-check-table.md` (70 baris, ID, nama, status, hasil aktual identik).

| No | Check ID | Nama | Status | Hasil aktual |
| --- | --- | --- | --- | --- |
| 1 | M3-A1 | Tugas baru tampil di daftar Tugas dengan nama pelajaran | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 2 | M3-A1b | Beranda menampilkan tugas baru yang sama (judul + pelajaran) | PASS | Semua 3 kondisi ada; 1 kondisi terlarang tidak ada |
| 3 | M3-A2a | Detail tugas menampilkan judul baru dan pelajaran tetap | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 4 | M3-A2b | Daftar Tugas menampilkan judul baru, bukan judul lama | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 5 | M3-A2c | Beranda menampilkan judul tugas yang sudah diubah | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 6 | M3-A3a | Tugas yang selesai masuk section Selesai di daftar Tugas | PASS | Semua 2 kondisi ada; 0 kondisi terlarang tidak ada |
| 7 | M3-A3b | Beranda menyembunyikan tugas selesai dan menampilkan status semua tugas selesai | PASS | Semua 1 kondisi ada; 1 kondisi terlarang tidak ada |
| 8 | M3-A4a | Tugas yang dibuka kembali muncul lagi sebagai tugas aktif | PASS | Semua 1 kondisi ada; 1 kondisi terlarang tidak ada |
| 9 | M3-A4b | Beranda kembali menampilkan tugas yang dibuka kembali | PASS | Semua 2 kondisi ada; 0 kondisi terlarang tidak ada |
| 10 | M3-B1a | Kelas baru tampil di Beranda sebagai Kelas berikutnya (nama, jam, ruangan) | PASS | Semua 3 kondisi ada; 0 kondisi terlarang tidak ada |
| 11 | M3-B1b | Agenda mingguan Jadwal menampilkan kelas baru pada hari yang dipilih | PASS | row=true, text=true |
| 12 | M3-B2a | Rename pelajaran memperbarui nama di daftar Tugas tanpa memutus relasi | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 13 | M3-B2b | Detail tugas menampilkan nama pelajaran baru (relasi subjectId tetap) | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 14 | M3-B3a | Sheet filter menampilkan nama pelajaran baru dan jumlah tugas | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 15 | M3-B3b | Filter pelajaran memakai nama baru dan tetap memfilter tugas yang sama | PASS | desc="Mata kuliah: Biologi Sel Lanjut, filter mata kuliah aktif", clear=true, indicator=true |
| 16 | M3-B4a | Jadwal mingguan menampilkan nama pelajaran baru dan baris jadwal tetap sama | PASS | Semua 1 kondisi ada; 1 kondisi terlarang tidak ada |
| 17 | M3-B4b | Baris jadwal memakai relasi subjectId yang sama setelah rename | PASS | ditemukan |
| 18 | M3-B4c | Detail jadwal menampilkan nama pelajaran baru, hari, dan ruangan | PASS | Semua 3 kondisi ada; 1 kondisi terlarang tidak ada |
| 19 | M3-B4d | Beranda Kelas berikutnya menampilkan nama pelajaran baru | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 20 | M3-D1a | Detail jadwal menampilkan hari dan ruangan baru | PASS | Semua 3 kondisi ada; 1 kondisi terlarang tidak ada |
| 21 | M3-D1b | Agenda mingguan memindahkan kelas ke hari baru dan ruangan baru | PASS | newRow=true, oldRow=false |
| 22 | M3-D1c | Beranda Kelas berikutnya menampilkan jam dan ruangan baru | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 23 | M3-C1 | Daftar mata kuliah menandai pelajaran sebagai arsip | PASS | Semua 3 kondisi ada; 0 kondisi terlarang tidak ada |
| 24 | M3-C2a | Form tugas baru tidak menawarkan pelajaran arsip | PASS | Semua 1 kondisi ada; 2 kondisi terlarang tidak ada |
| 25 | M3-C2b | Form jadwal baru tidak menawarkan pelajaran arsip | PASS | Semua 1 kondisi ada; 2 kondisi terlarang tidak ada |
| 26 | M3-C3a | Tugas historis tetap menampilkan nama pelajaran yang diarsipkan | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 27 | M3-C3b | Jadwal historis tetap menampilkan kelas dengan pelajaran yang diarsipkan | PASS | row=true, text=true |
| 28 | M3-C3c | Detail jadwal arsip tetap menampilkan nama pelajaran, ruangan, dan tag Diarsipkan | PASS | Semua 3 kondisi ada; 0 kondisi terlarang tidak ada |
| 29 | M3-C4a | Sheet filter menampilkan pelajaran arsip dengan tag Arsip dan jumlah tugas | PASS | Semua 4 kondisi ada; 0 kondisi terlarang tidak ada |
| 30 | M3-C4b | Filter pelajaran arsip menampilkan tugas historis dan indikator (arsip) | PASS | desc="Mata kuliah: Biologi Sel Lanjut, filter mata kuliah aktif", indicator=true |
| 31 | M3-E1 | Fixture keuangan tampil konsisten di layar Uang (saldo dompet, ringkasan, anggaran) | PASS | Semua 12 kondisi ada; 1 kondisi terlarang tidak ada |
| 32 | M3-E1b | Laporan bulanan awal memuat ringkasan, anggaran, tren mingguan, dan breakdown kategori | PASS | Semua 19 kondisi ada; 0 kondisi terlarang tidak ada |
| 33 | M3-E2a | Detail transaksi sebelum edit menampilkan nominal dan dompet asal | PASS | Semua 4 kondisi ada; 1 kondisi terlarang tidak ada |
| 34 | M3-E2b | Detail transaksi setelah edit menampilkan nominal baru | PASS | Semua 4 kondisi ada; 1 kondisi terlarang tidak ada |
| 35 | M3-E3 | Update nominal memperbarui saldo Cash, total saldo, anggaran, dan ringkasan Uang | PASS | Semua 10 kondisi ada; 2 kondisi terlarang tidak ada |
| 36 | M3-E4 | Update nominal memperbarui ringkasan, anggaran, dan breakdown laporan bulanan | PASS | Semua 15 kondisi ada; 0 kondisi terlarang tidak ada |
| 37 | M3-F1a | Pratinjau transfer menunjukkan saldo dompet berpindah dan total tetap | PASS | Semua 7 kondisi ada; 0 kondisi terlarang tidak ada |
| 38 | M3-F1b | Transfer mengubah saldo kedua dompet tetapi tidak mengubah total, pemasukan, pengeluaran, atau anggaran | PASS | Semua 8 kondisi ada; 1 kondisi terlarang tidak ada |
| 39 | M3-F2a | Transfer internal tampil di riwayat sebagai transfer, bukan pengeluaran | PASS | Semua 3 kondisi ada; 0 kondisi terlarang tidak ada |
| 40 | M3-F2b | Transfer internal tidak mengubah pemasukan, pengeluaran, anggaran, breakdown kategori, atau tren mingguan pada laporan | PASS | Semua 12 kondisi ada; 3 kondisi terlarang tidak ada |
| 41 | M3-G1 | Rename kategori tercermin pada laporan historis dengan total dan persentase tetap | PASS | Semua 9 kondisi ada; 1 kondisi terlarang tidak ada |
| 42 | M3-G2 | Detail transaksi historis menampilkan nama kategori baru | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 43 | M3-G3 | Rename kategori tidak mengubah saldo dompet, total, atau anggaran | PASS | Semua 6 kondisi ada; 0 kondisi terlarang tidak ada |
| 44 | M3-I1 | Regresi M2-A: tema default mengikuti sistem dan dapat diubah ke Terang | PASS | Semua 3 kondisi ada; 0 kondisi terlarang tidak ada |
| 45 | M3-I2 | Regresi M2-C: pending count akun A adalah angka owner-scoped > 0 | PASS | Semua 1 kondisi ada; 0 kondisi terlarang tidak ada |
| 46 | M3-I2b | Pending count akun A terbaca sebagai angka positif | PASS | text="Operasi tertunda akun ini: 22", parsed=22 |
| 47 | M3-I3 | Dialog logout akun A memuat jumlah operasi tertunda dan info jujur M2-C | PASS | Semua 5 kondisi ada; 0 kondisi terlarang tidak ada |
| 48 | M3-I3b | Batal logout mempertahankan sesi dan pending count akun A | PASS | logoutButton=true, pending="Operasi tertunda akun ini: 22" |
| 49 | M3-H1 | Logout akun A kembali ke layar masuk | PASS | Masuk \| Mode pengembangan: data disimpan di memori dan hilang saat aplikasi ditutup. \| Logo ManxTask \| Masuk ke akunmu |
| 50 | M3-H2 | Akun B: Beranda kosong dan tidak memuat data akun A | PASS | Semua 4 kondisi ada; 4 kondisi terlarang tidak ada |
| 51 | M3-H3 | Akun B: Tugas kosong tanpa tugas/pelajaran akun A dan filter default | PASS | Semua 2 kondisi ada; 3 kondisi terlarang tidak ada |
| 52 | M3-H3b | Akun B: filter pelajaran tidak membawa state filter akun A | PASS | desc="Filter mata kuliah", clear=false |
| 53 | M3-H4 | Akun B: Jadwal kosong tanpa kelas akun A | PASS | Semua 1 kondisi ada; 3 kondisi terlarang tidak ada |
| 54 | M3-H5 | Akun B: Uang kosong tanpa saldo/transaksi akun A | PASS | Semua 8 kondisi ada; 4 kondisi terlarang tidak ada |
| 55 | M3-H6 | Akun B: Laporan kosong tanpa data akun A | PASS | Semua 8 kondisi ada; 4 kondisi terlarang tidak ada |
| 56 | M3-H7 | Akun B: identitas B tampil dan tidak memuat identitas akun A | PASS | Semua 1 kondisi ada; 1 kondisi terlarang tidak ada |
| 57 | M3-I4 | Regresi M2-A: preferensi tema perangkat tetap Terang lintas akun | PASS | Semua 1 kondisi ada; 0 kondisi terlarang tidak ada |
| 58 | M3-H8 | Akun B: pending count owner-scoped 0 dan tidak memuat pending akun A | PASS | Semua 2 kondisi ada; 1 kondisi terlarang tidak ada |
| 59 | M3-H9 | Akun B: dialog logout normal tanpa peringatan pending akun A | PASS | Semua 3 kondisi ada; 1 kondisi terlarang tidak ada |
| 60 | M3-H10 | Kembali ke akun A: Beranda menampilkan tugas, kelas, dan saldo yang sama | PASS | Semua 4 kondisi ada; 1 kondisi terlarang tidak ada |
| 61 | M3-H11 | Kembali ke akun A: Tugas utuh dengan pelajaran hasil rename | PASS | Semua 2 kondisi ada; 0 kondisi terlarang tidak ada |
| 62 | M3-H12 | Kembali ke akun A: Uang utuh (saldo dompet, ringkasan, anggaran) | PASS | Semua 7 kondisi ada; 0 kondisi terlarang tidak ada |
| 63 | M3-H13 | Kembali ke akun A: Laporan utuh dengan kategori hasil rename | PASS | Semua 5 kondisi ada; 0 kondisi terlarang tidak ada |
| 64 | M3-I5 | Regresi M2-A/M2-C: tema perangkat tetap Terang dan pending count akun A utuh setelah login ulang | PASS | Semua 2 kondisi ada; 0 kondisi terlarang tidak ada |
| 65 | M3-I6 | Regresi M2-B: sheet filter tetap menampilkan pelajaran arsip dan jumlah tugas setelah login ulang | PASS | Semua 3 kondisi ada; 0 kondisi terlarang tidak ada |
| 66 | M3-I6b | Regresi M2-B: filter pelajaran arsip memfilter tugas historis setelah login ulang | PASS | Semua 3 kondisi ada; 1 kondisi terlarang tidak ada |
| 67 | M3-I6c | Regresi M2-B: tombol filter aktif memuat nama pelajaran dan tombol hapus tersedia | PASS | desc="Mata kuliah: Biologi Sel Lanjut, filter mata kuliah aktif", clear=true |
| 68 | M3-I7 | Regresi M2-C: filter M2-B tidak menambah pending operations | PASS | Semua 1 kondisi ada; 0 kondisi terlarang tidak ada |
| 69 | M3-I8 | Preferensi tema dipulihkan ke Ikuti sistem | PASS | Semua 1 kondisi ada; 0 kondisi terlarang tidak ada |
| 70 | RT-01-RUNTIME | Runtime error logcat kosong | PASS | 0 error pada 8 segmen proses + PID 14251 sejak 12-28 17:24:14.000 |

## 6.
Hasil verifikasi host

Dijalankan ulang pada 28 Desember 2026 di HEAD `392d54cedcd00effe7087d366a061b3e9117e23e`, working tree bersih, tanpa perubahan source/test.

| Pemeriksaan | Perintah | Hasil |
| --- | --- | --- |
| Web unit tests + boundary + SVG guard | `npm test` | exit 0; tests 69, pass 69, fail 0; Import graph **152 file** (50 `src` + 102 `mobile/src`), **0 siklus**; SVG security guard **102 file** `mobile/src`, **0 pelanggaran**; `PASS: batas arsitektur aman (152 file, 152 modul diperiksa)` |
| Web TypeScript | `npx tsc -b` | exit 0 |
| Web production build | `npm run build` | exit 0; vite v8.4.4, 72 modules, built in 715 ms; `dist/index.html` 0.46 kB; `index-IlUqqkJj.css` 29.18 kB; `index.esm-QRxiprgp.js` 0.14 kB; `index.esm-IPIx4-7L.js` 29.73 kB; `index.esm-DCm4AfMQ.js` 88.68 kB; `index-Dtmphxof.js` 374.79 kB |
| Mobile TypeScript | `cd mobile && npx tsc --noEmit` | exit 0 |
| Mobile unit tests (15 file) | bundling `mobile/tests/*.test.ts` dengan rolldown ke `.scratch/mobile-tests/` lalu `node --test` dari folder `mobile` (`bash .scratch/run-mobile-tests.sh`) | **203/203 PASS**, exit 0; crossFeature 8, devicePreferences 6, finance 14, integrity 10, m4b 19, m4c 24, m4c-chart 10, profile 5, reminders 10, schedule 11, storageState 29, subjects 9, svg-security-guard 4, taskFilter 28, tasks 16 |
| ADB input policy tests | `node --test mobile/e2e/tests/inputPolicy.test.mjs` | **7/7 PASS**, exit 0 |
| ADB device lock tests | `node --test mobile/e2e/tests/deviceLock.test.mjs` | **7/7 PASS**, exit 0 |
| Android export | `cd mobile && npx expo export --platform android` | exit 0; `_expo/static/js/android/entry-a457a3a9458712f03beea860fbdc44c3.hbc` (**3.190.953 bytes**; CLI menampilkan 3.2MB); `metadata.json` 2KB; `Exported: dist` |

Catatan: `npm run test:auth:emulator` dan `npx expo-doctor` tidak dijalankan ulang pada langkah dokumentasi ini karena M3 tidak mengubah source/dependency; hasil M2-C terakhir tetap tercatat di `PHASE6B_M2_REPORT.md` (Auth Emulator 15/15, Expo Doctor 20/20) dan tidak diklaim ulang sebagai hasil run baru.

## 7.
Regresi

### 7.1 Regression existing (wajib)

- Perintah: `node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384`
- Run ID: `2026-12-28T11-11-31-477Z`
- Report: `.scratch/adb-qa/reports/regression-2026-12-28T11-11-31-477Z.json`
- Log: `.scratch/m3-final-regression.log`
- `gitHead`: `392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`
- `startedAt`: `2026-12-28T11:11:29.313Z`; `finishedAt`: `2026-12-28T11:14:42.119Z`
- Hasil: **13 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**
- Check: `NAV-01`, `NAV-01b`, `NAV-02`, `NAV-02b`, `NAV-03`, `NAV-03b`, `NAV-04`, `NAV-04b`, `NAV-05`, `NAV-06`, `NAV-06b`, `NAV-07`, `RT-01-RUNTIME` (0 error pada PID 6853 sejak `12-28 18:11:30.000`).

### 7.2 Optional m4c-chart rename (bukan blocker M3)

- Perintah: `node mobile/e2e/flows/m4c-chart.mjs --suite=rename --serial=127.0.0.1:16384`
- Run ID: `2026-12-28T11-16-03-293Z`
- Report: `.scratch/adb-qa/reports/m4c-chart-rename-2026-12-28T11-16-03-293Z.json`
- Log: `.scratch/m3-extra-m4c-rename.log`
- `gitHead`: `392d54cedcd00effe7087d366a061b3e9117e23e`, `dirty=false`
- `startedAt`: `2026-12-28T11:16:01.209Z`; `finishedAt`: `2026-12-28T11:18:05.208Z`
- Hasil: **3 PASS, 0 FAIL, 1 NOT VERIFIED**, 0 runtime error
- Check: `QA-12-INPUT` PASS, `QA-12` PASS, `VR-QA12` NOT VERIFIED, `RT-01-RUNTIME` PASS (0 error pada PID 8646 sejak `12-28 18:16:01.000`).
- Penjelasan: satu-satunya NOT VERIFIED adalah `VR-QA12` (inspeksi visual screenshot `report-nov-renamed-donut.png`), yaitu visual check bawaan suite `m4c-chart`, bukan kegagalan M3.
Status NOT VERIFIED ini tidak dihapus dan report JSON tidak diubah.
- Inspeksi vision terpisah (tidak mengubah report JSON): screenshot `.scratch/adb-qa/runs/emulator/2026-12-28T11-16-03-293Z/screenshots/report-nov-renamed-donut.png` menampilkan legenda `Makanan & Minuman` / `Rp50.000` / `50% dari total pengeluaran`, `Transportasi` / `Rp30.000` / `30% dari total pengeluaran`, `Pendidikan` / `Rp20.000` / `20% dari total pengeluaran`, `Total pengeluaran` `Rp100.000`, dan `Diagnostik dev: donut 220 dp, 3 segmen.`; tidak ada overflow horizontal dan tidak ada teks terpotong.
Namun bagian atas kartu/donut tertutup posisi scroll di bawah banner development, sehingga hanya busur bawah (biru dan hijau) yang terlihat di piksel dan segmen kuning (`Pendidikan`) tidak terlihat.
Karena itu `VR-QA12` tetap dilaporkan NOT VERIFIED, bukan diubah menjadi PASS.

## 8.
Riwayat run antara yang TIDAK dihitung sebagai bukti final

Semua run di bawah memakai `gitHead b0d63c8c69cc9bb7012aad297858180ba0feeb93` dengan `dirty=true` kecuali disebutkan lain, dan seluruhnya tidak dihitung sebagai bukti final.

| # | Run ID | Report | Hasil | Kegagalan / catatan |
| --- | --- | --- | --- | --- |
| 1 | `2026-12-28T06-13-51-195Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T06-13-51-195Z.json` | 1 PASS | Gagal di selector input login (`desc` vs `testID`): `Error: Elemen tidak ditemukan: input login-email` - bug flow, bukan bug aplikasi |
| 2 | `2026-12-28T06-16-35-636Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T06-16-35-636Z.json` | 10 PASS, 0 FAIL, 0 NV, error null | Dijalankan dengan `--stop-after=A` untuk debug (hanya skenario A + RT-01-RUNTIME), bukan run penuh |
| 3 | `2026-12-28T06-25-16-444Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T06-25-16-444Z.json` | 10 PASS | Gagal membuka sheet pelajaran jadwal (`Timeout 8000 ms menunggu elemen: pelajaran terpilih di form jadwal`) - race placeholder/time picker, bug flow |
| 4 | `2026-12-28T06-43-06-916Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T06-43-06-916Z.json` | 19 PASS | Gagal pindah ke tab Beranda dari detail jadwal (`Elemen tidak ditemukan: tab Beranda`) - stack screen, bug flow |
| 5 | `2026-12-28T07-00-31-560Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T07-00-31-560Z.json` | 19 PASS | Gagal menunggu `Harian` setelah detail (`Timeout 10000 ms menunggu elemen: tab Jadwal setelah detail`) karena posisi scroll - bug flow |
| 6 | `2026-12-28T07-16-48-186Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T07-16-48-186Z.json` | 20 PASS | Gagal di skenario D (`Elemen tidak ditemukan: buka detail jadwal untuk edit`) karena mencari baris dengan nama lama setelah rename - bug flow |
| 7 | `2026-12-28T07-36-10-079Z` | tidak ada report (gagal ditulis) | Melewati A, B, D, C, E | Gagal di skenario F: `Timeout 15000 ms menunggu elemen: kembali ke Uang setelah transfer`; report gagal ditulis karena `TypeError: Converting circular structure to JSON` di `writeReport` (`mobile/e2e/adb/evidence.mjs:129`) - bug flow, sudah diperbaiki; evidence run ada di `.scratch/adb-qa/runs/emulator/2026-12-28T07-36-10-079Z/` |
| 8 | `2026-12-28T08-09-34-500Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T08-09-34-500Z.json` | 43 PASS, 1 FAIL, 0 NV | `M3-F1a` FAIL: kartu pratinjau transfer di bawah fold (`hilang: Pratinjau setelah transfer, Cash menjadi, Rp85.000, Cashless menjadi, Rp750.000, Total saldo tetap, Rp835.000`); device offline saat mulai skenario H/I (`adb exec-out cat /sdcard/window_dump.xml gagal (exit 4294967295): error: device offline`); `dirty=true`; bukan bukti final |
| 9 | `2026-12-28T08-49-34-610Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T08-49-34-610Z.json` | 60 PASS, 0 FAIL, 0 NV, 0 runtime error | Timeout `Beranda akun A kembali` karena tab terakhir (`Uang`) dipertahankan setelah login ulang; diperbaiki dengan `openTab('Beranda')` di flow; `dirty=true`; bukan bukti final |
| 10 | `2026-12-28T09-38-55-586Z` | `.scratch/adb-qa/reports/m3-main-2026-12-28T09-38-55-586Z.json` | 54 PASS, 0 FAIL, 0 NV, 0 runtime error | Berhenti karena transport adb `127.0.0.1:16384` putus: `Error: uiautomator dump gagal setelah 6 percobaan`; diperbaiki dengan reconnect otomatis di `mobile/e2e/adb/device.mjs` pada commit `392d54c`; `gitHead 7265d01f0ad107cb430d26dd35cff91a7d0a588e`, `dirty=false`, tetapi bukan run final |

Kesimpulan riwayat: seluruh kegagalan run antara disebabkan bug flow atau transport ADB, bukan bug aplikasi.
Tidak ada perubahan source production di `src/core` atau `mobile/src` pada M3.
Bukti final hanya run `2026-12-28T10-24-15-796Z` pada `392d54cedcd00effe7087d366a061b3e9117e23e` dengan `dirty=false`.

## 9.
File berubah dan commit

Commit kode/test M3 yang sudah ada:

| Commit | Pesan | File |
| --- | --- | --- |
| `ac780ba98a5d431ab285f7692cdf0627365ab5dc` | `test(mobile): add cross-feature integration tests` | `mobile/tests/crossFeature.test.ts` (+1058) |
| `7265d01f0ad107cb430d26dd35cff91a7d0a588e` | `test(mobile): add M3 cross-feature E2E flow` | `mobile/e2e/README.md` (+16/-1), `mobile/e2e/flows/m3-cross-feature.mjs` (+2228) |
| `392d54cedcd00effe7087d366a061b3e9117e23e` | `test(e2e): reconnect adb transport on transient disconnects` | `mobile/e2e/README.md` (+2/-1), `mobile/e2e/adb/device.mjs` (+33/-1) |

Total diff `b0d63c8..392d54c`: 4 file, 3337 insertions(+), 3 deletions(-).
Tidak ada perubahan di `src/core`, `src/application`, atau `mobile/src`.

Commit dokumentasi yang dibuat pada langkah ini:
- `docs: record Phase 6B M3 cross-feature integration verification`
- File: `PHASE6B_M3_REPORT.md` (baru), `PHASE6B_CHECKPOINT.md`, `PHASE6B_FUNCTIONAL_AUDIT.md`, `PHASE6B_REQUIREMENT_TRACEABILITY.md`, `PHASE6B_IMPLEMENTATION_PLAN.md`, `QA_REPORT.md`, `NATIVE_UI_INVENTORY.md`.
- Hash commit dokumentasi ada di output jawaban akhir; tidak ada push ke remote dan tidak ada tag `phase-6b-complete`.

## 10.
Batasan dan risiko yang tetap ada

- Penyimpanan native masih **memory adapter** (`mobile/src/platform/memoryStorageRepository.ts`): data dan pending queue hilang saat aplikasi ditutup.
SQLite persistence tetap Phase 7A.
- `SyncTransport` belum diperluas (masih push-only, tanpa pull/ack/prune) dan `SyncOperation` belum memiliki `baseVersion`/`deviceId`; sync worker dan layar `/sync` tetap Phase 7B.
- `OQ-07` (kebijakan logout saat ada pending operations) dan `OQ-12` (kebijakan konflik sinkronisasi) belum diputuskan.
- `S-25` (reminder management dan notifikasi Android) tetap Phase 7C; `S-26` (layar status sinkronisasi) tetap Phase 7B.
- Phase 7A (SQLite Persistence & Firebase Authentication), Phase 7B (Firestore Synchronization & Security Rules), Phase 7C (Android Notifications), dan Phase 8 (Android QA & APK Release) belum dimulai.
Production auth, SQLite, Firestore, notifikasi, dan APK belum ada.
- **M4 Functional Integrity & Regression belum dimulai**; **M5 Backend Readiness & Phase 7A Handoff belum dimulai**.
Phase 6B belum selesai.
- Edit transaksi lintas bulan (`REP-06`/`QA-13-CROSSMONTH`) tetap belum diverifikasi E2E di perangkat; M3 skenario E mengedit transaksi dalam bulan yang sama, dan unit test M3-5 memindahkan tanggal dalam bulan yang sama.
Status traceability `PARTIALLY IMPLEMENTED` untuk item tersebut tidak diubah tanpa bukti.
- M3 dijalankan pada mode development in-memory dengan akun development/sintetis; bukan bukti production-ready.
- M3 tidak menambah perhitungan saldo/laporan baru di UI; seluruh angka memakai shared core (`src/core/finance.ts`, `src/core/study.ts`).

## 11.
Kondisi lingkungan akhir

Diverifikasi nyata pada 28 Desember 2026 setelah seluruh pekerjaan:

- MuMuPlayer berjalan; pada awal sesi `adb devices -l` hanya menampilkan `emulator-5554`.
`adb connect 127.0.0.1:16384` berhasil (`connected to 127.0.0.1:16384`), sekarang dua transport `device` untuk perangkat yang sama (XiaoMi M2007J17C): `127.0.0.1:16384` dan `emulator-5554`.
Tidak perlu restart guest via `MuMuManager.exe`.
- `adb -s 127.0.0.1:16384 shell settings get system font_scale` -> `1.0` (exit 0).
- `adb -s 127.0.0.1:16384 shell wm density` -> `Physical density: 320` tanpa override (exit 0).
- `adb -s 127.0.0.1:16384 shell am force-stop host.exp.exponent` -> exit 0; `adb -s 127.0.0.1:16384 shell pidof host.exp.exponent` -> kosong (exit 1, tidak ada proses).
- `.scratch/adb-qa/locks/` kosong, tidak ada lock tertinggal.
- Tidak ada proses automation E2E, Metro, atau Expo dev server yang tersisa untuk sesi ini; port 8081 tidak listening.
Proses `node.exe` yang berjalan hanya milik aplikasi lain di sistem (9router-pro, chrome-devtools-mcp, Codex daemon); ADB server berjalan normal.
- `git status --porcelain` kosong setelah commit dokumentasi; `git diff --check` exit 0; tag `phase-6b-complete` tidak ada; tidak ada push ke remote.

## 12.
Kesimpulan dan rekomendasi

**M3 Cross-Feature Integration: GO.**

- Unit test `mobile/tests/crossFeature.test.ts` 8/8 PASS (`M3-1..M3-8`); total unit test mobile 203/203 PASS (15 file).
- E2E final `m3-cross-feature.mjs --part=main` Run ID `2026-12-28T10-24-15-796Z`: **70 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error**, `error: null`, pada `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e` (`dirty=false`).
- Regression existing Run ID `2026-12-28T11-11-31-477Z`: **13 PASS, 0 FAIL, 0 NOT VERIFIED, 0 runtime error** pada `gitHead 392d54cedcd00effe7087d366a061b3e9117e23e` (`dirty=false`).
- Optional `m4c-chart --suite=rename` Run ID `2026-12-28T11-16-03-293Z`: 3 PASS, 0 FAIL, 1 NOT VERIFIED (visual `VR-QA12`, bukan blocker M3).
- Host tests: web 69/69 PASS, boundary 152 file 0 siklus, SVG guard 102 file 0 pelanggaran, `tsc -b` exit 0, `npm run build` exit 0, mobile `tsc --noEmit` exit 0, mobile unit 203/203, `inputPolicy` 7/7, `deviceLock` 7/7, Android export exit 0 (`entry-a457a3a9458712f03beea860fbdc44c3.hbc`, 3.190.953 bytes).
- M4 Functional Integrity & Regression dan M5 Backend Readiness & Phase 7A Handoff **belum dimulai**; Phase 6B belum selesai.
- **Tidak membuat tag `phase-6b-complete`.**
