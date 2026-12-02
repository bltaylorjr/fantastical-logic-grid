// Calm mode: no clock, no races or scoreboard, softer sound and gentle hint
// words, picked on the New puzzle form or in Settings. Solves still count.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };

(async () => {
  const server = spawn('node', [path.join(__dirname, 'serve.mjs'), path.join(__dirname, '..', 'dist', 'web'), '8147'], { stdio: 'ignore' });
  await require('./wait-port.cjs')('8147');
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('http://localhost:8147/');
    await page.waitForSelector('#dlg-welcome[open]');
    await page.keyboard.press('Escape');
    assert(await page.locator('#calm-pick').isVisible(), 'Calm mode can be picked on the New puzzle form');
    assert(!(await page.evaluate(() => document.documentElement.classList.contains('calm'))), 'calm mode starts off');
    await page.check('#calm-pick');
    assert(await page.evaluate(() => document.documentElement.classList.contains('calm') && JSON.parse(localStorage.getItem('flg.settings')).calm === true), 'ticking it turns calm mode on and remembers it');
    assert(await page.locator('#compete-section').isHidden(), 'no races in calm mode');

    await page.click('#quick-btn');
    await page.waitForSelector('#screen-play:not([hidden])', { timeout: 30000 });
    assert(await page.locator('#timer').isHidden(), 'no clock while solving');
    await page.click('[data-act=hint]');
    await page.waitForSelector('#hintbox:not([hidden])');
    assert(/No rush|another look/.test(await page.textContent('#hintbox')), 'hints start with gentle words');
    await page.click('#hint-close');

    await page.evaluate(() => {
      const S = window.__flg.state;
      for (const [k, td] of S.grid.cells) {
        const [a, b] = k.split('|');
        const yes = S.puzzle.solution.some((r) => Object.values(r).includes(a) && Object.values(r).includes(b));
        if (yes && S.marks.get(k) !== 'O') { if (S.marks.get(k) === 'X') td.click(); td.click(); if (S.marks.get(k) !== 'O') td.click(); }
      }
    });
    await page.waitForSelector('#solved:not([hidden])', { timeout: 15000 });
    assert(!/Time/.test(await page.textContent('#solved-stats')), 'the solved panel shows no time');

    // Settings has the same switch.
    await page.click('#menu-btn'); await page.click('[data-cmd=settings]');
    await page.waitForSelector('#dlg-settings[open]');
    assert(await page.locator('#dlg-settings input[name=calm]').isChecked(), 'Settings shows calm mode on');
    await page.uncheck('#dlg-settings input[name=calm]');
    assert(!(await page.evaluate(() => document.documentElement.classList.contains('calm'))), 'turning it off in Settings brings the usual game back');
    assert(!errors.length, `no page errors ${errors.join(' | ')}`);
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
