// Kindle editions (kindle.js, admin/kindle-calc.js): ebook royalty and Kindle
// Unlimited math, the build settings check and starting the Kindle book Action.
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
const TOKEN = 'break-glass-token-for-kindle-tests';
const signer = makeSigner(PROJECT);
let mf;

before(async () => {
  mf = new Miniflare({
    modules: true,
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    modulesRoot: join(root, '..'),
    scriptPath: join(root, 'src/index.js'),
    compatibilityDate: '2026-08-01',
    d1Databases: ['DB'],
    bindings: { FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: ORIGIN, TEST_JWKS: JSON.stringify(signer.jwks), ADMIN_TOKEN: TOKEN, OWNER_EMAIL: 'owner@example.com', SITE_URL: 'https://thelogicgrid.com' },
  });
  const db = await mf.getD1Database('DB');
  for (const f of readdirSync(join(root, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(root, 'migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
});
after(() => mf.dispose());

async function admin(path, body) {
  const r = await mf.dispatchFetch(`https://api.test/admin/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}


test('ebook royalty follows KDP’s 35% / 70% rules', async () => {
  const { ebookRoyalty, kuEstimate, monthEstimate } = await import('../../admin/kindle-calc.js');
  // 70% band: $2.99 to $9.99, less $0.15 a megabyte.
  assert.deepEqual(ebookRoyalty({ price: 2.99, megabytes: 1 }), { rate: 70, delivery: 0.15, amount: 1.99, note: '' });
  assert.equal(ebookRoyalty({ price: 9.99, megabytes: 0.5 }).amount, 6.94);
  assert.equal(ebookRoyalty({ price: 0.99 }).rate, 35);
  assert.equal(ebookRoyalty({ price: 0.99 }).amount, 0.35);
  assert.equal(ebookRoyalty({ price: 12.99 }).rate, 35);
  assert.equal(ebookRoyalty({ price: 12.99 }).delivery, 0);
  // At least 20% under the paperback for 70%.
  assert.equal(ebookRoyalty({ price: 9.99, printPrice: 12.99 }).rate, 70);
  assert.equal(ebookRoyalty({ price: 9.99, printPrice: 9.99 }).rate, 35);
  assert.equal(kuEstimate({ chars: 180000 }).kenp, 100);
  assert.equal(kuEstimate({ kenp: 400, rate: 0.005 }).fullRead, 2);
  const m = monthEstimate({ price: 2.99, megabytes: 1, sales: 10, kuPages: 1000, rate: 0.0045 });
  assert.deepEqual([m.fromSales, m.fromKu, m.total], [19.9, 4.5, 24.4]);
});

test('build settings are checked before the Action starts', async () => {
  const { checkBuild } = await import('../src/kindle.js');
  assert.deepEqual(checkBuild({ volume: 2, theme: 'mystery', count: 100, price: 2.99, title: 'Tap-and-Solve Mysteries, Volume 2' }).value,
    { volume: '2', theme: 'mystery', count: '100', price: '2.99', title: 'Tap-and-Solve Mysteries, Volume 2', subtitle: '' });
  assert.ok(checkBuild({ volume: 0 }).error);
  assert.ok(checkBuild({ volume: 1, count: 5 }).error);
  assert.ok(checkBuild({ volume: 1, price: 0.5 }).error);
  assert.ok(checkBuild({ volume: 1, theme: 'Mystery; rm' }).error);
  assert.ok(checkBuild({ volume: 1, title: 'Kindle Puzzles' }).error);
  // Quotes, dollar signs and backticks never reach the workflow.
  assert.equal(checkBuild({ volume: 1, title: 'A "big" $(x) `y`' }).value.title, 'A big (x) y');
});

test('Kindle editions page: viewers read, only admins start a build, and it needs the dispatch token', async () => {
  const r = await admin('kindle');
  assert.equal(r.status, 200);
  assert.equal(r.body.dispatch, false);
  const b = await admin('kindle/build', { volume: 2, theme: 'mystery', count: 100, price: 2.99 });
  assert.equal(b.status, 409);
  assert.equal(b.body.error, 'no_dispatch');
  const bad = await admin('kindle/build', { volume: 2, title: 'Amazon Puzzles' });
  assert.equal(bad.status, 400);
});
