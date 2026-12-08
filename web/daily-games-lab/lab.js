// The Daily Games Lab (web/daily-games-lab/): a hidden test page for ten new
// daily games. Not linked from anywhere, noindex, left out of the service
// worker's precache. Each game has 60 puzzles in data/<game>.json; the puzzle
// number for a UTC day counts from 8 Dec 2026 and wraps at 60. Progress is
// kept in this browser only (localStorage flg.lab.v1).
//
// Word: Groups, Word Guess, Letter Wheel, Mini Crossword.
// Trivia: Timeline, Higher or Lower, Trivia Ladder, Clue Reveal.
// Number: Target, Estimation.
// Hand-written sets are checked by scripts/lab-games-check.mjs; the computer-
// built ones come from scripts/lab-games-build.mjs.

try { const s = JSON.parse(localStorage.getItem('flg.settings') || '{}'); if (s.colorTheme && s.colorTheme !== 'system') document.documentElement.dataset.theme = s.colorTheme; } catch (e) { /* no saved theme */ }

const DAYS = 60;
const START = Date.UTC(2026, 11, 8);
const KEY = 'flg.lab.v1';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mod = (n, m) => ((n % m) + m) % m;
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let a = hash(seed); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const shuffle = (arr, r) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const todayNum = () => { const d = new Date(); return mod(Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - START) / 864e5), DAYS) + 1; };
const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`;

let store = {};
try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { store = {}; }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage full or off */ } };

const cache = {}, loaded = {};
const load = (name) => (cache[name] ||= fetch(`data/${name}.json`).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json(); }));

const view = { game: 'groups', n: todayNum(), msg: '', onKey: null };
const panel = $('#lab-panel');

const share = (text) => `<pre class="lab-share">${esc(text)}</pre><button class="btn primary" type="button" data-copy>Copy result</button>`;
const result = (title, body, text) => `<div class="lab-result"><h3>${esc(title)}</h3>${body}${share(text)}</div>`;
const msgLine = () => `<p class="lab-msg" role="status">${esc(view.msg)}</p>`;
const head = (g) => `<h2>${esc(g.name)} <span class="muted">#${view.n}</span></h2><p class="lab-how">${esc(g.how)}</p>`;
const SQ = ['🟨', '🟩', '🟦', '🟪'];

// ---------- keyboard used by Word Guess and Mini Crossword ----------
const KB = ['QWERTYUIOP', 'ASDFGHJKL', '+ZXCVBNM-'];
const keyboard = (marks = {}, enter = true) => `<div class="kb" aria-label="Keyboard">${KB.map((row) => `<div>${[...row].map((k) => {
  if (k === '+') return enter ? '<button type="button" class="wide" data-k="Enter">Enter</button>' : '';
  if (k === '-') return '<button type="button" class="wide" data-k="Backspace" aria-label="Delete">⌫</button>';
  return `<button type="button" data-k="${k}" class="${marks[k] || ''}">${k}</button>`;
}).join('')}</div>`).join('')}</div>`;
const bindKeyboard = (el) => $$('.kb [data-k]', el).forEach((b) => { b.onclick = () => view.onKey?.({ key: b.dataset.k, preventDefault() {} }); });

// ---------- Groups ----------
function groups(g, data, st) {
  const P = data[view.n - 1].groups;
  const s = st(() => ({ order: shuffle(P.flatMap((x) => x.words), rng(`gp${view.n}`)), solved: [], sel: [], miss: 0, tries: [], done: false, won: false }));
  const lvl = (w) => P.findIndex((x) => x.words.includes(w));
  const gone = new Set(s.solved.flatMap((i) => P[i].words));
  const bars = s.solved.map((i) => `<div class="gp-solved g${i}"><b>${esc(P[i].name)}</b><span>${P[i].words.map(esc).join(', ')}</span></div>`).join('');
  const tiles = s.order.filter((w) => !gone.has(w)).map((w) => `<button type="button" class="gp-tile${w.length >= 9 ? ' long' : w.length >= 7 ? ' mid' : ''}" data-w="${esc(w)}" aria-pressed="${s.sel.includes(w)}">${esc(w)}</button>`).join('');
  const text = `The Logic Grid · Groups #${view.n}\n${s.tries.map((t) => t.l.map((l) => SQ[l]).join('')).join('\n')}`;
  panel.innerHTML = `${head(g)}<div class="gp-grid">${bars}${tiles}</div>
  ${s.done ? result(s.won ? (s.miss ? `Solved with ${plural(s.miss, 'mistake')}` : 'Perfect sort') : 'Out of guesses', '', text)
    : `<div class="lab-dots">Mistakes left ${[0, 1, 2, 3].map((i) => `<i class="${i < 4 - s.miss ? '' : 'gone'}"></i>`).join('')}</div>${msgLine()}
  <div class="lab-row"><button class="btn" type="button" id="gp-shuf">Shuffle</button><button class="btn" type="button" id="gp-clear" ${s.sel.length ? '' : 'disabled'}>Deselect</button><button class="btn primary" type="button" id="gp-sub" ${s.sel.length === 4 ? '' : 'disabled'}>Submit</button></div>`}`;
  if (s.done) return;
  $$('.gp-tile', panel).forEach((b) => { b.onclick = () => { const w = b.dataset.w; view.msg = ''; if (s.sel.includes(w)) s.sel = s.sel.filter((x) => x !== w); else if (s.sel.length < 4) s.sel.push(w); draw(); }; });
  $('#gp-shuf').onclick = () => { s.order = shuffle(s.order, Math.random); view.msg = ''; draw(); };
  $('#gp-clear').onclick = () => { s.sel = []; view.msg = ''; draw(); };
  $('#gp-sub').onclick = () => {
    const ls = s.sel.map(lvl), key = s.sel.slice().sort().join();
    if (s.tries.some((t) => t.key === key)) { view.msg = 'You already tried those four.'; return draw(); }
    s.tries.push({ key, l: ls });
    if (ls.every((l) => l === ls[0])) { s.solved.push(ls[0]); s.sel = []; view.msg = ''; if (s.solved.length === 4) s.done = s.won = true; }
    else {
      s.miss++;
      const most = Math.max(...[0, 1, 2, 3].map((l) => ls.filter((x) => x === l).length));
      view.msg = most === 3 ? 'One away.' : 'Not a group.';
      if (s.miss >= 4) { s.done = true; s.sel = []; view.msg = ''; [0, 1, 2, 3].forEach((i) => { if (!s.solved.includes(i)) s.solved.push(i); }); }
    }
    draw();
  };
}

