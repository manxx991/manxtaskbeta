# PHASE6A_M4C_SECURITY_REVIEW.md

Proyek: `D:\ManxTask`
Tanggal: 25 Desember 2026
Tahap: Phase 6A M4C.1 - Dependency Security Review
Branch: `phase-6a/native-ui-navigation`
Baseline: `d7a65601dc3450ee08186ecfefd379864948c32d` (`docs: record phase 6A M4C.1 chart refinement and pending QA`)
Status: **Audit dan rekomendasi selesai; Opsi C - Temporary Risk Acceptance DISETUJUI architectural review (25 Desember 2026). Static SVG guard dan negative test sudah diimplementasikan pada M4C.2.** Tidak ada perubahan dependency (`react-native-svg@15.16.0` dipertahankan). M4C tetap **WAITING USER VERIFICATION** dan M5 tidak dimulai.

## Pembaruan M4C.2 (25 Desember 2026)

- Architectural review menyetujui Opsi C dengan syarat: hanya primitive SVG statis yang diperlukan, tanpa `SvgXml`/`SvgUri`/`SvgCss`/`SvgWithCss`/`react-native-svg/css`, tanpa SVG/XML/CSS dari pengguna, tanpa override dependency, tanpa `npm audit fix --force`, tanpa downgrade Expo.
- Guard statis diimplementasikan di `scripts/check-svg-security.mjs` dan dijalankan otomatis dari `scripts/check-boundaries.mjs` (bagian 9, bagian dari `npm test`). Guard mengizinkan hanya `Svg` dan `Circle` dari root `react-native-svg`.
- Negative test ada di `mobile/tests/svg-security-guard.test.ts` (4 tes): allowed `Svg`/`Circle`, seluruh named import terlarang, subpaket css/require/JSX, komentar diabaikan, dan CLI exit 1 pada folder berisi pelanggaran.
- Hasil guard pada source aktual: `PASS: SVG security guard aman (86 file .ts/.tsx diperiksa; hanya Svg/Circle statis diizinkan).`
- Re-audit production bundle M4C.2: production sourcemap `entry-9a68e8359f275243b89a864bef3cee1a.js.map` memiliki 1.406 source; 113 `react-native-svg`; **0** source `css-select`, `css-what`, `domutils`, `css-tree`, `minimatch`, atau `react-native-svg/src/css`. Production JS 2.029.192 bytes; Hermes bytecode 3.119.766 bytes. Dev bundle juga 0 untuk package tersebut.
- Dependency tidak berubah dan `npm audit` mobile tetap 7 findings (5 moderate, 2 high) dari 11 advisory unik. Ini tetap temporary risk acceptance, bukan pernyataan bebas kerentanan.
- Detail M4C.2: `PHASE6A_M4C_RENDERING_FIX_REPORT.md`.

## 1. Ringkasan eksekutif

- `npm audit --json` di `mobile/` melaporkan **7 findings (5 moderate, 2 high, 0 critical)**. `npm audit --omit=dev --json` menghasilkan output identik (prod 519, dev 0) dengan SHA-256 kedua file sama: `5499793d4ad3f0beb084f12bd321bf7a2648990b8579df717f33571245e960e4`.
- **7 findings bukan 7 kerentanan unik.** Tujuh finding adalah package yang terdampak atau terdampak berantai, berasal dari **11 advisory unik** pada **3 package leaf**:
  - `css-what@6.2.2`: 3 advisory moderate (CVE-2026-141399, CVE-2026-141400, CVE-2026-141401).
  - `domutils@3.2.2`: 6 advisory (2 high CVE-2026-145164/CVE-2026-145165, 4 moderate CVE-2026-145158/CVE-2026-145166/CVE-2026-145167/CVE-2026-145168).
  - `minimatch@10.2.6`: 2 advisory moderate (CVE-2026-118764, CVE-2026-140006).
