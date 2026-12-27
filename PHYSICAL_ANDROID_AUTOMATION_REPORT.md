# PHYSICAL_ANDROID_AUTOMATION_REPORT.md

- Proyek: `D:\ManxTask`
- Tanggal: 26 Desember 2026
- Branch: `phase-6a/native-ui-navigation`
- Baseline commit: `8e684c2` (`8e684c249b67e56f3d8cc5d770e3f9ae69717b8f`)
- Tahap: Phase 6A - M4C.2 Physical Android Automated QA
- Perangkat: Xiaomi Redmi 10C (`220333QAG`), Android 13 (API 33), Expo Go 58.0.7 (SDK 58)
- Metro: `exp://192.168.18.21:8081` (session `proc_698404cbf327`, node PID 20672)
- Status M4C: **WAITING USER VERIFICATION / NO-GO FOR FINAL APPROVAL** pada saat laporan physical ini dibuat; pembaruan M4C.3 (emulator MuMuPlayer) ada di bagian akhir dokumen. M4C belum diklaim GO tanpa review pengguna.
- M5: **tidak dimulai**; tag `phase-6a-complete`: **tidak dibuat**; push/deployment: **tidak dilakukan**

> **Catatan pembaruan (26 Desember 2026, setelah laporan physical ini):** Pengguna memutuskan **MuMuPlayer** (`127.0.0.1:16384`) menjadi primary development & regression QA device. Seluruh isi dokumen ini adalah **historical physical Android evidence pada Redmi 10C** dan dipertahankan apa adanya (tidak ada angka 83/96 yang diubah menjadi 96/96). Hasil emulator dan perbaikan M4C.3 ada di `MUMUPLAYER_QA_INTEGRATION_REPORT.md` dan `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`.

## 0. Ringkasan Keputusan

| Area | Hasil |
| --- | --- |
| Instalasi Android SDK Platform-Tools | **SELESAI** - `Google.PlatformTools` 37.0.4 via winget, hash installer terverifikasi, `adb version` 1.0.41 / 37.0.4-17106620 |
| ADB Wireless pairing | **TERHUBUNG** - `adb pair` interaktif ke port pairing mDNS, lalu `adb connect`; perangkat authorized |
| Proof of Concept (ADB + Expo Go) | **10 PASS, 0 FAIL, 3 visual** (ketiganya diinspeksi visual oleh Hermes: PASS) |
| Automated physical Android QA M4C.2 | **83 PASS, 0 FAIL, 16 NOT VERIFIED otomatis** (seluruh 16 diinspeksi visual oleh Hermes: PASS dengan temuan) |
| Runtime error aplikasi (logcat app-scoped) | **0** error di seluruh run/suite |
| Live physical QA acceptance | **MENUNGGU KONFIRMASI PENGGUNA / architectural review** - M4C belum GO |
| Source code / dependency | **tidak diubah**; Opsi C (`react-native-svg@15.16.0` temporary risk acceptance) dipertahankan |
| Metro | **dipertahankan berjalan** untuk pengguna |

Catatan penting tentang klasifikasi:

- **Automated assertion PASS**: pemeriksaan otomatis terhadap UI hierarchy Android (text, content-desc, resource-id, bounds), logcat, dan pengaturan perangkat.
- **Visual inspection PASS**: pemeriksaan screenshot perangkat oleh Hermes (vision), sesuai instruksi "Periksa screenshot secara visual jika Hermes memiliki kemampuan image inspection".
- **NOT VERIFIED**: langkah yang tidak diotomatiskan (mis. edit lintas bulan) atau di luar kemampuan runner Node (penilaian visual).

## 1. Installation Evidence

Perintah (disetujui architectural review):

```bash
powershell.exe -NoProfile -Command "winget install --id Google.PlatformTools --exact --accept-package-agreements --accept-source-agreements"
```

Output aktual (exit 0):

```text
Found Android SDK Platform-Tools [Google.PlatformTools] Version 37.0.4
This application is licensed to you by its owner.
Microsoft is not responsible for, nor does it grant any licenses to, third-party packages.
Downloading https://dl.google.com/android/repository/platform-tools_r37.0.4-win.zip
Successfully verified installer hash
Extracting archive...
Successfully extracted archive
Starting package install...
Path environment variable modified; restart your shell to use the new value.
Command line alias added: "adb"
Command line alias added: "fastboot"
Successfully installed
WINGET_EXIT:0
```

Metadata package (dari `winget show Google.PlatformTools`):

- Name: Android SDK Platform-Tools
- ID: `Google.PlatformTools`
- Version: `37.0.4`
- Publisher: Google LLC
- Installer Type: portable (zip)
- Installer Url: `https://dl.google.com/android/repository/platform-tools_r37.0.4-win.zip`
- Installer SHA256 (manifest winget): `03970b47fa3fa4115287c1ed1a47226bbee4d7af467abf42b31ddcdbac02722a`
- Release Date: 2026-12-08
- Integritas: winget melaporkan `Successfully verified installer hash` sebelum ekstraksi.

Verifikasi executable:

```text
which adb:
/c/Users/jixxn/AppData/Local/Microsoft/WinGet/Packages/Google.PlatformTools_Microsoft.Winget.Source_8wekyb3d8bbwe/platform-tools/adb

adb version:
Android Debug Bridge version 1.0.41
Version 37.0.4-17106620
Installed as C:\Users\jixxn\AppData\Local\Microsoft\WinGet\Packages\Google.PlatformTools_Microsoft.Winget.Source_8wekyb3d8bbwe\platform-tools\adb.exe
Running on Windows 10.0.26300
```

Perubahan PATH:

- winget menambahkan `C:\Users\jixxn\AppData\Local\Microsoft\WinGet\Packages\Google.PlatformTools_Microsoft.Winget.Source_8wekyb3d8bbwe\platform-tools` ke **User PATH** (terlihat di `[Environment]::GetEnvironmentVariable('Path','User')`).
- Shell Hermes yang sudah berjalan sebelum instalasi belum memuat PATH baru, sehingga runner `mobile/e2e/adb/device.mjs` meresolusi `adb` berurutan: `ADB_PATH` env -> `adb` di PATH -> lokasi winget di atas. Ini memastikan `adb` dapat digunakan oleh environment Hermes tanpa restart sesi.
- ADB daemon berjalan di `127.0.0.1:5037` (hanya loopback; tidak ada ekspos ke jaringan/internet).
- Tidak dipasang: JDK, Maestro, Appium, Android Studio, WSL, atau emulator.

## 2. Device Connectivity

### 2.1 Wireless Debugging pairing

Panduan yang diberikan ke pengguna: Pengaturan -> Tentang ponsel -> ketuk versi OS/MIUI 7x -> Pengaturan tambahan -> Opsi pengembang -> Debugging nirkabel -> "Pair device with pairing code".

Temuan penting saat pairing:

- Port pairing Wireless Debugging **berbeda** dari port `adb connect` di layar utama. Pengguna memberi `192.168.18.10:41945` untuk keduanya. Percobaan pertama ke `41945` gagal:
  `error: protocol fault (couldn't read status message): No error`
