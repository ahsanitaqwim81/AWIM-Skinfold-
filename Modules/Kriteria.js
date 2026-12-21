/* =========================================================
   AWIM - Modul Kriteria Kadar Lemak
   Batas Nyata Kelas Kontinu (Real Class Limits) diadaptasi dari
   NSCA's Essentials of Personal Training (3rd ed., Table 11.10, hlm. 250).
   Satu sumber data untuk: klasifikasi kalkulator, dashboard, laporan PDF,
   dan tampilan tabel Kriteria di halaman Home.
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  const U = A.U;

  const KATEGORI = [
    'Sangat Kurus',
    'Kurus',
    'Lebih Kurus dari Rata-rata',
    'Bagus',
    'Lebih Gemuk dari Rata-rata',
    'Gemuk',
    'Sangat Gemuk'
  ];

  const KELOMPOK_UMUR = [
    { label: '6–17', header: '6–17 th*', min: 6, max: 17 },
    { label: '18–25', header: '18–25 th', min: 18, max: 25 },
    { label: '26–35', header: '26–35 th', min: 26, max: 35 },
    { label: '36–45', header: '36–45 th', min: 36, max: 45 },
    { label: '46–55', header: '46–55 th', min: 46, max: 55 },
    { label: '56–65', header: '56–65 th', min: 56, max: 65 },
    { label: '66+', header: '66+ th', min: 66, max: Infinity }
  ];

  // Batas nyata kelas kontinu (Real Class Limits) tanpa celah.
  // Kolom 0 (6–17 th): [b0, b1, b3, b5Max] -> <b0 (0), <b1 (1), <b3 (3), <=b5Max (5), >b5Max (6)
  // Kolom 1–6 (18+ th): [b0, b1, b2, b3, b4, b5] -> <b0 (0), <b1 (1), <b2 (2), <b3 (3), <b4 (4), <b5 (5), >=b5 (6)
  const BATAS = {
    male: [
      [5, 10.5, 25.5, 31],
      [7.5, 10.5, 12.5, 15.5, 18.5, 22],
      [10.5, 13.5, 16.5, 19.5, 22.5, 26.5],
      [14, 17.5, 20.5, 22.5, 25.5, 28.5],
      [16.5, 19.5, 22.5, 24.5, 27.5, 30.5],
      [18, 21.5, 23.5, 25.5, 27.5, 30],
      [18.5, 20.5, 22.5, 24.5, 26.5, 29.5]
    ],
    female: [
      [12, 15.5, 30.5, 36],
      [17.5, 19.5, 21.5, 23.5, 26.5, 31],
      [17, 20.5, 22.5, 25.5, 28.5, 33],
      [18.5, 22.5, 25.5, 28.5, 31.5, 36],
      [22, 25.5, 28.5, 30.5, 33.5, 38],
      [23, 26.5, 29.5, 32.5, 35.5, 38.5],
      [21, 25.5, 28.5, 31.5, 34.5, 37.5]
    ]
  };

  // Format tampilan tabel norma (ringkas tanpa ",00", koma desimal, "—" untuk sel tidak aktif usia 6–17)
  const TABEL = {
    male: [
      ['< 5%', '≤ 7,49%', '≤ 10,49%', '≤ 13,99%', '≤ 16,49%', '≤ 17,99%', '≤ 18,49%'],
      ['5–10,49%', '7,5–10,49%', '10,5–13,49%', '14–17,49%', '16,5–19,49%', '18–21,49%', '18,5–20,49%'],
      ['—', '10,5–12,49%', '13,5–16,49%', '17,5–20,49%', '19,5–22,49%', '21,5–23,49%', '20,5–22,49%'],
      ['10,5–25,49%', '12,5–15,49%', '16,5–19,49%', '20,5–22,49%', '22,5–24,49%', '23,5–25,49%', '22,5–24,49%'],
      ['—', '15,5–18,49%', '19,5–22,49%', '22,5–25,49%', '24,5–27,49%', '25,5–27,49%', '24,5–26,49%'],
      ['25,5–31%', '18,5–21,99%', '22,5–26,49%', '25,5–28,49%', '27,5–30,49%', '27,5–29,99%', '26,5–29,49%'],
      ['> 31%', '≥ 22%', '≥ 26,5%', '≥ 28,5%', '≥ 30,5%', '≥ 30%', '≥ 29,5%']
    ],
    female: [
      ['< 12%', '≤ 17,49%', '≤ 16,99%', '≤ 18,49%', '≤ 21,99%', '≤ 22,99%', '≤ 20,99%'],
      ['12–15,49%', '17,5–19,49%', '17–20,49%', '18,5–22,49%', '22–25,49%', '23–26,49%', '21–25,49%'],
      ['—', '19,5–21,49%', '20,5–22,49%', '22,5–25,49%', '25,5–28,49%', '26,5–29,49%', '25,5–28,49%'],
      ['15,5–30,49%', '21,5–23,49%', '22,5–25,49%', '25,5–28,49%', '28,5–30,49%', '29,5–32,49%', '28,5–31,49%'],
      ['—', '23,5–26,49%', '25,5–28,49%', '28,5–31,49%', '30,5–33,49%', '32,5–35,49%', '31,5–34,49%'],
      ['30,5–36%', '26,5–30,99%', '28,5–32,99%', '31,5–35,99%', '33,5–37,99%', '35,5–38,49%', '34,5–37,49%'],
      ['> 36%', '≥ 31%', '≥ 33%', '≥ 36%', '≥ 38%', '≥ 38,5%', '≥ 37,5%']
    ]
  };

  function bulatkanBf(rawBf) {
    return Math.round(Number(rawBf) * 100) / 100;
  }

  function kelompokUmur(umur) {
    const u = Math.floor(Number(umur));
    return KELOMPOK_UMUR.findIndex((k) => u >= k.min && u <= k.max);
  }

  /**
   * Menentukan kategori kadar lemak menggunakan Batas Nyata Kelas Kontinu.
   * Nilai %BF dibulatkan terlebih dahulu ke 2 angka di belakang koma agar
   * label kategori selalu 100% selaras dengan angka yang ditampilkan di layar.
   */
  function kategori(gender, umur, rawBf) {
    const kol = kelompokUmur(umur);
    const daftar = BATAS[gender];
    if (kol < 0 || !daftar || rawBf == null || !isFinite(Number(rawBf))) {
      return { index: null, nama: null, kelompok: null, bf: null };
    }

    const bf = bulatkanBf(rawBf);
    const b = daftar[kol];
    let idx;

    if (kol === 0) {
      // Kelompok 6–17 tahun: 5 kategori aktif (tanpa Lebih Kurus/Lebih Gemuk dari Rata-rata)
      if (bf < b[0]) idx = 0;
      else if (bf < b[1]) idx = 1;
      else if (bf < b[2]) idx = 3;
      else if (bf <= b[3]) idx = 5;
      else idx = 6;
    } else {
      // Kelompok 18+ tahun: 7 kategori aktif kontinu tanpa celah
      if (bf < b[0]) idx = 0;
      else if (bf < b[1]) idx = 1;
      else if (bf < b[2]) idx = 2;
      else if (bf < b[3]) idx = 3;
      else if (bf < b[4]) idx = 4;
      else if (bf < b[5]) idx = 5;
      else idx = 6;
    }

    return { index: idx, nama: KATEGORI[idx], kelompok: KELOMPOK_UMUR[kol].label, bf };
  }

  /**
   * Mengembalikan batas kontinu kategori "Bagus" sesuai usia & jenis kelamin
   * untuk visualisasi zona ideal pada grafik tren atlet.
   */
  function zonaBagus(gender, umur) {
    const kol = kelompokUmur(umur);
    const daftar = BATAS[gender];
    if (kol < 0 || !daftar) return null;
    const b = daftar[kol];
    const min = kol === 0 ? b[1] : b[2];
    const max = kol === 0 ? b[2] : b[3];
    return {
      min,
      max,
      label: TABEL[gender][3][kol],
      kelompok: KELOMPOK_UMUR[kol].label
    };
  }

  function badge(index, nama) {
    if (index == null) return '<span class="badge badge-abu">Tidak tersedia</span>';
    return `<span class="badge kat-${index}">${U.esc(nama || KATEGORI[index])}</span>`;
  }

  function render(selektor) {
    const el = document.querySelector(selektor);
    if (!el) return;
    const kolom = KELOMPOK_UMUR.map((k) => `<th scope="col">${U.esc(k.header)}</th>`).join('');

    const tabelHtml = ['male', 'female'].map((g) => {
      const labelJk = g === 'male' ? 'Pria' : 'Wanita';
      return `
        <div class="kriteria-blok">
          <h3 class="kriteria-subjudul">Kriteria Kadar Lemak ${labelJk} (% Lemak Tubuh)</h3>
          <div class="tabel-wrapper kriteria-scroll" tabindex="0" role="region" aria-label="Tabel kriteria kadar lemak ${labelJk.toLowerCase()}">
            <table class="tabel-kriteria">
              <caption class="sr-only">Kriteria kadar lemak ${labelJk.toLowerCase()} (% lemak tubuh) berdasarkan kelompok usia</caption>
              <thead>
                <tr>
                  <th scope="col" class="kol-kategori">Kategori</th>
                  ${kolom}
                </tr>
              </thead>
              <tbody>
                ${TABEL[g].map((baris, i) => `
                  <tr>
                    <th scope="row" class="kol-kategori"><i class="dot kat-${i}" aria-hidden="true"></i><span>${U.esc(KATEGORI[i])}</span></th>
                    ${baris.map((v) => `<td class="${v === '—' ? 'sel-kosong' : 'sel-angka'}">${U.esc(v)}</td>`).join('')}
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    }).join('');

    const catatanHtml = `
      <div class="kriteria-catatan">
        <p>*Khusus kelompok usia 6–17 tahun (Lohman et al.), tersedia 5 kategori aktif dan kategori Sangat Kurus (&lt; 5% pria / &lt; 12% wanita) tidak disarankan secara medis.</p>
        <p><strong>Sumber:</strong> Diadaptasi dari <em>NSCA’s Essentials of Personal Training</em> (3rd ed., Table 11.10, hlm. 250). Rentang bilangan bulat asli dikonversi ke batas nyata kelas kontinu (<em>Real Class Limits</em>) agar seluruh hasil perhitungan desimal terklasifikasi presisi tanpa celah.</p>
      </div>`;

    el.innerHTML = tabelHtml + catatanHtml;
  }

  A.Kriteria = { KATEGORI, KELOMPOK_UMUR, BATAS, TABEL, bulatkanBf, kategori, zonaBagus, badge, render };
})(window.AWIM);