// ---------- Word Guess ----------
const scoreGuess = (guess, ans) => {
  const res = Array(5).fill('miss'), left = {};
  for (let i = 0; i < 5; i++) { if (guess[i] === ans[i]) res[i] = 'hit'; else left[ans[i]] = (left[ans[i]] || 0) + 1; }
  for (let i = 0; i < 5; i++) if (res[i] !== 'hit' && left[guess[i]]) { res[i] = 'near'; left[guess[i]]--; }
  return res;
};
function wordGuess(g, data, st) {
  const ans = data.answers[view.n - 1];
  const valid = (cache.wgSet ||= new Set([...data.guesses, ...data.answers]));
  const s = st(() => ({ rows: [], cur: '', done: false, won: false }));
  const marks = {}, rank = { miss: 1, near: 2, hit: 3 };
  for (const r of s.rows) scoreGuess(r, ans).forEach((m, i) => { const k = r[i]; if (!marks[k] || rank[m] > rank[marks[k]]) marks[k] = m; });
  const rows = Array.from({ length: 6 }, (_, i) => {
    const word = s.rows[i] || (i === s.rows.length && !s.done ? s.cur : '');
    const res = s.rows[i] ? scoreGuess(s.rows[i], ans) : [];
    return `<div class="wg-row${i === s.rows.length && view.shake ? ' shake' : ''}">${Array.from({ length: 5 }, (_, j) => `<div class="wg-cell ${res[j] || (word[j] ? 'full' : '')}">${esc(word[j] || '')}</div>`).join('')}</div>`;
  }).join('');
  view.shake = false;
  const text = `The Logic Grid · Word Guess #${view.n} ${s.won ? s.rows.length : 'X'}/6\n${s.rows.map((r) => scoreGuess(r, ans).map((m) => ({ hit: '🟩', near: '🟨', miss: '⬜' }[m])).join('')).join('\n')}`;
  panel.innerHTML = `${head(g)}<div class="wg-board" role="grid" aria-label="Guesses">${rows}</div>${s.done ? result(s.won ? `Got it in ${s.rows.length}` : `The word was ${ans}`, '', text) : `${msgLine()}${keyboard(marks)}`}`;
  if (s.done) { view.onKey = null; return; }
  bindKeyboard(panel);
  view.onKey = (e) => {
    const k = e.key;
    if (/^[a-z]$/i.test(k)) { if (s.cur.length < 5) { s.cur += k.toUpperCase(); view.msg = ''; draw(); } }
    else if (k === 'Backspace') { s.cur = s.cur.slice(0, -1); view.msg = ''; draw(); }
    else if (k === 'Enter') {
      e.preventDefault();
      if (s.cur.length < 5) { view.msg = 'Five letters, please.'; view.shake = true; return draw(); }
      if (!valid.has(s.cur)) { view.msg = 'Not in the word list.'; view.shake = true; return draw(); }
      s.rows.push(s.cur); s.cur = '';
      if (s.rows.at(-1) === ans) s.done = s.won = true; else if (s.rows.length === 6) s.done = true;
      view.msg = ''; draw();
    }
  };
}

// ---------- Letter Wheel ----------
const wordPoints = (w) => (w.length === 4 ? 1 : w.length) + (new Set(w).size === 7 ? 7 : 0);
const RANKS = [[0, 'Getting started'], [0.08, 'Good start'], [0.18, 'Moving up'], [0.3, 'Good'], [0.45, 'Solid'], [0.6, 'Great'], [0.75, 'Amazing'], [1, 'Every word']];
function letterWheel(g, data, st) {
  const P = data[view.n - 1];
  const s = st(() => ({ found: [], cur: '', order: P.letters.slice(), done: false }));
  const max = P.core.reduce((t, w) => t + wordPoints(w), 0);
  const pts = s.found.reduce((t, w) => t + wordPoints(w), 0);
  const rank = RANKS.filter(([f]) => pts >= f * max).at(-1)[1];
  const letters = new Set([P.centre, ...P.letters]);
  const pos = s.order.map((c, i) => { const a = (-90 + 60 * i) * Math.PI / 180; return [c, 50 + 33 * Math.cos(a), 50 + 33 * Math.sin(a)]; });
  const missed = s.done ? P.core.filter((w) => !s.found.includes(w)) : [];
  const list = [...s.found.map((w) => [w, '']), ...missed.map((w) => [w, 'missed'])].sort((a, b) => a[0].localeCompare(b[0]));
  const text = `The Logic Grid · Letter Wheel #${view.n}\n${rank}: ${plural(s.found.length, 'word')}, ${plural(pts, 'point')}`;
  panel.innerHTML = `${head(g)}<div class="lw-wrap"><div>
    <div class="lw-word" aria-live="polite">${[...s.cur].map((c) => `<span class="${c === P.centre ? 'c' : ''}">${esc(c)}</span>`).join('') || '&nbsp;'}</div>
    <div class="lw-hex"><button type="button" class="centre" data-l="${P.centre}" style="left:50%;top:50%" ${s.done ? 'disabled' : ''}>${P.centre}</button>${pos.map(([c, x, y]) => `<button type="button" data-l="${c}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%" ${s.done ? 'disabled' : ''}>${c}</button>`).join('')}</div>
    ${s.done ? '' : `${msgLine()}<div class="lab-row"><button class="btn" type="button" id="lw-del">Delete</button><button class="btn" type="button" id="lw-shuf">Shuffle</button><button class="btn primary" type="button" id="lw-enter">Enter</button></div>`}
  </div><div class="lw-found"><b>${esc(rank)}</b> · ${plural(pts, 'point')} of ${max}<div class="lw-meter"><span style="width:${Math.min(100, (100 * pts) / max).toFixed(1)}%"></span></div>
    <span class="muted">${plural(s.found.length, 'word')} found${s.done ? `, ${missed.length} missed` : ''}</span>
    <ul>${list.map(([w, c]) => `<li class="${c}${new Set(w).size === 7 ? ' pan' : ''}">${esc(w.toLowerCase())}</li>`).join('')}</ul></div></div>
  ${s.done ? result(rank, `<p class="lab-note">Words in grey were the ones left to find.</p>`, text) : `<div class="lab-row"><button class="btn quiet" type="button" id="lw-end">Finish and show all words</button></div>`}`;
  if (s.done) { view.onKey = null; return; }
  const submit = () => {
    const w = s.cur;
    if (w.length < 4) view.msg = 'Words need at least four letters.';
    else if (!w.includes(P.centre)) view.msg = `Every word uses the middle letter, ${P.centre}.`;
    else if (s.found.includes(w)) view.msg = 'Already found.';
    else if (P.core.includes(w) || P.extra.includes(w)) { s.found.push(w); view.msg = new Set(w).size === 7 ? `All seven letters! +${wordPoints(w)}` : `+${wordPoints(w)}`; }
    else view.msg = 'Not in the word list.';
    s.cur = ''; draw();
  };
  $$('.lw-hex button', panel).forEach((b) => { b.onclick = () => { s.cur += b.dataset.l; view.msg = ''; draw(); }; });
  $('#lw-del').onclick = () => { s.cur = s.cur.slice(0, -1); draw(); };
  $('#lw-shuf').onclick = () => { s.order = shuffle(s.order, Math.random); draw(); };
  $('#lw-enter').onclick = submit;
  $('#lw-end').onclick = () => { s.done = true; s.cur = ''; view.msg = ''; draw(); };
  view.onKey = (e) => {
    const k = e.key.toUpperCase();
    if (k.length === 1 && letters.has(k)) { s.cur += k; view.msg = ''; draw(); }
    else if (e.key === 'Backspace') { s.cur = s.cur.slice(0, -1); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); submit(); }
  };
}

