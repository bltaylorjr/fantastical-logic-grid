// Runs the NINETIMESNINE engine off the page so building a Master puzzle never freezes it.
// The request handling is the shared engine host (engine/src/engine-host.js).
import { serveEngine } from '../../engine/src/engine-host.js';
import { getNumberPlaceHint } from '../../engine/src/number-place.js';
import { OPS as NP_OPS } from '../../engine/src/np-ops.js';
import { nextPlacement, planTide, ebbTide } from '../../engine/src/number-place-styles.js';

serveEngine({
  generate: NP_OPS.generate, // checked and self-repaired by the guard (engine/src/guard.js)
  hint: (a) => getNumberPlaceHint(a.puzzle, a.entries),
  // Game styles: the rival's next move, and the Tidewater pools and ebb.
  move: (a) => nextPlacement(a.puzzle, a.grid, a.options),
  tide: (a) => planTide(a.puzzle, a.options),
  ebb: (a) => ebbTide(a.puzzle, a.grid, a.water),
});
