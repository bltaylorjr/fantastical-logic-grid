// The Fantastical Logic Grid: Realms of Magic. A 350-puzzle fantasy logic grid
// book for Amazon KDP (paperback), made from the game's own puzzle engine.
//
//   node media/fantasy-book/make-fantasy-book.mjs
//
// Writes media/fantasy-book/out/ (gitignored; the repo is public, so the PDFs
// are delivered privately and never committed):
//   interior.pdf      8.5 x 11 in, no bleed, black ink only, KDP margins
//   cover.pdf         full wrap (back, spine, front) with 0.125 in bleed, one
//                     300 dpi picture drawn in cover-art.mjs, sized from the
//                     interior's page count on white paper
//   cover-front.png   the front panel, for ads and the website
//   cover-guides.png  the whole wrap with the safe areas and the barcode box
//   interior.html, cover.html, book.json (every puzzle with its checks, page
//                     count, spine, printing cost, royalty)
// and records the stories used in media/fantasy-book/story-ids.json.
//
// The interior is black ink with no pictures (Bobby, standing rule): story,
// clues and grid. Apprentice, Enchanter and Sorcerer puzzles take one page each;
// Archmage puzzles (5 x 5) take a two-page spread, clues on the left and the
// grid on the facing right page.
//
// Every puzzle is checked before it is printed, by tools that share no code
// with the engine's own builder:
//   1. the engine's guard (engine/src/guard.js): independent exhaustive count,
//      human-style solve from a blank grid, answer check, text check;
//   2. here, again: an exhaustive search with no budget limit must find exactly
//      one answer and it must be the printed key (independent.js);
//   3. the book check (verify.js) on the printed page and the printed key;
//   4. the PDF's text is read back and every title and clue must be on its page.
//
// Needs: npm ci, npm i --no-save @fontsource/cinzel-decorative
// @fontsource/cormorant-garamond @fontsource/source-sans-3, Playwright's Chromium, pip install pypdf pillow, poppler-utils.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { printerFromEnv, padPdf, spineFor } from '../editions/printers.mjs';
import { gridTable, esc } from '../../scripts/worksheet.mjs';
import { trademarkLine } from '../../web/js/legal.js';
import { coverHtml } from './cover.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { generateVerifiedPuzzle: generatePuzzle, THEMES, getTopics } = await imp('engine/src/index.js');
const { houseDailyOptions } = await imp('engine/src/house-tuning.js');
const { countLogicGrid, logicGridAnswer } = await imp('engine/src/independent.js');
const { verifyPuzzle } = await imp('engine/src/verify.js');
const { printingCost, royalty, minimumPrice } = await imp('admin/kdp-calc.js');

export const BOOK = {
  brand: 'The Fantastical Logic Grid',
  title: 'The Fantastical Logic Grid: Realms of Magic',
  short: 'Realms of Magic',
  subtitle: '350 Fantasy Story Logic Grid Puzzles from Apprentice to Archmage, with Full Answer Key',
  author: 'Bobby Taylor',
  site: 'thelogicgrid.com',
  year: 2026,
  seed: 'realms-of-magic-1-2026-12',
  trim: [8.5, 11],
  price: 19.99,
};
// [tier, level name, how many, diamonds, what to expect]
const LEVELS = [
  ['easy', 'Apprentice', 90, 1, '3 categories of 4. Direct clues and simple either/or.'],
  ['medium', 'Enchanter', 100, 2, '4 categories of 4. Adds “more or less” clues along an ordered list.'],
  ['hard', 'Sorcerer', 100, 3, '4 categories of 5. Exact gaps, “one of each” and longer chains.'],
  ['expert', 'Archmage', 60, 4, '5 categories of 5. Every clue type, including if/then. A two-page spread each.'],
];
const SPREAD = new Set(['expert']);

// ---------------------------------------------------------------- used stories
const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
const storyFile = join(here, 'story-ids.json');
const record = readJson(storyFile, { volumes: {} });
const used = new Set();
for (const [v, r] of Object.entries(record.volumes)) if (v !== '1') r.storyIds.forEach((id) => used.add(id));
for (const f of [join(root, 'media', 'sample-pack', 'story-ids.json'), '/mnt/project-files/sample-pack/story-ids.json']) {
  for (const p of readJson(f, {}).packs || []) (p.storyIds || []).forEach((id) => used.add(id));
}
// The website's daily and weekly fantasy puzzles (scripts/seo.mjs), two years
// ahead, so no story in the book is one the website gives away.
{
  const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const DAILY_TIERS = ['hard', 'easy', 'medium', 'basic', 'easy', 'medium', 'hard'];
  const fantasy = THEMES.findIndex((t) => t.id === 'fantasy');
  const n = THEMES.length;
  for (let d = '2026-10-25', i = 0; d <= `${BOOK.year + 2}-12-31`; d = addDays(d, 1), i++) {
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (d >= '2026-11-02' && wd === 1 && (i + 3) % n === fantasy) used.add(generatePuzzle({ difficulty: 'expert', theme: 'fantasy', seed: `weekly-${d}` }).story.id);
    if (i % n === fantasy) { const difficulty = DAILY_TIERS[wd]; used.add(generatePuzzle({ difficulty, theme: 'fantasy', ...houseDailyOptions(d, difficulty), seed: `daily-${d}` }).story.id); }
  }
  console.log(`Skipping ${used.size} stories already used elsewhere.`);
}

