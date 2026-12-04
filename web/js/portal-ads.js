// Game sites that pay from adverts (CrazyGames, GameDistribution, Poki) get
// their own copy of the game: dist/portal-<site>, marked by
// <meta name="flg-portal" content="<site>"> (scripts/build.mjs). This file
// loads that site's own advert kit and tells it what the player is doing:
//
// - loading finished, puzzle started (gameplay start), puzzle solved or left
//   (gameplay stop), and a happy moment on a solve;
// - an advert between puzzles: only when a NEW puzzle opens after one was
//   solved, never in the middle of a puzzle, and at most once every 3 minutes.
//   The game's sound is held while it plays.
//
// These sites do not allow links that take players to other websites, sign-in
// with our own accounts, or payments, so those are hidden and blocked here.
// itch.io (plain dist/portal) has no advert kit and keeps its "Play on
// thelogicgrid.com" link. Everywhere else (the website, apps) this does nothing.
import * as sound from './audio.js';

const SITE = document.querySelector('meta[name="flg-portal"]')?.content || '';
const GD_ID = document.querySelector('meta[name="flg-gd-id"]')?.content || '';

const KITS = {
  crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
  gamedistribution: 'https://html5.api.gamedistribution.com/main.min.js',
  poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
};
export const active = Object.hasOwn(KITS, SITE);
export const site = active ? SITE : '';

const BREAK_GAP = 3 * 60 * 1000;
let ready = null;
let playing = false;
let solvedSinceBreak = false;
let lastBreak = Date.now(); // no advert in the first 3 minutes

function load(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error('advert kit did not load'));
    document.head.appendChild(s);
  });
}

// GameDistribution reports its advert's start and end as events.
let gdDone = null;
function gdEvent(event) {
  const name = event?.name;
  if (name === 'SDK_GAME_PAUSE') sound.hold(true);
  if (name === 'SDK_GAME_START') { sound.hold(false); gdDone?.(); gdDone = null; }
}

async function init() {
  if (SITE === 'gamedistribution') window.GD_OPTIONS = { gameId: GD_ID, onEvent: gdEvent };
  await load(KITS[SITE]);
  if (SITE === 'crazygames') await window.CrazyGames.SDK.init();
  if (SITE === 'poki') await window.PokiSDK.init();
  return true;
}

function safe(fn) {
  return async (...args) => {
    if (!active) return;
    try { if (!(await ready)) return; await fn(...args); } catch (e) { /* adverts are optional: the game goes on */ }
  };
}

export const loaded = safe(() => {
  if (SITE === 'crazygames') window.CrazyGames.SDK.game.loadingStop?.();
  if (SITE === 'poki') window.PokiSDK.gameLoadingFinished();
});

export const started = safe(() => {
  if (playing) return;
  playing = true;
  if (SITE === 'crazygames') window.CrazyGames.SDK.game.gameplayStart();
  if (SITE === 'poki') window.PokiSDK.gameplayStart();
});

export const stopped = safe(() => {
  if (!playing) return;
  playing = false;
  if (SITE === 'crazygames') window.CrazyGames.SDK.game.gameplayStop();
  if (SITE === 'poki') window.PokiSDK.gameplayStop();
});

export const solved = safe(async () => {
  solvedSinceBreak = true;
  await stopped();
  if (SITE === 'crazygames') window.CrazyGames.SDK.game.happytime?.();
});

// Called just before a new puzzle opens. Resolves when the advert (if any) is over.
export const between = safe(async () => {
  if (!solvedSinceBreak || Date.now() - lastBreak < BREAK_GAP) return;
  solvedSinceBreak = false;
  lastBreak = Date.now();
  await stopped();
  if (SITE === 'poki') {
    await window.PokiSDK.commercialBreak(() => sound.hold(true));
  } else if (SITE === 'crazygames') {
    await new Promise((resolve) => window.CrazyGames.SDK.ad.requestAd('midgame', {
      adStarted: () => sound.hold(true),
      adFinished: resolve,
      adError: resolve,
    }));
  } else if (SITE === 'gamedistribution' && window.gdsdk?.showAd) {
    await Promise.race([
      new Promise((resolve) => { gdDone = resolve; window.gdsdk.showAd().catch(resolve); }),
      new Promise((resolve) => setTimeout(resolve, 60_000)),
    ]);
  }
  sound.hold(false);
});

// True for a link that leaves the game's own files.
export function external(href) {
  try { return new URL(href, location.href).origin !== location.origin; } catch (e) { return false; }
}

if (active) {
  document.documentElement.dataset.portal = SITE;
  ready = init().catch(() => false);
  // No links out: clicks on them do nothing, and window.open is refused.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (a && external(a.getAttribute('href'))) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  const open = window.open.bind(window);
  window.open = (url, ...rest) => (url && external(String(url)) ? null : open(url, ...rest));
}