// ---------- Shuffle ----------
// Five scrambles (4 to 8 letters), then a final word made from the gold letters.
// Items 0-4 are the words, item 5 is the final. Each item keeps the tiles picked
// (indexes into its scramble), how many hint letters are locked in, and the
// order its tiles are shown in.
function shuffleGame(g, data, st) {
  const P = data[view.n - 1];
  const items = [...P.words, P.final];
  const s = st(() => ({ at: 0, picks: items.map(() => []), hints: items.map(() => 0), solved: items.map(() => false), order: items.map((x) => [...x.scramble].map((_, j) => j)), done: false }));
  const wordsDone = s.solved.slice(0, 5).every(Boolean);
  const gold = P.words.map((w, i) => (s.solved[i] ? w.answer[w.gold] : ''));
  const mark = (i) => (s.hints[i] >= items[i].answer.length ? 'shown' : s.hints[i] ? 'hint' : 'clean');
  const fx = view.fx || {}; view.fx = null;
  const cells = (i, letters, cls) => letters.map((c, k) => `<span class="sh-cell${cls(k)}"${fx.solved === i ? ` style="animation-delay:${k * 45}ms"` : ''}>${esc(c)}</span>`).join('');
  const card = (i) => {
    const it = items[i], fin = i === 5, on = !s.done && s.at === i, len = it.answer.length;
    const goldAt = (k) => !fin && k === it.gold;
    const label = fin ? 'Final word' : `${len} letters`;
    if (s.solved[i]) {
      const tag = { clean: '', hint: '<small class="sh-tag">hint</small>', shown: '<small class="sh-tag">shown</small>' }[mark(i)];
      return `<div class="sh-card done${fin ? ' fin' : ''}${fx.solved === i ? ' won' : ''}"><div class="sh-head"><b>${label}</b>${tag}</div>${fin ? `<p class="sh-clue">${esc(it.clue)}</p>` : ''}<div class="sh-slots">${cells(i, [...it.answer], (k) => (goldAt(k) ? ' gold' : '') + ' ok')}</div></div>`;
    }
    if (fin && !wordsDone) {
      return `<div class="sh-card fin locked"><div class="sh-head"><b>Final word</b><small class="muted">opens when all five are solved</small></div><p class="sh-clue">${esc(it.clue)}</p><div class="sh-slots">${gold.map((c) => `<span class="sh-cell gold${c ? ' got' : ''}">${esc(c)}</span>`).join('')}</div></div>`;
    }
    if (!on) {
      return `<button type="button" class="sh-card idle" data-at="${i}" aria-label="${label}: ${esc(it.scramble)}. Open"><div class="sh-head"><b>${label}</b></div><div class="sh-mini">${[...it.scramble].map((c) => `<span>${esc(c)}</span>`).join('')}</div></button>`;
    }
    const picked = s.picks[i], used = new Set(picked);
    const slots = Array.from({ length: len }, (_, k) => {
      const c = picked[k] !== undefined ? it.scramble[picked[k]] : '';
      return `<span class="sh-cell${c ? ' full' : ''}${k < s.hints[i] ? ' lock' : ''}${goldAt(k) ? ' gold' : ''}${fx.pop && k === picked.length - 1 ? ' pop' : ''}">${esc(c)}</span>`;
    }).join('');
    const pool = s.order[i].map((j) => `<button type="button" class="sh-tile" data-j="${j}" ${used.has(j) ? 'disabled aria-hidden="true"' : ''}>${esc(it.scramble[j])}</button>`).join('');
    return `<div class="sh-card on${fin ? ' fin' : ''}"><div class="sh-head"><b>${label}</b>${fin ? '' : `<small class="muted">the gold square gives a letter to the final word</small>`}</div>
      ${fin ? `<p class="sh-clue">${esc(it.clue)}</p>` : ''}
      <div class="sh-slots${fx.shake ? ' shake' : ''}" aria-live="polite" aria-label="Your answer">${slots}</div>
      <div class="sh-pool" aria-label="Letters">${pool}</div>
      <div class="lab-row"><button class="btn" type="button" id="sh-back" ${picked.length > s.hints[i] ? '' : 'disabled'}>Delete</button><button class="btn" type="button" id="sh-mix">Mix tiles</button><button class="btn quiet" type="button" id="sh-hint">${s.hints[i] >= len - 1 ? 'Show word' : 'Hint: next letter'}</button></div></div>`;
  };
  const rail = items.map((_, i) => `<i class="${s.solved[i] ? mark(i) : s.at === i && !s.done ? 'now' : ''}${i === 5 ? ' fin' : ''}"></i>`).join('');
  const hintsUsed = s.hints.reduce((t, h) => t + h, 0);
  const sq = { clean: '🟩', hint: '🟨', shown: '⬜' };
  const text = `The Logic Grid · Shuffle #${view.n}\n${items.slice(0, 5).map((_, i) => sq[mark(i)]).join('')} ${mark(5) === 'clean' ? '⭐' : sq[mark(5)]}`;
  panel.innerHTML = `${head(g)}<div class="sh-rail" aria-hidden="true">${rail}</div><div class="sh-list">${items.map((_, i) => card(i)).join('')}</div>
    ${s.done ? result(hintsUsed ? `Solved with ${plural(hintsUsed, 'hint letter')}` : 'Clean sweep: no hints', '', text) : msgLine()}`;
  if (s.done) { view.onKey = null; return; }
  const i = s.at, it = items[i], len = it.answer.length;
  const next = () => { const k = [0, 1, 2, 3, 4].find((x) => !s.solved[x]); s.at = k ?? 5; };
  const finish = () => { s.solved[i] = true; view.fx = { ...(view.fx || {}), solved: i }; view.msg = i === 5 ? '' : `Gold letter: ${it.answer[it.gold]}`; if (i === 5) s.done = true; else next(); };
  const check = () => {
    if (s.picks[i].length < len) return;
    if (s.picks[i].map((j) => it.scramble[j]).join('') === it.answer) finish();
    else { view.msg = 'Not quite. Try another order.'; view.fx = { shake: true }; s.picks[i] = s.picks[i].slice(0, s.hints[i]); }
  };
  const pick = (j) => { if (s.picks[i].includes(j) || s.picks[i].length >= len) return; s.picks[i].push(j); view.msg = ''; view.fx = { pop: true }; check(); draw(); };
  // Lock in the first n letters of the answer, using any matching tiles.
  const lockHints = (n) => {
    const out = [];
    for (let k = 0; k < n; k++) out.push([...it.scramble].findIndex((c, j) => c === it.answer[k] && !out.includes(j)));
    s.picks[i] = out; s.hints[i] = n;
  };
  $$('.sh-card.idle', panel).forEach((b) => { b.onclick = () => { s.at = +b.dataset.at; view.msg = ''; draw(); }; });
  $$('.sh-tile', panel).forEach((b) => { b.onclick = () => pick(+b.dataset.j); });
  $('#sh-back').onclick = () => { if (s.picks[i].length > s.hints[i]) s.picks[i].pop(); view.msg = ''; draw(); };
  $('#sh-mix').onclick = () => { s.order[i] = shuffle(s.order[i], Math.random); view.msg = ''; draw(); };
  $('#sh-hint').onclick = () => { if (s.hints[i] >= len - 1) { lockHints(len); finish(); } else { lockHints(s.hints[i] + 1); view.msg = ''; } draw(); };
  view.onKey = (e) => {
    const k = e.key.toUpperCase();
    if (/^[A-Z]$/.test(k)) { const j = s.order[i].find((x) => it.scramble[x] === k && !s.picks[i].includes(x)); if (j !== undefined) pick(j); }
    else if (e.key === 'Backspace') { if (s.picks[i].length > s.hints[i]) { s.picks[i].pop(); draw(); } }
    else if (e.key === ' ') { e.preventDefault(); s.order[i] = shuffle(s.order[i], Math.random); draw(); }
  };
}

