// Responsive layout check in headless Chromium: the home screen, a Hard
// puzzle and the Settings dialog at phone, tablet, laptop and monitor sizes,
// at 200% zoom and at the desktop app's smallest window. At every size the
// page must not scroll sideways (the grid may scroll inside its own frame),
// every button, field and grid cell must be at least 44 px, and on wide
// screens the scene sits beside the story so the grid comes up into view.
// On PCs and tablets on their side the grid's squares stay big, and on phones
// the sticky app bar keeps to two short rows. On PCs (1200 px and wider) the
// grid is pinned under the app bar and the clues scroll in their own column.
// The Menu (with every item shown) must fit below the app bar, scroll inside
// itself to its last item, and have a solid background.
// SHOTS=<folder> saves a screenshot of each (CI keeps them as an artifact).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };
const SHOTS = process.env.SHOTS;

const SIZES = [
  ['phone 320', 320, 640], ['phone 390', 390, 844], ['phone on its side', 844, 390],
  ['tablet portrait', 768, 1024], ['tablet landscape', 1024, 768], ['laptop', 1366, 768],
  ['monitor', 1920, 1080], ['large monitor', 2560, 1440],
  // 200% zoom on a 1280 x 800 laptop is a 640 x 400 CSS-pixel viewport.
  ['200% zoom', 640, 400], ['desktop app, smallest window', 360, 480],
];

