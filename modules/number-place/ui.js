// NINETIMESNINE: its own game screen, with the Logic Grid's look, for the numbers game.
// Self-contained so it can drop into The Logic Grid app or run on
// its own test page:
//
//   import { mount } from './ui.js';
//   mount(document.querySelector('#np'), { engine, storagePrefix, onPlay, shared });
//
// host options
//   engine         { generate(options), hint(puzzle, entries), themes? } returning promises
//   storagePrefix  localStorage key prefix (default 'flg.np')
//   onPlay(rec)    called with each anonymous play record (and again when it is rated):
//                  the one thing NINETIMESNINE shares, for the learning service
//   shared         what every player's games taught ({ toughness: { level: 0..1 } }), optional
//   celebrate()    the host's solve effect, optional
//   allowNew(), started(), guestNote()   the host's guest limit: asked before a new
//                  free-play puzzle (false stops it), told when one opens, and a line for setup
//   setWorld(id)   the host's backdrop for a story's world, optional
// A host with other screens calls suspend() when the player leaves and reopen() on return.
//   canPrint, canDownload   false where the host frame can't print or save files
//   config()       the admin's NINETIMESNINE choices (all optional): stories, coachTips,
//                  daily, variants (bools), maxLevel (a level id), adaptStrength,
//                  practiceChance, sharedWeight (0 to 1)
import { markup } from './markup.js';
import { createLearning, summary, PAR_MS } from './learning.js';
import { sounds } from './sound.js';
import { printableHtml, printHtml } from './print.js';
import { resultPicture } from './picture.js';
import { HOWTO, exampleGrid } from './howto.js';
import { STYLES, styleOf, REALMS, POWERS, rivalSkill, rivalName, rivalPlan, chainGoal, tideDepth, glyphStart, tuningNote, cleanStyle } from './styles.js';

let root = null;
const $ = (s) => root.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let K = {};
let engine = null;
let learn = null;

export const NP_LEVELS = [
  { id: 'basic', name: 'Basic', note: 'A gentle start', sizes: [4, 6] },
  { id: 'easy', name: 'Easy', note: 'Only singles needed', sizes: [6, 9] },
  { id: 'medium', name: 'Medium', note: 'Line and box overlaps', sizes: [9, 6] },
  { id: 'hard', name: 'Hard', note: 'Pairs and hidden pairs', sizes: [9] },
  { id: 'expert', name: 'Expert', note: 'Rectangles and bent triples', sizes: [9] },
  { id: 'master', name: 'Master', note: 'The hardest patterns, more than once', sizes: [9] },
];
const VARIANTS = [
  { id: 'diagonal', name: 'Diagonals', note: 'Both long diagonals hold every number once' },
  { id: 'parity', name: 'Odd and even', note: 'Shaded cells are even, the rest are odd' },
];
const COACH = [
  'Tap a cell, then a number. On a keyboard, use the arrow keys and type the number.',
  'Not sure yet? Switch on Notes (or hold Shift) to pencil in the numbers a cell could be. Fill notes does it for every cell at once.',
  'Stuck? Hint starts with a nudge. Ask again to see where to look, then why it works.',
  'Each puzzle has exactly one answer, and you never need to guess. Every hint can explain itself.',
];
let rivalTimer = null;
// The daily puzzle walks up the week: Monday Easy to Sunday Master.
const DAILY_BY_WEEKDAY = ['master', 'easy', 'medium', 'medium', 'hard', 'hard', 'expert'];

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };

let G = null; // the game in progress
let deps = {};
let prefs = {};
let lastRecord = null;
let deleted = null; // { game, timer } for undo

const todayUtc = () => new Date().toISOString().slice(0, 10);
export function dailyOptions(date = todayUtc()) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return { difficulty: DAILY_BY_WEEKDAY[day], seed: `daily-${date}`, variants: [] };
}

const fmtTime = (ms) => {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
const levelName = (id) => NP_LEVELS.find((l) => l.id === id)?.name || id;
const rowOf = (c) => Math.floor(c / G.p.size), colOf = (c) => c % G.p.size;
const boxOf = (c) => { const [br, bc] = G.p.box; return Math.floor(rowOf(c) / br) * (G.p.size / bc) + Math.floor(colOf(c) / bc); };
const onMain = (c) => rowOf(c) === colOf(c), onAnti = (c) => rowOf(c) + colOf(c) === G.p.size - 1;
const sees = (a, b) => a !== b && (rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b)
  || (G.p.variants.includes('diagonal') && ((onMain(a) && onMain(b)) || (onAnti(a) && onAnti(b)))));
// Tidewater hides the given numbers under water until they are drained.
const wet = (c) => !!G.water && G.water.includes(c);
const isGiven = (c) => !!G.p.givens[c] && !wet(c);
const valueAt = (c) => (isGiven(c) ? G.p.givens[c] : G.v[c]);
const styled = (id) => G?.style === id;
// What a cell shows for a number: the number, or a Glyph Quest glyph.
const glyph = (d) => (styled('glyph') ? REALMS[G.realm].glyphs[d - 1] : String(d));
const glyphHtml = (d) => (styled('glyph') ? `${esc(glyph(d))}${prefs.glyphNums ? `<sub class="np-gnum">${Number(d)}</sub>` : ''}` : String(Number(d)));
const bit = (d) => 1 << (d - 1);
const quiet = () => !!prefs.silent;
const showStory = () => !quiet() && cfg().stories !== false;
// Sound effects have two switches, by where they play: while solving, and at the finish.
const play = (name) => { if (prefs[name === 'solved' ? 'sfxFinish' : 'sfxPlay'] && !quiet()) { try { sounds[name](); } catch (e) { /* no audio */ } } };

// ---------- mount ----------

export function mount(container, host) {
  if (root) unmount();
  root = container;
  deps = host || {};
  engine = deps.engine;
  const pre = deps.storagePrefix || 'flg.np';
  K = { games: `${pre}.games`, cur: `${pre}.cur`, prefs: `${pre}.prefs`, learn: `${pre}.learn`, old: `${pre}.current` };
  prefs = { notes: false, showMistakes: false, autoClean: true, highlight: true, silent: false, sound: true, adapt: true, theme: '', level: null, size: null, variants: [], coachDone: false, style: 'classic', styleTips: {}, glyphNums: false, ...load(K.prefs, {}) };
  // Before the two switches there was one Sound effects switch: keep the player's choice.
  prefs.sfxPlay ??= prefs.sound !== false;
  prefs.sfxFinish ??= prefs.sound !== false;
  if (!STYLES.some((x) => x.id === prefs.style)) prefs.style = 'classic';
  learn = createLearning({ load, keep, key: K.learn, config: cfg });
  if (deps.shared) learn.setShared(deps.shared);
  migrate();
  root.classList.add('np-app');
  root.innerHTML = markup;
  buildSetup();
  wire();
  showView('setup');
}

export function unmount() {
  close();
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('visibilitychange', onHide);
  window.removeEventListener('pagehide', onLeave);
  if (root) root.innerHTML = '';
  root = null; G = null;
}

// What every player's games taught, when the host fetches it later.
export function setShared(shared) { learn?.setShared(shared); }

// Leaving the NINETIMESNINE screen: stop the clock and save.
export function suspend() { close(); }

// Coming back to the NINETIMESNINE screen: the clock runs again if a puzzle is open.
export function reopen() {
  if (!playing()) return;
  if (G.p.story?.theme?.world) deps.setWorld?.(G.p.story.theme.world);
  if (!G.solved && !G.paused) startTimer();
  if (styled('rival') && G.turn === 'rival' && !G.solved) rivalTurn();
}

// Opens the setup screen with a game style picked (the host's links to each game).
// A link to today's daily puzzle (?play=daily on the NINETIMESNINE page).
export function playDaily() { return startDaily(); }

export function pickStyle(id) {
  if (!root || !STYLES.some((x) => x.id === id)) return;
  prefs.style = id;
  savePrefs();
  showView('setup');
  const r = root.querySelector(`input[name=np-style][value="${id}"]`);
  if (r) r.checked = true;
  renderStyle();
}

// A puzzle everyone plays (a race or a shared challenge): never filtered as "seen".
export function startShared(puzzle, { mode = 'race' } = {}) { begin(puzzle, { mode }); }
// A race puzzle (web/js/game-race.js): the setup screen's level, size and extra
// rules, played the classic way, at the level's usual toughness.
export function racePuzzle() {
  const o = readSetup();
  return engine.generate({ seed: Math.random().toString(36).slice(2), theme: prefs.theme || null, story: storiesOn(), toughness: 0.5, usedStories: [], ...o });
}

// Games saved by the first version of this module.
function migrate() {
  const old = load(K.old, null);
  if (old && old.p) {
    const games = load(K.games, {});
    const id = `g${Date.now().toString(36)}`;
    games[id] = { ...old, id, name: old.name || old.p.story?.title || `${old.p.difficulty.name} puzzle`, updated: Date.now(), mode: old.daily ? 'daily' : 'free' };
    keep(K.games, games);
    try { localStorage.removeItem(K.old); } catch (e) { /* ignore */ }
  }
}

// Writes one cell. Cell numbers are always whole numbers inside the grid.
function setCell(i, v, n) {
  const c = Number(i);
  if (!Number.isInteger(c) || c < 0 || c >= G.v.length) return;
  G.v[c] = Number(v) || 0;
  G.n[c] = Number(n) || 0;
}

function savePrefs() { keep(K.prefs, prefs); }
const cfg = () => { try { return deps.config?.() || {}; } catch (e) { return {}; } };
// Levels up to the admin's top level.
const levels = () => { const max = NP_LEVELS.findIndex((l) => l.id === cfg().maxLevel); return max >= 0 ? NP_LEVELS.slice(0, max + 1) : NP_LEVELS; };
const storiesOn = () => cfg().stories !== false;

function showView(name) {
  $('#np-setup-view').hidden = name !== 'setup';
  $('#np-play-view').hidden = name !== 'play';
  root.classList.toggle('np-silent', quiet());
  if (name === 'setup') { close(); renderSetup(); }
  deps.onView?.(name);
}

// ---------- setup ----------

