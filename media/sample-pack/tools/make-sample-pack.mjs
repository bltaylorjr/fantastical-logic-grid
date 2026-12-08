// Builds the free sample pack (grades 3-5) and its listing pictures, for
// free teacher sites and our own Educators page (campaign sample-pack-2026 in
// server/src/marketing-seed.js). One pack, three copies that differ only in
// their links:
//   site/  for thelogicgrid.com/educators/ (plain links back to the site)
//   oer/   for OER Commons (the sample-pack-2026 ads' tracked links)
//   tes/   for Tes, whose rules don't allow links that promote a site inside
//          the files, so it has no links page (the shop profile carries the link)
// Each folder holds free-sample-pack-puzzles.pdf (cover, terms of use, 8
// puzzles, links page), free-sample-pack-answer-keys.pdf (answers and worked
// solutions) and free-sample-pack.zip (both). Shared: thumbnail-1..4-*.png
// (1080x1080 listing pictures), store-logo-500.png, store-banner-1600x400.png,
// story-ids.json (the stories used, so no later puzzle reuses them).
// The puzzles come from the same engine and page layout as the Educators
// page packages (scripts/educator-package.mjs).
// Run from the repo root after `npm ci` and `pip install segno` (free QR maker):
//   node media/sample-pack/tools/make-sample-pack.mjs
// Pass a different SEED (env) only to make a brand-new pack: a new seed means new
// stories, and the old pack's stories stay in story-ids.json as used.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import os from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = join(ROOT, 'media', 'sample-pack');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { css, puzzlePage, keyPage } = await imp('scripts/educator-package.mjs');
const { esc } = await imp('scripts/worksheet.mjs');
const { generateVerifiedPuzzle: generatePuzzle, TIERS } = await imp('engine/src/index.js');
const { checkRequest, bandOf } = await imp('engine/src/classroom.js');
const { packagePlan } = await imp('engine/src/classroom-build.js');
const { SEEDS } = await imp('server/src/marketing-seed.js');
const { trackedLink } = await imp('server/src/marketing.js');

// The first pack's seed (made for TpT before its $29 seller fee ruled it out).
const SEED = process.env.SEED || 'tpt-sample-2026-12';
const SITE = 'https://thelogicgrid.com';
const seed = SEEDS.find((s) => s.id === 'sample-pack-2026');
const link = (content) => trackedLink(SITE, seed.ads.find((a) => a.channel === 'oercommons' && a.content === content), seed.campaign.code);
// The links page in each copy (null: no links page).
const VARIANTS = {
  site: { pack: `${SITE}/educators/#edu-form`, keys: `${SITE}/educators/#edu-form`, play: `${SITE}/?play=now` },
  oer: { pack: link('sample-pack'), keys: link('answer-key'), play: link('play-online') },
  tes: null,
};
const TITLE = 'Logic Grid Puzzles with Stories: Free Sample Pack (Grades 3-5)';
const YEAR = new Date().getFullYear();

