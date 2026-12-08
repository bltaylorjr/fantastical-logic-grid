// Tests for the print checker (check-np.mjs): it passes the engine's puzzles,
// agrees with the engine's grade, and catches planted faults.
//   node media/ninetimesnine-book/check-np-tests.mjs
import assert from 'node:assert/strict';
import { generateNumberPlace } from '../../engine/src/number-place.js';
import { checkPuzzle, gradeOf, countAnswers, extraGivens } from './check-np.mjs';

let n = 0;
for (const d of ['easy', 'medium', 'hard', 'expert', 'master']) {
  for (let i = 0; i < 3; i++) {
    const p = generateNumberPlace({ difficulty: d, size: 9, seed: `check-np-${d}-${i}`, story: false });
    assert.equal(gradeOf(p.givens), p.hardestTechnique, `${d} ${i}: grade`);
    if (d !== 'master') assert.deepEqual(checkPuzzle({ givens: p.givens, solution: p.solution, level: p.hardestTechnique, solvePath: p.solvePath }), [], `${d} ${i}`);
    n++;
  }
}
const p = generateNumberPlace({ difficulty: 'hard', size: 9, seed: 'check-np-faults', story: false });
const L = p.hardestTechnique;
const has = (list, re) => assert.ok(list.some((x) => re.test(x)), list.join('; '));
// A broken answer (two cells swapped).
const swapped = p.solution.slice(); [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
has(checkPuzzle({ givens: p.givens, solution: swapped, level: L }), /repeats a number/);
// A missing starting number: more than one answer.
const fewer = p.givens.slice(); fewer[fewer.findIndex(Boolean)] = 0;
has(checkPuzzle({ givens: fewer, solution: p.solution, level: L }), /more than one answer/);
// A wrong starting number.
const wrong = p.givens.slice(); const e = wrong.findIndex((x) => !x); wrong[e] = (p.solution[e] % 9) + 1;
has(checkPuzzle({ givens: wrong, solution: p.solution, level: L }), /is not the answer's/);
// The wrong level.
has(checkPuzzle({ givens: p.givens, solution: p.solution, level: 1 }), /needs level/);
// A starting number nobody needs.
const extra = p.givens.slice(); extra[e] = p.solution[e];
assert.ok(extraGivens(extra, L).includes(e), 'extra starting number found');
// A bad solve path step.
const path = p.solvePath.map((s) => ({ ...s }));
const k = path.findIndex((s) => s.place);
path[k] = { ...path[k], place: [path[k].place[0], (path[k].place[1] % 9) + 1] };
has(checkPuzzle({ givens: p.givens, solution: p.solution, level: L, solvePath: path }), /solve step/);
// A famous puzzle that has one answer but needs guessing with these techniques.
const hard = '800000000003600000070090200050007000000045700000100030001000068008500010090000400'.split('').map(Number);
const one = countAnswers(hard);
assert.equal(one.count, 1);
has(checkPuzzle({ givens: hard, solution: one.answer, level: 5 }), /without guessing/);
console.log(`check-np: ${n} engine puzzles agree, 7 planted faults caught.`);