function buildSetup() {
  $('#np-styles').innerHTML = STYLES.map((x) => `<label class="choice"><input type="radio" name="np-style" value="${x.id}"${x.id === prefs.style ? ' checked' : ''}><span><b>${x.name}</b><small>${x.note}</small></span></label>`).join('');
  const list = levels();
  let level = prefs.level || learn.suggestLevel();
  if (!list.some((l) => l.id === level)) level = list[list.length - 1].id;
  $('#np-levels').innerHTML = list.map((l) => `<label class="choice"><input type="radio" name="np-level" value="${l.id}"${l.id === level ? ' checked' : ''}><span><b>${l.name}</b><small>${l.note}</small></span></label>`).join('');
  $('#np-variants').innerHTML = VARIANTS.map((v) => `<label class="choice"><input type="checkbox" name="np-variant" value="${v.id}"${prefs.variants.includes(v.id) ? ' checked' : ''}><span><b>${v.name}</b><small>${v.note}</small></span></label>`).join('');
  const themes = engine.themes || [];
  $('#np-theme').innerHTML = `<option value="">Any, a surprise each time</option>${themes.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}`;
  $('#np-theme').value = prefs.theme || '';
  $('#np-theme').closest('.np-field').hidden = !themes.length;
  for (const [id, key] of [['#np-silent', 'silent'], ['#np-sfxplay', 'sfxPlay'], ['#np-sfxfinish', 'sfxFinish'], ['#np-adapt', 'adapt'], ['#np-autoclean', 'autoClean'], ['#np-highlight', 'highlight']]) {
    $(id).checked = !!prefs[key];
    $(id).onchange = (e) => { prefs[key] = e.target.checked; savePrefs(); root.classList.toggle('np-silent', quiet()); renderSetup(); };
  }
  $('#np-theme').onchange = (e) => { prefs.theme = e.target.value; savePrefs(); };
  $('#np-variants').closest('fieldset').dataset.off = cfg().variants === false ? '1' : '';
  $('#np-daily-btn').hidden = cfg().daily === false;
  $('#np-theme').closest('.np-field').hidden ||= !storiesOn();
  renderSizes();
  if (deps.canDownload === false) $('#np-save-file').hidden = true;
  if (deps.canPrint === false) $('#np-print').hidden = true;
}

function renderSizes() {
  const level = NP_LEVELS.find((l) => l.id === $('input[name=np-level]:checked').value);
  const size = level.sizes.includes(prefs.size) ? prefs.size : level.sizes[0];
  $('#np-sizes').innerHTML = level.sizes.map((n) => `<label class="choice"><input type="radio" name="np-size" value="${n}"${n === size ? ' checked' : ''}><span><b>${n}×${n}</b></span></label>`).join('');
  $('#np-size-field').hidden = level.sizes.length < 2;
  $('#np-variants').closest('fieldset').hidden = size === 4 || cfg().variants === false;
}

const chosenStyle = () => root.querySelector('input[name=np-style]:checked')?.value || 'classic';

function renderStyle() {
  const id = chosenStyle(), st = styleOf(id);
  const level = $('input[name=np-level]:checked')?.value;
  const size = Number($('input[name=np-size]:checked')?.value) || NP_LEVELS.find((l) => l.id === level)?.sizes[0];
  const tuned = prefs.adapt ? tuningNote(id, learn.plays(), level, size) : '';
  $('#np-style-about').textContent = `${st.about}${tuned ? ` ${tuned}` : ''}`;
  const map = $('#np-map');
  map.hidden = id !== 'glyph';
  if (id === 'glyph') {
    const g = glyphStart(learn.plays());
    map.innerHTML = REALMS.map((r, i) => `<li class="${i < g.realm ? 'done' : i === g.realm ? 'here' : ''}"${i === g.realm ? ' aria-current="step"' : ''}><span class="np-map-glyph" aria-hidden="true">${esc(r.glyphs[0])}</span><span>${esc(r.name)}</span></li>`).join('');
  }
  $('#np-gen').textContent = id === 'classic' ? 'Start puzzle' : `Start ${st.short}`;
}

function readSetup() {
  const difficulty = $('input[name=np-level]:checked').value;
  const size = Number($('input[name=np-size]:checked')?.value) || NP_LEVELS.find((l) => l.id === difficulty).sizes[0];
  const variants = size === 4 || cfg().variants === false ? [] : [...root.querySelectorAll('input[name=np-variant]:checked')].map((i) => i.value);
  prefs.level = difficulty; prefs.size = size; prefs.variants = variants; prefs.style = chosenStyle();
  savePrefs();
  return { difficulty, size, variants };
}

const games = () => load(K.games, {});
function putGame(g) {
  // Ids are made by this module (g + letters and digits); anything else is not saved.
  const id = /^g[a-z0-9]{1,40}$/.test(g.id) ? g.id : null;
  if (!id) return;
  const all = games();
  all[`${id}`] = g;
  trimGames(all);
  keep(K.games, all);
}
function trimGames(all) {
  const ids = Object.keys(all).sort((a, b) => (all[b].updated || 0) - (all[a].updated || 0));
  for (const id of ids.slice(60)) delete all[id];
}

function renderGuest() {
  const t = deps.guestNote?.() || '';
  $('#np-guest').textContent = t;
  $('#np-guest').hidden = !t;
}

