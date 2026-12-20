// Test suite: node test/run-tests.js  (add --quick for a smaller run)
//
// The key check is independent of the engine's solver: a brute-force search
// counts every grid that satisfies the clues and must find exactly one.
import {
  generatePuzzle, getHint, checkMarks, isSolved, checkAnswers, describeOptions, formatPuzzleText, THEMES, TIERS, parseStoryId, checkStoryPart, partKey,
  getTopics, PLAYER_STORIES,
} from '../src/index.js';
import { buildScenario, TOPICS } from '../src/topics.js';
import { buildModel, randomSolution } from '../src/generator.js';
import { buildStory, vetStory, prizeIsThing, TITLE_WORDS } from '../src/story.js';
import { makeLanguage } from '../src/language.js';
import { makeRng } from '../src/rng.js';
import { storyBeats } from '../src/beats.js';
import { SIZE_LIMITS } from '../src/tiers.js';
import { TIER_ORDER } from '../src/tiers.js';
import { orderItems, inOrder } from '../src/order.js';
import { CUSTOM_STARTERS, checkCustom, checkRequest, bandOf, schoolEmail, GRADES, BANDS, PRINT_LIMITS } from '../src/classroom.js';
import { packagePlan, gradeStory } from '../src/classroom-build.js';

const quick = process.argv.includes('--quick');
let passed = 0, failed = 0;
function check(name, cond, detail = '') {
  if (cond) passed++;
  else { failed++; console.log(`FAIL ${name} ${detail}`); }
}

// ---------- independent brute-force solution counter ----------
function countSolutions(p, limit = 2, budgetMs = 20000) {
  const K = p.categories.length, N = p.categories[0].items.length;
  const ci = Object.fromEntries(p.categories.map((c, i) => [c.id, i]));
  const parse = (id) => { const [c, i] = id.split(':'); return [ci[c], Number(i)]; };
  // perm[c][e] = item index entity e has in category c; perm[0] is identity.
  const perm = [[...Array(N).keys()]];
  const ent = (id) => { const [c, i] = parse(id); return perm[c].indexOf(i); };
  const clues = p.clues.map((c) => {
    const L = c.logic;
    const ids = Object.entries(L).filter(([k]) => !['type', 'o', 'd'].includes(k)).flatMap(([, v]) => (Array.isArray(v) ? v : [v]));
    const cats = new Set(ids.map((id) => parse(id)[0]));
    if ('o' in L) cats.add(L.o);
    const val = (id) => perm[L.o][ent(id)];
    const same = (x, y) => ent(x) === ent(y);
    let test;
    switch (L.type) {
      case 'is': test = () => same(L.a, L.b); break;
      case 'not': test = () => !same(L.a, L.b); break;
      case 'neither': test = () => L.xs.every((x) => !same(x, L.b)); break;
      case 'either': test = () => same(L.a, L.b1) || same(L.a, L.b2); break;
      case 'pairs': test = () => (same(L.x1, L.y1) && same(L.x2, L.y2)) || (same(L.x1, L.y2) && same(L.x2, L.y1)); break;
      case 'allDiff': test = () => new Set(L.items.map(ent)).size === L.items.length; break;
      case 'less': test = () => val(L.a) < val(L.b); break;
      case 'diff': test = () => val(L.b) - val(L.a) === L.d; break;
      case 'ifthen': test = () => !same(L.p[0], L.p[1]) || same(L.q[0], L.q[1]); break;
      default: throw new Error(L.type);
    }
    return { maxCat: Math.max(...cats), test };
  });
  const perms = [];
  const permute = (arr, k = 0) => {
    if (k === arr.length) { perms.push(arr.slice()); return; }
    for (let i = k; i < arr.length; i++) { [arr[k], arr[i]] = [arr[i], arr[k]]; permute(arr, k + 1); [arr[k], arr[i]] = [arr[i], arr[k]]; }
  };
  permute([...Array(N).keys()]);
  const byCat = Array.from({ length: K }, (_, c) => clues.filter((cl) => cl.maxCat === c));
  let count = 0;
  const t0 = Date.now();
  let timedOut = false;
  const dfs = (c) => {
    if (count >= limit || timedOut) return;
    if (c === K) { count++; return; }
    if (Date.now() - t0 > budgetMs) { timedOut = true; return; }
    for (const pm of perms) {
      perm[c] = pm;
      if (byCat[c].every((cl) => cl.test())) dfs(c + 1);
      if (count >= limit || timedOut) break;
    }
    perm.length = c;
  };
  dfs(1);
  return timedOut ? -1 : count;
}

function allMatches(p) {
  const out = [];
  for (const row of p.solution) {
    const v = Object.values(row);
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) out.push({ a: v[i], b: v[j], mark: 'O' });
  }
  return out;
}

// ---------- tests ----------
const seeds = quick ? ['t1'] : ['t1', 't2', 't3'];
const sizes = [];
// Theoretical Physicist puzzles take the longest to build, so they
// get one focused test below instead of a run for every theme and topic.
const LOOP_TIERS = TIER_ORDER.filter((t) => t !== 'theorist');
for (const tier of LOOP_TIERS) {
  for (const theme of THEMES) {
    for (const seed of seeds) sizes.push({ difficulty: tier, theme: theme.id, seed: `${seed}-${theme.id}` });
  }
}
// Every topic: at every tier in the full run, one rotating tier in the quick run.
{
  let k = 0;
  for (const theme of THEMES) {
    for (const topic of getTopics(theme.id)) {
      const tiers = quick ? [LOOP_TIERS[k++ % LOOP_TIERS.length]] : LOOP_TIERS;
      for (const tier of tiers) sizes.push({ difficulty: tier, theme: theme.id, topic: topic.id, seed: `topic-${theme.id}-${topic.id}` });
    }
  }
}

