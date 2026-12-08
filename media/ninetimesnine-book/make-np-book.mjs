// The NINETIMESNINE Christmas Puzzle Book: a print-on-demand paperback for
// Amazon KDP, made from the game's own NINETIMESNINE engine (classic 9x9).
//
//   node media/ninetimesnine-book/make-np-book.mjs [volume]   (default 1)
//
// Writes media/ninetimesnine-book/out/vol-<n>/:
//   interior.pdf     8.5 x 11 in, no bleed, black ink, KDP margins
//   cover.pdf        full wrap (back, spine, front), 0.125 in bleed, color,
//                    one 300 dpi picture drawn in cover-art.mjs
//   cover-front.png  the front panel, for ads and the website
//   cover-guides.png the whole wrap with safe areas and the barcode box
//   interior.html, cover.html, book.json (every puzzle, its grade and checks,
//   page count, spine, cost, royalty)
// and records the volume's puzzles in puzzle-ids.json, so no later volume
// prints the same grid.
//
// Every puzzle is proven twice before it is printed:
//   1. the engine's own guard (engine/src/np-ops.js SPEC): one answer, solved
//      step by step without guessing, the answer keeps every rule;
//   2. check-np.mjs, a separate checker that shares no code with the engine:
//      its own rule check, answer counter and step solver. It grades the
//      puzzle itself, and the grade must match the chapter's level exactly;
//      it also replays the engine's solve path and confirms every starting
//      number is needed.
// After the PDF is made, its text is read back (pdftotext) and every printed
// digit of every puzzle and solution grid is compared with the checked data.
// Any problem stops the build.
//
// Needs: npm ci, npm i --no-save @fontsource/playfair-display @fontsource/great-vibes
// @fontsource/cormorant-garamond
// @fontsource/mountains-of-christmas @fontsource/source-sans-3, Playwright's
// Chromium, poppler-utils (pdfinfo, pdftotext), pip install pypdf.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { printerFromEnv, padPdf, spineFor } from '../editions/printers.mjs';
import { esc } from '../../scripts/worksheet.mjs';
import { star, flake } from '../christmas-book/art.mjs';
import { DEFS, bokeh, sparkles, bough, ornament, pinecone, hollySprig, puzzleCard, goldText } from './cover-art.mjs';
import { CHAPTERS } from './christmas-stories.mjs';
import { checkPuzzle, gradeOf } from './check-np.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { generateNumberPlace, NP_TECHNIQUES } = await imp('engine/src/number-place.js');
const { SPEC } = await imp('engine/src/np-ops.js');
const { printingCost, royalty, minimumPrice } = await imp('admin/kdp-calc.js');

// ---------------------------------------------------------------- volumes
const VOLUMES = {
  1: { seed: 'ntn-christmas-vol1-2026-12', year: 2026, chapters: CHAPTERS },
};
const vol = Number(process.argv[2] || 1);
const V = VOLUMES[vol];
if (!V) throw new Error(`No volume ${vol} in VOLUMES.`);
export const BOOK = {
  title: 'NINETIMESNINE Christmas Puzzle Book',
  subtitle: '100 Holiday 9 × 9 Number Puzzles from Easy to Master, with Full Solutions',
  brand: 'The Fantastical Logic Grid',
  author: 'Bobby Taylor',
  site: 'thelogicgrid.com',
  page: 'thelogicgrid.com/ninetimesnine',
  trim: [8.5, 11],
  price: 9.99,
};
// The engine level that builds each chapter's puzzles. The chapter keeps only
// puzzles whose hardest step is exactly its level.
const ENGINE_TIER = { 1: 'easy', 2: 'medium', 3: 'hard', 4: 'expert', 5: 'master' };

// ---------------------------------------------------------------- puzzles
const idFile = join(here, 'puzzle-ids.json');
const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
const record = readJson(idFile, { volumes: {} });
const usedElsewhere = new Set();
for (const [v, r] of Object.entries(record.volumes)) if (Number(v) !== vol) r.fingerprints.forEach((f) => usedElsewhere.add(f));

const seenGivens = new Set();
const seenSolutions = new Set();
const rejected = { level: 0, repeat: 0, guard: 0, checker: 0 };
const chapters = [];
let n = 0;
for (const ch of V.chapters) {
  const need = ch.scenes.length;
  const found = [];
  for (let i = 0; found.length < need; i++) {
    if (i > need * 400) throw new Error(`Could not find ${need} ${ch.rank} puzzles.`);
    const seed = `${V.seed}-${ch.id}-${i}`;
    const p = generateNumberPlace({ difficulty: ENGINE_TIER[ch.level], size: 9, seed, story: false });
    if (p.hardestTechnique !== ch.level) { rejected.level++; continue; }
    const g = p.givens.join(''), s = p.solution.join('');
    if (seenGivens.has(g) || seenSolutions.has(s) || usedElsewhere.has(p.fingerprint)) { rejected.repeat++; continue; }
    // 1. The engine's guard.
    const count = SPEC.count(p);
    if (!(count.count === 1 && count.same && SPEC.steps(p) && SPEC.answer(p))) { rejected.guard++; console.warn(`\nEngine guard turned down ${seed}.`); continue; }
    // 2. The independent checker.
    const problems = checkPuzzle({ givens: p.givens, solution: p.solution, level: ch.level, solvePath: p.solvePath });
    if (problems.length) { rejected.checker++; console.warn(`\nChecker turned down ${seed}: ${problems.join('; ')}`); continue; }
    seenGivens.add(g); seenSolutions.add(s);
    found.push(p);
    process.stdout.write(`\r${ch.rank}: ${found.length} of ${need}   `);
  }
  // Gentlest first inside each chapter: the engine's toughness score, then
  // more starting numbers first.
  found.sort((a, b) => a.toughness - b.toughness || b.givens.filter(Boolean).length - a.givens.filter(Boolean).length);
  const items = found.map((p, j) => ({ n: ++n, p, title: ch.scenes[j][0], scene: ch.scenes[j][1] }));
  chapters.push({ ...ch, items });
  console.log(`\n${ch.rank}: ${items.length} puzzles.`);
}
const puzzles = chapters.flatMap((ch) => ch.items.map((it) => ({ ...it, ch })));
// Titles are unique across the book.
if (new Set(puzzles.map((x) => x.title)).size !== puzzles.length) throw new Error('Two puzzles share a title.');
// A volume already made must come out the same.
const before = record.volumes[vol]?.fingerprints;
if (before && before.join() !== puzzles.map((x) => x.p.fingerprint).join()) throw new Error(`Volume ${vol} came out with different puzzles than the copy already made. Stop: check what changed in the engine.`);
console.log(`${puzzles.length} puzzles, each passed by the engine's guard and the separate checker. Turned down: ${JSON.stringify(rejected)}.`);

