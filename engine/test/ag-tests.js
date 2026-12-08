// Anagrams tests: node engine/test/ag-tests.js [--quick]
// Every puzzle is checked again here, apart from the engine's own check: each
// row's scramble uses exactly its answer's letters, the answer is the only
// dictionary answer with those letters (counted by the guard's independent
// counter), each clue is one of the answer's own dictionary clues, and the
// circled letters spell the mystery word. Then hints solve every puzzle, the
// same seed gives the same puzzle, a saved puzzle survives the game's own
// cleanPuzzle, it prints, and the guard catches planted faults.
import { generateAnagrams, getAnagramHint, checkAnagramEntries, checkAnagrams, solveAnagrams, anagramsOf, AG_TIERS } from '../src/anagrams.js';
import { cluesFor, isAnswer } from '../src/crossword.js';
import { THEME_SETS } from '../src/crossword-themes.js';
import { OPS, SPEC, countAnagrams } from '../src/ag-ops.js';
import { verifyWith } from '../src/guard.js';
import { def } from '../../modules/anagrams/game.js';

const quick = process.argv.includes('--quick');
let passed = 0, failed = 0;
function check(name, cond, detail = '') {
  if (cond) passed++;
  else { failed++; console.log(`FAIL ${name} ${detail}`); }
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const sig = (s) => [...s].sort().join('');
const spell = (p, cells, vals = p.solution) => cells.map((c) => String.fromCharCode(64 + vals[c])).join('');

function accurate(p) {
  const rows = p.words.filter((w) => !w.final), fin = p.words.find((w) => w.final);
  for (const w of p.words) {
    if (spell(p, w.cells) !== w.answer) return `row ${w.n}: grid spells ${spell(p, w.cells)}, answer ${w.answer}`;
    if (!isAnswer(w.answer)) return `${w.answer} is not in the dictionary`;
    if (!w.clue.trim()) return `${w.answer} has no clue`;
  }
  for (const w of rows) {
    if (sig(w.scramble) !== sig(w.answer)) return `${w.scramble} is not made of ${w.answer}'s letters`;
    if (w.scramble === w.answer) return `${w.answer} is not scrambled`;
    if (!cluesFor(w.answer).some((c) => c.text === w.clue)) return `clue "${w.clue}" is not one of ${w.answer}'s`;
    if (w.clue.toUpperCase().includes(w.answer)) return `clue for ${w.answer} gives it away`;
    if (!w.circles.every((c) => w.cells.includes(c))) return `row ${w.n} circles a square outside its word`;
  }
  if (new Set(p.words.map((w) => w.answer)).size !== p.words.length) return 'an answer twice';
  if (fin) {
    const circled = rows.flatMap((w) => w.circles).map((c) => String.fromCharCode(64 + p.solution[c])).join('');
    if (sig(circled) !== sig(fin.answer)) return `circled letters ${circled} do not spell ${fin.answer}`;
    if (p.final.set && !THEME_SETS.find((s) => s.id === p.final.set)?.words.map((x) => x.toUpperCase()).includes(fin.answer)) return `${fin.answer} is not one of its theme set`;
  } else if (p.circles.length) return 'circles with no mystery word';
  return '';
}

function playByHints(p) {
  const entries = Array(p.solution.length).fill(0);
  for (let guard = 0; guard < 200; guard++) {
    if (checkAnagramEntries(p, entries).solved) return true;
    const h = getAnagramHint(p, entries);
    if (h.kind !== 'step' || h.levels.length !== 3 || !h.levels.every(Boolean)) return false;
    entries[h.cell] = h.digit;
  }
  return false;
}

const seeds = quick ? ['t1', 't2'] : ['t1', 't2', 't3', 't4', 't5'];
for (const [d, tier] of Object.entries(AG_TIERS)) {
  for (const size of tier.sizes) {
    for (const seed of seeds) {
      const tag = `${d} ${size} words ${seed}`;
      const t = Date.now();
      let p;
      try { p = OPS.generate({ difficulty: d, size, seed, theme: 'surprise' }); } catch (e) { check(`${tag} builds`, false, e.message); continue; }
      const ms = Date.now() - t;
      check(`${tag} verified by the guard`, p.verified?.ok && ['count', 'steps', 'answer', 'text'].every((x) => p.verified.proofs.includes(x)), JSON.stringify(p.verified));
      check(`${tag} own check`, p.report.ok, p.report.failed.join('; '));
      check(`${tag} size and level`, p.size === size && p.difficulty.id === d && p.words.length === size && !!p.final === tier.final);
      const acc = accurate(p); check(`${tag} accuracy`, !acc, acc);
      const c = countAnagrams(p); check(`${tag} exactly one answer`, c.count === 1 && c.first.every((v, i) => v === p.solution[i]), `${c.count}`);
      check(`${tag} every row's letters spell one word`, p.words.filter((w) => !w.final).every((w) => anagramsOf(w.scramble).length === 1));
      check(`${tag} clues shown as the level says`, p.words.every((w) => w.final || w.showClue === tier.showClue));
      check(`${tag} step solver`, solveAnagrams(p).solved);
      check(`${tag} hints solve it`, playByHints(p));
      const again = OPS.generate({ difficulty: d, size, seed, theme: 'surprise' });
      check(`${tag} same seed, same puzzle`, again.fingerprint === p.fingerprint && JSON.stringify(again.words) === JSON.stringify(p.words));
      const clean = def.cleanPuzzle(clone(p));
      check(`${tag} survives cleanPuzzle`, !!clean && clean.words.length === p.words.length && clean.solution.join() === p.solution.join() && clean.circles.join() === p.circles.join());
      check(`${tag} prints`, def.printBoard(p, p.givens, { answers: false }).includes(p.words[0].scramble) && def.printBoard(p, p.solution, { answers: true }).includes('<table'));
      check(`${tag} has a story`, !!p.story?.title && !!p.story.intro);
      check(`${tag} solve path covers every word`, p.solvePath.length === p.words.length && (!p.final || p.solvePath.at(-1).technique === 'final'));
      if (seed === seeds[0]) console.log(`${tag}: ${ms} ms, ${p.words.map((w) => (w.final ? `[${w.answer}]` : `${w.scramble}>${w.answer}`)).join(' ')}`);
    }
  }
}

// No repeats: avoiding a puzzle's fingerprint gives a different puzzle.
{
  const a = OPS.generate({ difficulty: 'easy', seed: 'avoid' });
  const b = OPS.generate({ difficulty: 'easy', seed: 'avoid', avoid: [a.fingerprint] });
  check('avoid gives a new puzzle', a.fingerprint !== b.fingerprint);
}
// Toughness: the gentlest pick uses words at least as common as the toughest.
{
  let gentler = 0;
  for (const seed of ['k1', 'k2', 'k3']) {
    const lo = generateAnagrams({ difficulty: 'medium', seed, toughness: 0 });
    const hi = generateAnagrams({ difficulty: 'medium', seed, toughness: 1 });
    if (lo.toughness <= hi.toughness) gentler++;
  }
  check('toughness picks gentler words when asked', gentler === 3);
}
// A story theme picks its own mystery word list when one fits.
{
  const p = generateAnagrams({ difficulty: 'medium', seed: 'farm-theme', theme: 'farm' });
  const set = THEME_SETS.find((s) => s.id === p.final.set);
  check('a Farm Life puzzle takes its mystery word from a farm theme set', !!set && set.themes.includes('farm'), JSON.stringify(p.final));
}
// A mistake is found by the hint.
{
  const p = generateAnagrams({ difficulty: 'basic', seed: 'mistake' });
  const entries = p.solution.slice();
  const i = p.solution.findIndex((v) => v);
  entries[i] = entries[i] === 1 ? 2 : 1;
  const h = getAnagramHint(p, entries);
  check('a wrong letter is pointed out', h.kind === 'mistake' && h.cells.includes(i));
}
// The guard catches planted faults.
{
  const p = OPS.generate({ difficulty: 'hard', seed: 'faults' });
  check('faults: the clean puzzle passes', verifyWith(SPEC, p).ok, verifyWith(SPEC, p).problems.join('; '));
  // A row whose letters spell two dictionary words (STOP: POTS, SPOT, TOPS...), in a puzzle with no circles.
  const b = OPS.generate({ difficulty: 'basic', seed: 'faults' });
  const two = clone(b);
  const w = two.words[0];
  const word = { 4: 'STOP', 5: 'STEAL' }[w.answer.length];
  w.answer = word; w.scramble = [...word].reverse().join('');
  w.cells.forEach((x, k) => { two.solution[x] = word.charCodeAt(k) - 64; });
  const v = verifyWith(SPEC, two);
  check('faults: a scramble with two answers is caught', v.problems.includes('the clues allow more than one answer'), v.problems.join('; '));
  // A scramble that is not the answer's letters.
  const off = clone(p);
  off.words[1].scramble = `${off.words[1].scramble.slice(1)}Q`;
  check('faults: a scramble with a wrong letter is caught', !verifyWith(SPEC, off).ok);
  // A circled square that does not hold one of the mystery word's letters.
  const circ = clone(p);
  const row = circ.words.find((x) => !x.final && x.cells.some((c) => !x.circles.includes(c) && circ.solution[c] !== circ.solution[x.circles[0]]));
  const other = row.cells.find((c) => !row.circles.includes(c) && circ.solution[c] !== circ.solution[row.circles[0]]);
  row.circles[0] = other;
  check('faults: a wrong circle is caught', !verifyWith(SPEC, circ).ok);
  // A clue taken from another word.
  const clue = clone(p);
  clue.words[0].clue = clue.words[1].clue;
  check('faults: a clue for another word is caught', !checkAnagrams(clue).ok);
  // A wrong stored answer.
  const bad = clone(p);
  const x = bad.words[2].cells[0];
  bad.solution[x] = bad.solution[x] === 1 ? 2 : 1;
  check('faults: a wrong stored answer is caught', !verifyWith(SPEC, bad).ok);
}
// cleanPuzzle turns away a broken file.
{
  const p = generateAnagrams({ difficulty: 'easy', seed: 'clean' });
  const a = clone(p); a.words[0].scramble = 'ZZZZ';
  const b = clone(p); b.size = 99;
  const c = clone(p); c.words[0].cells[0] = 999;
  check('cleanPuzzle turns away a wrong scramble, size or square', !def.cleanPuzzle(a) && !def.cleanPuzzle(b) && !def.cleanPuzzle(c));
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
