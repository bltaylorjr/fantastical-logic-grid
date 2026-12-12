// Independent answer counters (Dec 2026, "Upgrade all puzzle generators").
//
// Each game proves its puzzles with a solver that works the way a person does.
// These counters are a second, separate proof: plain exhaustive searches that
// share no code with those solvers, so a bug in a solver cannot hide a puzzle
// with two answers (or none). engine/src/guard.js runs them on every finished
// puzzle before it goes out.
//
// Every counter takes a finished puzzle (the JSON the game gets) and returns
//   { count, complete, first }
//   count     answers found, stopping at `limit`
//   complete  false when the work budget ran out first (count is then a floor)
//   first     the first answer found (to compare with the stored one)
//
//   countLogicGrid(puzzle, { limit, budget })    The Fantastical Logic Grid
//   countSumCrossBrute(puzzle, { limit, budget }) Sum Cross
//   countPictureLines(puzzle, { limit, budget })  Picture Grid
//   countSudokuBrute(givens, { size, boxRows, boxCols, limit, budget })  plain Sudoku (Book Studio)

// ---------- The Fantastical Logic Grid ----------
// Places one item at a time (category by category) and, after every placement,
// tests each clue that names a placed item, in three-valued logic: a clue fails
// only once the places made so far rule it out. Nothing here comes from the
// engine's solver or clue code: the clue meanings are read straight from each
// clue's stored logic.
export function countLogicGrid(p, { limit = 2, budget = 3_000_000 } = {}) {
  const K = p.categories.length, N = p.categories[0].items.length;
  const ci = Object.fromEntries(p.categories.map((c, i) => [c.id, i]));
  const parse = (id) => { const k = String(id).lastIndexOf(':'); return [ci[String(id).slice(0, k)], Number(String(id).slice(k + 1))]; };
  // owner[c][item] = the person (category 0 item) it belongs to, -1 not placed yet; itemOf[c][person] the reverse.
  const owner = p.categories.map((_, c) => [...Array(N)].map((v, i) => (c === 0 ? i : -1)));
  const itemOf = p.categories.map((_, c) => [...Array(N)].map((v, i) => (c === 0 ? i : -1)));
  const T = (K - 1) * N; // items to place
  const watch = Array.from({ length: K }, () => []); // clues to test when an item of category c is placed
  const tests = [];
  for (const c of p.clues) {
    const L = c.logic;
    const ids = Object.entries(L).filter(([k]) => !['type', 'o', 'd'].includes(k)).flatMap(([, v]) => (Array.isArray(v) ? v : [v]));
    const refs = ids.map(parse);
    if (refs.some(([cc, ii]) => cc == null || !(ii >= 0 && ii < N))) return { count: 0, complete: true, first: null, error: `clue ${c.number} names an item that is not in the grid` };
    // Who has item x: a person, or -1 when not placed yet.
    const ent = (x) => { const [cc, ii] = parse(x); return owner[cc][ii]; };
    // Could item x still belong to person e?
    const could = (x, e) => { const [cc, ii] = parse(x); const o = owner[cc][ii]; return o === -1 ? itemOf[cc][e] === -1 : o === e; };
    // Could x and y still belong to one person / must they?
    const maySame = (x, y) => {
      const a = ent(x), b = ent(y);
      if (a !== -1 && b !== -1) return a === b;
      if (a !== -1) return could(y, a);
      if (b !== -1) return could(x, b);
      return true;
    };
    const mustSame = (x, y) => { const a = ent(x); return a !== -1 && a === ent(y); };
    // The numbered-category values x could still have, as a bit set.
    const vals = (x) => {
      const o = L.o, e = ent(x);
      let free = 0;
      for (let v = 0; v < N; v++) if (owner[o][v] === -1) free |= 1 << v;
      const of = (q) => (itemOf[o][q] !== -1 ? 1 << itemOf[o][q] : free);
      if (e !== -1) return of(e);
      let m = 0;
      for (let q = 0; q < N; q++) if (could(x, q)) m |= of(q);
      return m;
    };
    const low = (m) => 31 - Math.clz32(m & -m), high = (m) => 31 - Math.clz32(m);
    let test;
    switch (L.type) {
      case 'is': test = () => maySame(L.a, L.b); break;
      case 'not': test = () => !mustSame(L.a, L.b); break;
      case 'neither': test = () => L.xs.every((x) => !mustSame(x, L.b)); break;
      case 'either': test = () => maySame(L.a, L.b1) || maySame(L.a, L.b2); break;
      case 'pairs': test = () => (maySame(L.x1, L.y1) && maySame(L.x2, L.y2)) || (maySame(L.x1, L.y2) && maySame(L.x2, L.y1)); break;
      case 'allDiff': test = () => { const es = L.items.map(ent).filter((e) => e !== -1); return new Set(es).size === es.length; }; break;
      case 'less': test = () => { const a = vals(L.a), b = vals(L.b); return !!a && !!b && low(a) < high(b); }; break;
      case 'diff': test = () => { const a = vals(L.a), b = vals(L.b); return !!(L.d >= 0 ? (a << L.d) & b : (a >> -L.d) & b); }; break;
      case 'ifthen': test = () => !(mustSame(L.p[0], L.p[1]) && !maySame(L.q[0], L.q[1])); break;
      default: return { count: 0, complete: false, first: null, unsupported: `clue type "${L.type}" is not known to the independent counter` };
    }
    const k = tests.push(test) - 1;
    const cats = new Set(refs.map(([cc]) => cc));
    if ('o' in L) cats.add(L.o);
    for (const cc of cats) watch[cc].push(k);
  }
  if (!tests.every((f) => f())) return { count: 0, complete: true, first: null };
  // Fewest choices first: at each step, place the item with the fewest people
  // it could still belong to (every try is a full test of the clues it touches).
  let count = 0, nodes = 0, over = false, first = null;
  const options = (c, i) => {
    const out = [];
    for (let e = 0; e < N; e++) {
      if (itemOf[c][e] !== -1) continue;
      owner[c][i] = e; itemOf[c][e] = i;
      if (watch[c].every((k) => tests[k]())) out.push(e);
      owner[c][i] = -1; itemOf[c][e] = -1;
    }
    return out;
  };
  const dfs = (placed) => {
    if (count >= limit || over) return;
    if (++nodes > budget) { over = true; return; }
    if (placed === T) {
      count++;
      if (!first) first = itemOf.map((row) => row.slice());
      return;
    }
    // Each open item: the people it could go to. Each open person: the items
    // that could go to them. Branch on the smallest list; an empty one is a dead end.
    let best = null;
    for (let c = 1; c < K; c++) {
      const forPerson = Array.from({ length: N }, () => []);
      for (let i = 0; i < N; i++) {
        if (owner[c][i] !== -1) continue;
        nodes += N;
        const es = options(c, i);
        if (!es.length) return;
        for (const e of es) forPerson[e].push(i);
        if (!best || es.length < best.n) best = { c, n: es.length, pairs: es.map((e) => [i, e]) };
      }
      for (let e = 0; e < N; e++) {
        if (itemOf[c][e] !== -1) continue;
        if (!forPerson[e].length) return;
        if (forPerson[e].length < best.n) best = { c, n: forPerson[e].length, pairs: forPerson[e].map((i) => [i, e]) };
      }
    }
    const { c, pairs } = best;
    for (const [i, e] of pairs) {
      owner[c][i] = e; itemOf[c][e] = i;
      dfs(placed + 1);
      owner[c][i] = -1; itemOf[c][e] = -1;
      if (count >= limit || over) break;
    }
  };
  dfs(0);
  return { count, complete: !over, first };
}