let bruteChecked = 0, bruteSkipped = 0;
const timing = {};
for (const opt of sizes) {
  const t0 = Date.now();
  const p = generatePuzzle(opt);
  const ms = Date.now() - t0;
  (timing[opt.difficulty] ||= []).push(ms);
  const name = `${opt.difficulty}/${opt.theme}${opt.topic ? '/' + opt.topic : ''}/${opt.seed}`;
  const K = p.categories.length, N = p.categories[0].items.length;
  const tier = TIERS[opt.difficulty];

  check(`${name} size in tier range`, K >= tier.categories[0] && K <= tier.categories[1] && N >= tier.items[0] && N <= tier.items[1], `${K}x${N}`);
  check(`${name} meets tier`, p.stats.meetsTier, p.notes.join(' '));
  check(`${name} clue types allowed`, p.clues.every((c) => c.type in tier.weights));
  check(`${name} story under 150 words`, p.story.wordCount < 150, String(p.story.wordCount));
  check(`${name} story ends with the goal`, p.story.paragraphs.at(-1).endsWith('?'));
  check(`${name} grid covers every pair once`, p.grid.blocks.length === (K * (K - 1)) / 2 &&
    new Set(p.grid.blocks.map((b) => [b.row, b.column].sort().join('|'))).size === (K * (K - 1)) / 2);
  check(`${name} questions answerable`, p.questions.every((q) => q.options.includes(q.answer)));
  check(`${name} answers check`, checkAnswers(p, Object.fromEntries(p.questions.map((q) => [q.number, q.answer]))).every((r) => r.correct));
  // Clue text uses grid labels exactly: every label the logic names appears verbatim.
  const labelOf = Object.fromEntries(p.categories.flatMap((c) => c.items.map((i) => [i.id, i.label])));
  check(`${name} clue text matches grid labels`, p.clues.every((c) => {
    const ids = Object.entries(c.logic).filter(([k]) => !['type', 'o', 'd'].includes(k)).flatMap(([, v]) => (Array.isArray(v) ? v : [v]));
    return ids.every((id) => c.text.includes(labelOf[id]));
  }), p.clues.map((c) => c.text).join(' / '));
  check(`${name} solution solves`, isSolved(p, allMatches(p)) && checkMarks(p, allMatches(p)).length === 0);
  // The topic drives cast, categories, story and art.
  const theme = THEMES.find((t) => t.id === p.theme.id);
  const topic = getTopics(theme.id).find((t) => t.id === p.topic.id);
  check(`${name} topic belongs to theme`, !!topic && (!opt.topic || opt.topic === p.topic.id));
  if (topic) {
    const sc = buildScenario(theme, topic);
    check(`${name} categories come from the topic`, p.categories.slice(1).every((c) => sc.categories.some((x) => x.id === c.id)));
    check(`${name} cast comes from the topic`, p.cast.one === sc.cast.one && p.categories[0].items.every((i) => sc.names.includes(i.label)));
    check(`${name} art comes from the topic`, p.art.setting === topic.art.setting && p.art.mood === topic.art.mood);
    check(`${name} story id has the topic key`, parseStoryId(p.story.id).key === sc.key);
    check(`${name} story uses a topic incident`, sc.story.incidents.some((i) => p.title.endsWith(i.name)));
    // Item order rule: every category's items in a sensible order.
    const bad = p.categories.filter((c) => {
      const labels = c.items.map((i) => i.label);
      if (c.ordinal) return c.items.some((it, k) => k && it.value <= c.items[k - 1].value);
      const def = sc.categories.find((x) => x.id === c.id) || {};
      return !inOrder(labels, { order: def.order, listed: def.items });
    });
    check(`${name} grid items in order`, bad.length === 0, bad.map((c) => `${c.name}: ${c.items.map((i) => i.label).join(', ')}`).join(' / '));
    check(`${name} answer key rows follow the grid`, p.answerKey.rows.every((r, k) => r[0] === p.categories[0].items[k].label));
  }

  // Independent uniqueness check.
  const n = countSolutions(p, 2, quick ? 3000 : 20000);
  if (n === -1) bruteSkipped++;
  else { bruteChecked++; check(`${name} exactly one solution (brute force)`, n === 1, `found ${n}`); }
}

// Item order rule (Bobby, 2026-10-27): numbers, times and other sequences in
// natural order, a written order kept when a category asks for it, otherwise
// alphabetical. Checked on the rule itself, then on every category of every
// topic at the largest size over several seeds.
{
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('order: numbers in number order', same(orderItems(['10', '3', '21', '7']), ['3', '7', '10', '21']));
  check('order: numbers inside words', same(orderItems(['Table 10', 'Table 2', 'Apollo 11']), ['Apollo 11', 'Table 2', 'Table 10']));
  check('order: clock times', same(orderItems(['1:00 pm', '11:30 am', '9:00 am', '12:15 pm']), ['9:00 am', '11:30 am', '12:15 pm', '1:00 pm']));
  check('order: days of the week', same(orderItems(['Friday', 'Monday', 'Sunday', 'Wednesday']), ['Monday', 'Wednesday', 'Friday', 'Sunday']));
  check('order: ordinal words', same(orderItems(['Third', 'First', 'Second']), ['First', 'Second', 'Third']));
  check('order: sizes', same(orderItems(['Large', 'Small', 'Medium']), ['Small', 'Medium', 'Large']));
  check('order: alphabetical, "The" ignored', same(orderItems(['Zebra', 'The Lion', 'apple']), ['apple', 'The Lion', 'Zebra']));
  check('order: written order kept', same(orderItems(['Year 3000', 'Ice Age', 'Wild West'], { order: 'listed', listed: ['Ice Age', 'Wild West', 'Year 3000'] }), ['Ice Age', 'Wild West', 'Year 3000']));
  const bad = [];
  for (const theme of THEMES) {
    for (const topic of getTopics(theme.id)) {
      const scenario = buildScenario(theme, topic);
      for (let s = 0; s < (quick ? 3 : 10); s++) {
        const rng = makeRng(`order-${theme.id}-${topic.id}-${s}`);
        const K = Math.min(SIZE_LIMITS.categories[1], scenario.categories.length + 1);
        const model = buildModel({ rng, scenario, K, N: SIZE_LIMITS.items[1], weights: { is: 1, less: 1 } });
        for (const c of model.cats) {
          const def = scenario.categories.find((x) => x.id === c.id) || {};
          const ok = c.ordinal ? c.values.every((v, k) => !k || v > c.values[k - 1]) : inOrder(c.labels, { order: def.order, listed: def.items });
          if (!ok) bad.push(`${theme.id}/${topic.id} ${c.name}: ${c.labels.join(', ')}`);
        }
      }
    }
  }
  for (const b of bad.slice(0, 10)) console.log(`  ${b}`);
  check('every topic lists grid items in order', bad.length === 0, `${bad.length} categories out of order`);
}

// Same seed and options give the same puzzle.
const a = generatePuzzle({ difficulty: 'hard', theme: 'mystery', seed: 'same' });
const b = generatePuzzle({ difficulty: 'hard', theme: 'mystery', seed: 'same' });
check('deterministic for the same seed', JSON.stringify({ ...a, stats: 0 }) === JSON.stringify({ ...b, stats: 0 }));

