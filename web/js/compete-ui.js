// Play against others: the screen name window, races (start, join, find,
// standings) and the scoreboard. Shown only when accounts are switched on.
// Playing alone never needs any of this.
import * as account from './account.js';
import * as compete from './compete.js';
import { esc } from './grid.js';
import { feature } from './remote-config.js';
import { TIER_NAMES as BADGE_NAMES } from './perks.js';
import * as cpu from './computer-race.js';

// The scoreboard badge for a supporter: tier 1 Bronze up to 4 Platinum
// (server/src/supporters.js). Older servers send true, shown as Bronze.
// Special badges next to a name (server/src/special-badges.js): at most three
// icons, each named for screen readers and on hover.
export const specialIcons = (list) => (Array.isArray(list) && list.length
  ? ` <span class="special-badges">${list.slice(0, 3).map((b) => `<span role="img" aria-label="${esc(b.name)} badge" title="${esc(b.name)}">${esc(b.icon)}</span>`).join('')}</span>`
  : '');
export const supporterPill = (t) => {
  const n = Math.min(4, Math.max(1, Number(t) || 1));
  return ` <span class="pill supporter tier-${n}" title="Supports the game"><span aria-hidden="true">★</span> ${BADGE_NAMES[n]} supporter</span>`;
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const RACE_TITLES = { computer: 'Race the computer', start: 'Start a race', join: 'Join a race', challenge: 'Challenge a player', share: 'Race started', standings: 'Race standings' };
const TIER_NAMES = { basic: 'Basic', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', mensa: 'Quantum Physicist', theorist: 'Theoretical Physicist', master: 'Master' };
const GAME_NAMES = { np: 'NINETIMESNINE', cm: 'Cage Math', sc: 'Sum Cross', pg: 'Picture Grid', ml: 'More or Less', sk: 'Skyline', sf: 'Star Field', ll: 'Loop Line', ib: 'Island Bridges' };
const INVITE_POLL_MS = 120_000;
let ui = null;
let name = null; // the player's screen name, once known
let afterName = null; // what to do once a name is chosen
let pendingCode = null; // a race link opened before signing in
let shareCode = null; // the race in the share window
let invites = []; // challenges waiting for this player
let seenInvites = null; // ids already announced, null until the first check
let required = false; // the name window is open because a signed-in player has no name yet
// A signed-in player still has to choose: no name, or one the game picked
// for them because they left before choosing (they keep it or change it).
const mustChoose = () => !!account.current() && (!name || compete.isAutoNamed());
export const GUEST = 'Guest';

export function initCompete(hooks) {
  ui = hooks;
  // Racing the computer needs no account, so the card always shows; the rest
  // of it (races with players, the scoreboard) only when accounts are on.
  $('#compete-section').hidden = false;
  wireComputer();
  if (!compete.enabled()) { renderCard(); return; }
  $('[data-cmd=board]').hidden = false;
  $('#help-compete').hidden = false;
  name = compete.cachedName();
  // A name saved elsewhere (the Create an account form) shows straight away.
  // A copy mixing old and new files may have a compete.js without onName.
  if (typeof compete.onName === 'function') compete.onName((n) => { if (account.current() && n !== name) { name = n; renderCard(); } });
  wireName();
  wireRace();
  wireBoard();
  $('#player-chip').hidden = false;
  $('#player-chip').onclick = () => { if (account.current()) openName(); else ui.openAccount(); };
  $('#race-share').onclick = () => { const g = ui.game(); if (g && g.save.race) showShare(g.save.race.code); };
  $('#race-standings').onclick = () => { const g = ui.game(); if (g && g.save.race) showStandings(g.save.race.code); };
  account.onChange((user) => {
    refreshMiniBoard();
    if (!user) { name = null; invites = []; seenInvites = null; compete.forget(); renderCard(); return; }
    refreshName();
  });
  renderCard();
  if (account.current()) refreshName();
  // Challenges arrive while the game is open too: check every 2 minutes on the
  // home screen. No live connection, so nothing extra to pay for.
  setInterval(() => { if (!document.hidden && !$('#screen-home').hidden) refreshInvites(); }, INVITE_POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#screen-home').hidden) refreshInvites(); });
  refreshMiniBoard();
  setInterval(() => { if (document.visibilityState === 'visible') refreshMiniBoard(); }, MINI_EVERY_MS);
}

// ------------------------------------------------------------ small scoreboard
// Always at the top of the page: this week's top three, and the player's own
// place when they are on the board. Select it for the full scoreboard.
const MINI_EVERY_MS = 5 * 60_000;
let miniAt = 0;
export async function refreshMiniBoard({ force = false } = {}) {
  const box = $('#miniboard');
  if (!box || !compete.enabled()) return;
  if (!force && Date.now() - miniAt < 30_000) return;
  miniAt = Date.now();
  try {
    const b = await compete.scoreboard('week');
    const top = b.rows.slice(0, 3).map((r) => `<li${r.me ? ' class="me"' : ''}><b>${r.rank}.</b> <bdi translate="no">${esc(r.name)}</bdi> <span>${r.points}</span></li>`);
    if (b.me && b.me.rank > 3) top.push(`<li class="me"><b>${b.me.rank}.</b> You <span>${b.me.points}</span></li>`);
    $('#miniboard-list').innerHTML = top.length ? top.join('') : '<li class="empty">No scores yet this week. Solve a puzzle to lead!</li>';
    box.hidden = false;
  } catch (e) {
    // Offline or not reachable: keep the last board, or stay hidden.
  }
}

async function refreshName() {
  let known = false;
  try { name = await compete.loadName(); known = true; } catch (e) { /* offline: keep the cached name */ }
  renderCard();
  refreshInvites();
  const code = pendingCode;
  pendingCode = null;
  // Signed-in players always play under a screen name: ask straight after
  // sign-in or sign-up, and on the first sign-in of an older account.
  if (known && mustChoose()) { requireName(code ? () => openJoin(code) : null); return; }
  if (code) needName(() => openJoin(code));
}

function requireName(then) {
  const d = $('#dlg-name');
  if (d.open) return;
  // Let the player see the account window first, then ask once it closes.
  const acct = $('#dlg-account');
  // The name may have been chosen in the Create an account form meanwhile, so
  // check with the server again first.
  if (acct && acct.open) {
    acct.addEventListener('close', async () => {
      if (!account.current()) return;
      try { name = await compete.loadName(); renderCard(); } catch (e) { /* offline: go by what we know */ }
      if (mustChoose()) requireName(then);
    }, { once: true });
    return;
  }
  afterName = then;
  required = true;
  openName();
}

// ------------------------------------------------------------ home card
function renderCard() {
  const btn = (id, text, primary) => `<button class="btn${primary ? ' primary' : ''}" type="button" data-compete="${id}">${text}</button>`;
  if (!compete.enabled()) {
    $('#compete-h').textContent = 'Race the computer';
    $('#compete-intro').textContent = `Race a computer opponent on a new puzzle: solve it before the computer does. No account needed. ${cpu.recordText()}`.trim();
    $('#compete-actions').innerHTML = btn('computer', 'Race the computer', true);
    return;
  }
  const user = account.current();
  let actions;
  const me = $('#compete-me');
  renderChip();
  me.hidden = false;
  me.innerHTML = `Playing as <b>${esc(user && name ? name : GUEST)}</b>`;
  if (!user) {
    actions = btn('computer', 'Race the computer', true) + btn('signin', 'Sign in to race players') + btn('board', 'Scoreboard');
  } else if (!name) {
    actions = btn('computer', 'Race the computer') + btn('name', 'Choose a screen name', true) + btn('board', 'Scoreboard');
  } else {
    me.innerHTML += ` <button class="btn quiet small" type="button" data-compete="name">Change<span class="sr-only"> screen name</span></button>`;
    actions = btn('start', 'Start a race', true) + btn('computer', 'Race the computer') + btn('challenge', 'Challenge a player') + btn('find', 'Find a race') + btn('join', 'Join with a code') + btn('board', 'Scoreboard');
  }
  $('#compete-intro').textContent = user && name
    ? 'Race on the very same puzzle: the fastest solve wins. Every solved puzzle also earns points on the scoreboard.'
    : 'Race the computer any time, or sign in and choose a screen name to race other detectives on the very same puzzle and climb the scoreboard. Guests can play one new puzzle a day without an account.';
  $('#compete-actions').innerHTML = actions;
  renderInvites();
}

// The name in the top bar: the screen name when signed in, otherwise Guest.
function renderChip() {
  const user = account.current();
  const label = user && name ? name : GUEST;
  $('#player-chip-name').textContent = label;
  $('#player-chip').classList.toggle('named', !!(user && name));
  $('#player-chip').title = user ? (name ? 'Change your screen name' : 'Choose a screen name') : 'Playing as Guest. Sign in to use a screen name';
}

// ------------------------------------------------------------ challenges
async function refreshInvites() {
  if (!compete.enabled() || !account.current() || !name) return;
  try { invites = (await compete.listInvites()).invites || []; } catch (e) { return; }
  const fresh = invites.filter((i) => seenInvites && !seenInvites.has(i.id));
  if (!seenInvites && invites.length) ui.toast(invites.length === 1 ? `${invites[0].from} challenged you to a race. See Play against others.` : `You have ${invites.length} race challenges waiting under Play against others.`);
  else if (fresh.length) ui.toast(`${fresh[0].from} challenged you to a race. See Play against others.`);
  seenInvites = new Set(invites.map((i) => i.id));
  renderInvites();
}

function renderInvites() {
  const box = $('#compete-invites');
  const show = !!(account.current() && name && invites.length);
  box.hidden = !show;
  if (!show) { box.innerHTML = ''; return; }
  box.innerHTML = `<h3>Challenges for you</h3><ul class="invite-list">${invites.map((i) => `<li>
      <p><b>${esc(i.from)}</b> challenged you to “${esc(i.title)}”, ${i.game && GAME_NAMES[i.game] ? `${esc(GAME_NAMES[i.game])}, ` : ''}${esc(TIER_NAMES[i.tier] || i.tier)}.</p>
      <div class="row"><button class="btn primary small" type="button" data-invite-accept="${esc(i.code)}">Accept<span class="sr-only"> the challenge from ${esc(i.from)}</span></button>
      <button class="btn small" type="button" data-invite-decline="${i.id}">No thanks<span class="sr-only"> to ${esc(i.from)}</span></button></div></li>`).join('')}</ul>`;
}

document.addEventListener('click', async (e) => {
  const yes = e.target.closest('[data-invite-accept]');
  const no = e.target.closest('[data-invite-decline]');
  if (!yes && !no) return;
  cardError('');
  const btn = yes || no;
  btn.disabled = true;
  try {
    if (yes) await joinAndOpen(yes.dataset.inviteAccept);
    else {
      await compete.declineInvite(no.dataset.inviteDecline);
      ui.toast('Challenge declined.');
    }
    invites = invites.filter((i) => (yes ? i.code !== yes.dataset.inviteAccept : String(i.id) !== no.dataset.inviteDecline));
    renderInvites();
  } catch (err) { cardError(err.message); btn.disabled = false; }
});

function cardError(text) {
  const box = $('#compete-error');
  box.textContent = text || '';
  box.hidden = !text;
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-compete]');
  if (!b) return;
  cardError('');
  const act = b.dataset.compete;
  if (act === 'signin') ui.openAccount();
  else if (act === 'name') openName();
  else if (act === 'board') openBoard();
  else if (act === 'computer') openComputer();
  else if (act === 'start') needName(openStart);
  else if (act === 'join') needName(() => openJoin(''));
  else if (act === 'challenge') needName(openChallenge);
  else if (act === 'find') needName(findRace);
});

// Races need a sign-in and a screen name; ask for whichever is missing.
function needName(then) {
  if (!account.current()) { ui.openAccount(); return; }
  if (!name) { afterName = then; openName(); return; }
  then();
}

export function onHome() {
  if (!compete.enabled() || !account.current()) return;
  if (!name) refreshName();
  else refreshInvites();
}

// ------------------------------------------------------------ screen name
function openName() {
  const d = $('#dlg-name');
  const form = $('#name-form');
  // A player without a name gets a made-up one filled in: keep it or type another.
  $('#name-input').value = name || (required ? compete.suggestName() : '');
  $('#name-input').removeAttribute('aria-invalid');
  const picked = required && name && compete.isAutoNamed();
  $('#name-suggested').textContent = picked ? `The game picked ${name} for you. Press Save name to keep it, or type your own.`
    : !name && required ? `Suggested name: ${$('#name-input').value}. Press Save name to use it, or edit it.` : '';
  $('#name-required').textContent = picked
    ? `You left before choosing a screen name, so the game picked ${name} for you. Keep it or type your own to go on playing signed in. Players who are not signed in show as Guest.`
    : 'You are signed in, so choose a screen name to play under. Players who are not signed in show as Guest.';
  $('#name-post').checked = ui.getSetting('postScores') !== false;
  $('#name-invites').checked = compete.acceptsInvites();
  $('#name-approval').hidden = !feature('nameApproval');
  $('.error-box', form).hidden = true;
  $('#name-leave').hidden = !name || required;
  $('#name-leave').open = false;
  $('#name-h').textContent = picked ? 'Keep or change your screen name' : name ? 'Change your screen name' : 'Choose a screen name';
  $('#name-required').hidden = !required;
  $('#name-cancel').hidden = required;
  $('#name-signout').hidden = !required;
  const x = $('.dlg-x', d);
  if (x) x.hidden = required;
  ui.openDialog(d, $('#name-input'));
}

function wireName() {
  const d = $('#dlg-name');
  const form = $('#name-form');
  const fail = (text) => { const box = $('.error-box', form); box.textContent = text; box.hidden = false; $('#name-input').setAttribute('aria-invalid', 'true'); $('#name-input').focus(); };
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => {
    const then = afterName;
    const wasRequired = required;
    afterName = null;
    required = false;
    // Something else closed the window (such as opening How to play): a
    // signed-in player without a chosen name is asked again straight away.
    if (wasRequired && mustChoose()) setTimeout(() => { if (mustChoose()) requireName(then); }, 0);
  });
  // A required name can't be skipped with Escape: choose one or sign out.
  d.addEventListener('cancel', (e) => { if (required) e.preventDefault(); });
  $('#name-signout').onclick = async () => {
    required = false;
    d.close();
    try { await account.signOut(); } catch (err) { ui.toast(err.message); }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const value = $('#name-input').value;
    const problem = compete.nameProblem(value);
    if (problem) { fail(problem); return; }
    const btn = $('button[type=submit]', form);
    btn.disabled = true;
    try {
      name = await compete.setName(value, $('#name-invites').checked);
      ui.setSetting('postScores', $('#name-post').checked);
      const next = afterName;
      afterName = null;
      d.close();
      renderCard();
      ui.toast(compete.isNameApproved() ? `You are now ${name} on the scoreboard and in races.`
        : `Saved. You see yourself as ${name}; other players see "New player" until the game's team approves your name. A suggested name shows straight away.`);
      if (next) next();
    } catch (err) { fail(err.message); } finally { btn.disabled = false; }
  };
  $('#name-suggest').onclick = () => {
    const input = $('#name-input');
    input.value = compete.suggestName();
    input.removeAttribute('aria-invalid');
    $('.error-box', form).hidden = true;
    $('#name-suggested').textContent = `Suggested name: ${input.value}. Press Save name to use it, or edit it.`;
  };
  $('#name-post').onchange = () => { if (name) ui.setSetting('postScores', $('#name-post').checked); };
  $('#name-invites').onchange = async () => {
    if (!name) return;
    try { await compete.setAcceptInvites($('#name-invites').checked); } catch (err) { fail(err.message); $('#name-invites').checked = compete.acceptsInvites(); }
  };
  $('#name-leave-btn').onclick = async () => {
    const ok = await ui.confirmDialog({ title: 'Leave the scoreboard?', text: 'Your screen name, points and race results will be removed. This cannot be undone. Your account and puzzles stay, and you choose a new name to keep playing signed in.', yes: 'Remove my name and scores', no: 'Keep them' });
    if (!ok) return;
    try {
      await compete.leave();
      name = null;
      d.close();
      renderCard();
      ui.toast('Your screen name and scores are removed. Choose a new name to keep playing signed in.');
      requireName(null);
    } catch (err) { fail(err.message); }
  };
}

