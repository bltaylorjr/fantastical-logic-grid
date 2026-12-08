// Skyline's engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateSkyline, getSkylineHint, solveSkyline, checkSkyline, countSkyline } from './skyline.js';
import { guarded, kitSpec } from './guard.js';

// Every puzzle passes the guard (guard.js): countSkyline finds exactly one answer
// (sizes up to 6; bigger ones rest on the step solver), the step solver
// reaches the stored answer from a blank board, and the story is filled in.
// A puzzle that fails is rebuilt from a derived seed.
export const SPEC = kitSpec({
  game: 'sk', generate: generateSkyline, solve: solveSkyline, check: checkSkyline,
  count: (p) => countSkyline(p, 2), countMax: 6,
});

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getSkylineHint(a.puzzle, a.entries),
};
