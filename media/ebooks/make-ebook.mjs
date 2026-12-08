// The Fantastical Logic Grid wide ebook: the interactive ebook for every store
// except Amazon (Apple Books, Google Play Books, Kobo, Barnes & Noble Press),
// made from the game's own puzzle engine. Built from the same parts as the
// Kindle book (media/kindle/epub.mjs), with its own brand-new stories: the
// Kindle book is in KDP Select, which forbids selling the same book anywhere
// else, so the wide edition is a different book (Tap-and-Solve Case Files).
//
//   node media/ebooks/make-ebook.mjs [volume] [--theme mystery] [--count 100]
//        [--price 2.99] [--title "..."] [--subtitle "..."] [--seed "..."] [--no-cover]
//        [--test]   (a trial build: records nothing, so its stories stay unused)
//
// Settings come from media/ebooks/volumes.json; the command line (admin >
// Editions > Ebook stores passes them through the Wide ebook Action) overrides
// them and is saved back there for that volume.
//
// Interactive the same way as the Kindle book: tap a suspect to check the
// answer, tap for step-by-step hints, tap for the solution. Every store's
// readers (Apple Books, Google Play Books, Kobo, Nook) follow tapped links.
//
// Writes media/ebooks/out/vol-<n>/:
//   <slug>.epub      reflowable EPUB 3, the file every store takes
//   cover.jpg        1600 x 2560 cover (inside every store's limits)
//   preview.html     the whole book on one page, to read in a browser
//   book.json        cases, stories, file size and earnings at each store
// and updates media/ebooks/story-ids.json (every story a wide ebook used).
//
// Stories: every case is new. Skipped: Kindle volumes, the paperback
// casebooks, the Christmas book, the free sample pack, printable packs and
// the website's daily and weekly chain.
//
// Needs: zip (any system), npm ci (fonts, for the cover), Playwright's Chromium (free).
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { scene, SCENE_TOPICS } from '../casebook/scenes.mjs';
import { hintTrail, chapterMaker, x, dots, file, xhtml, CSS, writeEpub } from '../kindle/epub.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { generateVerifiedPuzzle: generatePuzzle, THEMES, TIERS, getTopics } = await imp('engine/src/index.js');
const { houseDailyOptions } = await imp('engine/src/house-tuning.js');
const { storesOf, earning } = await imp('admin/channels-data.js');

// ---------------------------------------------------------------- settings
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const vol = Number(argv.find((a, i) => /^\d+$/.test(a) && !(argv[i - 1] || '').startsWith('--')) || 1);
if (!Number.isInteger(vol) || vol < 1 || vol > 99) throw new Error('Volume is a whole number from 1 to 99.');
const volFile = join(here, 'volumes.json');
const volumes = JSON.parse(readFileSync(volFile, 'utf8'));
const given = {
  theme: flag('theme'), count: flag('count') && Number(flag('count')), price: flag('price') && Number(flag('price')),
  title: flag('title'), subtitle: flag('subtitle'), seed: flag('seed'),
};
for (const k of Object.keys(given)) if (given[k] == null || given[k] === '') delete given[k];
const base = volumes.volumes[vol] || { seed: `ebook-vol${vol}-${new Date().toISOString().slice(0, 7)}`, year: new Date().getUTCFullYear(), theme: 'mystery', count: 100, price: 2.99 };
const V = { ...base, ...given };
if (!THEMES.some((t) => t.id === V.theme)) throw new Error(`No theme "${V.theme}". Themes: ${THEMES.map((t) => t.id).join(', ')}`);
if (!Number.isInteger(V.count) || V.count < 10 || V.count > 200) throw new Error('Count is 10 to 200 puzzles.');
if (!(V.price >= 0.99 && V.price <= 200)) throw new Error('Price is $0.99 to $200.');
const THEME = THEMES.find((t) => t.id === V.theme);
const MYSTERY = V.theme === 'mystery';
V.series ||= `The Fantastical Logic Grid ${MYSTERY ? 'Tap-and-Solve Case Files' : `Tap-and-Solve ${THEME.name} Puzzle Files`}`;
V.title ||= `${MYSTERY ? 'Tap-and-Solve Case Files' : `Tap-and-Solve ${THEME.name} Puzzle Files`}, Volume ${vol}`;
V.subtitle ||= `${V.count} Interactive Logic Grid Puzzle Stories with Tap-to-Check Answers and Step-by-Step Hints`;
// Other stores refuse listings that name Amazon or Kindle.
if (/\b(kindle|amazon|kdp)\b/i.test(`${V.title} ${V.subtitle} ${V.series}`)) throw new Error('Leave Kindle, Amazon and KDP out of a wide ebook\'s title, subtitle and series name.');

