// Accessibility: captions show the words of every spoken line on screen
// (off until the player turns them on), and Reduce motion stops animations and solve effects.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };

(async () => {
  const server = spawn('node', [path.join(__dirname, 'serve.mjs'), path.join(__dirname, '..', 'dist', 'web'), '8148'], { stdio: 'ignore' });
  await require('./wait-port.cjs')('8148');
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('http://localhost:8148/');
    await page.waitForSelector('#dlg-welcome[open]');
    await page.click('#welcome-skip');
    await page.waitForSelector('#screen-play:not([hidden])', { timeout: 30000 });

    // Captions are off to start with: a spoken line shows no words.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('flg-caption', { detail: { who: 'narrator', text: 'Hello there.' } })));
    await page.waitForTimeout(200);
    assert(await page.locator('#speech-caption').isHidden(), 'captions are off unless the player turns them on');
    await page.click('#menu-btn'); await page.click('[data-cmd=settings]');
    await page.waitForSelector('#dlg-settings[open]');
    assert(!(await page.locator('#dlg-settings input[name=showCaptions]').isChecked()), 'the Captions box starts unticked');
    await page.check('#dlg-settings input[name=showCaptions]');
    await page.keyboard.press('Escape');

    // With captions on, reading the story aloud shows its words.
    await page.click('#read-story');
    await page.waitForSelector('#speech-caption:not([hidden])', { timeout: 10000 });
    const words = await page.textContent('#speech-caption');
    assert(/:/.test(words) && words.length > 20, 'reading aloud shows the words on screen');
    const box = await page.locator('#speech-caption').boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= 390, 'the caption fits the phone screen');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('flg-caption', { detail: null })));
    await page.waitForSelector('#speech-caption', { state: 'hidden' });
    assert(true, 'the caption goes when the voice stops');

    await page.click('#menu-btn'); await page.click('[data-cmd=settings]');
    await page.waitForSelector('#dlg-settings[open]');
    assert(await page.locator('#dlg-settings input[name=showCaptions]').isChecked(), 'captions stay on once turned on');
    await page.uncheck('#dlg-settings input[name=showCaptions]');
    await page.check('#dlg-settings input[name=stillMotion]');
    assert(await page.evaluate(() => document.documentElement.classList.contains('still')), 'Reduce motion turns animations off');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('flg-caption', { detail: { who: 'narrator', text: 'Hello there.' } })));
    await page.waitForTimeout(200);
    assert(await page.locator('#speech-caption').isHidden(), 'with captions off, no words are shown');
    assert(!errors.length, `no page errors ${errors.join(' | ')}`);
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
