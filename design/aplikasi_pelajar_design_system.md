---
name: "Aplikasi Pelajar — Pendamping Belajar & Keuangan"
description: "Sistem desain Android putih-biru yang tenang, ramah, dan teratur untuk pengelolaan tugas, jadwal belajar, serta keuangan pribadi siswa dan mahasiswa."
---

# Dasar Desain Aplikasi

Versi: 0.1  
Tanggal: 15 Desember 2026  
Platform: Android  
Stack acuan: React Native, Expo, TypeScript, dan Firebase  
Nama aplikasi: belum ditentukan  
Sumber kebutuhan: PRD_Aplikasi_Pelajar_MVP_v0.1.md  
Referensi visual utama: referensi desain.webp di folder proyek, sudah diperiksa secara visual.

## 1. Tujuan dan batas dokumen

Dokumen ini menjadi acuan warna, tipografi, komponen, navigasi, tata letak, serta keadaan UI untuk aplikasi tugas, jadwal belajar, dan keuangan pribadi bagi siswa serta mahasiswa.

Keputusan pengguna yang menjadi dasar: putih dan biru, tema gelap yang disesuaikan, Android, akun, tiga modul inti, penggunaan offline, dan hasil awal berupa APK uji coba.

Pilihan visual di sini merupakan rancangan desain untuk implementasi. Dokumen ini tidak menutup keputusan produk yang masih terbuka pada PRD, terutama metode login, bentuk pemisahan cash/cashless, mata uang, serta anggaran per kategori.

Hasil pekerjaan ini adalah spesifikasi Markdown. Belum ada layar aplikasi atau APK yang dibangun dan diuji melalui dokumen ini.

## 2. Pembacaan referensi dan arah visual

Gambar lokal memperlihatkan aplikasi keuangan dengan header biru keunguan, nominal besar, panel putih berujung membulat, kartu ringkas, pemilih periode, serta tombol tambah melayang di tengah navigasi bawah.

Adaptasi untuk aplikasi ini:

- Putih dan biru menjadi identitas utama sesuai permintaan pengguna.
- Header biru mengangkat satu informasi penting; panel isi lebih tenang untuk membaca dan mengisi data.
- Nominal utama, kelas berikutnya, atau tugas terdekat menjadi fokus sesuai layar.
- Panel isi memakai sudut atas lebih besar daripada kartu di dalamnya.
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

Referensi utama untuk komposisi layar tetap gambar pengguna. Teks, logo, font berlisensi, data contoh, dan struktur halaman pemasaran merek lain tidak disalin ke aplikasi.

Fitur yang terlihat pada gambar, seperti lampiran struk, konversi mata uang, dan laporan kuartal/tahunan, tidak otomatis masuk MVP. Cakupan fungsional tetap mengikuti PRD.

## 3. Karakter desain dan alasan pilihan

**Pembacaan desain:** aplikasi pendamping belajar untuk siswa/mahasiswa, dengan bahasa visual aplikasi keuangan yang lembut, header biru terarah, dan isi yang mudah dipindai.

| Aspek | Arah | Alasan |
| --- | --- | --- |
| Karakter | Tenang, ramah, teratur | Digunakan berulang untuk catatan pribadi dan belajar. |
| ENERGY | 1, tenang | Informasi dan aksi lebih menonjol daripada dekorasi. |
| RHYTHM | 2, konsisten dengan variasi terarah | Daftar tugas, agenda waktu, dan ringkasan uang mempunyai kebutuhan berbeda. |
| MOTION | 2, transisi singkat | Membantu memahami perubahan layar dan pembukaan sheet. |
| Motif identitas | Header biru bertemu panel isi membulat | Mengikuti bentuk utama referensi dan menyatukan tiga modul. |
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

