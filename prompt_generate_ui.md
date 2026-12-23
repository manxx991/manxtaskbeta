# Paket Prompt Generate Seluruh Bagian UI Aplikasi

Versi: 0.2  
Tanggal: 16 Desember 2026  
Folder kerja: D:\ManxTask  
Hasil yang dituju: desain layar atau prototipe Android, bukan implementasi backend/APK.

**Keputusan terbaru:** dua dompet Cash/Cashless sudah dipilih. P20/P30/P31 aktif; P19 menjadi arsip. Gradien hanya di Beranda; header lain datar, panel umum tidak overlap, konten maksimum 390. Dials ENERGY 2 / RHYTHM 2 / MOTION 1.

Dokumen ini mengarahkan desain Android target. Source saat ini adalah prototipe web React/Vite dengan localStorage; hasil desain/prototipe tidak membuktikan Expo/Firebase/APK sudah selesai.

## 1. Cara menggunakan

Paket ini berisi **1 Prompt Induk, 48 ID bagian (47 aktif dan 1 arsip P19), 1 prompt seluruh proyek, 1 prompt konversi tema gelap, dan 1 prompt perbaikan konsistensi**.

1. Berikan PRD_Aplikasi_Pelajar_MVP_v0.1.md, design.md, serta referensi desain.webp kepada generator yang digunakan. Jika generator tidak dapat membaca folder lokal, lampirkan sumber yang didukung atau tempel bagian desain yang relevan.
2. Tempel Prompt Induk.
3. Tempel satu prompt P01-P48 dan pilih parameter yang diperlukan.
4. Hasilkan tema terang terlebih dahulu, lalu pasangan gelap dengan data serta komposisi yang sama.
5. Untuk prompt berparameter, satu nilai parameter menghasilkan satu frame. Jangan menyatukan seluruh keadaan dalam satu layar.
6. Gunakan dataset yang sama ketika berpindah layar agar saldo, jadwal, dan tugas tidak berubah tanpa sebab.
7. Prompt bersyarat adalah alternatif desain, bukan keputusan produk baru.

Contoh susunan permintaan: Prompt Induk + Dataset Contoh + P22 + TEMA=TERANG + TYPE=pengeluaran + MODE=tambah. Cash/Cashless selalu mengacu pada dua dompet.

Nama frame: P22-PENGELUARAN-TAMBAH-L. Pasangan gelapnya memakai suffix D. Untuk kondisi khusus, tambahkan nama state pada nama frame.

**Status:** Inti rancangan mengikuti kebutuhan MVP; Pendukung membantu alurnya; Usulan belum diputuskan; Bersyarat hanya dibuat sebagai alternatif; Keadaan khusus/Pemeriksaan desain memvisualisasikan kondisi, bukan menambah modul produk.

## 2. Prompt Induk

```text
Kamu adalah senior mobile product designer. Buat desain UI Android untuk aplikasi yang mengelola tugas, jadwal belajar, dan keuangan pribadi bagi siswa serta mahasiswa.

Acuan:
1. PRD_Aplikasi_Pelajar_MVP_v0.1.md untuk kebutuhan dan batas scope.
2. design.md untuk warna, tipografi, komponen, dan perilaku UI.
3. prototipe.html dan ekspor pada folder design menjadi acuan komposisi terbaru; referensi desain.webp adalah inspirasi awal.

Hasil yang diminta adalah desain layar/prototipe. Implementasi backend, pembuatan akun layanan, serta APK bukan bagian permintaan ini.

PARAMETER
- TEMA: [TERANG atau GELAP].
- NAMA_APLIKASI: [belum ditentukan, tampilkan placeholder].
- PROFIL: [SISWA atau MAHASISWA; gunakan satu per frame].
- AUTH: [email / google / keduanya; masih alternatif].
- CASH_MODE: dompet, sudah diputuskan; label UI tetap Cash dan Cashless.
- BUDGET_MODE: [total / kategori; masih alternatif].
- CURRENCY: IDR untuk data contoh desain saja, bukan keputusan produk final.
- LAYAR: gunakan ID dan prompt layar yang diberikan setelah prompt induk ini.

FORMAT
- Satu frame per layar, tema, dan keadaan; jangan membuat kolase beberapa ponsel untuk satu prompt layar.
- Acuan viewport Android portrait 390 x 844 logical units; bukan ukuran pixel fisik atau batas perangkat minimum.
- Konten panjang tetap menggulir. Untuk gambar statik, tampilkan viewport utama dan buat frame lanjutan terpisah bila perlu; jangan mengecilkan seluruh isi.
- Tanpa bingkai hardware iPhone, Dynamic Island, mockup perspektif 3D, atau latar presentasi dekoratif.
- Pertahankan status bar, area aman, dan navigasi sistem Android.
- Semua teks pengguna dalam bahasa Indonesia. Gunakan kalimat pendek dan aksi spesifik.
- Tandai kanvas prototipe dengan anotasi Data contoh untuk desain di luar area UI. Jangan menyamarkan dataset contoh sebagai data akun nyata.

BAHASA VISUAL
- Putih dan biru, tenang, ramah, rapi, dengan karakter aplikasi keuangan yang lembut.
- Gradien biru hanya di Beranda. Header layar kerja datar, dengan judul h1 dan divider; panel umum tidak overlap.
- Kartu radius 20, input 12, tombol umum 16, dialog 24. Panel Beranda saja boleh membulat dan masuk ke area gradien.
- Konten maksimum 390 tetap menyusut di lebar 320; layar lebih lebar memakai margin luar, bukan konten 600.
- Dials: ENERGY 2 / RHYTHM 2 / MOTION 1.
- Tombol tambah melingkar berdiameter 56; tombol umum/input min tinggi 52; target sentuh minimal 48 x 48.
- Padding horizontal 20, atau 16 pada lebar di bawah 360. Skala jarak 4/8/12/16/20/24/32/48.
- Font sistem Android/Roboto. Nominal utama 36/44, judul 24/32, section 18/26, body/input 16/24, metadata 14/20, navigasi 12/16.
- Warna status mempunyai fungsi, bukan pelangi dekoratif. Tidak ada glow, glassmorphism berlebihan, atau bayangan besar pada setiap kartu.
- Satu informasi utama pada tiap layar. Jangan membuat semua layar sebagai dashboard statistik yang sama.

TEMA TERANG
- background #F8FAFC; surface dan sheet #FFFFFF; surfaceMuted #F1F5F9.
- text #0F172A; textSecondary #475569; textMuted #5B6B82.
- primary #2563EB; pressed #1D4ED8; label tombol primary #FFFFFF.
- selected background #DBEAFE; selected text #1E40AF.
- header Beranda #1D4ED8 ke #2563EB; teks #FFFFFF/#EFF6FF. Header lain memakai surface dan text.
- batas kontrol #64748B; divider dekoratif #E2E8F0.
- success #166534 pada #DCFCE7; warning #92400E pada #FEF3C7; danger #B91C1C pada #FEE2E2.

TEMA GELAP
- background #0B1220; surface #111C2F; sheet/dialog #17243B; surfaceMuted #1E2F4D.
- text #F1F5F9; textSecondary #CBD5E1; textMuted #94A3B8.
- primary #60A5FA; pressed #93C5FD; label tombol primary #0B1220, bukan putih.
- selected background #172F52; selected text #BFDBFE.
- header Beranda #172F52 ke #1E3A5F; teks #F1F5F9/#BFDBFE. Header lain memakai surface dan text.
- batas kontrol #64748B; divider dekoratif #2A3A53.
- success #86EFAC pada #123426; warning #FCD34D pada #3A2C16; danger #FCA5A5 pada #3D1D2A.

NAVIGASI
- Empat tujuan: Beranda, Tugas, Jadwal, Uang.
- Urutan bawah: Beranda, Tugas, slot Tambah, Jadwal, Uang. Slot Tambah bukan tab kelima.
- Bar min tinggi 72 ditambah safe area; tombol tambah menonjol sekitar 20 di atas bar.
- Tombol tambah membuka Tambah tugas, Tambah jadwal, Catat transaksi.
- Tab aktif memakai warna, bobot label, dan penanda bentuk/ikon. Semua tujuan mempunyai teks.
- Tombol settings pada header Beranda membuka Profil. Avatar inisial dapat tampil pada halaman Profil; tidak ada lonceng dekoratif.
- Form, autentikasi, dan detail penuh tidak memakai navigasi bawah.

INTEGRITAS
- Saldo berbeda dari pengeluaran bulan ini dan selisih bersih. Label harus tepat.
- Transfer internal serta saldo awal tidak dihitung sebagai pemasukan/pengeluaran.
- Data belum lengkap tidak ditampilkan sebagai saldo nol.
- Offline: Tersimpan di HP; belum boleh diberi label Tersinkron.
- Teks error mempertahankan input dan memberi langkah pemulihan.
- Tema gelap mengubah seluruh komponen, bukan sekadar background.
- Tidak ada logo/foto orang final, nomor kartu fiktif, data bank tertaut, AI, gamifikasi, lampiran struk, konversi mata uang, atau fitur v2 tambahan.
- Cash/Cashless sudah dipilih sebagai dua dompet. Metode login dan anggaran kategori tetap alternatif sampai diputuskan.

Jika generator membuat gambar, tuliskan tujuan setiap kontrol sebagai anotasi dan jangan mengklaim interaksinya sudah berjalan. Jika generator membuat prototipe interaktif, hubungkan aksi ke frame yang sesuai dan jelaskan state demo. Jangan mengklaim autentikasi, sinkronisasi, atau notifikasi nyata sudah berfungsi hanya dari desain.

Sekarang kerjakan hanya layar dan varian yang ditentukan pada prompt berikutnya.
```

