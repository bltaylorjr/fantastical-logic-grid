// Holiday bonus puzzles in every game (2026-12-25): a special edition out today
// shows a Holiday bonus box in each of the other games, with its note; the
// puzzle is the same for everyone (one seed), tells that holiday's own story,
// and reopens from the
// same button. The app page is marked as the website's game page (meta
// flg-daily) so it reads the website's files. Run after npm run build: node scripts/e2e-holiday-bonus.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };
const KIT = [['cage-math', 'cm'], ['sum-cross', 'sc'], ['picture-grid', 'pg'], ['more-or-less', 'ml'], ['skyline', 'sk'], ['star-field', 'sf'], ['loop-line', 'll'], ['island-bridges', 'ib'], ['crossword', 'cw']];
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const INDEX = { specials: [
  { id: `se-${today}-eid-al-fitr`, date: today, editionTitle: 'Eid al-Fitr bonus puzzle', note: 'Eid Mubarak! A test note.', title: 'T', theme: 'holiday', themeName: 'Holiday', topic: 'eid', difficulty: 'medium', difficultyName: 'Medium', categories: 4, items: 4 },
  { id: 'se-2020-01-01-old', date: '2020-01-01', editionTitle: 'An old edition', note: '', title: 'T', theme: 'holiday', topic: 'christmas', difficulty: 'medium', categories: 4, items: 4 },
] };

const fs = require('fs');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'dist', 'web', 'index.html'), 'utf8').replace('<head>', '<head><meta name="flg-daily" content="daily/">');
async function fake(ctx, index) {
  await ctx.route('http://localhost:8197/', (r) => r.fulfill({ contentType: 'text/html', body: HTML }));
  await ctx.route('**/specials/index.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(index) }));
}

(async () => {
  const server = spawn('node', [path.join(__dirname, 'serve.mjs'), path.join(__dirname, '..', 'dist', 'web'), '8197'], { stdio: 'ignore' });
  await require('./wait-port.cjs')('8197');
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
    await fake(ctx, INDEX);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    const open = async (card, screen) => {
      // The app reopens the game played last; otherwise pick it from the cards.
      await page.evaluate(() => localStorage.removeItem('flg.game')).catch(() => {});
      await page.goto('http://localhost:8197/');
      await page.waitForSelector('#screen-games:not([hidden]) #game-cards button');
      await page.click(`#game-cards .game-card[data-game="${card}"]`);
      await page.waitForSelector(`#${screen}-bonus:not([hidden]) button`, { timeout: 30000 });
    };
    for (const [card, P] of KIT) {
      await open(card, P);
      const box = await page.locator(`#${P}-bonus`).innerText();
      assert(/Eid al-Fitr bonus puzzle/.test(box) && /Eid Mubarak! A test note\./.test(box) && !/old edition/.test(box), `${card}: today's bonus box with its note, and no old edition`);
      await page.click(`#${P}-bonus button`);
      await page.waitForSelector(`#${P}-play-view:not([hidden])`, { timeout: 60000 });
      const story = await page.locator(`#${P}-story`).innerText();
      assert(/Eid/.test(story), `${card}: the bonus tells an Eid story (${story.slice(0, 70)}…)`);
      if (P === 'cm') {
        const first = await page.evaluate(() => JSON.parse(localStorage.getItem('flg.cm.prefs')).bonusGames);
        await open(card, P);
        assert(/Continue the holiday bonus puzzle/.test(await page.locator(`#${P}-bonus button`).innerText()), 'cage-math: the button continues the same bonus puzzle');
        await page.click(`#${P}-bonus button`);
        await page.waitForSelector(`#${P}-play-view:not([hidden])`);
        const again = await page.evaluate(() => JSON.parse(localStorage.getItem('flg.cm.prefs')).bonusGames);
        assert(JSON.stringify(first) === JSON.stringify(again), 'cage-math: no second copy is made');
      }
    }
    await open('ninetimesnine', 'np');
    assert(/Eid al-Fitr bonus puzzle/.test(await page.locator('#np-bonus').innerText()), 'ninetimesnine: today\'s bonus box');
    await page.click('#np-bonus button');
    await page.waitForSelector('#np-play-view:not([hidden])', { timeout: 60000 });
    assert(/Eid/.test(await page.locator('#np-story').innerText()), 'ninetimesnine: the bonus tells an Eid story');
    // The same puzzle for everyone: a fresh player gets the same grid.
    const grid = () => page.evaluate(() => { const g = JSON.parse(localStorage.getItem('flg.np.games')); return Object.values(g).find((x) => x.mode === 'bonus').p.givens.join(''); });
    const mine = await grid();
    const other = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
    await fake(other.context(), INDEX);
    await other.goto('http://localhost:8197/');
    await other.waitForSelector('#game-cards button');
    await other.click('#game-cards .game-card[data-game="ninetimesnine"]');
    await other.waitForSelector('#np-bonus:not([hidden]) button', { timeout: 30000 });
    await other.click('#np-bonus button');
    await other.waitForSelector('#np-play-view:not([hidden])', { timeout: 60000 });
    const theirs = await other.evaluate(() => { const g = JSON.parse(localStorage.getItem('flg.np.games')); return Object.values(g).find((x) => x.mode === 'bonus').p.givens.join(''); });
    assert(mine === theirs, 'every player gets the same bonus puzzle');
    // No special out: no box.
    const none = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
    await fake(none.context(), { specials: [INDEX.specials[1]] });
    await none.goto('http://localhost:8197/');
    await none.waitForSelector('#game-cards button');
    await none.click('#game-cards .game-card[data-game="cage-math"]');
    await none.waitForSelector('#cm-setup-view:not([hidden])');
    await none.waitForTimeout(1500);
    assert(await none.locator('#cm-bonus').isHidden(), 'no bonus box when no edition is out');
    assert(!errors.length, `no page errors ${errors.join(' | ')}`);
    console.log('Holiday bonus checks passed.');
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
