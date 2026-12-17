/* =========================================================
   AWIM - Modul Panduan Visual 4 Titik Ukur Skinfold
   Ilustrasi SVG interaktif (tampak depan & belakang) untuk
   Abdomen, Anterior Suprailiac, Triceps, dan Thigh.
   ========================================================= */
window.AWIM = window.AWIM || {};

(function (A) {
  'use strict';

  const U = A.U;

  // Koordinat dalam viewBox 0 0 440 470 (tampak depan x 0–200, tampak belakang x 220–420).
  const TITIK = [
    {
      id: 'abdomen', no: 1, nama: 'Abdomen', arah: 'Vertikal', tampak: 'Depan',
      x: 86, y: 182, sudut: 0,
      lokasi: 'Sekitar 2 cm di sisi kanan umbilikus (pusar), sejajar dengan pusar.',
      acuan: [
        'Penanda anatomi: umbilikus (pusar).',
        'Jarak: kurang lebih 2 cm ke arah kanan subjek dari tepi pusar.',
        'Arah lipatan: vertikal, sejajar sumbu panjang tubuh.'
      ],
      langkah: [
        'Subjek berdiri tegak, otot perut rileks, dan bernapas normal.',
        'Cubit lipatan kulit dan lemak secara vertikal sekitar 1 cm di atas titik.',
        'Tempatkan rahang caliper tegak lurus lipatan tepat di titik, lalu baca setelah 1–2 detik.'
      ],
      hindari: 'Mengambil lipatan horizontal atau terlalu jauh dari pusar sehingga otot perut ikut terjepit.'
    },
    {
      id: 'suprailiac', no: 2, nama: 'Anterior Suprailiac', arah: 'Diagonal', tampak: 'Depan',
      x: 70, y: 204, sudut: -45,
      lokasi: 'Tepat di atas krista iliaka (tonjolan tulang panggul) pada garis aksila anterior.',
      acuan: [
        'Penanda anatomi: krista iliaka dan garis aksila anterior (garis lurus ke bawah dari lipatan ketiak depan).',
        'Arah lipatan: diagonal mengikuti garis alami krista iliaka, dari atas-luar ke bawah-dalam.',
        'Sisi tubuh: kanan subjek.'
      ],
      langkah: [
        'Minta subjek menyilangkan lengan kanan di depan dada agar area panggul terbuka.',
        'Raba krista iliaka, lalu tandai titik tepat di atasnya pada garis aksila anterior.',
        'Ambil lipatan diagonal, jepit caliper tegak lurus lipatan, lalu baca setelah 1–2 detik.'
      ],
      hindari: 'Mengukur terlalu ke samping (garis midaksila) atau mengambil lipatan vertikal.'
    },
    {
      id: 'triceps', no: 3, nama: 'Triceps', arah: 'Vertikal', tampak: 'Belakang',
      x: 382, y: 160, sudut: -8,
      lokasi: 'Garis tengah belakang lengan atas, di pertengahan antara akromion (ujung bahu) dan olekranon (ujung siku).',
      acuan: [
        'Penanda anatomi: akromion dan olekranon.',
        'Ukur panjang lengan atas dengan pita ukur, lalu tandai titik tengahnya.',
        'Lengan kanan rileks dan lurus di samping tubuh.'
      ],
      langkah: [
        'Subjek berdiri membelakangi penguji, lengan kanan menggantung rileks.',
        'Ambil lipatan vertikal sekitar 1 cm di atas titik tengah, sejajar sumbu panjang lengan.',
        'Jepit caliper tepat di titik tengah, lalu baca setelah 1–2 detik.'
      ],
      hindari: 'Titik bergeser ke sisi samping lengan atau otot triceps ikut terjepit.'
    },
    {
      id: 'thigh', no: 4, nama: 'Thigh (Paha)', arah: 'Vertikal', tampak: 'Depan',
      x: 81, y: 313, sudut: 0,
      lokasi: 'Garis tengah depan paha, di pertengahan antara lipatan inguinal (selangkangan) dan batas atas patella (tempurung lutut).',
      acuan: [
        'Penanda anatomi: lipatan inguinal dan tepi atas patella.',
        'Ukur jarak kedua penanda, lalu tandai titik tengahnya.',
        'Berat badan bertumpu pada kaki kiri; paha kanan rileks.'
      ],
      langkah: [
        'Subjek berdiri dengan lutut kanan sedikit ditekuk dan rileks.',
        'Ambil lipatan vertikal sejajar sumbu panjang paha.',
        'Jepit caliper tepat di titik, lalu baca setelah 1–2 detik.'
      ],
      hindari: 'Otot paha menegang karena berat badan bertumpu di kaki kanan sehingga lipatan sulit diambil.'
    }
  ];

  let aktif = 'abdomen';

  function figur(ox, belakang) {
    const p = [];
    p.push(`<g transform="translate(${ox},0)">`);
    // kaki, lengan, badan, leher, kepala
    p.push('<rect class="tubuh" x="66" y="236" width="30" height="192" rx="14"/>');
    p.push('<rect class="tubuh" x="104" y="236" width="30" height="192" rx="14"/>');
    p.push('<rect class="tubuh" x="38" y="86" width="20" height="152" rx="10" transform="rotate(8 48 86)"/>');
    p.push('<rect class="tubuh" x="142" y="86" width="20" height="152" rx="10" transform="rotate(-8 152 86)"/>');
    p.push('<path class="tubuh" d="M58,82 Q100,68 142,82 L136,200 Q141,224 138,248 L62,248 Q59,224 64,200 Z"/>');
    p.push('<rect class="tubuh" x="91" y="56" width="18" height="20" rx="6"/>');
    p.push('<circle class="tubuh" cx="100" cy="38" r="24"/>');

    if (!belakang) {
      p.push('<circle class="anatomi" cx="100" cy="182" r="2.6"/>');                       // pusar
      p.push('<line class="acuan" x1="70" y1="96" x2="70" y2="222"/>');                      // garis aksila anterior
      p.push('<path class="acuan-tebal" d="M62,228 Q72,212 92,224"/>');                      // krista iliaka
      p.push('<path class="acuan-tebal" d="M64,248 Q82,258 98,272"/>');                      // lipatan inguinal
      p.push('<ellipse class="anatomi-isi" cx="81" cy="382" rx="9" ry="11"/>');              // patella kanan
      p.push('<ellipse class="anatomi-isi" cx="119" cy="382" rx="9" ry="11"/>');
      p.push('<line class="acuan" x1="81" y1="262" x2="81" y2="370"/>');                     // acuan tengah paha
      p.push('<line class="acuan" x1="88" y1="182" x2="97" y2="182"/>');                     // jarak 2 cm dari pusar
      p.push('<text class="lbl-kecil" x="92" y="176" text-anchor="middle">2 cm</text>');
      p.push('<text class="lbl-kecil" x="138" y="385">patella</text>');
    } else {
      p.push('<line class="acuan" x1="100" y1="72" x2="100" y2="240"/>');                    // tulang belakang
      p.push('<path class="acuan" d="M76,104 Q84,132 94,140"/>');
      p.push('<path class="acuan" d="M124,104 Q116,132 106,140"/>');
      p.push('<line class="acuan" x1="152" y1="88" x2="173" y2="236"/>');                    // akromion - olekranon
      p.push('<circle class="anatomi-isi" cx="152" cy="88" r="3.5"/>');
      p.push('<circle class="anatomi-isi" cx="173" cy="236" r="3.5"/>');
      p.push('<text class="lbl-kecil" x="160" y="74">akromion</text>');
      p.push('<text class="lbl-kecil" x="150" y="256">olekranon</text>');
    }

    p.push(`<text class="lbl-sisi" x="30" y="70" text-anchor="middle">${belakang ? 'KIRI' : 'KANAN'}</text>`);
    p.push(`<text class="lbl-sisi" x="170" y="70" text-anchor="middle">${belakang ? 'KANAN' : 'KIRI'}</text>`);
    p.push(`<text class="lbl-figur" x="100" y="458" text-anchor="middle">TAMPAK ${belakang ? 'BELAKANG' : 'DEPAN'}</text>`);
    p.push('</g>');
    return p.join('');
  }

  function titikSvg(t) {
    return `
      <g class="titik" data-titik="${t.id}" tabindex="0" role="button" aria-label="Titik ${t.no}: ${t.nama}">
        <ellipse class="lipatan" cx="${t.x}" cy="${t.y}" rx="5" ry="20" transform="rotate(${t.sudut} ${t.x} ${t.y})"/>
        <circle class="denyut" cx="${t.x}" cy="${t.y}" r="10"/>
        <circle class="inti" cx="${t.x}" cy="${t.y}" r="9"/>
        <text class="no" x="${t.x}" y="${t.y + 3.6}" text-anchor="middle">${t.no}</text>
      </g>`;
  }

  function svgTubuh() {
    return `
      <svg class="svg-tubuh" viewBox="0 0 440 470" role="img"
           aria-label="Ilustrasi tubuh tampak depan dan belakang dengan 4 titik ukur skinfold">
        ${figur(0, false)}
        ${figur(220, true)}
        ${TITIK.map(titikSvg).join('')}
      </svg>`;
  }

  function htmlDetail(t) {
    return `
      <div class="detail-head">
        <span class="detail-no">${t.no}</span>
        <div>
          <h3>${U.esc(t.nama)}</h3>
          <span class="chip">Lipatan ${t.arah}</span>
          <span class="chip chip-alt">Tampak ${t.tampak}</span>
          <span class="chip chip-alt">Sisi kanan</span>
        </div>
      </div>
      <p class="detail-lokasi"><strong>Lokasi:</strong> ${U.esc(t.lokasi)}</p>
      <h4>Acuan Posisi &amp; Ukuran</h4>
      <ul>${t.acuan.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ul>
      <h4>Langkah Pengukuran</h4>
      <ol>${t.langkah.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ol>
      <p class="detail-hindari"><strong>Hindari:</strong> ${U.esc(t.hindari)}</p>`;
  }

  function pilih(id) {
    const t = TITIK.find((x) => x.id === id);
    if (!t) return;
    aktif = id;
    U.$$('#svg-tubuh-wadah .titik').forEach((g) => g.classList.toggle('aktif', g.dataset.titik === id));
    U.$$('#titik-tab button').forEach((b) => {
      const on = b.dataset.titik === id;
      b.classList.toggle('aktif', on);
      b.setAttribute('aria-selected', String(on));
    });
    U.$('#panduan-detail').innerHTML = htmlDetail(t);
  }

  /** Menampilkan panduan satu titik dalam dialog (dipakai di dashboard). */
  function dialog(id) {
    const t = TITIK.find((x) => x.id === id);
    if (!t) return;
    U.$('#titik-isi').innerHTML = htmlDetail(t);
    const dlg = U.$('#dlg-titik');
    if (!dlg.open) dlg.showModal();
  }

  function init() {
    const wadah = U.$('#svg-tubuh-wadah');
    if (!wadah) return;
    wadah.innerHTML = svgTubuh();
    U.$('#titik-tab').innerHTML = TITIK.map((t) =>
      `<button type="button" role="tab" data-titik="${t.id}" aria-selected="false"><b>${t.no}</b> ${U.esc(t.nama)}</button>`
    ).join('');

    const handler = (e) => {
      const el = e.target.closest('[data-titik]');
      if (el) pilih(el.dataset.titik);
    };
    wadah.addEventListener('click', handler);
    U.$('#titik-tab').addEventListener('click', handler);
    wadah.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.titik')) {
        e.preventDefault();
        pilih(e.target.closest('.titik').dataset.titik);
      }
    });
    pilih(aktif);
  }

  A.Panduan = { TITIK, init, pilih, dialog };
})(window.AWIM);
