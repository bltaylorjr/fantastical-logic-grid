// Puzzle guard: one verify-and-repair gate in front of every game's generator
// (Dec 2026, "Upgrade all puzzle generators").
//
// Every game already builds its puzzles with a solver that works the way a
// person does, keeps only the clues or givens that solver needs, and grades the
// puzzle by the hardest step it takes. The guard checks the finished puzzle a
// second time, with tools that share no code with the build, before it leaves
// the engine:
//
//   count   an independent exhaustive search (engine/src/independent.js, or the
//           game's own brute-force counter) finds exactly one answer, and it is
//           the stored answer
//   steps   the game's step-by-step solver, run again from a blank board,
//           reaches that same answer (so it needs no guessing)
//   answer  the game's own checker accepts the stored answer
//   text    the story and clues are filled in, match the grid's categories and
//           items, and name nothing outside the puzzle
//
// If any check fails, the guard repairs the puzzle by building it again from a
// seed derived from the first ("<seed>~fix1", "~fix2", ...), so a repair is the
// same on every device, and checks again. After `maxRepairs` failures it throws
// rather than hand out a puzzle that is wrong.
//
// Each game's ops file (engine/src/*-ops.js) wires its generator through
// `guarded(spec)`, so the game, the puzzle server, Grid books and Book Studio all
// get the same checks. Every puzzle carries the result:
//
//   puzzle.verified = { ok: true, guard: 1, proofs: ['count', 'steps', 'answer', 'text'],
//                       solutions: 1, repairs: 0, notes: [] }
//
// A spec (one per game):
//   game       engine id ('flg', 'np', ...)
//   generate   (args) => puzzle
//   count      (puzzle, { budget }) => { count, complete, first?, same? } | null (size too big)
//   steps      (puzzle) => true | false | null (not run)   solver from blank reaches the answer
//   answer     (puzzle) => true | false                     game's checker accepts the answer
//   text       (puzzle) => [problems]                       story and clue checks
export const GUARD_VERSION = 1;

