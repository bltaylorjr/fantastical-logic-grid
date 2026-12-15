// Cover art for The Fantastical Logic Grid: Realms of Magic, drawn here as SVG
// (no stock art, no AI images): a deep night sky with soft nebula light and a
// field of stars, a great halo moon, a dragon crossing it, layered misty
// mountains, a lit castle on its cliff, and an old parchment logic grid in a
// gold frame with a wax seal, floating in a trail of magic light. Lettering is
// gold leaf (Cinzel Decorative, Cinzel, Cormorant Garamond). The cover is
// rendered at 300 dpi, so the soft glows and blurs print exactly as drawn.

// A small seeded random source, so every build draws the same picture.
export function rng(seed) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const f1 = (n) => n.toFixed(1);

// Shared gradients and filters (put once in the page).
export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#fff6d2"/><stop offset=".25" stop-color="#f0cf78"/><stop offset=".48" stop-color="#b8862b"/>
 <stop offset=".6" stop-color="#f8e19a"/><stop offset=".8" stop-color="#cf9c34"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>
<linearGradient id="goldH" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0" stop-color="#8a5a12" stop-opacity="0"/><stop offset=".2" stop-color="#d9ad4f"/><stop offset=".5" stop-color="#fff1bf"/>
 <stop offset=".8" stop-color="#d9ad4f"/><stop offset="1" stop-color="#8a5a12" stop-opacity="0"/></linearGradient>
<linearGradient id="goldFrame" x1="0" y1="0" x2="1" y2="1">
 <stop offset="0" stop-color="#fff1bf"/><stop offset=".3" stop-color="#c8962e"/><stop offset=".5" stop-color="#f6dc8f"/><stop offset=".75" stop-color="#9a6a1c"/><stop offset="1" stop-color="#e9c46a"/></linearGradient>
<radialGradient id="moon" cx=".42" cy=".4" r=".62">
 <stop offset="0" stop-color="#fffdf2"/><stop offset=".55" stop-color="#f6efd8"/><stop offset=".85" stop-color="#e6dcc0"/><stop offset="1" stop-color="#cfc3a6"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#fff6d8" stop-opacity=".75"/><stop offset=".22" stop-color="#ffe7b0" stop-opacity=".35"/>
 <stop offset=".5" stop-color="#b9a6ff" stop-opacity=".12"/><stop offset="1" stop-color="#6a5acd" stop-opacity="0"/></radialGradient>
