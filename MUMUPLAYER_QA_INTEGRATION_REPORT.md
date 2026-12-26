# MUMUPLAYER_QA_INTEGRATION_REPORT.md

- Proyek: `D:\ManxTask`
- Tanggal: 26 Desember 2026
- Branch: `phase-6a/native-ui-navigation`
- Baseline commit: `8e684c2` (`8e684c249b67e56f3d8cc5d770e3f9ae69717b8f`)
- Tanggal laporan: 26 Desember 2026
- Status: **MuMuPlayer integration GO** sebagai primary development & regression QA device. Redmi 10C tetap tercatat sebagai historical physical Android evidence. Physical APK validation tetap release gate.

Dokumen terkait:
- `PHASE6A_M4C_ACCESSIBILITY_REPORT.md` - perbaikan accessibility M4C.3, hasil regression, verification mapping 13 + 10.
- `PHYSICAL_ANDROID_AUTOMATION_REPORT.md` - laporan historical physical Android QA (Redmi 10C) dan ringkasan automation.
- `mobile/e2e/README.md` - dokumentasi runner ADB/Expo Go.
- `PHASE6A_M4C_SECURITY_REVIEW.md` - temporary risk acceptance Opsi C `react-native-svg@15.16.0`.
- `PHASE6A_M4C_RENDERING_FIX_REPORT.md` - M4C.2 chart rendering fix (historical physical verification).

## 1. Keputusan dan ruang lingkup

- MuMuPlayer menjadi **primary development and regression testing device** ManxTask.
- Redmi 10C tidak diperlukan untuk pengujian rutin; bukti physical Android sebelumnya tetap valid dan tidak diubah.
- Physical device validation tetap menjadi release gate sebelum APK final.
- Infrastruktur yang dipakai tetap **Node.js bawaan + Android SDK Platform-Tools (ADB) 37.0.4**; tidak ada framework automation baru, tidak ada dependency npm baru.
- Opsi C (temporary risk acceptance untuk advisory transitive `react-native-svg@15.16.0`) dipertahankan.
- M5 tidak dimulai; tag `phase-6a-complete` tidak dibuat; tidak ada push/deployment.

## 2. Audit environment MuMuPlayer

| Item | Nilai aktual |
| --- | --- |
| Terinstal? | Ya |
| Versi | MuMuPlayer `5.30.2.3616` (registry Uninstall `DisplayName=MuMuPlayer`) |
| Installation path | `D:\Program Files\Netease\MuMuPlayerGlobal-12.0` |
| Hypervisor | `C:\Program Files\MuMuVMMVbox` (`MuMuVMMSVC.exe`, `MuMuVMMHeadless.exe`) |
| Instance | `MuMuPlayerGlobal-12.0-0` |
| Proses berjalan | `MuMuNxMain.exe` (PID 7388), `MuMuNxDevice.exe` (PID 14508), `MuMuVMMSVC.exe` (PID 13808), `MuMuVMMHeadless.exe` (PID 12724) |
| Konfigurasi VM (`vms/MuMuPlayerGlobal-12.0-0/configs/vm_config.json`) | `cpu = "6"`, `memory = "4"` GB, GPU `Adreno (TM) 640`, phone `brand/manufacturer XiaoMi`, `model Note 9 Pro`, `miit M2007J17C`, `root false` |
| NAT / ADB port | `adb.host_port = 16384`, `guest_ip = 10.0.2.15` |
| ADB serial | `127.0.0.1:16384` |
| Perintah koneksi | `adb connect 127.0.0.1:16384` |
| Android version | 12 (API 32) |
| Build | `V417IR release-keys`, fingerprint `XiaoMi/M2007J17C/M2007J17C:12/V417IR/435:user/release-keys` |
| CPU ABI | `x86_64`; abilist `x86_64,arm64-v8a,x86,armeabi-v7a,armeabi` |
| Emulator/platform props | `ro.build.hv.platform = vbox`, `ro.hardware = XiaoMi`, `ro.serialno` kosong, `ro.product.model = M2007J17C` |
| Layar | Physical size `720x1280` px |
| Density | Physical density `320` (tidak ada override) -> lebar efektif **360 dp**, tinggi 640 dp |
| Font scale awal | setting belum terisi (`settings get system font_scale` -> `null`), nilai efektif `1.0` |
| RAM VM | `MemTotal: 4034028 kB` (~3,85 GB) |
| Disk VM | `/data` ~125 GB, terpakai 770 MB |
| Expo Go | `host.exp.exponent` `58.0.7` (versionCode 472, `minSdk 24`, `targetSdk 36`) |
| Aplikasi pihak ketiga di instance | hanya `host.exp.exponent` (tidak ada aplikasi/data pribadi pengguna) |
| Host CPU | Intel Core i5-12450H, 8 core / 12 logical processor |
| Host RAM | 7.885 MB total; sisa ~833-1.244 MB saat emulator berjalan |
| Host disk | C: 81,7 GB bebas; D: 136,1 GB bebas |
| Penggunaan proses MuMu | `MuMuVMMHeadless` ~451-530 MB working set, `MuMuNxDevice` ~52 MB, `MuMuNxMain` ~37 MB, `MuMuVMMSVC` ~11 MB |
| Virtualization | WMI melaporkan `VirtualizationFirmwareEnabled=False`, `SecondLevelAddressTranslationExtensions=False`, tetapi VM MuMu nyata berjalan (`MuMuVMMHeadless --startvm ...`); tidak ada perubahan BIOS/Hyper-V/keamanan Windows yang dilakukan |