- **Runtime reachability: TIDAK ADA kode rentan yang masuk ke Android bundle.** Sumber map produksi memiliki 1.405 source; **0** source dari `css-select`, `css-what`, `domutils`, `css-tree`, `minimatch`, atau `react-native-svg/src/css`. Production JS, Hermes bytecode (`.hbc`), dan dev bundle juga tidak memuat string/package tersebut. `react-native-svg` root hanya mengekspor stub yang melempar error untuk API CSS (`deprecated.tsx`); implementasi CSS hanya tersedia lewat subpaket terpisah `react-native-svg/css` yang tidak diimpor aplikasi.
- Aplikasi hanya mengimpor `Svg` dan `Circle` dari root `react-native-svg` dengan props numerik internal dan warna dari theme token. Tidak ada `SvgXml`, `SvgUri`, `SvgCss`, `SvgWithCss`, `LocalSvg`, `WithLocalSvg`, `inlineStyles`, XML parsing, CSS selector parsing, CSS/SVG dari pengguna, atau URL eksternal.
- `minimatch` tidak termasuk Android bundle; dipakai oleh `@expo/fingerprint` pada tooling build Expo CLI untuk pencocokan ignore path dari konfigurasi proyek lokal, bukan input pengguna aplikasi.
- **Rekomendasi:** sementara menerima risiko dengan pembatasan API (Opsi C) dan pemantauan upstream, tanpa override dependency pada tahap ini. Ini **bukan release blocker** untuk pemakaian saat ini karena vulnerable code tidak dikirim ke runtime dan tidak dapat dijangkau input tidak tepercaya. Jika kebijakan rilis mengharuskan `npm audit` bersih, alternatif yang lebih aman adalah Opsi D (donut berbasis `View`, tanpa `react-native-svg`) dibanding override paksa.
- **Risiko tidak diklaim nol.** Package rentan tetap ada di `node_modules`/`package-lock.json`, dan `npm audit` tetap exit 1 sampai ada perubahan dependency atau kebijakan risk acceptance.

## 2. Evidence yang dijalankan

Semua evidence mentah disimpan di `.scratch/security-review/` (di-ignore Git):

- `npm-audit.json` - hasil `cd mobile && npm audit --json` (exit 1, 9.225 bytes).
- `npm-audit-omit-dev.json` - hasil `cd mobile && npm audit --omit=dev --json` (exit 1, 9.225 bytes, identik).
- `npm-ls.txt` - hasil `npm ls react-native-svg css-select css-what domutils minimatch --all` (exit 0).
- `npm-explain.txt` - hasil `npm explain` untuk lima package tersebut.
- `source-grep.txt` - hasil pencarian penggunaan `react-native-svg` dan API CSS/XML di `mobile/src`, `src`, `tests`, `mobile/tests`.
- `bundle-analysis.txt` - hasil analisis bundle dev, production JS, sourcemap, dan `.hbc`.
- `advisories/*.json` - metadata advisory dari GitHub Advisory API (`https://api.github.com/advisories/<GHSA>`).
- `export/` - production export non-bytecode + sourcemap untuk audit.

### 2.1 Dependency tree (`npm ls`)

```text
manxtask-mobile@0.1.0 D:\ManxTask\mobile
├─┬ expo@58.1.5
│ └─┬ @expo/fingerprint@0.22.0
│   └── minimatch@10.2.6
└─┬ react-native-svg@15.16.0
  └─┬ css-select@5.2.2
    ├── css-what@6.2.2
    └── domutils@3.2.2
```

### 2.2 `npm explain` (ringkas)

```text
react-native-svg@15.16.0
node_modules/react-native-svg
  react-native-svg@"15.16.0" from the root project

css-select@5.2.2
node_modules/css-select
  css-select@"^5.1.0" from react-native-svg@15.16.0

css-what@6.2.2
node_modules/css-what
  css-what@"^6.1.0" from css-select@5.2.2

domutils@3.2.2
node_modules/domutils
  domutils@"^3.0.1" from css-select@5.2.2

minimatch@10.2.6
node_modules/minimatch
  minimatch@"^10.2.6" from @expo/fingerprint@0.22.0
    @expo/fingerprint@"^0.22.0" from expo@58.1.5
```

### 2.3 Package metadata (`npm view`)

