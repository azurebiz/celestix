/*
 * Service worker toko: menyimpan kerangka halaman (HTML, huruf, logo) di HP pembeli
 * supaya kunjungan berikutnya langsung terbuka, termasuk saat sinyal lemah.
 * Data toko (menu, harga, stok) TIDAK disimpan di sini; halaman menyimpannya sendiri
 * dan selalu meminta versi terbaru ke server. Pesanan selalu langsung ke server.
 *
 * Setelah mengubah file di GitHub, naikkan VERSI agar cache lama dibersihkan.
 * Awalan 'celestix-' sengaja berbeda dari toko lain di alamat github.io yang sama,
 * supaya pembersihan cache toko ini tidak menghapus cache toko lain (dan sebaliknya).
 */
var VERSI = 'celestix-2026-12-21a';
// Hanya file kecil yang wajib ada. Huruf & logo disimpan saat pertama dipakai,
// jadi pembeli dengan mode hemat data tidak ikut mengunduh huruf web.
var INTI = ['./', 'index.html', 'config.js'];
var TUNGGU_JARINGAN = 3500; // ms; lewat dari ini, pakai salinan tersimpan dulu

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) {
    return Promise.all(INTI.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nama) {
    return Promise.all(nama.filter(function (n) { return n !== VERSI && n.indexOf('celestix-') === 0; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;                 // pesanan & API (POST) tidak disentuh
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;  // foto Drive & server toko tidak disentuh
  if (/\/(fonts|gambar)\//.test(url.pathname)) { e.respondWith(cacheDulu(req)); return; }
  if (req.mode === 'navigate' || /(\/|\.html|\.js|\.webmanifest)$/.test(url.pathname)) {
    e.respondWith(jaringanDulu(req));
  }
});

/** Huruf & logo jarang berubah: ambil dari simpanan, unduh hanya bila belum ada. */
function cacheDulu(req) {
  return caches.open(VERSI).then(function (c) {
    return c.match(req).then(function (ada) {
      return ada || fetch(req).then(function (res) {
        if (res && res.ok) c.put(req, res.clone());
        return res;
      });
    });
  });
}

/**
 * Halaman: coba versi terbaru dari internet. Bila lebih dari TUNGGU_JARINGAN
 * atau gagal, tampilkan salinan tersimpan; salinan diperbarui di belakang layar.
 */
function jaringanDulu(req) {
  return caches.open(VERSI).then(function (c) {
    var simpanan = function () {
      return c.match(req, { ignoreSearch: true }).then(function (r) { return r || jaringan; });
    };
    var jaringan = fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') c.put(req, res.clone());
      return res;
    });
    var waktuHabis = new Promise(function (ok) { setTimeout(ok, TUNGGU_JARINGAN); }).then(simpanan);
    return Promise.race([jaringan.catch(simpanan), waktuHabis]);
  });
}
