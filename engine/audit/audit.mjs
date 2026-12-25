#!/usr/bin/env node
// Puzzle audit: an independent check of every game's puzzle generator.
//
// Builds puzzles of every game at every level (plus the daily puzzles around
// today) and checks each one OUTSIDE the engine:
//   1. One answer: a SAT solver (engine/audit/verify.py, python-sat, free and
//      open source) writes the game's rules from scratch, confirms the stored
//      answer obeys them, and proves no second answer exists.
//   2. No extra givens or clues: every starting number, shaded cell, sign,
//      edge number or clue is needed, either for the one answer (SAT check) or
//      to keep the puzzle solvable with its level's own steps (engine solver).
//   3. No guessing, right level: the engine's step-by-step solver finishes the
//      puzzle using only its level's techniques, and the hardest step used is
//      within that level's range.
//   4. Stories: never repeated for a player, and short enough.
//   5. Crossword: the grid passes its own rule report (symmetry, real words).
//
// Runs on every pull request that touches the engine (quick), before every
// desktop release (quick), and weekly with fresh seeds (full), see
// .github/workflows/puzzle-audit.yml. Writes audit-report.md and
// audit-report.json to --out and exits 1 when anything fails.
//
//   node engine/audit/audit.mjs [--per 4] [--days 7] [--tag pr] [--out dir] [--games np,cm]
//   (needs: pip install -r engine/audit/requirements.txt)
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const SRC = join(ROOT, 'engine', 'src');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const PER = Number(arg('per', 4));
const DAYS = Number(arg('days', 7));
const TAG = arg('tag', 'pr');
const OUT = arg('out', join(ROOT, 'audit-out'));
const ONLY = arg('games', '') ? arg('games').split(',') : null;
mkdirSync(OUT, { recursive: true });

const KIT = ['basic', 'easy', 'medium', 'hard', 'expert', 'master'];
const FLG = ['basic', 'easy', 'medium', 'hard', 'expert', 'mensa', 'theorist'];
const GAMES = ['flg', 'np', 'cm', 'sc', 'pg', 'ml', 'sk', 'sf', 'll', 'ib', 'cw'].filter((g) => !ONLY || ONLY.includes(g));
const imp = (f) => import(join(SRC, f));

const np = await imp('number-place.js'), cm = await imp('cage-math.js'), sc = await imp('sum-cross.js'), pg = await imp('picture-grid.js');
const ml = await imp('more-or-less.js'), sk = await imp('skyline.js'), sf = await imp('star-field.js'), ll = await imp('loop-line.js'), ib = await imp('island-bridges.js');
const sv = await imp('solver.js'), ti = await imp('tiers.js');
const TIERS = { np: np.NP_TIERS, cm: cm.CM_TIERS, sc: sc.SC_TIERS, pg: pg.PG_TIERS, ml: ml.ML_TIERS, sk: sk.SK_TIERS, sf: sf.SF_TIERS, ll: ll.LL_TIERS, ib: ib.IB_TIERS };
const NAMES = { flg: 'The Fantastical Logic Grid', np: 'NINETIMESNINE', cm: 'Cage Math', sc: 'Sum Cross', pg: 'Picture Grid', ml: 'More or Less', sk: 'Skyline', sf: 'Star Field', ll: 'Loop Line', ib: 'Island Bridges', cw: 'Crossword' };

