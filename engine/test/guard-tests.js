// Tests for the puzzle guard (src/guard.js), the independent counters
// (src/independent.js), Book Studio's own puzzle checks and the New Year stories.
//   node test/guard-tests.js          (add --quick for one seed per level)
//
// Each check that a guard catches a fault plants that fault first.
import { readFileSync, readdirSync } from 'node:fs';
import { ENGINE_GAMES } from '../src/games.js';
import { TIER_ORDER } from '../src/tiers.js';
import { verifyWith, buildVerified, storyProblems } from '../src/guard.js';
import { countLogicGrid, logicGridAnswer, countSumCrossBrute, countPictureLines, countSudokuBrute } from '../src/independent.js';
import { generatePuzzle, checkStoryPart } from '../src/index.js';
import { MORE_STORIES } from '../src/more-stories.js';
import { STORY_FACTS, checkFact, factFor } from '../src/story-facts.js';
import { buildScenario } from '../src/topics.js';
import { THEMES, getTopics } from '../src/index.js';

const quick = process.argv.includes('--quick');
let passed = 0, failed = 0;
function check(name, cond, detail = '') {
  if (cond) passed++;
  else { failed++; console.log(`FAIL ${name} ${detail}`); }
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const ops = async (id) => (await import(`../src/${ENGINE_GAMES[id].ops}`));
const KIT_LEVELS = ['basic', 'easy', 'medium', 'hard', 'expert', 'master'];
const LEVELS = { flg: TIER_ORDER, np: ['easy', 'medium', 'hard', 'expert'], cw: ['easy', 'medium', 'hard'] };

// ---------- every game, every level, through the guard ----------
for (const id of Object.keys(ENGINE_GAMES)) {
  const { OPS } = await ops(id);
  for (const level of LEVELS[id] || KIT_LEVELS) {
    for (const seed of quick ? ['q1'] : ['q1', 'q2']) {
      const name = `${id}/${level}/${seed}`;
      let p;
      try { p = OPS.generate({ difficulty: level, seed }); } catch (e) { check(`${name} builds`, false, e.message); continue; }
      const v = p.verified || {};
      check(`${name} verified`, v.ok === true, JSON.stringify(v));
      check(`${name} proven unique`, id === 'cw' || (v.proofs || []).includes('count') || (v.proofs || []).includes('steps'), JSON.stringify(v.proofs));
      check(`${name} answer and text checked`, (v.proofs || []).includes('answer') && (v.proofs || []).includes('text'), JSON.stringify(v.proofs));
      // Logic grids up to Mensa size are always proven by the exhaustive count too.
      if (id === 'flg' && TIER_ORDER.indexOf(level) <= TIER_ORDER.indexOf('mensa')) check(`${name} exhaustive count`, v.proofs.includes('count') && v.solutions === 1, JSON.stringify(v));
      // Same seed, same puzzle (repairs too).
      if (seed === 'q1' && TIER_ORDER.indexOf(level) < 5) {
        const again = OPS.generate({ difficulty: level, seed });
        check(`${name} same seed same puzzle`, JSON.stringify(again.solution) === JSON.stringify(p.solution));
      }
    }
  }
}

// ---------- the Logic Grid counter and checks catch planted faults ----------
{
  const { SPEC } = await ops('flg');
  for (const tier of quick ? ['medium', 'expert'] : ['easy', 'medium', 'hard', 'expert', 'mensa']) {
    const p = generatePuzzle({ difficulty: tier, seed: `fault-${tier}` });
    const name = `flg faults ${tier}`;
    const r = countLogicGrid(p);
    check(`${name}: counter finds the one stored answer`, r.complete && r.count === 1 && JSON.stringify(r.first) === JSON.stringify(logicGridAnswer(p)), `${r.count}`);
    check(`${name}: clean puzzle passes`, verifyWith(SPEC, p).ok, verifyWith(SPEC, p).problems.join('; '));
    // Take away clues until a second answer fits.
    let loose = null;
    for (let k = 0; k < p.clues.length && !loose; k++) {
      const q = clone(p); q.clues.splice(k, 1);
      if (countLogicGrid(q).count >= 2) loose = q;
    }
    if (loose) check(`${name}: a missing clue is caught`, verifyWith(SPEC, loose).problems.some((x) => x.includes('more than one answer')));
    // Swap two people's answers in one category: the stored answer is now wrong.
    const bad = clone(p);
    const cat = p.categories[1].id;
    [bad.solution[0][cat], bad.solution[1][cat]] = [bad.solution[1][cat], bad.solution[0][cat]];
    check(`${name}: a wrong stored answer is caught`, !verifyWith(SPEC, bad).ok);
    // A clue that no longer names its item the way the grid does.
    const words = clone(p);
    const label = p.categories.flatMap((c) => c.items).find((i) => words.clues[0].text.includes(i.label)).label;
    words.clues[0].text = words.clues[0].text.split(label).join('someone');
    check(`${name}: a clue missing its grid label is caught`, verifyWith(SPEC, words).problems.some((x) => x.startsWith('clue 1')));
    // A story blank left unfilled, and a cast member never introduced.
    const blank = clone(p);
    blank.story.paragraphs[1] += ' {prize} was gone.';
    blank.story.text = blank.story.paragraphs.join('\n\n');
    check(`${name}: an unfilled story blank is caught`, verifyWith(SPEC, blank).problems.some((x) => x.includes('unfilled')));
    const nobody = clone(p);
    const who = p.categories[0].items[0].label;
    nobody.story.paragraphs = nobody.story.paragraphs.map((x) => x.split(who).join('a guest'));
    nobody.story.text = nobody.story.paragraphs.join('\n\n');
    check(`${name}: a cast member left out of the story is caught`, verifyWith(SPEC, nobody).problems.some((x) => x.includes(who)));
  }
}

// ---------- other games' counters catch planted faults ----------
{
  const { SPEC } = await ops('sc');
  const p = SPEC.generate({ difficulty: 'medium', seed: 'fault-sc' });
  check('sc counter finds the stored answer', (() => { const r = countSumCrossBrute(p); return r.count === 1 && p.solution.every((d, c) => !(d > 0) || r.first[c] === d); })());
  const bad = clone(p); bad.clues[0][1] ? bad.clues[0][1]++ : bad.clues[0][2]++;
  check('sc a wrong total is caught', !verifyWith(SPEC, bad).ok);
}
{
  const { SPEC } = await ops('pg');
  const p = SPEC.generate({ difficulty: 'medium', seed: 'fault-pg' });
  check('pg counter finds the stored picture', countPictureLines(p).count === 1);
  const bad = clone(p); const i = bad.solution.findIndex((v) => v === 1); bad.solution[i] = 2;
  check('pg a wrong stored picture is caught', !verifyWith(SPEC, bad).ok);
  // A picture with two answers: a 2x2 checkerboard has row and column clues [1] that fit both diagonals.
  const two = { size: 2, cols: 2, rowClues: [[1], [1]], colClues: [[1], [1]], givens: [0, 0, 0, 0], solution: [1, 2, 2, 1] };
  check('pg counter sees two pictures', countPictureLines(two).count === 2);
}
{
  const { SPEC } = await ops('np');
  const p = SPEC.generate({ difficulty: 'easy', seed: 'fault-np' });
  const bad = clone(p);
  let k = 0;
  for (let c = 0; c < bad.givens.length && k < 30; c++) if (bad.givens[c]) { bad.givens[c] = 0; k++; }
  check('np givens taken away are caught', !verifyWith(SPEC, bad).ok);
}
{
  const { SPEC } = await ops('cm');
  const p = SPEC.generate({ difficulty: 'easy', seed: 'fault-cm' });
  const bad = clone(p); bad.solution[0] = bad.solution[0] === 1 ? 2 : 1;
  check('cm a wrong stored answer is caught', !verifyWith(SPEC, bad).ok);
}

// ---------- self-repair ----------
{
  const { SPEC } = await ops('flg');
  // A generator that makes a broken puzzle unless the seed is a repair seed.
  const flaky = { ...SPEC, generate: (a) => { const p = SPEC.generate(a); if (!String(a.seed).includes('~fix')) p.clues = p.clues.slice(0, 1); return p; } };
  const p = buildVerified(flaky, { difficulty: 'easy', seed: 'flaky' });
  check('repair: a failing puzzle is rebuilt', p.verified.ok && p.verified.repairs === 1 && p.verified.repairedFrom === 'flaky' && p.seed === 'flaky~fix1', JSON.stringify(p.verified));
  const again = buildVerified(flaky, { difficulty: 'easy', seed: 'flaky' });
  check('repair: the same repair every time', JSON.stringify(again.solution) === JSON.stringify(p.solution));
  const broken = { ...SPEC, generate: (a) => { const p = SPEC.generate(a); p.clues = p.clues.slice(0, 1); return p; } };
  let threw = false;
  try { buildVerified(broken, { difficulty: 'easy', seed: 'never' }, { maxRepairs: 2 }); } catch (e) { threw = /no puzzle passed/.test(e.message); }
  check('repair: gives up with an error rather than hand out a bad puzzle', threw);
  check('story check: no story', storyProblems(null).length === 1);
  check('story check: filled-in story passes', storyProblems({ title: 'The Lost Key', intro: 'The keeper of the old lighthouse left a grid of sums.' }).length === 0);
}

// ---------- Sudoku counter ----------
{
  const solved = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'.split('').map(Number);
  const givens = solved.map((d, i) => (i % 9 === Math.floor(i / 9) ? 0 : d)); // one blank per row
  check('sudoku counter: one answer', (() => { const r = countSudokuBrute(givens); return r.count === 1 && r.first.join('') === solved.join(''); })());
  check('sudoku counter: empty grid has many', countSudokuBrute(Array(81).fill(0)).count === 2);
}

// ---------- Book Studio's own Sudoku, word search and maze checks ----------
{
  const src = readFileSync(new URL('../../book-studio/src/puzzles.js', import.meta.url), 'utf8');
  const part = src.slice(src.indexOf('/* ---------- Puzzle generators'), src.indexOf('/* ---------- Puzzle HTML'));
  const B = new Function(`${part}; return { makeSudoku, sdVerify, sdGrade, makeWordSearch, wsVerify, wsFind, buildMaze, mzVerify, withSeed };`)();
  for (const diff of ['easy', 'medium', 'hard', 'expert']) {
    for (const seed of quick ? ['b1'] : ['b1', 'b2', 'b3']) {
      const p = B.makeSudoku(diff, seed);
      const problems = B.sdVerify(p.puz, p.sol);
      check(`book sudoku ${diff}/${seed} one answer, no guessing`, problems.length === 0, problems.join('; '));
      if (!p.note) check(`book sudoku ${diff}/${seed} graded ${diff}`, B.sdVerify(p.puz, p.sol, diff).length === 0);
      check(`book sudoku ${diff}/${seed} same seed same puzzle`, B.makeSudoku(diff, seed).puz.join('') === p.puz.join(''));
    }
  }
  const p = B.makeSudoku('easy', 'plant');
  const loose = p.puz.slice(); let k = 0;
  for (let i = 0; i < 81 && k < 25; i++) if (loose[i]) { loose[i] = 0; k++; }
  check('book sudoku: missing givens are caught', B.sdVerify(loose, p.sol).some((x) => x.includes('more than one')));
  const wrong = p.sol.slice(); const i0 = p.puz.findIndex((d) => !d); const j0 = p.puz.findIndex((d, i) => !d && i > i0 && Math.floor(i / 9) === Math.floor(i0 / 9));
  [wrong[i0], wrong[j0]] = [wrong[j0], wrong[i0]];
  check('book sudoku: a wrong answer key is caught', B.sdVerify(p.puz, wrong).length > 0);

  const words = ['tulip', 'daisy', 'rose', 'seeds', 'spade', 'pot', 'potato', 'level'];
  const ws = B.makeWordSearch(words, 12, 'hard', 'w1');
  check('book word search: every word exactly once', B.wsVerify(ws).length === 0, B.wsVerify(ws).join('; '));
  check('book word search: a word inside another is left out', ws.failed.includes('POT') && !ws.placed.some((x) => x.w === 'POT'));
  check('book word search: same seed same grid', B.makeWordSearch(words, 12, 'hard', 'w1').grid.join('') === ws.grid.join(''));
  const dup = clone(ws); const w = dup.placed[0];
  // Write the first word a second time somewhere it does not overlap.
  outer: for (let r = 0; r < dup.size; r++) for (let c = 0; c + w.w.length <= dup.size; c++) {
    const cells = [...w.w].map((_, j) => r * dup.size + c + j);
    if (cells.some((x) => dup.placed.some((pl) => pl.cells.includes(x)))) continue;
    cells.forEach((x, j) => { dup.grid[x] = w.w[j]; });
    break outer;
  }
  check('book word search: a word found twice is caught', B.wsVerify(dup).some((x) => x.includes(`${w.w} is in the grid 2 times`)));
  check('book word search: a palindrome counts once', B.wsFind(('LEVEL' + 'X'.repeat(20)).split(''), 5, 'LEVEL').length === 1);

  for (const shape of ['square', 'circle']) for (const n of [8, 15, 25]) {
    const m = B.withSeed(`m-${shape}-${n}`, () => B.buildMaze(n, shape));
    check(`book maze ${shape} ${n}: one route, all reachable, solution walks`, B.mzVerify(m).length === 0, B.mzVerify(m).join('; '));
  }
  const m = B.withSeed('loop', () => B.buildMaze(10, 'square'));
  const shut = clone(m); shut.cell[shut.start].n = 1;
  check('book maze: a closed entrance is caught', B.mzVerify(shut).some((x) => x.includes('way in')));
  const loop = clone(m);
  const at = loop.cell.findIndex((c, i) => c.e && i % 10 < 9);
  loop.cell[at].e = 0; loop.cell[at + 1].w = 0;
  check('book maze: a second route is caught', B.mzVerify(loop).some((x) => x.includes('loop')));
}

// ---------- New Year stories ----------
{
  const more = MORE_STORIES['holiday/newyear'];
  for (const kind of ['openings', 'incidents', 'mishaps', 'endings']) {
    for (const part of more[kind]) {
      const r = checkStoryPart(kind, part);
      check(`new year ${kind} part follows the story rules`, r.ok, `${JSON.stringify(part).slice(0, 60)}: ${r.errors.join(' ')}`);
    }
  }
  const counts = [];
  const ids = new Set();
  for (let s = 0; s < (quick ? 16 : 40); s++) {
    const p = generatePuzzle({ difficulty: ['easy', 'medium', 'hard', 'expert'][s % 4], theme: 'holiday', topic: 'newyear', seed: `ny-${s}` });
    counts.push(p.story.wordCount);
    ids.add(p.story.paragraphs[0]);
  }
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  check('new year stories average 70+ words', avg >= 70, avg.toFixed(1));
  check('new year stories stay under 150 words', Math.max(...counts) < 150, String(Math.max(...counts)));
  check('new year openings vary', ids.size >= counts.length * 0.4, `${ids.size} of ${counts.length}`);
}


// ---------- story facts: sourced, rule-following, matched to the puzzle ----------
{
  let facts = 0;
  for (const [key, list] of Object.entries(STORY_FACTS)) {
    const [themeId, topicId] = key.split('/');
    const theme = THEMES.find((t) => t.id === themeId);
    const topic = theme && getTopics(themeId).find((t) => t.id === topicId);
    check(`facts ${key}: topic exists`, !!topic);
    if (!topic) continue;
    const sc = buildScenario(theme, topic);
    const labels = [...sc.categories.flatMap((c) => (c.items || []).map((x) => (typeof x === 'string' ? x : x.label || ''))), ...(sc.names || [])];
    for (const fact of list) {
      facts++;
      const problems = checkFact(fact, { labels, cats: sc.categories.map((c) => c.id) });
      check(`facts ${key}: follows the rules`, problems.length === 0, problems.join('; '));
      const others = getTopics(themeId).filter((t) => t.id !== topicId).map((t) => t.name.replace(/\s+(Day|Night|Ball|Party|Shower)$/i, ''));
      const named = others.filter((n) => new RegExp(`\\b${n}\\b`, 'i').test(fact.text));
      check(`facts ${key}: names no other ${themeId} topic`, named.length === 0, named.join(', '));
    }
    check(`facts ${key}: no repeated fact`, new Set(list.map((x) => x.text)).size === list.length);
  }
  check('facts: at least one hundred sourced facts', facts >= 100, String(facts));
  // Corrections from players: the first electric Christmas tree lights were
  // Edward Johnson's, Edison's business partner, not Edison's own (PZ-JVA3HSN5).
  check('facts: Edison is not credited with the first Christmas lights', !Object.values(STORY_FACTS).flat().some((x) => /Edison is credited/.test(x.text)));
  // A puppy, a duckling or an island cannot say thank you (PZ-9HPE7WGW).
  {
    const src = readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')).join('\n');
    const odd = [...src.matchAll(/prize: '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"))
      .filter((p) => /\b(pupp(y|ies)|pups?|dogs?|cats?|kittens?|ducklings?|birds?|island|horses?|ponies|pony|lambs?|calf|foals?)'s? (thanks|thank-you)$/i.test(p) || /\b(leader|keeper|owner) thanks\b/.test(p));
    check('stories: no animal or place gives thanks, and thanks reads right', odd.length === 0, odd.join('; '));
  }
  // Matched to the puzzle: a puzzle with a category gets a fact about it when there is one.
  const f = factFor('holiday/newyear', { cats: ['noise', 'arrive'], labels: [], seed: 'x' });
  check('facts: a fact about the puzzle\'s own category is chosen', f && f.about.includes('noise'));
  const g = factFor('holiday/newyear', { cats: ['arrive'], labels: [], seed: 'x' });
  check('facts: otherwise a fact for any puzzle of the topic', g && g.about.length === 0);
  check('facts: a fact naming a grid item is never chosen', !factFor('holiday/newyear', { cats: ['call'], labels: ['Kiritimati', 'Samoa'], seed: 'x' })?.text.match(/Kiritimati|Samoa/));
  // In real puzzles.
  let withFact = 0, n = 0;
  for (const themeId of ['holiday', 'occasion', 'seasons']) {
    for (const topic of getTopics(themeId)) {
      const p = generatePuzzle({ difficulty: 'medium', theme: themeId, topic: topic.id, seed: 'facts' });
      n++;
      if (!p.story.fact) continue;
      withFact++;
      const cats = p.categories.map((c) => c.id);
      const pool = STORY_FACTS[`${themeId}/${topic.id}`];
      const matching = pool.some((x) => x.about.some((a) => cats.includes(a)));
      check(`facts ${themeId}/${topic.id}: the fact is in the story`, p.story.text.includes(p.story.fact.text));
      if (matching) check(`facts ${themeId}/${topic.id}: the fact matches the puzzle`, pool.find((x) => x.text === p.story.fact.text).about.some((a) => cats.includes(a)));
      check(`facts ${themeId}/${topic.id}: story still under 150 words`, p.story.wordCount < 150);
    }
  }
  check('facts: most holiday, occasion and season stories carry a fact', withFact >= n * 0.75, `${withFact} of ${n}`);
  const plain = generatePuzzle({ difficulty: 'easy', theme: 'holiday', topic: 'newyear', seed: 'nofact', storyFacts: false });
  const same = generatePuzzle({ difficulty: 'easy', theme: 'holiday', topic: 'newyear', seed: 'nofact' });
  check('facts: storyFacts false leaves them out', !plain.story.fact);
  check('facts: a fact never changes the puzzle itself', JSON.stringify(plain.solution) === JSON.stringify(same.solution) && JSON.stringify(plain.clues) === JSON.stringify(same.clues) && plain.story.id === same.story.id);
  // The guard catches a story that names a grid item other than the answer.
  const { SPEC } = await ops('flg');
  const p = generatePuzzle({ difficulty: 'medium', theme: 'holiday', topic: 'newyear', seed: 'leak' });
  const other = p.categories.slice(1).filter((c) => !c.ordinal).flatMap((c) => c.items).find((it) => !p.story.goal.includes(it.label));
  if (other) {
    const leak = clone(p);
    leak.story.paragraphs[1] += ` Someone mentioned ${other.label}.`;
    leak.story.text = leak.story.paragraphs.join('\n\n');
    check('guard: a story naming another grid item is caught', verifyWith(SPEC, leak).problems.some((x) => x.includes('could be read as a clue')));
  }
}

// ---------- puzzle styles (timeline, seating) build through the guard ----------
{
  const { OPS } = await ops('flg');
  for (const mode of ['timeline', 'seating']) for (const difficulty of ['easy', 'hard']) {
    let p = null, err = '';
    try { p = OPS.generate({ difficulty, theme: 'sports', mode, seed: `style-${mode}-${difficulty}` }); } catch (e) { err = e.message; }
    check(`${mode} ${difficulty} builds and passes the guard`, p && p.verified && p.verified.ok && (p.verified.proofs || []).includes('steps'), err || JSON.stringify(p && p.verified));
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
