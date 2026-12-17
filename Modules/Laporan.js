/* =========================================================
   AWIM - Modul Laporan PDF per Tim
   Membuat dokumen laporan lalu memanggil dialog cetak browser
   (pilih "Simpan sebagai PDF"). Tanpa library eksternal.
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  const U = A.U;
  const TERKINI = '__terkini';
  const JK = { male: 'Pria', female: 'Wanita' };

  function renderSelect(pref) {
    if (!A.Data.aktif) return;
    const sel = U.$('#lap-sesi');
    const cur = sel.value;
    sel.innerHTML = A.Data.sesiUrut().map((s) =>
      `<option value="${s.id}">${U.tglPendek(s.tanggal)} — ${U.esc(s.label || 'Sesi tes')} (${A.Data.pengukuranSesi(s.id).length} atlet)</option>`
    ).join('') + `<option value="${TERKINI}">Data terkini (pengukuran terakhir tiap atlet)</option>`;
    const ada = (v) => v && U.$$('option', sel).some((o) => o.value === v);
    sel.value = ada(pref) ? pref : (ada(cur) ? cur : sel.options[0].value);

    const set = A.Data.d.pengaturan || {};
    U.$('#lap-tempat').value = set.tempat || '';
    U.$('#lap-pelatih').value = set.pelatih || '';
    U.$('#lap-penguji').value = set.penguji || '';
  }

  function kumpulkan(pilihan) {
    const D = A.Data;
    if (pilihan === TERKINI) {
      const rows = D.ringkasanAtlet().filter((r) => r.akhir)
        .map((r) => ({ atlet: r.atlet, p: r.akhir, delta: r.delta }));
      const tgl = rows.map((r) => r.p.tanggal).sort();
      let tanggal = '-';
      if (tgl.length) {
        tanggal = tgl[0] === tgl[tgl.length - 1]
          ? U.tglSedang(tgl[0])
          : `${U.tglSedang(tgl[0])} – ${U.tglSedang(tgl[tgl.length - 1])}`;
      }
      return { sesi: 'Data terkini (pengukuran terakhir tiap atlet)', tanggal, tglFile: U.isoHariIni(), rows };
    }
    const s = D.sesi(pilihan);
    if (!s) return null;
    const rows = D.pengukuranSesi(s.id)
      .map((p) => ({ atlet: D.atlet(p.atletId), p, delta: D.delta(p) }))
      .filter((r) => r.atlet)
      .sort((a, b) => a.atlet.nama.localeCompare(b.atlet.nama, 'id'));
    return { sesi: s.label || 'Sesi tes', tanggal: U.tglPanjang(s.tanggal), tglFile: s.tanggal, rows };
  }

  const rata = (rows, f) => {
    const v = rows.map(f).filter((x) => x != null && isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };

  const bertanda = (n) => (n == null ? '-' : `${n > 0 ? '+' : (n < 0 ? '−' : '±')}${U.angka(Math.abs(n), 2)}`);

  function barisRata(label, rows) {
    if (!rows.length) return '';
    const adaDelta = rows.filter((r) => r.delta);
    return `
      <tr>
        <th>${label}</th>
        <td>${rows.length}</td>
        <td>${U.angka(rata(rows, (r) => r.p.umur), 1)}</td>
        <td>${U.angka(rata(rows, (r) => r.p.beratBadan), 1)}</td>
        <td>${U.angka(rata(rows, (r) => r.p.S), 1)}</td>
        <td><strong>${U.angka(rata(rows, (r) => r.p.bodyFat), 2)}</strong></td>
        <td>${U.angka(rata(rows, (r) => r.p.fatMass), 2)}</td>
        <td>${U.angka(rata(rows, (r) => r.p.fatFreeMass), 2)}</td>
        <td>${adaDelta.length ? `${bertanda(rata(adaDelta, (r) => r.delta.nilai))} <small>(n=${adaDelta.length})</small>` : '-'}</td>
      </tr>`;
  }

  function buatHtml(data, opsi) {
    const tim = A.Store.ambilTim(A.Data.kode);
    const ak = A.Store.getAktif() || {};
    const rows = data.rows;
    const n = rows.length;
    const pria = rows.filter((r) => r.atlet.gender === 'male');
    const wanita = rows.filter((r) => r.atlet.gender === 'female');
    const alatDipakai = [...new Set(rows.map((r) => r.p.alat).filter(Boolean))].join(', ') || ak.alat || '-';

    // Distribusi kategori (selalu hitung ulang dengan norma Real Class Limits terbaru)
    const hitung = A.Kriteria.KATEGORI.map(() => 0);
    let tanpaKategori = 0;
    const rowsDenganKat = rows.map((r) => {
      const kat = A.Kriteria.kategori(r.atlet.gender, r.p.umur, r.p.bodyFat);
      if (kat.index == null) tanpaKategori++;
      else hitung[kat.index]++;
      return { ...r, kat };
    });
    const distribusi = A.Kriteria.KATEGORI.map((nama, i) => {
      const pct = n ? (hitung[i] / n) * 100 : 0;
      return `
        <tr>
          <td><i class="dot kat-${i}"></i>${nama}</td>
          <td>${hitung[i]}</td>
          <td>${U.angka(pct, 1)}%</td>
          <td class="lap-bar-sel"><span class="lap-bar kat-${i}" style="width:${pct.toFixed(1)}%"></span></td>
        </tr>`;
    }).join('') + (tanpaKategori ? `<tr><td>Tidak tersedia</td><td>${tanpaKategori}</td><td>${U.angka((tanpaKategori / n) * 100, 1)}%</td><td></td></tr>` : '');

    const naik = rows.filter((r) => r.delta && r.delta.tren === 'naik').length;
    const turun = rows.filter((r) => r.delta && r.delta.tren === 'turun').length;
    const tetap = rows.filter((r) => r.delta && r.delta.tren === 'tetap').length;
    const pertama = rows.filter((r) => !r.delta).length;

    const tabel = rowsDenganKat.map((r, i) => {
      const p = r.p;
      const kat = r.kat;
      const bfTampil = kat.bf != null ? kat.bf : p.bodyFat;
      const di = U.infoDelta(r.delta);
      return `
        <tr>
          <td>${i + 1}</td>
          <td class="kiri">${U.esc(r.atlet.nama)}</td>
          <td>${r.atlet.gender === 'male' ? 'L' : 'P'}</td>
          <td>${p.umur}</td>
          <td>${U.angka(p.beratBadan, 1)}</td>
          <td>${U.angka(p.abdomen, 1)}</td>
          <td>${U.angka(p.suprailiac, 1)}</td>
          <td>${U.angka(p.triceps, 1)}</td>
          <td>${U.angka(p.thigh, 1)}</td>
          <td>${U.angka(p.S, 1)}</td>
          <td><strong>${U.angka(bfTampil, 2)}</strong></td>
          <td>${U.angka(p.fatMass, 2)}</td>
          <td>${U.angka(p.fatFreeMass, 2)}</td>
          <td class="kiri">${U.esc(kat.nama || 'Tidak tersedia')}</td>
          <td>${di ? di.teks : '-'}</td>
          <td>${di ? `${di.simbol} ${di.label}` : 'Tes pertama'}</td>
        </tr>`;
    }).join('');

    const tglCetak = U.tglSedang(U.isoHariIni());
    const garis = (nama) => nama ? `<strong>${U.esc(nama)}</strong>` : '<span class="lap-titik">(.................................................)</span>';

    return `
      <article class="lap">
        <header class="lap-kop">
          <img src="Assets/Logo.png" alt="AWIM" class="lap-logo" />
          <div class="lap-judul">
            <h1>Laporan Pengukuran Kadar Lemak Tubuh</h1>
            <p>Metode Skinfold Caliper · Rumus Jackson &amp; Pollock 4-Site dan Siri</p>
          </div>
          <img src="Assets/54b9aaa5-7c72-4211-aaeb-6822b85ffebb.png" alt="UNESA" class="lap-inst" />
        </header>

        <table class="lap-identitas">
          <tr><th>Nama Tim</th><td>${U.esc(tim ? tim.nama : '-')}</td><th>Sesi Tes</th><td>${U.esc(data.sesi)}</td></tr>
          <tr><th>Kode Tim</th><td>${U.esc(A.Data.kode)}</td><th>Tanggal Tes</th><td>${U.esc(data.tanggal)}</td></tr>
          <tr><th>Unit Alat</th><td>${U.esc(alatDipakai)}</td><th>Jumlah Atlet</th><td>${n} orang (Pria ${pria.length}, Wanita ${wanita.length})</td></tr>
        </table>

        <h2>A. Ringkasan Distribusi Kategori Norma</h2>
        <table class="lap-tabel lap-dist">
          <thead><tr><th class="kiri">Kategori</th><th>Jumlah</th><th>Persentase</th><th class="kiri">Proporsi</th></tr></thead>
          <tbody>${distribusi}</tbody>
        </table>
        <p class="lap-ringkas">Perubahan dibanding tes sebelumnya: <b>▲ ${naik} naik</b> · <b>▼ ${turun} turun</b> · <b>● ${tetap} tetap</b> · ${pertama} tes pertama.</p>

        <h2>B. Rata-rata Tim</h2>
        <table class="lap-tabel">
          <thead><tr><th class="kiri">Kelompok</th><th>n</th><th>Umur (th)</th><th>BB (kg)</th><th>Σ Skinfold (mm)</th><th>% Lemak</th><th>FM (kg)</th><th>FFM (kg)</th><th>Rata-rata Δ % Lemak</th></tr></thead>
          <tbody>
            ${barisRata('Seluruh tim', rows)}
            ${barisRata('Pria', pria)}
            ${barisRata('Wanita', wanita)}
          </tbody>
        </table>

        <h2>C. Data &amp; Perubahan Atlet</h2>
        <table class="lap-tabel lap-data">
          <thead>
            <tr>
              <th rowspan="2">No</th><th rowspan="2" class="kiri">Nama</th><th rowspan="2">JK</th><th rowspan="2">Umur</th><th rowspan="2">BB (kg)</th>
              <th colspan="5">Skinfold (mm)</th>
              <th rowspan="2">% Lemak</th><th rowspan="2">FM (kg)</th><th rowspan="2">FFM (kg)</th><th rowspan="2" class="kiri">Kategori</th>
              <th rowspan="2">Δ % Lemak</th><th rowspan="2">Status</th>
            </tr>
            <tr><th>Abd</th><th>Supra</th><th>Tri</th><th>Thigh</th><th>Σ</th></tr>
          </thead>
          <tbody>${tabel}</tbody>
        </table>
        <p class="lap-catatan">
          Keterangan: JK L = laki-laki/pria, P = perempuan/wanita. Densitas tubuh dihitung dengan rumus Jackson &amp; Pollock 4-site
          (abdomen, anterior suprailiac, triceps, thigh), lalu dikonversi ke % lemak dengan rumus Siri dan dibulatkan 2 desimal. FM = BB × %lemak; FFM = BB − FM.
          Δ dihitung terhadap pengukuran sebelumnya pada atlet yang sama (|Δ| &lt; 0,1% = tetap). Norma kategori mengacu pada batas nyata kelas kontinu
          (Real Class Limits) yang diadaptasi dari NSCA’s Essentials of Personal Training (3rd ed., Table 11.10, hlm. 250).
        </p>

        <section class="lap-ttd">
          <p class="lap-tempat">${U.esc(opsi.tempat || '..................')}, ${tglCetak}</p>
          <div class="lap-ttd-grid">
            <div>
              <p>Pelatih Tim,</p>
              <div class="lap-ttd-ruang"></div>
              ${garis(opsi.pelatih)}
            </div>
            <div>
              <p>Penguji,</p>
              <div class="lap-ttd-ruang"></div>
              ${garis(opsi.penguji)}
            </div>
          </div>
        </section>

        <footer class="lap-kaki">Dicetak dari AWIM (Accuracy Way of Index Measurement) pada ${tglCetak} · Kode tim ${U.esc(A.Data.kode)}</footer>
      </article>`;
  }

  async function cetak(e) {
    e.preventDefault();
    if (!A.Data.aktif) return;
    const data = kumpulkan(U.$('#lap-sesi').value);
    if (!data || !data.rows.length) {
      U.toast('Belum ada data pengukuran pada pilihan ini untuk dicetak.', 'error');
      return;
    }
    const opsi = {
      tempat: U.$('#lap-tempat').value.trim(),
      pelatih: U.$('#lap-pelatih').value.trim(),
      penguji: U.$('#lap-penguji').value.trim()
    };
    A.Data.d.pengaturan = { ...A.Data.d.pengaturan, ...opsi };
    A.Data.simpan();

    const wadah = U.$('#laporan-cetak');
    wadah.innerHTML = buatHtml(data, opsi);
    await Promise.all(U.$$('img', wadah).map((img) =>
      img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; })));

    const tim = A.Store.ambilTim(A.Data.kode);
    const judulAsli = document.title;
    document.title = `Laporan AWIM - ${tim ? tim.nama : A.Data.kode} - ${data.tglFile}`;
    document.body.classList.add('mode-cetak');
    const bersih = () => {
      document.body.classList.remove('mode-cetak');
      document.title = judulAsli;
    };
    window.addEventListener('afterprint', bersih, { once: true });
    window.print();
  }

  function init() {
    U.$('#form-laporan').addEventListener('submit', cetak);
  }

  A.Laporan = { init, renderSelect, kumpulkan, buatHtml };
})(window.AWIM);