// ---------------------------------------------------------------- fonts and marks
const fontFile = (pkg, f) => join(root, 'node_modules', '@fontsource', pkg, 'files', f);
const face = (family, pkg, w, f, style = 'normal') => {
  if (!existsSync(fontFile(pkg, f))) throw new Error(`Font missing: ${pkg}/${f}. Run npm ci and the npm i in the header.`);
  return `@font-face{font-family:"${family}";font-weight:${w};font-style:${style};src:url(data:font/woff2;base64,${readFileSync(fontFile(pkg, f)).toString('base64')}) format('woff2')}`;
};
const FONTS = [
  face('Source Sans 3', 'source-sans-3', 400, 'source-sans-3-latin-400-normal.woff2'),
  face('Source Sans 3', 'source-sans-3', 600, 'source-sans-3-latin-600-normal.woff2'),
  face('Source Sans 3', 'source-sans-3', 700, 'source-sans-3-latin-700-normal.woff2'),
  face('Source Sans 3', 'source-sans-3', 400, 'source-sans-3-latin-400-italic.woff2', 'italic'),
  face('Playfair Display', 'playfair-display', 400, 'playfair-display-latin-400-normal.woff2'),
  face('Playfair Display', 'playfair-display', 700, 'playfair-display-latin-700-normal.woff2'),
  face('Playfair Display', 'playfair-display', 900, 'playfair-display-latin-900-normal.woff2'),
  face('Playfair Display', 'playfair-display', 400, 'playfair-display-latin-400-italic.woff2', 'italic'),
  face('Mountains of Christmas', 'mountains-of-christmas', 700, 'mountains-of-christmas-latin-700-normal.woff2'),
].join('');
// Marks drawn as SVG: the text fonts have no star or box glyph, and a
// fallback font would end up as a Type 3 font in the PDF.
const starSvg = (on, size = 11) => `<svg viewBox="0 0 20 20" width="${size}" height="${size}" style="vertical-align:-1px;margin-right:1px">${star(10, 10.6, 9.4, on ? '#111' : 'none').replace('/>', on ? '/>' : ' stroke="#111" stroke-width="1.4"/>')}</svg>`;
const stars = (level, size) => `<span class="stars" aria-label="${level} of 5">${Array.from({ length: 5 }, (_, i) => starSvg(i < level, size)).join('')}</span>`;
const box = '<svg viewBox="0 0 12 12" width="11" height="11" style="vertical-align:-1px"><rect x=".7" y=".7" width="10.6" height="10.6" fill="none" stroke="#111" stroke-width="1.2"/></svg>';
const flakeSvg = (size = 40) => `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${flake(20, 20, 17, '#111', 1.6)}</svg>`;
const no = (k) => String(k).padStart(3, '0');

// A 9x9 grid. kind 'p' prints the starting numbers; kind 's' prints the whole
// answer, starting numbers in bold. data-check lets the print check find it.
const grid = (p, kind, id, cls = '') => {
  const rows = [];
  for (let r = 0; r < 9; r++) {
    const cells = [];
    for (let c = 0; c < 9; c++) {
      const i = r * 9 + c, gv = p.givens[i];
      const b = `${c % 3 === 0 && c ? ' bl' : ''}`;
      const txt = kind === 'p' ? (gv ? String(gv) : '') : String(p.solution[i]);
      cells.push(`<td class="${(gv ? 'g' : 'f') + b}">${txt}</td>`);
    }
    rows.push(`<tr${r % 3 === 0 && r ? ' class="bt"' : ''}>${cells.join('')}</tr>`);
  }
  return `<table class="np ${cls}" data-check="${kind}-${id}"><tbody>${rows.join('')}</tbody></table>`;
};

