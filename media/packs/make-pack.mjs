// Printable and pen-ready puzzle packs (admin > Editions > Printable packs):
// a themed set of brand-new story logic grid puzzles, sold as a download.
//
//   node media/packs/make-pack.mjs --theme space --count 20 --level mixed --price 4.99 [--seed x] [--html-only]
//   theme: an engine theme id (mystery, scifi, holiday, ...) or a word found in
//          one (blank: a different theme every puzzle)
//   level: easy, medium, hard, expert or mixed (easy to hard)
//
// Writes media/packs/out/<pack id>/ (gitignored):
//   print.pdf        US Letter, for printing at home: each puzzle on two
//                    facing pages (story, clues, questions, notes | the grid,
//                    a blank record table and notes), then the answer keys
//   pen.pdf          the same pack on 7.5 x 10 in pages (the shape of Kindle
//                    Scribe, Kobo Elipsa, reMarkable and iPad screens), wider
//                    margins for writing, one puzzle part per page
//   cover.png        2000 x 2000 shop picture; preview-1..3.png pages for the listing
//   LISTING.md       title, description, tags and price to paste into Payhip or Etsy
//   pack.json        what was made
// and records the stories in media/packs/story-ids.json (never used again).
//
// Stories: every puzzle is a brand-new story. Skipped: every earlier pack,
// the casebooks, the Kindle and wide ebook editions, the free sample pack and
// the website's daily and weekly chain for that theme (two years ahead).
// Needs: npm ci (fonts), Playwright's Chromium (free).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { gridTable, esc } from '../../scripts/worksheet.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { generateVerifiedPuzzle: generatePuzzle, THEMES } = await imp('engine/src/index.js');
const { houseDailyOptions } = await imp('engine/src/house-tuning.js');

// ---------------------------------------------------------------- options
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] != null && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : dflt; };
const COUNT = Math.max(5, Math.min(100, Number(arg('count', 20)) || 20));
const LEVEL = arg('level', 'mixed');
const PRICE = Number(arg('price', 4.99)) || 4.99;
const HTML_ONLY = process.argv.includes('--html-only');
const themeWord = String(arg('theme', '') || '').trim().toLowerCase();
const theme = themeWord ? THEMES.find((t) => t.id === themeWord) || THEMES.find((t) => `${t.id} ${t.name}`.toLowerCase().includes(themeWord)) : null;
if (themeWord && !theme) throw new Error(`No theme like "${themeWord}". Themes: ${THEMES.map((t) => t.id).join(', ')}`);
const LADDERS = { mixed: ['easy', 'easy', 'medium', 'medium', 'hard'], easy: ['easy'], medium: ['medium'], hard: ['hard'], expert: ['expert'] };
if (!LADDERS[LEVEL]) throw new Error('Level is easy, medium, hard, expert or mixed.');
// Mixed packs climb from easy to hard: the first 40% easy, the next 40% medium, the rest hard.
const tierAt = (i) => (LEVEL === 'mixed' ? (i < COUNT * 0.4 ? 'easy' : i < COUNT * 0.8 ? 'medium' : 'hard') : LADDERS[LEVEL][0]);
const today = new Date().toISOString().slice(0, 10);
const SEED = arg('seed', `pack-${theme?.id || 'mix'}-${LEVEL}-${today}`);
const PACK_ID = SEED.replace(/[^\w-]/g, '-').slice(0, 60);
const themeName = theme ? theme.name : 'Mixed Themes';
const LEVEL_NAME = { mixed: 'Easy to Hard', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' }[LEVEL];
export const PACK = {
  title: `${themeName} Logic Grid Puzzles: ${COUNT} Story Puzzles, ${LEVEL_NAME}`,
  short: `${themeName} Logic Grid Puzzles`,
  author: 'Bobby Taylor',
  site: 'thelogicgrid.com',
};

// ---------------------------------------------------------------- used stories
const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
const storyFile = join(here, 'story-ids.json');
const record = readJson(storyFile, { packs: {} });
const used = new Set();
const addAll = (v) => {
  if (Array.isArray(v)) v.forEach((x) => (typeof x === 'string' ? used.add(x) : addAll(x)));
  else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => (k === 'storyIds' || typeof x === 'object' ? addAll(x) : null));
};
for (const [id, p] of Object.entries(record.packs)) if (id !== PACK_ID) addAll(p.storyIds);
for (const f of ['media/casebook/story-ids.json', 'media/kindle/story-ids.json', 'media/ebooks/story-ids.json', 'media/sample-pack/story-ids.json', 'media/christmas-book/story-ids.json']) addAll(readJson(join(root, f), {}));
{
  // The website's daily and weekly puzzles (scripts/seo.mjs) for the themes in this pack, two years ahead.
  const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const DAILY_TIERS = ['hard', 'easy', 'medium', 'basic', 'easy', 'medium', 'hard'];
  const n = THEMES.length;
  const wanted = new Set(theme ? [THEMES.indexOf(theme)] : THEMES.map((_, i) => i));
  const end = `${Number(today.slice(0, 4)) + 2}-12-31`;
  for (let d = '2026-10-25', i = 0; d <= end; d = addDays(d, 1), i++) {
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (d >= '2026-11-02' && wd === 1 && wanted.has((i + 3) % n)) used.add(generatePuzzle({ difficulty: 'expert', theme: THEMES[(i + 3) % n].id, seed: `weekly-${d}` }).story.id);
    if (wanted.has(i % n)) {
      const difficulty = DAILY_TIERS[wd];
      used.add(generatePuzzle({ difficulty, theme: THEMES[i % n].id, ...houseDailyOptions(d, difficulty), seed: `daily-${d}` }).story.id);
    }
  }
  console.log(`Skipping ${used.size} stories already used.`);
}