export const BOOK = {
  title: `The Fantastical Logic Grid: ${V.title}`,
  author: 'Bobby Taylor',
  site: 'thelogicgrid.com',
  lang: 'en-US',
};
const slug = `the-fantastical-logic-grid-${V.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

// The level ladder: share of the book at each level (the casebook's mix).
const LADDER = [['easy', 0.2], ['medium', 0.25], ['hard', 0.25], ['expert', 0.2], ['mensa', 0.1]];
const RANKS = MYSTERY
  ? { easy: 'Rookie', medium: 'Detective', hard: 'Inspector', expert: 'Chief Inspector', mensa: 'Cold Case' }
  : Object.fromEntries(LADDER.map(([t]) => [t, TIERS[t].name]));
const ladder = (() => {
  const out = LADDER.map(([t, f]) => [t, Math.floor(V.count * f)]);
  let left = V.count - out.reduce((s, [, n]) => s + n, 0);
  for (let i = 1; left > 0; i = (i + 1) % out.length, left--) out[i][1]++;
  return out;
})();

// ---------------------------------------------------------------- used stories
const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
const storyFile = join(here, 'story-ids.json');
const record = readJson(storyFile, { volumes: {} });
const used = new Set();
for (const [v, r] of Object.entries(record.volumes)) if (Number(v) !== vol) r.storyIds.forEach((id) => used.add(id));
// Every other book and pack: any storyIds list anywhere in their records.
const addAll = (v) => { if (Array.isArray(v)) v.forEach((id) => typeof id === 'string' && used.add(id)); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, y]) => (k === 'storyIds' || typeof y === 'object' ? addAll(y) : null)); };
for (const f of ['media/kindle/story-ids.json', 'media/casebook/story-ids.json', 'media/christmas-book/story-ids.json', 'media/sample-pack/story-ids.json', 'media/packs/story-ids.json']) addAll(readJson(join(root, f), {}));
addAll(readJson('/mnt/project-files/sample-pack/story-ids.json', {}));
// The website's daily and weekly puzzles (scripts/seo.mjs), two years ahead:
// only days in this volume's theme matter, so only those are built.
{
  const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const DAILY_TIERS = ['hard', 'easy', 'medium', 'basic', 'easy', 'medium', 'hard'];
  const mine = THEMES.findIndex((t) => t.id === V.theme);
  const n = THEMES.length;
  let count = 0;
  for (let d = '2026-10-25', i = 0; d <= `${V.year + 2}-12-31`; d = addDays(d, 1), i++) {
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (d >= '2026-11-02' && wd === 1 && (i + 3) % n === mine) {
      used.add(generatePuzzle({ difficulty: 'expert', theme: V.theme, seed: `weekly-${d}` }).story.id); count++;
    }
    if (i % n === mine) {
      const difficulty = DAILY_TIERS[wd];
      used.add(generatePuzzle({ difficulty, theme: V.theme, ...houseDailyOptions(d, difficulty), seed: `daily-${d}` }).story.id); count++;
    }
  }
  console.log(`Skipping ${used.size} stories already used (${count} from the website's daily chain).`);
}