// ---------------------------------------------------------------- interior
const CELL = 0.62; // inches, puzzle grids
const KCELL = 0.27; // inches, solution grids
const CSS = `${FONTS}
@page{size:8.5in 11in;margin:0}
*{box-sizing:border-box}
html{font-family:"Source Sans 3",Arial,sans-serif;font-size:11pt;line-height:1.42;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0}
.page{width:8.5in;height:11in;padding:.6in .5in .8in .75in;position:relative;overflow:hidden;break-after:page;display:flex;flex-direction:column}
.page.even{padding-left:.5in;padding-right:.75in}
.page:last-child{break-after:auto}
.folio{position:absolute;bottom:.4in;font-size:9pt;color:#333}
.odd .folio{right:.5in}.even .folio{left:.5in}
.folio .run{font-family:"Playfair Display",serif;font-style:italic;font-size:8.5pt;margin:0 .7em}
h1,h2,h3,.pf{font-family:"Playfair Display",Georgia,serif}
h1{font-size:22pt;line-height:1.12;margin:.08in 0 .1in;font-weight:700}
h2{font-size:12pt;margin:.16in 0 .06in;padding-bottom:2px;border-bottom:1.2px solid #111;font-weight:700}
p{margin:0 0 .09in}
ul,ol{margin:.02in 0 .1in;padding-left:1.3em}
li{margin:0 0 .05in}
.head{display:flex;justify-content:space-between;align-items:center;border-top:3px double #111;border-bottom:1px solid #111;padding:4px 0 3px;font-size:9.5pt}
.head b{font-family:"Playfair Display",serif;font-size:11.5pt}
.stars{white-space:nowrap}
.small{font-size:9pt;color:#333}
.box{border:1.2px solid #111;border-radius:4px;padding:.1in .15in;margin:.12in 0}
/* grids */
table.np{border-collapse:collapse;border:2.6px solid #111;margin:0 auto}
table.np td{width:${CELL}in;height:${CELL}in;padding:0;border:.8px solid #555;text-align:center;vertical-align:middle;font-size:${(CELL * 72 * 0.52).toFixed(1)}pt;font-weight:600;line-height:1}
table.np td.bl{border-left:2.6px solid #111}
table.np tr.bt td{border-top:2.6px solid #111}
table.np.key{border-width:1.8px}
table.np.key td{width:${KCELL}in;height:${KCELL}in;font-size:${(KCELL * 72 * 0.5).toFixed(1)}pt;font-weight:400;color:#444;border-width:.5px}
table.np.key td.g{font-weight:700;color:#111}
table.np.key td.bl{border-left-width:1.8px}
table.np.key tr.bt td{border-top-width:1.8px}
table.np.ex td{width:.3in;height:.3in;font-size:11pt}
table.np.ex td.hl{background:#d9d9d9}
/* puzzle pages */
.puz h1{margin:.16in 0 .04in;text-align:center;font-size:24pt}
.puz .scene{text-align:center;font-style:italic;font-size:12pt;max-width:6.2in;margin:0 auto .2in;color:#222}
.puz .gridbox{flex:1;display:flex;align-items:center;justify-content:center}
.puz .logline{display:flex;justify-content:space-between;font-size:10pt;margin-top:.16in;padding-top:.08in;border-top:1px solid #999}
.puz .logline span{white-space:nowrap}
/* chapter openers */
.divider{justify-content:center;align-items:center;text-align:center}
.divider .lv{font-size:12pt;letter-spacing:.2em;text-transform:uppercase;margin:.1in 0}
.divider h1{font-size:36pt;margin:.15in 0 .1in}
.divider .intro{max-width:5.2in;font-size:12.5pt;margin:.15in auto 0}
.rule{width:2.4in;border:0;border-top:3px double #111;margin:.18in auto}
/* front matter */
.title{justify-content:center;align-items:center;text-align:center}
.title .brand{font-family:"Playfair Display",serif;letter-spacing:.3em;font-size:11pt;text-transform:uppercase}
.title .script{font-family:"Mountains of Christmas",serif;font-weight:700;font-size:48pt;line-height:1;margin-top:.25in}
.title h1{font-size:40pt;letter-spacing:.04em;margin:.05in 0 .05in;font-weight:900}
.title .sub{font-size:13pt;max-width:5.4in;margin:.12in auto}
.title .by{font-family:"Playfair Display",serif;font-size:14pt;letter-spacing:.18em;margin-top:.5in;text-transform:uppercase}
.copy{justify-content:flex-end}
table.list{border-collapse:collapse;width:100%}
table.list th,table.list td{border-bottom:.6px solid #999;padding:4px 6px;text-align:left}
table.list th{font-family:"Playfair Display",serif;border-bottom:1.2px solid #111}
table.list .r{text-align:right}
dl.tech{margin:0}
dl.tech dt{font-weight:700;margin-top:.1in}
dl.tech dd{margin:.02in 0 0 1em}
.lvhead{font-family:"Playfair Display",serif;font-weight:700;font-size:12.5pt;margin:.16in 0 0;padding-bottom:2px;border-bottom:1.2px solid #111;display:flex;justify-content:space-between;align-items:center}
.exrow{display:flex;gap:.3in;align-items:center;margin:.06in 0 .1in}
.exrow p{margin:0}
.exrow table{flex:none}
.log{display:grid;grid-template-columns:repeat(5,1fr);gap:.07in;margin-top:.12in}
.log div{border:1px solid #777;border-radius:3px;padding:2px 5px;font-size:8.5pt;height:.34in;display:flex;justify-content:space-between}
.log div b{font-size:9pt}
.notes{flex:1;margin-top:.15in;background:repeating-linear-gradient(to bottom,transparent 0,transparent .32in,#9a9a9a .32in,#9a9a9a calc(.32in + .7px))}
/* solutions */
.keys{display:grid;grid-template-columns:1fr 1fr;row-gap:.2in;column-gap:.3in;margin-top:.18in;justify-items:center}
.kb .kt{font-size:9.5pt;margin:0 0 .05in;text-align:center;white-space:nowrap;max-width:3.2in;overflow:hidden}
.kb .kt b{font-family:"Playfair Display",serif;margin-right:.4em}
.more{justify-content:flex-start}
`;

const page = (cls, inner, run = '', id = '') => `<section class="page ${cls}"${id ? ` id="${id}"` : ''} data-run="${esc(run)}">${inner}<div class="folio"></div></section>`;

// A small example for the how-to page: a solved grid with a few cells cleared.
const ex = puzzles[0].p;

