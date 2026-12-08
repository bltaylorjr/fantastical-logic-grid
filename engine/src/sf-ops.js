// Star Field's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateStarField, getStarFieldHint, solveStarField, checkStarField, countStarField } from './star-field.js';
import { guarded, kitSpec } from './guard.js';

// Every puzzle passes the guard (guard.js): countStarField finds exactly one answer
// (sizes up to 8; bigger ones rest on the step solver), the step solver
// reaches the stored answer from a blank board, and the story is filled in.
// A puzzle that fails is rebuilt from a derived seed.
export const SPEC = kitSpec({
  game: 'sf', generate: generateStarField, solve: solveStarField, check: checkStarField,
  count: (p) => countStarField(p, 2), countMax: 8,
});

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getStarFieldHint(a.puzzle, a.entries),
};
