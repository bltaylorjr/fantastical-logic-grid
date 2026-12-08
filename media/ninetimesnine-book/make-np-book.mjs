// The NINETIMESNINE Christmas Puzzle Book: a print-on-demand paperback for
// Amazon KDP, made from the game's own NINETIMESNINE engine (classic 9x9).
//
//   node media/ninetimesnine-book/make-np-book.mjs [volume]   (default 1)
//
// Writes media/ninetimesnine-book/out/vol-<n>/:
//   interior.pdf     8.5 x 11 in, no bleed, black ink, KDP margins
//   cover.pdf        full wrap (back, spine, front), 0.125 in bleed, color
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
// Needs: npm ci, npm i --no-save @fontsource/playfair-display
// @fontsource/mountains-of-christmas @fontsource/source-sans-3, Playwright's
// Chromium, poppler-utils (pdfinfo, pdftotext), pip install pypdf.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { printerFromEnv, padPdf, spineFor } from '../editions/printers.mjs';
import { esc } from '../../scripts/worksheet.mjs';
import { C, star, flake, holly } from '../christmas-book/art.mjs';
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

let s0 = 11;
const rnd = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };
// Falling snow and a few stars, scattered with a fixed seed so every build matches.
const snow = (w, h, k) => Array.from({ length: k }, () => {
  const x = rnd() * w, y = rnd() * h, r = 0.2 + rnd() * 0.8;
  return rnd() < 0.18 ? `<g opacity="${(0.25 + rnd() * 0.3).toFixed(2)}">${flake(+(x * 100).toFixed(2), +(y * 100).toFixed(2), +(r * 0.9).toFixed(2), '#ffffff', 0.12)}</g>`
    : `<circle cx="${(x * 100).toFixed(2)}" cy="${(y * 100).toFixed(2)}" r="${(r * 0.2).toFixed(2)}" fill="#fff" opacity="${(0.25 + rnd() * 0.45).toFixed(2)}"/>`;
}).join('');