Catatan konfigurasi:
- Rekomendasi PO 4 core / 4096 MB / FPS 30 / resolusi 720x1600 belum diterapkan karena instance sudah berjalan dengan 6 core / 4 GB / 720x1280. Tidak mengubah konfigurasi MuMuPlayer sesuai instruksi. Rekomendasi CPU 4 core, RAM 3072 MB, FPS 30 dicatat sebagai opsi optimasi mendatang.
- Karena tinggi layar MuMu 1280 px (640 dp), beberapa elemen yang pada Redmi 1650 px terlihat satu layar memerlukan scroll; runner sudah menggunakan `collectScroll` untuk teks dan memilih screenshot dari snapshot yang memuat elemen penuh.
- Lebar efektif bawaan MuMu adalah 360 dp (density 320). Case 450 dp memakai density override `256`; density override dikembalikan ke `null` setelah setiap run.

## 3. ADB integration dan identity

- Platform-Tools: Android Debug Bridge version 1.0.41, Version `37.0.4-17106620`, executable
  `C:\Users\jixxn\AppData\Local\Microsoft\WinGet\Packages\Google.PlatformTools_Microsoft.Winget.Source_8wekyb3d8bbwe\platform-tools\adb.exe`.
- `adb connect 127.0.0.1:16384` -> `connected to 127.0.0.1:16384`
- `adb devices -l`:
  `127.0.0.1:16384 device product:M2007J17C model:M2007J17C device:M2007J17C transport_id:3`
- Pembeda dari Redmi 10C:
  - Redmi: serial `192.168.18.10:41945` (offline saat migrasi), Android 13/API 33, `ro.build.hv.platform` kosong, market name `Redmi 10C`.
  - MuMu: serial `127.0.0.1:16384`, Android 12/API 32, `ro.build.hv.platform=vbox`, model `M2007J17C` (dilaporkan sebagai Xiaomi Note 9 Pro oleh konfigurasi emulator).
- Semua perintah runner memakai serial eksplisit (`-s <serial>`). `ANDROID_SERIAL` atau `--serial=<serial>` dapat dipakai untuk override.
- Regresi keamanan pemilihan perangkat: runner membaca `adb devices -l`; hanya pasangan transport `IP:port` + `adb-*. _adb-tls-connect._tcp` dengan `ro.serialno` identik non-kosong yang pernah digabung. Dua emulator dengan model/device sama tidak akan digabung; runner akan berhenti dan meminta `ANDROID_SERIAL`/`--serial`.

## 4. Kompatibilitas Expo Go SDK 58

