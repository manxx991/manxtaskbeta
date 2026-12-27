# Dasar Desain Aplikasi

Versi: 0.2  
Tanggal: 16 Desember 2026  
Platform: Android  
Stack target: React Native, Expo, TypeScript, dan Firebase. Prototipe saat ini: React/Vite dan localStorage.  
Nama aplikasi: belum ditentukan  
Sumber kebutuhan: PRD_Aplikasi_Pelajar_MVP_v0.1.md  
Referensi aktif: prototipe.html dan ekspor layar pada folder design; referensi desain.webp menjadi inspirasi awal.

## 1. Tujuan dan batas dokumen

Dokumen ini menjadi acuan warna, tipografi, komponen, navigasi, tata letak, serta keadaan UI untuk aplikasi tugas, jadwal belajar, dan keuangan pribadi bagi siswa serta mahasiswa.

Keputusan pengguna yang menjadi dasar: putih dan biru, tema gelap yang disesuaikan, Android, akun, tiga modul inti, penggunaan offline, dan hasil awal berupa APK uji coba.

Keputusan terbaru pengguna: dua dompet berlabel Cash/Cashless; header datar di luar Beranda; konten maksimum 390. Metode login, mata uang akhir, serta anggaran kategori tetap mengikuti PRD.

Dokumen ini mengarahkan desain dan prototipe yang sudah ada. Peninjauan 16 Desember membaca source; hasil build/browser diberi atribusi sebagai laporan pengguna dan tidak dinyatakan telah diulang.

## 2. Pembacaan referensi dan arah visual

Gambar lokal memperlihatkan aplikasi keuangan dengan header biru keunguan, nominal besar, panel putih berujung membulat, kartu ringkas, pemilih periode, serta tombol tambah melayang di tengah navigasi bawah.

Adaptasi untuk aplikasi ini:

- Putih dan biru menjadi identitas utama sesuai permintaan pengguna.
- Gradien biru hanya pada Beranda. Layar Tugas, Jadwal, Keuangan, detail, serta formulir memakai header datar dengan judul dan divider.
- Nominal utama, kelas berikutnya, atau tugas terdekat menjadi fokus sesuai layar.
- Panel umum menyambung setelah header tanpa overlap. Panel membulat yang masuk ke area gradien hanya pada Beranda sesuai prototipe.
- Tombol tambah di tengah dipakai bersama oleh ketiga modul.
- Pada Android, gunakan status bar, safe area, keyboard, dan navigasi sistem Android. Bingkai iPhone pada referensi bukan bagian UI aplikasi.

### 2.1 Referensi dari awesome-design-md

Tabel ini adalah penilaian kesesuaian desain, bukan klaim bahwa ketiganya identik dengan gambar pengguna.

| Referensi | Bagian yang relevan | Adaptasi |
| --- | --- | --- |
| Coinbase | Identitas putih dengan satu aksen biru dan penyajian informasi finansial yang jelas. | Menjadi pembanding utama untuk palet serta hierarki nominal. |
| Loom | Permukaan putih, biru kobalt, dan bentuk kartu yang lembut. | Menguatkan karakter ramah untuk siswa/mahasiswa dengan radius yang lebih terkendali. |
| Revolut | Kontras terang/gelap dan bahasa visual produk keuangan. | Menginspirasi kedalaman permukaan gelap; rincian tema navy di sini dirancang khusus. |

Koleksi tersebut berisi analisis visual situs. Ukuran heading, jarak antarseksi, dan navigasi web perlu disesuaikan untuk penggunaan mobile.

Komposisi terbaru mengikuti prototipe.html serta ekspor pada folder design. Gambar awal tetap menginspirasi bentuk dan palet; teks, logo, font berlisensi, serta data merek lain tidak disalin.

Fitur yang terlihat pada gambar, seperti lampiran struk, konversi mata uang, dan laporan kuartal/tahunan, tidak otomatis masuk MVP. Cakupan fungsional tetap mengikuti PRD.

## 3. Karakter desain dan alasan pilihan

**Pembacaan desain:** aplikasi pendamping belajar dengan header gradien khusus Beranda, header datar pada layar kerja, panel jelas, serta dua dompet Cash/Cashless.

| Aspek | Arah | Alasan |
| --- | --- | --- |
| Karakter | Tenang, ramah, teratur | Digunakan berulang untuk catatan pribadi dan belajar. |
| ENERGY | 2, seimbang | Mengikuti karakter prototipe yang dipilih tanpa mengalahkan informasi. |
| RHYTHM | 2, konsisten dengan variasi terarah | Daftar tugas, agenda waktu, dan ringkasan uang mempunyai kebutuhan berbeda. |
| MOTION | 1, minimal | Feedback singkat; tidak ada gerak dekoratif atau animasi setiap section. |
| Motif identitas | Gradien Beranda, kartu membulat, header datar untuk layar kerja | Memisahkan ringkasan harian dari pencatatan. |
| Fokus | Satu informasi utama pada tiap layar | Pengguna dapat menentukan tindakan berikutnya dengan cepat. |
| Kedalaman | Permukaan berlapis dengan bayangan terbatas | Membedakan sheet, dialog, serta tombol tambah dari isi biasa. |

Biru dipakai untuk aksi dan pilihan aktif. Hijau, amber, serta merah hanya menjelaskan keadaan tertentu. Kategori dan pelajaran tidak diberi warna acak sebagai dekorasi.

## 4. Sistem warna

Gunakan token semantik, bukan menulis kode hex berulang pada setiap komponen.

| Token | Tema terang | Tema gelap | Penggunaan |
| --- | --- | --- | --- |
| background | #F8FAFC | #0B1220 | Latar seluruh layar |
| surface | #FFFFFF | #111C2F | Kartu, formulir, dan navigasi |
| surfaceRaised | #FFFFFF | #17243B | Dialog dan bottom sheet |
| surfaceMuted | #F1F5F9 | #1E2F4D | Kelompok field dan permukaan pendukung |
| text | #0F172A | #F1F5F9 | Judul, isi, dan nominal utama |
| textSecondary | #475569 | #CBD5E1 | Keterangan yang tetap penting |
| textMuted | #5B6B82 | #94A3B8 | Metadata, placeholder, dan label pendukung |
| primary | #2563EB | #60A5FA | Aksi utama, tab terpilih, dan tautan |
| primaryPressed | #1D4ED8 | #93C5FD | Aksi utama saat ditekan |
| onPrimary | #FFFFFF | #0B1220 | Teks/ikon di atas primary dan primaryPressed |
| primaryContainer | #DBEAFE | #172F52 | Pilihan aktif dengan penekanan lembut |
| onPrimaryContainer | #1E40AF | #BFDBFE | Teks/ikon di atas primaryContainer |
| borderSubtle | #E2E8F0 | #2A3A53 | Pemisah dekoratif, bukan batas kontrol |
| borderControl | #64748B | #64748B | Batas field, checkbox, dan kontrol aktif |
| focus | #1D4ED8 | #93C5FD | Indikator fokus |
| success | #166534 | #86EFAC | Teks status berhasil |
| successContainer | #DCFCE7 | #123426 | Latar status berhasil |
| warning | #92400E | #FCD34D | Teks peringatan |
| warningContainer | #FEF3C7 | #3A2C16 | Latar peringatan |
| danger | #B91C1C | #FCA5A5 | Teks kesalahan atau tindakan merusak |
| dangerContainer | #FEE2E2 | #3D1D2A | Latar pesan kesalahan |
| disabledSurface | #E2E8F0 | #26344D | Latar kontrol nonaktif |
| onDisabled | #475569 | #CBD5E1 | Label kontrol nonaktif |
| progressTrack | #CBD5E1 | #26344D | Jalur progress anggaran |
| heroStart | #1D4ED8 | #172F52 | Awal header biru, atau warna solid fallback |
| heroEnd | #2563EB | #1E3A5F | Akhir header dengan gradien satu keluarga biru |
| onHero | #FFFFFF | #F1F5F9 | Nominal dan teks utama pada header |
| onHeroMuted | #EFF6FF | #BFDBFE | Keterangan pada header |
| heroControl | #1E40AF | #1E3A5F | Latar kontrol kecil pada header |