- `adb mdns services` menunjukkan service aktual:
  ```text
  adb-ea9d5e31-gWjxXM	_adb-tls-pairing._tcp	192.168.18.10:37365
  adb-ea9d5e31-gWjxXM	_adb-tls-connect._tcp	192.168.18.10:41945
  ```
- Pairing dilakukan interaktif (pairing code dikirim ke stdin proses `adb pair`, tidak ditulis di command line, tidak disimpan di file/log/dokumentasi):
  ```text
  adb pair 192.168.18.10:37365
  Enter pairing code: <kode 6 digit dari dialog>
  Successfully paired to 192.168.18.10:37365 [guid=adb-ea9d5e31-gWjxXM]
  ```
- Koneksi:
  ```text
  adb connect 192.168.18.10:41945
  connected to 192.168.18.10:41945
  ```
- Catatan: Wireless Debugging tersedia di Redmi 10C (Android 13), jadi jalur USB tidak diperlukan.

### 2.2 `adb devices -l`

```text
List of devices attached
192.168.18.10:41945    device product:fog_id model:220333QAG device:fog transport_id:3
adb-ea9d5e31-gWjxXM._adb-tls-connect._tcp device product:fog_id model:220333QAG device:fog transport_id:2
```

Dua entri adalah transport berbeda untuk perangkat yang sama (manual `IP:port` dan mDNS TLS connect). Runner selalu memakai serial eksplisit `192.168.18.10:41945` (`ANDROID_SERIAL` atau auto-pilih transport `IP:port`).

### 2.3 Informasi perangkat (dibaca dari perangkat)

| Properti | Nilai | Perintah |
| --- | --- | --- |
| Manufacturer | Xiaomi | `getprop ro.product.manufacturer` |
| Brand | Redmi | `getprop ro.product.brand` |
| Model | `220333QAG` | `getprop ro.product.model` |
| Market name | `Redmi 10C` | `getprop ro.product.marketname` |
| Android version | 13 (API 33) | `getprop ro.build.version.release` / `ro.build.version.sdk` |
| Build ID | `TKQ1.221114.001 test-keys` | `getprop ro.build.display.id` |
| Screen size | Physical `720x1650` | `wm size` |
| Screen density | Physical `320`, Override `256` (lebar efektif 450 dp) | `wm density` |
| Font scale awal | `1.0` | `settings get system font_scale` |
| Expo Go package | `host.exp.exponent` | `pm list packages` |
| Expo Go version | `58.0.7` (versionCode 471, minSdk 32, targetSdk 36) | `dumpsys package host.exp.exponent` |
| Expo Go PID (contoh saat PoC) | 27401 | `pidof host.exp.exponent` |

### 2.4 Verifikasi kemampuan ADB

| Kemampuan | Perintah | Bukti |
| --- | --- | --- |
| Authorized device | `adb devices -l` | status `device` untuk `192.168.18.10:41945` |
| Screenshot | `adb -s ... exec-out screencap -p` | PNG valid (header `89 50 4E 47 0D 0A 1A 0A`), contoh `beranda.png` 172.953 bytes |
| UI hierarchy | `adb -s ... shell uiautomator dump /sdcard/window_dump.xml` + `exec-out cat` | 82 node Beranda, 57 node Chart Probe; MIUI mencetak stack trace `ThemeCompatibilityLoader` ke stderr tetapi dump tetap berhasil (exit 0) |
| App-scoped logcat | `adb -s ... logcat -d --pid=<pid Expo Go>` | 0 error pada semua run |
| App launch / deep link | `adb -s ... shell am start -W -a android.intent.action.VIEW -d "exp://192.168.18.21:8081" host.exp.exponent` | `Status: ok`, `TotalTime: 516` (COLD) |
| Ubah & pulihkan font scale | `settings put system font_scale 1.3/1.6/2.0` lalu `1.0` | terverifikasi; Expo Go reload experience saat berubah |
| Ubah & pulihkan density | `wm density 320` lalu `wm density 256` | terverifikasi; akhir: `Override density: 256` |
| Force-stop untuk reset state dev | `am force-stop host.exp.exponent` | data in-memory (memory adapter) hilang, bukan `pm clear`; tidak menghapus data pengguna |

## 3. Proof of Concept (ADB + Expo Go)

Runner: `mobile/e2e/flows/smoke.mjs`
Report JSON: `.scratch/adb-qa/reports/smoke-report.json`
Ringkasan: **10 PASS, 0 FAIL, 3 NOT VERIFIED** (3 visual diinspeksi Hermes: PASS)

| ID | Langkah PoC | Status otomatis | Bukti |
| --- | --- | --- | --- |
| POC-01 | Perangkat + Expo Go siap | **PASS** | `Xiaomi Redmi 10C (220333QAG), Android 13 (SDK 33), Expo Go 58.0.7 (versionCode 471) paket host.exp.exponent, layar 720x1650 px, density 256, font_scale 1.0` |
| POC-02 | Buka ManxTask via Expo Go + deep link Metro | **PASS** | `am start` output `Status: ok | LaunchState: COLD | Activity: host.exp.exponent/.experience.ExperienceActivity | TotalTime: 516`; Beranda tampil |
| POC-02b | Metro terbaru merespons | **PASS** | `/status` HTTP 200 `packager-status:running`; manifest HTTP 200 `runtimeVersion: exposdk:58.0.0` |
| POC-03 | Screenshot Beranda | **PASS** | `.scratch/adb-qa/screenshots/beranda.png` (172.953 bytes, sha256 `f5ef2e760e7bc1fc...`) |
| POC-04 | Baca UI hierarchy Beranda | **PASS** | 82 node; teks utama (`Ringkasan keuangan`, `Saldo total`, `Beranda`, `Tugas`, `Jadwal`, `Uang`, `Tambah catatan`, `Pengguna Development`) ditemukan; `.scratch/adb-qa/hierarchy/beranda.xml` |
| POC-05 | Buka Pengaturan | **PASS** | Layar `Profil dan pengaturan`; `Tema aktif: dark (preferensi: system)`; menu `Akun pengembangan`, `Kelola mata pelajaran` ada |
| POC-06 | Buka Chart Probe | **PASS** | Layar `Probe grafik`: `Probe A: React Native View`, `Probe B: Svg Circle`, `Probe C: Donut 50/30/20`, `Total`, `Rp100.000`, `Ukuran terukur: 200 x 100 dp`, `120 x 120 dp`, `160 x 160 dp` |
| POC-07A/B/C | Screenshot Probe A, B, C | **NOT VERIFIED otomatis -> Visual inspection PASS** | `probe-top.png`; crop aktual: `probe-a.png`, `probe-b.png`, `probe-c.png` |
| POC-08 | testID tersedia | **PASS** | `resource-id probe-a-view: 320x160px at (32,479)` (200x100 dp), `probe-b-wrapper: 192x192px at (32,810)` (120x120 dp), `probe-c-donut: 256x256px at (232,1172)` (160x160 dp), density 256 |
| POC-08b | Tidak ada elemen keluar layar | **PASS** | Semua node dalam 0..720 px |
| POC-09 | Runtime error aplikasi | **PASS** | 0 error logcat PID 16896 sejak `12-26 18:22:30.000`; `.scratch/adb-qa/logs/smoke-logcat.txt` |