// ---------------------------------------------------------------- cases
const topics = getTopics(V.theme).filter((t) => t.id !== 'any');
const cases = [];
const titles = new Set();
const parts = new Set();
const asides = new Set();
const AWKWARD = /\b(Haunted|Spooky|Phantom|Ghostly|Whispering) Ghost\b|\bEmpty\b|Moonless Lost|Lost Pianist|Quiet Twin/;
let k = 0;
for (const [tier, count] of ladder) {
  for (let j = 0; j < count; j++, k++) {
    const topic = topics[(k * 5) % topics.length];
    const score = (q) => (AWKWARD.test(q.title) ? 0 : 4) + (['o', 'i'].every((x) => !parts.has(`${topic.id}|${x}${q.story.parts[x]}`)) ? 2 : 0) + (parts.has(`${topic.id}|m${q.story.parts.m}`) ? 0 : 1);
    let p = null;
    let best = -1;
    for (let tries = 0; tries < 120 && best < 7; tries++) {
      const q = generatePuzzle({ theme: V.theme, topic: topic.id, difficulty: tier, seed: `${V.seed}-${k}${tries ? `-${tries}` : ''}`, usedStories: [...used] });
      if (used.has(q.story.id) || titles.has(q.title)) continue;
      const sc = score(q);
      if (sc > best) { p = q; best = sc; }
    }
    if (!p) throw new Error(`Could not find a new story for case ${k + 1}.`);
    if (topic.id === 'missing') { const fix = p.title.replace(/^The (Empty|Last|Moonless Lost|Moonless) /, 'The Vanished '); if (fix !== p.title && !titles.has(fix)) p.title = fix; }
    for (const x of ['o', 'i', 'm']) parts.add(`${topic.id}|${x}${p.story.parts[x]}`);
    used.add(p.story.id);
    titles.add(p.title);
    const paras = p.story.paragraphs.slice();
    const lines = paras[0].split(/(?<=[.!?]) (?=[A-Z])/);
    paras[0] = lines.filter((x, i) => i < 2 || !asides.has(x)).join(' ');
    lines.forEach((x) => asides.add(x));
    cases.push({ n: k + 1, tier, rank: RANKS[tier], topic: topic.name, topicId: topic.id, p, paras, hints: hintTrail(p) });
    process.stdout.write(`\rCase ${k + 1}: ${p.title.padEnd(40)}`);
  }
}
console.log(`\n${cases.length} cases written.`);
const chapter = chapterMaker({ cases, mystery: MYSTERY });


