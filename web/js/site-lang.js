// The language menu at the top of every page of the website and in every
// game (Bobby, 2026-12-25). A globe button shows the language in use, in its
// own words; it opens a short list of the 12 starter languages and "More
// languages" for all 100. Languages are named, never shown as flags: a flag
// stands for a country, and many countries share a language.
//
// The choice is the same setting the game uses (settings.language), so it
// follows the player to every page and game on the site. A visitor whose
// browser asks for another language is offered it once ("View in Español?");
// the site never switches by itself.
//
// Pages put <div data-lang-menu></div> where the menu goes. On the
// Fantastical Logic Grid's page (data-lang-menu="game") the game applies the
// language itself (app.js listens for the flg-language event).
import * as i18n from './i18n.js';
import * as store from './store.js';
import { STARTER, PACKS } from './lang-packs.js';

const CSS = `
.lm { position: relative; display: inline-block; }
.lm-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--edge-hi, currentColor); background: transparent; color: inherit; font: inherit; font-weight: 700; cursor: pointer; }
.lm-btn svg { width: 18px; height: 18px; flex: none; }
.lm-pop { position: absolute; inset-inline-end: 0; top: calc(100% + 6px); z-index: 50; width: min(280px, 92vw); max-height: min(70vh, 520px); overflow: auto; margin: 0; padding: 6px; border-radius: 12px; border: 1px solid var(--edge-hi, #888); background: var(--bg, #fff); color: var(--text, #111); box-shadow: 0 12px 32px rgb(0 0 0 / .25); }
.lm-pop[hidden] { display: none; }
.lm-pop ul { list-style: none; margin: 0; padding: 0; }
.lm-pop button.lm-opt { display: flex; width: 100%; justify-content: space-between; gap: 8px; min-height: 44px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; }
.lm-pop button.lm-opt:hover, .lm-pop button.lm-opt:focus-visible { background: var(--surface-2, #eef); }
.lm-pop button.lm-opt[aria-current="true"] { font-weight: 700; }
.lm-pop button.lm-opt small { color: var(--muted, #555); font-weight: 400; }
.lm-more { display: grid; gap: 4px; padding: 8px 12px 6px; border-top: 1px solid var(--hairline, #ddd); margin-top: 4px; }
.lm-more select { min-height: 44px; font: inherit; }
@media (max-width: 720px) { .lm-btn { padding: 0 12px; } .lm-btn .lm-now { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; } }
/* In the game's top bar while a puzzle is open on a small phone there is no
   room: the language stays in Menu > Settings > Language there. */
@media (max-width: 420px) { .appbar:has(#view-seg:not([hidden])) [data-lang-menu="game"] { display: none; } }
.lm-offer { position: fixed; inset-inline: 12px; bottom: 12px; z-index: 60; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 12px; max-width: 560px; margin: 0 auto; padding: 12px 16px; border-radius: 14px; background: var(--text, #111); color: var(--bg, #fff); box-shadow: 0 10px 30px rgb(0 0 0 / .3); font-weight: 700; }
.lm-offer button { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid currentColor; background: transparent; color: inherit; font: inherit; cursor: pointer; }
.lm-offer button.yes { background: var(--bg, #fff); color: var(--text, #111); }
`;
const GLOBE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let list = null;
const all = () => (list ||= i18n.languages());
// The starter languages are named as their speakers write them (lang-packs.js).
const EN_NAME = { pt: 'Portuguese (Brazil)', zh: 'Chinese (Simplified)' };
const info = (code) => {
  const l = all().find((x) => x.code === code) || all()[0];
  return PACKS[l.code] ? { ...l, name: PACKS[l.code].name, english: EN_NAME[l.code] || l.english } : l;
};
const saved = () => { const s = store.loadSettings(); return i18n.known(s.language) ? s.language : i18n.DEFAULT; };

// Saves the choice and shows it. tapped: a tap led here (the browser's own
// translator may then download the language).
export function choose(code, { apply = true } = {}) {
  if (!i18n.known(code)) code = i18n.DEFAULT;
  const s = store.loadSettings();
  s.language = code;
  s.languageOffered = true;
  store.saveSettings(s);
  if (apply && (pageLang() || versionFor(code)) && goTo(code)) return;
  // On a saved page in its own language the words are already there.
  if (apply && pageLang() !== code) i18n.setLanguage(code, { tapped: true });
  dispatchEvent(new CustomEvent('flg-language', { detail: { code } }));
  renderAll();
}

const menus = new Set();
function renderAll() { for (const m of menus) m(); }
// The game's own Settings changed the language: show it in the menu too.
export const refreshMenus = renderAll;

