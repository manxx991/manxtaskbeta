# Physical Android QA Automation (ADB + Expo Go)

Runner ringan berbasis Node.js (modul bawaan, tanpa dependency npm tambahan) untuk
mengotomatisasi physical Android QA ManxTask melalui **ADB Wireless** dan **Expo Go**.

Perangkat QA utama saat ini: **MuMuPlayer** (`127.0.0.1:16384`, instance
`MuMuPlayerGlobal-12.0-0`, Android 12/API 32, x86_64, 720x1280 px, density 320 = 360 dp,
Expo Go 58.0.7). Redmi 10C (`192.168.18.10:41945`, Android 13) adalah historical physical
Android evidence; pairing code tidak disimpan di mana pun.

Semua evidence disimpan di `D:\ManxTask\.scratch\adb-qa` (folder `.scratch/` ada di
`.gitignore`, sehingga screenshot/hierarchy/log tidak ikut ter-commit).

## Kebutuhan

- Windows + Node.js (dipakai: Node v24.21.0)
- Android SDK Platform-Tools (`adb`) terpasang, contoh:
  `winget install --id Google.PlatformTools --exact --accept-package-agreements --accept-source-agreements`
- Perangkat target: MuMuPlayer instance `MuMuPlayerGlobal-12.0-0` di `127.0.0.1:16384`
  (Android 12/API 32, x86_64) atau perangkat fisik Android dengan Expo Go SDK 58 dan
  **Wireless debugging** aktif
- Expo Go SDK 58 (`host.exp.exponent`) terpasang di perangkat target
- Metro berjalan: `cd mobile && npx expo start --go --lan --clear`
  (default `exp://192.168.18.21:8081`)

Resolver lokasi `adb` di `adb/device.mjs` mencoba berurutan:
1. `ADB_PATH` environment variable
2. `adb` di `PATH`
3. lokasi winget:
   `%LOCALAPPDATA%\Microsoft\WinGet\Packages\Google.PlatformTools_Microsoft.Winget.Source_8wekyb3d8bbwe\platform-tools\adb.exe`

Bila shell Hermes sudah terbuka sebelum instalasi winget, `adb` belum ada di `PATH` shell
tersebut; resolver jatuh ke lokasi winget (atau set `ADB_PATH`).

## Pairing Wireless Debugging

Di HP: Pengaturan -> Tentang ponsel -> ketuk versi OS/MIUI 7x -> Pengaturan tambahan ->
Opsi pengembang -> Debugging nirkabel.

1. Lihat service yang diumumkan perangkat. **Port pairing berbeda dari port connect**:
   ```bash
   adb mdns services
   # contoh:
   # adb-xxx  _adb-tls-pairing._tcp  192.168.18.10:37365
   # adb-xxx  _adb-tls-connect._tcp  192.168.18.10:41945
   ```
2. Buka "Pair device with pairing code" di HP, lalu jalankan (kode diketik interaktif):
   ```bash
   adb pair 192.168.18.10:37365
   # Enter pairing code: <6 digit dari dialog>
   ```
3. Hubungkan ke port connect:
   ```bash
   adb connect 192.168.18.10:41945
   adb devices -l
   ```

Jangan menyimpan atau mendokumentasikan pairing code. Pairing code tidak ditulis di command
line (dikirim ke stdin proses `adb pair`), tidak disimpan di file/log, dan tidak masuk
dokumentasi.

### Pemilihan perangkat

- `ANDROID_SERIAL` dapat diisi eksplisit (disarankan untuk CI).
- Bila `ANDROID_SERIAL` tidak diisi, runner membaca `adb devices -l`, mengelompokkan
  transport berdasarkan `model + device`, sehingga **dua transport untuk satu perangkat fisik
  (IP:port dan mDNS TLS) tidak dianggap dua perangkat**. Runner hanya memilih otomatis bila
  tepat satu perangkat fisik terdeteksi; bila lebih dari satu, runner berhenti dengan error
  dan tidak memilih perangkat lain.
- Transport `IP:port` diutamakan bila tersedia.

### Menyembunyikan tombol "Tools" Expo Go (overlay dev menu)

Sejak Expo SDK 58, Expo Go menampilkan tombol mengambang "Tools" + ikon gerigi. Ini bukan
UI ManxTask. Mekanisme resmi Expo untuk automation (`docs.expo.dev/debugging/tools/`,
changelog SDK 58): tambahkan parameter launcher pada URL Expo Go:

```text
exp://192.168.18.21:8081?__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1
```

Runner otomatis menambahkan ketiga parameter tersebut pada setiap launch/deep link.
Set `EXPO_HIDE_DEV_MENU=0` untuk menonaktifkan perilaku ini.

## Variabel lingkungan

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `ANDROID_SERIAL` | otomatis hanya bila 1 perangkat fisik | Serial ADB |
| `ADB_PATH` | otomatis | Path executable `adb` |
| `EXPO_URL` | `exp://192.168.18.21:8081` | URL Metro untuk Expo Go |
| `E2E_TARGET` | `expo-go` | `apk` untuk menargetkan APK native `com.manxtask.dev` (bukan Expo Go); lihat bagian Phase 8. |
| `E2E_OUT` | `<repo>/.scratch/adb-qa` | Folder output evidence |
| `E2E_RUN_ID` | timestamp ISO | Nama folder run di `runs/<runId>` dan nama file report |
| `EXPO_HIDE_DEV_MENU` | aktif | `0` untuk menampilkan kembali tombol "Tools" Expo Go |
| `E2E_SUITE` | `all` | Alternatif `--suite=` |
| `E2E_CASE` | `base450` | Alternatif `--case=` |
| `E2E_LOCK_DIR` | `<repo>/.scratch/adb-qa/locks` | Lokasi lock per-device (gitignored) |
| `EXPO_PUBLIC_STORAGE_MODE` | (kosong = SQLite) | Variabel env Metro, bukan env runner. Set `memory` saat start Metro untuk flow lama yang bergantung pada memory adapter, fault injection, dan fixture dev. |
| `EXPO_PUBLIC_FIREBASE_*` + `EXPO_PUBLIC_AUTH_MODE` + `EXPO_PUBLIC_AUTH_EMULATOR` | (kosong) | Variabel env Metro untuk `phase7a-firebase-auth.mjs`; lihat bagian Phase 7A di bawah. |

## Struktur

