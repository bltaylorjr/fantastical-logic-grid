// Cover art for the NINETIMESNINE Christmas Puzzle Book, drawn here as SVG
// (no stock art, no AI images): a deep velvet-red ground with soft bokeh
// lights, pine boughs drawn needle by needle, glass ornaments with real
// highlights, gold-leaf lettering and the puzzle card tied with a satin
// ribbon. The cover is rendered at 300 dpi, so soft shadows and blurs print
// exactly as drawn.

// A small seeded random source, so every build draws the same picture.
export function rng(seed) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

// Shared gradients and filters (put once in the page).
export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#fff4c8"/><stop offset=".28" stop-color="#e9c46a"/><stop offset=".5" stop-color="#b8862b"/>
 <stop offset=".62" stop-color="#f6dc8f"/><stop offset=".82" stop-color="#c8962e"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>
<linearGradient id="goldH" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0" stop-color="#8a5a12" stop-opacity="0"/><stop offset=".2" stop-color="#d9ad4f"/><stop offset=".5" stop-color="#fff1bf"/>
 <stop offset=".8" stop-color="#d9ad4f"/><stop offset="1" stop-color="#8a5a12" stop-opacity="0"/></linearGradient>
<radialGradient id="bokehW"><stop offset="0" stop-color="#fff3d1" stop-opacity=".55"/><stop offset=".55" stop-color="#ffd98a" stop-opacity=".22"/><stop offset="1" stop-color="#ffcc66" stop-opacity="0"/></radialGradient>
<radialGradient id="bokehR"><stop offset="0" stop-color="#ff9a7a" stop-opacity=".35"/><stop offset=".6" stop-color="#ff5a4a" stop-opacity=".12"/><stop offset="1" stop-color="#ff4a3a" stop-opacity="0"/></radialGradient>
<radialGradient id="sparkle"><stop offset="0" stop-color="#fffbe8" stop-opacity="1"/><stop offset=".25" stop-color="#ffe7a3" stop-opacity=".6"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
<linearGradient id="needleA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0c2b1c"/><stop offset="1" stop-color="#2f6b45"/></linearGradient>
<linearGradient id="needleB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#123a26"/><stop offset="1" stop-color="#4b8a5c"/></linearGradient>
<linearGradient id="satin" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0" stop-color="#5e0612"/><stop offset=".22" stop-color="#a8101f"/><stop offset=".45" stop-color="#e0475a"/>
 <stop offset=".55" stop-color="#c41a2e"/><stop offset=".8" stop-color="#8e0b1c"/><stop offset="1" stop-color="#4e040e"/></linearGradient>
<linearGradient id="satinV" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#5e0612"/><stop offset=".22" stop-color="#a8101f"/><stop offset=".45" stop-color="#e0475a"/>
 <stop offset=".55" stop-color="#c41a2e"/><stop offset=".8" stop-color="#8e0b1c"/><stop offset="1" stop-color="#4e040e"/></linearGradient>
<radialGradient id="loop" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#f2606f"/><stop offset=".35" stop-color="#c8162b"/><stop offset=".8" stop-color="#7a0816"/><stop offset="1" stop-color="#4a030c"/></radialGradient>
<linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".6" stop-color="#fbf5e6"/><stop offset="1" stop-color="#f1e7cf"/></linearGradient>
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="soft6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="blur2"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .38  0 0 0 0 .25  0 0 0 .06 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
</defs></svg>`;

// Soft out-of-focus lights over an area (w x h, in px).
export function bokeh(w, h, n, seed, { top = 0, bottomFade = 1 } = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = top + Math.pow(r(), 1.4) * (h - top) * bottomFade, rad = 14 + r() * 52;
    out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="url(#${r() < 0.78 ? 'bokehW' : 'bokehR'})" opacity="${(0.35 + r() * 0.65).toFixed(2)}"/>`);
  }
  return out.join('');
}

// Tiny four-point glints.
export function sparkles(w, h, n, seed, avoid = []) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = 2 + r() * 5;
    if (avoid.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) continue;
    out.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" opacity="${(0.4 + r() * 0.6).toFixed(2)}"><circle r="${(s * 2.2).toFixed(1)}" fill="url(#sparkle)"/><path d="M0 ${-s * 2.4}L${s * 0.28} 0L0 ${s * 2.4}L${-s * 0.28} 0ZM${-s * 2.4} 0L0 ${s * 0.28}L${s * 2.4} 0L0 ${-s * 0.28}Z" fill="#fff8de"/></g>`);
  }
  return out.join('');
}

