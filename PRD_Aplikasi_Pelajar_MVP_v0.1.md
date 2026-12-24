# PRD — Aplikasi Pengelolaan Tugas, Jadwal Belajar, dan Keuangan Pribadi

Versi: 0.2 - keputusan dompet dan status prototipe diperbarui  
Tanggal: 16 Desember 2026  
Nama produk: belum ditentukan  
Target keluaran: APK uji coba Android

**Perubahan 16 Desember 2026**

- OQ-02 ditutup: label Cash/Cashless adalah nama dua dompet, dengan saldo awal, transaksi, dan transfer.
- Gradien hanya pada Beranda; layar kerja memakai header datar dan panel biasa. Konten maksimum 390 tetap menyusut pada layar lebih sempit.
- Pemeriksaan sesi ini membaca source; hasil build/browser diberi atribusi sebagai laporan pengguna, tidak dinyatakan telah diulang.
- Source saat ini adalah prototipe web React/Vite dengan localStorage. Android/Expo dan Firebase tetap target tahap berikutnya.

**Status dokumen**

- **D — Disepakati:** berasal dari jawaban pengguna.
- **U — Usulan:** spesifikasi atau rekomendasi PM untuk membuat rancangan dapat ditinjau; belum menjadi keputusan pengguna.
- **TBD — Terbuka:** belum cukup jelas untuk ditetapkan.

Semua rincian perilaku, model data, urutan roadmap, dan target angka yang tidak dinyatakan pengguna berstatus U. Persyaratan di bawah menggunakan kata “harus” sebagai kriteria penerimaan rancangan, bukan sebagai klaim bahwa seluruh detail sudah disetujui.

| Area | Keputusan atau status |
| --- | --- |
| Target pengguna | D: siswa dan mahasiswa. Jenjang siswa serta kelompok uji belum ditentukan. |
| Modul inti | D: tugas, jadwal belajar, dan keuangan tersedia pada versi pertama. |
| Fitur modul | D: seluruh fitur yang disebut pada klarifikasi: tenggat, prioritas, pengingat, status selesai; jadwal mingguan, guru/dosen, ruangan, pengingat kelas; transaksi, kategori, saldo, anggaran, laporan bulanan. |
| Akun | D: tersedia akun. U: email/kata sandi dan Google dimasukkan sebagai kandidat MVP berdasarkan jawaban “semuanya”; interpretasi metode login perlu ditegaskan pada OQ-01. |
| Cash/cashless | D: dua dompet bernama Cash dan Cashless dengan saldo awal, saldo masing-masing, transaksi, dan transfer internal. OQ-02 ditutup. |
| Platform dan stack | D: target Android dengan React Native, Expo, TypeScript, dan Firebase. Implementasi saat ini adalah prototipe web React/Vite dengan localStorage. |
| Offline | D: melihat, menambah, mengedit, dan menghapus data offline; sinkronisasi ketika online. |
| Hasil pertama | D: APK uji coba; rilis Google Play belum menjadi target pertama. |
| Jadwal, biaya, dan perangkat | TBD: tenggat, anggaran layanan, versi Android minimum, serta perangkat uji. |

## 1. Problem statement — siapa yang dirugikan dan kenapa

**Hipotesis masalah; belum didukung riset pengguna.**

Siswa dan mahasiswa perlu mengelola kewajiban belajar serta uang pribadi secara bersamaan. Jika catatan tugas, jadwal kelas, dan transaksi tersebar, pengguna harus memeriksa beberapa tempat untuk mengetahui apa yang harus dilakukan dan berapa uang yang masih tersedia.

| Pengguna terdampak | Masalah yang ingin diselesaikan | Dampak yang perlu divalidasi |
| --- | --- | --- |
| Siswa | Tugas dan jadwal mata pelajaran sulit dipantau dalam satu tempat. | Tenggat terlewat, persiapan kelas terlambat, catatan belajar tidak konsisten. |
| Mahasiswa | Jadwal tiap mata kuliah, ruangan, dosen, dan tugas perlu dikelola mandiri. | Salah jadwal atau ruangan dan kesulitan menentukan tugas terdekat. |
| Keduanya | Pemasukan dan pengeluaran pribadi tidak tercatat secara konsisten. | Sulit mengetahui saldo serta penggunaan anggaran. |
| Pengguna dengan koneksi terbatas | Pencatatan terhenti ketika tidak tersedia internet. | Catatan ditunda atau hilang sebelum sempat tersinkron. |

**Masalah inti:** pengguna membutuhkan satu aplikasi Android untuk mengetahui kewajiban belajar dan kondisi uang pribadi, dengan pencatatan yang tetap berjalan tanpa internet.

Keterlambatan tugas, penghematan uang, atau peningkatan produktivitas belum boleh diklaim sebagai hasil produk sebelum diukur.

## 2. Target user dan 2 persona

**Target yang disepakati:** siswa dan mahasiswa yang memakai Android.

Orang tua, guru, dosen, serta admin sekolah/kampus belum ditetapkan sebagai pengguna dengan akun atau peran tersendiri.

Kedua persona berikut merupakan contoh konseptual, bukan individu nyata atau hasil wawancara.

| Aspek | Persona 1 — Nisa, siswa | Persona 2 — Raka, mahasiswa |
| --- | --- | --- |
| Kebutuhan utama | Mengetahui pelajaran hari ini dan tugas yang mendekati tenggat. | Mengelola jadwal kuliah, tugas, dan pengeluaran pribadi. |
| Konteks penggunaan | Memeriksa aplikasi sebelum sekolah dan sesudah menerima tugas. | Memeriksa aplikasi sebelum kelas dan setelah melakukan transaksi. |
| Tujuan | Tidak melewatkan kewajiban belajar serta mengetahui sisa uang. | Menyusun prioritas dan menjaga pengeluaran dalam anggaran. |
| Hambatan yang diasumsikan | Enggan mengisi formulir panjang; koneksi dapat tidak tersedia. | Jadwal dapat berubah; pencatatan transaksi perlu cepat. |
| Kebutuhan UX | Istilah “mata pelajaran”, “guru”, dan formulir ringkas. | Istilah “mata kuliah”, “dosen”, dan ringkasan lintas modul. |

Usulan: pilihan profil siswa/mahasiswa hanya mengubah istilah tampilan, bukan hak akses atau cakupan fitur. Tidak perlu mengumpulkan umur, sekolah, atau universitas jika tidak diperlukan.

## 3. Goals dan non-goals

**Goals yang mengikuti cakupan pengguna:**

1. Pengguna dapat mengelola tugas dan mengetahui tenggat serta status penyelesaiannya.
2. Pengguna dapat memeriksa jadwal mingguan dan menerima pengingat kelas.
3. Pengguna dapat mencatat pemasukan/pengeluaran, memeriksa saldo, anggaran, dan laporan bulanan.
4. Fungsi inti tetap dapat digunakan tanpa internet setelah akun dan data awal tersedia pada perangkat.
5. Data dapat disinkronkan ke akun dan diakses dari perangkat Android lain setelah login serta pengunduhan awal.
6. Tersedia APK mandiri yang dapat dipasang untuk uji coba.

**Usulan non-goals MVP; bukan keputusan fitur permanen:**