// ---------------------------------------------------------------- puzzles
const puzzles = [];
const titles = new Set();
for (let i = 0; i < COUNT; i++) {
  const th = theme || THEMES[(i * 7) % THEMES.length];
  const difficulty = tierAt(i);
  let p = null;
  for (let tries = 0; tries < 80 && !p; tries++) {
    const q = generatePuzzle({ theme: th.id, difficulty, seed: `${SEED}-${i}${tries ? `-${tries}` : ''}`, usedStories: [...used] });
    if (!used.has(q.story.id) && !titles.has(q.title)) p = q;
  }
  if (!p) throw new Error(`Could not find a new story for puzzle ${i + 1}.`);
  used.add(p.story.id);
  titles.add(p.title);
  puzzles.push({ n: i + 1, theme: th.name, tier: difficulty, p });
  process.stdout.write(`\rPuzzle ${i + 1}: ${p.title.padEnd(44)}`);
}
console.log(`\n${puzzles.length} puzzles made.`);

// ---------------------------------------------------------------- pages
const fontFile = (pkg, f) => join(root, 'node_modules', '@fontsource', pkg, 'files', f);
const face = (family, pkg, w, f) => (existsSync(fontFile(pkg, f)) ? `@font-face{font-family:"${family}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(fontFile(pkg, f)).toString('base64')}) format('woff2')}` : '');
const FONTS = [
  face('Atkinson Hyperlegible', 'atkinson-hyperlegible', 400, 'atkinson-hyperlegible-latin-400-normal.woff2'),
  face('Atkinson Hyperlegible', 'atkinson-hyperlegible', 700, 'atkinson-hyperlegible-latin-700-normal.woff2'),
  face('Cinzel', 'cinzel', 700, 'cinzel-latin-700-normal.woff2'),
].join('');
const LEVEL_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

