// The front page saved in each starter language (website build only), so
// search engines find The Logic Grid in Spanish, Hindi, Arabic and the rest:
//   /es/  /pt/  /fr/  /de/  /hi/  /ar/  /zh/  /ja/  /id/  /tr/  /ru/
// Each is the English front page with its words translated once at build
// time by the game's own server (POST /v1/translate, which keeps every
// translation, so later builds cost nothing), with <html lang>, its own
// canonical address and hreflang links between all the versions (Google:
// "Tell Google about localized versions of your page"). A language is only
// written when nearly every text came back; otherwise that page waits for a
// later build. Without a server (tests, offline builds) no pages are written.
//
// The page keeps every script and link: a <base> points at the site root, so
// everything resolves as on the English page. js/site-lang.js shows the page
// as it is (no second translation) and moves a player whose language is
// different to the right version.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const LOCALES = ['es', 'pt', 'fr', 'de', 'hi', 'ar', 'zh', 'ja', 'id', 'tr', 'ru'];
const TAG = { pt: 'pt-BR', zh: 'zh-Hans' };
const RTL = new Set(['ar']);
const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'svg', 'template', 'textarea', 'code', 'pre']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const ATTRS = ['alt', 'title', 'placeholder', 'aria-label'];
const META = /^(description|og:title|og:description|twitter:title|twitter:description)$/;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: '\u00a0' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (ENT[e.toLowerCase()] != null) return ENT[e.toLowerCase()];
  if (/^#x/i.test(e)) return String.fromCodePoint(parseInt(e.slice(2), 16));
  if (/^#\d/.test(e)) return String.fromCodePoint(Number(e.slice(1)));
  return m;
});
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;');
const worth = (s) => (s.match(/\p{L}/gu) || []).length >= 2;

// Walks the page's HTML: calls text(core) for each text worth translating
// and attr(core) for each translatable attribute, and returns the page with
// whatever they returned in place (null keeps the English).
export function mapPage(html, fn) {
  const parts = html.split(/(<!--[\s\S]*?-->|<[^>]+>)/);
  const skip = []; // [tagName, depth] of the element being skipped
  let out = '';
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('<!--')) { out += part; continue; }
    if (part.startsWith('<')) {
      const m = part.match(/^<\/?([a-zA-Z][\w-]*)/);
      if (!m) { out += part; continue; }
      const name = m[1].toLowerCase();
      const closing = part.startsWith('</');
      const selfClose = /\/>$/.test(part) || VOID.has(name);
      if (skip.length) {
        const top = skip[skip.length - 1];
        if (name === top[0] && !selfClose) { if (closing) top[1]--; else top[1]++; if (top[1] === 0) skip.pop(); }
        out += part;
        continue;
      }
      if (!closing && !selfClose && (SKIP_TAGS.has(name) || /\btranslate="no"|\bclass="[^"]*\bnotranslate\b/.test(part))) {
        skip.push([name, 1]);
        out += part;
        continue;
      }
      let tag = part;
      if (!closing) {
        for (const a of ATTRS) {
          tag = tag.replace(new RegExp(`(\\s${a}=")([^"]*)(")`), (all, pre, v, post) => {
            const core = decode(v).trim();
            const t = worth(core) ? fn(core) : null;
            return t ? `${pre}${escAttr(t)}${post}` : all;
          });
        }
        if (name === 'meta' && META.test((tag.match(/\s(?:name|property)="([^"]+)"/) || [])[1] || '')) {
          tag = tag.replace(/(\scontent=")([^"]*)(")/, (all, pre, v, post) => { const t = fn(decode(v).trim()); return t ? `${pre}${escAttr(t)}${post}` : all; });
        }
      }
      out += tag;
      continue;
    }
    if (skip.length) { out += part; continue; }
    const text = decode(part);
    const core = text.trim();
    const t = worth(core) ? fn(core) : null;
    out += t ? escText(text.slice(0, text.length - text.trimStart().length) + t + text.slice(text.trimEnd().length)) : part;
  }
  return out;
}