## 3. Dataset contoh agar semua layar konsisten

Seluruh data bagian ini fiktif untuk prototipe dan harus ditandai **Data contoh untuk desain**. Bukan data akun pengguna dan bukan penetapan mata uang atau aturan produk.

### 3.1 Belajar

Snapshot: **Senin, 14 Desember 2026, pukul 07.00, zona contoh Asia/Jakarta**.

| Data | Isi contoh |
| --- | --- |
| Nama pengguna | [Nama pengguna] |
| Profil contoh | Mahasiswa; untuk varian siswa, sesuaikan istilah guru/mata pelajaran |
| Kelas 1 | Algoritma dan Pemrograman, Senin 08.00-09.40, Lab 02, [Nama pengajar] |
| Kelas 2 | Matematika Dasar, Senin 10.00-11.40, Ruang B1, [Nama pengajar] |
| Tugas 1 | Revisi catatan, tenggat 13 Desember 2026 17.00, Tinggi, Belum selesai, Terlambat |
| Tugas 2 | Latihan percabangan, Algoritma dan Pemrograman, tenggat 15 Desember 2026 23.59, Tinggi, Belum selesai |
| Tugas 3 | Ringkasan matematika, Matematika Dasar, tenggat 16 Desember 2026 20.00, Sedang, Belum selesai |
| Tugas 4 | Latihan variabel, Algoritma dan Pemrograman, tenggat 12 Desember 2026 20.00, Rendah, Selesai |

Pada snapshot tersebut ada tiga tugas belum selesai, satu selesai, dan satu tugas terlambat. Kelas 08.00 merupakan kelas berikutnya, bukan kelas yang sedang berlangsung.

### 3.2 Keuangan dasar, sebelum transfer

Gunakan satu mata uang contoh IDR. Jangan menambahkan transaksi lain tanpa memperbarui seluruh ringkasan terkait.

| Tanggal contoh | Jenis | Kategori/sumber | Nominal | Metode atau dompet |
| --- | --- | --- | --- | --- |
| 1 Desember 2026 | Saldo awal | Cash | Rp200.000 | Cash |
| 1 Desember 2026 | Saldo awal | Cashless | Rp300.000 | Cashless |
| 2 Desember 2026 | Pemasukan | Uang saku | Rp500.000 | Cashless |
| 4 Desember 2026 | Pengeluaran | Transport | Rp25.000 | Cash |
| 5 Desember 2026 | Pengeluaran | Makan | Rp50.000 | Cashless |
| 6 Desember 2026 | Pengeluaran | Kuota | Rp75.000 | Cashless |

Ringkasan yang benar:

| Nilai | Hasil |
| --- | --- |
| Saldo awal gabungan | Rp500.000 |
| Pemasukan Desember | Rp500.000 |
| Pengeluaran Desember | Rp150.000 |
| Selisih bersih Desember | +Rp350.000 |
| Saldo akhir tercatat | Rp850.000 |
| Saldo Cash | Rp175.000 |
| Saldo Cashless | Rp675.000 |
| Anggaran total contoh | Rp500.000 |
| Terpakai | Rp150.000 atau 30% |
| Sisa anggaran | Rp350.000 |

Cash/Cashless adalah dua dompet. Ringkasan total sama dengan jumlah kedua saldo; varian label tanpa saldo terpisah sudah diarsipkan.

### 3.3 Skenario alternatif yang dipisahkan

- **Transfer:** catat Rp50.000 dari Cash ke Cashless pada 7 Desember. Saldo setelah transfer: Cash Rp125.000, Cashless Rp725.000, total tetap Rp850.000. Pemasukan/pengeluaran tidak berubah.
- **Anggaran terlampaui:** tambahkan satu pengeluaran contoh Rp400.000 pada skenario terpisah. Total pengeluaran Rp550.000, kelebihan Rp50.000, saldo akhir Rp450.000. Jangan mencampurkan angka skenario ini dengan ringkasan dasar.
- **Anggaran kategori:** batas Kuota Rp250.000, Makan Rp150.000, Transport Rp100.000. Pemakaian masing-masing Rp75.000, Rp50.000, Rp25.000; total batas tetap Rp500.000.
- **Draft formulir:** nominal dalam field belum dihitung sebagai transaksi tersimpan.
- **Data kosong/parsial:** menggantikan dataset sesuai prompt state; tidak diperlakukan sebagai saldo nol kecuali datanya memang lengkap dan nol.


## 4. Indeks 48 prompt

| Kelompok | ID | Jumlah |
| --- | --- | --- |
| Fondasi | P01 | 1 |
| Akun | P02 sampai P06 | 5 |
| Beranda | P07 | 1 |
| Tugas | P08 sampai P13 | 6 |
| Jadwal | P14 sampai P18 | 5 |
| Keuangan | P19 sampai P31 | 13 |
| Pengaturan | P32 sampai P36 | 5 |
| Navigasi | P37 | 1 |
| Kontrol dan dialog | P38 sampai P40 | 3 |
| Keadaan data | P41 sampai P46 | 6 |
| Pengingat | P47 | 1 |
| Adaptasi | P48 | 1 |

Jumlah ID bagian tetap **48**, terdiri atas **47 aktif dan P19 yang diarsipkan**. Jumlah frame lebih banyak karena tema dan varian keadaan.

## 5. Prompt per layar, komponen, dan keadaan

### P01. Katalog komponen dan gaya

**Kelompok:** Fondasi  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P01-[VARIAN]-[L/D].

