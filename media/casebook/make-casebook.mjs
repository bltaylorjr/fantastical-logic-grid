// The Fantastical Logic Grid Mystery Casebook: a print-on-demand paperback for
// Amazon KDP, made from the game's own puzzle engine.
//
//   node media/casebook/make-casebook.mjs [volume] [ink]   (defaults: 1 black)
//   ink: black (black & white, the default) or standard (KDP standard color accents)
// The interior has no pictures (Bobby, 2026-12-02): story, clues, the grid,
// a blank record table with the category headings, and room for notes.
//
// Writes media/casebook/out/vol-<n>-<ink>/:
//   interior.pdf         8.5 x 11 in, no bleed, KDP margins
//   cover.pdf            full wrap (back, spine, front) with 0.125 in bleed,
//                        sized from the interior's page count on white paper
//   cover-front.png      the front panel, for ads and the website
//   interior.html, cover.html   what was printed (to check or tweak)
//   book.json            page count, spine width, sizes, cost and royalty
// and updates media/casebook/story-ids.json (every story a casebook used).
//
// Stories: every case is a brand-new mystery story. The engine is given every
// story id already used by earlier casebooks, the free sample pack and the
// daily/weekly chain the website publishes (rebuilt here the same way), so no
// story is ever reused, and scripts/seo.mjs skips casebook stories in turn.
//
// Needs: npm ci (fonts), Playwright's Chromium (free); optional: pip install segno (QR code).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { printerFromEnv, padPdf, spineFor } from '../editions/printers.mjs';
import { gridTable, esc } from '../../scripts/worksheet.mjs';
import { scene } from './scenes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { generateVerifiedPuzzle: generatePuzzle, THEMES, TIERS, getTopics } = await imp('engine/src/index.js');
const { houseDailyOptions } = await imp('engine/src/house-tuning.js');
const { printingCost, royalty, minimumPrice } = await imp('admin/kdp-calc.js');

// ---------------------------------------------------------------- volumes
// One entry per volume. A new volume needs a new seed; stories already used
// are skipped automatically.
const VOLUMES = {
  1: {
    seed: 'casebook-vol1-2026-12',
    year: 2026,
    // The rank ladder: [tier, rank name, how many cases]
    ranks: [['easy', 'Rookie', 20], ['medium', 'Detective', 25], ['hard', 'Inspector', 25], ['expert', 'Chief Inspector', 20], ['mensa', 'Cold Case', 10]],
  },
};
const vol = Number(process.argv[2] || 1);
const INK = process.argv[3] || 'black';
if (!['standard', 'black'].includes(INK)) throw new Error('Ink is standard or black.');
const BW = INK === 'black';
// KDP list prices we suggest: 60% royalty from $9.99 up.
const PRICE = { standard: 16.99, black: 12.99 }[INK];
// Spine thickness per page (KDP): white paper, black or standard color.
const PAPER_IN = 0.002252;
const V = VOLUMES[vol];
if (!V) throw new Error(`No volume ${vol} in VOLUMES.`);

export const BOOK = {
  series: 'The Fantastical Logic Grid Mystery Casebooks',
  title: `The Fantastical Logic Grid Mystery Casebook${vol > 1 ? `, Volume ${vol}` : ''}`,
  short: 'Mystery Casebook',
  author: 'Bobby Taylor',
  site: 'thelogicgrid.com',
  trim: [8.5, 11],
  paper: 'white',
};
// One accent color per scene, for headers in the color edition.
const ACCENT = { whodunit: '#5b3b7a', heist: '#1f5e74', missing: '#c0603a', cozy: '#4f9e46', haunted: '#2f6b57', noir: '#2c3e5c', liner: '#2d6c8f', school: '#c8483c', circus: '#b52a3a', theater: '#a3172c', camp: '#2d4f7c' };
const RANK_DOTS = { easy: 1, medium: 2, hard: 3, expert: 4, mensa: 5 };

// ---------------------------------------------------------------- used stories
const storyFile = join(here, 'story-ids.json');
// Read once; a missing file just means no earlier volumes.
const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
const record = readJson(storyFile, { volumes: {} });
const used = new Set();
for (const [v, r] of Object.entries(record.volumes)) if (Number(v) !== vol) r.storyIds.forEach((id) => used.add(id));
for (const f of [join(root, 'media', 'sample-pack', 'story-ids.json'), '/mnt/project-files/sample-pack/story-ids.json']) {
  for (const p of readJson(f, {}).packs || []) (p.storyIds || []).forEach((id) => used.add(id));
}
// The website's daily and weekly puzzles (scripts/seo.mjs), two years ahead.
// Only mystery days matter here, so only those are built.
{
  const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const DAILY_TIERS = ['hard', 'easy', 'medium', 'basic', 'easy', 'medium', 'hard'];
  const mystery = THEMES.findIndex((t) => t.id === 'mystery');
  const n = THEMES.length;
  let count = 0;
  for (let d = '2026-10-25', i = 0; d <= `${V.year + 2}-12-31`; d = addDays(d, 1), i++) {
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (d >= '2026-11-02' && wd === 1 && (i + 3) % n === mystery) {
      used.add(generatePuzzle({ difficulty: 'expert', theme: 'mystery', seed: `weekly-${d}` }).story.id); count++;
    }
    if (i % n === mystery) {
      const difficulty = DAILY_TIERS[wd];
      used.add(generatePuzzle({ difficulty, theme: 'mystery', ...houseDailyOptions(d, difficulty), seed: `daily-${d}` }).story.id); count++;
    }
  }
  console.log(`Skipping ${used.size} stories already used (${count} from the website's daily chain).`);
}