export function renderSetup() {
  renderGuest();
  const all = Object.values(games()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const curId = load(K.cur, null);
  const cur = all.find((g) => g.id === curId && !g.solved) || all.find((g) => !g.solved);
  $('#np-continue').hidden = !cur;
  if (cur) { $('#np-continue').dataset.id = cur.id; $('#np-continue-name').textContent = `${cur.name}, ${fmtTime(cur.ms)}`; }

  const d = dailyOptions();
  const sum = summary(learn.plays());
  const doneToday = learn.plays().some((r) => r.daily === todayUtc() && r.outcome === 'solved');
  $('#np-daily-note').hidden = cfg().daily === false;
  $('#np-daily-note').textContent = `${doneToday ? 'You solved today\'s puzzle. ' : ''}Today's puzzle is ${levelName(d.difficulty)}.${sum.streak ? ` Streak: ${sum.streak} day${sum.streak === 1 ? '' : 's'}.` : ''}`;

  renderBonus();

  const suggested = learn.suggestLevel();
  const chosen = $('input[name=np-level]:checked')?.value;
  const sBtn = $('#np-suggest');
  sBtn.hidden = !prefs.adapt || !learn.plays().length || suggested === chosen;
  sBtn.textContent = `Suggested for you: ${levelName(suggested)}`;
  sBtn.dataset.level = suggested;

  const t = learn.toughness(chosen);
  const weak = learn.weakTechnique();
  renderStyle();
  $('#np-tuning-note').hidden = chosenStyle() !== 'classic';
  $('#np-tuning-note').textContent = prefs.adapt && learn.plays().some((r) => r.d === chosen)
    ? `Tuned to you: ${t > 0.62 ? 'a little tougher' : t < 0.38 ? 'a little gentler' : 'right in the middle'} inside ${levelName(chosen)}.${weak ? ' Some puzzles will practice a technique you have asked for help with.' : ''}`
    : '';

  // Saved puzzles
  const list = $('#np-saved');
  $('#np-saved-empty').hidden = all.length > 0;
  list.innerHTML = all.slice(0, 30).map((g) => {
    const status = g.revealed ? 'Answer shown' : g.solved ? `Solved in ${fmtTime(g.ms)}` : `${fmtTime(g.ms)} so far`;
    return `<li data-id="${esc(g.id)}"><button class="np-saved-open" type="button"><b class="np-saved-name">${esc(g.name)}</b><small>${g.style && g.style !== 'classic' ? `${esc(styleOf(g.style).name)} · ` : ''}${esc(levelName(g.p.difficulty.id))} · ${g.p.size}×${g.p.size}${g.mode === 'daily' ? ` · Daily ${esc(g.daily)}` : ''} · ${status}</small></button>
      <span class="np-saved-tools"><button class="btn quiet small" type="button" data-act="rename" aria-label="Rename ${esc(g.name)}">Rename</button><button class="btn quiet small" type="button" data-act="delete" aria-label="Delete ${esc(g.name)}">Delete</button></span></li>`;
  }).join('');

  // Stats and badges
  const rows = sum.byLevel.filter((l) => l.solved);
  $('#np-stats').innerHTML = rows.length
    ? `<div class="np-table-wrap"><table><thead><tr><th scope="col">Level</th><th scope="col">Solved</th><th scope="col">Best, no hints</th><th scope="col">Average</th></tr></thead><tbody>${rows.map((l) => `<tr><th scope="row">${levelName(l.id)}</th><td>${l.solved}</td><td>${l.best ? fmtTime(l.best) : '–'}</td><td>${fmtTime(l.average)}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="np-muted">Solve a puzzle to see your times here.</p>';
  const earned = sum.badges.filter((b) => b.earned).length;
  const badge = (b) => `<li class="np-badge${b.earned ? ' earned' : ''}"><b>${esc(b.name)}</b><small>${esc(b.note)}</small></li>`;
  const got = sum.badges.filter((b) => b.earned), todo = sum.badges.filter((b) => !b.earned);
  $('#np-badges').innerHTML = `<li class="np-badge-count">${earned} of ${sum.badges.length} badges</li>${got.map(badge).join('')}${todo.length ? `<li class="np-badge-more"><details><summary>${got.length ? 'Badges still to earn' : 'Badges to earn'}</summary><ul class="np-badges">${todo.map(badge).join('')}</ul></details></li>` : ''}`;
}

// ---------- start, resume, save ----------

async function startNew(opts, { mode = 'free', style = 'classic' } = {}) {
  // A guest's new puzzles for the day (the host's guest limit); the daily puzzle is always free.
  if (mode === 'free' && deps.allowNew && !(await deps.allowNew())) { renderGuest(); return; }
  const status = $('#np-status');
  status.textContent = 'Building a puzzle just for you, with exactly one answer…';
  $('#np-gen').disabled = true;
  try {
    const tuned = mode === 'free' ? learn.optionsFor(opts.difficulty) : {};
    if (mode === 'free' && !prefs.adapt) { tuned.toughness = 0.5; tuned.practice = null; }
    const p = await engine.generate({ seed: Math.random().toString(36).slice(2), theme: prefs.theme || null, story: storiesOn(), ...tuned, ...opts });
    const extra = await styleStart(style, p);
    status.textContent = '';
    begin(p, { mode, daily: opts.daily || null, practice: tuned.practice || null, tuned: tuned.toughness ?? null, style, extra });
    if (mode === 'free') deps.started?.();
  } catch (e) {
    status.textContent = `Could not build that puzzle: ${e.message}`;
  } finally {
    $('#np-gen').disabled = false;
  }
}

// A style's starting state for a new puzzle, tuned from the player's records of that style.
async function styleStart(style, p) {
  const plays = learn.plays(), level = p.difficulty.id, N = p.size;
  if (style === 'rival') return { owner: Array(N * N).fill(0), turn: 'you', rivalSkill: prefs.adapt ? rivalSkill(plays, level) : 0.45, rivalLast: -1 };
  if (style === 'chain') return { chain: { last: -1, len: 0, best: 0, score: 0, links: 0, goal: chainGoal(prefs.adapt ? plays : [], N) } };
  if (style === 'tide') {
    const depth = prefs.adapt ? tideDepth(plays, level) : 0.4;
    const { water } = await engine.tide(p, { depth });
    // The start always has a first move: anything the tide must give up now is never flooded.
    const dry = await engine.ebb(p, p.givens.map((d, i) => (water.includes(i) ? 0 : d)), water);
    return { water: water.filter((c) => !dry.includes(c)), ebbs: 0, depth };
  }
  if (style === 'glyph') { const g = glyphStart(prefs.adapt ? plays : []); return { realm: g.realm, lap: g.lap, powers: g.powers, used: 0 }; }
  return {};
}

function begin(p, { mode = 'free', daily = null, practice = null, tuned = null, style = 'classic', extra = {} } = {}) {
  close();
  G = {
    id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, p, mode, daily, practice, tuned,
    name: uniqueName(p.story?.title || `${levelName(p.difficulty.id)} puzzle`),
    v: Array(p.size ** 2).fill(0), n: Array(p.size ** 2).fill(0), undo: [], redo: [],
    ms: 0, hints: 0, mistakes: 0, checks: 0, stuck: [], solved: false, revealed: false,
    created: Date.now(), updated: Date.now(), sel: p.givens.findIndex((d) => !d),
    style, ...extra,
  };
  learn.started(p);
  open();
}

// "Morning Rush", then "Morning Rush 2", so saved puzzles are easy to tell apart.
function uniqueName(base) {
  const names = new Set(Object.values(games()).map((g) => g.name));
  if (!names.has(base)) return base;
  let n = 2;
  while (names.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

// Holiday bonus puzzles: the host's special editions out today or yesterday
// that name a holiday (deps.bonus). One seed for everyone, the holiday's own
// story, Medium, classic style, and free for guests like the daily puzzle.
async function renderBonus() {
  const box = $('#np-bonus');
  if (!box || !deps.bonus) return;
  let list = [];
  try { list = (await deps.bonus()) || []; } catch (e) { list = []; }
  box.hidden = !list.length;
  box.replaceChildren(...list.map((b) => {
    const wrap = document.createElement('div');
    wrap.className = 'np-bonus-item';
    const note = document.createElement('p');
    note.className = 'np-help';
    const t = document.createElement('b');
    t.textContent = b.title;
    note.append(t, b.note ? ` ${b.note}` : '');
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.type = 'button';
    const sv = games()[prefs.bonusGames?.[b.id]];
    btn.textContent = sv ? (sv.solved ? 'Open the holiday bonus puzzle' : 'Continue the holiday bonus puzzle') : 'Play the holiday bonus puzzle';
    btn.onclick = () => startBonus(b);
    wrap.append(note, btn);
    return wrap;
  }));
}

async function startBonus(b) {
  const have = games()[prefs.bonusGames?.[b.id]];
  if (have) { resume(have.id); return; }
  await startNew({ difficulty: 'medium', seed: `bonus-np-${b.id}`, variants: [], theme: b.theme, story: true, usedStories: [], toughness: 0.5 }, { mode: 'bonus' });
  if (G && G.mode === 'bonus') { prefs.bonusGames = { ...(prefs.bonusGames || {}), [b.id]: G.id }; savePrefs(); save(); }
}

async function startDaily() {
  if (cfg().daily === false) return;
  const date = todayUtc();
  const existing = Object.values(games()).find((g) => g.mode === 'daily' && g.daily === date);
  if (existing) { resume(existing.id); return; }
  // Everyone gets the same daily puzzle and story, so nothing is filtered out.
  await startNew({ ...dailyOptions(date), daily: date, usedStories: [], theme: null }, { mode: 'daily' });
}

function resume(id) {
  const saved = games()[id];
  const g = saved && cleanGame(saved);
  if (!g) return;
  G = { ...g, id: saved.id, mode: ['free', 'daily', 'race', 'file', 'bonus'].includes(saved.mode) ? saved.mode : 'free' };
  if (styled('glyph') && !REALMS[G.realm]) G.realm = 0;
  open();
}

function save() {
  if (!G) return;
  G.updated = Date.now();
  // History is capped so a long game still fits in storage.
  const { hint, checked, wrongShown, paused, flash, ...rest } = G;
  putGame({ ...rest, undo: G.undo.slice(-400), redo: G.redo.slice(-400) });
  keep(K.cur, G.id);
}

// ---------- play screen ----------

let timer = null, lastTick = 0;
function startTimer() {
  stopTimer();
  if (G.solved) return;
  lastTick = performance.now();
  timer = setInterval(tick, 500);
}
function tick() {
  const now = performance.now();
  if (!G || !root) return;
  if (G.paused || document.hidden || G.solved) { lastTick = now; return; }
  G.ms += now - lastTick; lastTick = now;
  $('#np-time').textContent = fmtTime(G.ms);
}
function stopTimer() { if (timer) clearInterval(timer); timer = null; }

function open() {
  showView('play');
  G.paused = false;
  G.hint = null;
  const p = G.p;
  $('#np-kicker').textContent = `${styleOf(G.style).name} · ${p.difficulty.name} · ${p.size}×${p.size}${G.daily ? ` · Daily ${G.daily}` : ''}${G.practice ? ' · Practice' : ''}`;
  styleTools();
  $('#np-title').textContent = !showStory() || !p.story ? `${p.difficulty.name} puzzle` : p.story.title;
  $('#np-story').textContent = !showStory() || !p.story ? '' : p.story.intro;
  $('#np-story').hidden = !showStory() || !p.story;
  if (p.story?.theme?.world) deps.setWorld?.(p.story.theme.world);
  $('#np-rules').innerHTML = p.rules.map((r) => `<li>${esc(r)}</li>`).join('');
  $('#np-solved').hidden = true;
  $('#np-share-box').hidden = true;
  $('#np-reveal-confirm').hidden = true;
  buildBoard();
  buildPad();
  render();
  if (G.solved) showSolved({ fresh: false });
  startTimer();
  save();
  coach();
  setTimeout(() => focusCell(G.sel >= 0 ? G.sel : 0), 0);
  if (styled('tide') && !G.solved) ebb();
  if (styled('rival') && G.turn === 'rival' && !G.solved) rivalTurn();
}

function close() { clearTimeout(rivalTimer); rivalTimer = null; if (G && root) { tick(); save(); } stopTimer(); }

// Classic shows its tips once; each other style shows its own the first time it is played.
const tips = () => (G.style === 'classic' ? COACH : styleOf(G.style).tips);
const tipsDone = () => (G.style === 'classic' ? prefs.coachDone : !!prefs.styleTips[G.style]);
function coach(step) {
  const box = $('#np-coach');
  if (tipsDone() || quiet() || G.solved || cfg().coachTips === false) { box.hidden = true; return; }
  const i = step ?? 0, list = tips();
  box.hidden = false;
  box.dataset.i = i;
  $('#np-coach-n').textContent = `${i + 1} of ${list.length}`;
  $('#np-coach-text').textContent = list[i];
  $('#np-coach-next').hidden = i >= list.length - 1;
}

function buildBoard() {
  const N = G.p.size, [br, bc] = G.p.box;
  const board = $('#np-board');
  board.style.setProperty('--n', N);
  board.className = `np-board${G.p.variants.includes('diagonal') ? ' diag' : ''}`;
  board.setAttribute('aria-rowcount', N);
  board.setAttribute('aria-colcount', N);
  board.innerHTML = boardHtml(G.p, N, br, bc, true);
}

function boardHtml(p, N, br, bc, interactive) {
  let html = '';
  for (let r = 0; r < N; r++) {
    html += `<div${interactive ? ' role="row"' : ''} class="np-row">`;
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      const cls = ['np-cell'];
      if (r % br === 0) cls.push('bt');
      if (c % bc === 0) cls.push('bl');
      if (r === N - 1) cls.push('bb');
      if (c === N - 1) cls.push('br');
      if (p.givens[i]) cls.push('given');
      if (p.evenCells.includes(i)) cls.push('even');
      html += interactive
        ? `<div role="gridcell" class="${cls.join(' ')}" data-i="${i}" tabindex="-1" aria-rowindex="${r + 1}" aria-colindex="${c + 1}" style="--d:${r + c}"></div>`
        : `<div class="${cls.join(' ')}" data-i="${i}"></div>`;
    }
    html += '</div>';
  }
  return html;
}

function buildPad() {
  const N = G.p.size;
  $('#np-digits').style.setProperty('--cols', N);
  $('#np-digits').dataset.cols = N;
  $('#np-digits').classList.toggle('glyphs', styled('glyph'));
  $('#np-digits').innerHTML = [...Array(N)].map((_, k) => `<button type="button" class="np-digit" data-d="${k + 1}" aria-keyshortcuts="${k + 1}"><span class="d">${esc(glyph(k + 1))}</span>${styled('glyph') ? `<small class="key">${k + 1}</small>` : ''}<small class="left"></small></button>`).join('');
}

const cellLabel = (i) => {
  const d = valueAt(i);
  const notes = [...Array(G.p.size)].map((_, k) => k + 1).filter((k) => G.n[i] & bit(k));
  const say = (x) => (styled('glyph') ? `${x} (${glyph(x)})` : String(x));
  const own = styled('rival') && G.owner[i] ? (G.owner[i] === 1 ? ', yours' : ', the rival\'s') : '';
  const water = wet(i) ? ', under water' : '';
  const where = `Row ${rowOf(i) + 1}, column ${colOf(i) + 1}`;
  const shade = G.p.evenCells.includes(i) ? ', shaded, even' : G.p.variants.includes('parity') ? ', odd' : '';
  if (isGiven(i)) return `${where}${shade}, given ${say(d)}`;
  if (d) return `${where}${shade}${water}, ${say(d)}${own}${G.wrongShown?.has(i) ? ', wrong' : ''}`;
  return `${where}${shade}${water}, empty${notes.length ? `, notes ${notes.map(say).join(' ')}` : ''}`;
};

function clashes() {
  // Two equal numbers that see each other: shown always, since the rules alone say it's wrong.
  const out = new Set();
  const N2 = G.p.size ** 2;
  for (let a = 0; a < N2; a++) {
    if (!valueAt(a)) continue;
    for (let b = a + 1; b < N2; b++) if (valueAt(a) === valueAt(b) && sees(a, b)) { out.add(a); out.add(b); }
  }
  return out;
}

function render() {
  const N = G.p.size, sel = G.sel;
  const selV = sel >= 0 ? valueAt(sel) : 0;
  const clash = clashes();
  G.wrongShown = prefs.showMistakes ? new Set(G.v.map((d, i) => (d && d !== G.p.solution[i] ? i : -1)).filter((i) => i >= 0)) : (G.checked || new Set());
  const hintCells = new Set(G.hint?.show && G.hint.cell != null ? [G.hint.cell] : []);
  const link = styled('chain') && G.chain.last >= 0 && !G.solved ? G.chain.last : -1;
  for (const el of $('#np-board').querySelectorAll('.np-cell')) {
    const i = Number(el.dataset.i), d = valueAt(i);
    el.classList.toggle('given', isGiven(i));
    el.classList.toggle('water', wet(i));
    el.classList.toggle('mine', styled('rival') && G.owner[i] === 1);
    el.classList.toggle('theirs', styled('rival') && G.owner[i] === 2);
    el.classList.toggle('rival-last', styled('rival') && G.rivalLast === i && !G.solved);
    el.classList.toggle('link', i === link);
    el.classList.toggle('zone', link >= 0 && !d && sees(i, link));
    el.classList.toggle('miss', G.flash === i);
    el.classList.toggle('sel', i === sel);
    el.classList.toggle('peer', prefs.highlight && sel >= 0 && i !== sel && sees(i, sel));
    el.classList.toggle('same', prefs.highlight && !!selV && d === selV && i !== sel);
    el.classList.toggle('clash', clash.has(i) && !isGiven(i));
    el.classList.toggle('clash-given', clash.has(i) && isGiven(i));
    el.classList.toggle('wrong', G.wrongShown.has(i));
    el.classList.toggle('hinted', hintCells.has(i));
    if (d) el.innerHTML = `<span class="v">${glyphHtml(d)}</span>`;
    else if (G.n[i]) el.innerHTML = `<span class="np-notes" style="--nc:${Number(G.p.box[1])}">${[...Array(N)].map((_, k) => `<i>${G.n[i] & bit(k + 1) ? esc(glyph(k + 1)) : ''}</i>`).join('')}</span>`;
    else el.innerHTML = '';
    el.setAttribute('aria-label', cellLabel(i));
    el.setAttribute('aria-selected', String(i === sel));
    el.tabIndex = i === sel ? 0 : -1;
  }
  // Numbers left to place; finished ones dim.
  for (const b of $('#np-digits').children) {
    const d = Number(b.dataset.d);
    const left = N - G.p.solution.reduce((n, _, i) => n + (valueAt(i) === d ? 1 : 0), 0);
    b.querySelector('.left').textContent = left > 0 ? String(left) : '';
    b.classList.toggle('done', left <= 0);
    b.setAttribute('aria-label', `${prefs.notes ? 'Note' : 'Place'} ${d}, ${left > 0 ? `${left} left` : 'all placed'}`);
  }
  $('#np-notes-btn').setAttribute('aria-pressed', String(prefs.notes));
  $('#np-notes-btn .state').textContent = prefs.notes ? 'On' : 'Off';
  $('#np-undo').disabled = !G.undo.length || G.solved;
  $('#np-redo').disabled = !G.redo.length || G.solved;
  for (const id of ['#np-erase', '#np-auto', '#np-hint-btn', '#np-check', '#np-reveal', '#np-pause']) $(id).disabled = G.solved;
  // On the rival's turn only notes and pausing work.
  if (styled('rival') && G.turn === 'rival') for (const id of ['#np-hint-btn', '#np-reveal']) $(id).disabled = true;
  $('#np-mistakes').checked = prefs.showMistakes;
  $('#np-board').classList.toggle('paused', !!G.paused);
  $('#np-pause').textContent = G.paused ? 'Resume' : 'Pause';
  $('#np-time').textContent = fmtTime(G.ms);
  $('#np-progress').textContent = `${G.p.solution.filter((_, i) => valueAt(i)).length} of ${N * N} filled`;
  renderHud();
  renderHint();
}

// Each change is a list of [cell, oldValue, oldNotes, newValue, newNotes] so undo and redo are exact.
function apply(changes, { record = true } = {}) {
  const real = changes.filter(([, ov, on, nv, nn]) => ov !== nv || on !== nn);
  if (!real.length) return;
  for (const [i, , , nv, nn] of real) setCell(i, nv, nn);
  if (record) { G.undo.push(real); G.redo = []; }
  G.checked = null;
  G.hint = null;
  afterChange();
}

function afterChange() {
  render();
  save();
  if (!G.solved && G.p.solution.every((d, i) => valueAt(i) === d)) solved();
}

// Rows, columns and boxes (and diagonals) a cell belongs to, as cell lists.
function unitsOf(i) {
  const N = G.p.size, all = [...Array(N * N).keys()];
  const units = [all.filter((c) => rowOf(c) === rowOf(i)), all.filter((c) => colOf(c) === colOf(i)), all.filter((c) => boxOf(c) === boxOf(i))];
  if (G.p.variants.includes('diagonal')) {
    if (onMain(i)) units.push(all.filter(onMain));
    if (onAnti(i)) units.push(all.filter(onAnti));
  }
  return units;
}

function place(d) {
  const i = G.sel;
  if (i < 0 || isGiven(i) || G.solved || G.paused) return;
  if (prefs.notes && d) { toggleNote(i, d); return; }
  if (styled('rival')) { rivalPlace(i, d); return; }
  const nv = G.v[i] === d ? 0 : d;
  if (styled('chain') && nv) chainStep(i, nv);
  const changes = [[i, G.v[i], G.n[i], nv, nv ? 0 : G.n[i]]];
  if (nv && prefs.autoClean) {
    // Placing a number crosses it off the notes of every cell that sees it.
    for (let j = 0; j < G.p.size ** 2; j++) if (j !== i && sees(i, j) && G.n[j] & bit(nv)) changes.push([j, G.v[j], G.n[j], G.v[j], G.n[j] & ~bit(nv)]);
  }
  const before = nv ? unitsOf(i).map((u) => u.every((c) => valueAt(c) === G.p.solution[c])) : [];
  if (nv && nv !== G.p.solution[i]) G.mistakes++;
  if (styled('tide') && nv === G.p.solution[i]) drain(i, changes);
  apply(changes);
  if (!nv) return;
  announce(`${styled('glyph') ? glyph(nv) : nv} placed at row ${rowOf(i) + 1}, column ${colOf(i) + 1}${styled('chain') ? `. ${G.chain.said}` : ''}`);
  if (G.solved) return;
  if (styled('tide') && nv === G.p.solution[i]) ebb();
  // A finished row, column or box chimes and glows.
  const kinds = unitsOf(i).map((u, k) => (!before[k] && u.every((c) => valueAt(c) === G.p.solution[c]) ? k : -1)).filter((k) => k >= 0);
  const done = kinds.map((k) => unitsOf(i)[k]);
  if (styled('glyph') && kinds.length) earnPowers(kinds);
  if (done.length) {
    play('unit');
    if (!quiet()) for (const u of done) for (const c of u) {
      const el = $(`#np-board [data-i="${c}"]`);
      el.classList.remove('glow'); void el.offsetWidth; el.classList.add('glow');
    }
  } else play(prefs.showMistakes && nv !== G.p.solution[i] ? 'wrong' : 'place');
}

function toggleNote(i, d) {
  if (G.v[i] || isGiven(i) || G.solved) return;
  apply([[i, G.v[i], G.n[i], 0, G.n[i] ^ bit(d)]]);
  play('note');
}

function erase() {
  const i = G.sel;
  if (i < 0 || isGiven(i) || G.solved) return;
  // A claimed Rival Grid cell stays claimed.
  if (styled('rival') && G.v[i]) return;
  apply([[i, G.v[i], G.n[i], 0, G.v[i] ? G.n[i] : 0]]);
}

// Rival Grid and Chain Reaction have no undo: every move counts.
const noUndo = () => styled('rival') || styled('chain');
function undo() {
  if (G.solved || noUndo()) return;
  const ch = G.undo.pop();
  if (!ch) return;
  for (const [i, ov, on] of ch) setCell(i, ov, on);
  G.redo.push(ch);
  G.sel = ch[0][0];
  G.hint = null;
  afterChange();
  focusCell(G.sel);
}
function redo() {
  if (G.solved || noUndo()) return;
  const ch = G.redo.pop();
  if (!ch) return;
  for (const [i, , , nv, nn] of ch) setCell(i, nv, nn);
  G.undo.push(ch);
  G.sel = ch[0][0];
  afterChange();
  focusCell(G.sel);
}

// Fills every empty cell's notes with the numbers its row, column and box still allow (one undo step).
// The numbers a cell could still hold, as a bit mask, from what is on the grid.
function allowed(i) {
  const N = G.p.size;
  let m = (1 << N) - 1, even = 0;
  for (let d = 2; d <= N; d += 2) even |= bit(d);
  if (G.p.variants.includes('parity')) m &= G.p.evenCells.includes(i) ? even : ~even;
  for (let j = 0; j < N * N; j++) if (valueAt(j) && sees(i, j)) m &= ~bit(valueAt(j));
  return m;
}

// Fills notes in the given cells (every empty cell when none are given), as one undo step.
function autoNotes(cells = null) {
  if (G.solved) return;
  const N = G.p.size, changes = [];
  for (const i of cells || [...Array(N * N).keys()]) {
    if (valueAt(i)) continue;
    changes.push([i, 0, G.n[i], 0, allowed(i)]);
  }
  apply(changes);
  if (!cells) announce('Notes filled in for every empty cell.');
}

function check() {
  if (G.solved) return;
  G.checks++;
  const wrong = new Set(G.v.map((d, i) => (d && d !== G.p.solution[i] ? i : -1)).filter((i) => i >= 0));
  G.checked = wrong;
  render();
  save();
  const empty = G.p.solution.filter((_, i) => !valueAt(i)).length;
  announce(wrong.size ? `${wrong.size} number${wrong.size === 1 ? ' is' : 's are'} wrong. They are marked in red.` : `Everything so far is right. ${empty} cell${empty === 1 ? '' : 's'} to go.`, true);
}

// ---------- hints: a nudge, then where, then why ----------

async function hint() {
  if (G.solved) return;
  if (G.hint && G.hint.level < G.hint.levels.length - 1) { G.hint.level++; G.hint.show = true; render(); return; }
  if (G.hint) return;
  if (styled('rival') && G.turn === 'rival') return;
  // Tidewater hints only know the clues above water.
  const h = await engine.hint(styled('tide') ? { ...G.p, givens: G.p.givens.map((d, i) => (isGiven(i) ? d : 0)) } : G.p, G.v);
  if (!G) return;
  G.hints++;
  // The techniques a player needs help with steer future practice puzzles.
  if (h.kind === 'step') G.stuck.push(h.technique);
  G.hint = { ...h, level: 0, show: false };
  if (h.kind === 'mistake') G.checked = new Set(h.cells);
  play('hint');
  save();
  render();
}

function renderHint() {
  const box = $('#np-hint');
  const h = G.hint;
  if (!h) { box.hidden = true; return; }
  box.hidden = false;
  const lines = h.levels.slice(0, h.level + 1).map((l) => `<li>${esc(l)}</li>`).join('');
  const more = h.level < h.levels.length - 1;
  box.innerHTML = `<p class="np-hint-h">${h.kind === 'step' ? `Hint: ${esc(h.techniqueName)}` : 'Hint'}</p><ol>${lines}</ol>${styled('glyph') && h.kind === 'step' && h.level === h.levels.length - 1 ? `<p class="np-help">The number ${Number(h.digit)} is the glyph ${esc(glyph(h.digit))}.</p>` : ''}
    <div class="np-hint-actions">${more ? '<button type="button" class="btn small" id="np-hint-more">Tell me more</button>' : ''}
    ${h.kind === 'step' && !more ? '<button type="button" class="btn small primary" id="np-hint-fill">Fill it in</button>' : ''}
    <button type="button" class="btn quiet small" id="np-hint-close">Close</button></div>`;
  $('#np-hint-more')?.addEventListener('click', hint);
  $('#np-hint-fill')?.addEventListener('click', () => { const { cell, digit } = G.hint; G.sel = cell; G.hint = null; const was = prefs.notes; prefs.notes = false; place(digit); prefs.notes = was; if (G && !G.solved) { render(); focusCell(cell); } });
  $('#np-hint-close').addEventListener('click', () => { G.hint = null; render(); focusCell(G.sel); });
}

// ---------- game styles ----------

// The tools each style uses: no undo where every move counts, powers in place
// of free hints in Glyph Quest, no checking in Rival Grid (wrong numbers never stay).
function styleTools() {
  $('#np-undo').hidden = $('#np-redo').hidden = noUndo();
  $('#np-auto').hidden = $('#np-hint-btn').hidden = styled('glyph');
  $('#np-check').hidden = $('#np-mistakes-row').hidden = styled('rival');
  $('#np-powers').hidden = !styled('glyph');
  $('#np-glyphnum-row').hidden = !styled('glyph');
  $('#np-glyphnum').checked = !!prefs.glyphNums;
  $('#np-board').classList.toggle('glyphs', styled('glyph'));
  $('#np-board').classList.toggle('tide', styled('tide'));
}

const owned = (who) => G.owner.filter((o) => o === who).length;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function renderHud() {
  const hud = $('#np-hud');
  hud.hidden = styled('classic') || !G.style;
  if (hud.hidden) return;
  if (styled('rival')) {
    const turn = G.solved ? 'Game over' : G.turn === 'you' ? 'Your turn' : 'Rival is thinking…';
    hud.innerHTML = `<span class="np-hud-side you">You <b>${owned(1)}</b></span><span class="np-hud-turn${G.turn === 'rival' && !G.solved ? ' busy' : ''}">${turn}</span><span class="np-hud-side rival">${esc(rivalName(G.rivalSkill))} rival <b>${owned(2)}</b></span>`;
  } else if (styled('chain')) {
    const c = G.chain;
    hud.innerHTML = `<span>Chain <b>${c.len}</b></span><span>Score <b>${c.score}</b></span><span>Best chain <b>${c.best}</b></span><span>Goal <b>${c.goal}</b>${c.best >= c.goal ? ' ✓' : ''}</span>`;
  } else if (styled('tide')) {
    const hidden = G.water.filter((i) => G.p.givens[i]).length;
    hud.innerHTML = `<span>Hidden clues <b>${hidden}</b></span><span>Cells under water <b>${G.water.length}</b></span><span>Ebbs <b>${G.ebbs}</b></span>`;
  } else if (styled('glyph')) {
    hud.innerHTML = `<span>Realm <b>${G.realm + 1} of ${REALMS.length}</b></span><span>${esc(REALMS[G.realm].name)}${G.lap > 1 ? `, lap ${G.lap}` : ''}</span>`;
    $('#np-powers').innerHTML = POWERS.map((pw) => `<button class="btn small np-power" type="button" data-power="${pw.id}" title="${esc(pw.note)}" aria-label="${pw.name}: ${esc(pw.note)}. ${G.powers[pw.id]} left. Earn one by finishing a ${pw.from}."${G.solved ? ' disabled' : ''}><span>${pw.name}</span> <b>${G.powers[pw.id]}</b></button>`).join('');
  }
}

// Placing a number crosses it off the notes of every cell that sees it.
function noteClears(i, d) {
  const out = [];
  if (prefs.autoClean) for (let j = 0; j < G.p.size ** 2; j++) if (j !== i && sees(i, j) && G.n[j] & bit(d)) out.push([j, G.v[j], G.n[j], G.v[j], G.n[j] & ~bit(d)]);
  return out;
}

// --- Rival Grid ---

function rivalPlace(i, d) {
  if (G.turn !== 'you') { announce('Wait for the rival to move. You can still write notes.', true); return; }
  if (G.v[i]) return;
  if (d !== G.p.solution[i]) {
    // A wrong number is taken back and the turn passes.
    G.mistakes++;
    G.flash = i;
    play('wrong');
    announce(`${d} does not go there. Your turn passes to the rival.`);
    setTimeout(() => { if (G && G.flash === i) { G.flash = null; render(); } }, 900);
    rivalTurn();
    return;
  }
  G.owner[i] = 1;
  apply([[i, 0, G.n[i], d, 0], ...noteClears(i, d)], { record: false });
  play('place');
  announce(`${d} placed. The cell is yours.`);
  if (!G.solved) rivalTurn();
}

function rivalTurn() {
  G.turn = 'rival';
  G.hint = null;
  render();
  save();
  clearTimeout(rivalTimer);
  rivalTimer = setTimeout(rivalMove, rivalPlan(G.rivalSkill, G.p.size).delay + Math.random() * 500);
}

async function rivalMove() {
  rivalTimer = null;
  if (!G || !styled('rival') || G.solved || G.turn !== 'rival') return;
  // The rival waits while the game is paused or out of sight.
  if (G.paused || document.hidden || !playing()) { rivalTimer = setTimeout(rivalMove, 700); return; }
  const plan = rivalPlan(G.rivalSkill, G.p.size);
  const game = G;
  let m = null;
  if (Math.random() >= plan.miss) {
    try { m = await engine.move(G.p, G.p.solution.map((_, i) => valueAt(i)), { maxLevel: plan.maxLevel }); } catch (e) { m = null; }
  }
  if (G !== game || G.solved || G.turn !== 'rival') return;
  if (m && !valueAt(m.cell)) {
    G.owner[m.cell] = 2;
    G.rivalLast = m.cell;
    apply([[m.cell, G.v[m.cell], G.n[m.cell], m.digit, 0], ...noteClears(m.cell, m.digit)], { record: false });
    play('note');
    announce(`The rival placed ${m.digit} at row ${rowOf(m.cell) + 1}, column ${colOf(m.cell) + 1}. Your turn.`);
  } else {
    G.rivalLast = -1;
    announce('The rival could not find a move. Your turn.');
  }
  if (!G.solved) { G.turn = 'you'; render(); save(); }
}

// --- Chain Reaction ---

// Whether a number is forced where it goes: the only number the cell can
// hold, or the only cell in a row, column or box that can hold it.
function forcedAt(i, d) {
  if (allowed(i) === bit(d)) return true;
  return unitsOf(i).some((u) => u.every((c) => c === i || valueAt(c) || !(allowed(c) & bit(d))));
}

function chainStep(i, d) {
  const c = G.chain;
  if (d !== G.p.solution[i]) {
    c.said = c.len ? `Chain of ${c.len} broken.` : 'Not linked.';
    c.len = 0; c.last = -1;
    return;
  }
  const linked = c.last >= 0 && sees(c.last, i);
  const forced = forcedAt(i, d);
  c.len = linked ? c.len + 1 : 1;
  const pts = c.len * (forced ? 2 : 1);
  c.score += pts;
  if (linked) c.links++;
  c.best = Math.max(c.best, c.len);
  c.last = i;
  c.said = `${linked ? `Chain ${c.len}` : 'New chain'}${forced ? ', forced, double' : ''}: plus ${pts}.`;
}

// --- Tidewater ---

const touching = (i) => {
  const N = G.p.size, r = rowOf(i), k = colOf(i), out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dk = -1; dk <= 1; dk++) {
    const rr = r + dr, kk = k + dk;
    if ((dr || dk) && rr >= 0 && rr < N && kk >= 0 && kk < N) out.push(rr * N + kk);
  }
  return out;
};

// A right number drains its own cell and the eight around it. Clues that come
// up replace anything the player wrote there.
function drain(i, changes) {
  const dry = [i, ...touching(i)].filter(wet);
  if (!dry.length) return;
  G.water = G.water.filter((c) => !dry.includes(c));
  for (const c of dry) if (G.p.givens[c] && (G.v[c] || G.n[c])) changes.push([c, G.v[c], G.n[c], 0, 0]);
  splash(dry);
}

function splash(cells) {
  if (quiet()) return;
  requestAnimationFrame(() => { for (const c of cells) { const el = $(`#np-board [data-i="${c}"]`); if (el) { el.classList.remove('drained'); void el.offsetWidth; el.classList.add('drained'); } } });
}

// When nothing can be worked out from what is above water, the tide ebbs.
async function ebb() {
  if (!G.water.some((i) => G.p.givens[i])) return;
  const game = G;
  const grid = G.p.solution.map((d, i) => (isGiven(i) ? G.p.givens[i] : G.v[i] === d ? d : 0));
  let dry = [];
  try { dry = await engine.ebb(G.p, grid, G.water); } catch (e) { return; }
  if (G !== game || !dry.length || G.solved) return;
  G.water = G.water.filter((c) => !dry.includes(c));
  for (const c of dry) if (G.p.givens[c]) setCell(c, 0, 0);
  G.ebbs++;
  splash(dry);
  render();
  save();
  announce(`The tide ebbs. ${plural(dry.filter((c) => G.p.givens[c]).length, 'clue')} came up.`, true);
}

// --- Glyph Quest ---

function earnPowers(kinds) {
  const got = kinds.map((k) => (k === 1 ? 'compass' : k === 2 ? 'key' : 'lantern'));
  for (const id of got) G.powers[id] = Math.min(99, G.powers[id] + 1);
  renderHud();
  save();
  announce(`Earned: ${got.map((id) => POWERS.find((x) => x.id === id).name).join(', ')}.`, true);
}

async function usePower(id) {
  if (!styled('glyph') || G.solved || G.paused) return;
  const pw = POWERS.find((x) => x.id === id);
  if (id === 'compass' && G.hint) { hint(); return; }
  if (!G.powers[id]) { announce(`No ${pw.name} left. Finish a ${pw.from} to earn one.`, true); return; }
  const i = G.sel;
  if (id === 'key' && (i < 0 || valueAt(i) === G.p.solution[i] || isGiven(i))) { announce('Select a cell to open first.', true); return; }
  G.powers[id]--;
  G.used++;
  if (id === 'lantern') {
    const cells = [...new Set(unitsOf(i < 0 ? 0 : i).flat())];
    autoNotes(cells);
    announce('The Lantern lights up notes for the row, column and box.', true);
  } else if (id === 'compass') {
    await hint();
  } else {
    G.hints++;
    const was = prefs.notes; prefs.notes = false;
    place(G.p.solution[i]);
    prefs.notes = was;
    if (G && !G.solved) focusCell(i);
  }
  if (G) { renderHud(); save(); }
}

// --- results ---

function styleResult() {
  if (styled('rival')) { const you = owned(1), rival = owned(2); return { you, rival, won: you > rival, tie: you === rival, skill: G.rivalSkill }; }
  if (styled('chain')) return { best: G.chain.best, score: G.chain.score, goal: G.chain.goal, links: G.chain.links };
  if (styled('tide')) return { ebbs: G.ebbs, depth: G.depth };
  if (styled('glyph')) return { realm: G.realm, lap: G.lap, used: G.used };
  return null;
}

function styleSolvedText() {
  const r = G.styleResult || styleResult();
  if (!r || G.revealed) return '';
  if (styled('rival')) return `You claimed ${plural(r.you, 'cell')} and the ${rivalName(G.rivalSkill)} rival claimed ${r.rival}. `;
  if (styled('chain')) return `Best chain ${r.best} (goal ${r.goal}), score ${r.score}.${r.best >= r.goal ? ' Goal reached!' : ''} `;
  if (styled('tide')) return r.ebbs ? `The tide ebbed ${plural(r.ebbs, 'time')}. ` : 'You drained it all yourself, with no ebbs. ';
  if (styled('glyph')) return `${REALMS[G.realm].name} cleared. Next stop: ${REALMS[(G.realm + 1) % REALMS.length].name}. `;
  return '';
}

// ---------- the end of a puzzle ----------

function record(outcome) {
  if (G.recorded) return null;
  G.recorded = outcome;
  G.styleResult = styleResult();
  const rec = learn.finished(G, outcome);
  lastRecord = rec;
  try { deps.onPlay?.(rec); } catch (e) { /* sharing is optional */ }
  return rec;
}

function solved() {
  const before = summary(learn.plays()).badges.filter((b) => b.earned).map((b) => b.id);
  G.solved = true;
  tick();
  stopTimer();
  G.hint = null;
  record('solved');
  save();
  render();
  play('solved');
  if (!quiet()) {
    const board = $('#np-board');
    board.classList.remove('won'); void board.offsetWidth; board.classList.add('won');
    deps.celebrate?.();
  }
  const after = summary(learn.plays()).badges.filter((b) => b.earned && !before.includes(b.id));
  showSolved({ fresh: true, newBadges: after });
}

// The kind word that opens the solved card (guarded by scripts/test-kind-words.mjs).
export const NP_PRAISE = ['Well done!', 'Nicely solved!', 'Great work!', 'Brilliant solving!', 'Every number in place!'];

function showSolved({ fresh, newBadges = [] }) {
  const p = G.p;
  const box = $('#np-solved');
  const sr = G.styleResult || styleResult();
  $('#np-solved-h').textContent = G.revealed ? 'The answer' : styled('rival') ? (sr.won ? 'You win!' : sr.tie ? 'A draw!' : 'Good game! The rival got there first') : 'Solved!';
  $('#np-ending').textContent = ''; // no story ending after a puzzle
  $('#np-ending').hidden = !$('#np-ending').textContent;
  if (G.revealed) $('#np-solved-text').textContent = 'Here is the whole answer. Watch the solution to see how each number follows from the last.';
  else {
    const others = learn.plays().filter((r) => r.d === p.difficulty.id && r.outcome === 'solved' && !r.hints && r.fp !== p.fingerprint);
    const best = others.reduce((m, r) => Math.min(m, r.ms), Infinity);
    const record = !G.hints && G.ms < best && best !== Infinity;
    const par = PAR_MS[p.difficulty.id];
    const timeNote = styled('rival') ? '' : record ? ' A new best time!' : G.ms < par * 0.6 && !G.hints && styled('classic') ? ' That was quick: the next one will be a little tougher.' : '';
    const praise = styled('rival') ? '' : `${NP_PRAISE[[...String(p.fingerprint || G.ms)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % NP_PRAISE.length]} `;
    $('#np-solved-text').textContent = `${praise}${styleSolvedText()}${p.difficulty.name} solved in ${fmtTime(G.ms)}${G.hints ? ` with ${G.hints} hint${G.hints === 1 ? '' : 's'}` : ' with no hints'}${G.mistakes ? ` and ${G.mistakes} slip${G.mistakes === 1 ? '' : 's'}` : ''}.${timeNote}`;
  }
  $('#np-feel').hidden = G.revealed;
  showReview();
  $('#np-share').hidden = G.revealed;
  $('#np-new-badges').hidden = !newBadges.length;
  $('#np-new-badges').textContent = newBadges.length ? `New badge${newBadges.length === 1 ? '' : 's'}: ${newBadges.map((b) => b.name).join(', ')}` : '';
  box.hidden = false;
  if (fresh) box.focus();
}

function reveal() {
  $('#np-reveal-confirm').hidden = true;
  const changes = [];
  for (let i = 0; i < G.p.size ** 2; i++) if (!isGiven(i) && G.v[i] !== G.p.solution[i]) changes.push([i, G.v[i], G.n[i], G.p.solution[i], 0]);
  for (const [i, , , nv, nn] of changes) setCell(i, nv, nn);
  clearTimeout(rivalTimer);
  if (G.water) G.water = [];
  G.revealed = true;
  G.solved = true;
  tick();
  stopTimer();
  G.hint = null;
  record('revealed');
  save();
  render();
  showSolved({ fresh: true });
}

// Rate this puzzle (stars) and How did that feel: each is answered once.
// A given answer shows, locked, so it is counted once and never changed.
const FEEL_WORDS = { easy: 'Thanks. The next one will be tougher.', hard: 'Thanks. The next one will be gentler.', right: 'Thanks. We\'ll keep it about here.' };
function showReview() {
  const r = learn.reviewOf(G.p.fingerprint);
  for (const i of root.querySelectorAll('#np-stars input')) i.checked = +i.value === r.rating;
  $('#np-stars').disabled = !!r.rating;
  $('#np-stars-done').textContent = r.rating ? `You rated it ${r.rating} star${r.rating === 1 ? '' : 's'}. Thanks!` : '';
  for (const b of root.querySelectorAll('[data-feel]')) { b.setAttribute('aria-pressed', String(b.dataset.feel === r.feel)); b.disabled = !!r.feel; }
  $('#np-feel-done').textContent = r.feel ? FEEL_WORDS[r.feel] || '' : '';
}
function rate(v) {
  const rec = learn.rate(G.p.fingerprint, v);
  showReview();
  if (rec && typeof v === 'object' && v.rating) $('#np-stars-done').textContent = `Thanks for rating it ${v.rating} star${v.rating === 1 ? '' : 's'}.`;
  if (rec) { try { deps.onPlay?.(rec); } catch (e) { /* optional */ } }
}

function shareText() {
  return `${G.p.story && !quiet() ? `${G.p.story.title}\n` : ''}${styleOf(G.style).name} · ${G.p.difficulty.name}${G.daily ? ` · Daily ${G.daily}` : ''}\n${styleSolvedText()}Solved in ${fmtTime(G.ms)}, ${G.hints ? `${G.hints} hint${G.hints === 1 ? '' : 's'}` : 'no hints'}\nThe Logic Grid`;
}

async function share() {
  const text = shareText();
  const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light';
  const accent = getComputedStyle(root).getPropertyValue('--np-accent').trim() || '#5B3CC4';
  const canvas = resultPicture({ ...G, styleName: styleOf(G.style).name }, { title: !quiet() && G.p.story ? G.p.story.title : styleOf(G.style).name, accent, dark });
  const box = $('#np-share-box');
  const img = new Image();
  img.alt = `Result picture: ${text.replaceAll('\n', ', ')}`;
  img.src = canvas.toDataURL('image/png');
  $('#np-share-pic').replaceChildren(img);
  box.hidden = false;
  try {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const file = blob && new File([blob], 'number-place.png', { type: 'image/png' });
    if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
  } catch (e) { /* fall through to copying */ }
  try { await navigator.clipboard.writeText(text); announce('Result copied. Paste it anywhere.', true); } catch (e) { /* the picture is shown to save by hand */ }
}

// ---------- step-by-step solution ----------

let stepAt = 0;
function openSteps() {
  const p = G.p, N = p.size;
  const b = $('#np-steps-board');
  b.style.setProperty('--n', N);
  b.className = `np-board np-mini${p.variants.includes('diagonal') ? ' diag' : ''}`;
  b.innerHTML = boardHtml(p, N, p.box[0], p.box[1], false);
  stepAt = 0;
  drawStep();
  $('#np-steps-dlg').showModal();
}

function drawStep() {
  const p = G.p, path = p.solvePath, N = p.size;
  const vals = p.givens.slice();
  for (let k = 0; k < stepAt; k++) if (path[k].place) vals[Number(path[k].place[0])] = Number(path[k].place[1]);
  const s = path[Math.max(0, stepAt - 1)];
  const focus = new Set(stepAt && s ? (s.place ? [s.place[0]] : (s.remove || []).map(([c]) => c)) : []);
  for (const el of $('#np-steps-board').querySelectorAll('.np-cell')) {
    const i = Number(el.dataset.i);
    el.innerHTML = vals[i] ? `<span class="v">${Number(vals[i])}</span>` : '';
    el.classList.toggle('hinted', focus.has(i));
    el.classList.toggle('elim', !!(stepAt && s && !s.place && focus.has(i)));
  }
  $('#np-step-n').textContent = stepAt ? `Step ${stepAt} of ${path.length}` : `${path.length} steps`;
  $('#np-step-tech').textContent = stepAt && s ? s.techniqueName : 'The puzzle as given';
  $('#np-step-why').textContent = stepAt && s ? `${s.why}${s.place ? ` So ${s.place[1]} goes at row ${Math.floor(s.place[0] / N) + 1}, column ${(s.place[0] % N) + 1}.` : ''}` : 'Press Next step to watch every number follow from logic, one at a time.';
  $('#np-step-prev').disabled = stepAt === 0;
  $('#np-step-next').disabled = stepAt >= path.length;
}

// ---------- how to play ----------

let howto = { id: 'classic', step: 0 };
function openHowto(id = 'classic') {
  howto = { id: HOWTO.some((h) => h.id === id) ? id : 'classic', step: 0 };
  drawHowto();
  const dlg = $('#np-howto-dlg');
  if (!dlg.open) dlg.showModal();
  root.querySelector(`#np-howto-tabs [data-id="${howto.id}"]`)?.focus();
}

function drawHowto() {
  const h = HOWTO.find((x) => x.id === howto.id), st = styleOf(h.id), ex = h.example;
  $('#np-howto-tabs').innerHTML = HOWTO.map((x) => `<button type="button" role="tab" class="np-tab" data-id="${x.id}" id="np-howto-tab-${x.id}" aria-selected="${x.id === h.id}" tabindex="${x.id === h.id ? 0 : -1}">${esc(styleOf(x.id).short)}</button>`).join('');
  $('#np-howto-body').setAttribute('aria-labelledby', `np-howto-tab-${h.id}`);
  const s = ex.steps[howto.step];
  $('#np-howto-body').innerHTML = `<h3>${esc(st.name)}</h3>
    <p class="np-howto-goal"><b>Goal:</b> ${esc(h.goal)}</p>
    <div class="np-howto-cols"><section><h4>Rules</h4><ol>${h.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
      <h4>Tools and options</h4><ul>${h.tools.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <h4>Tips</h4><ul>${h.tips.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>
    <section class="np-howto-ex" aria-labelledby="np-howto-ex-h"><h4 id="np-howto-ex-h">Example</h4><p class="np-help">${esc(ex.intro)}</p>
      ${exampleGrid(s.grid, { glyph: !!h.glyph })}
      <p class="np-eyebrow">Step ${howto.step + 1} of ${ex.steps.length}</p>
      <p aria-live="polite">${esc(s.say)}</p>
      <p class="np-actions"><button class="btn small" type="button" id="np-howto-prev"${howto.step ? '' : ' disabled'}>Back</button><button class="btn small primary" type="button" id="np-howto-next"${howto.step < ex.steps.length - 1 ? '' : ' disabled'}>Next step</button></p>
      <p class="np-help np-ex-key"><span class="np-ex-cell given">1</span> given <span class="np-ex-cell new">2</span> just placed${h.id === 'rival' ? ' <span class="np-ex-cell mine">2</span> yours <span class="np-ex-cell theirs">3</span> the rival\'s' : ''}${h.id === 'chain' ? ' <span class="np-ex-cell zone"></span> would link' : ''}${h.id === 'tide' ? ' <span class="np-ex-cell water"></span> water' : ''} <span class="np-ex-cell wrong">4</span> wrong</p>
    </section></div>`;
  $('#np-howto-prev').onclick = () => { howto.step--; drawHowto(); $('#np-howto-prev').disabled ? $('#np-howto-next').focus() : $('#np-howto-prev').focus(); };
  $('#np-howto-next').onclick = () => { howto.step++; drawHowto(); $('#np-howto-next').disabled ? $('#np-howto-prev').focus() : $('#np-howto-next').focus(); };
}

// ---------- files and printing ----------

function saveFile() {
  const data = JSON.stringify({ format: 'number-place', version: 1, game: { ...G, hint: undefined, checked: undefined, wrongShown: undefined } });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = `${G.name.replace(/[^\w -]+/g, '').trim() || 'number-place'}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  announce('Saved to a file.', true);
}

// A game from a file or storage, rebuilt from checked fields only: numbers are
// whole numbers in range, words are plain strings, and nothing else comes
// along. A shared file can hold anything, and these values reach the page.
const BOXES = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };
const DIGIT = (N) => (d) => (Number.isInteger(d) && d >= 0 && d <= N ? d : 0);
const text = (s, max = 2000) => (typeof s === 'string' ? s.slice(0, max) : '');
const count = (n) => (Number.isFinite(n) && n >= 0 ? n : 0);
const cellOk = (N) => (i) => Number.isInteger(i) && i >= 0 && i < N * N;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const NAME_ID = /^[a-z0-9-]{1,40}$/i;

export function cleanGame(g) {
  const p = g?.p;
  const N = p?.size;
  if (!BOXES[N] || !Array.isArray(p.givens) || !Array.isArray(p.solution) || p.givens.length !== N * N || p.solution.length !== N * N) return null;
  const solution = p.solution.map(DIGIT(N));
  const givens = p.givens.map(DIGIT(N));
  const rows = [...Array(N).keys()];
  if (solution.some((d) => !d) || givens.some((d, i) => d && d !== solution[i])
    || !rows.every((r) => new Set(solution.slice(r * N, r * N + N)).size === N)
    || !rows.every((c) => new Set(rows.map((r) => solution[r * N + c])).size === N)) return null;
  const ok = cellOk(N);
  const level = NP_LEVELS.find((l) => l.id === p.difficulty?.id) || NP_LEVELS[2];
  const story = p.story && typeof p.story === 'object' ? {
    id: text(p.story.id, 80), title: text(p.story.title, 200), intro: text(p.story.intro), ending: text(p.story.ending),
    theme: { id: NAME_ID.test(p.story.theme?.id) ? p.story.theme.id : '', name: text(p.story.theme?.name, 80), world: NAME_ID.test(p.story.theme?.world) ? p.story.theme.world : '' },
  } : null;
  const step = (x) => ({
    technique: text(x?.technique, 40), techniqueName: text(x?.techniqueName, 80), why: text(x?.why),
    place: Array.isArray(x?.place) && ok(x.place[0]) && DIGIT(N)(x.place[1]) ? [x.place[0], x.place[1]] : null,
    remove: Array.isArray(x?.remove) ? x.remove.filter((r) => Array.isArray(r) && ok(r[0]) && DIGIT(N)(r[1])).map((r) => [r[0], r[1]]) : [],
  });
  const change = (c) => (Array.isArray(c) && ok(c[0]) ? [c[0], DIGIT(N)(c[1]), count(c[2]) | 0, DIGIT(N)(c[3]), count(c[4]) | 0] : null);
  // Undo and redo hold groups of changes: [cell, old number, old notes, new number, new notes].
  const changes = (list) => (Array.isArray(list) ? list.slice(-500).map((grp) => (Array.isArray(grp) ? grp.map(change).filter(Boolean) : [])).filter((grp) => grp.length) : []);
  const clean = {
    kind: 'number-place', id: text(p.id, 80), seed: text(p.seed, 80), difficulty: { id: level.id, name: level.name }, size: N, box: BOXES[N],
    variants: (Array.isArray(p.variants) ? p.variants : []).filter((v) => VARIANTS.some((x) => x.id === v)),
    givens, solution, evenCells: (Array.isArray(p.evenCells) ? p.evenCells : []).filter(ok),
    solvePath: (Array.isArray(p.solvePath) ? p.solvePath : []).slice(0, 2000).map(step),
    hardestTechnique: text(p.hardestTechnique, 40), techniques: (Array.isArray(p.techniques) ? p.techniques : []).map((t) => text(t, 40)),
    toughness: count(p.toughness), fingerprint: text(p.fingerprint, 80), rules: (Array.isArray(p.rules) ? p.rules : []).slice(0, 10).map((r) => text(r, 400)), story,
  };
  return {
    p: clean, name: text(g.name, 120) || (story?.title || `${level.name} puzzle`),
    v: Array.isArray(g.v) && g.v.length === N * N ? g.v.map(DIGIT(N)) : Array(N * N).fill(0),
    n: Array.isArray(g.n) && g.n.length === N * N ? g.n.map((x) => (Number.isInteger(x) && x >= 0 && x < 1 << (N + 1) ? x : 0)) : Array(N * N).fill(0),
    undo: changes(g.undo), redo: changes(g.redo),
    ms: count(g.ms), hints: count(g.hints) | 0, mistakes: count(g.mistakes) | 0, checks: count(g.checks) | 0,
    stuck: (Array.isArray(g.stuck) ? g.stuck : []).map((t) => text(t, 40)).filter((t) => /^[a-zA-Z]+$/.test(t)).slice(0, 50),
    solved: g.solved === true, revealed: g.revealed === true, recorded: ['solved', 'revealed', 'abandoned'].includes(g.recorded) ? g.recorded : null,
    daily: DAY.test(g.daily) ? g.daily : null, practice: g.practice ? text(g.practice, 40) : null, tuned: Number.isFinite(g.tuned) ? g.tuned : null,
    created: count(g.created) || Date.now(), updated: Date.now(), sel: ok(g.sel) ? g.sel : givens.findIndex((d) => !d),
    ...cleanStyle(g, N),
  };
}

// Opens a saved file after checking it is a real NINETIMESNINE game with a valid answer.
async function openFile(file) {
  const status = $('#np-status');
  try {
    const data = JSON.parse(await file.text());
    const g = data?.format === 'number-place' ? cleanGame(data.game) : null;
    if (!g) throw new Error('That file is not a NINETIMESNINE puzzle.');
    const p = g.p;
    G = { ...g, id: `g${Date.now().toString(36)}`, mode: data.game.mode === 'daily' && g.daily ? 'daily' : 'file' };
    learn.started(p);
    open();
  } catch (e) {
    status.textContent = e instanceof SyntaxError ? 'That file could not be read. Choose a .json file saved from NINETIMESNINE.' : e.message;
  }
}

function doPrint(form) {
  const opts = {
    marks: form.querySelector('input[name=np-pmarks]:checked').value === 'marks',
    paper: form.querySelector('input[name=np-paper]:checked').value,
    answers: $('#np-p-key').checked,
    steps: $('#np-p-steps').checked,
  };
  printHtml(printableHtml(G, opts));
}

// ---------- saved list actions ----------

function deleteGame(id) {
  const all = games();
  const g = all[id];
  if (!g) return;
  // Deleting an unfinished puzzle you worked on counts as giving up on it.
  if (!g.solved && !g.recorded && g.v.some(Boolean)) {
    const was = G; G = g; record('abandoned'); G = was;
  }
  delete all[id];
  keep(K.games, all);
  if (deleted?.timer) clearTimeout(deleted.timer);
  deleted = { game: g, timer: setTimeout(() => { deleted = null; $('#np-undo-bar').hidden = true; }, 8000) };
  $('#np-undo-text').textContent = `Deleted "${g.name}".`;
  $('#np-undo-bar').hidden = false;
  renderSetup();
  $('#np-undo-delete').focus();
}

function renameGame(li) {
  const id = li.dataset.id;
  const g = games()[id];
  const nameEl = li.querySelector('.np-saved-name');
  const input = document.createElement('input');
  input.type = 'text'; input.value = g.name; input.className = 'np-rename'; input.id = `np-rename-${id}`;
  input.setAttribute('aria-label', 'Puzzle name');
  li.querySelector('.np-saved-open').replaceWith(input);
  input.focus(); input.select();
  let done = false;
  const finish = (saveIt) => {
    if (done) return; done = true;
    if (saveIt && input.value.trim()) { const all = games(); all[id].name = input.value.trim().slice(0, 80); keep(K.games, all); }
    renderSetup();
    root.querySelector(`#np-saved li[data-id="${id}"] [data-act=rename]`)?.focus();
  };
  input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } if (e.key === 'Escape') { e.preventDefault(); finish(false); } };
  input.onblur = () => finish(true);
  void nameEl;
}

