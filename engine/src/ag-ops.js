// The Anagrams game's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateAnagrams, getAnagramHint, checkAnagrams, checkAnagramEntries, solveAnagrams } from './anagrams.js';
import { guarded, storyProblems } from './guard.js';
import { WORDS } from './crossword-words.js';

// The guard's independent count (guard.js): it shares no code with the
// generator or the step solver. It reads the dictionary itself and, for each
// row, counts every answer of the row's length whose letter counts match the
// scramble's; the mystery row is counted from the letters in its circled
// squares. The puzzle's answers are the product of those counts, so it has
// exactly one answer only when every row has exactly one.
let BY_LEN = null;
function byLen() {
  if (BY_LEN) return BY_LEN;
  BY_LEN = new Map();
  for (const line of WORDS.split('\n')) {
    const t = line.indexOf('\t');
    const w = t > 0 ? line.slice(0, t) : '';
    if (!w) continue;
    if (!BY_LEN.has(w.length)) BY_LEN.set(w.length, []);
    BY_LEN.get(w.length).push(w);
  }
  return BY_LEN;
}
const counts = (s) => { const c = new Array(26).fill(0); for (const ch of s) c[ch.charCodeAt(0) - 65]++; return c.join(','); };
function rowMatches(letters) {
  const want = counts(letters);
  return (byLen().get(letters.length) || []).filter((w) => counts(w) === want);
}
export function countAnagrams(p) {
  let total = 1;
  const first = Array(p.solution.length).fill(0);
  const rows = p.words.filter((e) => !e.final), fin = p.words.find((e) => e.final);
  for (const e of rows) {
    const m = rowMatches(e.scramble);
    total *= m.length;
    if (m.length) e.cells.forEach((x, k) => { first[x] = m[0].charCodeAt(k) - 64; });
  }
  if (fin) {
    const letters = rows.flatMap((e) => e.circles).map((x) => String.fromCharCode(64 + first[x])).join('');
    const m = rowMatches(letters);
    total *= m.length;
    if (m.length) fin.cells.forEach((x, k) => { first[x] = m[0].charCodeAt(k) - 64; });
  }
  return { count: total, complete: true, first };
}

// Every puzzle passes the guard: the independent count (one answer, and it is
// the stored one), the step solver from a blank board, the full rules check
// (checkAnagrams: real words, true scrambles, true clues, circled letters
// spell the mystery word) and a filled-in story. A puzzle that fails is
// rebuilt from a derived seed.
export const SPEC = {
  game: 'ag',
  generate: generateAnagrams,
  count: (p) => { const r = countAnagrams(p); return { ...r, same: r.count === 1 && r.first.every((v, i) => v === p.solution[i]) }; },
  steps: (p) => { const r = solveAnagrams(p); return r.solved && checkAnagramEntries(p, r.values).solved; },
  answer: (p) => { const r = checkAnagrams(p); if (!r.ok) throw new Error(r.failed.join('; ')); return checkAnagramEntries(p, p.solution).solved; },
  text: (p) => (p.story ? storyProblems(p.story) : []),
};

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getAnagramHint(a.puzzle, a.entries),
};