| Pemeriksaan | Hasil |
| --- | --- |
| Android API level | API 32 >= Expo Go `minSdk 24` -> **PASS** |
| CPU ABI | `x86_64` (Expo Go native terpasang & berjalan), plus translation `arm64-v8a`/`armeabi-v7a` -> **PASS** |
| Expo Go 58.0.7 | Terpasang `host.exp.exponent` versionName `58.0.7` versionCode `472` -> **PASS** |
| Hermes JavaScript runtime | Native smoke screen: `Hermes: true (99)`, `Timezone: Asia/Jakarta` -> **PASS** |
| `react-native-svg` | Chart Probe B (`Svg` + `Circle`) dan Probe C (donut 3 segmen) tampil; report-donut berhasil dirender -> **PASS** |
| Native date/time picker | Tap field `Tanggal` di `/new/transaction` membuka `android.widget.DatePicker` (kalender Desember 2026, tombol OK) -> **PASS** |
| Expo Crypto | `nativeIdGenerator` memakai `expo-crypto` `Crypto.randomUUID()`; pembuatan kategori & transaksi lewat form berhasil di banyak run -> **PASS**. Catatan: `globalThis.crypto.randomUUID` pada runtime Expo Go MuMu dilaporkan `false` oleh smoke screen; aplikasi tidak bergantung pada global tersebut. |
| Native smoke harness | Layar `Smoke test core (dev)`: `14 PASS, 0 FAIL dari 14 pemeriksaan` -> **PASS** |

Smoke harness facts di MuMu:
`Hermes=true (99), TZ=Asia/Jakarta, Intl ok, structuredClone=true, crypto.randomUUID=false, MAX_SAFE_INTEGER=9007199254740991`

## 5. Konektivitas Metro

- Metro yang sudah berjalan dipertahankan: session `proc_698404cbf327`, node PID `20672`, `npx expo start --go --lan --clear`, port 8081, URL `exp://192.168.18.21:8081`.
- `GET http://192.168.18.21:8081/status` -> `packager-status:running`
- Manifest (`expo-platform: android`) -> `runtimeVersion: exposdk:58.0.0`, `launchAsset.url` -> `http://192.168.18.21:8081/node_modules/expo-router/entry.bundle?...`
- Dari dalam MuMu: `ping 192.168.18.21` berhasil (2,09 ms), `ping 10.0.2.2` berhasil (0,283 ms).
- `adb reverse tcp:8081 tcp:8081` tersedia dan terdaftar (`host-12 tcp:8081 tcp:8081`) sebagai fallback; run final memakai URL LAN `exp://192.168.18.21:8081`.
- Deep link yang dipakai menambahkan parameter launcher resmi Expo SDK 58:
  `?__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1`
  untuk menyembunyikan tombol mengambang Expo Go "Tools" (docs.expo.dev/debugging/tools/). Terverifikasi sebelumnya: `Tools present: False`.
- Aplikasi memuat source M4C.3 terbaru dari working tree (belum commit) termasuk `mobile/src/theme/responsive.ts` dan komponen yang diubah.

## 6. Perubahan infrastruktur automation (mobile/e2e)

Semua di `mobile/e2e/`, tanpa dependency npm baru.

- `adb/device.mjs`
  - Resolusi `adb`: `ADB_PATH` -> PATH -> lokasi winget.
  - Pemilihan perangkat: `--serial=<serial>`, `ANDROID_SERIAL`, atau otomatis hanya jika tepat satu perangkat fisik/emulator; pengelompokan dua transport satu perangkat tidak lagi berbasis `model/device` saja.
  - `deviceInfo()` melaporkan: `deviceType` (`emulator`/`physical`), `emulator` (`platform`, `instance`), `serial`, `manufacturer`, `brand`, `model`, `marketName`, `androidRelease`, `sdk`, `buildId`, `fingerprint`, `abi`, `abiList`, `wmSizeRaw`, `wmDensityRaw`, `resolution`, `density`, `fontScale`, `expoGo`, `adbTransports`.
  - `getFontScale()` menormalisasi `"null"` -> `"1.0"`; `setFontScale()` mendukung `settings delete system font_scale`.
  - `launchExpo()`/`openRoute()` menambahkan parameter launcher resmi Expo (nonaktif bila `EXPO_HIDE_DEV_MENU=0`).
- `adb/evidence.mjs`
  - Evidence run-scoped: `.scratch/adb-qa/runs/<deviceType>/<runId>/{screenshots,hierarchy,logs}` dan `.scratch/adb-qa/reports/`.
  - Report menyimpan `runId`, `deviceType`, `emulator`, `git` (`head`, `dirty`, `statusShort`, `diffSha256`), `startedAt`, `finishedAt`.