- `react-native-svg@15.16.0`: MIT, dependencies `css-tree ^1.1.3`, `css-select ^5.1.0`, peer `react *`, `react-native *`. Versi terbaru `15.16.2` masih memiliki dependency yang sama.
- `css-select@5.2.2`: dependencies `css-what ^6.1.0`, `domutils ^3.0.1`, `domhandler ^5.0.2`, `nth-check ^2.0.1`, `boolbase ^1.0.0`. `css-select@7.0.0` memakai `css-what ^8.0.0` dan `domutils ^4.0.2`, tetapi di luar rentang `react-native-svg@15.16.0` (`^5.1.0`).
- `css-what`: terpasang `6.2.2`; versi terbaru `8.1.0` (first patched untuk ketiga advisory).
- `domutils`: terpasang `3.2.2`; versi terbaru `4.1.2` (first patched `4.1.0`).
- `minimatch`: terpasang `10.2.6`; versi 10.x terbaru `10.2.6` (masih terdampak); versi terbaru keseluruhan `11.0.23` (first patched `11.0.1` untuk GHSA-g3hv, `11.0.8` untuk GHSA-c859).
- `@expo/fingerprint`: versi stabil terbaru `0.22.0`, masih meminta `minimatch ^10.2.6`.
- `expo`: `58.1.5`.

## 3. Advisory detail

Semua 11 advisory berada pada dependency transitif (leaf package). `react-native-svg` dan `expo` adalah direct dependency `mobile/package.json`, tetapi advisory pada keduanya berasal dari dependency transitif, bukan kode `react-native-svg` atau `expo` sendiri.

| GHSA / CVE | Package terpasang | Severity / CVSS | CWE | Affected range | First patched | Kondisi eksploitasi | Dependency chain |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GHSA-4x64-245j-54h4 / CVE-2026-141401 | css-what 6.2.2 | Moderate, 5.3 (`CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:L/A:N`) | CWE-116 | >=3.0.0 <8.1.0 | 8.1.0 | Aplikasi mem-parse selector tidak tepercaya dengan `css-what` lalu menempatkannya ke stylesheet; raw delimiter di nama selector dapat mengubah scope CSS. | react-native-svg 15.16.0 -> css-select 5.2.2 -> css-what 6.2.2 |
| GHSA-2xp8-p559-r942 / CVE-2026-141400 | css-what 6.2.2 | Moderate, 5.3 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L`) | CWE-674 | >=2.0.0 <8.1.0 | 8.1.0 | Selector tidak tepercaya yang sangat nested (`:is/:not/:has/:where`) ke `parse()` menghabiskan stack dan melempar `RangeError` (6.000 level / <40 KB pada Node). | sama |
| GHSA-9j36-46c5-8qff / CVE-2026-141399 | css-what 6.2.2 | Moderate, 5.3 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L`) | CWE-674 | >=3.0.0 <8.1.0 | 8.1.0 | AST selector tidak tepercaya diserialisasi dengan `stringify()` dan stack overflow. | sama |
| GHSA-42h4-gpjh-8xhf / CVE-2026-145165 | domutils 3.2.2 | High, 7.5 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`) | CWE-407 | >=1.3.0 <=4.0.2 | 4.1.0 | Banyak node dari dokumen HTML/XML tidak tepercaya masuk `removeSubsets()` (dipanggil `css-select` untuk array root), CPU quadratic. | react-native-svg 15.16.0 -> css-select 5.2.2 -> domutils 3.2.2 |
| GHSA-qx47-vpjg-465w / CVE-2026-145168 | domutils 3.2.2 | Moderate, 5.3 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L`) | CWE-407 | >=3.1.0 <=4.0.2 | 4.1.0 | `find()`/`findAll()` pada dokumen sangat nested mengambil waktu quadratic. | sama |
| GHSA-f3vc-4w2g-4762 / CVE-2026-145167 | domutils 3.2.2 | Moderate, 5.3 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L`) | CWE-674 | >=1.1.0 <=4.0.2 | 4.1.0 | Ekstraksi teks (`getText`/`textContent`/`innerText`) pada dokumen sangat nested stack overflow. | sama |
| GHSA-5pwf-qwq7-cwxj / CVE-2026-145166 | domutils 3.2.2 | Moderate, 5.3 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L`) | CWE-674 | >=1.0.0 <=4.0.2 | 4.1.0 | `findOne()`/`existsOne()`/`getElementById()` rekursif pada dokumen sangat nested. | sama |
| GHSA-pvqx-4ghw-x6gp / CVE-2026-145158 | domutils 3.2.2 | Moderate, 5.3 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L`) | CWE-407 | >=1.5.0 <=4.0.2 | 4.1.0 | `compareDocumentPosition()`/`uniqueSort()` quadratic pada node sangat nested. | sama |
| GHSA-67qx-9g9r-35qr / CVE-2026-145164 | domutils 3.2.2 | High, 7.5 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`) | CWE-770 | >=2.8.0 <=4.0.2 | 4.1.0 | `getFeed()` pada RSS/Atom tidak tepercaya menggandakan objek media untuk item bersarang (N x M). | sama |
| GHSA-g3hv-75wg-m249 / CVE-2026-118764 | minimatch 10.2.6 | Moderate, CVSS belum ditetapkan pada npm audit (`score: 0`, `vector: null`) | CWE-405 | >=7.0.0 <11.0.1 | 11.0.1 | Pattern glob yang dikendalikan penyerang memicu amplifikasi `globParts` pada `firstPhasePreProcess()` saat `optimizationLevel >= 2`. | expo 58.1.5 -> @expo/fingerprint 0.22.0 -> minimatch 10.2.6 |
| GHSA-c859-jr93-m5j4 / CVE-2026-140006 | minimatch 10.2.6 | Moderate, 5.4 (`AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N`) | CWE-116 | >=7.4.0 <=11.0.7 | 11.0.8 | `minimatch.escape()` tidak meloloskan input tertentu (mis. leading `!`/`#`), sehingga hasil escape dapat cocok dengan lebih/kurang dari literal input. | sama |