### 4.1 Tema terang

Latar aplikasi adalah putih kebiruan dengan kartu putih. Tombol utama biru menggunakan teks putih. Panel isi tidak dipenuhi warna biru; warna tersebut memandu pengguna ke aksi serta informasi terpenting.

Gradien heroStart ke heroEnd hanya pada Beranda. Header layar lain memakai surface, judul, dan divider; token hero tidak mewarnai formulir atau Keuangan.

### 4.2 Tema gelap

Latar berwarna navy gelap dengan kartu sedikit lebih terang. Panel yang putih pada tema terang berubah menjadi surface, sedangkan dialog memakai surfaceRaised.

Header Beranda memakai gradien navy; layar lain memakai surface. Tombol utama memakai biru terang dengan label onPrimary yang gelap.

Tema gelap mengubah seluruh permukaan, field, kalender, dropdown, chart, snackbar, dan navigasi, bukan hanya warna latar halaman.

### 4.3 Aturan warna bermakna

- Pemasukan: label dan tanda tambah; success dapat menjadi aksen.
- Pengeluaran: label dan tanda minus; nominal tetap mudah dibaca. Merah terutama untuk kesalahan, keterlambatan, atau anggaran terlampaui.
- Transfer internal: ikon perpindahan dan label Transfer. Dua dompet sudah dipilih; perpindahan bukan pemasukan atau pengeluaran.
- Cash dan cashless: ikon serta teks yang berbeda; bukan pasangan warna berhasil/gagal.
- Status terlambat dan gagal selalu disertai teks, tidak hanya warna.
- borderSubtle hanya untuk pemisah dekoratif. Field dan checkbox memakai borderControl agar batasnya terlihat.
- Setiap grafik memiliki label serta nilai yang dapat dibaca tanpa mengandalkan warna.

### 4.4 Kontras yang sudah dihitung

Perhitungan luminans sRGB dilakukan untuk 64 pasangan warna yang ditentukan pada spesifikasi:

| Pemeriksaan | Hasil perhitungan |
| --- | --- |
| Teks utama pada surface terang | 17,85:1 |
| Teks utama pada surface gelap | 15,57:1 |
| Label tombol terang pada primary | 5,17:1 |
| Label tombol gelap pada primary | 7,36:1 |
| Nilai terendah pada pasangan teks yang diperiksa | Lebih dari 4,71:1 |
| Nilai terendah pada pasangan kontrol yang diperiksa | Lebih dari 3,26:1 |

Target desain adalah minimal 4,5:1 untuk teks biasa dan 3:1 untuk batas kontrol/indikator bermakna. Kedua endpoint gradien header ikut dihitung. Warna alpha, gambar, dan kombinasi baru perlu diuji ulang setelah dirender.

Hasil ini memverifikasi pasangan token, bukan sertifikasi aksesibilitas aplikasi yang belum dibangun.

## 5. Perilaku pergantian tema

Pilihan tampilan berada pada Profil dan pengaturan > Tampilan:

1. Ikuti sistem.
2. Terang.
3. Gelap.

Default rancangan adalah Ikuti sistem. Jika skema sistem tidak tersedia, gunakan Terang.

- Preferensi tersimpan pada perangkat dan tetap tersedia offline.
- Perubahan langsung diterapkan pada seluruh layar terbuka tanpa reload atau menghapus formulir.
- Mode manual tetap berlaku meskipun tema sistem berubah.
- Mode Ikuti sistem merespons perubahan tema sistem.
- Pilihan tema tidak bergantung pada keberhasilan login atau sinkronisasi.
- Muat preferensi lokal sebelum menampilkan halaman inti untuk mengurangi kilatan tema yang salah.
- Status bar memakai ikon gelap di atas latar terang dan ikon terang di atas header biru/permukaan gelap.
- Splash screen serta system bars perlu dikonfigurasi dan diuji pada APK.

## 6. Tipografi, ikon, dan angka

Gunakan font sistem Android, seperti Roboto melalui font bawaan platform. Alasannya: familier, jelas untuk teks Indonesia, serta tidak memerlukan unduhan font ketika offline.

| Peran | Ukuran dasar | Line height | Weight |
| --- | --- | --- | --- |
| Nominal/ringkasan utama | 36 | 44 | 700 |
| Judul halaman | 24 | 32 | 700 |
| Judul seksi | 18 | 26 | 700 |
| Isi dan input | 16 | 24 | 400 |
| Tombol utama | 16 | 24 | 500 |
| Metadata dan label | 14 | 20 | 400 atau 500 |
| Label navigasi | 12 | 16 | 500 |

Angka ukuran adalah acuan logical layout React Native, bukan pixel fisik perangkat. Teks mengikuti skala font aksesibilitas pengguna.

Aturan:

- Pertahankan label field di atas input; placeholder bukan pengganti label.
- Hindari seluruh kalimat dalam huruf kapital dan tracking yang lebar.
- Gunakan angka tabular jika font/platform mendukung untuk deretan nominal.
- Nominal penuh tetap tersedia. Jika terlalu panjang, letakkan simbol mata uang pada baris terpisah dan izinkan pembungkusan pada pemisah angka.
- accessibilityLabel membacakan satu nominal utuh, terlepas dari pembungkusan visual.
- Contoh format rupiah hanya contoh desain, bukan penetapan mata uang atau saldo pengguna.
- Gunakan satu keluarga ikon outline untuk tugas, kalender, dompet, tambah, kembali, dan pengaturan. Pilihan ikon berdasarkan fungsi; library ikon belum diwajibkan.
- Ikon standar 24; target sentuh tetap minimal 48 x 48.
- Avatar berasal dari akun atau inisial nama yang tersedia. Identitas/logo aplikasi memakai placeholder sampai nama dan asetnya ditetapkan.

## 7. Spacing, radius, dan kedalaman

### 7.1 Spacing

Skala dasar: 4, 8, 12, 16, 20, 24, 32, dan 48.

