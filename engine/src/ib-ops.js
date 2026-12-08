// Island Bridges' engine operations (engine/src/games.js), shared by every place the
// engine runs: the page's background worker, the on-page fallback and the private puzzle server.
import { generateIslandBridges, getIslandBridgesHint, solveIslandBridges, checkIslandBridges, countIslandBridges } from './island-bridges.js';
import { guarded, kitSpec } from './guard.js';

// Every puzzle passes the guard (guard.js): countIslandBridges finds exactly one answer
// (sizes up to 10; bigger ones rest on the step solver), the step solver
// reaches the stored answer from a blank board, and the story is filled in.
// A puzzle that fails is rebuilt from a derived seed.
export const SPEC = kitSpec({
  game: 'ib', generate: generateIslandBridges, solve: solveIslandBridges, check: checkIslandBridges,
  count: (p) => countIslandBridges(p, 2), countMax: 10,
});

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getIslandBridgesHint(a.puzzle, a.entries),
};