### 3.1 Mapping 7 npm findings ke 11 advisory

| Finding npm audit | Severity | Via | Jenis |
| --- | --- | --- | --- |
| `css-what` | moderate | 3 advisory css-what | Leaf package (vulnerability nyata) |
| `domutils` | high | 6 advisory domutils | Leaf package (vulnerability nyata) |
| `minimatch` | moderate | 2 advisory minimatch | Leaf package (vulnerability nyata) |
| `css-select` | high | `css-what`, `domutils` | Propagated metavulnerability (wrapper) |
| `react-native-svg` | moderate | `css-select` | Propagated metavulnerability (direct dependency, advisory transitif) |
| `@expo/fingerprint` | moderate | `minimatch` | Propagated metavulnerability |
| `expo` | moderate | `@expo/fingerprint` | Propagated metavulnerability (direct dependency, advisory transitif) |

`npm audit` menyarankan `fixAvailable` yang merupakan downgrade breaking: `react-native-svg@10.0.0`, `expo@52.0.49`. Ini bukan patch upstream yang kompatibel dengan Expo SDK 58 dan **tidak dijalankan**.

## 4. Runtime reachability analysis

### 4.1 Source usage

Perintah dan hasil (`source-grep.txt`):

```text
$ grep -rn "react-native-svg" mobile/src src tests mobile/tests --include=*.ts --include=*.tsx
mobile/src/components/CategoryBreakdownChart.tsx:3:import Svg, { Circle } from 'react-native-svg';
mobile/src/components/CategoryBreakdownChart.tsx:31: * Distribusi pengeluaran per kategori sebagai donut chart (react-native-svg) dengan

$ grep -rn "SvgXml\|SvgUri\|SvgCss\|SvgWithCss\|LocalSvg\|WithLocalSvg\|inlineStyles" mobile/src src --include=*.ts --include=*.tsx
(no matches)
```

Tidak ada import `react-native-svg/css`. Penggunaan aktual hanya di `CategoryBreakdownChart.tsx`:
- `Svg` dengan `width={220}`, `height={220}`, `viewBox="0 0 220 220"`.
- `Circle` dengan `cx`, `cy`, `r`, `fill="none"`, `stroke={colors[...]}`, `strokeWidth`, `strokeDasharray`, `strokeDashoffset`, dan `transform="rotate(-90 110 110)"`.
- Semua angka berasal dari konstanta internal (`DONUT_SIZE`, `DONUT_RADIUS`, `DONUT_STROKE`) dan `donutSegments` yang menghitung proporsi dari total kategori shared selector. Warna berasal dari theme token.
- Nama kategori, catatan transaksi, nominal sebagai teks, dan data pengguna lain dirender oleh komponen React Native (`AppText`/`View`), bukan oleh SVG. Tidak ada `props.css`, `xml`, `uri`, `style` CSS, atau string pengguna yang masuk ke elemen SVG.

### 4.2 Kenapa `css-select`/`css-tree` tidak ikut bundle