// The answer a Logic Grid puzzle stores, in the same shape as countLogicGrid's `first`.
export function logicGridAnswer(p) {
  const ci = Object.fromEntries(p.categories.map((c, i) => [c.id, i]));
  const N = p.categories[0].items.length;
  const out = p.categories.map(() => Array(N).fill(-1));
  p.solution.forEach((row) => {
    const person = Number(String(row[p.categories[0].id]).split(':').pop());
    for (const [cid, id] of Object.entries(row)) out[ci[cid]][person] = Number(String(id).split(':').pop());
  });
  return out;
}

// ---------- Sum Cross ----------
// Fills white cells in reading order with 1..9, no repeats in a run, and each
// run's total reachable by what is left. Givens stay fixed.
export function countSumCrossBrute(p, { limit = 2, budget = 4_000_000 } = {}) {
  const R = p.size, C = p.cols, NN = R * C;
  const white = p.solution.map((d) => d > 0);
  const sums = new Map(p.clues.map(([cell, a, d]) => [cell, { across: a, down: d }]));
  const runs = [];
  for (let i = 0; i < NN; i++) {
    if (white[i]) continue;
    for (const [dir, step] of [['across', 1], ['down', C]]) {
      const cells = [];
      for (let x = i + step; x < NN && white[x] && (dir === 'down' || Math.floor(x / C) === Math.floor(i / C)); x += step) cells.push(x);
      if (!cells.length) continue;
      const total = sums.get(i)?.[dir];
      if (!(total > 0)) return { count: 0, complete: true, first: null, error: `the ${dir} run at cell ${i} has no total` };
      runs.push({ cells, total, used: 0, sum: 0, left: cells.length });
    }
  }
  const runsAt = Array.from({ length: NN }, () => []);
  runs.forEach((r, k) => r.cells.forEach((c) => runsAt[c].push(k)));
  if (white.some((w, c) => w && runsAt[c].length === 0)) return { count: 0, complete: true, first: null, error: 'a white cell is in no run' };
  // Smallest and largest total of k numbers 1..9 not in `used`.
  const fits = (r) => {
    let lo = 0, hi = 0, k = 0;
    for (let d = 1; d <= 9 && k < r.left; d++) if (!(r.used & (1 << d))) { lo += d; k++; }
    if (k < r.left) return false;
    k = 0;
    for (let d = 9; d >= 1 && k < r.left; d--) if (!(r.used & (1 << d))) { hi += d; k++; }
    const need = r.total - r.sum;
    return need >= lo && need <= hi;
  };
  const cells = [];
  for (let c = 0; c < NN; c++) if (white[c]) cells.push(c);
  const val = Array(NN).fill(0);
  let count = 0, nodes = 0, over = false, first = null;
  const put = (c, d, sign) => { for (const k of runsAt[c]) { const r = runs[k]; r.used ^= 1 << d; r.sum += sign * d; r.left -= sign; } };
  const dfs = (t) => {
    if (count >= limit || over) return;
    if (++nodes > budget) { over = true; return; }
    if (t === cells.length) { count++; if (!first) first = val.slice(); return; }
    const c = cells[t];
    const given = p.givens && p.givens[c];
    for (let d = given || 1; d <= (given || 9); d++) {
      if (runsAt[c].some((k) => runs[k].used & (1 << d))) continue;
      put(c, d, 1); val[c] = d;
      if (runsAt[c].every((k) => (runs[k].left === 0 ? runs[k].sum === runs[k].total : fits(runs[k])))) dfs(t + 1);
      put(c, d, -1); val[c] = 0;
      if (count >= limit || over) break;
    }
  };
  dfs(0);
  return { count, complete: !over, first };
}