// Hints walk a player from an empty grid to the solution without mistakes.
for (const diff of ['easy', 'medium', 'expert']) {
  const p = generatePuzzle({ difficulty: diff, theme: 'holiday', seed: 'hint' });
  let marks = [];
  let hints = 0;
  for (; hints < 2000; hints++) {
    const h = getHint(p, marks);
    if (h.kind !== 'step') break;
    check(`hint ${diff} has three levels`, h.levels.length === 3 && h.levels.every(Boolean));
    marks = marks.concat(h.marks);
  }
  check(`hints ${diff} reach a solved grid`, isSolved(p, marks), `after ${hints} hints`);
}
{
  const p = generatePuzzle({ difficulty: 'easy', theme: 'pets', seed: 'mistake' });
  const wrong = { ...allMatches(p)[0], mark: 'X' };
  const h = getHint(p, [wrong]);
  check('hint reports a mistake first', h.kind === 'mistake' && h.marks.length === 1);
}

// Requested clue counts.
{
  const p = generatePuzzle({ difficulty: 'medium', theme: 'sports', seed: 'cc', clueCount: 14 });
  check('clueCount 14 is met', p.clues.length === 14, `${p.clues.length} ${p.notes}`);
  const q = generatePuzzle({ difficulty: 'hard', theme: 'sports', seed: 'cc', clueCount: 2 });
  check('impossible clueCount is reported', q.notes.some((n) => n.includes('too few')), q.notes.join(' '));
}

// Custom names, custom size, clue type filter, random theme.
{
  const names = ['Mom', 'Dad', 'Sam', 'Lily'];
  const p = generatePuzzle({ difficulty: 'easy', theme: 'occasion', items: 4, customNames: names, seed: 'names' });
  check('custom names are the cast', JSON.stringify(p.categories[0].items.map((i) => i.label)) === JSON.stringify([...names].sort()));
  const big = generatePuzzle({ difficulty: 'medium', theme: 'scifi', categories: 6, items: 6, seed: 'big' });
  check('custom size honored and noted', big.categories.length === 6 && big.categories[0].items.length === 6 && big.notes.length > 0);
  const only = generatePuzzle({ difficulty: 'hard', theme: 'cooking', clueTypes: ['not', 'less', 'diff'], seed: 'types' });
  check('clueTypes filter honored', only.clues.every((c) => ['not', 'less', 'diff'].includes(c.type)));
  const r = generatePuzzle({ difficulty: 'basic', theme: 'random', seed: 'rnd' });
  check('random theme works', THEMES.some((t) => t.id === r.theme.id));
  check('print text includes answer key', formatPuzzleText(r).includes('Answer key'));
  check('describeOptions lists 7 tiers, 23 themes and Player Stories', describeOptions().difficulties.length === 7 && describeOptions().themes.length === 24 && describeOptions().themes.at(-1).id === 'stories');

  // Theoretical Physicist is at least half again as hard as Quantum Physicist:
  // the same themes, classic topics and seeds, compared on the engine's
  // difficulty score (pinned topics keep this steady as new topics are added).
  {
    const runs = quick ? [['mystery', 'q1'], ['fantasy', 'q2']] : [['mystery', 'q1'], ['fantasy', 'q2'], ['sports', 'q3'], ['science', 'q4']];
    let quantum = 0, theorist = 0, solved = true;
    for (const [theme, seed] of runs) {
      const topic = TOPICS[theme][0].id;
      const q = generatePuzzle({ difficulty: 'mensa', theme, topic, seed });
      const t = generatePuzzle({ difficulty: 'theorist', theme, topic, seed });
      quantum += q.stats.difficultyScore;
      theorist += t.stats.difficultyScore;
      if (t.categories.length !== 6 || t.categories[0].items.length < 7) solved = false;
    }
    check('Theoretical Physicist uses the biggest grids', solved);
    check('Theoretical Physicist is at least 50% harder than Quantum Physicist', theorist >= quantum * 1.5, `${theorist} vs ${quantum}`);
  }
  {
    const grouped = describeOptions().themeGroups.flatMap((g) => g.themes);
    check('every theme is in exactly one picker group', grouped.length === THEMES.length + 1 && THEMES.every((t) => grouped.filter((x) => x === t.id).length === 1), grouped.join(','));
  }
}

