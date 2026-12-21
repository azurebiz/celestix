/**
 * =====================================================================
 *  CELESTIX COOKIES — mesin toko online (Google Apps Script)
 * ---------------------------------------------------------------------
 *  File ini satu-satunya kode di Apps Script. Halaman toko dan pintu
 *  belakang ada di GitHub Pages (index.html & admin.html) dan memanggil
 *  skrip ini lewat doPost (JSON). Semua data tersimpan di Google Sheet
 *  tempat skrip ini dipasang.
 *
 *  Pemasangan pertama:
 *   1. Pilih fungsi `setup` di bilah atas, klik Run, beri izin.
 *   2. Catat username & password admin di Execution log.
 *   3. Deploy > New deployment > Web app
 *      (Execute as: Me, Who has access: Anyone), salin URL /exec.
 *   4. Tempel URL /exec itu ke config.js di repository GitHub.
 * =====================================================================
 */

const TZ = 'Asia/Jakarta';
const SHEET = {
  PRODUK: 'Produk',
  PESANAN: 'Pesanan',
  DETAIL: 'Detail Pesanan',
  SETELAN: 'Pengaturan',
  LAPORAN: 'Laporan'
};
const KOLOM = {
  PRODUK: ['ID', 'Nama', 'Kategori', 'Harga Jual', 'Biaya Produksi', 'Stok', 'Varian', 'Gambar',
    'Deskripsi', 'Aktif', 'Rincian Biaya', 'Urutan', 'Diperbarui', 'Label', 'Pratinjau', 'Detail Varian'],
  PESANAN: ['ID Pesanan', 'Waktu', 'Nama Pembeli', 'No. WhatsApp', 'Cara Terima', 'Alamat', 'Catatan',
    'Jumlah Item', 'Total Penjualan', 'Total Biaya Produksi', 'Laba Kotor', 'Status', 'Diperbarui',
    'Metode Bayar', 'Status Bayar', 'Waktu Bayar', 'Diperbarui Oleh'],
  DETAIL: ['ID Pesanan', 'Waktu', 'ID Produk', 'Nama Produk', 'Varian', 'Jumlah', 'Harga Satuan',
    'Biaya Satuan', 'Subtotal Penjualan', 'Subtotal Biaya', 'Laba', 'Status'],
  SETELAN: ['Kunci', 'Nilai', 'Keterangan']
};
const SETELAN_AWAL = [
  ['nama_usaha', 'Celestix Cookies', 'Nama toko yang tampil di halaman pembeli'],
  ['tagline', 'Cookies kacang dalam toples kaca', 'Kalimat di atas nama toko'],
  ['deskripsi', '', 'Keterangan tambahan (opsional)'],
  ['no_whatsapp', '', 'Nomor WhatsApp penjual, contoh 081234567890'],
  ['alamat', '', 'Alamat atau area layanan (opsional)'],
  ['jam_buka', '', 'Contoh: Senin–Sabtu, 08.00–17.00 (opsional)'],
  ['logo_url', '', 'Link gambar logo (kosong = logo bawaan di GitHub)'],
  ['pengumuman', '', 'Teks bar pengumuman di paling atas toko (kosong = tidak tampil)'],
  ['instagram', '', 'Username Instagram tanpa @ (opsional)'],
  ['facebook', '', 'Nama Facebook, boleh ditambah link profil (opsional)'],
  ['testimoni', '[]', 'Diisi dari pintu belakang > Pengaturan > Testimoni'],
  ['catatan_checkout', 'Ongkos kirim dan cara bayar dikonfirmasi lewat WhatsApp.', 'Catatan di nota pesanan'],
  ['opsi_diantar', 'YA', 'Pembeli bisa pilih "Diantar" (YA/TIDAK)'],
  ['opsi_ambil', 'YA', 'Pembeli bisa pilih "Ambil sendiri" (YA/TIDAK)'],
  ['toko_buka', 'YA', 'Toko menerima pesanan (YA/TIDAK)'],
  ['pesan_tutup', 'Toko sedang tutup. Silakan kembali lagi nanti.', 'Pesan saat toko tutup'],
  ['bayar_qris', 'TIDAK', 'Pembeli bisa bayar dengan QRIS (YA/TIDAK)'],
  ['qris_url', '', 'Link gambar QRIS (unggah dari pintu belakang > Pengaturan)'],
  ['bayar_transfer', 'TIDAK', 'Pembeli bisa transfer bank (YA/TIDAK)'],
  ['rekening', '', 'Rekening tujuan, contoh: BCA 1234567890 a.n. Nama'],
  ['bayar_cod', 'YA', 'Pembeli bisa bayar di tempat (YA/TIDAK)'],
  ['bayar_wa', 'YA', 'Pembeli bisa sepakati cara bayar lewat WhatsApp (YA/TIDAK)'],
  ['url_publik', 'https://azurebiz.github.io/celestix/', 'Link toko di GitHub Pages']
];
const KUNCI_SETELAN = SETELAN_AWAL.map(function (r) { return r[0]; });
const STATUS_PESANAN = ['Baru', 'Diproses', 'Dikirim', 'Selesai', 'Batal'];
const STATUS_BAYAR = ['Belum bayar', 'Lunas'];
const METODE_BAYAR = { qris: 'QRIS', transfer: 'Transfer bank', cod: 'Bayar di tempat', wa: 'Konfirmasi via WhatsApp' };
const MAKS_ADMIN = 2;
const VERSI_SKEMA = '5';
/** Kontak yang tercetak di logo; diisi otomatis bila masih kosong saat pembaruan ke skema 3. */
const KONTAK_BAWAAN = ['no_whatsapp', 'instagram', 'facebook'];
/** Label yang bisa dipilih admin untuk tiap produk (maks. 2 per produk). */
const LABEL_PRODUK = ['Andalan', 'Baru', 'Promo', 'Fresh Baked', 'Less Sugar', 'Pre-order'];
/** Testimoni: maksimal per toko. Tiap testimoni boleh diberi bintang 1–5 dan dikaitkan ke satu produk. */
const MAKS_TESTIMONI = 30;
/** Batas ukuran file hasil kompres yang diterima server, per jenis gambar. */
const BATAS_UNGGAH = { produk: 300 * 1024, logo: 150 * 1024, qris: 800 * 1024 };
/** Terlaris: produk terjual paling banyak dalam N hari terakhir. */
const TERLARIS_HARI = 30, TERLARIS_MAKS = 4, TERLARIS_MIN = 3;
const KUNCI_CACHE_TOKO = 'toko_publik';
const POLA_FB = /^https:\/\/(www\.|m\.|web\.)?(facebook|fb)\.com\/[^\s<>"']+$/i;
const SESI_DETIK = 6 * 60 * 60;
const FORMAT_RP = '"Rp"#,##0';

/* =====================================================================
 *  PINTU WEB
 * ===================================================================== */

/** Link /exec dibuka langsung di browser: arahkan ke halaman toko di GitHub Pages. */
function doGet() {
  const props = PropertiesService.getScriptProperties();
  const gaya = 'font-family:system-ui,sans-serif;padding:32px;max-width:560px;line-height:1.5';
  if (!props.getProperty('SS_ID')) {
    return HtmlService.createHtmlOutput('<div style="' + gaya + '"><h2>Toko belum disiapkan</h2>' +
      '<p>Pemilik toko: buka editor Apps Script, pilih fungsi <b>setup</b>, lalu klik <b>Run</b>.</p></div>');
  }
  const set = bacaSetelan_();
  const url = String(set.url_publik || '');
  const aman = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  return HtmlService.createHtmlOutput('<div style="' + gaya + '"><h2>' + aman(set.nama_usaha) + '</h2>' +
    (url ? '<p>Toko ada di <a href="' + aman(url) + '" target="_top">' + aman(url) + '</a></p>'
         : '<p>Mesin toko aktif. Isi link GitHub Pages di pintu belakang &gt; Pengaturan &gt; Link.</p>') +
    '<p style="color:#777;font-size:13px">Versi mesin: ' + VERSI_SKEMA + '</p></div>')
    .setTitle(set.nama_usaha);
}

/**
 * Pintu API untuk halaman yang dihosting di luar Google (mis. GitHub Pages).
 * Halaman mengirim POST berisi teks JSON {fn, args}; jawaban berupa JSON {ok, data | error}.
 * Hanya fungsi di daftar ini yang bisa dipanggil; fitur admin tetap wajib token.
 */
function doPost(e) {
  const API = {
    apiToko: apiToko, apiBuatPesanan: apiBuatPesanan, apiLogin: apiLogin, apiLogout: apiLogout,
    apiAdminAwal: apiAdminAwal, apiStatistik: apiStatistik, apiPesanan: apiPesanan, apiUbahStatus: apiUbahStatus,
    apiUbahBayar: apiUbahBayar, apiUbahStokAktif: apiUbahStokAktif, apiSimpanProduk: apiSimpanProduk,
    apiHapusProduk: apiHapusProduk, apiUnggahFoto: apiUnggahFoto, apiSimpanSetelan: apiSimpanSetelan,
    apiGantiPassword: apiGantiPassword, apiAkunDaftar: apiAkunDaftar, apiAkunTambah: apiAkunTambah,
    apiAkunUbah: apiAkunUbah, apiAkunHapus: apiAkunHapus, apiEksporExcel: apiEksporExcel,
    apiEksporOtomatis: apiEksporOtomatis, apiMintaReset: apiMintaReset, apiAkunHapusPermintaan: apiAkunHapusPermintaan
  };
  let hasil;
  try {
    if (!PropertiesService.getScriptProperties().getProperty('SS_ID')) throw new Error('Toko belum disiapkan. Pemilik: jalankan setup di Apps Script.');
    const isi = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(isi.fn || '');
    if (!Object.prototype.hasOwnProperty.call(API, fn)) throw new Error('Perintah tidak dikenal.');
    const args = Array.isArray(isi.args) ? isi.args.slice(0, 5) : [];
    hasil = { ok: true, data: API[fn].apply(null, args) };
  } catch (err) {
    hasil = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(hasil)).setMimeType(ContentService.MimeType.JSON);
}

/* =====================================================================
 *  SETUP & MENU DI GOOGLE SHEET
 * ===================================================================== */

function setup() {
  if (!Session.getActiveUser().getEmail()) {
    throw new Error('setup hanya bisa dijalankan pemilik dari editor Apps Script.');
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Skrip ini harus dibuat dari Google Sheet: Ekstensi > Apps Script.');
  }
  const props = PropertiesService.getScriptProperties();
  props.setProperty('SS_ID', ss.getId());
  ss.setSpreadsheetTimeZone(TZ);

  const shProduk = siapkanSheet_(ss, SHEET.PRODUK, KOLOM.PRODUK);
  const shPesanan = siapkanSheet_(ss, SHEET.PESANAN, KOLOM.PESANAN);
  const shDetail = siapkanSheet_(ss, SHEET.DETAIL, KOLOM.DETAIL);
  const shSetelan = siapkanSheet_(ss, SHEET.SETELAN, KOLOM.SETELAN);

  // Format kolom
  formatKolom_(shProduk, KOLOM.PRODUK, ['ID', 'Varian', 'Rincian Biaya', 'Label', 'Pratinjau', 'Detail Varian'], '@');
  formatKolom_(shProduk, KOLOM.PRODUK, ['Harga Jual', 'Biaya Produksi'], FORMAT_RP);
  formatKolom_(shPesanan, KOLOM.PESANAN, ['ID Pesanan', 'No. WhatsApp'], '@');
  formatKolom_(shPesanan, KOLOM.PESANAN, ['Total Penjualan', 'Total Biaya Produksi', 'Laba Kotor'], FORMAT_RP);
  formatKolom_(shPesanan, KOLOM.PESANAN, ['Waktu', 'Diperbarui'], 'dd/mm/yyyy hh:mm');
  formatKolom_(shDetail, KOLOM.DETAIL, ['ID Pesanan', 'ID Produk'], '@');
  formatKolom_(shDetail, KOLOM.DETAIL, ['Harga Satuan', 'Biaya Satuan', 'Subtotal Penjualan', 'Subtotal Biaya', 'Laba'], FORMAT_RP);
  formatKolom_(shDetail, KOLOM.DETAIL, ['Waktu'], 'dd/mm/yyyy hh:mm');
  formatKolom_(shProduk, KOLOM.PRODUK, ['Diperbarui'], 'dd/mm/yyyy hh:mm');
  formatKolom_(shSetelan, KOLOM.SETELAN, ['Nilai'], '@');

  const kolAktif = KOLOM.PRODUK.indexOf('Aktif') + 1;
  shProduk.getRange(2, kolAktif, shProduk.getMaxRows() - 1, 1).insertCheckboxes();
  const kolStatus = KOLOM.PESANAN.indexOf('Status') + 1;
  shPesanan.getRange(2, kolStatus, shPesanan.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUS_PESANAN, true).setAllowInvalid(false).build());

  tambahKunciSetelan_(shSetelan);
  shSetelan.setColumnWidth(1, 160).setColumnWidth(2, 320).setColumnWidth(3, 320);

  // Produk contoh bila masih kosong (harga per ukuran toples; angka hanya contoh)
  if (shProduk.getLastRow() < 2) {
    const kini = new Date();
    const contoh = [
      ['Almond Butter Cookies', 'Cookies Kacang', [['250 gr', 45000, 26000, 12], ['500 gr', 85000, 49000, 8], ['1 kg', 160000, 93000, 4]]],
      ['Cashew Crunch Cookies', 'Cookies Kacang', [['250 gr', 48000, 28000, 10], ['500 gr', 90000, 52000, 6], ['1 kg', 170000, 99000, 3]]],
      ['Hazelnut Choco Cookies', 'Cookies Cokelat', [['250 gr', 50000, 29000, 10], ['500 gr', 95000, 55000, 6], ['1 kg', 180000, 105000, 2]]]
    ];
    contoh.forEach(function (c, i) {
      const dv = c[2].map(function (u) { return { nama: u[0], harga: u[1], biaya: u[2], stok: u[3] }; });
      const r = ringkasDetailVarian_(dv);
      const o = {
        'ID': buatIdProduk_(), 'Nama': c[0], 'Kategori': c[1], 'Harga Jual': r.harga, 'Biaya Produksi': r.biaya,
        'Stok': r.stok === null ? '' : r.stok, 'Varian': dv.map(function (v) { return v.nama; }).join(', '), 'Gambar': '',
        'Deskripsi': 'Contoh produk. Ubah atau hapus di pintu belakang.', 'Aktif': true,
        'Rincian Biaya': '', 'Urutan': i + 1, 'Diperbarui': kini, 'Detail Varian': JSON.stringify(dv)
      };
      shProduk.appendRow(KOLOM.PRODUK.map(function (k) { return o[k]; }));
    });
  }

  // Hapus lembar bawaan yang kosong
  ss.getSheets().forEach(function (sh) {
    const n = sh.getName();
    if (/^(Sheet1|Lembar1|Lembar 1)$/i.test(n) && sh.getLastRow() === 0 && ss.getSheets().length > 1) {
      ss.deleteSheet(sh);
    }
  });

  folderFoto_();
  folderEkspor_();

  pastikanSkema_(true);
  let pesan = 'Setup selesai. Data toko ada di Google Sheet "' + ss.getName() + '".';
  if (!akunSemua_().length) {
    const pw = buatPassword_();
    buatAkun_({ nama: 'Admin', username: 'admin', peran: 'admin', password: pw });
    pesan += '\n\nAKUN ADMIN AWAL\nUsername: admin\nPassword: ' + pw +
      '\nCatat, lalu ganti di pintu belakang > Akun.';
  } else {
    pesan += '\n\nAkun yang ada: ' + akunSemua_().map(function (a) { return a.username + ' (' + a.peran + ')'; }).join(', ') +
      '. Password tidak diubah.';
  }
  pesan += '\n\nLangkah berikutnya: Deploy > New deployment > Web app ' +
    '(Execute as: Me, Who has access: Anyone), lalu tempel URL /exec ke config.js di GitHub.';
  Logger.log(pesan);
  try { SpreadsheetApp.getUi().alert('Toko Online', pesan, SpreadsheetApp.getUi().ButtonSet.OK); } catch (err) { /* dijalankan dari editor */ }
  return pesan;
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Toko Online')
    .addItem('Tampilkan link toko & pintu belakang', 'menuLink')
    .addItem('Ekspor ke Excel sekarang', 'menuEkspor')
    .addSeparator()
    .addItem('Reset password akun', 'menuResetPassword')
    .addItem('Hapus akun', 'menuHapusAkun')
    .addItem('Perbaiki struktur sheet (setup)', 'setup')
    .addToUi();
}