function front() {
  const out = [];
  out.push(page('title nofolio', `<div class="brand">${esc(BOOK.brand)}</div>
<div class="script">Christmas</div>
<h1>NINETIMESNINE</h1>
<div class="pf" style="font-size:16pt;letter-spacing:.12em">PUZZLE BOOK</div>
<hr class="rule">
<div class="sub">${puzzles.length} holiday 9 × 9 number puzzles from Easy to Master, with full solutions</div>
<div style="margin-top:.35in">${flakeSvg(70)}</div>
<div class="by">${esc(BOOK.author)}</div>`));
  out.push(page('copy nofolio', `<p class="pf" style="font-size:13pt">${esc(BOOK.title)}</p>
<p>Copyright © ${V.year} ${esc(BOOK.author)}. All rights reserved.</p>
<p class="small">No part of this book may be copied, reproduced, shared or stored in any form, or used to train artificial intelligence, without written permission from the author, except for short quotations in reviews. The buyer may copy puzzle pages for their own personal or single-classroom use.</p>
<p class="small">The puzzles were made with The Fantastical Logic Grid’s NINETIMESNINE puzzle engine. Every puzzle was then checked by a second, separate program: it has exactly one solution, it can be finished by logic alone without guessing, every starting number is needed, and its level matches the hardest technique it needs.</p>
<p class="small">NINETIMESNINE, The Fantastical Logic Grid and The Logic Grid are trademarks of ${esc(BOOK.author)}.<br>Play NINETIMESNINE free at ${BOOK.page}</p>
<p class="small">First edition, ${V.year}. Independently published.</p>`));
  out.push(page('', `<div class="head"><b>Contents</b><span>${puzzles.length} puzzles</span></div>
<table class="list" style="margin-top:.2in"><thead><tr><th>Chapter</th><th>Level</th><th>Puzzles</th><th class="r">Page</th></tr></thead><tbody>
<tr><td>How to play</td><td></td><td></td><td class="r" data-pageof="howto"></td></tr>
<tr><td>Solving techniques</td><td></td><td></td><td class="r" data-pageof="tech"></td></tr>
<tr><td>Puzzle log</td><td></td><td></td><td class="r" data-pageof="log"></td></tr>
${chapters.map((ch) => `<tr><td><b>${esc(ch.name)}</b></td><td>${esc(ch.rank)} ${stars(ch.level)}</td><td>${ch.items[0].n} to ${ch.items.at(-1).n}</td><td class="r" data-pageof="ch-${ch.id}"></td></tr>`).join('')}
<tr><td><b>Solutions</b></td><td></td><td>1 to ${puzzles.length}</td><td class="r" data-pageof="solutions"></td></tr>
</tbody></table>
<div class="box" style="margin-top:.35in"><b>How the book works.</b> The puzzles get harder as you go. Each chapter adds one new solving idea, explained on the Solving techniques pages and again at the start of the chapter. The star rating on every page shows the level, from one star (Easy) to five (Master).</div>`, 'Contents'));
  const shown = ex.solution.map((d, i) => (i % 9 < 9 && Math.floor(i / 9) < 9 ? d : 0));
  out.push(page('', `<div class="head"><b>How to play</b><span>The one rule</span></div>
<h1>Fill the grid</h1>
<p>Every puzzle is a 9 × 9 grid split into nine 3 × 3 boxes. Some squares already hold a number. Fill every empty square with a number from 1 to 9 so that:</p>
<ul><li>every <b>row</b> holds each number from 1 to 9 exactly once,</li><li>every <b>column</b> holds each number from 1 to 9 exactly once, and</li><li>every <b>3 × 3 box</b> holds each number from 1 to 9 exactly once.</li></ul>
<p>That is the whole game. No math is needed: the numbers are just nine different symbols.</p>
<h2>Every puzzle is fair</h2>
<p>Each puzzle in this book has <b>exactly one solution</b>, and you can always reach it by logic alone. You never have to guess. If you are stuck, there is always a next step that follows from what you already know.</p>
<h2>A first look</h2>
<div class="exrow">${grid({ givens: shown.map((d, i) => ([0, 1, 2, 9, 10, 11, 18, 19].includes(i) ? d : 0)), solution: ex.solution }, 'p', 'ex', 'ex')}
<p>In the top-left box, eight numbers are already placed. Only one number from 1 to 9 is missing, so the last empty square must be ${ex.solution[20]}. Most solving is like this: look at a row, column or box, ask which numbers are missing, and see where each one can go.</p></div>
<h2>Tips</h2>
<ul><li>Solve in pencil, and keep an eraser handy.</li>
<li>Write small candidate numbers in the corner of a square when two or three could fit. The harder chapters need them.</li>
<li>When you place a number, look along its row, its column and its box: it often unlocks the next one.</li>
<li>Check your answer with the Solutions at the back. Starting numbers are printed in bold there.</li></ul>`, 'How to play', 'howto'));
  const T = (id) => NP_TECHNIQUES[id].name;
  out.push(page('', `<div class="head"><b>Solving techniques</b><span>From one star to five</span></div>
<p>Each chapter needs one more idea than the chapter before. Every puzzle needs its chapter’s idea at least once, and never anything harder. Here they are, in the order you will meet them.</p>
<div class="lvhead"><span>First Snow · Easy</span>${stars(1)}</div>
<dl class="tech"><dt>${T('nakedSingle')}</dt><dd>A square where eight of the nine numbers already appear in its row, column or box. The ninth number goes there.</dd>
<dt>${T('hiddenSingle')}</dt><dd>A row, column or box where a missing number fits in only one square, because every other empty square is blocked. It goes there.</dd></dl>
<div class="lvhead"><span>Deck the Halls · Medium</span>${stars(2)}</div>
<dl class="tech"><dt>${T('intersection')}</dt><dd>Inside one box, a number can only go in squares that lie on the same row (or column). Whichever square it is, that row’s number is in this box, so cross the number off the rest of the row outside the box. It works the other way too: if a row’s only spots for a number are all inside one box, cross it off the rest of that box.</dd></dl>
<div class="lvhead"><span>The Toy Workshop · Hard</span>${stars(3)}</div>
<dl class="tech"><dt>${T('nakedPair')}</dt><dd>Two squares in the same row, column or box that can each only be the same two numbers, say 4 or 7. Those two numbers are used up by the pair, so cross 4 and 7 off every other square of that row, column or box.</dd>
<dt>${T('hiddenPair')}</dt><dd>Two numbers that, within a row, column or box, fit only in the same two squares. Those squares must hold those two numbers, so cross every other candidate out of them.</dd></dl>`, 'Solving techniques', 'tech'));
  out.push(page('', `<div class="head"><b>Solving techniques</b><span>continued</span></div>
<div class="lvhead"><span>Christmas Eve · Expert</span>${stars(4)}</div>
<dl class="tech"><dt>${T('nakedTriple')} and ${T('hiddenTriple')}</dt><dd>The pair ideas with three. Three squares of a row, column or box that between them can only hold the same three numbers (not every square needs all three) keep those numbers to themselves. Or three numbers that fit only in the same three squares fill those squares, so nothing else can go there.</dd>
<dt>${T('xWing')}</dt><dd>Two rows where one number fits in exactly the same two columns. The four squares make the corners of a rectangle, and the number must sit on two opposite corners. Either way, both columns get that number from these two rows, so cross it off the rest of both columns. The same works with two columns and two rows.</dd></dl>
<div class="lvhead"><span>Under the Midnight Star · Master</span>${stars(5)}</div>
<dl class="tech"><dt>${T('swordfish')}</dt><dd>The rectangle with three lines. Three rows where one number fits only within the same three columns (two or three spots in each row). Those three columns get that number from these three rows, so cross it off everywhere else in the three columns. Again, it works with columns and rows swapped.</dd>
<dt>${T('xyWing')}</dt><dd>Three squares that each hold just two candidates. The middle square, the pivot, is A or B. It shares a row, column or box with one wing that is A or C, and with another wing that is B or C. If the pivot is A, the first wing is C; if the pivot is B, the second wing is C. Either way one wing is C, so any square that sees both wings cannot be C.</dd></dl>
<div class="box"><b>Stuck on a Master puzzle?</b> First make sure every square has all its candidates written in. Then look for squares with only two candidates. Most Master steps start there.</div>`, 'Solving techniques'));
  out.push(page('', `<div class="head"><b>Puzzle log</b><span>Tick off every puzzle you finish</span></div>
<p class="small" style="margin-top:.1in">Write the time each puzzle took, or the date you solved it.</p>
<div class="log">${puzzles.map((x) => `<div><b>${x.n}</b>${box}</div>`).join('')}</div>`, 'Puzzle log', 'log'));
  return out;
}

const notesPage = (run) => page('', `<div class="head"><b>Notes</b><span>Scratch paper</span></div><div class="notes"></div>`, run);

