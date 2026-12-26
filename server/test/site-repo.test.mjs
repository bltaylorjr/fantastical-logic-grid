// Private source (docs/PRIVATE-REPO.md): the dashboard's downloads and
// marketing files follow FLG_SITE_REPO, and nothing changes without it.
// Run with `npm test` in server/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicLinks } from '../src/site-repo.js';
import { handleAdmin } from '../src/admin.js';
import { SEEDS } from '../src/marketing-seed.js';

const admin = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'admin');
const SOURCE = 'github.com/bltaylorjr/fantastical-logic-grid';
const SITE = 'bltaylorjr/thelogicgrid';
const ASSETS = { fetch: async (r) => new Response(readFileSync(join(admin, new URL(r.url).pathname))) };
const page = async (path, env) => {
  const url = new URL(`https://api.example/admin/${path}`);
  const res = await handleAdmin(new Request(url), { ASSETS, ...env }, {}, url, null);
  assert.equal(res.status, 200);
  return res.text();
};

test('without FLG_SITE_REPO every file is served as it is', async () => {
  assert.equal(await page('index.html', {}), readFileSync(join(admin, 'index.html'), 'utf8'));
  assert.equal(await page('book-studio/studio.js', {}), readFileSync(join(admin, 'book-studio', 'studio.js'), 'utf8'));
  assert.equal(await page('index.html', { FLG_SITE_REPO: 'not a repo' }), readFileSync(join(admin, 'index.html'), 'utf8'));
});

test('with it, the Windows downloads come from the public repository', async () => {
  const env = { FLG_SITE_REPO: SITE };
  const html = await page('index.html', env);
  assert.equal(html.split(`github.com/${SITE}/releases/download/admin-desktop/`).length - 1, 2);
  assert.ok(!html.includes(`${SOURCE}/releases`));
  assert.ok(html.includes(`${SOURCE}/actions/workflows/pages.yml`), 'the owner\'s own links stay');
  const js = await page('book-studio/studio.js', env);
  assert.ok(js.includes(`github.com/${SITE}/releases/download/book-studio-desktop/Book-Studio-Setup.exe`) && !js.includes(SOURCE));
});

test('marketing files and the update file follow it; the game-site zips stay private', () => {
  const env = { FLG_SITE_REPO: SITE };
  for (const s of SEEDS) for (const m of Object.values(s.media || {})) {
    assert.equal(publicLinks(m.url, {}), m.url);
    if (m.url.includes(SOURCE)) assert.match(publicLinks(m.url, env), /^https:\/\/github\.com\/bltaylorjr\/thelogicgrid\/raw\/media\/(media|seo)\/[\w./-]+$/);
  }
  assert.ok(publicLinks(`https://${SOURCE}/raw/main/media/sample-pack/story-ids.json`, env).includes(SOURCE), 'files that are not copied keep their address');
  assert.equal(publicLinks(`https://${SOURCE}/releases/latest/download/latest.json`, env), `https://github.com/${SITE}/releases/latest/download/latest.json`);
  const zips = `https://${SOURCE}/releases/tag/web-portal`;
  assert.equal(publicLinks(zips, env), zips);
});