| Penggunaan | Acuan |
| --- | --- |
| Margin horizontal layar | 20; menjadi 16 pada lebar di bawah 360 |
| Padding isi kartu | 16 atau 20 |
| Jarak antarbaris dalam kelompok | 8 atau 12 |
| Jarak antarkelompok/section | 24 |
| Jarak judul ke isi | 12 |
| Tinggi minimum tombol dan input | 52 |
| Target sentuh minimum | 48 x 48 |
| Jarak antarkontrol berdekatan | Minimal 8 |

### 7.2 Radius

| Elemen | Radius |
| --- | --- |
| Tag status | 8 |
| Input dan pilihan kategori | 12 |
| Tombol umum | 16 |
| Kartu | 20 |
| Dialog | 24 |
| Sudut atas panel isi dan bottom sheet | 28 |
| Tombol tambah melingkar/avatar | Lingkaran sesuai ukuran |

Tombol simpan lebar pada layar tambah transaksi boleh berbentuk kapsul seperti referensi. Input dan kartu mempertahankan bentuk berbeda sehingga hierarki tetap terbaca.

### 7.3 Kedalaman

- Daftar biasa: surface dan divider; tanpa bayangan pada setiap baris.
- Kartu ringkasan: perbedaan permukaan dengan borderSubtle jika diperlukan.
- Tombol tambah: satu bayangan ringan sebagai penanda bahwa tombol berada di atas navigasi.
- Bottom sheet/dialog: surfaceRaised, scrim hitam, dan bayangan/elevation yang sesuai platform.
- Pada tema gelap, pisahkan lapisan terutama melalui warna permukaan, bukan glow.
- Tidak ada blur pada seluruh halaman atau animasi dekoratif berulang.

## 8. Tata letak mobile dan navigasi

### 8.1 Struktur utama

Empat tujuan navigasi:

| Label | Tujuan | Ikon bermakna |
| --- | --- | --- |
| Beranda | Ringkasan hari ini | Rumah |
| Tugas | Daftar dan pengelolaan tugas | Checklist |
| Jadwal | Agenda belajar | Kalender |
| Uang | Transaksi, saldo, anggaran, laporan | Dompet |

Profil dan pengaturan dibuka dari tombol settings pada header Beranda. Avatar inisial dapat tampil pada halaman Profil dari data akun.

Beranda merupakan usulan fitur pendukung pada PRD. Struktur empat tab ini adalah usulan navigasi untuk desain, bukan keputusan bahwa seluruh tambahan produk telah disetujui.

### 8.2 Navigasi bawah sesuai referensi

Urutan visual: Beranda, Tugas, slot Tambah, Jadwal, Uang.

- Tinggi dasar bar 72 ditambah safe area bawah.
- Slot tengah dialokasikan khusus; bukan tab kelima.
- Tombol tambah berdiameter 56 dan menonjol sekitar 20 di atas batas bar.
- Tombol membuka sheet dengan pilihan Tambah tugas, Tambah jadwal, dan Catat transaksi.
- Tiap pilihan langsung menuju formulir yang sesuai.
- Tombol diberi nama aksesibel Tambah catatan.
- Tab aktif dibedakan melalui ikon terisi/penanda bentuk, weight label, serta warna primary.
- Empat tujuan tetap memiliki label teks.
- Tidak ada lonceng dekoratif tanpa tujuan atau pusat notifikasi yang benar-benar dirancang.
- Sisakan ruang akhir daftar agar item terakhir tidak tertutup bar, tombol tambah, atau snackbar.
- Jika navigator sudah mencadangkan ruang tab bar, jangan menambahkan inset bar yang sama dua kali.

Formulir penuh dan detail memakai tombol kembali. Navigasi bawah disembunyikan pada formulir agar pengguna fokus menyelesaikan satu aksi.

### 8.3 Perubahan lebar dan font

| Kondisi | Perilaku |
| --- | --- |
| Lebar di bawah 360 | Satu kolom; padding 16; kartu ringkasan ditumpuk. |
| Lebar 360 sampai 479 | Padding 20; dua kartu kecil hanya jika label dan nilai tetap muat. |
| Lebar 480 sampai 599 | Konten maksimum 390 dan dipusatkan; sisa lebar menjadi margin luar. |
| Lebar 600 atau lebih | Konten tetap maksimum 390 untuk kesetiaan prototipe; perluasan tablet memerlukan rancangan tersendiri. |
| Font besar, sekitar 160% ke atas | Naikkan tinggi komponen; jika label tab tidak muat, gunakan navigasi dua kolom dengan label utuh dan pisahkan tombol tambah. |
| Landscape atau keyboard terbuka | Formulir dapat digulir; aksi simpan tetap dapat dijangkau; tidak menutup field aktif. |

Maksimum 390 bukan lebar tetap: pada layar 320, konten tetap menyusut dengan padding aman. Tidak ada horizontal scroll pada halaman utama. Strip pilihan hari boleh digulir mendatar dalam kontainernya sendiri dengan penanda yang jelas.

### 8.4 Perilaku responsif teks besar (M4C.3)

Implementasi: `mobile/src/theme/responsive.ts` (`useResponsiveLayout`). Kondisi `compact` aktif bila `fontScale > 1.05` atau lebar tersedia < 380 dp.

- Baris ringkasan/anggaran (`MonthlyReportSummary.SummaryRow`, `BudgetProgressCard.AmountRow`) berubah dari dua kolom menjadi satu kolom: label di atas, nominal di bawah, mendapat lebar penuh.
- Nominal penting tidak boleh dipenggal di tengah angka: nominal kompak memakai `numberOfLines={1}` dengan `adjustsFontSizeToFit` dan `minimumFontScale={0.85}` (tidak pernah mengecil di bawah 85% ukuran ter-skala); nominal non-kompak memakai `flexShrink: 0` agar label yang mengalah, bukan nominal.
- Pusat donut memakai padding horizontal lebih kecil (8 dp vs 36 dp) dan `maxWidth: 146` agar `Total pengeluaran` dan `Rp100.000` tetap di lubang donut.
- `CategoryBreakdownRow` kompak: nama, nominal, persentase pada baris terpisah.
- `FinancialTrendChart`: saat teks besar, lebar sumbu Y menjadi 112 dp (normal 68 dp) dan label sumbu X dikurangi menjadi 3 label tersebar (2 label bila lebar plot < 240 px). Daftar nominal mingguan lengkap tetap ditampilkan di bawah grafik.
- Layar Uang (`WalletBalanceCard`): kartu Cash/Cashless ditumpuk vertikal saat compact, bukan dipaksa berdampingan.
- Tidak ada `allowFontScaling={false}` global dan tidak ada ellipsis untuk nominal penting.

## 9. Komponen dan state interaksi