function menuLink() {
  const ui = SpreadsheetApp.getUi(); // hanya bisa dari Google Sheet
  const t = tautan_();
  ui.alert('Link toko',
    'Toko (bagikan ke pembeli):\n' + (t.toko || '-') +
    '\n\nPintu belakang (admin & staff):\n' + (t.admin || '-') +
    '\n\nLink mesin untuk config.js di GitHub:\n' + (t.api || 'Belum ada. Deploy > New deployment > Web app.'),
    ui.ButtonSet.OK);
}

function menuEkspor() {
  const ui = SpreadsheetApp.getUi();
  const hasil = eksporExcel_();
  ui.alert('Ekspor selesai', 'File "' + hasil.nama + '" tersimpan di folder Ekspor Excel.\n\n' + hasil.url, ui.ButtonSet.OK);
}

/** Menu Google Sheet: hanya pemilik Sheet yang bisa memakainya, jadi berlaku untuk semua akun termasuk admin. */
function menuResetPassword() {
  const ui = SpreadsheetApp.getUi(); // pengaman: gagal bila dipanggil dari web
  pastikanSkema_();
  const daftar = akunSemua_();
  const r = ui.prompt('Reset password akun', 'Ketik username akun yang password-nya dibuat baru.\nAkun yang ada: ' +
    daftar.map(function (a) { return a.username + ' (' + a.peran + ')'; }).join(', '), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const u = String(r.getResponseText() || '').trim().toLowerCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let pw;
  try {
    const l = akunSemua_();
    const a = l.filter(function (x) { return x.username === u; })[0];
    if (!a) { ui.alert('Username "' + u + '" tidak ditemukan.'); return; }
    pw = buatPassword_();
    aturPassword_(a, pw);
    a.aktif = true;
    simpanAkunSemua_(l);
    hapusPermintaan_(u);
  } finally {
    lock.releaseLock();
  }
  const cache = CacheService.getScriptCache();
  cache.remove('gagal_' + u); cache.remove('gagal_semua');
  ui.alert('Password baru untuk ' + u, pw + '\n\nSesi lama akun ini otomatis keluar.', ui.ButtonSet.OK);
}

function menuHapusAkun() {
  const ui = SpreadsheetApp.getUi();
  pastikanSkema_();
  const daftar = akunSemua_();
  const r = ui.prompt('Hapus akun', 'Ketik username akun yang ingin dihapus.\nAkun yang ada: ' +
    daftar.map(function (a) { return a.username + ' (' + a.peran + ')'; }).join(', '), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const u = String(r.getResponseText() || '').trim().toLowerCase();
  const a = daftar.filter(function (x) { return x.username === u; })[0];
  if (!a) { ui.alert('Username "' + u + '" tidak ditemukan.'); return; }
  if (a.peran === 'admin' && daftar.filter(function (x) { return x.peran === 'admin'; }).length <= 1) {
    ui.alert('Ini satu-satunya admin, jadi tidak bisa dihapus. Buat password baru saja lewat menu Reset password akun.');
    return;
  }
  if (ui.alert('Hapus akun ' + u + '?', 'Akun ini tidak bisa masuk lagi. Riwayat pesanan tetap tersimpan.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    simpanAkunSemua_(akunSemua_().filter(function (x) { return x.username !== u; }));
  } finally {
    lock.releaseLock();
  }
  ui.alert('Akun ' + u + ' dihapus.');
}

/* =====================================================================
 *  API TAMPILAN PEMBELI
 * ===================================================================== */

/**
 * Data toko untuk pembeli. Disimpan di cache server agar halaman cepat terbuka;
 * cache dihapus setiap kali produk, stok, pengaturan, atau pesanan berubah.
 */
function apiToko() {
  pastikanSkema_();
  const cache = CacheService.getScriptCache();
  const tersimpan = cache.get(KUNCI_CACHE_TOKO);
  if (tersimpan) {
    try { return JSON.parse(tersimpan); } catch (e) { /* buat ulang */ }
  }
  const data = dataToko_();
  data.dibuat = Date.now();
  const json = JSON.stringify(data);
  if (json.length < 90000) cache.put(KUNCI_CACHE_TOKO, json, 600); // maks. 10 menit
  return data;
}

/** Hapus cache halaman toko (dipanggil setelah ada perubahan data). */
function segarkanToko_() {
  try { CacheService.getScriptCache().remove(KUNCI_CACHE_TOKO); } catch (e) { /* abaikan */ }
}

/** Pemicu sederhana: pemilik mengubah Google Sheet langsung, toko ikut segar. */
function onEdit(e) {
  segarkanToko_();
}

function apiBuatPesanan(p) {
  p = p || {};
  if (p.situs) throw new Error('Pesanan tidak bisa diproses.'); // jebakan bot
  pastikanSkema_();
  const set = bacaSetelan_();
  if (!yaTidak_(set.toko_buka)) throw new Error(set.pesan_tutup || 'Toko sedang tutup.');

  const nama = teks_(p.nama, 80);
  const hp = normalHp_(p.hp);
  const cara = p.cara === 'Ambil sendiri' ? 'Ambil sendiri' : 'Diantar';
  const alamat = teksPanjang_(p.alamat, 300);
  const catatan = teksPanjang_(p.catatan, 300);
  if (!nama) throw new Error('Nama pemesan wajib diisi.');
  if (!hp) throw new Error('Nomor WhatsApp belum benar. Contoh: 081234567890.');
  if (cara === 'Diantar' && !yaTidak_(set.opsi_diantar)) throw new Error('Toko tidak melayani pengantaran.');
  if (cara === 'Ambil sendiri' && !yaTidak_(set.opsi_ambil)) throw new Error('Toko tidak melayani ambil sendiri.');
  if (cara === 'Diantar' && !alamat) throw new Error('Alamat pengantaran wajib diisi.');
  const items = Array.isArray(p.items) ? p.items.slice(0, 50) : [];
  if (!items.length) throw new Error('Nota masih kosong.');
  const bayar = metodeAktif_(set).indexOf(p.bayar) > -1 ? p.bayar : null;
  if (!bayar) throw new Error('Pilih cara bayar.');

  batasLaju_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let id, waktu, baris, total;
  try {
    const tab = bacaTabel_(SHEET.PRODUK);
    const peta = {};
    tab.rows.forEach(function (r, i) {
      const pr = produkDariBaris_(keObjek_(tab.header, r));
      pr._baris = tab.nomor[i];
      peta[pr.id] = pr;
    });

    baris = [];
    const pakai = {};   // produk biasa: id -> jumlah
    const pakaiV = {};  // produk dengan harga per ukuran: id -> { ukuran: jumlah }
    items.forEach(function (it) {
      const pr = peta[String(it && it.id)];
      if (!pr || !pr.aktif) throw new Error('Ada produk yang sudah tidak tersedia. Muat ulang halaman, lalu cek notamu.');
      const qty = Math.floor(Number(it.qty));
      if (!(qty >= 1 && qty <= 999)) throw new Error('Jumlah ' + pr.nama + ' tidak valid.');
      let varian = teks_(it.varian, 40);
      if (pr.varian.length) {
        if (pr.varian.indexOf(varian) === -1) throw new Error('Pilih varian untuk ' + pr.nama + '.');
      } else {
        varian = '';
      }
      let harga = pr.harga, biaya = pr.biaya;
      if (pr.detailVarian.length) {
        const v = pr.detailVarian.filter(function (x) { return x.nama === varian; })[0];
        harga = v.harga; biaya = v.biaya;
        pakaiV[pr.id] = pakaiV[pr.id] || {};
        pakaiV[pr.id][varian] = (pakaiV[pr.id][varian] || 0) + qty;
      } else {
        pakai[pr.id] = (pakai[pr.id] || 0) + qty;
      }
      baris.push({ pr: pr, qty: qty, varian: varian, harga: harga, biaya: biaya });
    });

    Object.keys(pakai).forEach(function (pid) {
      const pr = peta[pid];
      if (pr.stok !== null && pakai[pid] > pr.stok) {
        throw new Error(pr.stok <= 0 ? pr.nama + ' sudah habis.' : 'Stok ' + pr.nama + ' tinggal ' + pr.stok + '.');
      }
    });
    Object.keys(pakaiV).forEach(function (pid) {
      const pr = peta[pid];
      pr.detailVarian.forEach(function (v) {
        const n = pakaiV[pid][v.nama] || 0;
        if (v.stok !== null && n > v.stok) {
          throw new Error(v.stok <= 0 ? pr.nama + ' ' + v.nama + ' sudah habis.' : 'Stok ' + pr.nama + ' ' + v.nama + ' tinggal ' + v.stok + '.');
        }
      });
    });

    // Kurangi stok
    const kolStok = tab.header.indexOf('Stok') + 1;
    Object.keys(pakai).forEach(function (pid) {
      const pr = peta[pid];
      if (pr.stok !== null) tab.sh.getRange(pr._baris, kolStok).setValue(pr.stok - pakai[pid]);
    });
    Object.keys(pakaiV).forEach(function (pid) {
      const pr = peta[pid];
      tulisDetailVarian_(tab, pr._baris, pr.detailVarian.map(function (v) {
        return { nama: v.nama, harga: v.harga, biaya: v.biaya, stok: v.stok === null ? null : v.stok - (pakaiV[pid][v.nama] || 0) };
      }));
    });

    id = buatIdPesanan_();
    waktu = new Date();
    total = { jual: 0, biaya: 0, item: 0 };
    const detail = bacaHeader_(SHEET.DETAIL);
    const rowsDetail = baris.map(function (b) {
      const jual = b.qty * b.harga, biaya = b.qty * b.biaya;
      total.jual += jual; total.biaya += biaya; total.item += b.qty;
      return keBaris_(detail.header, {
        'ID Pesanan': id, 'Waktu': waktu, 'ID Produk': b.pr.id, 'Nama Produk': aman_(b.pr.nama),
        'Varian': aman_(b.varian), 'Jumlah': b.qty, 'Harga Satuan': b.harga, 'Biaya Satuan': b.biaya,
        'Subtotal Penjualan': jual, 'Subtotal Biaya': biaya, 'Laba': jual - biaya, 'Status': 'Baru'
      });
    });
    detail.sh.getRange(detail.sh.getLastRow() + 1, 1, rowsDetail.length, detail.header.length).setValues(rowsDetail);

    const pes = bacaHeader_(SHEET.PESANAN);
    segarkanToko_();
    pes.sh.appendRow(keBaris_(pes.header, {
      'ID Pesanan': id, 'Waktu': waktu, 'Nama Pembeli': aman_(nama), 'No. WhatsApp': hp, 'Cara Terima': cara,
      'Alamat': aman_(cara === 'Diantar' ? alamat : ''), 'Catatan': aman_(catatan), 'Jumlah Item': total.item,
      'Total Penjualan': total.jual, 'Total Biaya Produksi': total.biaya, 'Laba Kotor': total.jual - total.biaya,
      'Status': 'Baru', 'Diperbarui': waktu, 'Metode Bayar': METODE_BAYAR[bayar], 'Status Bayar': 'Belum bayar'
    }));
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  const teksWa = pesanWa_(set, id, baris, total.jual, { nama: nama, cara: cara, alamat: alamat, catatan: catatan, bayar: bayar });
  const noPenjual = normalHp_(set.no_whatsapp);
  return {
    idPesanan: id,
    total: total.jual,
    bayar: {
      kode: bayar, label: METODE_BAYAR[bayar],
      qrisUrl: bayar === 'qris' ? set.qris_url : '',
      rekening: bayar === 'transfer' ? set.rekening : ''
    },
    pesanWa: teksWa,
    waUrl: noPenjual ? 'https://wa.me/' + noPenjual + '?text=' + encodeURIComponent(teksWa) : null
  };
}

/* =====================================================================
 *  API PINTU BELAKANG (wajib token)
 * ===================================================================== */

function apiLogin(username, password) {
  pastikanSkema_();
  const u = String(username || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const gagal = Number(cache.get('gagal_' + u) || 0), semua = Number(cache.get('gagal_semua') || 0);
  if (gagal >= 8 || semua >= 60) {
    throw new Error('Terlalu banyak percobaan. Coba lagi 15 menit lagi, atau minta pemilik Google Sheet membuat password baru (menu Toko Online).');
  }
  const a = akunSemua_().filter(function (x) { return x.username === u; })[0];
  if (!a || hashPassword_(String(password || ''), a.salt) !== a.hash) {
    cache.put('gagal_' + u, String(gagal + 1), 900);
    cache.put('gagal_semua', String(semua + 1), 900);
    Utilities.sleep(700);
    throw new Error('Username atau password salah.');
  }
  if (a.aktif === false) throw new Error('Akun ini dinonaktifkan admin.');
  cache.remove('gagal_' + u);
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  cache.put('sesi_' + token, JSON.stringify({ id: a.id, v: a.versi }), SESI_DETIK);
  ubahAkun_(a.id, function (x) { x.terakhirMasuk = Date.now(); }, true);
  return { token: token, akun: akunPublik_(a) };
}

function apiLogout(token) {
  if (token) CacheService.getScriptCache().remove('sesi_' + token);
  return true;
}

function apiAdminAwal(token) {
  const a = cekSesi_(token);
  if (a.peran !== 'admin') {
    return {
      akun: akunPublik_(a),
      setelan: { nama_usaha: bacaSetelan_().nama_usaha },
      produk: semuaProduk_().map(produkStaff_),
      tautan: {}, eksporOtomatis: false, versiMesin: VERSI_SKEMA
    };
  }
  return {
    akun: akunPublik_(a),
    setelan: bacaSetelan_(),
    produk: semuaProduk_(),
    tautan: tautan_(),
    eksporOtomatis: eksporOtomatisAktif_(),
    permintaanReset: permintaanAktif_().length,
    versiMesin: VERSI_SKEMA
  };
}

function apiStatistik(token, opsi) {
  cekSesi_(token, 'admin');
  opsi = opsi || {};
  const hasil = statistikDenganBanding_(bacaPesanan_(), {
    dari: polaTgl_(opsi.dari), sampai: polaTgl_(opsi.sampai), basis: opsi.basis
  });
  hasil.produk = semuaProduk_();
  return hasil;
}

function apiPesanan(token, opsi) {
  const a = cekSesi_(token);
  opsi = opsi || {};
  const semua = bacaPesanan_();
  const jumlah = { Semua: semua.length };
  STATUS_PESANAN.concat(STATUS_BAYAR).forEach(function (s) { jumlah[s] = 0; });
  semua.forEach(function (o) {
    jumlah[o.status] = (jumlah[o.status] || 0) + 1;
    if (o.status !== 'Batal') jumlah[o.bayar] = (jumlah[o.bayar] || 0) + 1;
  });
  const status = STATUS_PESANAN.indexOf(opsi.status) > -1 ? opsi.status : null;
  const bayar = STATUS_BAYAR.indexOf(opsi.bayar) > -1 ? opsi.bayar : null;
  let daftar = semua.filter(function (o) {
    return (!status || o.status === status) && (!bayar || (o.bayar === bayar && o.status !== 'Batal'));
  }).slice(0, 300);
  if (a.peran !== 'admin') {
    // Staff tidak melihat biaya produksi & laba
    daftar = daftar.map(function (o) {
      const c = JSON.parse(JSON.stringify(o));
      delete c.biaya; delete c.laba;
      c.items.forEach(function (it) { delete it.biaya; });
      return c;
    });
  }
  return { daftar: daftar, jumlah: jumlah };
}

function apiUbahStatus(token, idPesanan, statusBaru) {
  const akun = cekSesi_(token);
  if (STATUS_PESANAN.indexOf(statusBaru) === -1) throw new Error('Status tidak dikenal.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const pes = bacaTabel_(SHEET.PESANAN);
    const iId = pes.header.indexOf('ID Pesanan'), iSt = pes.header.indexOf('Status'), iUp = pes.header.indexOf('Diperbarui'),
      iOleh = pes.header.indexOf('Diperbarui Oleh');
    let baris = -1, lama = null;
    pes.rows.forEach(function (r, i) { if (String(r[iId]) === String(idPesanan)) { baris = pes.nomor[i]; lama = String(r[iSt] || 'Baru'); } });
    if (baris < 0) throw new Error('Pesanan tidak ditemukan.');
    if (lama === statusBaru) return { id: idPesanan, status: statusBaru };

    const det = bacaTabel_(SHEET.DETAIL);
    const dId = det.header.indexOf('ID Pesanan'), dPr = det.header.indexOf('ID Produk'),
      dQty = det.header.indexOf('Jumlah'), dSt = det.header.indexOf('Status'), dVar = det.header.indexOf('Varian');
    const perProduk = {}, perUkuran = {}, barisDetail = [];
    det.rows.forEach(function (r, i) {
      if (String(r[dId]) === String(idPesanan)) {
        const pid = String(r[dPr]), v = String(r[dVar] || ''), q = angka_(r[dQty]);
        barisDetail.push(det.nomor[i]);
        perProduk[pid] = (perProduk[pid] || 0) + q;
        perUkuran[pid] = perUkuran[pid] || {};
        perUkuran[pid][v] = (perUkuran[pid][v] || 0) + q;
      }
    });

    // Sesuaikan stok saat dibatalkan / batal dibatalkan
    let arah = 0;
    if (statusBaru === 'Batal' && lama !== 'Batal') arah = 1;   // kembalikan stok
    if (lama === 'Batal' && statusBaru !== 'Batal') arah = -1;  // ambil stok lagi
    if (arah !== 0) {
      const tab = bacaTabel_(SHEET.PRODUK);
      const iPid = tab.header.indexOf('ID'), iStok = tab.header.indexOf('Stok'), iNama = tab.header.indexOf('Nama'),
        iDv = tab.header.indexOf('Detail Varian');
      const ubah = [], ubahUkuran = [];
      tab.rows.forEach(function (r, i) {
        const pid = String(r[iPid]);
        if (!perProduk[pid]) return;
        const dv = iDv > -1 ? bacaDetailVarian_(r[iDv]) : [];
        if (dv.length) {
          // produk dengan stok per ukuran: kembalikan/ambil stok tiap ukuran
          const baruDv = dv.map(function (v) {
            const q = (perUkuran[pid] || {})[v.nama] || 0;
            if (v.stok === null || !q) return v;
            const s = v.stok + arah * q;
            if (s < 0) throw new Error('Stok ' + r[iNama] + ' ' + v.nama + ' tidak cukup untuk mengaktifkan pesanan ini lagi.');
            return { nama: v.nama, harga: v.harga, biaya: v.biaya, stok: s };
          });
          ubahUkuran.push([tab.nomor[i], baruDv]);
        } else if (r[iStok] !== '' && r[iStok] !== null) {
          const baru = angka_(r[iStok]) + arah * perProduk[pid];
          if (baru < 0) throw new Error('Stok ' + r[iNama] + ' tidak cukup untuk mengaktifkan pesanan ini lagi.');
          ubah.push([tab.nomor[i], baru]);
        }
      });
      ubah.forEach(function (u) { tab.sh.getRange(u[0], iStok + 1).setValue(u[1]); });
      ubahUkuran.forEach(function (u) { tulisDetailVarian_(tab, u[0], u[1]); });
    }

    pes.sh.getRange(baris, iSt + 1).setValue(statusBaru);
    if (iUp > -1) pes.sh.getRange(baris, iUp + 1).setValue(new Date());
    if (iOleh > -1) pes.sh.getRange(baris, iOleh + 1).setValue(akun.username);
    barisDetail.forEach(function (b) { det.sh.getRange(b, dSt + 1).setValue(statusBaru); });
    SpreadsheetApp.flush();
    segarkanToko_();
  } finally {
    lock.releaseLock();
  }
  return { id: idPesanan, status: statusBaru, oleh: akun.username };
}

/** Khusus admin: tandai pesanan Lunas / Belum bayar. */
function apiUbahBayar(token, idPesanan, statusBayar) {
  const akun = cekSesi_(token, 'admin');
  if (STATUS_BAYAR.indexOf(statusBayar) === -1) throw new Error('Status bayar tidak dikenal.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const pes = bacaTabel_(SHEET.PESANAN);
    const h = pes.header;
    const iId = h.indexOf('ID Pesanan');
    let baris = -1;
    pes.rows.forEach(function (r, i) { if (String(r[iId]) === String(idPesanan)) baris = pes.nomor[i]; });
    if (baris < 0) throw new Error('Pesanan tidak ditemukan.');
    const kini = new Date();
    const tulis = function (kol, nilai) { const i = h.indexOf(kol); if (i > -1) pes.sh.getRange(baris, i + 1).setValue(nilai); };
    tulis('Status Bayar', statusBayar);
    tulis('Waktu Bayar', statusBayar === 'Lunas' ? kini : '');
    tulis('Diperbarui', kini);
    tulis('Diperbarui Oleh', akun.username);
    SpreadsheetApp.flush();
    return { id: idPesanan, bayar: statusBayar, waktuBayar: statusBayar === 'Lunas' ? kini.getTime() : null, oleh: akun.username };
  } finally {
    lock.releaseLock();
  }
}

/** Admin & staff: ubah stok dan/atau tampil di toko. */
function apiUbahStokAktif(token, id, d) {
  const akun = cekSesi_(token);
  d = d || {};
  let stok;
  const cekStok = function (v, nama) {
    const s = (v === '' || v === null || v === undefined) ? '' : Math.floor(Number(v));
    if (s !== '' && !(s >= 0 && s <= 1000000)) throw new Error('Stok' + (nama ? ' ' + nama : '') + ' harus angka 0 atau lebih, atau dikosongkan.');
    return s;
  };
  if ('stok' in d) stok = cekStok(d.stok);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tab = bacaTabel_(SHEET.PRODUK);
    const h = tab.header, iId = h.indexOf('ID');
    let i = -1;
    tab.rows.forEach(function (r, j) { if (String(r[iId]) === String(id)) i = j; });
    if (i < 0) throw new Error('Produk tidak ditemukan.');
    const baris = tab.nomor[i];
    const dv = h.indexOf('Detail Varian') > -1 ? bacaDetailVarian_(tab.rows[i][h.indexOf('Detail Varian')]) : [];
    if (dv.length) {
      if ('stok' in d && !d.stokVarian) throw new Error('Produk ini punya stok per ukuran. Ubah stok tiap ukuran.');
      if (d.stokVarian && typeof d.stokVarian === 'object') {
        tulisDetailVarian_(tab, baris, dv.map(function (v) {
          if (!(v.nama in d.stokVarian)) return v;
          const s = cekStok(d.stokVarian[v.nama], v.nama);
          return { nama: v.nama, harga: v.harga, biaya: v.biaya, stok: s === '' ? null : s };
        }));
      }
    } else if ('stok' in d) tab.sh.getRange(baris, h.indexOf('Stok') + 1).setValue(stok);
    if ('aktif' in d) tab.sh.getRange(baris, h.indexOf('Aktif') + 1).setValue(d.aktif === true);
    tab.sh.getRange(baris, h.indexOf('Diperbarui') + 1).setValue(new Date());
    SpreadsheetApp.flush();
    segarkanToko_();
    const p = semuaProduk_().filter(function (x) { return x.id === String(id); })[0];
    return akun.peran === 'admin' ? p : produkStaff_(p);
  } finally {
    lock.releaseLock();
  }
}

function apiSimpanProduk(token, p) {
  cekSesi_(token, 'admin');
  p = p || {};
  const nama = teks_(p.nama, 100);
  if (!nama) throw new Error('Nama produk wajib diisi.');
  // Harga per ukuran (mis. 250 gr, 500 gr, 1 kg): tiap ukuran punya harga, biaya, dan stok sendiri
  const detailVarian = bersihkanDetailVarian_(p.detailVarian);
  let harga = Math.round(Number(p.harga));
  let rincian = (Array.isArray(p.rincian) ? p.rincian : []).slice(0, 30).map(function (r) {
    return { nama: teks_(r && r.nama, 40).replace(/[;:]/g, ' '), biaya: Math.max(0, Math.round(Number(r && r.biaya) || 0)) };
  }).filter(function (r) { return r.nama || r.biaya; });
  let biaya = (p.biaya === '' || p.biaya === null || p.biaya === undefined) ? 0 : Math.round(Number(p.biaya));
  if (rincian.length) biaya = rincian.reduce(function (a, r) { return a + r.biaya; }, 0);
  let stok = (p.stok === '' || p.stok === null || p.stok === undefined) ? '' : Math.floor(Number(p.stok));
  let varian = (Array.isArray(p.varian) ? p.varian : String(p.varian || '').split(','))
    .map(function (v) { return teks_(v, 40).replace(/,/g, ' '); }).filter(Boolean).slice(0, 30);
  if (detailVarian.length) {
    const r = ringkasDetailVarian_(detailVarian);
    harga = r.harga; biaya = r.biaya; stok = r.stok === null ? '' : r.stok;
    varian = detailVarian.map(function (v) { return v.nama; });
    rincian = [];
  }
  if (!(harga >= 0)) throw new Error('Harga jual belum benar.');
  if (!(biaya >= 0)) throw new Error('Biaya produksi belum benar.');
  if (stok !== '' && !(stok >= 0)) throw new Error('Stok harus angka 0 atau lebih, atau dikosongkan.');
  const gambar = teks_(p.gambar, 500);
  if (gambar && !/^https:\/\//i.test(gambar)) throw new Error('Link gambar harus diawali https://');
  const label = (Array.isArray(p.label) ? p.label : []).map(String)
    .filter(function (l, i, a) { return LABEL_PRODUK.indexOf(l) > -1 && a.indexOf(l) === i; });
  if (label.length > 2) throw new Error('Pilih maksimal 2 label per produk.');
  // Pratinjau: gambar mini (sekitar 24 px) yang tampil buram selagi foto asli dimuat
  let pratinjau = String(p.pratinjau || '');
  if (!gambar) pratinjau = '';
  if (pratinjau && !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]{20,3000}$/.test(pratinjau)) pratinjau = '';

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tab = bacaTabel_(SHEET.PRODUK);
    const iId = tab.header.indexOf('ID');
    let baris = -1;
    if (p.id) tab.rows.forEach(function (r, i) { if (String(r[iId]) === String(p.id)) baris = tab.nomor[i]; });
    const o = {
      'ID': baris > 0 ? String(p.id) : buatIdProduk_(),
      'Nama': aman_(nama),
      'Kategori': aman_(teks_(p.kategori, 50)),
      'Harga Jual': harga,
      'Biaya Produksi': biaya,
      'Stok': stok,
      'Varian': aman_(varian.join(', ')),
      'Gambar': gambar,
      'Deskripsi': aman_(teksPanjang_(p.deskripsi, 1000)),
      'Aktif': p.aktif !== false,
      'Rincian Biaya': aman_(rincian.map(function (r) { return r.nama + ': ' + r.biaya; }).join('; ')),
      'Urutan': Number(p.urutan) || 0,
      'Diperbarui': new Date(),
      'Label': label.join(', '),
      'Pratinjau': pratinjau,
      'Detail Varian': detailVarian.length ? JSON.stringify(detailVarian) : ''
    };
    const row = keBaris_(tab.header, o);
    if (baris > 0) tab.sh.getRange(baris, 1, 1, row.length).setValues([row]);
    else tab.sh.appendRow(row);
    SpreadsheetApp.flush();
    segarkanToko_();
    return produkDariBaris_(o);
  } finally {
    lock.releaseLock();
  }
}

function apiHapusProduk(token, id) {
  cekSesi_(token, 'admin');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tab = bacaTabel_(SHEET.PRODUK);
    const iId = tab.header.indexOf('ID');
    for (let i = 0; i < tab.rows.length; i++) {
      if (String(tab.rows[i][iId]) === String(id)) {
        tab.sh.deleteRow(tab.nomor[i]);
        segarkanToko_();
        return true;
      }
    }
    throw new Error('Produk tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

/**
 * Simpan gambar ke folder Foto Produk. Halaman admin sudah mengompres gambar
 * sebelum dikirim; server menolak file yang masih terlalu besar atau bukan gambar.
 * jenis: 'produk' | 'logo' | 'qris'
 */
function apiUnggahFoto(token, base64, mime, namaFile, jenis) {
  cekSesi_(token, 'admin');
  jenis = BATAS_UNGGAH[jenis] ? jenis : 'produk';
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(mime) === -1) throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  const teks64 = String(base64 || '');
  if (teks64.length > Math.ceil(BATAS_UNGGAH[jenis] * 4 / 3) + 8) {
    throw new Error('Gambar terlalu besar (maks. ' + Math.round(BATAS_UNGGAH[jenis] / 1024) + ' KB setelah dikompres).');
  }
  const bytes = Utilities.base64Decode(teks64);
  if (bytes.length > BATAS_UNGGAH[jenis]) {
    throw new Error('Gambar terlalu besar (maks. ' + Math.round(BATAS_UNGGAH[jenis] / 1024) + ' KB setelah dikompres).');
  }
  if (jenisGambar_(bytes) !== mime) throw new Error('Isi file bukan gambar JPG, PNG, atau WEBP.');
  const nama = jenis + '-' + (teks_(namaFile, 50) || 'foto').replace(/[^\w\- .]/g, '') + '-' + Date.now();
  const file = folderFoto_().createFile(Utilities.newBlob(bytes, mime, nama));
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    throw new Error('Foto tersimpan, tetapi Google Drive menolak membagikannya secara publik. Gunakan link gambar dari tempat lain.');
  }
  return { url: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1000', id: file.getId(), ukuran: bytes.length };
}

/** Kenali jenis gambar dari byte awalnya (bukan dari nama file). */
function jenisGambar_(b) {
  const u = function (i) { return (b[i] + 256) % 256; };
  if (b.length < 12) return '';
  if (u(0) === 0xFF && u(1) === 0xD8 && u(2) === 0xFF) return 'image/jpeg';
  if (u(0) === 0x89 && u(1) === 0x50 && u(2) === 0x4E && u(3) === 0x47) return 'image/png';
  if (u(0) === 0x52 && u(1) === 0x49 && u(2) === 0x46 && u(3) === 0x46 &&
      u(8) === 0x57 && u(9) === 0x45 && u(10) === 0x42 && u(11) === 0x50) return 'image/webp';
  return '';
}

function apiSimpanSetelan(token, s) {
  cekSesi_(token, 'admin');
  s = s || {};
  const bersih = {};
  KUNCI_SETELAN.forEach(function (k) {
    if (!(k in s)) return;
    let v = s[k];
    if (/^opsi_|^toko_buka$|^bayar_/.test(k)) v = v === true || /^(ya|true|1)$/i.test(String(v)) ? 'YA' : 'TIDAK';
    else if (k === 'pengumuman') {
      v = teks_(v, 140);
    } else if (k === 'facebook') {
      v = teks_(v, 200).replace(/http:\/\//gi, 'https://');
      const tautan = (v.match(/https:\/\/\S+/g) || []);
      if (tautan.length > 1 || (tautan.length && !POLA_FB.test(tautan[0]))) throw new Error('Link Facebook harus berupa satu link profil dari facebook.com.');
      if (v.replace(/https:\/\/\S+/, '').trim().length > 60) throw new Error('Nama Facebook maksimal 60 huruf.');
    } else if (k === 'instagram') {
      v = teks_(v, 60).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
      if (v && !/^[A-Za-z0-9._]{1,30}$/.test(v)) throw new Error('Username Instagram hanya boleh huruf, angka, titik, dan garis bawah.');
    } else if (k === 'testimoni') {
      v = JSON.stringify(bersihkanTestimoni_(v, true));
    } else if (k === 'no_whatsapp') {
      v = String(v || '').trim();
      if (v && !normalHp_(v)) throw new Error('Nomor WhatsApp penjual belum benar.');
      v = v ? normalHp_(v) : '';
    } else if (k === 'url_publik') {
      v = teks_(v, 300);
      if (v && !/^https:\/\/[^\s]+$/i.test(v)) throw new Error('Link toko publik harus diawali https://');
      if (v && !/\.html$/i.test(v) && !/\/$/.test(v)) v += '/';
    } else if (k === 'logo_url' || k === 'qris_url') {
      v = teks_(v, 500);
      if (v && !/^https:\/\//i.test(v)) throw new Error('Link gambar harus diawali https://');
    } else if (k === 'nama_usaha') {
      v = teks_(v, 60);
      if (!v) throw new Error('Nama usaha wajib diisi.');
    } else {
      v = teksPanjang_(v, 500);
    }
    bersih[k] = v;
  });
  // Periksa gabungan nilai baru + nilai yang sudah tersimpan
  const gabung = bacaSetelan_();
  Object.keys(bersih).forEach(function (k) { gabung[k] = bersih[k]; });
  if (!yaTidak_(gabung.opsi_diantar) && !yaTidak_(gabung.opsi_ambil)) {
    throw new Error('Aktifkan minimal satu cara terima pesanan.');
  }
  if (yaTidak_(gabung.bayar_qris) && !gabung.qris_url) throw new Error('Unggah gambar QRIS dulu sebelum mengaktifkan pembayaran QRIS.');
  if (yaTidak_(gabung.bayar_transfer) && !String(gabung.rekening || '').trim()) throw new Error('Isi rekening tujuan dulu sebelum mengaktifkan transfer bank.');
  if (!['bayar_qris', 'bayar_transfer', 'bayar_cod', 'bayar_wa'].some(function (k) { return yaTidak_(gabung[k]); })) {
    throw new Error('Aktifkan minimal satu cara bayar.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ss_().getSheetByName(SHEET.SETELAN);
    const n = Math.max(sh.getLastRow() - 1, 0);
    const kunci = n ? sh.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    Object.keys(bersih).forEach(function (k) {
      const i = kunci.indexOf(k);
      const nilai = aman_(String(bersih[k]));
      if (i > -1) sh.getRange(i + 2, 2).setValue(nilai);
      else {
        const awal = SETELAN_AWAL.filter(function (r) { return r[0] === k; })[0];
        sh.appendRow([k, nilai, awal ? awal[2] : '']);
      }
    });
    SpreadsheetApp.flush();
    segarkanToko_();
  } finally {
    lock.releaseLock();
  }
  return bacaSetelan_();
}

function apiGantiPassword(token, lama, baru) {
  const a = cekSesi_(token);
  if (hashPassword_(String(lama || ''), a.salt) !== a.hash) throw new Error('Password lama salah.');
  baru = String(baru || '');
  if (baru.length < 8) throw new Error('Password baru minimal 8 karakter.');
  ubahAkun_(a.id, function (x) { aturPassword_(x, baru); });
  return true;
}

/* ---------- Kelola akun (khusus admin) ---------- */

function apiAkunDaftar(token) {
  const saya = cekSesi_(token, 'admin');
  return { saya: akunPublik_(saya), daftar: akunSemua_().map(akunPublik_), maksAdmin: MAKS_ADMIN,
    permintaanReset: permintaanAktif_() };
}

/**
 * Tombol "Lupa password" di layar masuk (tanpa token).
 * Permintaan staff dicatat untuk admin. Jawaban selalu sama supaya tidak bisa
 * dipakai menebak username mana yang ada.
 */
function apiMintaReset(username) {
  pastikanSkema_();
  const u = String(username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Error('Tulis username-mu dengan benar.');
  const pesan = 'Permintaan terkirim. Admin akan membuat password baru dan memberikannya kepadamu. ' +
    'Kalau kamu admin, minta pemilik Google Sheet membuat password baru lewat menu Toko Online > Reset password akun.';
  const cache = CacheService.getScriptCache();
  const nU = Number(cache.get('mreset_' + u) || 0), nSemua = Number(cache.get('mreset_semua') || 0);
  if (nU >= 3 || nSemua >= 30) return { pesan: pesan };
  cache.put('mreset_' + u, String(nU + 1), 3600);
  cache.put('mreset_semua', String(nSemua + 1), 3600);
  const a = akunSemua_().filter(function (x) { return x.username === u; })[0];
  if (a && a.peran === 'staff' && a.aktif !== false) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const l = bacaPermintaan_().filter(function (r) { return r.username !== u; });
      l.push({ username: u, waktu: Date.now() });
      simpanPermintaan_(l.slice(-50));
    } finally {
      lock.releaseLock();
    }
  }
  return { pesan: pesan };
}

function apiAkunHapusPermintaan(token, username) {
  cekSesi_(token, 'admin');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { hapusPermintaan_(String(username || '').toLowerCase()); } finally { lock.releaseLock(); }
  return apiAkunDaftar(token);
}

function apiAkunTambah(token, d) {
  cekSesi_(token, 'admin');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { buatAkun_(d || {}); } finally { lock.releaseLock(); }
  return apiAkunDaftar(token);
}

/** Admin mengubah akun: dirinya (nama saja) atau staff (nama, aktif, password, naik jadi admin). */
function apiAkunUbah(token, id, d) {
  const saya = cekSesi_(token, 'admin');
  d = d || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const l = akunSemua_();
    const t = l.filter(function (x) { return x.id === id; })[0];
    if (!t) throw new Error('Akun tidak ditemukan.');
    const diriSendiri = t.id === saya.id;
    if (!diriSendiri && t.peran === 'admin') {
      throw new Error('Admin lain setara denganmu, jadi tidak bisa diubah dari sini. Pemilik Google Sheet bisa mengubahnya lewat menu Toko Online.');
    }
    if ('nama' in d) t.nama = teks_(d.nama, 60) || t.nama;
    if (!diriSendiri) {
      if ('aktif' in d && (d.aktif === true) !== (t.aktif !== false)) { t.aktif = d.aktif === true; t.versi = (t.versi || 1) + 1; }
      if (d.password) {
        if (String(d.password).length < 8) throw new Error('Password minimal 8 karakter.');
        aturPassword_(t, String(d.password));
        hapusPermintaan_(t.username);
      }
      if (d.peran === 'admin' && t.peran !== 'admin') {
        if (l.filter(function (x) { return x.peran === 'admin'; }).length >= MAKS_ADMIN) throw new Error('Admin sudah ' + MAKS_ADMIN + ' orang (batas maksimal).');
        t.peran = 'admin'; t.versi = (t.versi || 1) + 1;
      }
    }
    simpanAkunSemua_(l);
  } finally {
    lock.releaseLock();
  }
  return apiAkunDaftar(token);
}

function apiAkunHapus(token, id) {
  const saya = cekSesi_(token, 'admin');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const l = akunSemua_();
    const t = l.filter(function (x) { return x.id === id; })[0];
    if (!t) throw new Error('Akun tidak ditemukan.');
    if (t.id === saya.id) throw new Error('Kamu tidak bisa menghapus akunmu sendiri.');
    if (t.peran === 'admin') throw new Error('Admin lain setara denganmu, jadi tidak bisa dihapus dari sini.');
    simpanAkunSemua_(l.filter(function (x) { return x.id !== id; }));
    hapusPermintaan_(t.username);
  } finally {
    lock.releaseLock();
  }
  return apiAkunDaftar(token);
}

function apiEksporExcel(token) {
  cekSesi_(token, 'admin');
  return eksporExcel_();
}

function apiEksporOtomatis(token, aktif) {
  cekSesi_(token, 'admin');
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'eksporHarian') ScriptApp.deleteTrigger(t);
  });
  if (aktif) {
    ScriptApp.newTrigger('eksporHarian').timeBased().everyDays(1).atHour(23).inTimezone(TZ).create();
  }
  return eksporOtomatisAktif_();
}

/** Dipanggil pemicu harian (jam 23.00). */
function eksporHarian(e) {
  const sah = e && e.triggerUid && ScriptApp.getProjectTriggers().some(function (t) {
    return t.getUniqueId() === String(e.triggerUid);
  });
  if (!sah) throw new Error('Hanya untuk pemicu terjadwal.');
  eksporExcel_('Data Toko ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') + ' (otomatis)');
  // Simpan 30 file otomatis terakhir saja
  const files = [];
  const it = folderEkspor_().getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (/\(otomatis\)\.xlsx$/.test(f.getName())) files.push(f);
  }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(30).forEach(function (f) { f.setTrashed(true); });
}

