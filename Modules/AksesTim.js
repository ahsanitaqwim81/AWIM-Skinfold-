/* =========================================================
   AWIM - Modul Akses Unit QR (3 Kode Eksklusif)
   Menghubungkan pemindai QR (html5-qrcode + fallback BarcodeDetector),
   form input manual, dan parameter URL (?unit=AWIM-001) ke
   AWIM.validateAndLogin(rawCode) di Script.js.
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  const U = A.U;

  let html5Qr = null;
  let stream = null;
  let timer = null;
  let detector = null;
  let terakhirTolak = 0;

  function linkUnit(unitId) {
    const dasar = location.href.split(/[?#]/)[0];
    return `${dasar}?unit=${encodeURIComponent(unitId)}`;
  }

  function tampilkanErrorForm(pesan) {
    const box = U.$('#kode-error');
    const input = U.$('#input-kode');
    if (box) {
      box.textContent = pesan;
      box.hidden = !pesan;
    }
    if (input) input.classList.toggle('invalid', !!pesan);
  }

  function setStatusScan(teks, error = false) {
    const el = U.$('#scan-status');
    if (!el) return;
    el.textContent = teks;
    el.classList.toggle('scan-error', error);
  }

  // ---------------- Keluar & Salin Link QR ----------------
  function keluar() {
    A.Store.hapusAktif();
    A.Data.tutup();
    if (A.Cloud && A.Cloud.setStatus) A.Cloud.setStatus('', '');
    A.App.perbaruiStatusTim();
    U.toast('Sesi unit ditutup. Silakan pindai atau masukkan kode unit QR lain.', 'info');
    A.App.buka('akses');
  }

  function salinLink() {
    const ak = A.Store.getAktif();
    if (!ak) return;
    U.salin(linkUnit(ak.unitId)).then((ok) => {
      if (ok) U.toast(`Link QR (${ak.unitId}) disalin. Buat QR Code dari tautan ini untuk unit alat.`, 'sukses');
    });
  }

  // ---------------- Edit Nama Tim per Unit ----------------
  function bukaEditNamaTim() {
    if (!A.Data.aktif) return;
    const tim = A.Store.ambilTim(A.Data.kode);
    if (!tim) return;
    U.$('#edit-tim-unit').value = tim.unitId;
    U.$('#edit-tim-nama').value = tim.teamName;
    U.$('#edit-tim-nama').classList.remove('invalid');
    const dlg = U.$('#dlg-edit-tim');
    if (!dlg.open) dlg.showModal();
    U.$('#edit-tim-nama').focus();
    U.$('#edit-tim-nama').select();
  }

  function onSimpanNamaTim(e) {
    e.preventDefault();
    if (!A.Data.aktif) return;
    const input = U.$('#edit-tim-nama');
    const nama = input.value.trim().replace(/\s+/g, ' ');
    if (nama.length < 2) {
      input.classList.add('invalid');
      U.toast('Nama tim minimal 2 karakter.', 'error');
      return;
    }
    const tim = A.Store.simpanNamaTim(A.Data.kode, nama);
    U.$('#dlg-edit-tim').close();
    A.App.perbaruiStatusTim();
    A.Dashboard.render();
    U.toast(`Nama tim ${tim.unitId} diperbarui menjadi "${tim.teamName}".`, 'sukses');
  }

  // ---------------- Cek Parameter URL (?unit=...) ----------------
  function cekURL() {
    const unit = new URLSearchParams(window.location.search).get('unit');
    if (unit == null) return false;
    try {
      history.replaceState(null, '', location.pathname + location.hash);
    } catch (e) { /* abaikan */ }

    const ok = A.validateAndLogin(unit);
    if (!ok) {
      tampilkanErrorForm('Kode QR alat tidak valid / tidak terdaftar');
      A.App.buka('akses');
    }
    return true;
  }

  /**
   * Mengekstrak kode unit dari hasil scan QR (teks polos seperti "AWIM-001"
   * maupun URL penuh seperti "https://awim-skinfold.vercel.app/?unit=AWIM-001").
   */
  function ekstrakUnitDariScan(decodedText) {
    const hasil = A.parseUnitCode ? A.parseUnitCode(decodedText) : null;
    if (hasil) return hasil;
    const raw = String(decodedText || '').trim();
    if (/^https?:\/\//i.test(raw) || raw.includes('?')) {
      try {
        const u = new URL(raw, location.href);
        const param = u.searchParams.get('unit');
        if (param) return param.trim().toUpperCase();
      } catch (e) { /* abaikan */ }
    }
    return raw;
  }

  // ---------------- Pemindai QR (html5-qrcode + fallback BarcodeDetector) ----------------
  function tanganiHasilScan(teks) {
    const sekarang = Date.now();
    const kodeUnit = ekstrakUnitDariScan(teks);
    const ok = A.validateAndLogin(kodeUnit);
    if (ok) {
      hentikanKamera();
      const dlg = U.$('#dlg-scanner');
      if (dlg && dlg.open) dlg.close();
      return;
    }
    if (sekarang - terakhirTolak > 1500) {
      terakhirTolak = sekarang;
      setStatusScan('Kode QR alat tidak valid / tidak terdaftar', true);
    }
  }

  async function bukaScanner() {
    const dlg = U.$('#dlg-scanner');
    const area = U.$('#scan-area');
    const qrReader = U.$('#qr-reader');
    const videoWrap = U.$('#scan-video-wrap');
    if (!dlg.open) dlg.showModal();
    terakhirTolak = 0;

    // 1) Utamakan html5-qrcode (lintas browser: Chrome, Safari/iOS, Firefox, Edge)
    if (typeof window.Html5Qrcode !== 'undefined') {
      area.hidden = false;
      qrReader.hidden = false;
      videoWrap.hidden = true;
      setStatusScan('Meminta izin kamera...');
      try {
        await hentikanKamera();
        html5Qr = new window.Html5Qrcode('qr-reader');
        await html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => tanganiHasilScan(decodedText),
          () => { /* frame tanpa QR */ }
        );
        setStatusScan('Arahkan kamera ke QR Code resmi pada unit alat...');
      } catch (err) {
        setStatusScan(
          `Kamera tidak dapat diakses (${err && err.name ? err.name : 'izin/HTTPS'}). Gunakan "Pindai dari Foto QR" atau masukkan kode manual.`,
          true
        );
      }
      return;
    }

    // 2) Fallback offline: native BarcodeDetector
    if ('BarcodeDetector' in window) {
      area.hidden = false;
      qrReader.hidden = true;
      videoWrap.hidden = false;
      setStatusScan('Meminta izin kamera...');
      try {
        detector = detector || new window.BarcodeDetector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        const video = U.$('#scan-video');
        video.srcObject = stream;
        await video.play();
        setStatusScan('Arahkan kamera ke QR Code resmi pada unit alat...');
        timer = setInterval(async () => {
          try {
            const hasil = await detector.detect(video);
            if (hasil.length) tanganiHasilScan(hasil[0].rawValue);
          } catch (e) { /* frame belum siap */ }
        }, 350);
      } catch (err) {
        setStatusScan(
          `Kamera tidak dapat diakses (${err.name || 'error'}). Gunakan "Pindai dari Foto QR" atau masukkan kode manual.`,
          true
        );
      }
      return;
    }

    area.hidden = true;
    setStatusScan(
      'Pemindai kamera tidak tersedia di browser ini. Pindai QR dengan kamera bawaan HP (?unit=...), atau masukkan kode unit secara manual.'
    );
  }

  async function hentikanKamera() {
    clearInterval(timer);
    timer = null;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (html5Qr) {
      const inst = html5Qr;
      html5Qr = null;
      try {
        if (inst.isScanning) await inst.stop();
      } catch (e) { /* abaikan */ }
      try {
        inst.clear();
      } catch (e) { /* abaikan */ }
    }
  }

  async function pindaiFoto(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;

    if (typeof window.Html5Qrcode !== 'undefined') {
      try {
        await hentikanKamera();
        const reader = new window.Html5Qrcode('qr-reader');
        const decodedText = await reader.scanFile(file, false);
        try { reader.clear(); } catch (err) { /* abaikan */ }
        tanganiHasilScan(decodedText);
        return;
      } catch (err) {
        setStatusScan('QR Code tidak ditemukan pada foto. Coba foto yang lebih jelas atau masukkan kode manual.', true);
        return;
      }
    }

    if ('BarcodeDetector' in window) {
      try {
        detector = detector || new window.BarcodeDetector({ formats: ['qr_code'] });
        const bmp = await createImageBitmap(file);
        const hasil = await detector.detect(bmp);
        if (hasil.length) tanganiHasilScan(hasil[0].rawValue);
        else setStatusScan('QR Code tidak ditemukan pada foto. Coba foto yang lebih jelas.', true);
      } catch (err) {
        setStatusScan('Gagal membaca foto QR. Gunakan kode manual.', true);
      }
      return;
    }

    setStatusScan('Browser ini belum mendukung pembacaan QR dari foto. Gunakan kode manual.', true);
  }

  // ---------------- Inisialisasi ----------------
  function init() {
    U.$('#form-kode').addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = U.$('#input-kode').value;
      const ok = A.validateAndLogin(raw);
      if (!ok) tampilkanErrorForm('Kode QR alat tidak valid / tidak terdaftar');
    });

    U.$('#input-kode').addEventListener('input', () => tampilkanErrorForm(''));
    U.$('#form-edit-tim').addEventListener('submit', onSimpanNamaTim);
    U.$('#dlg-scanner').addEventListener('close', hentikanKamera);
    U.$('#scan-file').addEventListener('change', pindaiFoto);
  }

  A.Akses = {
    init,
    keluar,
    cekURL,
    ekstrakUnitDariScan,
    tanganiHasilScan,
    bukaScanner,
    hentikanKamera,
    salinLink,
    linkUnit,
    bukaEditNamaTim
  };
})(window.AWIM);