// ---------- input ----------

function announce(msg, polite = false) {
  const live = $(polite ? '#np-status-live' : '#np-live');
  live.textContent = '';
  setTimeout(() => { if (root) live.textContent = msg; }, 30);
}

function focusCell(i) {
  if (i < 0 || !G) return;
  G.sel = i;
  render();
  $(`#np-board [data-i="${i}"]`)?.focus({ preventScroll: true });
}

function move(dr, dc) {
  const N = G.p.size;
  const r = (rowOf(G.sel) + dr + N) % N, c = (colOf(G.sel) + dc + N) % N;
  focusCell(r * N + c);
}

function wire() {
  // Setup
  $('#np-setup').addEventListener('submit', (e) => { e.preventDefault(); const o = readSetup(); startNew(o, { style: prefs.style }); });
  $('#np-levels').addEventListener('change', () => { renderSizes(); renderSetup(); });
  $('#np-styles').addEventListener('change', () => { prefs.style = chosenStyle(); savePrefs(); renderStyle(); });
  $('#np-sizes').addEventListener('change', (e) => { prefs.size = Number(e.target.value); savePrefs(); renderSizes(); renderStyle(); });
  $('#np-daily-btn').onclick = startDaily;
  $('#np-continue').onclick = (e) => resume(e.currentTarget.dataset.id);
  $('#np-suggest').onclick = (e) => {
    const r = root.querySelector(`input[name=np-level][value="${e.currentTarget.dataset.level}"]`);
    r.checked = true; renderSizes(); renderSetup(); r.focus();
  };
  $('#np-saved').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'delete') deleteGame(li.dataset.id);
    else if (act === 'rename') renameGame(li);
    else if (e.target.closest('.np-saved-open')) resume(li.dataset.id);
  });
  $('#np-undo-delete').onclick = () => {
    if (!deleted) return;
    putGame(deleted.game);
    clearTimeout(deleted.timer); deleted = null;
    $('#np-undo-bar').hidden = true;
    renderSetup();
  };
  $('#np-open-file').onclick = () => $('#np-file').click();
  $('#np-file').onchange = (e) => { const f = e.target.files[0]; if (f) openFile(f); e.target.value = ''; };

  // Play
  const board = $('#np-board');
  // A cell is picked when the finger lifts, so a touch that scrolls the page does not pick a new cell.
  let tapAt = null;
  board.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('.np-cell');
    if (!cell || !G) return;
    e.preventDefault();
    tapAt = { i: Number(cell.dataset.i), x: e.clientX, y: e.clientY };
  });
  board.addEventListener('pointermove', (e) => { if (tapAt && Math.hypot(e.clientX - tapAt.x, e.clientY - tapAt.y) > 10) tapAt = null; });
  board.addEventListener('pointercancel', () => { tapAt = null; });
  board.addEventListener('pointerup', (e) => {
    const cell = e.target.closest('.np-cell');
    if (tapAt && cell && G && Number(cell.dataset.i) === tapAt.i) focusCell(tapAt.i);
    tapAt = null;
  });
  $('#np-digits').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (b && G) { place(Number(b.dataset.d)); if (G && !G.solved) focusCell(G.sel); }
  });
  $('#np-notes-btn').onclick = () => { prefs.notes = !prefs.notes; savePrefs(); render(); };
  $('#np-erase').onclick = () => { erase(); focusCell(G.sel); };
  $('#np-undo').onclick = undo;
  $('#np-redo').onclick = redo;
  $('#np-hint-btn').onclick = hint;
  $('#np-auto').onclick = () => autoNotes();
  $('#np-check').onclick = check;
  $('#np-pause').onclick = () => { G.paused = !G.paused; render(); };
  $('#np-mistakes').onchange = (e) => { prefs.showMistakes = e.target.checked; savePrefs(); render(); };
  $('#np-new').onclick = () => showView('setup');
  $('#np-reveal').onclick = () => { $('#np-reveal-confirm').hidden = false; $('#np-reveal-no').focus(); };
  $('#np-reveal-no').onclick = () => { $('#np-reveal-confirm').hidden = true; focusCell(G.sel); };
  $('#np-reveal-yes').onclick = reveal;
  $('#np-coach-next').onclick = () => coach(Number($('#np-coach').dataset.i) + 1);
  $('#np-coach-close').onclick = () => { if (G.style === 'classic') prefs.coachDone = true; else prefs.styleTips[G.style] = true; savePrefs(); $('#np-coach').hidden = true; focusCell(G.sel); };
  $('#np-powers').addEventListener('click', (e) => { const b = e.target.closest('[data-power]'); if (b && G) usePower(b.dataset.power); });
  $('#np-glyphnum').onchange = (e) => { prefs.glyphNums = e.target.checked; savePrefs(); buildPad(); render(); };
  $('#np-again').onclick = () => {
    if (G.mode === 'daily' || G.mode === 'race' || G.mode === 'bonus') { showView('setup'); return; }
    const p = G.p;
    startNew({ difficulty: p.difficulty.id, size: p.size, variants: p.variants }, { style: G.style });
  };
  $('#np-share').onclick = share;
  $('#np-home').onclick = () => showView('setup');
  root.querySelectorAll('[data-feel]').forEach((b) => { b.onclick = () => { if (!b.disabled) rate(b.dataset.feel); }; });
  $('#np-stars').addEventListener('change', (e) => { if (e.target.name === 'np-rating') rate({ rating: +e.target.value }); });
  $('#np-steps-btn').onclick = openSteps;
  $('#np-howto-btn').onclick = () => openHowto(chosenStyle());
  $('#np-howto-play').onclick = () => openHowto(G?.style);
  $('#np-howto-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { howto = { id: b.dataset.id, step: 0 }; drawHowto(); root.querySelector(`#np-howto-tabs [data-id="${b.dataset.id}"]`).focus(); } });
  $('#np-howto-tabs').addEventListener('keydown', (e) => {
    const i = HOWTO.findIndex((h) => h.id === howto.id), n = HOWTO.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    howto = { id: HOWTO[to].id, step: 0 };
    drawHowto();
    root.querySelector(`#np-howto-tabs [data-id="${howto.id}"]`).focus();
  });
  $('#np-step-prev').onclick = () => { stepAt = Math.max(0, stepAt - 1); drawStep(); };
  $('#np-step-next').onclick = () => { stepAt = Math.min(G.p.solvePath.length, stepAt + 1); drawStep(); };
  $('#np-step-end').onclick = () => { stepAt = G.p.solvePath.length; drawStep(); };
  $('#np-save-file').onclick = saveFile;
  $('#np-print').onclick = () => { $('#np-p-steps').closest('label').hidden = G.p.size === 9 && G.p.solvePath.length > 120; $('#np-print-dlg').showModal(); };
  $('#np-print-dlg').addEventListener('close', (e) => { if (e.target.returnValue === 'print') doPrint(e.target.querySelector('form')); });

  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onLeave);
}

