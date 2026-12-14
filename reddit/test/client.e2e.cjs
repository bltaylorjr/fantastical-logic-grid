// The Reddit post's page with a stand-in server: the grid shows, taps cycle
// X and O, and placing every match sends the marks and shows the board.
const { chromium } = require('playwright');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };
(async () => {
  // file:// URLs, so the imports also work on Windows.
  const { pathToFileURL } = require('url');
  const { generatePuzzle } = await import(pathToFileURL(path.join(__dirname, '../../engine/src/index.js')).href);
  const { forPlayer } = await import(pathToFileURL(path.join(__dirname, '../src/server/logic.js')).href);
  const puzzle = generatePuzzle({ difficulty: 'easy', theme: 'mystery', seed: 'reddit-test' });
  const dist = path.join(__dirname, '..', 'dist', 'client');
  const browser = await chromium.launch();
  const errors = [];
  let sent = null;
  try {
    const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('https://app.test/**', async (r) => {
      const u = new URL(r.request().url());
      if (u.pathname === '/api/case') return r.fulfill({ json: { date: '2026-12-04', puzzle: forPlayer(puzzle), started: Date.now() - 30_000, solvedIn: null, board: { top: [], solvers: 0, myRank: null }, signedIn: true } });
      if (u.pathname === '/api/solve') { sent = JSON.parse(r.request().postData()); return r.fulfill({ json: { ok: true, seconds: 42, first: true, board: { top: [{ rank: 1, user: 'sleuth', seconds: 42 }], solvers: 1, myRank: 1 } } }); }
      const f = path.join(dist, u.pathname === '/' ? 'index.html' : u.pathname);
      return r.fulfill({ path: f });
    });
    await page.goto('https://app.test/');
    await page.waitForSelector('table.g td button');
    assert((await page.textContent('h1')) === puzzle.title, 'the case shows its title');
    const first = page.locator('table.g td button').first();
    await first.click();
    assert((await page.locator('table.g td button').first().textContent()) === '✕', 'one tap marks X');
    await page.locator('table.g td button').first().click();
    await page.locator('table.g td button').first().click();
    assert((await page.locator('table.g td button').first().textContent()) === '', 'three taps clear it');
    for (const row of puzzle.solution) {
      const ids = Object.values(row);
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        let b = page.locator(`td button[data-a="${ids[i]}"][data-b="${ids[j]}"]`);
        if (!(await b.count())) b = page.locator(`td button[data-a="${ids[j]}"][data-b="${ids[i]}"]`);
        await b.click(); await b.click();
      }
    }
    await page.waitForSelector('.msg.ok');
    assert(/Case closed in 0:42/.test(await page.textContent('#msg')), 'placing every match closes the case');
    assert(sent && sent.marks.every((m) => m.mark === 'O'), 'the marks went to the server');
    assert(/sleuth/.test(await page.textContent('#board')), 'the board shows');
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'reddit-post.png'), fullPage: true });
    assert(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);

    // The feed's launch card (entry "default"): it names the case and fits a
    // "regular" post (about 320px) without scrolling, as Reddit's review asks.
    const card = await browser.newPage({ viewport: { width: 360, height: 320 } });
    const cardErrors = [];
    card.on('pageerror', (e) => cardErrors.push(String(e)));
    await card.route('https://app.test/**', async (r) => {
      const u = new URL(r.request().url());
      if (u.pathname === '/api/summary') return r.fulfill({ json: { date: '2026-12-04', title: puzzle.title, difficulty: 'Easy', solvers: 3, solvedIn: null } });
      return r.fulfill({ path: path.join(dist, u.pathname) });
    });
    await card.goto('https://app.test/splash.html');
    await card.waitForFunction((t) => document.querySelector('#title').textContent === t, puzzle.title);
    assert(/3 detectives have solved it/.test(await card.textContent('#meta')), 'the launch card shows the case and its solvers');
    const fits = await card.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);
    assert(fits, 'the launch card fits the post without scrolling');
    assert(await card.isVisible('#open'), 'the launch card has an Open the case button');
    if (process.env.SHOTS) await card.screenshot({ path: path.join(process.env.SHOTS, 'reddit-launch-card.png') });
    assert(!cardErrors.length, `no launch card errors${cardErrors.length ? `: ${cardErrors.join(' | ')}` : ''}`);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
