# Celestix Cookies

Toko online cookies kacang dalam toples: katalog dengan pilihan ukuran toples, keranjang, checkout lewat WhatsApp, dan pintu belakang untuk pemilik. Fiturnya sama dengan web Sabrina (Azure Shop), tampilannya mengikuti papan desain Celestix.

- **Toko (pembeli):** `https://azurebiz.github.io/celestix/`
- **Pintu belakang (admin & staff):** `https://azurebiz.github.io/celestix/admin.html`
- **Data:** Google Sheet di akun Google pemilik toko. Setiap pesanan langsung tercatat, bisa diekspor ke Excel (.xlsx) di Google Drive.

Pembeli, admin kedua, dan staff **tidak perlu** akun GitHub atau akun Google. Mereka cukup membuka link di atas.

> Celestix memakai Google Sheet, Apps Script, dan link `/exec` **sendiri**, terpisah dari Sabrina. Jangan tempel link `/exec` Sabrina ke `config.js` di sini.

## Isi repository

| File | Fungsi |
|---|---|
| `index.html` | Halaman toko: katalog, detail & pilihan ukuran, keranjang, checkout, kirim pesanan ke WhatsApp |
| `admin.html` | Pintu belakang: dashboard (pendapatan, pesanan baru, belum lunas, laba, tren), pesanan, produk, pengaturan, akun |
| `config.js` | **Satu-satunya yang perlu diisi:** link mesin toko (Apps Script `/exec`) |
| `apps-script/Kode.gs` | Kode mesin toko. Ditempel ke Google Apps Script, **bukan** dijalankan di GitHub |
| `sw.js`, `manifest.webmanifest` | Menyimpan kerangka halaman di HP pembeli (cepat dibuka, tetap terbuka saat sinyal putus) dan ikon saat toko dipasang di layar utama HP |
| `fonts/` | Huruf Nunito (lisensi OFL, lihat `fonts/OFL-Nunito.txt`), disimpan di sini agar tidak bergantung server lain |
| `gambar/` | Logo Celestix dan ikon |

## Pemasangan

### A. Mesin toko di Google (sekali saja)

Kerjakan di laptop, sebaiknya di **jendela privat** (Ctrl+Shift+N) dengan **hanya** akun Google untuk toko Celestix. Kalau browser login beberapa akun Google sekaligus, editor Apps Script bisa error.

1. Buka drive.google.com dengan akun Google untuk toko, lalu buat **Google Spreadsheet** baru bernama `Celestix Cookies`.
2. Di spreadsheet itu, buka **Extensions → Apps Script** (Ekstensi → Apps Script). Ganti nama proyek menjadi `Celestix Cookies`.
3. Hapus semua isi `Code.gs`, lalu tempel **seluruh** isi `apps-script/Kode.gs`. Simpan dengan Ctrl+S.
4. Di bilah atas, pilih fungsi **setup**, lalu klik **Run**.
   - Klik **Review permissions** dan pilih akun Google toko.
   - Muncul "Google hasn't verified this app". Klik **Advanced → Go to … (unsafe) → Allow**. Peringatan ini wajar karena skripnya buatanmu sendiri.
5. Buka **Execution log** dan catat **Username: admin** beserta **Password**-nya.
6. Klik **Deploy → New deployment**, klik ikon ⚙️, lalu pilih **Web app**.
   - **Execute as:** Me
   - **Who has access:** Anyone
   - Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

### B. Sambungkan GitHub ke mesin toko

1. Di repository ini, buka `config.js` dan klik ikon pensil (**Edit**).
2. Ganti `TEMPEL_LINK_EXEC_DI_SINI` dengan Web app URL dari langkah A6. Tanda kutipnya jangan dihapus.
3. Klik **Commit changes**.
4. Kalau GitHub Pages belum aktif, buka **Settings → Pages**, isi **Source: Deploy from a branch**, **Branch: main**, folder **/ (root)**, lalu klik **Save**.
5. Tunggu hingga 10 menit, lalu buka link pintu belakang dan masuk dengan akun admin dari langkah A5.

### C. Isi toko dari pintu belakang

1. **Akun → Ganti password saya.**
2. **Pengaturan → Toko:** isi nomor WhatsApp penjual, Instagram, Facebook, bar pengumuman, dan cara terima pesanan. Logo Celestix sudah terpasang.
3. **Pengaturan → Pembayaran:** unggah gambar QRIS, isi rekening transfer, centang cara bayar yang dipakai, lalu **Simpan pengaturan**.
4. **Pengaturan → Testimoni:** salin ulasan asli pembeli, isi bintang sesuai yang diberikan pembeli, dan pilih produk yang diulas.
5. **Produk:** ubah atau hapus 3 produk contoh, lalu tambahkan produkmu. Tiap ukuran toples (250 gr, 500 gr, 1 kg) punya harga jual, **biaya produksi**, dan stok sendiri.
6. **Akun → Tambah akun:** maksimal 2 admin dan staff sebanyak yang perlu.
7. Bagikan link toko ke pembeli.

## Fitur