Bukti visual Probe:
- Probe A: dua batang vertikal di kotak 200x100 dp, hijau lebih tinggi (80 dp), biru lebih pendek (40 dp).
- Probe B: cincin/lingkaran biru bergaris tebal tanpa isi, 120x120 dp.
- Probe C: donut 3 segmen 50/30/20 dengan teks `Total` dan `Rp100.000` di tengah, 160x160 dp.

Catatan: overlay bulat bertuliskan "Tools" + ikon gerigi muncul di screenshot. Node-nya ber-class `android.widget.ImageView`, `package="host.exp.exponent"`, `content-desc="Tools"`; string `Tools` tidak ada di `mobile/src`. Ini overlay dev menu Expo Go, bukan bagian UI ManxTask.

## 4. Automated Physical QA M4C.2

Runner: `mobile/e2e/flows/m4c-chart.mjs`
Semua data uji memakai akun development memory (`Pengguna Development`) yang terisolasi; state di-reset dengan `am force-stop host.exp.exponent` (aplikasi memakai memory adapter, data hilang saat aplikasi ditutup) dan fixture grafik dimuat lewat UI.

### 4.1 Ringkasan per suite

| Suite | Perintah | PASS | FAIL | NOT VERIFIED (visual) | Report JSON |
| --- | --- | --- | --- | --- | --- |
| fixture (13 item QA + screenshot) | `--suite=fixture` | 24 | 0 | 3 | `m4c-chart-fixture-report.json` |
| theme (light/dark) | `--suite=theme` | 6 | 0 | 2 | `m4c-chart-theme-report.json` |
| archive (QA-11) | `--suite=archive` | 2 | 0 | 1 | `m4c-chart-archive-report.json` |
| rename (QA-12) | `--suite=rename` | 3 | 0 | 1 | `m4c-chart-rename-report.json` |
| font 1.3 | `--suite=font --scale=1.3` | 6 | 0 | 1 | `m4c-chart-font-130-report.json` |
| font 1.6 | `--suite=font --scale=1.6` | 6 | 0 | 1 | `m4c-chart-font-160-report.json` |
| font 2.0 | `--suite=font --scale=2.0` | 6 | 0 | 1 | `m4c-chart-font-200-report.json` |
| many-categories | `--suite=many-categories` | 2 | 0 | 0 | `m4c-chart-many-categories-report.json` |
| many-transactions | `--suite=many-transactions` | 5 | 0 | 1 | `m4c-chart-many-transactions-report.json` |
| long (nominal maksimum) | `--suite=long` | 8 | 0 | 1 | `m4c-chart-long-report.json` |
| density (360 dp) | `--suite=density` | 5 | 0 | 1 | `m4c-chart-density-report.json` |
| **Total** | | **83** | **0** | **16** | |

Setiap run M4C juga menjalankan `RT-01-RUNTIME` (logcat app-scoped) dan semuanya PASS (0 error). Total keseluruhan termasuk smoke PoC: **89 PASS, 0 FAIL, 17 NOT VERIFIED** sebelum duplikat report dihapus; setelah report duplikat `m4c-chart-font-report.json` dihapus: **83 PASS, 0 FAIL, 16 NOT VERIFIED**.

### 4.2 Verifikasi nilai expected fixture M4C.2 (suite `fixture`)

Fixture dimuat lewat UI: Profil/Pengaturan -> Diagnostik pengembangan -> "Muat fixture grafik M4C (dev)" -> dialog -> "MUAT FIXTURE GRAFIK". Snackbar terverifikasi:
`Fixture grafik M4C dimuat untuk November 2026 (10 entri + saldo awal). Buka Laporan bulanan lalu pilih November 2026. Semua bertanda Contoh.`

| Nilai expected | Hasil aktual di perangkat | Status |
| --- | --- | --- |
| Pemasukan Rp500.000 | `Pemasukan periode` -> `+Rp500.000`; legend `Pemasukan Rp500.000`; list `1–7 Nov: Pemasukan Rp500.000 • Pengeluaran Rp0` | **PASS** |
| Pengeluaran Rp100.000 | `Pengeluaran periode` -> `-Rp100.000`; legend `Pengeluaran Rp100.000`; list minggu 2/3/4 = Rp50.000/Rp30.000/Rp20.000 | **PASS** |
| Arus kas bersih Rp400.000 | `Selisih bersih (net cash flow)` -> `+Rp400.000`; penjelasan `(Rp500.000 - Rp100.000)` | **PASS** |
| Anggaran Rp200.000 | `Anggaran November 2026`, `Batas anggaran` -> `Rp200.000`, status `Dalam anggaran` | **PASS** |
| Budget usage 50% | `Terpakai` -> `50%`, `dari Rp200.000`, `Terpakai` -> `Rp100.000`, `Sisa anggaran` -> `Rp100.000`, `Sisa anggaran Rp100.000 dengan 50% terpakai.`, desc `Persentase pemakaian anggaran 50%` | **PASS** |
| Makanan Rp50.000 / 50% | desc `Makanan: Rp50.000, 50% dari total pengeluaran` | **PASS** |
| Transportasi Rp30.000 / 30% | desc `Transportasi: Rp30.000, 30% dari total pengeluaran` | **PASS** |
| Pendidikan Rp20.000 / 20% | desc `Pendidikan: Rp20.000, 20% dari total pengeluaran` | **PASS** |
| Transfer internal Rp25.000 tidak dihitung | Laporan: `4 transaksi periode ini.`; total hanya 500.000/100.000; `Selisih bersih = pemasukan periode - pengeluaran periode (Rp500.000 - Rp100.000)` | **PASS** |
| Saldo fixture (dashboard Uang) | `Rp900.000`, `Cash Rp105.000`, `Cashless Rp795.000` | **PASS** |

### 4.3 Checklist 13 pending physical QA (QA-01..QA-13)