// ---------------------------------------------------------------- puzzles
const topics = getTopics('fantasy').filter((t) => t.id !== 'any');
const puzzles = [];
const titles = new Set();
const parts = new Set();
const asides = new Set();
const TITLE_WORDS = ['Moonlit', 'Silver', 'Whispering', 'Hidden', 'Starlit', 'Ancient', 'Golden', 'Midnight', 'Emerald', 'Twilight', 'Crystal', 'Wandering', 'Forgotten', 'Shimmering', 'Sapphire', 'Frosted', 'Velvet', 'Secret', 'Gilded', 'Misty', 'Dragonfire', 'Amber', 'Runed', 'Wild', 'Wistful', 'Lantern-Lit', 'Lost', 'Elder', 'Opal', 'Thornwood', 'Rose-Gold', 'Stormy', 'Dappled', 'Sunken', 'Glimmering', 'Mossy', 'Copper', 'Silken', 'Hollow', 'Bright'];
const J = JSON.stringify;
const rejected = [];
const skips = { story: 0, title: 0 };
// FB_REUSE=1 reuses the last run's checked puzzles (out/puzzles.json), to redo only the layout.
const cacheFile = join(here, 'out', 'puzzles.json');
const reuse = process.env.FB_REUSE === '1' && existsSync(cacheFile);
if (reuse) { const c = JSON.parse(readFileSync(cacheFile, 'utf8')); puzzles.push(...c.puzzles); rejected.push(...c.rejected); }
else {
let k = 0;
for (const [tier, level, count, diamonds] of LEVELS) {
  for (let j = 0; j < count; j++, k++) {
    const topic = topics[(k * 5) % topics.length]; // a different realm every puzzle
    // Prefer a story whose opening and incident lines are new to the book.
    const score = (q) => (['o', 'i'].every((x) => !parts.has(`${topic.id}|${x}${q.story.parts?.[x]}`)) ? 2 : 0) + (parts.has(`${topic.id}|m${q.story.parts?.m}`) ? 0 : 1) + (q.stats.meetsTier ? 4 : 0);
    let p = null, best = -1;
    for (let tries = 0; tries < 25 && best < 6; tries++) {
      let q;
      // The guard throws when it cannot repair a seed's puzzle: that seed is skipped.
      // Without the used list the story parts are drawn freely; a used story is still skipped below.
      const args = { theme: 'fantasy', topic: topic.id, difficulty: tier, seed: `${BOOK.seed}-${k}${tries ? `-${tries}` : ''}` };
      try { q = generatePuzzle({ ...args, usedStories: [...used] }); } catch (e) {
        rejected.push(`${k + 1}/${tries}: ${String(e.message).slice(0, 120)}`);
        try { q = generatePuzzle(args); } catch { continue; }
      }
      if (used.has(q.story.id)) { skips.story++; continue; }
      const sc = score(q);
      if (sc > best) { p = q; best = sc; }
    }
    if (!p) throw new Error(`Could not find a new story for puzzle ${k + 1}. ${J(skips)} ${rejected.slice(-3).join(" | ")}`);
    if (!p.stats.meetsTier) throw new Error(`Puzzle ${k + 1} (${p.title}) does not meet the ${level} level.`);
    // Each realm has only a handful of title words, so 350 titles repeat: a
    // repeated title takes another fantasy word ("The Moonlit Spellbook").
    const tw = p.title.split(' ');
    if (titles.has(p.title) || (tw.length > 2 && tw[1].slice(0, 4).toLowerCase() === tw[2].slice(0, 4).toLowerCase())) {
      const m = /^The (.+?) (\S+(?: \S+)?)$/.exec(p.title);
      const noun = p.title.replace(/^The /, '').split(' ').slice(-(p.title.split(' ').length > 3 ? 2 : 1)).join(' ');
      const alt = [...TITLE_WORDS.slice((k * 7) % TITLE_WORDS.length), ...TITLE_WORDS.slice(0, (k * 7) % TITLE_WORDS.length)].filter((w) => w.slice(0, 4).toLowerCase() !== noun.slice(0, 4).toLowerCase()).map((w) => `The ${w} ${noun}`).find((t) => !titles.has(t));
      if (!m || !alt) throw new Error(`No new title for puzzle ${k + 1} (${p.title}).`);
      p.title = alt; p.story.title = alt;
    }
    for (const x of ['o', 'i', 'm']) parts.add(`${topic.id}|${x}${p.story.parts?.[x]}`);
    used.add(p.story.id);
    titles.add(p.title);
    // A scene-setting aside already printed earlier is left out.
    const paras = p.story.paragraphs.slice();
    const lines = paras[0].split(/(?<=[.!?]) (?=[A-Z])/);
    paras[0] = lines.filter((x, i) => i < 2 || !asides.has(x)).join(' ');
    lines.forEach((x) => asides.add(x));
    // Check 2: an exhaustive search with no budget cap finds exactly one answer, the key's.
    const c = countLogicGrid(p, { limit: 2, budget: Infinity });
    if (!c.complete || c.count !== 1 || J(c.first) !== J(logicGridAnswer(p))) throw new Error(`Puzzle ${k + 1} (${p.title}) failed the independent count: ${J({ count: c.count, complete: c.complete })}`);
    if (!p.verified?.ok) throw new Error(`Puzzle ${k + 1} did not pass the engine guard.`);
    puzzles.push({ n: k + 1, tier, level, diamonds, topic: topic.name, topicId: topic.id, p, paras, spread: SPREAD.has(tier) });
    process.stdout.write(`\rPuzzle ${k + 1}: ${p.title.padEnd(44)}`);
  }
}
mkdirSync(join(here, 'out'), { recursive: true });
writeFileSync(cacheFile, JSON.stringify({ puzzles, rejected }));
}
console.log(`\n${puzzles.length} puzzles built and checked (${rejected.length} candidate seeds turned down by the guard).`);
// A few engine questions read oddly for counted categories ("What is Eldra's
// lanterns hung?"); they are asked the plain way here, in the puzzle and its key.
const ASK = [
  [/^What is (.+)'s lanterns hung\?$/, 'How many lanterns did $1 hang?'],
  [/^What is (.+)'s candles lit\?$/, 'How many candles did $1 light?'],
  [/^What is (.+)'s tournament wins\?$/, 'How many tournaments has $1 won?'],
  [/^What is (.+)'s (?:dig depth|depth in feet)\?$/, 'How deep does $1 dig?'],
  [/^What is (.+)'s flying height\?$/, 'How high does $1 fly?'],
];
for (const c of puzzles) {
  c.p.questions.forEach((q, i) => {
    for (const [re, to] of ASK) if (re.test(q.text)) {
      const t = q.text.replace(re, to);
      if (c.p.answerKey.questions[i]?.question === q.text) c.p.answerKey.questions[i].question = t;
      q.text = t;
    }
  });
}
const before = record.volumes['1']?.storyIds;
if (before && before.join() !== puzzles.map((c) => c.p.story.id).join()) throw new Error('The book came out with different stories than the copy already made. Stop: check what changed in the engine or the skip lists.');

// ---------------------------------------------------------------- fonts
const fontFile = (pkg, f) => join(root, 'node_modules', '@fontsource', pkg, 'files', f);
const face = (family, pkg, w, f, style = 'normal') => {
  if (!existsSync(fontFile(pkg, f))) throw new Error(`Font missing: ${pkg}/${f}. Run npm ci and the npm i in the header.`);
  return `@font-face{font-family:"${family}";font-weight:${w};font-style:${style};src:url(data:font/woff2;base64,${readFileSync(fontFile(pkg, f)).toString('base64')}) format('woff2')}`;
};
const FONTS = [
  // Source Sans 3: a plain zero, not slashed (Bobby, 2026-12-05).
  face('Source Sans 3', 'source-sans-3', 400, 'source-sans-3-latin-400-normal.woff2'),
  face('Source Sans 3', 'source-sans-3', 700, 'source-sans-3-latin-700-normal.woff2'),
  face('Source Sans 3', 'source-sans-3', 400, 'source-sans-3-latin-400-italic.woff2', 'italic'),
  face('Cinzel', 'cinzel', 400, 'cinzel-latin-400-normal.woff2'),
  face('Cinzel', 'cinzel', 700, 'cinzel-latin-700-normal.woff2'),
  face('Cinzel Decorative', 'cinzel-decorative', 700, 'cinzel-decorative-latin-700-normal.woff2'),
  face('Cinzel Decorative', 'cinzel-decorative', 900, 'cinzel-decorative-latin-900-normal.woff2'),
].join('');
const COVER_FONTS = [
  face('Cinzel', 'cinzel', 400, 'cinzel-latin-400-normal.woff2'),
  face('Cinzel', 'cinzel', 700, 'cinzel-latin-700-normal.woff2'),
  face('Cinzel Decorative', 'cinzel-decorative', 700, 'cinzel-decorative-latin-700-normal.woff2'),
  face('Cinzel Decorative', 'cinzel-decorative', 900, 'cinzel-decorative-latin-900-normal.woff2'),
  face('Cormorant Garamond', 'cormorant-garamond', 600, 'cormorant-garamond-latin-600-normal.woff2'),
  face('Cormorant Garamond', 'cormorant-garamond', 700, 'cormorant-garamond-latin-700-normal.woff2'),
  face('Cormorant Garamond', 'cormorant-garamond', 600, 'cormorant-garamond-latin-600-italic.woff2', 'italic'),
  face('Cormorant Garamond', 'cormorant-garamond', 700, 'cormorant-garamond-latin-700-italic.woff2', 'italic'),
].join('');

const no = (n) => String(n).padStart(3, '0');
// Level marks drawn as SVG diamonds (no font glyphs, so no fallback fonts in the PDF).
const dia = (on) => `<svg viewBox="0 0 10 10" width="8" height="8" style="vertical-align:0;margin-right:2px"><path d="M5 .6L9.4 5L5 9.4L.6 5Z" fill="${on ? '#111' : 'none'}" stroke="#111" stroke-width="1.1"/></svg>`;
const diamonds = (d) => `<span class="dia">${Array.from({ length: 4 }, (_, i) => dia(i < d)).join('')}</span>`;
const rule = '<div class="orn"><svg viewBox="0 0 200 12" width="2.2in" height=".13in"><path d="M0 6H86M114 6H200" stroke="#111" stroke-width="1"/><path d="M100 1L105 6L100 11L95 6Z" fill="#111"/><circle cx="90" cy="6" r="1.6" fill="#111"/><circle cx="110" cy="6" r="1.6" fill="#111"/></svg></div>';

// ---------------------------------------------------------------- interior
const CSS = `${FONTS}
@page{size:8.5in 11in;margin:0}
*{box-sizing:border-box}
html{font-family:"Source Sans 3",Arial,sans-serif;font-size:11pt;line-height:1.38;color:#111}
body{margin:0}
.page{width:8.5in;height:11in;padding:.6in .5in .8in .75in;position:relative;overflow:hidden;break-after:page;display:flex;flex-direction:column}
.page.even{padding-left:.5in;padding-right:.75in}
.page:last-child{break-after:auto}
.folio{position:absolute;bottom:.4in;font-size:9pt;color:#222;letter-spacing:.04em}
.odd .folio{right:.5in}.even .folio{left:.5in}
.folio .run{font-family:Cinzel,serif;font-size:7.5pt;letter-spacing:.12em;margin:0 .7em}
h1,h2,h3,.cz{font-family:Cinzel,Georgia,serif}
h1{font-size:18pt;line-height:1.15;margin:.08in 0 .08in;font-weight:700}
h2{font-size:10.5pt;letter-spacing:.1em;margin:.12in 0 .05in;padding-bottom:2px;border-bottom:1px solid #111;font-weight:700}
h3{font-size:10.5pt;margin:.6em 0 .2em}
p{margin:0 0 .45em}
.head{display:flex;justify-content:space-between;align-items:baseline;border-top:3px double #111;border-bottom:1px solid #111;padding:4px 0 3px;font-size:8.5pt;letter-spacing:.06em;text-transform:uppercase}
.head b{font-family:Cinzel,serif;font-size:10.5pt;letter-spacing:.14em}
.dia{white-space:nowrap}
.story p:first-child::first-letter{font-family:"Cinzel Decorative",serif;font-weight:700;font-size:2.5em;float:left;line-height:.92;margin:.05em .08em 0 0}
.goal{font-weight:700}
ol{margin:0;padding-left:1.7em}
.clues li{margin:0 0 .22em;padding-left:.15em}
.qs{columns:1}
.one .qs{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.02in .25in}
.one .qs li{margin:0}
.one .qs .ans{width:1.1in}
.qs li{margin:0 0 .4em}
.qs .ans{display:inline-block;border-bottom:1px solid #555;width:1.9in;margin-left:.4em;height:1em;vertical-align:baseline}
.lgrid{border-collapse:collapse;font-size:8.5pt;margin:.1in auto 0}
.lgrid th,.lgrid td{padding:0;text-align:center;vertical-align:middle}
.lgrid td{width:.27in;height:.27in;border:.9px solid #444}
.lgrid .corner{border:0}
.lgrid .cat{padding:3px 4px;font-family:Cinzel,serif;font-weight:700;font-size:8pt;letter-spacing:.06em;background:#e4e4e4;border:.9px solid #444}
.lgrid thead .item{height:auto;min-height:.5in;vertical-align:bottom;padding:4px 1px;border:.9px solid #444}
.lgrid thead .item span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid .side span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid tbody .item{text-align:right;padding:0 6px;white-space:nowrap;border:.9px solid #444}
.lgrid td.l{border-left:2.2px solid #111}
.lgrid tr.t>*{border-top:2.2px solid #111}
.gridbox{flex:none;display:flex;justify-content:center}
.one .gridbox{margin-top:auto;padding-top:.06in}
.notes{flex:1;margin-top:.15in;border:1px solid #777;border-radius:4px;padding:.08in .15in;min-height:.6in;
  background:repeating-linear-gradient(to bottom,transparent 0,transparent .3in,#9a9a9a .3in,#9a9a9a calc(.3in + .7px));background-origin:content-box;background-clip:content-box}
.notes .lab{font-family:Cinzel,serif;font-size:8.5pt;letter-spacing:.12em;background:#fff;display:inline-block;padding-right:6px}
.rec{border-collapse:collapse;width:100%;font-size:9pt;flex:none;table-layout:fixed}
.rec th,.rec td{border:.9px solid #444;height:.25in;overflow:hidden;white-space:nowrap;padding:0 6px;text-align:left}
.rec thead th{background:#e4e4e4;font-family:Cinzel,serif;font-size:8pt;letter-spacing:.06em;height:.24in}
.rec tbody th{font-weight:700;width:1.35in}
.help{font-size:8.5pt;color:#333;text-align:center;margin:.1in 0 0}
.done{display:flex;justify-content:space-between;margin-top:.1in;font-size:9pt}
/* front and back matter */
.title{justify-content:center;align-items:center;text-align:center}
.title .brand{font-family:Cinzel,serif;letter-spacing:.3em;font-size:11pt}
.title h1{font-family:"Cinzel Decorative",serif;font-weight:900;font-size:44pt;letter-spacing:.03em;margin:.1in 0 0;line-height:1}
.title .of{font-family:Cinzel,serif;font-size:20pt;letter-spacing:.2em;margin:.04in 0 .1in}
.title .sub{font-size:12.5pt;max-width:5in;margin:.1in auto}
.title .by{font-family:Cinzel,serif;font-size:13pt;letter-spacing:.2em;margin-top:.6in}
.orn{display:flex;justify-content:center;margin:.16in 0}
.small{font-size:8.5pt;color:#222}
.copy{justify-content:flex-end}
table.list{border-collapse:collapse;width:100%;font-size:.86em}
table.list th,table.list td{border-bottom:.6px solid #999;padding:1.6px 4px;text-align:left}
table.list th{font-family:Cinzel,serif;font-size:8pt;letter-spacing:.08em;border-bottom:1.2px solid #111}
table.list td.r,table.list th.r{text-align:right}
.toc{display:grid;grid-template-columns:1fr 1fr;gap:0 .3in;font-size:8.2pt}
.toc div{display:flex;gap:.08in;border-bottom:.5px solid #bbb;padding:1.1px 0;white-space:nowrap;overflow:hidden}
.toc .t{flex:1;overflow:hidden;text-overflow:ellipsis}
.toc .lv{font-family:Cinzel,serif;font-weight:700;font-size:8.5pt;border-bottom:1.2px solid #111;padding-top:.08in}
.box{border:1.2px solid #111;border-radius:4px;padding:.1in .15in;margin:.12in 0}
.ex{border-collapse:collapse;font-size:8.5pt;margin:.05in 0 .12in;align-self:center}
.ex td,.ex th{border:.9px solid #444;width:.3in;height:.3in;text-align:center;padding:0}
.ex th{background:#e4e4e4;font-weight:400;padding:0 5px;width:auto;height:auto}
.ex .o{font-weight:700}
dl.types{margin:0}
dl.types dt{font-weight:700;margin-top:.5em}
dl.types dd{margin:0 0 0 1em}
.divider{justify-content:center;align-items:center;text-align:center}
.divider .lvno{font-family:Cinzel,serif;letter-spacing:.3em;font-size:11pt}
.divider h1{font-family:"Cinzel Decorative",serif;font-size:38pt;letter-spacing:.04em;margin:.12in 0}
.divider .dia svg{width:16px;height:16px;margin:0 3px}
.divider p{max-width:4.6in;margin:.1in auto}
.log{display:grid;grid-template-columns:repeat(14,1fr);gap:3px;margin-top:.1in}
.log span{border:.8px solid #444;height:.29in;font-size:7.5pt;padding:1px 3px;color:#222}
/* answer keys */
.keys{display:grid;grid-template-columns:1fr 1fr;gap:0 .25in;align-content:start}
.key{break-inside:avoid;margin:0 0 .12in;padding-bottom:.07in;border-bottom:.8px solid #bbb}
.key h3{margin:0 0 .04in;font-size:9pt}
.key h3 .kn{letter-spacing:.06em;margin-right:.4em}
.key table{border-collapse:collapse;font-size:7.4pt;width:100%;table-layout:fixed}
.key th,.key td{border:.6px solid #888;padding:1px 3px;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:clip}
.key thead th{background:#e4e4e4;font-family:Cinzel,serif;font-size:6.6pt;letter-spacing:.03em}
.key .qa{font-size:7.6pt;margin:.04in 0 0;line-height:1.3}
`;

const page = (cls, inner, run = '', id = '') => `<section class="page ${cls}"${id ? ` id="${id}"` : ''} data-run="${esc(run)}">${inner}<div class="folio"></div></section>`;
const levelRows = LEVELS.map(([tier, name, count, d, about]) => `<tr><td><b>${esc(name)}</b></td><td>${diamonds(d)}</td><td>${esc(about)}</td><td class="r">${count}</td></tr>`).join('');

function front() {
  const out = [];
  out.push(page('title nofolio', `<div class="brand">THE FANTASTICAL LOGIC GRID</div>${rule}
<h1>REALMS</h1><div class="of">of Magic</div>${rule}
<div class="sub">${puzzles.length} fantasy story logic grid puzzles, from Apprentice to Archmage, with a full answer key</div>
<div class="by">${esc(BOOK.author.toUpperCase())}</div>`));
  out.push(page('copy nofolio', `<p class="cz" style="font-size:12pt">${esc(BOOK.title)}</p>
<p>Copyright © ${BOOK.year} ${esc(BOOK.author)}. All rights reserved.</p>
<p class="small">No part of this book may be copied, reproduced, shared or stored in any form, or used to train artificial intelligence, without written permission from the author, except for short quotations in reviews. The buyer may copy puzzle pages for their own personal or single-classroom use.</p>
<p class="small">The stories, creatures and places in this book are made up. Any likeness to real people or events is a coincidence.</p>
<p class="small">The puzzles were built with The Fantastical Logic Grid puzzle engine. Every story in this book is new to this book. Every puzzle was checked by computer, more than once and by separate programs: it has exactly one solution, and that solution can be reached by logic alone, without guessing.</p>
<p class="small">${esc(trademarkLine())}<br>A new free puzzle every day at ${BOOK.site}</p>
<p class="small">First edition, ${BOOK.year}. Independently published.</p>`));
  out.push(page('', `<div class="head"><b>Welcome</b><span>Read before your first quest</span></div>
<h1>Welcome, traveler</h1>
<p>A dragon’s hoard has been rearranged in the night. Five young wizards each brewed a different potion for the spring trials. The mermaids of the lagoon are guarding a secret, and deep in the mines every dwarf struck something different. In every realm of this book something needs working out, and every puzzle has exactly one answer.</p>
<p>You will not need luck or magic. You will need a pencil and clear thinking. Each puzzle is a short story, a list of clues and a logic grid. Use the clues to work out who goes with what, answer the questions, and check your work in the Answer Key at the back.</p>
<h2>How the book works</h2>
<ol>
<li><b>The story</b> sets the scene and names the cast.</li>
<li><b>The clues</b> are the facts. Every one of them is true, and together they lead to a single answer.</li>
<li><b>The grid</b> is where you mark what you learn. Archmage puzzles have a two-page spread: clues on the left, the grid on the facing page with a table to write your matches.</li>
<li><b>The questions</b> ask what the story wants to know. The first one is always the big one.</li>
</ol>
<h2>The four levels</h2>
<p>The puzzles get harder as you go. Start with the Apprentice puzzles and work your way up to the Archmage challenges at the end.</p>
<table class="list"><thead><tr><th>Level</th><th>Difficulty</th><th>What to expect</th><th class="r">Puzzles</th></tr></thead><tbody>${levelRows}</tbody></table>
<div class="box"><b>Stuck?</b> Every puzzle can be solved without guessing. Go back over each clue, especially the ones you have not used yet, and look for a row or column with only one empty square left. And for more practice, a free new puzzle is waiting every day at <b>${BOOK.site}</b>.</div>`, 'Welcome'));
  out.push(page('', `<div class="head"><b>Training</b><span>How to solve a logic grid</span></div>
<h1>How to solve a logic grid</h1>
<p>Each puzzle has a few groups of things, called <b>categories</b>, such as wizards, potions and towers. Every item in a category goes with exactly one item in each of the other categories. No two wizards share a potion, no two share a tower, and so on.</p>
<h2>The grid</h2>
<table class="ex"><tr><th></th><th>Moss</th><th>Ruby</th><th>Opal</th></tr>
<tr><th>Ada</th><td>X</td><td class="o">O</td><td>X</td></tr><tr><th>Bram</th><td></td><td>X</td><td></td></tr><tr><th>Cass</th><td></td><td>X</td><td></td></tr></table>
<p>The grid puts every category against every other one. Each small square asks a question: does this row go with this column?</p>
<ul>
<li>Mark <b>X</b> when a clue tells you two things do <b>not</b> go together.</li>
<li>Mark <b>O</b> when you know they <b>do</b>.</li>
<li>Each row and column of a block has exactly one O. As soon as you place an O, put X in every other square of its row and column inside that block.</li>
<li>When a row or column has only one square left without an X, that square must be the O.</li>
</ul>
<p>In the example, a clue said Ada found the Ruby. That one O gives four X marks at once.</p>
<h2>Moving facts across the grid</h2>
<p>A fact in one block often settles a square in another. If Ada found the Ruby, and whoever found the Ruby lives in the north tower, then Ada lives in the north tower too. If Ada found the Ruby and Bram does not live in the north tower, then Bram did not find the Ruby either. Looking for these links is the heart of every puzzle.</p>
<h2>A good routine</h2>
<ol>
<li>Read the story and the clues once, all the way through.</li>
<li>Mark the simple clues first: “is” and “is not” facts go straight into the grid.</li>
<li>Go round the clues again and again. A clue that told you nothing at first often tells you a lot later.</li>
<li>Check every block for rows and columns with one empty square left.</li>
<li>When the grid is full, answer the questions, then check the Answer Key.</li>
</ol>
<p class="small">Tip: solve in pencil. Even an archmage changes their mind now and then.</p>`, 'Training'));
  out.push(page('', `<div class="head"><b>Handbook</b><span>Clue types you will meet</span></div>
<h1>A handbook of clues</h1>
<p>Clues come in a few shapes. Learn to spot them and every puzzle gets easier. The names in these examples are made up, so they will not spoil any puzzle.</p>
<dl class="types">
<dt>It is</dt><dd>Two things go together. Mark an O. <i>“Mira tamed the griffin.”</i></dd>
<dt>It is not</dt><dd>Two things do not go together. Mark an X. <i>“The elf with the silver bow is not the oldest.”</i></dd>
<dt>Neither</dt><dd>Two people are both ruled out of something. <i>“Neither Odo nor the healer carried the lantern.”</i> This also tells you Odo is not the healer.</dd>
<dt>Either / or</dt><dd>One of two things is true, but not both. <i>“The thief was either Rook or the gnome from the hill.”</i> Rook is not the gnome from the hill.</dd>
<dt>One of each</dt><dd>Two people match two things, in some order. <i>“Of Hal and Ivy, one rode the unicorn and the other is 120 years old.”</i> Hal and Ivy are different people, and neither the unicorn nor 120 years can belong to anyone else.</dd>
<dt>All different</dt><dd>A list of things that all belong to different people. <i>“The bard, the fairy with the wand and Nell are three different people.”</i></dd>
<dt>More or less</dt><dd>A comparison along an ordered category, such as ages, ranks or times. <i>“Fen is older than the wizard in the tower.”</i> Fen cannot be the youngest, and the wizard in the tower cannot be the oldest.</dd>
<dt>Exact gap</dt><dd>A comparison with a set distance. <i>“The baker’s dragon is exactly two years younger than Wren’s.”</i> Count the gap along the category to see which pairs are possible.</dd>
<dt>If / then</dt><dd>A fact that only applies in one case. <i>“If Juno took the map, then Theo guarded the gate.”</i> If you ever learn Theo did not guard the gate, Juno did not take the map.</dd>
</dl>
<div class="box"><b>Order matters.</b> When a clue says bigger, smaller, older, younger, earlier or later, the story tells you which end of the list is which. Read the story notes carefully: for ranks, for example, a story says whether rank 1 is the top or the bottom.</div>`, 'Handbook'));
  // Contents: two columns, about 46 lines to a column.
  const rows = [];
  for (const [tier, name] of LEVELS) {
    rows.push({ lv: name, tier });
    for (const c of puzzles.filter((x) => x.tier === tier)) rows.push(c);
  }
  rows.push({ lv: 'Answer Key', id: 'answers' });
  const PER = 94;
  for (let i = 0, j = 0; i < rows.length; i += PER, j++) {
    out.push(page('', `<div class="head"><b>Contents</b><span>${j ? 'continued' : `${puzzles.length} puzzles`}</span></div>
<div class="toc" style="margin-top:.1in">${rows.slice(i, i + PER).map((r) => (r.lv ? `<div class="lv"><span class="t">${esc(r.lv)}</span><span data-pageof="${r.id || `lv-${r.tier}`}"></span></div>` : `<div><span>${no(r.n)}</span><span class="t">${esc(r.p.title)}</span><span data-pageof="pz-${r.n}"></span></div>`)).join('')}</div>`, 'Contents'));
  }
  out.push(page('', `<div class="head"><b>Quest log</b><span>Tick off every puzzle you solve</span></div>
<p style="margin-top:.1in">Mark each puzzle as you solve it: a tick for solved, a star for solved without peeking.</p>
<div class="log">${puzzles.map((c) => `<span>${c.n}</span>`).join('')}</div>`, 'Quest log'));
  return out;
}

const head = (c) => `<div class="head"><b>No. ${no(c.n)}</b><span>${esc(c.topic)}</span><span>${esc(c.level)} ${diamonds(c.diamonds)}</span></div>`;
const story = (c) => `<div class="story">${c.paras.map((t, i) => `<p${i === c.paras.length - 1 ? ' class="goal"' : ''}>${esc(t)}</p>`).join('')}</div>`;
const clues = (c) => `<h2>Clues</h2><ol class="clues">${c.p.clues.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ol>`;
const qs = (c) => `<h2>Questions</h2><ol class="qs">${c.p.questions.map((q, i) => `<li>${c.spread ? '' : `${i + 1}. `}${esc(q.text)}<span class="ans"></span></li>`).join('')}</ol>`;
const run = (c) => `No. ${no(c.n)} · ${c.p.title}`;

function puzzlePages(c) {
  if (!c.spread) return [page('one', `${head(c)}<h1>${esc(c.p.title)}</h1>${story(c)}${clues(c)}${qs(c)}<div class="gridbox">${gridTable(c.p)}</div>`, run(c), `pz-${c.n}`)];
  const left = page('spl', `${head(c)}<h1>${esc(c.p.title)}</h1>${story(c)}${clues(c)}${qs(c)}<div class="notes"><span class="lab">NOTES</span></div>`, run(c), `pz-${c.n}`);
  const right = page('spr', `${head(c)}<h2 style="margin-top:.12in">The grid</h2><div class="gridbox">${gridTable(c.p)}</div>
<p class="help">X: these two do not go together. O: they do. One O in each row and column of every block.</p>
<h2>Your matches</h2>
<table class="rec"><thead><tr>${c.p.categories.map((x) => `<th>${esc(x.name)}</th>`).join('')}</tr></thead>
<tbody>${c.p.categories[0].items.map((it) => `<tr><th>${esc(it.label)}</th>${c.p.categories.slice(1).map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>
<div class="notes"><span class="lab">NOTES</span></div>`, run(c));
  return [left, right];
}

const divider = ([tier, name, count, d, about], i) => page('divider', `<div class="lvno">LEVEL ${['ONE', 'TWO', 'THREE', 'FOUR'][i]}</div>${rule}<h1>${esc(name)}</h1><div class="dia">${diamonds(d)}</div>${rule}
<p>${count} puzzles. ${esc(about)}</p><p>Puzzles ${no(puzzles.find((x) => x.tier === tier).n)} to ${no(puzzles.filter((x) => x.tier === tier).at(-1).n)}</p>`, name, `lv-${tier}`);

const keyBlock = (c) => `<div class="key" data-n="${c.n}"><h3><span class="kn">No. ${no(c.n)}</span>${esc(c.p.title)}</h3>
<table><thead><tr>${c.p.answerKey.columns.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead>
<tbody>${c.p.answerKey.rows.map((r) => `<tr>${r.map((v, i) => (i ? `<td>${esc(v)}</td>` : `<th>${esc(v)}</th>`)).join('')}</tr>`).join('')}</tbody></table>
<p class="qa">${c.p.answerKey.questions.map((q, i) => `${i + 1}. ${esc(q.question)} <b>${esc(q.answer)}</b>`).join('<br>')}</p></div>`;

function back() {
  return [
    page('divider', `<div class="lvno">THE</div>${rule}<h1>Answer Key</h1>${rule}<p>No peeking until the grid is full.</p>`, 'Answer Key', 'answers'),
    `<template id="keys">${puzzles.map(keyBlock).join('')}</template>`,
    page('more', `<div class="head"><b>More puzzles</b><span>${BOOK.site}</span></div>
<h1>The adventure continues</h1>
<p>Solved every puzzle in this book? A new logic grid puzzle is waiting for you every day, free, at <b>${BOOK.site}</b>. Keep a streak going, race the clock and share your score with friends. It plays in any web browser on a computer, tablet or phone.</p>
<h2>Also in the game</h2>
<ul><li>Thousands of story worlds: fantasy, mysteries, space, holidays, sports, cooking and more.</li>
<li>Seven levels, from Basic to Theoretical Physicist.</li>
<li>Hints that explain the next step, so you learn as you play.</li>
<li>Free printable puzzles for teachers and parents.</li></ul>
<h2>Enjoyed this book?</h2>
<p>A short review on Amazon helps other puzzle fans find it, and it helps make the next book even better. Thank you, and happy solving.</p>`, 'More puzzles'),
  ];
}

const pages = [...front()];
LEVELS.forEach((L, i) => { pages.push(divider(L, i)); puzzles.filter((c) => c.tier === L[0]).forEach((c) => pages.push(...puzzlePages(c))); });
pages.push(...back());

const LAYOUT = `
(() => {
  const PAGE_IN = 96, firstNumbered = 3;
  const mkNotes = () => { const s = document.createElement('section'); s.className = 'page'; s.dataset.run = 'Notes';
    s.innerHTML = '<div class="head"><b>Notes</b><span>&nbsp;</span></div><div class="notes" style="margin-top:.2in"><span class="lab">NOTES</span></div><div class="folio"></div>'; return s; };
  // A two-page puzzle must open on a left (even) page.
  for (const p of document.querySelectorAll('.page.spl')) {
    const all = [...document.querySelectorAll('.page')];
    if ((all.indexOf(p) + 1) % 2) p.before(mkNotes());
  }
  // Answer keys: flow onto pages, two columns.
  const tpl = document.getElementById('keys');
  const more = document.querySelector('.page.more');
  const tmp = document.createElement('div');
  tmp.innerHTML = tpl.innerHTML;
  const blocks = [...tmp.children];
  const mk = () => { const s = document.createElement('section'); s.className = 'page keyp'; s.dataset.run = 'Answer Key';
    s.innerHTML = '<div class="head"><b>Answer key</b><span>&nbsp;</span></div><div class="keys"></div><div class="folio"></div>'; more.before(s); return s; };
  let cur = mk();
  const over = (pg) => { const box = pg.querySelector('.keys'); return box.getBoundingClientRect().bottom > pg.getBoundingClientRect().top + 11 * PAGE_IN - 0.75 * PAGE_IN; };
  const label = (pg) => { const ks = pg.querySelectorAll('.key'); if (ks.length) pg.querySelector('.head span').textContent = 'Puzzles ' + String(ks[0].dataset.n).padStart(3, '0') + ' to ' + String(ks[ks.length - 1].dataset.n).padStart(3, '0'); };
  for (const b of blocks) {
    cur.querySelector('.keys').appendChild(b);
    if (over(cur) && cur.querySelectorAll('.key').length > 1) { b.remove(); label(cur); cur = mk(); cur.querySelector('.keys').appendChild(b); }
  }
  label(cur);
  tpl.remove();
  let all = [...document.querySelectorAll('.page')];
  if (all.length % 2) { document.body.appendChild(mkNotes()); all = [...document.querySelectorAll('.page')]; }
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
  document.querySelectorAll('[data-pageof]').forEach((el) => { el.textContent = where[el.dataset.pageof] || ''; });
  const limit = 11 * PAGE_IN - 0.75 * PAGE_IN;
  const bottom = (page) => { let m = 0; for (const el of page.children) if (!el.classList.contains('folio')) m = Math.max(m, el.getBoundingClientRect().bottom); return m - page.getBoundingClientRect().top; };
  const zooms = [];
  // Grids: fit the width, then shrink (a little at a time) until the page fits;
  // on one-page puzzles the text also steps down, never below 9 pt.
  for (const box of document.querySelectorAll('.gridbox')) {
    const t = box.querySelector('table');
    const page = box.closest('.page');
    const room = page.clientWidth - parseFloat(getComputedStyle(page).paddingLeft) - parseFloat(getComputedStyle(page).paddingRight);
    let z = Math.min(1.3, room / t.offsetWidth);
    t.style.zoom = z.toFixed(3);
    let size = 11;
    while (bottom(page) > limit && (z > 0.66 || size > 9)) {
      if (z > 0.8 || size <= 9) { z *= 0.97; t.style.zoom = z.toFixed(3); } else { size -= 0.25; page.style.fontSize = size + 'pt'; }
    }
    zooms.push(z);
  }
  const problems = [];
  for (const p of all) {
    let size = parseFloat(p.style.fontSize) || 11;
    while (bottom(p) > limit && size > 8.75) { size -= 0.25; p.style.fontSize = size + 'pt'; }
    if (bottom(p) > limit) problems.push((p.dataset.run || 'page') + ' (page ' + (all.indexOf(p) + 1) + ') overflows');
  }
  const minZoom = Math.min(...zooms);
  window.__layout = { pages: all.length, where, problems, minZoom };
})();`;

const interiorHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(BOOK.title)}</title><style>${CSS}</style></head>
<body>${pages.join('\n')}</body></html>`;

// ---------------------------------------------------------------- print
const PRINTER = printerFromEnv();
const out = join(here, 'out', `vol-1${PRINTER.suffix}`);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext();
const tab = await ctx.newPage();
await tab.setContent(interiorHtml, { waitUntil: 'load' });
await tab.evaluate(() => document.fonts.ready);
await tab.evaluate(LAYOUT);
const layout = await tab.evaluate(() => window.__layout);
writeFileSync(join(out, 'interior.html'), `<!doctype html>${await tab.evaluate(() => document.documentElement.outerHTML)}`);
if (layout.problems.length) throw new Error(`Layout problems:\n  ${layout.problems.join('\n  ')}`);
console.log(`Layout: ${layout.pages} pages; smallest grid zoom ${layout.minZoom.toFixed(2)}.`);
// Check 3: the book check on each printed puzzle page and its printed key.
const printed = await tab.evaluate(() => {
  const o = {};
  for (const p of document.querySelectorAll('.page[id^="pz-"]')) {
    const n = p.id.slice(3);
    let html = p.outerHTML;
    if (p.classList.contains('spl')) html += p.nextElementSibling.outerHTML;
    o[n] = { page: html, key: document.querySelector(`.key[data-n="${n}"]`)?.outerHTML || '' };
  }
  return o;
});
const bookChecks = [];
for (const c of puzzles) {
  const v = verifyPuzzle(c.p, { ...printed[c.n], expect: { theme: 'fantasy', topic: c.topicId, difficulty: c.tier } });
  if (!v.ok) throw new Error(`Puzzle ${c.n} (${c.p.title}) failed the book check: ${v.problems.join(' ')}`);
  bookChecks.push(v);
}
console.log(`Book check passed on all ${puzzles.length} printed pages and keys.`);
writeFileSync(join(out, 'interior.html'), `<!doctype html>${await tab.evaluate(() => document.documentElement.outerHTML)}`);
await tab.pdf({ path: join(out, 'interior.pdf'), width: '8.5in', height: '11in', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
const madePages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [join(out, 'interior.pdf')], { encoding: 'utf8' }))[1]);
if (madePages !== layout.pages) throw new Error(`The PDF has ${madePages} pages but the layout made ${layout.pages}.`);
const pageCount = padPdf(join(out, 'interior.pdf'), PRINTER, madePages);
// Check 4: read the PDF's text back; every title and clue must be on its page.
{
  const norm = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/-\s*\n\s*/g, '-').replace(/\s+/g, ' ').trim();
  const txt = execFileSync('pdftotext', ['-layout', join(out, 'interior.pdf'), '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\f').map((t) => norm(t.replace(/ {2,}/g, ' ')));
  const nolayout = execFileSync('pdftotext', [join(out, 'interior.pdf'), '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\f').map(norm);
  const miss = [];
  for (const c of puzzles) {
    const pg = layout.where[`pz-${c.n}`] - 1;
    const text = nolayout[pg] + ' ' + txt[pg];
    if (!text.includes(norm(c.p.title))) miss.push(`${c.n}: title`);
    for (const cl of c.p.clues) if (!text.includes(norm(cl.text))) miss.push(`${c.n}: clue ${cl.number}`);
  }
  if (miss.length) throw new Error(`Text not found in the PDF where expected: ${miss.slice(0, 20).join(', ')}${miss.length > 20 ? ' …' : ''}`);
  const fonts = execFileSync('pdffonts', [join(out, 'interior.pdf')], { encoding: 'utf8' });
  if (/Type 3/.test(fonts)) throw new Error('The interior has a Type 3 font.');
  if (fonts.split('\n').slice(2).some((l) => l.trim() && !/\byes\b/.test(l.split(/\s+/).slice(-5, -4)[0] || 'yes'))) console.warn('A font may not be embedded:\n' + fonts);
}
console.log(`Interior: ${pageCount} pages. Every title and clue read back from the PDF.`);

// ---------------------------------------------------------------- cover
const BLEED = 0.125;
const spine = spineFor(PRINTER, pageCount);
const [TW, TH] = BOOK.trim;
const W = Math.round((BLEED * 2 + TW * 2 + spine) * 10000) / 10000;
const H = TH + BLEED * 2;
const cost = printingCost({ format: 'paperback', ink: 'black', trim: '8.5x11', pages: pageCount });
if (cost.error) throw new Error(cost.error);
const roy = royalty({ price: BOOK.price, cost: cost.cost });
const royEx = royalty({ price: BOOK.price, cost: cost.cost, expanded: true });
const coverOpts = {
  W, H, TW, TH, BLEED, spine, fonts: COVER_FONTS, book: BOOK, count: puzzles.length,
  levels: LEVELS.map(([, name, count, d]) => ({ name, count, stars: d })),
  sampleGrid: gridTable(puzzles.find((c) => c.tier === 'medium').p),
  cardCats: [{ name: 'WIZARD', items: ['Alder', 'Briar', 'Corin', 'Dell'] }, { name: 'POTION', items: ['Ember', 'Frost', 'Gale', 'Thorn'] }, { name: 'TOWER', items: ['North', 'South', 'East', 'West'] }],
};
writeFileSync(join(out, 'cover.html'), coverHtml(coverOpts));
const DPI = 300, PX = 96;
const shot = await (await browser.newContext({ deviceScaleFactor: DPI / PX })).newPage();
await shot.setViewportSize({ width: Math.ceil(W * PX), height: Math.ceil(H * PX) });
await shot.setContent(coverHtml(coverOpts), { waitUntil: 'load' });
await shot.evaluate(() => document.fonts.ready);
const coverPng = join(out, 'cover-300dpi.png');
await shot.screenshot({ path: coverPng, clip: { x: 0, y: 0, width: W * PX, height: H * PX } });
const small = await (await browser.newContext({ deviceScaleFactor: 2 })).newPage();
await small.setViewportSize({ width: Math.ceil(W * PX), height: Math.ceil(H * PX) });
await small.setContent(coverHtml(coverOpts), { waitUntil: 'load' });
await small.evaluate(() => document.fonts.ready);
await small.screenshot({ path: join(out, 'cover-front.png'), clip: { x: (BLEED + TW + spine) * PX, y: BLEED * PX, width: TW * PX, height: TH * PX } });
await small.setContent(coverHtml({ ...coverOpts, guide: true }), { waitUntil: 'load' });
await small.evaluate(() => document.fonts.ready);
await small.screenshot({ path: join(out, 'cover-guides.png') });
await browser.close();
// One PDF page of exactly W x H inches holding the 300 dpi picture.
const coverPdf = join(out, 'cover.pdf');
execFileSync('python3', ['-c', `import sys
from PIL import Image
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject
im = Image.open(sys.argv[1]).convert('RGB')
W, H = float(sys.argv[3]), float(sys.argv[4])
im.save(sys.argv[2], 'PDF', resolution=300.0, quality=95)
r = PdfReader(sys.argv[2]); w = PdfWriter()
p = r.pages[0]
from pypdf import Transformation
sx, sy = W * 72 / float(p.mediabox.width), H * 72 / float(p.mediabox.height)
p.add_transformation(Transformation().scale(sx, sy))
box = RectangleObject([0, 0, W * 72, H * 72])
p.mediabox = box; p.cropbox = box; p.trimbox = box; p.bleedbox = box
w.add_page(p); w.write(sys.argv[2])`, coverPng, coverPdf, String(W), String(H)]);
const coverInfo = execFileSync('pdfinfo', [coverPdf], { encoding: 'utf8' });
const size = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(coverInfo);
if (!/Pages:\s+1\b/.test(coverInfo) || Math.abs(size[1] / 72 - W) > 0.002 || Math.abs(size[2] / 72 - H) > 0.002) throw new Error(`The cover PDF is the wrong size: ${size && size.slice(1).join(' x ')} pt.`);

// ---------------------------------------------------------------- record
const book = {
  volume: 1, title: BOOK.title, subtitle: BOOK.subtitle, made: new Date().toISOString().slice(0, 10), puzzleCount: puzzles.length,
  interior: { pages: pageCount, trim: '8.5 x 11 in', bleed: false, ink: 'black', paper: 'white' },
  cover: { widthIn: W, heightIn: H, spineIn: spine, dpi: DPI },
  print: { cost: cost.cost, listPrice: BOOK.price, royalty: roy.amazon, rate: roy.rate, minimumPrice: minimumPrice(cost.cost), expandedRoyalty: royEx.expanded, expandedMinimum: minimumPrice(cost.cost, { expanded: true }) },
  checks: { engineGuard: 'passed (count, steps, answer, text) on every puzzle', independentCount: 'exactly 1 solution, full search, matches key, every puzzle', bookCheck: 'passed on every printed page and key', pdfTextReadBack: 'every title and clue found on its page', smallestGridZoom: Number(layout.minZoom.toFixed(3)), turnedDown: rejected },
  levels: LEVELS.map(([tier, name, count]) => ({ tier, name, count, page: layout.where[`lv-${tier}`] })),
  puzzles: puzzles.map((c) => ({ n: c.n, title: c.p.title, realm: c.topic, level: c.level, size: `${c.p.categories.length}x${c.p.categories[0].items.length}`, clues: c.p.clues.length, story: c.p.story.id, solveSteps: c.p.stats.steps, verified: c.p.verified.proofs, page: layout.where[`pz-${c.n}`] })),
};
writeFileSync(join(out, 'book.json'), `${JSON.stringify(book, null, 2)}\n`);
if (!before) record.volumes['1'] = { seed: BOOK.seed, made: book.made, title: BOOK.title, storyIds: puzzles.map((c) => c.p.story.id) };
writeFileSync(storyFile, `${JSON.stringify(record, null, 2)}\n`);
console.log(`Cover: ${W} x ${H} in, spine ${spine} in.`);
console.log(`Printing $${cost.cost.toFixed(2)}; at $${BOOK.price} the royalty is $${roy.amazon.toFixed(2)} a copy.`);
console.log(`Done: ${out}`);
