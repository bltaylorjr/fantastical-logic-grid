// More or Less's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateMoreOrLess, getMoreOrLessHint, solveMoreOrLess, checkMoreOrLess, countMoreOrLess } from './more-or-less.js';
import { guarded, kitSpec } from './guard.js';

// Every puzzle passes the guard (guard.js): countMoreOrLess finds exactly one answer
// (sizes up to 7; bigger ones rest on the step solver), the step solver
// reaches the stored answer from a blank board, and the story is filled in.
// A puzzle that fails is rebuilt from a derived seed.
export const SPEC = kitSpec({
  game: 'ml', generate: generateMoreOrLess, solve: solveMoreOrLess, check: checkMoreOrLess,
  count: (p) => countMoreOrLess(p, 2), countMax: 7,
});

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getMoreOrLessHint(a.puzzle, a.entries),
};
