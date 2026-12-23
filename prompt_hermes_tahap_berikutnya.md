# Prompt Hermes: perbaikan akun dan keandalan data

Tanggal: 16 Desember 2026  
Folder proyek: D:\ManxTask  
Acuan: PRD dan design.md versi isi 0.2

Prompt ini melanjutkan prototipe yang telah ada. Fokusnya autentikasi/identitas akun, isolasi data, commit persisten, antrean perubahan, serta demo yang aman. Pelaksana tetap memeriksa source terbaru sebelum menerapkan temuan.

## Perintah singkat untuk ditempel ke Hermes

```text
Baca D:\ManxTask\prompt_hermes_tahap_berikutnya.md dan jalankan seluruh instruksi pada bagian Prompt utama di proyek D:\ManxTask. Lanjutkan sampai implementasi dan pemeriksaan yang relevan selesai. Laporkan bukti hasil nyata serta bagian yang masih terhambat.
```

## Prompt utama

```text
Kamu adalah senior software engineer yang melanjutkan proyek ManxTask di D:\ManxTask. Kerjakan implementasi sampai pemeriksaan yang relevan selesai. Jangan berhenti setelah membuat rencana.

TUJUAN TAHAP INI

Tutup celah autentikasi/isolasi akun, penyimpanan lokal/antrean perubahan, dan pemuatan data contoh pada prototipe yang ada. Hasil harus dapat ditinjau melalui kode, tes, dan penggunaan browser.

Proyek saat ini adalah React + TypeScript + Vite, dengan localStorage. Target produk tetap Android dengan React Native/Expo dan Firebase, tetapi tahap ini memperkuat prototipe yang ada. Pertahankan framework dan pola UI saat ini; migrasi native serta sinkronisasi Firestore penuh mempunyai tahap tersendiri.

BACA SEBELUM MENGUBAH

- Instruksi proyek yang berlaku, termasuk AGENTS.md bila ada.
- PRD_Aplikasi_Pelajar_MVP_v0.1.md, versi isi 0.2.
- design.md, versi 0.2.
- prototipe.html dan ekspor layar pada folder design.
- src/types.ts, src/store/store.tsx, src/lib/storage.ts, src/lib/finance.ts.
- src/screens/AuthScreen.tsx, MoneyScreens.tsx, HomeScreen.tsx, ProfileScreens.tsx.
- src/lib/demo.ts, src/components/ui.tsx, serta tests/core.test.ts.

Cocokkan temuan di bawah dengan source terbaru. Jika bagian tertentu sudah diperbaiki, pertahankan perbaikannya dan verifikasi tanpa menulis ulang.

KEPUTUSAN YANG SUDAH FINAL UNTUK PEKERJAAN INI

- Cash dan Cashless adalah nama dua dompet, dengan saldo awal, transaksi, dan transfer.
- P20/P30/P31 aktif; P19 model label tanpa dua saldo sudah diarsipkan.
- Saldo total = jumlah kedua dompet. Transfer internal tidak masuk pemasukan, pengeluaran, atau konsumsi anggaran.
- Gradien hanya di Beranda. Header layar kerja datar; panel umum tidak overlap. Konten maksimum 390 tetap responsif pada 320.
- Tema terang/gelap, susunan Beranda, navigasi, snackbar global, dan fungsi yang telah bekerja dipertahankan.
- Pilihan metode login final, koreksi historis saldo awal, biaya transfer, dan kebijakan konflik cloud tidak diputuskan diam-diam pada tahap ini.

TEMUAN AWAL YANG PERLU DITUTUP

1. AuthScreen mencari akun berdasarkan email tanpa memverifikasi kata sandi.
2. walletBalances dan sejumlah daftar belum membatasi ownerUid; walletSetup masih global.
3. Transfer, saldo awal, dan checkbox Beranda belum konsisten mencatat recordOperation.
4. Store.update mengubah state sebelum memastikan penyimpanan berhasil, dan beberapa pemanggil mengabaikan hasil failed.
5. SyncScreen dapat menandai operasi selesai tanpa pengiriman ke server.
6. demoState menambahkan data sekaligus mengganti saldo awal; penanda contoh belum merata.

A. AUTENTIKASI DAN IDENTITAS AKUN

1. Pisahkan auth/session dari data bisnis melalui adapter yang dapat diuji. Identitas akun berasal dari provider autentikasi, bukan currentUserId yang dianggap sah hanya karena ada di localStorage.
2. Gunakan Firebase Authentication untuk jalur autentikasi yang diaktifkan. Untuk pemeriksaan lokal tanpa konfigurasi produksi, sediakan Firebase Authentication Emulator dengan project ID demo yang jelas. Gunakan SDK sesuai dokumentasi resmi.
3. Uji email/kata sandi pada emulator sebagai jalur verifikasi teknis, bukan keputusan bahwa hanya email yang akan tersedia pada produk akhir. Provider Google tetap mengikuti konfigurasi dan keputusan produk; tombol yang belum didukung harus diberi keadaan yang jujur.
4. Login dengan kata sandi salah harus ditolak. Pendaftaran, logout, pemulihan kata sandi, dan pemulihan sesi mengikuti hasil SDK. Jangan membuat penyimpanan kata sandi plaintext atau pemeriksa kata sandi buatan sendiri pada data bisnis.
5. Sediakan konfigurasi lingkungan contoh dengan placeholder, script emulator, serta petunjuk menjalankannya. Batasi emulator pada localhost untuk pengujian. Konfigurasi produksi tidak boleh beralih diam-diam ke emulator atau sebaliknya.
6. Jika emulator belum dapat dijalankan karena keterbatasan lingkungan, tetap selesaikan adapter, konfigurasi, serta pekerjaan independen. Catat pengujian auth sebagai BELUM DIUJI, bukan PASS. Jangan mengganti autentikasi yang gagal dengan login email sembarang.
7. Gunakan akun uji dan emulator untuk verifikasi; pekerjaan ini tidak memerlukan pembuatan proyek cloud, deployment, atau kredensial admin baru.
8. Sesi yang telah tersedia dapat membuka data lokal sesuai rancangan offline. Jangan membuat mekanisme login offline baru dengan menerima password apa pun.
9. localStorage profil pengguna bukan penyimpanan password/token yang dibuat aplikasi. Konfigurasi web Firebase dan rahasia server adalah hal berbeda; jangan menaruh service-account/admin credentials di frontend.

B. DATA TERPISAH PER AKUN DAN MIGRASI

1. Terapkan satu batas akses data yang konsisten untuk akun aktif. Semua selector, daftar, detail, saldo, anggaran, kategori, pelajaran, jadwal, serta antrean hanya memakai data milik UID yang sesuai.
2. Pemeriksaan kepemilikan berlaku ketika membaca DAN mengubah/menghapus data. ID dari akun lain tidak boleh dapat dibuka melalui hash route atau dipakai sebagai referensi transaksi/tugas.
3. Jadikan saldo awal milik akun, misalnya walletSetupsByOwner atau struktur account-scoped yang setara. Pilih perubahan paling sederhana yang menjaga konsistensi tipe dan store.
4. Logout/pergantian akun mempertahankan pending milik akun lama, tetapi tidak menampilkannya atau mengirimkannya sebagai akun baru. Pisahkan preferensi perangkat, seperti tema, dari profil bisnis milik akun.
5. Sebelum migrasi schema, buat backup data bisnis lama dengan mekanisme pemulihan. Jangan mereset localStorage untuk membuat tes lulus.
6. Migrasi data versi 1 harus idempoten dan mempertahankan ID, ownerUid, transaksi, transfer, status hapus, anggaran, serta antrean.
7. Data lama tanpa transfers/walletSetup tetap termuat. Data rusak atau tidak lengkap tidak boleh diam-diam diganti dengan dataset kosong yang kemudian menimpa sumber.
8. Saldo awal global lama hanya boleh dikaitkan otomatis jika pemiliknya dapat ditentukan tanpa ambigu. Jika ada beberapa pemilik atau pemetaan UID lama ke UID Firebase belum terbukti, pertahankan backup dan pisahkan data tersebut sebagai data lama yang perlu pemulihan. Jangan membagi saldo ke semua akun atau menganggap email yang sama sebagai bukti kepemilikan.
9. Akun Firebase baru tidak otomatis mewarisi semua data akun lokal lama. Jelaskan mekanisme pemetaan/pemulihan yang dipilih dan batasnya.
10. Pengujian pemisahan lokal membuktikan perilaku aplikasi, bukan keamanan server. Jangan mengklaim Firestore Security Rules sudah terpenuhi bila backend belum dibuat.

C. COMMIT LOKAL DAN ANTREAN YANG KONSISTEN

1. Pusatkan jalur mutasi bisnis. Perubahan entitas dan penambahan operasi pending disimpan bersama sebagai satu commit lokal.
2. Hitung candidate state dari state committed terbaru, validasi, lalu tulis ke penyimpanan. State committed, navigasi sukses, dan snackbar berhasil baru diperbarui setelah penulisan persisten berhasil.
3. Jika penyimpanan gagal, pertahankan state committed/antrean sebelumnya serta input formulir. Tampilkan Belum tersimpan dengan tindakan coba lagi. Jangan menganggap memoryFallback sebagai bukti data akan bertahan setelah reload.
4. Terapkan aturan ini pada seluruh pemanggil mutasi, khususnya transfer, saldo awal, checkbox Beranda, CRUD tugas/jadwal/transaksi/kategori/pelajaran/anggaran, dan pemuatan contoh.
5. Hindari penambahan operasi ganda ketika pemanggil lama sudah memakai recordOperation.
6. Operasi mempunyai operationId tetap, ownerUid, entityType, entityId, operationKind, payload yang cukup untuk replay, urutan lokal, state, dan retryCount. Jangan menyimpan payload:null untuk operasi bisnis yang memerlukan data saat dikirim ulang.
7. Pending baru menjadi tersinkron setelah pengakuan backend yang benar-benar ada. Karena cloud sync penuh belum dikerjakan, hapus/perbaiki tombol Tandai sudah tersinkron dan gunakan status jujur seperti Tersimpan lokal atau Cloud belum terhubung.
8. Antrean bertahan setelah reload. Percobaan ulang operasi yang sudah committed menggunakan identitas yang sama; tidak menggandakan data/operasi.
9. Validasi nominal sebagai bilangan bulat finite dan aman pada rentang angka yang didukung. Tolak nol/negatif pada transfer dan nilai di luar rentang. Jangan mengubah angka negatif menjadi positif hanya dengan menghapus karakter non-digit.
10. Transfer harus berpindah utuh dan melebihi saldo asal harus ditolak. Saldo awal dan transfer tetap dikecualikan dari pendapatan/pengeluaran serta anggaran.

D. DATA CONTOH YANG AMAN DAN TERLIHAT JELAS

1. Aplikasi tetap memulai akun baru dengan data bisnis kosong.
2. Tombol Muat data contoh memiliki konfirmasi dan hanya mengubah ruang akun yang memang dipakai untuk contoh.
3. Utamakan ruang demo terpisah. Jika memakai akun kosong untuk seed, berikan guard yang menolak penimpaan akun berisi data dan menjelaskan langkah yang tersedia. Jangan memaksa reset data untuk mencoba demo.
4. Muat ulang contoh tidak menduplikasi entitas, anggaran, atau antrean. Gunakan identitas seed/provenance yang stabil dan account-scoped.
5. Tandai seluruh entitas demo secara konsisten, misalnya metadata demoBatchId/isDemo dengan label Contoh: pada UI yang relevan. Penanda harus mencakup tugas, pelajaran, jadwal, kategori, transaksi, anggaran, dan saldo awal, bukan hanya catatan transaksi.
6. Pemuatan contoh tidak menimpa saldo awal/data nyata. Membatalkan dialog tidak mengubah apa pun.
7. Jika menyediakan hapus data contoh, hapus hanya batch demo akun tersebut melalui jalur commit yang sama; data pengguna dan akun lain tetap utuh.
8. Gunakan kalender/tanggal contoh yang konsisten dengan snapshot uji agar kelas berikutnya dan status terlambat tidak bertentangan.

E. PENGUJIAN YANG WAJIB RELEVAN

Tambahkan tes regresi untuk kasus nyata, bukan hanya menguji bentuk fungsi baru:

- Auth emulator: daftar, login benar, login password salah, logout, dan pemulihan sesi. Alur pemulihan email diuji di lingkungan uji bila diaktifkan.
- Akun A/B: data A tidak muncul pada B, termasuk saldo awal, transaksi, transfer, anggaran, tugas, jadwal, kategori, dan antrean. Coba akses detail ID A saat B aktif.
- Migrasi: versi lama tanpa dompet, satu pemilik yang jelas, beberapa pemilik ambigu, data sebagian rusak, dan pemuatan ulang migrasi. Tidak ada penghapusan/duplikasi diam-diam.
- Penyimpanan gagal: injeksikan kegagalan storage untuk transfer, saldo awal, serta checkbox Beranda. State committed dan antrean tetap, input tidak hilang, dan tidak ada snackbar sukses.
- Antrean: setiap mutasi menghasilkan satu operasi berisi UID/payload yang benar, bertahan setelah reload, dan tidak ditandai synced tanpa backend.
- Keuangan: Cash Rp250.000 dan Cashless Rp600.000, transfer Rp100.000 menjadi Rp150.000/Rp700.000, total Rp850.000. Transfer tidak mengubah laporan pemasukan/pengeluaran atau pemakaian anggaran.
- Validasi uang: nol, negatif, NaN/Infinity, angka di luar safe integer, asal sama dengan tujuan, dan dana tidak cukup.
- Demo: seed dua kali tidak menggandakan data; akun berisi data tidak tertimpa; semua contoh mempunyai penanda; pembatalan dan penghapusan batch aman.
- Reload dan pergantian akun: committed data bertahan; data sementara yang gagal disimpan tidak diklaim telah pulih.

Jalankan pemeriksaan proyek yang tersedia:
- npx tsc -b
- npm test
- npm run build

Tambahkan perintah tes integrasi emulator yang dapat diulang jika auth dikerjakan. Gunakan fixture/account uji terisolasi dari data browser pengguna.

Periksa browser pada lebar 390 dan 320, kedua tema, keyboard, fokus dialog, dan Escape. Uji alur yang berubah secara nyata: akun, saldo awal, transfer, checkbox Beranda, penyimpanan gagal, status antrean, dan demo. Catat error konsol jika ada. Pemeriksaan browser harus membuktikan tindakan, bukan hanya screenshot halaman.

F. HASIL YANG HARUS DISERAHKAN

1. Implementasi pada proyek yang ada, dengan penjelasan file yang berubah.
2. Hasil perintah tes/build yang benar-benar dijalankan.
3. Catatan uji browser: skenario, tindakan, hasil, dan batas pemeriksaan.
4. Cara menjalankan emulator/konfigurasi lokal tanpa kredensial produksi.
5. Penjelasan migrasi dan cara memulihkan backup data lama.
6. Status setiap temuan awal: SELESAI, SEBAGIAN, atau BELUM DIUJI, beserta bukti.
7. Perbarui catatan status implementasi pada PRD/desain agar sesuai hasil nyata; jangan menandai fitur selesai hanya karena adaptor atau tombolnya ada.

Mulai dari membaca source dan memastikan migrasi serta commit data aman, lalu lanjutkan implementasi dan verifikasi. Tetap lanjutkan pekerjaan independen jika konfigurasi layanan menghambat satu bagian.

Jangan menyebut Android/Expo, sinkronisasi cloud, atau autentikasi produksi sudah selesai jika yang diuji baru prototipe web/emulator.
```

## Referensi teknis untuk pelaksana

Periksa dokumentasi resmi yang sesuai dengan versi SDK/CLI yang digunakan:

- [Firebase Authentication untuk web](https://firebase.google.com/docs/auth/web/start)
- [Menghubungkan aplikasi ke Authentication Emulator](https://firebase.google.com/docs/emulator-suite/connect_auth)
- [Konfigurasi Local Emulator Suite](https://firebase.google.com/docs/emulator-suite/install_and_configure)

Referensi diperiksa saat menyusun prompt. Berkas ini belum menjalankan perbaikan, tes, emulator, atau pengujian browser yang diperintahkan kepada Hermes.