// ---------- Mini Crossword ----------
function mini(g, [grids, clues], st) {
  const P = grids[view.n - 1];
  const sol = [...P.solution], white = (c) => sol[c] !== '.';
  const s = st(() => ({ fill: Array(25).fill(''), cur: sol.findIndex((ch) => ch !== '.'), dir: 'across', shown: [], wrong: [], helped: false, done: false, start: Date.now(), secs: 0 }));
  const entries = { across: P.across, down: P.down };
  const wordAt = (c, d) => entries[d].find((e) => e.cells.includes(c));
  if (!wordAt(s.cur, s.dir)) s.dir = s.dir === 'across' ? 'down' : 'across';
  const word = wordAt(s.cur, s.dir);
  const num = {}; [...P.across, ...P.down].forEach((e) => { num[e.cells[0]] = e.n; });
  const clue = (e) => clues[e.answer] || '';
  const mm = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const text = `The Logic Grid · Mini Crossword #${view.n}\nSolved in ${mm(s.secs)}${s.helped ? ' with help' : ''}`;
  panel.innerHTML = `${head(g)}<div class="mc-wrap"><div>
    <div class="mc-grid" role="grid" aria-label="Crossword grid">${sol.map((ch, c) => white(c)
      ? `<button type="button" class="mc-cell${word.cells.includes(c) ? ' word' : ''}${c === s.cur && !s.done ? ' cur' : ''}${s.wrong.includes(c) ? ' wrong' : ''}${s.shown.includes(c) ? ' shown' : ''}" data-c="${c}" aria-label="Square ${c + 1}${num[c] ? `, ${num[c]}` : ''}">${num[c] ? `<sup>${num[c]}</sup>` : ''}${esc(s.fill[c])}</button>`
      : '<div class="mc-cell block" aria-hidden="true"></div>').join('')}</div>
    ${s.done ? '' : `<p class="mc-bar">${word.n} ${s.dir === 'across' ? 'Across' : 'Down'}: ${esc(clue(word))}</p>`}
  </div><div class="mc-clues">${['across', 'down'].map((d) => `<h3>${d === 'across' ? 'Across' : 'Down'}</h3><ol>${entries[d].map((e) => `<li data-d="${d}" data-c="${e.cells[0]}" class="${e === word && !s.done ? 'on' : ''}"><b>${e.n}</b> ${esc(clue(e))}</li>`).join('')}</ol>`).join('')}</div></div>
  ${s.done ? result(s.helped ? 'Finished with help' : `Solved in ${mm(s.secs)}`, '', text)
    : `${msgLine()}${keyboard({}, false)}<div class="lab-row"><button class="btn" type="button" id="mc-check">Check</button><button class="btn" type="button" id="mc-word">Reveal word</button><button class="btn quiet" type="button" id="mc-all">Reveal puzzle</button></div>`}`;
  if (s.done) { view.onKey = null; return; }
  const finish = () => { if (s.fill.every((ch, c) => !white(c) || ch === sol[c])) { s.done = true; s.secs = Math.round((Date.now() - s.start) / 1000); } };
  const move = (c) => { s.cur = c; draw(); };
  const step = (dirSign) => { const i = word.cells.indexOf(s.cur) + dirSign; if (i >= 0 && i < word.cells.length) s.cur = word.cells[i]; };
  const nextWord = (back) => { const all = [...P.across.map((e) => ['across', e]), ...P.down.map((e) => ['down', e])]; let i = all.findIndex(([, e]) => e === word); i = mod(i + (back ? -1 : 1), all.length); s.dir = all[i][0]; s.cur = all[i][1].cells.find((c) => !s.fill[c]) ?? all[i][1].cells[0]; };
  $$('.mc-cell[data-c]', panel).forEach((b) => { b.onclick = () => { const c = +b.dataset.c; if (c === s.cur) { const o = s.dir === 'across' ? 'down' : 'across'; if (wordAt(c, o)) s.dir = o; } s.cur = c; draw(); }; });
  $$('.mc-clues li', panel).forEach((li) => { li.onclick = () => { s.dir = li.dataset.d; move(+li.dataset.c); }; });
  bindKeyboard(panel);
  $('#mc-check').onclick = () => { s.wrong = s.fill.map((ch, c) => (ch && ch !== sol[c] ? c : -1)).filter((c) => c >= 0); s.helped ||= s.wrong.length > 0; view.msg = s.wrong.length ? `${plural(s.wrong.length, 'square')} to fix, shown in red.` : 'Everything so far is right.'; draw(); };
  $('#mc-word').onclick = () => { word.cells.forEach((c) => { if (s.fill[c] !== sol[c]) { s.fill[c] = sol[c]; s.shown.push(c); } }); s.helped = true; s.wrong = s.wrong.filter((c) => !word.cells.includes(c)); finish(); draw(); };
  $('#mc-all').onclick = () => { sol.forEach((ch, c) => { if (white(c) && s.fill[c] !== ch) { s.fill[c] = ch; s.shown.push(c); } }); s.helped = true; s.wrong = []; finish(); draw(); };
  view.onKey = (e) => {
    const k = e.key;
    if (/^[a-z]$/i.test(k)) {
      s.fill[s.cur] = k.toUpperCase(); s.wrong = s.wrong.filter((c) => c !== s.cur); view.msg = '';
      const rest = word.cells.slice(word.cells.indexOf(s.cur) + 1);
      s.cur = rest.find((c) => !s.fill[c]) ?? rest[0] ?? s.cur;
      finish(); draw();
    } else if (k === 'Backspace') {
      if (s.fill[s.cur]) s.fill[s.cur] = ''; else { step(-1); s.fill[s.cur] = ''; }
      draw();
    } else if (k.startsWith('Arrow')) {
      e.preventDefault();
      const d = { ArrowLeft: [-1, 'across'], ArrowRight: [1, 'across'], ArrowUp: [-5, 'down'], ArrowDown: [5, 'down'] }[k];
      if (s.dir !== d[1] && wordAt(s.cur, d[1])) { s.dir = d[1]; return draw(); }
      let c = s.cur + d[0];
      while (c >= 0 && c < 25 && (d[1] === 'down' || Math.floor(c / 5) === Math.floor(s.cur / 5)) && !white(c)) c += d[0];
      if (c >= 0 && c < 25 && white(c) && (d[1] === 'down' || Math.floor(c / 5) === Math.floor(s.cur / 5))) s.cur = c;
      draw();
    } else if (k === 'Enter' || k === 'Tab') { e.preventDefault(); nextWord(e.shiftKey); draw(); }
  };
}