// ---------- Picture Grid ----------
// Lists every way each row can be shaded (its runs, in order, fitting the
// starting cells), then picks rows top to bottom while every column can still
// finish its own runs.
export function countPictureLines(p, { limit = 2, budget = 2_000_000 } = {}) {
  const R = p.size, C = p.cols;
  const givens = p.givens || [];
  const rowsOf = (r) => {
    const clue = (p.rowClues[r] || []).filter((n) => n > 0);
    const out = [];
    const line = Array(C).fill(2);
    const place = (k, from) => {
      if (out.length > 200000) return;
      if (k === clue.length) {
        for (let c = 0; c < C; c++) { const g = givens[r * C + c]; if (g && g !== line[c]) return; }
        out.push(line.slice());
        return;
      }
      const restMin = clue.slice(k + 1).reduce((s, n) => s + n + 1, 0);
      for (let s = from; s + clue[k] + restMin <= C; s++) {
        for (let x = s; x < s + clue[k]; x++) line[x] = 1;
        place(k + 1, s + clue[k] + 1);
        for (let x = s; x < s + clue[k]; x++) line[x] = 2;
      }
    };
    place(0, 0);
    return out;
  };
  const options = [...Array(R)].map((_, r) => rowsOf(r));
  if (options.some((o) => o.length > 200000)) return { count: 0, complete: false, first: null };
  const colClue = [...Array(C)].map((_, c) => (p.colClues[c] || []).filter((n) => n > 0));
  // Column state: which run we are in and how long it is so far.
  const runIdx = Array(C).fill(0), runLen = Array(C).fill(0);
  const chosen = [];
  let count = 0, nodes = 0, over = false, first = null;
  const okAfter = (rowsLeft) => {
    for (let c = 0; c < C; c++) {
      const cl = colClue[c];
      let need;
      if (runLen[c] > 0) {
        if (runIdx[c] >= cl.length || runLen[c] > cl[runIdx[c]]) return false;
        need = (cl[runIdx[c]] - runLen[c]) + cl.slice(runIdx[c] + 1).reduce((s, n) => s + n + 1, 0);
      } else {
        need = cl.slice(runIdx[c]).reduce((s, n) => s + n + 1, 0) - (runIdx[c] < cl.length ? 1 : 0);
      }
      if (need > rowsLeft) return false;
    }
    return true;
  };
  const dfs = (r) => {
    if (count >= limit || over) return;
    if (++nodes > budget) { over = true; return; }
    if (r === R) {
      for (let c = 0; c < C; c++) {
        const done = runLen[c] > 0 ? runIdx[c] + 1 : runIdx[c];
        if (done !== colClue[c].length || (runLen[c] > 0 && runLen[c] !== colClue[c][runIdx[c]])) return;
      }
      count++;
      if (!first) first = chosen.flat();
      return;
    }
    for (const line of options[r]) {
      const saveI = runIdx.slice(), saveL = runLen.slice();
      let ok = true;
      for (let c = 0; c < C && ok; c++) {
        if (line[c] === 1) { runLen[c]++; if (runIdx[c] >= colClue[c].length || runLen[c] > colClue[c][runIdx[c]]) ok = false; }
        else if (runLen[c] > 0) { if (runLen[c] !== colClue[c][runIdx[c]]) ok = false; runIdx[c]++; runLen[c] = 0; }
      }
      if (ok && okAfter(R - r - 1)) { chosen.push(line); dfs(r + 1); chosen.pop(); }
      for (let c = 0; c < C; c++) { runIdx[c] = saveI[c]; runLen[c] = saveL[c]; }
      if (count >= limit || over) break;
    }
  };
  dfs(0);
  return { count, complete: !over, first };
}

