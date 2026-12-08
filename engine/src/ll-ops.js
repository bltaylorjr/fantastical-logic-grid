// Loop Line's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateLoopLine, getLoopLineHint, solveLoopLine, checkLoopLine, countLoopLine } from './loop-line.js';
import { guarded, kitSpec } from './guard.js';

// Every puzzle passes the guard (guard.js): countLoopLine finds exactly one answer
// (sizes up to 7; bigger ones rest on the step solver), the step solver
// reaches the stored answer from a blank board, and the story is filled in.
// A puzzle that fails is rebuilt from a derived seed.
export const SPEC = kitSpec({
  game: 'll', generate: generateLoopLine, solve: solveLoopLine, check: checkLoopLine,
  count: (p) => countLoopLine(p, 2), countMax: 7,
});

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getLoopLineHint(a.puzzle, a.entries),
};