function mount(el) {
  if (el.dataset.lmReady) return;
  el.dataset.lmReady = '1';
  const game = el.dataset.langMenu === 'game';
  const id = `lm-${Math.random().toString(36).slice(2, 8)}`;
  el.classList.add('lm');
  el.setAttribute('translate', 'no');
  el.innerHTML = `<button type="button" class="lm-btn" aria-haspopup="true" aria-expanded="false" aria-controls="${id}">${GLOBE}<span class="lm-now"></span></button>
<div class="lm-pop" id="${id}" role="group" aria-label="Language" hidden>
<ul>${STARTER.map((code) => { const l = info(code); return `<li><button type="button" class="lm-opt" data-code="${esc(code)}" lang="${esc(i18n.tagOf(code))}"><span>${esc(l.name)}</span>${l.name !== l.english ? `<small lang="en">${esc(l.english)}</small>` : ''}</button></li>`; }).join('')}</ul>
<div class="lm-more"><label for="${id}-all" lang="en">More languages</label><select id="${id}-all">${all().map((l) => `<option value="${esc(l.code)}" lang="${esc(i18n.tagOf(l.code))}">${esc(l.name === l.english ? l.name : `${l.name} (${l.english})`)}</option>`).join('')}</select></div>
</div>`;
  const btn = el.querySelector('.lm-btn');
  const pop = el.querySelector('.lm-pop');
  const sel = el.querySelector('select');
  const open = (on) => { pop.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) (pop.querySelector('[aria-current="true"]') || pop.querySelector('button')).focus(); };
  const render = () => {
    const code = saved();
    const l = info(code);
    el.querySelector('.lm-now').textContent = l.name;
    btn.setAttribute('aria-label', `Language: ${l.english}`);
    btn.lang = i18n.tagOf(code);
    for (const b of pop.querySelectorAll('.lm-opt')) b.setAttribute('aria-current', String(b.dataset.code === code));
    sel.value = code;
  };
  btn.addEventListener('click', () => open(pop.hidden));
  pop.addEventListener('click', (e) => { const b = e.target.closest('.lm-opt'); if (!b) return; open(false); choose(b.dataset.code, { apply: !game }); btn.focus(); });
  sel.addEventListener('change', () => { open(false); choose(sel.value, { apply: !game }); btn.focus(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); open(false); btn.focus(); } });
  document.addEventListener('click', (e) => { if (!pop.hidden && !el.contains(e.target)) open(false); });
  menus.add(render);
  render();
}

// Offers the visitor's own language once, when the browser asks for one.
function offer() {
  const s = store.loadSettings();
  if (s.languageOffered || s.language !== i18n.DEFAULT) return;
  const mine = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  const base = mine.toLowerCase().split('-')[0];
  if (!base || base === 'en') return;
  const l = all().find((x) => x.code !== i18n.DEFAULT && (x.code === base || i18n.tagOf(x.code) === base));
  if (!l) return;
  const bar = document.createElement('div');
  bar.className = 'lm-offer';
  bar.setAttribute('translate', 'no');
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Language');
  const p = PACKS[l.code];
  const tag = esc(i18n.tagOf(l.code));
  bar.innerHTML = `<span lang="${tag}">${esc(p ? p.offer : `${l.name}?`)}</span><button type="button" class="yes" lang="${tag}">${esc(p ? p.yes : l.name)}</button><button type="button" class="no" lang="en">Stay in English</button>`;
  const done = () => { const t = store.loadSettings(); t.languageOffered = true; store.saveSettings(t); bar.remove(); };
  bar.querySelector('.yes').onclick = () => { bar.remove(); choose(l.code); };
  bar.querySelector('.no').onclick = done;
  document.body.append(bar);
}

// The front page is also saved in each starter language (/es/, /hi/...,
// scripts/site-locales.mjs) for search engines. Those pages say which they
// are (data-page-lang) and list each other as hreflang links.
const pageLang = () => document.documentElement.dataset.pageLang || null;
function versionFor(code) {
  const links = [...document.querySelectorAll('link[rel=alternate][hreflang]')];
  const l = code === i18n.DEFAULT ? links.find((x) => x.hreflang === 'en') : links.find((x) => new URL(x.href).pathname.endsWith(`/${code}/`));
  // The same page on this host (the links name the public site).
  return l ? new URL(l.href).pathname : null;
}
// Moves to the saved version of this page for code, when there is one.
function goTo(code) {
  const here = pageLang();
  if ((here || i18n.DEFAULT) === code) return false;
  const href = versionFor(code) || (here ? versionFor(i18n.DEFAULT) : null);
  if (!href) return false;
  location.replace(href + location.search + location.hash);
  return true;
}

function start() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const spots = [...document.querySelectorAll('[data-lang-menu]')];
  const game = spots.some((el) => el.dataset.langMenu === 'game');
  if (!game) {
    const here = pageLang();
    const s = store.loadSettings();
    // Someone who arrives on /es/ from a search, and has never chosen, keeps Español.
    if (here && s.language === i18n.DEFAULT && !s.languageOffered) { s.language = here; s.languageOffered = true; store.saveSettings(s); }
    const code = saved();
    if (goTo(code)) return;
    // Already in its language on a saved page: no second translation.
    if (code !== i18n.DEFAULT && code !== here) i18n.setLanguage(code);
    if (!here) offer();
  }
  spots.forEach(mount);
  // Another tab or page changed it.
  addEventListener('storage', (e) => { if (e.key && e.key.endsWith('settings')) { renderAll(); if (!game && !goTo(saved()) && saved() !== pageLang() && saved() !== i18n.current()) i18n.setLanguage(saved()); } });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