- `react-native-svg/src/index.ts` -> `src/ReactNativeSVG.ts`.
- `src/ReactNativeSVG.ts` mengekspor `SvgCss`, `SvgCssUri`, `SvgWithCss`, `LocalSvg`, `inlineStyles` dari `./deprecated`, **bukan** dari `./css`.
- `src/deprecated.tsx` hanya berisi stub yang melempar error: `[react-native-svg] You are trying to import a ${type} \`${name}\` that has been moved to a sub-package. Change your import from \`react-native-svg\` to \`react-native-svg/css\`.`
- `src/css/css.tsx` (satu-satunya tempat `css-tree` dan `css-select` diimpor) hanya dimuat melalui subpaket `react-native-svg/css` (`node_modules/react-native-svg/css/package.json` -> `main: ../lib/commonjs/css/index`). Aplikasi tidak pernah mengimpor subpaket itu.

### 4.3 Bukti bundle

Production export non-bytecode + sourcemap:

```text
$ cd mobile && npx expo export --platform android --no-bytecode --source-maps external --output-dir ../.scratch/security-review/export
_expo/static/js/android/entry-7f3592369fd6b2344d7fc4721553187d.js (2MB)
_expo/static/js/android/entry-7f3592369fd6b2344d7fc4721553187d.js.map (9MB)
EXPORT_JS_EXIT:0
```

Analisis (`bundle-analysis.txt`):

```text
PRODUCTION_HBC=entry-898ca929c7f27a98a93886541b36f604.hbc bytes=3117447
HBC[react-native-svg]=3
HBC[css-select]=0
HBC[css-what]=0
HBC[domutils]=0
HBC[css-tree]=0
HBC[minimatch]=0
HBC[RNSVGSvgAndroid]=1
HBC[SvgXml]=1
HBC[SvgCss]=1
HBC[inlineStyles]=1
HBC[You are trying to import]=1
PRODUCTION_JS=entry-7f3592369fd6b2344d7fc4721553187d.js bytes=2027741
JS[react-native-svg]=3
JS[css-select]=0
JS[css-what]=0
JS[domutils]=0
JS[css-tree]=0
JS[minimatch]=0
JS[RNSVGSvgAndroid]=3
JS[SvgXml]=3
JS[SvgCss]=8
JS[inlineStyles]=4
JS[You are trying to import]=1
PRODUCTION_SOURCEMAP=entry-7f3592369fd6b2344d7fc4721553187d.js.map total_sources=1405
MAP_SOURCES[react-native-svg]=113
MAP_SOURCES[css-select]=0
MAP_SOURCES[css-what]=0
MAP_SOURCES[domutils]=0
MAP_SOURCES[css-tree]=0
MAP_SOURCES[minimatch]=0
MAP_SOURCES_CSS_MODULE=[]
```

Dev bundle (Metro `http://localhost:8081`):

```text
css-select     0
css-what       0
domutils        0
css-tree       0
minimatch      0
SvgXml          5
SvgCss          10
inlineStyles   5
```

Catatan interpretasi:
- `SvgXml`/`SvgCss`/`inlineStyles` yang muncul di bundle adalah export dan pesan stub `deprecated.tsx` (`You are trying to import ... moved to a sub-package`), bukan implementasi CSS/XML. `SvgXml` memang diekspor dari `ReactNativeSVG.ts` (`./xml`), tetapi tidak dipanggil oleh aplikasi.
- **Build-time exposure:** `npm install`, `npm audit`, dan Expo CLI (`@expo/fingerprint` memakai `minimatch`) berjalan di mesin pengembang dengan input proyek lokal yang tepercaya. Tidak ada input pengguna aplikasi yang mencapai tooling ini.
- **Runtime bundle presence:** core `react-native-svg` ADA (113 source di sourcemap; `RNSVGSvgAndroid` ada); `css-select`, `css-what`, `domutils`, `css-tree`, `minimatch` TIDAK ADA.
- **Reachable vulnerable code:** TIDAK ADA. Modul yang memiliki advisory tidak dikirim ke bundle.
- **Exploitability melalui input tidak tepercaya:** TIDAK ADA jalur saat ini. Aplikasi tidak memakai API CSS/XML/URL SVG dan tidak memasukkan teks pengguna ke elemen SVG.