```yaml
colors:
  border-control: "#64748B"
  light:
    background: "#F8FAFC"
    on-background: "#0F172A"
    surface: "#FFFFFF"
    on-surface: "#0F172A"
    surface-raised: "#FFFFFF"
    on-surface-raised: "#0F172A"
    surface-muted: "#F1F5F9"
    on-surface-muted: "#475569"
    text: "#0F172A"
    text-secondary: "#475569"
    text-muted: "#5B6B82"
    primary: "#2563EB"
    on-primary: "#FFFFFF"
    primary-pressed: "#1D4ED8"
    primary-container: "#DBEAFE"
    on-primary-container: "#1E40AF"
    border-subtle: "#E2E8F0"
    focus: "#1D4ED8"
    success: "#166534"
    success-container: "#DCFCE7"
    on-success-container: "#166534"
    warning: "#92400E"
    warning-container: "#FEF3C7"
    on-warning-container: "#92400E"
    danger: "#B91C1C"
    danger-container: "#FEE2E2"
    on-danger-container: "#B91C1C"
    disabled-surface: "#E2E8F0"
    on-disabled: "#475569"
    progress-track: "#CBD5E1"
    hero-start: "#1D4ED8"
    hero-end: "#2563EB"
    on-hero: "#FFFFFF"
    on-hero-muted: "#EFF6FF"
    hero-control: "#1E40AF"
  dark:
    background: "#0B1220"
    on-background: "#F1F5F9"
    surface: "#111C2F"
    on-surface: "#F1F5F9"
    surface-raised: "#17243B"
    on-surface-raised: "#F1F5F9"
    surface-muted: "#1E2F4D"
    on-surface-muted: "#CBD5E1"
    text: "#F1F5F9"
    text-secondary: "#CBD5E1"
    text-muted: "#94A3B8"
    primary: "#60A5FA"
    on-primary: "#0B1220"
    primary-pressed: "#93C5FD"
    primary-container: "#172F52"
    on-primary-container: "#BFDBFE"
    border-subtle: "#2A3A53"
    focus: "#93C5FD"
    success: "#86EFAC"
    success-container: "#123426"
    on-success-container: "#86EFAC"
    warning: "#FCD34D"
    warning-container: "#3A2C16"
    on-warning-container: "#FCD34D"
    danger: "#FCA5A5"
    danger-container: "#3D1D2A"
    on-danger-container: "#FCA5A5"
    disabled-surface: "#26344D"
    on-disabled: "#CBD5E1"
    progress-track: "#26344D"
    hero-start: "#172F52"
    hero-end: "#1E3A5F"
    on-hero: "#F1F5F9"
    on-hero-muted: "#BFDBFE"
    hero-control: "#1E3A5F"
```

### 4.1 Tema terang

Latar aplikasi adalah putih kebiruan dengan kartu putih. Tombol utama biru menggunakan teks putih. Panel isi tidak dipenuhi warna biru; warna tersebut memandu pengguna ke aksi serta informasi terpenting.

Header dapat memakai gradien satu keluarga biru dari heroStart ke heroEnd. Tujuannya membedakan ringkasan dari formulir atau daftar, sesuai referensi. Gunakan satu header seperti ini per layar; warna solid heroStart menjadi fallback.

### 4.2 Tema gelap

Latar berwarna navy gelap dengan kartu sedikit lebih terang. Panel yang putih pada tema terang berubah menjadi surface, sedangkan dialog memakai surfaceRaised.

Header memakai biru navy yang lebih tenang. Tombol utama memakai biru terang dan teks gelap dari onPrimary. Jangan mempertahankan teks putih pada tombol biru terang tanpa mengecek kontrasnya.

Tema gelap mengubah seluruh permukaan, field, kalender, dropdown, chart, snackbar, dan navigasi, bukan hanya warna latar halaman.

### 4.3 Aturan warna bermakna

- Pemasukan: label dan tanda tambah; success dapat menjadi aksen.
- Pengeluaran: label dan tanda minus; nominal tetap mudah dibaca. Merah terutama untuk kesalahan, keterlambatan, atau anggaran terlampaui.
- Transfer internal: ikon perpindahan dan label Transfer, bila model dompet dipilih.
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

```yaml
typography:
  display-lg:
    fontFamily: "Roboto"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Roboto"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  title-md:
    fontFamily: "Roboto"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Roboto"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Roboto"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  label-md:
    fontFamily: "Roboto"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Roboto"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Roboto"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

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

```yaml
spacing:
  1: 4px
  2: 8px
  3: 12px
  4: 16px
  5: 20px
  6: 24px
  8: 32px
  12: 48px
```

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

```yaml
rounded:
  tag: 8px
  DEFAULT: 12px
  input: 12px
  button: 16px
  card: 20px
  dialog: 24px
  panel: 28px
  full: 9999px