| # | Skenario | Status otomatis | Bukti / catatan |
| --- | --- | --- | --- |
| 1 | Grafik pemasukan sesuai transaksi aktual | **PASS** | `QA-01`: `Pemasukan Rp500.000`, `1–7 Nov: Pemasukan Rp500.000 • Pengeluaran Rp0`, desc grafik `Total pemasukan Rp500.000`; screenshot `report-nov-chart.png` |
| 2 | Grafik pengeluaran sesuai transaksi aktual | **PASS** | `QA-02`: `Pengeluaran Rp100.000`, list minggu `8–14` Rp50.000, `15–21` Rp30.000, `22–28` Rp20.000; screenshot `report-nov-chart.png` |
| 3 | Pengelompokan grafik mingguan benar | **PASS** | `QA-03`: sumbu X `1–7`, `8–14`, `15–21`, `22–28`, `29–30`; 5 baris list `1–7 Nov` ... `29–30 Nov` |
| 4 | Label grafik dapat dibaca | **PASS** | `QA-04`: `Rp500 rb`, `Rp375 rb`, `Rp250 rb`, `Rp125 rb`, `Rp0`; `Tanggal dalam November 2026 (per minggu)`; `Skala sumbu Y maksimum Rp500.000. Angka pasti per minggu:` |
| 5 | Grafik periode kosong tidak crash | **PASS** | `QA-05`: periode Desember 2026: `Belum ada aktivitas pada Desember 2026`, `Belum ada pengeluaran`, `Belum ada anggaran untuk Desember 2026...`, tidak ada NaN/Infinity; screenshot `report-dec-empty-chart.png`, `report-dec-empty-donut.png` |
| 6 | Breakdown kategori tampil | **PASS** | `QA-06`: `Pengeluaran per kategori`, `Total pengeluaran` `Rp100.000`, desc `Donut distribusi pengeluaran November 2026. Total Rp100.000. Makanan Rp50.000 (50%), Transportasi Rp30.000 (30%), Pendidikan Rp20.000 (20%).`; `Diagnostik dev: donut 220 dp, 3 segmen.`; screenshot `report-nov-donut.png`, `report-nov-total.png` |
| 7 | Nominal masing-masing kategori benar | **PASS** | `QA-07`: desc tiga baris kategori sesuai |
| 8 | Persentase kategori benar | **PASS** | `QA-08`: `50% dari total pengeluaran`, `30% dari total pengeluaran`, `20% dari total pengeluaran` |
| 9 | Kategori diurutkan berdasarkan pengeluaran terbesar | **PASS** | `QA-09`: urutan Makanan -> Transportasi -> Pendidikan dalam satu snapshot |
| 10 | Jumlah nominal seluruh kategori sesuai total pengeluaran | **PASS** | `QA-10`: `Total pengeluaran` `Rp100.000`, `Pengeluaran periode` `-Rp100.000`, `4 transaksi periode ini.`; 50.000 + 30.000 + 20.000 = 100.000 |
| 11 | Kategori arsip tetap muncul pada laporan historis | **PASS** | suite `archive` `QA-11`: setelah Pendidikan diarsipkan, desc `Pendidikan (diarsipkan): Rp20.000, 20% dari total pengeluaran`; donut desc memuat `Pendidikan (diarsipkan) Rp20.000 (20%)`; total tetap Rp100.000; screenshot `report-nov-archived-donut.png` |
| 12 | Perubahan nama kategori tercermin pada laporan | **PASS** | suite `rename` `QA-12`: input `Makanan & Minuman` terketik, desc `Makanan & Minuman: Rp50.000, 50% dari total pengeluaran`; total tetap Rp100.000; screenshot `report-nov-renamed-donut.png` |
| 13 | Grafik tidak menampilkan NaN atau Infinity | **PASS** | `QA-13` / `QA-13-EMPTY` / `VR-06-NAN` / `VR-08-NAN`: tidak ada teks `NaN` atau `Infinity` pada semua dump. Sub-kasus **edit lintas bulan** belum diotomatiskan (lihat bagian 8) |

Catatan nilai item #4: pada laporan November 2026 urutan visual sumbu Y dari atas adalah `Rp500 rb`, `Rp375 rb`, `Rp250 rb`, `Rp125 rb`, `Rp0` (kode merender ticks terbalik dari nilai ascending), sesuai expected.

### 4.4 Check tambahan yang dijalankan otomatis

- `EXP-01`: 16 teks anggaran/ringkasan fixture (lihat tabel 4.2) - PASS.
- `EXP-02`, `EXP-02b..f`: pasangan label/nilai (`Pemasukan periode` -> `+Rp500.000`, `Pengeluaran periode` -> `-Rp100.000`, `Selisih bersih (net cash flow)` -> `+Rp400.000`, `Batas anggaran` -> `Rp200.000`, `Terpakai` -> `Rp100.000`, `Sisa anggaran` -> `Rp100.000`) - semua PASS.
- `EXP-03`: resource-id `financial-trend-chart` dan `category-breakdown-chart` ditemukan di hierarchy - PASS.
- `VR-10-BOUNDS`: semua node laporan November dalam lebar layar 720 px - PASS.
- Suite `theme`:
  - `VR-03-THEME` PASS: `Tema aktif: light (preferensi: light)`; `VR-03-TEXT` PASS (`Laporan November 2026`, `+Rp500.000`).
  - `VR-04-THEME` PASS: `Tema aktif: dark (preferensi: dark)`; `VR-04-TEXT` PASS.
  - `VR-THEME-RESTORE` PASS: kembali ke preferensi sistem.
- Suite `font` (1.3, 1.6, 2.0):
  - `VR-05-SCALE-*` PASS: `settings get system font_scale` sesuai.
  - `VR-05-TEXT-*` PASS: 12 teks laporan lengkap (termasuk `Makanan: Rp50.000, 50% dari total pengeluaran`, `Diagnostik dev: donut 220 dp, 3 segmen.`).
  - `VR-05-TICKS-*` PASS: `Rp375 rb` dan `Rp125 rb` tidak ada (3 tick Y: `Rp500 rb`, `Rp250 rb`, `Rp0`) saat fontScale > 1.
  - `VR-05-BOUNDS-*` PASS: tidak ada node keluar lebar layar 720 px.
  - `VR-05-RESTORE` PASS: font scale kembali `1.0`.
- Suite `long`:
  - Nominal uji `1000000000000` = `MAX_AMOUNT_MINOR` (`src/core/money.ts:6` = `1_000_000_000_000`; `parseAmount` menerima `value <= MAX_AMOUNT_MINOR`; `validateAmountMinor` sama; `financialAggregateError` mensyaratkan safe integer - 1e12 safe).
  - `VR-06-VALUE` PASS: `+Rp1.000.000.000.000`, `-Rp0`, `Pemasukan Rp1.000.000.000.000`, `Rp1 T`, `Rp750 M`, `Rp500 M`, `Rp250 M`, `Rp0`.
  - `VR-06-AXIS` PASS, `VR-06-MAX` PASS, `VR-06-INCOME` PASS, `VR-06-NET` PASS, `VR-06-NAN` PASS, `VR-06-BOUNDS` PASS.
- Suite `many-categories` + `many-transactions`:
  - `VR-08-CATEGORIES` PASS: 7 kategori tambahan (`Uji A`..`Uji G`) tersimpan.
  - `VR-08-TOTAL` PASS: `Total pengeluaran` `Rp70.000`, `-Rp70.000`, `Diagnostik dev: donut 220 dp, 7 segmen.`
  - `VR-08-LEGEND` PASS: ketujuh desc `Uji X: Rp10.000, 14,29% dari total pengeluaran`.
  - `VR-08-NAN` PASS, `VR-08-BOUNDS` PASS.
- Suite `density`:
  - `VR-10-DENSITY` PASS: `wm density 320` -> lebar 720 px = 360 dp.
  - `VR-10-TEXT` PASS: laporan November lengkap pada 360 dp.
  - `VR-10-BOUNDS` PASS: tidak ada node keluar lebar layar.
  - `VR-10-RESTORE` PASS: density kembali ke override `256`.

## 5. Visual Verification Results (Hermes vision)

Semua screenshot yang disebut di bawah adalah file PNG aktual dari perangkat (`adb exec-out screencap -p`), bukan gambar sintetis. `probe-a.png`/`probe-b.png`/`probe-c.png` adalah crop dari `probe-top.png` (screenshot perangkat yang sama).

### 5.1 Probe A, B, C (PoC)

