/* =========================================================
   AWIM - Modul Dashboard Tim
   Kalender tes fleksibel, sesi tes, input pengukuran
   (re-test / atlet baru), daftar atlet + delta, riwayat.
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  const U = A.U;
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const JK = { male: 'Pria', female: 'Wanita' };

  const st = { sesiAktif: null, tahun: 0, bulan: 0, tglDipilih: null };

  const mode = () => U.$('input[name="mode-atlet"]:checked').value;

  // =================== RENDER UTAMA ===================
  function reset() {
    const d = new Date();
    st.sesiAktif = null;
    st.tahun = d.getFullYear();
    st.bulan = d.getMonth();
    st.tglDipilih = U.isoHariIni();
    U.$('#sesi-tanggal').value = st.tglDipilih;
    U.$('#hasil-ukur').hidden = true;
    U.$('#form-ukur').reset();
  }

  function render() {
    if (!A.Data.aktif) return;
    if (!st.sesiAktif || !A.Data.sesi(st.sesiAktif)) {
      const s = A.Data.sesiUrut()[0];
      st.sesiAktif = s ? s.id : null;
      if (s) sinkronKalender(s.tanggal);
    }
    renderHeader();
    renderStat();
    renderKalender();
    renderDaftarSesi();
    renderSelectSesi();
    renderSelectAtlet();
    terapkanMode();
    renderTabelAtlet();
    A.Laporan.renderSelect(st.sesiAktif);
  }

  function renderHeader() {
    const tim = A.Store.ambilTim(A.Data.kode);
    U.$('#dash-nama-tim').textContent = tim ? tim.teamName : '-';
    U.$('#dash-kode').textContent = A.Data.kode || '-';
    U.$('#dash-alat').textContent = A.Data.kode || '-';
    const unitBadge = U.$('#dash-unit-badge');
    if (unitBadge) unitBadge.textContent = A.Data.kode || '-';
  }

  function renderStat() {
    const ring = A.Data.ringkasanAtlet();
    const dites = ring.filter((r) => r.akhir);
    const rata = dites.length ? dites.reduce((s, r) => s + r.akhir.bodyFat, 0) / dites.length : null;
    const terakhir = A.Data.d.pengukuran.reduce((m, p) => (p.tanggal > m ? p.tanggal : m), '');
    const turun = dites.filter((r) => r.delta && r.delta.tren === 'turun').length;
    const naik = dites.filter((r) => r.delta && r.delta.tren === 'naik').length;
    const kartu = (label, nilai, ket) =>
      `<div class="stat"><span>${label}</span><strong>${nilai}</strong><small>${ket}</small></div>`;
    U.$('#dash-stat').innerHTML = [
      kartu('Atlet Terdaftar', ring.length, `${dites.length} sudah dites`),
      kartu('Sesi Tes', A.Data.d.sesi.length, `${A.Data.d.pengukuran.length} total pengukuran`),
      kartu('Rata-rata % Lemak', rata == null ? '-' : `${U.angka(rata, 2)}%`, 'data terkini tiap atlet'),
      kartu('Tes Terakhir', terakhir ? U.tglPendek(terakhir) : '-', `▲ ${naik} naik · ▼ ${turun} turun`)
    ].join('');
  }

  // =================== KALENDER ===================
  function sinkronKalender(iso) {
    const d = U.dariIso(iso);
    st.tahun = d.getFullYear();
    st.bulan = d.getMonth();
    st.tglDipilih = iso;
    U.$('#sesi-tanggal').value = iso;
  }

  function renderKalender() {
    const jumlahSesi = new Map();
    A.Data.d.sesi.forEach((s) => jumlahSesi.set(s.tanggal, (jumlahSesi.get(s.tanggal) || 0) + 1));
    const sesiAktif = A.Data.sesi(st.sesiAktif);
    const hariIni = U.isoHariIni();
    const offset = (new Date(st.tahun, st.bulan, 1).getDay() + 6) % 7;
    const jumlahHari = new Date(st.tahun, st.bulan + 1, 0).getDate();

    let sel = '<span class="kal-sel kosong"></span>'.repeat(offset);
    for (let d = 1; d <= jumlahHari; d++) {
      const iso = U.keIso(new Date(st.tahun, st.bulan, d));
      const n = jumlahSesi.get(iso) || 0;
      const kelas = ['kal-sel'];
      if (iso === hariIni) kelas.push('hari-ini');
      if (iso === st.tglDipilih) kelas.push('dipilih');
      if (n) kelas.push('ada-sesi');
      if (sesiAktif && sesiAktif.tanggal === iso) kelas.push('sesi-aktif');
      sel += `<button type="button" class="${kelas.join(' ')}" data-tgl="${iso}"
        aria-label="${U.tglPanjang(iso)}${n ? `, ${n} sesi tes` : ''}">${d}${n ? '<i class="kal-titik"></i>' : ''}</button>`;
    }

    U.$('#kalender').innerHTML = `
      <div class="kal-head">
        <button type="button" class="kal-nav" data-kal="-1" aria-label="Bulan sebelumnya">&lsaquo;</button>
        <select id="kal-bulan" aria-label="Pilih bulan">
          ${BULAN.map((b, i) => `<option value="${i}"${i === st.bulan ? ' selected' : ''}>${b}</option>`).join('')}
        </select>
        <input type="number" id="kal-tahun" min="1990" max="2100" value="${st.tahun}" aria-label="Pilih tahun" />
        <button type="button" class="kal-nav" data-kal="1" aria-label="Bulan berikutnya">&rsaquo;</button>
        <button type="button" class="kal-hari-ini" data-kal="0">Hari ini</button>
      </div>
      <div class="kal-grid">
        ${HARI.map((h) => `<span class="kal-hari">${h}</span>`).join('')}
        ${sel}
      </div>`;
  }

  function onKlikKalender(e) {
    const nav = e.target.closest('[data-kal]');
    if (nav) {
      const n = Number(nav.dataset.kal);
      if (n === 0) { pilihTanggal(U.isoHariIni()); return; }
      st.bulan += n;
      if (st.bulan < 0) { st.bulan = 11; st.tahun--; }
      if (st.bulan > 11) { st.bulan = 0; st.tahun++; }
      renderKalender();
      return;
    }
    const sel = e.target.closest('[data-tgl]');
    if (sel) pilihTanggal(sel.dataset.tgl);
  }

  function onUbahKalender(e) {
    if (e.target.id === 'kal-bulan') st.bulan = Number(e.target.value);
    if (e.target.id === 'kal-tahun') {
      const t = parseInt(e.target.value, 10);
      if (t >= 1990 && t <= 2100) st.tahun = t;
    }
    renderKalender();
  }

  function pilihTanggal(iso) {
    sinkronKalender(iso);
    const ada = A.Data.sesiUrut().filter((s) => s.tanggal === iso);
    if (ada.length) {
      pilihSesi(ada[0].id);
    } else {
      renderKalender();
    }
    U.$('#kal-info').textContent = ada.length
      ? `${U.tglPanjang(iso)} · ${ada.length} sesi tes.`
      : `${U.tglPanjang(iso)} · belum ada sesi. Klik "+ Tambah Sesi" untuk membuat jadwal tes.`;
  }

  // =================== SESI ===================
  function pilihSesi(id) {
    const s = A.Data.sesi(id);
    if (!s) return;
    st.sesiAktif = id;
    sinkronKalender(s.tanggal);
    renderKalender();
    renderDaftarSesi();
    U.$('#ukur-sesi').value = id;
    renderSelectAtlet();
    A.Laporan.renderSelect(id);
  }

  function renderDaftarSesi() {
    const daftar = A.Data.sesiUrut();
    U.$('#daftar-sesi').innerHTML = daftar.length
      ? daftar.map((s) => {
        const n = A.Data.pengukuranSesi(s.id).length;
        return `
          <li class="${s.id === st.sesiAktif ? 'aktif' : ''}">
            <button type="button" class="sesi-pilih" data-pilih-sesi="${s.id}">
              <strong>${U.tglPendek(s.tanggal)}</strong>
              <span>${U.esc(s.label || 'Sesi tes')}</span>
              <em>${n} atlet diukur</em>
            </button>
            <button type="button" class="ikon-hapus" data-hapus-sesi="${s.id}" aria-label="Hapus sesi ${U.tglPendek(s.tanggal)}">&times;</button>
          </li>`;
      }).join('')
      : '<li class="kosong">Belum ada sesi tes. Pilih tanggal di kalender lalu klik "+ Tambah Sesi".</li>';
  }

  function onTambahSesi(e) {
    e.preventDefault();
    const tgl = U.$('#sesi-tanggal').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) {
      U.toast('Pilih tanggal tes yang valid.', 'error');
      return;
    }
    const label = U.$('#sesi-label').value.trim();
    const s = A.Data.tambahSesi(tgl, label);
    U.$('#sesi-label').value = '';
    st.sesiAktif = s.id;
    sinkronKalender(tgl);
    render();
    U.$('#kal-info').textContent = `${U.tglPanjang(tgl)} · sesi ditambahkan dan dipilih untuk input pengukuran.`;
    U.toast(`Sesi ${U.tglPendek(tgl)} ditambahkan.`, 'sukses');
  }

  function onKlikDaftarSesi(e) {
    const pilih = e.target.closest('[data-pilih-sesi]');
    if (pilih) { pilihSesi(pilih.dataset.pilihSesi); return; }
    const hapus = e.target.closest('[data-hapus-sesi]');
    if (hapus) {
      const s = A.Data.sesi(hapus.dataset.hapusSesi);
      const n = A.Data.pengukuranSesi(s.id).length;
      const pesan = `Hapus sesi ${U.tglPanjang(s.tanggal)}${s.label ? ` (${s.label})` : ''}?` +
        (n ? `\n\n${n} data pengukuran pada sesi ini juga akan dihapus.` : '');
      if (!window.confirm(pesan)) return;
      A.Data.hapusSesi(s.id);
      if (st.sesiAktif === s.id) st.sesiAktif = null;
      render();
      U.toast('Sesi dihapus.', 'info');
    }
  }

  function renderSelectSesi() {
    const sel = U.$('#ukur-sesi');
    const daftar = A.Data.sesiUrut();
    sel.innerHTML = daftar.length
      ? daftar.map((s) => `<option value="${s.id}">${U.tglPendek(s.tanggal)} — ${U.esc(s.label || 'Sesi tes')}</option>`).join('')
      : '<option value="">Belum ada sesi — tambahkan di kalender</option>';
    sel.value = st.sesiAktif || '';
  }

  // =================== FORM PENGUKURAN ===================
  function renderSelectAtlet(pilih) {
    const sel = U.$('#ukur-atlet');
    const cur = pilih != null ? pilih : sel.value;
    const ring = A.Data.ringkasanAtlet();
    sel.innerHTML = `<option value="">${ring.length ? '— Pilih atlet terdaftar —' : 'Belum ada atlet — gunakan "+ Tambah Atlet Baru"'}</option>` +
      ring.map((r) => {
        const sudah = st.sesiAktif && A.Data.pengukuranAtletSesi(r.atlet.id, st.sesiAktif);
        return `<option value="${r.atlet.id}">${U.esc(r.atlet.nama)} · ${JK[r.atlet.gender]}${sudah ? ' · ✓ sudah diukur di sesi ini' : ''}</option>`;
      }).join('');
    sel.value = ring.some((r) => r.atlet.id === cur) ? cur : '';
    onPilihAtlet();
  }

  function onPilihAtlet() {
    const id = U.$('#ukur-atlet').value;
    const box = U.$('#info-atlet');
    const bb = U.$('#ukur-bb');
    if (!id) {
      box.hidden = true;
      bb.placeholder = 'cth. 65.5';
      return;
    }
    const a = A.Data.atlet(id);
    const r = A.Data.riwayat(id);
    const akhir = r[r.length - 1];
    const katAkhir = akhir ? A.Kriteria.kategori(a.gender, akhir.umur, akhir.bodyFat) : null;
    box.hidden = false;
    box.innerHTML = `
      <strong>${U.esc(a.nama)}</strong> · ${JK[a.gender]}${a.tglLahir ? ` · lahir ${U.tglPendek(a.tglLahir)}` : ''}<br />
      ${akhir
        ? `Tes terakhir ${U.tglPendek(akhir.tanggal)}: <b>${U.angka(katAkhir.bf, 2)}%</b> ${A.Kriteria.badge(katAkhir.index, katAkhir.nama)} · BB ${U.angka(akhir.beratBadan, 1)} kg`
        : 'Belum pernah diukur.'}`;
    bb.placeholder = akhir ? `terakhir ${akhir.beratBadan} kg` : 'cth. 65.5';
    isiUmurOtomatis();
  }

  function isiUmurOtomatis() {
    const s = A.Data.sesi(U.$('#ukur-sesi').value);
    const pada = s ? s.tanggal : U.isoHariIni();
    const inputUmur = U.$('#ukur-umur');
    if (mode() === 'lama') {
      const a = A.Data.atlet(U.$('#ukur-atlet').value);
      if (!a) return;
      if (a.tglLahir) {
        inputUmur.value = U.hitungUmur(a.tglLahir, pada);
      } else {
        const r = A.Data.riwayat(a.id);
        if (r.length && !inputUmur.value) inputUmur.value = r[r.length - 1].umur;
      }
    } else {
      const lahir = U.$('#baru-lahir').value;
      if (lahir) {
        const u = U.hitungUmur(lahir, pada);
        if (u >= 0) inputUmur.value = u;
      }
    }
  }

  function terapkanMode() {
    const lama = mode() === 'lama';
    U.$('#grup-atlet-lama').hidden = !lama;
    U.$('#grup-atlet-baru').hidden = lama;
  }

  function bersihkanError() {
    U.$$('#form-ukur .invalid').forEach((el) => {
      el.classList.remove('invalid');
      el.removeAttribute('aria-invalid');
    });
    const box = U.$('#ukur-error');
    box.hidden = true;
    box.innerHTML = '';
  }

  function onSimpanUkur(e) {
    e.preventDefault();
    bersihkanError();
    const galat = [];
    const tandai = (id, pesan) => {
      const el = U.$(`#${id}`);
      el.classList.add('invalid');
      el.setAttribute('aria-invalid', 'true');
      galat.push({ id, pesan });
    };

    const sesi = A.Data.sesi(U.$('#ukur-sesi').value);
    if (!sesi) tandai('ukur-sesi', 'Pilih atau tambahkan sesi tes terlebih dahulu di kalender.');

    let atlet = null;
    let baru = null;
    if (mode() === 'lama') {
      atlet = A.Data.atlet(U.$('#ukur-atlet').value);
      if (!atlet) tandai('ukur-atlet', 'Pilih atlet yang akan diukur ulang, atau gunakan "+ Tambah Atlet Baru".');
    } else {
      const nama = U.$('#baru-nama').value.trim().replace(/\s+/g, ' ');
      const gender = U.$('#baru-gender').value;
      const lahir = U.$('#baru-lahir').value;
      if (nama.length < 2) tandai('baru-nama', 'Nama atlet minimal 2 karakter.');
      if (!gender) tandai('baru-gender', 'Pilih jenis kelamin atlet.');
      if (lahir && sesi && lahir > sesi.tanggal) tandai('baru-lahir', 'Tanggal lahir tidak boleh setelah tanggal tes.');
      baru = { nama, gender, tglLahir: lahir };
    }

    const aturan = [
      ['ukur-umur', 'umur', 6, 100, 'Umur', 'tahun'],
      ['ukur-bb', 'beratBadan', 15, 250, 'Berat badan', 'kg'],
      ['ukur-abdomen', 'abdomen', 1, 80, 'Abdomen', 'mm'],
      ['ukur-suprailiac', 'suprailiac', 1, 80, 'Anterior suprailiac', 'mm'],
      ['ukur-triceps', 'triceps', 1, 80, 'Triceps', 'mm'],
      ['ukur-thigh', 'thigh', 1, 80, 'Thigh', 'mm']
    ];
    const nilai = {};
    aturan.forEach(([id, kunci, min, max, label, satuan]) => {
      const v = U.angkaInput(U.$(`#${id}`));
      if (isNaN(v) || v < min || v > max) tandai(id, `${label} wajib diisi dengan nilai ${min}–${max} ${satuan}.`);
      else nilai[kunci] = kunci === 'umur' ? Math.floor(v) : v;
    });

    if (galat.length) {
      const box = U.$('#ukur-error');
      box.innerHTML = `<strong>Lengkapi data berikut:</strong><ul>${galat.map((g) => `<li>${U.esc(g.pesan)}</li>`).join('')}</ul>`;
      box.hidden = false;
      U.$(`#${galat[0].id}`).focus();
      return;
    }

    if (baru) {
      const dup = A.Data.d.atlet.find((a) => a.nama.toLowerCase() === baru.nama.toLowerCase());
      if (dup && !window.confirm(`Atlet "${dup.nama}" sudah terdaftar di tim ini.\n\nTetap tambahkan sebagai atlet baru? Pilih "Batal" lalu gunakan mode Atlet Terdaftar untuk re-test.`)) return;
    } else {
      const ada = A.Data.pengukuranAtletSesi(atlet.id, sesi.id);
      if (ada && !window.confirm(`${atlet.nama} sudah memiliki data pada sesi ${U.tglPendek(sesi.tanggal)} (${U.angka(ada.bodyFat, 2)}%).\n\nTimpa dengan pengukuran baru?`)) return;
    }

    const hasil = A.Rumus.hitungKomposisi(nilai);
    if (!isFinite(hasil.bodyFat) || hasil.bodyDensity <= 0) {
      U.toast('Hasil perhitungan tidak valid. Periksa kembali data pengukuran.', 'error');
      return;
    }
    // Simpan ke localStorage (atlet baru + pengukuran) tanpa kirim cloud dulu;
    // pengiriman ke Google Sheets dilakukan langsung di bawah, tepat di notifikasi "tersimpan".
    let p;
    A.Data.tanpaCloud(() => {
      if (baru) atlet = A.Data.tambahAtlet(baru);
      const kat = A.Kriteria.kategori(atlet.gender, nilai.umur, hasil.bodyFat);
      p = A.Data.simpanPengukuran({
        id: U.uid('ukr'),
        atletId: atlet.id,
        sesiId: sesi.id,
        tanggal: sesi.tanggal,
        ...nilai,
        ...hasil,
        kategoriIndex: kat.index,
        kategori: kat.nama,
        kelompokUmur: kat.kelompok,
        alat: (A.Store.getAktif() || {}).alat || '-',
        dibuat: new Date().toISOString()
      });
    });

    // Siapkan form untuk input berikutnya
    U.$('input[name="mode-atlet"][value="lama"]').checked = true;
    ['ukur-bb', 'ukur-abdomen', 'ukur-suprailiac', 'ukur-triceps', 'ukur-thigh', 'baru-nama', 'baru-lahir']
      .forEach((id) => { U.$(`#${id}`).value = ''; });
    U.$('#baru-gender').value = '';

    render();
    renderSelectAtlet(atlet.id);
    tampilkanHasil(p, atlet);

    // === KIRIM KE GOOGLE SHEETS (POST) langsung dari titik simpan ===
    A.saveUnitDataToCloud(A.Data.kode, A.Data.d.teamName, {
      sesi: A.Data.d.sesi,
      atlet: A.Data.d.atlet,
      pengukuran: A.Data.d.pengukuran,
      pengaturan: A.Data.d.pengaturan
    });
    U.toast(`Pengukuran ${atlet.nama} tersimpan.`, 'sukses');
  }

  function tampilkanHasil(p, atlet) {
    const kat = A.Kriteria.kategori(atlet.gender, p.umur, p.bodyFat);
    const bfTampil = kat.bf != null ? kat.bf : p.bodyFat;
    const di = U.infoDelta(A.Data.delta(p));
    const item = (label, isi) => `<div><span>${label}</span><strong>${isi}</strong></div>`;
    const box = U.$('#hasil-ukur');
    box.innerHTML = `
      <div class="hasil-head ${kat.index != null ? `kat-${kat.index}` : 'kat-na'}">
        <p>Hasil menunjukkan</p>
        <h3>${U.esc((kat.nama || 'Kategori tidak tersedia').toUpperCase())}</h3>
        <span>${U.esc(atlet.nama)} · ${JK[atlet.gender]} · ${p.umur} th${kat.kelompok ? ` (kelompok ${kat.kelompok})` : ''}</span>
      </div>
      <div class="hasil-grid">
        ${item('Lemak Badan', `${U.angka(bfTampil, 2)} %`)}
        ${item('Massa Lemak (FM)', `${U.angka(p.fatMass, 2)} kg`)}
        ${item('Massa Tanpa Lemak (FFM)', `${U.angka(p.fatFreeMass, 2)} kg`)}
        ${item('Densitas Tubuh', `${U.angka(p.bodyDensity, 4)} g/cm³`)}
        ${item('Σ 4 Skinfold', `${U.angka(p.S, 1)} mm`)}
        ${item('Δ vs Tes Sebelumnya', di ? `<span class="tren tren-${di.cls}">${di.simbol} ${di.teks}% (${di.label})</span>` : 'Tes pertama')}
      </div>
      <p class="hasil-meta">${U.tglPanjang(p.tanggal)} · BB ${U.angka(p.beratBadan, 1)} kg · Unit ${U.esc(p.alat)}</p>`;
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // =================== DAFTAR ATLET ===================
  function renderTabelAtlet() {
    const q = U.$('#cari-atlet').value.trim().toLowerCase();
    const jk = U.$('#filter-jk').value;
    const semua = A.Data.ringkasanAtlet();
    const rows = semua.filter((r) =>
      (!q || r.atlet.nama.toLowerCase().includes(q)) && (!jk || r.atlet.gender === jk));

    U.$('#tabel-atlet tbody').innerHTML = rows.map((r, i) => {
      const p = r.akhir;
      const kat = p ? A.Kriteria.kategori(r.atlet.gender, p.umur, p.bodyFat) : null;
      const bfTampil = kat && kat.bf != null ? kat.bf : (p ? p.bodyFat : null);
      const di = U.infoDelta(r.delta);
      return `
        <tr>
          <td data-label="No">${i + 1}</td>
          <td data-label="Nama" class="sel-nama"><strong>${U.esc(r.atlet.nama)}</strong><small>${r.jumlahTes} kali tes</small></td>
          <td data-label="JK">${JK[r.atlet.gender]}</td>
          <td data-label="Umur">${p ? `${p.umur} th` : '-'}</td>
          <td data-label="BB">${p ? `${U.angka(p.beratBadan, 1)} kg` : '-'}</td>
          <td data-label="% Lemak">${p ? `<strong>${U.angka(bfTampil, 2)}%</strong>` : '-'}</td>
          <td data-label="Kategori">${p ? A.Kriteria.badge(kat.index, kat.nama) : '<span class="badge badge-abu">Belum dites</span>'}</td>
          <td data-label="Tes Terakhir">${p ? U.tglPendek(p.tanggal) : '-'}</td>
          <td data-label="Δ % Lemak">${di ? `<span class="delta delta-${di.cls}">${di.teks}</span>` : '-'}</td>
          <td data-label="Status">${di ? `<span class="tren tren-${di.cls}">${di.simbol} ${di.label}</span>` : (p ? '<span class="tren">Tes pertama</span>' : '-')}</td>
          <td data-label="Aksi" class="sel-aksi">
            <button type="button" class="btn btn-sm btn-primary" data-retest="${r.atlet.id}">Re-test</button>
            <button type="button" class="btn btn-sm btn-ghost" data-riwayat="${r.atlet.id}">Riwayat</button>
          </td>
        </tr>`;
    }).join('');

    const kosong = U.$('#atlet-kosong');
    kosong.hidden = rows.length > 0;
    kosong.textContent = semua.length
      ? 'Tidak ada atlet yang cocok dengan filter.'
      : 'Belum ada atlet terdaftar. Tambahkan melalui form Input Pengukuran (+ Tambah Atlet Baru).';
  }

  function retest(id) {
    U.$('input[name="mode-atlet"][value="lama"]').checked = true;
    terapkanMode();
    renderSelectAtlet(id);
    U.$('#kartu-ukur').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => U.$('#ukur-bb').focus({ preventScroll: true }), 400);
  }

  function onKlikTabel(e) {
    const rt = e.target.closest('[data-retest]');
    if (rt) { retest(rt.dataset.retest); return; }
    const rw = e.target.closest('[data-riwayat]');
    if (rw) bukaRiwayat(rw.dataset.riwayat);
  }

  // =================== RIWAYAT ATLET & GRAFIK TREN (SVG MURNI) ===================
  const trendState = { atletId: null, mode: 'bf', idx: null };

  function tglGrafik(iso) {
    return iso
      ? U.dariIso(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
      : '-';
  }

  function deltaAngka(selisih, satuan) {
    if (selisih == null || !isFinite(selisih)) return '<span class="trend-delta">Tes pertama</span>';
    const abs = Math.abs(selisih);
    const cls = abs < 0.05 ? 'tetap' : (selisih > 0 ? 'naik' : 'turun');
    const tanda = selisih > 0 ? '+' : (selisih < 0 ? '−' : '±');
    const sim = cls === 'naik' ? '▲' : (cls === 'turun' ? '▼' : '●');
    return `<span class="trend-delta delta-${cls}">${sim} ${tanda}${U.angka(abs, 2)} ${satuan}</span>`;
  }

  function renderInfoTren(a, r, modeAktif, idx) {
    const info = U.$('#athlete-trend-info');
    if (!info) return;
    if (!r.length || idx == null || !r[idx]) {
      info.hidden = true;
      info.innerHTML = '';
      return;
    }
    const p = r[idx];
    const prev = idx > 0 ? r[idx - 1] : null;
    info.hidden = false;

    if (modeAktif === 'bf') {
      const kat = A.Kriteria.kategori(a.gender, p.umur, p.bodyFat);
      const bfVal = kat.bf != null ? kat.bf : p.bodyFat;
      const prevBf = prev ? (A.Kriteria.kategori(a.gender, prev.umur, prev.bodyFat).bf ?? prev.bodyFat) : null;
      const di = prevBf != null
        ? U.infoDelta({
          nilai: bfVal - prevBf,
          tren: Math.abs(bfVal - prevBf) < 0.1 ? 'tetap' : (bfVal > prevBf ? 'naik' : 'turun')
        })
        : null;
      const deltaHtml = di
        ? `<span class="trend-delta delta-${di.cls}">${di.simbol} ${di.teks}% (${di.label})</span>`
        : '<span class="trend-delta">Tes pertama</span>';

      info.innerHTML = `
        <span class="trend-info-tgl">${U.tglPendek(p.tanggal)}</span>
        <span class="trend-info-val"><strong>%BF: ${U.angka(bfVal, 2)}%</strong></span>
        ${A.Kriteria.badge(kat.index, kat.nama)}
        ${deltaHtml}`;
    } else {
      const dFm = prev ? p.fatMass - prev.fatMass : null;
      const dFfm = prev ? p.fatFreeMass - prev.fatFreeMass : null;
      info.innerHTML = `
        <span class="trend-info-tgl">${U.tglPendek(p.tanggal)}</span>
        <span class="trend-info-val"><i class="trend-swatch swatch-fm"></i><strong>FM: ${U.angka(p.fatMass, 2)} kg</strong> ${deltaAngka(dFm, 'kg')}</span>
        <span class="trend-info-val"><i class="trend-swatch swatch-ffm"></i><strong>FFM: ${U.angka(p.fatFreeMass, 2)} kg</strong> ${deltaAngka(dFfm, 'kg')}</span>`;
    }
  }

  function sorotTitikTren(idx) {
    const svg = U.$('#athlete-trend-chart svg');
    if (!svg) return;
    U.$$('.trend-pt', svg).forEach((g) => {
      g.classList.toggle('aktif', Number(g.dataset.trendIdx) === idx);
    });
    const guide = U.$('.trend-guide', svg);
    const pt = U.$(`.trend-pt[data-trend-idx="${idx}"]`, svg);
    if (guide && pt) {
      const cx = pt.dataset.cx;
      guide.setAttribute('x1', cx);
      guide.setAttribute('x2', cx);
      guide.style.opacity = '1';
    }
  }

  function renderGrafikTren() {
    const a = A.Data.atlet(trendState.atletId);
    const chartEl = U.$('#athlete-trend-chart');
    const legendEl = U.$('#athlete-trend-legend');
    const infoEl = U.$('#athlete-trend-info');
    if (!a || !chartEl) return;

    const r = A.Data.riwayat(a.id);
    const tanggalUnik = new Set(r.map((p) => p.tanggal)).size;

    // Sinkronkan tombol tab pill
    U.$$('#athlete-trend-section .trend-tab').forEach((btn) => {
      const on = btn.dataset.trendMode === trendState.mode;
      btn.classList.toggle('aktif', on);
      btn.setAttribute('aria-selected', String(on));
    });

    // Empty state jika sesi < 2 atau tanggal berbeda < 2
    if (r.length < 2 || tanggalUnik < 2) {
      chartEl.innerHTML = '<div class="trend-empty">Lakukan minimal 2 kali pengukuran pada tanggal berbeda untuk menampilkan grafik tren.</div>';
      if (legendEl) legendEl.innerHTML = '';
      if (infoEl) { infoEl.hidden = true; infoEl.innerHTML = ''; }
      return;
    }

    const W = 600, H = 200;
    const PL = 48, PR = 22, PT = 18, PB = 32;
    const plotW = W - PL - PR;
    const plotH = H - PT - PB;
    const n = r.length;
    const xAt = (i) => PL + (i * plotW) / (n - 1);

    // Pilih indeks X yang menampilkan label tanggal agar tidak saling bertumpuk
    const stepX = n <= 7 ? 1 : Math.ceil((n - 1) / 6);
    const tampilX = (i) => i === 0 || i === n - 1 || i % stepX === 0;

    if (trendState.idx == null || trendState.idx >= n) trendState.idx = n - 1;

    if (trendState.mode === 'bf') {
      const bfs = r.map((p) => A.Kriteria.bulatkanBf(p.bodyFat));
      const zona = A.Kriteria.zonaBagus(a.gender, r[n - 1].umur);
      let lo = Math.min(...bfs);
      let hi = Math.max(...bfs);
      if (zona) {
        lo = Math.min(lo, zona.min);
        hi = Math.max(hi, zona.max);
      }
      const span = Math.max(hi - lo, 4);
      const yMin = Math.max(0, Math.floor((lo - span * 0.14) * 2) / 2);
      const yMax = Math.ceil((hi + span * 0.14) * 2) / 2;
      const yAt = (val) => PT + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

      const ticks = [0, 1, 2, 3].map((k) => yMin + ((yMax - yMin) * k) / 3);
      const gridSvg = ticks.map((val) => {
        const y = yAt(val).toFixed(1);
        return `
          <line class="trend-grid" x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}"/>
          <text class="trend-y" x="${PL - 8}" y="${(Number(y) + 4).toFixed(1)}" text-anchor="end">${U.angka(val, 1)}%</text>`;
      }).join('');

      let zonaSvg = '';
      if (zona) {
        const yTop = Math.max(PT, Math.min(PT + plotH, yAt(zona.max)));
        const yBot = Math.max(PT, Math.min(PT + plotH, yAt(zona.min)));
        const hBand = Math.max(2, yBot - yTop);
        zonaSvg = `
          <rect class="trend-ideal-band" x="${PL}" y="${yTop.toFixed(1)}" width="${plotW}" height="${hBand.toFixed(1)}"/>
          <line class="trend-ideal-line" x1="${PL}" y1="${yTop.toFixed(1)}" x2="${W - PR}" y2="${yTop.toFixed(1)}"/>
          <line class="trend-ideal-line" x1="${PL}" y1="${yBot.toFixed(1)}" x2="${W - PR}" y2="${yBot.toFixed(1)}"/>
          <text class="trend-ideal-lbl" x="${W - PR - 4}" y="${(yTop + 12).toFixed(1)}" text-anchor="end">Zona Bagus (${U.esc(zona.label)})</text>`;
      }

      const coords = bfs.map((val, i) => [xAt(i), yAt(val)]);
      const poly = coords.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(' ');
      const area = `${PL},${(PT + plotH).toFixed(1)} ${poly} ${(W - PR).toFixed(1)},${(PT + plotH).toFixed(1)}`;

      const xLabels = r.map((p, i) => tampilX(i)
        ? `<text class="trend-x" x="${xAt(i).toFixed(1)}" y="${H - 10}" text-anchor="middle">${U.esc(tglGrafik(p.tanggal))}</text>`
        : '').join('');

      const points = coords.map(([cx, cy], i) => `
        <g class="trend-pt" data-trend-idx="${i}" data-cx="${cx.toFixed(1)}" tabindex="0" role="button"
           aria-label="${U.tglPendek(r[i].tanggal)}: ${U.angka(bfs[i], 2)}%">
          <circle class="trend-hit" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="15"/>
          <circle class="trend-halo" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="8"/>
          <circle class="trend-dot dot-bf" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5"/>
        </g>`).join('');

      chartEl.innerHTML = `
        <svg class="trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img"
             aria-label="Grafik tren persentase lemak tubuh ${U.esc(a.nama)}">
          ${gridSvg}
          ${zonaSvg}
          <line class="trend-axis" x1="${PL}" y1="${PT + plotH}" x2="${W - PR}" y2="${PT + plotH}"/>
          <line class="trend-guide" x1="0" y1="${PT}" x2="0" y2="${PT + plotH}" style="opacity:0"/>
          <polygon class="trend-area" points="${area}"/>
          <polyline class="trend-line line-bf" points="${poly}"/>
          ${xLabels}
          ${points}
        </svg>`;

      if (legendEl) {
        legendEl.innerHTML = `
          <span><i class="trend-swatch swatch-bf"></i>% Lemak Tubuh (%BF)</span>
          ${zona ? `<span><i class="trend-swatch swatch-ideal"></i>Zona Bagus (${U.esc(zona.label)} · usia ${U.esc(zona.kelompok)} th)</span>` : ''}`;
      }
    } else {
      const fms = r.map((p) => Number(p.fatMass) || 0);
      const ffms = r.map((p) => Number(p.fatFreeMass) || 0);
      const semua = [...fms, ...ffms];
      const lo = Math.min(...semua);
      const hi = Math.max(...semua);
      const span = Math.max(hi - lo, 4);
      const yMin = Math.max(0, Math.floor((lo - span * 0.14) * 2) / 2);
      const yMax = Math.ceil((hi + span * 0.14) * 2) / 2;
      const yAt = (val) => PT + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

      const ticks = [0, 1, 2, 3].map((k) => yMin + ((yMax - yMin) * k) / 3);
      const gridSvg = ticks.map((val) => {
        const y = yAt(val).toFixed(1);
        return `
          <line class="trend-grid" x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}"/>
          <text class="trend-y" x="${PL - 8}" y="${(Number(y) + 4).toFixed(1)}" text-anchor="end">${U.angka(val, 1)} kg</text>`;
      }).join('');

      const fmCoords = fms.map((val, i) => [xAt(i), yAt(val)]);
      const ffmCoords = ffms.map((val, i) => [xAt(i), yAt(val)]);
      const polyFm = fmCoords.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(' ');
      const polyFfm = ffmCoords.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(' ');

      const xLabels = r.map((p, i) => tampilX(i)
        ? `<text class="trend-x" x="${xAt(i).toFixed(1)}" y="${H - 10}" text-anchor="middle">${U.esc(tglGrafik(p.tanggal))}</text>`
        : '').join('');

      const points = r.map((p, i) => {
        const [cx, yFm] = fmCoords[i];
        const [, yFfm] = ffmCoords[i];
        return `
          <g class="trend-pt" data-trend-idx="${i}" data-cx="${cx.toFixed(1)}" tabindex="0" role="button"
             aria-label="${U.tglPendek(p.tanggal)}: FM ${U.angka(fms[i], 2)} kg, FFM ${U.angka(ffms[i], 2)} kg">
            <circle class="trend-hit" cx="${cx.toFixed(1)}" cy="${yFm.toFixed(1)}" r="15"/>
            <circle class="trend-hit" cx="${cx.toFixed(1)}" cy="${yFfm.toFixed(1)}" r="15"/>
            <circle class="trend-halo" cx="${cx.toFixed(1)}" cy="${yFm.toFixed(1)}" r="7.5"/>
            <circle class="trend-halo" cx="${cx.toFixed(1)}" cy="${yFfm.toFixed(1)}" r="7.5"/>
            <circle class="trend-dot dot-fm" cx="${cx.toFixed(1)}" cy="${yFm.toFixed(1)}" r="4.5"/>
            <circle class="trend-dot dot-ffm" cx="${cx.toFixed(1)}" cy="${yFfm.toFixed(1)}" r="4.5"/>
          </g>`;
      }).join('');

      chartEl.innerHTML = `
        <svg class="trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img"
             aria-label="Grafik tren Massa Lemak (FM) dan Massa Tanpa Lemak (FFM) ${U.esc(a.nama)}">
          ${gridSvg}
          <line class="trend-axis" x1="${PL}" y1="${PT + plotH}" x2="${W - PR}" y2="${PT + plotH}"/>
          <line class="trend-guide" x1="0" y1="${PT}" x2="0" y2="${PT + plotH}" style="opacity:0"/>
          <polyline class="trend-line line-ffm" points="${polyFfm}"/>
          <polyline class="trend-line line-fm" points="${polyFm}"/>
          ${xLabels}
          ${points}
        </svg>`;

      if (legendEl) {
        legendEl.innerHTML = `
          <span><i class="trend-swatch swatch-fm"></i>Massa Lemak / FM (kg)</span>
          <span><i class="trend-swatch swatch-ffm"></i>Massa Tanpa Lemak / FFM (kg)</span>`;
      }
    }

    sorotTitikTren(trendState.idx);
    renderInfoTren(a, r, trendState.mode, trendState.idx);
  }

  function pilihTitikTren(idx) {
    const a = A.Data.atlet(trendState.atletId);
    if (!a) return;
    const r = A.Data.riwayat(a.id);
    if (idx < 0 || idx >= r.length) return;
    trendState.idx = idx;
    sorotTitikTren(idx);
    renderInfoTren(a, r, trendState.mode, idx);
  }

  function bukaRiwayat(id) {
    const a = A.Data.atlet(id);
    if (!a) return;
    const r = A.Data.riwayat(id);
    trendState.atletId = id;
    trendState.mode = 'bf';
    trendState.idx = r.length ? r.length - 1 : null;

    const baris = [...r].reverse().map((p) => {
      const s = A.Data.sesi(p.sesiId);
      const kat = A.Kriteria.kategori(a.gender, p.umur, p.bodyFat);
      const bfTampil = kat.bf != null ? kat.bf : p.bodyFat;
      const di = U.infoDelta(A.Data.delta(p));
      return `
        <tr>
          <td data-label="Tanggal">${U.tglPendek(p.tanggal)}</td>
          <td data-label="Sesi">${U.esc(s ? s.label || 'Sesi tes' : '-')}</td>
          <td data-label="Umur">${p.umur} th</td>
          <td data-label="BB">${U.angka(p.beratBadan, 1)} kg</td>
          <td data-label="Σ Skinfold">${U.angka(p.S, 1)} mm</td>
          <td data-label="% Lemak"><strong>${U.angka(bfTampil, 2)}%</strong></td>
          <td data-label="FM">${U.angka(p.fatMass, 2)} kg</td>
          <td data-label="FFM">${U.angka(p.fatFreeMass, 2)} kg</td>
          <td data-label="Kategori">${A.Kriteria.badge(kat.index, kat.nama)}</td>
          <td data-label="Δ">${di ? `<span class="tren tren-${di.cls}">${di.simbol} ${di.teks}</span>` : '-'}</td>
          <td data-label="Hapus"><button type="button" class="ikon-hapus" data-hapus-ukur="${p.id}" aria-label="Hapus pengukuran ${U.tglPendek(p.tanggal)}">&times;</button></td>
        </tr>`;
    }).join('');

    U.$('#riwayat-isi').innerHTML = `
      <h2>${U.esc(a.nama)}</h2>
      <p class="muted">${JK[a.gender]}${a.tglLahir ? ` · Lahir ${U.tglSedang(a.tglLahir)}` : ''} · ${r.length} kali tes</p>
      <div id="athlete-trend-section" class="trend-section">
        <div class="trend-header">
          <h3>Tren Komposisi Tubuh</h3>
          <div class="trend-tabs" role="tablist" aria-label="Mode grafik tren">
            <button type="button" role="tab" class="trend-tab aktif" data-trend-mode="bf" aria-selected="true">% Lemak Tubuh</button>
            <button type="button" role="tab" class="trend-tab" data-trend-mode="fmffm" aria-selected="false">FM vs FFM (kg)</button>
          </div>
        </div>
        <div id="athlete-trend-info" class="trend-info" aria-live="polite" hidden></div>
        <div id="athlete-trend-chart" class="trend-chart"></div>
        <div id="athlete-trend-legend" class="trend-legend"></div>
      </div>
      ${r.length
        ? `<div class="tabel-wrapper"><table class="tabel-data tabel-kecil">
            <thead><tr><th>Tanggal</th><th>Sesi</th><th>Umur</th><th>BB</th><th>Σ SF</th><th>% Lemak</th><th>FM</th><th>FFM</th><th>Kategori</th><th>Δ</th><th></th></tr></thead>
            <tbody>${baris}</tbody></table></div>`
        : '<p class="kosong">Belum ada pengukuran.</p>'}
      <div class="dialog-aksi">
        <button type="button" class="btn btn-danger" data-hapus-atlet="${a.id}">Hapus Atlet</button>
        <button type="button" class="btn btn-primary" data-retest="${a.id}">Re-test Atlet Ini</button>
      </div>`;

    renderGrafikTren();
    const dlg = U.$('#dlg-riwayat');
    dlg.dataset.atlet = id;
    if (!dlg.open) dlg.showModal();
  }

  function onKlikRiwayat(e) {
    const dlg = U.$('#dlg-riwayat');
    const tab = e.target.closest('[data-trend-mode]');
    if (tab) {
      trendState.mode = tab.dataset.trendMode;
      renderGrafikTren();
      return;
    }
    const pt = e.target.closest('[data-trend-idx]');
    if (pt) {
      pilihTitikTren(Number(pt.dataset.trendIdx));
      return;
    }
    const hu = e.target.closest('[data-hapus-ukur]');
    if (hu) {
      if (!window.confirm('Hapus data pengukuran ini?')) return;
      A.Data.hapusPengukuran(hu.dataset.hapusUkur);
      render();
      bukaRiwayat(dlg.dataset.atlet);
      U.toast('Data pengukuran dihapus.', 'info');
      return;
    }
    const ha = e.target.closest('[data-hapus-atlet]');
    if (ha) {
      const a = A.Data.atlet(ha.dataset.hapusAtlet);
      if (!window.confirm(`Hapus atlet "${a.nama}" beserta seluruh riwayat pengukurannya?`)) return;
      A.Data.hapusAtlet(a.id);
      dlg.close();
      render();
      U.toast('Atlet dihapus.', 'info');
      return;
    }
    const rt = e.target.closest('[data-retest]');
    if (rt) {
      dlg.close();
      retest(rt.dataset.retest);
    }
  }

  // =================== INISIALISASI ===================
  function init() {
    reset();
    U.$('#kalender').addEventListener('click', onKlikKalender);
    U.$('#kalender').addEventListener('change', onUbahKalender);
    U.$('#form-sesi').addEventListener('submit', onTambahSesi);
    U.$('#daftar-sesi').addEventListener('click', onKlikDaftarSesi);
    U.$('#ukur-sesi').addEventListener('change', (e) => { pilihSesi(e.target.value); isiUmurOtomatis(); });
    U.$$('input[name="mode-atlet"]').forEach((r) => r.addEventListener('change', () => {
      terapkanMode();
      bersihkanError();
      if (mode() === 'baru') U.$('#ukur-umur').value = '';
      isiUmurOtomatis();
    }));
    U.$('#ukur-atlet').addEventListener('change', () => { U.$('#ukur-umur').value = ''; onPilihAtlet(); });
    U.$('#baru-lahir').addEventListener('change', isiUmurOtomatis);
    U.$('#form-ukur').addEventListener('submit', onSimpanUkur);
    U.$('#form-ukur').addEventListener('reset', () => setTimeout(() => {
      bersihkanError();
      U.$('#hasil-ukur').hidden = true;
      if (A.Data.aktif) { renderSelectSesi(); renderSelectAtlet(''); }
      terapkanMode();
    }, 0));
    U.$('#cari-atlet').addEventListener('input', renderTabelAtlet);
    U.$('#filter-jk').addEventListener('change', renderTabelAtlet);
    U.$('#tabel-atlet').addEventListener('click', onKlikTabel);
    U.$('#dlg-riwayat').addEventListener('click', onKlikRiwayat);
    const onHoverTitik = (e) => {
      const pt = e.target.closest('[data-trend-idx]');
      if (pt) pilihTitikTren(Number(pt.dataset.trendIdx));
    };
    U.$('#dlg-riwayat').addEventListener('mouseover', onHoverTitik);
    U.$('#dlg-riwayat').addEventListener('focusin', onHoverTitik);
  }

  A.Dashboard = { init, render, reset };
})(window.AWIM);