// A snowy hillside along the foot of the whole wrap: two drifts, pine trees,
// a little village with lit windows on the front, all drawn here (no stock art).
// Units are hundredths of an inch.
const pine = (x, y, h, dark) => {
  const w = h * 0.62, t = [];
  for (let k = 0; k < 3; k++) {
    const top = y - h + k * h * 0.27, bot = y - h * 0.08 - (2 - k) * h * 0.2 + k * 0.02 * h;
    const half = w * (0.3 + k * 0.17);
    t.push(`<path d="M${x} ${top}L${x - half} ${bot}H${x + half}Z" fill="${dark}"/><path d="M${x} ${top}L${x - half * 0.35} ${top + (bot - top) * 0.35}L${x - half * 0.08} ${top + (bot - top) * 0.28}L${x + half * 0.12} ${top + (bot - top) * 0.38}L${x + half * 0.35} ${top + (bot - top) * 0.35}Z" fill="#f4f8fb"/>`);
  }
  return `<rect x="${x - h * 0.04}" y="${y - h * 0.12}" width="${h * 0.08}" height="${h * 0.12}" fill="#4a3220"/>${t.join('')}`;
};
const house = (x, y, w, h, wall, roof) => {
  const win = (wx, wy) => `<rect x="${wx}" y="${wy}" width="${w * 0.18}" height="${w * 0.2}" fill="#ffd36b"/><path d="M${wx + w * 0.09} ${wy}v${w * 0.2}M${wx} ${wy + w * 0.1}h${w * 0.18}" stroke="${wall}" stroke-width="${w * 0.025}"/>`;
  return `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${wall}"/>
<path d="M${x - w * 0.1} ${y - h}L${x + w / 2} ${y - h - w * 0.5}L${x + w * 1.1} ${y - h}Z" fill="${roof}"/>
<path d="M${x - w * 0.12} ${y - h + 2}L${x + w / 2} ${y - h - w * 0.5 - 4}L${x + w * 1.12} ${y - h + 2}" stroke="#fff" stroke-width="${w * 0.09}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
<rect x="${x + w * 0.66}" y="${y - h - w * 0.42}" width="${w * 0.12}" height="${w * 0.22}" fill="${roof}"/>
${win(x + w * 0.14, y - h + h * 0.22)}${win(x + w * 0.68, y - h + h * 0.22)}<rect x="${x + w * 0.4}" y="${y - h * 0.5}" width="${w * 0.2}" height="${h * 0.5}" fill="${roof}"/>`;
};
const landscape = (Win, band, frontX) => {
  const w = Win * 100, h = band * 100, fx = frontX * 100;
  const back = `M0 ${h * 0.42}C${w * 0.12} ${h * 0.22} ${w * 0.24} ${h * 0.5} ${w * 0.38} ${h * 0.34}S${w * 0.62} ${h * 0.18} ${w * 0.78} ${h * 0.36}S${w * 0.94} ${h * 0.26} ${w} ${h * 0.32}V${h}H0Z`;
  const fore = `M0 ${h * 0.7}C${w * 0.15} ${h * 0.52} ${w * 0.3} ${h * 0.78} ${w * 0.46} ${h * 0.64}S${w * 0.7} ${h * 0.5} ${w * 0.84} ${h * 0.66}S${w * 0.96} ${h * 0.6} ${w} ${h * 0.62}V${h}H0Z`;
  const trees = [[0.03, 0.4, 70], [0.07, 0.44, 52], [0.3, 0.42, 62], [0.35, 0.4, 44], [0.555, 0.31, 58], [0.6, 0.33, 46], [0.9, 0.34, 66], [0.955, 0.32, 50]]
    .map(([px, py, th]) => pine(px * w, py * h + 10, th, '#123d2a')).join('');
  const village = [
    house(fx + 110, h * 0.5, 62, 42, '#7c2a2a', '#3b1a1a'),
    house(fx + 200, h * 0.46, 54, 38, '#2f4f6f', '#17283a'),
    house(fx + 565, h * 0.48, 66, 44, '#6b4a2b', '#33220f'),
    house(fx + 650, h * 0.5, 50, 34, '#7c2a2a', '#3b1a1a'),
  ].join('');
  const nearTrees = [[fx + 45, h * 0.74, 84], [fx + 225, h * 0.8, 56], [fx + 690, h * 0.78, 60], [fx + 785, h * 0.74, 88], [585, h * 0.8, 58]]
    .map(([x, y, th]) => pine(x, y, th, '#0d3322')).join('');
  return `<svg class="land" viewBox="0 0 ${w} ${h}" width="${Win}in" height="${band}in" aria-hidden="true">
<path d="${back}" fill="#cfdcea"/>${trees}${village}<path d="${fore}" fill="#f7fafc"/>${nearTrees}
<path d="${fore}" fill="none" stroke="#dfe8f1" stroke-width="2"/></svg>`;
};
// A crescent moon.
const moon = (size) => `<svg viewBox="0 0 100 100" width="${size}in" height="${size}in" aria-hidden="true"><defs><mask id="mm"><rect width="100" height="100" fill="#fff"/><circle cx="66" cy="38" r="40" fill="#000"/></mask><radialGradient id="mg"><stop offset="60%" stop-color="#fff6d6" stop-opacity=".35"/><stop offset="100%" stop-color="#fff6d6" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#mg)"/><circle cx="50" cy="50" r="34" fill="#fff3c9" mask="url(#mm)"/></svg>`;