| Item | Hasil visual | Catatan |
| --- | --- | --- |
| POC-07A Probe A | **PASS** | Dua batang vertikal di kotak 200x100 dp: hijau lebih tinggi (80 dp), biru lebih rendah (40 dp); teks `Ukuran terukur: 200 x 100 dp` |
| POC-07B Probe B | **PASS** | Cincin biru bergaris tebal tanpa isi; `Ukuran terukur: 120 x 120 dp` |
| POC-07C Probe C | **PASS** | Donut 3 segmen biru/hijau/kuning proporsi 50/30/20, `Total` dan `Rp100.000` di tengah; `Ukuran terukur: 160 x 160 dp` |

### 5.2 10 Targeted Visual Regression QA

| # | Item | Hasil visual | Bukti | Catatan temuan |
| --- | --- | --- | --- | --- |
| 1 | Grouped vertical bar chart | **PASS** | `report-nov-chart.png`, `report-nov-light-chart.png`, `report-nov-dark-chart.png` | Bar vertikal berpasangan per minggu: hijau minggu 1-7 = Rp500 rb; biru 8-14, 15-21, 22-28 pendek; 29-30 kosong. Minggu bernilai 0 tidak terlihat tingginya (0 px), wajar |
| 2 | Donut chart | **PASS** | `report-nov-donut.png`, `report-nov-total.png`, `report-nov-light-donut.png`, `report-nov-dark-donut.png` | 3 segmen 50/30/20, total Rp100.000 di tengah; legenda lengkap terlihat pada `report-nov-total.png` (pada `report-nov-donut.png` baru baris Makanan yang muat di layar) |
| 3 | Light mode | **PASS** | `report-nov-light-top.png`, `report-nov-light-budget.png`, `report-nov-light-chart.png`, `report-nov-light-donut.png` | Latar putih, teks gelap, bar hijau/biru, progress bar biru 50%, donut tampil. Catatan minor: grid line dan teks sekunder abu-abu muda tampak tipis (tetapi masih terbaca) |
| 4 | Dark mode | **PASS** | `report-nov-dark-chart.png`, `report-nov-dark-donut.png`, `report-nov-dark-top.png`, `report-nov-dark-budget.png` | Latar navy, bar hijau terang/biru terang, sumbu dan legend terbaca, tidak ada teks gelap di atas gelap |
| 5 | Font scaling 100/130/160/200% | **PASS dengan temuan** | `font-130-*`, `font-160-*`, `font-200-*`, plus `report-nov-*` (100%) | 3 tick Y benar di 130/160/200; tidak ada horizontal overflow (bounds check). **Temuan F-01/F-02**: nominal ter-wrap di tengah angka; pada 160% label X `22–28`/`29–30` terpecah 2 baris; pada 200% label Y terpecah 3 baris (`Rp5`/`00`/`rb`) dan label X menyatu (`8–1415–22`). Semua digit tetap ada, tanpa truncation/ellipsis |
| 6 | Nominal panjang | **PASS dengan temuan** | `long-nominal-top.png`, `long-nominal-chart.png` | Sumbu Y `Rp1 T`, `Rp750 M`, `Rp500 M`, `Rp250 M`, `Rp0`; bar hijau minggu 22–28; daftar `22–28 Des: Pemasukan Rp1.000.000.000.000 • Pengeluaran Rp0`. **Temuan F-04**: baris `Selisih bersih` ter-wrap `+Rp1.000.000.000.` / `000` (dua baris) |
| 7 | Empty chart | **PASS** | `report-dec-empty-chart.png`, `report-dec-empty-donut.png` | Teks empty state grafik dan donut tampil, tanpa NaN/Infinity/bar aneh |
| 8 | Banyak kategori | **PASS** | `many-categories-top.png`, `many-categories-chart.png`, `many-categories-donut.png` | Donut 7 segmen Rp70.000; legenda 3 baris per layar (scroll); warna ke-7 (Uji G) berulang dari palet 6 warna; total `Rp70.000` |
| 9 | Scroll | **PASS** | `report-nov-top.png` ... `report-nov-total.png`; `collectScroll` mencapai akhir (4 snapshot) | Semua kartu sampai `Diagnostik dev: donut 220 dp, 3 segmen.` tercapai |
| 10 | Layar Redmi 10C 360 dp | **PASS dengan temuan** | `density-360-top.png`, `density-360-chart.png`, `density-360-donut.png` | Tidak ada horizontal overflow; chart tidak bertabrakan. **Temuan F-03**: `Selisih bersih` `+Rp400.000` ter-wrap `+Rp400.0` / `00` pada lebar 360 dp density 320 |

### 5.3 Temuan visual (tidak memblokir otomatis, perlu keputusan)

- **F-01 (minor)**: Nominal ringkasan ter-wrap di tengah angka saat font scale >= 1.3 pada lebar 450 dp (dan font 1.0 pada 360 dp): `+Rp400.0` / `00`, `+Rp500.00` / `0`, `-Rp100.00` / `0`; pada font 2.0 teks tengah donut `Total pengeluaran` pecah `Total pengel` / `uaran` dan `Rp100.00` / `0`. Tidak ada karakter hilang / ellipsis; hanya pemenggalan baris.
- **F-02 (moderate pada 200%)**: Pada font scale 2.0, label sumbu X grafik mingguan saling menempel (`8–1415–22`) dan label sumbu Y terpecah tiga baris (`Rp5`/`00`/`rb`). Pada 1.3 masih terbaca; pada 1.6 label X terakhir terpecah dua baris. Tidak ada horizontal overflow (semua bounds <= 720 px).
- **F-03 (minor)**: Pada lebar 360 dp (density fisik 320), baris `Selisih bersih (net cash flow)` memecah nominal `+Rp400.0` / `00`. Tanpa horizontal overflow.
- **F-04 (minor)**: Pada nominal maksimum `Rp1.000.000.000.000`, baris `Selisih bersih` memecah nominal menjadi dua baris; baris `Pemasukan periode` dan daftar mingguan tetap utuh.
- **F-05 (lingkungan, bukan aplikasi)**: Overlay Expo Go `Tools` + ikon gerigi (`package="host.exp.exponent"`) muncul di screenshot dan kadang menimpa banner/teks. String `Tools` tidak ada di `mobile/src`.
- **F-06 (minor)**: Pada light mode, grid line dan teks sekunder abu-abu muda tampak tipis. Tidak dilakukan pengukuran rasio kontras numerik pada screenshot.

Tidak ada perubahan source code untuk temuan di atas (constraint: jangan ubah production source tanpa bukti bug baru).

## 6. Screenshot Evidence Paths

