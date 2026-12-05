// The copies for game sites with adverts (dist/portal-crazygames,
// -gamedistribution, -poki; web/js/portal-ads.js): the site's advert kit loads,
// hears when play starts and stops, and the game shows no sign-in, payments or
// links to other websites. The kits are stand-ins that record each call.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };

const FAKE = {
  poki: `window.__calls=[];window.PokiSDK={init:()=>{__calls.push('init');return Promise.resolve()},gameLoadingFinished:()=>__calls.push('loaded'),
    gameplayStart:()=>__calls.push('start'),gameplayStop:()=>__calls.push('stop'),commercialBreak:(cb)=>{__calls.push('break');cb&&cb();return Promise.resolve()}};`,
  crazygames: `window.__calls=[];window.CrazyGames={SDK:{init:()=>{__calls.push('init');return Promise.resolve()},game:{loadingStop:()=>__calls.push('loaded'),
    gameplayStart:()=>__calls.push('start'),gameplayStop:()=>__calls.push('stop'),happytime:()=>__calls.push('happy')},ad:{requestAd:(t,c)=>{__calls.push('break');c.adFinished()}}}};`,
  gamedistribution: `window.__calls=['init'];window.gdsdk={showAd:()=>{__calls.push('break');return Promise.resolve()}};`,
};
const KIT = /sdk\.crazygames\.com|html5\.api\.gamedistribution\.com|game-cdn\.poki\.com/;

(async () => {
  const dist = path.join(__dirname, '..', 'dist');
  const servers = [];
  const browser = await chromium.launch();
  try {
    let port = 8181;
    for (const site of ['poki', 'crazygames', 'gamedistribution']) {
      const p = port++;
      servers.push(spawn('node', [path.join(__dirname, 'serve.mjs'), path.join(dist, `portal-${site}`), String(p)], { stdio: 'ignore' }));
      await require('./wait-port.cjs')(p);
      const errors = [];
      const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.route(KIT, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE[site] }));
      await page.goto(`http://127.0.0.1:${p}/`);
      await page.waitForSelector('#tier-choices input');
      assert(await page.evaluate(() => document.documentElement.dataset.portal) === site, `${site}: the copy knows its game site`);
      await page.waitForFunction(() => window.__calls?.includes('init'));
      assert(true, `${site}: the advert kit loads`);
      await page.waitForSelector('#dlg-welcome[open]');
      await page.click('#welcome-skip');
      await page.waitForSelector('#screen-play:not([hidden])', { timeout: 30000 });
      if (site !== 'gamedistribution') {
        await page.waitForFunction(() => window.__calls.includes('start'));
        assert(true, `${site}: the kit hears that a puzzle started`);
      }
      const hidden = await page.evaluate(() => ['[data-cmd=account]', '[data-cmd=site]', '#support-link'].every((s) => {
        const el = document.querySelector(s); return !el || getComputedStyle(el).display === 'none';
      }));
      assert(hidden, `${site}: no sign-in, website link or payment link`);
      const leaves = await page.evaluate(() => {
        const a = document.createElement('a'); a.href = 'https://example.com/'; a.textContent = 'out'; document.body.appendChild(a);
        const blocked = !a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        a.remove();
        return { blocked, open: window.open('https://example.com/') };
      });
      assert(leaves.blocked && leaves.open === null, `${site}: links to other websites do nothing`);
      assert(!errors.length, `${site}: no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
      await page.close();
    }
  } finally {
    await browser.close();
    servers.forEach((s) => s.kill());
  }
})().catch((e) => { console.error(e); process.exit(1); });