// ------------------------------------------------------------ races
function showRace(view) {
  const d = $('#dlg-race');
  $$('.race-view', d).forEach((v) => { v.hidden = v.dataset.view !== view; });
  $$('.error-box', d).forEach((b) => { b.hidden = true; });
  $('#race-h').textContent = RACE_TITLES[view];
  if (!d.open) ui.openDialog(d, null);
  const v = $(`.race-view[data-view=${view}]`, d);
  ($('input:not([type=checkbox])', v) || $('button[type=submit], .dlg-actions .primary', v)).focus();
}
const raceFail = (view, text) => { const box = $(`.race-view[data-view=${view}] .error-box`); box.textContent = text; box.hidden = false; };

function openStart() {
  $('#race-choice').innerHTML = `The race uses your New puzzle choices: <b>${esc(ui.setupSummary())}</b>. Change them on the home screen first if you like.`;
  showRace('start');
}
function openChallenge() {
  $('#challenge-name').value = '';
  $('#challenge-choice').innerHTML = `The race uses your New puzzle choices: <b>${esc(ui.setupSummary())}</b>. It is private: only the players you challenge, or give the code to, can join.`;
  showRace('challenge');
}
function openJoin(code) {
  $('#race-code').value = code || '';
  showRace('join');
}

async function busy(btn, label, fn) {
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = label;
  try { return await fn(); } finally { btn.disabled = false; btn.textContent = old; }
}