<radialGradient id="neb1"><stop offset="0" stop-color="#7d4bc2" stop-opacity=".55"/><stop offset="1" stop-color="#7d4bc2" stop-opacity="0"/></radialGradient>
<radialGradient id="neb2"><stop offset="0" stop-color="#2a8fa8" stop-opacity=".45"/><stop offset="1" stop-color="#2a8fa8" stop-opacity="0"/></radialGradient>
<radialGradient id="neb3"><stop offset="0" stop-color="#c2508e" stop-opacity=".32"/><stop offset="1" stop-color="#c2508e" stop-opacity="0"/></radialGradient>
<radialGradient id="glowGold"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".85"/><stop offset=".4" stop-color="#f0b860" stop-opacity=".3"/><stop offset="1" stop-color="#f0b860" stop-opacity="0"/></radialGradient>
<radialGradient id="win"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#ffb648" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient>
<radialGradient id="sparkle"><stop offset="0" stop-color="#fffbe8" stop-opacity="1"/><stop offset=".25" stop-color="#ffe7a3" stop-opacity=".6"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
<radialGradient id="seal" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#d6404f"/><stop offset=".5" stop-color="#9c1424"/><stop offset="1" stop-color="#5a0711"/></radialGradient>
<linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf3dc"/><stop offset=".55" stop-color="#f3e6c4"/><stop offset="1" stop-color="#e3cf9f"/></linearGradient>
<radialGradient id="paperEdge" cx=".5" cy=".5" r=".72"><stop offset=".7" stop-color="#7a5320" stop-opacity="0"/><stop offset="1" stop-color="#7a5320" stop-opacity=".38"/></radialGradient>
<linearGradient id="castle" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#070918"/><stop offset=".7" stop-color="#0d1130"/><stop offset="1" stop-color="#1b2150"/></linearGradient>
<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b7b4ff" stop-opacity="0"/><stop offset=".5" stop-color="#b7b4ff" stop-opacity=".22"/><stop offset="1" stop-color="#b7b4ff" stop-opacity="0"/></linearGradient>
<filter id="blur60" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter>
<filter id="blur24" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="24"/></filter>
<filter id="blur8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="blur3" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="blur1"><feGaussianBlur stdDeviation="1.1"/></filter>
<filter id="moonTex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="11"/>
 <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .52  0 0 0 0 .45  0 0 0 -2.2 1.25"/><feGaussianBlur stdDeviation="1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="paperTex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="5"/>
 <feColorMatrix values="0 0 0 0 .42  0 0 0 0 .3  0 0 0 0 .15  0 0 0 .16 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"/><feOffset dy="16"/><feComponentTransfer><feFuncA type="linear" slope=".7"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs></svg>`;

// Night sky across the whole wrap: gradient, nebula clouds, stars.
export function sky(w, h, seed = 3) {
  const r = rng(seed), out = [];
  out.push(`<linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05071a"/><stop offset=".35" stop-color="#0d1238"/><stop offset=".62" stop-color="#211a55"/><stop offset=".8" stop-color="#3b2a6e"/><stop offset="1" stop-color="#1a1440"/></linearGradient>`);
  out.push(`<rect width="${w}" height="${h}" fill="url(#skyG)"/>`);
  // Nebula: big soft clouds.
  for (let i = 0; i < 22; i++) {
    const g = ['neb1', 'neb2', 'neb3'][i % 3];
    out.push(`<ellipse cx="${f1(r() * w)}" cy="${f1(r() * h * 0.75)}" rx="${f1(120 + r() * 260)}" ry="${f1(60 + r() * 140)}" fill="url(#${g})" transform="rotate(${f1(-25 + r() * 50)})" filter="url(#blur60)" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`);
  }
  // A faint milky band.
  out.push(`<path d="M${-50} ${h * 0.55}C${w * 0.3} ${h * 0.25} ${w * 0.6} ${h * 0.35} ${w + 50} ${h * 0.05}" stroke="#c9c2ff" stroke-width="160" fill="none" opacity=".06" filter="url(#blur60)"/>`);
  // Stars.
  const st = [];
  for (let i = 0; i < 2600; i++) {
    const x = r() * w, y = Math.pow(r(), 1.25) * h * 0.85, s = Math.pow(r(), 3) * 1.5 + 0.25;
    st.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${s.toFixed(2)}" fill="${r() < 0.85 ? '#fff' : r() < 0.5 ? '#ffe7b0' : '#bcd4ff'}" opacity="${(0.25 + r() * 0.75).toFixed(2)}"/>`);
  }
  out.push(`<g>${st.join('')}</g>`);
  return out.join('');
}

// Tiny four-point glints.
export function sparkles(w, h, n, seed, { x0 = 0, y0 = 0, avoid = [] } = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * w, y = y0 + r() * h, s = 1.5 + Math.pow(r(), 2) * 5;
    if (avoid.some(([a, b, c, d]) => x > a && x < c && y > b && y < d)) continue;
    out.push(glint(x, y, s, 0.4 + r() * 0.6));
  }
  return out.join('');
}
export const glint = (x, y, s, o = 1) => `<g transform="translate(${f1(x)} ${f1(y)})" opacity="${o.toFixed(2)}"><circle r="${f1(s * 2.4)}" fill="url(#sparkle)"/><path d="M0 ${f1(-s * 2.6)}L${f1(s * 0.26)} 0L0 ${f1(s * 2.6)}L${f1(-s * 0.26)} 0ZM${f1(-s * 2.6)} 0L0 ${f1(s * 0.26)}L${f1(s * 2.6)} 0L0 ${f1(-s * 0.26)}Z" fill="#fff8de"/></g>`;