// ---------- Timeline ----------
function timeline(g, data, st) {
  const ev = data[view.n - 1].events;
  const right = ev.map((e, i) => i).sort((a, b) => ev[a].year - ev[b].year);
  const s = st(() => { const r = rng(`tl${view.n}`); let o; do { o = shuffle([0, 1, 2, 3, 4], r); } while (o.join() === right.join()); return { order: o, ok: [], tries: [], done: false, won: false }; });
  const rows = s.order.map((ix, pos) => {
    const e = ev[ix], ok = s.ok.includes(ix);
    const cls = s.won || ok ? ' ok' : s.done ? ' bad' : '';
    return `<li class="tl-ev${cls}"><span class="tl-yr">${ok || s.done ? e.year : '?'}</span><span>${esc(e.text)}</span>${s.done ? '<span></span>' : `<span class="tl-mv"><button class="btn" type="button" data-up="${pos}" ${pos ? '' : 'disabled'} aria-label="Move earlier">↑</button><button class="btn" type="button" data-dn="${pos}" ${pos < 4 ? '' : 'disabled'} aria-label="Move later">↓</button></span>`}</li>`;
  }).join('');
  const text = `The Logic Grid · Timeline #${view.n}\n${s.tries.map((t) => t.map((b) => (b ? '🟩' : '⬜')).join('')).join('\n')}`;
  panel.innerHTML = `${head(g)}<p class="lab-note">Theme: ${esc(data[view.n - 1].theme)}</p><div class="tl-ends"><span>Earliest</span><span>${s.done ? '' : `Checks left ${3 - s.tries.length}`}</span></div><ol class="tl-list">${rows}</ol>
  ${s.done ? result(s.won ? `In order in ${plural(s.tries.length, 'check')}` : 'The right order', s.won ? '' : '<p class="lab-note">Red rows were out of place on your last check.</p>', text)
    : `${msgLine()}<div class="lab-row"><button class="btn primary" type="button" id="tl-check">Check order</button></div>`}`;
  if (s.done) return;
  const swap = (p, q) => { [s.order[p], s.order[q]] = [s.order[q], s.order[p]]; view.msg = ''; draw(); };
  $$('[data-up]', panel).forEach((b) => { b.onclick = () => swap(+b.dataset.up, +b.dataset.up - 1); });
  $$('[data-dn]', panel).forEach((b) => { b.onclick = () => swap(+b.dataset.dn, +b.dataset.dn + 1); });
  $('#tl-check').onclick = () => {
    const res = s.order.map((ix, p) => ix === right[p]);
    s.tries.push(res); s.ok = s.order.filter((ix, p) => res[p]);
    const n = res.filter(Boolean).length;
    if (n === 5) { s.done = s.won = true; view.msg = ''; }
    else if (s.tries.length >= 3) { s.done = true; view.msg = ''; s.order = right.slice(); }
    else view.msg = `${n} of 5 in the right place.`;
    draw();
  };
}

