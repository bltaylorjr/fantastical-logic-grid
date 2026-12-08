// The Fantastical Logic Grid Christmas Puzzle Book: a print-on-demand
// paperback for Amazon KDP, made from the game's own puzzle engine.
//
//   node media/christmas-book/make-christmas-book.mjs
//
// Writes media/christmas-book/out/ (gitignored):
//   interior.pdf     8.5 x 11 in, no bleed, black ink, KDP margins
//   cover.pdf        full wrap (back, spine, front), 0.125 in bleed, color,
//                    sized from the interior's page count on white paper
//   cover-front.png  the front panel, for ads and the website
//   cover-guides.png the whole wrap with safe areas and the barcode box
//   interior.html, cover.html, book.json (page count, spine, cost, royalty)
// and writes media/christmas-book/story-ids.json (every story the book used).
//
// 100 hand-written Christmas stories (stories.mjs, stories-2.mjs), each its
// own custom world: the engine writes the clues and proves one answer.
// Layout follows the Mystery Casebook (media/casebook): two-page spread per
// puzzle, story and clues on the left, grid, blank match table and notes on
// the right. The interior is black ink with no illustrations; the cover is
// color, drawn in art.mjs.
//
// Needs: npm ci (fonts), npm i --no-save @fontsource/playfair-display
// @fontsource/mountains-of-christmas @fontsource/source-sans-3 (plain zero, not
// slashed: Bobby 2026-12-05), Playwright's Chromium, pip install pypdf.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { printerFromEnv, padPdf, spineFor } from '../editions/printers.mjs';
import { STORIES } from './stories.mjs';
import { STORIES_2 } from './stories-2.mjs';
import { motif, star, flake, holly, C } from './art.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { generateVerifiedPuzzle: generatePuzzle } = await imp('engine/src/index.js');
const { checkCustom } = await imp('engine/src/classroom.js');
const { esc, gridTable } = await imp('scripts/worksheet.mjs');
const { printingCost, royalty } = await imp('admin/kdp-calc.js');

export const BOOK = {
  title: 'The Fantastical Logic Grid Christmas Puzzle Book',
  subtitle: '100 Brand-New Holiday Story Logic Puzzles with Answer Key',
  author: 'Bobby Taylor',
  site: 'thelogicgrid.com',
  year: 2026,
  seed: 'christmas-1-2026-12',
  trim: [8.5, 11],
  price: 14.99,
};
const LEVELS = {
  easy: { name: 'Snowflake', stars: 1, about: '3 categories, 4 items. Gentle warm-ups with simple clues.' },
  medium: { name: 'Candy Cane', stars: 2, about: '4 categories, 4 items. Adds “more or less” clues and ordered lists.' },
  hard: { name: 'Nutcracker', stars: 3, about: '4 categories, 5 items. Longer chains and “one of each” clues.' },
  expert: { name: 'North Star', stars: 4, about: '5 categories, 5 items. Bigger grids and “if/then” clues.' },
};

// ---------------------------------------------------------------- puzzles
const stories = [...STORIES, ...STORIES_2];
const order = ['easy', 'medium', 'hard', 'expert'];
stories.sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier)); // stable: keeps written order inside a level
const puzzles = [];
const titles = new Set();
const ids = new Set();
for (const [i, s] of stories.entries()) {
  const c = checkCustom(s.def);
  if (c.errors) throw new Error(`${s.def.title}: ${c.errors.join(' ')}`);
  if (titles.has(c.value.title)) throw new Error(`Two stories are called "${c.value.title}".`);
  titles.add(c.value.title);
  // A few seeds per story, so every puzzle meets its level.
  let p = null;
  for (let t = 0; t < 8 && !p?.stats.meetsTier; t++) p = generatePuzzle({ custom: c.value, difficulty: s.tier, categories: s.size[0], items: s.size[1], seed: `${BOOK.seed}-${i + 1}${t ? `-${t}` : ''}`, timeLimitMs: 60000 });
  if (!p.stats.meetsTier) console.warn(`Puzzle ${i + 1} (${p.title}) is easier than its level.`);
  if (ids.has(p.story.id)) throw new Error(`Story id repeated: ${p.story.id}`);
  ids.add(p.story.id);
  puzzles.push({ n: i + 1, tier: s.tier, p });
}
console.log(`${puzzles.length} puzzles: ${order.map((t) => `${puzzles.filter((x) => x.tier === t).length} ${LEVELS[t].name}`).join(', ')}.`);

// ---------------------------------------------------------------- fonts
const fontFile = (pkg, f) => join(root, 'node_modules', '@fontsource', pkg, 'files', f);
const face = (family, pkg, w, f, style = 'normal') => {
  if (!existsSync(fontFile(pkg, f))) throw new Error(`Font missing: ${pkg}/${f}. Run npm ci and the npm i in the header.`);
  return `@font-face{font-family:"${family}";font-weight:${w};font-style:${style};src:url(data:font/woff2;base64,${readFileSync(fontFile(pkg, f)).toString('base64')}) format('woff2')}`;
};
const FONTS = [
  face('Source Sans 3', 'source-sans-3', 400, 'source-sans-3-latin-400-normal.woff2'),
  face('Source Sans 3', 'source-sans-3', 700, 'source-sans-3-latin-700-normal.woff2'),
  face('Source Sans 3', 'source-sans-3', 400, 'source-sans-3-latin-400-italic.woff2', 'italic'),
  face('Playfair Display', 'playfair-display', 400, 'playfair-display-latin-400-normal.woff2'),
  face('Playfair Display', 'playfair-display', 700, 'playfair-display-latin-700-normal.woff2'),
  face('Playfair Display', 'playfair-display', 900, 'playfair-display-latin-900-normal.woff2'),
  face('Playfair Display', 'playfair-display', 400, 'playfair-display-latin-400-italic.woff2', 'italic'),
  face('Mountains of Christmas', 'mountains-of-christmas', 700, 'mountains-of-christmas-latin-700-normal.woff2'),
].join('');

