// Deep check of a finished Logic Grid puzzle before it goes in a book
// (web/js/book-maker.js asks for it through the engine link, so it runs in the
// page's worker or on the private puzzle server, like every other operation).
//
// verifyPuzzle(puzzle, { page, key, expect }) -> { ok, problems, warnings, checks }
//   puzzle - the puzzle as generatePuzzle returns it
//   page   - optional: the printed puzzle's HTML (story, clues, grid)
//   key    - optional: the printed answer key's HTML
//   expect - optional: { theme, topic, difficulty } the book asked for
// problems: things that are wrong (the book must not be printed with them);
// warnings: things worth a look that do not make the puzzle wrong.
//
// What it checks, independently of how the puzzle was made:
// 1. The grid: every category has the same number of items, with no repeats,
//    and the solution gives every person exactly one item of each category.
// 2. Every clue: it points only at items in the grid, it is true for the
//    solution (clueHolds), and its words name the items its logic is about.
// 3. A unique answer: the solver fills the whole grid from the clues alone by
//    sound deduction (no guessing), so no other answer fits, and the grid it
//    fills is the solution.
// 4. The answer key: its rows and the big question's answer match the solution.
// 5. The story: it names the cast in the grid (and only as many as there
//    are), asks about a real item, talks about the puzzle's categories, keeps
//    to its own holiday, season or occasion (no other one's name and no item
//    from the topic that is not in the grid), and has no unfilled blanks.
// 6. The printed pages (when given): the story, every clue and every grid
//    label are on the page, the story's ending is not, and the key's rows are
//    the solution's.
import { TIERS } from './tiers.js';
import { clueHolds } from './clues.js';
import { createState, propagate, unknownCount, Contradiction } from './solver.js';
import { TOPICS } from './topics.js';
import { THEMES } from './themes.js';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const norm = (s) => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const low = (s) => norm(s).toLowerCase();
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A whole-word match (labels like "Red" must not match "Redwood").
const hasWord = (text, word, flags = '') => new RegExp(`(^|[^\\p{L}\\p{N}])${reEsc(word)}(?=$|[^\\p{L}\\p{N}])`, `u${flags}`).test(text);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
// Printed HTML as plain text (no DOM here: this runs in a worker or on the server).
export function htmlText(html) {
  return norm(String(html || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
      const k = e.toLowerCase();
      if (ENTITIES[k]) return ENTITIES[k];
      if (k.startsWith('#x')) return String.fromCodePoint(parseInt(k.slice(2), 16));
      if (k.startsWith('#')) return String.fromCodePoint(Number(k.slice(1)));
      return m;
    }));
}

// Every item label a topic's own lists could put in a grid (for "this story
// names an item that is not in the puzzle").
function topicPool(themeId, topicId) {
  const theme = THEMES.find((t) => t.id === themeId);
  const topic = (TOPICS[themeId] || []).find((t) => t.id === topicId);
  const out = new Set();
  const addCat = (c) => {
    if (!c) return;
    if (typeof c === 'string') { addCat(theme?.categories?.find((x) => x.id === c)); return; }
    for (const it of c.items || []) if (typeof it === 'string') out.add(it);
  };
  for (const c of topic?.categories || theme?.categories || []) {
    if (c && typeof c === 'object' && c.from && !c.items) addCat(theme?.categories?.find((x) => x.id === c.from));
    else addCat(c);
  }
  return out;
}
// The names of the other topics of a holiday, season or occasion theme: a
// New Year story must not talk about Christmas.
const NAMED_THEMES = new Set(['holiday', 'occasion', 'seasons']);
const otherTopicNames = (themeId, topicId) => (NAMED_THEMES.has(themeId) ? (TOPICS[themeId] || []) : [])
  .filter((t) => t.id !== topicId).map((t) => t.name.replace(/\s+(Day|Night|Ball|Party|Shower)$/i, '').replace(/^St\. /, 'St. '));