// One pine bough: a curved twig from (x, y) at angle a (degrees), length L,
// covered in needles on both sides, with a few side twigs.
export function bough(x, y, a, L, seed, { shade = 0, scale = 1 } = {}) {
  const r = rng(seed), out = [];
  const rad = (d) => (d * Math.PI) / 180;
  const twig = (x0, y0, ang, len, depth) => {
    const bend = (r() - 0.5) * 18;
    const pts = [];
    for (let k = 0; k <= 20; k++) {
      const t = k / 20, aa = rad(ang + bend * t);
      pts.push([x0 + Math.cos(aa) * len * t, y0 + Math.sin(aa) * len * t, ang + bend * t]);
    }
    out.push(`<path d="M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}" stroke="#3b2414" stroke-width="${(2.6 * scale * (depth ? 0.7 : 1)).toFixed(1)}" fill="none" stroke-linecap="round"/>`);
    const count = Math.round(len / (3.2 * scale));
    for (let k = 1; k <= count; k++) {
      const t = k / count, i = Math.min(20, Math.round(t * 20)), [px, py, pa] = pts[i];
      const nl = (14 + r() * 9) * scale * (1 - 0.45 * t);
      for (const side of [-1, 1]) {
        const na = rad(pa + side * (38 + r() * 22));
        const ex = px + Math.cos(na) * nl, ey = py + Math.sin(na) * nl;
        const g = (shade + (r() < 0.5 ? 0 : 1)) % 2 ? 'needleB' : 'needleA';
        out.push(`<path d="M${px.toFixed(1)} ${py.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="url(#${g})" stroke-width="${(1.7 * scale).toFixed(2)}" stroke-linecap="round" opacity="${(0.82 + r() * 0.18).toFixed(2)}"/>`);
      }
      if (r() < 0.12) out.push(`<path d="M${px.toFixed(1)} ${py.toFixed(1)}l${(Math.cos(rad(pa + 30)) * nl * 0.8).toFixed(1)} ${(Math.sin(rad(pa + 30)) * nl * 0.8).toFixed(1)}" stroke="#e9f2ee" stroke-width="${(1.4 * scale).toFixed(1)}" opacity=".55" stroke-linecap="round"/>`);
    }
    if (depth === 0) for (let s = 0; s < 4; s++) {
      const t = 0.25 + s * 0.17, i = Math.round(t * 20), [px, py, pa] = pts[i];
      twig(px, py, pa + (s % 2 ? 34 : -34) + (r() - 0.5) * 12, len * (0.42 - s * 0.05), 1);
    }
  };
  twig(x, y, a, L, 0);
  return out.join('');
}

// A glass ornament hanging at (x, y) from a thread of length t.
export function ornament(x, y, rad, color, t = 0) {
  const C = {
    red: ['#ff8a8a', '#d1192f', '#6e0410'], gold: ['#fff2b8', '#d4a02a', '#6b4508'],
    green: ['#8fe0a8', '#1f7a45', '#062e18'], silver: ['#ffffff', '#b8c2cc', '#4c5560'],
  }[color];
  const id = `orn-${color}-${Math.round(x)}-${Math.round(y)}`;
  return `<g>
<defs><radialGradient id="${id}" cx=".36" cy=".32" r=".78"><stop offset="0" stop-color="${C[0]}"/><stop offset=".45" stop-color="${C[1]}"/><stop offset="1" stop-color="${C[2]}"/></radialGradient></defs>
${t ? `<path d="M${x} ${y - t}L${x} ${y - rad * 1.05}" stroke="#d9b45a" stroke-width="1.6"/>` : ''}
<ellipse cx="${x + rad * 0.25}" cy="${y + rad * 1.05}" rx="${rad * 0.8}" ry="${rad * 0.18}" fill="#000" opacity=".25" filter="url(#soft6)"/>
<circle cx="${x}" cy="${y}" r="${rad}" fill="url(#${id})"/>
<path d="M${x - rad * 0.98} ${y + rad * 0.1}Q${x} ${y + rad * 0.32} ${x + rad * 0.98} ${y + rad * 0.1}" stroke="#fff" stroke-opacity=".22" stroke-width="${rad * 0.07}" fill="none"/>
<ellipse cx="${x - rad * 0.38}" cy="${y - rad * 0.42}" rx="${rad * 0.26}" ry="${rad * 0.15}" transform="rotate(-35 ${x - rad * 0.38} ${y - rad * 0.42})" fill="#fff" opacity=".75"/>
<ellipse cx="${x + rad * 0.42}" cy="${y + rad * 0.5}" rx="${rad * 0.22}" ry="${rad * 0.07}" transform="rotate(-40 ${x + rad * 0.42} ${y + rad * 0.5})" fill="#fff" opacity=".25"/>
<rect x="${x - rad * 0.22}" y="${y - rad * 1.12}" width="${rad * 0.44}" height="${rad * 0.2}" rx="${rad * 0.04}" fill="url(#gold)"/>
<path d="M${x - rad * 0.1} ${y - rad * 1.12}a${rad * 0.1} ${rad * 0.1} 0 1 1 ${rad * 0.2} 0" stroke="#c8962e" stroke-width="1.5" fill="none"/>
</g>`;
}