| Komponen | Bentuk dan perilaku |
| --- | --- |
| AppHeader | Header datar surface, judul h1, kembali/aksi relevan, dan divider; konten maksimum 390. |
| SummaryHero | Khusus Beranda: sapaan, tanggal, settings, dan gradien. Kelas berikutnya berada pada kartu isi. |
| ContentPanel | Panel biasa setelah header datar. Hanya panel Beranda memakai sudut atas 28 dan masuk sedikit ke gradien. |
| PrimaryButton | primary/onPrimary; min tinggi 52; saat ditekan memakai primaryPressed; loading mempertahankan label dan lebar. |
| SecondaryButton | surfaceMuted/text dengan batas bila diperlukan; tidak bersaing dengan aksi utama. |
| DestructiveButton | Label tindakan spesifik; danger; konfirmasi menyebut data yang akan dihapus. |
| TextField | Label tetap, input min 52, borderControl; fokus memakai focus; error tampil di bawah field. |
| FilterChip | Status terpilih memakai primaryContainer/onPrimaryContainer, tanda centang atau bentuk aktif, dan label. |
| TaskRow | Checkbox bertarget 48, judul, pelajaran, tenggat, serta prioritas; judul membuka detail, checkbox hanya mengubah selesai. |
| ScheduleRow | Kolom waktu dan isi kelas; guru/dosen serta ruangan membungkus ke baris berikutnya. |
| TransactionRow | Ikon kategori, keterangan/tanggal, serta jenis dan nominal; detail dibuka dengan ketukan. |
| BudgetProgress | Track dan fill disertai terpakai/batas/sisa; bar dibatasi 100%, angka kelebihan tetap ditampilkan. |
| BottomSheet | Judul, isi, tutup, scrim; tombol Back Android menutup sheet; sheet panjang dapat digulir. |
| SyncBanner | Status offline/pending/gagal dan tindakan yang relevan; tidak mengunci pengelolaan data. |
| Snackbar | Satu komponen global dari store, permukaan inverse text/surface, aria-live, ruang aman di atas nav; pesan sukses mengikuti hasil simpan nyata. |

Semua kontrol memiliki keadaan normal, ditekan, fokus, nonaktif, dan loading bila relevan. Aksi tersedia melalui ketukan; swipe bukan satu-satunya cara mengedit atau menghapus.

## 10. Rancangan layar

### 10.1 Login dan pendaftaran

Urutan isi: identitas aplikasi sebagai teks/placeholder, judul Masuk, formulir metode login yang dipilih, aksi utama, dan tautan bantuan yang tersedia.

- Siapkan varian email/kata sandi dan Google sebagai alternatif sampai keputusan PRD ditegaskan.
- Jika kedua provider dipilih, tombol Google tetap mengikuti aset/identitas provider yang benar.
- Tampilkan error di dekat field atau pesan tingkat formulir sesuai penyebab.
- Pesan offline untuk login awal berbeda dari kegagalan kata sandi.
- Keyboard tidak menutup field atau tombol kirim.
- Jangan menggambar statistik pengguna, testimonial, atau logo final untuk mengisi ruang.

### 10.2 Beranda

Komposisi terbaru mengikuti prototipe:

1. Header gradien dengan tanggal, sapaan seperti Halo, [nama], dan tombol settings.
2. Kartu Kelas berikutnya.
3. Daftar Tugas terdekat dengan checkbox yang mengubah status dan memberi snackbar sesuai hasil aksi.
4. Kartu Ringkasan keuangan: saldo total, pengeluaran bulan ini, dan pemakaian anggaran bila tersedia.
5. Jadwal hari ini.

Konten maksimum 390 dan tetap menyusut. Panel Beranda merupakan pengecualian yang membulat dan masuk ke area gradien. Layar kerja lain memakai panel biasa tanpa overlap. Angka berasal dari akun atau data contoh yang ditandai.

Catatan implementasi native (24 Desember 2026, masukan pengguna): pada Beranda, **Saldo total** diletakkan pada baris tersendiri di atas **Pemasukan bulan ini** dan tidak digabung dalam baris yang sama.

### 10.3 Daftar dan detail tugas

- Judul Tugas dan filter status/pelajaran.
- Tugas belum selesai diurutkan menurut tenggat sesuai PRD.
- Metadata memakai ukuran 14; judul tidak dipotong sebelum konteksnya dapat dimengerti.
- Label Terlambat muncul bersama tanggal/jam, bukan warna merah saja.
- Detail menyediakan edit, tandai selesai/buka kembali, serta hapus melalui menu yang jelas.
- Empty state: Belum ada tugas. Aksi: Tambah tugas.
- Filter tanpa hasil: Tidak ada tugas yang sesuai. Aksi: Atur ulang filter.

Catatan M2-B (27 Desember 2026): Daftar Tugas native mempertahankan filter status `Semua/Aktif/Selesai` (ChoiceChip) dan menambahkan filter pelajaran lewat `BottomSheet` "Filter tugas". Isi sheet: `Semua <pelajaran>`, `Tanpa <pelajaran>`, seluruh pelajaran aktif milik akun (terurut nama, dengan jumlah tugas), pelajaran arsip yang masih direferensikan tugas historis (tag `Arsip`, terurut setelah yang aktif), tombol `Reset filter` dan `Terapkan filter` yang tetap di bawah daftar yang dapat di-scroll. Pilihan di sheet adalah draft; baru berlaku setelah `Terapkan filter`, dan menutup sheet (ikon tutup atau tombol Back Android) tidak mengubah filter yang aktif. `Reset filter` hanya mengubah draft ke Semua pelajaran. Istilah mengikuti `subjectTerms`: mahasiswa memakai `mata kuliah`, siswa memakai `mata pelajaran`.

Filter pelajaran yang diterapkan tampil pada tombol filter (`Filter <pelajaran>` saat tidak aktif, `Tanpa <pelajaran>`, atau `<Mata kuliah>: <nama>` saat aktif), tombol hapus filter 48 dp di sebelahnya, dan baris `Filter aktif` + deskripsi filter (menambahkan `(arsip)` untuk pelajaran arsip). Menghapus filter pelajaran tidak mengubah filter status; reset seluruh filter hanya lewat aksi `Atur ulang filter` pada empty state. Bila pelajaran yang difilter sudah tidak tersedia secara sah (dihapus atau arsip tanpa tugas historis), filter pelajaran direset ke Semua pelajaran dan pengguna diberi tahu lewat snackbar.

Empty state dibedakan: `Belum ada tugas` (tekanan utama `Tambah tugas`), `Tidak ada tugas yang sesuai` dengan deskripsi filter aktif dan aksi `Ubah filter` (membuka sheet) serta `Atur ulang filter` (kembali ke semua status dan semua pelajaran), dan pesan `Belum ada <pelajaran> aktif` di dalam sheet filter. Filter adalah state tampilan per akun: tidak disimpan ke database/cloud, tidak membuat operasi sinkronisasi, dan direset saat akun berganti.

### 10.4 Tambah atau edit tugas

Formulir penuh dengan urutan: judul, pelajaran, tenggat, prioritas, pengingat, catatan, lalu Simpan tugas.

Label field mengikuti istilah siswa/mahasiswa yang dipilih. Error tidak menghapus input. Meninggalkan formulir dengan perubahan yang belum disimpan memunculkan pilihan tetap mengedit atau keluar.

Setelah simpan lokal berhasil, kembali ke daftar/detail dan tampilkan status Menunggu sinkronisasi jika offline.

### 10.5 Jadwal

