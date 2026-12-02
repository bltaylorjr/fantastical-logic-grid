// Scene banners for the mystery casebook: one little illustration per mystery
// topic, drawn as SVG (vector, prints sharp at any size). No stock or AI art.
// scene(topicId, { id, bw, w, h }) returns an <svg> 720 x 130 units wide.
// With bw: true every color becomes its gray of the same lightness, for
// black-ink printing.

const gray = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  return `#${y.toString(16).padStart(2, '0').repeat(3)}`;
};

// Small drawing helpers. `c` maps a color for the print mode.
const stars = (c, pts, r = 1.6) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c('#fff7d6')}"/>`).join('');
const pine = (c, x, base, h, col = '#163a2c') => `<path d="M${x} ${base - h}L${x - h * 0.32} ${base - h * 0.45}H${x - h * 0.14}L${x - h * 0.4} ${base}H${x + h * 0.4}L${x + h * 0.14} ${base - h * 0.45}H${x + h * 0.32}Z" fill="${c(col)}"/>`;
const windows = (c, list, col = '#ffd66b') => list.map(([x, y, w = 9, h = 12]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${c(col)}"/>`).join('');
const sky = (c, id, top, bottom) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c(top)}"/><stop offset="1" stop-color="${c(bottom)}"/></linearGradient>`;
const moon = (c, x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.9}" fill="${c('#fff3c4')}" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c('#fff3c4')}"/>`;
const bat = (c, x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0q5-6 10-2q2-4 4 0q2-4 4 0q5-4 10 2q-6-1-9 4q-3-3-5 0q-2-3-5 0q-3-5-9-4z" fill="${c('#141414')}"/>`;

const SCENES = {
  // Country house at night, candles in the windows, a storm far off.
  whodunit: (c, id) => `<defs>${sky(c, `${id}s`, '#1d1b4b', '#5b3b7a')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>${stars(c, [[40, 20], [95, 38], [160, 14], [430, 26], [520, 12], [600, 34], [690, 18]])}
${moon(c, 620, 42, 20)}
<path d="M470 8l-10 26h9l-12 26 24-34h-10l9-18z" fill="${c('#ffe58a')}" opacity=".85"/>
<path d="M0 112q120-20 240-6t260-4t220 6V130H0z" fill="${c('#1a2e25')}"/>
<g fill="${c('#2a2140')}"><path d="M250 112V62l40-28 40 28v50z"/><path d="M320 112V48h120v64z"/><path d="M310 52l70-34 70 34z"/><path d="M430 112V66l38-26 38 26v46z"/><rect x="350" y="22" width="12" height="20"/><rect x="408" y="22" width="12" height="20"/></g>
${windows(c, [[268, 74], [298, 74], [336, 62], [360, 62], [400, 62], [424, 62], [336, 86], [424, 86], [448, 78], [480, 78]])}
<path d="M372 112v-26q8-8 16 0v26z" fill="${c('#ffd66b')}"/>
${pine(c, 200, 116, 58, '#12241c')}${pine(c, 226, 116, 40, '#12241c')}${pine(c, 540, 116, 52, '#12241c')}${pine(c, 566, 116, 36, '#12241c')}`,

  // A museum at night: columns, a guarded diamond and laser beams.
  heist: (c, id) => `<defs>${sky(c, `${id}s`, '#0e2a3f', '#1f5e74')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>${stars(c, [[30, 22], [110, 12], [640, 20], [700, 40], [560, 10]])}
<path d="M120 0L250 130H150z M600 0L470 130h100z" fill="${c('#fffbe0')}" opacity=".12"/>
<rect y="116" width="720" height="14" fill="${c('#0b1c28')}"/>
<g fill="${c('#d9e4ea')}"><path d="M230 46l130-30 130 30z"/><rect x="236" y="46" width="248" height="8"/><rect x="236" y="108" width="248" height="8"/></g>
<g fill="${c('#b7c7d1')}">${[252, 290, 328, 366, 404, 442].map((x) => `<rect x="${x}" y="56" width="14" height="52" rx="2"/>`).join('')}</g>
<path d="M346 62h28l8 10-22 22-22-22z" fill="${c('#7fe3ff')}" stroke="${c('#e9fbff')}" stroke-width="1.5"/>
<path d="M346 72h36M360 62l-6 10 6 22 6-22-6-10" stroke="${c('#e9fbff')}" stroke-width="1" fill="none"/>
<path d="M0 84L720 66M0 98L720 112M140 130L300 40M580 130L420 40" stroke="${c('#ff3b4e')}" stroke-width="1.3" opacity=".75"/>
<path d="M392 58l3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="${c('#fff')}"/>`,

  // A small town street at dusk, a poster on the lamppost, footprints.
  missing: (c, id) => `<defs>${sky(c, `${id}s`, '#f39a5b', '#ffd59a')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>
<circle cx="560" cy="88" r="34" fill="${c('#ffecb3')}" opacity=".8"/>
<g fill="${c('#5a3d52')}"><path d="M0 116V70h60V54l20-16 20 16v62z"/><path d="M110 116V60h70v56z"/><path d="M190 116V74l35-24 35 24v42z"/><path d="M470 116V62h60l14-18 14 18v54z"/><path d="M570 116V76h80V58h40v58z"/></g>
${windows(c, [[18, 82], [40, 82], [126, 72], [152, 72], [206, 84], [232, 84], [486, 74], [510, 74], [590, 88], [616, 88], [668, 70]], '#ffe39a')}
<rect y="116" width="720" height="14" fill="${c('#3e2b3a')}"/>
<rect x="330" y="30" width="6" height="86" fill="${c('#2b2030')}"/><path d="M318 30h30l-6-10h-18z" fill="${c('#2b2030')}"/><circle cx="333" cy="34" r="5" fill="${c('#fff1a8')}"/>
<rect x="340" y="54" width="44" height="48" fill="${c('#fbf4e2')}" transform="rotate(4 362 78)"/>
<text x="362" y="68" font-family="Cinzel,serif" font-size="9" font-weight="700" text-anchor="middle" fill="${c('#b3262f')}" transform="rotate(4 362 78)">MISSING</text>
<text x="362" y="96" font-family="Cinzel,serif" font-size="24" font-weight="700" text-anchor="middle" fill="${c('#3a2a3a')}" transform="rotate(4 362 78)">?</text>
<g fill="${c('#2b2030')}" opacity=".6">${[[400, 122], [418, 118], [436, 123], [454, 119], [472, 124]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2"/>`).join('')}</g>`,

  // A village green: cottages, a church spire, bunting and a teapot.
  cozy: (c, id) => `<defs>${sky(c, `${id}s`, '#9fd6f2', '#e4f5fb')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>
<g fill="${c('#ffffff')}" opacity=".9"><ellipse cx="90" cy="28" rx="30" ry="10"/><ellipse cx="115" cy="22" rx="20" ry="10"/><ellipse cx="560" cy="30" rx="34" ry="11"/><ellipse cx="590" cy="24" rx="22" ry="10"/></g>
<path d="M0 104q180-30 360 0t360-6V130H0z" fill="${c('#7cc36a')}"/><path d="M0 116q200-16 400 0t320 0V130H0z" fill="${c('#5aa65a')}"/>
<g><rect x="80" y="74" width="70" height="36" fill="${c('#f3e1c0')}"/><path d="M72 76l43-28 43 28z" fill="${c('#a8553a')}"/><rect x="108" y="90" width="12" height="20" fill="${c('#6b3e2e')}"/>${windows(c, [[88, 84, 12, 10], [130, 84, 12, 10]], '#8fd0ef')}</g>
<g><rect x="520" y="80" width="64" height="32" fill="${c('#f6ead2')}"/><path d="M512 82l40-26 40 26z" fill="${c('#7d6aa8')}"/>${windows(c, [[530, 90, 11, 10], [564, 90, 11, 10]], '#8fd0ef')}</g>
<g fill="${c('#e9e2d4')}"><rect x="300" y="56" width="40" height="52"/><path d="M296 58l24-14 24 14z"/><rect x="312" y="18" width="16" height="30"/><path d="M308 20l12-18 12 18z"/></g>
<circle cx="320" cy="30" r="4" fill="${c('#f2c14e')}"/><path d="M314 108v-18q6-8 12 0v18z" fill="${c('#6b3e2e')}"/>
<path d="M150 60Q235 82 300 60M340 60Q430 84 520 62" stroke="${c('#555')}" stroke-width="1" fill="none"/>
${[[170, 66, '#e94e5b'], [195, 71, '#f2c14e'], [220, 74, '#4aa3df'], [245, 74, '#7cc36a'], [270, 70, '#e94e5b'], [360, 66, '#f2c14e'], [390, 72, '#4aa3df'], [420, 75, '#e94e5b'], [450, 74, '#7cc36a'], [480, 70, '#f2c14e']].map(([x, y, col]) => `<path d="M${x - 6} ${y - 3}h12l-6 11z" fill="${c(col)}"/>`).join('')}
<g transform="translate(640 96)"><ellipse cx="0" cy="0" rx="16" ry="12" fill="${c('#4aa3df')}"/><path d="M14-4q12-2 10 10" stroke="${c('#4aa3df')}" stroke-width="3" fill="none"/><path d="M-16-2q-10-6-12 2" stroke="${c('#4aa3df')}" stroke-width="3" fill="none"/><rect x="-6" y="-16" width="12" height="5" rx="2" fill="${c('#2f7fb4')}"/></g>`,

  // A crooked house on a hill under a full moon, bats and a ghost.
  haunted: (c, id) => `<defs>${sky(c, `${id}s`, '#0f2e2b', '#3c6e5c')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>${stars(c, [[60, 18], [150, 30], [250, 12], [480, 20], [690, 26]])}
${moon(c, 560, 46, 30)}
<path d="M0 130V108q160-40 330-34t390 30V130z" fill="${c('#13201d')}"/>
<g fill="${c('#1c1c22')}"><path d="M280 82l40-36 40 36v-0z"/><rect x="288" y="80" width="64" height="30" transform="rotate(-2 320 95)"/><path d="M340 70l26-24 26 24z"/><rect x="346" y="68" width="40" height="40"/><rect x="300" y="40" width="8" height="22"/></g>
${windows(c, [[300, 88, 10, 12], [328, 86, 10, 12], [360, 78, 10, 12]], '#c7ff9e')}
<path d="M90 106q2-28 20-28t20 28l-6-5-7 5-7-5-7 5-7-5z" fill="${c('#f4f7f2')}" opacity=".9"/><circle cx="104" cy="90" r="2.2" fill="${c('#1c1c22')}"/><circle cx="116" cy="90" r="2.2" fill="${c('#1c1c22')}"/>
${bat(c, 450, 30)}${bat(c, 500, 54, 0.8)}${bat(c, 610, 20, 0.7)}${bat(c, 200, 26, 0.9)}
<path d="M640 128V92l-6-6M640 98l8-8M640 108l-10-6" stroke="${c('#13201d')}" stroke-width="4" fill="none"/>`,

  // Rain on the city at night, a streetlight and a figure in a hat.
  noir: (c, id) => `<defs>${sky(c, `${id}s`, '#0c1424', '#2c3e5c')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>
<g fill="${c('#141c2c')}"><rect x="0" y="50" width="60" height="80"/><rect x="62" y="30" width="44" height="100"/><rect x="110" y="62" width="70" height="68"/><rect x="430" y="40" width="54" height="90"/><rect x="488" y="20" width="40" height="110"/><rect x="532" y="56" width="80" height="74"/><rect x="616" y="36" width="104" height="94"/></g>
${windows(c, [[10, 60, 6, 8], [30, 76, 6, 8], [72, 40, 6, 8], [88, 58, 6, 8], [124, 72, 6, 8], [150, 90, 6, 8], [440, 52, 6, 8], [462, 80, 6, 8], [498, 34, 6, 8], [546, 66, 6, 8], [580, 84, 6, 8], [630, 48, 6, 8], [670, 70, 6, 8], [700, 52, 6, 8]], '#ffd36b')}
<rect x="630" y="92" width="58" height="16" rx="2" fill="${c('#ff4fa3')}" opacity=".85"/><text x="659" y="104" font-family="Cinzel,serif" font-size="10" font-weight="700" text-anchor="middle" fill="${c('#ffe6f3')}">DINER</text>
<path d="M300 22L240 124h120z" fill="${c('#fff3c4')}" opacity=".22"/>
<rect x="296" y="22" width="6" height="104" fill="${c('#0a0f1a')}"/><path d="M286 22h26l-4-8h-18z" fill="${c('#0a0f1a')}"/><circle cx="299" cy="25" r="4" fill="${c('#fff3c4')}"/>
<g fill="${c('#0a0f1a')}"><path d="M352 126l4-40q0-8 10-10h12q10 2 10 10l4 40z"/><circle cx="372" cy="66" r="9"/><path d="M356 62h32l-4-4h-4l-2-8h-12l-2 8h-4z"/></g>
<rect y="124" width="720" height="6" fill="${c('#0a0f1a')}"/>
<g stroke="${c('#9fb6d9')}" stroke-width="1" opacity=".45">${Array.from({ length: 40 }, (_, i) => { const x = (i * 37) % 720; const y = (i * 53) % 110; return `<path d="M${x} ${y}l-4 12"/>`; }).join('')}</g>`,

  // A grand ocean liner at sunset with gulls.
  liner: (c, id) => `<defs>${sky(c, `${id}s`, '#f48c6a', '#ffd9a0')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>
<circle cx="150" cy="96" r="30" fill="${c('#ffe58a')}"/>
<rect y="96" width="720" height="34" fill="${c('#2d6c8f')}"/>
<g stroke="${c('#bfe3f2')}" stroke-width="1.5" fill="none" opacity=".7"><path d="M20 108q15-6 30 0t30 0M120 118q15-6 30 0t30 0M560 110q15-6 30 0t30 0M640 122q15-6 30 0"/></g>
<path d="M300 98h300l-22 22H326z" fill="${c('#1d2333')}"/><rect x="326" y="80" width="244" height="18" fill="${c('#f3efe6')}"/><rect x="352" y="68" width="190" height="12" fill="${c('#f3efe6')}"/>
${[380, 430, 480].map((x) => `<rect x="${x}" y="38" width="22" height="30" fill="${c('#d23c3c')}"/><rect x="${x}" y="38" width="22" height="7" fill="${c('#1d2333')}"/>`).join('')}
<g fill="${c('#2d6c8f')}">${Array.from({ length: 14 }, (_, i) => `<circle cx="${340 + i * 16}" cy="89" r="2.5"/>`).join('')}</g>
<path d="M300 98V60" stroke="${c('#1d2333')}" stroke-width="2"/><path d="M300 60L370 38L560 38L600 60" stroke="${c('#1d2333')}" stroke-width="1" fill="none"/>
<g stroke="${c('#3a3a3a')}" stroke-width="2" fill="none"><path d="M620 30q6-6 12 0q6-6 12 0"/><path d="M660 50q5-5 10 0q5-5 10 0"/><path d="M230 26q5-5 10 0q5-5 10 0"/></g>`,

  // The schoolhouse with its bell tower and a clock, an apple tree.
  school: (c, id) => `<defs>${sky(c, `${id}s`, '#78c3f0', '#d8f0fb')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>
<circle cx="80" cy="34" r="16" fill="${c('#ffd84a')}"/>
<rect y="112" width="720" height="18" fill="${c('#6dbb5c')}"/>
<rect x="250" y="62" width="220" height="52" fill="${c('#c8483c')}"/><path d="M240 64l120-26 120 26z" fill="${c('#7a2b2b')}"/>
<rect x="340" y="12" width="40" height="34" fill="${c('#c8483c')}"/><path d="M334 14l26-12 26 12z" fill="${c('#7a2b2b')}"/>
<path d="M352 40v-14q8-10 16 0v14z" fill="${c('#3a2020')}"/><path d="M354 36q6-8 12 0z" fill="${c('#f2c14e')}"/>
<circle cx="360" cy="56" r="9" fill="${c('#fff')}" stroke="${c('#3a2020')}" stroke-width="1.5"/><path d="M360 56v-6M360 56h4" stroke="${c('#3a2020')}" stroke-width="1.4"/>
${windows(c, [[266, 76, 18, 18], [298, 76, 18, 18], [404, 76, 18, 18], [436, 76, 18, 18]], '#d8f0fb')}
<path d="M348 114V88h24v26z" fill="${c('#6b3e2e')}"/>
<rect x="590" y="74" width="10" height="40" fill="${c('#6b4a2e')}"/><circle cx="595" cy="62" r="30" fill="${c('#4f9e46')}"/>
${[[580, 54], [606, 50], [594, 72], [616, 66], [574, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${c('#e23b3b')}"/>`).join('')}
<g transform="translate(120 96) rotate(-20)"><rect width="90" height="10" fill="${c('#f2c14e')}"/><path d="M90 0l14 5-14 5z" fill="${c('#f3d9b0')}"/><rect x="-10" width="10" height="10" fill="${c('#e889a4')}"/></g>`,

  // The big top: striped tent, flags and stars.
  circus: (c, id) => `<defs>${sky(c, `${id}s`, '#2a1a5e', '#6b3fa0')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>${stars(c, [[40, 20], [120, 40], [200, 16], [520, 22], [600, 44], [680, 18]], 2)}
<rect y="114" width="720" height="16" fill="${c('#3b2a1a')}"/>
<g>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M360 18L${250 + i * 27.5} 114h27.5z" fill="${c(i % 2 ? '#fff4e6' : '#d8343f')}"/>`).join('')}</g>
<path d="M250 114q55-30 110-30t110 30" fill="none" stroke="${c('#f2c14e')}" stroke-width="3"/>
<path d="M340 114v-22q20-16 40 0v22z" fill="${c('#2a1a5e')}"/>
<path d="M360 18V4l18 6-18 6" fill="${c('#f2c14e')}" stroke="${c('#f2c14e')}"/>
<g>${[[150, 70, '#d8343f', '#fff4e6'], [570, 70, '#4aa3df', '#fff4e6']].map(([x, y, a, b]) => `<path d="M${x} ${y - 40}L${x - 40} ${y + 44}h80z" fill="${c(a)}"/><path d="M${x} ${y - 40}L${x - 14} ${y + 44}h28z" fill="${c(b)}"/>`).join('')}</g>
<path d="M190 40Q275 70 360 22T530 40" stroke="${c('#ddd')}" stroke-width="1" fill="none"/>
${[[210, 48, '#f2c14e'], [240, 56, '#4aa3df'], [270, 56, '#d8343f'], [300, 46, '#7cc36a'], [420, 28, '#f2c14e'], [450, 32, '#4aa3df'], [480, 36, '#d8343f']].map(([x, y, col]) => `<path d="M${x - 5} ${y}h10l-5 9z" fill="${c(col)}"/>`).join('')}`,

  // A stage with red curtains, a spotlight and theater masks.
  theater: (c, id) => `<defs>${sky(c, `${id}s`, '#1a0f14', '#3a1d26')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>
<path d="M360 0L250 118h220z" fill="${c('#fff1c9')}" opacity=".2"/><ellipse cx="360" cy="116" rx="110" ry="9" fill="${c('#fff1c9')}" opacity=".35"/>
<rect y="112" width="720" height="18" fill="${c('#6b3e22')}"/><rect y="112" width="720" height="3" fill="${c('#9a6a3e')}"/>
<path d="M0 0h250q-30 50-40 112H0z" fill="${c('#a3172c')}"/><path d="M720 0H470q30 50 40 112h210z" fill="${c('#a3172c')}"/>
<g stroke="${c('#7a0f20')}" stroke-width="3" fill="none">${[40, 90, 140, 190].map((x) => `<path d="M${x} 0q-6 56 ${-x * 0.05} 112"/>`).join('')}${[680, 630, 580, 530].map((x) => `<path d="M${x} 0q6 56 ${(720 - x) * 0.05} 112"/>`).join('')}</g>
<path d="M0 0h720v14q-20 10-40 0t-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0-40 0z" fill="${c('#c9a227')}"/>
<g transform="translate(330 64)"><path d="M0 0h26q0 26-13 30Q0 26 0 0z" fill="${c('#f6efe1')}"/><path d="M5 9q3-3 6 0M15 9q3-3 6 0M6 19q7 6 14 0" stroke="${c('#1a0f14')}" stroke-width="2" fill="none"/></g>
<g transform="translate(364 70) rotate(12)"><path d="M0 0h26q0 26-13 30Q0 26 0 0z" fill="${c('#c9a227')}"/><path d="M5 11q3 3 6 0M15 11q3 3 6 0M7 23q6-6 12 0" stroke="${c('#1a0f14')}" stroke-width="2" fill="none"/></g>`,

  // Summer camp at night: pines, a tent, a campfire and the lake.
  camp: (c, id) => `<defs>${sky(c, `${id}s`, '#0b1e3f', '#2d4f7c')}</defs>
<rect width="720" height="130" fill="url(#${id}s)"/>${stars(c, [[30, 14], [80, 34], [140, 20], [210, 40], [300, 12], [420, 30], [470, 14], [530, 36], [610, 16], [680, 30]], 1.5)}
${moon(c, 120, 36, 14)}
<rect y="100" width="720" height="30" fill="${c('#1b3a5c')}"/><path d="M0 100h720" stroke="${c('#5f8fbf')}" stroke-width="1"/>
<path d="M360 104q-150-4-320 0V130h640V104q-170-4-320 0z" fill="${c('#25402b')}"/>
${pine(c, 30, 104, 70)}${pine(c, 70, 104, 54)}${pine(c, 640, 104, 74)}${pine(c, 690, 104, 56)}${pine(c, 600, 104, 46)}
<path d="M250 112l40-50 40 50z" fill="${c('#f08a3c')}"/><path d="M290 62l-10 50h20z" fill="${c('#b85a1e')}"/>
<circle cx="420" cy="108" r="26" fill="${c('#ffb347')}" opacity=".25"/>
<path d="M408 114l24-6M408 108l24 6" stroke="${c('#5a3a22')}" stroke-width="4"/>
<path d="M420 108q-12-12 0-30q4 10 8 6q6 14-8 24z" fill="${c('#ff7a2f')}"/><path d="M420 108q-6-8 0-16q6 8 0 16z" fill="${c('#ffd84a')}"/>
<path d="M500 116h50l6-6h-62z" fill="${c('#8a5a3a')}"/>`,
};

export const SCENE_TOPICS = Object.keys(SCENES);

export function scene(topic, { id = topic, bw = false, w = '100%', h = 'auto', cls = 'scene' } = {}) {
  const draw = SCENES[topic] || SCENES.whodunit;
  const c = bw ? gray : (x) => x;
  return `<svg class="${cls}" viewBox="0 0 720 130" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><clipPath id="${id}c"><rect width="720" height="130" rx="10"/></clipPath><g clip-path="url(#${id}c)">${draw(c, id)}</g></svg>`;
}