// Not while the host shows another screen (the module's root is then inside a hidden one).
const playing = () => G && root && !$('#np-play-view').hidden && !root.closest('[hidden]');
function onHide() { if (document.hidden && playing()) { tick(); save(); } }
function onLeave() { if (G && root) { tick(); save(); } }

function onKey(e) {
  if (!playing() || document.querySelector('dialog[open]')) return;
  if (typeof e.key !== 'string' || /^(input|select|textarea)$/i.test(e.target.tagName)) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key;
  if (mod && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod || e.altKey) return;
  // Grid keys work from the grid and from the tool buttons, so a click on a tool doesn't lose the keyboard.
  if (!e.target.closest('#np-board, .np-tools, .np-digits') && !/^[1-9]$/.test(k)) return;
  const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (arrows[k]) { e.preventDefault(); move(...arrows[k]); return; }
  // Shift with a number (or the numpad with Shift) writes a note without switching modes.
  const code = /^Digit([1-9])$/.exec(e.code) || /^Numpad([1-9])$/.exec(e.code);
  const d = code ? Number(code[1]) : /^[1-9]$/.test(k) ? Number(k) : 0;
  if (d && d <= G.p.size) {
    e.preventDefault();
    if (e.shiftKey) toggleNote(G.sel, d); else place(d);
    return;
  }
  if (k === 'Backspace' || k === 'Delete' || k === '0') { e.preventDefault(); erase(); return; }
  const lk = k.toLowerCase();
  if (lk === 'n') { e.preventDefault(); $('#np-notes-btn').click(); return; }
  if (lk === 'h') { e.preventDefault(); if (styled('glyph')) usePower('compass'); else hint(); return; }
  if (lk === 'a' && !styled('glyph')) { e.preventDefault(); autoNotes(); return; }
  if (lk === 'c') { e.preventDefault(); check(); return; }
  if (lk === 'p') { e.preventDefault(); $('#np-pause').click(); return; }
  if (k === 'Home') { e.preventDefault(); focusCell(rowOf(G.sel) * G.p.size); return; }
  if (k === 'End') { e.preventDefault(); focusCell(rowOf(G.sel) * G.p.size + G.p.size - 1); }
}

// For tests.
export const state = () => G;
export const learning = () => learn;