function wireRace() {
  const d = $('#dlg-race');
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  const start = $('.race-view[data-view=start]', d);
  start.onsubmit = (e) => {
    e.preventDefault();
    busy($('button[type=submit]', start), 'Writing the puzzle…', async () => {
      try {
        const puzzle = await ui.makePuzzle();
        const race = await compete.createRace(puzzle, $('#race-public').checked);
        await ui.openRace(puzzle, race);
        showShare(race.code);
      } catch (err) { raceFail('start', err.message || String(err)); }
    });
  };
  const challenge = $('.race-view[data-view=challenge]', d);
  challenge.onsubmit = (e) => {
    e.preventDefault();
    const who = $('#challenge-name').value.trim();
    if (!who) { raceFail('challenge', 'Enter the screen name of the player you want to challenge.'); $('#challenge-name').focus(); return; }
    if (who.toLowerCase() === String(name).toLowerCase()) { raceFail('challenge', 'That is your own screen name. Enter the name of the player you want to challenge.'); return; }
    busy($('button[type=submit]', challenge), 'Writing the puzzle…', async () => {
      try {
        const puzzle = await ui.makePuzzle();
        const race = await compete.createRace(puzzle, false);
        await ui.openRace(puzzle, race);
        showShare(race.code);
        await sendInvite(race.code, who, { first: true });
      } catch (err) { raceFail('challenge', err.message || String(err)); }
    });
  };
  $('#race-invite-form').onsubmit = (e) => {
    e.preventDefault();
    const who = $('#race-invite-name').value.trim();
    if (who && shareCode) busy($('#race-invite-form button'), 'Sending…', () => sendInvite(shareCode, who));
  };
  const join = $('.race-view[data-view=join]', d);
  $('#race-code').oninput = () => { $('#race-code').value = compete.cleanCode($('#race-code').value); };
  join.onsubmit = (e) => {
    e.preventDefault();
    const code = compete.cleanCode($('#race-code').value);
    if (!compete.CODE.test(code)) { raceFail('join', 'A race code has 6 letters and numbers, like K7QF2M.'); $('#race-code').focus(); return; }
    busy($('button[type=submit]', join), 'Joining…', async () => {
      try { await joinAndOpen(code); d.close(); } catch (err) { raceFail('join', err.message); }
    });
  };
  $('#race-copy').onclick = async () => {
    const link = $('#race-link').href;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Race me on The Fantastical Logic Grid', text: `Race me! Code ${$('#race-code-big').textContent}`, url: link });
      else { await navigator.clipboard.writeText(link); $('#race-copied').textContent = 'Link copied.'; }
    } catch (e) { $('#race-copied').textContent = 'Copy the code above instead.'; }
  };
  $('#race-refresh').onclick = () => showStandings($('#race-refresh').dataset.code);
}