const year = V.year;
const rankRows = ladder.map(([t, n]) => `<tr><td>${x(RANKS[t])}</td><td>${dots(t)}</td><td>${x(TIERS[t].summary)}</td><td>${n}</td></tr>`).join('');
const FRONT = {
  'title.xhtml': xhtml(BOOK.title, `<section class="title-page" id="title">
<p class="kicker">The Fantastical Logic Grid</p>
<h1>${x(V.title.replace(/, Volume \d+$/, ''))}</h1>
${/Volume \d+$/.test(V.title) ? `<p class="center">Volume ${vol}</p>` : ''}
<p class="sub">${x(V.subtitle)}</p>
<p class="by">${x(BOOK.author)}</p>
</section>`, 'frontmatter'),
  'copyright.xhtml': xhtml('Copyright', `<section id="copyright">
<p class="small">${x(BOOK.title)}</p>
<p class="small">Copyright © ${year} ${x(BOOK.author)}. All rights reserved.</p>
<p class="small">No part of this book may be copied, reproduced, shared or stored in any form, or used to train artificial intelligence, without written permission from the author, except for short quotations in reviews.</p>
<p class="small">The stories, people and places in this book are made up. Any likeness to real people or events is a coincidence.</p>
<p class="small">The puzzles were built with The Fantastical Logic Grid puzzle engine. Every story in this book is new and is not used anywhere else. Every puzzle has exactly one solution, and it can be reached by logic alone, without guessing.</p>
<p class="small">The Fantastical Logic Grid and The Logic Grid are trademarks of ${x(BOOK.author)}.</p>
<p class="small">First edition, ${year}. Independently published.</p>
</section>`, 'frontmatter'),
  'howto.xhtml': xhtml('How this book works', `<section id="howto">
<h1>How this book works</h1>
<p>${MYSTERY ? 'Every case' : 'Every puzzle'} in this book is a short story with a few groups of things, such as people, places and times, and a list of clues. Every clue is true. Use them to work out which things go together, then tap to check your answer.</p>
<h2>Tap, don't flip</h2>
<p>This is an interactive book: the underlined words are buttons. Under every ${MYSTERY ? 'case' : 'puzzle'} you will find:</p>
<div class="box">
<p><b>✔ Check my answer.</b> Tap the answer you think is right. The book tells you if you got it, and if not, lets you try again.</p>
<p><b>? Give me a hint.</b> One small breakthrough at a time, straight from the game's own hint engine. Stop as soon as you are unstuck.</p>
<p><b>★ Show the solution.</b> The full answer table and how the story ends.</p>
</div>
<p>To come back from a hint or an answer page, tap <b>Back to the ${MYSTERY ? 'case' : 'puzzle'}</b> (or use your reader's Back button). <b>Contents</b> is always one tap away.</p>
<h2>How to solve a logic grid</h2>
<p>Each thing in a group goes with exactly one thing in every other group. No two people share a place, no two share a time, and so on. Most solvers keep track on a grid like this one (paper, a notebook or a sticky note all work):</p>
<table><tr><th></th><th>Attic</th><th>Cellar</th><th>Library</th></tr>
<tr><th>Ada</th><td>X</td><td>O</td><td>X</td></tr>
<tr><th>Ben</th><td></td><td>X</td><td></td></tr>
<tr><th>Cy</th><td></td><td>X</td><td></td></tr></table>
<p>Mark <b>X</b> when a clue says two things do not go together and <b>O</b> when they do. As soon as you place an O, the rest of its row and column are X. When a row has one empty square left, that square is the O.</p>
<p>Facts carry across: if Ada was in the Cellar, and whoever was in the Cellar arrived at 9:00, then Ada arrived at 9:00 too.</p>
<h2>The levels</h2>
<table><thead><tr><th>Level</th><th>Difficulty</th><th>What to expect</th><th>Count</th></tr></thead><tbody>${rankRows}</tbody></table>
<p>${MYSTERY ? 'Start with the Rookie files and work up to the Cold Cases at the end.' : 'Start at the beginning and work your way up.'} Ready? <a href="${file(cases[0])}#c1">Go to No. 1</a>.</p>
</section>`, 'frontmatter'),
  'contents.xhtml': xhtml('Contents', `<section id="contents">
<h1>Contents</h1>
<p><a href="howto.xhtml#howto">How this book works</a></p>
${ladder.map(([t]) => `<h2>${x(RANKS[t])} ${dots(t)}</h2>${cases.filter((c) => c.tier === t).map((c) => `<p><a href="${file(c)}#c${c.n}">No. ${c.n}. ${x(c.p.title)}</a></p>`).join('')}`).join('\n')}
<p><a href="end.xhtml#end">More puzzles</a></p>
</section>`, 'frontmatter'),
};
const END = xhtml('More puzzles', `<section id="end">
<h1>${MYSTERY ? 'The investigation continues' : 'More puzzles'}</h1>
<p>You made it to the end of the book. Well done!</p>
<p>A new free logic grid ${MYSTERY ? 'mystery' : 'puzzle'} is waiting every day at <a href="https://${BOOK.site}/daily/">${BOOK.site}</a>, with a real tap-to-mark grid, a streak to keep and friends to race. It plays in any web browser on a computer, tablet or phone.</p>
<h2>Enjoyed this book?</h2>
<p>A short review helps other puzzle fans find it, and it helps make the next volume even better. Thank you!</p>
<p><a href="contents.xhtml#contents">☰ Back to Contents</a></p>
</section>`, 'backmatter');

// ---------------------------------------------------------------- package
const out = join(here, 'out', `vol-${vol}`);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const files = { ...FRONT, ...Object.fromEntries(cases.map((c) => [file(c), chapter(c)])), 'end.xhtml': END };
const spine = ['title.xhtml', 'copyright.xhtml', 'howto.xhtml', 'contents.xhtml', ...cases.map(file), 'end.xhtml'];
const description = `${V.count} brand-new interactive logic grid ${MYSTERY ? 'mysteries' : 'puzzles'}: tap to check your answer, tap for step-by-step hints, tap for the solution.`;
const epub = join(out, `${slug}.epub`);
writeEpub({
  path: epub, files, spine, css: CSS,
  title: BOOK.title, author: BOOK.author, year, description,
  uidSeed: `flg-ebook|${vol}|${V.seed}`, series: V.series, position: vol,
  toc: [
    { label: 'How this book works', href: 'howto.xhtml#howto' },
    ...ladder.map(([t]) => { const list = cases.filter((c) => c.tier === t); return { label: RANKS[t], href: `${file(list[0])}#c${list[0].n}`, children: list.map((c) => ({ label: `No. ${c.n}. ${c.p.title}`, href: `${file(c)}#c${c.n}` })) }; }),
    { label: 'More puzzles', href: 'end.xhtml#end' },
  ],
  landmarks: { toc: 'contents.xhtml#contents', start: 'howto.xhtml#howto' },
});
const bytes = statSync(epub).size;
console.log(`EPUB: ${(bytes / 1048576).toFixed(2)} MB, ${spine.length} files.`);