// size: 'letter' (8.5 x 11, print) or 'pen' (7.5 x 10, screens, wider writing room).
const css = (size) => {
  const [w, h] = size === 'pen' ? [7.5, 10] : [8.5, 11];
  return `${FONTS}
@page{size:${w}in ${h}in;margin:0}
*{box-sizing:border-box}
html{font-family:"Atkinson Hyperlegible",Arial,sans-serif;font-size:${size === 'pen' ? '11pt' : '10.5pt'};line-height:1.42;color:#111}
body{margin:0}
.page{width:${w}in;height:${h}in;padding:.6in .6in .7in;position:relative;overflow:hidden;break-after:page;display:flex;flex-direction:column}
.page:last-child{break-after:auto}
.folio{position:absolute;bottom:.35in;left:0;right:0;text-align:center;font-size:8.5pt;color:#444}
h1,h2,.cz{font-family:Cinzel,Georgia,serif}
h1{font-size:18pt;line-height:1.15;margin:.1em 0 .35em}
h2{font-size:10.5pt;letter-spacing:.06em;margin:.8em 0 .3em;padding-bottom:2px;border-bottom:1.2px solid #111}
p{margin:0 0 .5em}
.head{display:flex;justify-content:space-between;font-size:8.5pt;letter-spacing:.06em;text-transform:uppercase;border-bottom:1px solid #111;padding-bottom:3px}
ol{margin:0;padding-left:1.4em}ol li{margin:0 0 .25em}
.qs li{margin-bottom:.7em}.qs .ans{display:block;border-bottom:1px solid #888;height:1.2em;width:70%}
.notes{flex:1;min-height:.6in;margin-top:.15in;border:1px dashed #888;border-radius:6px;padding:4px 8px;font-size:8pt;color:#555;letter-spacing:.08em}
.table-wrap{overflow:visible}
table.lgrid{border-collapse:collapse;margin:.1in auto;font-size:${size === 'pen' ? '8pt' : '8.5pt'}}
.lgrid td,.lgrid th{border:1px solid #333;padding:0}
.lgrid td{width:${size === 'pen' ? '.24in' : '.3in'};height:${size === 'pen' ? '.24in' : '.3in'}}
.lgrid th.item{padding:2px 4px;font-weight:400;white-space:nowrap}
.lgrid thead th.item{height:1.1in;vertical-align:bottom}
.lgrid thead th.item span{writing-mode:vertical-rl;transform:rotate(180deg)}
.lgrid th.cat{background:#eee;font-weight:700;padding:2px 4px}
.lgrid th.side span{writing-mode:vertical-rl;transform:rotate(180deg)}
.lgrid td.l{border-left:2px solid #111}.lgrid tr.t td,.lgrid tr.t th{border-top:2px solid #111}
.corner{border:none!important}
table.rec{border-collapse:collapse;width:100%;margin-top:.1in}
.rec th,.rec td{border:1px solid #333;padding:4px 6px;height:.3in;text-align:left;font-size:9pt}
.rec thead th{background:#eee}
.help{font-size:8.5pt;color:#333}
.key{break-inside:avoid;margin:0 0 .18in}
.key table{border-collapse:collapse;font-size:8.5pt;margin:.05in 0}
.key th,.key td{border:1px solid #444;padding:2px 6px;text-align:left}
.key h3{margin:0;font-size:10pt}
.keys{columns:${size === 'pen' ? 1 : 2};column-gap:.35in;font-size:9pt}
.title{justify-content:center;text-align:center}
.title h1{font-size:28pt}
.title .sub{font-size:13pt;margin-bottom:.4in}
.howto li{margin-bottom:.4em}`;
};