- `adb/actions.mjs`
  - `waitForNodes`, `bringIntoView` (menangani node terpotong atas/bawah), `collectScroll({ screenshotEvery })`, `scrollUpPx`, `hideKeyboard` loop.
  - `tapSelector` memposisikan elemen terpotong sebelum tap, menghindari area FAB/tab bar bawah dengan swipe lambat, dan memilih titik x fallback di luar FAB tengah.
- `adb/selectors.mjs`
  - `parseHierarchy`, selector `id`/`text`/`desc`/`class`, `textFollowedBy` memeriksa semua kemunculan label.
- `adb/assertions.mjs`
  - Status `PASS` / `FAIL` / `NOT VERIFIED`; `kind` membedakan `automated-assertion` dari `visual-inspection`.
- `adb/logs.mjs`
  - Deteksi error runtime app-scoped dari `logcat --pid` proses Expo Go.
- `flows/smoke.mjs` - PoC ADB + Expo Go (device-agnostic untuk emulator/perangkat fisik).
- `flows/m4c-chart.mjs` - suite M4C.2 (`fixture`, `theme`, `archive`, `rename`, `font --scale=...`, `many-categories`, `many-transactions`, `long`, `density`).
- `flows/a11y-chart.mjs` - 12 case M4C.3: `base450`, `light450`, `f130`, `f160`, `f200`, `w360`, `w360f200`, `empty450`, `rp400k`, `max450`, `max450f200`, `max360f200`.
- `README.md` - dokumentasi lengkap perintah, pairing port vs debugging port, `adb mdns services`, device selection, evidence layout, disconnect/revoke.

Evidence lama physical (flat `.scratch/adb-qa/{screenshots,hierarchy,logs,reports}`) dipertahankan; evidence emulator baru berada di `.scratch/adb-qa/runs/emulator/<runId>/` dan report `reports/*-<runId>.json` sehingga tidak tercampur.

## 7. Proof of Concept MuMuPlayer

Runner: `node mobile/e2e/flows/smoke.mjs --serial=127.0.0.1:16384`
Report final: `.scratch/adb-qa/reports/smoke-2026-12-26T16-40-36-132Z.json`
Hasil: **10 PASS, 0 FAIL, 3 NOT VERIFIED (visual; diinspeksi Hermes: PASS)**
Fingerprint source: `gitHead 8e684c2`, dirty, `diffSha256 ac2b7f6754645d47...`

| # | Langkah PoC | Status | Bukti |
| --- | --- | --- | --- |
| 1 | ADB connectivity check | **PASS** | `emulator (MuMuPlayerGlobal-12.0-0 (adb 127.0.0.1:16384), platform vbox): XiaoMi M2007J17C, Android 12 (SDK 32), ABI x86_64, 720x1280, density 320, Expo Go 58.0.7 (versionCode 472)` |
| 2 | Expo Go launch | **PASS** | `am start` Status ok, `LaunchState: COLD` (run 14:05: `TotalTime: 1706`), `Activity: host.exp.exponent/.experience.ExperienceActivity` |
| 3 | ManxTask Beranda | **PASS** | Teks `Ringkasan keuangan`, `Kelas berikutnya`, `Tugas terdekat`, tab `Beranda/Tugas/Jadwal/Uang`, `Tambah catatan` ditemukan |
| 4 | Screenshot capture | **PASS** | `.scratch/adb-qa/runs/emulator/2026-12-26T16-40-36-132Z/screenshots/beranda.png` (123.413 bytes, sha256 `b09d5c6657a83830...`) |
| 5 | UI hierarchy extraction | **PASS** | 62 node; `.scratch/adb-qa/runs/emulator/2026-12-26T16-40-36-132Z/hierarchy/beranda.xml` |
| 6 | Chart Probe A/B/C | **PASS** | Teks Probe A/B/C, `Total`, `Rp100.000`, `Ukuran terukur: 200 x 100 dp`, `120 x 120 dp`, `160 x 160 dp` ditemukan lintas scroll |
| 7 | Grouped vertical bar chart | **PASS** (a11y/m4c) | Lihat `PHASE6A_M4C_ACCESSIBILITY_REPORT.md`; screenshot chart MuMu run 2026-12-26T16-48-06-596Z |
| 8 | Donut chart | **PASS** (a11y/m4c) | Screenshot `report-nov-total.png` run 2026-12-26T16-48-06-596Z; legenda lengkap Makanan/Transportasi/Pendidikan |
| 9 | App-scoped logcat | **PASS** | 0 error pada PID 6605 sejak `12-26 23:40:34.000`; log `.scratch/adb-qa/runs/emulator/2026-12-26T16-40-36-132Z/logs/smoke-logcat.txt` |
| 10 | Native smoke harness | **PASS** | Layar `Smoke test core (dev)`: `14 PASS, 0 FAIL dari 14 pemeriksaan`; `Hermes: true (99)`, `Timezone: Asia/Jakarta` |

