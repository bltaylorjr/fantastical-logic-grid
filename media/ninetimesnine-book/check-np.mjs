// An independent checker for classic 9x9 NINETIMESNINE puzzles in print.
//
// It shares no code with the game engine (engine/src/number-place.js): its own
// rule check, its own answer counter and its own step-by-step solver, written
// a different way (true/false candidate tables instead of bit masks), so a
// mistake in one is not repeated in the other. The book maker runs every
// puzzle through both and prints a puzzle only when they agree.
//
//   checkPuzzle({ givens, solution, level, solvePath? }) -> list of problems ([] = passes)
//   gradeOf(givens)  -> the lowest technique level (1-5) that finishes the grid
//                       without guessing, or 0 if none does
//
// Technique levels (the same ladder the game uses, NP_TECHNIQUES):
//   1 only number left (naked single), only place left (hidden single)
//   2 line and box overlap (pointing / claiming)
//   3 matching pair, hidden pair
//   4 matching three, hidden three, rectangle (X-wing)
//   5 three-line pattern (swordfish), bent triple (XY-wing)

const R = (i) => Math.floor(i / 9);
const C = (i) => i % 9;
const B = (i) => Math.floor(R(i) / 3) * 3 + Math.floor(C(i) / 3);

const ROWS = [], COLS = [], BOXES = [];
for (let k = 0; k < 9; k++) { ROWS.push([]); COLS.push([]); BOXES.push([]); }
for (let i = 0; i < 81; i++) { ROWS[R(i)].push(i); COLS[C(i)].push(i); BOXES[B(i)].push(i); }
const HOUSES = [...ROWS, ...COLS, ...BOXES];
const sees = (a, b) => a !== b && (R(a) === R(b) || C(a) === C(b) || B(a) === B(b));

// ---------------------------------------------------------------- rules
export function ruleProblems(solution) {
  const out = [];
  if (!Array.isArray(solution) || solution.length !== 81) return ['the answer is not 81 cells'];
  if (solution.some((d) => !Number.isInteger(d) || d < 1 || d > 9)) return ['the answer has a cell that is not 1 to 9'];
  const names = ['row', 'column', 'box'];
  HOUSES.forEach((h, k) => {
    if (new Set(h.map((i) => solution[i])).size !== 9) out.push(`the answer repeats a number in ${names[Math.floor(k / 9)]} ${(k % 9) + 1}`);
  });
  return out;
}

// ---------------------------------------------------------------- counting
// Counts answers (up to limit) with plain row/column/box "used" tables and
// most-constrained-cell-first search.
export function countAnswers(givens, limit = 2) {
  const g = givens.slice();
  const mk = () => [...Array(9)].map(() => Array(10).fill(false));
  const ur = mk(), uc = mk(), ub = mk();
  for (let i = 0; i < 81; i++) {
    const d = g[i];
    if (!d) continue;
    if (ur[R(i)][d] || uc[C(i)][d] || ub[B(i)][d]) return { count: 0, answer: null };
    ur[R(i)][d] = uc[C(i)][d] = ub[B(i)][d] = true;
  }
  let count = 0, answer = null;
  const options = (i) => { const o = []; for (let d = 1; d <= 9; d++) if (!ur[R(i)][d] && !uc[C(i)][d] && !ub[B(i)][d]) o.push(d); return o; };
  const search = () => {
    let cell = -1, best = null;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const o = options(i);
      if (!o.length) return;
      if (!best || o.length < best.length) { cell = i; best = o; if (o.length === 1) break; }
    }
    if (cell < 0) { count++; if (!answer) answer = g.slice(); return; }
    for (const d of best) {
      g[cell] = d; ur[R(cell)][d] = uc[C(cell)][d] = ub[B(cell)][d] = true;
      search();
      g[cell] = 0; ur[R(cell)][d] = uc[C(cell)][d] = ub[B(cell)][d] = false;
      if (count >= limit) return;
    }
  };
  search();
  return { count, answer };
}

