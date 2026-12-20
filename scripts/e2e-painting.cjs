// While the AI painting of a story's scene is on its way, the simple built-in
// picture sits blurred behind "Painting the scene…", so players never take it
// for the story's picture (player report WS-D8PB7HXE). When the painting
// arrives it replaces it; if none comes, the built-in picture comes back into
// focus.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };
// A tiny valid JPEG (1 x 1 px).
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

(async () => {
  const server = spawn('node', [path.join(__dirname, 'serve.mjs'), path.join(__dirname, '..', 'dist', 'web'), '8143'], { stdio: 'ignore' });
  await require('./wait-port.cjs')('8143');
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const outcome of ['arrives', 'fails']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(String(e)));
      let release;
      const held = new Promise((r) => { release = r; });
      // Test builds have no game server: point the game at a stand-in one on
      // this test server, which only answers picture requests.
      await page.route('**/js/cloud-config.js', async (route) => {
        const res = await route.fetch();
        await route.fulfill({ response: res, body: (await res.text()).replace(/learnUrl:\s*(['"])[^'"]*\1/, 'learnUrl:"http://localhost:8143/cloud"') });
      });
      await page.route('**/cloud/**', (route) => (route.request().url().endsWith('/v1/picture') ? route.fallback() : route.fulfill({ status: 404, body: '' })));
      await page.route('**/cloud/v1/picture', async (route) => {
        await held;
        if (outcome === 'arrives') await route.fulfill({ status: 200, contentType: 'image/jpeg', body: JPEG });
        else await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"used_up"}' });
      });
      await page.addInitScript(() => localStorage.setItem('flg.settings', JSON.stringify({ introOffered: true, sound: false, coach: false, aiPictures: 'scene' })));
      await page.goto('http://localhost:8143/');
      await page.waitForSelector('#tier-choices input');
      await page.click('#gen-btn');
      await page.waitForSelector('#screen-play:not([hidden])', { timeout: 60000 });
      await page.waitForSelector('#scene .painting', { timeout: 10000 });
      const during = await page.evaluate(() => { const sc = document.querySelector('#scene'); const svg = sc.querySelector(':scope > svg'); return { painting: sc.classList.contains('is-painting'), blur: svg ? getComputedStyle(svg).filter : '' }; });
      assert(during.painting && /blur/.test(during.blur), `${outcome}: the built-in picture is blurred behind "Painting the scene…" (${during.blur})`);
      release();
      await page.waitForFunction(() => !document.querySelector('#scene').classList.contains('is-painting'), null, { timeout: 10000 });
      const after = await page.evaluate(() => ({ img: !!document.querySelector('#scene .ai-scene img'), svg: !!document.querySelector('#scene > svg'), tag: !!document.querySelector('#scene .painting') }));
      if (outcome === 'arrives') assert(after.img && !after.tag, 'arrives: the painting replaces the built-in picture');
      else assert(after.svg && !after.tag, 'fails: the built-in picture comes back into focus');
      await ctx.close();
    }
    assert(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
