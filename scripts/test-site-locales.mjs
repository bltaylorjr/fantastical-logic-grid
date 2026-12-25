// The front page saved in each starter language (scripts/site-locales.mjs),
// on a copy of the built site with a stand-in translator: words are
// translated, scripts, data and "translate=no" parts are left alone, and each
// version has its language, canonical address and hreflang links.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mapPage, writeLocalePages } from './site-locales.mjs';

const BASE = 'https://thelogicgrid.com';
// mapPage on a small page.
const html = '<html lang="en"><head><meta charset="utf-8"><title>Pick your puzzle</title><meta name="description" content="Free puzzle games"></head><body><h1 title="The games">Pick your puzzle.</h1><p translate="no">The Logic Grid <b>stays</b></p><script>var a = "Do not touch";</script><svg><text>Logo</text></svg><img alt="A grid"><p>Fish &amp; chips</p></body></html>';
const seen = [];
const out = mapPage(html, (t) => { seen.push(t); return `«${t}»`; });
assert.deepEqual(seen.sort(), ['A grid', 'Fish & chips', 'Free puzzle games', 'Pick your puzzle', 'Pick your puzzle.', 'The games'].sort());
assert.ok(out.includes('<p translate="no">The Logic Grid <b>stays</b></p>'), 'translate="no" is kept');
assert.ok(out.includes('var a = "Do not touch";'), 'scripts are kept');
assert.ok(out.includes('<text>Logo</text>'), 'pictures are kept');
assert.ok(out.includes('<p>«Fish &amp; chips»</p>'), 'text is escaped again');
assert.ok(out.includes('content="«Free puzzle games»"') && out.includes('alt="«A grid»"'));

// The real front page, on a copy of the built site.
const site = join(process.cwd(), 'dist', 'site');
assert.ok(existsSync(join(site, 'index.html')), 'run npm run build first');
const dir = mkdtempSync(join(tmpdir(), 'flg-locales-'));
try {
  cpSync(join(site, 'index.html'), join(dir, 'index.html'));
  cpSync(join(site, 'sitemap.xml'), join(dir, 'sitemap.xml'));
  const english = readFileSync(join(dir, 'index.html'), 'utf8');
  let calls = 0;
  // Spanish and Hindi translate; Japanese comes back half done (the day's allowance ran out).
  const fetchImpl = async (url, { body }) => {
    calls++;
    const { to, texts } = JSON.parse(body);
    assert.ok(texts.length <= 40);
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ texts: texts.map((t, i) => (to === 'ja' && i % 2 ? null : `‹${to}› ${t}`)) }) };
  };
  const built = await writeLocalePages({ site: dir, base: BASE, cloud: 'https://api.example', fetchImpl, languages: ['es', 'hi', 'ja', 'ar'] });
  assert.deepEqual(built, ['es', 'hi', 'ar'], 'a language only half translated waits');
  assert.ok(!existsSync(join(dir, 'ja')), 'no Japanese page yet');
  const es = readFileSync(join(dir, 'es', 'index.html'), 'utf8');
  assert.ok(es.includes('<html lang="es" data-page-lang="es"'));
  assert.ok(readFileSync(join(dir, 'ar', 'index.html'), 'utf8').includes('<html lang="ar" dir="rtl" data-page-lang="ar"'), 'Arabic reads right to left');
  assert.ok(es.includes('<base href="../">'), 'links and scripts resolve from the site root');
  assert.ok(es.includes(`<link rel="canonical" href="${BASE}/es/">`));
  assert.ok(/<title>‹es› /.test(es), 'the title is translated');
  assert.ok(/<h1[^>]*>‹es› /.test(es), 'the heading is translated');
  const scripts = (h) => (h.match(/<script[\s\S]*?<\/script>/g) || []).join('\n');
  assert.equal(scripts(es), scripts(english), 'scripts and structured data are unchanged');
  for (const h of [es, readFileSync(join(dir, 'index.html'), 'utf8')]) {
    for (const want of ['hreflang="en"', 'hreflang="es"', 'hreflang="hi"', 'hreflang="ar"', 'hreflang="x-default"']) assert.ok(h.includes(want), `${want} is listed`);
    assert.ok(!h.includes('hreflang="ja"'));
  }
  const sm = readFileSync(join(dir, 'sitemap.xml'), 'utf8');
  for (const l of built) assert.ok(sm.includes(`<loc>${BASE}/${l}/</loc>`), `the sitemap lists /${l}/`);
  assert.ok(calls > 0);
  // No server: nothing is written.
  writeFileSync(join(dir, 'index.html'), english);
  assert.deepEqual(await writeLocalePages({ site: dir, base: BASE, cloud: '' }), []);
  assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), english);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log('Front page in other languages: translated, scripts kept, hreflang and sitemap written.');
