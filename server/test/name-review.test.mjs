// Typed screen names show straight away by default, and each one is sent to the
// admins to check (Bobby, 4 Dec 2026). Run with `npm test` in server/.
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
  // An older Grid Admin choice that held names back is cleared by the migrations.
  let saved = false;
  for (const f of readdirSync(join(root, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    if (f >= '2370' && !saved) {
      await db.prepare("INSERT INTO settings (key, value, updated_at, updated_by) VALUES ('names_need_approval', 'true', 0, 'test')").run();
      saved = true;
    }
    const sql = readFileSync(join(root, 'migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
});
after(() => mf.dispose());

const call = async (path, { as, method = 'POST', body } = {}) => {
  const r = await mf.dispatchFetch(`https://api.test${path}`, {
    method,
    headers: { ...(as ? { Authorization: `Bearer ${signer.token({ sub: as })}` } : {}), Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};
const alerts = async () => (await db.prepare("SELECT title, body, link FROM alert_queue WHERE category = 'approvals' ORDER BY id").all()).results;

test('the old "hold names" choice is cleared by the migration', async () => {
  assert.equal(await db.prepare("SELECT 1 FROM settings WHERE key = 'names_need_approval'").first(), null);
});

test('a typed name shows to everyone at once and is sent to the admins to check', async () => {
  const saved = await call('/v1/profile', { as: 'typer', method: 'PUT', body: { screenName: 'Quiet Otter' } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.nameApproved, true, 'the name is usable straight away');
  await call('/v1/scores', { as: 'typer', body: { storyId: 'st-nr-1', tier: 'easy', categories: 3, items: 3, elapsedMs: 300_000, hints: 0, checks: 0 } });
  const board = await call('/v1/scoreboard?period=all', { method: 'GET' });
  assert.ok(board.body.rows.some((r) => r.name === 'Quiet Otter'), 'other players see the typed name');
  assert.ok(!board.body.rows.some((r) => r.name === 'New player'));

  const list = await alerts();
  assert.equal(list.length, 1);
  assert.equal(list[0].title, 'New screen name to check');
  assert.match(list[0].body, /"Quiet Otter"/);
  assert.equal(list[0].link, 'names');
  // It still waits in Screen names until someone marks it checked.
  assert.equal(await db.prepare("SELECT 1 FROM name_reviews WHERE user_id = 'typer'").first(), null);
});

test('saving the same name again sends no new alert; a changed name does', async () => {
  await call('/v1/profile', { as: 'typer', method: 'PUT', body: { screenName: 'Quiet Otter', acceptInvites: false } });
  assert.equal((await alerts()).length, 1);
  await call('/v1/profile', { as: 'typer', method: 'PUT', body: { screenName: 'Loud Otter' } });
  assert.equal((await alerts()).length, 2);
});

test('a name from Suggest a name sends no alert; the word filter still refuses bad names', async () => {
  await call('/v1/profile', { as: 'suggester', method: 'PUT', body: { screenName: 'SwiftOwl42' } });
  assert.equal((await alerts()).length, 2);
  const bad = await call('/v1/profile', { as: 'rude', method: 'PUT', body: { screenName: 'Shit Head' } });
  assert.equal(bad.status, 422, 'clearly bad names are still stopped');
  assert.equal((await alerts()).length, 2);
});