Buat katalog desain, bukan halaman pengguna. Tampilkan palet, tipografi, header gradien Beranda, header datar layar kerja, panel umum tanpa overlap, kartu, input, checkbox, jadwal, transaksi, progress, snackbar global, dan navigasi bawah. Sertakan state normal/tekan/fokus/nonaktif/loading serta anotasi ukuran di luar komponen. Konten maksimum 390. Jangan mengecilkan seluruh katalog agar muat satu viewport.
```

### P02. Masuk melalui email, Google, atau keduanya

**Kelompok:** Akun  
**Status:** Bersyarat

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P02-[VARIAN]-[L/D].

Buat layar Masuk dengan parameter AUTH=email, google, atau keduanya. Render hanya satu pilihan AUTH per frame. Gunakan nama [NAMA_APLIKASI] sebagai placeholder teks, judul Masuk, dan kalimat singkat tentang tugas, jadwal, serta keuangan. Varian email menyediakan Email, Kata sandi, tampil/sembunyikan kata sandi, tombol Masuk, Lupa kata sandi, dan akses Daftar. Varian Google berfokus pada tombol Lanjutkan dengan Google. Varian keduanya memakai pemisah Atau tanpa dua CTA biru yang saling bersaing. Aset Google mengikuti aset resmi bila tersedia; jika tidak, gunakan placeholder berlabel. Form tidak tertutup keyboard. Tidak ada navigasi bawah pada layar autentikasi.
```

### P03. Pendaftaran akun email

**Kelompok:** Akun  
**Status:** Bersyarat

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P03-[VARIAN]-[L/D].

Buat layar Daftar yang digunakan hanya jika login email dipilih. Tampilkan field Email, Kata sandi, kontrol tampil/sembunyikan kata sandi, dan tombol Buat akun. Nama dapat dilengkapi pada profil awal agar form tetap ringkas. Tampilkan bantuan kebijakan kata sandi sebagai placeholder aturan yang belum diputuskan, bukan aturan buatan yang diklaim final. Sediakan tautan Sudah punya akun? Masuk. Gunakan input dengan label tetap, pesan error di bawah field, serta keadaan tombol loading yang tidak menggeser layout. Jangan meminta NIM, NISN, alamat rumah, nomor rekening, atau data sekolah yang tidak dibutuhkan PRD.
```

### P04. Pemulihan kata sandi

**Kelompok:** Akun  
**Status:** Bersyarat

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P04-[VARIAN]-[L/D].

Buat satu frame pemulihan kata sandi dengan parameter STATE=permintaan atau terkirim. Pada permintaan, tampilkan judul Lupa kata sandi, field Email, penjelasan singkat, dan Kirim tautan pemulihan. Pada terkirim, tampilkan pesan Jika email terdaftar, tautan pemulihan akan dikirim, alamat tujuan yang disamarkan bila sesuai, serta Kembali ke masuk. Kedua keadaan dibuat pada frame terpisah jika sama-sama diminta. Tidak ada input OTP enam digit karena mekanisme itu belum dipilih. Gunakan komposisi sederhana, ikon surat secukupnya, dan keadaan offline yang menjelaskan bahwa pengiriman membutuhkan internet.
```

### P05. Verifikasi email

**Kelompok:** Akun  
**Status:** Bersyarat

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P05-[VARIAN]-[L/D].

Buat layar Verifikasi email sebagai varian yang belum diputuskan pada PRD. Tampilkan alamat email placeholder, penjelasan membuka tautan dari email, tombol Saya sudah memverifikasi, dan Kirim ulang email. Berikan keadaan proses dan kegagalan pengiriman sebagai varian terpisah. Jangan mengarang batas waktu, hitung mundur, atau jumlah percobaan yang belum ditetapkan. Tindakan kembali tetap tersedia. Tandai status Bersyarat: verifikasi email belum diputuskan pada anotasi frame, di luar area UI pengguna. Pertahankan warna, font, serta bentuk kontrol dari layar Masuk.
```

### P06. Profil awal siswa atau mahasiswa

**Kelompok:** Akun  
**Status:** Usulan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P06-[VARIAN]-[L/D].

Buat satu layar singkat untuk melengkapi profil awal. Tampilkan Nama panggilan dan pilihan Siswa atau Mahasiswa dalam dua opsi radio yang mudah disentuh, lalu Simpan profil. Jelaskan singkat bahwa pilihan ini menyesuaikan istilah mata pelajaran/guru atau mata kuliah/dosen. Kedua profil mempunyai tiga modul yang sama. Jangan membuat perbedaan hak akses, fitur berbayar, atau jenjang sekolah wajib. Gunakan inisial sebagai avatar placeholder dan satu fokus visual pada formulir. Tandai sebagai usulan alur profil awal, bukan keputusan tambahan yang telah disepakati.
```

### P07. Beranda dengan data

**Kelompok:** Beranda  
**Status:** Usulan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P07-[VARIAN]-[L/D].

Buat Beranda sesuai prototipe: header gradien dengan tanggal, sapaan Halo, [nama], dan tombol settings; kartu Kelas berikutnya; daftar tugas dengan checkbox; kartu Ringkasan keuangan; lalu Jadwal hari ini. Gunakan Dataset Contoh Senin 14 Desember 2026 pukul 07.00, dengan kelas 08.00 sebagai berikutnya. Saldo total Rp850.000, pengeluaran Rp150.000, anggaran terpakai 30%. Checkbox menampilkan snackbar hanya sesuai hasil simpan. Konten maksimum 390; panel Beranda boleh masuk sedikit ke gradien. Beranda aktif pada nav.
```

### P08. Daftar tugas

**Kelompok:** Tugas  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P08-[VARIAN]-[L/D].

Buat layar Tugas dengan tab Tugas aktif. Tampilkan judul Tugas, filter Semua, Belum selesai, Selesai, dan pemilih pelajaran/kuliah. Susun Dataset Contoh menurut tenggat untuk tugas yang belum selesai: Revisi catatan, Latihan percabangan, lalu Ringkasan matematika. Beri checkbox dengan target 48, judul, nama pelajaran, tanggal/jam tenggat, dan label prioritas. Tugas selesai dapat ditampilkan sebagai kelompok lebih tenang, bukan dihilangkan dari semua tampilan. Ketukan judul membuka detail; checkbox hanya mengubah status. Label Terlambat memakai teks dan warna danger. Tombol tambah tengah tetap membuka tiga pilihan lintas modul.
```

### P09. Detail tugas

**Kelompok:** Tugas  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P09-[VARIAN]-[L/D].

Buat detail tugas Latihan percabangan. Tampilkan kembali, judul, pelajaran Algoritma dan Pemrograman, tenggat Selasa 15 Desember 2026 pukul 23.59, prioritas Tinggi, status Belum selesai, pengingat sebagai nilai contoh, dan bagian Catatan. Aksi utama Tandai selesai; aksi edit tersedia pada header dan hapus melalui menu dengan konfirmasi. Untuk varian selesai, ganti aksi menjadi Buka kembali dan tampilkan waktu penyelesaian contoh yang berlabel data prototipe. Detail ini bukan formulir; hindari semua informasi terlihat seperti input aktif. Tidak perlu navigasi bawah pada detail penuh.
```

### P10. Tambah atau edit tugas

**Kelompok:** Tugas  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P10-[VARIAN]-[L/D].

Buat formulir tugas dengan parameter MODE=tambah atau edit. Urutan field: Judul tugas, Mata pelajaran/kuliah, Tenggat tanggal, Tenggat waktu, Prioritas, Pengingat, Catatan. MODE=tambah menggunakan field kosong dengan placeholder yang menjelaskan isi; MODE=edit menggunakan Latihan percabangan dari Dataset Contoh. Judul layar dan aksi mengikuti mode, dengan tombol Simpan tugas. Pengingat membuka pemilih khusus. Field error tetap mempertahankan input. Saat keyboard muncul, form dapat digulir dan aksi simpan tetap dapat dicapai. Tidak ada tab bar. Jangan membuat subtugas, lampiran, kolaborator, atau tugas berulang pada MVP ini.
```

### P11. Filter tugas

**Kelompok:** Tugas  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P11-[VARIAN]-[L/D].