const no = (n) => String(n).padStart(3, '0');
// Stars drawn as SVG (the text fonts have no star glyph, and a fallback font would be a Type 3 font in the PDF).
const starSvg = (on) => `<svg viewBox="0 0 20 20" width="10" height="10" style="vertical-align:-1px;margin-right:1px">${star(10, 10.6, 9.4, on ? '#111' : 'none').replace('/>', on ? '/>' : ' stroke="#111" stroke-width="1.4"/>')}</svg>`;
const stars = (tier) => `<span class="stars" aria-label="${LEVELS[tier].stars} of 4">${Array.from({ length: 4 }, (_, i) => starSvg(i < LEVELS[tier].stars)).join('')}</span>`;

// ---------------------------------------------------------------- interior
const CSS = `${FONTS}
@page{size:8.5in 11in;margin:0}
*{box-sizing:border-box}
html{font-family:"Source Sans 3",Arial,sans-serif;font-size:11pt;line-height:1.4;color:#111}
body{margin:0}
.page{width:8.5in;height:11in;padding:.6in .5in .8in .75in;position:relative;overflow:hidden;break-after:page;display:flex;flex-direction:column}
.page.even{padding-left:.5in;padding-right:.75in}
.page:last-child{break-after:auto}
.folio{position:absolute;bottom:.4in;font-size:9pt;color:#333}
.odd .folio{right:.5in}.even .folio{left:.5in}
.folio .run{font-family:"Playfair Display",serif;font-style:italic;font-size:8.5pt;margin:0 .7em}
h1,h2,h3,.pf{font-family:"Playfair Display",Georgia,serif}
h1{font-size:21pt;line-height:1.12;margin:.08in 0 .1in;font-weight:700}
h2{font-size:11.5pt;margin:.14in 0 .06in;padding-bottom:2px;border-bottom:1.2px solid #111;font-weight:700}
p{margin:0 0 .5em}
.head{display:flex;justify-content:space-between;align-items:baseline;border-top:3px double #111;border-bottom:1px solid #111;padding:4px 0 3px;font-size:9pt}
.head b{font-family:"Playfair Display",serif;font-size:11pt}
.stars{letter-spacing:.1em;font-size:10pt}
.story p:first-child::first-letter{font-family:"Playfair Display",serif;font-weight:700;font-size:2.7em;float:left;line-height:.88;margin:.05em .07em 0 0}
.goal{font-weight:700}
ol{margin:0;padding-left:1.8em}
.clues li{margin:0 0 .26em;padding-left:.15em}
.qs li{margin:0 0 .45em}
.qs .ans{display:inline-block;border-bottom:1px solid #555;width:2.3in;margin-left:.4em;height:1em;vertical-align:baseline}
.lgrid{border-collapse:collapse;font-size:8.5pt;margin:0 auto}
.lgrid th,.lgrid td{padding:0;text-align:center;vertical-align:middle}
.lgrid td{width:.27in;height:.27in;border:.9px solid #444}
.lgrid .corner{border:0}
.lgrid .cat{padding:3px 4px;font-family:"Playfair Display",serif;font-weight:700;font-size:8.5pt;background:#e8e8e8;border:.9px solid #444}
.lgrid thead .item{height:1.2in;vertical-align:bottom;padding:4px 1px;border:.9px solid #444}
.lgrid thead .item span,.lgrid .side span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid tbody .item{text-align:right;padding:0 6px;white-space:nowrap;border:.9px solid #444}
.lgrid td.l{border-left:2.2px solid #111}
.lgrid tr.t>*{border-top:2.2px solid #111}
.gridbox{flex:none;display:flex;justify-content:center;margin-top:.08in}
.help{font-size:8.5pt;color:#333;text-align:center;margin:.06in 0 0}
table.match{border-collapse:collapse;width:100%;font-size:9.5pt;flex:none}
table.match th{background:#e8e8e8;font-family:"Playfair Display",serif;font-size:9.5pt;border:1px solid #444;padding:3px 6px;text-align:left}
table.match td{border:1px solid #444;height:.3in;padding:0 6px}
table.match td.who{font-weight:700;width:1.3in}
.notes{flex:1;margin-top:.14in;border:1px solid #777;border-radius:4px;padding:.06in .15in;min-height:.7in;
  background:repeating-linear-gradient(to bottom,transparent 0,transparent .3in,#a5a5a5 .3in,#a5a5a5 calc(.3in + .7px));background-origin:content-box;background-clip:content-box}
.notes .lab{font-family:"Playfair Display",serif;font-style:italic;font-size:9pt;background:#fff;display:inline-block;padding-right:6px}
.tick{display:inline-block;width:.13in;height:.13in;border:1.2px solid #111;vertical-align:-2px;margin-right:5px}
.done{display:flex;justify-content:space-between;margin-top:.1in;font-size:9pt}
/* front and back matter */
.title{justify-content:center;align-items:center;text-align:center}
.title .brand{font-family:"Playfair Display",serif;letter-spacing:.25em;font-size:11pt;text-transform:uppercase}
.title h1{font-size:40pt;line-height:1.05;margin:.15in 0 .05in}
.title .script{font-family:"Mountains of Christmas",serif;font-size:30pt;margin:.05in 0}
.title .sub{font-size:13pt;max-width:5.2in;margin:.12in auto}
.title .by{font-family:"Playfair Display",serif;font-size:14pt;letter-spacing:.14em;margin-top:.6in;text-transform:uppercase}
.rule{width:2.4in;border:0;border-top:3px double #111;margin:.18in auto}
.small{font-size:8.5pt;color:#333}
.copy{justify-content:flex-end}
table.list{border-collapse:collapse;width:100%;font-size:.86em}
table.list th,table.list td{border-bottom:.6px solid #999;padding:1.3px 4px;text-align:left}
table.toc{font-size:8.4pt;line-height:1.18}
table.toc td,table.toc th{padding:.6px 4px}
table.list th{font-family:"Playfair Display",serif;border-bottom:1.2px solid #111}
table.list td.r,table.list th.r{text-align:right}
.box{border:1.2px solid #111;border-radius:4px;padding:.1in .15in;margin:.12in 0}
.ex{border-collapse:collapse;font-size:8.5pt;margin:.05in auto .12in}
.ex td,.ex th{border:.9px solid #444;width:.3in;height:.3in;text-align:center;padding:0}
.ex th{background:#e8e8e8;font-weight:400;padding:0 5px;width:auto;height:auto}
.ex .o{font-weight:700}
dl.types{margin:0}
dl.types dt{font-weight:700;margin-top:.45em}
dl.types dd{margin:0 0 0 1em}
dl.types dd i{color:#333}
.divider{justify-content:center;align-items:center;text-align:center}
.divider h1{font-size:34pt}
.cols{columns:2;column-gap:.3in}
.cols table.list{break-inside:auto}
/* answer keys */
.keys{display:grid;grid-template-columns:1fr 1fr;column-gap:.25in;align-content:start}
.key{break-inside:avoid;margin:0 0 .12in;padding-bottom:.06in;border-bottom:1px solid #bbb}
.key h3{margin:0 0 .04in;font-size:9.5pt;font-family:"Playfair Display",serif}
.key table{border-collapse:collapse;font-size:7.6pt;width:100%}
.key th,.key td{border:.6px solid #888;padding:1px 3px;text-align:left}
.key thead th{background:#e8e8e8}
.key .qa{font-size:7.8pt;margin:.03in 0 0;line-height:1.3}
`;