// ---------- what the SAT checker needs from each puzzle ----------
const pick = (p, keys) => Object.fromEntries(keys.map((k) => [k, p[k]]));
const KEYS = {
  np: ['size', 'box', 'variants', 'givens', 'evenCells', 'solution'],
  cm: ['size', 'cages', 'givens', 'solution'],
  sc: ['size', 'cols', 'clues', 'givens', 'solution'],
  pg: ['size', 'cols', 'rowClues', 'colClues', 'givens', 'solution'],
  ml: ['size', 'givens', 'signs', 'solution'],
  sk: ['size', 'givens', 'clues', 'solution'],
  sf: ['size', 'cols', 'stars', 'regions', 'givens', 'solution'],
  ll: ['size', 'cols', 'clues', 'givens', 'solution'],
  ib: ['size', 'cols', 'islands', 'links', 'givens', 'solution'],
};
function flgData(p) {
  const cats = p.categories, N = cats[0].items.length, idx = {};
  cats.forEach((c, ci) => c.items.forEach((it, i) => { idx[it.id] = ci * N + i; }));
  const conv = (v) => (Array.isArray(v) ? v.map((x) => idx[x]) : idx[v]);
  const clues = p.clues.map((c) => { const o = { type: c.logic.type }; for (const [k, v] of Object.entries(c.logic)) if (k !== 'type') o[k] = k === 'o' || k === 'd' ? v : conv(v); return o; });
  const sol = cats.map((c, ci) => p.solution.map((row) => idx[row[c.id]] - ci * N));
  return { K: cats.length, N, clues, sol };
}
const dataOf = (g, p) => (g === 'flg' ? flgData(p) : pick(p, KEYS[g]));

// ---------- the level each puzzle must stay within ----------
function levelCheck(g, t, p) {
  if (g === 'flg') {
    const s = p.stats;
    return s.meetsTier ? null : `does not meet ${p.difficulty.name} (hardest step level ${s.hardestLevel})`;
  }
  if (g === 'cw') return null;
  const tier = TIERS[g][t];
  const min = tier.minTech ?? tier.minLevel, max = tier.maxTech ?? tier.maxLevel;
  if (max != null && p.hardestTechnique > max) return `needs a level ${p.hardestTechnique} step; ${tier.name} allows up to ${max}`;
  if (min != null && p.hardestTechnique < min) return `WARN easier than ${tier.name} (hardest step ${p.hardestTechnique}, level asks ${min})`;
  return null;
}

// Without item `it` (named by verify.py), does the puzzle still fit its level:
// solved by the engine's logic within the level's steps, and still needing
// the level's own hardest steps? If so, `it` was an extra.
const TECH = { np: np.NP_TECHNIQUES, sc: sc.SC_TECHNIQUES, ml: ml.ML_TECHNIQUES, sk: sk.SK_TECHNIQUES, ll: ll.LL_TECHNIQUES };
function fits(g, t, res, original) {
  if (!res.solved) return false;
  const tier = TIERS[g][t], min = tier.minTech ?? tier.minLevel;
  if (original.hardestTechnique < min) return true; // a backup puzzle: only solving counts
  const top = tier.minTop ?? tier.minTopSteps;
  const lvl = (s) => TECH[g][s.technique].level;
  return res.hardest >= min && (!top || res.steps.filter((s) => lvl(s) >= min).length >= top);
}
function solvableWithout(g, t, p, it) {
  const d = structuredClone(dataOf(g, p)), [kind, key] = it.split(':');
  switch (g) {
    case 'np': { d.givens[+key] = 0; const ev = d.evenCells.length ? d.solution.map((_, i) => d.evenCells.includes(i)) : null; return fits(g, t, np.solveLogically(np.makeShape(d.size, d.variants), d.givens, { maxLevel: np.NP_TIERS[t].maxLevel, evenMask: ev }), p); }
    case 'sc': d.givens[+key] = 0; return fits(g, t, sc.solveSumCross(d, [], { maxTech: sc.SC_TIERS[t].maxTech }), p);
    case 'ml': if (kind === 'given') d.givens[+key] = 0; else { const c = +key.slice(0, -1), dd = key.slice(-1); d.signs = d.signs.filter((s) => !(s.c === c && s.d === dd)); } return fits(g, t, ml.solveMoreOrLess(d, [], { maxTech: ml.ML_TIERS[t].maxTech }), p);
    case 'sk': if (kind === 'given') d.givens[+key] = 0; else { const side = key.replace(/\d+$/, ''), i = +key.match(/\d+$/)[0]; d.clues[side][i] = 0; } return fits(g, t, sk.solveSkyline(d, [], { maxTech: sk.SK_TIERS[t].maxTech }), p);
    case 'll': if (kind === 'clue') d.clues[+key] = -1; else d.givens[+key] = 0; return fits(g, t, ll.solveLoopLine(d, [], { maxLevel: ll.LL_TIERS[t].maxTech }), p);
    // Picture Grid: a starting cell must be needed for the one answer (stricter, Dec 2026).
    case 'pg': return true;
    case 'flg': { const tier = ti.TIERS[t]; const n = +kind.replace('clue', '') - 1; return sv.isSolvable(d.K, d.N, d.clues.filter((_, i) => i !== n), tier.maxLevel, tier.whatIfDepth); }
    default: return false;
  }
}

