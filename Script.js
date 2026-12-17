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

  // ================= DAFTAR 3 KODE QR RESMI (WHITELIST) =================
  const OFFICIAL_UNITS = {
    'AWIM-001': { unitId: 'AWIM-001', teamName: 'Tim Unit 01' },
    'AWIM-002': { unitId: 'AWIM-002', teamName: 'Tim Unit 02' },
    'AWIM-003': { unitId: 'AWIM-003', teamName: 'Tim Unit 03' }
  };

  /**
   * Mengekstrak kode unit dari teks polos ("AWIM-001") atau URL ("https://.../?unit=AWIM-001").
   * Mengembalikan unitId resmi jika terdaftar di OFFICIAL_UNITS, atau null jika tidak valid.
   */
  function parseUnitCode(rawCode) {
    const teks = String(rawCode == null ? '' : rawCode).trim();
    if (!teks) return null;

    let kandidat = teks;
    if (/^(https?:|file:)/i.test(teks) || /[?&]unit=/i.test(teks)) {
      try {
        const base = typeof location !== 'undefined' && location.href ? location.href : 'http://localhost/';
        const url = new URL(teks, base);
        kandidat = (url.searchParams.get('unit') || '').trim();
      } catch (e) {
        return null;
      }
    }

    const kode = kandidat.trim().toUpperCase();
    return Object.prototype.hasOwnProperty.call(OFFICIAL_UNITS, kode) ? kode : null;
  }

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
    const bodyFat = siri(bodyDensity);
    const fatMass = (bodyFat / 100) * beratBadan;
    const fatFreeMass = beratBadan - fatMass;
    return { S, bodyDensity, bodyFat, fatMass, fatFreeMass };
  }

  A.Rumus = { bodyDensityJP4, siri, hitungKomposisi };

  // Jalankan bootstrap hanya di browser (memudahkan pengujian rumus di Node).
  if (typeof document === 'undefined' || !document.getElementById('view-publik')) return;

  const U = A.U;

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
    if (ak && A.Store.ambilTim(ak.unitId)) A.Data.muat(ak.unitId);
    else A.Store.hapusAktif();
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

    // Cek otomatis ?unit=... saat halaman dibuka (hasil scan kamera HP bawaan)
    if (!A.Akses.cekURL()) {
      App.route();
    }
  }

  init();
})(window.AWIM);