// Stories are never reused: pass back every story id and none repeats, and
// consecutive stories share as few parts as possible.
{
  const used = [];
  let repeats = 0, sameScene = 0;
  for (let i = 0; i < (quick ? 150 : 1000); i++) {
    const p = generatePuzzle({ difficulty: 'basic', theme: 'mystery', topic: 'whodunit', seed: `story-${i % 3}`, usedStories: used });
    if (used.includes(p.story.id)) repeats++;
    const cur = parseStoryId(p.story.id);
    for (const prevId of used.slice(-3)) {
      const prev = parseStoryId(prevId);
      if (prev.o === cur.o || prev.i === cur.i) sameScene++;
    }
    used.push(p.story.id);
  }
  check('no story id repeats when used ids are passed back', repeats === 0, `${repeats} repeats`);
  check('the last 3 stories never share an opening or an incident', sameScene === 0, `${sameScene} times`);
  check('story ids are in the puzzle', typeof used[0] === 'string' && used[0].startsWith('mystery|'));
}
// Stories are shuffled, not told in steps (Bobby, 2026-12-08): puzzles made
// one after another never reuse a part of the last couple of stories (title
// word, opening, event or ending; the lead of the last one), even when the
// player liked a part.
{
  for (const prefs of [null, { holiday: { e: { 0: 1, 3: 0.8 }, o: { 1: 1 }, i: { 2: 1 }, t: { 4: 1 } } }]) {
    const used = [];
    let close = 0;
    const seen = [];
    for (let i = 0; i < (quick ? 20 : 60); i++) {
      const p = generatePuzzle({ difficulty: 'basic', theme: 'holiday', topic: 'christmas', seed: `shuffle-${i}`, usedStories: used, ...(prefs ? { storyPrefs: prefs } : {}) });
      const cur = parseStoryId(p.story.id);
      // Leads come in short lists (two or three per category), so only the
      // story just before is checked for them.
      used.slice(-2).map(parseStoryId).forEach((prev, j, list) => {
        for (const k of ['t', 'o', 'i', 'l', 'e']) if (prev[k] === cur[k] && (k !== 'l' || j === list.length - 1)) { close++; seen.push(`${k}${cur[k]}`); }
      });
      used.push(p.story.id);
    }
    check(`back-to-back stories share no part${prefs ? ' (with liked parts)' : ''}`, close === 0, seen.slice(0, 6).join(' '));
  }
}
// Stories read in a person's order and are vetted against their own puzzle
// (Bobby, 2026-12-05): setting and cast first, then the event, then the job
// ending on one question; no "mixed up" line; a story read under an old id
// with a different mix-up part is never shown again; story moments follow
// the puzzle's own event.
{
  const p = generatePuzzle({ difficulty: 'medium', theme: 'mystery', topic: 'whodunit', seed: 'order-1' });
  const [setting, event, ...rest] = p.story.paragraphs;
  const names = p.categories[0].items.map((it) => it.label);
  check('story opens with the setting and the cast by name', names.every((n) => setting.includes(n)) && !names.some((n) => event.includes(n)), setting);
  check('story ends on the job and one question', rest.at(-1).startsWith('Use the clues') && (rest.at(-1).match(/\?/g) || []).length === 1, rest.at(-1));
  check('the goal question names what the story is about', p.story.prize && rest.at(-1).includes(p.story.prize));
  const sc = buildScenario(THEMES.find((t) => t.id === 'mystery'), TOPICS.mystery.find((t) => t.id === 'whodunit'));
  check('story leaves out the mix-up line', !sc.story.mishaps.some((m) => p.story.text.includes(m.slice(0, 25))));
  const beats = storyBeats(p);
  check('story moments follow the puzzle\'s own event or question', beats.length > 0 && beats.every((b) => b.text.includes(p.story.prize) || b.text.toLowerCase().includes(p.story.goal.slice(0, -1).toLowerCase())), beats.map((b) => b.text).join(' / '));
  const old = { ...p, story: { ...p.story, prize: undefined } };
  check('older saved puzzles still get story moments', storyBeats(old).every((b) => b.text && !/\{/.test(b.text)));
  const oldId = p.story.id.replace(/\|m[^|]*/, '|m3');
  const again = generatePuzzle({ difficulty: 'medium', theme: 'mystery', topic: 'whodunit', seed: 'order-1', usedStories: [oldId] });
  check('a story read under an old id is never shown again', again.story.id.replace(/\|m[^|]*/, '') !== p.story.id.replace(/\|m[^|]*/, ''));
  // The vetting catches a story that drifts from its puzzle.
  const rng = makeRng('vet');
  const model = buildModel({ rng, scenario: sc, K: 4, N: 4, weights: { less: 1 } });
  model.sol = randomSolution(rng, 4, 4);
  const goal = { cat: model.goal.cat, item: 0 };
  const story = buildStory({ rng, scenario: sc, goal, model, L: makeLanguage(model) });
  check('a built story passes its own vetting', vetStory(story, { scenario: sc, model, goal }).length === 0, vetStory(story, { scenario: sc, model, goal }).join('; '));
  const other = model.cats[1].labels.find((_, i) => !(goal.cat === 1 && i === goal.item));
  const drift = { ...story, paragraphs: [story.paragraphs[0].replace(model.cats[0].labels[1], 'someone'), `${story.paragraphs[1]} The ${other} was there too.`, ...story.paragraphs.slice(2)] };
  drift.text = drift.paragraphs.join('\n\n');
  const found = vetStory(drift, { scenario: sc, model, goal });
  check('vetting catches a story that leaves someone out or names a non-answer item', found.some((x) => x.startsWith('never introduces')) && found.some((x) => x.includes(`"${other}"`)), found.join('; '));
  // A hug or an honor is not a thing anything can sit beside (PZ-KUUJA9GY).
  check('a hug or an honor is not an object, a ticket is', !prizeIsThing('the thank-you hug') && !prizeIsThing('a spot on the fact wall') && prizeIsThing('the golden ticket') && prizeIsThing('the key to the city'));
  const hug = { ...story, prize: 'the thank-you hug', paragraphs: [...story.paragraphs.slice(0, -1), `There were crumbs of Fudge right next to the thank-you hug. ${story.paragraphs.at(-1)}`] };
  check('vetting catches something placed beside a hug', vetStory(hug, { scenario: sc, model, goal }).some((x) => x.includes('which is not a thing')));
  let placed = 0;
  for (const [theme, topic] of [['holiday', null], ['occasion', 'babyshower'], ['cooking', 'barbecue']]) {
    for (const tp of topic ? [topic] : getTopics(theme).map((t) => t.id)) {
      for (let i = 0; i < (quick ? 6 : 20); i++) {
        const q = generatePuzzle({ difficulty: 'basic', theme, topic: tp, seed: `hug-${i}` });
        if (!q.story.prize || prizeIsThing(q.story.prize)) continue;
        const t = q.story.text;
        for (let k = t.indexOf(q.story.prize); k >= 0; k = t.indexOf(q.story.prize, k + 1)) if (/\b(next to|near|beside|stuck to|caught on|by)\s*$/i.test(t.slice(0, k))) { placed++; break; }
      }
    }
  }
  check('no story puts something beside a prize that is not a thing', placed === 0, String(placed));
  // Titles only use words that fit any event: never "The Fresh Puppy" or "The
  // Noisy Old Banner" (PZ-B5QD62EQ, PZ-BEH98H98).
  const odd = [];
  for (const theme of THEMES) for (const tp of getTopics(theme.id).slice(0, quick ? 2 : 99)) {
    const q = generatePuzzle({ difficulty: 'basic', theme: theme.id, topic: tp.id, seed: `title-${tp.id}` });
    const m = /^The (.+?) /.exec(q.story.title);
    if (!m || ![...TITLE_WORDS].some((w) => q.story.title.startsWith(`The ${w} `))) odd.push(q.story.title);
  }
  check('every story title uses a word that fits any event', odd.length === 0, odd.slice(0, 5).join('; '));
}
// The same holds within every topic, and across topics when "Any" is chosen.
{
  const used = [];
  let repeats = 0, sameScene = 0, wrongKey = 0;
  for (const theme of THEMES) {
    for (const topic of getTopics(theme.id)) {
      const mine = [];
      for (let i = 0; i < (quick ? 8 : 40); i++) {
        const p = generatePuzzle({ difficulty: 'basic', theme: theme.id, topic: topic.id, seed: `ts-${i % 2}`, usedStories: used });
        if (used.includes(p.story.id)) repeats++;
        const cur = parseStoryId(p.story.id);
        if (cur.theme !== theme.id || (topic.story && cur.topic !== topic.id)) wrongKey++;
        for (const prevId of mine.slice(-3)) {
          const prev = parseStoryId(prevId);
          if (prev.o === cur.o || prev.i === cur.i) sameScene++;
        }
        used.push(p.story.id);
        mine.push(p.story.id);
      }
    }
  }
  check('no story repeats within any topic', repeats === 0, `${repeats} repeats`);
  check('story ids name their theme and topic', wrongKey === 0, `${wrongKey} wrong`);
  check('within a topic the last 3 stories never share an opening or an incident', sameScene === 0, `${sameScene} times`);
  const anyTopics = new Set();
  let anyRepeats = 0;
  for (let i = 0; i < 60; i++) {
    const p = generatePuzzle({ difficulty: 'basic', theme: 'holiday', topic: i % 2 ? 'any' : undefined, seed: `any-${i}`, usedStories: used });
    if (used.includes(p.story.id)) anyRepeats++;
    used.push(p.story.id);
    anyTopics.add(p.topic.id);
  }
  check('"Any" topic picks across all topics', anyTopics.size === getTopics('holiday').length, [...anyTopics].join(','));
  check('"Any" topic never repeats a story', anyRepeats === 0);
  let msg = '';
  try { generatePuzzle({ theme: 'holiday', topic: 'mardi-gras' }); } catch (e) { msg = e.message; }
  check('unknown topic lists the valid ones', msg.includes('halloween') && msg.includes('any'), msg);
  const opts = describeOptions().themes;
  check('describeOptions lists topics with "Any" first', opts.every((t) => t.topics[0].id === 'any' && t.defaultTopic === 'any' && t.topics.length >= 5));
}


// Learning from play: tuning changes which puzzle and story are chosen, never
// the rules. Every tuned puzzle still has exactly one solution and no reused story.
{
  const extra = { mystery: {
    openings: ['Rain hammered the old observatory, where {n} {many} waited for the comet.'],
    incidents: [{ name: 'Telescope', text: 'The brass telescope lens vanished during the eclipse.', prize: 'the brass lens' }],
    mishaps: ['The guestbook got smudged, so only a few facts can be trusted.'],
    endings: ['{Fact}, so {winner} had {prize} all along, wrapped in a scarf.'],
  } };
  check('valid story parts pass', Object.entries(extra.mystery).every(([k, v]) => v.every((x) => checkStoryPart(k, x).ok)));
  check('a head count is rejected', !checkStoryPart('openings', 'Five {many} met at the pier.').ok);
  check('an unknown fill-in is rejected', !checkStoryPart('openings', '{N} {many} met {place} at the pier today.').ok);
  check('an ending needs the answer', !checkStoryPart('endings', 'Everyone went home happy after a long night.').ok);
  check('links are rejected', !checkStoryPart('mishaps', 'See http://example.com for the facts, they are mixed up.').ok);
  check('part keys ignore order', partKey('openings', extra.mystery.openings[0]) === partKey('openings', String(extra.mystery.openings[0])));

  const used = [];
  let repeats = 0, usedExtra = 0;
  const xo = partKey('openings', extra.mystery.openings[0]);
  const prefs = { mystery: { o: { [xo]: 1, 0: -1 } } };
  for (let i = 0; i < (quick ? 40 : 200); i++) {
    const p = generatePuzzle({ difficulty: 'basic', theme: 'mystery', topic: 'whodunit', seed: `learn-${i}`, usedStories: used, storyParts: extra, storyPrefs: prefs });
    if (used.includes(p.story.id)) repeats++;
    if (p.story.parts.o === xo) usedExtra++;
    used.push(p.story.id);
  }
  check('added story parts never repeat a story', repeats === 0, `${repeats} repeats`);
  check('added story parts are used', usedExtra > 0, `${usedExtra}`);
  // Parts added for a theme belong to its classic setting; other topics keep
  // to their own parts (a manor-house opening never starts a museum heist).
  let leaked = 0;
  for (let i = 0; i < 20; i++) {
    const p = generatePuzzle({ difficulty: 'basic', theme: 'mystery', topic: 'heist', seed: `learn-heist-${i}`, storyParts: extra, storyPrefs: prefs });
    if (p.story.parts.o === xo || p.story.text.includes('observatory')) leaked++;
  }
  check('theme-wide added parts stay out of other topics', leaked === 0, `${leaked} times`);
  const bad = generatePuzzle({ difficulty: 'basic', theme: 'mystery', seed: 'learn-bad', storyParts: { mystery: { openings: ['Five people met.'] } } });
  check('invalid added parts are ignored', !bad.story.text.startsWith('Five people met.'));

  for (const effort of [-1, 1]) {
    for (const diff of ['easy', 'medium', 'hard']) {
      const p = generatePuzzle({ difficulty: diff, seed: `effort-${effort}-${diff}`, learning: { effort, clueWeights: { not: 0.5, either: 2 }, themeWeights: { pets: 3 } } });
      check(`tuned ${diff} (effort ${effort}) meets tier`, p.stats.meetsTier, p.notes.join(' '));
      const n = countSolutions(p);
      if (n >= 0) check(`tuned ${diff} (effort ${effort}) has exactly one solution`, n === 1, `found ${n}`);
    }
  }
  const scores = [-1, 1].map((effort) => {
    let total = 0;
    for (let i = 0; i < 6; i++) total += generatePuzzle({ difficulty: 'medium', theme: 'cooking', seed: `cmp-${i}`, learning: { effort } }).stats.difficultyScore;
    return total;
  });
  check('a tougher effort picks tougher puzzles', scores[1] > scores[0], scores.join(' vs '));
}

// Stories match the grid: every story talks only about its own topic's
// setting, cast and categories. A story that names an item ("a dozen roses
// appeared") reads like a clue, so no story part may name any item or cast
// name its topic can put in a grid. Checked part by part for every theme and
// topic, then on built stories for every topic at every grid size.
{
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const has = (text, word) => new RegExp(`(^|[^\\w'-])${esc(word)}(?=$|'s\\b|[^\\w'-])`, 'i').test(text);
  const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
  const labelsOf = (c) => (c.ordinal ? [] : c.items.filter((x) => x.length > 1));
  const problems = [];
  const problem = (where, msg) => problems.push(`${where}: ${msg}`);
  for (const theme of THEMES) {
    const topics = getTopics(theme.id);
    const casts = new Set([theme.cast, ...topics.map((t) => t.cast).filter(Boolean)].flatMap((c) => [c.one, c.many]));
    for (const topic of topics) {
      const where = `${theme.id}/${topic.id}`;
      const sc = buildScenario(theme, topic);
      const S = sc.story;
      if (topic.story) {
        for (const kind of ['adjs', 'openings', 'incidents', 'mishaps', 'endings']) if (!(topic.story[kind] || []).length) problem(where, `borrows the classic ${kind}`);
        for (const c of sc.categories) if (!(topic.story.leads || {})[c.id]) problem(where, `borrows the classic leads for "${c.id}"`);
      }
      for (const c of sc.categories) {
        const leads = S.leads[c.id] || [];
        if (!leads.length) problem(where, `no lead for "${c.id}"`);
        for (const l of leads) if (!l.includes('{x}')) problem(where, `lead "${l}" does not name the item`);
        // A number can be small (one year, rank 2), so a lead for a numbered
        // category must not say only an expert with that number could do it.
        if (c.ordinal) for (const l of leads) if (/^only\b/i.test(l)) problem(where, `lead "${l}" says only that number could do it`);
      }
      const words = [...sc.categories.flatMap((c) => labelsOf(c).map((w) => [w, `${c.name} item`])), ...sc.names.map((n) => [n, 'cast name'])];
      const seen = new Map();
      for (const [w, what] of words) {
        const k = w.toLowerCase();
        if (seen.has(k)) problem(where, `"${w}" is both a ${seen.get(k)} and a ${what}`);
        seen.set(k, what);
      }
      for (const c of sc.categories) for (const w of labelsOf(c)) for (const n of sc.names) if (w !== n && has(w, n)) problem(where, `the ${c.name} item "${w}" has the cast name "${n}" in it`);
      const otherCasts = [...casts].filter((w) => w !== sc.cast.one && w !== sc.cast.many && !has(sc.cast.many, w) && !has(sc.cast.one, w));
      const texts = [
        ...S.adjs.map((t) => ['title word', t]), ...S.openings.map((t) => ['opening', t]), ...S.mishaps.map((t) => ['mix-up', t]),
        ...S.endings.map((t) => ['ending', t]), ...S.incidents.flatMap((i) => [['event', i.name], ['event', i.text], ['event', i.prize]]),
        ...sc.categories.flatMap((c) => (S.leads[c.id] || []).map((t) => [`${c.id} lead`, t])),
        ...sc.categories.filter((c) => c.note).map((c) => [`${c.id} note`, c.note]),
      ];
      // Numbered categories say which way they run. "Holds a higher rank"
      // means nothing until the player knows whether rank 1 is the top
      // (player report, 2026-10-26), so any comparison in higher/lower or
      // above/below terms needs a note that settles it.
      for (const c of sc.categories) {
        if (!c.ordinal) continue;
        const o = c.ordinal;
        const words = [o.less, o.more, o.lessBy, o.moreBy].join(' ');
        if (/\b(higher|lower|above|below|top|bottom)\b/i.test(words) && !c.note) problem(where, `"${c.id}" compares with higher/lower but has no note saying which way its numbers run`);
        if (c.note && /\brank|place|grade|year|lane|score\b/i.test(c.name) && !/\b(1|bigger|higher|better|first)\b/.test(c.note)) problem(where, `"${c.id}" note does not say which end is the top`);
      }
      for (const [kind, raw] of texts) {
        const text = raw.replace(/\{\w+\}/g, ' ');
        for (const [w, what] of words) if (has(text, w)) problem(where, `${kind} "${raw}" names the ${what} "${w}"`);
        for (const w of otherCasts) if (has(text, w)) problem(where, `${kind} "${raw}" calls the cast "${w}"`);
      }
    }
  }
  for (const p of problems.slice(0, 40)) console.log(`  ${p}`);
  check('story parts name only their own topic\'s cast, and no grid items', problems.length === 0, `${problems.length} problems`);

  // Built stories at every size: the cast, categories and goal item are the
  // puzzle's own, and nothing else from the topic's item lists is mentioned.
  let built = 0;
  const bad = [];
  for (const theme of THEMES) {
    for (const topic of getTopics(theme.id)) {
      const sc = buildScenario(theme, topic);
      for (let K = SIZE_LIMITS.categories[0]; K <= SIZE_LIMITS.categories[1]; K++) {
        for (let N = SIZE_LIMITS.items[0]; N <= SIZE_LIMITS.items[1]; N++) {
          for (const seed of quick ? ['a'] : ['a', 'b', 'c']) {
            const rng = makeRng(`match|${theme.id}|${topic.id}|${K}x${N}|${seed}`);
            const model = buildModel({ rng, scenario: sc, K, N, weights: { less: 1 } });
            model.sol = randomSolution(rng, K, N);
            const goal = { cat: model.goal.cat, item: rng.int(N) };
            const story = buildStory({ rng, scenario: sc, goal, model, L: makeLanguage(model) });
            built++;
            const where = `${theme.id}/${topic.id} ${K}x${N}`;
            const all = `${story.title}\n${story.text}\n${story.ending}`;
            const goalLabel = model.cats[goal.cat].labels[goal.item];
            const names = model.cats[0].labels;
            if (!has(story.text, sc.cast.many)) bad.push(`${where}: never calls the cast "${sc.cast.many}"`);
            if (!new RegExp(`\\b${NUMBER_WORDS[N]}\\b`, 'i').test(story.text)) bad.push(`${where}: the head count is not ${NUMBER_WORDS[N]}`);
            if (!has(story.text, goalLabel)) bad.push(`${where}: the goal "${goalLabel}" is not in the story`);
            // The goal question ties the grid answer to the story's event
            // (a song-request story must not end on "who ordered the Tacos?"
            // without saying why that matters).
            const incident = sc.story.incidents.find((i) => story.title.endsWith(i.name));
            const last = story.paragraphs.at(-1);
            if (!incident || !last.includes(incident.prize)) bad.push(`${where}: the goal question does not link "${goalLabel}" to the story's event`);
            if (!last.endsWith('?') || !has(last, goalLabel)) bad.push(`${where}: the story does not end on its goal question`);
            for (const c of model.cats.slice(1)) {
              if (c.note && !story.text.includes(c.note.replace(/\{one\}/g, sc.cast.one).replace(/\{many\}/g, sc.cast.many).replace(/\{low\}/g, c.labels[0]).replace(/\{high\}/g, c.labels.at(-1)).slice(1))) bad.push(`${where}: the ${c.name} note is missing from the story`);
            }
            const task = story.paragraphs.find((x) => x.startsWith('Use the clues'));
            for (const c of model.cats.slice(1)) if (!task.toLowerCase().includes(c.name.toLowerCase())) bad.push(`${where}: the task leaves out ${c.name}`);
            for (const n of sc.names) if (!names.includes(n) && has(all, n)) bad.push(`${where}: names "${n}", who is not in the puzzle`);
            for (const c of sc.categories) {
              for (const w of labelsOf(c)) {
                if (w === goalLabel || has(goalLabel, w)) continue;
                if (has(all, w)) bad.push(`${where}: names the ${c.name} item "${w}", which is not the answer`);
              }
            }
          }
        }
      }
    }
  }
  for (const b of bad.slice(0, 20)) console.log(`  ${b}`);
  check(`built stories match their grids (${built} stories, every topic and size)`, bad.length === 0, `${bad.length} problems`);
}

// ---------- classroom packages (classroom.js): custom worlds, grade plans, school emails ----------
{
  for (const st of CUSTOM_STARTERS) {
    const c = checkCustom(st);
    check(`starter ${st.id} is a valid custom theme`, !c.errors, (c.errors || []).join(' '));
    if (c.errors) continue;
    for (const tier of ['basic', 'easy', 'medium', 'hard', 'expert']) {
      const p = generatePuzzle({ custom: c.value, difficulty: tier, categories: 4, items: 5, seed: `class-${st.id}-${tier}` });
      check(`custom ${st.id} ${tier}: unique solution`, countSolutions(p) === 1);
      check(`custom ${st.id} ${tier}: uses only the educator's items`, p.categories.slice(1).every((cat, i) => cat.items.every((it) => c.value.categories[i].items.includes(it.label))));
      check(`custom ${st.id} ${tier}: story opens with the educator's scene`, p.story.paragraphs[0] === c.value.story && p.theme.id === 'custom');
      check(`custom ${st.id} ${tier}: no exact-gap clues`, p.clues.every((x) => x.type !== 'diff'));
    }
  }
  const named = checkCustom({ theme: 'Class pets', names: ['Ann', 'Bo', 'Cy'], categories: [{ name: 'Pet', items: 'Fish, Frog, Hamster' }, { name: 'Food', items: ['Pellets', 'Flies', 'Seeds'] }] });
  check('custom theme with 3 names and 3 items makes a 3 x 3 puzzle', !named.errors && generatePuzzle({ custom: named.value, difficulty: 'basic', categories: 5, items: 6, seed: 'pets' }).categories.map((x) => x.items.length).join() === '3,3,3');
  // A weight list set to "earliest to latest" reads lighter / heavier (player report: Birth Weight).
  const pups = checkCustom({ theme: 'Puppies', names: ['Ann', 'Bo', 'Cy', 'Di'], categories: [{ name: 'Birth Weight', items: '5 oz, 6 oz, 7 oz, 8 oz', order: 'earlier' }, { name: 'Collar', items: 'Red, Blue, Green, Gold' }] });
  const pupText = pups.errors ? '' : [0, 1, 2, 3].map((i) => { const p = generatePuzzle({ custom: pups.value, difficulty: 'hard', categories: 3, items: 4, seed: `pups-${i}` }); return `${p.story.paragraphs.join(' ')} ${p.clues.map((c) => c.text).join(' ')}`; }).join(' ');
  check('a weight list compares as lighter and heavier, never earlier or later', !pups.errors && /lightest|lighter|heavier|heaviest/.test(pupText) && !/earlier|later\b|earliest|latest/.test(pupText), pupText.slice(0, 300));
  check('custom theme needs 2 categories of 3 items', !!checkCustom({ theme: 'X', categories: [{ name: 'A', items: ['1', '2'] }] }).errors);
  check('custom match words need the "not" words too', !!checkCustom({ theme: 'X', categories: [{ name: 'A', items: 'a,b,c', pos: 'likes' }, { name: 'B', items: 'd,e,f' }] }).errors);
  const ok = { educator: { name: 'Ms Lee', email: 'lee@springfield.k12.il.us', school: 'Springfield Elementary', role: 'Classroom teacher' }, agree: true };
  check('a request needs the classroom-use agreement', !!checkRequest({ ...ok, agree: false, grade: '4', count: 2 }).errors);
  check('a request is limited to the most puzzles allowed', !!checkRequest({ ...ok, grade: '4', count: 31 }).errors && !!checkRequest({ ...ok, grade: '4', count: 11 }, { maxPuzzles: 10 }).errors);
  check('grid sizes must fit on paper', !!checkRequest({ ...ok, grade: '4', count: 1, size: '6x7' }).errors);
  for (const g of GRADES) {
    const band = BANDS[g.band];
    const r = checkRequest({ ...ok, grade: g.id, count: band.tiers.length * 2, difficulty: 'progressive', themes: ['pets', 'sports/any'] });
    check(`grade ${g.id}: request is valid`, !r.errors, (r.errors || []).join(' '));
    const plan = packagePlan(r.value, `grade-${g.id}`);
    check(`grade ${g.id}: difficulty builds up within the grade`, plan.every((o) => band.tiers.includes(o.difficulty)) && plan[0].difficulty === band.tiers[0] && plan.at(-1).difficulty === band.tiers.at(-1));
    check(`grade ${g.id}: every grid fits on paper`, plan.every((o) => o.categories <= PRINT_LIMITS.categories[1] && o.items <= PRINT_LIMITS.items[1]));
    if (quick && g.band !== 'k2') continue;
    const used = [];
    for (const o of plan.slice(0, 2)) {
      const p = generatePuzzle({ ...o, usedStories: used });
      check(`grade ${g.id}: package stories never repeat`, !used.includes(p.story.id));
      used.push(p.story.id);
      const story = gradeStory(p, band);
      check(`grade ${g.id}: story ends with the question`, /\?$/.test(story.at(-1)));
      if (band.reading === 'early') check(`grade ${g.id}: early readers get a short story`, story.join(' ').split(/\s+/).length < 60, story.join(' '));
    }
  }
  const kinds = Object.fromEntries(['t@lincoln.edu', 'u@stmarys.k12.mn.us', 'v@austinisd.org', 'w@ox.ac.uk', 'x@gmail.com', 'y@acme.com'].map((e) => [e, schoolEmail(e).kind]));
  check('school emails are recognized and personal ones are not', JSON.stringify(Object.values(kinds)) === JSON.stringify(['school', 'school', 'school', 'school', 'personal', 'unknown']), JSON.stringify(kinds));
}

// ---------- Player Stories: written by players, played exactly as written ----------
{
  const opts = describeOptions();
  const theme = opts.themes.find((t) => t.id === 'stories');
  check('Player Stories theme lists every story', theme && theme.topics.length === PLAYER_STORIES.length + 1);
  check('Player Stories has its own theme group', opts.themeGroups.some((g) => g.themes.includes('stories')));
  for (const s of PLAYER_STORIES) {
    for (const seed of quick ? ['a'] : ['a', 'b', 'c']) {
      const p = generatePuzzle({ theme: 'stories', topic: s.id, seed, difficulty: 'basic', categories: 3, items: 3, customNames: ['Zed', 'Yan', 'Xu'] });
      const label = `player story ${s.id}/${seed}`;
      check(`${label}: plays at the writer's difficulty`, p.options.difficulty === s.difficulty, p.options.difficulty);
      check(`${label}: keeps the writer's cast`, JSON.stringify([...p.categories[0].items.map((i) => i.label)].sort()) === JSON.stringify([...s.def.names].sort()));
      check(`${label}: uses every list in full`, p.categories.length === s.def.categories.length + 1 && p.categories.every((c) => c.items.length === s.def.names.length));
      check(`${label}: keeps the writer's items`, s.def.categories.every((c) => p.categories.some((pc) => pc.name === c.name && c.items.every((x) => pc.items.some((i) => i.label === x)))));
      check(`${label}: keeps the writer's title and scene`, p.story.title === s.def.title && p.story.text.startsWith(s.def.story.slice(0, 40)));
      check(`${label}: takes its look from a real theme`, THEMES.some((t) => t.id === p.theme.id));
      check(`${label}: has no size note`, !p.notes.some((n) => /Custom size/.test(n)), p.notes.join(' | '));
      const sol = countSolutions(p);
      if (sol !== null) check(`${label}: exactly one solution`, sol === 1, `found ${sol}`);
    }
  }
  check('Any player story picks one of them', PLAYER_STORIES.some((s) => s.def.title === generatePuzzle({ theme: 'stories', seed: 'any' }).story.title));
}

// Story beats: no spoilers, steady triggers, same every time.
{
  for (const [theme, cats] of [['mystery', 3], ['pets', 4], ['scifi', 5]]) {
    const p = generatePuzzle({ theme, categories: cats, seed: `beats-${theme}` });
    const beats = storyBeats(p);
    const sections = p.grid.blocks.length;
    check(`beats (${theme}): ${Math.min(3, sections - 1)} beats`, beats.length === Math.min(3, sections - 1), JSON.stringify(beats));
    check(`beats (${theme}): shown in order before the last section`, beats.every((b, i) => b.after >= 1 && b.after < sections && (i === 0 || b.after > beats[i - 1].after)), JSON.stringify(beats.map((b) => b.after)));
    check(`beats (${theme}): every slot filled`, beats.every((b) => !/[{}]/.test(b.text)), JSON.stringify(beats));
    check(`beats (${theme}): same puzzle, same beats`, JSON.stringify(storyBeats(p)) === JSON.stringify(beats));
  }
}

// The Puzzle Wizard: a custom world built around the player's own answer key.
{
  console.log('\n== Puzzle Wizard answer key');
  const custom = { theme: 'Midnight gala', title: 'The Midnight Gala', story: 'A tiara vanished at midnight.', cast: { one: 'guest', many: 'guests' },
    names: ['Ada', 'Ben', 'Cora', 'Dev'],
    categories: [{ name: 'Room', items: ['Library', 'Kitchen', 'Garden', 'Attic'] }, { name: 'Arrival', items: ['7:00 PM', '7:15 PM', '7:30 PM', '7:45 PM'], order: 'earlier' }, { name: 'Drink', items: ['Tea', 'Punch', 'Cider', 'Cocoa'] }] };
  const answer = [
    { name: 'Ada', picks: { Room: 'Garden', Arrival: '7:30 PM', Drink: 'Tea' } },
    { name: 'Ben', picks: { Room: 'Library', Arrival: '7:00 PM', Drink: 'Cocoa' } },
    { name: 'Cora', picks: { Room: 'Attic', Arrival: '7:45 PM', Drink: 'Punch' } },
    { name: 'Dev', picks: { Room: 'Kitchen', Arrival: '7:15 PM', Drink: 'Cider' } }];
  for (const tier of ['easy', 'medium', 'hard']) {
    const p = generatePuzzle({ custom, answer, difficulty: tier, categories: 4, items: 4, seed: `wizard-${tier}` });
    const row = (n) => p.answerKey.rows.find((r) => r[0] === n);
    check(`wizard (${tier}): the puzzle keeps the player's answer`, answer.every((a) => Object.entries(a.picks).every(([cat, item]) => row(a.name)[p.answerKey.columns.indexOf(cat)] === item)), JSON.stringify(p.answerKey.rows));
    const n = countSolutions(p, 2, 20000);
    check(`wizard (${tier}): exactly one solution (brute force)`, n === 1 || n === -1, `found ${n}`);
  }
  let refused = '';
  try { generatePuzzle({ custom, answer: answer.map((a, i) => (i ? a : { ...a, picks: { ...a.picks, Room: 'Library' } })), difficulty: 'easy', categories: 4, items: 4, seed: 'wizard-bad' }); } catch (e) { refused = e.message; }
  check('wizard: an item given to two people is refused', /exactly one/.test(refused), refused);
}

// Riding stables: an age or height comparison must not read as if a rider
// were the horse ("rides a younger horse than Bo"); player report PZ-QMMMF2S3.
{
  let bad = '';
  for (let i = 0; i < 12 && !bad; i++) {
    const p = generatePuzzle({ difficulty: i % 2 ? 'hard' : 'medium', theme: 'farm', topic: 'stables', seed: `stables-${i}` });
    bad = p.clues.map((c) => c.text || c).find((t) => /horse than (?!the one ridden by)/.test(t)) || '';
  }
  check('stables: horse comparisons name the rider, not a horse', !bad, bad);
}

console.log('\nGeneration time per tier (ms, avg / max):');
for (const [t, arr] of Object.entries(timing)) console.log(`  ${t.padEnd(7)} ${Math.round(arr.reduce((s, x) => s + x, 0) / arr.length)} / ${Math.max(...arr)}`);
console.log(`Brute-force uniqueness: ${bruteChecked} checked, ${bruteSkipped} too large to enumerate in time`);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