// Open the race on this device: the saved copy if there is one, else the
// race puzzle from the server.
async function joinAndOpen(code) {
  const saved = await ui.findRaceSave(code);
  if (saved) { ui.openSave(saved); return; }
  const { puzzle, race, game } = await compete.joinRace(code);
  // A race in another game (a challenge or link from NINETIMESNINE, Cage Math...): open it on that game's page.
  if (game && game !== 'flg') { location.href = new URL(`../${compete.GAME_PAGES[game]}?race=${code}`, location.href).href; return; }
  await ui.openRace(puzzle, race);
  ui.toast(`Joined the race “${race.title}”. ${race.players.length} player${race.players.length === 1 ? '' : 's'} so far. Good luck!`);
}

async function findRace() {
  const st = $('#compete-status');
  const btns = $$('#compete-actions button');
  btns.forEach((b) => { b.disabled = true; });
  st.textContent = 'Looking for an open race…';
  try {
    const used = new Set(await ui.usedStories());
    const skip = [];
    let tier = ui.currentTier();
    for (let i = 0; i < 6; i++) {
      let found;
      try { found = await compete.findRace(tier, skip); } catch (err) {
        // Nothing at this difficulty: try any difficulty once.
        if (err.code === 'no_open_races' && tier) { tier = null; i--; continue; }
        throw err;
      }
      if (used.has(found.storyId)) { skip.push(found.code); continue; } // a story you have already read
      await joinAndOpen(found.code);
      return;
    }
    throw new compete.CompeteError('no_open_races', 'No open races right now. Start one and others can join it.');
  } catch (err) {
    cardError(err.message);
  } finally {
    st.textContent = '';
    btns.forEach((b) => { b.disabled = false; });
  }
}

