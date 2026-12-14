// The scoreboard lists every player with points, first place down, 50 a page.
// Run with `npm test` in server/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { makeSigner } from './signer.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = 'flg-test';
const ORIGIN = 'https://thelogicgrid.com';
const signer = makeSigner(PROJECT);
let mf;
let db;
const PLAYERS = 123;

before(async () => {
  mf = new Miniflare({
    modules: true,
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    modulesRoot: join(root, '..'),
    scriptPath: join(root, 'src/index.js'),
    compatibilityDate: '2026-08-01',
    d1Databases: ['DB'],
    bindings: { FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: ORIGIN, TEST_JWKS: JSON.stringify(signer.jwks) },
  });
  db = await mf.getD1Database('DB');
  for (const f of readdirSync(join(root, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(root, 'migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
  const now = Date.now();
  // Player p1 has the most points, p123 the fewest; p60 and p61 tie.
  const stmts = [];
  for (let i = 1; i <= PLAYERS; i++) {
    const pts = i === 61 ? 1000 - 60 : 1000 - i;
    stmts.push(db.prepare('INSERT INTO players (user_id, screen_name, name_key, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)').bind(`p${i}`, `Player ${i}`, `player${i}`, now));
    stmts.push(db.prepare("INSERT INTO scores (user_id, story_id, kind, tier, cells, elapsed_ms, hints, checks, points, created_at) VALUES (?1, 'st', 'solo', 'easy', 9, 60000, 0, 0, ?2, ?3)").bind(`p${i}`, pts, now - 1000 + i));
  }
  await db.batch(stmts);
});
after(() => mf.dispose());

const get = async (path, as) => {
  const r = await mf.dispatchFetch(`https://api.test${path}`, {
    headers: { ...(as ? { Authorization: `Bearer ${signer.token({ sub: as })}` } : {}), Origin: ORIGIN },
  });
  return { status: r.status, body: await r.json() };
};

test('every player with points is listed, first place down, a page at a time', async () => {
  const seen = [];
  const one = await get('/v1/scoreboard?period=all');
  assert.equal(one.body.total, PLAYERS);
  assert.equal(one.body.pages, 3);
  assert.equal(one.body.page, 1);
  for (let page = 1; page <= one.body.pages; page++) {
    const b = (await get(`/v1/scoreboard?period=all&page=${page}`)).body;
    assert.equal(b.page, page);
    seen.push(...b.rows);
  }
  assert.equal(seen.length, PLAYERS, 'no one is left off');
  assert.deepEqual(seen.slice(0, 3).map((r) => r.name), ['Player 1', 'Player 2', 'Player 3']);
  assert.equal(seen.at(-1).name, `Player ${PLAYERS}`);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i].points <= seen[i - 1].points, 'highest points first');
  assert.equal(seen[59].rank, 60);
  assert.equal(seen[60].rank, 60, 'a tie shares the place');
  assert.equal(seen[61].rank, 62);
  assert.equal(seen[100].rank, 101, 'places keep counting across pages');
  const past = (await get('/v1/scoreboard?period=all&page=99')).body;
  assert.equal(past.page, 3, 'a page past the end shows the last page');
});

test('a signed-in player is told which page they are on', async () => {
  const b = (await get('/v1/scoreboard?period=all', 'p110')).body;
  assert.equal(b.me.rank, 110);
  assert.equal(b.me.page, 3);
  const mine = (await get('/v1/scoreboard?period=all&page=3', 'p110')).body;
  assert.equal(mine.rows.find((r) => r.me).name, 'Player 110');
});