```text
mobile/e2e/
  adb/
    device.mjs       # resolve adb/perangkat, shell, screenshot, dump, logcat, font/density, launcher params
    deviceLock.mjs   # exclusive per-device lock (atomic, stale-safe, dilepas di finally)
    inputPolicy.mjs  # kebijakan retry input injection (hanya swipe pada ETIMEDOUT)
    selectors.mjs    # parser XML uiautomator + selector + helper string/urutan/bounds
    actions.mjs      # waitFor, scroll, tapSelector, typeText, clearText, hideKeyboard, bringIntoView,
                      #   collectScroll, scrollToTop, snapshotHasOrdered
    assertions.mjs   # check list dengan status PASS / FAIL / NOT VERIFIED + kind
    evidence.mjs     # evidence run-scoped: runs/<deviceType>/<runId>/{screenshots,hierarchy,logs}, reports/
    logs.mjs         # deteksi error runtime app-scoped dari logcat (--pid Expo Go)
    appSession.mjs   # resetAppToBeranda + ensureDevelopmentLogin (login akun development in-memory)
  flows/
    smoke.mjs        # Proof of Concept: deep link, login, Beranda, Pengaturan, Chart Probe, testID, logcat
    m4c-chart.mjs    # M4C.2: 13 pending QA, theme, archive, rename, font, many, long, density
    a11y-chart.mjs   # M4C.3: kombinasi font scale, 450/360 dp, light/dark, Rp400.000, nominal maksimum, empty
    auth.mjs         # M5: login/register/forgot/session guard/logout/account isolation/light/font scaling/450 dp/tab label
    regression.mjs   # M5: targeted navigation/task/schedule/finance regression setelah login development
    m2a-profile.mjs  # Phase 6B M2-A: profile setup S-23 + device theme preference (setup/responsive)
    m2b-task-filter.mjs  # Phase 6B M2-B: task subject filter (main/responsive)
    m2c-storage.mjs  # Phase 6B M2-C: pending operations, storage issue states, logout guards (pending/storage/layout)
    m3-cross-feature.mjs  # Phase 6B M3: cross-feature integration (task, subject, schedule, finance, akun)
    m4-crossmonth.mjs  # Phase 6B M4: edit transaksi lintas bulan (REP-06 / QA-13-CROSSMONTH) + native smoke /smoke
    phase7a-support.mjs # Helper bersama flow Phase 7A (login dev, clear data, check teks, runtime segment)
    phase7a-persistence.mjs # Phase 7A: persistensi SQLite + tema lintas logout/ganti akun/restart
    phase7a-corrupt.mjs # Phase 7A: corrupt SQLite, backup, mulai dari data kosong, pemulihan
    phase7a-benchmark.mjs # Phase 7A: benchmark NFR-06 1.000 entitas lewat layar /storageBench
    phase7a-firebase-auth.mjs # Phase 7A: Firebase Auth native via Auth Emulator
    sync-two-device.mjs # Phase 7B: sync dua perangkat via fake server, offline replay, konflik, failed, isolasi akun
    reminders-notifications.mjs # Phase 7C: pengingat lokal (izin, saklar, notifikasi tugas/kelas, mode pesawat, force-stop/restart)
  tests/
    deviceLock.test.mjs  # 7 targeted tests untuk exclusive per-device lock
    inputPolicy.test.mjs # 7 targeted tests untuk kebijakan retry input injection
  README.md
```

## Exclusive per-device lock

Setiap flow (`smoke`, `m4c-chart`, `a11y-chart`, `auth`, `regression`, `m2a-profile`,
`m2b-task-filter`, `m2c-storage`, `m3-cross-feature`, `m4-crossmonth`) memanggil `acquireDeviceLock(device.serial, { flow, command })` dari
`adb/deviceLock.mjs` tepat setelah `createDevice()` me-resolve ADB target, lalu melepasnya di
blok `finally`.

Mekanisme:
- Lock file per resolved serial: `<repo>/.scratch/adb-qa/locks/<serial-aman>-<sha256(serial) 10 hex>.lock`
  (tidak pernah di-commit; `.scratch/` ada di `.gitignore`).
- Isi lock: `serial`, `flow`, `pid`, `ppid`, `startedAt`, `hostname`, `command`, `token` (UUID).
- Akuisisi atomik memakai `fs.openSync(file, 'wx')` (`O_CREAT | O_EXCL`); hanya modul bawaan Node.js,
  tanpa dependency baru.
- Bila lock sudah ada dan `pid` pemiliknya masih hidup (`process.kill(pid, 0)`), runner kedua langsung
  gagal dengan `DeviceLockError` (`code: DEVICE_LOCKED`) tanpa menyentuh perangkat/evidence.
- Bila pemilik sudah tidak hidup (stale lock), file dipindah atomik (`renameSync`) lalu dihapus, dan
  acquire dicoba ulang. Lock milik proses yang masih aktif tidak pernah dihapus.
- `release()` hanya menghapus file bila `token` masih miliknya; juga terpasang handler `SIGINT`,
  `SIGTERM`, `SIGHUP`, dan `exit` agar lock dilepas saat proses diinterupsi.
- Serial berbeda memakai file berbeda sehingga perangkat lain tidak terblokir.
- Lock dilepas lewat `finally` untuk normal completion maupun exception.

Targeted tests (wajib lulus setelah perubahan runner):

```bash
node --test mobile/e2e/tests/deviceLock.test.mjs
node --test mobile/e2e/tests/inputPolicy.test.mjs
node --test mobile/e2e/tests/logs.test.mjs
node --test mobile/e2e/tests/targetMode.test.mjs
# atau sekaligus: node --test mobile/e2e/tests/*.test.mjs  (20 test)
```

Mencakup: runner pertama memperoleh lock; runner kedua pada device sama ditolak; device berbeda tidak
saling memblokir; lock dilepas setelah normal completion; lock dilepas setelah exception; stale lock
ditangani aman; lock milik proses aktif tidak dihapus.

Catatan environment MuMuPlayer: jika Expo Go gagal membuka URL LAN `exp://192.168.18.21:8081`,
gunakan alias host MuMu `EXPO_URL=exp://10.0.2.2:8081` (dipakai pada run integrasi lock
`regression-2026-12-27T06-37-28-283Z.json`). Nilai default runner tidak diubah.

## Layout evidence

Setiap run mendapat `runId` (timestamp ISO atau `E2E_RUN_ID`) dan folder sendiri sehingga
evidence tidak saling menimpa:

```text
.scratch/adb-qa/
  runs/<deviceType>/
    <runId>/
      screenshots/*.png
      hierarchy/*.xml
      logs/*.txt
  reports/
    smoke-<runId>.json
    m4c-chart-<suite>-<runId>.json
    a11y-chart-<case>-<runId>.json
    auth-<part>-<runId>.json
```

`deviceType` adalah `emulator` atau `physical`. Evidence emulator dan physical tidak dicampur.