- Header periode dan pemilih Hari/Minggu.
- Tampilan Hari menggunakan daftar agenda dengan kolom waktu.
- Tampilan Minggu menggunakan kelompok per hari, bukan tujuh kolom kecil yang menyulitkan pembacaan.
- Strip hari memiliki target sentuh yang cukup dan boleh digulir dalam kontainernya.
- Benturan menampilkan nama kelas dan waktu yang bertabrakan.
- Detail menampilkan guru/dosen, ruangan, serta pengaturan pengingat.
- Formulir jadwal: pelajaran, hari, mulai, selesai, ruangan, guru/dosen, pengingat.
- Empty state: Belum ada jadwal. Aksi: Tambah jadwal.

### 10.6 Keuangan

Acuan aktif P20 memakai dua dompet berlabel Cash dan Cashless.

1. Header datar berjudul Keuangan dan aksi anggaran.
2. Dua kartu saldo Cash/Cashless dengan ikon dan nominal.
3. Akses Atur saldo awal serta Transfer antar-dompet.
4. Ringkasan pemasukan dan pengeluaran.
5. Progress anggaran.
6. Transaksi terbaru dan laporan bulanan.

Saldo total adalah jumlah kedua kartu dan dipakai pada ringkasan Beranda/laporan yang sesuai. Keuangan tidak memakai hero gradien. Data belum lengkap tidak diganti saldo nol; label saldo, pengeluaran, dan selisih periode dibedakan.

Catatan implementasi native (24 Desember 2026, masukan pengguna): urutan dashboard Keuangan adalah Total saldo saat ini (baris penuh), Cash/Cashless, Ringkasan bulanan (pemilihan periode, Pemasukan pada baris sendiri, Pengeluaran pada baris sendiri), ringkasan anggaran read-only, Saldo awal, aksi transaksi/transfer/kategori, lalu Transaksi terbaru. Saldo total saat ini tidak diberi label sebagai saldo historis periode terpilih.

### 10.7 Catat transaksi

Adaptasi layar Add Expense pada referensi:

- Header datar: judul Catat transaksi. Nominal input besar berada pada isi formulir, bukan hero gradien.
- Panel isi biasa: Pemasukan/Pengeluaran, kategori, tanggal, sumber dana Cash/Cashless, catatan, lalu Simpan transaksi.
- Pilihan kategori memakai ikon dan nama; grid dua atau tiga kolom hanya jika target 48 dan teks tetap muat.
- Pada layar sempit/font besar, kategori berubah menjadi daftar satu kolom.
- Input nominal mempunyai label aksesibel dan menerima format lokal yang nanti ditetapkan.
- Hindari menampilkan konversi mata uang, lampiran, atau nomor kartu yang belum menjadi fitur produk.
- Saat keyboard terbuka, tombol simpan dapat dicapai melalui gulir atau footer yang memperhitungkan keyboard.

### 10.8 Laporan dan anggaran

- Laporan menyediakan pilihan bulan, pemasukan, pengeluaran, dan selisih.
- Urutan kategori pengeluaran dari terbesar ke terkecil membantu menjawab ke mana uang digunakan.
- Grafik opsional harus menjawab pertanyaan tertentu. Contoh: kategori pengeluaran terbesar, menggunakan bar horizontal beserta nominal.
- Grafik tren memerlukan rangkaian tanggal yang benar dan label periode; tanpa data, tampilkan keadaan kosong.
- Persentase perubahan hanya muncul bila data periode pembanding tersedia.
- Anggaran menampilkan batas, jumlah terpakai, sisa atau kelebihan.
- Anggaran total dan per kategori menggunakan varian sesuai keputusan PRD.

Catatan implementasi native M4C (25 Desember 2026): `/budget` menampilkan pemilih periode, `BudgetProgressCard` (batas, terpakai, sisa/kelebihan, persentase aktual, status teks, bar dibatasi 100%), dan rincian kategori. `/budgetForm` membuat/mengubah satu anggaran total per bulan; penghapusan anggaran belum didukung domain. `/report` menampilkan pemasukan, pengeluaran, selisih bersih (net cash flow), ringkasan anggaran, grafik mingguan pemasukan/pengeluaran, dan breakdown kategori. Grafik memakai React Native `View` + `StyleSheet` + token tema (tanpa library chart tambahan). Saldo saat ini tidak ditampilkan sebagai saldo akhir historis karena shared core belum memiliki saldo historis per periode.

Catatan refinement M4C.1 (25 Desember 2026): grafik aktivitas keuangan adalah grouped vertical bar chart berbasis `View` (sumbu X rentang minggu, sumbu Y Rupiah, grid lines, dua bar berdampingan, legend, daftar nominal eksak). Distribusi pengeluaran per kategori adalah donut chart memakai `react-native-svg@15.16.0` (versi bundled Expo SDK 58) dengan total pengeluaran di tengah dan legenda nama/nominal/persentase di bawahnya. `BudgetProgressCard` tetap memakai progress bar. Detail: `PHASE6A_M4C_REFINEMENT_REPORT.md`.

Catatan M5 (27 Desember 2026): layar autentikasi native memakai logo resmi ManxTask (`BrandLogo`, aset lokal `mobile/assets/branding/logo-full.png` dan `logo-mark.png`) di atas brand surface putih pada light maupun dark mode. Login/registrasi/lupa kata sandi memakai `AppInput`, `PasswordInput`, `AppButton`, `AppCard`, `ErrorState`, `ScreenContainer`, validasi `mobile/src/features/auth/authValidation.ts`, dan tidak menampilkan tombol provider yang berpura-pura berhasil. Mode login saat ini adalah development in-memory (`mobile/src/platform/memoryAuth.ts`) dan bukan production authentication. Diverifikasi otomatis di MuMuPlayer: auth E2E 38 PASS (termasuk keyboard/IME, label tab `Beranda` satu baris pada font 1.3/1.6/2.0, lebar 450 dp), targeted regression 13 PASS, 0 FAIL, 0 runtime error. Verifikasi visual final: POC-07A/B/C dan VR-01/VR-02/VR-09 PASS (terpisah dari automated assertion); visual keyboard avoidance NOT VERIFIED karena IME MuMuPlayer height 0. Detail: `PHASE6A_M5_REPORT.md`, `PHASE6A_FINAL_REPORT.md`, `BRAND_GUIDELINES.md`.

Catatan M2-A (27 Desember 2026): `/profileSetup` native menampilkan Nama panggilan (wajib) dan Tipe profil (Mahasiswa default / Siswa) memakai `saveProfile`, dapat diakses dari tombol `Edit profil` di `/settings`; pengguna tanpa nama diarahkan ke layar ini setelah login. Preferensi tema adalah preferensi perangkat (bukan akun) yang disimpan lewat `DevicePreferencesRepository` (memory adapter pada M2) dan tetap berlaku saat login/logout/ganti akun; persistence lintas process restart tetap Phase 7A. Detail: `PHASE6B_M2_REPORT.md`.

### 10.9 Profil dan pengaturan