// ---------------------------------------------------------------- cases
const topics = getTopics('mystery').filter((t) => t.id !== 'any');
const cases = [];
const titles = new Set();
const parts = new Set();
const asides = new Set();
// Title pairings that read oddly in print.
const AWKWARD = /\b(Haunted|Spooky|Phantom|Ghostly|Whispering) Ghost\b|\bEmpty\b|Moonless Lost|Lost Pianist|Quiet Twin/;
let k = 0;
for (const [tier, rank, count] of V.ranks) {
  for (let j = 0; j < count; j++, k++) {
    const topic = topics[(k * 5) % topics.length]; // a different scene every case
    // Each case gets its own story parts: no opening, incident or aside
    // sentence appears twice in the book, and titles that read oddly are
    // skipped; if a scene runs out, the best story found is used.
    const score = (q) => (AWKWARD.test(q.title) ? 0 : 4) + (['o', 'i'].every((x) => !parts.has(`${topic.id}|${x}${q.story.parts[x]}`)) ? 2 : 0) + (parts.has(`${topic.id}|m${q.story.parts.m}`) ? 0 : 1);
    let p = null;
    let best = -1;
    for (let tries = 0; tries < 120 && best < 7; tries++) {
      const q = generatePuzzle({ theme: 'mystery', topic: topic.id, difficulty: tier, seed: `${V.seed}-${k}${tries ? `-${tries}` : ''}`, usedStories: [...used] });
      if (used.has(q.story.id) || titles.has(q.title)) continue;
      const sc = score(q);
      if (sc > best) { p = q; best = sc; }
    }
    if (!p) throw new Error(`Could not find a new story for case ${k + 1}.`);
    if (best < 6) console.warn(`\nCase ${k + 1}: best story found scores ${best} of 7 (${p.title}).`);
    // Missing person titles: "The Empty Bride" reads better as "The Vanished Bride".
    { const fix = topic.id === 'missing' ? p.title.replace(/^The (Empty|Last|Moonless Lost|Moonless) /, 'The Vanished ') : p.title.replace(/^The Moonless Lost /, 'The Lost '); if (fix !== p.title && !titles.has(fix)) p.title = fix; }
    for (const x of ['o', 'i', 'm']) parts.add(`${topic.id}|${x}${p.story.parts[x]}`);
    if (used.has(p.story.id)) throw new Error(`Could not find a new story for case ${k + 1}.`);
    used.add(p.story.id);
    titles.add(p.title);
    // A scene-setting aside already used by an earlier case is left out here.
    const paras = p.story.paragraphs.slice();
    const lines = paras[0].split(/(?<=[.!?]) (?=[A-Z])/);
    const keep = lines.filter((x, i) => i < 2 || !asides.has(x));
    lines.forEach((x) => asides.add(x));
    paras[0] = keep.join(' ');
    cases.push({ n: k + 1, tier, rank, topic: topic.name, topicId: topic.id, p, paras });
    process.stdout.write(`\rCase ${k + 1}: ${p.title.padEnd(40)}`);
  }
}
console.log(`\n${cases.length} cases written.`);
// A volume already made (and on sale) must come out exactly the same, so its
// other printers' copies (wide print) match the KDP book page for page.
const before = record.volumes[vol]?.storyIds;
if (before && before.join() !== cases.map((c) => c.p.story.id).join()) throw new Error(`Volume ${vol} came out with different stories than the copy already made. Stop: check what changed in the engine or the skip lists.`);

// ---------------------------------------------------------------- fonts and art
const fontFile = (pkg, f) => join(root, 'node_modules', '@fontsource', pkg, 'files', f);
const face = (family, pkg, w, f) => existsSync(fontFile(pkg, f))
  ? `@font-face{font-family:"${family}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(fontFile(pkg, f)).toString('base64')}) format('woff2')}` : '';
const FONTS = [
  face('Atkinson Hyperlegible', 'atkinson-hyperlegible', 400, 'atkinson-hyperlegible-latin-400-normal.woff2'),
  face('Atkinson Hyperlegible', 'atkinson-hyperlegible', 700, 'atkinson-hyperlegible-latin-700-normal.woff2'),
  face('Cinzel', 'cinzel', 400, 'cinzel-latin-400-normal.woff2'),
  face('Cinzel', 'cinzel', 700, 'cinzel-latin-700-normal.woff2'),
].join('');
if (!FONTS.includes('Cinzel')) throw new Error('Fonts missing: run npm ci first.');

const qr = (() => {
  try {
    return execFileSync('python3', ['-c', `import segno,sys;print(segno.make('https://${BOOK.site}/daily/',error='m').svg_inline(scale=4,border=0,dark='#111'))`], { encoding: 'utf8' }).trim();
  } catch { return ''; }
})();

// A magnifying glass over a little grid, drawn here (no stock art).
const glass = (stroke = '#111', fill = 'none', w = 120) => `<svg viewBox="0 0 120 120" width="${w}" height="${w}" aria-hidden="true">
<g fill="none" stroke="${stroke}" stroke-width="2.4">
<rect x="14" y="14" width="60" height="60" fill="${fill}"/>
<path d="M34 14v60M54 14v60M14 34h60M14 54h60"/>
<path d="M19 19l10 10M29 19l-10 10M59 39l10 10M69 39l-10 10M39 59l10 10M49 59l-10 10" stroke-width="2"/>
<circle cx="44" cy="44" r="5.5" stroke-width="2"/><circle cx="24" cy="64" r="5.5" stroke-width="2"/><circle cx="64" cy="24" r="5.5" stroke-width="2"/>
<circle cx="66" cy="66" r="26" stroke-width="5" fill="${fill === 'none' ? 'rgba(255,255,255,.55)' : fill}" fill-opacity=".35"/>
<path d="M85 85l24 24" stroke-width="10" stroke-linecap="round"/>
</g></svg>`;
const dots = (tier) => `<span class="dots" aria-label="${RANK_DOTS[tier]} of 5">${'●'.repeat(RANK_DOTS[tier])}${'○'.repeat(5 - RANK_DOTS[tier])}</span>`;
const no = (n) => String(n).padStart(2, '0');