Evidence lama dari phase M4C.2 sebelum M4C.3 dipertahankan di
`.scratch/adb-qa/{screenshots,hierarchy,logs,reports}` (flat) sebagai bukti "sebelum".

Setiap JSON report berisi: `runId`, `gitHead`, `startedAt`, `finishedAt`, `device`,
`summary` (`PASS`, `FAIL`, `NOT VERIFIED`), daftar `checks` (id, nama, kind, status,
expected, actual, evidence), daftar `screenshots` (path, bytes, sha256), `runtimeErrors`,
dan konfigurasi case/suite.

## Menjalankan

Dari root repo (`D:\ManxTask`):

```bash
node mobile/e2e/flows/smoke.mjs
```

Suite M4C.2 (disarankan per suite agar setiap run selesai < 5 menit):

```bash
node mobile/e2e/flows/m4c-chart.mjs --suite=fixture
node mobile/e2e/flows/m4c-chart.mjs --suite=theme
node mobile/e2e/flows/m4c-chart.mjs --suite=archive
node mobile/e2e/flows/m4c-chart.mjs --suite=rename
node mobile/e2e/flows/m4c-chart.mjs --suite=font --scale=1.3
node mobile/e2e/flows/m4c-chart.mjs --suite=font --scale=1.6
node mobile/e2e/flows/m4c-chart.mjs --suite=font --scale=2.0
node mobile/e2e/flows/m4c-chart.mjs --suite=many-categories
node mobile/e2e/flows/m4c-chart.mjs --suite=many-transactions
node mobile/e2e/flows/m4c-chart.mjs --suite=long
node mobile/e2e/flows/m4c-chart.mjs --suite=density
```

Atau semua suite dalam satu proses: `--suite=all`.

Regression accessibility M4C.3 (satu case per run):

```bash
node mobile/e2e/flows/a11y-chart.mjs --case=base450      # 450 dp, font 1.0, sistem (dark)
node mobile/e2e/flows/a11y-chart.mjs --case=light450     # 450 dp, font 1.0, light
node mobile/e2e/flows/a11y-chart.mjs --case=f130         # 450 dp, font 1.3
node mobile/e2e/flows/a11y-chart.mjs --case=f160         # 450 dp, font 1.6
node mobile/e2e/flows/a11y-chart.mjs --case=f200         # 450 dp, font 2.0
node mobile/e2e/flows/a11y-chart.mjs --case=w360         # 360 dp, font 1.0
node mobile/e2e/flows/a11y-chart.mjs --case=w360f200     # 360 dp, font 2.0
node mobile/e2e/flows/a11y-chart.mjs --case=empty450     # report kosong
node mobile/e2e/flows/a11y-chart.mjs --case=rp400k       # transaksi Rp400.000
node mobile/e2e/flows/a11y-chart.mjs --case=max450       # nominal maksimum Rp1.000.000.000.000
node mobile/e2e/flows/a11y-chart.mjs --case=max450f200   # nominal maksimum + font 2.0
node mobile/e2e/flows/a11y-chart.mjs --case=max360f200   # nominal maksimum + 360 dp + font 2.0
```

Exit code: `0` bila tidak ada `FAIL` (boleh ada `NOT VERIFIED` visual),
`1` bila ada `FAIL` atau error flow.

## Status hasil

- `PASS`: assertion otomatis terhadap UI hierarchy/text/bounds/pengaturan perangkat terpenuhi.
- `FAIL`: assertion tidak terpenuhi.
- `NOT VERIFIED`: butuh inspeksi visual manusia/agent vision (runner tidak menilai piksel)
  atau langkah manual yang belum dilakukan.

Screenshot diambil untuk setiap `NOT VERIFIED` visual dan path-nya tercatat di JSON report.
Runner tidak pernah mengklaim visual PASS hanya dari keberadaan `testID`.

## Suite M4C.2 (`m4c-chart.mjs`)

- `fixture`: reset app (force-stop Expo Go -> deep link), muat fixture grafik M4C via UI,
  cek saldo dan ringkasan, cek periode kosong Desember 2026, cek 13 pending QA (kecuali
  arsip/rename/font/many/long), screenshot laporan November (dark/system).
- `theme`: screenshot Light mode dan Dark mode, lalu pulihkan preferensi tema sistem.
- `archive`: QA-11 (arsipkan kategori Pendidikan, cek laporan historis).
- `rename`: QA-12 (rename kategori Makanan -> "Makanan & Minuman", cek laporan).
- `font --scale=1.3|1.6|2.0`: ubah `settings put system font_scale`, verifikasi jumlah tick
  Y menjadi 3, tidak ada overflow horizontal, screenshot; lalu pulihkan font scale awal.
- `many-categories` lalu `many-transactions`: buat 7 kategori pengeluaran tambahan lewat
  form, lalu 7 transaksi Rp10.000 lewat form, verifikasi donut 7 segmen dan total Rp70.000.
  Dijalankan berurutan tanpa reset antar keduanya.
- `long`: buat pemasukan Rp1.000.000.000.000 (sama dengan `MAX_AMOUNT_MINOR`) lewat form,
  verifikasi ringkasan dan sumbu Y ringkas (`Rp1 T`).
- `density`: ubah `wm density` ke density fisik (lebar 360 dp), verifikasi laporan dan
  screenshot, lalu pulihkan density awal.

## Regression accessibility M4C.3 (`a11y-chart.mjs`)

Setiap case: menerapkan density/font scale yang diminta, reset bersih, memuat fixture,
membuka Laporan bulanan periode fixture (November 2026), lalu:

- memverifikasi teks utama, tidak ada `NaN`/`Infinity`, tidak ada node keluar lebar layar;
- mengukur tinggi node nominal (`+Rp500.000`, `-Rp100.000`, `+Rp400.000`, `Rp100.000`,
  `Rp50.000`) terhadap tinggi satu baris (`lineHeight * fontScale * density/160 * 1.35`)
  untuk memastikan tidak ter-wrap di tengah angka;
- memverifikasi jumlah tick Y (5 tick font normal; 3 tick saat font > 1);
- mengambil screenshot top, chart, donut (dan wallet untuk `f200`/`w360f200`);
- mengembalikan `font_scale` dan `wm density` ke nilai awal (dicatat sebagai check
  `ENV-RESTORE-FONT` / `ENV-RESTORE-DENSITY`), termasuk lewat blok `finally` bila gagal.

Case `max450`, `max450f200`, `max360f200` membuat pemasukan `Rp1.000.000.000.000`
(sama dengan `MAX_AMOUNT_MINOR = 1_000_000_000_000` di `src/core/money.ts`) pada bulan
berjalan setelah fixture dimuat, lalu memeriksa laporan bulan berjalan.