// A pine cone lying at (x, y), angle a.
export function pinecone(x, y, a, s = 1) {
  const sc = [];
  for (let row = 0; row < 7; row++) for (let k = -1; k <= 1; k++) {
    const cx = k * (9 - row * 0.6) + (row % 2 ? 4 : 0), cy = -row * 9;
    sc.push(`<path d="M${cx - 7} ${cy}q7 -10 14 0q-7 7 -14 0z" fill="${row % 2 ? '#6b4122' : '#7d4c27'}" stroke="#3a2010" stroke-width="1"/>`);
  }
  return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><ellipse cx="0" cy="-28" rx="22" ry="38" fill="#2a170a"/>${sc.join('')}</g>`;
}

// Holly leaves with berries.
export function hollySprig(x, y, a, s = 1) {
  const leaf = (rot, c1, c2) => `<g transform="rotate(${rot})"><path d="M0 0c6-6 12-4 16-10c2 6 8 6 12 4c-2 5 2 9 6 10c-5 2-6 7-4 11c-6-2-10 1-12 6c-2-6-8-6-12-4c2-5-2-10-6-11c4-2 2-4 0-6z" transform="translate(0 -10)" fill="url(#${c1})" stroke="${c2}" stroke-width="1"/><path d="M2 -4L36 2" stroke="#0b2a18" stroke-width="1.2" opacity=".6"/></g>`;
  return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${leaf(-30, 'needleA', '#0a2416')}${leaf(200, 'needleB', '#0a2416')}${leaf(80, 'needleA', '#0a2416')}
${ornament(-4, -2, 6, 'red')}${ornament(6, 3, 6.5, 'red')}${ornament(-1, 8, 6, 'red')}</g>`;
}