// ---------------------------------------------------------------- interior
const CSS = `${FONTS}
@page{size:8.5in 11in;margin:0}
*{box-sizing:border-box}
html{font-family:"Atkinson Hyperlegible",Arial,sans-serif;font-size:10.5pt;line-height:1.42;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0}
.page{width:8.5in;height:11in;padding:.6in .5in .8in .75in;position:relative;overflow:hidden;break-after:page;display:flex;flex-direction:column}
.page.even{padding-left:.5in;padding-right:.75in}
.page:last-child{break-after:auto}
.folio{position:absolute;bottom:.4in;font-size:9pt;color:#333;letter-spacing:.05em}
.odd .folio{right:.5in}.even .folio{left:.5in}
.folio .run{font-family:Cinzel,serif;font-size:7.5pt;letter-spacing:.12em;margin:0 .6em}
h1,h2,h3,.cz{font-family:Cinzel,Georgia,serif}
h1{font-size:20pt;line-height:1.15;margin:.1em 0 .35em}
h2{font-size:11pt;letter-spacing:.08em;margin:.9em 0 .35em;padding-bottom:2px;border-bottom:1.2px solid var(--acc,#111);color:var(--acc,#111)}
h3{font-size:10.5pt;margin:.8em 0 .2em}
p{margin:0 0 .55em}
.filehead{display:flex;justify-content:space-between;align-items:baseline;border-top:3px double var(--acc,#111);border-bottom:1px solid var(--acc,#111);padding:4px 0 3px;font-size:8.5pt;letter-spacing:.06em;text-transform:uppercase}
.filehead b{font-family:Cinzel,serif;font-size:10.5pt;letter-spacing:.14em;color:var(--acc,#111)}
.scene{display:block;width:100%;height:1.05in;margin:.1in 0 .06in;border-radius:.1in;flex:none}
.title .scene,.divider .scene{height:1.6in;margin:.3in 0}
.dots{letter-spacing:.12em;font-size:9pt;color:${BW ? '#111' : '#b8860b'}}
.stamp{float:right;margin:.06in .05in .05in .25in;line-height:1.3;transform:rotate(-7deg);border:2.5px solid #9a9a9a;color:#8a8a8a;font-family:Cinzel,serif;font-weight:700;letter-spacing:.2em;padding:2px 10px;font-size:10pt;border-radius:3px}
.story p:first-child::first-letter{font-family:Cinzel,serif;font-size:2.6em;float:left;line-height:.9;margin:.06em .08em 0 0}
.goal{font-weight:700}
ol{margin:0;padding-left:1.7em}
.clues li{margin:0 0 .28em;padding-left:.15em}
.qs li{margin:0 0 .5em}
.qs .ans{display:inline-block;border-bottom:1px solid #555;width:2.6in;margin-left:.4em;height:1em;vertical-align:baseline}
.lgrid{border-collapse:collapse;font-size:8.5pt;margin:.2em auto 0}
.lgrid th,.lgrid td{padding:0;text-align:center;vertical-align:middle}
.lgrid td{width:.27in;height:.27in;border:.9px solid #444}
.lgrid .corner{border:0}
.lgrid .cat{padding:3px 4px;font-family:Cinzel,serif;font-weight:700;font-size:8pt;letter-spacing:.06em;background:var(--tint,#e6e6e6);border:.9px solid #444}
.lgrid thead .item{height:1.25in;vertical-align:bottom;padding:4px 1px;border:.9px solid #444}
.lgrid thead .item span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid .side span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid tbody .item{text-align:right;padding:0 6px;white-space:nowrap;border:.9px solid #444}
.lgrid td.l{border-left:2.2px solid #111}
.lgrid tr.t>*{border-top:2.2px solid #111}
.gridbox{flex:none;display:flex;justify-content:center}
.notes{flex:1;margin-top:.15in;border:1px solid #777;border-radius:4px;padding:.08in .15in;min-height:1in;
  background:repeating-linear-gradient(to bottom,transparent 0,transparent .3in,#9a9a9a .3in,#9a9a9a calc(.3in + .7px));background-origin:content-box;background-clip:content-box}
.notes .lab{font-family:Cinzel,serif;font-size:8.5pt;letter-spacing:.12em;background:#fff;display:inline-block;padding-right:6px}
.rec{border-collapse:collapse;width:100%;font-size:9pt;flex:none;table-layout:fixed}
.rec th,.rec td{border:.9px solid #444;height:.25in;overflow:hidden;white-space:nowrap;padding:0 6px;text-align:left}
.rec thead th{background:var(--tint,#e6e6e6);font-family:Cinzel,serif;font-size:8pt;letter-spacing:.06em;height:.24in}
.rec tbody th{font-weight:700;width:1.35in}
.casel .notes{min-height:.7in}
.caser .notes{min-height:.5in}
.closed{display:flex;gap:.3in;justify-content:space-between;margin-top:.12in;font-size:9pt}
.closed span{white-space:nowrap}
.help{font-size:8.5pt;color:#333;text-align:center;margin:.12in 0 0}
/* front and back matter */
.title{justify-content:center;align-items:center;text-align:center}
.title .brand{font-family:Cinzel,serif;letter-spacing:.3em;font-size:11pt}
.title h1{font-size:34pt;letter-spacing:.06em;margin:.15in 0 .05in}
.title .sub{font-size:12.5pt;max-width:5in;margin:.1in auto}
.title .by{font-family:Cinzel,serif;font-size:13pt;letter-spacing:.15em;margin-top:.5in}
.rule{width:2.2in;border:0;border-top:3px double #111;margin:.18in auto}
.small{font-size:8.5pt;color:#333}
.copy{justify-content:flex-end}
table.list{border-collapse:collapse;width:100%;font-size:.84em}
table.list th,table.list td{border-bottom:.6px solid #999;padding:1.6px 4px;text-align:left}
table.list th{font-family:Cinzel,serif;font-size:8pt;letter-spacing:.08em;border-bottom:1.2px solid #111}
table.list td.r,table.list th.r{text-align:right}
table.log td{height:.168in}
.box{border:1.2px solid #111;border-radius:4px;padding:.1in .15in;margin:.12in 0}
.ex{border-collapse:collapse;font-size:8.5pt;margin:.05in 0 .12in;align-self:center}
.ex td,.ex th{border:.9px solid #444;width:.3in;height:.3in;text-align:center;padding:0}
.ex th{background:#e6e6e6;font-weight:400;padding:0 5px;width:auto;height:auto}
.ex .o{font-weight:700}
dl.types{margin:0}
dl.types dt{font-weight:700;margin-top:.5em}
dl.types dd{margin:0 0 0 1em}
dl.types dd i{color:#333}
.divider{justify-content:center;align-items:center;text-align:center}
.divider h1{font-size:30pt;letter-spacing:.08em}
/* answer keys */
.keys{display:block}
.key{break-inside:avoid;margin:0 0 .16in;padding-bottom:.1in;border-bottom:1px solid #bbb}
.key h3{margin:0 0 .06in;font-size:10pt}
.key h3 .kn{letter-spacing:.1em;margin-right:.5em}
.key table{border-collapse:collapse;font-size:8.3pt;width:100%}
.key th,.key td{border:.6px solid #888;padding:1.5px 4px;text-align:left}
.key thead th{background:var(--tint,#e6e6e6);font-family:Cinzel,serif;font-size:7.5pt;letter-spacing:.05em}
.key .qa{font-size:8.5pt;margin:.05in 0 0}
.key .end{font-size:8.5pt;font-style:italic;margin:.03in 0 0}
.measure{position:absolute;left:-20in;top:0;width:7.25in}
.qr svg{width:1.1in;height:1.1in}
`;

const page = (cls, inner, run = '') => `<section class="page ${cls}" data-run="${esc(run)}">${inner}<div class="folio"></div></section>`;
const rankRows = V.ranks.map(([tier, rank, count]) => `<tr><td>${esc(rank)}</td><td>${dots(tier)}</td><td>${esc(TIERS[tier].summary)}</td><td class="r">${count}</td></tr>`).join('');