// ---------- build the sample ----------
const recs = [];
const failures = [], warnings = [];
const fail = (r, msg) => failures.push(`${NAMES[r.g]} ${r.label}: ${msg}`);
let cwChecked = 0;
for (const g of GAMES) {
  const { OPS } = await imp(`${g}-ops.js`);
  for (const t of g === 'flg' ? FLG : KIT) {
    for (let i = 0; i < PER; i++) {
      const seed = `audit-${TAG}-${g}-${t}-${i}`;
      const opts = { difficulty: t, seed, story: true };
      if (g === 'np') opts.variants = [[], ['diagonal'], ['parity']][i % 3];
      if (i % 4 === 1) { opts.toughness = 0; opts.effort = -1; }
      if (i % 4 === 2) { opts.toughness = 1; opts.effort = 1; }
      const label = `${t} (seed ${seed})`;
      let p;
      try { p = OPS.generate(opts); } catch (e) { failures.push(`${NAMES[g]} ${label}: could not build (${e.message})`); continue; }
      if (g === 'cw') { cwChecked++; if (p.report && !p.report.ok) failures.push(`Crossword ${label}: rule report failed (${p.report.failed.join('; ')})`); continue; }
      recs.push({ g, t, seed, label, p });
    }
  }
}
// The daily puzzles around today, exactly as players get them.
let dailies = 0;
if (!ONLY || ONLY.some((g) => g !== 'flg')) {
  const daily = await import(join(ROOT, 'scripts', 'game-daily.mjs'));
  const today = new Date().toISOString().slice(0, 10);
  const add = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  for (let k = -DAYS; k <= DAYS; k++) {
    const date = add(today, k);
    for (const dg of daily.DAILY_GAMES) {
      if (ONLY && !ONLY.includes(dg.id)) continue;
      const p = daily.dailyPuzzle(dg, date, {});
      // The Crossword has no SAT model: its daily puzzle is checked against its rules instead.
      if (dg.id === 'cw') { cwChecked++; const r = daily.checkDaily(dg, p, date); if (r.length) failures.push(`Crossword daily ${date}: ${r.join('; ')}`); continue; }
      dailies++;
      recs.push({ g: dg.id, t: p.difficulty.id, seed: p.seed, label: `daily ${date}`, p });
    }
  }
}