- Integrasi bank/e-wallet, pembayaran, penarikan dana, atau pemindahan uang sungguhan.
- Pembukuan usaha, pajak, investasi, pinjaman, atau rekomendasi keuangan.
- LMS, pengumpulan tugas, penilaian, dan dashboard guru/dosen.
- Kolaborasi kelas, chat, serta berbagi data keuangan dengan pengguna lain.
- iOS, web, dan publikasi Google Play pada tahap APK pertama.
- OCR struk, AI, atau impor otomatis jadwal/transaksi.

Tujuan manajemen uang adalah pencatatan. Cakupan input manual masih merupakan usulan yang perlu ditegaskan pada OQ-03.

## 4. User stories

| ID | User story |
| --- | --- |
| US-01 | Sebagai siswa atau mahasiswa, saya ingin memiliki akun supaya data saya dapat dipulihkan pada perangkat lain. |
| US-02 | Sebagai pengguna, saya ingin mencatat tugas beserta tenggat dan prioritasnya supaya saya tahu pekerjaan yang harus didahulukan. |
| US-03 | Sebagai pengguna, saya ingin menandai tugas selesai supaya daftar kewajiban saya tetap akurat. |
| US-04 | Sebagai pengguna, saya ingin menerima pengingat tugas supaya saya dapat menyiapkannya sebelum tenggat. |
| US-05 | Sebagai siswa atau mahasiswa, saya ingin melihat jadwal mingguan beserta guru/dosen dan ruangan supaya saya mengetahui kelas yang harus diikuti. |
| US-06 | Sebagai pengguna, saya ingin menerima pengingat kelas supaya saya dapat bersiap sebelum kelas dimulai. |
| US-07 | Sebagai pengguna, saya ingin mencatat pemasukan dan pengeluaran berdasarkan kategori supaya penggunaan uang saya dapat ditinjau. |
| US-08 | Sebagai pengguna, saya ingin mengetahui saldo supaya saya dapat menyesuaikan pengeluaran berikutnya. |
| US-09 | Sebagai pengguna, saya ingin menetapkan anggaran dan melihat pemakaiannya supaya saya dapat mengendalikan pengeluaran. |
| US-10 | Sebagai pengguna, saya ingin melihat laporan bulanan supaya saya memahami pola pemasukan dan pengeluaran. |
| US-11 | Sebagai pengguna dengan koneksi terbatas, saya ingin mengubah data saat offline supaya pencatatan tidak perlu ditunda. |
| US-12 | Sebagai pengguna, saya ingin melihat status sinkronisasi supaya saya tahu data yang sudah terkirim dan yang masih tersimpan di HP. |
| US-13 | Sebagai pengguna, saya ingin memisahkan uang Cash dan Cashless supaya saya dapat memeriksa saldo tiap dompet. |
| US-14 | Sebagai pengguna, saya ingin mencatat perpindahan uang antar-dompet supaya saldo berpindah tanpa dihitung sebagai pengeluaran. |

US-13 dan US-14 berlaku pada model yang sudah dipilih. Cash/Cashless adalah label UI sekaligus identitas dompet, bukan alternatif label pembayaran tanpa saldo.

## 5. Daftar fitur: MVP, v2, dan later

Pembagian v2/later merupakan usulan roadmap. Fitur yang telah diminta tidak dipindahkan dari MVP untuk mengurangi lingkup.

| Kelompok | MVP APK uji coba | Usulan v2 | Usulan later |
| --- | --- | --- | --- |
| Akun | Akun, login, logout; kedua metode login masih kandidat OQ-01. Pemulihan kata sandi jika email dipilih. | Pengaturan akun lebih lengkap dan pengelolaan perangkat. | Peran keluarga/sekolah jika kebutuhan tervalidasi. |
| Tugas | CRUD, tenggat, prioritas, pengingat, status selesai. | Subtugas, tugas berulang, lampiran. | Kolaborasi atau integrasi LMS. |
| Jadwal | CRUD jadwal mingguan, mata pelajaran/kuliah, guru/dosen, ruangan, pengingat. | Semester, hari libur, perubahan satu pertemuan, impor kalender. | Integrasi sistem sekolah/kampus. |
| Keuangan | Transaksi, kategori, saldo, anggaran, laporan bulanan; pencatatan manual sebagai U. | Target tabungan, ekspor, transaksi berulang. | Integrasi bank/e-wallet setelah kelayakan dinilai. |
| Cash/cashless | Dua dompet Cash/Cashless, saldo awal, saldo terpisah, dan transfer; P20/P30/P31 menjadi acuan aktif. | Rincian rekening bank/e-wallet jika diperlukan. | Agregasi otomatis dari penyedia keuangan. |
| Offline dan sinkronisasi | CRUD offline, data bertahan setelah aplikasi ditutup, status sync, percobaan ulang, isolasi akun. | Riwayat perubahan lebih lengkap dan pemulihan mandiri. | Kerja bersama secara real-time jika diperlukan. |
| Beranda — U | Ringkasan jadwal hari ini, tugas mendekati tenggat, dan keuangan. | Widget Android. | Personalisasi lanjutan. |
| Distribusi | APK mandiri untuk uji coba. | Rilis Google Play jika diminta. | Dukungan platform tambahan setelah evaluasi. |

## 6. Functional requirements terperinci untuk setiap fitur MVP

Seluruh rincian pada bagian ini berstatus U, kecuali cakupan D pada tabel awal. Keputusan TBD tidak boleh diisi diam-diam dalam implementasi.

### 6.1 Akun dan sesi

- **AUTH-01:** pengguna dapat membuat akun dan login melalui metode yang ditetapkan pada OQ-01. Setiap akun mempunyai UID unik.
- **AUTH-02:** jika email/kata sandi dipilih, tersedia validasi formulir, tampil/sembunyikan kata sandi, dan pemulihan kata sandi. Kebijakan kata sandi serta verifikasi email mengikuti OQ-04.
- **AUTH-03:** jika Google dipilih, pembatalan pemilihan akun mengembalikan pengguna ke halaman login tanpa membuat profil setengah jadi.
- **AUTH-04:** pendaftaran, login baru, pemulihan kata sandi, dan pengunduhan awal membutuhkan internet. Sesi yang sudah tersedia dapat membuka data lokal saat offline.
- **AUTH-05:** kredensial tidak disimpan di koleksi profil aplikasi. Password ditangani Firebase Authentication.
- **AUTH-06:** dua provider dengan email yang sama tidak digabung tanpa verifikasi kepemilikan akun.
- **AUTH-07:** logout menghentikan akses tampilan dan pengingat milik akun lama. Kebijakan perubahan lokal yang masih pending mengikuti OQ-07; usulan awal adalah menunda logout sampai perubahan terkirim, dengan pilihan membatalkan logout.
- **AUTH-08:** kegagalan jaringan atau autentikasi menampilkan pesan yang dapat ditindaklanjuti, tidak menghapus catatan lokal.

**Penerimaan:** akun A dan B tidak dapat membaca data satu sama lain; login ulang pada HP kedua menampilkan data yang sudah tersinkron; metode login terpilih diuji dari APK.

### 6.2 Data pelajaran/kuliah dan profil tampilan

- **ACA-01:** pengguna dapat menambah dan mengubah nama mata pelajaran/kuliah serta guru/dosen. Nama tidak boleh kosong setelah spasi dibersihkan.
- **ACA-02:** tugas dan jadwal dapat merujuk entitas pelajaran yang sama sehingga nama tidak perlu diketik berulang.
- **ACA-03:** perubahan nama pelajaran terlihat pada tampilan tugas/jadwal yang merujuknya.
- **ACA-04:** pelajaran yang masih dipakai diarsipkan, atau penghapusan ditolak dengan penjelasan; tugas dan jadwal terkait tidak dihapus otomatis.
- **ACA-05:** usulan pilihan siswa/mahasiswa mengubah istilah “mata pelajaran/guru” dan “mata kuliah/dosen”; seluruh fitur inti tetap sama.