function chapterPages(ch) {
  const out = [page('divider', `<div>${flakeSvg(54)}</div>
<div class="lv">Chapter ${chapters.indexOf(ch) + 1} · ${esc(ch.rank)}</div>
<h1>${esc(ch.name)}</h1>
<div>${stars(ch.level, 16)}</div>
<hr class="rule">
<p class="intro">${esc(ch.intro)}</p>
<p class="intro small">Puzzles ${ch.items[0].n} to ${ch.items.at(-1).n}</p>`, ch.name, `ch-${ch.id}`)];
  for (const it of ch.items) {
    out.push(page('puz', `<div class="head"><b>Puzzle ${it.n}</b><span>${esc(ch.name)}</span><span>${esc(ch.rank)} ${stars(ch.level)}</span></div>
<h1>${esc(it.title)}</h1>
<p class="scene">${esc(it.scene)}</p>
<div class="gridbox">${grid(it.p, 'p', it.n)}</div>
<div class="logline"><span>Started: ______________</span><span>Finished: ______________</span><span>Time: ____________</span><span>${box} Solved</span></div>`, `${ch.name} · Puzzle ${it.n}`, `p-${it.n}`));
  }
  return out;
}

function back() {
  const out = [page('divider', `<div>${flakeSvg(54)}</div><h1>Solutions</h1><hr class="rule"><p class="intro">Starting numbers are in bold. No peeking until the grid is full!</p>`, 'Solutions', 'solutions')];
  for (let i = 0; i < puzzles.length; i += 6) {
    const part = puzzles.slice(i, i + 6);
    out.push(page('keyp', `<div class="head"><b>Solutions</b><span>Puzzles ${part[0].n} to ${part.at(-1).n}</span></div>
<div class="keys">${part.map((x) => `<div class="kb"><p class="kt"><b>${x.n}</b>${esc(x.title)}</p>${grid(x.p, 's', x.n, 'key')}</div>`).join('')}</div>`, 'Solutions'));
  }
  out.push(page('more', `<div class="head"><b>More puzzles</b><span>${BOOK.site}</span></div>
<h1>Merry Christmas, and happy solving</h1>
<p>Finished all ${puzzles.length}? There are always more NINETIMESNINE puzzles waiting, free, at <b>${BOOK.page}</b>, with six levels from Basic to Master, hints that explain the next step, and four new ways to play.</p>
<h2>Also from The Fantastical Logic Grid</h2>
<ul><li><b>The Fantastical Logic Grid Christmas Puzzle Book</b>: 100 holiday story logic grid puzzles.</li>
<li><b>The Fantastical Logic Grid Mystery Casebook</b>: 100 detective logic grid puzzles with stories.</li>
<li>A free logic grid puzzle every day at <b>${BOOK.site}</b>.</li></ul>
<h2>Enjoyed this book?</h2>
<p>A short review on Amazon helps other puzzle fans find it, and it helps make the next book even better. Thank you, and happy holidays.</p>`, 'More puzzles'));
  return out;
}

// Front matter has an even count so the first chapter opens on a right page;
// each chapter is padded with a notes page when needed so the next opens on
// the right too, and the solutions also open on a right page.
const pages = [];
const pushRecto = (arr, run) => { if (pages.length % 2 === 1) pages.push(notesPage(run)); pages.push(...arr); };
pages.push(...front());
for (const ch of chapters) pushRecto(chapterPages(ch), pages.length ? 'Notes' : '');
pushRecto(back(), 'Notes');

const LAYOUT = `
(() => {
  const PAGE_IN = 96, firstNumbered = 3;
  let all = [...document.querySelectorAll('.page')];
  if (all.length % 2) {
    const s = document.createElement('section');
    s.className = 'page'; s.dataset.run = 'Notes';
    s.innerHTML = '<div class="head"><b>Notes</b><span>Scratch paper</span></div><div class="notes"></div><div class="folio"></div>';
    document.body.appendChild(s);
    all = [...document.querySelectorAll('.page')];
  }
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
  document.querySelectorAll('[data-pageof]').forEach((td) => { td.textContent = where[td.dataset.pageof] || '?'; });
  // Anything that runs past the bottom margin, or a grid wider than the page.
  const problems = [];
  const limit = 11 * PAGE_IN - 0.7 * PAGE_IN;
  for (const p of all) {
    const top = p.getBoundingClientRect().top;
    let m = 0;
    for (const el of p.querySelectorAll('*')) { if (el.closest('.folio')) continue; m = Math.max(m, el.getBoundingClientRect().bottom - top); }
    if (m > limit + 0.5) problems.push((p.dataset.run || 'page') + ' (page ' + (all.indexOf(p) + 1) + ') runs into the bottom margin');
    if (p.scrollWidth > p.clientWidth + 1) problems.push('page ' + (all.indexOf(p) + 1) + ' is too wide');
  }
  // Where every printed digit should be, for the check after printing.
  const grids = [];
  for (const t of document.querySelectorAll('table[data-check]')) {
    const p = t.closest('.page'), pr = p.getBoundingClientRect();
    const cells = [...t.querySelectorAll('td')].map((td) => { const r = td.getBoundingClientRect(); return { x: r.left - pr.left, y: r.top - pr.top, w: r.width, h: r.height, t: td.textContent }; });
    grids.push({ id: t.dataset.check, page: all.indexOf(p) + 1, cells });
  }
  window.__layout = { pages: all.length, where, problems, grids };
})();`;

const interiorHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(BOOK.title)}</title><style>${CSS}</style></head>
<body>${pages.join('\n')}</body></html>`;

// ---------------------------------------------------------------- print
const PRINTER = printerFromEnv();
const out = join(here, 'out', `vol-${vol}${PRINTER.suffix}`);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext();
const tab = await ctx.newPage();
await tab.setContent(interiorHtml, { waitUntil: 'load' });
await tab.evaluate(() => document.fonts.ready);
await tab.evaluate(LAYOUT);
const layout = await tab.evaluate(() => window.__layout);
if (layout.problems.length) throw new Error(`Layout problems:\n  ${layout.problems.join('\n  ')}`);
writeFileSync(join(out, 'interior.html'), `<!doctype html>${await tab.evaluate(() => document.documentElement.outerHTML)}`);
const interiorPdf = join(out, 'interior.pdf');
await tab.pdf({ path: interiorPdf, width: '8.5in', height: '11in', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
const madePages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [interiorPdf], { encoding: 'utf8' }))[1]);
if (madePages !== layout.pages) throw new Error(`The PDF has ${madePages} pages but the layout made ${layout.pages}.`);

// ---------------------------------------------------------------- print check
// Reads every word back out of the PDF with its position and checks each grid
// square: the right digit where one is printed, nothing where it is blank.
// Also checks every font in the PDF is embedded (KDP needs it).
function printCheck(pdf) {
  const xml = execFileSync('pdftotext', ['-bbox', pdf, '-'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const pagesW = xml.split('<page ').slice(1).map((chunk) => [...chunk.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
    .map((m) => ({ x: (+m[1] + +m[3]) / 2, y: (+m[2] + +m[4]) / 2, t: m[5] })));
  const problems = [];
  const PT = 72 / 96;
  const byId = new Map(puzzles.map((x) => [String(x.n), x]));
  let digits = 0;
  for (const g of layout.grids) {
    if (g.id.endsWith('-ex')) continue;
    const [kind, id] = g.id.split('-');
    const x = byId.get(id);
    const words = pagesW[g.page - 1] || [];
    g.cells.forEach((c, i) => {
      const inCell = words.filter((w) => w.x > c.x * PT && w.x < (c.x + c.w) * PT && w.y > c.y * PT && w.y < (c.y + c.h) * PT);
      const want = kind === 'p' ? (x.p.givens[i] ? String(x.p.givens[i]) : '') : String(x.p.solution[i]);
      const got = inCell.map((w) => w.t).join('');
      if (got !== want) problems.push(`${kind === 'p' ? 'Puzzle' : 'Solution'} ${id}, row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1} (page ${g.page}): printed "${got}", should be "${want}"`);
      if (got) digits++;
    });
  }
  const fonts = execFileSync('pdffonts', [pdf], { encoding: 'utf8' }).split('\n').slice(2).filter(Boolean);
  for (const f of fonts) { const cols = f.trim().split(/\s+/); const emb = cols.at(-5); if (emb !== 'yes' || /Type 3/.test(f)) problems.push(`Font not embedded or Type 3: ${f.trim()}`); }
  return { problems, digits, fonts: fonts.length };
}
const pc = printCheck(interiorPdf);
if (pc.problems.length) throw new Error(`Print check failed:\n  ${pc.problems.slice(0, 30).join('\n  ')}`);
console.log(`Print check: all ${layout.grids.length - 1} grids read back from the PDF match (${pc.digits} digits); ${pc.fonts} fonts, all embedded.`);
const pageCount = padPdf(interiorPdf, PRINTER, madePages);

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
if (cost.error) throw new Error(cost.error);
const roy = royalty({ price: BOOK.price, cost: cost.cost });
const royEx = royalty({ price: BOOK.price, cost: cost.cost, expanded: true });

// The cover is drawn as one picture and rendered at 300 dpi (KDP's print
// resolution), then placed on a PDF page of the exact wrap size.
const DPI = 300;
const PX = 96; // CSS px per inch
const fx = (BLEED + TW + spine) * PX; // front panel's left edge (trim)
const Wpx = W * PX, Hpx = H * PX;
const b = BLEED * PX;
const sample = puzzles[Math.floor(puzzles.length / 2)];
const extraFonts = [
  face('Great Vibes', 'great-vibes', 400, 'great-vibes-latin-400-normal.woff2'),
  face('Cormorant Garamond', 'cormorant-garamond', 500, 'cormorant-garamond-latin-500-normal.woff2'),
  face('Cormorant Garamond', 'cormorant-garamond', 700, 'cormorant-garamond-latin-700-normal.woff2'),
  face('Cormorant Garamond', 'cormorant-garamond', 500, 'cormorant-garamond-latin-500-italic.woff2', 'italic'),
].join('');

// Background picture: velvet ground, lights, boughs, ornaments, glints.
const art = () => {
  const p = [];
  p.push(bokeh(Wpx, Hpx, 70, 7, { bottomFade: 0.75 }));
  p.push(sparkles(Wpx, Hpx, 70, 9, [[b + 0.5 * PX, 1.4 * PX, b + 8.2 * PX, 10 * PX], [fx + 0.9 * PX, 0.9 * PX, fx + 7.6 * PX, 10.9 * PX]]));
  // Boughs across the top of the front, framing the title.
  const top = [
    [fx - 40, b + 10, 18, 300, 1], [fx - 20, b - 40, 42, 250, 2], [fx + 150, b - 70, 70, 170, 3],
    [fx + TW * PX + 40, b + 10, 162, 300, 4], [fx + TW * PX + 20, b - 40, 138, 250, 5], [fx + TW * PX - 150, b - 70, 110, 170, 6],
  ];
  top.forEach(([x, y, a, L, s], i) => p.push(bough(x, y, a, L, s * 101, { shade: i, scale: 1.25 })));
  // And the top left of the back.
  [[-20, b - 30, 28, 250, 7], [60, b - 60, 62, 170, 8], [b + TW * PX - 10, b - 30, 150, 250, 13]].forEach(([x, y, a, L, s], i) => p.push(bough(x, y, a, L, s * 97, { shade: i, scale: 1.15 })));
  // Ornaments hanging from the front boughs.
  p.push(ornament(fx + 95, b + 150, 30, 'gold', 90), ornament(fx + 165, b + 62, 19, 'red', 40));
  p.push(ornament(fx + TW * PX - 95, b + 158, 32, 'red', 100), ornament(fx + TW * PX - 165, b + 60, 18, 'silver', 40));
  return `<svg class="art" viewBox="0 0 ${Wpx} ${Hpx}" width="${W}in" height="${H}in" aria-hidden="true">${p.join('')}</svg>`;
};

// The front title, in gold leaf.
const CARD = 3.9 * PX;
const frontArt = () => {
  const w = TW * PX, cx = w / 2;
  const title = `<svg class="title" viewBox="0 0 ${w} 280" width="${TW}in" height="${280 / PX}in">
${goldText('Christmas', { x: cx, y: 128, size: 124, family: 'Great Vibes' })}
${goldText('NINETIMESNINE', { x: cx, y: 214, size: 74, family: 'Playfair Display', weight: 900, spacing: 1 })}
<path d="M${cx - 230} 254h150M${cx + 80} 254h150" stroke="url(#goldH)" stroke-width="2"/>
<text x="${cx}" y="262" text-anchor="middle" font-family="Cormorant Garamond" font-weight="700" font-size="25" letter-spacing="9" fill="#f7ecd2">PUZZLE BOOK</text>
</svg>`;
  const card = `<svg class="card" viewBox="-60 -80 ${CARD + 120} ${CARD + 140}" width="${(CARD + 120) / PX}in" height="${(CARD + 140) / PX}in">