// ---------- plain Sudoku (any box shape) ----------
// Used by Book Studio's own Sudoku maker. Fewest-choices-first backtracking.
export function countSudokuBrute(givens, { size = 9, boxRows = 3, boxCols = 3, limit = 2, budget = 2_000_000 } = {}) {
  const N = size, NN = N * N, all = (1 << (N + 1)) - 2;
  const g = givens.slice();
  const box = (r, c) => Math.floor(r / boxRows) * boxRows + Math.floor(c / boxCols);
  const row = Array(N).fill(0), col = Array(N).fill(0), bx = Array(N).fill(0);
  for (let i = 0; i < NN; i++) {
    const d = g[i];
    if (!d) continue;
    const r = Math.floor(i / N), c = i % N, b = box(r, c), m = 1 << d;
    if ((row[r] | col[c] | bx[b]) & m) return { count: 0, complete: true, first: null };
    row[r] |= m; col[c] |= m; bx[b] |= m;
  }
  let count = 0, nodes = 0, over = false, first = null;
  const dfs = () => {
    if (count >= limit || over) return;
    if (++nodes > budget) { over = true; return; }
    let best = -1, bestM = 0, bestN = 99;
    for (let i = 0; i < NN; i++) {
      if (g[i]) continue;
      const r = Math.floor(i / N), c = i % N;
      const m = all & ~(row[r] | col[c] | bx[box(r, c)]);
      let n = 0; for (let x = m; x; x &= x - 1) n++;
      if (n < bestN) { best = i; bestM = m; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { count++; if (!first) first = g.slice(); return; }
    const r = Math.floor(best / N), c = best % N, b = box(r, c);
    for (let d = 1; d <= N; d++) {
      const m = 1 << d;
      if (!(bestM & m)) continue;
      g[best] = d; row[r] |= m; col[c] |= m; bx[b] |= m;
      dfs();
      g[best] = 0; row[r] &= ~m; col[c] &= ~m; bx[b] &= ~m;
      if (count >= limit || over) return;
    }
  };
  dfs();
  return { count, complete: !over, first };
}