/* =====================================================================
 *  EKSPOR EXCEL & LAPORAN
 * ===================================================================== */

function eksporExcel_(namaFile) {
  tulisLaporan_();
  SpreadsheetApp.flush();
  const ss = ss_();
  const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('Google menolak membuat file Excel (kode ' + res.getResponseCode() + '). Coba lagi beberapa saat.');
  }
  const nama = (namaFile || ('Data Toko ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH.mm'))) + '.xlsx';
  const folder = folderEkspor_();
  const lama = folder.getFilesByName(nama);
  while (lama.hasNext()) lama.next().setTrashed(true);
  const file = folder.createFile(res.getBlob().setName(nama));
  return {
    nama: nama,
    url: file.getUrl(),
    unduh: 'https://drive.google.com/uc?export=download&id=' + file.getId(),
    folder: folder.getUrl()
  };
}

function tulisLaporan_() {
  const ss = ss_();
  const sh = ss.getSheetByName(SHEET.LAPORAN) || ss.insertSheet(SHEET.LAPORAN);
  sh.clear();
  const pesanan = bacaPesanan_();
  const st = ringkasStatistik_(pesanan, { basis: 'aktif' });
  const stBulan = ringkasStatistik_(pesanan, { basis: 'aktif', satuan: 'bulan' });
  const L = 7;
  const pad = function (r) { while (r.length < L) r.push(''); return r; };
  const rows = [];
  const fmtRp = [], fmtPersen = [], judul = [], kepala = [];

  judul.push(rows.length + 1);
  rows.push(pad(['Laporan Penjualan & Biaya Produksi']));
  rows.push(pad(['Dibuat', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH.mm')]));
  rows.push(pad(['Dasar hitungan', 'Semua pesanan kecuali berstatus Batal']));
  rows.push(pad([]));
  judul.push(rows.length + 1);
  rows.push(pad(['Ringkasan']));
  [['Penjualan', st.total.penjualan, 'rp'], ['Biaya produksi', st.total.biaya, 'rp'], ['Laba kotor', st.total.laba, 'rp'],
    ['Margin laba kotor', st.total.margin, '%'], ['Jumlah pesanan', st.total.pesanan, ''],
    ['Item terjual', st.total.item, ''], ['Rata-rata nilai pesanan', st.total.rataRata, 'rp'],
    ['Belum dibayar', st.total.belumBayar, 'rp'], ['Pesanan belum dibayar', st.total.pesananBelumBayar, '']].forEach(function (r) {
    rows.push(pad([r[0], r[1]]));
    if (r[2] === 'rp') fmtRp.push('B' + rows.length);
    if (r[2] === '%') fmtPersen.push('B' + rows.length);
  });
  rows.push(pad([]));
  judul.push(rows.length + 1);
  rows.push(pad(['Per produk']));
  kepala.push(rows.length + 1);
  rows.push(['Produk', 'Terjual', 'Penjualan', 'Biaya Produksi', 'Laba Kotor', 'Margin', 'Porsi Penjualan']);
  st.perProduk.forEach(function (p) {
    rows.push([p.nama, p.qty, p.penjualan, p.biaya, p.laba, p.margin, p.porsiPenjualan]);
    fmtRp.push('C' + rows.length + ':E' + rows.length);
    fmtPersen.push('F' + rows.length + ':G' + rows.length);
  });
  rows.push(pad([]));
  judul.push(rows.length + 1);
  rows.push(pad(['Per bulan']));
  kepala.push(rows.length + 1);
  rows.push(pad(['Bulan', 'Pesanan', 'Penjualan', 'Biaya Produksi', 'Laba Kotor', 'Margin']));
  stBulan.deret.titik.forEach(function (t) {
    rows.push(pad([t.kunci, t.pesanan, t.penjualan, t.biaya, t.laba, t.penjualan ? t.laba / t.penjualan : 0]));
    fmtRp.push('C' + rows.length + ':E' + rows.length);
    fmtPersen.push('F' + rows.length);
  });

  sh.getRange(1, 1, rows.length, L).setValues(rows);
  if (fmtRp.length) sh.getRangeList(fmtRp).setNumberFormat(FORMAT_RP);
  if (fmtPersen.length) sh.getRangeList(fmtPersen).setNumberFormat('0.0%');
  judul.forEach(function (r) { sh.getRange(r, 1).setFontWeight('bold').setFontSize(r === 1 ? 14 : 11); });
  kepala.forEach(function (r) { sh.getRange(r, 1, 1, L).setFontWeight('bold').setBackground('#eeeeee'); });
  sh.setColumnWidth(1, 220);
  for (let c = 2; c <= L; c++) sh.setColumnWidth(c, 130);
}

/* =====================================================================
 *  STATISTIK (fungsi bersama — juga dipakai demo)
 * ===================================================================== */
/* ==BERSAMA-MULAI== */
function ringkasStatistik_(pesanan, opsi) {
  opsi = opsi || {};
  var DAFTAR_STATUS = ['Baru', 'Diproses', 'Dikirim', 'Selesai', 'Batal'];
  var dari = opsi.dari || null, sampai = opsi.sampai || null;
  var basis = opsi.basis === 'selesai' ? 'selesai' : 'aktif';
  var dihitung = function (s) { return basis === 'selesai' ? s === 'Selesai' : s !== 'Batal'; };
  var perStatus = {};
  DAFTAR_STATUS.forEach(function (s) { perStatus[s] = 0; });
  var total = { penjualan: 0, biaya: 0, laba: 0, margin: 0, pesanan: 0, item: 0, rataRata: 0, belumBayar: 0, pesananBelumBayar: 0 };
  var prod = {}, harian = {}, tMin = null, tMax = null;

  pesanan.forEach(function (o) {
    if ((dari && o.tgl < dari) || (sampai && o.tgl > sampai)) return;
    perStatus[o.status] = (perStatus[o.status] || 0) + 1;
    if (!dihitung(o.status)) return;
    total.pesanan++;
    if (!tMin || o.tgl < tMin) tMin = o.tgl;
    if (!tMax || o.tgl > tMax) tMax = o.tgl;
    var h = harian[o.tgl] || (harian[o.tgl] = { penjualan: 0, biaya: 0, pesanan: 0 });
    h.pesanan++;
    var nilaiPesanan = 0;
    o.items.forEach(function (it) {
      var jual = it.qty * it.harga, biaya = it.qty * it.biaya;
      nilaiPesanan += jual;
      total.penjualan += jual; total.biaya += biaya; total.item += it.qty;
      h.penjualan += jual; h.biaya += biaya;
      var p = prod[it.produkId] || (prod[it.produkId] = { produkId: it.produkId, nama: it.nama, qty: 0, penjualan: 0, biaya: 0, pesanan: 0 });
      p.qty += it.qty; p.penjualan += jual; p.biaya += biaya; p.pesanan++;
    });
    if (o.bayar !== 'Lunas') { total.belumBayar += nilaiPesanan; total.pesananBelumBayar++; }
  });
  total.laba = total.penjualan - total.biaya;
  total.margin = total.penjualan ? total.laba / total.penjualan : 0;
  total.rataRata = total.pesanan ? total.penjualan / total.pesanan : 0;

  var perProduk = Object.keys(prod).map(function (k) {
    var p = prod[k];
    p.laba = p.penjualan - p.biaya;
    p.margin = p.penjualan ? p.laba / p.penjualan : 0;
    p.porsiPenjualan = total.penjualan ? p.penjualan / total.penjualan : 0;
    p.porsiLaba = total.laba > 0 ? p.laba / total.laba : 0;
    return p;
  }).sort(function (a, b) { return b.penjualan - a.penjualan; });

  var awal = dari || tMin, akhir = sampai || tMax;
  var deret = { satuan: 'hari', titik: [] };
  if (awal && akhir && awal <= akhir) {
    var jumlahHari = selisihHari_(awal, akhir) + 1;
    var satuan = opsi.satuan === 'bulan' || (opsi.satuan !== 'hari' && jumlahHari > 62) ? 'bulan' : 'hari';
    deret.satuan = satuan;
    var kumpul = {};
    Object.keys(harian).forEach(function (t) {
      var k = satuan === 'bulan' ? t.slice(0, 7) : t;
      var g = kumpul[k] || (kumpul[k] = { penjualan: 0, biaya: 0, pesanan: 0 });
      g.penjualan += harian[t].penjualan; g.biaya += harian[t].biaya; g.pesanan += harian[t].pesanan;
    });
    var dorong = function (k) {
      var g = kumpul[k] || { penjualan: 0, biaya: 0, pesanan: 0 };
      deret.titik.push({ kunci: k, penjualan: g.penjualan, biaya: g.biaya, laba: g.penjualan - g.biaya, pesanan: g.pesanan });
    };
    if (satuan === 'hari') {
      for (var t = awal, n = 0; t <= akhir && n < 400; t = tambahHari_(t, 1), n++) dorong(t);
    } else {
      var b = awal.slice(0, 7), bAkhir = akhir.slice(0, 7), m = 0;
      while (b <= bAkhir && m < 600) {
        dorong(b);
        var th = Number(b.slice(0, 4)), bl = Number(b.slice(5, 7)) + 1;
        if (bl > 12) { bl = 1; th++; }
        b = th + '-' + (bl < 10 ? '0' : '') + bl;
        m++;
      }
    }
  }
  return { total: total, perProduk: perProduk, deret: deret, perStatus: perStatus, basis: basis, dari: awal, sampai: akhir };
}

/** Statistik periode terpilih + ringkasan periode sebelumnya dengan panjang sama. */
function statistikDenganBanding_(pesanan, opsi) {
  var hasil = ringkasStatistik_(pesanan, opsi);
  if (opsi.dari && opsi.sampai && opsi.dari <= opsi.sampai) {
    var n = selisihHari_(opsi.dari, opsi.sampai) + 1;
    var sSampai = tambahHari_(opsi.dari, -1), sDari = tambahHari_(opsi.dari, -n);
    var lalu = ringkasStatistik_(pesanan, { dari: sDari, sampai: sSampai, basis: opsi.basis, satuan: 'bulan' });
    hasil.sebelumnya = { dari: sDari, sampai: sSampai, total: lalu.total };
  }
  return hasil;
}

function tambahHari_(tgl, n) {
  var d = new Date(tgl + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function selisihHari_(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
/* ==BERSAMA-SELESAI== */

/* =====================================================================
 *  DATA
 * ===================================================================== */

function dataToko_() {
  const set = bacaSetelan_();
  const publik = {};
  ['nama_usaha', 'tagline', 'deskripsi', 'alamat', 'jam_buka', 'logo_url',
    'catatan_checkout', 'pesan_tutup', 'pengumuman', 'instagram'].forEach(function (k) { publik[k] = set[k] || ''; });
  publik.opsi_diantar = yaTidak_(set.opsi_diantar);
  publik.opsi_ambil = yaTidak_(set.opsi_ambil);
  publik.toko_buka = yaTidak_(set.toko_buka);
  publik.wa = normalHp_(set.no_whatsapp);
  publik.facebook = facebookPublik_(set.facebook);
  publik.ada_whatsapp = !!publik.wa;
  publik.bayar = metodeAktif_(set).map(function (k) { return { kode: k, label: METODE_BAYAR[k] }; });
  publik.testimoni = bersihkanTestimoni_(set.testimoni, false);
  const produk = semuaProduk_().filter(function (p) { return p.aktif; }).map(function (p) {
    // Biaya produksi TIDAK dikirim ke pembeli
    return { id: p.id, nama: p.nama, kategori: p.kategori, harga: p.harga, stok: p.stok,
      varian: p.varian, gambar: p.gambar, deskripsi: p.deskripsi, label: p.label, pratinjau: p.pratinjau,
      detailVarian: detailVarianPublik_(p.detailVarian) };
  });
  const aktif = {};
  produk.forEach(function (p) { aktif[p.id] = true; });
  return { setelan: publik, produk: produk, terlaris: terlaris_(aktif) };
}

/**
 * Produk terlaris: jumlah terjual terbanyak dalam TERLARIS_HARI hari terakhir,
 * pesanan Batal tidak dihitung. Hanya produk yang masih tampil di toko.
 */
function terlaris_(aktif) {
  const det = bacaTabel_(SHEET.DETAIL);
  const h = det.header, iW = h.indexOf('Waktu'), iP = h.indexOf('ID Produk'), iQ = h.indexOf('Jumlah'), iS = h.indexOf('Status');
  const batas = Date.now() - TERLARIS_HARI * 86400000;
  const jumlah = {};
  det.rows.forEach(function (r) {
    const w = r[iW] instanceof Date ? r[iW].getTime() : Date.parse(r[iW]);
    if (!(w >= batas) || String(r[iS]) === 'Batal') return;
    const id = String(r[iP] || '');
    if (aktif[id]) jumlah[id] = (jumlah[id] || 0) + angka_(r[iQ]);
  });
  return Object.keys(jumlah)
    .filter(function (id) { return jumlah[id] >= TERLARIS_MIN; })
    .sort(function (a, b) { return jumlah[b] - jumlah[a]; })
    .slice(0, TERLARIS_MAKS)
    .map(function (id) { return { id: id, terjual: jumlah[id] }; });
}

/** Setelan facebook: "Nama" atau "Nama https://facebook.com/profil". */
function facebookPublik_(s) {
  s = String(s || '').trim();
  const m = s.match(/https:\/\/\S+/);
  const url = m && POLA_FB.test(m[0]) ? m[0] : '';
  const nama = s.replace(/https?:\/\/\S+/g, '').trim().slice(0, 60);
  return (nama || url) ? { nama: nama, url: url } : null;
}

/**
 * Testimoni disimpan sebagai JSON di Pengaturan: [{nama, isi, ket, bintang, produk}], maks. MAKS_TESTIMONI.
 * bintang: 1–5, atau 0 bila tidak diberi bintang. produk: ID produk yang diulas, atau '' untuk toko secara umum.
 * Rata-rata bintang di toko dihitung dari sini, jadi isi hanya dengan ulasan asli pembeli.
 */
function bersihkanTestimoni_(v, ketat) {
  let l = v;
  if (typeof l === 'string') { try { l = JSON.parse(l || '[]'); } catch (e) { l = []; } }
  if (!Array.isArray(l)) l = [];
  if (ketat && l.length > MAKS_TESTIMONI) throw new Error('Testimoni maksimal ' + MAKS_TESTIMONI + '.');
  return l.slice(0, MAKS_TESTIMONI).map(function (t) {
    let b = Math.round(Number(t && t.bintang) || 0);
    if (ketat && t && t.bintang !== '' && t.bintang !== null && t.bintang !== undefined && t.bintang !== 0 && !(b >= 1 && b <= 5)) {
      throw new Error('Bintang testimoni harus 1 sampai 5.');
    }
    if (!(b >= 1 && b <= 5)) b = 0;
    return { nama: teks_(t && t.nama, 40), isi: teksPanjang_(t && t.isi, 280), ket: teks_(t && t.ket, 40),
      bintang: b, produk: teks_(t && t.produk, 40) };
  }).filter(function (t) {
    if (ketat && (t.nama || t.ket) && !t.isi) throw new Error('Isi testimoni dari ' + (t.nama || 'pembeli') + ' masih kosong.');
    return t.isi;
  });
}

function semuaProduk_() {
  const tab = bacaTabel_(SHEET.PRODUK);
  return tab.rows
    .map(function (r) { return produkDariBaris_(keObjek_(tab.header, r)); })
    .filter(function (p) { return p.id && p.nama; })
    .sort(function (a, b) { return (a.urutan || 9999) - (b.urutan || 9999) || a.nama.localeCompare(b.nama); });
}

function produkDariBaris_(o) {
  const stokMentah = o['Stok'];
  const p = {
    id: String(o['ID'] || ''),
    nama: String(o['Nama'] || ''),
    kategori: String(o['Kategori'] || ''),
    harga: angka_(o['Harga Jual']),
    biaya: angka_(o['Biaya Produksi']),
    stok: (stokMentah === '' || stokMentah === null || stokMentah === undefined) ? null : angka_(stokMentah),
    varian: String(o['Varian'] || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    gambar: String(o['Gambar'] || ''),
    deskripsi: String(o['Deskripsi'] || ''),
    aktif: yaTidak_(o['Aktif']),
    rincian: String(o['Rincian Biaya'] || '').split(';').map(function (s) {
      const i = s.lastIndexOf(':');
      return i > 0 ? { nama: s.slice(0, i).trim(), biaya: angka_(s.slice(i + 1)) } : null;
    }).filter(Boolean),
    urutan: angka_(o['Urutan']),
    label: String(o['Label'] || '').split(',').map(function (s) { return s.trim(); })
      .filter(function (s) { return LABEL_PRODUK.indexOf(s) > -1; }).slice(0, 2),
    pratinjau: /^data:image\//.test(String(o['Pratinjau'] || '')) ? String(o['Pratinjau']) : '',
    detailVarian: bacaDetailVarian_(o['Detail Varian'])
  };
  if (p.detailVarian.length) {
    // Harga & stok produk = ringkasan semua ukuran (harga termurah, stok dijumlah)
    const r = ringkasDetailVarian_(p.detailVarian);
    p.harga = r.harga; p.biaya = r.biaya; p.stok = r.stok;
    p.varian = p.detailVarian.map(function (v) { return v.nama; });
  }
  return p;
}

/**
 * Detail varian disimpan sebagai JSON di kolom "Detail Varian":
 * [{"nama":"1/2 kg","harga":95000,"biaya":52000,"stok":10}, ...]. stok null = tidak dibatasi.
 */
function bacaDetailVarian_(s) {
  let l;
  try { l = JSON.parse(String(s || '') || '[]'); } catch (e) { return []; }
  if (!Array.isArray(l)) return [];
  const sudah = {};
  return l.map(function (v) {
    const st = v && v.stok;
    return {
      nama: teks_(v && v.nama, 40).replace(/,/g, ' '),
      harga: Math.max(0, Math.round(angka_(v && v.harga))),
      biaya: Math.max(0, Math.round(angka_(v && v.biaya))),
      stok: (st === '' || st === null || st === undefined) ? null : Math.max(0, Math.floor(angka_(st)))
    };
  }).filter(function (v) {
    if (!v.nama || sudah[v.nama.toLowerCase()]) return false;
    sudah[v.nama.toLowerCase()] = true;
    return true;
  }).slice(0, 30);
}

/** Periksa isian admin; pesan galat menyebut ukuran yang salah. */
function bersihkanDetailVarian_(l) {
  if (!Array.isArray(l) || !l.length) return [];
  if (l.length > 30) throw new Error('Maksimal 30 ukuran atau varian per produk.');
  const sudah = {};
  return l.map(function (v, i) {
    v = v || {};
    const nama = teks_(v.nama, 40).replace(/,/g, ' ');
    if (!nama) throw new Error('Nama ukuran ke-' + (i + 1) + ' masih kosong.');
    if (sudah[nama.toLowerCase()]) throw new Error('Ukuran "' + nama + '" tertulis dua kali.');
    sudah[nama.toLowerCase()] = true;
    const harga = (v.harga === '' || v.harga === null || v.harga === undefined) ? NaN : Math.round(Number(v.harga));
    if (!(harga >= 0)) throw new Error('Isi harga jual untuk ukuran ' + nama + '.');
    const biaya = (v.biaya === '' || v.biaya === null || v.biaya === undefined) ? 0 : Math.round(Number(v.biaya));
    if (!(biaya >= 0)) throw new Error('Biaya produksi ukuran ' + nama + ' belum benar.');
    const stok = (v.stok === '' || v.stok === null || v.stok === undefined) ? null : Math.floor(Number(v.stok));
    if (stok !== null && !(stok >= 0 && stok <= 1000000)) throw new Error('Stok ukuran ' + nama + ' harus 0 atau lebih, atau dikosongkan.');
    return { nama: nama, harga: harga, biaya: biaya, stok: stok };
  });
}

function ringkasDetailVarian_(dv) {
  let murah = dv[0];
  dv.forEach(function (v) { if (v.harga < murah.harga) murah = v; });
  const terbatas = dv.every(function (v) { return v.stok !== null; });
  return { harga: murah.harga, biaya: murah.biaya,
    stok: terbatas ? dv.reduce(function (a, v) { return a + v.stok; }, 0) : null };
}

/** Tulis detail varian + ringkasan stok ke baris produk (dipanggil saat memegang lock). */
function tulisDetailVarian_(tab, baris, dv) {
  const h = tab.header;
  tab.sh.getRange(baris, h.indexOf('Detail Varian') + 1).setValue(JSON.stringify(dv));
  const r = ringkasDetailVarian_(dv);
  tab.sh.getRange(baris, h.indexOf('Stok') + 1).setValue(r.stok === null ? '' : r.stok);
}

/** Untuk pembeli & staff: tanpa biaya produksi. */
function detailVarianPublik_(dv) {
  return (dv || []).map(function (v) { return { nama: v.nama, harga: v.harga, stok: v.stok }; });
}

function bacaPesanan_() {
  const p = bacaTabel_(SHEET.PESANAN), d = bacaTabel_(SHEET.DETAIL);
  const peta = {}, daftar = [];
  p.rows.forEach(function (r) {
    const o = keObjek_(p.header, r);
    if (!o['ID Pesanan']) return;
    const w = o['Waktu'] instanceof Date ? o['Waktu'] : new Date(o['Waktu']);
    if (isNaN(w.getTime())) return;
    const ps = {
      id: String(o['ID Pesanan']), waktu: w.getTime(), tgl: Utilities.formatDate(w, TZ, 'yyyy-MM-dd'),
      nama: String(o['Nama Pembeli'] || ''), hp: String(o['No. WhatsApp'] || ''),
      cara: String(o['Cara Terima'] || ''), alamat: String(o['Alamat'] || ''), catatan: String(o['Catatan'] || ''),
      status: STATUS_PESANAN.indexOf(String(o['Status'])) > -1 ? String(o['Status']) : 'Baru',
      metode: String(o['Metode Bayar'] || ''),
      bayar: String(o['Status Bayar']) === 'Lunas' ? 'Lunas' : 'Belum bayar',
      waktuBayar: o['Waktu Bayar'] instanceof Date ? o['Waktu Bayar'].getTime() : null,
      oleh: String(o['Diperbarui Oleh'] || ''),
      items: []
    };
    peta[ps.id] = ps;
    daftar.push(ps);
  });
  d.rows.forEach(function (r) {
    const o = keObjek_(d.header, r);
    const ps = peta[String(o['ID Pesanan'])];
    if (!ps) return;
    ps.items.push({
      produkId: String(o['ID Produk'] || ''), nama: String(o['Nama Produk'] || ''), varian: String(o['Varian'] || ''),
      qty: angka_(o['Jumlah']), harga: angka_(o['Harga Satuan']), biaya: angka_(o['Biaya Satuan'])
    });
  });
  daftar.forEach(function (ps) {
    ps.penjualan = 0; ps.biaya = 0; ps.jumlahItem = 0;
    ps.items.forEach(function (it) { ps.penjualan += it.qty * it.harga; ps.biaya += it.qty * it.biaya; ps.jumlahItem += it.qty; });
    ps.laba = ps.penjualan - ps.biaya;
  });
  daftar.sort(function (a, b) { return b.waktu - a.waktu; });
  return daftar;
}

function bacaSetelan_() {
  const set = {};
  SETELAN_AWAL.forEach(function (r) { set[r[0]] = r[1]; });
  const sh = ss_().getSheetByName(SHEET.SETELAN);
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
      if (r[0]) set[String(r[0]).trim()] = String(r[1] === null ? '' : r[1]);
    });
  }
  if (!set.nama_usaha) set.nama_usaha = 'Toko';
  return set;
}

function tautan_() {
  const ss = ss_();
  const url = urlWebApp_();
  const pub = String(bacaSetelan_().url_publik || '');
  const dasar = pub.replace(/index\.html$/i, '');
  return {
    toko: pub,
    admin: pub ? dasar + 'admin.html' : '',
    api: url,
    sheet: ss.getUrl(),
    folderEkspor: folderEkspor_().getUrl(),
    folderFoto: folderFoto_().getUrl()
  };
}

/* =====================================================================
 *  KEAMANAN
 * ===================================================================== */

/**
 * Periksa token sesi. Mengembalikan akun yang masuk.
 * perlu = 'admin' untuk fitur khusus admin.
 */
function cekSesi_(token, perlu) {
  pastikanSkema_();
  const cache = CacheService.getScriptCache();
  const raw = token ? cache.get('sesi_' + token) : null;
  let s = null;
  try { s = raw ? JSON.parse(raw) : null; } catch (e) { s = null; }
  if (!s || !s.id) throw new Error('SESI_HABIS');
  const a = akunSemua_().filter(function (x) { return x.id === s.id; })[0];
  if (!a || a.aktif === false || String(a.versi) !== String(s.v)) throw new Error('SESI_HABIS');
  cache.put('sesi_' + token, raw, SESI_DETIK); // perpanjang
  if (perlu === 'admin' && a.peran !== 'admin') throw new Error('Fitur ini khusus admin.');
  return a;
}

/* ---------- Penyimpanan akun (Script Properties, tidak ikut ke Sheet/Excel) ---------- */

function akunSemua_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('AKUN') || '[]'); } catch (e) { return []; }
}

function simpanAkunSemua_(l) {
  PropertiesService.getScriptProperties().setProperty('AKUN', JSON.stringify(l));
}

function akunPublik_(a) {
  return { id: a.id, nama: a.nama, username: a.username, peran: a.peran, aktif: a.aktif !== false,
    dibuat: a.dibuat || null, terakhirMasuk: a.terakhirMasuk || null };
}

function aturPassword_(a, pw) {
  a.salt = Utilities.getUuid();
  a.hash = hashPassword_(pw, a.salt);
  a.versi = (a.versi || 1) + 1; // sesi lama akun ini otomatis keluar
}

function ubahAkun_(id, fn, diam) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(diam ? 3000 : 20000); } catch (e) { if (diam) return; throw e; }
  try {
    const l = akunSemua_();
    const a = l.filter(function (x) { return x.id === id; })[0];
    if (!a) throw new Error('Akun tidak ditemukan.');
    fn(a);
    simpanAkunSemua_(l);
  } finally {
    lock.releaseLock();
  }
}