// ---------- Higher or Lower ----------
const fmtVal = (v, unit) => {
  const num = unit === '' && Number.isInteger(v) && v >= 1000 && v <= 2100 ? String(v) : v.toLocaleString('en-US');
  return unit ? `${num} ${unit}` : num;
};
function higherLower(g, data, st) {
  const P = data[view.n - 1], items = P.items;
  const s = st(() => ({ i: 1, res: [], open: false, done: false }));
  const a = items[s.i - 1], b = items[s.i];
  const last = s.res.at(-1);
  const score = s.res.filter(Boolean).length;
  const text = `The Logic Grid · Higher or Lower #${view.n} ${score}/${items.length - 1}\n${s.res.map((x) => (x ? '🟩' : '🟥')).join('')}`;
  panel.innerHTML = `${head(g)}<p class="lab-note">${esc(P.category)}: ${esc(P.measure)}</p>
  ${s.done ? '' : `<div class="hl-pair"><div class="hl-card"><span class="n">${esc(a.name)}</span><span class="v">${esc(fmtVal(a.value, P.unit))}</span></div>
    <div class="hl-card${s.open ? (last ? ' ok' : ' bad') : ''}"><span class="n">${esc(b.name)}</span>${s.open ? `<span class="v">${esc(fmtVal(b.value, P.unit))}</span>` : '<span class="q">?</span>'}</div></div>`}
  <div class="hl-trail">${Array.from({ length: items.length - 1 }, (_, i) => `<i class="${s.res[i] === undefined ? '' : s.res[i] ? 'ok' : 'bad'}"></i>`).join('')}</div>
  ${s.done ? result(`${score} of ${items.length - 1} right`, `<ol class="lab-note">${items.map((x) => `<li>${esc(x.name)}: ${esc(fmtVal(x.value, P.unit))}</li>`).join('')}</ol><p class="lab-note">Source: ${esc(P.source)}</p>`, text)
    : `<p class="lab-msg">${s.open ? (last ? 'Right.' : 'Not this time.') : `Is it higher or lower than ${esc(a.name)}?`}</p><div class="lab-row">${s.open ? '<button class="btn primary" type="button" id="hl-next">Next</button>' : '<button class="btn primary" type="button" data-g="hi">Higher</button><button class="btn primary" type="button" data-g="lo">Lower</button>'}</div>`}`;
  if (s.done) return;
  $$('[data-g]', panel).forEach((btn) => { btn.onclick = () => { s.res.push(btn.dataset.g === 'hi' ? b.value > a.value : b.value < a.value); s.open = true; draw(); }; });
  const next = $('#hl-next');
  if (next) next.onclick = () => { s.open = false; s.i++; if (s.i >= items.length) s.done = true; draw(); };
}

// ---------- Trivia Ladder ----------
function ladder(g, data, st) {
  const Q = data[view.n - 1].questions;
  const s = st(() => ({ i: 0, picks: [], done: false }));
  const q = Q[s.i], open = s.picks.length > s.i;
  const score = s.picks.filter((p, i) => p === Q[i].answer).length;
  const text = `The Logic Grid · Trivia Ladder #${view.n} ${score}/${Q.length}\n${s.picks.map((p, i) => (p === Q[i].answer ? '🟩' : '🟥')).join('')}`;
  const rungs = Q.map((x, i) => `<i class="${i < s.picks.length ? (s.picks[i] === x.answer ? 'ok' : 'bad') : i === s.i && !s.done ? 'now' : ''}">${i + 1}</i>`).join('');
  panel.innerHTML = `${head(g)}<div class="tq-wrap"><div class="tq-ladder" aria-label="Rungs">${rungs}</div><div>
  ${s.done ? result(`${score} of ${Q.length} rungs`, '', text) : `<p class="muted">Rung ${s.i + 1} of ${Q.length}</p><p class="tq-q">${esc(q.q)}</p>
    <div class="tq-choices">${q.choices.map((c, j) => `<button class="btn${open ? (j === q.answer ? ' ok' : j === s.picks[s.i] ? ' bad' : '') : ''}" type="button" data-j="${j}" ${open ? 'disabled' : ''}>${esc(c)}</button>`).join('')}</div>
    ${open ? `<p class="tq-fact">${s.picks[s.i] === q.answer ? '<b>Right.</b>' : `<b>The answer is ${esc(q.choices[q.answer])}.</b>`} ${esc(q.fact)}</p><div class="lab-row"><button class="btn primary" type="button" id="tq-next">${s.i + 1 < Q.length ? 'Next rung' : 'See my score'}</button></div>` : ''}`}
  </div></div>`;
  if (s.done) return;
  $$('[data-j]', panel).forEach((b) => { b.onclick = () => { s.picks.push(+b.dataset.j); draw(); }; });
  const next = $('#tq-next');
  if (next) next.onclick = () => { s.i++; if (s.i >= Q.length) s.done = true; draw(); };
}

// ---------- Clue Reveal ----------
const norm = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
function clueReveal(g, data, st) {
  const P = data[view.n - 1];
  const s = st(() => ({ shown: 1, guesses: [], done: false, won: false }));
  const ok = new Set([P.answer, ...P.accept].map(norm));
  const text = `The Logic Grid · Clue Reveal #${view.n}\n${s.won ? `Got it on clue ${s.shown} of 5` : 'Not this time'}\n${Array.from({ length: 5 }, (_, i) => (i < s.shown - 1 ? '⬜' : i === s.shown - 1 ? (s.won ? '🟩' : '🟥') : '⬛')).join('')}`;
  panel.innerHTML = `${head(g)}<span class="cr-cat">${esc(P.category)}</span>
  <ol class="cr-clues">${P.clues.map((c, i) => (i < s.shown || s.done ? `<li>${esc(c)}</li>` : `<li class="hidden">Clue ${i + 1} is hidden</li>`)).join('')}</ol>
  ${s.done ? result(s.won ? `${P.answer}, on clue ${s.shown}` : `It was ${P.answer}`, '', text)
    : `<form class="cr-form" id="cr-form" autocomplete="off"><label class="sr-only" for="cr-in">Your guess</label><input id="cr-in" type="text" placeholder="Your guess" maxlength="60" autocapitalize="off" spellcheck="false"><button class="btn primary" type="submit">Guess</button><button class="btn" type="button" id="cr-more">${s.shown < 5 ? 'Next clue' : 'Give up'}</button></form>
    ${msgLine()}${s.guesses.length ? `<p class="cr-tries">Tried: ${s.guesses.map(esc).join(', ')}</p>` : ''}`}`;
  if (s.done) return;
  const more = () => { if (s.shown < 5) s.shown++; else s.done = true; };
  $('#cr-form').onsubmit = (e) => {
    e.preventDefault();
    const v = $('#cr-in').value.trim();
    if (!v) return;
    if (ok.has(norm(v))) { s.done = s.won = true; view.msg = ''; }
    else { s.guesses.push(v); view.msg = s.shown < 5 ? 'Not it. Here is another clue.' : 'Not it.'; if (s.shown < 5) s.shown++; else s.done = true; }
    draw();
    $('#cr-in')?.focus();
  };
  $('#cr-more').onclick = () => { more(); view.msg = ''; draw(); };
}