async function sendInvite(code, who, { first = false } = {}) {
  const msg = $('#race-invite-msg');
  try {
    const r = await compete.invitePlayer(code, who);
    msg.textContent = r.already ? `${r.invited} already has a challenge to this race.` : `Challenge sent to ${r.invited}. They will see it in the game, under Play against others.`;
    $('#race-invite-name').value = '';
  } catch (err) {
    msg.textContent = first ? `The race is ready, but the challenge was not sent: ${err.message}` : err.message;
    $('#race-invite-name').value = who;
  }
}

function showShare(code) {
  shareCode = code;
  $('#race-invite-msg').textContent = '';
  $('#race-code-big').textContent = code;
  const link = compete.shareLink(code);
  $('#race-link').href = link;
  $('#race-link').textContent = link;
  $('#race-copied').textContent = '';
  showRace('share');
}

export async function showStandings(code) {
  $('#race-refresh').dataset.code = code;
  $('#race-standings-body').innerHTML = '<p class="muted">Loading…</p>';
  showRace('standings');
  try {
    const race = await compete.raceStandings(code);
    renderStandingsInto($('#race-standings-body'), race);
    $('#race-standings-head').textContent = `“${race.title}”, race code ${race.code}. ${race.open ? 'Others can still join.' : 'Closed to new players.'}`;
  } catch (err) { $('#race-standings-body').innerHTML = `<p class="error-box">${esc(err.message)}</p>`; }
}