function front() {
  const out = [];
  out.push(page('title nofolio', `<div class="brand">The Fantastical Logic Grid</div>
<hr class="rule"><h1>Mystery<br>Casebook</h1>${vol > 1 ? `<div class="cz">Volume ${vol}</div>` : ''}<hr class="rule">
<div class="sub">${cases.length} brand-new case files: logic grid puzzles with stories, clues and a full answer key</div>
<div style="margin:.45in 0 0">${glass('#111', 'none', 150)}</div>
<div class="by">${esc(BOOK.author)}</div>`));
  out.push(page('copy nofolio', `<p class="cz" style="font-size:12pt">${esc(BOOK.title)}</p>
<p>Copyright © ${V.year} ${esc(BOOK.author)}. All rights reserved.</p>
<p class="small">No part of this book may be copied, reproduced, shared or stored in any form, or used to train artificial intelligence, without written permission from the author, except for short quotations in reviews. The buyer may copy puzzle pages for their own personal or single-classroom use.</p>
<p class="small">The stories, people and places in this book are made up. Any likeness to real people or events is a coincidence.</p>
<p class="small">The puzzles were built with The Fantastical Logic Grid puzzle engine. Every story in this book is new and is not used anywhere else. Every puzzle has exactly one solution, and it can be reached by logic alone, without guessing.</p>
<p class="small">The Fantastical Logic Grid and The Logic Grid are trademarks of ${esc(BOOK.author)}.<br>Play a new case every day at ${BOOK.site}</p>
<p class="small">First edition, ${V.year}. Independently published.</p>`));
  out.push(page('', `<div class="filehead"><b>Briefing</b><span>Read before your first case</span></div>
<h1>Welcome to the squad, Detective</h1>
<p>Something has gone missing in a museum. A ghost is rattling the theater. A ring has vanished from a ship in the middle of the sea. Every page of this casebook holds a mystery, and every mystery has exactly one answer.</p>
<p>You will not need luck. You will need a sharp pencil and sharper thinking. Each case gives you a short story, a list of clues and an evidence grid. Use the clues to work out who did what, where and when, then answer the questions at the bottom of the page and check your work in the Case Solutions at the back.</p>
<h2>How the casebook works</h2>
<ol>
<li><b>The story</b> sets the scene and tells you who is involved.</li>
<li><b>The clues</b> are the facts. Every one of them is true, and together they lead to one answer.</li>
<li><b>The evidence grid</b> is on the facing page, so the clues and the grid sit side by side. Under it, a blank record table has a column for each category: write in each match as you find it.</li>
<li><b>The questions</b> tell you what the chief wants to know. The first question is always the big one.</li>
</ol>
<h2>Your rank</h2>
<p>The cases get harder as you go. Start with the Rookie files and work up to the Cold Cases at the end, which are only for the bravest detectives.</p>
<table class="list"><thead><tr><th>Rank</th><th>Difficulty</th><th>What to expect</th><th class="r">Cases</th></tr></thead><tbody>${rankRows}</tbody></table>
<div class="box"><b>Stuck?</b> Every puzzle can be solved without guessing. Go back over each clue, especially the ones you have not used yet, and look for a row or column with only one empty square left. And if you want more practice, a new free case is waiting every day at <b>${BOOK.site}</b>.</div>
<p style="margin-top:.2in">Good luck, Detective. The chief is counting on you.</p>`, 'Briefing'));
  out.push(page('', `<div class="filehead"><b>Training</b><span>How to solve a case</span></div>
<h1>How to solve a logic grid</h1>
<p>Each case has a few groups of things, called <b>categories</b>, such as people, rooms and times. Every item in a category goes with exactly one item in each of the other categories. No two people share a room, no two share a time, and so on.</p>
<h2>The evidence grid</h2>
<table class="ex"><tr><th></th><th>Attic</th><th>Cellar</th><th>Library</th></tr>
<tr><th>Ada</th><td>X</td><td class="o">O</td><td>X</td></tr><tr><th>Ben</th><td></td><td>X</td><td></td></tr><tr><th>Cy</th><td></td><td>X</td><td></td></tr></table>
<p>The grid puts every category against every other one. Each small square asks a question: does this row go with this column?</p>
<ul>
<li>Mark <b>X</b> when a clue tells you two things do <b>not</b> go together.</li>
<li>Mark <b>O</b> when you know they <b>do</b>.</li>
<li>A row or column has exactly one O. As soon as you place an O, put X in every other square of its row and column inside that block.</li>
<li>When a row or column has only one square left without an X, that square must be the O.</li>
</ul>
<p>In the example, a clue said Ada was in the Cellar. That one O gives four X marks at once.</p>
<h2>Moving facts across the grid</h2>
<p>The grid is made of blocks, and a fact in one block often settles a square in another. If Ada was in the Cellar, and whoever was in the Cellar arrived at 9:00, then Ada arrived at 9:00 too. If Ada was in the Cellar and Ben did not arrive at 9:00, then Ben was not in the Cellar either. Looking for these links is the heart of every case.</p>
<h2>A good routine</h2>
<ol>
<li>Read the story and the clues once, all the way through.</li>
<li>Mark the simple clues first: “is” and “is not” facts go straight into the grid.</li>
<li>Go round the clues again and again. A clue that told you nothing at first often tells you a lot later.</li>
<li>Check every block for rows and columns with one empty square left.</li>
<li>When the grid is full, answer the questions, then check the Case Solutions.</li>
</ol>
<p class="small">Tip: solve in pencil. Every detective changes their mind now and then.</p>`, 'Training'));
  out.push(page('', `<div class="filehead"><b>Handbook</b><span>Clue types you will meet</span></div>
<h1>The detective’s handbook of clues</h1>
<p>Clues come in a few shapes. Learn to spot them and every case gets easier. The names in these examples are made up, so they will not spoil any case.</p>
<dl class="types">
<dt>It is</dt><dd>Two things go together. Mark an O. <i>“Mabel was in the library.”</i></dd>
<dt>It is not</dt><dd>Two things do not go together. Mark an X. <i>“The person in the attic did not arrive first.”</i></dd>
<dt>Neither</dt><dd>Two people are both ruled out of something. <i>“Neither Otto nor the gardener had the key.”</i> This also tells you Otto is not the gardener.</dd>
<dt>Either / or</dt><dd>One of two things is true, but not both. <i>“The thief was either Rosa or the person in the cellar.”</i> Rosa was not in the cellar.</dd>
<dt>One of each</dt><dd>Two people match two things, in some order. <i>“Of Hugo and Ivy, one wore the red coat and the other came at 8:00.”</i> Hugo and Ivy are different people, and neither the red coat nor 8:00 can belong to anyone else.</dd>
<dt>All different</dt><dd>A list of things that all belong to different people. <i>“The cook, the person with the lamp and Nell are three different people.”</i></dd>
<dt>More or less</dt><dd>A comparison along an ordered category, such as times, ages or prices. <i>“Felix arrived before the person in the hall.”</i> Felix cannot be last, and the person in the hall cannot be first.</dd>
<dt>Exact gap</dt><dd>A comparison with a set distance. <i>“The baker arrived exactly two hours after Wren.”</i> Count the gap along the category to see which pairs are possible.</dd>
<dt>If / then</dt><dd>A fact that only applies in one case. <i>“If Juno took the map, then Theo was in the study.”</i> If you ever learn Theo was not in the study, Juno did not take the map.</dd>
</dl>
<div class="box"><b>Order matters.</b> When a clue says higher, lower, earlier or later, the story tells you which end of the list is which. Read the story notes carefully.</div>`, 'Handbook'));
  // Contents and the case log are filled with page numbers after layout,
  // 34 cases to a page. Front matter stays an odd page count, so every case
  // opens on a left page with its grid on the facing right page.
  const chunks = [];
  for (let i = 0; i < cases.length; i += 34) chunks.push(cases.slice(i, i + 34));
  chunks.forEach((part, j) => out.push(page('', `<div class="filehead"><b>Contents</b><span>${j ? 'continued' : `${cases.length} case files`}</span></div>
<table class="list"><thead><tr><th>File</th><th>Case</th><th>Scene</th><th>Rank</th><th class="r">Page</th></tr></thead><tbody>
${part.map((c) => `<tr><td>No. ${no(c.n)}</td><td>${esc(c.p.title)}</td><td>${esc(c.topic)}</td><td>${esc(c.rank)}</td><td class="r" data-pageof="case-${c.n}"></td></tr>`).join('')}
${j === chunks.length - 1 ? '<tr><td></td><td><b>Case Solutions</b></td><td></td><td></td><td class="r" data-pageof="solutions"></td></tr>' : ''}</tbody></table>`, 'Contents')));
  chunks.forEach((part, j) => out.push(page('', `<div class="filehead"><b>Case log</b><span>${j ? 'continued' : 'Record every case you close'}</span></div>
<table class="list log"><thead><tr><th>File</th><th>Case</th><th>Date closed</th><th>Time taken</th><th>Peeked?</th></tr></thead><tbody>
${part.map((c) => `<tr><td>No. ${no(c.n)}</td><td>${esc(c.p.title)}</td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>`, 'Case log')));
  if (out.length % 2 === 0) out.push(page('', `<div class="filehead"><b>Notes</b><span>&nbsp;</span></div><div class="notes" style="margin-top:.2in"><span class="lab">DETECTIVE’S NOTES</span></div>`, 'Notes'));
  return out;
}

function casePages(c) {
  const { p } = c;
  const head = `<div class="filehead"><b>Case file No. ${no(c.n)}</b><span>${esc(c.topic)}</span><span>${esc(c.rank)} ${dots(c.tier)}</span></div>`;
  const { paras } = c;
  const story = paras.map((t, i) => `<p${i === paras.length - 1 ? ' class="goal"' : ''}>${esc(t)}</p>`).join('');
  const left = page('casel', `${head}
<h1><span class="stamp">CONFIDENTIAL</span>${esc(p.title)}</h1>
<div class="story">${story}</div>
<h2>The clues</h2><ol class="clues">${p.clues.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ol>
<h2>Questions for the chief</h2><ol class="qs">${p.questions.map((q) => `<li>${esc(q.text)}<span class="ans"></span></li>`).join('')}</ol>
<div class="notes"><span class="lab">DETECTIVE’S NOTES</span></div>`, `Case ${no(c.n)} · ${p.title}`);
  const right = page('caser', `${head}
<h2 style="margin-top:.12in">Evidence grid</h2>
<div class="gridbox">${gridTable(p)}</div>
<p class="help">X: these two do not go together. O: they do. One O in each row and column of every block.</p>
<h2>Record your matches</h2>
<table class="rec"><thead><tr>${p.categories.map((x) => `<th>${esc(x.name)}</th>`).join('')}</tr></thead>
<tbody>${p.categories[0].items.map((it) => `<tr><th>${esc(it.label)}</th>${p.categories.slice(1).map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>
<div class="notes"><span class="lab">DETECTIVE’S NOTES</span></div>
<div class="closed"><span>Case opened: ______________</span><span>Case closed: ______________</span><span>☐ Solved without peeking</span></div>`, `Case ${no(c.n)} · ${p.title}`);
  const style = BW ? '' : ` style="--acc:${ACCENT[c.topicId]};--tint:${ACCENT[c.topicId]}22"`;
  return [left.replace('class="page casel"', `class="page casel" id="case-${c.n}"${style}`), right.replace('class="page caser"', `class="page caser"${style}`)];
}

const keyBlock = (c) => `<div class="key"><h3><span class="kn">No. ${no(c.n)}</span>${esc(c.p.title)}</h3>
<table><thead><tr>${c.p.answerKey.columns.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead>
<tbody>${c.p.answerKey.rows.map((r) => `<tr>${r.map((v, i) => (i ? `<td>${esc(v)}</td>` : `<th>${esc(v)}</th>`)).join('')}</tr>`).join('')}</tbody></table>
<p class="qa">${c.p.answerKey.questions.map((q, i) => `${i + 1}. ${esc(q.question)} <b>${esc(q.answer)}</b>`).join(' &nbsp; ')}</p>
<p class="end">${esc(c.p.story.ending)}</p></div>`;

function back() {
  return [
    page('divider" id="solutions', `<div>${glass('#111', 'none', 110)}</div><h1>Case<br>Solutions</h1><hr class="rule"><p>No peeking until the grid is full, Detective.</p>`, 'Case Solutions'),
    // Filled in the browser: the keys flow onto as many pages as they need.
    `<template id="keys">${cases.map(keyBlock).join('')}</template>`,
    page('more', `<div class="filehead"><b>More cases</b><span>${BOOK.site}</span></div>
<h1>The investigation continues</h1>
<p>Closed every case in this book? There is a new mystery waiting for you every day.</p>
<div class="box" style="display:flex;gap:.25in;align-items:center">${qr ? `<div class="qr">${qr}</div>` : ''}<div>
<p class="cz" style="font-size:13pt;margin-bottom:.08in">The Daily Case File</p>
<p>A free logic grid mystery every day at <b>${BOOK.site}</b>. Keep a streak going, race the clock and share your score with friends. It plays in any web browser on a computer, tablet or phone.</p></div></div>
<h2>Also in the game</h2>
<ul><li>Thousands of story worlds besides mysteries: holidays, space, fantasy, sports, cooking and more.</li>
<li>Seven levels, from Basic to Theoretical Physicist.</li>
<li>Hints that explain the next step, so you learn as you play.</li>
<li>Free printable puzzles for teachers and parents.</li></ul>
<h2>Enjoyed this casebook?</h2>
<p>A short review on Amazon helps other puzzle fans find it, and it helps us make the next volume even better. Thank you, Detective.</p>`, 'More cases'),
  ];
}

const pages = [...front(), ...cases.flatMap(casePages), ...back()];

const LAYOUT = `
(() => {
  const PAGE_IN = 96, firstNumbered = 3;
  // Answer keys: flow onto pages.
  const tpl = document.getElementById('keys');
  const more = document.querySelector('.page.more');
  const tmp = document.createElement('div');
  tmp.innerHTML = tpl.innerHTML;
  const blocks = [...tmp.children];
  const mk = () => {
    const s = document.createElement('section');
    s.className = 'page keyp'; s.dataset.run = 'Case Solutions';
    s.innerHTML = '<div class="filehead"><b>Case solutions</b><span>Answers and endings</span></div><div class="keys"></div><div class="folio"></div>';
    more.before(s); return s;
  };
  let cur = mk();
  for (const b of blocks) {
    const box = cur.querySelector('.keys');
    box.appendChild(b);
    if (cur.scrollHeight > cur.clientHeight + 1 || box.getBoundingClientRect().bottom > cur.getBoundingClientRect().bottom - 0.8 * PAGE_IN) {
      if (box.children.length === 1) continue;
      b.remove(); cur = mk(); cur.querySelector('.keys').appendChild(b);
    }
  }
  tpl.remove();
  // Even page count: a notes page at the end if needed.
  let all = [...document.querySelectorAll('.page')];
  if (all.length % 2) {
    const s = document.createElement('section');
    s.className = 'page'; s.dataset.run = 'Notes';
    s.innerHTML = '<div class="filehead"><b>Notes</b><span>&nbsp;</span></div><div class="notes" style="margin-top:.2in"><span class="lab">DETECTIVE’S NOTES</span></div><div class="folio"></div>';
    document.body.appendChild(s);
    all = [...document.querySelectorAll('.page')];
  }
  // Page numbers and inside/outside margins.
  const where = {};
  all.forEach((p, i) => {
    const n = i + 1;
    p.classList.add(n % 2 ? 'odd' : 'even');
    if (p.id) where[p.id] = n;
    const f = p.querySelector('.folio');
    if (n >= firstNumbered && !p.classList.contains('nofolio') && !p.classList.contains('divider')) {
      const run = p.dataset.run ? '<span class="run">' + p.dataset.run.replace(/[<&]/g, '') + '</span>' : '';
      f.innerHTML = n % 2 ? run + n : n + run;
    }
  });
  document.querySelectorAll('[data-pageof]').forEach((td) => { td.textContent = where[td.dataset.pageof] || ''; });
  // Grids wider or taller than the room: shrink to fit.
  for (const box of document.querySelectorAll('.gridbox')) {
    const t = box.querySelector('table');
    const page = box.closest('.page');
    const room = page.clientWidth - parseFloat(getComputedStyle(page).paddingLeft) - parseFloat(getComputedStyle(page).paddingRight);
    let z = Math.min(1, room / t.offsetWidth);
    if (z < 1) t.style.zoom = z.toFixed(3);
    // Then smaller until the record table and notes fit below it.
    const bottom = () => Math.max(...[...page.children].filter((el) => !el.classList.contains('folio')).map((el) => el.getBoundingClientRect().bottom)) - page.getBoundingClientRect().top;
    const limit = 11 * PAGE_IN - 0.75 * PAGE_IN;
    while (bottom() > limit && z > 0.5) { z *= 0.96; t.style.zoom = z.toFixed(3); }
  }
  // Text pages that run long: smaller type, never under 8.5 pt.
  const problems = [];
  for (const p of all) {
    let size = 10.5;
    const content = () => { let m = 0; for (const el of p.children) if (!el.classList.contains('folio') && !el.classList.contains('stamp')) m = Math.max(m, el.getBoundingClientRect().bottom); return m - p.getBoundingClientRect().top; };
    const limit = 11 * PAGE_IN - 0.75 * PAGE_IN;
    while (content() > limit && size > 8.5) { size -= 0.25; p.style.fontSize = size + 'pt'; }
    if (content() > limit) problems.push((p.dataset.run || 'page') + ' (page ' + (all.indexOf(p) + 1) + ') still overflows');
  }
  window.__layout = { pages: all.length, where, problems };
})();`;

const interiorHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(BOOK.title)}</title><style>${CSS}</style></head>
<body>${pages.join('\n')}</body></html>`;

// ---------------------------------------------------------------- print
// FLG_PRINTER=ingram|bn makes another printer's files (media/editions/printers.mjs).
const PRINTER = printerFromEnv();
const out = join(here, 'out', `vol-${vol}-${INK}${PRINTER.suffix}`);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext();
const tab = await ctx.newPage();
await tab.setContent(interiorHtml, { waitUntil: 'load' });
await tab.evaluate(() => document.fonts.ready);
await tab.evaluate(LAYOUT);
const layout = await tab.evaluate(() => window.__layout);
if (layout.problems.length) console.warn(`Layout problems:\n  ${layout.problems.join('\n  ')}`);
writeFileSync(join(out, 'interior.html'), `<!doctype html>${await tab.evaluate(() => document.documentElement.outerHTML)}`);
await tab.pdf({ path: join(out, 'interior.pdf'), width: '8.5in', height: '11in', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
const madePages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [join(out, 'interior.pdf')], { encoding: 'utf8' }))[1]);
if (madePages !== layout.pages) throw new Error(`The PDF has ${madePages} pages but the layout made ${layout.pages}.`);
// Blank pages at the end if the printer wants them (IngramSpark: even, last page blank).
const pageCount = padPdf(join(out, 'interior.pdf'), PRINTER, madePages);
console.log(`Interior: ${pageCount} pages.`);

// ---------------------------------------------------------------- cover
// KDP paperback cover: bleed 0.125 in all round, spine = pages x 0.002252 in
// (white paper), spine text only from 80 pages, 0.0625 in clear of the spine
// folds, barcode box 2 x 1.2 in at the back's lower right left clear.
const BLEED = 0.125;
const spine = spineFor(PRINTER, pageCount);
const [TW, TH] = BOOK.trim;
const W = Math.round((BLEED * 2 + TW * 2 + spine) * 10000) / 10000;
const H = TH + BLEED * 2;
const spineText = pageCount >= 80;
const cost = printingCost({ format: 'paperback', ink: INK, trim: '8.5x11', pages: pageCount });
if (cost.error) throw new Error(cost.error);
const price = PRICE;
const roy = royalty({ price, cost: cost.cost });
const royEx = royalty({ price, cost: cost.cost, expanded: true });

// A sample grid for the back, built from case 1 (the answer is not shown).
const sample = cases[0].p;
const coverCss = `${FONTS}
@page{size:${W}in ${H}in;margin:0}
*{box-sizing:border-box}
html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{width:${W}in;height:${H}in;position:relative;overflow:hidden;font-family:"Atkinson Hyperlegible",Arial,sans-serif;color:#efe6cf;
 background:radial-gradient(ellipse at 76% 38%,#2b3550 0,#1a2033 45%,#0f1320 100%)}
.gridbg{position:absolute;inset:0;background-image:linear-gradient(rgba(217,180,90,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(217,180,90,.07) 1px,transparent 1px);background-size:.36in .36in}
.panel{position:absolute;top:0;height:${H}in}
.back{left:0;width:${BLEED + TW}in;padding:${BLEED + 0.55}in .55in ${BLEED + 0.4}in ${BLEED + 0.55}in}
.front{left:${BLEED + TW + spine}in;width:${TW + BLEED}in;padding:${BLEED + 0.55}in ${BLEED + 0.55}in ${BLEED + 0.45}in .55in;text-align:center}
.spine{left:${BLEED + TW}in;width:${spine}in;background:#0b0e18;border-left:1px solid rgba(217,180,90,.35);border-right:1px solid rgba(217,180,90,.35)}
.spine .t{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg);white-space:nowrap;font-family:Cinzel,serif;font-weight:700;color:#d9b45a;letter-spacing:.12em;font-size:${Math.min(12, Math.max(6, (spine - 0.125) * 72 * 0.9)).toFixed(1)}pt}
.spine .t span{color:#efe6cf;font-weight:400;margin-left:.35in}
.brand{font-family:Cinzel,serif;letter-spacing:.32em;font-size:13pt;color:#d9b45a}
h1{font-family:Cinzel,serif;font-weight:700;color:#f3d27a;font-size:62pt;line-height:.98;letter-spacing:.04em;margin:.18in 0 .1in;text-shadow:0 3px 0 #0008}
.rule{width:3.2in;border:0;border-top:3px double #d9b45a;margin:.16in auto}
.sub{font-size:16pt;line-height:1.3;max-width:6.4in;margin:0 auto}
.art{margin:.32in auto .1in;position:relative;width:4.3in;height:4.3in}
.stamp{position:absolute;right:-.15in;top:.25in;transform:rotate(12deg);border:4px solid #c2473d;color:#e2584c;font-family:Cinzel,serif;font-weight:700;letter-spacing:.18em;font-size:20pt;padding:4px 14px;border-radius:4px;background:#0f132099}
.front>*:not(.skyline):not(.author){position:relative;z-index:1}
.badges{display:flex;justify-content:center;gap:.18in;margin-top:.12in;font-size:12pt;letter-spacing:.04em}
.badges span{border:1.5px solid #d9b45a;border-radius:99px;padding:4px 14px;color:#f3d27a}
.author{position:absolute;left:0;right:0;bottom:${BLEED + 1.75}in;text-shadow:0 2px 6px #000;z-index:2;font-family:Cinzel,serif;font-size:17pt;letter-spacing:.22em;color:#efe6cf}
.back h2{font-family:Cinzel,serif;color:#f3d27a;font-size:22pt;line-height:1.15;margin:0 0 .14in}
.back p{font-size:12pt;line-height:1.45;margin:0 0 .12in}
.back ul{font-size:11.5pt;line-height:1.45;margin:.05in 0 .15in;padding-left:1.2em}
.back li{margin:0 0 .05in}
.back li::marker{color:#d9b45a}
.mini{display:flex;gap:.35in;align-items:center;margin:.2in 0 0 .1in}
.mini .sheet{background:#fbf7ec;color:#111;border-radius:4px;padding:.12in;transform:rotate(-2deg);box-shadow:0 6px 18px #0008;zoom:.68;font-family:"Atkinson Hyperlegible",Arial,sans-serif}
.lgrid{border-collapse:collapse;font-size:8.5pt}
.lgrid th,.lgrid td{padding:0;text-align:center;vertical-align:middle}
.lgrid td{width:.27in;height:.27in;border:.9px solid #444}
.lgrid .corner{border:0}
.lgrid .cat{padding:3px 4px;font-family:Cinzel,serif;font-weight:700;font-size:8pt;background:#e6e6e6;border:.9px solid #444}
.lgrid thead .item{height:1.2in;vertical-align:bottom;padding:4px 1px;border:.9px solid #444}
.lgrid thead .item span,.lgrid .side span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid tbody .item{text-align:right;padding:0 6px;white-space:nowrap;border:.9px solid #444}
.lgrid td.l{border-left:2.2px solid #111}.lgrid tr.t>*{border-top:2.2px solid #111}
.photos{display:flex;gap:.28in;margin:.3in 0 0 .05in}
.photo{background:#fbf7ec;padding:.08in .08in .3in;box-shadow:0 6px 16px #000a;width:1.85in}
.photo:nth-child(1){transform:rotate(-4deg)}.photo:nth-child(2){transform:rotate(3deg) translateY(.12in)}.photo:nth-child(3){transform:rotate(-2deg)}
.photo .scene{display:block;width:100%;height:1.15in}
.photo span{display:block;font-family:Cinzel,serif;color:#333;font-size:9pt;text-align:center;margin-top:.06in;letter-spacing:.08em}
.skyline{position:absolute;left:0;right:0;bottom:0;height:2.1in;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 45%);mask-image:linear-gradient(to bottom,transparent 0,#000 45%)}
.skyline .scene{display:block;width:100%;height:100%}
.mini .cap{font-size:13pt;line-height:1.4;color:#d8cfb8}
.site{font-family:Cinzel,serif;color:#d9b45a;font-size:12pt;letter-spacing:.1em;position:absolute;left:${BLEED + 0.55}in;bottom:${BLEED + 0.5}in}
.barcode{position:absolute;right:.25in;bottom:${BLEED + 0.25}in;width:2in;height:1.2in;background:#fff}
.guide .barcode{outline:2px dashed #e2584c}
.guide .safe{position:absolute;border:1px dashed #6cf;pointer-events:none}
`;
const coverBody = (guide) => `<body${guide ? ' class="guide"' : ''}><div class="gridbg"></div>
<div class="panel back">
<h2>${cases.length} brand-new mysteries.<br>One pencil. No guessing.</h2>
<p>A jewel vanishes from a locked museum case. A ghost light flickers in the old theater. A ring goes missing on a ship far out at sea. Somebody knows what happened, and the clues are all here.</p>
<p>Every case in this book is a story-driven logic grid puzzle with a cast of suspects, a list of true clues and an evidence grid set right beside them. Work through the facts, fill the grid and name the culprit.</p>
<ul>
<li><b>${cases.length} case files</b>, from Rookie warm-ups to ${V.ranks.at(-1)[2]} fiendish Cold Cases</li>
<li><b>Brand-new stories</b> written for this book, never used anywhere else</li>
<li>Every puzzle has <b>exactly one answer</b>, reachable by logic alone</li>
<li>Clues and grid on <b>facing pages</b>, with a record table and room for notes</li>
<li>A how-to-solve guide, a clue handbook and a <b>full answer key</b> with each case's ending</li>
<li>Large 8.5 × 11 inch pages, easy on the eyes</li>
</ul>
<div class="mini"><div class="sheet">${gridTable(sample)}</div><div class="cap">For ages 10 to adult.<br>Perfect for puzzle fans,<br>mystery lovers and<br>curious minds.</div></div>
<div class="photos">${[['heist', 'Museum heist'], ['haunted', 'Haunted house'], ['liner', 'Ocean liner']].map(([t, l]) => `<div class="photo">${scene(t, { id: `ph-${t}`, bw: false })}<span>${l}</span></div>`).join('')}</div>
<div class="site">PLAY A FREE CASE DAILY AT ${BOOK.site.toUpperCase()}</div>
<div class="barcode"></div>
</div>
<div class="panel spine">${spineText ? `<div class="t">MYSTERY CASEBOOK${vol > 1 ? ` · VOL. ${vol}` : ''}<span>${esc(BOOK.author.toUpperCase())}</span></div>` : ''}</div>
<div class="panel front"><div class="skyline">${scene('whodunit', { id: 'sky', bw: false })}</div>
<div class="brand">THE FANTASTICAL LOGIC GRID</div>
<h1>MYSTERY<br>CASEBOOK</h1>${vol > 1 ? `<div class="brand" style="font-size:16pt">VOLUME ${vol}</div>` : ''}
<hr class="rule">
<div class="sub">${cases.length} brand-new case files: logic grid puzzles with stories, clues and a full answer key</div>
<div class="art">${glass('#d9b45a', 'none', 412)}<div class="stamp">CASE FILE</div></div>
<div class="badges"><span>Easy to Expert</span><span>Full Answer Key</span><span>No Guessing</span></div>
<div class="author">${esc(BOOK.author.toUpperCase())}</div>
</div>
${guide ? `<div class="safe" style="left:${BLEED + 0.25}in;top:${BLEED + 0.25}in;width:${TW - 0.5}in;height:${TH - 0.5}in"></div><div class="safe" style="left:${BLEED + TW + spine + 0.25}in;top:${BLEED + 0.25}in;width:${TW - 0.5}in;height:${TH - 0.5}in"></div>` : ''}
</body>`;
const coverHtml = (guide) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cover</title><style>${coverCss}</style></head>${coverBody(guide)}</html>`;
const cov = await ctx.newPage();
await cov.setViewportSize({ width: Math.ceil(W * 96), height: Math.ceil(H * 96) });
await cov.setContent(coverHtml(false), { waitUntil: 'load' });
await cov.evaluate(() => document.fonts.ready);
writeFileSync(join(out, 'cover.html'), coverHtml(false));
await cov.pdf({ path: join(out, 'cover.pdf'), width: `${W}in`, height: `${H}in`, printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
execFileSync('python3', ['-c', `import sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject
r = PdfReader(sys.argv[1]); w = PdfWriter()
for p in r.pages:
    box = RectangleObject([0, 0, float(sys.argv[2]), float(sys.argv[3])])
    p.mediabox = box; p.cropbox = box; p.trimbox = box; p.bleedbox = box
    w.add_page(p)
w.write(sys.argv[1])`, join(out, 'cover.pdf'), String(W * 72), String(H * 72)]);
// The front panel alone (trimmed), and a guide image with the safe areas and barcode box.
const shot = await ctx.newPage({ deviceScaleFactor: 2 });
await shot.setViewportSize({ width: Math.ceil(W * 96), height: Math.ceil(H * 96) });
await shot.setContent(coverHtml(false), { waitUntil: 'load' });
await shot.evaluate(() => document.fonts.ready);
await shot.screenshot({ path: join(out, 'cover-front.png'), clip: { x: (BLEED + TW + spine) * 96, y: BLEED * 96, width: TW * 96, height: TH * 96 } });
await shot.setContent(coverHtml(true), { waitUntil: 'load' });
await shot.evaluate(() => document.fonts.ready);
await shot.screenshot({ path: join(out, 'cover-guides.png') });
await browser.close();

// ---------------------------------------------------------------- record
const book = {
  volume: vol, title: BOOK.title, made: new Date().toISOString().slice(0, 10), caseCount: cases.length,
  interior: { pages: pageCount, trim: '8.5 x 11 in', bleed: false, ink: INK, paper: 'white' },
  cover: { widthIn: W, heightIn: H, spineIn: spine, spineText },
  print: { cost: cost.cost, listPrice: price, royalty: roy.amazon, rate: roy.rate, minimumPrice: minimumPrice(cost.cost), expandedRoyalty: royEx.expanded, expandedMinimum: minimumPrice(cost.cost, { expanded: true }) },
  layoutProblems: layout.problems,
  cases: cases.map((c) => ({ n: c.n, title: c.p.title, topic: c.topic, rank: c.rank, tier: c.tier, size: `${c.p.categories.length}x${c.p.categories[0].items.length}`, clues: c.p.clues.length, story: c.p.story.id, page: layout.where[`case-${c.n}`] })),
};
writeFileSync(join(out, 'book.json'), `${JSON.stringify(book, null, 2)}\n`);
// A remake (another printer, or the same book again) keeps the first made date.
if (!before) record.volumes[vol] = { seed: V.seed, made: book.made, title: BOOK.title, storyIds: cases.map((c) => c.p.story.id) };
writeFileSync(storyFile, `${JSON.stringify(record, null, 2)}\n`);
console.log(`Cover: ${W} x ${H} in, spine ${spine} in${spineText ? '' : ' (too thin for spine text)'}.`);
console.log(`Printing $${cost.cost.toFixed(2)}; at $${price} the royalty is $${roy.amazon.toFixed(2)} a copy.`);
console.log(`Done: ${out}`);