/** Dipanggil saat sudah memegang lock (atau dari setup). */
function buatAkun_(d) {
  const l = akunSemua_();
  const username = String(d.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('Username 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.');
  if (l.some(function (x) { return x.username === username; })) throw new Error('Username "' + username + '" sudah dipakai.');
  const peran = d.peran === 'admin' ? 'admin' : 'staff';
  if (peran === 'admin' && l.filter(function (x) { return x.peran === 'admin'; }).length >= MAKS_ADMIN) {
    throw new Error('Admin sudah ' + MAKS_ADMIN + ' orang (batas maksimal). Tambahkan sebagai staff.');
  }
  const pw = String(d.password || '');
  if (pw.length < 8) throw new Error('Password minimal 8 karakter.');
  const a = { id: 'A' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), nama: teks_(d.nama, 60) || username,
    username: username, peran: peran, aktif: true, versi: 1, dibuat: Date.now() };
  aturPassword_(a, pw);
  a.versi = 1;
  l.push(a);
  simpanAkunSemua_(l);
  return a;
}

/** Pastikan kolom & pengaturan terbaru ada (aman dijalankan berulang). */
function pastikanSkema_(paksa) {
  const props = PropertiesService.getScriptProperties();
  const versiLama = Number(props.getProperty('VERSI_SKEMA') || 0);
  if (!paksa && props.getProperty('VERSI_SKEMA') === VERSI_SKEMA) return;
  if (!props.getProperty('SS_ID')) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = ss_();
    const shPr = siapkanSheet_(ss, SHEET.PRODUK, KOLOM.PRODUK);
    formatKolom_(shPr, KOLOM.PRODUK, ['Label', 'Pratinjau', 'Detail Varian'], '@');
    const shP = siapkanSheet_(ss, SHEET.PESANAN, KOLOM.PESANAN);
    formatKolom_(shP, KOLOM.PESANAN, ['Metode Bayar', 'Status Bayar', 'Diperbarui Oleh'], '@');
    formatKolom_(shP, KOLOM.PESANAN, ['Waktu Bayar'], 'dd/mm/yyyy hh:mm');
    const iBayar = shP.getRange(1, 1, 1, shP.getLastColumn()).getValues()[0].map(String).indexOf('Status Bayar') + 1;
    if (iBayar > 0) {
      shP.getRange(2, iBayar, shP.getMaxRows() - 1, 1).setDataValidation(
        SpreadsheetApp.newDataValidation().requireValueInList(STATUS_BAYAR, true).setAllowInvalid(true).build());
    }
    const shS = siapkanSheet_(ss, SHEET.SETELAN, KOLOM.SETELAN);
    tambahKunciSetelan_(shS);
    if (versiLama < 3) isiBawaanKosong_(shS, KONTAK_BAWAAN);
    props.setProperty('VERSI_SKEMA', VERSI_SKEMA);
    segarkanToko_();
  } finally {
    lock.releaseLock();
  }
}