// One long page to read the book in a browser (links work the same way).
const previewBody = [...Object.values(FRONT), ...cases.map(chapter), END]
  .map((s) => s.replace(/^[\s\S]*?<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, ''))
  .join('\n<hr/>\n')
  .replace(/href="[a-z0-9]+\.xhtml#/g, 'href="#');
writeFileSync(join(out, 'preview.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${x(BOOK.title)} (preview)</title><style>${CSS.replace('@charset "UTF-8";', '')}body{max-width:34em;margin:0 auto;padding:1em}section.sec{border-top:2px dashed #bbb;padding-top:1em;margin-top:2em}</style></head><body>${previewBody}</body></html>`);

// ---------------------------------------------------------------- cover
// Cover: JPEG, 1600 x 2560 pixels, RGB (inside every store's limits).
let coverOk = false;
if (!argv.includes('--no-cover')) {
  const fontFile = (pkg, f) => join(root, 'node_modules', '@fontsource', pkg, 'files', f);
  const face = (family, pkg, w, f) => (existsSync(fontFile(pkg, f)) ? `@font-face{font-family:"${family}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(fontFile(pkg, f)).toString('base64')}) format('woff2')}` : '');
  const FONTS = [face('Atkinson Hyperlegible', 'atkinson-hyperlegible', 700, 'atkinson-hyperlegible-latin-700-normal.woff2'), face('Cinzel', 'cinzel', 700, 'cinzel-latin-700-normal.woff2'), face('Cinzel', 'cinzel', 400, 'cinzel-latin-400-normal.woff2')].join('');
  if (!FONTS.includes('Cinzel')) throw new Error('Fonts missing: run npm ci first (or pass --no-cover).');
  const big = V.title.replace(/, Volume \d+$/, '').replace(/^Tap-and-Solve /, '');
  // A phone-shaped card with a tapped answer: what makes this book different.
  const tapCard = `<div class="phone"><div class="scr"><div class="q">Who took the ruby?</div>
<div class="opt">Ada</div><div class="opt hit">Dorian <span>✔ Correct!</span></div><div class="opt">Edith</div><div class="opt">Iris</div>
<div class="hint">? Give me a hint</div></div><div class="finger"></div></div>`;
  const coverHtml = `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box}html,body{margin:0;width:1600px;height:2560px;overflow:hidden}
body{position:relative;font-family:"Atkinson Hyperlegible",Arial,sans-serif;color:#efe6cf;background:radial-gradient(ellipse at 70% 35%,#2b3550 0,#1a2033 45%,#0f1320 100%);text-align:center}
.gridbg{position:absolute;inset:0;background-image:linear-gradient(rgba(217,180,90,.08) 2px,transparent 2px),linear-gradient(90deg,rgba(217,180,90,.08) 2px,transparent 2px);background-size:96px 96px}
.brand{position:relative;margin-top:150px;font-family:Cinzel,serif;letter-spacing:.28em;font-size:62px;color:#d9b45a}
.tap{position:relative;margin-top:60px;font-family:Cinzel,serif;font-size:84px;letter-spacing:.16em;color:#efe6cf}
h1{position:relative;font-family:Cinzel,serif;font-weight:700;color:#f3d27a;font-size:${big.length > 12 ? 170 : 230}px;line-height:1;margin:20px 60px 0;letter-spacing:.03em;text-shadow:0 6px 0 #0008}
.vol{position:relative;font-family:Cinzel,serif;font-size:72px;letter-spacing:.2em;color:#d9b45a;margin-top:30px}
.rule{position:relative;width:700px;border:0;border-top:7px double #d9b45a;margin:46px auto}
.sub{position:relative;font-size:58px;line-height:1.3;margin:0 150px}
.phone{position:relative;margin:70px auto 0;width:600px;height:820px;border-radius:70px;background:#0b0e18;border:10px solid #d9b45a;box-shadow:0 30px 70px #000c;padding:50px 38px}
.scr{background:#fbf7ec;border-radius:30px;height:100%;padding:44px 40px;color:#1a1a1a;text-align:left;font-size:44px}
.q{font-family:Cinzel,serif;font-weight:700;font-size:46px;margin-bottom:30px}
.opt{border-bottom:3px solid #c9c1ab;padding:22px 6px;text-decoration:underline;text-decoration-color:#8a7a4a}
.opt.hit{background:#e5f2dd;border-radius:14px;font-weight:700}
.opt.hit span{float:right;color:#2f7a2a;text-decoration:none}
.hint{margin-top:28px;color:#5b3b7a;text-decoration:underline}
.finger{position:absolute;right:-70px;top:330px;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,#f3d27a 0 22%,rgba(243,210,122,.35) 23% 48%,rgba(243,210,122,.12) 49% 70%,transparent 71%)}
.badges{position:relative;display:flex;justify-content:center;gap:34px;margin-top:60px;font-size:46px}
.badges span{border:4px solid #d9b45a;border-radius:99px;padding:12px 34px;color:#f3d27a}
.sky{position:absolute;left:0;right:0;bottom:0;height:289px;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 50%)}
.sky svg{display:block;width:100%;height:100%}
.author{position:relative;margin-top:56px;font-family:Cinzel,serif;font-size:76px;letter-spacing:.22em;color:#efe6cf;text-shadow:0 4px 12px #000}
</style></head><body><div class="gridbg"></div>
${MYSTERY && SCENE_TOPICS.includes('whodunit') ? `<div class="sky">${scene('whodunit', { id: 'sky' })}</div>` : ''}
<div class="brand">THE FANTASTICAL LOGIC GRID</div>
<div class="tap">TAP · AND · SOLVE</div>
<h1>${x(big.toUpperCase())}</h1>
${/Volume \d+$/.test(V.title) ? `<div class="vol">VOLUME ${vol}</div>` : ''}
<hr class="rule">
<div class="sub">${V.count} interactive logic grid ${MYSTERY ? 'mysteries' : 'puzzles'} with tap-to-check answers and step-by-step hints</div>
${tapCard}
<div class="badges"><span>Easy to Expert</span><span>Hints</span><span>No Guessing</span></div>
<div class="author">${x(BOOK.author.toUpperCase())}</div>
</body></html>`;
  writeFileSync(join(out, 'cover.html'), coverHtml);
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: 1600, height: 2560 } });
  await tab.setContent(coverHtml, { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: join(out, 'cover.jpg'), type: 'jpeg', quality: 92 });
  await browser.close();
  coverOk = true;
  console.log('Cover: 1600 x 2560 JPEG.');
}