**Penerimaan:** pengubahan nama pelajaran tidak membuat tugas kehilangan hubungan atau hilang dari daftar.

### 6.3 Tugas

- **TSK-01:** pengguna dapat membuat, membaca, mengedit, dan menghapus tugas. Data: judul, pelajaran opsional, catatan opsional, tenggat tanggal/jam, prioritas, serta status.
- **TSK-02:** usulan prioritas adalah rendah, sedang, tinggi; usulan status adalah belum selesai dan selesai.
- **TSK-03:** tugas yang belum selesai dan sudah melewati tenggat ditandai terlambat; keterlambatan merupakan hasil perhitungan, bukan status tersendiri.
- **TSK-04:** daftar dapat difilter berdasarkan pelajaran dan status. Usulan urutan awal: tugas belum selesai dengan tenggat terdekat.
- **TSK-05:** tugas dapat ditandai selesai dan dibuka kembali. Pengingat dibatalkan ketika selesai atau dihapus.
- **TSK-06:** perubahan tenggat atau pengaturan pengingat menjadwalkan ulang notifikasi, tanpa menyisakan pengingat lama.
- **TSK-07:** tenggat yang sudah lewat dapat disimpan sebagai tugas terlambat, tetapi tidak menghasilkan pengingat untuk waktu yang telah berlalu.
- **TSK-08:** formulir tidak boleh hilang hanya karena koneksi terputus atau tombol simpan ditekan berulang.

**Penerimaan:** tambah tugas offline, tutup proses aplikasi, buka kembali, ubah tenggat, tandai selesai, lalu sinkronkan; hanya satu tugas dengan keadaan terakhir yang tampil.

### 6.4 Jadwal mingguan

- **SCH-01:** pengguna dapat membuat, membaca, mengedit, dan menghapus jadwal dengan pelajaran, hari, waktu mulai/selesai, guru/dosen, serta ruangan.
- **SCH-02:** waktu selesai harus sesudah waktu mulai. Dukungan kelas melewati tengah malam belum ditetapkan pada OQ-09.
- **SCH-03:** tampilan menyediakan jadwal hari ini dan jadwal mingguan yang diurutkan berdasarkan waktu.
- **SCH-04:** jadwal berulang mingguan sampai diubah/dihapus. Batas semester dan perubahan satu pertemuan merupakan usulan v2.
- **SCH-05:** benturan jadwal ditampilkan sebelum simpan; usulan pengguna tetap dapat menyimpan setelah melihat peringatannya.
- **SCH-06:** perubahan jadwal memperbarui pengingat yang akan datang dan membatalkan jadwal pengingat sebelumnya.
- **SCH-07:** perhitungan “hari ini” mengikuti zona waktu profil/perangkat yang diputuskan pada OQ-10.

**Penerimaan:** dua kelas berurutan tampil dalam urutan yang benar; perubahan jadwal hari Senin tercermin pada perulangan berikutnya dan tidak memunculkan notifikasi waktu lama.

### 6.5 Pengingat tugas dan kelas

- **REM-01:** pengingat berupa notifikasi lokal, sehingga tidak memerlukan internet pada saat pemicu terjadi.
- **REM-02:** pengguna dapat mengaktifkan/menonaktifkan pengingat dan memilih waktu sebelum tenggat/kelas. Jumlah pengingat serta pilihan interval mengikuti OQ-11.
- **REM-03:** izin notifikasi diminta saat pengguna mengaktifkan pengingat. Jika ditolak, pengelolaan data tetap berfungsi dan tersedia petunjuk membuka pengaturan.
- **REM-04:** mengetuk notifikasi membuka tugas atau jadwal yang sesuai. Entitas yang sudah dihapus menghasilkan pesan yang jelas.
- **REM-05:** satu pemicu hanya menghasilkan satu notifikasi pada satu perangkat; penjadwalan ulang harus idempoten.
- **REM-06:** perubahan dari perangkat lain memperbarui pengingat setelah data baru diterima.
- **REM-07:** penjadwalan ulang setelah restart perangkat, perubahan zona waktu, dan perubahan izin harus diverifikasi pada APK serta perangkat uji.
- **REM-08:** aplikasi tidak menjanjikan ketepatan absolut saat Android membatasi alarm, aplikasi di-force-stop, atau izin ditolak. Keadaan pembatasan dan batas dukungannya dicatat pada hasil uji.

**Penerimaan:** notifikasi tugas dan kelas diuji dengan layar terkunci, aplikasi berada di latar belakang, serta mode pesawat. Uji force-stop dicatat terpisah dari aplikasi yang hanya disapu dari daftar recent apps.

### 6.6 Transaksi dan kategori

**Batas lingkup U:** pencatatan manual; integrasi otomatis belum diputuskan.

- **FIN-01:** pengguna dapat membuat, membaca, mengedit, dan menghapus pemasukan/pengeluaran dengan nominal, tanggal, kategori, catatan opsional, serta tepat satu sumber dana Cash atau Cashless.
- **FIN-02:** nominal wajib positif dan numerik. Arah uang ditentukan jenis transaksi. Mata uang serta presisi mengikuti OQ-05; tidak menggunakan floating point untuk perhitungan uang.
- **FIN-03:** nominal disimpan sebagai satuan uang terkecil dalam bilangan bulat yang divalidasi pada aplikasi dan backend.
- **FIN-04:** pengguna dapat menambah, mengubah, serta mengarsipkan kategori. Kategori yang masih dirujuk transaksi tidak dihapus sehingga riwayat kehilangan keterangannya.
- **FIN-05:** usulan transaksi baru tidak boleh bertanggal masa depan; transaksi rencana atau berulang ditangani pada tahap berikutnya.
- **FIN-06:** edit dan hapus transaksi langsung memperbarui saldo, penggunaan anggaran, dan laporan lokal.
- **FIN-07:** setiap catatan mempunyai ID tetap. Simpan berulang atau percobaan ulang sinkronisasi tidak boleh menghasilkan transaksi duplikat.
- **FIN-08:** saldo dihitung dari saldo awal dan transaksi valid; tidak disinkronkan sebagai satu angka yang dapat ditimpa perangkat lain.
- **FIN-09:** data yang belum terkirim tetap muncul dengan status pending, sehingga pengguna tidak perlu memasukkannya ulang.

**Penerimaan:** dalam contoh satu dompet, saldo awal Rp100.000, pemasukan Rp50.000, dan pengeluaran Rp20.000 menghasilkan saldo Rp130.000. Mengubah pengeluaran menjadi Rp30.000 menghasilkan Rp120.000. Angka ini hanya data uji, bukan keputusan mata uang produk.

### 6.7 Dompet Cash dan Cashless

**D: diputuskan 16 Desember 2026; OQ-02 ditutup.**

Nama UI tetap Cash/Cashless dan keduanya berperilaku sebagai dompet. Field paymentType pada prototipe menunjuk sumber dana transaksi.