/** Isi nilai bawaan untuk kunci yang barisnya ada tetapi nilainya masih kosong. */
function isiBawaanKosong_(sh, kunci) {
  if (sh.getLastRow() < 2) return;
  const nilai = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  nilai.forEach(function (r, i) {
    const k = String(r[0]);
    if (kunci.indexOf(k) === -1 || String(r[1]).trim() !== '') return;
    const awal = SETELAN_AWAL.filter(function (x) { return x[0] === k; })[0];
    if (awal && awal[1]) sh.getRange(i + 2, 2).setValue(awal[1]);
  });
}

function tambahKunciSetelan_(sh) {
  const ada = sh.getLastRow() > 1
    ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); })
    : [];
  SETELAN_AWAL.forEach(function (r) {
    if (ada.indexOf(r[0]) === -1) sh.appendRow(r);
  });
}

/** Cara bayar yang benar-benar bisa dipakai pembeli. */
function metodeAktif_(set) {
  const l = [];
  if (yaTidak_(set.bayar_qris) && set.qris_url) l.push('qris');
  if (yaTidak_(set.bayar_transfer) && String(set.rekening || '').trim()) l.push('transfer');
  if (yaTidak_(set.bayar_cod)) l.push('cod');
  if (yaTidak_(set.bayar_wa)) l.push('wa');
  return l.length ? l : ['wa'];
}

