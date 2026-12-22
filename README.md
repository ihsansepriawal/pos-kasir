# POS Kasir Pet Shop (PWA)

Aplikasi kasir berbasis web (*Progressive Web App*) untuk operasional **Pet Shop & Grooming**. Berjalan ringan langsung di browser desktop maupun mobile, mendukung mode offline, penyimpanan lokal, serta cetak struk langsung ke **printer thermal Bluetooth, Serial/COM, USB, PDF, dan WhatsApp**.

![Offline First](https://img.shields.io/badge/Mode-Offline%20Ready-1f6549)
![Storage](https://img.shields.io/badge/Storage-localStorage%20%2B%20IndexedDB-334155)
![Printer](https://img.shields.io/badge/Printer-ESC%2FPOS%20%7C%20PDF%20%7C%20WA-0ea5e9)
![Language](https://img.shields.io/badge/Bahasa-ID%20%7C%20EN-64748b)

---

## Ringkasan Fitur

| Kategori | Fitur Utama |
| :--- | :--- |
| **Transaksi** | Scan barcode SKU (`Enter`/scanner), produk gramasi (`kg`/`gram`), diskon, pajak/biaya layanan, *Open Bill*, *Hold*, dan 4 metode bayar (`Tunai`, `QRIS`, `Transfer`, `Hutang`). |
| **Struk & Hardware** | Web Bluetooth, Web Serial/COM, WebUSB, cetak/simpan PDF, kirim struk ke WhatsApp (`wa.me`), auto-cut, dan buka laci kasir RJ11 (`Pin 2` / `Pin 5`). |
| **Produk & Stok** | Kode `SKU-xxxx`, produk fisik/gramasi/jasa, foto produk, kategori dinamis, impor/ekspor CSV, *Stock Opname*, mutasi stok (`TRX-xxxxxx`), dan pemantauan kedaluwarsa (`≤ 30 hari`). |
| **Operasional** | Data pelanggan & hewan peliharaan, jadwal **Booking Layanan** (1 klik ke keranjang kasir), dan riwayat shift buka/tutup kasir. |
| **Keuangan & Laporan** | *Open Bill*, piutang/cicilan pelanggan, pengeluaran operasional, ringkasan dashboard dengan filter tanggal, serta laporan laba bersih & produk terlaris. |
| **Akses & Pengaturan** | Multi-pengguna dengan hak akses Kasir, tema warna dinamis, *Dark Mode*, multi-bahasa (`ID`/`EN`), backup manual & otomatis (`.json`), FAQ offline, dan Asisten AI. |

---

## Struktur Proyek

```text
pos-kasir/
├── index.html            # Struktur UI utama
├── style.css             # Styling, tema dinamis & Dark Mode
├── app.js                # Logika aplikasi, printer, backup, FAQ & AI
├── sw.js                 # Service Worker cache & mode offline
├── manifest.webmanifest  # Konfigurasi instalasi PWA
├── pet-shop-logo-192.png # Ikon aplikasi (192×192)
├── pet-shop-logo-512.png # Ikon aplikasi (512×512)
└── README.md             # Dokumentasi
```

---

## Menjalankan & Instalasi

> Wajib dijalankan lewat **`http://localhost`** atau **`https://`** (bukan `file:///`) agar Service Worker, Web Bluetooth, Web Serial, dan WebUSB berfungsi.

```bash
# Opsi 1: Python
python -m http.server 8080

# Opsi 2: Node.js
npx serve .
```
*(Alternatif: klik kanan `index.html` di VS Code → **Open with Live Server**)*

**Instalasi sebagai PWA (Chrome / Edge):**
* **Desktop:** Klik ikon **Install / Pasang aplikasi** di bilah alamat browser.
* **Android:** Menu `⋮` → **Tambahkan ke layar utama / Install app**.

---

## Setup Awal & Login

1. Buka aplikasi untuk pertama kali — layar **Setup Awal** akan muncul.
2. Isi **Nama Aplikasi / Toko**, pilih **tema warna** & **bahasa** (`Indonesia` / `English`), lalu buat akun **Admin** (minimal password 6 karakter).
3. Masuk menggunakan username & password yang dibuat.
4. Tambahkan akun **Kasir** atau **Admin** lain melalui menu **Pengguna / Tim & Akses**.

---

## Panduan Menu

<details>
<summary><b>1. Kasir & Booking Layanan</b></summary>

* **Scan Barcode:** Arahkan scanner USB/Bluetooth langsung di layar Kasir atau ketik SKU lalu tekan `Enter`.
* **Gramasi (`kg`):** Klik produk bertipe berat atau tombol `⚖`, pilih preset (`100g`, `250g`, `500g`, `1kg`) atau ketik berat dalam gram. Estimasi harga & sisa stok otomatis dihitung.
* **Open Bill & Tunda:** Simpan pesanan sementara untuk dilanjutkan kembali dari Kasir atau menu **Keuangan**.
* **Struk & WhatsApp:** Transaksi selesai mendapat nomor `TRX-xxxxxx` dengan opsi **Cetak Struk**, **Cetak / PDF**, dan **Kirim WA** (tombol *Kirim* tetap ditekan manual di WhatsApp).
* **Booking Layanan:** Kelola jadwal (`Terjadwal`, `Sedang jalan`, `Selesai`, `Dibatalkan`) dan klik **Kasir** pada baris jadwal untuk langsung memuat layanan, pelanggan, dan nama hewan ke keranjang.
</details>

<details>
<summary><b>2. Ringkasan, Produk & Manajemen Stok</b></summary>

* **Ringkasan:** Statistik penjualan, transaksi selesai, laba bersih, stok menipis, segera kedaluwarsa, riwayat shift, serta grafik tren dengan filter periode (`Hari ini`, `7 hari terakhir`, `Bulan ini`, atau rentang tanggal).
* **Produk & Jasa:** Mendukung tipe **Fisik**, **Gramasi**, dan **Jasa** (tanpa pengurangan stok), foto produk, kategori dinamis, serta **Impor/Ekspor CSV** (kolom wajib: `Nama Produk`, `Kategori`, `Harga Jual`; SKU opsional).
* **Manajemen Stok:** Catat barang masuk/penyesuaian, lakukan **Stock Opname**, pantau mutasi otomatis (penjualan `TRX-xxxxxx` & pembatalan), serta peringatan produk kedaluwarsa (`≤ 30 hari`).
</details>

<details>
<summary><b>3. Pelanggan, Riwayat Transaksi, Keuangan & Laporan</b></summary>

* **Pelanggan & Hewan:** Simpan kontak pemilik beserta profil hewan peliharaan (nama, jenis, ras, umur) dan catatan khusus.
* **Riwayat Transaksi:** Cari ID/pelanggan/kasir, filter tanggal/metode/status, cetak ulang struk, kirim WA, ekspor CSV, dan **Batalkan Transaksi (Void)** — stok otomatis dikembalikan dan piutang ikut dibersihkan.
* **Keuangan:** Kelola *Open Bill*, cicilan/pelunasan **Hutang** (otomatis berubah *Selesai* saat sisa `Rp0`), dan pengeluaran operasional.
* **Laporan Laba:** Penjualan bersih, HPP, laba kotor, pengeluaran, margin, alur pendapatan, komposisi pembayaran, dan kontribusi produk terlaris.
</details>

<details>
<summary><b>4. Pengguna, Pengaturan, Bantuan & Panduan</b></summary>

* **Pengguna:** Tambah, edit, nonaktifkan, atau hapus akun lain (akun yang sedang login tidak dapat dihapus sendiri) dan atur hak akses fitur untuk peran **Kasir**.
* **Pengaturan:** Profil toko, metode pembayaran, kategori & satuan, struk & printer, backup data, tampilan (logo, nama brand, tema, Dark Mode), serta konfigurasi **Asisten AI**.
* **Bantuan (`?`) & Panduan:** FAQ offline dengan pencarian kata kunci di pojok kanan bawah (plus tab **Tanya AI**) dan halaman **Panduan Penggunaan** lengkap di menu sidebar.
</details>

---

## Printer Thermal & Laci Kasir

Masuk ke **Pengaturan → Struk & printer** (gunakan Chrome/Edge di `https://` atau `http://localhost`):

| Metode | Keterangan |
| :--- | :--- |
| **Bluetooth (Web Bluetooth)** | Untuk printer thermal **BLE** (Xprinter, Zjiang, EppOS, Rongta, Panda, dll.). |
| **Kabel / Port COM (Web Serial)** | Untuk **USB-to-Serial** atau **Bluetooth Classic (SPP)** yang sudah di-*pair* di OS. Pilih *baud rate* (`9600` / `115200 bps`) dan port COM **Outgoing**. |
| **Kabel USB (WebUSB)** | Koneksi USB langsung (umumnya Android/Linux, atau Windows dengan driver WinUSB). |
| **PDF / Sistem** | Selalu tersedia melalui tombol **Cetak / PDF** untuk driver printer OS atau simpan PDF. |

* **Kertas:** Pilih **58 mm** (`32 karakter/baris`) atau **80 mm** (`48 karakter/baris`).
* **Otomatisasi:** Mendukung cetak otomatis setelah bayar & *auto-cut* ESC/POS.
* **Laci Kasir (RJ11/DK):** Aktifkan **Buka laci otomatis** khusus transaksi **Tunai** dari Kasir (cetak ulang tidak membuka laci). Pilih **Pin 2** atau **Pin 5**, lalu uji lewat **Tes buka laci**.

---

## Backup & Keamanan Data

Seluruh data tersimpan lokal di browser (`localStorage` & `IndexedDB`). Menghapus data situs (*Clear site data*) akan menghapus data jika tidak memiliki cadangan.

* **Backup Manual:** **Pengaturan → Backup data → Unduh cadangan JSON**.
* **Backup Otomatis:** Aktifkan jadwal **Harian / Mingguan / Bulanan**. File `pos-backup-YYYY-MM-DD.json` akan diunduh otomatis saat Admin membuka aplikasi sesuai jadwal *(izinkan Automatic Downloads di browser jika terblokir)*.
* **Restore & Reset:** Tersedia di tab **Backup data** untuk memulihkan file `.json` atau mengatur ulang aplikasi.

---

## Troubleshooting

<details>
<summary><b>Klik untuk melihat solusi kendala umum</b></summary>

| Masalah | Penyebab | Solusi |
| :--- | :--- | :--- |
| Error `CORS` / `ServiceWorker` | Dibuka via `file:///` | Jalankan via `http://localhost` atau `https://`. |
| **Kirim WA** tidak terbuka | *Pop-up blocker* / nomor salah | Izinkan pop-up & pastikan format nomor `08xx` / `628xx`. |
| Backup otomatis gagal | Unduhan otomatis diblokir | Izinkan *Automatic Downloads* di pengaturan situs browser. |
| Tombol Bluetooth/USB tidak muncul | Bukan `https`/`localhost` atau bukan Chrome/Edge | Gunakan Chrome/Edge pada server lokal atau hosting HTTPS. |
| Printer Bluetooth tidak terdeteksi | Menggunakan Bluetooth Classic (non-BLE) | *Pair* di OS lalu gunakan metode **Web Serial** (port COM *Outgoing*). |
| Cetak Serial/COM timeout | Salah port COM / printer mati | Pastikan printer aktif dan pilih port COM *Outgoing*. |
| Hasil cetak terpotong | Ukuran kertas tidak sesuai | Sesuaikan **58 mm** atau **80 mm** di Pengaturan → Struk & printer. |
| Laci kasir tidak terbuka | Pin RJ11 tidak cocok | Ganti opsi **Pin 2 ↔ Pin 5**, lalu tekan **Tes buka laci**. |
| Update tampilan belum muncul | Cache Service Worker lama | Lakukan *Hard Refresh* (`Ctrl + Shift + R`). |

</details>