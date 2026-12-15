// The full-wrap cover page for Realms of Magic (back, spine, front), as HTML
// over one SVG picture. make-fantasy-book.mjs renders it at 300 dpi and places
// it on a PDF page of the exact KDP wrap size.
import { DEFS, sky, sparkles, moon, ridge, mistBand, castle, dragon, grimoireCard, trail, goldText, divider, glint } from './cover-art.mjs';

const PX = 96;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// o: { W, H, TW, TH, BLEED, spine, fonts, book, levels: [{name, count, stars}], count, sampleGrid (HTML), cardCats, guide }
export function coverHtml(o) {
  const { W, H, TW, TH, BLEED, spine, book } = o;
  const Wpx = W * PX, Hpx = H * PX, b = BLEED * PX;
  const fx = (BLEED + TW + spine) * PX; // front trim's left edge
  const FW = (TW + BLEED) * PX; // front panel incl. outer bleed
  const cx = TW * PX / 2; // front trim centre (front svg coordinates)

  // Whole-wrap background: sky and a low ridge across the back.
  const bg = `<svg class="bg" viewBox="0 0 ${Wpx} ${Hpx}" width="${W}in" height="${H}in" aria-hidden="true">${sky(Wpx, Hpx, 7)}
${sparkles(fx - 40, Hpx * 0.6, 26, 21, { y0: 30, avoid: [[b + 40, b + 40, b + TW * PX - 40, Hpx - b - 40]] })}
${ridge(0, fx, Hpx - 150, 110, 31, '#1b1a4a', { bottom: Hpx })}
${mistBand(-50, Hpx - 210, fx + 100, 120, 0.8)}
${ridge(0, fx, Hpx - 70, 60, 37, '#090b20', { bottom: Hpx })}
</svg>`;

  // Front picture.
  const card = 330, cardX = cx - card / 2, cardY = 438;
  const cats = o.cardCats;
  const front = `<svg class="frontart" viewBox="0 0 ${FW} ${Hpx}" width="${FW / PX}in" height="${H}in" aria-hidden="true">
${moon(650, 474, 90)}
${ridge(-10, FW + 10, 860, 190, 11, '#2b2b68', { bottom: Hpx })}
${mistBand(-60, 760, FW + 120, 150, 1)}
${ridge(-10, FW + 10, 930, 150, 13, '#171a46', { bottom: Hpx })}
${mistBand(-60, 860, FW + 120, 110, 0.9)}
<g transform="translate(14 940) scale(.74)">${castle()}</g>
${ridge(-10, FW + 10, 1000, 70, 19, '#080a1d', { bottom: Hpx, rough: 0.2 })}
<rect x="0" y="930" width="${FW}" height="${Hpx - 930}" fill="url(#fadeBottom)"/>
<ellipse cx="${cx}" cy="${cardY + card * 0.54}" rx="${card * 0.85}" ry="${card * 0.8}" fill="url(#glowGold)" opacity=".55"/>
${trail([150, 905], [20, 720], [150, 470], [cardX + 24, cardY + 30], 41)}
${trail([cardX + card - 10, cardY + card * 1.02], [cardX + card + 110, cardY + card * 0.9], [FW - 20, 560], [FW - 70, 360], 43)}
<g filter="url(#shadow)" transform="rotate(-3 ${cx} ${cardY + card * 0.54}) translate(${cardX} ${cardY})">${grimoireCard(card, cats)}</g>
<g transform="translate(548 352) scale(.86)">${dragon()}</g>
${sparkles(FW, 400, 30, 51, { y0: 20, avoid: [[60, 60, FW - 60, 380]] })}
${glint(128, 560, 5)}${glint(700, 820, 4)}${glint(96, 410, 3)}
<g>
<text x="${cx}" y="${b + 74}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="17" letter-spacing="7.5" fill="#f1d58e">THE FANTASTICAL LOGIC GRID</text>
${divider(cx, b + 96, 170)}
${goldText('REALMS', { x: cx, y: b + 222, size: 126, family: 'Cinzel Decorative', weight: 900, spacing: 4 })}
${goldText('of Magic', { x: cx, y: b + 296, size: 78, family: 'Cormorant Garamond', weight: 700, style: 'italic', spacing: 1 })}
<text x="${cx}" y="${b + 352}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="21" letter-spacing="9" fill="#f7ecd2">LOGIC GRID PUZZLES</text>
</g>
</svg>`;

  const levels = o.levels.map((l) => `<div><span class="nm">${esc(l.name)}</span><span class="st">${'<i class="on"></i>'.repeat(l.stars)}${'<i></i>'.repeat(4 - l.stars)}</span><span class="ct">${l.count}</span></div>`).join('');
  const spineSize = Math.min(26, Math.max(7, (spine - 0.2) * 72 * 0.42));
  const css = `${o.fonts}
@page{size:${W}in ${H}in;margin:0}
*{box-sizing:border-box}
html,body{margin:0}
body{width:${W}in;height:${H}in;position:relative;overflow:hidden;font-family:"Cormorant Garamond",Georgia,serif;font-variant-numeric:lining-nums;color:#f3ead6;background:#0b0d26}
.bg,.frontart{position:absolute;top:0}
.bg{left:0}.frontart{left:${fx / PX}in}
.panel{position:absolute;top:0;height:${H}in}
.backp{left:0;width:${BLEED + TW}in;padding:${BLEED + 0.62}in .7in 0 ${BLEED + 0.7}in}
.frontp{left:${fx / PX}in;width:${TW + BLEED}in}
.spine{left:${BLEED + TW}in;width:${spine}in;background:linear-gradient(90deg,#05061a,#161a4a 30%,#1d1f58 50%,#161a4a 70%,#05061a)}
.spine::before,.spine::after{content:"";position:absolute;left:12%;right:12%;height:2px;background:linear-gradient(90deg,transparent,#e9c46a,transparent)}
.spine::before{top:${BLEED + 0.55}in}.spine::after{bottom:${BLEED + 0.55}in}
.spine .t{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg);white-space:nowrap;display:flex;align-items:baseline;gap:.42in}
.spine .ti{font-family:"Cinzel Decorative",serif;font-weight:900;font-size:${spineSize.toFixed(1)}pt;letter-spacing:.06em;background:linear-gradient(#fff6d2,#e9c46a 45%,#b8862b 55%,#f6dc8f);-webkit-background-clip:text;background-clip:text;color:transparent}
.spine .ti em{font-family:"Cormorant Garamond",serif;font-weight:700;font-style:italic;letter-spacing:0}
.spine .br{font-family:Cinzel,serif;font-weight:700;font-size:${(spineSize * 0.42).toFixed(1)}pt;letter-spacing:.22em;color:#f1d58e}
.spine .au{font-family:Cinzel,serif;font-weight:400;font-size:${(spineSize * 0.5).toFixed(1)}pt;letter-spacing:.2em;color:#f3ead6}
.frontp .tag{position:absolute;left:0;width:${TW}in;bottom:${BLEED + 0.98}in;text-align:center;font-size:19pt;font-weight:700;letter-spacing:.04em;color:#fff3d6;text-shadow:0 2px 8px #000}
.frontp .tag2{position:absolute;left:0;width:${TW}in;bottom:${BLEED + 0.68}in;text-align:center;font-size:15pt;font-style:italic;font-weight:600;color:#f1d58e;text-shadow:0 2px 6px #000}
.frontp .tag2 .dot{display:inline-block;width:5px;height:5px;transform:rotate(45deg);background:#e9c46a;vertical-align:middle;margin:0 .16in}
.frontp .author{position:absolute;left:0;width:${TW}in;bottom:${BLEED + 0.26}in;text-align:center;font-family:Cinzel,serif;font-weight:400;font-size:16pt;letter-spacing:.34em;color:#f3ead6;text-shadow:0 2px 6px #000}
.backp .brand{font-family:Cinzel,serif;font-weight:700;letter-spacing:.3em;font-size:10pt;color:#f1d58e;margin-bottom:.1in}
.backp h2{font-family:"Cinzel Decorative",serif;font-weight:700;font-size:23pt;line-height:1.18;margin:0 0 .16in;color:#f3d27a}
.backp p{font-size:14.2pt;line-height:1.38;margin:0 0 .13in}
.backp ul{font-size:13.4pt;line-height:1.34;margin:.04in 0 .1in;padding-left:1.1em}
.backp li{margin:0 0 .05in}
.backp li::marker{color:#e9c46a}
.backp b{color:#fff3d6}
.row{display:flex;gap:.34in;align-items:center;margin-top:.2in}
.sheet{background:linear-gradient(135deg,#fbf3dc,#e9d7aa);border-radius:4px;padding:.1in;transform:rotate(-2.5deg);box-shadow:0 12px 28px #000c;flex:none;border:3px solid #c8962e;outline:1px solid #f6dc8f;outline-offset:-7px;zoom:.7;font-family:Cinzel,serif;color:#2b1d10}
.lgrid{border-collapse:collapse;font-size:8.5pt}
.lgrid th,.lgrid td{padding:0;text-align:center;vertical-align:middle}
.lgrid td{width:.27in;height:.27in;border:.9px solid #5a4630}
.lgrid .corner{border:0}
.lgrid .cat{padding:3px 4px;font-weight:700;font-size:8pt;background:#e2cf9e;border:.9px solid #5a4630}
.lgrid thead .item{height:1.15in;vertical-align:bottom;padding:4px 1px;border:.9px solid #5a4630}
.lgrid thead .item span,.lgrid .side span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid tbody .item{text-align:right;padding:0 6px;white-space:nowrap;border:.9px solid #5a4630}
.lgrid td.l{border-left:2.2px solid #2b1d10}.lgrid tr.t>*{border-top:2.2px solid #2b1d10}
.ladder{flex:1;font-size:13pt}
.ladder .hd{font-family:Cinzel,serif;font-weight:700;letter-spacing:.18em;font-size:9.5pt;color:#f1d58e;border-bottom:1px solid #e9c46a88;padding-bottom:4px;margin-bottom:6px}
.ladder div:not(.hd){display:flex;align-items:center;gap:.12in;padding:3px 0;border-bottom:1px solid #ffffff1a}
.ladder .nm{flex:1;font-family:Cinzel,serif;font-weight:700;font-size:11.5pt;letter-spacing:.06em;color:#fff3d6}
.ladder .st i{display:inline-block;width:9px;height:9px;transform:rotate(45deg);border:1.3px solid #e9c46a;margin:0 3px}
.ladder .st i.on{background:#e9c46a}
.ladder .ct{width:.4in;text-align:right;font-weight:700;color:#f1d58e}
.site{font-family:Cinzel,serif;font-weight:700;color:#f1d58e;font-size:11pt;letter-spacing:.12em;position:absolute;left:${BLEED + 0.7}in;bottom:${BLEED + 0.55}in;text-shadow:0 2px 6px #000}
.site span{display:block;font-family:"Cormorant Garamond",serif;font-weight:600;font-style:italic;letter-spacing:.02em;font-size:13pt;color:#f3ead6;margin-top:2px}
.barcode{position:absolute;left:${BLEED + TW - 0.25 - 2}in;bottom:${BLEED + 0.25}in;width:2in;height:1.2in;background:#fff}
.guide .barcode{outline:2px dashed #e2584c}
.guide .safe{position:absolute;border:1px dashed #6cf;pointer-events:none}
`;
  const body = `<body${o.guide ? ' class="guide"' : ''}>${DEFS.replace('</defs>', '<linearGradient id="fadeBottom" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05061a" stop-opacity="0"/><stop offset="1" stop-color="#05061a" stop-opacity=".85"/></linearGradient></defs>')}${bg}${front}
<div class="panel backp">
<div class="brand">THE FANTASTICAL LOGIC GRID</div>
<h2>${o.count} enchanted puzzles.<br>One pencil. Pure logic.</h2>
<p>A dragon’s hoard has been rearranged. Five young wizards each brewed a different potion. The mermaids of the lagoon are hiding a pearl, and the dwarves deep in the mines all struck something different. Who did what? Every clue you need is right there on the page.</p>
<p>Each puzzle is a short fantasy story with a logic grid inside. Read the tale, follow the clues, mark the grid and find the one answer that fits them all.</p>
<ul>
<li><b>${o.count} brand-new puzzles</b> across eleven magical realms</li>
<li><b>Four levels</b>, from gentle Apprentice warm-ups to Archmage challenges</li>
<li>Every puzzle <b>machine-checked</b>: exactly one answer, reachable by logic alone</li>
<li>A how-to-solve guide, a clue handbook and a <b>full answer key</b></li>
<li>Large 8.5 × 11 inch pages with clear, easy-to-read type</li>
</ul>
<div class="row"><div class="sheet">${o.sampleGrid}</div>
<div class="ladder"><div class="hd">THE FOUR LEVELS</div>${levels}</div></div>
<div class="site">MORE PUZZLES, FREE EVERY DAY<span>${esc(book.site)}</span></div>
<div class="barcode"></div>
</div>
<div class="panel spine"><div class="t"><span class="br">THE FANTASTICAL LOGIC GRID</span><span class="ti">REALMS <em>of Magic</em></span><span class="au">${esc(book.author.toUpperCase())}</span></div></div>
<div class="panel frontp">
<div class="tag">${o.count} Fantasy Story Logic Grid Puzzles</div>
<div class="tag2">Apprentice to Archmage<span class="dot"></span>Full Answer Key<span class="dot"></span>No Guessing</div>
<div class="author">${esc(book.author.toUpperCase())}</div>
</div>
${o.guide ? `<div class="safe" style="left:${BLEED + 0.25}in;top:${BLEED + 0.25}in;width:${TW - 0.5}in;height:${TH - 0.5}in"></div><div class="safe" style="left:${BLEED + TW + spine + 0.25}in;top:${BLEED + 0.25}in;width:${TW - 0.5}in;height:${TH - 0.5}in"></div><div class="safe" style="left:${BLEED + TW + 0.0625}in;top:${BLEED + 0.25}in;width:${spine - 0.125}in;height:${TH - 0.5}in"></div>` : ''}
</body>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cover</title><style>${css}</style></head>${body}</html>`;
}
