// Anagrams' definition for the shared game screen (modules/grid-kit/kit.js,
// kind 'letters', like the Crossword). One word in each row; cells hold 1 to
// 26 (A to Z) and the squares past a word's end are not cells at all. Typing
// runs along the row and on to the next word. The scramble and clue for the
// row you are on show above the board, and every row's are listed beside it.
// From Medium up, circled squares collect the letters of the mystery word in
// the last row.
import { cleanStory } from '../grid-kit/story.js';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SIZES = [4, 5, 6, 7, 8];
const MAX_COLS = 10;
const LEVEL_IDS = ['basic', 'easy', 'medium', 'hard', 'expert', 'master'];
const L = (v) => String.fromCharCode(64 + v);

const LEVELS = [
  { id: 'basic', name: 'Basic', note: 'Four or five short words, with clues', sizes: [4, 5] },
  { id: 'easy', name: 'Easy', note: 'Five or six words, with clues', sizes: [5, 6] },
  { id: 'medium', name: 'Medium', note: 'Your first mystery word', sizes: [6, 7] },
  { id: 'hard', name: 'Hard', note: 'Longer words, trickier clues', sizes: [7] },
  { id: 'expert', name: 'Expert', note: 'No clues until you ask', sizes: [7, 8] },
  { id: 'master', name: 'Master', note: 'Seven long words, no clues', sizes: [8] },
];

// Which word each square belongs to.
const cache = new WeakMap();
function info(p) {
  let x = cache.get(p);
  if (x) return x;
  const at = Array(p.size * p.cols).fill(null);
  for (const w of p.words) for (const c of w.cells) at[c] = w;
  x = { at, circles: new Set(p.circles || []) };
  cache.set(p, x);
  return x;
}
const wordAt = (p, i) => info(p).at[i] || null;
const spaced = (s) => s.split('').join(' ');

const CSS = `
.gk-app .gk-board.gk-ag { gap: 0; background: transparent; box-shadow: none; aspect-ratio: auto; overflow: visible; display: block; max-width: calc(var(--c) * 76px); margin-inline: auto; }
.gk-app .gk-ag .gk-row { gap: 4px; margin: 0 0 4px; }
.gk-app .gk-ag .gk-cell { position: relative; border: 1.5px solid var(--gk-border); border-radius: 8px; margin: 0; background: var(--gk-bg); aspect-ratio: 1; }
.gk-app .gk-ag .ag-gap { aspect-ratio: 1; }
.gk-app .gk-ag .gk-row.ag-final { margin-top: 10px; padding-top: 10px; border-top: 2px dashed var(--gk-border); }
.gk-app .gk-ag .ag-final .gk-cell { border-color: var(--gk-accent); }
.gk-app .gk-ag .gk-cell .v { font-size: calc(min(92vw, 560px) / var(--c) * .5); font-weight: 700; text-transform: uppercase; }
.gk-app .gk-ag .gk-cell.ag-circle::before { content: ""; position: absolute; inset: 8%; border: 2px solid var(--gk-accent); border-radius: 50%; pointer-events: none; }
.gk-app .gk-ag .gk-cell.peer { background: color-mix(in srgb, var(--gk-accent) 16%, var(--gk-bg)); }
.gk-app .gk-ag .gk-cell.sel { background: color-mix(in srgb, var(--gk-accent) 38%, var(--gk-bg)); box-shadow: inset 0 0 0 3px var(--gk-focus); }
.gk-app .gk-ag .gk-cell .gk-notes { display: none; }
.gk-app .gk-ag.won .gk-cell .v { color: var(--gk-hint); }
.gk-app .ag-bar { margin: 0 0 8px; padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--gk-accent) 14%, var(--gk-bg)); font-size: 1.05rem; min-height: 2.6em; }
.gk-app .ag-bar b { margin-right: .4em; }
.gk-app .gk-clues li.ag-mystery .ag-clue { grid-column: 2 / -1; }
.gk-app .ag-bar .ag-scr, .gk-app .gk-clues .ag-scr { font-family: ui-monospace, "Cascadia Mono", Menlo, monospace; font-weight: 700; letter-spacing: .18em; }
.gk-app .gk-clues { display: grid; grid-template-columns: 1fr; gap: 12px; margin: 0 0 12px; }
.gk-app .gk-clues h3 { margin: 0 0 4px; font-size: 1rem; }
.gk-app .gk-clues ol { list-style: none; margin: 0; padding: 0; }
.gk-app .gk-clues li button { all: unset; display: grid; grid-template-columns: 1.4em auto 1fr; align-items: baseline; gap: 2px 10px; width: 100%; box-sizing: border-box; padding: 5px 6px; border-radius: 6px; cursor: pointer; line-height: 1.35; }
.gk-app .gk-clues li button:focus-visible { outline: 3px solid var(--gk-focus); }
.gk-app .gk-clues li button b { min-width: 1.4em; }
.gk-app .gk-clues li .ag-clue { color: var(--gk-muted); }
.gk-app .gk-clues li.on button { background: color-mix(in srgb, var(--gk-accent) 24%, var(--gk-bg)); }
.gk-app .gk-clues li.done button { color: var(--gk-muted); }
.gk-app .gk-clues li.done .ag-scr { text-decoration: line-through; }
.gk-app .gk-keys { display: flex; flex-direction: column; gap: 6px; margin: 0 0 12px; }
.gk-app .gk-keyrow { display: flex; gap: 4px; justify-content: center; }
.gk-app .gk-key { flex: 1 1 0; max-width: 44px; min-height: 48px; border-radius: 8px; border: 1px solid var(--gk-border); background: var(--gk-bg); color: var(--gk-text); font: inherit; font-weight: 700; font-size: 1.05rem; cursor: pointer; }
.gk-app .gk-key.wide { max-width: 64px; flex-grow: 1.5; }
.gk-app .gk-key:active { transform: scale(.95); }
@media (max-width: 720px) {
  .gk-app .gk-keys { position: sticky; bottom: 0; z-index: 5; padding: 6px 4px calc(6px + env(safe-area-inset-bottom)); background: var(--gk-bg); border-top: 1px solid var(--gk-border); margin: 0 -8px 12px; }
  .gk-app .gk-key { min-height: 44px; font-size: 1rem; }
}
:root[data-theme="contrast"] .gk-app .gk-ag .gk-cell { background: #000; color: #fff; border-color: #fff; }
:root[data-theme="contrast"] .gk-app .gk-ag .gk-cell.ag-circle::before { border-color: #ff0; }
`;
function addStyle(el) {
  const doc = el.ownerDocument;
  if (!doc || doc.getElementById('ag-style')) return;
  const s = doc.createElement('style');
  s.id = 'ag-style';
  s.textContent = CSS;
  doc.head.append(s);
}

