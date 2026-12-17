/* =========================================================
   AWIM - Script Utama
   1) RUMUS INTI (dipertahankan dari versi awal):
      - Body Density Jackson & Pollock 4-site
      - % Lemak tubuh rumus Siri
   2) Bootstrap aplikasi & router tampilan (publik / dashboard).
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  // ================= KONFIGURASI GOOGLE SHEETS WEB APP API =================
  const GSHEET_API_URL = 'https://script.google.com/macros/s/AKfycbzWb86nYWFnXnYr0j_2CDNFaX-i8HDy91TAGYQeuVyylLsfCJRTLE6zhrHkHgxyVS-nfg/exec';

  // ================= DAFTAR 3 KODE QR RESMI (WHITELIST) =================
  const OFFICIAL_UNITS = {
    'AWIM-001': { unitId: 'AWIM-001', teamName: 'Tim Unit 01' },
    'AWIM-002': { unitId: 'AWIM-002', teamName: 'Tim Unit 02' },
    'AWIM-003': { unitId: 'AWIM-003', teamName: 'Tim Unit 03' }
  };

  /**
   * Mengekstrak kode unit dari teks polos ("AWIM-001") atau URL penuh
   * (misal "https://awim-skinfold.vercel.app/?unit=AWIM-001").
   * Mengembalikan unitId resmi jika terdaftar di OFFICIAL_UNITS, atau null jika tidak valid.
   */
  function parseUnitCode(rawCode) {
    const teks = String(rawCode == null ? '' : rawCode).trim();
    if (!teks) return null;

    let kandidat = teks;
    if (/^(https?:|file:|\/\/)/i.test(teks) || /[?&]unit=/i.test(teks)) {
      try {
        const base = typeof location !== 'undefined' && location.href ? location.href : 'http://localhost/';
        const url = new URL(teks, base);
        const paramUnit = url.searchParams.get('unit');
        if (paramUnit != null) {
          kandidat = paramUnit.trim();
        } else if (url.hash && /[?&]unit=/i.test(url.hash)) {
          const hashQuery = url.hash.slice(url.hash.indexOf('?'));
          kandidat = (new URLSearchParams(hashQuery).get('unit') || '').trim();
        } else {
          kandidat = '';
        }
      } catch (e) {
        return null;
      }
    }

    const kode = kandidat.trim().toUpperCase();
    return Object.prototype.hasOwnProperty.call(OFFICIAL_UNITS, kode) ? kode : null;
  }

  A.GSHEET_API_URL = GSHEET_API_URL;
  A.OFFICIAL_UNITS = OFFICIAL_UNITS;
  A.parseUnitCode = parseUnitCode;

  // ================= RUMUS INTI =================
  /**
   * BODY DENSITY (Jackson & Pollock 4-site)
   * BD = 1.096095 - 0.0006952(S) + 0.0000011(S^2) - 0.0000714(Umur)
   * S  = abdomen + anterior suprailiac + triceps + thigh (mm)
   */
  function bodyDensityJP4(S, age) {
    return 1.096095 -
      0.0006952 * S +
      0.0000011 * (S * S) -
      0.0000714 * age;
  }

  /**
   * SIRI
   * %Lemak = (4.95 / BD - 4.50) * 100
   */
  function siri(bodyDensity) {
    return ((4.95 / bodyDensity) - 4.5) * 100;
  }

  /**
   * Menghitung komposisi tubuh lengkap.
   * FM (Fat Mass) dan FFM (Fat-Free Mass) memakai berat badan aktual subjek.
   */
  function hitungKomposisi({ umur, beratBadan, abdomen, suprailiac, triceps, thigh }) {
    // Jumlah 4 titik skinfold
    const S = abdomen + suprailiac + triceps + thigh;
    const bodyDensity = bodyDensityJP4(S, umur);
    const rawBf = siri(bodyDensity);
    // Bulatkan %BF ke 2 desimal agar angka tampilan & klasifikasi kategori selalu selaras
    const bodyFat = Math.round(rawBf * 100) / 100;
    const fatMass = (bodyFat / 100) * beratBadan;
    const fatFreeMass = beratBadan - fatMass;
    return { S, bodyDensity, bodyFat, fatMass, fatFreeMass };
  }

  A.Rumus = { bodyDensityJP4, siri, hitungKomposisi };

  // Jalankan bootstrap hanya di browser (memudahkan pengujian rumus di Node).
  if (typeof document === 'undefined' || !document.getElementById('view-publik')) return;

  const U = A.U;

  // ================= SINKRONISASI CLOUD (GOOGLE SHEETS) =================
  const syncQueues = {};

  function setSyncStatus(state, teks) {
    const el = U.$('#sync-status');
    if (!el) return;
    if (!teks) {
      el.hidden = true;
      el.textContent = '';
      el.className = 'sync-status';
      return;
    }
    el.hidden = false;
    el.textContent = teks;
    el.className = `sync-status sync-${state}`;
  }

  function normalisasiDataCloud(rawData, teamName) {
    let d = rawData;
    if (typeof d === 'string' && d.trim()) {
      try { d = JSON.parse(d); } catch (e) { d = null; }
    }
    if (d && typeof d === 'object' && !Array.isArray(d)) {
      return {
        teamName,
        sesi: Array.isArray(d.sesi) ? d.sesi : [],
        atlet: Array.isArray(d.atlet) ? d.atlet : [],
        pengukuran: Array.isArray(d.pengukuran) ? d.pengukuran : [],
        pengaturan: d.pengaturan && typeof d.pengaturan === 'object' ? d.pengaturan : {}
      };
    }
    if (Array.isArray(d) && d.length === 1 && d[0] && typeof d[0] === 'object' &&
        (Array.isArray(d[0].atlet) || Array.isArray(d[0].sesi))) {
      return normalisasiDataCloud(d[0], teamName);
    }
    return {
      teamName,
      sesi: [],
      atlet: [],
      pengukuran: [],
      pengaturan: {}
    };
  }

  /**
   * Memuat data tim & atlet dari Google Sheets Web App berdasarkan unitId.
   * Jika gagal/offline, tetap mempertahankan data cadangan dari localStorage.
   */
  async function loadUnitDataFromCloud(unitId) {
    if (!unitId || !Object.prototype.hasOwnProperty.call(OFFICIAL_UNITS, unitId)) {
      return { ok: false, offline: false };
    }
    if (A.Data.kode === unitId) setSyncStatus('loading', 'Memuat dari cloud...');

    try {
      const resp = await fetch(`${GSHEET_API_URL}?unitId=${encodeURIComponent(unitId)}`, {
        method: 'GET',
        cache: 'no-store'
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();

      if (json && json.status === 'ok') {
        const def = OFFICIAL_UNITS[unitId];
        const timLokal = A.Store.ambilTim(unitId);
        const teamName = (typeof json.teamName === 'string' && json.teamName.trim())
          ? json.teamName.trim()
          : (timLokal ? timLokal.teamName : def.teamName);
        const normalized = normalisasiDataCloud(json.data, teamName);

        // Perbarui cache localStorage untuk unit ini saja
        A.Store.tulisData(unitId, normalized);

        // Perbarui state & tampilan dashboard hanya jika unit ini masih aktif
        if (A.Data.kode === unitId) {
          A.Data.muat(unitId);
          App.perbaruiStatusTim();
          A.Dashboard.render();
          setSyncStatus('saved', 'Tersimpan');
        }
        return { ok: true, data: normalized };
      }

      if (A.Data.kode === unitId) setSyncStatus('offline', 'Offline (cache lokal)');
      return { ok: false, offline: false };
    } catch (err) {
      // Fallback aman ke cache localStorage bila offline atau endpoint gagal
      if (A.Data.kode === unitId) setSyncStatus('offline', 'Offline (cache lokal)');
      return { ok: false, offline: true, error: err };
    }
  }

  /**
   * Menyimpan data tim & atlet unit tertentu ke Google Sheets Web App API.
   * Menggunakan Content-Type text/plain agar bebas CORS preflight di Apps Script.
   */
  async function saveUnitDataToCloud(unitId, teamName, data) {
    if (!unitId || !Object.prototype.hasOwnProperty.call(OFFICIAL_UNITS, unitId)) {
      return { ok: false };
    }
    if (A.Data.kode === unitId) setSyncStatus('saving', 'Menyimpan ke cloud...');

    try {
      console.log('Mengirim ke Google Sheets:', unitId);
      console.log('POST KE GSHEET JALAN');
      const resp = await fetch(GSHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ unitId, teamName, data })
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      let json = null;
      try { json = await resp.json(); } catch (e) { json = { status: 'ok' }; }

      if (json && json.status && json.status !== 'ok') {
        throw new Error(json.message || 'Cloud save error');
      }

      if (A.Data.kode === unitId) setSyncStatus('saved', 'Tersimpan');
      return { ok: true, response: json };
    } catch (err) {
      console.error('Gagal kirim ke Google Sheets:', err);
      if (A.Data.kode === unitId) setSyncStatus('offline', 'Tersimpan lokal (offline)');
      return { ok: false, offline: true, error: err };
    }
  }

  /**
   * Dipanggil SETIAP KALI data unit disimpan ke localStorage.
   * Langsung memanggil saveUnitDataToCloud (tanpa debounce). Request per unit diantrikan
   * berurutan agar versi data terbaru selalu tiba terakhir di Google Sheets.
   */
  function jadwalkanSimpanCloud(unitId, fullData) {
    if (!unitId || !fullData) return Promise.resolve({ ok: false });
    const def = OFFICIAL_UNITS[unitId];
    if (!def) return Promise.resolve({ ok: false });
    const teamName = (typeof fullData.teamName === 'string' && fullData.teamName.trim())
      ? fullData.teamName.trim()
      : def.teamName;
    // Snapshot data saat ini (salinan) agar tidak berubah sebelum request benar-benar dikirim
    const payload = JSON.parse(JSON.stringify({
      sesi: Array.isArray(fullData.sesi) ? fullData.sesi : [],
      atlet: Array.isArray(fullData.atlet) ? fullData.atlet : [],
      pengukuran: Array.isArray(fullData.pengukuran) ? fullData.pengukuran : [],
      pengaturan: fullData.pengaturan && typeof fullData.pengaturan === 'object' ? fullData.pengaturan : {}
    }));

    const sebelumnya = syncQueues[unitId] || Promise.resolve();
    const berikutnya = sebelumnya.then(() => saveUnitDataToCloud(unitId, teamName, payload));
    syncQueues[unitId] = berikutnya.catch(() => { /* error sudah dicatat di saveUnitDataToCloud */ });
    return berikutnya;
  }

  A.Cloud = {
    url: GSHEET_API_URL,
    load: loadUnitDataFromCloud,
    save: saveUnitDataToCloud,
    jadwalkanSimpan: jadwalkanSimpanCloud,
    setStatus: setSyncStatus
  };
  A.loadUnitDataFromCloud = loadUnitDataFromCloud;
  A.saveUnitDataToCloud = saveUnitDataToCloud;
  window.loadUnitDataFromCloud = loadUnitDataFromCloud;
  window.saveUnitDataToCloud = saveUnitDataToCloud;

  /**
   * Validasi & login eksklusif 3 kode QR resmi (AWIM-001, AWIM-002, AWIM-003).
   * Mendukung teks polos maupun URL berparameter (?unit=AWIM-001).
   */
  function validateAndLogin(rawCode) {
    const unitId = parseUnitCode(rawCode);
    if (!unitId) {
      U.toast('Kode QR alat tidak valid / tidak terdaftar', 'error');
      return false;
    }

    const tim = A.Store.ambilTim(unitId);
    A.Store.setAktif(unitId);
    A.Data.muat(unitId);
    A.Dashboard.reset();
    App.perbaruiStatusTim();

    const errBox = U.$('#kode-error');
    if (errBox) {
      errBox.hidden = true;
      errBox.textContent = '';
    }
    const inputKode = U.$('#input-kode');
    if (inputKode) {
      inputKode.value = '';
      inputKode.classList.remove('invalid');
    }

    U.toast(`Berhasil masuk ke ${tim.teamName} (${unitId}).`, 'sukses');
    App.buka('dashboard');

    // Sinkronkan data terbaru unit ini dari Google Sheets (tetap aman bila offline)
    loadUnitDataFromCloud(unitId);
    return true;
  }

  A.validateAndLogin = validateAndLogin;
  window.validateAndLogin = validateAndLogin;

  // ================= ROUTER & STATUS =================
  const App = {
    route() {
      const id = decodeURIComponent((location.hash || '#beranda').slice(1)) || 'beranda';
      const pub = U.$('#view-publik');
      const dash = U.$('#view-dashboard');
      let target = document.getElementById(id);
      let keDash = id === 'dashboard' || (target && dash.contains(target));

      if (keDash && !A.Data.aktif) {
        U.toast('Masuk ke tim terlebih dahulu melalui QR Code alat atau kode tim.', 'info');
        history.replaceState(null, '', '#akses');
        target = U.$('#akses');
        keDash = false;
      }

      pub.hidden = keDash;
      dash.hidden = !keDash;
      if (keDash) A.Dashboard.render();

      U.$$('.nav-menu a').forEach((a) => {
        const aktif = a.getAttribute('href') === `#${id}`;
        a.classList.toggle('aktif', aktif);
        if (aktif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      App.tutupMenu();

      requestAnimationFrame(() => {
        if (id === 'dashboard' || id === 'beranda') window.scrollTo({ top: 0, behavior: 'smooth' });
        else if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },

    buka(id) {
      if (location.hash === `#${id}`) App.route();
      else location.hash = `#${id}`;
    },

    perbaruiStatusTim() {
      const ak = A.Data.aktif ? A.Store.getAktif() : null;
      const tim = ak ? A.Store.ambilTim(ak.unitId) : null;
      const badge = U.$('#tim-badge');
      badge.hidden = !tim;
      U.$('#nav-akses').hidden = !!tim;
      U.$('#nav-dashboard').hidden = !tim;
      U.$('#akses-aktif').hidden = !tim;
      if (tim) {
        badge.textContent = `${tim.teamName} · ${tim.unitId}`;
        badge.title = `Unit aktif: ${tim.unitId} (${tim.teamName})`;
        U.$('#akses-aktif-nama').textContent = tim.teamName;
        U.$('#akses-aktif-meta').textContent = `Unit QR Aktif: ${tim.unitId}`;
      }
    },

    tutupMenu() {
      U.$('#nav-menu').classList.remove('buka');
      U.$('#nav-toggle').setAttribute('aria-expanded', 'false');
    }
  };

  A.App = App;

  // ================= AKSI GLOBAL (data-aksi) =================
  function onAksi(e) {
    const el = e.target.closest('[data-aksi]');
    if (!el) return;
    const aksi = el.dataset.aksi;
    switch (aksi) {
      case 'buka-scanner':
        A.Akses.bukaScanner();
        break;
      case 'edit-nama-tim':
        A.Akses.bukaEditNamaTim();
        break;
      case 'keluar':
        if (window.confirm('Keluar dan ganti unit QR? Data unit ini tetap tersimpan aman di perangkat.')) {
          A.Akses.keluar();
        }
        break;
      case 'salin-link':
        A.Akses.salinLink();
        break;
      case 'info-titik':
        e.preventDefault();
        A.Panduan.dialog(el.dataset.titik);
        break;
      case 'ke-kode':
        U.$('#dlg-scanner').close();
        if (A.Data.aktif) {
          U.toast('Keluar dari tim aktif terlebih dahulu untuk berpindah tim.', 'info');
          break;
        }
        App.buka('akses');
        setTimeout(() => U.$('#input-kode').focus({ preventScroll: true }), 450);
        break;
      case 'tutup-dialog': {
        const dlg = el.closest('dialog');
        if (dlg) dlg.close();
        break;
      }
      default:
        break;
    }
  }

  // ================= INTRO / SPLASH SCREEN =================
  let introDimulai = false;
  function initIntro() {
    if (introDimulai) return;
    introDimulai = true;

    const overlay = U.$('#intro-overlay');
    const video = U.$('#intro-video');
    if (!overlay) return;

    document.body.classList.add('intro-active');

    let selesai = false;
    let fallbackTimer = null;

    function tutupIntro() {
      if (selesai) return;
      selesai = true;
      clearTimeout(fallbackTimer);
      document.body.classList.remove('intro-active');
      overlay.classList.add('fade-out');
      if (video && !video.paused) {
        try { video.pause(); } catch (e) { /* abaikan */ }
      }
      setTimeout(() => {
        if (overlay.parentNode) overlay.remove();
      }, 650);
    }

    // Timer pengaman 4 detik jika autoplay diblokir atau video tidak memicu event ended
    fallbackTimer = setTimeout(tutupIntro, 4000);

    // Klik layar overlay untuk langsung melewati intro
    overlay.addEventListener('click', tutupIntro);

    if (video) {
      video.muted = true;
      video.addEventListener('ended', tutupIntro, { once: true });
      video.addEventListener('error', tutupIntro, { once: true });

      const janjiPutar = video.play();
      if (janjiPutar && typeof janjiPutar.catch === 'function') {
        janjiPutar.catch(() => {
          // Autoplay diblokir browser: fallback 4 detik atau klik pengguna akan menutup overlay
        });
      }
    }
  }

  document.addEventListener('DOMContentLoaded', initIntro, { once: true });
  if (document.readyState === 'complete') initIntro();

  // ================= INISIALISASI =================
  function init() {
    A.Kriteria.render('#kriteria-tabel');
    A.Panduan.init();
    A.Akses.init();
    A.Dashboard.init();
    A.Laporan.init();

    // Pulihkan sesi unit aktif (hanya jika termasuk 3 kode resmi)
    const ak = A.Store.getAktif();
    if (ak && A.Store.ambilTim(ak.unitId)) {
      A.Data.muat(ak.unitId);
    } else {
      A.Store.hapusAktif();
    }
    App.perbaruiStatusTim();

    document.addEventListener('click', onAksi);
    window.addEventListener('hashchange', App.route);

    // Tutup dialog saat klik area gelap di luar kotak
    U.$$('dialog').forEach((dlg) => dlg.addEventListener('click', (e) => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      const luar = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (luar) dlg.close();
    }));

    // Menu mobile
    U.$('#nav-toggle').addEventListener('click', () => {
      const buka = U.$('#nav-menu').classList.toggle('buka');
      U.$('#nav-toggle').setAttribute('aria-expanded', String(buka));
    });

    // Auto-login via parameter URL (?unit=AWIM-001 / AWIM-002 / AWIM-003) saat halaman selesai dimuat
    const tanganiAutoLoginURL = () => {
      const unitParam = new URLSearchParams(window.location.search).get('unit');
      if (unitParam != null) {
        try {
          history.replaceState(null, '', window.location.pathname + window.location.hash);
        } catch (e) { /* abaikan */ }

        const validUnit = parseUnitCode(unitParam);
        if (validUnit) {
          validateAndLogin(validUnit);
        } else {
          U.toast('Kode QR alat tidak valid / tidak terdaftar', 'error');
          const box = U.$('#kode-error');
          if (box) {
            box.textContent = 'Kode QR alat tidak valid / tidak terdaftar';
            box.hidden = false;
          }
          App.buka('akses');
        }
        return;
      }

      App.route();
      if (A.Data.aktif) loadUnitDataFromCloud(A.Data.kode);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', tanganiAutoLoginURL, { once: true });
    } else {
      tanganiAutoLoginURL();
    }

    // Daftarkan Service Worker PWA saat halaman selesai dimuat
    const daftarkanSW = () => {
      if (!('serviceWorker' in navigator)) return;
      const aman = window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      if (!aman) return;
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => console.log('Service Worker AWIM aktif:', reg.scope))
        .catch((err) => console.warn('Gagal mendaftarkan Service Worker:', err));
    };

    if (document.readyState === 'complete') {
      daftarkanSW();
    } else {
      window.addEventListener('load', daftarkanSW, { once: true });
    }
  }

  init();
})(window.AWIM);