- **WAL-01:** tersedia saldo awal Cash dan Cashless yang dapat diisi terpisah.
- **WAL-02:** saldo setiap dompet = saldo awal + pemasukan - pengeluaran + transfer masuk - transfer keluar. Data dengan deletedAt tidak dihitung.
- **WAL-03:** saldo total adalah jumlah kedua saldo. Setiap transaksi memengaruhi tepat satu dompet.
- **WAL-04:** transfer dicatat sebagai satu WalletTransfer dengan asal, tujuan, nominal, tanggal, dan pemilik.
- **WAL-05:** transfer mengurangi asal dan menambah tujuan dalam satu kejadian; total saldo tetap.
- **WAL-06:** transfer dan saldo awal tidak masuk pemasukan/pengeluaran laporan atau pemakaian anggaran.
- **WAL-07:** nominal transfer positif, asal berbeda dari tujuan, dan transfer melebihi saldo asal ditolak. Pesan menyebut dompet serta saldo tersedia.
- **WAL-08:** biaya, koreksi/tanggal efektif saldo awal, dan pembatasan saldo negatif akibat pengeluaran masih mengikuti OQ-06.
- **WAL-09:** data lama tanpa transfers/walletSetup dimuat dengan daftar transfer kosong serta saldo awal nol, tanpa menghapus transaksi lama.
- **WAL-10:** transfer dan saldo awal mengikuti status penyimpanan dan antrean perubahan yang sama dengan data lain; keberhasilan persisten baru ditampilkan setelah penulisan lokal berhasil.
- **WAL-11:** saldo awal, transfer, dan transaksi harus terisolasi per akun. WalletSetup global per perangkat pada prototipe belum memenuhi isolasi ini.

**Penerimaan:** Cash Rp250.000 dan Cashless Rp600.000, lalu transfer Rp100.000 dari Cash ke Cashless menghasilkan Rp150.000 dan Rp700.000, total tetap Rp850.000. Transfer melebihi saldo asal gagal tanpa mutasi. Angka ini data uji.

### 6.8 Anggaran

- **BUD-01:** pengguna dapat menetapkan serta mengubah batas anggaran untuk periode bulanan.
- **BUD-02:** usulan MVP menggunakan satu anggaran pengeluaran total per bulan. Anggaran per kategori masih perlu keputusan OQ-08.
- **BUD-03:** penggunaan anggaran dihitung dari pengeluaran valid pada bulan yang dipilih, mengikuti zona waktu laporan.
- **BUD-04:** transfer internal dan saldo awal dikecualikan.
- **BUD-05:** tampilkan batas, jumlah terpakai, sisa, serta keadaan terlampaui. Usulan anggaran berfungsi sebagai peringatan, bukan larangan menyimpan pengeluaran.
- **BUD-06:** jika belum ada anggaran, tampilkan ajakan membuat anggaran; tidak menampilkan persentase pembagian dengan nol.
- **BUD-07:** notifikasi otomatis ketika melewati ambang anggaran belum termasuk pengingat yang disepakati; perlu penetapan tersendiri.

**Penerimaan:** usulan anggaran Rp500.000 dengan pengeluaran Rp550.000 menampilkan terlampaui Rp50.000 tanpa menghilangkan transaksi.

### 6.9 Saldo dan laporan bulanan

- **REP-01:** pengguna dapat memilih bulan untuk melihat pemasukan, pengeluaran, selisih bersih, serta rincian menurut kategori.
- **REP-02:** selisih bersih = pemasukan periode − pengeluaran periode. Angka ini dibedakan dari saldo akhir.
- **REP-03:** saldo akhir mencakup saldo awal kedua dompet serta pergerakan yang relevan sampai akhir periode. Bedakan saldo akhir, saldo saat ini, dan selisih periode.
- **REP-04:** transaksi diurutkan menurut tanggal transaksi, bukan waktu terakhir disinkronkan.
- **REP-05:** laporan dihitung dari data lokal yang tersedia dan menampilkan keadaan pending atau data awal belum lengkap.
- **REP-06:** transaksi yang diubah, dihapus, atau dipindahkan tanggalnya memperbarui laporan periode terkait.
- **REP-07:** bulan tanpa transaksi menampilkan nilai nol dan keadaan kosong yang jelas.

**Penerimaan:** laporan dua perangkat sama setelah sinkronisasi selesai; data parsial tidak diberi label seolah-olah laporan sudah lengkap.

### 6.10 Beranda — usulan fitur pendukung

- **HOME-01:** tampilkan jadwal hari ini, tugas belum selesai dengan tenggat terdekat, dan ringkasan keuangan.
- **HOME-02:** ketukan ringkasan membuka daftar atau detail yang relevan.
- **HOME-03:** perubahan lokal memperbarui ringkasan tanpa harus menunggu server.
- **HOME-04:** keadaan belum ada data dibedakan dari gagal memuat; tersedia tombol tambah data.

### 6.11 Offline dan sinkronisasi

- **SYNC-01:** tugas, pelajaran, jadwal, transaksi, kategori, serta anggaran yang sudah tersedia pada HP dapat dibaca dan diubah tanpa internet.
- **SYNC-02:** data dan antrean perubahan harus bertahan setelah proses aplikasi dihentikan atau HP direstart; state JavaScript di memori saja tidak cukup.
- **SYNC-03:** login baru dan pengunduhan awal tetap memerlukan internet. Data pada HP lain baru tersedia setelah perangkat tersebut online serta selesai mengunduhnya.
- **SYNC-04:** status dibedakan menjadi tersimpan di HP/menunggu sync, sedang sync, tersinkron, dan gagal. Berhasil menyimpan lokal tidak boleh diberi pesan “sudah tersinkron”.
- **SYNC-05:** sinkronisasi dicoba saat koneksi tersedia dan saat aplikasi dibuka/dilanjutkan. Waktu eksekusi latar belakang mengikuti pembatasan Android, bukan janji sinkronisasi seketika.
- **SYNC-06:** pengiriman ulang memakai identitas operasi/data yang sama; tidak menciptakan duplikat.
- **SYNC-07:** penghapusan mempunyai penanda yang disinkronkan agar data lama tidak muncul kembali dari perangkat lain.
- **SYNC-08:** unduhan remote tidak boleh menimpa perubahan lokal yang belum terkirim tanpa penanganan konflik.
- **SYNC-09:** konflik edit simultan harus ditampilkan atau diselesaikan dengan aturan yang ditetapkan sebelum uji dua perangkat. OQ-12 menetapkan kebijakan final; usulan awal menyimpan versi yang berselisih dan meminta pilihan pengguna, terutama untuk transaksi keuangan.
- **SYNC-10:** penolakan izin server, sesi tidak valid, serta kuota habis mempertahankan perubahan lokal dan menampilkan langkah pemulihan.
- **SYNC-11:** laporan tidak dinyatakan lengkap sebelum data yang dibutuhkan tersedia di penyimpanan lokal.
- **SYNC-12:** data lokal dan antrean dipisahkan per UID. Pergantian akun tidak boleh mengirim operasi akun A memakai sesi akun B.

**Penerimaan:** buat, edit, dan hapus pada mode pesawat; hentikan proses aplikasi; buka ulang; sambungkan internet; verifikasi keadaan akhirnya pada HP kedua tanpa duplikasi atau data terhapus muncul kembali.

### 6.12 Batasan teknis dan rancangan implementasi