## Catatan teknis / pitfall pada perangkat ini

- MuMuPlayer (`127.0.0.1:16384`, Android 12/API 32, x86_64): `wm size` 720x1280,
  physical density 320 (lebar efektif 360 dp, tanpa override). Case 450 dp memakai
  `wm density 256` lalu dipulihkan ke `wm density reset` (override null). Redmi 10C
  historical (`220333QAG`, Android 13, Expo Go 58.0.7): `wm size` 720x1650, physical
  density 320, override density 256 (450 dp); uji 360 dp memakai `wm density 320`.
- `uiautomator dump` di MIUI mencetak stack trace `ThemeCompatibilityLoader` ke stderr,
  tetapi tetap menulis `/sdcard/window_dump.xml` (exit 0). Runner mengabaikan stderr dan
  membaca file dump via `exec-out cat`.
- `input text` memakai `%s` untuk spasi. Karakter `&` dikirim dalam single quote remote shell.
- Mengubah `font_scale` atau `wm density` menyebabkan Expo Go me-reload experience sehingga
  data in-memory (fixture) hilang. Runner memuat ulang fixture setelah perubahan.
- MuMuPlayer melaporkan `mInputShown=true` saat input difokuskan, tetapi IME window memiliki tinggi 0
  (`ITYPE_IME frame=[0,1280][720,1280]`, `mImeHeight=0`) walau `show_ime_with_hard_keyboard=1` dan
  hanya tersedia IME sistem `com.sohu.inputmethod.sogou.chuizi`. Keyboard avoidance visual tidak dapat
  diverifikasi di emulator ini; `AUTH-02b` hanya memverifikasi lifecycle IME show/hide.
- Jangan menjalankan dua flow bersamaan: lock per-device akan menolak runner kedua. Lihat bagian
  "Exclusive per-device lock".
- `adb shell input keyevent 4` (back) dipakai untuk menutup keyboard; keyboard yang masih
  terbuka dapat menutupi tombol Simpan sehingga swipe tidak mengenai ScrollView.
- Mengubah `font_scale` ke 2.0 membuat header + banner tinggi (~465-565 px); swipe scroll-up
  harus dimulai dari tengah layar (lihat `swipeCoords` di `adb/actions.mjs`), dan posisi
  screenshot diatur lewat `bringIntoView` dengan swipe lambat.
- `testID` React Native 0.88.2 diekspos sebagai `resource-id` di accessibility (lihat
  `ReactAccessibilityDelegate.kt`: `info.viewIdResourceName = testId`).
- Expo Go kadang melempar error reload `Cannot read property 'EventEmitter' of undefined`
  saat beberapa reload terjadi beruntun; flow `a11y-chart.mjs` melakukan retry case (maks 3)
  dan logcat dibatasi sejak awal attempt terakhir.
- Pada shell background PTY Hermes, `node` dapat ter-alias `winpty node.exe` sehingga
  redirect stdout gagal ("stdout is not a tty"); jalankan dengan path absolut
  `/c/Program Files/nodejs/node.exe` bila perlu.
- Runner tidak membaca pesan/kontak/galeri. Logcat dibatasi `--pid` proses Expo Go.
  Reset state hanya `am force-stop host.exp.exponent` (aplikasi memakai memory adapter).
- Input injection (`input tap/swipe/keyevent`) memakai timeout 20 detik. Hanya `input swipe` yang di-retry otomatis (maksimal 3 percobaan total, jeda 1 detik) bila `ETIMEDOUT` (`adb/inputPolicy.mjs`) karena efek scroll toleran; `tap`/`keyevent` tidak di-retry agar tidak terjadi double tap, double submit, atau navigasi ganda, dan `input text` tidak melalui `runInput`.
- Transport ADB (mis. emulator TCP `127.0.0.1:16384`) dapat putus sementara (`device offline`, `device not found`, `protocol fault`, `connection reset`, `closed`). `adb/device.mjs` mendeteksi error tersebut, menjalankan `adb connect <serial>` + `wait-for-device` (atau `adb reconnect` untuk serial non-TCP), lalu mengulang command baca/tulis yang sama maksimal 3 kali. Command input mutasi (`input tap`, `input keyevent`, `input text`) tidak pernah diulang otomatis; hanya transport yang dipulihkan agar tidak terjadi double tap atau double submit. Targeted tests: `node --test mobile/e2e/tests/inputPolicy.test.mjs` (7 tests).
- Bila MuMuPlayer tampak `offline` atau semua `input` menggantung, periksa `adb shell dumpsys input | grep DispatchFrozen`. Saat `DispatchFrozen: true`, restart guest lewat `MuMuManager.exe control --vmindex 0 shutdown` lalu `MuMuManager.exe control --vmindex 0 launch` (lokasi: `D:\Program Files\Netease\MuMuPlayerGlobal-12.0\nx_main`). Restart guest juga memulihkan Expo Go yang menampilkan layar hitam. Setelah pulih, verifikasi `font_scale 1.0` dan `wm density` physical 320 tanpa override sebelum menjalankan flow.
- Runner tidak menyimpan pairing code di file, log, maupun dokumentasi.
- Evidence emulator ada di `.scratch/adb-qa/runs/emulator/<runId>/`; evidence physical
  historical ada di `.scratch/adb-qa/runs/physical/<runId>/` (run baru) dan folder flat
  `.scratch/adb-qa/{screenshots,hierarchy,logs,reports}` (run sebelum M4C.3). Jangan
  mencampur evidence emulator dengan physical.

## Contoh perintah dengan serial eksplisit

```bash
node mobile/e2e/flows/smoke.mjs --serial=127.0.0.1:16384
node mobile/e2e/flows/m4c-chart.mjs --suite=fixture --serial=127.0.0.1:16384
node mobile/e2e/flows/a11y-chart.mjs --case=w360f200 --serial=127.0.0.1:16384
node mobile/e2e/flows/auth.mjs --part=core --serial=127.0.0.1:16384
node mobile/e2e/flows/auth.mjs --part=branding --serial=127.0.0.1:16384
node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384
node mobile/e2e/flows/m2a-profile.mjs --part=setup --serial=127.0.0.1:16384
node mobile/e2e/flows/m2a-profile.mjs --part=responsive --serial=127.0.0.1:16384
node mobile/e2e/flows/m2b-task-filter.mjs --part=main --serial=127.0.0.1:16384
node mobile/e2e/flows/m2b-task-filter.mjs --part=responsive --serial=127.0.0.1:16384
node mobile/e2e/flows/m2c-storage.mjs --part=pending --serial=127.0.0.1:16384
node mobile/e2e/flows/m2c-storage.mjs --part=storage --serial=127.0.0.1:16384
node mobile/e2e/flows/m2c-storage.mjs --part=layout --serial=127.0.0.1:16384
node mobile/e2e/flows/m3-cross-feature.mjs --part=main --serial=127.0.0.1:16384
node mobile/e2e/flows/m4-crossmonth.mjs --serial=127.0.0.1:16384
# atau: ANDROID_SERIAL=127.0.0.1:16384 node mobile/e2e/flows/smoke.mjs
```

