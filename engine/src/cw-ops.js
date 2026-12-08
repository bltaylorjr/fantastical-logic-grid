// The Crossword's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateCrossword, getCrosswordHint, checkCrossword } from './crossword.js';
import { guarded, storyProblems } from './guard.js';

// Every crossword passes the guard (guard.js): the full construction check
// (checkCrossword: symmetry, interlock, real dictionary answers, every clue one
// of its answer's own, no answer given away, theme answers exact) and a
// filled-in story. A crossword that fails is rebuilt from a derived seed.
export const SPEC = {
  game: 'cw',
  generate: generateCrossword,
  unique: false, // every square is checked by an Across and a Down answer instead
  answer: (p) => { const r = checkCrossword(p); return r.ok || (() => { throw new Error(r.failed.join('; ')); })(); },
  text: (p) => (p.story ? storyProblems(p.story) : []),
};

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getCrosswordHint(a.puzzle, a.entries),
};