| Komponen | Status |
| --- | --- |
| Aplikasi | D: React Native + Expo + TypeScript; Android. |
| Akun/backend | D: Firebase. |
| Database cloud | U: Cloud Firestore; produk database Firebase belum disebut secara eksplisit pada keputusan terakhir. |
| Penyimpanan offline | U: expo-sqlite sebagai sumber data lokal dengan antrean perubahan persisten. Sinkronisasi lokal–Firestore perlu dibangun dan diuji. |
| Alternatif penyimpanan | TBD: native Firestore melalui React Native Firebase dengan pengaturan cakupan cache yang memadai. Bukan keputusan untuk memasang dua sistem cache sekaligus. |
| Pengingat | U: expo-notifications untuk notifikasi lokal. |
| Distribusi | D: APK uji coba. U: build internal/preview dengan JavaScript sudah dibundel. |
| Versi SDK dan Android minimum | TBD: pilih versi kompatibel saat implementasi; tidak mengunci nomor yang belum diuji. |

**Temuan teknis dari dokumentasi resmi:**

1. Firebase JavaScript SDK mendukung Firestore pada React Native dengan pengecualian persistence. Jangan menganggap cache persisten Android otomatis tersedia ketika menggunakan JS SDK dalam React Native. [S1]
2. React Native Firebase membungkus SDK native, memerlukan native build, dan tidak berjalan di Expo Go. Ini merupakan alternatif teknis, bukan keharusan produk yang sudah diputuskan. [S2]
3. Firestore native mempunyai cache offline dan sinkronisasi; cache mencakup data yang digunakan aplikasi, bukan jaminan semua riwayat akun telah tersedia. Konflik dokumen bawaan memakai last-write-wins. Persyaratan keuangan dan kelengkapan offline perlu penanganan yang sesuai. [S3]
4. expo-sqlite menyediakan database yang bertahan setelah aplikasi direstart. Pilihan ini tetap membutuhkan lapisan sinkronisasi; Firebase tidak otomatis menyinkronkan database SQLite milik aplikasi. [S4]
5. expo-notifications menyediakan penjadwalan notifikasi lokal. Pengujian tetap dilakukan pada APK dan perangkat fisik. [S5]
6. Expo mendukung keluaran APK yang dapat dipasang pada perangkat Android. APK tester harus dapat dibuka tanpa Metro, laptop pengembang, atau Expo Go. [S6]

Tidak perlu membuat API bisnis tersendiri hanya karena menggunakan Firebase. Kebutuhan kode backend tambahan untuk validasi konflik, operasi atomik, dan pengelolaan akun ditentukan saat desain teknis.

### 6.13 Keamanan, kualitas, dan kriteria APK

- **NFR-01:** akses cloud dibatasi berdasarkan UID melalui aturan server; pemeriksaan kepemilikan pada UI saja tidak cukup.
- **NFR-02:** nominal, jenis transaksi, referensi data, dan kepemilikan divalidasi pada batas backend yang dipakai.
- **NFR-03:** log dan data pengukuran tidak memuat password, token, judul tugas, catatan transaksi, atau nominal pribadi.
- **NFR-04:** formulir memiliki label, pesan kesalahan dekat field, fokus yang masuk akal, serta keadaan status yang tidak hanya dibedakan dengan warna.
- **NFR-05:** tampilan membedakan memuat, kosong, gagal, offline, dan pending.
- **NFR-06:** usulan sasaran respons perubahan lokal ≤1 detik pada dataset uji 1.000 catatan, di perangkat acuan yang akan ditetapkan. Ini belum merupakan hasil pengukuran.
- **NFR-07:** APK mempunyai nomor versi/build dan dapat dipasang serta dibuka mandiri pada semua perangkat dalam matriks uji.
- **NFR-08:** tersedia catatan instalasi, skenario uji, hasil uji, dan daftar keterbatasan yang diketahui.
- **NFR-09:** tidak ada masalah kritis yang terbuka ketika APK diserahkan. Usulan P0: kebocoran/kehilangan data atau salah saldo; P1: alur utama tidak dapat diselesaikan tanpa jalan keluar.

**Usulan definition of done APK uji coba:**

1. APK mandiri berhasil dipasang serta dibuka.
2. Seluruh alur MVP yang telah dibekukan lulus skenario penerimaan.
3. CRUD offline tetap tersimpan setelah aplikasi ditutup dan setelah restart perangkat.
4. Sinkronisasi dua perangkat lulus, termasuk pengiriman ulang serta penghapusan.
5. Hasil perhitungan saldo, laporan, dan anggaran cocok dengan dataset pembanding.
6. Pengingat tugas dan kelas lulus pada kondisi perangkat yang didukung; pengecualian OS didokumentasikan.
7. Uji isolasi dua akun lulus dan tidak ada P0/P1 yang masih terbuka.
8. OQ yang mengubah scope telah diputuskan atau dicatat sebagai pengecualian uji yang disepakati.

“Selesai” pada tahap ini berarti siap diuji pengguna, bukan sudah terbukti cocok pasar atau siap rilis publik.

### 6.14 Status implementasi dan batas verifikasi, 23 Desember 2026

Diperbarui setelah Phase 4: verifikasi, hardening, dan quality gate pada prototipe web React/Vite. Detail bukti ada di `README.md` dan `QA_REPORT.md`.