<g transform="rotate(-2.5 ${CARD / 2} ${CARD / 2})">${puzzleCard(puzzles[0].p.givens, CARD)}</g>
${bough(-70, CARD + 28, -8, 150, 777, { scale: 0.9 })}${bough(-50, CARD + 50, -32, 115, 778, { shade: 1, scale: 0.85 })}
${pinecone(20, CARD + 52, -70, 0.85)}${hollySprig(70, CARD + 10, 10, 1.25)}
${ornament(CARD + 20, CARD + 18, 30, 'gold')}${ornament(CARD - 28, CARD + 40, 20, 'green')}
</svg>`;
  return `${title}${card}`;
};
const coverCss = `${FONTS}${extraFonts}
@page{size:${W}in ${H}in;margin:0}
*{box-sizing:border-box}
html,body{margin:0}
body{width:${W}in;height:${H}in;position:relative;overflow:hidden;font-variant-numeric:lining-nums;font-family:"Cormorant Garamond",Georgia,serif;color:#f7ecd2;
 background:radial-gradient(ellipse 60% 70% at 74% 48%,#9c1424 0,#7a0d1b 35%,#4f0711 72%,#2a0308 100%),#2a0308}
body::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 60% 75% at 26% 50%,#ffffff08 0,transparent 70%)}
.art{position:absolute;left:0;top:0}
.panel{position:absolute;top:0;height:${H}in}
.backp{left:0;width:${BLEED + TW}in;padding:${BLEED + 1.55}in .65in 0 ${BLEED + 0.65}in}
.frontp{left:${BLEED + TW + spine}in;width:${TW + BLEED}in}
.spine{left:${BLEED + TW}in;width:${spine}in;background:linear-gradient(90deg,#2a0308,#5e0a16 50%,#2a0308)}
.spine::before,.spine::after{content:"";position:absolute;left:0;right:0;height:1.5px;background:linear-gradient(90deg,transparent,#e9c46a,transparent)}
.spine::before{top:${BLEED + 0.4}in}.spine::after{bottom:${BLEED + 0.4}in}
.spine .t{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg);white-space:nowrap;font-family:"Playfair Display",serif;font-weight:700;color:#f3d27a;letter-spacing:.14em;font-size:${Math.min(13, Math.max(6, (spine - 0.1) * 72 * 0.55)).toFixed(1)}pt}
.spine .t span{color:#f7ecd2;font-family:"Cormorant Garamond",serif;font-weight:700;margin-left:.45in}
.frontp .brand{position:absolute;left:0;right:${BLEED}in;top:${BLEED + 0.98}in;text-align:center;font-family:"Cormorant Garamond",serif;font-weight:700;letter-spacing:.34em;font-size:12.5pt;color:#f3d27a}
.frontp .title{position:absolute;left:0;top:${BLEED + 1.12}in}
.frontp .card{position:absolute;left:${(TW - (CARD + 120) / PX) / 2}in;top:${BLEED + 3.92}in}
.frontp .tag{position:absolute;left:0;width:${TW}in;bottom:${BLEED + 1.05}in;text-align:center;font-size:17pt;font-weight:700;letter-spacing:.06em;color:#f7ecd2}
.frontp .tag i{font-weight:500;color:#f3d27a;font-style:italic;letter-spacing:.02em}
.frontp .tag .dot{display:inline-block;width:5px;height:5px;border-radius:50%;background:#e9c46a;vertical-align:middle;margin:0 .16in}
.frontp .author{position:absolute;left:0;width:${TW}in;bottom:${BLEED + 0.42}in;text-align:center;font-family:"Playfair Display",serif;font-weight:400;font-size:17pt;letter-spacing:.32em;color:#f7ecd2}
.backp h2{font-family:"Playfair Display",serif;font-weight:700;font-size:25pt;line-height:1.15;margin:0 0 .16in;color:#f3d27a}
.backp h2 i{font-family:"Great Vibes",cursive;font-weight:400;font-size:34pt;color:#f7ecd2;font-style:normal}
.backp p{font-size:14pt;line-height:1.4;margin:0 0 .14in}
.backp ul{font-size:13.2pt;line-height:1.38;margin:.04in 0 .1in;padding-left:1.1em}
.backp li{margin:0 0 .05in}
.backp li::marker{color:#e9c46a}
.backp b{color:#fff3d6}
.row{display:flex;gap:.3in;align-items:center;margin-top:.22in}
.sheet{background:linear-gradient(135deg,#fffdf6,#f1e7cf);border-radius:5px;padding:.11in;transform:rotate(-2deg);box-shadow:0 10px 26px #000a;flex:none}
table.np{border-collapse:collapse;border:2px solid #2a2520}
table.np td{width:.23in;height:.23in;padding:0;border:.6px solid #8a8070;text-align:center;vertical-align:middle;font-family:"Cormorant Garamond",serif;font-size:12pt;font-weight:700;color:#221d18}
table.np td.bl{border-left:2px solid #2a2520}
table.np tr.bt td{border-top:2px solid #2a2520}
.ladder{flex:1;border-top:1.5px solid #e9c46a;border-bottom:1.5px solid #e9c46a;padding:.04in 0}
.ladder div{display:flex;align-items:center;justify-content:space-between;padding:.05in 0;border-bottom:1px solid #e9c46a40;font-size:13pt}
.ladder div:last-child{border-bottom:0}
.ladder .nm{font-weight:700;color:#f3d27a;width:.8in}
.ladder .ch{flex:1;font-style:italic}
.ladder .st{display:flex;gap:2px}
.age{font-size:13pt;font-style:italic;margin-top:.2in !important;color:#f3d27a}
.site{position:absolute;left:${BLEED + 0.65}in;bottom:${BLEED + 0.5}in;font-weight:700;font-size:12.5pt;letter-spacing:.12em;color:#f3d27a}
.barcode{position:absolute;right:.25in;bottom:${BLEED + 0.25}in;width:2in;height:1.2in;background:#fff}
.guide .barcode{outline:2px dashed #39f}
.guide .safe{position:absolute;border:1px dashed #6cf;pointer-events:none}
`;
const starRow = (level) => Array.from({ length: 5 }, (_, i) => `<svg viewBox="0 0 20 20" width="14" height="14">${star(10, 10.6, 9.4, i < level ? '#f3d27a' : 'none').replace('/>', i < level ? '/>' : ' stroke="#f3d27a" stroke-width="1.2"/>')}</svg>`).join('');
const coverBody = (guide) => `<body${guide ? ' class="guide"' : ''}>${DEFS}${art()}
<div class="panel backp">
<h2>${puzzles.length} Christmas number puzzles.<br><i>One pencil, no guessing.</i></h2>
<p>The cocoa is hot, the tree is lit and the grids are waiting. Fill every row, column and box with the numbers 1 to 9: one simple rule that keeps you thinking from the first snowfall to the midnight star.</p>
<ul>
<li><b>${puzzles.length} classic 9 × 9 puzzles</b>, each with its own little holiday scene</li>
<li><b>Five levels</b> that build step by step, from gentle to fiendish</li>
<li><b>Exactly one solution</b> for every puzzle, reached by logic alone and checked twice by computer</li>
<li><b>One big puzzle per page</b> with large, clear numbers</li>
<li>A how-to-play guide, a page on every technique and <b>full solutions</b></li>
</ul>
<div class="row"><div class="sheet">${grid(sample.p, 'p', 'cover')}</div>
<div class="ladder">${chapters.map((ch) => `<div><span class="nm">${esc(ch.rank)}</span><span class="ch">${esc(ch.name)}</span><span class="st">${starRow(ch.level)}</span></div>`).join('')}</div></div>
<p class="age">A perfect stocking stuffer for puzzle lovers from age 8 to adult.</p>
<div class="site">PLAY FREE AT ${BOOK.page.toUpperCase()}</div>
<div class="barcode"></div>
</div>
<div class="panel spine">${spineText ? `<div class="t">NINETIMESNINE · CHRISTMAS PUZZLE BOOK<span>${esc(BOOK.author.toUpperCase())}</span></div>` : ''}</div>
<div class="panel frontp">
<div class="brand">THE FANTASTICAL LOGIC GRID</div>
${frontArt()}
<div class="tag">${puzzles.length} Holiday 9 × 9 Number Puzzles<br><i>Easy to Master</i><span class="dot"></span><i>Full Solutions</i><span class="dot"></span><i>Large Print</i></div>
<div class="author">${esc(BOOK.author.toUpperCase())}</div>
</div>
${guide ? `<div class="safe" style="left:${BLEED + 0.25}in;top:${BLEED + 0.25}in;width:${TW - 0.5}in;height:${TH - 0.5}in"></div><div class="safe" style="left:${BLEED + TW + spine + 0.25}in;top:${BLEED + 0.25}in;width:${TW - 0.5}in;height:${TH - 0.5}in"></div>` : ''}
</body>`;
const coverHtml = (guide) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cover</title><style>${coverCss}</style></head>${coverBody(guide)}</html>`;
writeFileSync(join(out, 'cover.html'), coverHtml(false));
const shot = await (await browser.newContext({ deviceScaleFactor: DPI / PX })).newPage();
await shot.setViewportSize({ width: Math.ceil(Wpx), height: Math.ceil(Hpx) });
await shot.setContent(coverHtml(false), { waitUntil: 'load' });
await shot.evaluate(() => document.fonts.ready);
const coverPng = join(out, 'cover-300dpi.png');
await shot.screenshot({ path: coverPng, clip: { x: 0, y: 0, width: Wpx, height: Hpx } });
// The front panel alone (trimmed) and a guide picture with the safe areas.
const small = await (await browser.newContext({ deviceScaleFactor: 2 })).newPage();
await small.setViewportSize({ width: Math.ceil(Wpx), height: Math.ceil(Hpx) });
await small.setContent(coverHtml(false), { waitUntil: 'load' });
await small.evaluate(() => document.fonts.ready);
await small.screenshot({ path: join(out, 'cover-front.png'), clip: { x: fx, y: b, width: TW * PX, height: TH * PX } });
await small.setContent(coverHtml(true), { waitUntil: 'load' });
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
im.save(sys.argv[2], 'PDF', resolution=im.width / W, quality=95, subsampling=0)
r = PdfReader(sys.argv[2]); w = PdfWriter()
for p in r.pages:
    p.scale_to(W * 72, H * 72)
    box = RectangleObject([0, 0, W * 72, H * 72])
    p.mediabox = box; p.cropbox = box; p.trimbox = box; p.bleedbox = box
    w.add_page(p)
w.write(sys.argv[2])`, coverPng, coverPdf, String(W), String(H)]);
const coverInfo = execFileSync('pdfinfo', [coverPdf], { encoding: 'utf8' });
const size = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(coverInfo);
if (!/Pages:\s+1\b/.test(coverInfo) || Math.abs(size[1] / 72 - W) > 0.002 || Math.abs(size[2] / 72 - H) > 0.002) throw new Error(`The cover PDF is the wrong size: ${size && size.slice(1).join(' x ')} pt.`);

// ---------------------------------------------------------------- record
const book = {
  volume: vol, title: BOOK.title, subtitle: BOOK.subtitle, made: new Date().toISOString().slice(0, 10), puzzleCount: puzzles.length,
  interior: { pages: pageCount, trim: '8.5 x 11 in', bleed: false, ink: 'black', paper: 'white' },
  cover: { widthIn: W, heightIn: H, spineIn: spine, spineText },
  print: { cost: cost.cost, listPrice: BOOK.price, royalty: roy.amazon, rate: roy.rate, minimumPrice: minimumPrice(cost.cost), expandedRoyalty: royEx.expanded, expandedMinimum: minimumPrice(cost.cost, { expanded: true }) },
  checks: { engineGuard: 'passed', independentChecker: 'passed', printedDigitsReadBack: pc.digits, fontsEmbedded: pc.fonts, turnedDown: rejected },
  chapters: chapters.map((ch) => ({ name: ch.name, level: ch.rank, stars: ch.level, puzzles: [ch.items[0].n, ch.items.at(-1).n], page: layout.where[`ch-${ch.id}`] })),
  puzzles: puzzles.map((x) => ({
    n: x.n, title: x.title, chapter: x.ch.name, level: x.ch.rank, page: layout.where[`p-${x.n}`], seed: x.p.seed, fingerprint: x.p.fingerprint,
    givenCount: x.p.givens.filter(Boolean).length, hardestStep: x.ch.level, checkerGrade: gradeOf(x.p.givens), toughness: x.p.toughness,
    techniques: x.p.techniques.map((t) => NP_TECHNIQUES[t].name),
    givens: x.p.givens.join(''), solution: x.p.solution.join(''),
  })),
};
writeFileSync(join(out, 'book.json'), `${JSON.stringify(book, null, 2)}\n`);
if (!before) record.volumes[vol] = { seed: V.seed, made: book.made, title: BOOK.title, fingerprints: puzzles.map((x) => x.p.fingerprint) };
writeFileSync(idFile, `${JSON.stringify(record, null, 2)}\n`);
console.log(`Interior: ${pageCount} pages. Cover: ${W} x ${H} in, spine ${spine} in${spineText ? '' : ' (too thin for spine text)'}.`);
console.log(`Printing $${cost.cost.toFixed(2)}; at $${BOOK.price} the royalty is $${roy.amazon.toFixed(2)} a copy.`);
console.log(`Done: ${out}`);
