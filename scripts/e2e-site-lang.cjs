// End-to-end check of the website's language menu (web/js/site-lang.js) and
// the checked clue writer in the game (web/js/clue-view.js): the globe menu on
// the front page lists the 12 starter languages by their own names, a choice
// translates the page and follows the player to the other games' pages and
// the Fantastical Logic Grid, a visitor's browser language is offered once
// and never switched to by itself, and clues in a starter language are the
// writer's (never reworded by the page translator).
// The game's server is stood in for: Spanish gets its structure words, other
// languages a marker.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };
const API = 'http://localhost:8143';
const PORT = '8142';
const WORDS = [
  [/^The man\b/, 'El hombre'], [/^The woman\b/, 'La mujer'], [/^The person\b/, 'La persona'],
  [/^the person who\b/, 'la persona que'], [/\bPerson (\d)/g, 'La persona $1'], [/\bperson (\d)/g, 'la persona $1'],
  [/^Neither\b/, 'Ni'], [/\bneither\b/g, 'ni'], [/\bnor\b/g, 'ni'], [/\bnot\b/g, 'no'], [/\bnever\b/g, 'nunca'],
  [/\beither\b/g, 'o bien'], [/\bor\b/g, 'o'], [/^If\b/, 'Si'], [/\bthen\b/g, 'entonces'],
  [/\bthe other\b/g, 'la otra'], [/\bOf\b/g, 'De'], [/\bone\b/g, 'una'], [/\band\b/g, 'y'], [/\bexactly\b/g, 'exactamente'],
];
const tr = (to, t) => {
  if (to !== 'es') return `‹${to}› ${t}`;
  let out = t;
  for (const [rx, w] of WORDS) out = out.replace(rx, w);
  return `‹es› ${out}`;
};