function clueList(p) {
  const row = (w) => w.final
    ? `<li data-n="${w.n}" class="ag-mystery"><button type="button" data-cell="${w.cells[0]}"><b>${w.n}</b><span>Mystery word (${w.cells.length} letters)</span><span class="ag-clue">${esc(w.clue)}. Shuffle the circled letters.</span></button></li>`
    : `<li data-n="${w.n}"><button type="button" data-cell="${w.cells[0]}"><b>${w.n}</b><span class="ag-scr">${esc(w.scramble)}</span>${w.showClue ? `<span class="ag-clue">${esc(w.clue)}</span>` : ''}</button></li>`;
  return `<section aria-label="Scrambled words"><h3>Scrambled words</h3><ol>${p.words.map(row).join('')}</ol></section>`;
}

export const def = {
  id: 'ag',
  name: 'Anagrams',
  kind: 'letters',
  maxValue: 26,
  eyebrow: 'The Logic Grid · Word puzzles',
  lede: 'Put each scrambled word back in order, then shuffle the circled letters into the mystery word. Every puzzle is built fresh for you from a real dictionary, and every scramble spells exactly one word, so there is always one right answer.',
  boardHelp: 'Type letters. Typing runs along the word; Tab goes to the next word.',
  keysHelp: 'Type a letter to fill the square; typing moves along the word and on to the next one. Arrow keys move. Tab goes to the next word, Shift+Tab back. Backspace erases and goes back. ? gives a hint, ! checks, Esc pauses, Ctrl+Z undoes.',
  levels: LEVELS,
  daily: ['expert', 'basic', 'easy', 'medium', 'medium', 'hard', 'hard'],
  par: { basic: 60e3, easy: 120e3, medium: 240e3, hard: 420e3, expert: 600e3, master: 900e3 },
  simpleTechniques: ['clue', 'unscramble'],
  sizeLabel: (n) => `${n} words`,
  titleOf: (p) => p.story?.title || `${p.difficulty.name} Anagrams`,
  solvedTitle: (p) => (p.final ? `Solved! The mystery word is ${p.final.answer.toLowerCase()}.` : 'Every word is back in order!'),
  leftWord: 'square',
  coach: [
    'Tap a square and type. Typing runs along the word and on to the next one.',
    'Start with the shortest words, and read the clue beside each scramble.',
    'From Medium up, the circled letters spell the mystery word in the last row. Its clue says what kind of word it is.',
    'Stuck? Hint points to the easiest word now, then its first letter, then gives one letter.',
  ],
  badges: [
    { id: 'ag-master', name: 'Word wizard', note: 'Solve a Master anagram puzzle', test: (s) => s.solved.some((r) => r.d === 'master') },
    { id: 'ag-clean', name: 'Clean sheet', note: 'Solve a Medium or harder anagram puzzle with no hints or mistakes', test: (s) => s.solved.some((r) => ['medium', 'hard', 'expert', 'master'].includes(r.d) && !r.hints && !r.mistakes) },
  ],
  digits: () => [...Array(26)].map((_, k) => k + 1),
  clashes: () => new Set(),
  playable: (p, i) => !p.blocks[i],
  cellLabel: (p, i) => {
    const w = wordAt(p, i);
    if (!w) return `Row ${Math.floor(i / p.cols) + 1}`;
    const circled = info(p).circles.has(i) ? ', circled' : '';
    return w.final
      ? `Mystery word, square ${w.cells.indexOf(i) + 1} of ${w.cells.length}: ${w.clue}`
      : `Word ${w.n}, ${spaced(w.scramble)}, square ${w.cells.indexOf(i) + 1} of ${w.cells.length}${circled}${w.showClue ? `: ${w.clue}` : ''}`;
  },
  peers: (p, i) => wordAt(p, i)?.cells.filter((x) => x !== i) || [],
  units: (p, i) => { const w = wordAt(p, i); return w ? [w.cells] : []; },
  // Arrows: left and right along the word, up and down to the word above or below (its last square if it is shorter).
  move(p, i, dr, dc) {
    const C = p.cols;
    let r = Math.floor(i / C), c = i % C;
    if (dc) {
      c += dc;
      return c >= 0 && c < C && !p.blocks[r * C + c] ? r * C + c : -1;
    }
    r += dr;
    if (r < 0 || r >= p.size) return -1;
    const w = p.words[r];
    return w.cells[Math.min(c, w.cells.length - 1)];
  },
  advance(p, i, dir, step, valueAt) {
    const w = wordAt(p, i);
    if (!w) return -1;
    const k = w.cells.indexOf(i) + step;
    if (k >= 0 && k < w.cells.length) {
      if (step > 0) return w.cells.slice(k).find((x) => !valueAt(x)) ?? w.cells[k];
      return w.cells[k];
    }
    if (step < 0) return -1;
    return def.nextWord(p, i, 'A', 1, valueAt)[0];
  },
  turn: () => 'A',
  dirFor: () => 'A',
  canGo: (p, i, dir) => dir === 'A',
  nextWord(p, i, dir, step, valueAt) {
    const list = p.words;
    let k = list.indexOf(wordAt(p, i));
    for (let t = 0; t < list.length; t++) {
      k = (k + step + list.length) % list.length;
      const empty = list[k].cells.find((x) => !valueAt(x));
      if (empty != null || t === list.length - 1) return [empty ?? list[k].cells[0], 'A'];
    }
    return [i, 'A'];
  },
  buildBoard(el, p) {
    addStyle(el);
    el.classList.add('gk-ag');
    const C = p.cols, circles = info(p).circles;
    el.style.setProperty('--n', p.size);
    el.style.setProperty('--c', C);
    let html = '';
    for (const w of p.words) {
      html += `<div class="gk-row${w.final ? ' ag-final' : ''}">`;
      for (let c = 0; c < C; c++) {
        const i = (w.n - 1) * C + c;
        if (p.blocks[i]) { html += '<div class="ag-gap" aria-hidden="true"></div>'; continue; }
        html += `<div class="gk-cell${circles.has(i) ? ' ag-circle' : ''}" data-i="${i}"><span class="v"></span><span class="gk-notes"></span></div>`;
      }
      html += '</div>';
    }
    el.innerHTML = html;
    const wrap = el.closest('.gk-board-wrap');
    if (wrap && !wrap.querySelector('.ag-bar')) wrap.insertAdjacentHTML('afterbegin', '<p class="ag-bar" aria-live="polite"></p>');
    const box = el.closest('.gk-app')?.querySelector('#ag-clues');
    if (box && el.id === 'ag-board') {
      box.innerHTML = clueList(p);
      box.onclick = (e) => {
        const b = e.target.closest('[data-cell]');
        if (b && box.selectClue) box.selectClue(Number(b.dataset.cell), 'A');
      };
    }
  },
  paint(board, { p, value, sel, select }) {
    if (board.id !== 'ag-board') return;
    const app = board.closest('.gk-app');
    const w = wordAt(p, sel);
    const bar = app?.querySelector('.ag-bar');
    if (bar) {
      if (!w) bar.textContent = '';
      else if (w.final) {
        const got = p.words.filter((x) => !x.final).flatMap((x) => x.circles).map((x) => (value(x) ? L(value(x)) : '_'));
        bar.innerHTML = `<b>Mystery word</b>${esc(w.clue)}. Circled letters: <span class="ag-scr">${esc(got.join(''))}</span>`;
      } else bar.innerHTML = `<b>${w.n}</b><span class="ag-scr">${esc(w.scramble)}</span>${w.showClue ? ` ${esc(w.clue)}` : ''}`;
    }
    const box = app?.querySelector('#ag-clues');
    if (!box) return;
    box.selectClue = (i, d) => select(i, d);
    for (const li of box.querySelectorAll('li[data-n]')) {
      const ent = p.words[Number(li.dataset.n) - 1];
      li.classList.toggle('on', !!w && w === ent);
      li.classList.toggle('done', !!ent && ent.cells.every((x) => value(x)));
    }
  },
  shareCells: (p) => p.blocks.map((b) => (b ? 0 : 1)),
  printCss: `table.ag { border-collapse: separate; border-spacing: 1.2mm; margin: 0 auto 4mm; }
    table.ag td { width: var(--s); height: var(--s); min-width: var(--s); border: 0.35mm solid #000; border-radius: 1.2mm; padding: 0; text-align: center; vertical-align: middle; position: relative; }
    table.ag td.g { border: 0; }
    table.ag td.o::before { content: ""; position: absolute; inset: 8%; border: 0.3mm solid #555; border-radius: 50%; }
    table.ag td i { font-style: normal; font-weight: 700; font-size: calc(var(--s) * 0.55); }
    table.ag th { text-align: right; padding-right: 3mm; font: 700 12pt ui-monospace, Menlo, monospace; letter-spacing: 0.15em; white-space: nowrap; }
    table.ag tr.f td:not(.g) { border-width: 0.6mm; }
    table.ag th small { display: block; font: 400 8.5pt "Atkinson Hyperlegible", system-ui, sans-serif; letter-spacing: 0; max-width: 60mm; white-space: normal; }`,
  printBoard(p, values) {
    const s = p.cols <= 6 ? 12 : p.cols <= 8 ? 10.5 : 9;
    const circles = info(p).circles;
    let rows = '';
    for (const w of p.words) {
      const head = w.final ? `Mystery<small>${esc(w.clue)}</small>` : `${esc(w.scramble)}${w.showClue ? `<small>${esc(w.clue)}</small>` : ''}`;
      rows += `<tr${w.final ? ' class="f"' : ''}><th>${head}</th>`;
      for (let c = 0; c < p.cols; c++) {
        const i = (w.n - 1) * p.cols + c;
        if (p.blocks[i]) { rows += '<td class="g"></td>'; continue; }
        const v = Number(values[i]);
        rows += `<td class="${circles.has(i) ? 'o' : ''}">${v ? `<i>${L(v)}</i>` : ''}</td>`;
      }
      rows += '</tr>';
    }
    return `<table class="ag" style="--s:${s}mm">${rows}</table>`;
  },
  // A puzzle from a saved game or a file, checked before it reaches the page.
  cleanPuzzle(p) {
    if (!p || typeof p !== 'object') return null;
    const R = Number(p.size), C = Number(p.cols);
    if (!SIZES.includes(R) || !Number.isInteger(C) || C < 3 || C > MAX_COLS) return null;
    const cells = R * C;
    const arr = (a, ok) => (Array.isArray(a) && a.length === cells && a.every(ok) ? a.map(Number) : null);
    const blocks = arr(p.blocks, (v) => v === 0 || v === 1);
    const solution = arr(p.solution, (v) => Number.isInteger(v) && v >= 0 && v <= 26);
    if (!blocks || !solution || solution.some((v, i) => !blocks[i] !== v > 0)) return null;
    const str = (s, n = 300) => String(s ?? '').slice(0, n);
    const cellOk = (c) => Number.isInteger(c) && c >= 0 && c < cells && !blocks[c];
    if (!Array.isArray(p.words) || p.words.length !== R) return null;
    const words = p.words.map((w, r) => {
      if (!w || !Array.isArray(w.cells) || !w.cells.length || w.cells.some((c, k) => c !== r * C + k || !cellOk(c))) return null;
      const answer = str(w.answer, 30).toUpperCase().replace(/[^A-Z]/g, '');
      if (answer.length !== w.cells.length || w.cells.some((c, k) => solution[c] !== answer.charCodeAt(k) - 64)) return null;
      const final = !!w.final;
      const scramble = final ? '' : str(w.scramble, 30).toUpperCase().replace(/[^A-Z]/g, '');
      if (!final && [...scramble].sort().join('') !== [...answer].sort().join('')) return null;
      return { n: r + 1, cells: w.cells.slice(), answer, scramble, clue: str(w.clue), clueLevel: Number(w.clueLevel) || 0, clueKind: str(w.clueKind, 30), circles: (Array.isArray(w.circles) ? w.circles : []).filter((c) => w.cells.includes(c)).slice(0, 4), final, showClue: final || !!w.showClue };
    });
    if (words.includes(null) || words.slice(0, -1).some((w) => w.final)) return null;
    // Every open square belongs to a word.
    if (words.reduce((s, w) => s + w.cells.length, 0) !== blocks.filter((b) => !b).length) return null;
    const fin = words.find((w) => w.final);
    const lvl = LEVEL_IDS.includes(p.difficulty?.id) ? p.difficulty.id : 'medium';
    return {
      kind: 'anagrams', game: 'ag', id: str(p.id, 80), seed: str(p.seed, 80), size: R, cols: C, blocks, solution,
      givens: Array(cells).fill(0), circles: words.flatMap((w) => w.circles).sort((a, b) => a - b),
      words,
      final: fin ? { answer: fin.answer, set: str(p.final?.set, 30), clue: fin.clue } : null,
      difficulty: { id: lvl, name: LEVELS.find((l) => l.id === lvl).name },
      solvePath: (Array.isArray(p.solvePath) ? p.solvePath : []).slice(0, 40).map((s) => ({
        technique: str(s?.technique, 40), techniqueName: str(s?.techniqueName, 60), why: str(s?.why),
        marks: Array.isArray(s?.marks) ? s.marks.filter((m) => Array.isArray(m) && cellOk(m[0]) && Number.isInteger(m[1]) && m[1] >= 1 && m[1] <= 26).map((m) => [m[0], m[1]]).slice(0, MAX_COLS) : [],
        cells: Array.isArray(s?.cells) ? s.cells.filter(cellOk).slice(0, MAX_COLS) : [],
      })),
      toughness: Number(p.toughness) || 0, fingerprint: str(p.fingerprint, 80),
      rules: (Array.isArray(p.rules) ? p.rules : []).slice(0, 8).map((r) => str(r)),
      story: cleanStory(p.story),
    };
  },
  howto: `
    <div class="gk-howto-cols"><div>
    <h3>The goal</h3>
    <p>Each row holds one word with its letters shuffled. Write the word back in order, one letter in each square.</p>
    <h3>The mystery word</h3>
    <p>From Medium up, some squares are circled. When every word is in, the circled letters, shuffled together, spell the mystery word in the last row. Its clue says what kind of word it is.</p>
    <h3>Typing</h3>
    <ul>
      <li>Tap a square and type. Typing runs along the word and on to the next one.</li>
      <li>Tap any word in the list to jump to it. Tab goes to the next word.</li>
      <li>Backspace erases and goes back. Check marks wrong letters in red.</li>
    </ul>
    <h3>Where to start</h3>
    <ol>
      <li>Short words first: four or five letters have few ways to go.</li>
      <li>Look for common endings, such as -ING, -ED, -ER and -S, and set those letters aside.</li>
      <li>Every scramble spells exactly one dictionary word, so when you find a real word, it is the answer.</li>
    </ol>
    </div>
    <div class="gk-howto-ex"><p><b>A worked example</b></p>
    <p>Row 1: N O L E M, with the clue "Sweet fruit with a hard rind".</p>
    <p>Five letters, a fruit: MELON. If its M is circled, M is one of the mystery word's letters.</p>
    <p>Keys: type letters, arrows move, Tab next word, ? hint, ! check.</p></div></div>`,
};
