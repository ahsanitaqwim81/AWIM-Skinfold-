/* =========================================================
   AWIM - Modul Kriteria Kadar Lemak
   Satu sumber data untuk: tabel kriteria (tampilan) dan
   penentuan kategori hasil pengukuran.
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
    'Obesitas'
  ];

  const KELOMPOK_UMUR = [
    { label: '6–17', min: 6, max: 17 },
    { label: '18–25', min: 18, max: 25 },
    { label: '26–35', min: 26, max: 35 },
    { label: '36–45', min: 36, max: 45 },
    { label: '46–55', min: 46, max: 55 },
    { label: '56–65', min: 56, max: 65 },
    { label: '66+', min: 66, max: Infinity }
  ];

  // Baris = kategori (urutan KATEGORI), kolom = kelompok umur. "–" = tidak tersedia.
  const TABEL = {
    male: [
      ['<5', '3–7', '4–10', '5–13', '8–16', '11–17', '12–18'],
      ['5–10', '8–10', '11–13', '14–17', '17–19', '18–21', '19–20'],
      ['–', '11–12', '14–16', '18–20', '20–22', '22–23', '21–22'],
      ['11–25', '13–15', '17–19', '21–22', '23–24', '24–25', '23–24'],
      ['–', '16–18', '20–22', '23–25', '25–27', '26–27', '25–26'],
      ['26–31', '19–21', '23–26', '26–28', '28–30', '28–29', '27–29'],
      ['>31', '22–35', '27–38', '29–39', '31–40', '31–40', '30–39']
    ],
    female: [
      ['<12', '9–17', '7–16', '9–18', '12–21', '12–22', '11–20'],
      ['12–15', '18–19', '17–20', '19–22', '22–25', '23–26', '21–25'],
      ['–', '20–21', '21–22', '23–25', '26–28', '27–29', '26–28'],
      ['16–30', '22–23', '23–25', '26–28', '29–30', '30–32', '29–31'],
      ['–', '24–26', '26–28', '29–31', '31–33', '33–35', '32–34'],
      ['31–36', '27–30', '29–32', '32–35', '34–37', '36–38', '35–37'],
      ['>36', '31–43', '33–46', '36–47', '38–50', '39–49', '38–45']
    ]
  };

  /** Batas bawah sebuah sel tabel. null = kategori tidak tersedia. */
  function batasBawah(sel) {
    if (sel === '–') return null;
    if (sel.startsWith('<')) return -Infinity;
    if (sel.startsWith('>')) return Number(sel.slice(1)) + 1;
    return Number(sel.split('–')[0]);
  }

  function kelompokUmur(umur) {
    const u = Math.floor(umur);
    return KELOMPOK_UMUR.findIndex((k) => u >= k.min && u <= k.max);
  }

  /**
   * Menentukan kategori kadar lemak.
   * Nilai masuk ke kategori terakhir yang batas bawahnya <= %lemak
   * (nilai desimal di antara dua rentang tetap di kategori bawah).
   */
  function kategori(gender, umur, bf) {
    const kol = kelompokUmur(umur);
    const tabel = TABEL[gender];
    if (kol < 0 || !tabel) {
      return { index: null, nama: null, kelompok: null };
    }
    let idx = 0;
    tabel.forEach((baris, i) => {
      const min = batasBawah(baris[kol]);
      if (min != null && bf >= min) idx = i;
    });
    return { index: idx, nama: KATEGORI[idx], kelompok: KELOMPOK_UMUR[kol].label };
  }

  function badge(index, nama) {
    if (index == null) return '<span class="badge badge-abu">Tidak tersedia</span>';
    return `<span class="badge kat-${index}">${U.esc(nama || KATEGORI[index])}</span>`;
  }

  function render(selektor) {
    const el = document.querySelector(selektor);
    if (!el) return;
    const kolom = KELOMPOK_UMUR.map((k) => `<th scope="col">${k.label}</th>`).join('');
    el.innerHTML = ['male', 'female'].map((g) => `
      <div class="tabel-wrapper">
        <table class="tabel-kriteria">
          <caption class="sr-only">Kriteria kadar lemak ${g === 'male' ? 'pria' : 'wanita'} dalam persen</caption>
          <thead>
            <tr><th class="kondisi">Kondisi</th><th colspan="7" class="umur">Umur (tahun)</th></tr>
            <tr><th colspan="8" class="judul">KRITERIA KADAR LEMAK ${g === 'male' ? 'PRIA' : 'WANITA'}</th></tr>
            <tr class="sub-umur"><th></th>${kolom}</tr>
          </thead>
          <tbody>
            ${TABEL[g].map((baris, i) => `
              <tr>
                <th scope="row"><i class="dot kat-${i}"></i>${KATEGORI[i]}</th>
                ${baris.map((v) => `<td>${U.esc(v)}</td>`).join('')}
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`).join('');
  }

  A.Kriteria = { KATEGORI, KELOMPOK_UMUR, TABEL, kategori, badge, render };
})(window.AWIM);