Kelompok isi: akun, tampilan, pengingat, sinkronisasi, serta Muat data contoh dengan konfirmasi. Dialog menjelaskan data yang ditambahkan dan saldo awal yang diganti. Penanda contoh harus dapat dikenali pada entitas terkait.

Pilihan tema memperlihatkan tiga opsi radio dengan contoh permukaan kecil. Contoh tersebut mengikuti token aplikasi, bukan screenshot aplikasi lain.

Status sinkronisasi menjelaskan waktu sinkron terakhir serta jumlah perubahan pending bila dapat diketahui dengan benar. Detail teknis seperti ID operasi atau pesan stack tidak ditampilkan dalam alur pengguna.

Catatan M2-C (27 Desember 2026): `/settings` native menampilkan kartu `Penyimpanan dan sinkronisasi` dengan mode penyimpanan aktual (`Memori sementara (development)` atau `Penyimpanan perangkat`), jumlah operasi tertunda milik akun aktif (`Operasi tertunda akun ini: N`), pernyataan bahwa sinkronisasi cloud belum tersedia, serta notice `Memori sementara`/`Belum persisten` bila relevan. Tidak ada payload `syncQueue`, ID operasi, credential, atau klaim tersinkronisasi, dan layar S-26 (`/sync`) tidak dibuat. Dialog logout menyebut jumlah operasi tertunda, menjelaskan operasi tidak dikirim dan tidak dihapus saat keluar, mempertahankan sesi saat `Batal`, menolak keluar saat save berlangsung, dan menawarkan `Coba simpan lagi` (bukan opsi buang perubahan) saat save terakhir gagal. Data lokal yang corrupt atau gagal dimuat menampilkan layar aman `Data lokal belum bisa dibaca`/`Data lokal gagal dimuat` dengan `Coba muat ulang`; data lama tidak ditimpa dan tidak ada reset otomatis. Detail: `PHASE6B_M2_REPORT.md` bagian 12.

## 11. Model dompet Cash/Cashless yang sudah diputuskan

OQ-02 ditutup. Cash/Cashless tetap menjadi label UI, masing-masing mempunyai saldo awal, transaksi, dan arus transfer. Model label tanpa saldo terpisah tidak lagi menjadi alternatif aktif.

| Bagian | Acuan |
| --- | --- |
| P20 | Dua kartu saldo Cash/Cashless serta akses transfer dan saldo awal. |
| P30 | Transfer dengan pratinjau saldo sebelum/sesudah; total tetap. |
| P31 | Saldo awal kedua dompet dan tanggal mulai pencatatan. |
| P19 | Arsip model label lama; bukan acuan implementasi baru. |

Transfer harus positif dan tidak melebihi saldo asal; penolakan menyebut dompet serta saldo tersedia. Transfer tidak masuk pemasukan, pengeluaran, atau konsumsi anggaran. Koreksi saldo awal, biaya, dan semantik tanggal mulai tetap mengikuti OQ-06.

Representasi prototipe: WalletSetup, WalletTransfer, walletSetup/transfers pada AppState, serta paymentType untuk dompet transaksi.

## 12. Empty, loading, offline, dan error

| Keadaan | Tampilan dan teks |
| --- | --- |
| Pertama kali, belum ada data | Penjelasan singkat serta satu aksi tambah yang sesuai modul. |
| Data lokal sedang dibuka | Placeholder struktur yang mengikuti isi sebenarnya; bukan saldo nol palsu. |
| Sinkronisasi awal belum selesai | Menyiapkan data akun. Penanda bahwa ringkasan belum lengkap. |
| Offline tanpa perubahan | Offline. Data yang tersimpan di HP tetap dapat digunakan. |
| Offline dengan perubahan | Tersimpan di HP. Akan disinkronkan saat terhubung. |
| Sinkronisasi berjalan | Menyinkronkan perubahan, dengan indikator proses pada area status. |
| Sync gagal sementara | Belum dapat menyinkronkan. Perubahan tetap tersimpan di HP. Aksi: Coba lagi. |
| Perlu login kembali | Pesan sesi dan aksi Masuk kembali; catatan lokal tidak dibuang diam-diam. |
| Konflik dua perangkat | Jelaskan data mana yang berbeda dan pilihan yang ditetapkan kebijakan konflik PRD. |
| Notifikasi tidak diizinkan | Pengingat belum aktif. Aksi menuju pengaturan izin. |
| Anggaran terlampaui | Tampilkan jumlah kelebihan dan label Terlampaui, bukan warna saja. |
| Penulisan lokal gagal | Belum tersimpan. Pertahankan formulir dan tampilkan langkah pemulihan. |

Kesalahan penting tetap tersedia sampai ditangani. Pesan sukses singkat tidak mengklaim data sudah berada di cloud jika baru tersimpan lokal.

## 13. Aksesibilitas dan gerak

- Teks biasa ditargetkan minimal 4,5:1. Kontrol dan indikator penting minimal 3:1 terhadap latar yang berdekatan.
- Target sentuh minimal 48 x 48 dengan jarak yang cukup.
- Uji skala font 100%, 130%, 160%, dan 200%.
- Gunakan accessibilityLabel, role, hint bila diperlukan, serta state selected/checked/disabled/busy yang sesuai pada React Native.
- TalkBack membacakan judul tugas, tenggat, keadaan selesai, jenis transaksi, dan nominal dalam urutan yang logis.
- Checkbox dan ketukan baris tetap dapat dibedakan oleh teknologi bantu.
- Fokus keyboard perangkat keras terlihat, mengikuti urutan visual, dan kembali ke pemicu setelah dialog ditutup.
- Tombol Back Android menutup sheet/dialog sebelum berpindah layar.
- Grafik memiliki ringkasan teks atau daftar nilai.
- Gerak mengikuti MOTION 1: feedback singkat dan transisi sheet seperlunya, tanpa koreografi atau animasi berulang.
- Pengurangan gerak dari pengaturan aksesibilitas menghilangkan transisi non-esensial.
- Tidak ada pulse, bounce, autoplay, atau animasi angka saldo berulang.

Angka durasi adalah spesifikasi desain, bukan pengukuran performa aplikasi.

## 14. Token awal untuk implementasi TypeScript

Blok ini adalah acuan awal. Tempatkan token pada satu modul tema ketika aplikasi dibuat; seluruh komponen mengambil warna dari tema yang sudah di-resolve.