Semua file berada di `D:\ManxTask\.scratch\adb-qa\screenshots\` (folder `.scratch/` di-gitignore, tidak di-commit):

- `beranda.png` - Beranda PoC (dark/system)
- `probe-top.png` - Chart Probe lengkap (Probe A, B, C satu viewport)
- `probe-a.png`, `probe-b.png`, `probe-c.png` - crop aktual dari `probe-top.png` untuk Probe A/B/C
- `report-nov-top.png` - Laporan November 2026: ringkasan + awal anggaran (dark/system)
- `report-nov-budget.png` - Kartu Anggaran November 2026 (50%, progress bar)
- `report-nov-chart.png` - Grouped vertical bar chart November 2026
- `report-nov-donut.png` - Donut chart + awal legenda
- `report-nov-total.png` - Legenda lengkap + Total pengeluaran Rp100.000 + diagnostik donut
- `report-nov-light-top.png`, `report-nov-light-budget.png`, `report-nov-light-chart.png`, `report-nov-light-donut.png`, `report-nov-light-total.png` - Light mode
- `report-nov-dark-top.png`, `report-nov-dark-budget.png`, `report-nov-dark-chart.png`, `report-nov-dark-donut.png`, `report-nov-dark-total.png` - Dark mode
- `report-dec-empty-chart.png`, `report-dec-empty-donut.png` - Empty state Desember 2026
- `report-nov-archived-donut.png` - QA-11 (Pendidikan diarsipkan)
- `report-nov-renamed-donut.png` - QA-12 (Makanan & Minuman)
- `font-130-top.png`, `font-130-chart.png`, `font-130-donut.png` - Font scale 1.3
- `font-160-top.png`, `font-160-chart.png`, `font-160-donut.png` - Font scale 1.6
- `font-200-top.png`, `font-200-chart.png`, `font-200-donut.png` - Font scale 2.0
- `many-categories-top.png`, `many-categories-chart.png`, `many-categories-donut.png` - 7 kategori tambahan / 7 transaksi / Rp70.000
- `long-nominal-top.png`, `long-nominal-chart.png` - Pemasukan Rp1.000.000.000.000 (MAX_AMOUNT_MINOR)
- `density-360-top.png`, `density-360-chart.png`, `density-360-donut.png` - Lebar 360 dp (density 320)

Total: 41 file screenshot.

Hierarchy XML: `D:\ManxTask\.scratch\adb-qa\hierarchy\` (66 file), termasuk `beranda.xml`, `probe.xml`, `fixture-snackbar.xml`, `report-dec-empty-*.xml`, `report-nov-*.xml`, `report-nov-archived-*.xml`, `report-nov-renamed-*.xml`, `font-130/160/200-report-*.xml`, `many-categories-*.xml`, `long-nominal-report-*.xml`, `density-360-report-*.xml`.

## 7. Runtime Error Findings

- Total error runtime aplikasi: **0**.
- Metode: `adb -s 192.168.18.10:41945 logcat -d -T '<waktu mulai run>' --pid=<pid Expo Go>`; filter pola `FATAL EXCEPTION`, `AndroidRuntime`, `Unable to load script`, `JSApplicationIllegalArgumentException`, `ReactNativeJS.*(Error|TypeError|ReferenceError|SyntaxError|RangeError)`, `E ReactNative`, `E ExpoModulesCore`.
- Log tersimpan:
  - `.scratch/adb-qa/logs/smoke-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-fixture-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-theme-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-archive-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-rename-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-font-logcat.txt` (dipakai bersama oleh run font; nama berbasis suite)
  - `.scratch/adb-qa/logs/m4c-many-categories-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-many-transactions-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-long-logcat.txt`
  - `.scratch/adb-qa/logs/m4c-density-logcat.txt`
- Metro log tidak menunjukkan WARN/ERROR; bundling Android berhasil (`Android Bundled 9577ms node_modules\expo-router\entry.js (1554 modules)`).
- Catatan: `uiautomator dump` di MIUI mencetak stack trace `java.io.FileNotFoundException: /data/system/theme_config/theme_compatibility.xml` ke stderr, namun dump tetap berhasil (exit 0). Ini noise MIUI, bukan error aplikasi.

## 8. Manual Verification yang Masih Diperlukan

1. **Konfirmasi pengguna / architectural review untuk M4C**: status M4C tetap **WAITING USER VERIFICATION / NO-GO FOR FINAL APPROVAL**. Hasil otomatis + inspeksi visual Hermes di atas belum menggantikan konfirmasi penerimaan pengguna.
2. **QA-13 sub-kasus edit lintas bulan**: belum diotomatiskan karena membutuhkan interaksi date picker native; verifikasi manual saat pengguna mengedit transaksi lintas bulan.
3. **Keputusan atas temuan visual F-01..F-04**: apakah wrapping nominal di tengah angka pada font >= 1.3, lebar 360 dp, dan nominal maksimum perlu diperbaiki (butuh approval karena menyentuh production UI).
4. **Review screenshot oleh manusia** (opsional, bila dianggap perlu).
5. **Disconnect / revoke Wireless Debugging** setelah QA selesai (lihat bagian 12).

## 9. Automation Coverage

| Aktivitas | Otomatis? | Keterangan |
| --- | --- | --- |
| Instalasi Platform-Tools | Sebagian (winget) | Perintah dijalankan sekali; verifikasi `adb version` manual |
| Pairing Wireless Debugging | **Tidak** | Perlu dialog di HP (kode 6 digit); `adb pair` dijalankan interaktif dan kode tidak disimpan |
| Koneksi/perangkat | Ya | `adb devices -l`, `resolveSerial` otomatis memilih transport `IP:port` |
| Reset state uji | Ya | `am force-stop host.exp.exponent` (memory adapter) |
| Load fixture grafik | Ya | Navigasi UI + dialog konfirmasi + verifikasi snackbar |
| Navigasi & input form | Ya | Tab, tombol, EditText, BottomSheet, Alert, keyboard hide |
| Assertion data/nilai pada layar | Ya | 83 assertion otomatis terhadap hierarchy |
| Screenshot evidence | Ya | 41 PNG dari `screencap -p` |
| Deteksi crash / error runtime | Ya | logcat app-scoped per suite |
| Perubahan font scale & density | Ya + restore | `settings put system font_scale`, `wm density` |
| Penilaian visual screenshot | **Tidak oleh runner** | Diinspeksi Hermes vision; status runner = NOT VERIFIED |
| Edit lintas bulan / date picker | **Tidak** | Manual |

## 10. Known Limitations

- Aplikasi mode development memakai memory adapter: setiap `force-stop`, perubahan `font_scale`, atau perubahan `wm density` me-reload Expo Go dan menghapus data in-memory. Runner selalu memuat ulang fixture setelah perubahan tersebut.
- `uiautomator dump` hanya memuat node yang sedang ter-render; elemen yang sangat tinggi/terpotong dilaporkan dengan bounds terpotong. Runner mengumpulkan teks lintas scroll dan memeriksa bounds terhadap lebar layar.
- Dua transport ADB untuk perangkat yang sama muncul di `adb devices -l` (manual `192.168.18.10:41945` dan mDNS `adb-ea9d5e31-gWjxXM._adb-tls-connect._tcp`); runner memakai serial eksplisit.
- Overlay Expo Go "Tools" + gear selalu muncul pada screenshot (bukan UI ManxTask).
- Inspeksi visual dilakukan oleh Hermes vision, bukan reviewer manusia.
- `npm audit` mobile tidak dijalankan ulang pada sesi ini (tidak ada perubahan dependency); status Opsi C tetap seperti `PHASE6A_M4C_SECURITY_REVIEW.md` (7 findings transitive: 5 moderate, 2 high; bundle production tidak memuat paket terdampak).
- Test web/mobile unit regression tidak dijalankan ulang pada sesi ini karena tidak ada perubahan source; angka terakhir tetap dari `PHASE6A_M4C_RENDERING_FIX_REPORT.md` (web 69/69, mobile 127/127, auth 15/15, smoke 14/14, Expo Doctor 20/20, Android export exit 0).

## 11. Rekomendasi Framework Lanjutan

Kondisi saat ini (hasil audit, **belum ada instalasi tambahan** kecuali Platform-Tools yang disetujui):

- `adb`: sudah terpasang (37.0.4).
- Java/JDK: tidak ada.
- Maestro, Appium, scrcpy, WSL, emulator: tidak ada.
- `winget` tersedia (v1.30.320); `dl.google.com` dan `api.github.com` dapat diakses.
- Redmi 10C (Android 13) mendukung Wireless debugging (Android 11+).

Rekomendasi:

1. **Pertahankan runner ADB + Node built-in (sudah ada di `mobile/e2e/`)** sebagai jalur utama. Tidak perlu dependency npm, ringan, deterministik, dan sudah menghasilkan 83 assertion + 41 screenshot.
2. Bila diinginkan flow deklaratif berbasis YAML: **Maestro CLI** tersedia untuk Windows melalui release zip GitHub, membutuhkan **Java 17+** (`Microsoft.OpenJDK.17` 17.0.21.103 tersedia di winget) dan `adb` di PATH. Dapat menguji Expo Go dengan `appId: host.exp.exponent` dan `openLink: exp://192.168.18.21:8081`. Belum dipasang.
3. **Appium + UiAutomator2** juga kompatibel dengan Windows (Node sudah ada), tetapi membutuhkan JDK 9+/17, `ANDROID_HOME`, platform-tools, server Appium, dan driver. Cocok hanya jika perlu assertion WebDriver terprogram. Belum dipasang.
4. **Detox tidak direkomendasikan** untuk jalur Expo Go karena membutuhkan native build/APK, Android SDK/Gradle, dan JDK.
5. Untuk ADB Wireless, kebutuhan minimal saat ini sudah terpenuhi: Android SDK Platform-Tools saja (tanpa Android Studio/emulator/JDK).

