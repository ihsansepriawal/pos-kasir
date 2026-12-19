# POS Kasir Pet Shop (PWA)

Aplikasi **Point of Sale (POS) / Kasir** berbasis web (*Progressive Web App*) yang dirancang khusus untuk operasional **Pet Shop & Grooming**. Aplikasi berjalan ringan langsung di browser (Desktop maupun HP/Tablet), mendukung mode offline melalui Service Worker, menyimpan data di perangkat (`localStorage` & `IndexedDB`), serta mendukung cetak struk langsung ke **printer thermal Bluetooth, Kabel (Serial/COM & USB), PDF, maupun kirim ke WhatsApp**.

---

## Daftar Isi

1. [Struktur File Proyek](#struktur-file-proyek)
2. [Fitur Utama](#fitur-utama)
3. [Cara Menjalankan Aplikasi](#cara-menjalankan-aplikasi)
4. [Instalasi sebagai Aplikasi (PWA)](#instalasi-sebagai-aplikasi-pwa)
5. [Setup Awal & Login](#setup-awal--login)
6. [Panduan Lengkap Setiap Menu](#panduan-lengkap-setiap-menu)
7. [Panduan Printer Thermal, Bluetooth, Kabel & Laci Kasir](#panduan-printer-thermal-bluetooth-kabel--laci-kasir)
8. [Backup Otomatis & Keamanan Data](#backup-otomatis--keamanan-data)
9. [Pemecahan Masalah (Troubleshooting)](#pemecahan-masalah-troubleshooting)

---

## Struktur File Proyek

Kode aplikasi telah dipisahkan agar rapi dan mudah dikelola:

```text
pos-kasir/
├── index.html            # Struktur HTML utama aplikasi
├── style.css             # Styling UI, tema warna dinamis & Dark Mode
├── app.js                # Seluruh logika aplikasi, printer, backup & FAQ offline
├── sw.js                 # Service Worker untuk cache & mode offline (PWA v36)
├── manifest.webmanifest  # Konfigurasi instalasi PWA
├── pet-shop-logo-192.png # Ikon aplikasi (192x192)
├── pet-shop-logo-512.png # Ikon aplikasi (512x512)
└── README.md             # Dokumentasi aplikasi
```

---

## Fitur Utama

- **Kasir Cepat**: Pencarian produk, dukungan *scan barcode* SKU (USB/Bluetooth scanner maupun ketik + `Enter`), produk satuan berat/gramasi (`kg`/`gram`), diskon, biaya layanan, **Open Bill**, dan 4 metode pembayaran (**Tunai**, **QRIS**, **Transfer**, **Hutang**).
- **Kirim Struk ke WhatsApp**: Kirim ringkasan struk langsung ke nomor WhatsApp pelanggan lewat tautan `wa.me` dari jendela struk maupun riwayat transaksi.
- **Cetak Struk Lengkap**: Mendukung **Bluetooth (Web Bluetooth)**, **Kabel / Port COM (Web Serial)**, **Kabel USB Langsung (WebUSB)**, serta **Cetak / Simpan PDF** lewat dialog sistem.
- **Dukungan Laci Kasir (Cash Drawer)**: Buka laci otomatis lewat port RJ11/DK printer untuk transaksi Tunai dengan pilihan **Pin 2** atau **Pin 5**.
- **Booking Layanan → Kasir**: Jadwalkan grooming/perawatan dan muat langsung layanan dari jadwal booking ke keranjang Kasir hanya dengan satu klik.
- **Bantuan Cepat (FAQ Pintar 100% Offline)**: Tombol `?` mengambang di pojok kanan bawah berisi panduan cepat dan pencarian kata kunci untuk penggunaan aplikasi tanpa perlu internet.
- **Manajemen Produk & Stok**: Kode produk `SKU-xxxx`, kategori dinamis, produk jasa (tanpa stok), produk gramasi, foto produk, *Stock Opname*, dan mutasi stok otomatis lengkap dengan nomor transaksi (`TRX-xxxxxx`).
- **Pelanggan & Hewan**: Catat data pemilik beserta data hewan peliharaan (nama, jenis, ras, umur) dan catatan khusus.
- **Keuangan & Laporan Laba**: Kelola *Open Bill*, catatan piutang/cicilan pelanggan, pengeluaran operasional, hingga laporan laba bersih & produk terlaris.
- **Backup Otomatis Terjadwal**: Pengaturan backup otomatis **Harian / Mingguan / Bulanan** ke file `.json` selain backup/restore manual.
- **Multi-Pengguna & Hak Akses**: Admin dapat menambah, mengedit, menonaktifkan, atau menghapus akun pengguna lain serta mengatur izin fitur untuk peran **Kasir**.
- **Dialog Kustom & Tema Dinamis**: Semua konfirmasi dan input menggunakan modal bawaan aplikasi (tanpa *alert/prompt* bawaan browser), dilengkapi pilihan warna aksen yang menyeluruh (termasuk grafik & indikator) dan **Dark Mode**.
- **Multi-Bahasa (Indonesia & English)**: Tombol switch bahasa berikon bendera SVG di header topbar desktop & mobile serta pilihan bahasa di Setup Awal, lengkap dengan format tanggal/waktu sesuai locale.
- **Pagination Tabel & UI Mobile**: Seluruh tabel memiliki pagination reusable (`10`/`25`/`50`/`100` baris), notifikasi toast di atas layar, kartu produk nonaktif abu-abu, dan modal **Detail Produk** di tampilan mobile.

---

## Cara Menjalankan Aplikasi

Untuk mendapatkan fitur penuh (PWA, offline cache, Web Bluetooth, Web Serial, dan WebUSB), jalankan aplikasi melalui server lokal (`http://localhost`) atau hosting **`https://`** (misalnya GitHub Pages, Vercel, Netlify, atau Cloudflare Pages).

### Opsi 1: Menggunakan Python (jika sudah terpasang)
Buka terminal di folder proyek `pos-kasir`, lalu jalankan:
```bash
python -m http.server 8080
```
Buka di browser Chrome/Edge: `http://localhost:8080`

### Opsi 2: Menggunakan Node.js (`npx serve`)
```bash
npx serve .
```
Buka URL `http://localhost:...` yang muncul di terminal menggunakan Chrome/Edge.

### Opsi 3: VS Code Live Server
Klik kanan pada file `index.html` → pilih **Open with Live Server**.

> **Catatan:** Jangan membuka langsung lewat `file:///...` jika ingin menggunakan fitur **Bluetooth / Kabel Serial / USB / Install PWA**, karena browser membatasi akses perangkat keras dan Service Worker hanya untuk `https://` atau `http://localhost`.

---

## Instalasi sebagai Aplikasi (PWA)

1. Buka aplikasi di **Google Chrome** atau **Microsoft Edge** (melalui `https://` atau `localhost`).
2. **Di Desktop**: Klik ikon **Install / Pasang aplikasi** di sebelah kanan bilah alamat browser.
3. **Di Android**: Buka menu browser (`⋮`) → pilih **Tambahkan ke layar utama / Install app**.
4. Aplikasi akan muncul sebagai ikon tersendiri dan tetap bisa dibuka meski internet sedang mati.

---

## Setup Awal & Login

Saat pertama kali dibuka:
1. Aplikasi akan menampilkan layar **Setup Awal**.
2. Isi **Nama Aplikasi / Toko**, pilih tema warna serta **Bahasa Aplikasi** (Indonesia / English), dan buat **Akun Admin** pertama (Nama, Username, Password minimal 6 karakter).
3. Setelah tersimpan, masuk menggunakan username & password tersebut.
4. Anda juga dapat menambahkan akun **Kasir** atau **Admin** tambahan di menu **Pengguna**.

---

## Panduan Lengkap Setiap Menu

### 1. Kasir
- Klik produk untuk menambahkan ke keranjang, atau ketik nama/SKU di kolom pencarian (kode SKU juga tampil langsung pada setiap kartu produk).
- **Scan Barcode (USB / Bluetooth Scanner)**: Arahkan alat scanner langsung di halaman Kasir (tidak perlu klik kolom pencarian terlebih dahulu) atau ketik SKU lalu tekan `Enter` — produk aktif langsung masuk ke keranjang. Jika kode tidak ditemukan, muncul notifikasi peringatan.
- **Produk Gramasi (`kg`)**: Klik produk bertipe berat atau tombol timbangan (`⚖`), pilih produk jika tersedia lebih dari satu produk gramasi, lalu pilih tombol cepat (`100g`, `250g`, `500g`, `1kg`) atau masukkan berat dalam **gram** (contoh: `250`). Preview estimasi harga & sisa stok (gram) tampil otomatis.
- **Diskon & Biaya Layanan**: Atur potongan harga (Rp) atau biaya tambahan langsung di ringkasan keranjang.
- **Simpan Open Bill**: Gunakan tombol **Open Bill** untuk menahan transaksi sementara (misalnya pelanggan masih menunggu layanan grooming) dan lanjutkan nanti dari menu **Keuangan** (nama pelanggan ikut dimuat otomatis).
- **Bayar, Struk & Kirim WA**: Pilih metode pembayaran (**Tunai**, **QRIS**, **Transfer**, atau **Hutang**). Setelah selesai, transaksi mendapat nomor **`TRX-xxxxxx`** dan jendela struk muncul dengan pilihan **Cetak Struk**, **Cetak / PDF**, dan **Kirim WA**.
  - *Catatan Kirim WA*: Tombol ini membuka WhatsApp / WhatsApp Web dengan teks struk yang sudah terisi otomatis; pengguna tetap perlu menekan tombol **Kirim** di dalam WhatsApp.

### 2. Ringkasan (Dashboard)
- Menampilkan ringkasan **Penjualan**, **Transaksi selesai**, **Laba bersih**, dan **Stok menipis**.
- Filter periode: **Hari ini**, **7 hari terakhir**, **Bulan ini**, atau **Rentang tanggal** khusus.
- Dilengkapi grafik tren penjualan (warna mengikuti tema aktif) dan daftar transaksi terbaru.
- Akses ke halaman ini dapat diatur melalui izin **Melihat ringkasan toko** untuk akun Kasir.

### 3. Produk & Jasa *(Khusus Admin / sesuai izin)*
- Tambah, edit, nonaktifkan, atau hapus produk & jasa dengan kode **`SKU-xxxx`**.
- **Tipe Produk**:
  - **Produk Fisik**: Stok otomatis berkurang saat terjual.
  - **Produk Gramasi (`kg`)**: Bisa dijual eceran per gram.
  - **Jasa / Layanan**: Tidak mengurangi stok (contoh: Grooming Mandi).
- Mendukung **upload gambar produk**, tambah kategori cepat lewat modal kustom, serta **Impor / Ekspor CSV** untuk input massal.

### 4. Manajemen Stok *(Khusus Admin / sesuai izin)*
- Catat **Barang masuk** (restok supplier) atau **Penyesuaian berkurang** (rusak/kedaluwarsa).
- **Stock Opname**: Sesuaikan stok fisik gudang dengan stok sistem secara cepat.
- Semua pergerakan stok (termasuk penjualan dengan nomor **`TRX-xxxxxx`** dan pembatalan transaksi) tercatat di tabel riwayat mutasi.

### 5. Pelanggan & Hewan *(Khusus Admin / sesuai izin)*
- Simpan data pelanggan (nama, no. HP, catatan) beserta profil hewan peliharaannya (nama hewan, jenis, ras, umur).

### 6. Booking Layanan
- Catat jadwal layanan (grooming, penitipan, dll.) beserta nama pelanggan, hewan, tanggal/jam, dan status (**Terjadwal**, **Sedang jalan**, **Selesai**, **Dibatalkan**).
- Klik tombol **Kasir** pada jadwal booking untuk langsung memasukkan layanan tersebut beserta pelanggan dan catatan nama hewan ke keranjang **Kasir**.

### 7. Riwayat Transaksi
- Cari transaksi berdasarkan nomor **`TRX-xxxxxx`**, nama pelanggan, atau kasir.
- Filter berdasarkan tanggal, metode pembayaran, dan status.
- **Cetak Ulang Struk / Kirim WA**: Klik tombol **Struk** pada baris transaksi.
- **Batalkan Transaksi (Void)**: Klik **Batal** untuk membatalkan transaksi — stok produk otomatis dikembalikan, mutasi stok tercatat, dan jika transaksi berstatus **Hutang**, tagihan piutangnya ikut dibersihkan.
- **Ekspor CSV**: Unduh laporan riwayat transaksi dalam format `.csv`.

### 8. Keuangan *(Khusus Admin)*
- **Open Bill**: Lihat daftar transaksi yang ditahan, lanjutkan kembali ke Kasir, atau hapus.
- **Daftar Hutang / Piutang**: Catat pembayaran cicilan atau pelunasan hutang pelanggan. Jika sisa tagihan menjadi `Rp0`, status transaksi otomatis berubah menjadi **Selesai**.
- **Pengeluaran Toko**: Catat biaya operasional (listrik, perlengkapan, gaji, dll.) untuk perhitungan laba bersih.

### 9. Laporan Laba *(Khusus Admin)*
- Menampilkan **Penjualan bersih**, **HPP / modal**, **Laba kotor**, **Pengeluaran**, **Margin**, grafik alur pendapatan, komposisi metode pembayaran, dan daftar produk terlaris.

### 10. Pengguna *(Khusus Admin)*
- **Anggota Tim**: Tambah akun baru, edit data/password, aktifkan/nonaktifkan, atau **Hapus** akun pengguna lain (akun yang sedang login tidak dapat dihapus sendiri).
- **Hak Akses Kasir**: Atur izin fitur apa saja yang boleh diakses oleh akun dengan peran **Kasir**.

### 11. Pengaturan *(Khusus Admin)*
- **Profil toko**: Nama toko, telepon, alamat, dan warna tema.
- **Struk & printer**: Koneksi printer Bluetooth/Kabel, ukuran kertas, cetak otomatis, laci kasir, dan catatan kaki struk.
- **Metode pembayaran**: Aktifkan atau nonaktifkan metode bayar (**Tunai**, **QRIS**, **Transfer**, **Hutang**).
- **Kategori & satuan**: Kelola daftar kategori produk.
- **Backup data**: Ekspor seluruh data ke `.json`, atur **Backup Otomatis** (Harian/Mingguan/Bulanan), pulihkan (*Restore*) dari file `.json`, atau lakukan **Reset aplikasi**.
- **Tampilan aplikasi**: Ganti nama brand header, unggah logo toko, pilih warna tema dinamis, dan aktifkan **Dark Mode**.

### 12. Widget Bantuan Cepat (FAQ Offline)
- Tersedia tombol `?` mengambang di pojok kanan bawah (disembunyikan saat halaman login & cetak struk).
- Menyediakan pencarian kata kunci pintar dan topik cepat untuk panduan: scan barcode, gramasi, open bill, hutang/cicilan, pembatalan transaksi, booking, printer thermal & laci, serta backup/impor CSV/reset.

---

## Panduan Printer Thermal, Bluetooth, Kabel & Laci Kasir

Masuk ke **Pengaturan → Struk & printer** (gunakan Google Chrome atau Microsoft Edge pada `https://` atau `localhost`).

### A. Menghubungkan Printer
Klik tombol **Cari printer**, lalu pilih salah satu metode:

1. **Bluetooth (Web Bluetooth)**
   - Cocok untuk printer thermal **BLE** (seperti banyak seri Xprinter, Zjiang, EppOS, Rongta, Panda).
   - Pastikan Bluetooth perangkat aktif, pilih nama printer Anda di jendela browser, lalu klik **Pair/Hubungkan**.
2. **Kabel / Port COM (Web Serial)**
   - Cocok untuk printer kabel **USB-to-Serial** maupun **printer Bluetooth Classic (SPP)** yang sudah di-*pair* di Windows/Mac sebagai port COM.
   - *Tips Windows Bluetooth SPP*: Pair printer di **Windows Settings → Bluetooth & devices**, lalu pilih **Port COM Outgoing** di aplikasi.
   - Pilih *baud rate* (standar: `9600 bps`, atau `115200 bps` sesuai spesifikasi printer).
3. **Kabel USB Langsung (WebUSB)**
   - Cocok untuk printer USB yang mendukung akses WebUSB langsung (terutama di Android/Linux atau Windows dengan driver WinUSB).

Setelah status berubah menjadi **Terhubung**, klik **Tes cetak** untuk memastikan hasil cetakan rapi.

### B. Pengaturan Kertas & Cetak Otomatis
- **Ukuran kertas**: Pilih **58 mm** (`32 karakter/baris`) atau **80 mm** (`48 karakter/baris`).
- **Cetak struk otomatis**: Jika aktif, struk langsung dicetak ke printer thermal segera setelah transaksi selesai.
- **Potong kertas otomatis (Auto-cut)**: Mengirim perintah potong kertas ESC/POS di akhir struk (khusus printer yang memiliki pemotong otomatis).

### C. Laci Kasir (Cash Drawer)
- Untuk laci uang yang terhubung ke port **RJ11 (DK)** di belakang printer thermal:
  - Aktifkan **Buka laci otomatis** agar laci terbuka otomatis saat transaksi **Tunai** dari Kasir (cetak ulang dari Riwayat tidak membuka laci).
  - Pilih **Pin laci** (**Pin 2** atau **Pin 5**) sesuai tipe laci Anda, lalu uji dengan tombol **Tes buka laci**.

### D. Cetak / Simpan PDF
- Pada jendela struk, tombol **Cetak Struk** mencetak langsung ke printer thermal yang terhubung.
- Tombol **Cetak / PDF** selalu tersedia untuk mencetak via driver printer sistem (Windows/Android) atau menyimpan struk menjadi file **PDF**.

---

## Backup Otomatis & Keamanan Data

Karena aplikasi menyimpan seluruh data transaksi, produk, pelanggan, dan pengaturan secara lokal di browser (`localStorage` & `IndexedDB`):
- **Backup Manual**: Buka **Pengaturan → Backup data → Unduh cadangan JSON** dan simpan file di Google Drive / flashdisk / folder aman.
- **Backup Otomatis**: Aktifkan toggle **Backup otomatis** di **Pengaturan → Backup data** dan pilih frekuensi (**Setiap hari**, **Setiap minggu**, atau **Setiap bulan**). Saat akun **Admin** membuka aplikasi dan jadwal sudah tercapai, file `pos-backup-YYYY-MM-DD.json` akan diunduh otomatis.
  - *Catatan*: Jika browser memblokir unduhan otomatis, izinkan *Automatic Downloads* pada pengaturan situs di browser Anda.
- Menghapus data situs (*Clear site data*) di browser akan menghapus data lokal jika Anda belum memiliki file backup `.json`.

---

## Pemecahan Masalah (Troubleshooting)

| Masalah | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| Error `CORS policy` / `ServiceWorker` di Console | Aplikasi dibuka lewat `file:///` | Jalankan melalui `http://localhost` atau `https://` menggunakan Python, Node.js, atau VS Code Live Server. |
| Tombol **Kirim WA** tidak membuka WhatsApp | *Pop-up blocker* browser atau format nomor salah | Izinkan *pop-up* di browser, pastikan nomor valid (format `08xx` atau `628xx`), lalu tekan **Kirim** manual di dalam WhatsApp. |
| Backup otomatis tidak terunduh | Diblokir oleh pengaturan *automatic downloads* browser | Izinkan unduhan otomatis untuk situs tersebut di browser, atau gunakan tombol **Unduh cadangan JSON** manual. |
| Tombol Bluetooth / Kabel tidak muncul atau error | Aplikasi dibuka lewat `file://` atau bukan Chrome/Edge | Jalankan melalui `http://localhost` atau `https://` menggunakan **Chrome** atau **Edge**. |
| Printer Bluetooth tidak terdeteksi di Web Bluetooth | Printer menggunakan Bluetooth Classic (SPP, non-BLE) | *Pair* printer di Windows Settings terlebih dahulu, lalu hubungkan lewat **Kabel / Port COM (Web Serial)** menggunakan port COM *Outgoing*. |
| Printer tidak merespons (timeout) saat cetak Serial/COM | Port COM salah (Incoming) atau printer dalam keadaan mati | Pastikan printer menyala dan pilih port COM *Outgoing* yang sesuai. |
| Hasil cetak terpotong atau terlalu sempit | Pilihan lebar kertas tidak sesuai fisik printer | Ubah ukuran kertas di **Pengaturan → Struk & printer** antara **58 mm** dan **80 mm**. |
| Laci kasir tidak terbuka | Pin RJ11 tidak cocok atau printer tidak mendukung port DK | Coba ganti pilihan **Pin laci** dari **Pin 2** ke **Pin 5** (atau sebaliknya), lalu tekan **Tes buka laci**. |
| Perubahan fitur / warna tema belum muncul setelah update | Cache Service Worker lama masih tersimpan | Lakukan *Hard Refresh* (`Ctrl + Shift + R`) atau tutup lalu buka kembali tab browser. |