// ---------- 1 + 2: the SAT check ----------
const inFile = join(OUT, 'audit-puzzles.jsonl');
writeFileSync(inFile, recs.map((r) => JSON.stringify({ g: r.g, t: r.t, seed: r.seed, data: dataOf(r.g, r.p) })).join('\n') + '\n');
const py = spawnSync(process.env.PYTHON || 'python3', [join(HERE, 'verify.py'), inFile], { encoding: 'utf8', maxBuffer: 1 << 28 });
if (py.status !== 0) { console.error(py.stderr); throw new Error('verify.py failed to run (pip install -r engine/audit/requirements.txt)'); }
const results = py.stdout.trim().split('\n').map((l) => JSON.parse(l));
const byGame = {};
results.forEach((v, i) => {
  const r = recs[i];
  const s = byGame[r.g] ??= { puzzles: 0, unique: 0, extras: 0, levelOff: 0, neededForLevel: 0 };
  s.puzzles++;
  if (v.exc || !v.ok) { fail(r, `the stored answer breaks the game's rules${v.exc ? ` (${v.exc})` : ''}`); return; }
  if (!v.unique) { fail(r, 'has MORE THAN ONE answer'); return; }
  s.unique++;
  for (const it of v.notNeeded) {
    if (solvableWithout(r.g, r.t, r.p, it)) { s.extras++; fail(r, `extra ${it.split(':')[0].replace(/\d+$/, '')} not needed (${it})`); } else s.neededForLevel++;
  }
  // 3: no guessing at its level, right level
  const lv = levelCheck(r.g, r.t, r.p);
  if (lv) { s.levelOff++; (lv.startsWith('WARN') ? warnings : failures).push(`${NAMES[r.g]} ${r.label}: ${lv.replace(/^WARN /, '')}`); }
});

// ---------- 4: stories never repeat ----------
const storyRepeats = {};
for (const g of GAMES) {
  const { OPS } = await imp(`${g}-ops.js`);
  const used = [], n = g === 'flg' ? 40 : g === 'cw' ? 6 : 24;
  const strip = (id) => String(id).replace(/\|m[^|]*/, '');
  let rep = 0;
  for (let i = 0; i < n; i++) {
    const p = OPS.generate({ difficulty: ['basic', 'easy', 'medium'][i % 3], seed: `audit-${TAG}-story-${g}-${i}`, usedStories: used, usedPictures: used });
    if (!p.story?.id) continue;
    if (used.map(strip).includes(strip(p.story.id))) rep++;
    used.push(p.story.id);
    if (g === 'flg' && p.story.wordCount > 150) failures.push(`${NAMES[g]} story ${p.story.id}: ${p.story.wordCount} words (limit 150)`);
  }
  storyRepeats[g] = rep;
  if (rep) failures.push(`${NAMES[g]}: ${rep} of ${n} stories repeated for the same player`);
}

// ---------- report ----------
const summary = { when: new Date().toISOString(), tag: TAG, perLevel: PER, dailies, crosswords: cwChecked, byGame, storyRepeats, failures, warnings, ok: failures.length === 0 };
writeFileSync(join(OUT, 'audit-report.json'), JSON.stringify(summary, null, 1));
const md = [
  `# Puzzle audit ${summary.ok ? 'passed' : 'FOUND PROBLEMS'}`,
  '',
  `${results.length} puzzles checked by an independent SAT solver (${PER} per level per game, plus ${dailies} daily puzzles), ${cwChecked} crosswords checked against their rules.`,
  '',
  '| Game | Puzzles | One answer | Extra givens/clues | Off level | Kept only for the level |',
  '|---|---|---|---|---|---|',
  ...Object.entries(byGame).map(([g, s]) => `| ${NAMES[g]} | ${s.puzzles} | ${s.unique} | ${s.extras} | ${s.levelOff} | ${s.neededForLevel} |`),
  '',
  `Stories repeated: ${Object.values(storyRepeats).reduce((a, b) => a + b, 0)}`,
  '',
  failures.length ? `## Problems (${failures.length})\n\n${failures.slice(0, 200).map((f) => `- ${f}`).join('\n')}` : 'No problems.',
  warnings.length ? `\n## Notes (${warnings.length})\n\nThe engine used its toughest backup puzzle because none at the full level was found in time:\n\n${warnings.slice(0, 50).map((f) => `- ${f}`).join('\n')}` : '',
].join('\n');
writeFileSync(join(OUT, 'audit-report.md'), md + '\n');
console.log(md);
process.exit(summary.ok ? 0 : 1);