Buat bottom sheet Filter tugas di atas daftar tugas dengan scrim sesuai tema. Sertakan status Semua, Belum selesai, Selesai, serta pilihan pelajaran/kuliah yang tersedia pada Dataset Contoh. Tampilkan Terapkan filter, Atur ulang, dan tombol tutup. Pilihan aktif memakai primaryContainer dengan tanda centang dan teks, bukan warna saja. Buat target sentuh 48 dan kelompok label yang jelas. Frame menunjukkan satu kombinasi filter terpilih, sementara isi daftar di belakang meredup tanpa blur berlebihan. Jangan menambah filter dosen, skor, atau properti yang tidak dimiliki tugas.
```

### P12. Kelola mata pelajaran atau mata kuliah

**Kelompok:** Tugas  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P12-[VARIAN]-[L/D].

Buat layar pengelolaan pelajaran yang dapat dibuka dari modul belajar/pengaturan. Parameter PROFIL=siswa atau mahasiswa menentukan judul dan istilah Guru/Dosen. Tampilkan daftar Algoritma dan Pemrograman serta Matematika Dasar sebagai data contoh, dengan nama pengajar placeholder dan aksi Tambah. Ketukan baris membuka edit. Data yang masih dipakai tugas/jadwal mempunyai pilihan Arsipkan atau penjelasan penghapusan yang dibatasi, bukan aksi yang menghapus seluruh riwayat. Gunakan daftar sederhana dengan divider; tidak perlu kartu besar dengan warna acak untuk setiap pelajaran.
```

### P13. Tambah atau edit pelajaran

**Kelompok:** Tugas  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P13-[VARIAN]-[L/D].

Buat formulir pelajaran dengan parameter MODE=tambah atau edit dan PROFIL=siswa atau mahasiswa. Field utama Nama mata pelajaran/kuliah dan Nama guru/dosen opsional. Berikan tombol Simpan. Pada edit, data dari Dataset Contoh tampil di field yang sesuai. Nama kosong menghasilkan pesan Nama pelajaran perlu diisi atau padanannya untuk mahasiswa. Tampilkan keadaan arsip sebagai keterangan terpisah jika diminta, bukan menghapus referensi tugas/jadwal. Form ringkas satu kolom dengan tombol kembali, tanpa tab bar dan tanpa permintaan kode sekolah atau identitas pengajar yang belum menjadi kebutuhan.
```

### P14. Jadwal harian

**Kelompok:** Jadwal  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P14-[VARIAN]-[L/D].

Buat layar Jadwal dengan pilihan Hari aktif, strip hari untuk pekan 14-20 Desember 2026, dan Senin 14 Desember terpilih. Agenda menampilkan Algoritma dan Pemrograman 08.00-09.40 di Lab 02, kemudian Matematika Dasar 10.00-11.40 di Ruang B1. Gunakan kolom waktu yang jelas dan isi kelas yang dapat membungkus ke baris berikutnya. Nama pengajar memakai placeholder. Jangan menandai kelas sedang berlangsung karena snapshot contoh pukul 07.00. Tab Jadwal aktif pada navigasi bawah. Strip hari boleh menggulir dalam kontainernya, sedangkan halaman tidak melebar horizontal.
```

### P15. Jadwal mingguan

**Kelompok:** Jadwal  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P15-[VARIAN]-[L/D].

Buat tampilan Jadwal dengan pilihan Minggu aktif dan rentang 14-20 Desember 2026. Tampilkan kelompok per hari dalam daftar vertikal. Senin mempunyai dua kelas dari Dataset Contoh. Hari lain diberi keterangan Belum ada jadwal pada data contoh, bukan diasumsikan libur akademik. Setiap kelas menampilkan waktu, pelajaran, pengajar, dan ruangan. Beri akses memilih pekan tanpa membuat kalender tujuh kolom yang sempit. Pertahankan shell dan tab Jadwal aktif. Pastikan isi yang tidak muat tetap dapat digulir, tidak dipadatkan dengan ukuran teks kecil.
```

### P16. Detail jadwal

**Kelompok:** Jadwal  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P16-[VARIAN]-[L/D].

Buat detail jadwal Algoritma dan Pemrograman. Tampilkan hari Senin, 08.00-09.40, Lab 02, nama dosen placeholder, serta pengingat yang dinyatakan sebagai nilai contoh. Sajikan informasi sebagai ringkasan yang dapat dipindai dan sediakan Edit jadwal serta menu Hapus. Jelaskan bahwa jadwal berulang mingguan sesuai rancangan MVP. Jangan menawarkan presensi, tautan kelas online, batas semester, atau perubahan hanya satu pertemuan yang belum menjadi scope. Aksi kembali jelas. Jika pengingat nonaktif, tampilkan status Nonaktif dengan tindakan mengaturnya, bukan ikon lonceng tanpa tujuan.
```

### P17. Tambah atau edit jadwal

**Kelompok:** Jadwal  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P17-[VARIAN]-[L/D].

Buat formulir jadwal dengan parameter MODE=tambah atau edit. Tampilkan Mata pelajaran/kuliah, Hari, Waktu mulai, Waktu selesai, Ruangan, Nama guru/dosen, dan Pengingat. Sediakan pemilih hari yang tetap terbaca serta field waktu yang membuka pemilih waktu. Pada MODE=edit, gunakan kelas Algoritma dan Pemrograman dari Dataset Contoh. Tombol Simpan jadwal berada setelah form atau pada footer yang aman terhadap keyboard. Untuk kasus selesai sebelum mulai, tampilkan pesan di field terkait dan pertahankan masukan. Tidak ada tab bar atau field semester yang belum diputuskan.
```

### P18. Benturan jadwal

**Kelompok:** Jadwal  
**Status:** Keadaan khusus

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P18-[VARIAN]-[L/D].

Buat varian formulir edit jadwal ketika Matematika Dasar diubah menjadi Senin 09.00-10.30, sehingga bertabrakan dengan Algoritma dan Pemrograman 08.00-09.40. Tampilkan peringatan yang menyebut kedua nama kelas serta rentang waktu yang bertumpang tindih. Aksi utama Ubah waktu dan opsi Tetap simpan merupakan usulan perilaku, ditandai pada anotasi prototipe. Jangan mengubah jadwal yang tersimpan sebelum pengguna memilih tindakan. Warna warning membantu, tetapi keterangan harus dapat dipahami tanpa warna. Frame tetap menunjukkan konteks formulir, bukan error layar penuh yang memutus alur.
```

### P19. Arsip model label pembayaran

**Kelompok:** Keuangan  
**Status:** Arsip, digantikan P20

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P19-[VARIAN]-[L/D].

P19 adalah arsip eksplorasi label tanpa saldo terpisah. Jangan membuat frame baru dari model lama. Gunakan P20 sebagai layar Uang resmi, dengan dua saldo Cash/Cashless, akses transfer, serta saldo awal. Pertahankan ID P19 hanya untuk jejak desain sebelumnya.
```

### P20. Keuangan dengan dua dompet

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P20-[VARIAN]-[L/D].

Buat layar Keuangan resmi mengikuti P20/prototipe. Header datar berjudul Keuangan; bukan hero gradien. Dua kartu menampilkan Cash Rp175.000 dan Cashless Rp675.000 dari Dataset Contoh sebelum transfer. Tambahkan Atur saldo awal, Transfer antar-dompet, ringkasan pemasukan Rp500.000/pengeluaran Rp150.000, anggaran terpakai 30%, dan transaksi terbaru. Kedua saldo berjumlah Rp850.000. Label tetap Cash/Cashless. Panel umum tidak overlap; konten maksimum 390 dan tetap menyusut pada 320. Tab Uang aktif. Tidak ada rekening bank tertaut atau pembacaan saldo otomatis.
```