const STATUS = { solved: 'Solved', solving: 'Still solving', gave_up: 'Revealed the answer', invited: 'Challenged, not joined yet', declined: 'Said no thanks' };
function renderStandingsInto(el, race) {
  const rows = race.players.map((p) => `<tr${p.me ? ' class="me"' : ''}>
      <td>${p.place ? `<b>${p.place}</b>` : '–'}</td>
      <th scope="row"><bdi translate="no">${esc(p.name)}</bdi>${p.me ? ' <span class="pill">You</span>' : ''}${p.host ? ' <span class="pill">Host</span>' : ''}</th>
      <td>${STATUS[p.status]}</td>
      <td>${p.raceMs != null ? ui.fmtTime(p.raceMs) : ''}</td>
      <td>${p.elapsedMs != null ? `${ui.fmtTime(p.elapsedMs)}, ${p.hints} hint${p.hints === 1 ? '' : 's'}, ${p.checks} check${p.checks === 1 ? '' : 's'}` : ''}</td></tr>`).join('');
  el.innerHTML = `<div class="table-wrap"><table class="board"><caption class="sr-only">Race standings</caption>
    <thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">Status</th><th scope="col">Race time</th><th scope="col">Solve time and help</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

// While a race is open on the play screen.
export function onGameOpen(save) {
  const bar = $('#race-bar');
  const vs = save.vsComputer;
  $('#race-cpu').hidden = !vs;
  $('#race-share').hidden = $('#race-standings').hidden = !!vs;
  bar.hidden = !((compete.enabled() && save.race) || vs);
  if (bar.hidden) return;
  if (vs) { onTick(save); return; }
  $('#race-bar-text').innerHTML = `<b>Race ${esc(save.race.code)}</b>. Everyone in this race has the same puzzle. Each hint adds 1 minute and each check 15 seconds.`;
}

// ------------------------------------------------------------ results
// Called whenever the solved panel shows. Sends a result that has not reached
// the server yet (a new solve, or one made offline) and shows the outcome.
export async function onSolved(save, pairs) {
  setTimeout(() => refreshMiniBoard({ force: true }), 4000);
  const box = $('#compete-result');
  box.hidden = true;
  box.innerHTML = '';
  if (save.vsComputer) computerResult(save, box);
  if (!compete.enabled() || !account.current()) return;
  if (save.race) {
    box.hidden = false;
    if (!save.race.finished) {
      box.innerHTML = '<p class="muted">Sending your race result…</p>';
      try {
        const res = await compete.finishRace(save, pairs);
        save.race.finished = true;
        save.race.points = res.points;
        ui.saveGame();
        renderRaceResult(box, save, res.race);
      } catch (err) {
        box.innerHTML = `<p>${esc(err.code === 'OFFLINE' ? 'You are offline. Your race result will be sent when you open this puzzle again online.' : err.message)}</p>`;
      }
      return;
    }
    try { renderRaceResult(box, save, await compete.raceStandings(save.race.code)); } catch (err) { box.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
    return;
  }
  if (!save.scorePending) return;
  if (!name || ui.getSetting('postScores') === false || save.revealed) { delete save.scorePending; ui.saveGame(); return; }
  box.hidden = false;
  try {
    const res = await compete.postScore(save);
    delete save.scorePending;
    save.points = res.points;
    ui.saveGame();
    box.innerHTML = `<p><b>+${res.points} points</b> on the scoreboard as <bdi translate="no">${esc(name)}</bdi>. <button class="btn small" type="button" data-compete="board">See the scoreboard</button></p>`;
  } catch (err) {
    if (err.code === 'OFFLINE') { box.innerHTML = '<p class="muted">You are offline. Your points will be added when you open this puzzle again online.</p>'; return; }
    delete save.scorePending;
    ui.saveGame();
    box.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
  }
}

function renderRaceResult(box, save, race) {
  const me = race.players.find((p) => p.me);
  const head = save.revealed
    ? 'You revealed the solution, so this race does not count for you.'
    : me && me.place === 1 && race.players.filter((p) => p.status === 'solved').length > 1 ? `You are in first place! ${save.race.points ? `+${save.race.points} points.` : ''}`
      : me && me.place ? `You are in place ${me.place} of ${race.players.length} so far. ${save.race.points ? `+${save.race.points} points.` : ''}` : '';
  box.innerHTML = `<h3>Race ${esc(race.code)}</h3><p>${esc(head)}</p><div class="race-standings"></div>
    <p class="row"><button class="btn small" type="button" id="race-result-refresh">Refresh</button> <button class="btn small" type="button" id="race-result-share">Invite more players</button></p>`;
  renderStandingsInto($('.race-standings', box), race);
  $('#race-result-refresh').onclick = async () => { try { renderRaceResult(box, save, await compete.raceStandings(race.code)); } catch (err) { ui.toast(err.message); } };
  $('#race-result-share').onclick = () => showShare(race.code);
}

// ------------------------------------------------------------ scoreboard
// The rules window opens from the scoreboard, the race window and Help.
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-rules]')) return;
  const d = $('#dlg-rules');
  ui.openDialog(d, $('#rules-h'));
});

export function openBoard() {
  ui.openDialog($('#dlg-board'), $('#dlg-board input[name=board-period]:checked'));
  loadBoard(1);
}

function wireBoard() {
  $('#dlg-rules').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) $('#dlg-rules').close(); });
  const d = $('#dlg-board');
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  $$('input[name=board-period]', d).forEach((r) => { r.onchange = () => loadBoard(1); });
  // Everyone with points is listed, 50 to a page, first place down.
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-board-page]');
    if (!b || b.disabled) return;
    loadBoard(Number(b.dataset.boardPage), true);
  });
  $('#board-name').onclick = () => { d.close(); needName(() => {}); };
}

async function loadBoard(page = 1, focusTable = false) {
  const period = $('#dlg-board input[name=board-period]:checked').value;
  const body = $('#board-body');
  body.innerHTML = '<p class="muted">Loading the scoreboard…</p>';
  $('#board-me').textContent = '';
  const user = account.current();
  $('#board-name').hidden = !!(user && name);
  $('#board-name').textContent = user ? 'Choose a screen name' : 'Sign in to take part';
  try {
    const b = await compete.scoreboard(period, page);
    const at = b.page || 1;
    const meLink = b.me && b.me.page && b.me.page !== at ? ` <button class="btn small" type="button" data-board-page="${b.me.page}">Show my place</button>` : '';
    if (b.me && b.me.rank) $('#board-me').innerHTML = `You (<bdi translate="no">${esc(b.me.name)}</bdi>) are <b>number ${b.me.rank}</b> with ${b.me.points} points from ${b.me.solved} solved puzzle${b.me.solved === 1 ? '' : 's'}.${meLink}`;
    else if (!user || !name) $('#board-me').innerHTML = `You are playing as <b>${GUEST}</b>. ${user ? 'Choose a screen name' : 'Sign in and choose a screen name'} to get on the scoreboard.`;
    else if (b.me) $('#board-me').textContent = `You (${b.me.name}) have no points ${period === 'week' ? 'this week' : 'yet'}. Solve a puzzle to get on the board.`;
    if (!b.rows.length) { body.innerHTML = `<p class="muted">No one is on the scoreboard ${period === 'week' ? 'this week' : ''} yet. Solve a puzzle to be the first!</p>`; return; }
    const pages = b.pages || 1;
    const per = b.perPage || b.rows.length;
    const total = b.total || b.rows.length;
    const first = (at - 1) * per + 1;
    const last = first + b.rows.length - 1;
    const pageBtn = (to, label, off) => `<button class="btn small" type="button" data-board-page="${to}"${off ? ' disabled' : ''}>${label}</button>`;
    const pager = pages > 1 ? `<nav class="board-pager" aria-label="Scoreboard pages">${pageBtn(1, 'First', at === 1)}${pageBtn(at - 1, 'Previous', at === 1)}<span>Page ${at} of ${pages}</span>${pageBtn(at + 1, 'Next', at === pages)}${pageBtn(pages, 'Last', at === pages)}</nav>` : '';
    body.innerHTML = `<p class="board-count muted">${total} player${total === 1 ? '' : 's'} with points, first place down${pages > 1 ? `. Showing places ${first} to ${last}.` : '.'}</p>
      <div class="table-wrap"><table class="board" tabindex="-1"><caption class="sr-only">Scoreboard, ${period === 'week' ? 'this week' : 'all time'}${pages > 1 ? `, page ${at} of ${pages}` : ''}</caption>
      <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Points</th><th scope="col">Solved</th><th scope="col">Race wins</th></tr></thead>
      <tbody>${b.rows.map((r) => `<tr${r.me ? ' class="me"' : ''}><td><b>${r.rank}</b></td><th scope="row"><bdi translate="no">${esc(r.name)}</bdi>${r.supporter ? supporterPill(r.supporter) : ''}${specialIcons(r.badges)}${r.me ? ' <span class="pill">You</span>' : ''}</th><td>${r.points}</td><td>${r.solved}</td><td>${r.wins}</td></tr>`).join('')}</tbody></table></div>${pager}`;
    if (focusTable) { const t = $('table.board', body); t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'start' }); }
  } catch (err) { body.innerHTML = `<p class="error-box">${esc(err.message)}</p>`; }
}

// ------------------------------------------------------------ links
// thelogicgrid.com/fantastical/?race=CODE (or the old /?race=CODE, sent on by the front page) opens the join window with the code filled in.
export function handleRaceLink() {
  if (!compete.enabled()) return;
  const url = new URL(location.href);
  const code = compete.cleanCode(url.searchParams.get('race'));
  if (!code) return;
  url.searchParams.delete('race');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  if (!compete.CODE.test(code)) return;
  if (!account.current()) {
    pendingCode = code;
    ui.toast(`Sign in to join race ${code}. You can always play on your own without an account.`, null, { ms: 10000 });
  }
  needName(() => openJoin(code));
}

// ------------------------------------------------------------ race the computer
function openComputer() {
  const last = ui.getSetting('computerSkill') || 'matched';
  $('#cpu-choice').innerHTML = `The race uses your New puzzle choices: <b>${esc(ui.setupSummary())}</b>. Change them on the home screen first if you like.`;
  $('#cpu-skills').innerHTML = cpu.SKILLS.map((s) => `<label><input type="radio" name="cpu-skill" value="${s.id}"${s.id === last ? ' checked' : ''}> <span><b>${esc(s.name)}</b> <small>${esc(s.note)}</small></span></label>`).join('');
  $('#cpu-record').textContent = cpu.recordText();
  showRace('computer');
}

function wireComputer() {
  const d = $('#dlg-race');
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  const form = $('.race-view[data-view=computer]', d);
  form.onsubmit = async (e) => {
    e.preventDefault();
    // A guest's new puzzles for the day (guest-limit.js) include races against the computer.
    if (ui.allowNew && !(await ui.allowNew())) { d.close(); return; }
    const skill = $('input[name=cpu-skill]:checked', form)?.value || 'matched';
    ui.setSetting('computerSkill', skill);
    busy($('button[type=submit]', form), 'Writing the puzzle…', async () => {
      try {
        const puzzle = await ui.makePuzzle();
        await ui.openComputerRace(puzzle, skill);
        d.close();
        ui.toast(`Race on! The computer (${cpu.skillOf(skill).name}) has started too.`);
      } catch (err) { raceFail('computer', err.message || String(err)); }
    });
  };
}

// Every second of play: the computer's progress in the race bar.
export function onTick(save) {
  const vs = save && save.vsComputer;
  if (!vs || $('#race-bar').hidden) return;
  const pct = Math.floor(cpu.progressAt(save.elapsedMs || 0, vs.ms, vs.seed) * 100);
  const skill = cpu.skillOf(vs.skill).name;
  $('#race-cpu-bar').value = pct;
  $('#race-cpu-pct').textContent = `${pct}%`;
  $('#race-cpu-label').textContent = `Computer (${skill})`;
  $('#race-cpu').classList.toggle('done', pct >= 100);
  if (!vs.result) {
    $('#race-bar-text').innerHTML = pct >= 100
      ? `<b>The computer finished in ${ui.fmtTime(vs.ms)}.</b> Your race time so far: ${ui.fmtTime(cpu.raceMsOf(save))}. Finish anyway and beat it next time.`
      : `<b>Racing the computer.</b> Your race time: ${ui.fmtTime(cpu.raceMsOf(save))}. Each hint adds 1 minute and each check 15 seconds.`;
  }
  if (pct >= 100 && !vs.warned && !save.solved) {
    vs.warned = true;
    ui.saveGame();
    ui.toast(`The computer solved it in ${ui.fmtTime(vs.ms)}. You can still finish the puzzle.`);
  }
}

function computerResult(save, box) {
  const vs = save.vsComputer;
  if (!vs.result) {
    const mine = cpu.raceMsOf(save);
    const won = !save.revealed && mine < vs.ms;
    vs.result = { won, raceMs: save.revealed ? null : mine };
    vs.done = true;
    cpu.addResult(won);
    ui.saveGame();
  }
  const r = vs.result, skill = cpu.skillOf(vs.skill).name;
  const line = save.revealed ? `You revealed the answer, so the computer (${skill}) wins this one.`
    : r.won ? `<b>You beat the computer (${skill})</b> by ${ui.fmtTime(vs.ms - r.raceMs)}! Your race time ${ui.fmtTime(r.raceMs)}, the computer's ${ui.fmtTime(vs.ms)}.`
      : `<b>Good race! The computer (${skill}) was ${ui.fmtTime(r.raceMs - vs.ms)} quicker this time.</b> Your race time ${ui.fmtTime(r.raceMs)}, the computer's ${ui.fmtTime(vs.ms)}. You solved it, and that counts.`;
  box.hidden = false;
  box.innerHTML = `<p>${line}</p><p class="muted">${esc(cpu.recordText())}</p><p><button class="btn small" type="button" data-compete="computer">Race the computer again</button></p>`;
  $('#race-bar-text').textContent = save.revealed ? 'Race over: you revealed the answer.' : r.won ? 'Race over: you won!' : 'Race over: good race! The computer was quicker this time.';
}

