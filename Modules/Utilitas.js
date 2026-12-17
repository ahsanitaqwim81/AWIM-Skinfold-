/* =========================================================
   AWIM - Modul Utilitas
   Fungsi bantu umum: DOM, format angka/tanggal, toast.
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  const U = {};

  U.$ = (sel, root = document) => root.querySelector(sel);
  U.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  U.esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  U.uid = (awalan = 'id') =>
    `${awalan}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  /** Format angka gaya Indonesia (koma desimal). */
  U.angka = (v, desimal = 1) => {
    if (v == null || !isFinite(v)) return '-';
    return Number(v).toLocaleString('id-ID', {
      minimumFractionDigits: desimal,
      maximumFractionDigits: desimal
    });
  };

  /** Membaca nilai input angka (mendukung koma desimal). */
  U.angkaInput = (el) => {
    const v = String(el.value).trim().replace(',', '.');
    return v === '' ? NaN : Number(v);
  };

  // ---------- Tanggal (format ISO lokal YYYY-MM-DD) ----------
  U.keIso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  U.dariIso = (iso) => {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, m - 1, d);
  };

  U.isoHariIni = () => U.keIso(new Date());

  U.geserHari = (iso, n) => {
    const d = U.dariIso(iso);
    d.setDate(d.getDate() + n);
    return U.keIso(d);
  };

  U.tglPanjang = (iso) => iso
    ? U.dariIso(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : '-';

  U.tglSedang = (iso) => iso
    ? U.dariIso(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    : '-';

  U.tglPendek = (iso) => iso
    ? U.dariIso(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
    : '-';

  U.hitungUmur = (lahirIso, padaIso) => {
    if (!lahirIso) return null;
    const l = U.dariIso(lahirIso);
    const p = padaIso ? U.dariIso(padaIso) : new Date();
    let umur = p.getFullYear() - l.getFullYear();
    const m = p.getMonth() - l.getMonth();
    if (m < 0 || (m === 0 && p.getDate() < l.getDate())) umur--;
    return umur;
  };

  /** Teks & gaya untuk selisih (delta) persentase lemak. */
  U.infoDelta = (d) => {
    if (!d) return null;
    const tanda = d.nilai > 0 ? '+' : (d.nilai < 0 ? '−' : '±');
    const peta = { naik: ['▲', 'Naik'], turun: ['▼', 'Turun'], tetap: ['●', 'Tetap'] };
    return {
      teks: `${tanda}${U.angka(Math.abs(d.nilai), 2)}`,
      simbol: peta[d.tren][0],
      label: peta[d.tren][1],
      cls: d.tren
    };
  };

  /** Notifikasi singkat di pojok layar. */
  U.toast = (pesan, tipe = 'info', durasi = 3800) => {
    const area = document.getElementById('toast-area');
    if (!area) { window.alert(pesan); return; }
    const t = document.createElement('div');
    t.className = `toast toast-${tipe}`;
    t.setAttribute('role', tipe === 'error' ? 'alert' : 'status');
    t.textContent = pesan;
    area.appendChild(t);
    requestAnimationFrame(() => t.classList.add('tampil'));
    setTimeout(() => {
      t.classList.remove('tampil');
      setTimeout(() => t.remove(), 300);
    }, durasi);
  };

  U.salin = async (teks) => {
    try {
      await navigator.clipboard.writeText(teks);
      return true;
    } catch (e) {
      window.prompt('Salin tautan berikut:', teks);
      return false;
    }
  };

  A.U = U;
})(window.AWIM);