| Fitur | Cara kerja |
|---|---|
| **Harga per ukuran toples** | Pembeli memilih 250 gr, 500 gr, atau 1 kg; harga dan stok mengikuti ukuran itu. Kartu menu menampilkan "Mulai Rp…" dan pil stok (Tersedia, Sisa N, Habis). |
| **Terlaris bulan ini** | Otomatis. Maksimal 4 produk dengan jumlah terjual terbanyak dalam 30 hari terakhir (minimal 3 terjual, pesanan Batal tidak dihitung). |
| **Rating dari testimoni** | Rata-rata bintang dihitung dari testimoni yang diisi admin. Rating toko tampil di bagian atas, rating produk tampil di halaman produk bila ada testimoni untuk produk itu. Tanpa testimoni berbintang, rating tidak tampil sama sekali. |
| **Favoritku** | Pembeli mengetuk ikon hati. Tersimpan di HP pembeli (tanpa akun), lalu muncul pilihan "Favoritku" di baris kategori. |
| **Label produk** | Maksimal 2 per produk: Andalan, Baru, Promo, Fresh Baked, Less Sugar, Pre-order. |
| **Bar pengumuman** | Satu kalimat di paling atas toko, misalnya promo ongkir. |
| **Pesan custom** | Tombol yang membuka WhatsApp penjual dengan pesan awal "saya mau pesan custom". |
| **Tampilan terang/gelap** | Otomatis mengikuti pengaturan HP atau laptop. Pembeli bisa memilih di bagian bawah toko; admin di menu Akun atau ikon bulan/matahari. |
| **Tandai lunas** | Ketuk **Tandai lunas**, lalu **Ya, sudah lunas**. Dua langkah supaya tidak tertandai karena salah pencet. |
| **Sakelar Tampil** | Di daftar produk, langsung menampilkan atau menyembunyikan produk di toko tanpa membuka editor. |

## Warna & keterbacaan

Palet dari papan desain: Deep Navy `#1F3A5F`, Pastel Blue `#A7C7E7`, Light Sky `#DCEBF7`, Cream White `#FFF8EC`, Golden Brown `#C68B59`.

Tombol cokelat keemasan `#C68B59` dengan tulisan putih hanya punya kontras 2,9:1, di bawah batas minimal WCAG 4,5:1 untuk teks biasa. Karena itu:

| Kondisi | Tombol utama | Kontras |
|---|---|---|
| Mode terang | `#986234` (cokelat yang sama, lebih tua) + teks putih | 5,1:1 |
| Mode gelap | `#C68B59` asli + teks navy `#0F1A2B` | 6,0:1 |

Semua pasangan teks lain sudah dicek minimal 4,5:1. Warna grafik di dashboard dicek dengan validator palet untuk buta warna, di latar terang dan gelap.

## Cepat dibuka & hemat kuota

Sama seperti web Sabrina: menu terakhir disimpan di HP pembeli dan langsung tampil, foto mengikuti kekuatan sinyal (Otomatis, Hemat data, Tajam), huruf web tidak diunduh saat sinyal 2G atau mode hemat data, dan gambar dikompres di perangkat admin sebelum diunggah.

| Jenis | Hasil setelah dikompres | Batas di server |
|---|---|---|
| Foto produk | maks. 1080 px, di bawah 250 KB | 300 KB |
| Logo | maks. 512 px, di bawah 120 KB | 150 KB |
| Gambar QRIS | maks. 1200 px, di bawah 600 KB (PNG, tidak buram) | 800 KB |

Penyimpanan di HP (keranjang, favorit, tema, cache) memakai awalan `clx-` / `celestix-`, jadi tidak bercampur dengan toko lain yang juga ada di `azurebiz.github.io`.

## Hak akses

| | Admin (maks. 2, setara) | Staff |
|---|---|---|
| Dashboard: pendapatan, biaya produksi, laba, margin | ✓ | – |
| Pesanan: lihat & ubah status | ✓ | ✓ |
| Tandai **Lunas / Belum bayar** | ✓ | hanya melihat |
| Produk: ubah stok, tampilkan/sembunyikan | ✓ | ✓ |
| Produk: harga, biaya produksi, foto, tambah, hapus | ✓ | – |
| Pengaturan, pembayaran, testimoni, ekspor Excel | ✓ | – |
| Kelola akun staff | ✓ | – |

- Staff yang lupa password klik **Lupa password?** di layar masuk; permintaannya muncul di **Akun** milik admin.
- Pemilik Google Sheet tetap memegang kunci terakhir lewat menu **Toko Online → Reset password akun / Hapus akun**.
- Password disimpan ter-hash di Script Properties Apps Script, tidak di Google Sheet dan tidak di GitHub.

## Pembayaran

QRIS statis dan transfer bank **tidak** memberi tahu web saat uang masuk. Status **Lunas** ditandai manual oleh admin setelah mengecek uang masuk di aplikasi bank atau merchant.

## Memperbarui

- Produk, harga, QRIS, pengaturan, dan akun diubah di pintu belakang. Repository dan Apps Script tidak perlu disentuh.
- Kalau `Kode.gs` diperbarui: tempel ulang di Apps Script, lalu **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. Link `/exec` tetap sama.
- Kalau `index.html` atau `admin.html` diperbarui: cukup commit di repository ini.
- Kalau mengganti file di `fonts/` atau `gambar/` dengan nama yang sama, ubah juga `VERSI` di `sw.js`.

## Masalah umum

| Masalah | Solusi |
|---|---|
| "Link Apps Script di config.js belum diisi dengan benar" | Isi `config.js` dengan URL yang berakhiran `/exec` (langkah B). |
| "Tidak bisa terhubung ke server toko" | Pastikan deployment **Who has access: Anyone** dan URL di `config.js` sesuai dengan deployment yang aktif. |
| Pita merah "Mesin toko di Apps Script masih versi lama" | Yang ditempel ke Apps Script bukan `Kode.gs` Celestix (versi mesin 5). Tempel ulang, lalu deploy versi baru. |
| Editor Apps Script "tidak dapat membuka file" | Pakai jendela privat dengan hanya satu akun Google. |
| Halaman masih tampilan lama | GitHub Pages butuh sampai 10 menit. Muat ulang dengan Ctrl+F5. |
| Foto atau QRIS tidak muncul | Foto disimpan di Google Drive dan dibagikan "siapa saja yang memiliki link". Akun Google sekolah atau kantor bisa melarang berbagi publik, jadi pakai akun Gmail biasa. |