// A moon with a halo and soft maria.
export function moon(cx, cy, R) {
  return `<circle cx="${cx}" cy="${cy}" r="${R * 3.4}" fill="url(#halo)"/>
<circle cx="${cx}" cy="${cy}" r="${R * 1.25}" fill="#fff4d6" opacity=".22" filter="url(#blur24)"/>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#moon)"/>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="#fff" filter="url(#moonTex)" opacity=".9"/>
<g fill="#b9ac8c" opacity=".28" filter="url(#blur3)"><ellipse cx="${cx - R * 0.3}" cy="${cy - R * 0.25}" rx="${R * 0.28}" ry="${R * 0.2}"/><ellipse cx="${cx + R * 0.2}" cy="${cy + R * 0.12}" rx="${R * 0.22}" ry="${R * 0.3}"/><ellipse cx="${cx - R * 0.12}" cy="${cy + R * 0.42}" rx="${R * 0.18}" ry="${R * 0.12}"/><ellipse cx="${cx + R * 0.45}" cy="${cy - R * 0.38}" rx="${R * 0.12}" ry="${R * 0.09}"/></g>`;
}

// A mountain ridge from x0 to x1 around baseline y with peaks up to amp.
export function ridge(x0, x1, y, amp, seed, fill, { bottom, step = 6, rough = 0.35 } = {}) {
  const r = rng(seed), pts = [];
  const peaks = [];
  for (let x = x0 - 200; x < x1 + 200; x += 120 + r() * 220) peaks.push([x, y - amp * (0.35 + r() * 0.65)]);
  const hAt = (x) => {
    let best = y;
    for (const [px, py] of peaks) { const d = Math.abs(x - px), sl = 0.55 + (Math.abs(px) % 7) * 0.08; best = Math.min(best, py + d * sl); }
    return best;
  };
  let jitter = 0;
  for (let x = x0; x <= x1 + step; x += step) { jitter = jitter * 0.7 + (r() - 0.5) * amp * rough * 0.12; pts.push(`${f1(x)} ${f1(hAt(x) + jitter)}`); }
  return `<path d="M${x0} ${bottom}L${pts.join('L')}L${x1 + step} ${bottom}Z" fill="${fill}"/>`;
}