/* ---------- Permintaan reset password (Script Properties) ---------- */

function bacaPermintaan_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('RESET_PW') || '[]'); } catch (e) { return []; }
}

function simpanPermintaan_(l) {
  PropertiesService.getScriptProperties().setProperty('RESET_PW', JSON.stringify(l));
}

function hapusPermintaan_(username) {
  const l = bacaPermintaan_();
  const sisa = l.filter(function (r) { return r.username !== username; });
  if (sisa.length !== l.length) simpanPermintaan_(sisa);
}

/** Permintaan dari staff yang masih ada & aktif, lengkap dengan id dan nama akun. */
function permintaanAktif_() {
  const akun = akunSemua_();
  return bacaPermintaan_().map(function (r) {
    const a = akun.filter(function (x) { return x.username === r.username && x.peran === 'staff'; })[0];
    return a ? { id: a.id, username: a.username, nama: a.nama, waktu: r.waktu } : null;
  }).filter(Boolean);
}

function produkStaff_(p) {
  return { id: p.id, nama: p.nama, kategori: p.kategori, harga: p.harga, stok: p.stok, varian: p.varian,
    gambar: p.gambar, deskripsi: p.deskripsi, aktif: p.aktif, urutan: p.urutan, label: p.label, pratinjau: p.pratinjau,
    detailVarian: detailVarianPublik_(p.detailVarian) };
}