## 5. Remediation options

### A. Patch non-breaking yang kompatibel dengan Expo SDK 58

Tidak tersedia:
- `react-native-svg` 15.16.0 adalah versi bundled Expo SDK 58 (`bundledNativeModules.json`). Versi terbaru 15.16.2 masih bergantung `css-select ^5.1.0` dan `css-tree ^1.1.3`.
- `css-what@8.1.0` dan `domutils@4.1.2` sudah dipatch, tetapi `css-select@5.2.2` membatasi `css-what ^6.1.0` dan `domutils ^3.0.1`. `css-select@7.0.0` memakai versi baru, tetapi di luar `react-native-svg` `^5.1.0`.
- `minimatch` yang dipatch (`11.0.1+`/`11.0.8+`) di luar `@expo/fingerprint@0.22.0` `^10.2.6`; versi 10.x terbaru (10.2.6) masih terdampak.

Kesimpulan: tidak ada patch non-breaking yang menghilangkan advisory tanpa override major.

### B. Transitive dependency override

Secara teknis dimungkinkan menambahkan `overrides` npm untuk memaksa `css-what@8.1.0`/`domutils@4.1.2` di bawah `css-select@5.2.2` (atau `css-select@7.0.0` di bawah `react-native-svg`), serta `minimatch@11.0.23` di bawah `@expo/fingerprint`. Namun:
- Semua override tersebut berada di luar rentang semver yang diminta package induk (`css-what ^6.1.0`, `domutils ^3.0.1`, `css-select ^5.1.0`, `minimatch ^10.2.6`), sehingga kompatibilitas API tidak terbukti tanpa pengujian.
- `domutils@4` memakai `domhandler@6`/`domelementtype@3`, `css-select@7` juga meninggalkan `boolbase@1`, dan `minimatch@11` mengubah dependency internal.
- Karena kode tersebut tidak masuk bundle saat ini, override tidak memberi manfaat keamanan runtime, tetapi menambah risiko build dan runtime.
- Bila tetap dipertimbangkan, override harus diuji terpisah dengan seluruh regression test, Expo Doctor, Android export, dan physical Android QA sebelum diterima.

Kesimpulan: **tidak direkomendasikan sekarang**.

### C. Pembatasan penggunaan API SVG dan input

Sudah menjadi praktik saat ini dan direkomendasikan dipertahankan:
- Hanya import root `react-native-svg` untuk `Svg` dan `Circle` dengan props numerik internal dan warna theme token.
- Dilarang/ tidak boleh ditambahkan tanpa review keamanan baru: `react-native-svg/css`, `SvgXml`, `SvgUri`, `SvgCss`, `SvgCssUri`, `SvgWithCss`, `LocalSvg`, `WithLocalSvg`, `inlineStyles`, prop `css`, SVG dari URL, XML parsing, atau CSS selector parsing dari input pengguna.
- Rekomendasi lanjutan (setelah persetujuan architectural review): tambahkan aturan statis di `scripts/check-boundaries.mjs` atau test statis yang gagal bila `mobile/src` mengimpor API tersebut, serta dokumentasikan larangan ini di `design.md`/security notes.

Kesimpulan: mitigasi yang tepat untuk menjaga kondisi saat ini.

### D. Alternatif visualisasi yang lebih aman

Mengganti donut chart berbasis SVG dengan ring segmen berbasis React Native `View` (mis. 60-120 segmen radial, atau pendekatan pie setengah lingkaran berotasi) akan menghapus `react-native-svg` beserta `css-select`/`css-what`/`domutils`/`css-tree`, sehingga `npm audit` kembali ke 3 moderate `minimatch` (yang sudah ada sebelum M4C.1). Tradeoff:
- Geometri segmen kecil dan kelengkungan kurang akurat dibanding arc SVG; lebih banyak kode presentasi kustom dan potensi masalah layout/font scaling.
- Membutuhkan rework `CategoryBreakdownChart`, `CategoryBreakdownRow` (penanda warna), test, dan re-verifikasi visual/fisik.
- Tidak diperlukan jika architectural review menerima kondisi bahwa kode rentan tidak ada di bundle.

Kesimpulan: fallback bila kebijakan rilis melarang advisory baru, bukan pilihan utama saat ini.

## 6. Risk assessment per advisory