### P21. Daftar transaksi dan filter

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P21-[VARIAN]-[L/D].

Buat Semua transaksi untuk Desember 2026. Gunakan pemasukan Rp500.000 dan tiga pengeluaran Dataset Contoh, urut terbaru. Baris memuat kategori, catatan, tanggal, jenis, nominal bertanda tambah/minus, serta dompet Cash/Cashless. Filter jenis dan kategori membuka sheet sesuai parameter STATE. Transfer, bila ada pada skenario, diberi label Transfer dan dikecualikan dari pemasukan/pengeluaran. Ketukan membuka detail. Header datar dan panel biasa; konten maksimum 390.
```

### P22. Catat atau edit transaksi

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P22-[VARIAN]-[L/D].

Buat form transaksi TYPE=pengeluaran/pemasukan dan MODE=tambah/edit. Header datar berjudul sesuai mode; nominal input besar berada pada isi form. Field jenis, kategori, tanggal, sumber dana Cash/Cashless, dan catatan opsional. paymentType berarti dompet yang terkena transaksi, bukan model label terpisah. Simpan transaksi memakai snackbar global sesuai hasil simpan lokal. Draft belum mengubah saldo. Konten maksimum 390, panel tanpa overlap, tanpa tab bar. Tidak ada konversi mata uang, struk, atau rekening tertaut.
```

### P23. Detail transaksi

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P23-[VARIAN]-[L/D].

Buat detail Kuota internet Rp75.000 pada 6 Desember 2026: Pengeluaran, kategori Kuota, nominal minus, sumber dana Cashless, tanggal, dan catatan jika ada. Cash/Cashless selalu menunjuk dua dompet. Sediakan edit dan menu hapus dengan konfirmasi. Header datar, panel tanpa overlap, konten maksimum 390. Pesan hasil mengikuti simpan lokal; jangan menampilkan Pembayaran berhasil untuk pencatatan manual.
```

### P24. Pemilih kategori transaksi

**Kelompok:** Keuangan  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P24-[VARIAN]-[L/D].

Buat sheet Pilih kategori di atas form transaksi. Gunakan kategori contoh Makan, Transport, dan Kuota untuk pengeluaran serta Uang saku untuk pemasukan, sesuai parameter TYPE. Tampilkan kategori dalam grid yang nyaman atau daftar pada font besar. Pilihan aktif memakai primaryContainer, ikon, nama, dan centang. Sediakan akses Kelola kategori dan tombol tutup. Ikon membantu mengenali isi; warna kategori bukan dekorasi pelangi. Jangan memakai kategori pengeluaran pada form pemasukan tanpa aturan yang jelas. Pertahankan draft nominal di belakang sheet.
```

### P25. Kelola kategori

**Kelompok:** Keuangan  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P25-[VARIAN]-[L/D].

Buat layar Kelola kategori dengan kelompok Pemasukan dan Pengeluaran. Tampilkan Uang saku, Makan, Transport, serta Kuota sebagai data contoh. Sediakan Tambah kategori, edit melalui ketukan baris, dan arsipkan kategori yang sudah dipakai. Informasi singkat menjelaskan bahwa pengarsipan mempertahankan riwayat transaksi. Jangan menawarkan hapus yang membuat transaksi kehilangan kategorinya. Gunakan daftar dengan label dan ikon yang konsisten, bukan kumpulan kartu besar. Layar ini dibuka dari modul Keuangan dan mempunyai tombol kembali.
```

### P26. Tambah atau edit kategori

**Kelompok:** Keuangan  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P26-[VARIAN]-[L/D].

Buat formulir kategori dengan parameter MODE=tambah atau edit. Field: Nama kategori dan Jenis transaksi Pemasukan/Pengeluaran. Jika pilihan ikon disediakan sebagai usulan visual, batasi pada ikon fungsional yang konsisten dan jangan menjadikannya field wajib baru. Aksi utama Simpan kategori. Pada edit kategori yang sudah dirujuk transaksi, jelaskan dampak perubahan jenis atau batasi perubahan tersebut menurut aturan yang nanti diputuskan, tanpa memindahkan riwayat secara diam-diam. Tampilkan error nama kosong dekat field. Tidak ada pemilihan warna wajib atau kategori buatan yang diklaim sebagai data pengguna.
```

### P27. Ringkasan anggaran

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P27-[VARIAN]-[L/D].

Buat layar Anggaran dengan parameter BUDGET_MODE=total atau kategori. Varian total menampilkan Desember 2026, batas Rp500.000, terpakai Rp150.000, sisa Rp350.000, dan progress 30%. Varian kategori memakai batas Kuota Rp250.000, Makan Rp150.000, Transport Rp100.000 dengan pemakaian dari Dataset Contoh; tandai sebagai alternatif yang belum diputuskan. Beri aksi Atur anggaran atau Edit anggaran sesuai keadaan. Jika STATE=terlampaui, gunakan Dataset Overbudget terpisah dengan pengeluaran Rp550.000 dan kelebihan Rp50.000. Bar maksimum 100%, sementara angka kelebihan tetap ditampilkan.
```

### P28. Tambah atau edit anggaran

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P28-[VARIAN]-[L/D].

Buat formulir Atur anggaran atau Edit anggaran dengan pemilih Bulan dan Nominal batas. Jika BUDGET_MODE=kategori telah dipilih sebagai alternatif, tambahkan pemilih kategori dan label yang sesuai; jangan menggabungkan anggaran total dan per kategori menjadi keputusan final. Gunakan contoh Desember 2026 dan Rp500.000 untuk anggaran total. Sediakan tombol Simpan anggaran. Jika tidak ada batas, jangan tampilkan persentase pembagian nol. Tampilkan error nominal dengan jelas. Jangan membuat auto-debit, pembatasan pembayaran, atau notifikasi ambang otomatis yang belum masuk scope.
```

### P29. Laporan bulanan

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P29-[VARIAN]-[L/D].

Buat layar Laporan bulanan untuk Desember 2026. Tampilkan pemasukan Rp500.000, pengeluaran Rp150.000, dan selisih bersih +Rp350.000. Bedakan selisih ini dari saldo akhir Rp850.000 yang mencakup saldo awal Rp500.000. Tampilkan rincian pengeluaran terbesar: Kuota Rp75.000, Makan Rp50.000, Transport Rp25.000. Jika memakai bar chart horizontal, sertakan nama serta nominal dan skala yang benar. Transfer serta saldo awal tidak dihitung sebagai pemasukan/pengeluaran. Tidak ada persentase perubahan bulan lalu karena data pembanding belum tersedia. Hindari tab Quarter/Year serta grafik dekoratif tanpa data.
```

### P30. Transfer antar-dompet

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P30-[VARIAN]-[L/D].

Buat Transfer antar-dompet dengan header datar dan panel biasa. Dari Dataset Contoh, Cash Rp175.000 dan Cashless Rp675.000. Form memilih asal, tujuan otomatis dompet lain, nominal Rp50.000, dan tanggal 7 Desember 2026. Pratinjau menjadi Cash Rp125.000 dan Cashless Rp725.000, total tetap Rp850.000. Nominal harus positif dan tidak melebihi saldo asal; tampilkan pesan Saldo Cash tidak cukup beserta saldo tersedia pada frame validasi terpisah. Simpan transfer berarti pencatatan lokal, bukan pengiriman uang. Biaya dan koreksi historis tetap mengikuti OQ-06.
```

### P31. Saldo awal dompet

**Kelompok:** Keuangan  
**Status:** Inti rancangan

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P31-[VARIAN]-[L/D].