// The front's hero: a puzzle grid wrapped as a present, ribbon and bow on top
// and a gift tag. The numbers are puzzle 1's real starting numbers.
const heroGift = () => {
  const s = 30, x0 = 25, y0 = 62, P = puzzles[0].p;
  const parts = [`<rect x="${x0 - 7}" y="${y0 - 7}" width="${9 * s + 14}" height="${9 * s + 14}" rx="7" fill="${C.cream}" stroke="${C.goldL}" stroke-width="3.5"/>`];
  parts.push(`<rect x="${x0 - 7}" y="${y0 + 9 * s + 7}" width="${9 * s + 14}" height="8" rx="4" fill="#000" opacity=".25"/>`);
  for (let k = 1; k < 9; k++) {
    const w = k % 3 ? 0.8 : 2.4;
    parts.push(`<path d="M${x0 + k * s} ${y0}v${9 * s}M${x0} ${y0 + k * s}h${9 * s}" stroke="#2a2a2a" stroke-width="${w}"/>`);
  }
  parts.push(`<rect x="${x0}" y="${y0}" width="${9 * s}" height="${9 * s}" fill="none" stroke="#111" stroke-width="3"/>`);
  // Ribbon down the middle column and across the middle row.
  parts.push(`<rect x="${x0 + 4 * s + 3}" y="${y0 - 7}" width="${s - 6}" height="${9 * s + 14}" fill="${C.red}" opacity=".9"/>`);
  parts.push(`<rect x="${x0 - 7}" y="${y0 + 4 * s + 3}" width="${9 * s + 14}" height="${s - 6}" fill="${C.red}" opacity=".9"/>`);
  P.givens.forEach((d, i) => {
    if (!d) return;
    const r = Math.floor(i / 9), c = i % 9, onRibbon = r === 4 || c === 4;
    parts.push(`<text x="${x0 + c * s + s / 2}" y="${y0 + r * s + s / 2 + 7.5}" text-anchor="middle" font-family="Source Sans 3" font-weight="700" font-size="21" fill="${onRibbon ? '#fff' : '#1d1d1d'}">${d}</text>`);
  });
  // Bow, sitting on top of the box (above the first row).
  const bx = x0 + 4.5 * s, by = y0 - 12;
  parts.push(`<path d="M${bx} ${by}c-24-36-66-34-58-8c5 14 34 14 58 8zM${bx} ${by}c24-36 66-34 58-8c-5 14-34 14-58 8z" fill="${C.red}" stroke="${C.deep}" stroke-width="2.2"/>
<path d="M${bx - 6} ${by - 4}c-14-12-34-14-36-4M${bx + 6} ${by - 4}c14-12 34-14 36-4" stroke="${C.deep}" stroke-width="2" fill="none" opacity=".7"/>
<ellipse cx="${bx}" cy="${by + 1}" rx="11" ry="9" fill="${C.deep}"/>`);
  // Gift tag on a string from the bow.
  const tx = x0 + 9 * s - 6, ty = y0 - 40;
  parts.push(`<path d="M${bx + 10} ${by}C${bx + 60} ${by - 24} ${tx - 10} ${ty - 6} ${tx + 6} ${ty + 6}" stroke="${C.goldL}" stroke-width="1.6" fill="none"/>
<g transform="rotate(14 ${tx + 24} ${ty + 22})"><path d="M${tx} ${ty + 10}l10-10h40v44h-40l-10-10z" fill="${C.cream}" stroke="${C.gold}" stroke-width="2"/><circle cx="${tx + 10}" cy="${ty + 22}" r="3" fill="none" stroke="${C.gold}" stroke-width="1.5"/>
<text x="${tx + 32}" y="${ty + 20}" text-anchor="middle" font-family="Mountains of Christmas" font-weight="700" font-size="11" fill="${C.deep}">To:</text><text x="${tx + 32}" y="${ty + 36}" text-anchor="middle" font-family="Mountains of Christmas" font-weight="700" font-size="13" fill="${C.green}">You!</text></g>`);
  // Holly on the box's corner.
  parts.push(holly(x0 + 2, y0 + 9 * s + 2, 1.15, -20));
  return `<svg viewBox="0 0 340 360" width="100%" aria-hidden="true">${parts.join('')}</svg>`;
};
const sample = puzzles[Math.floor(puzzles.length / 2)];
const coverCss = `${FONTS}
@page{size:${W}in ${H}in;margin:0}
*{box-sizing:border-box}
html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{width:${W}in;height:${H}in;position:relative;overflow:hidden;font-family:"Source Sans 3",Arial,sans-serif;color:#fff8ec;
 background:linear-gradient(to bottom,#0b1733 0,#14295a 45%,#24457d 80%,#2f5590 100%)}
.land{position:absolute;left:0;bottom:0}
.moon{position:absolute}
.snow{position:absolute;inset:0;width:100%;height:100%}
.panel{position:absolute;top:0;height:${H}in}
.back{left:0;width:${BLEED + TW}in;padding:${BLEED + 0.55}in .6in ${BLEED + 0.4}in ${BLEED + 0.6}in}
.front{left:${BLEED + TW + spine}in;width:${TW + BLEED}in;padding:${BLEED + 0.5}in ${BLEED + 0.55}in ${BLEED + 0.45}in .55in;text-align:center}
.spine{left:${BLEED + TW}in;width:${spine}in;background:${C.deep};border-left:2px solid ${C.gold};border-right:2px solid ${C.gold}}
.spine .t{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg);white-space:nowrap;font-family:"Playfair Display",serif;font-weight:700;color:${C.goldL};letter-spacing:.08em;font-size:${Math.min(14, Math.max(6, (spine - 0.125) * 72 * 0.62)).toFixed(1)}pt}
.spine .t span{color:#fff8ec;font-weight:400;margin-left:.4in}
.brand{font-family:"Playfair Display",serif;letter-spacing:.3em;font-size:13pt;color:${C.goldL};text-transform:uppercase}
.script{font-family:"Mountains of Christmas",serif;font-weight:700;font-size:66pt;line-height:.9;color:#fff;margin:.14in 0 0;text-shadow:0 4px 0 #0005}
h1{font-family:"Playfair Display",serif;font-weight:900;color:${C.goldL};font-size:52pt;line-height:1;margin:.04in 0 .02in;text-shadow:0 3px 0 #0006;letter-spacing:.01em}
.pb{font-family:"Playfair Display",serif;font-weight:700;font-size:20pt;letter-spacing:.22em;color:#fff8ec}
.ribbon{display:inline-block;background:${C.red};color:#fff;border:2px solid ${C.goldL};border-radius:99px;padding:.06in .3in;font-size:15pt;font-weight:700;letter-spacing:.03em;margin-top:.12in}
.hero{width:4.5in;margin:.1in auto 0}
.badges{display:flex;justify-content:center;gap:.16in;margin-top:.12in;font-size:12pt}
.badges span{border:1.5px solid ${C.goldL};border-radius:99px;padding:4px 14px;color:${C.goldL};background:#0002}
.author{position:absolute;left:0;right:0;bottom:${BLEED + 0.45}in;font-family:"Playfair Display",serif;font-size:17pt;letter-spacing:.2em;color:${C.deep};font-weight:700;text-transform:uppercase;z-index:2}
.back h2{font-family:"Playfair Display",serif;color:${C.goldL};font-size:23pt;line-height:1.15;margin:0 0 .14in}
.back p{font-size:12pt;line-height:1.45;margin:0 0 .12in}
.back ul{font-size:11.5pt;line-height:1.45;margin:.05in 0 .12in;padding-left:1.2em}
.back li{margin:0 0 .05in}
.back li::marker{color:${C.goldL}}
.mini{display:flex;gap:.3in;align-items:center;margin:.18in 0 0 .1in}
.mini .sheet{background:#fffdf7;color:#111;border-radius:4px;padding:.12in;transform:rotate(-2deg);box-shadow:0 6px 18px #0007}
.mini .cap{font-size:13pt;line-height:1.4}
.ladder{margin:.32in 0 0 .1in;width:5.6in;border:1.5px solid ${C.goldL};border-radius:10px;background:#0b173388;padding:.08in .2in}
.ladder div{display:flex;align-items:center;gap:.2in;padding:.045in 0;border-bottom:1px solid #f3d27a33;font-size:12pt}
.ladder div:last-child{border-bottom:0}
.ladder .nm{width:.9in;font-weight:700;color:${C.goldL}}
.ladder .ch{flex:1;font-family:"Playfair Display",serif;font-style:italic}
.ladder .st{display:flex;gap:3px}
table.np{border-collapse:collapse;border:2px solid #111}
table.np td{width:.25in;height:.25in;padding:0;border:.6px solid #666;text-align:center;vertical-align:middle;font-size:10.5pt;font-weight:700;color:#111}
table.np td.bl{border-left:2px solid #111}
table.np tr.bt td{border-top:2px solid #111}
.holly{position:absolute}
.site{font-family:"Playfair Display",serif;color:${C.pine};font-weight:700;font-size:12pt;letter-spacing:.08em;position:absolute;left:${BLEED + 0.6}in;bottom:${BLEED + 0.5}in}
.barcode{position:absolute;right:.25in;bottom:${BLEED + 0.25}in;width:2in;height:1.2in;background:#fff}
.guide .barcode{outline:2px dashed #39f}
.guide .safe{position:absolute;border:1px dashed #6cf;pointer-events:none}
`;
const hollySvg = (w, rot) => `<svg viewBox="-30 -20 60 40" width="${w}in" aria-hidden="true">${holly(0, 0, 1.2, rot)}</svg>`;
const coverBody = (guide) => `<body${guide ? ' class="guide"' : ''}>
<svg class="snow" viewBox="0 0 100 ${(100 * H / W).toFixed(2)}" preserveAspectRatio="none" aria-hidden="true">${snow(1, H / W, 220)}</svg>
${landscape(W, 2.5, BLEED + TW + spine)}
<div class="moon" style="left:${BLEED + TW - 1.7}in;top:${BLEED + 0.35}in">${moon(1.2)}</div>
<div class="panel back">
<h2>${puzzles.length} Christmas number puzzles.<br>One pencil. No guessing.</h2>
<p>Snow is falling, the cocoa is hot and the grids are waiting. Fill every row, column and box with the numbers 1 to 9, one simple rule that keeps you thinking from the first snowflake to the midnight star.</p>
<ul>
<li><b>${puzzles.length} classic 9 × 9 puzzles</b>, each with its own little holiday scene</li>
<li><b>Five levels</b> that build step by step: Easy, Medium, Hard, Expert and Master</li>
<li>Every puzzle has <b>exactly one solution</b>, reachable by logic alone, checked twice by computer</li>
<li><b>One big puzzle per page</b> with large, clear numbers</li>
<li>A how-to-play guide, a page on every solving technique and <b>full solutions</b></li>
<li>Big 8.5 × 11 inch pages</li>
</ul>
<div class="mini"><div class="sheet">${grid(sample.p, 'p', 'cover')}</div><div class="cap">For ages 8 to adult.<br>A perfect stocking stuffer<br>for puzzle fans of<br>every level.</div></div>
<div class="ladder">${chapters.map((ch) => `<div><span class="nm">${esc(ch.rank)}</span><span class="ch">${esc(ch.name)}</span><span class="st">${Array.from({ length: 5 }, (_, i) => `<svg viewBox="0 0 20 20" width="15" height="15">${star(10, 10.6, 9.4, i < ch.level ? C.goldL : 'none').replace('/>', i < ch.level ? '/>' : ` stroke="${C.goldL}" stroke-width="1.2"/>`)}</svg>`).join('')}</span></div>`).join('')}</div>
<div class="site">PLAY FREE AT ${BOOK.page.toUpperCase()}</div>
<div class="barcode"></div>
</div>
<div class="panel spine">${spineText ? `<div class="t">NINETIMESNINE CHRISTMAS PUZZLE BOOK<span>${esc(BOOK.author.toUpperCase())}</span></div>` : ''}</div>
<div class="panel front">
<div class="brand">${esc(BOOK.brand)}</div>
<div class="script">Christmas</div>
<h1>NINETIMESNINE</h1>
<div class="pb">PUZZLE BOOK</div>
<div class="ribbon">${puzzles.length} Holiday 9 × 9 Number Puzzles</div>
<div class="hero">${heroGift()}</div>
<div class="badges"><span>Easy to Master</span><span>Full Solutions</span><span>Large Print</span></div>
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
const coverPdf = join(out, 'cover.pdf');
await cov.pdf({ path: coverPdf, width: `${W}in`, height: `${H}in`, printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
execFileSync('python3', ['-c', `import sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject
r = PdfReader(sys.argv[1]); w = PdfWriter()
for p in r.pages:
    box = RectangleObject([0, 0, float(sys.argv[2]), float(sys.argv[3])])
    p.mediabox = box; p.cropbox = box; p.trimbox = box; p.bleedbox = box
    w.add_page(p)
w.write(sys.argv[1])`, coverPdf, String(W * 72), String(H * 72)]);
const coverInfo = execFileSync('pdfinfo', [coverPdf], { encoding: 'utf8' });
if (!/Pages:\s+1\b/.test(coverInfo)) throw new Error('The cover PDF is not one page.');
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