| Area | Bukti | Status |
| --- | --- | --- |
| Autentikasi | `src/core/auth/{types,config,memory}.ts`, `src/infrastructure/web/auth/{index,firebase,preview}.ts`, `.env.example`, `firebase.json`, script `emulator:auth`, `test:auth`, `test:auth:emulator` | Firebase Authentication email/kata sandi + Auth Emulator teruji: 15 tes lulus dan alur browser lulus. Build produksi menolak `VITE_AUTH_EMULATOR`, project ID `demo-*`, dan konfigurasi parsial dengan configuration error (tidak beralih ke login tanpa verifikasi). Mode demo hanya lewat `VITE_AUTH_MODE=preview` atau pengembangan tanpa config, keduanya berlabel jelas. Proyek Firebase produksi belum diuji. |
| Isolasi akun | `src/core/access.ts` (`scopeState`, `findOwned`), `src/core/commit.ts` (`guardOwnership`, `diffOperations`), `walletSetupsByOwner` di `src/core/types.ts` | Seluruh koleksi bisnis, saldo awal, transfer, data contoh, dan antrean pending dipisah per `ownerUid`. Unit test A/B lulus; alur browser A/B lulus. |
| Persistensi | `src/infrastructure/web/storageRepository.ts`, `src/core/migrate.ts`, `src/core/commit.ts`, `src/application/commitQueue.ts`, `src/store/store.tsx` | State committed hanya berubah setelah penulisan berhasil; kegagalan storage/kuota mempertahankan state lama dan menampilkan "Belum tersimpan" + Coba lagi. Migrasi v1 ke v2 idempoten dan mempertahankan backup. Data rusak tidak ditimpa (termasuk saat sesi pratinjau aktif). Antrean commit serial mencegah tulis basi dan duplikasi. |
| Keuangan | `src/core/finance.ts`, `src/core/money.ts`, `tests/phase4.test.ts` | Regresi lulus: pemasukan/pengeluaran, saldo awal dua dompet, transfer dua arah, validasi nominal (nol, negatif, desimal, batas aman), edit/hapus transaksi, anggaran bulanan, laporan bulanan, isolasi saldo per akun, invariant transfer. |
| Data contoh | `src/core/demo.ts`, label Contoh di layar terkait | Seed hanya pada akun kosong, ID stabil, metadata `isDemo`/`demoBatchId` pada semua entitas dan saldo awal, hapus hanya batch contoh milik akun, saldo awal akun contoh tetap membawa identitas batch. |
| Tampilan dan aksesibilitas | `src/components/ui.tsx`, `src/App.tsx`, layar terkait | 240 pemeriksaan status UI (30 rute x 4 viewport x 2 tema) lulus tanpa overflow horizontal dan error konsol. 60 pemeriksaan kontras WCAG AA lulus setelah bug header Detail tugas diperbaiki; sheet/dialog/layar auth/configuration error juga lulus. axe-core 4.14.1 (tag WCAG 2.0/2.1/2.2 A+AA): 0 violation pada 60 rute+tema, 8 overlay, 4 layar auth, dan 6 build guard. Keyboard Tab/Shift+Tab, focus trap, Escape, fokus kembali ke pemicu, skip link, serta ARIA utama terverifikasi di browser. |
| Build dan tes | `npm test`, `npm run test:auth`, `npx tsc -b`, `npm run build`, `npm audit` | 69 tes unit lulus (9 core + 28 phase4 + 30 phase5b + 2 tokens), 15 tes Auth Emulator lulus, TypeScript bersih, build berhasil, 0 vulnerability. |
| Arsitektur (Phase 5B) | `src/core/` (23 file murni), `src/application/{ports,commitQueue}.ts`, `src/core/commands/*`, `scripts/check-boundaries.mjs`, `tests/phase5b.test.ts`, `tests/tokens.test.ts` | Domain murni dipisah dari UI/platform; `planCommit` murni; command builder per modul; `StorageRepository` async + `CommitQueue` serial (13 skenario concurrency lulus); `KeyValueStore` untuk preview auth; token tema TS sinkron dengan CSS; boundary check 49 file, 0 siklus. Detail: `PHASE5B_REPORT.md`. |
| Fondasi native (Phase 5C) | `mobile/` (Expo SDK 58, React Native 0.88.2, React 19.3.0, Expo Router 58.1.2), shared `src/core` + `src/application` via alias, `ADR-001-repository-structure.md`, `ADR-002-native-technology-stack.md` | Scaffold Expo, shared core integration tanpa salinan, theme provider native, 12 komponen native, navigasi 4 tab + action sheet, composition root memory development, Expo Doctor 20/20, Metro Android export sukses (1212 modules, `.hbc` 2.7 MB). **Runtime Android pada HP fisik via Expo Go: USER-VERIFIED PASS** (24 Desember 2026; Metro log tanpa error; detail perangkat/screenshot belum dicatat). Delivery Gate **GO**; tag `phase-5c-complete`. Mobile audit: 3 moderate transitive `minimatch` (tidak masuk bundle Android; bagian 13.3 `PHASE5C_REPORT.md`). |
| Android dan cloud | `package.json` web memakai React/react-dom/Vite; `mobile/package.json` memakai Expo/React Native | Expo scaffold sudah ada di `mobile/`; APK, SQLite/AsyncStorage persistence, Firebase Authentication native, notifikasi, dan sinkronisasi Firestore belum dikerjakan. |
| Pengingat (Phase 6A M3B) | `src/core/reminders.ts`, `mobile/src/features/tasks/TaskForm.tsx`, `mobile/src/features/schedule/ScheduleForm.tsx` | Pilihan tugas: Nonaktif, 180, 360, 1440, 2880, 4320 menit. Pilihan jadwal: Nonaktif, 5, 15, 30, 60, 120 menit. Nilai lama tugas 15/30/60 dan jadwal 10 menit tetap terbaca tanpa migrasi diam-diam dan dipertahankan saat edit. Pengingat hanya preferensi; pengiriman notifikasi Android (Phase 7C) belum diimplementasikan dan tidak meminta izin notifikasi. |
| M4B (Phase 6A) | `src/core/finance.ts`, `src/core/commands/{transactionCommands,walletCommands}.ts`, `mobile/src/features/{categories,finance}/**`, route `/categories`, `/categoryForm`, `/new/transaction`, `/transfer`, `/transactionDetail` | Kategori native, form pemasukan/pengeluaran, transfer internal, edit/hapus transaksi. Shared core menolak nominal invalid dan operasi yang membuat saldo Cash/Cashless negatif (`assertWalletProjection`); transfer tidak mengubah total saldo dan tidak dihitung pemasukan/pengeluaran. Layout Total saldo saat ini dipisahkan dari ringkasan bulanan. Physical Android QA M4B menunggu verifikasi pengguna. Detail: `PHASE6A_M4B_REPORT.md`. |

Status enam temuan 16 Desember 2026:

1. AuthScreen belum memverifikasi kata sandi atau memakai Firebase Authentication. **SELESAI (web/emulator):** adapter Firebase Authentication dengan Auth Emulator teruji; build produksi menolak emulator; mode pratinjau lokal berlabel "tidak memeriksa kata sandi". Proyek Firebase produksi dan Google Sign-In belum diuji.
2. walletBalances dan sejumlah daftar belum memfilter `ownerUid`; `walletSetup` masih global. **SELESAI:** `scopeState` memproyeksikan semua koleksi, saldo awal per akun (`walletSetupsByOwner`), `walletBalances` memfilter `ownerUid`, dan `guardOwnership` menolak perubahan saldo awal akun lain.
3. Transfer, saldo awal, dan checkbox Beranda belum konsisten mencatat `recordOperation`. **SELESAI:** `diffOperations` mencatat semua koleksi bisnis termasuk `walletSetup`; unit test dan browser (14 operasi data contoh; saldo awal + transfer = 2 operasi) lulus.
4. Store `update` mengubah state sebelum penyimpanan berhasil dan pemanggil mengabaikan hasil `failed`. **SELESAI:** `applyCommit` menghitung kandidat lalu menyimpan; kegagalan mempertahankan state committed, isian formulir, dan menampilkan bar "Belum tersimpan" dengan tombol "Coba lagi" (diuji dengan `QuotaExceededError` di browser).
5. SyncScreen dapat menandai operasi selesai tanpa pengiriman ke server. **SELESAI:** tidak ada tombol penanda tersinkron; layar menampilkan "Tersimpan lokal" dan "Cloud belum terhubung pada versi ini".
6. demoState menambahkan data sekaligus mengganti saldo awal; penanda Contoh belum merata. **SELESAI:** seed ditolak pada akun berisi atau yang sudah memuat contoh, ID stabil, metadata `isDemo`/`demoBatchId` pada semua entitas dan saldo awal, label Contoh ditampilkan di layar terkait, dan hapus hanya menghapus batch contoh milik akun.

Temuan baru yang ditemukan dan diperbaiki pada Phase 4:

1. Efek sesi di store dapat menulis ke localStorage saat data lama rusak belum dibaca, sehingga data mentah tertimpa sebelum pengguna sempat mengunduh cadangan.
2. Header Detail tugas memakai warna teks "on-hero" pada latar datar sehingga judul tugas dan nama pelajaran hilang pada tema terang.
3. `document.title` beberapa rute menjadi "ManxTask • ManxTask"; sekarang setiap rute memiliki judul sendiri.
4. Skip link `href="#main"` mengubah hash router menjadi `#main` dan melempar pengguna ke Beranda (lalu fokus tetap di `body`); sekarang skip link memindahkan fokus ke `#main` tanpa mengubah rute.
5. Setelah "Coba lagi" menyimpan operasi yang gagal, mengirim ulang formulir membuat duplikat (misalnya transfer ganda); formulir sekarang memakai ID draf tetap dan `upsertById`.
6. Build produksi dengan `VITE_AUTH_EMULATOR=1` atau config Firebase tidak lengkap sebelumnya diam-diam jatuh ke mode pratinjau tanpa kata sandi; sekarang menjadi configuration error yang terlihat di layar masuk.

