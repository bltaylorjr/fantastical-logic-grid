// End-to-end check of the admin dashboard's Editions pages (admin/channels.js)
// against the real Worker (Miniflare, local D1, the admin/ files as Worker
// assets): every page opens, a new ebook listing is checked as it is typed,
// saved, gets a month of earnings and is deleted; Etsy asks for the owner's
// yes to its fees. Needs `npm install` in server/ first. SHOTS=<folder> saves screenshots.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };

const ROOT = path.join(__dirname, '..');
const API_PORT = 8174;
const API = `http://localhost:${API_PORT}`;
const PROJECT = 'flg-e2e';
const OWNER = 'owner@example.com';
const SHOTS = process.env.SHOTS;

(async () => {
  const { Miniflare } = await import(path.join(ROOT, 'server/node_modules/miniflare/dist/src/index.js'));
  const { makeSigner } = await import(path.join(ROOT, 'server/test/signer.mjs'));
  const signer = makeSigner(PROJECT);
  const mf = new Miniflare({
    port: API_PORT,
    modules: true,
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    modulesRoot: ROOT,
    scriptPath: path.join(ROOT, 'server/src/index.js'),
    compatibilityDate: '2026-08-01',
    d1Databases: ['DB'],
    assets: { directory: path.join(ROOT, 'admin'), binding: 'ASSETS', routerConfig: { invoke_user_worker_ahead_of_assets: true, has_user_worker: true } },
    bindings: { FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: API, ADMIN_TOKEN: 'break-glass-key-for-the-e2e-test', OWNER_EMAIL: OWNER, FIREBASE_WEB_API_KEY: 'e2e-key', TEST_JWKS: JSON.stringify(signer.jwks) },
  });
  const db = await mf.getD1Database('DB');
  for (const f of fs.readdirSync(path.join(ROOT, 'server/migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = fs.readFileSync(path.join(ROOT, 'server/migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
  await mf.ready;

  const browser = await chromium.launch();
  const problems = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('https://identitytoolkit.googleapis.com/**', async (r) => {
      const body = JSON.parse(r.request().postData() || '{}');
      if (r.request().url().includes('signInWithPassword')) {
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ localId: 'owner-uid', email: body.email, idToken: signer.token({ sub: 'owner-uid', email: body.email, email_verified: true }), refreshToken: 'r1', expiresIn: '3600' }) });
      }
      return r.fulfill({ contentType: 'application/json', body: '{}' });
    });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) problems.push(m.text()); });
    page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(`${API}/admin/`);
    await page.fill('#login-email', OWNER);
    await page.fill('#login-password', 'right-password');
    await page.click('#login-form button[type=submit]');
    await page.waitForSelector('#app:not([hidden]) .tile');
    for (const [id, words] of [['ebooks', 'Apple Books'], ['print', 'IngramSpark'], ['packs', 'Payhip'], ['portals', 'CrazyGames'], ['reddit', 'Reddit'], ['msstore', 'Microsoft Store']]) {
      await page.click(`#nav-list a[href="#ed-${id}"]`);
      await page.waitForSelector(`[data-view="ed-${id}"] [data-ch-rows] td`);
      assert((await page.textContent(`[data-view="ed-${id}"]`)).includes(words), `The ${id} page opens and lists ${words}`);
    }
    await page.click('#nav-list a[href="#ed-portals"]');
    await page.waitForSelector('[data-view="ed-portals"] a[href$="the-fantastical-logic-grid-poki.zip"]');
    assert(true, 'Game sites links each site\'s zip on the web-portal release');
    assert(await page.isDisabled('[data-view="ed-portals"] [data-ch-build]'), 'Build now waits for the dispatch token');

    await page.click('#nav-list a[href="#ed-ebooks"]');
    const s = '[data-view="ed-ebooks"]';
    await page.waitForSelector(`${s} [data-ch-new]`);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'editions-ebooks.png'), fullPage: true });
    await page.click(`${s} [data-ch-new]`);
    await page.waitForSelector(`${s} #ch-title`);
    assert(/Add a title/.test(await page.textContent(`${s} [data-ch-check]`)), 'The check lists what is missing');
    await page.fill(`${s} #ch-title`, 'The Fantastical Logic Grid Casebook');
    await page.fill(`${s} #ch-desc`, 'Twenty-five new story logic grid cases. Read the clues, fill the grid, close the case. Tap to check every answer.');
    await page.fill(`${s} #ch-kw-0`, 'logic grid puzzles');
    await page.fill(`${s} #ch-price`, '3.99');
    await page.waitForFunction(() => /Ready for the store/.test(document.querySelector('[data-view="ed-ebooks"] [data-ch-check]').textContent));
    assert(true, 'A complete listing is ready for the store');
    assert(/\$2\.79 for each sale at Apple Books/.test(await page.textContent(`${s} [data-ch-earn]`)), 'It shows what a sale earns');
    await page.fill(`${s} #ch-kw-1`, 'bestseller puzzles');
    assert(/bestseller/.test(await page.textContent(`${s} [data-ch-check]`)), 'Claims like bestseller are flagged');
    await page.fill(`${s} #ch-kw-1`, 'deduction');
    await page.check(`${s} [data-ch-step="0"]`);
    await page.click(`${s} [data-ch-save]`);
    await page.waitForSelector(`${s} [data-ch-rows] [data-ch-open]`);
    assert(/Ready for the store/.test(await page.textContent(`${s} [data-ch-rows]`)), 'Saved, and listed as ready');
    await page.fill(`${s} #ch-u`, '12');
    await page.fill(`${s} #ch-r`, '33.48');
    await page.click(`${s} [data-ch-sale]`);
    await page.waitForFunction(() => /\$33\.48/.test(document.querySelector('[data-view="ed-ebooks"] [data-ch-tiles]').textContent));
    assert(true, 'A month of earnings shows in the totals');
    await page.selectOption(`${s} #ch-store`, 'kobo');
    assert(/Kobo Plus/.test(await page.textContent(`${s} [data-ch-editor]`)), 'Changing the store shows that store\'s steps');
    await page.selectOption(`${s} #ch-store`, 'apple');

    await page.click('#nav-list a[href="#ed-packs"]');
    const p = '[data-view="ed-packs"]';
    await page.waitForSelector(`${p} [data-ch-new]`);
    await page.click(`${p} [data-ch-new]`);
    await page.selectOption(`${p} #ch-store`, 'etsy');
    assert(/charges fees/.test(await page.textContent(`${p} [data-ch-check]`)), 'Etsy asks for Bobby\'s yes to its fees');
    await page.click(`${p} [data-ch-close]`);
    await page.waitForSelector('#dialog[open]');
    assert(/Close without saving/.test(await page.textContent('#dialog')), 'Closing with changes asks first');
    await page.click('#dialog-ok');

    await page.click('#nav-list a[href="#ed-ebooks"]');
    await page.click(`${s} [data-ch-open]`);
    await page.waitForSelector(`${s} [data-ch-delete]`);
    await page.click(`${s} [data-ch-delete]`);
    await page.waitForSelector('#dialog[open]');
    await page.click('#dialog-ok');
    await page.waitForFunction(() => /No listings yet/.test(document.querySelector('[data-view="ed-ebooks"] [data-ch-rows]').textContent));
    assert(true, 'Deleted after the confirmation');
    assert(!problems.length, `No page errors${problems.length ? `: ${problems.join(' | ')}` : ''}`);
  } finally {
    await browser.close();
    await mf.dispose();
  }
})().catch((e) => { console.error(e); process.exit(1); });