// A drifting mist band.
export const mistBand = (x, y, w, h, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#mist)" opacity="${o}" filter="url(#blur24)"/>`;

// The castle on its cliff, drawn at the origin (about 330 wide, 420 tall), base at y = 0.
export function castle(seed = 5) {
  const r = rng(seed);
  const tower = (x, w, h, roof, { flag = false } = {}) => {
    const top = -h;
    const roofH = roof * w;
    let s = `<rect x="${x}" y="${top}" width="${w}" height="${h}"/>`;
    s += `<path d="M${x - w * 0.18} ${top}L${x + w / 2} ${top - roofH}L${x + w * 1.18} ${top}Z"/>`;
    if (flag) s += `<path d="M${x + w / 2} ${top - roofH}v-26" stroke="#0a0d22" stroke-width="2"/><path d="M${x + w / 2} ${top - roofH - 26}q12 3 22 -1q-8 6 -1 11q-11 3 -21 -2z"/>`;
    return s;
  };
  const crenel = (x, w, y) => { let s = ''; for (let i = 0; i < w; i += 10) s += `<rect x="${x + i}" y="${y - 7}" width="6" height="8"/>`; return s; };
  let body = '';
  // Cliff.
  body += `<path d="M-60 60L-60 -40C-20 -60 10 -90 40 -96C80 -104 120 -92 160 -100C210 -110 250 -96 290 -80C320 -66 350 -40 380 -10L420 60Z"/>`;
  // Walls.
  body += `<rect x="20" y="-160" width="280" height="70"/>${crenel(20, 280, -160)}`;
  body += tower(10, 34, 150, 1.6) + tower(276, 36, 170, 1.7, { flag: true });
  body += `<rect x="70" y="-230" width="170" height="140"/>${crenel(70, 170, -230)}`;
  body += tower(56, 40, 250, 1.9, { flag: true }) + tower(210, 44, 270, 1.8);
  body += tower(130, 54, 330, 2.1, { flag: true });
  body += tower(112, 20, 280, 2.4) + tower(186, 20, 290, 2.4);
  // Bridge arches to the right.
  body += `<path d="M300 -96h90v14c-10 0 -14 8 -14 20v62h-12v-62c0-12-6-20-16-20s-16 8-16 20v62h-12v-62c0-12-6-20-20-20z"/>`;
  // Windows, lit.
  const wins = [[150, -290], [170, -290], [158, -250], [76, -200], [84, -170], [220, -215], [232, -180], [100, -140], [190, -140], [286, -140], [150, -200], [160, -160], [124, -245], [192, -255], [26, -120], [292, -110]];
  const lit = wins.map(([x, y]) => `<circle cx="${x + 3}" cy="${y + 5}" r="${9 + r() * 5}" fill="url(#win)" opacity=".85"/><rect x="${x}" y="${y}" width="6" height="10" rx="3" fill="#ffe3a0"/>`).join('');
  return `<g fill="url(#castle)">${body}</g>${lit}`;
}

// A dragon in flight, facing left, about 300 wide. Drawn as a silhouette with
// a moonlit rim, so it reads against both the moon and the sky.
export function dragon() {
  const body = 'M10 92C16 86 26 82 36 80L44 68L47 79C55 78 63 83 70 90C80 96 92 94 104 92C126 88 146 88 164 92C190 96 208 86 230 84C250 82 262 90 280 84L293 73L291 86L302 92L286 93C270 98 252 94 232 94C212 94 196 104 172 106L178 118L169 112L165 122L159 112C140 112 118 110 102 108L101 120L95 112L89 118L87 106C77 104 66 100 56 95C46 92 36 96 26 98L14 96Z';
  const wing = (s, d) => `<path d="${s}" fill="${d}"/>`;
  const far = 'M84 92C90 70 102 48 120 32L128 18L128 32C144 20 160 10 176 2C164 18 160 30 162 42C150 44 144 52 142 62C130 64 120 76 116 94Z';
  const near = 'M94 94C102 66 122 40 150 22L162 6L160 24C184 16 212 8 242 4C224 20 220 34 228 48C210 46 198 56 202 76C186 70 170 76 166 98C150 92 130 96 118 100Z';
  const bones = 'M152 22L242 4M152 22L228 48M152 22L202 76M152 22L166 98';
  return `<g>${wing(far, '#15163a')}<path d="${body}" fill="#06071a"/>${wing(near, '#0b0c24')}
<path d="${bones}" stroke="#34356c" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<path d="M94 94C102 66 122 40 150 22L162 6M160 24C184 16 212 8 242 4" stroke="#a9a3e0" stroke-width="1.3" fill="none" opacity=".55"/>
<path d="M36 80L44 68M70 90C80 96 92 94 104 92M164 92C190 96 208 86 230 84C250 82 262 90 280 84" stroke="#a9a3e0" stroke-width="1.2" fill="none" opacity=".5"/>
<circle cx="30" cy="87" r="1.6" fill="#ffcf6a"/><circle cx="30" cy="87" r="5" fill="#ffcf6a" opacity=".25"/></g>`;
}

// The parchment card with a logic grid (3 categories, 4 items) and a few
// marks, a gold frame, corner flourishes and a wax seal. size = card width.
export function grimoireCard(size, cats) {
  const pad = size * 0.1, inner = size - pad * 2;
  const n = 4, lab = inner * 0.3, cell = (inner - lab) / (n * 2);
  const gx = pad + lab, gy = pad + lab * 0.95;
  const ink = '#2b1d10';
  const out = [];
  out.push(`<rect x="0" y="0" width="${size}" height="${size * 1.08}" rx="6" fill="url(#paper)"/>`);
  out.push(`<rect x="0" y="0" width="${size}" height="${size * 1.08}" rx="6" fill="#fff" filter="url(#paperTex)"/>`);
  out.push(`<rect x="0" y="0" width="${size}" height="${size * 1.08}" rx="6" fill="url(#paperEdge)"/>`);
  // Gold frame.
  out.push(`<rect x="7" y="7" width="${size - 14}" height="${size * 1.08 - 14}" rx="4" fill="none" stroke="url(#goldFrame)" stroke-width="5"/>`);
  out.push(`<rect x="15" y="15" width="${size - 30}" height="${size * 1.08 - 30}" rx="2" fill="none" stroke="url(#goldFrame)" stroke-width="1.4"/>`);
  const corner = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="url(#goldFrame)" stroke-width="1.8" stroke-linecap="round"><path d="M4 30C4 14 14 4 30 4"/><path d="M10 38C10 22 22 10 38 10"/><path d="M30 4C26 12 20 14 14 12M4 30C12 26 14 20 12 14"/><circle cx="12" cy="12" r="3" fill="#e9c46a" stroke="none"/></g>`;
  const H = size * 1.08;
  out.push(corner(14, 14, 1, 1), corner(size - 14, 14, -1, 1), corner(14, H - 14, 1, -1), corner(size - 14, H - 14, -1, -1));
  // Category labels.
  const [A, B, C] = cats;
  const t = (x, y, s, txt, extra = '') => `<text x="${f1(x)}" y="${f1(y)}" font-family="Cinzel" font-weight="700" font-size="${f1(s)}" fill="${ink}" ${extra}>${txt}</text>`;
  const fs = cell * 0.36;
  out.push(t(gx + cell * n / 2, gy - lab * 0.86, fs * 1.05, B.name, 'text-anchor="middle" letter-spacing="1.5"'));
  out.push(t(gx + cell * n * 1.5, gy - lab * 0.86, fs * 1.05, C.name, 'text-anchor="middle" letter-spacing="1.5"'));
  for (let i = 0; i < n; i++) {
    out.push(t(gx + cell * (i + 0.62), gy - 6, fs, B.items[i], `transform="rotate(-90 ${f1(gx + cell * (i + 0.62))} ${f1(gy - 6)})"`));
    out.push(t(gx + cell * (n + i + 0.62), gy - 6, fs, C.items[i], `transform="rotate(-90 ${f1(gx + cell * (n + i + 0.62))} ${f1(gy - 6)})"`));
    out.push(t(gx - 7, gy + cell * (i + 0.66), fs, A.items[i], 'text-anchor="end"'));
    out.push(t(gx - 7, gy + cell * (n + i + 0.66), fs, C.items[i], 'text-anchor="end"'));
  }
  out.push(t(pad * 0.7, gy + cell * n / 2, fs * 1.05, A.name, `text-anchor="middle" letter-spacing="1.5" transform="rotate(-90 ${f1(pad * 0.7)} ${f1(gy + cell * n / 2)})"`));
  out.push(t(pad * 0.7, gy + cell * n * 1.5, fs * 1.05, C.name, `text-anchor="middle" letter-spacing="1.5" transform="rotate(-90 ${f1(pad * 0.7)} ${f1(gy + cell * n * 1.5)})"`));
  // Grid lines: top row two blocks, second row one block.
  const lines = [];
  for (let i = 0; i <= n * 2; i++) lines.push(`M${f1(gx + i * cell)} ${f1(gy)}V${f1(gy + cell * (i <= n ? n * 2 : n))}`);
  for (let j = 0; j <= n * 2; j++) lines.push(`M${f1(gx)} ${f1(gy + j * cell)}H${f1(gx + cell * (j <= n ? n * 2 : n))}`);
  out.push(`<path d="${lines.join('')}" stroke="${ink}" stroke-width=".9" fill="none" opacity=".85"/>`);
  out.push(`<path d="M${f1(gx)} ${f1(gy)}h${f1(cell * n * 2)}v${f1(cell * n)}h${f1(-cell * n)}v${f1(cell * n)}h${f1(-cell * n)}ZM${f1(gx + cell * n)} ${f1(gy)}v${f1(cell * n * 2)}M${f1(gx)} ${f1(gy + cell * n)}h${f1(cell * n * 2)}" stroke="${ink}" stroke-width="2" fill="none"/>`);
  // Marks: a valid partial solution (A0-B1, A1-B3, A2-B0, A3-B2; A0-C2 ...).
  const sol = { B: [1, 3, 0, 2], C: [2, 0, 3, 1] };
  const marks = [];
  const X = (c, rr) => { const x = gx + c * cell + cell / 2, y = gy + rr * cell + cell / 2, d = cell * 0.24; marks.push(`<path d="M${f1(x - d)} ${f1(y - d)}L${f1(x + d)} ${f1(y + d)}M${f1(x + d)} ${f1(y - d)}L${f1(x - d)} ${f1(y + d)}" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity=".88"/>`); };
  const O = (c, rr) => { const x = gx + c * cell + cell / 2, y = gy + rr * cell + cell / 2; marks.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(cell * 0.3)}" stroke="#7a1420" stroke-width="2" fill="none"/>`); };
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    if (a < 3) { if (sol.B[a] === b) O(b, a); else X(b, a); }
    if (a < 2) { if (sol.C[a] === b) O(n + b, a); else X(n + b, a); }
  }
  X(n + 0, 2); X(n + 3, 3);
  X(0, n + 1); O(2, n + 0); X(1, n + 2);
  out.push(marks.join(''));
  // Quill-ink title line under the grid.
  out.push(`<text x="${size / 2}" y="${f1(H - pad * 0.62)}" text-anchor="middle" font-family="Cormorant Garamond" font-style="italic" font-weight="600" font-size="${f1(size * 0.05)}" fill="#5a3b16">One answer. Logic alone.</text>`);
  // Wax seal.
  const sx = size * 0.9, sy = H * 0.9, sr = size * 0.085;
  const blob = []; const rr = rng(9);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, rad = sr * (1 + (rr() - 0.5) * 0.16); blob.push(`${f1(sx + Math.cos(a) * rad)} ${f1(sy + Math.sin(a) * rad)}`); }
  out.push(`<path d="M${blob.join('L')}Z" fill="url(#seal)" stroke="#5a0711" stroke-width="1" filter="url(#blur1)"/><path d="M${blob.join('L')}Z" fill="url(#seal)"/>`);
  out.push(`<circle cx="${sx}" cy="${sy}" r="${sr * 0.66}" fill="none" stroke="#6e0a16" stroke-width="2"/><circle cx="${sx}" cy="${sy}" r="${sr * 0.66}" fill="none" stroke="#e0606e" stroke-width=".8" opacity=".6" transform="translate(-1 -1)"/>`);
  const star = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, rad = i % 2 ? sr * 0.2 : sr * 0.5; star.push(`${f1(sx + Math.cos(a) * rad)} ${f1(sy + Math.sin(a) * rad)}`); }
  out.push(`<path d="M${star.join('L')}Z" fill="#6e0a16"/><path d="M${star.join('L')}Z" fill="#e0606e" opacity=".45" transform="translate(-1 -1)"/>`);
  out.push(`<path d="M${f1(sx - sr * 0.6)} ${f1(sy - sr * 0.55)}a${f1(sr * 0.8)} ${f1(sr * 0.8)} 0 0 1 ${f1(sr * 0.7)} ${f1(-sr * 0.3)}" stroke="#ff9aa4" stroke-width="2" fill="none" opacity=".5"/>`);
  return out.join('');
}