const page = (cls, inner, run = '') => `<section class="page ${cls}" data-run="${esc(run)}">${inner}<div class="folio"></div></section>`;

function front() {
  const out = [];
  out.push(page('title nofolio', `<div class="brand">The Fantastical Logic Grid</div><hr class="rule">
<div class="script">Christmas</div><h1>Logic Puzzle<br>Book</h1><hr class="rule">
<div class="sub">${puzzles.length} brand-new holiday story puzzles, from gentle warm-ups to brain-busters, with a full answer key</div>
<div class="by">${esc(BOOK.author)}</div>`));
  out.push(page('copy nofolio', `<p class="pf" style="font-size:12pt">${esc(BOOK.title)}</p>
<p>Copyright © ${BOOK.year} ${esc(BOOK.author)}. All rights reserved.</p>
<p class="small">No part of this book may be copied, reproduced, shared or stored in any form, or used to train artificial intelligence, without written permission from the author, except for short quotations in reviews. The buyer may copy puzzle pages for their own personal or single-classroom use.</p>
<p class="small">The stories, people and places in this book are made up. Any likeness to real people or events is a coincidence.</p>
<p class="small">The puzzles were built with The Fantastical Logic Grid puzzle engine. Every story in this book was written for it and is not used anywhere else. Every puzzle has exactly one solution, and it can be reached by logic alone, without guessing.</p>
<p class="small">The Fantastical Logic Grid and The Logic Grid are trademarks of ${esc(BOOK.author)}.<br>Play a new puzzle every day at ${BOOK.site}</p>
<p class="small">First edition, ${BOOK.year}. Independently published.</p>`));
  out.push(page('', `<div class="head"><b>Welcome</b><span>Before you begin</span></div>
<h1>Merry Christmas, puzzler!</h1>
<p>Inside this book are ${puzzles.length} little Christmas stories: cookie swaps and sledding races, elves on the night shift, carolers, snowed-in travelers and a reindeer flight school. Each story hides a logic puzzle. Read it, follow the clues and work out who did what.</p>
<h2>How each puzzle works</h2>
<ol>
<li><b>The story</b> sets the scene and names the people, elves or reindeer involved.</li>
<li><b>The clues</b> are all true. Together they lead to exactly one answer.</li>
<li><b>The grid</b> on the facing page lets you mark what you learn, so the clues and grid sit side by side.</li>
<li><b>The match table</b> under the grid is where you write each finished match, one row per person.</li>
<li><b>The notes box</b> is yours for working things out.</li>
<li><b>The questions</b> ask about the answer. Check them in the answer key at the back.</li>
</ol>
<h2>Four levels</h2>
<p>The puzzles get harder as you go. Start at the beginning and climb all the way to the North Star.</p>
<table class="list"><thead><tr><th>Level</th><th>Stars</th><th>What to expect</th><th class="r">Puzzles</th></tr></thead><tbody>
${order.map((t) => `<tr><td>${LEVELS[t].name}</td><td>${stars(t)}</td><td>${LEVELS[t].about}</td><td class="r">${puzzles.filter((x) => x.tier === t).length}</td></tr>`).join('')}</tbody></table>
<div class="box"><b>Stuck?</b> Every puzzle can be solved without guessing. Go back over each clue, especially the ones you have not used yet, and look for a row or column with only one empty square left. For more practice, a new free puzzle is waiting every day at <b>${BOOK.site}</b>.</div>`, 'Welcome'));
  out.push(page('', `<div class="head"><b>How to solve</b><span>The grid, step by step</span></div>
<h1>How to solve a logic grid</h1>
<p>Each puzzle has a few groups of things, called <b>categories</b>, such as people, cookies and tins. Every item in a category goes with exactly one item in each of the other categories. No two bakers baked the same cookie, no two brought the same tin, and so on.</p>
<h2>The grid</h2>
<table class="ex"><tr><th></th><th>Fudge</th><th>Pie</th><th>Toffee</th></tr>
<tr><th>Ada</th><td>X</td><td class="o">O</td><td>X</td></tr><tr><th>Ben</th><td></td><td>X</td><td></td></tr><tr><th>Cy</th><td></td><td>X</td><td></td></tr></table>
<p>The grid puts every category against every other one. Each small square asks a question: does this row go with this column?</p>
<ul>
<li>Mark <b>X</b> when a clue tells you two things do <b>not</b> go together.</li>
<li>Mark <b>O</b> when you know they <b>do</b>.</li>
<li>Each row and column of a block has exactly one O. As soon as you place an O, put X in every other square of its row and column in that block.</li>
<li>When a row or column has only one square left without an X, that square must be the O.</li>
</ul>
<p>In the example, a clue said Ada made the pie. That one O gives four X marks at once.</p>
<h2>Carry facts across the grid</h2>
<p>A fact in one block often settles a square in another. If Ada made the pie, and whoever made the pie brought the red tin, then Ada brought the red tin. If Ada made the pie and Ben did not bring the red tin, then Ben did not make the pie. Spotting these links is the heart of every puzzle.</p>
<h2>A good routine</h2>
<ol>
<li>Read the story and the clues once, all the way through.</li>
<li>Mark the simple clues first: “is” and “is not” facts go straight into the grid.</li>
<li>Go round the clues again and again. A clue that told you nothing at first often tells you a lot later.</li>
<li>Check every block for rows and columns with one empty square left.</li>
<li>Write each finished match in the match table, answer the questions, then check the answer key.</li>
</ol>
<p class="small">Tip: solve in pencil. Even Santa checks his list twice.</p>`, 'How to solve'));
  out.push(page('', `<div class="head"><b>Clue guide</b><span>Clue types you will meet</span></div>
<h1>A guide to the clues</h1>
<p>Clues come in a few shapes. Learn to spot them and every puzzle gets easier. The names in these examples are made up, so they will not spoil any puzzle.</p>
<dl class="types">
<dt>It is</dt><dd>Two things go together. Mark an O. <i>“Mabel baked the fudge.”</i></dd>
<dt>It is not</dt><dd>Two things do not go together. Mark an X. <i>“The elf in the red hat did not build the yo-yo.”</i></dd>
<dt>Neither / nor</dt><dd>Two people are both ruled out of something. <i>“Neither Otto nor the elf with the blue sack built the kite.”</i> This also tells you Otto does not have the blue sack.</dd>
<dt>Either / or</dt><dd>One of two things is true, but not both. <i>“Rosa either sang first or wore the green scarf.”</i></dd>
<dt>One of each</dt><dd>Two people match two things, in some order. <i>“Of Hugo and Ivy, one baked the pie and the other baked the fudge.”</i> Hugo and Ivy are different people, and nobody else baked either one.</dd>
<dt>All different</dt><dd>Things that all belong to different people. <i>“Nell did not bring the gold tin, and neither of them came at 4:00.”</i> Nell, the gold tin and 4:00 belong to three different people.</dd>
<dt>More or less</dt><dd>A comparison along an ordered list, such as times, ages or prices. <i>“Felix arrived earlier than the person with the sled.”</i> Felix cannot be last, and the person with the sled cannot be first.</dd>
<dt>If / then</dt><dd>A fact that only applies in one case. <i>“If Juno skated first, then Theo wore the red hat.”</i> If you ever learn Theo did not wear the red hat, Juno did not skate first.</dd>
</dl>
<div class="box"><b>Order matters.</b> When a list has an order, such as times, days, prices or places in a race, the story tells you which end is which. Read the notes in each story carefully.</div>`, 'Clue guide'));
  const row = (x) => `<tr><td>${x.n}</td><td>${esc(x.p.title)}</td><td class="r" data-pageof="pz-${x.n}"></td></tr>`;
  const half = Math.ceil(puzzles.length / 2);
  for (const [i, part] of [puzzles.slice(0, half), puzzles.slice(half)].entries()) {
    const byLevel = order.map((t) => {
      const list = part.filter((x) => x.tier === t);
      return list.length ? `<tr><th colspan="3">${LEVELS[t].name} ${stars(t)}</th></tr>${list.map(row).join('')}` : '';
    }).join('');
    out.push(page('', `<div class="head"><b>Contents</b><span>${i ? 'Puzzles ' + (half + 1) + ' to ' + puzzles.length : 'Puzzles 1 to ' + half}</span></div>
<table class="list toc" style="margin-top:.08in"><thead><tr><th>No.</th><th>Puzzle</th><th class="r">Page</th></tr></thead><tbody>${byLevel}
${i ? '<tr><td></td><td><b>Answer Key</b></td><td class="r" data-pageof="answers"></td></tr>' : ''}</tbody></table>`, 'Contents'));
  }
  return out;
}