```ts
export const themeColors = {
  "light": {
    "background": "#F8FAFC",
    "surface": "#FFFFFF",
    "surfaceRaised": "#FFFFFF",
    "surfaceMuted": "#F1F5F9",
    "text": "#0F172A",
    "textSecondary": "#475569",
    "textMuted": "#5B6B82",
    "primary": "#2563EB",
    "primaryPressed": "#1D4ED8",
    "onPrimary": "#FFFFFF",
    "primaryContainer": "#DBEAFE",
    "onPrimaryContainer": "#1E40AF",
    "borderSubtle": "#E2E8F0",
    "borderControl": "#64748B",
    "focus": "#1D4ED8",
    "success": "#166534",
    "successContainer": "#DCFCE7",
    "warning": "#92400E",
    "warningContainer": "#FEF3C7",
    "danger": "#B91C1C",
    "dangerContainer": "#FEE2E2",
    "disabledSurface": "#E2E8F0",
    "onDisabled": "#475569",
    "progressTrack": "#CBD5E1",
    "heroStart": "#1D4ED8",
    "heroEnd": "#2563EB",
    "onHero": "#FFFFFF",
    "onHeroMuted": "#EFF6FF",
    "heroControl": "#1E40AF"
  },
  "dark": {
    "background": "#0B1220",
    "surface": "#111C2F",
    "surfaceRaised": "#17243B",
    "surfaceMuted": "#1E2F4D",
    "text": "#F1F5F9",
    "textSecondary": "#CBD5E1",
    "textMuted": "#94A3B8",
    "primary": "#60A5FA",
    "primaryPressed": "#93C5FD",
    "onPrimary": "#0B1220",
    "primaryContainer": "#172F52",
    "onPrimaryContainer": "#BFDBFE",
    "borderSubtle": "#2A3A53",
    "borderControl": "#64748B",
    "focus": "#93C5FD",
    "success": "#86EFAC",
    "successContainer": "#123426",
    "warning": "#FCD34D",
    "warningContainer": "#3A2C16",
    "danger": "#FCA5A5",
    "dangerContainer": "#3D1D2A",
    "disabledSurface": "#26344D",
    "onDisabled": "#CBD5E1",
    "progressTrack": "#26344D",
    "heroStart": "#172F52",
    "heroEnd": "#1E3A5F",
    "onHero": "#F1F5F9",
    "onHeroMuted": "#BFDBFE",
    "heroControl": "#1E3A5F"
  }
} as const;

export type ThemeName = keyof typeof themeColors;
export type ThemePreference = ThemeName | "system";

export function resolveTheme(
  preference: ThemePreference,
  systemScheme: "light" | "dark" | null | undefined,
): ThemeName {
  return preference === "system" ? (systemScheme ?? "light") : preference;
}

export const spacing = {
  1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 12: 48,
} as const;

export const radius = {
  tag: 8, input: 12, button: 16, card: 20, dialog: 24, panel: 28, full: 999,
} as const;

export const componentSize = {
  touchTarget: 48,
  buttonMinHeight: 52,
  inputMinHeight: 52,
  icon: 24,
  bottomBarMinHeight: 72,
  quickAddDiameter: 56,
} as const;
```

Catatan implementasi:

- Gunakan useColorScheme/Appearance untuk membaca preferensi sistem, dengan pilihan manual lokal di atasnya.
- Pada Expo Android, periksa konfigurasi userInterfaceStyle dan kebutuhan expo-system-ui sesuai SDK yang digunakan.
- Hubungkan resolved theme ke navigator, modal, input, kalender, chart, dan system bars.
- Pilihan tema mempunyai state terpisah dari data tugas/keuangan dan tidak menunggu jaringan.
- Overlay menggunakan scrim hitam sekitar 40% pada tema terang dan 60% pada tema gelap; teks ditempatkan pada permukaan sheet, bukan langsung pada scrim.
- Input dan tombol memakai minHeight; tinggi bertambah ketika font besar.
- safe area dan keyboard inset dikelola pada shell layar, tanpa menumpuk padding secara ganda.
- File ini tidak menetapkan versi dependency atau membangun arsitektur sinkronisasi. Rujuk PRD untuk kebutuhan data.

## 15. Pedoman penulisan antarmuka

Gunakan bahasa Indonesia yang singkat dan langsung.

| Konteks | Teks acuan |
| --- | --- |
| Aksi tugas | Tambah tugas, Simpan tugas, Tandai selesai |
| Aksi jadwal | Tambah jadwal, Simpan jadwal |
| Aksi uang | Catat transaksi, Simpan transaksi |
| Data lokal berhasil | Tersimpan di HP |
| Data cloud berhasil | Tersinkron |
| Pending | Menunggu sinkronisasi |
| Hapus | Hapus tugas ini? disertai judul data terkait |
| Belum ada transaksi | Belum ada transaksi. Catat pemasukan atau pengeluaran pertamamu. |

Nama pengguna dan nominal berasal dari akun/data nyata. Untuk mockup, tandai sebagai Data contoh untuk desain. Jangan memasukkan foto orang, statistik pemakaian, atau testimoni fiktif.

## 16. Checklist implementasi dan peninjauan

Checklist berikut adalah target pengujian UI, belum dianggap lulus sebelum aplikasi dibuat.

- [ ] Seluruh layar mempunyai varian terang dan gelap.
- [ ] Pilihan Ikuti sistem/Terang/Gelap tersimpan dan dapat digunakan offline.
- [ ] Halaman inti tidak muncul dalam tema yang salah saat preferensi dimuat.
- [ ] Modal, keyboard/input, pemilih tanggal, dropdown, dan system bars konsisten dengan tema.
- [ ] Gradien hanya di Beranda; header lain datar, panel umum tanpa overlap, dan konten maksimum 390.
- [ ] Tidak ada kode hex liar pada komponen di luar modul token/aset yang diperlukan.
- [ ] Tidak ada horizontal overflow halaman pada lebar 320, 360, 390, 412, 480, dan 600.
- [ ] Font 200% tidak menutupi label, nominal, tombol, dan navigasi.
- [ ] Item daftar terakhir dapat dicapai di atas tab bar dan tombol tambah.
- [ ] Keyboard tidak menghalangi input aktif atau aksi simpan.
- [ ] Keempat tab mempunyai tujuan, dan tombol tambah membuka tiga pilihan yang berfungsi.
- [ ] TalkBack serta keyboard perangkat keras dapat mencapai dan mengoperasikan kontrol.
- [ ] Semua state kosong, loading, offline, pending, gagal, serta konflik tersedia.
- [ ] Saldo nol dibedakan dari data yang belum tersedia.
- [ ] Transfer internal dan cash/cashless mengikuti keputusan PRD.
- [ ] Perubahan nominal memperbarui saldo, laporan, dan anggaran secara konsisten.
- [ ] Grafik menjelaskan data nyata dengan label dan periode.
- [ ] Tidak ada elemen klik dekoratif atau fitur gambar referensi yang masuk tanpa keputusan scope.
- [ ] Pengurangan gerak dihormati.
- [ ] APK diperiksa pada perangkat Android fisik, bukan hanya preview editor.

## 17. Hasil pemeriksaan dokumen

| Area | Status | Bukti dan batas |
| --- | --- | --- |
| Arah visual | PASS, spesifikasi | Permintaan putih/biru, tema gelap, serta gambar lokal menjadi dasar tertulis. |
| Palet dan tema | PASS, perhitungan token | 29 token per tema; 64 pasangan kontras diperiksa tanpa pasangan gagal pada target yang ditentukan. |
| Tujuan komponen | PASS, spesifikasi | Setiap komponen utama mempunyai perilaku dan setiap layar mempunyai fokus. |
| Hierarki serta karakter | PASS, spesifikasi | Dials, alasan warna, tipografi, motif panel, radius, dan penggunaan bayangan ditetapkan. |
| Keadaan UI | PASS, spesifikasi | Empty/loading/offline/pending/error/konflik dijelaskan beserta tindakan. |
| Integritas scope | PASS, dokumen | OQ-02 ditutup dan P20/P30/P31 aktif; keputusan produk lain tetap mengikuti PRD. |
| Klaim dan aset | PASS, dokumen | Tidak ada logo, foto profil, metrik, atau data pengguna yang dibuat seolah-olah nyata. |
| Render dan click-through | Belum diulang pada peninjauan ini | Pengguna melaporkan 19 rute di 390/320, tema gelap, dan sheet kategori; sesi ini hanya membaca source/dokumen. |