function hashPassword_(pw, garam) {
  let b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, garam + '|' + pw, Utilities.Charset.UTF_8);
  for (let i = 0; i < 300; i++) b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b);
  return Utilities.base64Encode(b);
}

function buatPassword_() {
  const huruf = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 12; i++) s += huruf.charAt(Math.floor(Math.random() * huruf.length));
  return s;
}

function batasLaju_() {
  const cache = CacheService.getScriptCache();
  const kunci = 'laju_' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(kunci) || 0);
  if (n >= 20) throw new Error('Sedang banyak pesanan masuk. Coba lagi dalam satu menit.');
  cache.put(kunci, String(n + 1), 120);
}

/* =====================================================================
 *  UTILITAS
 * ===================================================================== */

function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function urlWebApp_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

function siapkanSheet_(ss, nama, kolom) {
  let sh = ss.getSheetByName(nama);
  if (!sh) sh = ss.insertSheet(nama);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, kolom.length).setValues([kolom]);
  } else {
    // tambahkan kolom yang hilang di ujung kanan
    const ada = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    kolom.forEach(function (k) {
      if (ada.indexOf(k) === -1) { sh.getRange(1, ada.length + 1).setValue(k); ada.push(k); }
    });
  }
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#eeeeee');
  sh.setFrozenRows(1);
  return sh;
}