Batas verifikasi yang masih berlaku:

- Isolasi `localStorage` bukan batas keamanan terhadap pengguna yang memiliki akses langsung ke penyimpanan browser perangkat yang sama.
- Firebase Authentication produksi, Google Sign-In, verifikasi email, dan Firestore Security Rules belum dibuat atau diuji.
- Sinkronisasi cloud belum dibangun; operasi pending hanya tersimpan lokal.
- Pengingat (REM-01 sampai REM-08) belum menjadwalkan notifikasi.
- Pengujian browser dilakukan otomatis di Chrome desktop dengan viewport 320, 390, 430, dan 1280, tema terang/gelap; TalkBack dan perangkat Android fisik belum diuji.

## 7. Sketsa data model: entitas dan field kunci

Ini adalah model konseptual U. Struktur koleksi cloud dan tabel lokal dapat berbeda selama maknanya konsisten.

Entitas tersinkron mempunyai ID tetap, ownerUid, createdAt, updatedAt, deletedAt opsional, serta versi/identitas mutasi jika dipilih untuk strategi konflik. Waktu kejadian pengguna dibedakan dari waktu penerimaan server.

| Entitas | Field kunci |
| --- | --- |
| User | uid, displayName, email opsional dari provider, providerIds, studentType, timezone, currencyCode, createdAt |
| Subject | id, ownerUid, name, instructorName opsional, archivedAt opsional |
| Task | id, ownerUid, subjectId opsional, title, notes opsional, dueAt, timezone, priority, status, completedAt opsional |
| WeeklyClass | id, ownerUid, subjectId, weekday, startLocalTime, endLocalTime, timezone, room opsional, instructorOverride opsional |
| Category | id, ownerUid, name, transactionType, archivedAt opsional |
| MoneyTransaction | id, ownerUid, type income/expense, amountMinor, currencyCode, occurredAt, categoryId, note opsional, paymentType cash/cashless sebagai identitas dompet |
| Wallet - konseptual | Cash/Cashless sebagai dua sumber dana tetap; saldo dihitung dari saldo awal dan pergerakan. |
| WalletSetup - representasi prototipe | openingCash, openingCashless, startDate opsional; partisi pemilik masih perlu dibangun. |
| WalletTransfer | id, ownerUid, fromWallet, toWallet, amountMinor, occurredAt, note opsional, createdAt, updatedAt, deletedAt opsional |
| Budget | id, ownerUid, periodYearMonth, limitMinor, currencyCode, categoryId opsional jika anggaran kategori dipilih |
| ReminderRule | id, ownerUid, sourceType task/class, sourceId, enabled, leadTimeMinutes |
| ScheduledReminder — lokal | id, ownerUid, deviceId, ruleId, occurrenceAt, nativeNotificationId, scheduleState |
| SyncOperation — lokal | operationId, ownerUid, entityType, entityId, operationKind, payload, baseVersion, localSequence, state, retryCount, lastError |
| DeviceState — lokal | deviceId, activeUid, lastSyncAt, initialDownloadState, notificationPermission, appBuild |

**Hubungan dan invariant:**

- Satu User memiliki banyak Subject, Task, WeeklyClass, Category, MoneyTransaction, Budget, dan ReminderRule.
- Subject dapat dipakai banyak Task dan WeeklyClass.
- Setiap referensi harus menunjuk data dengan ownerUid yang sama.
- Setiap transaksi menunjuk Cash/Cashless. Transfer menghubungkan dua dompet berbeda milik pengguna yang sama. WalletSetup global per perangkat belum menjadi jaminan isolasi akun.
- Saldo dan laporan merupakan hasil perhitungan. Cache hasil boleh dibuat, tetapi harus dapat dibangun ulang dari data sumber.
- Jika transfer disimpan sebagai entitas tunggal, proyeksi kedua saldo harus diturunkan dari kejadian yang sama.
- ReminderRule dapat tersinkron; ID notifikasi native hanya bermakna pada perangkat tempat notifikasi dijadwalkan.
- deletedAt membedakan penghapusan tersinkron dari data yang belum pernah diunduh.
- SyncOperation adalah antrean lokal. Tidak boleh dianggap otomatis sebagai log audit cloud; skema deduplikasi backend mengikuti desain sinkronisasi.
- Password dan token login bukan field bisnis yang disalin ke Firestore.
- Riwayat saldo awal bukan pemasukan. Perubahan saldo awal harus mempunyai aturan koreksi yang diputuskan pada OQ-06.

## 8. Edge case dan failure state

| Keadaan | Perilaku yang diwajibkan dalam rancangan |
| --- | --- |
| Pertama membuka aplikasi tanpa internet | Jelaskan bahwa login awal membutuhkan internet; jangan menampilkan keberhasilan login palsu. |
| Data awal baru terunduh sebagian | Tandai data belum lengkap; jangan menyatakan laporan lengkap atau nilai nol sebagai saldo pasti. |
| Internet putus saat simpan | Simpan lokal jika berhasil; tampilkan pending. Jika penyimpanan lokal gagal, formulir tetap tersedia. |
| Proses aplikasi dihentikan saat offline | Data dan antrean pulih setelah dibuka kembali. |
| HP direstart | Data lokal pulih; status penjadwalan notifikasi diverifikasi dan dipulihkan sesuai mekanisme yang didukung. |
| Tombol simpan ditekan berulang | Satu tindakan tidak membuat beberapa tugas atau transaksi identik. |
| Sinkronisasi berhasil di server, respons hilang | Percobaan ulang mengenali operasi/data yang sama tanpa menambah catatan baru. |
| Dua HP mengedit catatan yang sama | Terapkan kebijakan OQ-12; jangan menyatakan kedua versi telah tersimpan jika salah satunya tertimpa. |
| Satu HP menghapus, HP lain mengedit offline | Tandai konflik hapus/edit dan ikuti kebijakan; data tidak muncul lagi tanpa tindakan yang jelas. |
| Pengguna logout dengan perubahan pending | Terapkan kebijakan OQ-07; jangan membuang perubahan secara diam-diam. |
| Login berganti ke akun lain | Hilangkan akses tampilan akun lama, batalkan pengingatnya, dan jangan mengirim antreannya dengan UID baru. |
| Dua provider memakai email sama | Minta pembuktian kepemilikan untuk linking; jangan membuat penggabungan data otomatis. |
| Tugas terlambat atau sudah selesai | Tampilkan status yang benar; jangan menjadwalkan notifikasi masa lalu atau tugas selesai. |
| Benturan kelas | Tampilkan benturan; usulan tetap izinkan simpan setelah peringatan. |
| Kategori/pelajaran dihapus ketika masih dirujuk | Arsipkan atau tolak; riwayat tidak hilang karena referensi rusak. |
| Izin notifikasi ditolak/dicabut | Pengelolaan data tetap bekerja; tampilkan status izin dan petunjuk pemulihan. |
| Aplikasi di-force-stop atau dibatasi OS | Catat keterbatasan notifikasi dan jadwalkan ulang ketika memungkinkan; jangan menjanjikan pengingat pasti terkirim. |
| Zona waktu atau jam HP berubah | Hitung ulang occurrence jadwal; waktu server tidak bergantung hanya pada jam HP. |
| Saldo menjadi negatif | Kebijakan mengikuti OQ-06; saldo tidak boleh diam-diam dijepit menjadi nol. |
| Transfer tercatat sebagai pengeluaran | Kesalahan perhitungan; transfer dikecualikan dari pengeluaran, pemasukan, dan pemakaian anggaran. |
| Transaksi dipindahkan ke bulan lain | Kedua laporan periode dan anggaran terkait dihitung ulang. |
| Kuota Firebase, izin, atau sesi bermasalah | Tahan perubahan lokal, tampilkan sebab dan tindakan; bedakan gagal sementara dan penolakan permanen. |
| Penyimpanan perangkat penuh | Jangan menampilkan pesan tersimpan jika transaksi lokal gagal; pertahankan masukan yang masih mungkin diselamatkan. |
| Uninstall/hapus data sebelum sync | Jelaskan bahwa perubahan yang belum terkirim tidak dapat dipulihkan dari cloud; jangan menyamakan pending dengan cadangan. |