Authentication E2E M5 (`auth.mjs`) mencakup:
- initial auth state (belum login; development auth tidak auto-restore),
- validasi login/register/lupa kata sandi,
- keyboard behavior (fokus input meminta IME, IME dapat ditutup, field tetap ada; catatan: MuMuPlayer
  memakai IME tanpa tinggi visual sehingga avoidance keyboard diverifikasi lewat kode
  `softwareKeyboardLayoutMode: "resize"` + `keyboardShouldPersistTaps="handled"`),
- toggle tampil/sembunyikan kata sandi,
- error kredensial salah,
- login akun development (`dev@manxtask.local`) -> Beranda,
- protected deep link diarahkan ke login,
- logout confirmation (Batal/Keluar),
- account isolation (akun baru tidak melihat data dev, login dev kembali melihat data dev),
- session expired state + dismiss,
- reset password hanya mencatat permintaan (email belum dikirim),
- light mode + font scaling 1.3/1.6/2.0 pada layar login,
- label tab `Beranda` tetap satu baris pada font 1.3/1.6/2.0 (`AUTH-16-<scale>-TAB`),
- lebar 450 dp (`wm density 256`) untuk layar login (`AUTH-17-450`),
- pemulihan font scale dan density ke nilai awal (`ENV-RESTORE-AUTH`),
- logo rendering/aspect ratio dan 0 runtime error.

Targeted regression (`regression.mjs`) setelah login development mencakup:
- Beranda beserta elemen utama dan 4 tab,
- tab Tugas (filter + empty state),
- tab Jadwal (Harian/Mingguan + empty state),
- tab Uang/Keuangan (saldo, dompet, ringkasan bulanan),
- kembali ke Beranda,
- Pengaturan (identitas akun, tema, tombol Keluar, kartu branding ManxTask + logo mark),
- tombol Kembali dari Pengaturan,
- 0 node overflow horizontal dan 0 runtime error logcat.

Phase 6B M2-B (`m2b-task-filter.mjs`):
- Fixture development `Muat fixture tugas M2B (dev)` di `/settings` (`testID="load-task-fixture-button"`, hanya ketika `isDevelopmentMemory`): 20 mata kuliah aktif + 1 arsip bertugas historis, tugas tanpa pelajaran, aktif, selesai, terlambat, nama panjang. Fixture menolak menimpa akun yang sudah memiliki tugas/pelajaran.
- `--part=main`: buka sheet filter, cek semua/tanpa/20 aktif/arsip bertanda `Arsip`/nama panjang, draft selection (FILTER-03), batal tanpa apply (FILTER-03b), Reset filter di dalam sheet hanya mengubah draft (FILTER-03c), apply subject filter (FILTER-04/04b), kombinasi status + subject (FILTER-05a/b), clear subject tanpa mengubah status (FILTER-06), filter tanpa subject (FILTER-07), filter arsip historis (FILTER-08/08b), rename subject dengan ID tetap (FILTER-09), edit tugas pindah subject (FILTER-10a/b/c, termasuk empty state dengan `Ubah filter` dan `Atur ulang filter`), completion dengan filter aktif (FILTER-11a/b), tombol Back Android menutup sheet tanpa apply (FILTER-12), light mode pada daftar dan sheet (FILTER-13a/b), logout/account switching isolation (FILTER-14a..e), dan 0 runtime error logcat.
- `--part=responsive`: font scale 100/130/160/200% dan 450 dp untuk daftar Tugas dan sheet filter (opsi all/none/Matematika/nama panjang/arsip ditemukan lewat scroll sheet, tombol Reset/Terapkan tersedia, 0 node overflow), lalu restore environment (`ENV-RESTORE-M2B`).
- Catatan scroll: flow memakai `scrollSheet`/`scrollSheetToTop` di area daftar sheet (bukan swipe layar penuh) agar tetap bekerja saat footer sheet menumpuk pada font 160%/200%; `tapTaskTitle` menggeser daftar tugas bila judul baru terlihat sebagian di tepi bawah viewport; `openFilterSheet`/`closeFilterSheet` menunggu transisi sheet dan mencoba ulang membuka sheet hingga 3 kali agar tidak flaky.

Phase 6B M2-C (`m2c-storage.mjs`):
- `--part=pending`: login akun A development, muat fixture tugas M2B lewat tombol dev (menghasilkan 30 operasi pending), verifikasi `Operasi tertunda akun ini: 30` dan kartu `Penyimpanan dan sinkronisasi`; buka dialog logout dan verifikasi jumlah operasi pending, sinkronisasi cloud belum tersedia, queue tidak dihapus, memory sementara; `Batal` mempertahankan sesi; logout normal; daftarkan/masuk akun B lewat UI dan verifikasi 0 pending + tanpa data akun A; logout B; kembali ke akun A (tanpa force-stop) dan verifikasi 30 pending serta data tugas masih ada.
- `--part=storage`: simulasikan save failure lalu toggle tugas; verifikasi `Belum tersimpan`, pesan error, pending tetap 30, tugas belum selesai; retry via `Coba lagi` dan verifikasi pending 31 (tanpa duplikasi) serta tugas tampil selesai; simulasikan simpan lambat 30 detik, verifikasi tombol `Keluar` disabled + teks `Menyimpan perubahan`, tap Keluar tidak membuka dialog, setelah selesai pending 42 dan Keluar aktif; simulasikan load error lalu verifikasi blocked state + retry valid; simulasikan corrupt load lalu verifikasi blocked state aman tanpa payload mentah, tetap blocked 3 detik, retry valid memulihkan data; simulasikan `persisted=false` dan verifikasi notice `Belum persisten`; tema Terang/Gelap.
- `--part=layout`: font 160% dan lebar 450 dp untuk kartu penyimpanan, dialog logout, dan layar storage issue (0 node overflow, tombol retry dalam layar), lalu `ENV-RESTORE-M2C` (font scale dan density kembali).
- Fault injection memakai tombol diagnostik development-only di `/settings` (`simulate-next-save-failure`, `simulate-slow-save`, `simulate-load-error`, `simulate-corrupt-load`, `simulate-not-persisted`) yang hanya tersedia saat `__DEV__ && isDevelopmentMemory`; semua fault sekali pakai sehingga otomatis pulih.
- Rekomendasi menjalankan part satu per satu pada emulator MuMuPlayer; bila input dispatch membeku, ikuti langkah restart guest di bagian "Catatan teknis".