// Problems on the page as it is now: sideways scrolling and small targets.
const inspect = () => {
  const vw = document.documentElement.clientWidth;
  const small = [];
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary, td.c')) {
    if (el.matches('table.lg.fit td.c')) continue; // a grid made to fit the screen (checked below)
    if (el.closest('[hidden], .sr-only, .skip')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    let r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (el.tagName === 'A' && cs.display === 'inline') continue; // links inside a sentence
    if (el.matches('input[type=radio], input[type=checkbox]') && el.closest('label')) r = el.closest('label').getBoundingClientRect();
    if (Math.round(Math.min(r.width, r.height)) < 44) small.push(`${el.id ? `#${el.id}` : el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return { sideways: document.documentElement.scrollWidth - vw, small: [...new Set(small)] };
};

(async () => {
  const server = spawn('node', [path.join(__dirname, 'serve.mjs'), path.join(__dirname, '..', 'dist', 'web'), '8131'], { stdio: 'ignore' });
  await require('./wait-port.cjs')('8131');
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [name, width, height] of SIZES) {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
      const file = (s) => SHOTS && path.join(SHOTS, `${name.replace(/[^a-z0-9]+/gi, '-')}-${s}.png`);
      await page.goto('http://localhost:8131/');
      await page.waitForSelector('#tier-choices input');
      // The welcome window can open a moment after the home screen on a busy machine.
      await page.waitForSelector('#dlg-welcome[open]', { timeout: 3000 }).catch(() => {});
      if (await page.locator('#dlg-welcome[open]').count()) await page.keyboard.press('Escape');

      let p = await page.evaluate(inspect);
      assert(await page.evaluate(() => document.querySelector('#view-seg').hidden), `${name}: the Grid / List switch is hidden on the home screen`);
      assert(await page.locator('#howto-btn').isVisible() && !(await page.locator('#intro-btn').count()), `${name}: the main page shows How to play at the top, and the Introduction is under Help`);
      if (SHOTS) await page.screenshot({ path: file('home'), fullPage: true });
      assert(p.sideways <= 0, `${name} (${width} x ${height}): the home screen does not scroll sideways`);
      assert(!p.small.length, `${name}: every target on the home screen is at least 44 px${p.small.length ? ` (${p.small.join(', ')})` : ''}`);

      // Menu with every item shown (as for a signed-in player on the website).
      await page.evaluate(() => document.querySelectorAll('#app-menu [hidden]').forEach((el) => { el.hidden = false; }));
      await page.click('#menu-btn');
      await page.waitForSelector('#app-menu:not([hidden])');
      const m = await page.evaluate(() => {
        const menu = document.querySelector('#app-menu'), last = menu.lastElementChild;
        menu.scrollTop = menu.scrollHeight;
        const r = menu.getBoundingClientRect(), l = last.getBoundingClientRect();
        const bg = getComputedStyle(menu).backgroundColor, a = bg.match(/[\d.]+/g);
        return { bottom: r.bottom, lastIn: l.top >= r.top - 1 && l.bottom <= r.bottom + 1, opaque: !(a && a.length === 4 && +a[3] < 1) && bg !== 'transparent' };
      });
      if (SHOTS) await page.screenshot({ path: file('menu') });
      assert(m.bottom <= height + 1, `${name}: the Menu fits on screen (bottom ${Math.round(m.bottom)} px)`);
      assert(m.lastIn, `${name}: the Menu scrolls to its last item`);
      assert(m.opaque, `${name}: the Menu has a solid background`);
      await page.keyboard.press('Escape');
      await page.evaluate(() => { const menu = document.querySelector('#app-menu'); if (!menu.hidden) document.querySelector('#menu-btn').click(); });

      await page.check('input[name=tier][value=hard]', { force: true });
      await page.click('#gen-btn');
      await page.waitForSelector('#screen-play:not([hidden])', { timeout: 60000 });
      await page.waitForSelector('td.c');
      p = await page.evaluate(inspect);
      if (SHOTS) await page.screenshot({ path: file('play'), fullPage: true });
      assert(p.sideways <= 0, `${name}: the puzzle screen does not scroll sideways`);
      assert(!p.small.length, `${name}: every target on the puzzle screen is at least 44 px${p.small.length ? ` (${p.small.join(', ')})` : ''}`);
      // While a puzzle is open the bar is one slim row: Back, logo, Grid / List, Help and Menu.
      const bar = await page.evaluate(() => {
        const vis = (q) => { const el = document.querySelector(q); return !!el && el.getClientRects().length > 0; };
        const tops = ['#back-btn', '#home-btn', '#view-seg', '#help-btn', '#menu-btn'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().top));
        return { strip: vis('.topstrip'), edu: vis('#educators-link'), chip: vis('#player-chip'), seg: vis('#view-seg'), spread: Math.max(...tops) - Math.min(...tops), h: document.querySelector('.appbar').offsetHeight };
      });
      assert(!bar.strip && !bar.edu && !bar.chip && bar.seg, `${name}: the puzzle's bar shows only Back, the logo, Grid / List, Help and Menu`);
      assert(bar.spread <= 8 && bar.h <= 76, `${name}: the puzzle's bar is one row (${bar.h} px high)`);
      const frame = await page.evaluate(() => { const f = document.querySelector('#gridframe').getBoundingClientRect(); return { right: f.right, h: f.height }; });
      assert(frame.right <= width && frame.h <= height, `${name}: the grid's frame fits on screen`);
      // The grid never scrolls sideways: on a narrow screen it fits the frame's
      // width (Bobby, 2026-10-31); otherwise the squares stay 44 px.
      const g = await page.evaluate(() => { const f = document.querySelector('#gridframe'); return { over: f.scrollWidth - f.clientWidth, fit: !!f.querySelector('table.lg.fit'), cell: f.querySelector('td.c').getBoundingClientRect().width }; });
      assert(g.over <= 0, `${name}: the grid fits its frame's width, no sideways scrolling (${Math.round(g.cell)} px squares)`);
      if (!g.fit) assert(g.cell >= 44, `${name}: grid cells are ${Math.round(g.cell)} px`);
      // PCs and tablets on their side: the grid gets the room it needs, so the
      // squares stay big (a narrow grid column once shrank them to 12 px).
      if (width >= 1024) assert(g.cell >= 36, `${name}: the grid's squares stay big on a wide screen (${Math.round(g.cell)} px)`);
      // Phones: the sticky bar keeps to two short rows on a puzzle.
      if (width >= 360 && width < 600 && height > 560) {
        const bar = await page.evaluate(() => document.querySelector('.appbar').getBoundingClientRect().height);
        assert(bar <= 132, `${name}: the app bar is two short rows on a puzzle (${Math.round(bar)} px)`);
      }
      if (width >= 1100) {
        const top = await page.evaluate(() => document.querySelector('#grid-region').getBoundingClientRect().top + scrollY);
        const scene = await page.evaluate(() => { const s = document.querySelector('#scene').getBoundingClientRect(), t = document.querySelector('#story').getBoundingClientRect(); return { beside: s.left >= t.right, top: Math.abs(s.top - t.top) }; });
        assert(scene.beside && scene.top < 2, `${name}: the scene sits beside the story, so the grid starts at ${Math.round(top)} px`);
      }
      // PCs, the desktop app and big tablets on their side: the grid is pinned
      // under the app bar and the clues scroll in their own column (Bobby, 2026-11-01).
      if (width >= 1200 && height > 560) {
        const pin = await page.evaluate(async () => {
          const bar = document.querySelector('.appbar').getBoundingClientRect().height;
          const play = document.querySelector('.play'), side = document.querySelector('.play > .side'), grid = document.querySelector('#grid-region');
          window.scrollTo(0, play.getBoundingClientRect().top + scrollY - bar - 8);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const g0 = grid.getBoundingClientRect(), s0 = side.getBoundingClientRect();
          side.scrollTop = side.scrollHeight;
          await new Promise((r) => requestAnimationFrame(r));
          const g1 = grid.getBoundingClientRect();
          const last = side.querySelector('#check-answers').getBoundingClientRect();
          return { bar, gTop: g0.top, gBottom: g0.bottom, sTop: s0.top, sBottom: s0.bottom, moved: Math.abs(g1.top - g0.top), scrolls: side.scrollHeight > side.clientHeight, scrolled: side.scrollTop > 0, lastIn: last.bottom <= s0.bottom + 1 && last.top >= s0.top - 1, sticky: getComputedStyle(grid).position };
        });
        assert(pin.sticky === 'sticky' && pin.gTop >= pin.bar - 1 && pin.gBottom <= height + 1, `${name}: the grid is pinned under the app bar and fits on screen (${Math.round(pin.gTop)}-${Math.round(pin.gBottom)} px)`);
        assert(pin.sTop >= pin.bar - 1 && pin.sBottom <= height + 1, `${name}: the clues column fits on screen beside the grid`);
        assert(!pin.scrolls || (pin.scrolled && pin.moved < 1 && pin.lastIn), `${name}: the clues scroll on their own to Check answers while the grid stays put`);
        if (SHOTS) await page.screenshot({ path: file('play-pinned') });
        await page.evaluate(() => { document.querySelector('.play > .side').scrollTop = 0; window.scrollTo(0, 0); });
      } else if (width >= 1024) {
        assert(await page.evaluate(() => getComputedStyle(document.querySelector('#grid-region')).position !== 'sticky'), `${name}: the grid is not pinned where the clues sit under it`);
      }
      // The Grid / List switch sits in the app bar, so it stays in reach after scrolling down.
      if (height > 560) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForTimeout(100);
        const seg = await page.evaluate(() => { const r = document.querySelector('#view-seg').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, w: r.width }; });
        assert(seg.w > 0 && seg.top >= 0 && seg.bottom <= height, `${name}: the Grid / List switch stays on screen after scrolling down`);
        await page.click('#view-seg label:nth-child(2)');
        assert(await page.evaluate(() => !document.querySelector('#listview').hidden && document.querySelector('#gridframe').hidden), `${name}: the switch in the app bar shows the list`);
        if (SHOTS) await page.screenshot({ path: file('play-scrolled') });
        await page.click('#view-seg label:nth-child(1)');
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      if (height <= 560) {
        assert(await page.evaluate(() => getComputedStyle(document.querySelector('.appbar')).position !== 'sticky'), `${name}: the app bar scrolls away on a short screen`);
      }

      await page.evaluate(() => document.querySelector('#dlg-settings').showModal());
      await page.waitForTimeout(100);
      p = await page.evaluate(() => { const d = document.querySelector('#dlg-settings').getBoundingClientRect(); return { fits: d.left >= 0 && d.right <= innerWidth && d.height <= innerHeight }; });
      const t = await page.evaluate(inspect);
      if (SHOTS) await page.screenshot({ path: file('settings') });
      assert(p.fits && t.sideways <= 0, `${name}: Settings fits on screen`);
      assert(!t.small.length, `${name}: every target in Settings is at least 44 px${t.small.length ? ` (${t.small.join(', ')})` : ''}`);
      await ctx.close();
    }
    // Zoomed out below 100%, the thin lines between squares are still a whole
    // screen pixel, so none fade away (player reports WS-PKM3P73Y, WS-D98NSFMF).
    for (const dpr of [0.67, 1, 2]) {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: dpr });
      const page = await ctx.newPage();
      await page.addInitScript(() => localStorage.setItem('flg.settings', JSON.stringify({ introOffered: true, sound: false, coach: false })));
      await page.goto('http://localhost:8131/');
      await page.waitForSelector('#tier-choices input');
      await page.click('#gen-btn');
      await page.waitForSelector('#screen-play:not([hidden]) td.c', { timeout: 60000 });
      await page.waitForTimeout(300);
      const w = await page.evaluate(() => { const td = document.querySelector('td.c:not(.bB)'); return parseFloat(getComputedStyle(td).borderBottomWidth) * devicePixelRatio; });
      assert(w >= 0.99, `at ${Math.round(dpr * 100)}% the lines between squares are at least one screen pixel (${w.toFixed(2)})`);
      await ctx.close();
    }
    assert(!errors.length, `no script errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