Karena modul rentan tidak ada di bundle, semua advisory berikut tidak dapat dijangkau dari aplikasi saat ini. Likelihood dinilai untuk kondisi kode saat ini; jika suatu saat `react-native-svg/css` diimpor atau SVG/CSS tidak tepercaya diproses, likelihood berubah menjadi relevan dan status release blocker berlaku.

| Advisory | Likelihood | Impact | Runtime reachability | Exploit prerequisites | Existing mitigations | Residual risk | Recommended remediation | Blocker / acceptance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GHSA-4x64-245j-54h4 (css-what, moderate, CSS injection) | Very Low | Rendah (scope CSS konsumen) | Tidak ada (0 di bundle) | Import `react-native-svg/css` + selector tepercaya dikendalikan penyerang + dirangkai ke stylesheet | Not bundled; hanya `Svg`/`Circle`; tidak ada CSS/SVG pengguna | Low | Pertahankan Opsi C; monitor upstream | Temporary risk acceptance candidate |
| GHSA-2xp8-p559-r942 (css-what, moderate, stack overflow) | Very Low | Rendah (DoS/crash) | Tidak ada | Import API CSS + `parse()` selector sangat nested | Not bundled; tidak ada input SVG/CSS | Low | Opsi C + monitor | Temporary risk acceptance candidate |
| GHSA-9j36-46c5-8qff (css-what, moderate, stack overflow) | Very Low | Rendah (DoS/crash) | Tidak ada | Import API CSS + `stringify()` AST sangat nested | Not bundled; tidak ada input SVG/CSS | Low | Opsi C + monitor | Temporary risk acceptance candidate |
| GHSA-42h4-gpjh-8xhf (domutils, high, CPU quadratic) | Very Low | Tinggi (DoS/event loop) | Tidak ada | Import API CSS + banyak node HTML/XML tidak tepercaya ke `removeSubsets()` | Not bundled; tidak ada XML/SVG pengguna | Low | Opsi C + monitor; jika fitur SVG eksternal ditambah, patch/override dulu | Temporary risk acceptance candidate; **blocker jika untrusted SVG/XML ditambahkan** |
| GHSA-qx47-vpjg-465w (domutils, moderate, CPU quadratic) | Very Low | Rendah | Tidak ada | Import API CSS + `find()`/`findAll()` pada dokumen nested | Not bundled | Low | Opsi C + monitor | Temporary risk acceptance candidate |
| GHSA-f3vc-4w2g-4762 (domutils, moderate, stack overflow) | Very Low | Rendah | Tidak ada | Import API CSS + ekstraksi teks dokumen nested | Not bundled | Low | Opsi C + monitor | Temporary risk acceptance candidate |
| GHSA-5pwf-qwq7-cwxj (domutils, moderate, stack overflow) | Very Low | Rendah | Tidak ada | Import API CSS + `findOne`/`existsOne`/`getElementById` pada dokumen nested | Not bundled | Low | Opsi C + monitor | Temporary risk acceptance candidate |
| GHSA-pvqx-4ghw-x6gp (domutils, moderate, CPU quadratic) | Very Low | Rendah | Tidak ada | Import API CSS + `compareDocumentPosition`/`uniqueSort` pada node nested | Not bundled | Low | Opsi C + monitor | Temporary risk acceptance candidate |
| GHSA-67qx-9g9r-35qr (domutils, high, memory amplification) | Very Low | Tinggi (heap exhaustion) | Tidak ada | Import API CSS + `getFeed()` RSS/Atom tidak tepercaya | Not bundled | Low | Opsi C + monitor | Temporary risk acceptance candidate; **blocker jika feed/SVG eksternal ditambahkan** |
| GHSA-g3hv-75wg-m249 (minimatch, moderate, globparts amplification) | Very Low | Rendah (build tooling) | Tidak ada (0 di bundle) | Pattern glob tidak tepercaya masuk `@expo/fingerprint`/Expo CLI; bukan jalur aplikasi | Tidak ada input user ke tooling; minimatch tidak di bundle | Low | Monitor update Expo/Fingerprint | Temporary risk acceptance candidate |
| GHSA-c859-jr93-m5j4 (minimatch, moderate, escape mismatch) | Very Low | Rendah (build tooling) | Tidak ada (0 di bundle) | `minimatch.escape()` dipakai pada input tidak tepercaya di tooling; bukan jalur aplikasi | Tidak ada input user ke tooling; minimatch tidak di bundle | Low | Monitor update Expo/Fingerprint | Temporary risk acceptance candidate |

