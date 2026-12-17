/* =========================================================
   AWIM - Service Worker (PWA)
   - Network-First untuk HTML, CSS, JS, dan manifest agar update
     terbaru dari Vercel selalu langsung masuk.
   - TIDAK PERNAH men-cache / mencegat request ke script.google.com
     atau googleusercontent.com (sinkronisasi Google Sheets langsung ke jaringan).
   ========================================================= */
'use strict';

const CACHE_NAME = 'awim-pwa-v1';

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/Style.css',
  '/Script.js',
  '/Modules/Utilitas.js',
  '/Modules/Kriteria.js',
  '/Modules/Penyimpanan.js',
  '/Modules/PanduanTitik.js',
  '/Modules/AksesTim.js',
  '/Modules/Dashboard.js',
  '/Modules/Laporan.js',
  '/Assets/icon-192.png',
  '/Assets/icon-512.png',
  '/Assets/apple-touch-icon.png',
  '/Assets/Logo.png',
  '/Assets/Logo%20TA.png',
  '/Assets/Note.png',
  '/Assets/Group%209.png',
  '/Assets/54b9aaa5-7c72-4211-aaeb-6822b85ffebb.png'
];

// Domain yang WAJIB dilewatkan langsung ke jaringan tanpa cache
function harusBypassJaringan(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  const host = url.hostname.toLowerCase();
  if (
    host === 'script.google.com' ||
    host.endsWith('.script.google.com') ||
    host === 'googleusercontent.com' ||
    host.endsWith('.googleusercontent.com') ||
    host.endsWith('.googleapis.com')
  ) {
    return true;
  }

  // Biarkan video / HTTP Range streaming ditangani browser langsung (penting untuk Safari iOS/iPadOS)
  if (request.headers.has('range') || url.pathname.toLowerCase().endsWith('.mp4')) {
    return true;
  }

  // Hanya tangani aset origin sendiri (+ CDN html5-qrcode untuk cadangan offline)
  if (url.origin !== self.location.origin && host !== 'unpkg.com') {
    return true;
  }

  return false;
}

function adalahKodeAtauDokumen(request, url) {
  if (request.mode === 'navigate') return true;
  const path = url.pathname.toLowerCase();
  return (
    path === '/' ||
    path.endsWith('.html') ||
    path.endsWith('.css') ||
    path.endsWith('.js') ||
    path.endsWith('.json')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(APP_SHELL.map((u) => cache.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }

  // PENTING: Jangan sentuh Google Sheets API, non-GET, maupun video streaming
  if (harusBypassJaringan(request, url)) {
    return;
  }

  // Strategi Network-First untuk HTML / CSS / JS / manifest
  if (adalahKodeAtauDokumen(request, url)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const salinan = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, salinan));
          }
          return response;
        })
        .catch(async () => {
          const exact = await caches.match(request);
          if (exact) return exact;
          const tanpaQuery = await caches.match(request, { ignoreSearch: true });
          if (tanpaQuery) return tanpaQuery;
          if (request.mode === 'navigate') {
            return (await caches.match('/index.html')) || caches.match('/');
          }
          throw new Error('Offline dan aset belum ada di cache');
        })
    );
    return;
  }

  // Untuk aset gambar statis: ambil dari cache bila ada sambil perbarui di latar belakang
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const ambilJaringan = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached);
      return cached || ambilJaringan;
    })
  );
});