Pemeriksaan dokumen bukan bukti bahwa APK sudah memenuhi aksesibilitas, notifikasi, sinkronisasi, atau performa.

### 17.1 Pekerjaan implementasi yang masih terbuka

Status per 23 Desember 2026 (Phase 4). Detail bukti ada di `QA_REPORT.md`.

- Autentikasi web: adapter Firebase Authentication (email/kata sandi) dan Auth Emulator sudah tersedia dan teruji (15 tes). Build produksi tidak pernah memakai emulator atau beralih diam-diam ke pratinjau: konfigurasi tidak valid menampilkan configuration error; mode demo hanya lewat `VITE_AUTH_MODE=preview` dan berlabel jelas. Sinkronisasi cloud dan Firestore Security Rules belum dibuat; operasi pending masih tersimpan lokal. Proyek Firebase produksi, Google Sign-In, dan verifikasi email belum diuji.
- Transfer, saldo awal, dan checkbox Beranda: sudah memakai commit tunggal (`applyCommit`), mencatat operasi pending termasuk `walletSetup`, dan menahan state committed saat penulisan gagal. Bar "Belum tersimpan" dengan tindakan "Coba lagi" tampil di atas layar. Formulir memakai ID draf tetap dan `upsertById`, sehingga retry lalu simpan ulang tidak membuat duplikat.
- Pemisahan data dan saldo per akun: sudah melalui `scopeState`, `walletSetupsByOwner`, `guardOwnership`, dan filter `ownerUid` di `walletBalances`.
- Data contoh: hanya dimuat pada akun kosong, ID stabil, metadata `isDemo`/`demoBatchId` pada semua entitas dan saldo awal, label Contoh pada layar terkait, dan penghapusan hanya menghapus batch contoh milik akun.
- Kontras dan aksesibilitas: 30 rute x 2 tema pada 390px, sheet/dialog, layar auth, save error bar, panel data rusak, dan configuration error lulus pemeriksaan kontras otomatis WCAG AA; axe-core 4.14.1 (WCAG 2.0/2.1/2.2 A+AA) melaporkan 0 violation. Skip link memindahkan fokus ke `#main` tanpa mengubah rute. Audit manual dengan TalkBack dan perangkat Android fisik belum dilakukan.
- Phase 5B: domain murni berada di `src/core/`, port di `src/application/ports.ts`, antrean commit serial di `src/application/commitQueue.ts`, adapter web di `src/infrastructure/web/`. Token tema universal di `src/core/theme/tokens.ts` sinkron dengan `src/index.css` lewat `tests/tokens.test.ts`. Detail dan rollback ada di `PHASE5B_REPORT.md`.
- Phase 5C: fondasi native Expo SDK 58 ada di `mobile/` (React Native 0.88.2, React 19.3.0, Expo Router 58.1.2, Hermes) dan memakai shared core root lewat alias `@manxtask/core/*` dan `@manxtask/application/*` tanpa salinan. Theme provider native memakai token shared core; 12 komponen native, navigasi 4 tab + tombol tambah + action sheet, composition root memory development, dan smoke test dev-only tersedia. Expo Doctor 20/20 dan Metro Android export (`.hbc`) sukses. **Runtime Android: USER-VERIFIED PASS** pada HP Android fisik via Expo Go (24 Desember 2026; pengguna mengonfirmasi seluruh checklist termasuk smoke test, Metro log tanpa error). Delivery Gate **GO** dan tag `phase-5c-complete` dibuat. Detail: `PHASE5C_REPORT.md`.
- Phase 6A M3B (pengingat): pilihan pengingat tugas memakai shared `src/core/reminders.ts`: Nonaktif, 180, 360, 1440, 2880, 4320 menit; pengingat jadwal terpisah: Nonaktif, 5, 15, 30, 60, 120 menit. Nilai lama (tugas 15/30/60, jadwal 10) tetap dibaca dan dipertahankan saat edit tanpa migrasi diam-diam. Form dan detail menampilkan peringatan bila waktu pengingat sudah terlewati. Pengingat hanya preferensi; pengiriman notifikasi Android tetap Phase 7C. Detail: `PHASE6A_M3B_REPORT.md`.
- Perbaikan tema: header datar Detail tugas tidak lagi memakai warna teks "on-hero" (sebelumnya judul tugas putih di atas latar putih pada tema terang).
- Belum dikerjakan: APK Android, persistence SQLite/AsyncStorage native, Firebase Authentication native, sinkronisasi Firestore, dan penjadwalan notifikasi pengingat.
- Isolasi `localStorage` bukan batas keamanan terhadap pengguna dengan akses langsung ke penyimpanan browser perangkat.

## 18. Keputusan produk yang tetap terbuka

- Nama aplikasi dan aset identitas.
- Satu atau kedua metode login.
- Mata uang, presisi, saldo awal, koreksi saldo, dan saldo negatif.
- Anggaran total atau per kategori.
- Kebijakan konflik data, logout dengan pending, dan penjadwalan pengingat.
- Status beranda ringkasan sebagai bagian MVP.
- Versi Android serta perangkat yang dijadikan acuan uji.

Rincian pertanyaan dan dampaknya tetap mengacu pada PRD. Dokumen desain tidak mengubah keputusan produk tersebut.

## 19. Referensi

### Referensi visual dan kebutuhan

- Gambar pengguna: referensi desain.webp di folder D:\ManxTask.
- PRD proyek: PRD_Aplikasi_Pelajar_MVP_v0.1.md.
- [Koleksi awesome-design-md](https://github.com/VoltAgent/awesome-design-md).
- [Analisis desain Coinbase](https://getdesign.md/coinbase/design-md).
- [Analisis desain Loom](https://getdesign.md/loom/design-md).
- [Analisis desain Revolut](https://getdesign.md/revolut/design-md).

Analisis merek tersebut dipakai untuk membandingkan karakter visual. Token dan spesifikasi aplikasi ini ditulis khusus untuk kebutuhan pengguna; bukan salinan penuh berkas analisis merek.

### Referensi teknis

- [W3C: Contrast Minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
- [W3C: Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
- [Android: Make apps more accessible](https://developer.android.com/guide/topics/ui/accessibility/apps).
- [React Native: Appearance](https://reactnative.dev/docs/appearance).
- [React Native: Accessibility](https://reactnative.dev/docs/accessibility).
- [Expo: Color themes](https://docs.expo.dev/develop/user-interface/color-themes/).

Referensi diperiksa pada 15 Desember 2026.

