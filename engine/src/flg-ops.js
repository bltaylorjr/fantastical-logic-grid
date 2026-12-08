// The Fantastical Logic Grid's engine operations (engine/src/games.js), in one
// table shared by every place the engine runs: the page's background worker (web/engine-worker.js), the
// on-page fallback for browsers without module workers (engine-link.js), and
// the private puzzle server (puzzle-server/, docs/PUZZLE-SERVER.md). One table
// means each place offers exactly the same abilities.
import { generatePuzzle, getHint } from './index.js';
import { verifyPuzzle } from './verify.js';

export const OPS = {
  generate: (args) => generatePuzzle(args),
  hint: (a) => getHint(a.puzzle, a.marks),
  // The deep check before a puzzle goes in a book (verify.js): a few puzzles at a
  // time, each { puzzle, page, key, expect } -> { results: [{ ok, problems, warnings, checks }] }.
  verify: (a) => ({ results: (Array.isArray(a.items) ? a.items : []).slice(0, 40).map((it) => verifyPuzzle(it.puzzle, { page: it.page, key: it.key, expect: it.expect })) }),
};