// ---------- Target ----------
const OPS = { '+': (a, b) => a + b, '−': (a, b) => (a > b ? a - b : null), '×': (a, b) => (a > 1 && b > 1 ? a * b : null), '÷': (a, b) => (b > 1 && a % b === 0 ? a / b : null) };
function target(g, data, st) {
  const P = data[view.n - 1];
  const s = st(() => ({ tiles: P.nums.map((v, id) => ({ id, v, used: false, made: false })), hist: [], sel: null, op: null, best: null, done: false }));
  const live = s.tiles.filter((t) => !t.used);
  const off = (v) => Math.abs(v - P.target);
  const bestNow = () => s.tiles.filter((t) => !t.used).reduce((b, t) => (b === null || off(t.v) < off(b) ? t.v : b), null);
  const d = s.done ? off(s.best) : 0;
  const text = `The Logic Grid · Target #${view.n}\n${P.target}: ${d === 0 ? 'exact' : `off by ${d}`} in ${plural(s.hist.length, 'step')}`;
  panel.innerHTML = `${head(g)}<div class="tg-target"><small>Target</small><b>${P.target}</b></div>
  <div class="tg-nums">${live.map((t) => `<button type="button" class="tg-num${t.made ? ' made' : ''}${s.sel === t.id ? ' on' : ''}${t.v === P.target ? ' hit' : ''}" data-id="${t.id}" ${s.done ? 'disabled' : ''}>${t.v}</button>`).join('')}</div>
  ${s.done ? '' : `<div class="tg-ops">${Object.keys(OPS).map((o) => `<button class="btn" type="button" data-op="${o}" aria-pressed="${s.op === o}" aria-label="${{ '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' }[o]}">${o}</button>`).join('')}</div>`}
  ${s.hist.length ? `<ul class="tg-steps">${s.hist.map((h) => `<li>${h.a} ${h.o} ${h.b} = ${h.v}</li>`).join('')}</ul>` : ''}
  ${s.done ? result(d === 0 ? 'Exact' : `${s.best}, off by ${d}`, `<p class="lab-note">A shortest way: ${P.steps.map(esc).join(' · ')}</p>`, text)
    : `${msgLine()}<div class="lab-row"><button class="btn" type="button" id="tg-undo" ${s.hist.length ? '' : 'disabled'}>Undo</button><button class="btn" type="button" id="tg-reset" ${s.hist.length ? '' : 'disabled'}>Start over</button><button class="btn primary" type="button" id="tg-fin">Finish with ${bestNow()}</button></div>`}`;
  if (s.done) return;
  const tile = (id) => s.tiles.find((t) => t.id === id);
  $$('.tg-num', panel).forEach((b) => { b.onclick = () => {
    const id = +b.dataset.id; view.msg = '';
    if (s.sel === null || s.op === null) { s.sel = s.sel === id ? null : id; s.op = null; return draw(); }
    if (s.sel === id) { s.op = null; return draw(); }
    const A = tile(s.sel), B = tile(id), v = OPS[s.op](A.v, B.v);
    if (v === null) { view.msg = { '−': 'Take the smaller number from the larger one.', '÷': 'That does not divide evenly.', '×': 'Multiplying by 1 changes nothing.' }[s.op]; return draw(); }
    A.used = B.used = true;
    const nid = Math.max(...s.tiles.map((t) => t.id)) + 1;
    s.tiles.push({ id: nid, v, used: false, made: true });
    s.hist.push({ a: A.v, o: s.op, b: B.v, v, ids: [A.id, B.id, nid] });
    s.sel = nid; s.op = null;
    if (v === P.target) { s.done = true; s.best = v; }
    draw();
  }; });
  $$('[data-op]', panel).forEach((b) => { b.onclick = () => { if (s.sel === null) { view.msg = 'Pick a number first.'; return draw(); } s.op = b.dataset.op; view.msg = ''; draw(); }; });
  $('#tg-undo').onclick = () => { const h = s.hist.pop(); s.tiles = s.tiles.filter((t) => t.id !== h.ids[2]); h.ids.slice(0, 2).forEach((i) => { tile(i).used = false; }); s.sel = s.op = null; draw(); };
  $('#tg-reset').onclick = () => { s.tiles = s.tiles.filter((t) => !t.made); s.tiles.forEach((t) => { t.used = false; }); s.hist = []; s.sel = s.op = null; draw(); };
  $('#tg-fin').onclick = () => { s.best = bestNow(); s.done = true; s.sel = null; draw(); };
}

// ---------- Estimation ----------
const estPoints = (g, a) => Math.max(0, Math.round(100 * (1 - Math.abs(Math.log10(g / a)))));
function estimation(g, data, st) {
  const Q = data[view.n - 1].questions;
  const s = st(() => ({ guesses: Q.map(() => null), done: false }));
  const total = s.guesses.reduce((t, x, i) => t + (x === null ? 0 : estPoints(x, Q[i].answer)), 0);
  const text = `The Logic Grid · Estimation #${view.n}\n${total} of ${Q.length * 100} points\n${s.guesses.map((x, i) => { const p = estPoints(x, Q[i].answer); return p >= 90 ? '🟩' : p >= 60 ? '🟨' : '🟥'; }).join('')}`;
  panel.innerHTML = `${head(g)}${Q.map((q, i) => {
    const x = s.guesses[i];
    const unit = q.unit ? ` ${esc(q.unit)}` : '';
    return `<div class="es-q"><p>${i + 1}. ${esc(q.q)}</p>${x === null
      ? `<form class="es-form" data-i="${i}" autocomplete="off"><label class="sr-only" for="es-${i}">Your estimate</label><input id="es-${i}" inputmode="decimal" placeholder="Your estimate"><span>${unit}</span><button class="btn primary" type="submit">Lock in</button></form>`
      : `<p class="es-ans">You said <b>${esc(x.toLocaleString('en-US'))}</b>${unit}. Answer: <b>${esc(q.answer.toLocaleString('en-US'))}</b>${unit}. ${estPoints(x, q.answer)} points.</p><p class="lab-note">${esc(q.explain)} (${esc(q.source)})</p>`}</div>`;
  }).join('')}${s.done ? result(`${total} of ${Q.length * 100} points`, '<p class="lab-note">Within a factor of ten scores points; exact scores 100.</p>', text) : msgLine()}`;
  $$('.es-form', panel).forEach((f) => { f.onsubmit = (e) => {
    e.preventDefault();
    const i = +f.dataset.i, v = parseFloat($('input', f).value.replace(/[,\s]/g, ''));
    if (!(v > 0)) { view.msg = 'Type a number above zero.'; return draw(); }
    s.guesses[i] = v; view.msg = '';
    if (s.guesses.every((x) => x !== null)) s.done = true;
    draw();
    $('.es-form input')?.focus();
  }; });
}