Phase 6B M3 (`m3-cross-feature.mjs`, `--part=main`):
- Satu sesi aplikasi in-memory yang membuat data lewat UI lalu membuktikan relasi lintas fitur:
  - **A. Task update/completion**: buat pelajaran + tugas lewat form, cek Beranda dan Tugas, ubah judul tugas lewat Detail -> Edit, tandai selesai, cek section Selesai di Tugas dan Beranda menyembunyikan tugas, buka kembali tugas dan cek Beranda/Tugas kembali konsisten.
- **B. Subject rename**: buat jadwal dengan pelajaran yang sama, cek Beranda `Kelas berikutnya` dan agenda mingguan, rename pelajaran lewat form mata kuliah, lalu buktikan nama baru tampil di daftar Tugas, detail tugas, label + hasil filter pelajaran, agenda mingguan, detail jadwal, dan Beranda dengan `subjectId` tetap.
- **C. Subject arsip**: arsipkan pelajaran terpakai lewat UI; form tugas baru dan form jadwal baru tidak menawarkan pelajaran arsip; daftar Tugas/Jadwal, detail, dan tag `Diarsipkan` tetap menampilkan referensi lama; filter Tugas menampilkan pelajaran arsip bertanda `Arsip` dan tetap memfilter tugas historis.
- **D. Schedule update**: ubah hari dan ruangan jadwal lewat form edit; verifikasi detail jadwal, agenda mingguan (baris lama hilang), dan Beranda `Kelas berikutnya`.
- **E. Transaction update**: muat fixture keuangan M4A (development-only), catat angka awal Uang + Laporan, edit nominal transaksi `Fixture dev: makan` dari Rp25.000 menjadi Rp40.000, lalu verifikasi saldo Cash/Cashless, total, pemasukan, pengeluaran, anggaran, dan laporan bulanan berubah sesuai.
- **F. Transfer exclusion**: transfer Cash -> Cashless Rp25.000; verifikasi pratinjau, saldo kedua dompet berpindah, total saldo tetap, pemasukan/pengeluaran/anggaran/breakdown/tren di laporan tidak berubah, dan transfer tampil di riwayat sebagai `Transfer internal`.
- **G. Category rename**: rename kategori `Makan` menjadi `Makan & Minuman`; laporan historis dan detail transaksi historis memakai nama baru dengan total/persentase tetap; dompet dan anggaran tidak berubah.
- **H. Account switching**: logout akun development A (dialog pending M2-C), daftar akun B lewat UI, buktikan Beranda/Tugas/Jadwal/Uang/Laporan/Pengaturan akun B kosong dan tidak memuat data A; kembali ke akun A dan buktikan seluruh data A utuh.
- **I. Regresi M2**: tema perangkat tetap (default sistem -> Terang -> tetap Terang lintas akun -> dipulihkan ke `Ikuti sistem`), filter M2-B tetap berfungsi, pending count M2-C tetap owner-scoped, dialog logout akun A memuat jumlah pending, dialog akun B normal.
- Menggunakan exclusive per-device lock, serial eksplisit, evidence run-scoped, dan logcat `--pid` (segmen runtime dicatat beberapa kali).


Phase 6B M4 (`m4-crossmonth.mjs`):
- Memverifikasi edit transaksi lintas bulan (`REP-06` / `QA-13-CROSSMONTH`) dalam satu sesi in-memory:
  - **M4-X1/X1b**: muat fixture keuangan M4A, buat transaksi pengeluaran Rp50.000 kategori `Makan` dompet `Cash` lewat form, lalu verifikasi baris riwayat dan detail transaksi di bulan berjalan (bulan N).
  - **M4-X2/X2b/X2c**: catat saldo dompet (total Rp800.000, Cash Rp75.000, Cashless Rp725.000) dan laporan bulan N sebelum edit (pengeluaran Rp200.000, 5 transaksi, Makan Rp150.000 75%, Transport Rp50.000 25%, anggaran 40%), serta laporan bulan N-1 yang masih kosong.
  - **M4-X3/X3a/X3b**: buka Detail -> Edit transaksi, pindahkan tanggal dari hari ini ke tanggal 15 bulan N-1 lewat date picker Android native (tombol `Previous month`, hari `15 <Month> <Year>`, `OK`), tanpa mengubah nominal; simpan dan verifikasi detail menampilkan tanggal bulan N-1 dengan nominal Rp50.000.
  - **M4-X4/X4b/X4c/X4d/X4e**: laporan bulan N berkurang Rp50.000 (pengeluaran Rp150.000, 4 transaksi, Makan Rp100.000 66,67%, Transport Rp50.000 33,33%, anggaran 30%), laporan bulan N-1 bertambah Rp50.000 (pengeluaran Rp50.000, 1 transaksi, Makan Rp50.000 100%), saldo total/dompet tidak berubah, riwayat bulan N tidak memuat transaksi, riwayat bulan N-1 memuat transaksi bertanggal 15 bulan N-1.
  - **M4-X5/X5b/X5c/X5d/X5e**: kembalikan tanggal ke tanggal 15 bulan N lewat `Next month`, simpan, lalu verifikasi laporan bulan N kembali (Rp200.000, 5 transaksi, Makan 75%, anggaran 40%), laporan bulan N-1 kosong lagi, dan saldo tetap.
  - **M4-SMOKE**: buka layar development `/smoke`, verifikasi `14 PASS, 0 FAIL dari 14 pemeriksaan`, `Hermes: true (99)`, `Timezone: Asia/Jakarta`.
- Catatan teknis: node date picker (hari, tombol `Previous month`/`Next month`, `OK`) di-tap langsung memakai koordinat bounds, bukan `tapSelector`, karena logika swipe-avoidance `tapSelector` dapat mengganggu state `DatePicker`. Daftar transaksi `/transactions` dapat mempertahankan periode dari kunjungan sebelumnya, sehingga flow memeriksa label bulan dan mengetuk `Bulan sebelumnya`/`Bulan berikutnya` bila perlu (`ensureTransactionsMonth`).
- Menggunakan exclusive per-device lock, serial eksplisit, evidence run-scoped, dan logcat `--pid` (segmen runtime setelah X1, X3, X4, X5, SMOKE).