Buat Saldo awal dompet dengan header datar, panel biasa, dan konten maksimum 390. Field Saldo awal Cash Rp200.000, Saldo awal Cashless Rp300.000, serta Tanggal mulai pencatatan 1 Desember 2026. Tampilkan total awal Rp500.000 dan penjelasan bahwa ini dasar perhitungan, bukan pemasukan. Simpan saldo awal memberi snackbar sesuai hasil penyimpanan lokal. Aturan koreksi/tanggal efektif masih mengikuti OQ-06. Jangan mengklaim saldo terbaca otomatis dari bank.
```

### P32. Profil dan pengaturan

**Kelompok:** Pengaturan  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P32-[VARIAN]-[L/D].

Buat Profil dan pengaturan dengan inisial, [Nama pengguna], [Email pengguna], serta kelompok Akun, Tampilan, Pengingat, Sinkronisasi, dan baris Muat data contoh. MODE=normal menampilkan daftar; MODE=dialog_contoh menampilkan konfirmasi di atas daftar. Dialog menjelaskan data yang ditambahkan, apakah saldo awal diganti, dan risiko pengulangan pada dataset, bukan menyatakan seluruhnya sekadar tambahan. Contoh memakai penanda Contoh: atau status demo yang dapat dikenali. Sediakan Batal dan Muat data contoh. Header datar dan konten maksimum 390; tidak ada klaim cloud bila masih simulasi lokal.
```

### P33. Pemilihan tema

**Kelompok:** Pengaturan  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P33-[VARIAN]-[L/D].

Buat layar Tampilan dengan tiga pilihan radio Ikuti sistem, Terang, dan Gelap. Tiap opsi mempunyai contoh permukaan kecil dari token aplikasi, bukan screenshot merek lain. Tampilkan pilihan yang ditentukan parameter THEME_PREFERENCE dan jelaskan bahwa perubahan disimpan pada perangkat serta dapat digunakan offline. Shell layar mengikuti tema yang sedang aktif, termasuk header, input, divider, dan tombol kembali. Untuk prototipe interaktif, perubahan pilihan mengubah seluruh tema tanpa menghapus draft. Untuk gambar statik, tampilkan satu pilihan aktif per frame dan beri anotasi perilakunya.
```

### P34. Pengaturan pengingat

**Kelompok:** Pengaturan  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P34-[VARIAN]-[L/D].

Buat layar Pengingat yang menampilkan keadaan izin notifikasi dan pengaturan pengingat tugas/kelas yang memang tersedia. Beri akses ke pemilih pengingat per item atau preferensi awal sebagai usulan jika ditambahkan. Interval dan jumlah pengingat belum final; gunakan label nilai contoh pada anotasi. Jika izin ditolak, tampilkan Pengingat belum aktif dan tombol Buka pengaturan izin. Jangan menggambarkan switch sebagai aktif bila izin OS belum tersedia. Jadwal alarm bersifat lokal; tidak perlu menampilkan opsi SMS, WhatsApp, atau email pengingat yang tidak masuk PRD.
```

### P35. Status sinkronisasi

**Kelompok:** Pengaturan  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P35-[VARIAN]-[L/D].

Buat layar Sinkronisasi dengan parameter STATE=tersinkron, pending, sedang, atau gagal. Tampilkan status, waktu sinkron terakhir berupa data contoh atau Belum pernah tersinkron, serta jumlah perubahan pending jika ada. Untuk skenario pending, gunakan 3 perubahan contoh dari tugas, jadwal, dan transaksi tanpa mengarang bahwa server telah menerimanya. Sediakan Coba sinkronkan saat relevan dan pesan bahwa perubahan lokal tetap disimpan. Tidak ada ID operasi, payload, token, atau stack trace dalam UI. Buat setiap STATE sebagai frame tersendiri jika semua diminta.
```

### P36. Konflik perubahan antarperangkat

**Kelompok:** Pengaturan  
**Status:** Bersyarat

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P36-[VARIAN]-[L/D].

Buat layar peninjauan konflik data sebagai usulan kebijakan yang belum diputuskan. Tampilkan satu transaksi contoh dengan versi Di HP ini dan versi Dari perangkat lain, beserta nominal, kategori, tanggal, serta waktu perubahan yang jelas sebagai data prototipe. Usulan opsi pilihan versi harus dapat ditinjau sebelum konfirmasi. Tidak ada pilihan otomatis yang diam-diam menimpa data, dan jangan menyediakan Gabungkan nominal karena dua versi bukan dua transaksi berbeda. Tandai kebijakan konflik masih perlu keputusan pada anotasi frame. Pertahankan konteks bahwa data belum sepenuhnya tersinkron.
```

### P37. Sheet tambah cepat

**Kelompok:** Navigasi  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P37-[VARIAN]-[L/D].

Buat bottom sheet yang muncul setelah tombol tambah tengah ditekan pada salah satu tab utama. Judul Tambah catatan. Tampilkan tepat tiga aksi dengan ikon serta label: Tambah tugas, Tambah jadwal, Catat transaksi. Setiap baris memiliki target sentuh minimal 48 dan penjelasan singkat bila membantu. Background halaman aktif tetap tampak dengan scrim, tanpa blur penuh. Sheet mempunyai tombol tutup dan dapat ditutup melalui Back Android. Jangan menambahkan transfer atau kategori sebagai aksi keempat pada sheet global ini; aksesnya berada pada modul terkait.
```

### P38. Pemilih tanggal atau waktu

**Kelompok:** Kontrol dan dialog  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P38-[VARIAN]-[L/D].

Buat satu pemilih dengan parameter CONTROL=tanggal atau waktu. Pemilih tanggal mempunyai navigasi bulan, tanggal terpilih, Batal, dan Pilih tanggal. Pemilih waktu menyediakan jam/menit dengan label serta Batal dan Pilih waktu. Gunakan tanggal contoh dari tugas/jadwal dan format 24 jam untuk prototipe, tanpa mengklaim format itu keputusan produk final. Teks, permukaan, pilihan aktif, dan kontrol mengikuti tema. Jangan mengubah navigasi aplikasi ketika pemilih terbuka. Jika kontrol native digambarkan, tandai sebagai ilustrasi kontrol OS yang akan menyesuaikan perangkat saat implementasi.
```

### P39. Pemilih pengingat per item

**Kelompok:** Kontrol dan dialog  
**Status:** Bersyarat

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P39-[VARIAN]-[L/D].

Buat sheet Pengingat untuk tugas atau kelas dengan parameter SOURCE=tugas atau kelas. Sediakan pilihan Nonaktif dan opsi waktu sebelum tenggat/mulai. Contoh prototipe boleh menggunakan 15 menit, 30 menit, dan 1 jam sebelumnya, tetapi anotasi harus menyebut bahwa interval serta jumlah pengingat belum diputuskan. Tampilkan pilihan aktif dengan radio/centang dan Simpan pengingat. Jika izin belum tersedia, jelaskan kebutuhan izin tanpa menghapus pilihan pengguna. Jangan menampilkan jadwal pengingat yang sudah berlalu seolah-olah masih akan dikirim.
```

### P40. Dialog hapus, keluar form, dan logout pending

**Kelompok:** Kontrol dan dialog  
**Status:** Bersyarat

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P40-[VARIAN]-[L/D].

Buat satu dialog sesuai parameter DIALOG=hapus, perubahan_belum_disimpan, atau logout_pending. Hapus menyebut nama data yang akan dihapus, dengan Batal dan Hapus. Perubahan belum disimpan menyediakan Tetap mengedit dan Keluar tanpa menyimpan; tindakan merusak tidak dipilih otomatis. Logout pending menjelaskan adanya perubahan belum tersinkron, dengan pilihan Batal dan tindakan sinkronisasi bila memungkinkan; aturan final mengikuti PRD. Tidak ada tiga dialog ditumpuk dalam satu layar. Gunakan surfaceRaised, scrim, radius 24, fokus yang jelas, serta ruang yang tetap nyaman pada font besar.
```

### P41. Keadaan kosong dan filter tanpa hasil