Tidak ada tools tambahan yang dipasang menunggu persetujuan pengguna.

## 12. Security and Privacy

- ADB hanya mengakses Expo Go (`host.exp.exponent`) dan aplikasi ManxTask.
- Tidak membaca pesan, kontak, galeri, atau aplikasi pribadi; logcat dibatasi `--pid` proses Expo Go.
- Tidak melakukan root; tidak mengubah pengaturan keamanan perangkat.
- Tidak menonaktifkan firewall; adb server hanya listen di `127.0.0.1:5037`, tidak diekspos ke internet.
- Pairing code tidak disimpan di command line, file, log, maupun dokumentasi.
- Seluruh screenshot/hierarchy/log/report ada di `.scratch/adb-qa/` yang di-gitignore; tidak ada screenshot yang di-commit.
- Akun pengujian adalah akun development in-memory (`Pengguna Development`, `dev@manxtask.local`); tidak ada data pribadi pengguna yang dihapus/ditimpa.
- Temporary risk acceptance Opsi C untuk `react-native-svg@15.16.0` tetap berlaku; tidak ada perubahan dependency.

**Instruksi disconnect dan revoke setelah QA selesai:**

1. Di Redmi 10C: Pengaturan -> Opsi pengembang -> Debugging nirkabel -> matikan toggle **Debugging nirkabel**.
2. Di daftar **Perangkat berpasangan** pada layar Debugging nirkabel: pilih `adb-ea9d5e31-gWjxXM` -> **Lupakan / Forget**.
3. Di PC: `adb disconnect 192.168.18.10:41945`, lalu opsional `adb kill-server` untuk menghentikan daemon ADB.

## 13. Delivery Gate & Constraints

| Kriteria | Status | Bukti |
| --- | --- | --- |
| Android SDK Platform-Tools terpasang dari sumber resmi | **PASS** | winget `Google.PlatformTools` 37.0.4, "Successfully verified installer hash", `adb version` 37.0.4-17106620 |
| `adb` dapat digunakan environment Hermes | **PASS** | `mobile/e2e/adb/device.mjs` resolve `ADB_PATH` -> PATH -> winget path; semua run berhasil |
| Wireless pairing & koneksi perangkat | **PASS** | `Successfully paired ... [guid=adb-ea9d5e31-gWjxXM]`; `adb devices -l` status `device` |
| Device authorized, Redmi 10C, Android 13, resolusi, density, Expo Go package | **PASS** | tabel bagian 2.3 |
| Screenshot, UI hierarchy, app-scoped logcat | **PASS** | bagian 2.4 |
| Proof of Concept 1-9 | **PASS otomatis, visual PASS** | bagian 3 (10 PASS, 0 FAIL, 3 visual PASS) |
| 13 pending physical QA | **PASS otomatis; 1 sub-kasus manual** | bagian 4.3; QA-13 edit lintas bulan manual |
| 10 targeted visual regression QA | **PASS visual dengan temuan F-01..F-04** | bagian 5.2 |
| Screenshot evidence | **PASS** | 41 PNG di `.scratch/adb-qa/screenshots/` |
| Test runner reusable | **PASS** | `mobile/e2e/adb/*.mjs`, `mobile/e2e/flows/*.mjs`, `mobile/e2e/README.md` |
| Metro dipertahankan | **PASS** | session `proc_698404cbf327`, node PID 20672, `exp://192.168.18.21:8081`, `packager-status:running` |
| M4C GO? | **TIDAK** | Tetap `WAITING USER VERIFICATION / NO-GO FOR FINAL APPROVAL` |
| M5 dimulai? | **TIDAK** | Tidak ada perubahan/perilaku M5 |
| Tag `phase-6a-complete`? | **TIDAK** | - |
| Push/deployment? | **TIDAK** | - |
| Source code berubah? | **TIDAK** | `git status --porcelain`: hanya `?? mobile/e2e/` dan `?? PHYSICAL_ANDROID_AUTOMATION_REPORT.md` |
| Dependency berubah? | **TIDAK** | `package.json`/`package-lock.json` tidak berubah |
| Opsi C dipertahankan? | **YA** | Tidak ada perubahan `react-native-svg@15.16.0` atau override |
| Data pengguna? | **TIDAK ADA yang dihapus** | Hanya `am force-stop host.exp.exponent` (memory dev account) |
| Pengaturan perangkat dipulihkan? | **YA** | `font_scale=1.0`; `wm density` override `256` (awal) - terverifikasi |

## 14. Evidence Index