// ---------------------------------------------------------------- record
// What a sale earns at each ebook store (admin/channels-data.js, the same
// numbers admin > Editions > Ebook stores shows).
const stores = Object.fromEntries(storesOf('ebooks').map((s) => [s.id, { name: s.name, keeps: s.keeps, perSale: +earning(s.id, V.price).toFixed(2) }]));
const book = {
  volume: vol, title: BOOK.title, series: V.series, subtitle: V.subtitle, made: new Date().toISOString().slice(0, 10),
  theme: V.theme, caseCount: cases.length, ladder: Object.fromEntries(ladder.map(([t, n]) => [RANKS[t], n])),
  epub: { file: `${slug}.epub`, bytes, megabytes: +(bytes / 1048576).toFixed(2) },
  cover: coverOk ? { file: 'cover.jpg', width: 1600, height: 2560 } : null,
  price: V.price, stores,
  cases: cases.map((c) => ({ n: c.n, title: c.p.title, topic: c.topic, level: c.rank, tier: c.tier, size: `${c.p.categories.length}x${c.p.categories[0].items.length}`, clues: c.p.clues.length, hints: c.hints.length, story: c.p.story.id })),
};
writeFileSync(join(out, 'book.json'), `${JSON.stringify(book, null, 2)}\n`);
const TEST = argv.includes('--test');
if (!TEST) record.volumes[vol] = { seed: V.seed, made: book.made, title: BOOK.title, storyIds: cases.map((c) => c.p.story.id) };
if (!TEST) {
  writeFileSync(storyFile, `${JSON.stringify(record, null, 2)}\n`);
  volumes.volumes[vol] = { ...V, built: { made: book.made, cases: cases.length, megabytes: book.epub.megabytes } };
  writeFileSync(volFile, `${JSON.stringify(volumes, null, 2)}\n`);
} else console.log('Test build: story-ids.json and volumes.json left as they were.');
console.log(`At $${V.price}: ${Object.values(stores).map((s) => `${s.name} $${s.perSale.toFixed(2)}`).join(', ')} a sale.`);
console.log(`Done: ${out}`);