// A trail of magic light along a cubic curve p0..p3 ([x, y] each), with glints.
export function trail(p0, p1, p2, p3, seed, n = 46) {
  const r = rng(seed);
  const d = `M${p0}C${p1} ${p2} ${p3}`;
  const at = (t) => [0, 1].map((k) => (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t * t * p2[k] + t ** 3 * p3[k]);
  const dots = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), [x, y] = at(t), j = (1 - t) * 14;
    return `<circle cx="${f1(x + (r() - 0.5) * j)}" cy="${f1(y + (r() - 0.5) * j)}" r="${f1(0.6 + r() * 2.1 * (0.4 + t * 0.6))}" fill="#fff6d8" opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`;
  }).join('');
  const gl = [0.35, 0.62, 0.86].map((t) => { const [x, y] = at(t); return glint(x, y, 3 + t * 4, 0.9); }).join('');
  return `<path d="${d}" stroke="#ffd98a" stroke-width="14" fill="none" opacity=".16" filter="url(#blur8)"/>
<path d="${d}" stroke="#fff3cf" stroke-width="1.4" fill="none" opacity=".5" stroke-linecap="round"/>${dots}${gl}`;
}

// Gold-leaf lettering with a soft drop shadow and a fine dark edge.
export function goldText(text, { x, y, size, family, weight = 400, spacing = 0, anchor = 'middle', style = 'normal' }) {
  const a = `x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-weight="${weight}" font-style="${style}" font-size="${size}" letter-spacing="${spacing}"`;
  return `<text ${a} fill="#ffd98a" opacity=".35" filter="url(#blur8)">${text}</text>
<text ${a} fill="#02030c" opacity=".75" filter="url(#blur3)" transform="translate(0 ${f1(size * 0.045)})">${text}</text>
<text ${a} fill="url(#gold)" stroke="#5e3c08" stroke-width="${f1(size * 0.009)}">${text}</text>`;
}

// A gold divider with a centered diamond.
export const divider = (cx, y, half) => `<path d="M${cx - half} ${y}H${cx - 14}M${cx + 14} ${y}H${cx + half}" stroke="url(#goldH)" stroke-width="1.8"/><path d="M${cx} ${y - 7}L${cx + 7} ${y}L${cx} ${y + 7}L${cx - 7} ${y}Z" fill="url(#gold)"/>`;