// ---------- the games ----------
const GAMES = [
  { id: 'groups', kind: 'Word', name: 'Groups', how: 'Sort the sixteen words into four groups of four. You can make four mistakes.', data: ['groups'], play: groups },
  { id: 'word-guess', kind: 'Word', name: 'Word Guess', how: 'Guess the five-letter word in six tries. Green is the right letter in the right place, gold is in the word somewhere else.', data: ['wordguess'], play: wordGuess },
  { id: 'letter-wheel', kind: 'Word', name: 'Letter Wheel', how: 'Make words of four or more letters. Every word uses the middle letter; letters can be used again. A word with all seven letters scores a bonus.', data: ['wheel'], play: letterWheel },
  { id: 'shuffle', kind: 'Word', name: 'Shuffle', how: 'Unscramble five words, shortest first. Each one gives you a gold letter. Then unscramble the gold letters to answer the final clue. Every scramble has exactly one answer. Type or tap the tiles.', data: ['shuffle'], play: shuffleGame },
  { id: 'mini-crossword', kind: 'Word', name: 'Mini Crossword', how: 'Fill the five-by-five grid. Tap a square twice to switch between Across and Down.', data: ['mini', 'mini-clues'], play: mini },
  { id: 'timeline', kind: 'Trivia', name: 'Timeline', how: 'Put the five events in order, earliest at the top. You get three checks; rows in the right place show their year.', data: ['timeline'], play: timeline },
  { id: 'higher-lower', kind: 'Trivia', name: 'Higher or Lower', how: 'Is the next one higher or lower? Seven calls a day.', data: ['higherlower'], play: higherLower },
  { id: 'trivia-ladder', kind: 'Trivia', name: 'Trivia Ladder', how: 'Eight questions, each harder than the last. Climb as high as you can.', data: ['ladder'], play: ladder },
  { id: 'clue-reveal', kind: 'Trivia', name: 'Clue Reveal', how: 'Name the answer from as few clues as you can. Each wrong guess shows the next clue.', data: ['cluereveal'], play: clueReveal },
  { id: 'target', kind: 'Number', name: 'Target', how: 'Reach the target with + − × ÷. Tap a number, an operator, then another number. Each number is used once; results stay whole and positive.', data: ['target'], play: target },
  { id: 'estimation', kind: 'Number', name: 'Estimation', how: 'Three questions with number answers. The closer your guess, the more points.', data: ['estimation'], play: estimation },
];

function drawNav() {
  let kind = '';
  $('#lab-nav').innerHTML = GAMES.map((g) => {
    const label = g.kind !== kind ? `<h2>${g.kind}</h2>` : '';
    kind = g.kind;
    const done = store[`${g.id}:${view.n}`]?.done;
    return `${label}<button type="button" class="lab-tab" data-g="${g.id}" aria-current="${g.id === view.game}"><b>${g.name}</b><small>${g.kind}${done ? ' · <span class="done">done</span>' : ''}</small></button>`;
  }).join('');
  $$('.lab-tab').forEach((b) => { b.onclick = () => { location.hash = b.dataset.g; }; });
  $('.lab-tab[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('#lab-num').textContent = `Puzzle ${view.n} of ${DAYS}`;
  $('#lab-date').textContent = view.n === todayNum() ? "Today's puzzle" : 'Not today’s puzzle';
}

let drawing = 0;
async function draw() {
  const g = GAMES.find((x) => x.id === view.game) || GAMES[0];
  const ticket = ++drawing;
  view.onKey = null;
  drawNav();
  // Once a game's data is loaded, redraw at once (no await), so fast typing
  // never meets a moment with no key handler.
  let data = g.data.every((n) => n in loaded) ? g.data.map((n) => loaded[n]) : null;
  if (!data) {
    try { data = await Promise.all(g.data.map(load)); } catch (e) { panel.innerHTML = `<p class="error-box">Could not load this game's puzzles (${esc(e.message)}).</p>`; return; }
    g.data.forEach((n, k) => { loaded[n] = data[k]; });
    if (ticket !== drawing) return;
  }
  const st = (init) => (store[`${g.id}:${view.n}`] ||= init());
  g.play(g, data.length === 1 ? data[0] : data, st);
  const copy = $('[data-copy]', panel);
  if (copy) copy.onclick = async () => { try { await navigator.clipboard.writeText($('.lab-share', panel).textContent); copy.textContent = 'Copied'; } catch (e) { copy.textContent = 'Select the text above to copy it'; } };
  persist();
  drawNav();
}

document.addEventListener('keydown', (e) => {
  if (!view.onKey || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target instanceof Element ? e.target : null;
  if (t?.closest('input, textarea, select, a, [contenteditable]')) return;
  if (t?.closest('button') && (e.key === 'Enter' || e.key === ' ')) return;
  view.onKey(e);
});
const route = () => { const id = location.hash.slice(1); view.game = GAMES.some((g) => g.id === id) ? id : 'groups'; view.msg = ''; draw(); };
window.addEventListener('hashchange', route);
$('#lab-prev').onclick = () => { view.n = mod(view.n - 2, DAYS) + 1; view.msg = ''; draw(); };
$('#lab-next').onclick = () => { view.n = mod(view.n, DAYS) + 1; view.msg = ''; draw(); };
$('#lab-today').onclick = () => { view.n = todayNum(); view.msg = ''; draw(); };
route();