const matchTable = (p) => `<table class="match"><thead><tr>${p.categories.map((c) => `<th>${esc(c.name)}</th>`).join('')}</tr></thead>
<tbody>${p.categories[0].items.map((it) => `<tr><td class="who">${esc(it.label)}</td>${p.categories.slice(1).map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>`;

function puzzlePages(x) {
  const { p } = x;
  const L = LEVELS[x.tier];
  const head = `<div class="head"><b>Puzzle ${x.n}</b><span>${L.name} level</span>${stars(x.tier)}</div>`;
  const paras = p.story.paragraphs;
  const story = paras.map((t, i) => `<p${i === paras.length - 1 ? ' class="goal"' : ''}>${esc(t)}</p>`).join('');
  const left = page('pzl', `${head}
<h1>${esc(p.title)}</h1>
<div class="story">${story}</div>
<h2>The clues</h2><ol class="clues">${p.clues.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ol>
<h2>Questions</h2><ol class="qs">${p.questions.map((q) => `<li>${esc(q.text)}<span class="ans"></span></li>`).join('')}</ol>
<div class="notes"><span class="lab">Notes</span></div>`, `${x.n} · ${p.title}`);
  const right = page('pzr', `${head}
<h2 style="margin-top:.1in">The grid</h2>
<div class="gridbox">${gridTable(p)}</div>
<p class="help">X: these two do not go together. O: they do. One O in each row and column of every block.</p>
<h2>Match table</h2>
${matchTable(p)}
<div class="done"><span>Started: ______________</span><span>Finished: ______________</span><span><span class="tick"></span>Solved without peeking</span></div>
<div class="notes"><span class="lab">Notes</span></div>`, `${x.n} · ${p.title}`);
  return [left.replace('class="page pzl"', `class="page pzl" id="pz-${x.n}"`), right];
}

const keyBlock = (x) => `<div class="key"><h3>${x.n}. ${esc(x.p.title)}</h3>
<table><thead><tr>${x.p.answerKey.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
<tbody>${x.p.answerKey.rows.map((r) => `<tr>${r.map((v, i) => (i ? `<td>${esc(v)}</td>` : `<th>${esc(v)}</th>`)).join('')}</tr>`).join('')}</tbody></table>
<p class="qa">${x.p.answerKey.questions.map((q, i) => `${i + 1}. ${esc(q.answer)}`).join(' &nbsp; ')}<br><i>${esc(x.p.story.ending)}</i></p></div>`;

function back() {
  return [
    page('divider" id="answers', `<h1>Answer Key</h1><hr class="rule"><p>No peeking until the grid is full!</p>`, 'Answer Key'),
    `<template id="keys">${puzzles.map(keyBlock).join('')}</template>`,
    page('more', `<div class="head"><b>More puzzles</b><span>${BOOK.site}</span></div>
<h1>Keep the fun going</h1>
<p>Finished all ${puzzles.length} puzzles? There is a new logic grid puzzle waiting for you every day.</p>
<div class="box"><p class="pf" style="font-size:13pt;margin-bottom:.08in">The Daily Puzzle</p>
<p>A free story logic puzzle every day at <b>${BOOK.site}</b>. Keep a streak going, race the clock and share your score with friends. It plays in any web browser on a computer, tablet or phone.</p></div>
<h2>Also in the game</h2>
<ul><li>Thousands of story worlds: holidays, mysteries, space, fantasy, sports, cooking and more.</li>
<li>Seven levels, from Basic all the way up.</li>
<li>Hints that explain the next step, so you learn as you play.</li>
<li>Free printable puzzles for teachers and parents.</li></ul>
<h2>Enjoyed this book?</h2>
<p>A short review on Amazon helps other puzzle fans find it, and it helps us make the next one even better. Thank you, and Merry Christmas!</p>`, 'More puzzles'),
  ];
}

const pages = [...front(), ...puzzles.flatMap(puzzlePages), ...back()];

const LAYOUT = `
(() => {
  const PAGE_IN = 96;
  // Answer keys flow onto as many two-column pages as they need.
  const tpl = document.getElementById('keys');
  const more = document.querySelector('.page.more');
  const tmp = document.createElement('div');
  tmp.innerHTML = tpl.innerHTML;
  const blocks = [...tmp.children];
  const mk = () => {
    const s = document.createElement('section');
    s.className = 'page keyp'; s.dataset.run = 'Answer Key';
    s.innerHTML = '<div class="head"><b>Answer key</b><span>Matches, answers and endings</span></div><div class="keys" style="margin-top:.1in"></div><div class="folio"></div>';
    more.before(s); return s;
  };
  let cur = mk();
  const limit = (pg) => pg.getBoundingClientRect().top + 11 * PAGE_IN - 0.8 * PAGE_IN;
  for (const b of blocks) {
    const box = cur.querySelector('.keys');
    box.appendChild(b);
    if (b.getBoundingClientRect().bottom > limit(cur) && box.children.length > 1) { b.remove(); cur = mk(); cur.querySelector('.keys').appendChild(b); }
  }
  tpl.remove();
  // Even page count: a notes page at the end if needed.
  let all = [...document.querySelectorAll('.page')];
  if (all.length % 2) {
    const s = document.createElement('section');
    s.className = 'page'; s.dataset.run = 'Notes';
    s.innerHTML = '<div class="head"><b>Notes</b><span>&nbsp;</span></div><div class="notes" style="margin-top:.2in"><span class="lab">Notes</span></div><div class="folio"></div>';
    document.body.appendChild(s);
    all = [...document.querySelectorAll('.page')];
  }
  const where = {};
  const problems = [];
  all.forEach((p, i) => {
    const n = i + 1;
    p.classList.add(n % 2 ? 'odd' : 'even');
    if (p.id) where[p.id] = n;
    if (p.classList.contains('pzl') && n % 2) problems.push('puzzle page ' + p.id + ' starts on an odd page');
    const f = p.querySelector('.folio');
    if (n >= 3 && !p.classList.contains('nofolio') && !p.classList.contains('divider')) {
      const run = p.dataset.run ? '<span class="run">' + p.dataset.run.replace(/[<&]/g, '') + '</span>' : '';
      f.innerHTML = n % 2 ? run + n : n + run;
    }
  });
  document.querySelectorAll('[data-pageof]').forEach((td) => { td.textContent = where[td.dataset.pageof] || ''; });
  // Grids too big for the room shrink to fit, leaving space for the match table and notes.
  for (const box of document.querySelectorAll('.gridbox')) {
    const t = box.querySelector('table');
    const page = box.closest('.page');
    const room = page.clientWidth - parseFloat(getComputedStyle(page).paddingLeft) - parseFloat(getComputedStyle(page).paddingRight);
    const maxH = 5.9 * PAGE_IN;
    const z = Math.min(1, room / t.offsetWidth, maxH / t.offsetHeight);
    if (z < 1) t.style.zoom = z.toFixed(3);
    // Then shrink a little more until the notes box below has room.
    const nb = page.querySelector('.notes');
    let zz = z;
    while (nb && nb.getBoundingClientRect().height < 0.9 * PAGE_IN && zz > 0.72) { zz -= 0.02; t.style.zoom = zz.toFixed(3); }
  }
  // Pages that run long get smaller type, never under 8.5 pt; notes boxes keep at least 0.7 in.
  for (const p of all) {
    let size = 11;
    const bottom = () => { let m = 0; for (const el of p.children) if (!el.classList.contains('folio')) m = Math.max(m, el.getBoundingClientRect().bottom); return m - p.getBoundingClientRect().top; };
    const lim = 11 * PAGE_IN - 0.75 * PAGE_IN;
    while (bottom() > lim && size > 8.5) { size -= 0.25; p.style.fontSize = size + 'pt'; }
    if (bottom() > lim) problems.push((p.dataset.run || 'page') + ' (page ' + (all.indexOf(p) + 1) + ') overflows');
    const nb = p.querySelector('.notes');
    if (nb && nb.getBoundingClientRect().height < 0.6 * PAGE_IN) problems.push((p.dataset.run || 'page') + ' (page ' + (all.indexOf(p) + 1) + ') has a small notes box');
  }
  window.__layout = { pages: all.length, where, problems };
})();`;

const interiorHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(BOOK.title)}</title><style>${CSS}</style></head>
<body>${pages.join('\n')}</body></html>`;

// ---------------------------------------------------------------- print
// FLG_PRINTER=ingram|bn makes another printer's files (media/editions/printers.mjs).
const PRINTER = printerFromEnv();
const out = join(here, PRINTER.id === 'kdp' ? 'out' : `out-${PRINTER.id}`);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext();
const tab = await ctx.newPage();
await tab.setContent(interiorHtml, { waitUntil: 'load' });
await tab.evaluate(() => document.fonts.ready);
await tab.evaluate(LAYOUT);
const layout = await tab.evaluate(() => window.__layout);
if (layout.problems.length) console.warn(`Layout notes:\n  ${layout.problems.join('\n  ')}`);
writeFileSync(join(out, 'interior.html'), `<!doctype html>${await tab.evaluate(() => document.documentElement.outerHTML)}`);
await tab.pdf({ path: join(out, 'interior.pdf'), width: '8.5in', height: '11in', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
const madePages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [join(out, 'interior.pdf')], { encoding: 'utf8' }))[1]);
if (madePages !== layout.pages) throw new Error(`The PDF has ${madePages} pages but the layout made ${layout.pages}.`);
// Blank pages at the end if the printer wants them (IngramSpark: even, last page blank).
const pageCount = padPdf(join(out, 'interior.pdf'), PRINTER, madePages);
console.log(`Interior: ${pageCount} pages.`);

// ---------------------------------------------------------------- cover
// KDP paperback cover: 0.125 in bleed all round, spine = pages x 0.002252 in
// (white paper, black ink), spine text from 80 pages, barcode box 2 x 1.2 in.
const BLEED = 0.125;
const spine = spineFor(PRINTER, pageCount);
const [TW, TH] = BOOK.trim;
const W = Math.round((BLEED * 2 + TW * 2 + spine) * 10000) / 10000;
const H = TH + BLEED * 2;
const spineText = pageCount >= 80;
const cost = printingCost({ format: 'paperback', ink: 'black', trim: '8.5x11', pages: pageCount });
const roy = royalty({ price: BOOK.price, cost: cost.cost });
const royEx = royalty({ price: BOOK.price, cost: cost.cost, expanded: true });

// Falling snow, scattered with a fixed seed so every build matches.
let s0 = 7;
const rnd = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };
const snow = (w, h, n) => Array.from({ length: n }, () => {
  const x = rnd() * w, y = rnd() * h, r = 0.2 + rnd() * 0.8;
  return rnd() < 0.3 ? `<g opacity="${(0.25 + rnd() * 0.35).toFixed(2)}">${flake(+(x * 100).toFixed(2), +(y * 100).toFixed(2), +(r * 1.6).toFixed(2), '#ffffff', 0.18)}</g>`
    : `<circle cx="${(x * 100).toFixed(2)}" cy="${(y * 100).toFixed(2)}" r="${(r * 0.28).toFixed(2)}" fill="#fff" opacity="${(0.3 + rnd() * 0.45).toFixed(2)}"/>`;
}).join('');

// The front's hero: a tree whose body is a logic grid, gifts at its foot.
const heroTree = () => {
  const cells = [];
  const rows = 9;
  for (let r = 0; r < rows; r++) {
    const n = 2 + r;
    const y = 30 + r * 16;
    const x0 = 150 - (n * 16) / 2;
    for (let c = 0; c < n; c++) {
      const x = x0 + c * 16;
      const k = (r * 7 + c * 3) % 9;
      const fill = k === 0 ? C.red : k === 4 ? C.gold : (r + c) % 2 ? C.green : C.leaf;
      cells.push(`<rect x="${x + 0.8}" y="${y + 0.8}" width="14.4" height="14.4" rx="2" fill="${fill}"/>`);
      if (k === 2) cells.push(`<path d="M${x + 4} ${y + 4}l7 7M${x + 11} ${y + 4}l-7 7" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`);
      if (k === 6) cells.push(`<circle cx="${x + 8}" cy="${y + 8}" r="4" fill="none" stroke="#fff" stroke-width="1.8"/>`);
    }
  }
  return `<svg viewBox="0 0 300 250" width="100%" aria-hidden="true">
<rect x="138" y="174" width="24" height="26" fill="${C.brown}"/>
${cells.join('')}${star(150, 20, 18, C.goldL)}${star(150, 20, 11, '#fff6d8')}
<g transform="translate(40 168) scale(.62)">${motif('gift', 100).replace(/<\/?svg[^>]*>/g, '')}</g>
<g transform="translate(196 176) scale(.54)"><rect x="18" y="42" width="64" height="46" rx="3" fill="${C.sky}"/><rect x="14" y="32" width="72" height="14" rx="3" fill="${C.night}"/><rect x="45" y="32" width="10" height="56" fill="${C.snow}"/><path d="M50 32c-10-16-28-14-24-4c3 6 16 5 24 4zM50 32c10-16 28-14 24-4c-3 6-16 5-24 4z" fill="${C.snow}"/></g>
<g transform="translate(92 192) scale(.4)"><rect x="18" y="42" width="64" height="46" rx="3" fill="${C.gold}"/><rect x="45" y="42" width="10" height="46" fill="${C.red}"/><rect x="14" y="32" width="72" height="14" rx="3" fill="${C.goldL}"/></g>
</svg>`;
};

const sample = puzzles[0].p;
const coverCss = `${FONTS}
@page{size:${W}in ${H}in;margin:0}
*{box-sizing:border-box}
html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{width:${W}in;height:${H}in;position:relative;overflow:hidden;font-family:"Source Sans 3",Arial,sans-serif;color:#fff8ec;
 background:radial-gradient(ellipse at 74% 42%,#b4182f 0,#8e0b20 48%,#5a0614 100%)}
.snow{position:absolute;inset:0;width:100%;height:100%}
.panel{position:absolute;top:0;height:${H}in}
.back{left:0;width:${BLEED + TW}in;padding:${BLEED + 0.55}in .6in ${BLEED + 0.4}in ${BLEED + 0.6}in}
.front{left:${BLEED + TW + spine}in;width:${TW + BLEED}in;padding:${BLEED + 0.5}in ${BLEED + 0.55}in ${BLEED + 0.45}in .55in;text-align:center}
.spine{left:${BLEED + TW}in;width:${spine}in;background:${C.pine};border-left:2px solid ${C.gold};border-right:2px solid ${C.gold}}
.spine .t{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg);white-space:nowrap;font-family:"Playfair Display",serif;font-weight:700;color:${C.goldL};letter-spacing:.08em;font-size:${Math.min(14, Math.max(6, (spine - 0.125) * 72 * 0.62)).toFixed(1)}pt}
.spine .t span{color:#fff8ec;font-weight:400;margin-left:.4in}
.brand{font-family:"Playfair Display",serif;letter-spacing:.3em;font-size:13pt;color:${C.goldL};text-transform:uppercase}
.script{font-family:"Mountains of Christmas",serif;font-weight:700;font-size:74pt;line-height:.9;color:#fff;margin:.18in 0 0;text-shadow:0 4px 0 #0005}
h1{font-family:"Playfair Display",serif;font-weight:900;color:${C.goldL};font-size:50pt;line-height:1;margin:.02in 0 .06in;text-shadow:0 3px 0 #0006;letter-spacing:.01em}
.rule{width:3.4in;border:0;border-top:3px double ${C.goldL};margin:.14in auto}
.sub{font-size:16pt;line-height:1.3;max-width:6.4in;margin:0 auto}
.hero{width:5in;margin:.12in auto 0}
.ribbon{display:inline-block;background:${C.pine};color:#fff;border:2px solid ${C.goldL};border-radius:99px;padding:.06in .3in;font-size:15pt;font-weight:700;letter-spacing:.03em;margin-top:.02in}
.badges{display:flex;justify-content:center;gap:.16in;margin-top:.16in;font-size:12pt}
.badges span{border:1.5px solid ${C.goldL};border-radius:99px;padding:4px 14px;color:${C.goldL};background:#0002}
.author{position:absolute;left:0;right:0;bottom:${BLEED + 0.45}in;font-family:"Playfair Display",serif;font-size:17pt;letter-spacing:.2em;color:#fff8ec;text-transform:uppercase}
.back h2{font-family:"Playfair Display",serif;color:${C.goldL};font-size:23pt;line-height:1.15;margin:0 0 .14in}
.back p{font-size:12pt;line-height:1.45;margin:0 0 .12in}
.back ul{font-size:11.5pt;line-height:1.45;margin:.05in 0 .12in;padding-left:1.2em}
.back li{margin:0 0 .05in}
.back li::marker{color:${C.goldL}}
.mini{display:flex;gap:.3in;align-items:center;margin:.18in 0 0 .1in}
.mini .sheet{background:#fffdf7;color:#111;border-radius:4px;padding:.1in;transform:rotate(-2deg);box-shadow:0 6px 18px #0007;zoom:.72}
.lgrid{border-collapse:collapse;font-size:8.5pt}
.lgrid th,.lgrid td{padding:0;text-align:center;vertical-align:middle}
.lgrid td{width:.27in;height:.27in;border:.9px solid #444}
.lgrid .corner{border:0}
.lgrid .cat{padding:3px 4px;font-family:"Playfair Display",serif;font-weight:700;font-size:8.5pt;background:#e8e8e8;border:.9px solid #444}
.lgrid thead .item{height:1.2in;vertical-align:bottom;padding:4px 1px;border:.9px solid #444}
.lgrid thead .item span,.lgrid .side span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
.lgrid tbody .item{text-align:right;padding:0 6px;white-space:nowrap;border:.9px solid #444}
.lgrid td.l{border-left:2.2px solid #111}.lgrid tr.t>*{border-top:2.2px solid #111}
.mini .cap{font-size:13pt;line-height:1.4}
.holly{position:absolute}
.site{font-family:"Playfair Display",serif;color:${C.goldL};font-size:12pt;letter-spacing:.08em;position:absolute;left:${BLEED + 0.6}in;bottom:${BLEED + 0.5}in}
.barcode{position:absolute;right:.25in;bottom:${BLEED + 0.25}in;width:2in;height:1.2in;background:#fff}
.guide .barcode{outline:2px dashed #39f}
.guide .safe{position:absolute;border:1px dashed #6cf;pointer-events:none}
`;
const hollySvg = (w, rot) => `<svg viewBox="-30 -20 60 40" width="${w}in" aria-hidden="true">${holly(0, 0, 1.2, rot)}</svg>`;
const coverBody = (guide) => `<body${guide ? ' class="guide"' : ''}>
<svg class="snow" viewBox="0 0 100 ${(100 * H / W).toFixed(2)}" preserveAspectRatio="none" aria-hidden="true">${snow(1, H / W, 260)}</svg>
<div class="panel back">
<h2>${puzzles.length} Christmas stories.<br>One pencil. No guessing.</h2>
<p>The cookie tins got mixed up on Holly Lane. An elf crew built the toys on the night shift. Five travelers are snowed in at a mountain inn, and the reindeer cadets have a flight test tonight. Who did what? The clues are all here.</p>
<p>Every page is a short holiday story with a logic grid puzzle inside. Read the clues, mark the grid and work out the one answer that fits them all.</p>
<ul>
<li><b>${puzzles.length} brand-new puzzles</b>, written for this book and never used anywhere else</li>
<li><b>Four levels</b>, from gentle Snowflake warm-ups to North Star brain-busters</li>
<li>Every puzzle has <b>exactly one answer</b>, reachable by logic alone</li>
<li>Story and clues on one page, the grid, a <b>match table</b> and <b>room for notes</b> on the facing page</li>
<li>A how-to-solve guide, a clue guide and a <b>full answer key</b></li>
<li>Large 8.5 × 11 inch pages with clear, easy-to-read type</li>
</ul>
<div class="mini"><div class="sheet">${gridTable(sample)}</div><div class="cap">For ages 10 to adult.<br>A perfect stocking stuffer<br>for puzzle fans and<br>curious minds.</div></div>
<div class="site">A FREE PUZZLE EVERY DAY AT ${BOOK.site.toUpperCase()}</div>
<div class="barcode"></div>
</div>
<div class="panel spine">${spineText ? `<div class="t">CHRISTMAS LOGIC PUZZLE BOOK<span>${esc(BOOK.author.toUpperCase())}</span></div>` : ''}</div>
<div class="panel front">
<div class="brand">The Fantastical Logic Grid</div>
<div class="script">Christmas</div>
<h1>LOGIC PUZZLE BOOK</h1>
<div class="ribbon">${puzzles.length} Brand-New Holiday Story Puzzles</div>
<div class="hero">${heroTree()}</div>
<div class="badges"><span>Easy to Expert</span><span>Full Answer Key</span><span>Room for Notes</span></div>
<div class="author">${esc(BOOK.author)}</div>
</div>
<div class="holly" style="left:${BLEED + TW + spine + 0.3}in;top:${BLEED + 0.3}in">${hollySvg(1.1, -25)}</div>
<div class="holly" style="left:${BLEED + TW + spine + TW - 1.4}in;top:${BLEED + 0.3}in">${hollySvg(1.1, 25)}</div>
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
for p in r.pages[:1]:
    box = RectangleObject([0, 0, float(sys.argv[2]), float(sys.argv[3])])
    p.mediabox = box; p.cropbox = box; p.trimbox = box; p.bleedbox = box
    w.add_page(p)
w.write(sys.argv[1])`, join(out, 'cover.pdf'), String(W * 72), String(H * 72)]);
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
  title: BOOK.title, subtitle: BOOK.subtitle, made: new Date().toISOString().slice(0, 10), puzzleCount: puzzles.length,
  levels: Object.fromEntries(order.map((t) => [LEVELS[t].name, puzzles.filter((x) => x.tier === t).length])),
  interior: { pages: pageCount, trim: '8.5 x 11 in', bleed: false, ink: 'black', paper: 'white' },
  cover: { widthIn: W, heightIn: H, spineIn: spine, spineText },
  print: { cost: cost.cost, listPrice: BOOK.price, royaltyAmazon: roy.amazon, royaltyExpanded: royEx.expanded, minimumPrice: roy.min },
};
writeFileSync(join(out, 'book.json'), `${JSON.stringify(book, null, 2)}\n`);
writeFileSync(join(here, 'story-ids.json'), `${JSON.stringify({ book: 'christmas-1', seed: BOOK.seed, storyIds: puzzles.map((x) => x.p.story.id) }, null, 2)}\n`);
console.log(JSON.stringify(book, null, 2));
