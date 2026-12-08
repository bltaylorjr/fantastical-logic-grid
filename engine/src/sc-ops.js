// Sum Cross's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateSumCross, getSumCrossHint, solveSumCross, checkSumCross } from './sum-cross.js';
import { countSumCrossBrute } from './independent.js';
import { guarded, kitSpec } from './guard.js';

// Every puzzle passes the guard (guard.js): an exhaustive search
// (independent.js) finds exactly one answer and it is the stored one, the
// step solver reaches it from a blank board, and the story is filled in.
export const SPEC = kitSpec({
  game: 'sc', generate: generateSumCross, solve: solveSumCross, check: checkSumCross,
  count: (p, { budget } = {}) => countSumCrossBrute(p, { limit: 2, ...(budget ? { budget } : {}) }),
  same: (p, first) => p.solution.every((d, c) => !(d > 0) || first[c] === d),
});

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getSumCrossHint(a.puzzle, a.entries),
};