// The puzzle card: cream paper with a grain, the puzzle's real starting
// numbers, a satin ribbon down the middle column and across the middle row,
// and a bow. size is the card's side in px.
export function puzzleCard(givens, size) {
  const pad = size * 0.06, g = size - pad * 2, s = g / 9;
  const p = [];
  p.push(`<rect x="12" y="22" width="${size}" height="${size}" rx="8" fill="#000" opacity=".5" filter="url(#soft)"/>`);
  p.push(`<rect x="0" y="0" width="${size}" height="${size}" rx="8" fill="url(#paper)"/>`);
  p.push(`<rect x="0" y="0" width="${size}" height="${size}" rx="8" fill="#fff" filter="url(#grain)"/>`);
  p.push(`<rect x="${pad * 0.45}" y="${pad * 0.45}" width="${size - pad * 0.9}" height="${size - pad * 0.9}" rx="4" fill="none" stroke="#c8962e" stroke-width="1.4" opacity=".8"/>`);
  for (let k = 1; k < 9; k++) {
    const w = k % 3 ? 1 : 3;
    p.push(`<path d="M${pad + k * s} ${pad}v${g}M${pad} ${pad + k * s}h${g}" stroke="${k % 3 ? '#6d6458' : '#2a2520'}" stroke-width="${w}"/>`);
  }
  p.push(`<rect x="${pad}" y="${pad}" width="${g}" height="${g}" fill="none" stroke="#2a2520" stroke-width="3.6"/>`);
  // Satin ribbon.
  const rw = s * 0.82;
  p.push(`<rect x="${pad + 4.5 * s - rw / 2}" y="-2" width="${rw}" height="${size + 4}" fill="url(#satin)" opacity=".96"/>`);
  p.push(`<rect x="-2" y="${pad + 4.5 * s - rw / 2}" width="${size + 4}" height="${rw}" fill="url(#satinV)" opacity=".96"/>`);
  givens.forEach((d, i) => {
    if (!d) return;
    const r = Math.floor(i / 9), c = i % 9, on = r === 4 || c === 4;
    p.push(`<text x="${pad + c * s + s / 2}" y="${pad + r * s + s * 0.72}" text-anchor="middle" font-family="Cormorant Garamond" font-weight="700" style="font-variant-numeric:lining-nums" font-size="${(s * 0.68).toFixed(1)}" fill="${on ? '#fff6ea' : '#221d18'}">${d}</text>`);
  });
  // Bow at the crossing of the ribbons' top.
  const bx = pad + 4.5 * s, by = -s * 0.15, L = s * 1.9;
  p.push(`<g transform="translate(${bx} ${by})">
<path d="M-4 4C${-L * 0.3} ${L * 0.12} ${-L * 0.62} ${L * 0.3} ${-L * 0.9} ${L * 0.36}L${-L * 0.74} ${L * 0.46}L${-L * 0.86} ${L * 0.56}C${-L * 0.5} ${L * 0.5} ${-L * 0.2} ${L * 0.3} 4 8Z" fill="url(#satin)"/>
<path d="M4 4C${L * 0.3} ${L * 0.12} ${L * 0.62} ${L * 0.3} ${L * 0.9} ${L * 0.36}L${L * 0.74} ${L * 0.46}L${L * 0.86} ${L * 0.56}C${L * 0.5} ${L * 0.5} ${L * 0.2} ${L * 0.3} -4 8Z" fill="url(#satin)"/>
<ellipse cx="${-L * 0.5}" cy="${-L * 0.1}" rx="${L * 0.55}" ry="${L * 0.36}" transform="rotate(-18 ${-L * 0.5} ${-L * 0.1})" fill="url(#loop)"/>
<ellipse cx="${-L * 0.45}" cy="${-L * 0.08}" rx="${L * 0.3}" ry="${L * 0.15}" transform="rotate(-18 ${-L * 0.45} ${-L * 0.08})" fill="#4a030c" opacity=".55"/>
<ellipse cx="${L * 0.5}" cy="${-L * 0.1}" rx="${L * 0.55}" ry="${L * 0.36}" transform="rotate(18 ${L * 0.5} ${-L * 0.1})" fill="url(#loop)"/>
<ellipse cx="${L * 0.45}" cy="${-L * 0.08}" rx="${L * 0.3}" ry="${L * 0.15}" transform="rotate(18 ${L * 0.45} ${-L * 0.08})" fill="#4a030c" opacity=".55"/>
<path d="M${-L * 0.8} ${-L * 0.32}q${L * 0.3} ${-L * 0.12} ${L * 0.6} ${L * 0.02}M${L * 0.8} ${-L * 0.32}q${-L * 0.3} ${-L * 0.12} ${-L * 0.6} ${L * 0.02}" stroke="#ff9aa5" stroke-width="2.2" fill="none" opacity=".55" stroke-linecap="round"/>
<ellipse cx="0" cy="0" rx="${L * 0.2}" ry="${L * 0.18}" fill="url(#loop)"/>
</g>`);
  return p.join('');
}

// Gold-leaf text drawn in SVG, with a soft dark shadow under it.
export function goldText(text, { x, y, size, family, weight = 400, spacing = 0, anchor = 'middle', style = 'normal' }) {
  const a = `x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-weight="${weight}" font-style="${style}" font-size="${size}" letter-spacing="${spacing}"`;
  return `<text ${a} fill="#1a0306" opacity=".55" filter="url(#soft6)" transform="translate(0 ${size * 0.05})">${text}</text>
<text ${a} fill="url(#gold)" stroke="#6b4508" stroke-width="${(size * 0.008).toFixed(2)}">${text}</text>`;
}