// ------------------------------------------------------------------ puzzles
const checked = checkRequest({
  educator: { name: 'Sample', email: 'sample@example.com', school: 'Sample pack', role: 'Other' },
  grade: '4', count: 8, difficulty: 'progressive', paper: 'letter', keys: 'separate', solutions: true, largePrint: true,
  themes: ['pets/any', 'science/any', 'sports/any', 'farm/any', 'astronomy/any', 'cooking/any', 'adventure/any', 'mystery/any'],
  agree: true,
});
if (checked.errors) throw new Error(checked.errors.join(' '));
const { educator, ...req } = checked.value;
const band = bandOf(req.grade);
const idsFile = join(OUT, 'story-ids.json');
// Read without checking first (no gap for the file to change in between).
let prior = { packs: [] };
try { prior = JSON.parse(readFileSync(idsFile, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const mine = prior.packs.find((p) => p.seed === SEED);
// Stories from earlier packs (other seeds) are never used again.
const used = prior.packs.filter((p) => p.seed !== SEED).flatMap((p) => p.storyIds);
const puzzles = [];
for (const o of packagePlan(req, SEED, used)) {
  const p = generatePuzzle({ ...o, usedStories: used });
  used.push(p.story.id);
  puzzles.push(p);
}
const storyIds = puzzles.map((p) => p.story.id);
if (mine && JSON.stringify(mine.storyIds) !== JSON.stringify(storyIds)) throw new Error(`Seed ${SEED} no longer gives the same stories; the engine changed. Use a new SEED for a new pack.`);

// ------------------------------------------------------------------ QR codes
const qr = (url) => execFileSync('python3', ['-c', 'import segno,sys; sys.stdout.write(segno.make(sys.argv[1], error="m").svg_inline(scale=5, border=2, omitsize=True, dark="#1d1450", light="#ffffff"))', url], { encoding: 'utf8' });

const extra = `
.cover h1{font-size:2.2em;margin-top:.2em}
.cover table{font-size:.9em}
.lead{font-size:1.1em}
.two{display:grid;grid-template-columns:1fr auto;gap:1.2em;align-items:center}
.qrbox svg{width:4.2cm;height:4.2cm;display:block}
a{color:#3b23a6}
.url{font-size:.75em;word-break:break-all;color:#444}
.terms li{margin-bottom:.35em}
`;
const doc = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css(true)}${extra}</style></head><body>${body}</body></html>`;

const cover = `<section class="page cover">
<p class="brand">The Fantastical Logic Grid</p>
<h1>Logic Grid Puzzles with Stories</h1>
<p class="lead"><strong>Free sample pack · Grades 3 to 5 · ${puzzles.length} puzzles</strong></p>
<p>Each puzzle tells a short story. Students read the clues, mark the grid and work out who did what. Every puzzle has exactly one answer, and it can be reached without guessing. The answer keys, with a worked solution for every puzzle, are in a separate file so you can keep them back.</p>
<div class="box"><p><strong>How to use these puzzles</strong></p>
<ol>
<li>Read the story together and point out the categories along the top and side of the grid.</li>
<li>Each clue rules pairs out (X) or matches them (O). Every row and column ends with exactly one O.</li>
<li>When the grid is full, answer the questions at the bottom of the page.</li>
<li>The puzzles get a little harder as you go: Basic, then Easy, then Medium.</li>
</ol>
<p class="small">Great for early finishers, morning work, brain breaks, centers, sub plans and gifted groups. Builds deductive reasoning, close reading and the habit of checking each step.</p></div>
<table><thead><tr><th scope="col">#</th><th scope="col">Puzzle</th><th scope="col">Level</th><th scope="col">Grid</th></tr></thead>
<tbody>${puzzles.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.title)}</td><td>${esc(TIERS[p.difficulty.id].name)}</td><td>${p.categories.length} × ${p.categories[0].items.length}</td></tr>`).join('')}</tbody></table>
<p class="small">© ${YEAR} Bobby Taylor, The Fantastical Logic Grid · thelogicgrid.com · See the terms of use on the next page.</p>
</section>`;

const terms = `<section class="page">
<h1>Terms of use</h1>
<p>Thank you for downloading this free sample pack.</p>
<h2>You may</h2>
<ul class="terms">
<li>Print and copy these pages for your own students, your own classroom or your own homeschool.</li>
<li>Share the pages with your students through a password-protected class site or learning platform.</li>
</ul>
<h2>Please do not</h2>
<ul class="terms">
<li>Sell these pages, or include them in anything that is sold.</li>
<li>Post them where anyone can download them. Colleagues are welcome to download their own free copy.</li>
<li>Use the puzzles or stories to train AI models.</li>
</ul>
<p>The puzzles, stories and page designs are © ${YEAR} Bobby Taylor, The Fantastical Logic Grid. All rights reserved apart from the uses above.</p>
<h2>Questions or ideas?</h2>
<p>Email support@thelogicgrid.com. If a puzzle gives you trouble, tell us which one and we will look at it.</p>
</section>`;

const more = (LINKS) => `<section class="page">
<h1>Want more puzzles like these?</h1>
<div class="two"><div>
<p class="lead"><strong>Get a free package made for your class.</strong></p>
<p>Tell us the grade, the level and the themes (or write your own theme, like your class book or science unit), and we email you up to 30 printable story puzzles with a separate answer key. Every puzzle is new and has exactly one answer. Free for schools.</p>
<p><a href="${esc(LINKS.pack)}">thelogicgrid.com/educators</a></p>
<p class="url">${esc(LINKS.pack)}</p>
</div><div class="qrbox">${qr(LINKS.pack)}</div></div>
<h2>Play online too</h2>
<div class="two"><div>
<p>Students can also play logic grid puzzles free online, with a new daily case every day and hints when they get stuck.</p>
<p><a href="${esc(LINKS.play)}">thelogicgrid.com</a></p>
<p class="url">${esc(LINKS.play)}</p>
</div><div class="qrbox">${qr(LINKS.play)}</div></div>
<p class="small" style="margin-top:2em">If you enjoyed this pack, a quick rating where you downloaded it helps other teachers find it. Thank you!</p>
</section>`;

const keysEnd = (LINKS) => `<section class="page">
<h1>More puzzles, made for your grade</h1>
<p>Free printable packages for schools: choose the grade, level and themes and get up to 30 story puzzles with answer keys.</p>
<p><a href="${esc(LINKS.keys)}">thelogicgrid.com/educators</a></p>
<div class="qrbox">${qr(LINKS.keys)}</div>
<p class="url">${esc(LINKS.keys)}</p>
</section>`;

const puzzlePages = puzzles.map((p, i) => puzzlePage(p, i, req, band)).join('\n');
const keyPages = puzzles.map((p, i) => keyPage(p, i, req)).join('\n');
const files = Object.entries(VARIANTS).flatMap(([v, L]) => [
  { dir: v, name: 'free-sample-pack-puzzles', title: TITLE, html: doc(TITLE, cover + terms + puzzlePages + (L ? more(L) : '')) },
  { dir: v, name: 'free-sample-pack-answer-keys', title: `${TITLE}: answer keys`, html: doc(`${TITLE}: answer keys`, keyPages + (L ? keysEnd(L) : '')) },
]);

mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const tmp = join(os.tmpdir(), `flg-sample-${process.pid}`);
mkdirSync(tmp, { recursive: true });
try {
  const page = await browser.newPage();
  for (const f of files) {
    await page.setContent(f.html, { waitUntil: 'load' });
    mkdirSync(join(OUT, f.dir), { recursive: true });
    await page.pdf({ path: join(OUT, f.dir, `${f.name}.pdf`), format: 'Letter', margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' }, printBackground: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#555;font-family:Arial,sans-serif">© ${YEAR} The Fantastical Logic Grid · thelogicgrid.com · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>` });
  }

  // Page pictures for the thumbnails.
  const shot = (pdf, n, name) => { execFileSync('pdftoppm', ['-f', String(n), '-l', String(n), '-r', '110', '-png', '-singlefile', join(OUT, 'site', pdf), join(tmp, name)]); return `data:image/png;base64,${readFileSync(join(tmp, `${name}.png`)).toString('base64')}`; };
  const pCover = shot('free-sample-pack-puzzles.pdf', 1, 'cover');
  // The page where a puzzle starts, found by its heading line.
  const startOf = (n) => { for (let i = 1; i < 99; i++) { const t = execFileSync('pdftotext', ['-f', String(i), '-l', String(i), join(OUT, 'site', 'free-sample-pack-puzzles.pdf'), '-'], { encoding: 'utf8' }); if (t.startsWith(`Puzzle ${n} ·`)) return i; } throw new Error(`Puzzle ${n} not found`); };
  const pPuzzle = shot('free-sample-pack-puzzles.pdf', startOf(1), 'puzzle1');
  const pPuzzle2 = shot('free-sample-pack-puzzles.pdf', startOf(puzzles.length), 'puzzleN');
  const pKey = shot('free-sample-pack-answer-keys.pdf', 1, 'key1');

  const font = (pkg, file) => `url(data:font/woff2;base64,${readFileSync(join(ROOT, 'node_modules', '@fontsource', pkg, 'files', file)).toString('base64')}) format('woff2')`;
  const FONTS = `@font-face{font-family:Cinzel;font-weight:700;src:${font('cinzel', 'cinzel-latin-700-normal.woff2')}}
@font-face{font-family:Atkinson;font-weight:400;src:${font('atkinson-hyperlegible', 'atkinson-hyperlegible-latin-400-normal.woff2')}}
@font-face{font-family:Atkinson;font-weight:700;src:${font('atkinson-hyperlegible', 'atkinson-hyperlegible-latin-700-normal.woff2')}}`;
  const ICON = `data:image/svg+xml;base64,${readFileSync(join(ROOT, 'web/icons/icon.svg')).toString('base64')}`;
  const base = `${FONTS}*{box-sizing:border-box;margin:0}body{width:var(--w);height:var(--h);overflow:hidden;font-family:Atkinson,sans-serif;color:#fff;
background:radial-gradient(circle at 20% 15%,#7b5cf0 0%,#5b3cc4 35%,#2a1a6e 100%)}
.brand{display:flex;align-items:center;gap:22px}.brand img{width:96px;height:96px}.brand span{font-family:Cinzel,serif;font-weight:700;font-size:40px;line-height:1.1;color:#f5c451}
h1{font-family:Cinzel,serif;font-weight:700;line-height:1.05}h1 em{font-style:normal;color:#f5c451}
.tag{display:inline-block;white-space:nowrap;background:#f5c451;color:#1d1450;font-weight:700;border-radius:999px}
.paper{background:#fff;border-radius:14px;box-shadow:0 20px 70px rgb(0 0 0/.45);overflow:hidden}.paper img{display:block;width:100%}`;
  const render = async (name, w, h, html) => {
    const pg = await browser.newPage({ viewport: { width: w, height: h } });
    await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:${w}px;--h:${h}px}${base}</style></head><body>${html}</body></html>`, { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: join(OUT, `${name}.png`) });
    await pg.close();
  };
  const thumb = (headline, sub, img, tag) => `<div style="padding:60px;height:100%;display:flex;flex-direction:column;gap:28px">
<div style="display:flex;justify-content:space-between;align-items:center"><div class="brand"><img src="${ICON}" alt=""><span>The Fantastical<br>Logic Grid</span></div><span class="tag" style="font-size:34px;padding:12px 30px">${tag}</span></div>
<h1 style="font-size:70px">${headline}</h1>
<p style="font-size:32px;color:#e9e3ff">${sub}</p>
<div style="flex:1;position:relative"><div class="paper" style="position:absolute;inset:0 90px -400px 90px;transform:rotate(-2deg)"><img src="${img}" alt=""></div></div></div>`;
  await render('thumbnail-1-cover-1080', 1080, 1080, `<div style="padding:60px;height:100%;display:flex;flex-direction:column;gap:30px">
<div style="display:flex;justify-content:space-between;align-items:center"><div class="brand"><img src="${ICON}" alt=""><span>The Fantastical<br>Logic Grid</span></div><span class="tag" style="font-size:40px;padding:14px 36px">FREE</span></div>
<h1 style="font-size:92px">Logic Grid Puzzles <em>with Stories</em></h1>
<p style="font-size:40px;font-weight:700">Grades 3 to 5 · ${puzzles.length} puzzles + answer keys</p>
<div style="flex:1;position:relative">
<div class="paper" style="position:absolute;left:40px;top:20px;width:430px;transform:rotate(-4deg)"><img src="${pCover}" alt=""></div>
<div class="paper" style="position:absolute;right:40px;top:40px;width:430px;transform:rotate(3deg)"><img src="${pPuzzle}" alt=""></div></div>
<p style="font-size:34px;color:#e9e3ff;text-align:center">Critical thinking · Close reading · Exactly one answer</p></div>`);
  await render('thumbnail-2-puzzle-page-1080', 1080, 1080, thumb('A short story, <em>clues and a grid</em>', 'Students mark X and O until every match is found, then answer the questions.', pPuzzle, 'Basic to Medium'));
  await render('thumbnail-3-harder-puzzle-1080', 1080, 1080, thumb('Gets harder <em>as you go</em>', 'From Basic to Medium: 3 categories, then bigger grids with "either" and "neither" clues.', pPuzzle2, `${puzzles.length} puzzles`));
  await render('thumbnail-4-answer-key-1080', 1080, 1080, thumb('Answer keys with <em>worked solutions</em>', 'In a separate file, so you can keep them back. Every step is explained.', pKey, 'Answer keys'));
  await render('store-logo-500', 500, 500, `<div style="height:100%;display:grid;place-items:center"><img src="${ICON}" alt="" style="width:400px;height:400px"></div>`);
  await render('store-banner-1600x400', 1600, 400, `<div style="height:100%;display:flex;align-items:center;justify-content:space-between;padding:0 90px">
<div class="brand"><img src="${ICON}" alt="" style="width:170px;height:170px"><span style="font-size:68px">The Fantastical<br>Logic Grid</span></div>
<div style="text-align:right"><p style="font-size:46px;font-weight:700">Story logic puzzles for every grade</p><p style="font-size:34px;color:#f5c451;margin-top:10px">Critical thinking · Close reading · Exactly one answer</p></div></div>`);
} finally { await browser.close(); rmSync(tmp, { recursive: true, force: true }); }

// One file with both PDFs, for sites that take a single upload.
for (const v of Object.keys(VARIANTS)) {
  const d = join(OUT, v);
  rmSync(join(d, 'free-sample-pack.zip'), { force: true });
  execFileSync('zip', ['-j', '-q', '-X', join(d, 'free-sample-pack.zip'), join(d, 'free-sample-pack-puzzles.pdf'), join(d, 'free-sample-pack-answer-keys.pdf')]);
}

if (!mine) prior.packs.push({ seed: SEED, made: new Date().toISOString().slice(0, 10), title: TITLE, storyIds, titles: puzzles.map((p) => p.title) });
writeFileSync(idsFile, `${JSON.stringify(prior, null, 2)}\n`);
console.log(`Built ${puzzles.length} puzzles: ${puzzles.map((p) => `${p.title} (${p.difficulty.id})`).join('; ')}`);