// ---------------------------------------------------------------- human solver
function setCell(s, i, d) {
  s.val[i] = d;
  for (let x = 1; x <= 9; x++) s.can[i][x] = x === d;
  for (let j = 0; j < 81; j++) if (sees(i, j)) s.can[j][d] = false;
}
function startState(givens) {
  const s = { val: Array(81).fill(0), can: [...Array(81)].map(() => [false, true, true, true, true, true, true, true, true, true]) };
  for (let i = 0; i < 81; i++) if (givens[i]) setCell(s, i, givens[i]);
  return s;
}
const opts = (s, i) => { const o = []; for (let d = 1; d <= 9; d++) if (s.can[i][d]) o.push(d); return o; };
function* choose(arr, k, from = 0, acc = []) {
  if (acc.length === k) { yield acc.slice(); return; }
  for (let x = from; x < arr.length; x++) { acc.push(arr[x]); yield* choose(arr, k, x + 1, acc); acc.pop(); }
}
function strike(s, cells, d) { let hit = false; for (const j of cells) if (!s.val[j] && s.can[j][d]) { s.can[j][d] = false; hit = true; } return hit; }

function nakedSingle(s) {
  for (let i = 0; i < 81; i++) if (!s.val[i]) { const o = opts(s, i); if (o.length === 1) { setCell(s, i, o[0]); return true; } }
  return false;
}
function hiddenSingle(s) {
  for (const h of HOUSES) for (let d = 1; d <= 9; d++) {
    if (h.some((i) => s.val[i] === d)) continue;
    const at = h.filter((i) => !s.val[i] && s.can[i][d]);
    if (at.length === 1) { setCell(s, at[0], d); return true; }
  }
  return false;
}
function lineBox(s) {
  for (let d = 1; d <= 9; d++) {
    for (const box of BOXES) {
      const at = box.filter((i) => !s.val[i] && s.can[i][d]);
      if (at.length < 2) continue;
      if (at.every((i) => R(i) === R(at[0])) && strike(s, ROWS[R(at[0])].filter((j) => B(j) !== B(at[0])), d)) return true;
      if (at.every((i) => C(i) === C(at[0])) && strike(s, COLS[C(at[0])].filter((j) => B(j) !== B(at[0])), d)) return true;
    }
    for (const line of [...ROWS, ...COLS]) {
      const at = line.filter((i) => !s.val[i] && s.can[i][d]);
      if (at.length < 2) continue;
      if (at.every((i) => B(i) === B(at[0])) && strike(s, BOXES[B(at[0])].filter((j) => !line.includes(j)), d)) return true;
    }
  }
  return false;
}
function naked(s, k) {
  for (const h of HOUSES) {
    const open = h.filter((i) => !s.val[i] && opts(s, i).length <= k);
    for (const set of choose(open, k)) {
      const ds = new Set(set.flatMap((i) => opts(s, i)));
      if (ds.size !== k) continue;
      let hit = false;
      for (const d of ds) hit = strike(s, h.filter((j) => !set.includes(j)), d) || hit;
      if (hit) return true;
    }
  }
  return false;
}
function hidden(s, k) {
  for (const h of HOUSES) {
    const missing = [];
    for (let d = 1; d <= 9; d++) if (!h.some((i) => s.val[i] === d)) missing.push(d);
    for (const ds of choose(missing, k)) {
      const cells = h.filter((i) => !s.val[i] && ds.some((d) => s.can[i][d]));
      if (cells.length !== k) continue;
      let hit = false;
      for (const i of cells) for (let d = 1; d <= 9; d++) if (!ds.includes(d) && s.can[i][d]) { s.can[i][d] = false; hit = true; }
      if (hit) return true;
    }
  }
  return false;
}
function fish(s, k) {
  for (const [lines, cross, along] of [[ROWS, COLS, C], [COLS, ROWS, R]]) {
    for (let d = 1; d <= 9; d++) {
      const spots = lines.map((l) => l.filter((i) => !s.val[i] && s.can[i][d]));
      const usable = [...Array(9).keys()].filter((x) => spots[x].length >= 2 && spots[x].length <= k);
      for (const pick of choose(usable, k)) {
        const xs = new Set(pick.flatMap((x) => spots[x].map(along)));
        if (xs.size !== k) continue;
        const keep = new Set(pick.flatMap((x) => spots[x]));
        let hit = false;
        for (const x of xs) hit = strike(s, cross[x].filter((j) => !keep.has(j)), d) || hit;
        if (hit) return true;
      }
    }
  }
  return false;
}
function xyWing(s) {
  const pairs = [];
  for (let i = 0; i < 81; i++) if (!s.val[i] && opts(s, i).length === 2) pairs.push(i);
  for (const p of pairs) {
    const [x, y] = opts(s, p);
    for (const a of pairs) {
      if (!sees(p, a)) continue;
      const oa = opts(s, a);
      if (!oa.includes(x) || oa.includes(y)) continue;
      const z = oa.find((d) => d !== x);
      for (const b of pairs) {
        if (b === a || !sees(p, b)) continue;
        const ob = opts(s, b);
        if (!ob.includes(y) || !ob.includes(z) || ob.includes(x)) continue;
        const targets = [];
        for (let j = 0; j < 81; j++) if (j !== p && j !== a && j !== b && sees(j, a) && sees(j, b)) targets.push(j);
        if (strike(s, targets, z)) return true;
      }
    }
  }
  return false;
}
const TECH = {
  1: [nakedSingle, hiddenSingle],
  2: [lineBox],
  3: [(s) => naked(s, 2), (s) => hidden(s, 2)],
  4: [(s) => naked(s, 3), (s) => hidden(s, 3), (s) => fish(s, 2)],
  5: [(s) => fish(s, 3), xyWing],
};