**Kelompok:** Keadaan data  
**Status:** Keadaan khusus

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P41-[VARIAN]-[L/D].

Buat satu empty state sesuai parameter SCREEN=tugas, jadwal, transaksi, laporan, anggaran, atau beranda dan REASON=baru atau filter. Tugas baru: Belum ada tugas dengan Tambah tugas. Jadwal baru: Belum ada jadwal dengan Tambah jadwal. Transaksi baru: Belum ada transaksi dengan Catat transaksi. Anggaran baru: Belum ada anggaran dengan Atur anggaran. Untuk filter, tampilkan Tidak ada hasil yang sesuai dengan Atur ulang filter. Saldo yang belum tersedia tidak diganti nol. Gunakan teks, ikon relevan kecil, dan satu aksi; tanpa ilustrasi orang fiktif atau statistik pengisi ruang.
```

### P42. Loading dan data awal belum lengkap

**Kelompok:** Keadaan data  
**Status:** Keadaan khusus

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P42-[VARIAN]-[L/D].

Buat satu keadaan dengan parameter STATE=memuat_lokal, sinkron_awal, atau data_parsial pada SCREEN yang dipilih. Memuat lokal memakai skeleton mengikuti bentuk isi sebenarnya. Sinkron awal menampilkan Menyiapkan data akun dan penjelasan singkat. Data parsial mempertahankan bagian yang sudah tersedia, tetapi ringkasan uang menampilkan Saldo belum lengkap dan laporan tidak dinyatakan lengkap. Jangan menampilkan saldo nol, grafik acak, atau success state saat data belum selesai dimuat. Posisi shell stabil sehingga halaman tidak meloncat ketika konten muncul. Buat varian tema dengan struktur sama.
```

### P43. Offline dan menunggu sinkronisasi

**Kelompok:** Keadaan data  
**Status:** Keadaan khusus

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P43-[VARIAN]-[L/D].

Buat varian SCREEN=tugas, jadwal, atau keuangan saat offline dengan parameter PENDING=tidak atau ya. Jika tidak ada perubahan, tampilkan banner tenang Offline. Data tersimpan tetap dapat digunakan. Jika ada perubahan, tampilkan Tersimpan di HP. Akan disinkronkan saat terhubung, serta jumlah pending hanya sebagai data contoh yang jelas. Form dan aksi pencatatan tetap dapat digunakan. Sesudah simpan lokal, snackbar menyebut Tersimpan di HP, bukan Tersinkron. Jangan mengubah seluruh halaman menjadi error atau menonaktifkan tombol tambah hanya karena tidak ada internet.
```

### P44. Kegagalan jaringan, akun, kuota, dan penyimpanan

**Kelompok:** Keadaan data  
**Status:** Keadaan khusus

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P44-[VARIAN]-[L/D].

Buat satu kegagalan sesuai parameter ERROR=jaringan, akses_sync_ditolak, kuota, sesi, penyimpanan_lokal, atau login_awal_offline. Pesan menjelaskan tindakan pemulihan dengan bahasa pengguna. Untuk jaringan/kuota, perubahan tetap pending dan tersedia Coba lagi. Untuk sesi, sediakan Masuk kembali tanpa membuang catatan lokal. Untuk penyimpanan lokal gagal, tampilkan Belum tersimpan dan pertahankan formulir. Login awal offline menjelaskan kebutuhan internet. Jangan menampilkan nama exception, API key, status kode internal, atau klaim tersimpan jika penulisan lokal gagal. Pertahankan tema serta konteks layar sebelumnya.
```

### P45. Izin notifikasi belum aktif

**Kelompok:** Keadaan data  
**Status:** Keadaan khusus

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P45-[VARIAN]-[L/D].

Buat layar penjelasan izin pengingat dengan parameter STATE=belum_diminta atau ditolak. Jelaskan manfaat pengingat tugas dan kelas secara singkat. Belum diminta menyediakan Aktifkan pengingat dan Nanti; ditolak menyediakan Buka pengaturan izin dan Kembali. Pengelolaan tugas, jadwal, serta uang tetap tersedia. Gunakan ikon lonceng sebagai penjelas fungsi, bukan dekorasi header. Jangan menggambar dialog izin buatan yang berpura-pura sebagai OS final; anotasi menyebut bahwa dialog izin sebenarnya ditampilkan Android saat implementasi. Tidak ada switch aktif palsu sebelum izin diberikan.
```

### P46. Validasi formulir

**Kelompok:** Keadaan data  
**Status:** Keadaan khusus

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P46-[VARIAN]-[L/D].

Buat satu frame formulir dengan parameter FORM=tugas, jadwal, transaksi, kategori, anggaran, atau akun dan satu kesalahan relevan. Contoh: judul kosong, waktu selesai sebelum mulai, nominal bukan angka positif, nama kategori kosong, atau email tidak valid. Error muncul dekat field dan dihubungkan dengan labelnya. Pertahankan semua input lain, biarkan pengguna memperbaiki field, dan fokuskan perhatian tanpa merah memenuhi seluruh layar. Tombol loading tidak menghilangkan label. Jangan menampilkan beberapa kesalahan yang saling bertentangan dalam satu contoh. Keyboard, footer, dan area sentuh tetap aman.
```

### P47. Notifikasi Android untuk tugas atau kelas

**Kelompok:** Pengingat  
**Status:** Pendukung

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P47-[VARIAN]-[L/D].

Buat pratinjau satu notifikasi Android dengan parameter SOURCE=tugas atau kelas. Tugas menggunakan judul Tenggat tugas dan isi Latihan percabangan, sesuai data contoh. Kelas menggunakan judul Kelas berikutnya dan isi Algoritma dan Pemrograman, 08.00, Lab 02. Nama aplikasi tetap placeholder. Jelaskan dalam anotasi bahwa ketukan membuka detail item, sedangkan waktu pengiriman mengikuti pengingat yang nanti dipilih. Preview ini berada dalam konteks notifikasi Android, bukan layar aplikasi baru, dan tampilan akhirnya mengikuti OS. Jangan menampilkan saldo atau informasi keuangan pribadi pada notifikasi belajar.
```

### P48. Layar sempit, font besar, dan keyboard

**Kelompok:** Adaptasi  
**Status:** Pemeriksaan desain

```text
Gunakan Prompt Induk, Dataset Contoh, dan design.md. TEMA=[TERANG/GELAP]. Nama frame: P48-[VARIAN]-[L/D].

Adaptasikan satu layar hasil sebelumnya dengan parameter CASE=sempit_320, font_200, atau landscape_keyboard. Sempit_320 memakai lebar logical 320 dengan padding 16 dan ringkasan satu kolom. Font_200 mempertahankan skala font 200%, menambah tinggi komponen, membungkus judul/nominal, dan memakai fallback navigasi dua kolom bila label tidak muat. Landscape_keyboard memakai orientasi mendatar, form dapat digulir, field aktif terlihat, dan aksi simpan tetap terjangkau. Jangan mengecilkan font pengguna atau memotong informasi untuk menyembunyikan masalah. Satu kasus per frame, dengan data dan tema yang sama seperti layar sumber.
```


## 6. Prompt untuk generator yang dapat membuat seluruh proyek desain

Gunakan blok ini jika generator mendukung proyek multi-layar. Untuk generator gambar satu keluaran, gunakan Prompt Induk dan satu prompt Pxx setiap kali.

```text
Baca PRD_Aplikasi_Pelajar_MVP_v0.1.md, design.md, referensi desain.webp, dan seluruh paket prompt ini.

Buat proyek desain UI/prototipe Android yang konsisten untuk tiga modul: tugas, jadwal belajar, dan keuangan. Terapkan Prompt Induk dan Dataset Contoh.