testID probe yang terbaca di hierarchy MuMu (density 320):
- `probe-a-view`: `400x200px` = 200x100 dp
- `probe-b-wrapper`: `240x240px` = 120x120 dp
- `probe-c-donut`: `320x320px` = 160x160 dp

Inspeksi visual screenshot probe MuMu:
- `probe-top.png`: Probe A dua batang vertikal hijau (lebih tinggi) dan biru (lebih pendek); teks `Ukuran terukur: 200 x 100 dp` terbaca. Probe B cincin biru tebal tanpa isi; teks `Ukuran terukur: 120 x 120 dp` mulai terlihat di tepi bawah.
- `probe-snap-1.png`: Probe C donut tiga segmen 50/30/20 dengan `Total` dan `Rp100.000` di tengah; teks `Ukuran terukur: 160 x 160 dp` terbaca. **Semua PASS secara visual.**
- Overlay "Tools" Expo Go: tidak muncul saat parameter launcher dipakai.

## 8. Known limitations

- MuMuPlayer adalah emulator (VirtualBox, API 32, x86_64), bukan perangkat fisik. Physical APK validation sebelum release tetap wajib.
- Resolusi instance 720x1280 (360x640 dp), bukan rekomendasi 720x1600. Tinggi lebih pendek menyebabkan lebih banyak scroll; lebar 360 dp sesuai target utama.
- `globalThis.crypto.randomUUID` tidak tersedia di Expo Go MuMu (smoke screen: `false`), tetapi aplikasi memakai `expo-crypto` (`Crypto.randomUUID()`) untuk ID dan semua form berhasil. Ini bukan blocker, tetapi dicatat.
- MuMu memalsukan identitas perangkat sebagai Xiaomi `Note 9 Pro` (`M2007J17C`); jangan menganggap model tersebut sebagai perangkat fisik nyata. Runner mendeteksi `deviceType=emulator` dari `ro.build.hv.platform=vbox` dan serial `127.0.0.1`.
- WMI melaporkan virtualization flags false; MuMu tetap berjalan melalui hypervisor VirtualBox-nya. Tidak ada perubahan BIOS/Hyper-V.
- RAM host tersisa sedikit (~833-1.244 MB saat emulator aktif). Rekomendasi optimasi mendatang: 4 core CPU, 3072 MB RAM, FPS 30 (belum diterapkan).
- Expo Go kadang melempar error reload `Cannot read property 'EventEmitter' of undefined` bila beberapa reload terjadi beruntun; flow `a11y-chart.mjs` melakukan retry case dan membatasi logcat sejak attempt terakhir. Error ini berasal dari Expo Go/React Host, bukan kode ManxTask.
- Evidence screenshot tidak di-commit ke Git (`.scratch/` di-ignore); path dan SHA-256 tersimpan di JSON report.

## 9. Kesimpulan Checkpoint A

- MuMuPlayer terdeteksi, terhubung via ADB `127.0.0.1:16384`, kompatibel dengan Expo Go 58.0.7 dan seluruh modul native yang diuji (Hermes, react-native-svg, date/time picker, expo-crypto).
- PoC lengkap lulus: **10 PASS, 0 FAIL, 3 visual PASS**, 0 runtime error.
- Runner sudah mendukung pemilihan perangkat eksplisit, metadata emulator, evidence separation, dan launcher params resmi.
- **MuMuPlayer integration: GO** sebagai primary development & regression QA device.
