// The Fantastical Logic Grid's engine operations (engine/src/games.js), in one
// table shared by every place the engine runs: the page's background worker (web/engine-worker.js), the
// on-page fallback for browsers without module workers (engine-link.js), and
// the private puzzle server (puzzle-server/, docs/PUZZLE-SERVER.md). One table
// means each place offers exactly the same abilities.
import { generatePuzzle } from './generator.js';
import { isSolved } from './play.js';
import { getHint } from './hints.js';
import { countLogicGrid, logicGridAnswer } from './independent.js';
import { guarded, storyProblems } from './guard.js';
import { verifyPuzzle } from './verify.js';

// Every puzzle passes the guard (guard.js) before it leaves the engine:
//   count   an exhaustive search that shares no code with the engine's solver
//           (independent.js) finds exactly one answer, and it is the stored one
//   steps   the build's human-style solver filled every cell by deduction
//   answer  the game's own checker accepts the stored answer
//   text    clues name real grid items in their own words, the story names the
//           whole cast, fills every blank and ends on its goal question, and the
//           questions' answers are among their options
// A puzzle that fails is rebuilt from a derived seed.
const J = JSON.stringify;
const marksOf = (p) => p.solution.flatMap((row) => {
  const v = Object.values(row), out = [];
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) out.push({ a: v[i], b: v[j], mark: 'O' });
  return out;
});
const mentions = (text, word) => new RegExp(`(^|[^A-Za-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`, 'i').test(text);

export function flgTextProblems(p) {
  const out = [];
  const labelOf = Object.fromEntries(p.categories.flatMap((c) => c.items.map((i) => [i.id, i.label])));
  for (const c of p.clues) {
    const ids = Object.entries(c.logic).filter(([k]) => !['type', 'o', 'd'].includes(k)).flatMap(([, v]) => (Array.isArray(v) ? v : [v]));
    const miss = ids.filter((id) => !(id in labelOf) || !c.text.includes(labelOf[id]));
    if (miss.length) out.push(`clue ${c.number} does not name ${miss.map((id) => labelOf[id] || id).join(', ')} the way the grid does`);
    if (!c.text || /\{|\}|undefined|NaN/.test(c.text)) out.push(`clue ${c.number} has an unfilled blank`);
  }
  const st = p.story || {};
  out.push(...storyProblems(st));
  const text = st.text || (st.paragraphs || []).join(' ');
  if (p.options && !p.options.mode) {
    for (const it of p.categories[0].items) if (!mentions(text, it.label)) out.push(`the story never introduces ${it.label}`);
    if (Array.isArray(st.paragraphs) && st.paragraphs.length && !st.paragraphs.at(-1).trim().endsWith('?')) out.push('the story does not end on its goal question');
  }
  // The story names no grid item except the one its question asks about (a
  // reader would take any other for a clue), and its fact line is sourced.
  if (p.options && !p.options.mode && !p.options.custom && text) {
    const goal = st.goal || '';
    for (const c of p.categories.slice(1)) {
      if (c.ordinal) continue;
      for (const it of c.items) if (it.label.length > 2 && !mentions(goal, it.label) && mentions(text, it.label)) out.push(`the story names the ${c.name} item "${it.label}", which could be read as a clue`);
    }
  }
  if (st.fact && (!text.includes(st.fact.text) || !/^https:\/\//.test(st.fact.source || ''))) out.push('the story\'s fact line is missing or has no source');
  for (const q of p.questions || []) if (!q.options.includes(q.answer)) out.push(`question ${q.number}'s answer is not one of its choices`);
  // The book check (verify.js): clue logic against the solution, story names,
  // other topics, print-ready text. Its warnings stay notes, not failures.
  if (!p.options?.custom) for (const msg of verifyPuzzle(p).problems) if (!out.includes(msg)) out.push(msg);
  return out;
}

export const SPEC = {
  game: 'flg',
  generate: generatePuzzle,
  count: (p, { budget = 800_000 } = {}) => { // about 2 s at most; bigger grids that run out rest on the step proof
    const r = countLogicGrid(p, { limit: 2, budget });
    return { ...r, ...(r.first ? { same: J(r.first) === J(logicGridAnswer(p)) } : {}) };
  },
  // The build only returns a puzzle its human-style solver filled by deduction
  // (generator.js finalize throws otherwise); the solve path is that proof.
  steps: (p) => Array.isArray(p.solvePath) && p.solvePath.length > 0 && p.stats && p.stats.steps === p.solvePath.length,
  answer: (p) => isSolved(p, marksOf(p)),
  text: flgTextProblems,
};

// For scripts that build puzzles in Node (books, packs, worksheets): the same
// guarded build the game uses. Also exported from index.js.
export const generateVerifiedPuzzle = guarded(SPEC);

export const OPS = {
  generate: generateVerifiedPuzzle,
  hint: (a) => getHint(a.puzzle, a.marks),
  // The deep check before a puzzle goes in a book (verify.js): a few puzzles at a
  // time, each { puzzle, page, key, expect } -> { results: [{ ok, problems, warnings, checks }] }.
  verify: (a) => ({ results: (Array.isArray(a.items) ? a.items : []).slice(0, 40).map((it) => verifyPuzzle(it.puzzle, { page: it.page, key: it.key, expect: it.expect })) }),
};