## 9. Success metrics

Belum ada baseline, jumlah peserta, durasi uji, atau hasil aktual. Angka berikut adalah **usulan target pilot**, bukan komitmen yang telah disetujui.

| Metrik | Definisi | Target usulan |
| --- | --- | --- |
| Keberhasilan tugas inti | Skenario tambah tugas, tambah jadwal, tambah transaksi, dan baca laporan selesai tanpa bantuan dibagi skenario yang dicoba. | ≥90%. |
| Aktivasi tiga modul | Peserta membuat minimal satu tugas, satu jadwal, dan satu transaksi dalam sesi uji awal dibagi peserta yang memulai sesi. | ≥80%. |
| Persistensi offline | Skenario CRUD offline yang tetap benar setelah penghentian proses dan restart perangkat dibagi seluruh kasus offline wajib. | 100% untuk gerbang QA. |
| Integritas sinkronisasi | Kasus dua perangkat berakhir sesuai data pembanding, tanpa kehilangan/duplikasi, dibagi seluruh kasus sync wajib. | 100% untuk gerbang QA. |
| Akurasi uang | Saldo, laporan, dan anggaran sesuai dataset pembanding. | 100% untuk gerbang QA. |
| Ketahanan akun | Kasus isolasi data dan antrean antar-UID yang lulus. | 100%; kebocoran data = penghambat rilis uji. |
| Keandalan pengingat | Notifikasi muncul dalam toleransi waktu yang disepakati pada kondisi OS yang didukung. | 100% pada matriks QA; toleransi dan perangkat TBD. |
| Masalah berat | Jumlah P0/P1 yang belum selesai pada build kandidat. | 0. |

Retensi tujuh hari, frekuensi pencatatan, dan penurunan tugas terlambat dapat diteliti setelah durasi pilot serta baseline ditetapkan; belum menjadi gerbang APK pertama.

**Pengumpulan bukti U:** lembar observasi dan hasil uji terlebih dahulu. Jika telemetry ditambahkan, rekam event teknis seperti task_created, schedule_created, transaction_created, sync_failed, dan flow_completed tanpa isi tugas, nominal, catatan transaksi, email, atau token. Jangan menyamakan notification_scheduled dengan notification_delivered.

## 10. Open questions

| ID | Keputusan yang belum jelas | Dampak |
| --- | --- | --- |
| OQ-01 | Apakah “semuanya” juga berarti email/kata sandi dan Google sama-sama wajib pada APK pertama? | Metode login, pengujian, dan account linking. |
| OQ-03 | Apakah pencatatan manual cukup untuk APK uji coba? | Menentukan apakah ada impor atau integrasi yang memperbesar lingkup. |
| OQ-04 | Apakah verifikasi email wajib; bagaimana kebijakan kata sandi? | Alur aktivasi dan akses awal. |
| OQ-05 | Mata uang dan presisi yang didukung; apakah cukup IDR? | Validasi nominal serta format dan konsistensi laporan. |
| OQ-06 | Transfer melebihi saldo asal sudah ditolak. Bagaimana koreksi/tanggal efektif saldo awal, saldo negatif akibat pengeluaran, dan biaya transfer? | Aturan historis dan validasi yang belum diputuskan. |
| OQ-07 | Bagaimana logout, pergantian akun, dan pemulihan ketika ada perubahan belum tersinkron? | Pencegahan kehilangan catatan dan isolasi akun. |
| OQ-08 | Anggaran bulanan total, per kategori, atau keduanya? | Formulir, model Budget, serta perhitungan pemakaian. |
| OQ-09 | Apakah kelas melewati tengah malam perlu didukung pada MVP? | Validasi jadwal dan perulangan. |
| OQ-10 | Zona waktu mengikuti profil tetap, perangkat, atau pilihan pengguna? | Tenggat, pengingat, dan batas bulan laporan. |
| OQ-11 | Berapa pengingat per tugas/kelas; interval apa yang tersedia; berapa toleransi keterlambatan? | Formulir dan kriteria QA notifikasi. |
| OQ-12 | Aturan konflik edit/edit dan hapus/edit pada dua perangkat? | Integritas data; wajib diputuskan sebelum uji konflik. |
| OQ-13 | Firestore sebagai database cloud dan SQLite sebagai penyimpanan lokal diterima, atau memilih pendekatan native persistence? | Desain sinkronisasi dan kebutuhan native build. |
| OQ-14 | Versi Android minimum, model perangkat, kebutuhan ukuran APK, serta akses perangkat tanpa layanan Google? | Kompatibilitas dan matriks uji. |
| OQ-15 | Tenggat, anggaran layanan, pengembang, jumlah peserta, dan durasi pilot? | Estimasi kerja serta interpretasi metrik. |
| OQ-16 | Jenjang siswa yang dituju dan siapa yang bertanggung jawab merekrut peserta uji? | Bahasa UX dan validasi persona. |
| OQ-17 | Nama aplikasi dan apakah beranda ringkasan termasuk lingkup APK? | Navigasi, identitas build, dan tambahan layar. |
| OQ-18 | Kriteria dan target usulan pada bagian 6.13 dan 9 diterima atau diubah? | Penetapan gerbang penyerahan APK. |

**Urutan penyelesaian keputusan U:** dahulukan OQ-01, OQ-03, OQ-05, OQ-06, OQ-08, OQ-12, OQ-13, dan OQ-14. OQ-02 ditutup: Cash/Cashless adalah dua dompet, dengan P20/P30/P31 sebagai acuan.

PRD ini sudah menyediakan cakupan dan kriteria yang dapat ditinjau. Statusnya tetap draf; belum mengklaim keputusan terbuka telah disepakati.

**Referensi teknis resmi — diperiksa 15 Desember 2026**

- [S1 — Firebase JavaScript SDK: supported environments](https://firebase.google.com/docs/web/environments-js-sdk)
- [S2 — Expo: using Firebase](https://docs.expo.dev/guides/using-firebase/)
- [S3 — Firestore: access data offline](https://firebase.google.com/docs/firestore/manage-data/enable-offline)
- [S4 — Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [S5 — Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [S6 — Expo: build APKs for Android devices](https://docs.expo.dev/build-reference/apk/)