async function context(browser, locale) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', locale });
  await ctx.addInitScript(() => {
    try { if (!localStorage.getItem('flg.settings')) localStorage.setItem('flg.settings', JSON.stringify({ introOffered: true })); } catch (e) { /* ignore */ }
    try { delete self.Translator; } catch (e) { /* not there */ }
  });
  await ctx.route('**/js/cloud-config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const CLOUD = { firebaseApiKey: '', syncUrl: '', learnUrl: '${API}', authUrl: '', tokenUrl: '', siteUrl: '', appVersion: 'test' };
export const cloudEnabled = () => false;
export const CLOUD_URL = CLOUD.learnUrl;` }));
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
  ctx.asked = [];
  await ctx.route(`${API}/**`, async (r) => {
    const req = r.request();
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, GET' } });
    const url = new URL(req.url());
    if (url.pathname === '/v1/translate') {
      const body = JSON.parse(req.postData());
      ctx.asked.push(...body.texts.map((t) => `${body.to}|${t}`));
      return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ texts: body.texts.map((t) => tr(body.to, t)) }) });
    }
    if (url.pathname === '/v1/config') return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ announcements: [], disabledThemes: [], features: { translate: true } }) });
    return r.fulfill({ status: 204, headers: cors, body: '' });
  });
  return ctx;
}

(async () => {
  const server = spawn('node', [path.join(__dirname, 'serve.mjs'), path.join(__dirname, '..', 'dist', 'site'), PORT], { stdio: 'ignore' });
  await require('./wait-port.cjs')(PORT);
  const browser = await chromium.launch();
  const errors = [];
  const watch = (page) => {
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Content Security Policy/.test(m.text())) errors.push(m.text()); });
  };
  try {
    // ---- An English browser: no offer, the menu works.
    const ctx = await context(browser, 'en-US');
    const page = await ctx.newPage();
    watch(page);
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForSelector('.lm-btn');
    assert((await page.textContent('.lm-btn')).includes('English (US)'), 'the front page has the language menu, showing English (US)');
    assert(await page.locator('.lm-offer').count() === 0, 'an English browser is not offered another language');
    assert(await page.getAttribute('[data-lang-menu]', 'translate') === 'no', 'the menu itself is never translated');
    await page.click('.lm-btn');
    const names = await page.$$eval('.lm-opt > span', (els) => els.map((e) => e.textContent));
    assert(names.length === 12, `the menu lists the 12 starter languages (${names.length})`);
    for (const n of ['Español', 'Português', 'Français', 'Deutsch', 'हिन्दी', 'العربية', '日本語', 'Русский', 'Türkçe', 'Bahasa Indonesia']) assert(names.some((x) => x.includes(n)), `${n} is named in its own language`);
    assert(await page.locator('.lm-pop img, .lm-pop [class*=flag]').count() === 0, 'no flags');
    assert(await page.locator('.lm-more select option').count() === 100, 'More languages lists all 100');
    await page.click('.lm-opt[data-code=es]');
    await page.waitForFunction(() => document.documentElement.lang === 'es');
    await page.waitForFunction(() => /‹es›/.test(document.querySelector('#hero-title').textContent), null, { timeout: 10000 });
    assert(true, 'choosing Español translates the front page');
    assert((await page.textContent('.lm-btn')).includes('Español'), 'the menu shows Español');
    assert(await page.evaluate(() => JSON.parse(localStorage.getItem('flg.settings')).language) === 'es', 'the choice is saved in the game setting');

    // ---- It follows the player to another game's page and the rules pages.
    await page.goto(`http://localhost:${PORT}/ninetimesnine/`);
    await page.waitForFunction(() => document.documentElement.lang === 'es');
    assert((await page.textContent('.lm-btn')).includes('Español'), 'another game\'s page opens in Español');
    await page.goto(`http://localhost:${PORT}/how-to-play/`);
    await page.waitForFunction(() => document.documentElement.lang === 'es');
    assert(true, 'the information pages open in Español');

    // ---- The Fantastical Logic Grid: the same choice; clues by the clue writer.
    await page.goto(`http://localhost:${PORT}/fantastical/`);
    await page.waitForSelector('#tier-choices input');
    await page.waitForFunction(() => document.documentElement.lang === 'es');
    assert((await page.textContent('.lm-btn')).includes('Español'), 'the game opens in Español, menu included');
    await page.check('input[name=tier][value=easy]', { force: true });
    await page.click('#gen-btn');
    await page.waitForSelector('#screen-play:not([hidden])', { timeout: 30000 });
    await page.waitForSelector('#clue-list li', { timeout: 30000 });
    await page.waitForFunction(() => [...document.querySelectorAll('#clue-list .txt')].some((t) => t.getAttribute('lang') === 'es'), null, { timeout: 20000 });
    const clues = await page.$$eval('#clue-list .txt', (els) => els.map((e) => ({ text: e.textContent, lang: e.getAttribute('lang'), tr: e.getAttribute('translate') })));
    assert(clues.every((c) => c.tr === 'no'), 'the page translator never rewords a clue');
    assert(clues.every((c) => c.lang === 'es' || c.lang === 'en'), 'each clue is the writer\'s Spanish or the exact English');
    assert(clues.filter((c) => c.lang === 'es').every((c) => !/\bPerson \d|the person who\b/.test(c.text)), 'written clues carry no English structure words');
    // Choosing English in the menu puts the original clues back.
    await page.click('.lm-btn');
    await page.click('.lm-opt[data-code="en-US"]');
    await page.waitForFunction(() => document.documentElement.lang === 'en-US');
    const back = await page.evaluate(() => ({ shown: [...document.querySelectorAll('#clue-list .txt')].map((t) => t.textContent), real: window.__flg.state.puzzle.clues.map((c) => c.text) }));
    assert(JSON.stringify(back.shown) === JSON.stringify(back.real), 'English shows the original clues');
    await ctx.close();

    // ---- A French browser: offered French once, never switched by itself.
    const fr = await context(browser, 'fr-FR');
    const p2 = await fr.newPage();
    watch(p2);
    await p2.goto(`http://localhost:${PORT}/`);
    await p2.waitForSelector('.lm-offer');
    assert(/français/i.test(await p2.textContent('.lm-offer')), 'a French browser is asked, in French');
    assert(await p2.evaluate(() => document.documentElement.lang) === 'en', 'the site does not switch by itself');
    await p2.click('.lm-offer .yes');
    await p2.waitForFunction(() => document.documentElement.lang === 'fr');
    assert(true, 'saying yes shows the site in French');
    await p2.goto(`http://localhost:${PORT}/`);
    await p2.waitForSelector('.lm-btn');
    assert(await p2.locator('.lm-offer').count() === 0, 'the offer is made only once');
    await fr.close();

    // ---- The front page saved in Spanish (scripts/site-locales.mjs) for search engines.
    const fs = require('fs');
    const site = path.join(__dirname, '..', 'dist', 'site');
    const keep = ['index.html', 'sitemap.xml'].map((f) => [f, fs.readFileSync(path.join(site, f))]);
    try {
      const { writeLocalePages } = await import('./site-locales.mjs');
      const fetchImpl = async (u, { body }) => { const { to, texts } = JSON.parse(body); return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ texts: texts.map((t) => `‹${to}› ${t}`) }) }; };
      await writeLocalePages({ site, base: 'https://thelogicgrid.com', cloud: 'https://api.example', fetchImpl, languages: ['es'] });
      const seo = await context(browser, 'en-US');
      const p3 = await seo.newPage();
      watch(p3);
      await p3.goto(`http://localhost:${PORT}/es/`);
      await p3.waitForSelector('.lm-btn');
      assert(await p3.evaluate(() => document.documentElement.lang) === 'es' && /‹es›/.test(await p3.textContent('#hero-title')), 'the saved Spanish front page opens in Spanish');
      assert(await p3.locator('.lm-btn .lm-now').textContent() === 'Español', 'its menu shows Español');
      await p3.waitForTimeout(800);
      assert(!seo.asked.some((a) => /‹es›/.test(a)), 'its Spanish words are not translated a second time');
      assert(await p3.evaluate(() => JSON.parse(localStorage.getItem('flg.settings')).language) === 'es', 'a visitor from a search keeps Español');
      await p3.goto(`http://localhost:${PORT}/`);
      await p3.waitForURL(/\/es\/$/);
      assert(true, 'the English front page sends a Spanish player to the Spanish one');
      await p3.click('.lm-btn');
      await p3.click('.lm-opt[data-code="en-US"]');
      await p3.waitForURL(`http://localhost:${PORT}/`);
      await p3.waitForFunction(() => document.documentElement.lang === 'en');
      assert(true, 'choosing English goes back to the English front page');
      await seo.close();
    } finally {
      for (const [f, b] of keep) fs.writeFileSync(path.join(site, f), b);
      fs.rmSync(path.join(site, 'es'), { recursive: true, force: true });
    }

    assert(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    console.log('\nWebsite language menu checks passed.');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.kill();
  }
})();
