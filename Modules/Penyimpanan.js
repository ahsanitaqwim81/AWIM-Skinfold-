/* =========================================================
   AWIM - Modul Penyimpanan
   Data disimpan di localStorage perangkat, terisolasi per unit QR resmi:
     activeUnit            -> "AWIM-001" | "AWIM-002" | "AWIM-003"
     awim_data_<unitId>    -> { teamName, sesi[], atlet[], pengukuran[], pengaturan{} }
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  const U = A.U;
  const KUNCI_AKTIF = 'activeUnit';
  const KUNCI_AKTIF_LAMA = 'awim_tim_aktif';
  const AWALAN_DATA = 'awim_data_';
  const TOLERANSI_TETAP = 0.1; // perubahan %lemak < 0,1 dianggap "tetap"

  function baca(kunci, bawaan) {
    try {
      const v = localStorage.getItem(kunci);
      return v ? JSON.parse(v) : bawaan;
    } catch (e) {
      return bawaan;
    }
  }

  function tulis(kunci, nilai) {
    try {
      localStorage.setItem(kunci, JSON.stringify(nilai));
    } catch (e) {
      U.toast('Gagal menyimpan data di perangkat ini (penyimpanan penuh atau diblokir).', 'error');
    }
  }

  /**
   * Setiap penyimpanan ke localStorage WAJIB diikuti pemanggilan saveUnitDataToCloud.
   * Tidak ada guard senyap: jika fungsi cloud belum tersedia, tampil peringatan di console.
   */
  function kirimKeCloud(unitId, d) {
    if (!d) return;
    if (!A.Cloud || typeof A.Cloud.jadwalkanSimpan !== 'function') {
      console.warn('AWIM.Cloud belum tersedia (Script.js belum termuat / cache lama). Data hanya tersimpan di localStorage:', unitId);
      return;
    }
    A.Cloud.jadwalkanSimpan(unitId, d);
  }

  // ---------------- Registri 3 Unit Resmi ----------------
  function resmi(unitId) {
    const daftar = A.OFFICIAL_UNITS || {};
    return unitId && Object.prototype.hasOwnProperty.call(daftar, unitId) ? daftar[unitId] : null;
  }

  const Store = {
    bacaData: (unitId) => baca(AWALAN_DATA + unitId, null),
    tulisData: (unitId, data) => tulis(AWALAN_DATA + unitId, data),

    ambilTim(unitId) {
      const def = resmi(unitId);
      if (!def) return null;
      const d = Store.bacaData(unitId);
      const teamName = (d && typeof d.teamName === 'string' && d.teamName.trim())
        ? d.teamName.trim()
        : def.teamName;
      return { unitId: def.unitId, kode: def.unitId, nama: teamName, teamName, alat: [def.unitId] };
    },

    simpanNamaTim(unitId, namaBaru) {
      const def = resmi(unitId);
      if (!def) return null;
      const nama = String(namaBaru || '').trim().replace(/\s+/g, ' ') || def.teamName;
      const d = Store.bacaData(unitId) || { sesi: [], atlet: [], pengukuran: [], pengaturan: {} };
      d.teamName = nama;
      Store.tulisData(unitId, d);
      if (Data.kode === unitId && Data.d) Data.d.teamName = nama;
      kirimKeCloud(unitId, d);
      return Store.ambilTim(unitId);
    },

    getAktif() {
      try {
        const raw = localStorage.getItem(KUNCI_AKTIF);
        const unitId = raw ? String(raw).trim().toUpperCase() : '';
        const def = resmi(unitId);
        return def ? { unitId: def.unitId, kode: def.unitId, alat: def.unitId } : null;
      } catch (e) {
        return null;
      }
    },

    setAktif(unitId) {
      if (!resmi(unitId)) return;
      try {
        localStorage.setItem(KUNCI_AKTIF, unitId);
        localStorage.removeItem(KUNCI_AKTIF_LAMA);
      } catch (e) {
        U.toast('Gagal menyimpan sesi aktif di perangkat ini.', 'error');
      }
    },

    hapusAktif() {
      try {
        localStorage.removeItem(KUNCI_AKTIF);
        localStorage.removeItem(KUNCI_AKTIF_LAMA);
      } catch (e) { /* abaikan */ }
    }
  };

  const urutWaktu = (a, b) =>
    a.tanggal.localeCompare(b.tanggal) || String(a.dibuat).localeCompare(String(b.dibuat));

  // ---------------- Data tim aktif ----------------
  const Data = {
    kode: null,
    d: null,

    get aktif() { return !!this.kode; },

    muat(unitId) {
      const def = resmi(unitId);
      if (!def) { this.tutup(); return null; }
      const d = Store.bacaData(unitId) || {};
      this.kode = unitId;
      this.d = {
        teamName: (typeof d.teamName === 'string' && d.teamName.trim()) ? d.teamName.trim() : def.teamName,
        sesi: d.sesi || [],
        atlet: d.atlet || [],
        pengukuran: d.pengukuran || [],
        pengaturan: d.pengaturan || {}
      };
      return this.d;
    },

    tutup() { this.kode = null; this.d = null; },

    _tundaCloud: 0,

    /**
     * Menjalankan beberapa perubahan sekaligus: semua disimpan ke localStorage,
     * tetapi pengiriman ke Google Sheets ditunda dan dilakukan EKSPLISIT oleh pemanggil
     * (lihat onSimpanUkur di Dashboard.js) sehingga hanya 1 POST per aksi.
     */
    tanpaCloud(fn) {
      this._tundaCloud++;
      try { return fn(); } finally { this._tundaCloud--; }
    },

    simpan() {
      if (!this.kode) return;
      Store.tulisData(this.kode, this.d);
      if (this._tundaCloud > 0) return;
      kirimKeCloud(this.kode, this.d);
    },

    // ----- Sesi -----
    sesi(id) { return this.d.sesi.find((s) => s.id === id) || null; },

    sesiUrut() {
      return [...this.d.sesi].sort((a, b) =>
        b.tanggal.localeCompare(a.tanggal) || String(b.dibuat).localeCompare(String(a.dibuat)));
    },

    tambahSesi(tanggal, label) {
      const s = { id: U.uid('ses'), tanggal, label: label || '', dibuat: new Date().toISOString() };
      this.d.sesi.push(s);
      this.simpan();
      return s;
    },

    hapusSesi(id) {
      this.d.sesi = this.d.sesi.filter((s) => s.id !== id);
      this.d.pengukuran = this.d.pengukuran.filter((p) => p.sesiId !== id);
      this.simpan();
    },

    // ----- Atlet -----
    atlet(id) { return this.d.atlet.find((a) => a.id === id) || null; },

    atletUrut() {
      return [...this.d.atlet].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    },

    tambahAtlet({ nama, gender, tglLahir }) {
      const a = { id: U.uid('atl'), nama, gender, tglLahir: tglLahir || '', dibuat: new Date().toISOString() };
      this.d.atlet.push(a);
      this.simpan();
      return a;
    },

    hapusAtlet(id) {
      this.d.atlet = this.d.atlet.filter((a) => a.id !== id);
      this.d.pengukuran = this.d.pengukuran.filter((p) => p.atletId !== id);
      this.simpan();
    },

    // ----- Pengukuran -----
    pengukuranSesi(sesiId) { return this.d.pengukuran.filter((p) => p.sesiId === sesiId); },

    pengukuranAtletSesi(atletId, sesiId) {
      return this.d.pengukuran.find((p) => p.atletId === atletId && p.sesiId === sesiId) || null;
    },

    /** Simpan pengukuran; satu atlet hanya punya satu data per sesi (ditimpa bila ada). */
    simpanPengukuran(p) {
      const i = this.d.pengukuran.findIndex((x) => x.atletId === p.atletId && x.sesiId === p.sesiId);
      if (i >= 0) {
        p.id = this.d.pengukuran[i].id;
        this.d.pengukuran[i] = p;
      } else {
        this.d.pengukuran.push(p);
      }
      this.simpan();
      return p;
    },

    hapusPengukuran(id) {
      this.d.pengukuran = this.d.pengukuran.filter((p) => p.id !== id);
      this.simpan();
    },

    /** Riwayat pengukuran atlet, urut dari yang terlama. */
    riwayat(atletId) {
      return this.d.pengukuran.filter((p) => p.atletId === atletId).sort(urutWaktu);
    },

    sebelumnya(p) {
      const r = this.riwayat(p.atletId);
      const i = r.findIndex((x) => x.id === p.id);
      return i > 0 ? r[i - 1] : null;
    },

    /** Selisih %lemak terhadap pengukuran sebelumnya. */
    delta(p) {
      const prev = this.sebelumnya(p);
      if (!prev) return null;
      const nilai = p.bodyFat - prev.bodyFat;
      const tren = Math.abs(nilai) < TOLERANSI_TETAP ? 'tetap' : (nilai > 0 ? 'naik' : 'turun');
      return { nilai, prev, tren };
    },

    ringkasanAtlet() {
      return this.atletUrut().map((a) => {
        const r = this.riwayat(a.id);
        const akhir = r[r.length - 1] || null;
        return { atlet: a, akhir, delta: akhir ? this.delta(akhir) : null, jumlahTes: r.length };
      });
    }
  };

  A.Store = Store;
  A.Data = Data;
})(window.AWIM);