const page = (cls, body, folio) => `<section class="page ${cls}">${body}${folio ? `<div class="folio">${esc(folio)}</div>` : ''}</section>`;
const intro = () => [
  page('title', `<p class="cz" style="letter-spacing:.2em;font-size:10pt">THE FANTASTICAL LOGIC GRID</p>
<h1>${esc(PACK.short)}</h1><p class="sub">${COUNT} brand-new story puzzles · ${esc(LEVEL_NAME)}</p>
<p>By ${esc(PACK.author)}</p><p class="help" style="margin-top:.6in">Play more free at ${esc(PACK.site)}</p>`),
  page('howto', `<h1>How to play</h1>
<ol class="howto"><li>Read the story and the clues. Every puzzle has exactly one answer, and you can reach it without guessing.</li>
<li>In the grid, mark <b>X</b> where two things cannot go together and <b>O</b> where they do.</li>
<li>Each block of the grid has exactly one O in every row and column. When you place an O, X the rest of that row and column in the block.</li>
<li>Combine facts across blocks: if A goes with B, and B goes with C, then A goes with C.</li>
<li>Write the matches in the record table, answer the questions, then check the answer key at the back.</li></ol>
<p class="help">Printing: choose "Actual size" and two-sided if you like. The pen-ready copy is made for writing on a tablet or e-ink notebook.</p>
<p class="help">© ${new Date().getFullYear()} ${esc(PACK.author)}. For personal use; please do not share or resell the file.</p>`),
];
const puzzlePages = (c, size) => {
  const { p } = c;
  const head = `<div class="head"><b>Puzzle ${c.n}</b><span>${esc(c.theme)}</span><span>${esc(LEVEL_LABEL[c.tier])}</span></div>`;
  const a = page('pa', `${head}<h1>${esc(p.title)}</h1>${p.story.paragraphs.map((t) => `<p>${esc(t)}</p>`).join('')}
<h2>Clues</h2><ol>${p.clues.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ol>
<h2>Questions</h2><ol class="qs">${p.questions.map((q) => `<li>${esc(q.text)}<span class="ans"></span></li>`).join('')}</ol>
${size === 'pen' ? '' : '<div class="notes">NOTES</div>'}`, `Puzzle ${c.n}`);
  const b = page('pb', `${head}<h2>Grid</h2>${gridTable(p)}<p class="help">X: these do not go together. O: they do.</p>
<h2>Record your matches</h2><table class="rec"><thead><tr>${p.categories.map((x) => `<th>${esc(x.name)}</th>`).join('')}</tr></thead>
<tbody>${p.categories[0].items.map((it) => `<tr><th>${esc(it.label)}</th>${p.categories.slice(1).map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>
<div class="notes">NOTES</div>`, `Puzzle ${c.n}`);
  return [a, b];
};
const keyBlock = (c) => `<div class="key"><h3>${c.n}. ${esc(c.p.title)}</h3>
<table><thead><tr>${c.p.answerKey.columns.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead>
<tbody>${c.p.answerKey.rows.map((r) => `<tr>${r.map((v, i) => (i ? `<td>${esc(v)}</td>` : `<th>${esc(v)}</th>`)).join('')}</tr>`).join('')}</tbody></table>
<p>${c.p.answerKey.questions.map((q, i) => `${i + 1}. ${esc(q.question)} <b>${esc(q.answer)}</b>`).join(' &nbsp; ')}</p></div>`;
const PER_KEY_PAGE = { letter: 6, pen: 2 };
const keyPages = (size) => {
  const out = [];
  for (let i = 0; i < puzzles.length; i += PER_KEY_PAGE[size]) out.push(page('keys-page', `${i ? '' : '<h1>Answer keys</h1>'}<div class="keys">${puzzles.slice(i, i + PER_KEY_PAGE[size]).map(keyBlock).join('')}</div>`, 'Answer keys'));
  return out;
};
const doc = (size) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(PACK.title)}</title><style>${css(size)}</style></head><body>
${[...intro(), ...puzzles.flatMap((c) => puzzlePages(c, size)), ...keyPages(size)].join('\n')}</body></html>`;

const coverHtml = () => `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
body{margin:0}.c{width:2000px;height:2000px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;
background:radial-gradient(circle at 30% 20%,#6d4bd1,#2a1b5c 70%);color:#fff;font-family:"Atkinson Hyperlegible",Arial,sans-serif;padding:160px}
.k{font-family:Cinzel,serif;letter-spacing:.3em;font-size:56px;opacity:.85}h1{font-family:Cinzel,serif;font-size:150px;line-height:1.05;margin:60px 0}
.s{font-size:80px}.b{margin-top:90px;font-size:56px;padding:20px 50px;border:4px solid #fff;border-radius:80px}
svg{margin-top:80px}</style></head><body><div class="c"><div class="k">THE FANTASTICAL LOGIC GRID</div><h1>${esc(PACK.short)}</h1>
<div class="s">${COUNT} story puzzles · ${esc(LEVEL_NAME)}</div><div class="b">Printable + pen-ready PDF · answer keys</div>
<svg width="300" height="300" viewBox="0 0 60 60" fill="none" stroke="#fff" stroke-width="2"><rect x="5" y="5" width="50" height="50"/><path d="M22 5v50M38 5v50M5 22h50M5 38h50"/><path d="M9 9l9 9M18 9l-9 9M42 26l9 9M51 26l-9 9" stroke-width="2.5"/><circle cx="30" cy="30" r="4.5"/></svg>
</div></body></html>`;

const listing = () => `# ${PACK.title}

**Price:** $${PRICE.toFixed(2)} · **Files:** print.pdf (US Letter), pen.pdf (7.5 x 10 in, for pen tablets)

## Title
${PACK.title}

## Description
${COUNT} brand-new story logic grid puzzles${theme ? ` set in the world of ${themeName.toLowerCase()}` : ''}, ${LEVEL === 'mixed' ? 'climbing from easy to hard' : `all at ${LEVEL_NAME.toLowerCase()} level`}.

Every puzzle tells a short story. Read the clues, mark the grid, and work out who did what. Each puzzle has exactly one answer, and you can reach it without guessing.

What you get:
- A print-ready PDF (US Letter): each puzzle on two pages, with the story, clues, questions, the grid, a blank record table and room for notes
- A pen-ready PDF sized for e-ink notebooks and tablets (Kindle Scribe, Kobo Elipsa, reMarkable, iPad with a pencil)
- How to play, and answer keys at the back

Instant download. For personal use. Made by the creator of The Fantastical Logic Grid.

## Tags (Etsy takes 13, up to 20 characters each)
logic puzzles, logic grid puzzle, brain teaser, printable puzzle, puzzle pdf, deduction puzzle, story puzzles, puzzle for adults, kindle scribe, remarkable template, puzzle gift, ${theme ? themeName.toLowerCase().slice(0, 20) : 'mixed puzzles'}, activity printable
`;

// ---------------------------------------------------------------- write
const out = join(here, 'out', PACK_ID);
mkdirSync(out, { recursive: true });
const files = {};
for (const size of ['letter', 'pen']) writeFileSync(join(out, `${size === 'pen' ? 'pen' : 'print'}.html`), doc(size));
writeFileSync(join(out, 'cover.html'), coverHtml());
writeFileSync(join(out, 'LISTING.md'), listing());
if (!HTML_ONLY) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage();
    for (const [size, name, w, h] of [['letter', 'print', '8.5in', '11in'], ['pen', 'pen', '7.5in', '10in']]) {
      await tab.setContent(doc(size), { waitUntil: 'load' });
      await tab.evaluate(() => document.fonts.ready);
      // A big grid that runs past the page is shrunk to fit (down to 60%), and the notes box gives way first.
      await tab.evaluate(() => {
        for (const pg of document.querySelectorAll('.page')) {
          const t = pg.querySelector('table.lgrid');
          if (!t) continue;
          for (let z = 1; pg.scrollHeight > pg.clientHeight + 2 && z > 0.6; z -= 0.05) t.style.zoom = String(z.toFixed(2));
        }
        // Long stories and clue lists: a slightly smaller type, never below 85%.
        for (const pg of document.querySelectorAll('.page')) {
          for (let f = 100; pg.scrollHeight > pg.clientHeight + 2 && f > 85; f -= 3) pg.style.fontSize = `${f - 3}%`;
        }
      });
      // A page whose words still run past its bottom edge is a problem to fix, not to print.
      const over = await tab.evaluate(() => [...document.querySelectorAll('.page')].map((p, i) => (p.scrollHeight > p.clientHeight + 2 ? i + 1 : 0)).filter(Boolean));
      if (over.length) console.warn(`${name}: pages ${over.join(', ')} overflow.`);
      await tab.pdf({ path: join(out, `${name}.pdf`), width: w, height: h, printBackground: true, preferCSSPageSize: true });
      files[name] = { pages: await tab.evaluate(() => document.querySelectorAll('.page').length), overflow: over };
      if (name === 'print') {
        await tab.setViewportSize({ width: 816, height: 1056 });
        for (const [i, n] of [[0, 1], [2, 2], [3, 3]]) {
          await tab.evaluate((k) => { document.querySelectorAll('.page').forEach((p, j) => { p.style.display = j === k ? '' : 'none'; }); }, i);
          await tab.screenshot({ path: join(out, `preview-${n}.png`) });
        }
      }
    }
    await tab.setViewportSize({ width: 2000, height: 2000 });
    await tab.setContent(coverHtml(), { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: join(out, 'cover.png') });
  } finally { await browser.close(); }
}
writeFileSync(join(out, 'pack.json'), JSON.stringify({ id: PACK_ID, title: PACK.title, theme: theme?.id || 'mixed', level: LEVEL, count: COUNT, price: PRICE, files, storyIds: puzzles.map((c) => c.p.story.id), made: today }, null, 2));
record.packs[PACK_ID] = { title: PACK.title, made: today, storyIds: puzzles.map((c) => c.p.story.id) };
writeFileSync(storyFile, `${JSON.stringify(record, null, 2)}\n`);
console.log(`Wrote ${out}`);