Report JSON (`D:\ManxTask\.scratch\adb-qa\reports\`):
- `smoke-report.json` - 10 PASS, 0 FAIL, 3 NV
- `m4c-chart-fixture-report.json` - 24 PASS, 0 FAIL, 3 NV
- `m4c-chart-theme-report.json` - 6 PASS, 0 FAIL, 2 NV
- `m4c-chart-archive-report.json` - 2 PASS, 0 FAIL, 1 NV
- `m4c-chart-rename-report.json` - 3 PASS, 0 FAIL, 1 NV
- `m4c-chart-font-130-report.json` - 6 PASS, 0 FAIL, 1 NV
- `m4c-chart-font-160-report.json` - 6 PASS, 0 FAIL, 1 NV
- `m4c-chart-font-200-report.json` - 6 PASS, 0 FAIL, 1 NV
- `m4c-chart-many-categories-report.json` - 2 PASS, 0 FAIL, 0 NV
- `m4c-chart-many-transactions-report.json` - 5 PASS, 0 FAIL, 1 NV
- `m4c-chart-long-report.json` - 8 PASS, 0 FAIL, 1 NV
- `m4c-chart-density-report.json` - 5 PASS, 0 FAIL, 1 NV

Log stdout run (`.scratch/adb-qa/logs/`): `run-smoke.out`, `run-fixture.out`, `run-theme.out`, `run-archive.out`, `run-rename.out`, `run-font-160.out`, `run-font-200.out`, `run-many-categories.out`, `run-many-transactions.out`, `run-long.out`, `run-density.out`. (Stdout log run font 1.3 tidak dipertahankan; report JSON font 1.3 tetap tersedia.)

Documentasi runner: `mobile/e2e/README.md`.

Kesimpulan: seluruh implementasi dan verifikasi otomatis physical Android QA M4C.2 selesai dengan 0 FAIL, bukti screenshot aktual tersedia, dan tidak ada runtime error. Status M4C tetap **WAITING USER VERIFICATION / NO-GO FOR FINAL APPROVAL** sampai pengguna/architectural review menyetujui hasil QA dan temuan visual; M5 tidak dimulai.

## 15. Pembaruan setelah laporan ini - M4C.3 dan MuMuPlayer (26 Desember 2026)

Laporan physical di atas tidak diubah. Setelah laporan ini dibuat:

- Ditemukan temuan visual F-01..F-04 (nominal ter-wrap di tengah angka pada font >= 1.3 / 360 dp, pusat donut ter-wrap, label sumbu X/Y bertumpuk pada font 200%, nominal maksimum ter-wrap dua baris). Perbaikan accessibility M4C.3 diterapkan pada `mobile/src/theme/responsive.ts`, `MonthlyReportSummary.tsx`, `BudgetProgressCard.tsx`, `CategoryBreakdownChart.tsx`, `CategoryBreakdownRow.tsx`, `FinancialTrendChart.tsx`, `WalletBalanceCard.tsx`, dan `mobile/src/app/(tabs)/money.tsx`. Detail: `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`.
- Primary QA device dipindahkan ke **MuMuPlayer** (`127.0.0.1:16384`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp, Expo Go 58.0.7). Detail environment dan PoC: `MUMUPLAYER_QA_INTEGRATION_REPORT.md`.
- Runner ADB sekarang mendukung `--serial=`/`ANDROID_SERIAL`, `deviceType` (`emulator`/`physical`), identitas emulator, `git` snapshot (`head`, `dirty`, `statusShort`, `diffSha256`), evidence run-scoped `runs/<deviceType>/<runId>`, dan parameter launcher resmi Expo SDK 58 untuk menyembunyikan tombol "Tools" Expo Go. Dokumentasi: `mobile/e2e/README.md`.
- Hasil emulator pada source M4C.3 final:
  - `smoke`: **10 PASS, 0 FAIL, 3 visual NV** (`smoke-2026-12-26T16-40-36-132Z.json`)
  - `m4c-chart fixture`: **24 PASS, 0 FAIL, 3 visual NV** (`m4c-chart-fixture-2026-12-26T16-48-06-596Z.json`)
  - `m4c-chart` suite lain (theme, archive, rename, many-categories, many-transactions, long, density): **31 PASS, 0 FAIL, 10 visual NV**
  - `a11y-chart` 12 case (base450, light450, f130, f160, f200, w360, w360f200, empty450, rp400k, max450, max450f200, max360f200): **142 PASS, 0 FAIL, 12 visual NV**
  - Total latest per kasus/suite: **207 PASS, 0 FAIL, 25 visual NV**; seluruh 25 item visual diinspeksi Hermes vision dan PASS dengan catatan minor.
  - Runtime error aplikasi: **0** di seluruh run final.
- Host regression final: web 69/69, mobile 127/127, Auth Emulator 15/15, node smoke 14/14, Expo Doctor 20/20, Android export exit 0, boundary 137 file 0 siklus, SVG guard 0 pelanggaran, production sourcemap 1.407 source / 113 `react-native-svg` / 0 package terdampak, web audit 0, mobile audit 7 findings (Opsi C dipertahankan).
- Status perangkat saat laporan ini diperbarui: MuMuPlayer terhubung `127.0.0.1:16384`, `font_scale=1.0`, density efektif 320 (override null), Metro session `proc_698404cbf327` (PID 20672) `exp://192.168.18.21:8081` masih berjalan. Redmi 10C tidak terjangkau; transport ADB sudah diputus tanpa menghapus pairing/data. Pengaturan terakhir Redmi yang terverifikasi sebelum offline: font_scale 1.0, density override 256.
- Rekomendasi saat ini: **M4C GO untuk development milestone** (conditional), sambil tetap memerlukan physical APK validation sebelum release. Lihat `PHASE6A_M4C_ACCESSIBILITY_REPORT.md` bagian 11.

## 16. Pembaruan M5 - Authentication UI & Branding (27 Desember 2026)

Setelah M4C.3, M5 menambahkan layar autentikasi native (`/auth/login`, `/auth/register`, `/auth/forgot-password`), branding resmi ManxTask (`BrandLogo`, `mobile/assets/branding/logo-full.png`, `logo-mark.png`), guard `Stack.Protected`, logout confirmation, session expired state, dan kartu branding di `/settings`. Development auth sekarang mulai dalam keadaan belum login (tidak auto-restore), sehingga flow automation ADB memakai `resetAppToBeranda` yang login akun development via testID.

Hasil di MuMuPlayer (primary, `127.0.0.1:16384`):
- Auth E2E (run final bersih): **38 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error (`auth-core-2026-12-27T05-32-28-734Z.json` 22 PASS; `auth-branding-2026-12-27T06-05-49-969Z.json` 16 PASS).
- Targeted regression (`regression.mjs`): **13 PASS, 0 FAIL, 0 NOT VERIFIED**, 0 runtime error (`regression-2026-12-27T05-51-54-493Z.json`).
- Post-M5 `smoke`: **10 PASS, 0 FAIL, 3 visual NV**, 0 runtime error (`smoke-2026-12-27T05-54-58-893Z.json`).
- Post-M5 `m4c-chart fixture`: **24 PASS, 0 FAIL, 3 visual NV**, 0 runtime error (`m4c-chart-fixture-2026-12-27T05-56-16-099Z.json`).
- Native smoke harness: `14 PASS, 0 FAIL dari 14 pemeriksaan` (`Hermes: true (99)`), dijalankan ulang pada source final.
- Production authentication, SQLite persistence, Firestore sync, dan Android notifications tetap belum diimplementasikan. Physical APK validation tetap release gate. Detail: `PHASE6A_M5_REPORT.md`, `BRAND_GUIDELINES.md`, `PHASE6A_FINAL_REPORT.md`.