Phase 6B M2-A (`m2a-profile.mjs`):
- `--part=setup`: deep link `/profileSetup` tanpa sesi diarahkan ke login; akun development lengkap langsung ke Beranda (tanpa onboarding); settings menampilkan nama + tipe profil + tombol Edit profil; prefill edit; validasi nama kosong; save failure mempertahankan draft; retry berhasil; perubahan nama/tipe tercermin di Beranda, settings, dan istilah `Mata pelajaran`; tema Terang/Gelap/Ikuti sistem; tema tidak reset saat navigasi, logout, login, dan ganti akun; register tanpa nama diarahkan ke `/profileSetup`; akun baru dengan/tanpa save failure berfungsi.
- `--part=responsive`: font scale 100%, 130%, 160%, 200% untuk settings + form profil (0 node overflow, tombol dan pilihan tersedia); lebar 450 dp (density 256) untuk form profil; restore font scale/density.
- Screenshot evidence: `m2a-beranda-dev.png`, `m2a-profile-save-failure.png`, `m2a-beranda-setelah-edit.png`, `m2a-login-light-after-logout.png`, `m2a-profile-new-account.png`, `m2a-profile-font-100/130/160/200.png`, `m2a-profile-450dp.png` di `.scratch/adb-qa/runs/emulator/<runId>/screenshots/`.

Semua flow memakai `resetAppToBeranda` yang memulai Expo Go tanpa sesi lalu login akun development via testID. Akun development berada di `mobile/src/platform/memoryAuth.ts` (hanya development, bukan production authentication).

## Phase 7A (SQLite Persistence & Firebase Authentication)

Aplikasi development default memakai SQLite (`expo-sqlite`, database `manxtask.db`, Opsi 1: satu dokumen `AppState` JSON di `kv['manxtask.v2']` + tabel `device_preferences`). Untuk menjalankan flow lama yang masih bergantung pada memory adapter, fault injection, dan fixture dev, mulai Metro dengan:

```bash
cd mobile && EXPO_PUBLIC_STORAGE_MODE=memory npx expo start --go --lan --clear
```

Untuk flow Phase 7A (SQLite default), mulai Metro tanpa `EXPO_PUBLIC_STORAGE_MODE=memory`:

```bash
cd mobile && npx expo start --go --lan --clear
```

Flow Phase 7A (semua memakai exclusive per-device lock dan mengosongkan data Expo Go via `pm clear host.exp.exponent` di awal untuk state bersih):

- `phase7a-persistence.mjs`: login dev, cek label `Penyimpanan perangkat`, muat data contoh (14 pending), set tema Terang, force-stop/relaunch -> data dan tema tetap; register akun B -> tema tetap dan data terisolasi; kembali ke A -> data utuh; ganti akun lalu restart -> tema dan data tetap.
- `phase7a-corrupt.mjs`: muat data contoh, set tema Gelap, tulis JSON rusak via tombol dev `simulate-corrupt-sqlite` -> layar blocked aman tanpa payload, retry tetap corrupt, `Mulai dari data kosong` membuat backup lalu state kosong, tema Gelap tetap, `Periksa cadangan data rusak (dev)` menampilkan `Cadangan data rusak tersedia: 11 karakter`, lalu restart membuktikan backup tetap ada.
- `phase7a-benchmark.mjs`: buka `/storageBench`, jalankan benchmark NFR-06 (1.000 entitas + 100 pending, 5 pemanasan + 20 pengukuran), assert median dan p95 save/load <= 1.000 ms, ukuran DB > 0, 20 sampel masing-masing.
- `phase7a-firebase-auth.mjs`: membutuhkan Auth Emulator dan Metro dengan env Firebase:

  ```bash
  npm run emulator:auth
  # terminal lain:
  cd mobile && EXPO_PUBLIC_FIREBASE_API_KEY=demo-api-key \
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-manxtask.firebaseapp.com \
    EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-manxtask \
    EXPO_PUBLIC_FIREBASE_APP_ID=1:000000000000:web:0000000000000000000000 \
    EXPO_PUBLIC_AUTH_MODE=firebase EXPO_PUBLIC_AUTH_EMULATOR=1 \
    npx expo start --go --lan --clear
  ```

  Dari MuMuPlayer/emulator Android, Auth Emulator diakses lewat alias host `http://10.0.2.2:9099` (default native). Untuk perangkat fisik, jalankan `adb reverse tcp:9099 tcp:9099` lalu set `EXPO_PUBLIC_AUTH_EMULATOR_URL=http://127.0.0.1:9099`.

## Phase 7B (Firestore Synchronization - fake server development)

Sinkronisasi hanya aktif bila Metro dijalankan dengan `EXPO_PUBLIC_SYNC_MODE`:
- `EXPO_PUBLIC_SYNC_MODE=fake` (hanya `__DEV__`): fake server in-memory yang dipersist di AsyncStorage perangkat (`manxtask.dev.fake-sync-server.v1`), tanpa koneksi jaringan. Cocok untuk E2E tanpa Firebase production.
- `EXPO_PUBLIC_SYNC_MODE=firebase`: adapter Firestore (`mobile/src/platform/firestoreSyncTransport.ts`) memakai `EXPO_PUBLIC_FIREBASE_*` yang sama seperti Phase 7A; bila `EXPO_PUBLIC_AUTH_EMULATOR=1` maka `connectFirestoreEmulator` diarahkan ke `10.0.2.2:8080`.
- Kosong/`none`: perilaku Phase 7A (teks "Sinkronisasi cloud belum tersedia", tidak ada worker).

Menjalankan flow Phase 7B:

```bash
cd mobile && EXPO_PUBLIC_SYNC_MODE=fake npx expo start --go --lan --clear
# terminal lain:
EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/sync-two-device.mjs --serial=127.0.0.1:16384
```

Flow `sync-two-device.mjs` mencakup:
- perubahan lokal menghasilkan pending lalu push ke fake server dan status `Tersinkron` (P7B-01..02c);
- offline persist, force-stop, restart, online replay tanpa duplikat (P7B-03a..03f);
- konflik edit/edit ditampilkan dengan kedua versi dan diselesaikan manual lewat `Pakai versi lokal`/`Pakai versi server` (P7B-04a..04e);
- error permanen `permission-denied` menampilkan pesan aman + tombol `Coba lagi operasi gagal`, lalu pulih (P7B-05a..05c);
- status di Pengaturan memakai selector non-synced (P7B-06);
- isolasi akun A/B untuk data dan state fake server (P7B-07a..07d);
- RT-01-RUNTIME dan SEC-01-NOLOG.

Kontrol dev-only di layar `/sync` (hanya muncul saat `__DEV__` dan `syncMode === 'fake'`): `fake-sync-summary`, `fake-sync-refresh`, `fake-sync-offline-toggle`, `fake-sync-fail-next`, `fake-sync-inject-remote`.

