// Editions outside Amazon (channels.js, admin/channels-data.js): what a sale
// earns at each store, the listing rules, saving listings, monthly sales and builds.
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
const TOKEN = 'break-glass-token-for-channel-tests';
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


const words = (over = {}) => ({
  title: 'The Fantastical Logic Grid Casebook', subtitle: 'Story Logic Puzzles, Volume 1', author: 'Bobby Taylor',
  description: 'Twenty-five new story logic grid cases. Read the clues, fill the grid, close the case. Every case has tap-to-check answers and a hint trail.',
  keywords: ['logic grid puzzles', 'deduction puzzles', 'story puzzles'], price: 3.99, ...over,
});

test('what one sale earns at each store', async () => {
  const { earning } = await import('../../admin/channels-data.js');
  assert.equal(earning('apple', 3.99), 2.79);
  assert.equal(earning('kobo', 3.99), 2.79);
  assert.equal(earning('kobo', 1.99), 0.90);
  assert.equal(earning('payhip', 4.99), 4.30);
  assert.equal(earning('ingram', 12.99, { printCost: 4.5, discount: 0.55 }), 1.35);
  assert.equal(earning('crazygames', 0), null);
});

test('the listing rules', async () => {
  const { checkListing } = await import('../../admin/channels-data.js');
  assert.ok(checkListing('ebooks', 'apple', words()).ready);
  assert.ok(!checkListing('ebooks', 'crazygames', words()).ready, 'a store from another page');
  assert.ok(checkListing('ebooks', 'apple', words({ description: 'Short.' })).problems.some((p) => /description/.test(p)));
  assert.ok(checkListing('ebooks', 'apple', words({ title: 'The #1 bestseller casebook' })).problems.some((p) => /bestseller/.test(p)));
  assert.ok(checkListing('ebooks', 'kobo', words({ description: `${words().description} Also on Kindle.` })).problems.some((p) => /kindle/.test(p)));
  assert.ok(checkListing('packs', 'etsy', words({ price: 4.99 })).problems.some((p) => /fees/.test(p)), 'Etsy needs the owner\'s yes');
  assert.ok(checkListing('packs', 'etsy', words({ price: 4.99, ownerOk: true })).ready);
  assert.ok(checkListing('portals', 'poki', words({ price: 0, description: `${words().description} Free to play.` })).ready, 'free is fine for a free game');
});

test('save a listing, add months, read the page, delete it', async () => {
  let r = await admin('channels/ebooks', { store: 'apple', status: 'planning', listing: words() });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const id = r.body.id;
  r = await admin('channels/ebooks', { store: 'poki', listing: words() });
  assert.equal(r.status, 400, 'a store from another page is refused');
  r = await admin('channels/ebooks', { store: 'apple', link: 'javascript:alert(1)', listing: words() });
  assert.equal(r.status, 400, 'only https links');
  r = await admin('channels/ebooks', { id, store: 'apple', status: 'live', link: 'https://books.apple.com/book/id1', listing: words() });
  assert.equal(r.status, 200);
  assert.equal((await admin(`channels/ebooks/${id}/sales`, { month: '2026-11', units: 12, earned: 33.48 })).status, 200);
  assert.equal((await admin(`channels/ebooks/${id}/sales`, { month: '2999-01', units: 1, earned: 1 })).status, 400);
  r = await admin('channels/ebooks');
  assert.equal(r.status, 200);
  const l = r.body.listings.find((x) => x.id === id);
  assert.equal(l.status, 'live');
  assert.ok(l.liveAt);
  assert.equal(l.units, 12);
  assert.equal(l.earnedCents, 3348);
  assert.equal(l.perSale, 2.79);
  assert.equal(r.body.canBuild, false);
  r = await admin(`channels/ebooks/${id}`);
  assert.equal(r.body.sales.length, 1);
  assert.equal((await admin(`channels/portals/${id}`)).status, 404, 'a listing belongs to its own page');
  assert.equal((await admin(`channels/ebooks/${id}/delete`, {})).status, 200);
  assert.equal((await admin(`channels/ebooks/${id}`)).status, 404);
});

test('a build needs the dispatch token, and only takes its own inputs', async () => {
  assert.equal((await admin('channels/ebooks/build', { inputs: { count: 25 } })).status, 409);
  const { startBuild } = await import('../src/channels.js');
  let sent = null;
  const fake = async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return { ok: true, status: 204 }; };
  const r = await startBuild({ GITHUB_DISPATCH_TOKEN: 'x' }, 'packs', { theme: 'Space <b>', count: 500, level: 'nope', price: 4.991, evil: 'x' }, fake);
  assert.ok(r.ok);
  assert.match(sent.url, /printable-pack\.yml\/dispatches$/);
  assert.deepEqual(sent.body, { ref: 'main', inputs: { theme: 'Space b', count: '100', level: 'mixed', price: '4.99' } });
  assert.equal((await startBuild({ GITHUB_DISPATCH_TOKEN: 'x' }, 'msstore', {}, fake)).ok, false, 'nothing to build for the Store');
});