async function translateAll(cloud, lang, texts, fetchImpl, deadline) {
  const out = new Map();
  let batch = [];
  let size = 0;
  const send = async (list) => {
    for (let tries = 0; tries < 4 && Date.now() < deadline; tries++) {
      let res;
      try {
        res = await fetchImpl(`${cloud}/v1/translate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: lang, texts: list }) });
      } catch (e) { await new Promise((r) => setTimeout(r, 2000)); continue; }
      if (res.status === 429) { await new Promise((r) => setTimeout(r, 1000 * Math.min(30, Number(res.headers.get('Retry-After')) || 10))); continue; }
      if (!res.ok) return;
      const body = await res.json();
      list.forEach((en, i) => { const t = body.texts && body.texts[i]; if (typeof t === 'string' && t.trim()) out.set(en, t.trim()); });
      return;
    }
  };
  for (const t of texts) {
    if (batch.length >= 40 || size + t.length > 10_000) { await send(batch); batch = []; size = 0; }
    batch.push(t); size += t.length;
  }
  if (batch.length) await send(batch);
  return out;
}

const hreflangs = (base, built) => [
  `<link rel="alternate" hreflang="en" href="${base}/">`,
  ...built.map((l) => `<link rel="alternate" hreflang="${TAG[l] || l}" href="${base}/${l}/">`),
  `<link rel="alternate" hreflang="x-default" href="${base}/">`,
].join('\n');

// Writes site/<lang>/index.html for each language it can; returns the codes.
// fetchImpl stands in for fetch in the tests.
export async function writeLocalePages({ site, base, cloud, fetchImpl = globalThis.fetch, languages = LOCALES, minShare = 0.97, budgetMs = 240_000 }) {
  const file = join(site, 'index.html');
  if (!cloud) return [];
  let english;
  try { english = readFileSync(file, 'utf8'); } catch (e) { return []; }
  const texts = new Set();
  mapPage(english, (t) => { texts.add(t); return null; });
  const list = [...texts];
  const deadline = Date.now() + budgetMs;
  const built = [];
  const pages = new Map();
  for (const lang of languages) {
    const tr = await translateAll(cloud, lang, list, fetchImpl, deadline);
    if (tr.size < list.length * minShare) { console.log(`Front page in ${lang}: ${tr.size} of ${list.length} texts translated so far; it waits for a later build.`); continue; }
    let html = mapPage(english, (t) => tr.get(t) || null);
    const tag = TAG[lang] || lang;
    html = html.replace(/<html lang="[^"]*"/, `<html lang="${tag}"${RTL.has(lang) ? ' dir="rtl"' : ''} data-page-lang="${lang}"`);
    html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../">');
    html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${base}/${lang}/">`);
    html = html.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${base}/${lang}/$2`);
    pages.set(lang, html);
    built.push(lang);
  }
  if (!built.length) return [];
  const links = hreflangs(base, built);
  for (const [lang, html] of pages) {
    mkdirSync(join(site, lang), { recursive: true });
    writeFileSync(join(site, lang, 'index.html'), html.replace('</head>', `${links}\n</head>`));
  }
  writeFileSync(file, english.replace('</head>', `${links}\n</head>`));
  // The sitemap lists them next to the English front page.
  const sm = join(site, 'sitemap.xml');
  let sitemap = null;
  try { sitemap = readFileSync(sm, 'utf8'); } catch (e) { /* no sitemap in this build */ }
  if (sitemap) {
    const day = new Date().toISOString().slice(0, 10);
    const add = built.map((l) => `<url><loc>${base}/${l}/</loc><lastmod>${day}</lastmod><priority>0.9</priority></url>`).join('');
    writeFileSync(sm, sitemap.replace('</urlset>', `${add}</urlset>`));
  }
  return built;
}
