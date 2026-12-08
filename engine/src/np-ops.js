// NINETIMESNINE's engine operations (engine/src/games.js), in one table shared
// by every place the engine runs, the same way as the Logic Grid's (flg-ops.js): the page's
// background worker (web/engine-worker.js), the on-page fallback (engine-link.js)
// and the private puzzle server (puzzle-server/, docs/PUZZLE-SERVER.md).
import { generateNumberPlace, getNumberPlaceHint, countSolutions, solveLogically, makeShape, isNumberPlaceSolved } from './number-place.js';
import { guarded, storyProblems } from './guard.js';

// Every puzzle passes the guard (guard.js): a brute-force count finds exactly
// one answer and it is the stored one, the step solver reaches it from the
// givens, and the story is filled in. A puzzle that fails is rebuilt.
const evenMask = (p) => ((p.variants || []).includes('parity') ? [...Array(p.size ** 2)].map((_, i) => p.evenCells.includes(i)) : null);
export const SPEC = {
  game: 'np',
  generate: generateNumberPlace,
  count: (p) => {
    if (p.size > 9) return null;
    const { count, solution } = countSolutions(makeShape(p.size, p.variants), p.givens, 2, evenMask(p));
    return { count, complete: true, same: !solution || solution.every((d, c) => d === p.solution[c]) };
  },
  steps: (p) => {
    const r = solveLogically(makeShape(p.size, p.variants), p.givens, { maxLevel: 5, evenMask: evenMask(p) });
    return !!r.solved && isNumberPlaceSolved(p, r.values);
  },
  answer: (p) => Array.isArray(p.solution) && p.solution.length === p.size ** 2 && p.solution.every((d) => d >= 1 && d <= p.size) && isNumberPlaceSolved(p, p.solution),
  text: (p) => (p.story ? storyProblems(p.story) : []),
};
import { nextPlacement, planTide, ebbTide } from './number-place-styles.js';
import { analyzeGivens } from './number-place-wizard.js';

export const OPS = {
  generate: guarded(SPEC),
  hint: (a) => getNumberPlaceHint(a.puzzle, a.entries),
  // The game styles: the rival's next move, and the Tidewater pools and ebb.
  move: (a) => nextPlacement(a.puzzle, a.grid, a.options),
  tide: (a) => planTide(a.puzzle, a.options),
  ebb: (a) => ebbTide(a.puzzle, a.grid, a.water),
  // The Puzzle Wizard's one-answer check for an author's own numbers.
  check: (a) => analyzeGivens(a),
};
