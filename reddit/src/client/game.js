// The Daily Case File inside a Reddit post. Tap a square to cycle blank, X, O.
// When every match is placed the marks go to the server, which checks them
// against the answer and puts the time on today's board.
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const NEXT = { '': 'X', X: 'O', O: '' };

let data = null;
const marks = new Map(); // "a|b" -> 'X' | 'O'
let timer = 0;
let done = false;

const key = (a, b) => [a, b].sort().join('|');
const cats = () => data.puzzle.categories;
const byId = (id) => cats().find((c) => c.id === id);

// The website's staircase grid: rows down the side, columns across the top, one block per pair.
function gridHtml() {
  const g = data.puzzle.grid;
  const cols = g.columns.map(byId);
  const rows = g.rows.map(byId);
  const has = (r, c) => g.blocks.some((b) => b.row === r.id && b.column === c.id);
  const head = `<tr><td class="corner" colspan="2" rowspan="2"></td>${cols.map((c) => `<th scope="colgroup" colspan="${c.items.length}" class="cat">${esc(c.name)}</th>`).join('')}</tr>
<tr>${cols.map((c) => c.items.map((it) => `<th scope="col" class="item"><span>${esc(it.label)}</span></th>`).join('')).join('')}</tr>`;
  const body = rows.map((rc) => rc.items.map((it, r) => `<tr${r === 0 ? ' class="t"' : ''}>${r === 0 ? `<th scope="rowgroup" rowspan="${rc.items.length}" class="cat side"><span>${esc(rc.name)}</span></th>` : ''}<th scope="row" class="item">${esc(it.label)}</th>${cols.filter((c) => has(rc, c)).map((c) => c.items.map((x, ci) => {
    const m = marks.get(key(it.id, x.id)) || '';
    return `<td${ci === 0 ? ' class="l"' : ''}><button type="button" data-a="${esc(it.id)}" data-b="${esc(x.id)}" aria-label="${esc(it.label)} and ${esc(x.label)}: ${m === 'O' ? 'match' : m === 'X' ? 'not a match' : 'empty'}" class="${m === 'O' ? 'o' : m === 'X' ? 'x' : ''}">${m === 'O' ? '●' : m === 'X' ? '✕' : ''}</button></td>`;
  }).join('')).join('')}</tr>`).join('')).join('');
  return `<table class="g" aria-label="Logic grid"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

function boardHtml(board) {
  if (!board?.top?.length) return '<p class="muted">No one has closed this case yet. Be first.</p>';
  return `<table class="board"><thead><tr><th>#</th><th>Detective</th><th>Time</th></tr></thead><tbody>${board.top.map((t) => `<tr><td>${t.rank}</td><td>${esc(t.user)}</td><td>${clock(t.seconds)}</td></tr>`).join('')}</tbody></table>
<p class="muted">${board.solvers} solved${board.myRank ? ` · you are #${board.myRank}` : ''}</p>`;
}

const needed = () => { const K = cats().length; const N = cats()[0].items.length; return (K * (K - 1) / 2) * N; };

function render() {
  const p = data.puzzle;
  $('#app').innerHTML = `<p class="kicker">The Fantastical Logic Grid · Daily Case File</p>
<h1>${esc(p.title)}</h1>
<p class="muted">${esc(p.difficulty?.name || '')} · <span class="timer" id="t"></span></p>
<details class="card"${done ? '' : ' open'}><summary>The story</summary>${p.story.paragraphs.map((x) => `<p>${esc(x)}</p>`).join('')}</details>
<details class="card" open><summary>Clues</summary><ol>${p.clues.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ol></details>
<div class="card grid-wrap">${gridHtml()}</div>
<div class="bar"><span class="msg" id="msg">${done ? `Case closed in ${clock(data.solvedIn)}.` : 'Tap a square: X, then ● for a match.'}</span>
${done ? "" : "<button class=\"btn quiet\" type=\"button\" id=\"clear\">Clear</button>"}</div>
<div class="card"><b>Today's fastest detectives</b><div id="board">${boardHtml(data.board)}</div></div>
<p class="muted">New case every morning. More puzzles at thelogicgrid.com</p>`;
  tick();
}

function tick() {
  clearInterval(timer);
  const t = $('#t');
  if (done) { t.textContent = clock(data.solvedIn); return; }
  const start = data.started || Date.now();
  const show = () => { t.textContent = clock(Math.max(0, Math.round((Date.now() - start) / 1000))); };
  show();
  timer = setInterval(show, 1000);
}

async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
}

async function trySolve() {
  const os = [...marks.values()].filter((m) => m === 'O').length;
  if (os < needed()) return;
  const list = [...marks.entries()].map(([k, mark]) => { const [a, b] = k.split('|'); return { a, b, mark }; });
  const msg = $('#msg');
  try {
    const r = await api('/api/solve', { marks: list });
    if (!r.ok) { msg.textContent = r.why; msg.className = 'msg bad'; return; }
    done = true;
    data.solvedIn = r.seconds;
    data.board = r.board;
    render();
    $('#msg').className = 'msg ok';
  } catch (e) { msg.textContent = e.message; msg.className = 'msg bad'; }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('td button');
  if (b && !done) {
    const k = key(b.dataset.a, b.dataset.b);
    const m = NEXT[marks.get(k) || ''];
    if (m) marks.set(k, m); else marks.delete(k);
    const scroll = $('.grid-wrap').scrollLeft;
    const focus = `[data-a="${CSS.escape(b.dataset.a)}"][data-b="${CSS.escape(b.dataset.b)}"]`;
    $('.grid-wrap').innerHTML = gridHtml();
    $('.grid-wrap').scrollLeft = scroll;
    document.querySelector(focus)?.focus();
    trySolve();
  }
  if (e.target.id === 'clear' && !done) { marks.clear(); $('.grid-wrap').innerHTML = gridHtml(); }
});

api('/api/case').then((d) => {
  data = d;
  done = d.solvedIn != null;
  render();
}).catch((e) => { $('#app').innerHTML = `<p class="msg bad">${esc(e.message)}</p><p class="muted">Today's case is also at thelogicgrid.com/daily/</p>`; });