Catatan:
- Tidak ada advisory critical (0 critical).
- `npm audit --omit=dev` identik dengan `npm audit`; jangan salah membaca `dev: 0` sebagai "tidak ada dependency runtime" - `expo` dan seluruh transitifnya termasuk prod dependency.
- Tidak ada klaim risiko nol. Residual risk berasal dari keberadaan package di `node_modules`/lockfile dan kemungkinan perubahan kode di masa depan yang mengimpor API CSS/XML.

## 7. Rekomendasi keputusan

1. **Terima sementara risiko ini (Opsi C)**: pertahankan `react-native-svg@15.16.0` karena kode rentan tidak masuk bundle runtime dan tidak dapat dijangkau input tidak tepercaya. Tidak perlu perubahan dependency sekarang.
2. **Jangan jalankan override buta** (Opsi B) atau `npm audit fix --force`; jangan downgrade Expo.
3. **Tambahkan guard statis setelah persetujuan** (bukan bagian audit ini): larangan import `react-native-svg/css`, `SvgXml`, `SvgUri`, `SvgCss`, `SvgWithCss`, `LocalSvg`, `WithLocalSvg`, `inlineStyles`, dan prop `css` pada source mobile. Jika guard tidak tersedia, code review wajib memeriksa setiap import baru dari `react-native-svg`.
4. **Monitor upstream**: `react-native-svg` (15.x masih `css-select ^5.1.0`), `css-select`/`css-what`/`domutils`, `@expo/fingerprint`/`minimatch`, dan Expo SDK. Evaluasi ulang saat Expo SDK 59/update tersedia.
5. **Jika kebijakan rilis mewajibkan `npm audit` bersih**: pilih Opsi D (donut tanpa dependency) daripada override semver-major. Hal ini membutuhkan perubahan kode dan re-verifikasi, menunggu keputusan architectural review.
6. **Bukan release blocker untuk M4C saat ini**, tetapi M4C tetap **WAITING USER VERIFICATION** karena 13 item physical QA dan targeted visual regression QA belum dikonfirmasi.

## 8. Dampak terhadap Expo Go, Android bundle, dan kebutuhan perubahan

- **Expo Go 58.0.7**: `react-native-svg@15.16.0` adalah versi bundled Expo SDK 58, sehingga module native tersedia di Expo Go tanpa development build. `npx expo-doctor` tetap 20/20; `npx expo install --check` melaporkan dependency up to date (verifikasi M4C.1).
- **Android bundle**: `.hbc` production tetap 3.117.447 bytes (`entry-898ca929c7f27a98a93886541b36f604.hbc`), memuat core `react-native-svg` (`RNSVGSvgAndroid`) tetapi tidak memuat modul dengan advisory. Sourcemap production 1.405 source, 113 di antaranya `react-native-svg`, 0 dari package terdampak.
- **Perubahan dependency diperlukan?** Tidak untuk kondisi saat ini. `react-native-svg@15.16.0` sudah terpasang sebagai versi Expo SDK 58; tidak ada override, downgrade, atau upgrade yang diterapkan. Bila architectural review menolak risk acceptance, perubahan diperlukan berupa penggantian donut ke Opsi D (menghapus dependency) atau override dengan bukti kompatibilitas dan regression penuh.

## 9. Batasan audit

- Audit dilakukan dari source, metadata npm/GitHub Advisory, dev bundle, production JS, sourcemap, dan `.hbc`. Tidak ada eksekusi kode rentan dengan input berbahaya pada perangkat karena API tersebut tidak dipakai aplikasi dan tidak ada input tidak tepercaya yang mencapainya.
- Physical Android QA M4C.1 sedang berlangsung; status M4C tetap menunggu verifikasi pengguna.
- Metro development server tetap dijalankan: session `proc_db4c7dede4df`, wrapper PID 1620, node Metro PID 5716, `exp://192.168.18.21:8081`.
- Tidak ada perubahan dependency atau source yang dilakukan pada tahap audit ini. Working tree hanya berisi dokumen ini dan pembaruan dokumentasi.
