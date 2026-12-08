// Picture Grid's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generatePictureGrid, getPictureGridHint, solvePictureGrid, checkPictureGrid } from './picture-grid.js';
import { countPictureLines } from './independent.js';
import { guarded, kitSpec } from './guard.js';

// Every puzzle passes the guard (guard.js): an exhaustive row-by-row search
// (independent.js, separate from the game's line solver) finds exactly one
// picture and it is the stored one, the step solver reaches it from a blank
// board, and the story is filled in.
export const SPEC = kitSpec({
  game: 'pg', generate: generatePictureGrid, solve: solvePictureGrid, check: checkPictureGrid,
  count: (p, { budget } = {}) => countPictureLines(p, { limit: 2, ...(budget ? { budget } : {}) }),
  same: (p, first) => first.every((v, i) => (v === 1) === (p.solution[i] === 1)),
});

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getPictureGridHint(a.puzzle, a.entries),
};