export function verifyPuzzle(p, { page, key, expect } = {}) {
  const problems = [];
  const warnings = [];
  let checks = 0;
  const bad = (msg) => problems.push(msg);
  const look = (msg) => warnings.push(msg);
  const done = () => ({ ok: problems.length === 0, problems, warnings, checks });
  if (!p || !Array.isArray(p.categories) || !Array.isArray(p.clues) || !Array.isArray(p.solution)) { bad('The puzzle is missing its grid, clues or solution.'); return done(); }

  // 1. The grid.
  const cats = p.categories;
  const K = cats.length, N = cats[0]?.items?.length || 0;
  checks++;
  if (K < 2 || N < 2) { bad('The grid is too small to be a puzzle.'); return done(); }
  const catIndex = new Map(cats.map((c, i) => [c.id, i]));
  const label = new Map();
  for (const [ci, c] of cats.entries()) {
    if ((c.items || []).length !== N) bad(`The ${c.name} category has ${c.items?.length || 0} items, not ${N}.`);
    const seen = new Set();
    for (const [i, it] of (c.items || []).entries()) {
      if (it.id !== `${c.id}:${i}`) bad(`Item ${it.label} in ${c.name} has the wrong id.`);
      if (!norm(it.label)) bad(`An item in ${c.name} has no name.`);
      if (seen.has(low(it.label))) bad(`${c.name} lists ${it.label} twice.`);
      seen.add(low(it.label));
      label.set(it.id, it.label);
    }
    if (ci === 0 && c.ordinal) bad('The first category (the cast) must not be a numbered one.');
  }
  if (problems.length) return done();
  // sol[c][e]: the item index person e has in category c.
  checks++;
  if (p.solution.length !== N) { bad(`The solution has ${p.solution.length} rows for ${N} people.`); return done(); }
  const sol = cats.map(() => []);
  for (const [e, row] of p.solution.entries()) {
    for (const [ci, c] of cats.entries()) {
      const id = row?.[c.id];
      const m = typeof id === 'string' ? id.match(/^(.+):(\d+)$/) : null;
      if (!m || m[1] !== c.id || Number(m[2]) >= N) { bad(`The solution has no proper ${c.name.toLowerCase()} for row ${e + 1}.`); return done(); }
      sol[ci][e] = Number(m[2]);
    }
  }
  for (const [ci, c] of cats.entries()) if (new Set(sol[ci]).size !== N) bad(`In the solution, two people share the same ${c.noun || c.name.toLowerCase()}.`);
  if (sol[0].some((v, e) => v !== e)) bad('The solution rows are not in cast order.');
  if (problems.length) return done();

  // 2. The clues.
  const num = (id) => {
    const m = typeof id === 'string' ? id.match(/^(.+):(\d+)$/) : null;
    if (!m || !catIndex.has(m[1]) || Number(m[2]) >= N) return null;
    return catIndex.get(m[1]) * N + Number(m[2]);
  };
  const clues = [];
  for (const c of p.clues) {
    checks++;
    const lg = c.logic;
    const where = `Clue ${c.number}`;
    if (!lg || !lg.type) { bad(`${where} has no logic to check.`); continue; }
    const out = { type: lg.type };
    const named = [];
    let broken = false;
    for (const [k, v] of Object.entries(lg)) {
      if (k === 'type') continue;
      if (k === 'o' || k === 'd') { out[k] = v; continue; }
      const conv = (x) => { const n = num(x); if (n == null) broken = true; else named.push(x); return n; };
      out[k] = Array.isArray(v) ? v.map(conv) : conv(v);
    }
    if (broken) { bad(`${where} points at an item that is not in the grid.`); continue; }
    if (typeof out.o === 'number' && !(out.o >= 0 && out.o < K && cats[out.o].ordinal)) { bad(`${where} orders by a category that has no order.`); continue; }
    clues.push(out);
    if (!clueHolds({ N, sol }, out)) bad(`${where} is not true for the answer: "${norm(c.text)}"`);
    const text = norm(c.text);
    if (!text) { bad(`${where} has no words.`); continue; }
    if (/[{}]|undefined|NaN|\[object/.test(text)) bad(`${where} has an unfilled blank: "${text}"`);
    // The words must name what the logic is about (an item of the numbered
    // category in a "between" clue may be said as its value).
    for (const id of named) {
      const lb = label.get(id);
      if (!low(text).includes(low(lb))) bad(`${where} should mention ${lb} but says: "${text}"`);
    }
  }
  if (new Set(p.clues.map((c) => low(c.text))).size !== p.clues.length) look('Two clues read the same.');

  // 3. A unique answer, found by deduction alone.
  checks++;
  if (clues.length === p.clues.length) {
    const tier = TIERS[p.difficulty?.id] || TIERS.theorist || Object.values(TIERS).at(-1);
    const S = createState(K, N, clues, null, Math.max(tier?.whatIfDepth || 4, 4));
    let contradiction = false;
    try { propagate(S, 3); } catch (e) { if (e instanceof Contradiction) contradiction = true; else throw e; }
    if (contradiction) bad('The clues contradict each other: there is no answer.');
    else if (unknownCount(S) > 0) bad('The clues do not lead to one answer: the grid cannot be finished by logic alone.');
    else {
      // The grid the clues give must be the solution printed in the key.
      for (let e = 0; e < N && !problems.length; e++) for (let ci = 1; ci < K; ci++) {
        const m = S.yes[e * K + ci];
        const got = m ? 31 - Math.clz32(m & -m) : -1;
        if (got !== sol[ci][e]) { bad(`The clues lead to a different answer than the key for ${label.get(`${cats[0].id}:${e}`)}.`); break; }
      }
    }
  }

  // 4. The answer key and the questions.
  checks++;
  const rowLabels = sol[0].map((_, e) => cats.map((c, ci) => c.items[sol[ci][e]].label));
  const ak = p.answerKey;
  if (!ak || !Array.isArray(ak.rows)) bad('The puzzle has no answer key.');
  else {
    if (ak.rows.length !== N) bad(`The answer key has ${ak.rows.length} rows for ${N} people.`);
    ak.rows.forEach((r, e) => { if (!rowLabels[e] || r.length !== K || r.some((v, ci) => low(v) !== low(rowLabels[e][ci]))) bad(`Answer key row ${e + 1} (${r.join(', ')}) does not match the solution.`); });
    if (Array.isArray(ak.columns) && ak.columns.some((c, ci) => low(c) !== low(cats[ci]?.name))) bad('The answer key columns are not the grid categories.');
  }
  const person = (id) => { const n = num(id); if (n == null) return -1; const c = Math.floor(n / N); return sol[c].indexOf(n % N); };
  for (const [qi, q] of (p.questions || []).entries()) {
    checks++;
    const ans = num(q.answer);
    if (ans == null) { bad(`Question ${qi + 1} has no proper answer.`); continue; }
    // The item the question is about: the grid label it names, outside the answer's own category.
    const askCat = Math.floor(ans / N);
    const about = [];
    for (const [ci, c] of cats.entries()) if (ci !== askCat) for (const it of c.items) if (hasWord(norm(q.text), norm(it.label), 'i')) about.push(it.id);
    const people = new Set(about.map(person));
    if (about.length && people.size === 1 && !people.has(person(q.answer))) bad(`Question ${qi + 1} ("${norm(q.text)}") has the wrong answer, ${label.get(q.answer)}.`);
    const printed = ak?.questions?.[qi]?.answer;
    if (printed != null && low(printed) !== low(label.get(q.answer))) bad(`The key answers question ${qi + 1} with ${printed}, not ${label.get(q.answer)}.`);
  }

  // 5. The story.
  const st = p.story || {};
  const story = norm(st.text || (st.paragraphs || []).join(' '));
  checks++;
  if (!norm(p.title) || !norm(st.title)) bad('The puzzle has no title.');
  if (!story) bad('The puzzle has no story.');
  else {
    if (/[{}]|undefined|NaN|\[object/.test(`${story} ${p.title}`)) bad('The story has an unfilled blank.');
    const cast = cats[0].items.map((it) => norm(it.label));
    const missing = cast.filter((n) => !hasWord(story, n));
    if (missing.length) bad(`The story does not introduce ${missing.join(', ')} from the grid.`);
    // "four partygoers": the count must be the grid's.
    const many = norm(p.cast?.many || cats[0].noun || '');
    if (many) {
      const re = new RegExp(`\\b(${NUMBER_WORDS.join('|')}|\\d+)\\s+(?:[\\p{L}-]+\\s+){0,2}${reEsc(many)}\\b`, 'giu');
      for (const m of story.matchAll(re)) {
        const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS.indexOf(m[1].toLowerCase());
        if (n !== N) bad(`The story says "${m[0]}" but the grid has ${N} ${many}.`);
      }
    }
    // The big question must ask about something in the grid.
    const goal = norm(st.goal);
    if (goal) {
      const inGrid = cats.some((c) => c.items.some((it) => hasWord(goal, norm(it.label), 'i')));
      if (!inGrid) bad(`The story's question ("${goal}") is not about anything in the grid.`);
    }
    // "match each partygoer with their snack and arrival": those must be the grid's categories.
    const mm = story.match(/match each [^.]*? with (?:their|his or her|her|his|its) ([^.:]+?)(?:[.:]|\. Then)/i);
    if (mm) {
      const said = low(mm[1]);
      const missingCats = cats.slice(1).filter((c) => !said.includes(low(c.noun || c.name)) && !said.includes(low(c.name)));
      if (missingCats.length) bad(`The story asks to match ${mm[1]}, but the grid's ${missingCats.map((c) => c.name).join(', ')} ${missingCats.length === 1 ? 'is' : 'are'} not named.`);
    }
    // Keep to its own topic.
    const themeId = p.theme?.id, topicId = p.topic?.id;
    for (const name of otherTopicNames(themeId, topicId)) {
      if (low(p.topic?.name || '').includes(low(name))) continue;
      if (hasWord(story, name) || hasWord(norm(p.title), name)) bad(`This ${p.topic?.name || ''} story mentions ${name}.`);
    }
    const inGrid = new Set(cats.flatMap((c) => c.items.map((it) => low(it.label))));
    // (Grid labels are taken out first: "Blue Heron" is in the grid, so "Blue" there is fine.)
    let rest = story;
    for (const c of cats) for (const it of c.items) rest = rest.split(norm(it.label)).join(' · ');
    for (const lb of topicPool(themeId, topicId)) {
      const l = norm(lb);
      if (l.length < 4 || inGrid.has(low(l))) continue;
      if (hasWord(rest, l)) bad(`The story names ${l}, which is not in this puzzle's grid.`);
    }
    // Words in the grid the story uses, other than the cast and the question's item, read like clues.
    const goalItems = new Set(cats.flatMap((c) => c.items.filter((it) => goal && hasWord(goal, norm(it.label), 'i')).map((it) => low(it.label))));
    for (const c of cats.slice(1)) for (const it of c.items) {
      const l = norm(it.label);
      if (l.length < 4 || goalItems.has(low(l))) continue;
      if (hasWord(story, l)) look(`The story mentions ${l}, which is also in the grid.`);
    }
  }

  // 6. What is printed.
  if (page != null) {
    checks++;
    const t = low(htmlText(page));
    const has = (s) => t.includes(low(s));
    if (!has(p.title)) bad('The printed page does not show the title.');
    for (const para of st.paragraphs || []) if (!has(para)) { bad(`The printed page is missing part of the story: "${norm(para).slice(0, 80)}…"`); break; }
    for (const c of p.clues) if (!has(c.text)) bad(`The printed page is missing clue ${c.number}.`);
    for (const c of cats) for (const it of c.items) if (!has(it.label)) { bad(`The printed grid is missing ${it.label}.`); break; }
    if (st.ending && has(st.ending)) bad('The printed page shows the story ending (books leave it out).');
  }
  if (key != null) {
    checks++;
    const rows = String(key).split(/<tr[\s>]/i).slice(1).map((r) => low(htmlText(`<tr ${r}`)));
    for (const [e, r] of rowLabels.entries()) {
      const hit = rows.some((row) => r.every((v) => hasWord(row, low(v))));
      if (!hit) bad(`The printed answer key has no row for ${r.join(', ')}.`);
    }
  }

  // 7. What the book asked for.
  if (expect) {
    checks++;
    if (expect.theme && p.theme?.id !== expect.theme) bad(`This puzzle is from ${p.theme?.name || p.theme?.id}, not the book's theme.`);
    if (expect.topic && p.topic?.id !== expect.topic) bad(`This puzzle's story is ${p.topic?.name || p.topic?.id}, not the book's ${expect.topicName || expect.topic}.`);
    if (expect.difficulty && p.difficulty?.id !== expect.difficulty) bad(`This puzzle is ${p.difficulty?.name}, not the level asked for.`);
  }
  return done();
}

// The parts of a puzzle the check needs, small enough to keep with a saved
// book (no solve path, art or notes), so a book can be checked again before
// every print file is made.
export function verifyData(p) {
  return {
    title: p.title, theme: p.theme, topic: { id: p.topic?.id, name: p.topic?.name }, difficulty: { id: p.difficulty?.id, name: p.difficulty?.name },
    cast: p.cast ? { one: p.cast.one, many: p.cast.many } : undefined,
    categories: p.categories.map((c) => ({ id: c.id, name: c.name, noun: c.noun, ordinal: c.ordinal, items: c.items.map((it) => ({ id: it.id, label: it.label })) })),
    story: { title: p.story?.title, paragraphs: p.story?.paragraphs, text: p.story?.text, goal: p.story?.goal, ending: p.story?.ending },
    clues: p.clues.map((c) => ({ number: c.number, text: c.text, logic: c.logic })),
    questions: (p.questions || []).map((q) => ({ text: q.text, answer: q.answer })),
    solution: p.solution, answerKey: p.answerKey,
  };
}