Firestore Security Rules test di emulator (membutuhkan Java 25+):

```bash
npm run test:firestore
```

Script ini memakai `firebase.rules-test.json` (Firestore Emulator port 8085, Auth 9099) agar tidak bentrok dengan layanan lain di port 8080; `firebase.json` tetap memakai port 8080 sesuai spesifikasi.

## Phase 7C (Android Notifications - S-25 Pengingat)

Flow baru: `mobile/e2e/flows/reminders-notifications.mjs`.

Prasyarat:
- Metro default SQLite: `cd mobile && npx expo start --go --lan --clear`.
- Expo Go 58.0.7, MuMuPlayer `127.0.0.1:16384`.
- Untuk R-07 (mode pesawat/offline), perangkat harus sudah dalam mode pesawat (`airplane_mode_on=1`) sebelum flow dimulai, dan Metro diakses lewat `adb reverse tcp:8081 tcp:8081`:

```bash
adb -s 127.0.0.1:16384 reverse tcp:8081 tcp:8081
EXPO_URL=exp://127.0.0.1:8081 node mobile/e2e/flows/reminders-notifications.mjs --serial=127.0.0.1:16384
```

Flow tidak mengubah mode pesawat/Wi-Fi karena perintah `cmd connectivity airplane-mode enable` / `svc wifi disable` membekukan shell guest MuMuPlayer.

Cakupan check: R-01 (buka `/reminders` dari Pengaturan: status izin jujur, saklar off, `Pengingat terjadwal: 0`), R-02 (mengaktifkan saklar -> aktif), R-03a (tugas terjadwal di `/reminders` + `AlarmManager`), R-03 (notifikasi lokal tugas muncul saat background/layar terkunci, latensi diukur dari `dumpsys notification --noredact`), R-07 (`airplane_mode_on=1` saat pemicu), R-04 (tap notifikasi tugas), R-05 (ubah tenggat membatalkan pengingat lama; menyelesaikan tugas membatalkan pengingat baru), R-06a (kelas mingguan 8 pertemuan), R-06 (notifikasi kelas), R-06b (tap notifikasi kelas), R-08 (force-stop/restart menjadwalkan ulang + notifikasi muncul), R-09 (0 JS error, tidak ada kata sandi uji di logcat), R-09b (0 FATAL EXCEPTION, termasuk proses Expo Go).

Batasan Expo Go SDK 58 yang dicatat apa adanya (lihat `PHASE7C_REPORT.md`):
- `setNotificationChannelAsync('reminders')` gagal di Expo Go (expo/expo#53907); expo-notifications memakai channel fallback importance tinggi dan notifikasi lokal tetap terkirim.
- Mengetuk notifikasi membuat Expo Go crash di `LauncherActivity` (Room main thread, `ExponentDB.experienceScopeKeyToExperienceSync`), sehingga R-04/R-06b NOT VERIFIED dan R-09b FAIL dengan bukti logcat; kode ManxTask belum berjalan saat crash.

## Phase 8 (Android QA & APK Release - mode APK standalone)

Harness dapat menargetkan APK native `com.manxtask.dev` selain Expo Go:
- Default (tanpa env): Expo Go `host.exp.exponent`, perilaku lama tidak berubah.
- `E2E_TARGET=apk`: paket target `com.manxtask.dev` (APK debug native hasil Gradle).

Prasyarat:
- APK debug terpasang: `mobile/android/app/build/outputs/apk/debug/app-debug.apk` (`adb install -r ...`).
- Metro berjalan di `localhost:8081`, lalu `adb reverse tcp:8081 tcp:8081`.
- Mode memori (suite lama): Metro dengan `EXPO_PUBLIC_STORAGE_MODE=memory`; SQLite default tanpa env; fake sync: `EXPO_PUBLIC_SYNC_MODE=fake`; Firebase Auth: env `EXPO_PUBLIC_FIREBASE_*`, `EXPO_PUBLIC_AUTH_MODE=firebase`, `EXPO_PUBLIC_AUTH_EMULATOR=1`, `EXPO_PUBLIC_AUTH_EMULATOR_URL=http://127.0.0.1:9099` + `adb reverse tcp:9099 tcp:9099`.
- APK release menampilkan layar `Konfigurasi produksi tidak valid` (fail-closed) bila konfigurasi Firebase produksi tidak valid, atau layar login produksi bila konfigurasi publik Firebase lengkap; APK release tetap bukan target QA fungsional.

Perintah:
```bash
E2E_TARGET=apk EXPO_URL=exp://127.0.0.1:8081 node mobile/e2e/flows/reminders-notifications.mjs --serial=emulator-5554
```

Perubahan harness:
- `adb/device.mjs`: `getTargetMode()`, `getTargetPackage()`; `launchExpo` -> `am start -W -n com.manxtask.dev/.MainActivity`; `openRoute` -> `am start -W -a android.intent.action.VIEW -d "manxtask://<route>" com.manxtask.dev`; `clearAppData()` -> `pm clear com.manxtask.dev`; `deviceInfo().targetApp` = `{ mode, package, installed, versionName, versionCode }`.
- `adb/logs.mjs`: hanya `FATAL EXCEPTION` dan baris level `E AndroidRuntime` yang dihitung sebagai runtime error; baris debug `D AndroidRuntime` dari uiautomator tidak dihitung. Test: `mobile/e2e/tests/logs.test.mjs`.
- `flows/reminders-notifications.mjs`: check R-01..R-14 (R-10 channel `reminders`, R-11 cold-start tap, R-12 foreground tap, R-13 logout cancel, R-14 account switch). Bila `uiautomator dump` saat shade terbuka mengembalikan window aplikasi/launcher, flow membuka ulang shade dan memakai fallback tap koordinat tengah kartu notifikasi (`screen.width/2`, `screen.height*0.375`), lalu tetap memverifikasi hasil akhir lewat layar detail dan logcat.
- Test tambahan: `node --test mobile/e2e/tests/targetMode.test.mjs` (3 test).

Hasil final Phase 8 (commit `80e9fef`, `dirty=false`) ada di `PHASE8_REPORT.md`: 20 run APK, 382 PASS, 0 FAIL, 6 NOT VERIFIED (visual lama), 0 runtime error.

## Disconnect dan revoke setelah QA

1. Di Redmi 10C: Pengaturan -> Opsi pengembang -> Debugging nirkabel -> matikan toggle.
2. Pada daftar "Perangkat berpasangan": pilih `adb-ea9d5e31-gWjxXM` -> Lupakan / Forget.
3. Di PC: `adb disconnect 192.168.18.10:41945` lalu opsional `adb kill-server`.