// Solves with techniques up to maxLevel, easiest first. Returns whether the
// grid was finished, the values reached and the hardest level used.
export function solveUpTo(givens, maxLevel) {
  const s = startState(givens);
  let hardest = 0;
  for (let n = 0; n < 5000; n++) {
    if (s.val.every(Boolean)) break;
    for (let i = 0; i < 81; i++) if (!s.val[i] && !opts(s, i).length) return { solved: false, broken: true, val: s.val, hardest };
    let used = 0;
    for (let lv = 1; lv <= maxLevel && !used; lv++) for (const t of TECH[lv]) if (t(s)) { used = lv; break; }
    if (!used) break;
    hardest = Math.max(hardest, used);
  }
  return { solved: s.val.every(Boolean), val: s.val, hardest };
}

export function gradeOf(givens) {
  for (let lv = 1; lv <= 5; lv++) if (solveUpTo(givens, lv).solved) return lv;
  return 0;
}

// Replays the engine's recorded solve path against the answer: every number it
// places must be the answer's, and it must never cross off the answer's number.
export function pathProblems(givens, solution, path) {
  const out = [];
  const val = givens.slice();
  for (const [k, st] of path.entries()) {
    if (st.place) {
      const [i, d] = st.place;
      if (solution[i] !== d) { out.push(`solve step ${k + 1} places ${d} where the answer has ${solution[i]}`); break; }
      val[i] = d;
    }
    if ((st.remove || []).some(([i, d]) => solution[i] === d)) { out.push(`solve step ${k + 1} crosses off a number of the answer`); break; }
  }
  if (!out.length && val.some((d, i) => d !== solution[i])) out.push('the solve path does not finish the grid');
  return out;
}

// A starting number nobody needs: without it the puzzle still has one answer
// and is still finished at its level.
export function extraGivens(givens, level) {
  const out = [];
  for (let i = 0; i < 81; i++) {
    if (!givens[i]) continue;
    const g = givens.slice(); g[i] = 0;
    if (countAnswers(g, 2).count === 1 && solveUpTo(g, level).solved) out.push(i);
  }
  return out;
}

// Every check a printed puzzle must pass.
export function checkPuzzle({ givens, solution, level, solvePath = null }) {
  if (!Array.isArray(givens) || givens.length !== 81) return ['the puzzle is not 81 cells'];
  if (givens.some((d) => !Number.isInteger(d) || d < 0 || d > 9)) return ['the puzzle has a cell that is not blank or 1 to 9'];
  const out = ruleProblems(solution);
  if (out.length) return out;
  givens.forEach((d, i) => { if (d && d !== solution[i]) out.push(`the starting ${d} at row ${R(i) + 1}, column ${C(i) + 1} is not the answer's ${solution[i]}`); });
  const n = countAnswers(givens, 2);
  if (n.count === 0) out.push('no answer fits');
  else if (n.count > 1) out.push('more than one answer fits');
  else if (n.answer.some((d, i) => d !== solution[i])) out.push('the one answer is not the printed answer');
  const grade = gradeOf(givens);
  if (!grade) out.push('it cannot be finished without guessing');
  else if (level && grade !== level) out.push(`it needs level ${grade} techniques, not level ${level}`);
  const done = solveUpTo(givens, 5);
  if (done.solved && done.val.some((d, i) => d !== solution[i])) out.push('the step solver reaches a different answer');
  if (solvePath) out.push(...pathProblems(givens, solution, solvePath));
  if (grade && extraGivens(givens, grade).length) out.push('a starting number is not needed');
  return out;
}
