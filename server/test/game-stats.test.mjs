// The admin Game stats and operations page: every game counted on its own, and
// ideas and reports filed under the game they came from. Run with `npm test` in
// server/. The whole Worker runs in Miniflare with a local D1 database, so
// nothing leaves this computer.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { GAME_LIST } from '../src/game-stats.js';
import { GAMES as FEEDBACK_GAMES } from '../src/feedback.js';
import { KIT_GAMES as SERVER_KIT } from '../src/kit-games.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://thelogicgrid.com';
const ADMIN = 'test-admin-token-1234567890';
let mf;
let db;

before(async () => {
  mf = new Miniflare({
    modules: true,
    modulesRoot: join(root, '..'),
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    scriptPath: join(root, 'src/index.js'),
    compatibilityDate: '2026-08-01',
    d1Databases: ['DB'],
    ratelimits: Object.fromEntries(['LIMIT_PLAYS', 'LIMIT_ADMIN'].map((n, i) => [n, { namespace_id: String(44101 + i), simple: { limit: 1000, period: 60 } }])),
    bindings: { ALLOWED_ORIGINS: ORIGIN, ADMIN_TOKEN: ADMIN, FIREBASE_PROJECT_ID: 'flg-test' },
  });
  db = await mf.getD1Database('DB');
  for (const f of readdirSync(join(root, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(root, 'migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
});
after(() => mf.dispose());

async function call(path, { body, token } = {}) {
  const r = await mf.dispatchFetch(`https://api.test${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}

const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

test('every game is on the list, with the ids the game and the dashboard use', async () => {
  // The app's own list of games (web/js/kit-games.js) plus the Logic Grid and NINETIMESNINE.
  const { KIT_GAMES: WEB_KIT } = await import('../../web/js/kit-games.js').catch(() => ({ KIT_GAMES: null }));
  assert.equal(GAME_LIST.length, 11);
  for (const g of GAME_LIST) {
    assert.ok(g.name, `${g.key} has a name`);
    assert.ok(FEEDBACK_GAMES[g.fb], `${g.name}'s ideas and reports keep its game (${g.fb})`);
    if (!['flg', 'np'].includes(g.key)) assert.ok(SERVER_KIT[g.key], `${g.name} sends its games to the learning service`);
  }
  if (WEB_KIT) for (const [card, k] of Object.entries(WEB_KIT)) assert.equal(GAME_LIST.find((g) => g.key === k.id)?.fb, card, `${k.name}'s card id is its report id`);
  const html = readFileSync(join(root, '..', 'admin', 'index.html'), 'utf8');
  for (const g of GAME_LIST) assert.match(html, new RegExp(`data-view="${g.view}"`), `${g.name} has its own dashboard page`);
  assert.match(html, /data-view="gamestats"/);
});

test('Crossword games are now counted', async () => {
  const play = { level: 'easy', size: 7, mode: 'daily', outcome: 'solved', minutes: 3, hints: 1, mistakes: 0, checks: 0, stuck: ['crossing', 'nope'], pid: 'cwtest0001', rating: 5, platform: 'android' };
  const r = await call('/v1/learn/cw/plays', { body: { plays: [play] } });
  assert.equal(r.status, 200);
  assert.equal(r.body.saved, 1);
  const row = await db.prepare("SELECT stuck, rating FROM kit_plays WHERE game = 'cw'").first();
  assert.deepEqual({ ...row }, { stuck: '["crossing"]', rating: 5 });
  const s = await call('/admin/v1/kit-game/cw', { token: ADMIN });
  assert.equal(s.status, 200);
  assert.equal(s.body.name, 'Crossword');
  assert.equal(s.body.games, 1);
  assert.ok(s.body.feedback, 'the Crossword page counts its ideas and problems');
});

test('ideas and reports from a grid-kit game keep their game', async () => {
  assert.equal((await call('/v1/feedback', { body: { kind: 'idea', topic: 'other', text: 'Bigger cages please', game: 'cage-math' } })).status, 200);
  const rep = await call('/v1/puzzle-report', { body: { kind: 'puzzle', text: 'Two answers fit here', page: 'Skyline screen', game: 'skyline' } });
  assert.equal(rep.status, 200, JSON.stringify(rep.body));
  assert.equal((await db.prepare("SELECT game FROM feedback WHERE text = 'Bigger cages please'").first()).game, 'cage-math');
  const pr = await db.prepare('SELECT game, status FROM puzzle_reports WHERE tracking = ?1').bind(rep.body.tracking).first();
  assert.deepEqual({ ...pr }, { game: 'skyline', status: 'manual' });
  const cm = await call('/admin/v1/kit-game/cm', { token: ADMIN });
  assert.equal(cm.body.feedback.idea.new, 1);
});

test('the Game stats page counts each game on its own, with operations', async () => {
  const lg = db.prepare("INSERT INTO plays (day, platform, tier, theme, outcome, minutes, hints, mistakes, rating, feel, mode, version) VALUES (?1, ?2, 'easy', 'x', ?3, ?4, 1, 2, ?5, ?6, ?7, '1.27.3')");
  const np = db.prepare("INSERT INTO np_plays (day, platform, level, size, outcome, minutes, hints, mistakes, mode, version) VALUES (?1, 'web', 'medium', 9, ?2, 10, 0, 0, 'free', '1.27.3')");
  const kit = db.prepare("INSERT INTO kit_plays (game, day, platform, level, size, outcome, minutes, hints, mistakes, mode, version) VALUES (?1, ?2, 'web', 'hard', ?3, 'solved', 12, 2, 1, 'free', '1.27.2')");
  await db.batch([
    lg.bind(today, 'web', 'solved', 4, 4, 'right', 'daily'), lg.bind(today, 'android', 'solved', 6, null, 'hard', 'free'), lg.bind(today, 'web', 'abandoned', null, null, null, 'free'),
    lg.bind(daysAgo(40), 'web', 'solved', 5, null, null, 'free'), // the period before
    np.bind(today, 'solved'), np.bind(daysAgo(2), 'revealed'),
    kit.bind('ib', today, 9), kit.bind('ib', daysAgo(1), 9), kit.bind('ll', today, 8),
    db.prepare("INSERT INTO app_errors (day, fingerprint, platform, version, kind, message, count) VALUES (?1, 'abc', 'web', '1.27.3', 'error', 'x is undefined', 3)").bind(today),
    db.prepare("INSERT INTO races (code, tier, cells, story_id, title, puzzle, created_at, closes_at, game) VALUES ('RACE1', 'easy', 16, 's1', 'Race', '{}', ?1, ?1, 'ib')").bind(Date.now()),
  ]);
  assert.equal((await call('/admin/v1/game-stats')).status, 401, 'needs sign-in');
  const r = await call('/admin/v1/game-stats?days=30', { token: ADMIN });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const g = Object.fromEntries(r.body.games.map((x) => [x.key, x]));
  assert.equal(r.body.games.length, 11);
  assert.equal(g.flg.games, 3);
  assert.equal(g.flg.solved, 2);
  assert.equal(g.flg.abandoned, 1);
  assert.equal(g.flg.minutes, 5, 'typical time is the average of solved games');
  assert.equal(g.flg.rating, 4);
  assert.equal(g.flg.daily, 1);
  assert.deepEqual(g.flg.feel, { easy: 0, right: 1, hard: 1 });
  assert.equal(g.flg.previous, 1);
  assert.equal(g.np.games, 2);
  assert.equal(g.np.revealed, 1);
  assert.equal(g.ib.games, 2);
  assert.equal(g.ib.races, 1);
  assert.equal(g.ll.games, 1);
  assert.equal(g.cw.games, 1, 'the Crossword game sent above');
  assert.equal(g.sk.reportsOpen, 1, 'the Skyline report waits for the team');
  assert.equal(g.cm.ideasOpen, 1);
  assert.equal(g.sc.games, 0);
  assert.equal(g.sc.lastPlayed, null);
  assert.equal(g.flg.perDay.length, 30);
  assert.equal(g.flg.perDay.at(-1), 3, 'today is the last day');
  assert.deepEqual(g.flg.platforms.map((p) => p.id).sort(), ['android', 'web']);
  assert.equal(r.body.totals.games, 3 + 2 + 2 + 1 + 1);
  assert.equal(r.body.ops.errors.n, 3);
  assert.equal(r.body.ops.errors.top[0].message, 'x is undefined');
  assert.ok(r.body.ops.versions.some((v) => v.id === '1.27.3'));
});