const noBlank = /\{[A-Za-z]+\}|\bundefined\b|\bNaN\b|\[object /;

// Story checks every game shares: a title and opening, filled in, sensible length.
export function storyProblems(story, { needEnding = false } = {}) {
  const out = [];
  if (!story || typeof story !== 'object') return ['the puzzle has no story'];
  const parts = [story.title, story.intro, story.text, ...(story.paragraphs || []), story.ending].filter((x) => typeof x === 'string');
  if (!story.title || !String(story.title).trim()) out.push('the story has no title');
  if (!parts.some((x) => x !== story.title && x.trim().length >= 20)) out.push('the story has no opening');
  if (needEnding && !story.ending) out.push('the story has no ending');
  for (const x of parts) if (noBlank.test(x)) { out.push(`a story blank was left unfilled: "${x.slice(0, 60)}"`); break; }
  return out;
}

// Check one finished puzzle against a spec. Never throws.
export function verifyWith(spec, p, { budget } = {}) {
  const problems = [], proofs = [], notes = [];
  let solutions = null;
  const run = (name, fn) => { try { return fn(); } catch (e) { problems.push(`${name} check failed to run: ${String(e && e.message || e).slice(0, 160)}`); return undefined; } };
  if (!p || typeof p !== 'object') return { ok: false, problems: ['the generator returned nothing'], proofs, solutions, notes };
  if (spec.count) {
    const r = run('count', () => spec.count(p, { budget }));
    if (r === null) notes.push('too big for the exhaustive count; proven by the step solver');
    else if (r) {
      if (r.unsupported) notes.push(`${r.unsupported}; proven by the step solver`); // e.g. timeline and seating clues
      else if (r.error) problems.push(r.error);
      else if (!r.complete && r.count < 2) notes.push(r.count ? 'exhaustive count ran out of time after finding the stored answer; proven by the step solver' : 'exhaustive count ran out of time; proven by the step solver');
      else if (r.count !== 1) problems.push(r.count === 0 ? 'the clues allow no answer at all' : 'the clues allow more than one answer');
      else if (r.same === false) problems.push('the one answer the clues allow is not the stored answer');
      else { proofs.push('count'); solutions = 1; }
    }
  }
  if (spec.steps) {
    const r = run('steps', () => spec.steps(p));
    if (r === false) problems.push('the step-by-step solver does not reach the stored answer from a blank board');
    else if (r === true) proofs.push('steps');
  }
  if (spec.answer) {
    const r = run('answer', () => spec.answer(p));
    if (r === false) problems.push('the game\'s checker rejects the stored answer');
    else if (r === true) proofs.push('answer');
  }
  if (spec.text) {
    const r = run('text', () => spec.text(p)) || [];
    if (r.length) problems.push(...r); else proofs.push('text');
  }
  if (spec.unique !== false && !proofs.includes('count') && !proofs.includes('steps')) problems.push('nothing proved the puzzle has exactly one answer');
  return { ok: problems.length === 0, problems, proofs, solutions, notes };
}

// Build, check, and repair until it passes.
export function buildVerified(spec, args = {}, { maxRepairs = 6, budget } = {}) {
  let base = args.seed != null ? String(args.seed) : null;
  const failures = [];
  for (let repair = 0; repair <= maxRepairs; repair++) {
    const a = repair === 0 ? args : { ...args, seed: `${base}~fix${repair}` };
    let p;
    try {
      p = spec.generate(a);
      if (base == null) base = p && p.seed != null ? String(p.seed) : Math.random().toString(36).slice(2);
    } catch (e) {
      // A build error with the player's own options is theirs to see, not something to repair.
      if (repair === 0) throw e;
      failures.push(`build error: ${String(e && e.message || e).slice(0, 120)}`);
      continue;
    }
    const v = verifyWith(spec, p, { budget });
    if (v.ok) {
      p.verified = { ok: true, guard: GUARD_VERSION, proofs: v.proofs, solutions: v.solutions, repairs: repair, notes: v.notes, ...(repair ? { repairedFrom: base, fixed: failures.slice() } : {}) };
      return p;
    }
    failures.push(v.problems.join('; '));
  }
  throw new Error(`${spec.game}: no puzzle passed the checks after ${maxRepairs} repairs (${failures.at(-1)})`);
}

// Wrap a spec as an engine op: (args) => verified puzzle. `args.verify` may set
// { budget } (bigger for books and print, smaller for quick play) or false to
// skip the gate (tests that study the raw generator only).
export const guarded = (spec) => (args = {}) => {
  const { verify, ...rest } = args || {};
  if (verify === false) return spec.generate(rest);
  return buildVerified(spec, rest, typeof verify === 'object' && verify ? verify : {});
};

// The spec for a number or picture game (Cage Math, Sum Cross, Picture Grid,
// More or Less, Skyline, Star Field, Loop Line, Island Bridges): the same
// checks engine/doctor.js runs nightly, now on every puzzle as it is made.
//   solve(p, [])    the game's step solver   -> { solved, values }
//   check(p, vals)  the game's checker       -> { solved, wrong? }
//   count(p, opts)  exhaustive counter       -> number or { count, complete, first }
//   countMax        largest size the counter is run on (bigger ones rest on the step solver)
//   same(p, first)  does the counter's answer equal the stored one
export function kitSpec({ game, generate, solve, check, count, countMax = Infinity, same }) {
  return {
    game,
    generate,
    count: count && ((p, { budget } = {}) => {
      if ((p.size || 0) > countMax) return null;
      const r = count(p, { budget });
      if (typeof r === 'number') return { count: r, complete: r >= 0 };
      return { ...r, ...(r.first && same ? { same: same(p, r.first) } : {}) };
    }),
    steps: solve && ((p) => {
      const r = solve(p, []);
      if (!r || !r.solved) return false;
      const c = check(p, r.values);
      return !!c.solved && !(c.wrong && c.wrong.length);
    }),
    answer: (p) => {
      if (!Array.isArray(p.solution) || !p.solution.length) return false;
      const c = check(p, p.solution);
      return !!c.solved && !(c.wrong && c.wrong.length);
    },
    text: (p) => (p.story ? storyProblems(p.story) : []),
  };
}