```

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

Profil dan pengaturan dibuka dari avatar/inisial pada header. Pengaturan tema, pengingat, serta status sinkronisasi berada di sana.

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
| Lebar 480 sampai 599 | Isi utama dibatasi sekitar 560 dan dipusatkan; formulir tetap satu kolom. |
| Lebar 600 atau lebih | Isi dibatasi sekitar 600; ringkasan boleh dua kolom jika mendukung pemindaian. |
| Font besar, sekitar 160% ke atas | Naikkan tinggi komponen; jika label tab tidak muat, gunakan navigasi dua kolom dengan label utuh dan pisahkan tombol tambah. |
| Landscape atau keyboard terbuka | Formulir dapat digulir; aksi simpan tetap dapat dijangkau; tidak menutup field aktif. |

Tidak ada horizontal scroll pada halaman utama. Strip pilihan hari boleh digulir mendatar dalam kontainernya sendiri dengan penanda yang jelas.

## 9. Komponen dan state interaksi

| Komponen | Bentuk dan perilaku |
| --- | --- |
| AppHeader | Judul/tanggal dan satu akses profil; tinggi mengikuti isi serta safe area. |
| SummaryHero | Satu informasi utama, label jelas, dan paling banyak dua informasi pendukung. |
| ContentPanel | Sudut atas 28; surface; menyambung dari header, bukan modal palsu yang selalu menutupi isi. |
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
| Snackbar | Pesan hasil simpan dan tindakan bila tersedia; tidak menjadi satu-satunya tempat membaca kesalahan penting. |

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

Tujuan: mengetahui tindakan belajar berikutnya tanpa kehilangan gambaran uang.

Urutan:

1. Tanggal dan sapaan dari profil yang tersedia.
2. Fokus kelas berikutnya; jika tidak ada kelas, tampilkan tugas terdekat.
3. Daftar singkat tugas yang perlu perhatian, dengan akses Lihat semua.
4. Ringkasan keuangan bulan berjalan.
5. Status pending/gagal jika perlu ditindaklanjuti.

Header boleh berwarna biru tetapi tidak setinggi layar. Kartu tugas dan ringkasan uang mempunyai susunan berbeda sesuai isi. Angka berasal dari data pengguna.

### 10.3 Daftar dan detail tugas

- Judul Tugas dan filter status/pelajaran.
- Tugas belum selesai diurutkan menurut tenggat sesuai PRD.
- Metadata memakai ukuran 14; judul tidak dipotong sebelum konteksnya dapat dimengerti.
- Label Terlambat muncul bersama tanggal/jam, bukan warna merah saja.
- Detail menyediakan edit, tandai selesai/buka kembali, serta hapus melalui menu yang jelas.
- Empty state: Belum ada tugas. Aksi: Tambah tugas.
- Filter tanpa hasil: Tidak ada tugas yang sesuai. Aksi: Atur ulang filter.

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

Tujuan: melihat kondisi uang dan mencatat transaksi dengan cepat.

Komposisi mengikuti referensi:

1. Header biru dengan pemilih bulan dan satu nominal utama berlabel jelas.
2. Keterangan saldo/pengeluaran; keduanya tidak diberi label yang ambigu.
3. Panel isi membulat dengan ringkasan pemasukan dan pengeluaran.
4. Progress anggaran.
5. Transaksi terbaru dan akses laporan bulanan.

Jika data awal belum lengkap, tampilkan Saldo belum lengkap. Nilai nol hanya ditampilkan jika memang nol, bukan pengganti data yang gagal dimuat.

Jika angka pada header adalah Pengeluaran bulan ini, angka itu tidak boleh diberi label Saldo.

### 10.7 Catat transaksi

Adaptasi layar Add Expense pada referensi:

- Header biru: judul Catat transaksi dan nominal input besar.
- Panel isi: pilihan Pemasukan/Pengeluaran, kategori, tanggal, sumber dana bila berlaku, catatan, serta Simpan transaksi.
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

### 10.9 Profil dan pengaturan

Kelompok isi: akun, tampilan, pengingat, dan sinkronisasi.

Pilihan tema memperlihatkan tiga opsi radio dengan contoh permukaan kecil. Contoh tersebut mengikuti token aplikasi, bukan screenshot aplikasi lain.

Status sinkronisasi menjelaskan waktu sinkron terakhir serta jumlah perubahan pending bila dapat diketahui dengan benar. Detail teknis seperti ID operasi atau pesan stack tidak ditampilkan dalam alur pengguna.

## 11. Varian cash/cashless yang belum diputuskan

| Keputusan produk nanti | Bentuk UI |
| --- | --- |
| Hanya label pembayaran | Pilihan Cash/Cashless pada formulir dan filter/rincian transaksi. Ringkasan tidak mengklaim dua saldo terpisah. |
| Dua dompet | Dua kartu saldo Cash dan Cashless, sumber dana wajib pada transaksi, dan aksi transfer internal. |
| Belum dipilih saat prototipe | Dokumentasikan kedua varian; jangan menampilkan tombol transfer mati pada APK. |

Untuk varian dompet, transfer mempunyai form asal, tujuan, nominal, tanggal, dan catatan. Setelah simpan, tampilkan konfirmasi perpindahan, bukan pesan pengeluaran.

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
- Transisi navigasi/sheet sekitar 160 sampai 220 ms; feedback tekan sekitar 80 sampai 120 ms.
- Pengurangan gerak dari pengaturan aksesibilitas menghilangkan transisi non-esensial.
- Tidak ada pulse, bounce, autoplay, atau animasi angka saldo berulang.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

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
- [ ] Header ringkasan mengikuti token hero; teks tidak dibuat transparan hingga kehilangan kontras.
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
| Integritas scope | PASS, dokumen | Metode login dan cash/cashless tetap mengikuti pertanyaan terbuka PRD. |
| Klaim dan aset | PASS, dokumen | Tidak ada logo, foto profil, metrik, atau data pengguna yang dibuat seolah-olah nyata. |
| Render dan click-through | Tidak berlaku pada hasil ini | Hasilnya Markdown; tidak ada aplikasi yang dapat dijalankan. Checklist bagian 16 tetap terbuka. |

Pemeriksaan dokumen bukan bukti bahwa APK sudah memenuhi aksesibilitas, notifikasi, sinkronisasi, atau performa.

## 18. Keputusan produk yang tetap terbuka

- Nama aplikasi dan aset identitas.
- Satu atau kedua metode login.
- Label cash/cashless atau dua dompet beserta transfer.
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

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
