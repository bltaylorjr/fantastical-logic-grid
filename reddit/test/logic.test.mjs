// The Reddit app's server logic with a stand-in Redis: loading the website's
// case from the bundle, hiding the answers, the solve check, times and the board.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePuzzle } from '../../engine/src/index.js';
import { loadCase, postCase, forPlayer, startClock, solve, leaderboard, postTitle, caseNumber, cleanMarks, todayEastern } from '../src/server/logic.js';
import { readFileSync } from 'node:fs';

function fakeRedis() {
  const kv = new Map();
  const z = new Map();
  const zs = (k) => { if (!z.has(k)) z.set(k, new Map()); return z.get(k); };
  return {
    get: async (k) => kv.get(k), del: async (k) => { kv.delete(k); },
    set: async (k, v, o) => { if (o?.nx && kv.has(k)) return ''; kv.set(k, v); return 'OK'; },
    zScore: async (k, m) => zs(k).get(m), zAdd: async (k, ...ms) => { ms.forEach(({ member, score }) => zs(k).set(member, score)); return ms.length; },
    zCard: async (k) => zs(k).size,
    zRange: async (k, a, b) => [...zs(k)].map(([member, score]) => ({ member, score })).sort((x, y) => x.score - y.score).slice(a, b + 1),
    zRank: async (k, m) => { const r = [...zs(k)].sort((x, y) => x[1] - y[1]).findIndex(([x]) => x === m); return r < 0 ? undefined : r; },
  };
}
const puzzle = generatePuzzle({ difficulty: 'easy', theme: 'mystery', seed: 'reddit-test' });
const answer = () => {
  const out = [];
  for (const row of puzzle.solution) {
    const ids = Object.values(row);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) out.push({ a: ids[i], b: ids[j], mark: 'O' });
  }
  return out;
};

test('case numbers and post titles match the website', () => {
  assert.equal(caseNumber('2026-10-25'), 1);
  assert.equal(caseNumber('2026-12-04'), 41);
  assert.match(postTitle('2026-12-04', puzzle), /^Daily Case File #41: .+ \(Easy\)$/);
});

test('the case comes from the bundled cases, then stays the same', async () => {
  const redis = fakeRedis();
  const bundle = { cases: { '2026-12-04': puzzle } };
  assert.equal((await loadCase('2026-12-04', { redis, bundle })).title, puzzle.title);
  // A later upload with a different case for that day does not change it.
  const other = generatePuzzle({ difficulty: 'easy', theme: 'mystery', seed: 'reddit-test-2' });
  assert.equal((await loadCase('2026-12-04', { redis, bundle: { cases: { '2026-12-04': other } } })).title, puzzle.title);
  await assert.rejects(loadCase('2026-12-05', { redis, bundle }), /no case for 2026-12-05/);
  await assert.rejects(loadCase('../../etc', { redis, bundle }));
});

test('days run on Eastern time, like the website', () => {
  assert.equal(todayEastern(Date.parse('2026-12-25T03:00:00Z')), '2026-12-24');
  assert.equal(todayEastern(Date.parse('2026-12-25T11:05:00Z')), '2026-12-25');
});

test('the app asks Reddit for no outside domains', () => {
  const cfg = JSON.parse(readFileSync(new URL('../devvit.json', import.meta.url), 'utf8'));
  assert.equal(cfg.permissions.http, undefined);
});

test('the day\'s case is posted once, and a failed try is retried', async () => {
  const redis = fakeRedis();
  let posts = 0, down = true;
  const submit = async ({ date }) => { if (down) throw new Error('Reddit is busy'); posts++; await new Promise((r) => setTimeout(r, 5)); return { id: `t3_${date}`, url: 'u' }; };
  const go = (date = '2026-12-04') => postCase({ date, subreddit: 'x', redis, bundle: { cases: { '2026-12-04': puzzle } }, submit });
  await assert.rejects(go(), /busy/);
  down = false;
  const both = await Promise.all([go(), go()]);
  assert.deepEqual(both.map((r) => r.posted).sort(), [false, true], 'two calls at once make one post');
  assert.deepEqual(await go(), { posted: false, id: 't3_2026-12-04' });
  assert.equal((await go('2026-12-05')).posted, false, 'with no case for the day, the day before is used, and it is already up');
  await assert.rejects(go('2027-01-01'), /no case for 2027-01-01/);
  assert.equal(posts, 1);
});

test('players never get the answers', () => {
  const p = forPlayer(puzzle);
  assert.equal(p.solution, undefined);
  assert.equal(p.answerKey, undefined);
  assert.ok(p.questions.every((q) => q.answer === undefined));
  assert.ok(!JSON.stringify(p).includes('"solvePath"'));
});

test('a solve is checked, timed from the first open, and counted once', async () => {
  const redis = fakeRedis();
  await startClock('2026-12-04', 't2_a', { redis, now: 1_000_000 });
  await startClock('2026-12-04', 't2_a', { redis, now: 9_000_000 });
  const wrong = answer().map((m, i) => (i === 0 ? { ...m, b: puzzle.categories[1].items.find((x) => x.id !== m.b && x.id.split(':')[0] === m.b.split(':')[0]).id } : m));
  assert.equal((await solve('2026-12-04', 't2_a', wrong, { redis, puzzle, now: 1_090_000 })).ok, false);
  const r = await solve('2026-12-04', 't2_a', answer(), { redis, puzzle, now: 1_095_000 });
  assert.deepEqual(r, { ok: true, seconds: 95, first: true });
  assert.equal((await solve('2026-12-04', 't2_a', answer(), { redis, puzzle, now: 1_500_000 })).seconds, 95, 'the first time stands');
  await startClock('2026-12-04', 't2_b', { redis, now: 1_000_000 });
  await solve('2026-12-04', 't2_b', answer(), { redis, puzzle, now: 1_060_000 });
  const b = await leaderboard('2026-12-04', 't2_a', { redis });
  assert.deepEqual(b.top.map((t) => t.user), ['t2_b', 't2_a']);
  assert.equal(b.myRank, 2);
  assert.equal(b.solvers, 2);
});

test('marks that are not marks are refused', () => {
  assert.equal(cleanMarks('x'), null);
  assert.equal(cleanMarks([{ a: 1, b: 'x', mark: 'O' }]), null);
  assert.equal(cleanMarks([{ a: 'a', b: 'b', mark: 'Z' }]), null);
  assert.deepEqual(cleanMarks([{ a: 'a', b: 'b', mark: 'X', extra: 1 }]), [{ a: 'a', b: 'b', mark: 'X' }]);
});