Kerjakan dalam urutan:
1. Katalog komponen dan empat layar utama: P01, P07, P08, P14, P20.
2. Form dan detail: P09-P13, P16-P18, P21-P29.
3. Akun dan pengaturan: P02-P06, P32-P36.
4. Navigasi, kontrol, dan dialog: P37-P40.
5. Keadaan data, pengingat, dan adaptasi: P41-P48.
6. P20, P30, dan P31 merupakan model dompet aktif, bukan cabang alternatif. P19 hanya arsip eksplorasi lama.
7. Jadwal mingguan P15 dan varian anggaran kategori tetap konsisten dengan data serta keputusan terbuka.

Hasilkan frame terpisah, bukan satu kolase besar. Gunakan ID layar dan suffix L untuk terang, D untuk gelap. Untuk prompt dengan parameter, buat satu frame per nilai parameter yang diminta. Jika generator mempunyai batas keluaran, selesaikan satu kelompok terlebih dahulu dan catat kelompok yang belum dibuat.

Sediakan kedua tema untuk layar terpilih. Seluruh fitur bersyarat diberi label pada anotasi desain sebagai alternatif, bukan keputusan final.

Tampilkan hubungan prototipe untuk alur: Masuk -> Beranda; Tambah -> salah satu form -> daftar/detail; Uang -> laporan/anggaran; Profil -> Tampilan/Sinkronisasi. Untuk hasil gambar statik, berikan peta tujuan sebagai catatan.

Jangan membuat backend, menyalin logo merek lain, atau menyatakan APK sudah selesai. Daftar hasil dan frame yang masih belum dikerjakan secara jujur.
```

## 7. Prompt konversi pasangan tema gelap

```text
Ubah frame sumber [ID_FRAME_TERANG] menjadi pasangan tema gelap [ID_FRAME_GELAP].

Pertahankan data, label, posisi, ukuran, status, dan fungsi. Tema gelap: background #0B1220, surface #111C2F, sheet #17243B, teks #F1F5F9, primary #60A5FA dengan label #0B1220. Gradien navy #172F52 ke #1E3A5F hanya untuk Beranda; header lain tetap datar.

Sesuaikan input, divider, ikon, pilihan aktif, modal, chart, progress, snackbar, status bar, dan keyboard/OS preview bila ada. Jangan membalik warna gambar atau logo provider. Tidak ada panel putih yang tertinggal atau teks putih pada tombol biru terang.

Hasilkan satu frame pasangan dengan komposisi serta angka identik. Jangan menambahkan fitur atau mengubah dataset ketika mengganti tema.
```

## 8. Prompt perbaikan konsistensi

```text
Tinjau frame [ID_FRAME] dengan design.md, gambar referensi, dan Prompt Induk.

Perbaiki hanya penyimpangan pada palet, tipografi, jarak, radius, hierarki, navigasi, label saldo/pengeluaran, serta keadaan yang sedang ditampilkan. Pertahankan identitas frame, data, dan cakupan layar.

Pastikan hanya panel Beranda yang masuk ke gradien; header/panel lain datar dan tanpa overlap. Konten maksimum 390 tetap responsif. Periksa target sentuh, label, snackbar global, dan konsistensi angka. Jangan mengubah model dua dompet yang telah dipilih.

Laporkan perubahan singkat. Jika hasil hanya gambar, jangan mengklaim interaksi, sinkronisasi, atau kepatuhan aksesibilitas runtime sudah diuji.
```

## 9. Urutan pengerjaan yang disarankan

| Tahap | Pengerjaan |
| --- | --- |
| 1 | P01, P07, P08, P14, P20 sebagai acuan gaya dan shell. |
| 2 | P09-P13, P16-P18, P21-P29 untuk detail dan formulir. |
| 3 | P02-P06 serta P32-P36 untuk akun dan pengaturan. |
| 4 | P37-P40 untuk navigasi cepat, selector, dan dialog. |
| 5 | P41-P48 untuk state, pengingat, serta adaptasi ukuran/font. |
| 6 | P15 serta layar aktif P20/P30/P31; anggaran kategori ditinjau terpisah. P19 tidak digenerate lagi. |
| 7 | Pasangan tema gelap seluruh frame yang telah dipilih, dengan layout dan data identik. |
| 8 | Periksa konsistensi lalu hubungkan prototipe jika generator mendukung interaksi. |

Ini merupakan urutan kerja desain, bukan penundaan fitur jadwal mingguan atau fitur MVP lain.

## 10. Peta cakupan terhadap kebutuhan

| Kebutuhan | Prompt |
| --- | --- |
| Akun, masuk, pendaftaran, pemulihan | P02-P06 |
| Beranda dan navigasi tambah | P07, P37 |
| Tugas, tenggat, prioritas, status | P08-P11 |
| Pelajaran/guru/dosen | P12-P13 |
| Jadwal harian/mingguan dan benturan | P14-P18 |
| Transaksi dan saldo | P20-P23; P19 arsip |
| Kategori | P24-P26 |
| Anggaran dan laporan bulanan | P27-P29 |
| Dua dompet, transfer, saldo awal | P20, P30-P31, aktif |
| Profil, tema, pengingat, dan sinkronisasi | P32-P36 |
| Kontrol, pengingat per item, dan konfirmasi | P38-P40 |
| Empty/loading/offline/error/validasi/izin | P41-P46 |
| Pratinjau notifikasi | P47 |
| Lebar sempit, font besar, keyboard | P48 |
| Gaya dan komponen lintas layar | P01 dan Prompt Induk |

## 11. Pemeriksaan sebelum hasil dipakai

- [ ] Seluruh frame diberi ID, tema, varian, dan anotasi data contoh.
- [ ] Konten layar konsisten dengan PRD dan design.md.
- [ ] Versi terang dan gelap menggunakan dataset dan layout yang sama.
- [ ] Nominal pada saldo, laporan, dompet, serta progress cocok dengan dataset.
- [ ] Transfer dan saldo awal tidak dihitung sebagai pemasukan/pengeluaran.
- [ ] Teks semua layar dalam bahasa Indonesia.
- [ ] Tidak ada bingkai iPhone atau dekorasi desktop pada UI Android.
- [ ] Target sentuh, label field, dan hierarki teks tetap terbaca.
- [ ] Tab bar, tombol tambah, keyboard, dan snackbar tidak menutupi isi.
- [ ] Empty, loading, parsial, offline, pending, error, dan konflik mempunyai tampilan yang sesuai.
- [ ] Data belum lengkap tidak ditampilkan sebagai saldo nol.
- [ ] Elemen dari gambar referensi yang belum masuk MVP tidak menjadi fitur tambahan.
- [ ] Metode login tetap sesuai keputusan terbuka; Cash/Cashless adalah dua dompet aktif dan P19 tidak digunakan lagi.
- [ ] Gambar statik tidak dinyatakan sebagai prototipe yang sudah berjalan.
- [ ] Hasil desain tidak dinyatakan sebagai APK, autentikasi, notifikasi, atau sinkronisasi yang sudah teruji.

## 12. Catatan keputusan terbuka

Nama aplikasi, metode login, mata uang akhir, anggaran kategori, kebijakan konflik/logout, koreksi saldo awal, serta interval pengingat tetap mengikuti PRD. OQ-02 ditutup: Cash/Cashless adalah dua dompet.

Prompt memakai angka, waktu, dan mata uang contoh agar desain dapat digenerate secara konkret. Semua itu diberi label prototipe, tidak menjadi keputusan bisnis yang tersembunyi.

Paket ini membuat instruksi generasi yang diselaraskan dengan source/prototipe terbaru. Auth dan sinkronisasi nyata, partisi data per akun, pencatatan antrean seluruh mutasi, serta penanganan simpan gagal masih perlu diselesaikan. Hasil build/browser pengguna tidak dijalankan ulang dalam peninjauan dokumen ini.