function formatKolom_(sh, kolomDefault, namaKolom, format) {
  const header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  namaKolom.forEach(function (n) {
    const i = header.indexOf(n);
    if (i > -1) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat(format);
  });
}

function folderInduk_() {
  const parents = DriveApp.getFileById(ss_().getId()).getParents();
  return parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
}

function folderDenganId_(kunciProp, namaAwal) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(kunciProp);
  if (id) {
    try {
      const f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (e) { /* folder dihapus, buat lagi */ }
  }
  const f = folderInduk_().createFolder(namaAwal + ' - ' + ss_().getName());
  props.setProperty(kunciProp, f.getId());
  return f;
}

function folderFoto_() { return folderDenganId_('FOLDER_FOTO_ID', 'Foto Produk'); }
function folderEkspor_() { return folderDenganId_('FOLDER_EKSPOR_ID', 'Ekspor Excel'); }

function eksporOtomatisAktif_() {
  return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'eksporHarian'; });
}

function bacaTabel_(nama) {
  const sh = ss_().getSheetByName(nama);
  if (!sh) throw new Error('Sheet "' + nama + '" tidak ditemukan. Jalankan setup lagi.');
  const nilai = sh.getDataRange().getValues();
  const header = (nilai.shift() || []).map(String);
  const rows = [], nomor = []; // nomor = nomor baris asli di sheet
  nilai.forEach(function (r, i) {
    if (r.some(function (c) { return c !== '' && c !== null; })) { rows.push(r); nomor.push(i + 2); }
  });
  return { sh: sh, header: header, rows: rows, nomor: nomor };
}

function bacaHeader_(nama) {
  const sh = ss_().getSheetByName(nama);
  return { sh: sh, header: sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) };
}

function keObjek_(header, row) {
  const o = {};
  header.forEach(function (h, i) { o[h] = row[i]; });
  return o;
}

function keBaris_(header, o) {
  return header.map(function (h) { return (h in o) ? o[h] : ''; });
}

function angka_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v === null || v === undefined || v === '') return 0;
  const s = String(v).replace(/[^0-9,\-]/g, '').replace(',', '.');
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}

function yaTidak_(v) {
  if (typeof v === 'boolean') return v;
  return /^(ya|y|true|1|aktif)$/i.test(String(v || '').trim());
}

function teks_(s, maks) {
  return String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maks);
}

function teksPanjang_(s, maks) {
  return String(s === null || s === undefined ? '' : s).replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, maks);
}

/** Cegah teks diperlakukan sebagai rumus di Google Sheet / Excel. */
function aman_(s) {
  s = String(s === null || s === undefined ? '' : s);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function normalHp_(s) {
  let d = String(s || '').replace(/\D/g, '');
  if (d.indexOf('0') === 0) d = '62' + d.slice(1);
  else if (d.indexOf('8') === 0) d = '62' + d;
  return d.length >= 10 && d.length <= 15 ? d : '';
}

function polaTgl_(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : null;
}

function rp_(n) {
  const neg = n < 0;
  const s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + 'Rp' + s;
}

function buatIdPesanan_() {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += huruf.charAt(Math.floor(Math.random() * huruf.length));
  return 'CLX-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + s;
}

function buatIdProduk_() {
  return 'P' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase();
}

function pesanWa_(set, id, baris, total, pembeli) {
  const t = [];
  t.push('Halo ' + set.nama_usaha + ', saya mau pesan:');
  t.push('No. pesanan: *' + id + '*');
  t.push('');
  baris.forEach(function (b, i) {
    t.push((i + 1) + '. ' + b.pr.nama + (b.varian ? ' (' + b.varian + ')' : '') + ' x' + b.qty + ' = ' + rp_(b.qty * b.harga));
  });
  t.push('');
  t.push('*Total: ' + rp_(total) + '*');
  t.push('');
  t.push('Nama: ' + pembeli.nama);
  t.push('Cara terima: ' + pembeli.cara);
  if (pembeli.cara === 'Diantar') t.push('Alamat: ' + pembeli.alamat);
  if (pembeli.catatan) t.push('Catatan: ' + pembeli.catatan);
  t.push('Cara bayar: ' + (METODE_BAYAR[pembeli.bayar] || '-'));
  if (pembeli.bayar === 'qris' || pembeli.bayar === 'transfer') t.push('Bukti bayar saya kirim di chat ini.');
  return t.join('\n');
}
