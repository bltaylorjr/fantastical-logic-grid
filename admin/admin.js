// The admin dashboard for The Logic Grid. Served by the game's
// Worker at /admin/ and talks only to its /admin/v1 API (server/src/admin.js).
// Sign-in uses Firebase's REST API with the admin's game account, or Face ID
// or a fingerprint (passkeys.js). With "Keep me signed in on this device" the
// session is kept in localStorage, so it survives the phone closing the app
// while the admin uses other apps; otherwise it lives only in this tab
// (sessionStorage). Either way it locks after 1 idle hour, and Face ID or
// a fingerprint opens it again.

import { initPullRefresh } from './pull-refresh.js';
import { readStoryline } from './storyline-parse.js';
import { renderConnections } from './connections-view.js';
import { renderSiteAccounts } from './site-accounts.js';
import { takeOAuthReturn, finishOAuth } from './oauth.js';
import { characterView } from './characters.js';
import { ratingsView, initRatings } from './ratings.js';
import { voiceEngineView, initVoiceEngine } from './voice-engine.js';
import { statusView, statusCount, initStatus } from './status.js';
import { booksView } from './books.js';
import { legalNotice } from './game-legal.js';
import { marketingView, initMarketing } from './marketing.js';
import { puzzleMailView, initPuzzleMail } from './puzzle-mail.js';
import { websiteView, initWebsite, initWebsiteEvents, isEditorWindow } from './website.js';
import { educatorsView, initEducators, educatorFeedbackView, initEducatorFeedback } from './educators.js';
import { storySubmissionsView, initStorySubmissions } from './story-submissions.js';
import { puzzleSubmissionsView, initPuzzleSubmissions } from './puzzle-submissions.js';
import { beatImagesView, initBeatImages } from './beat-images.js';
import { licensesView, initLicenses } from './licenses.js';
import { kdpView, initKdp } from './kdp.js';
import { kindleView, initKindle } from './kindle.js';
import { channelView, CHANNEL_IDS } from './channels.js';
import { mediaView } from './media.js';
import { badgesView, initBadges, playerBadgesHtml, playerBadgeClick } from './badges.js';
import { vaultView, initVault, lockVault } from './vault.js';
import { analysisView, initAnalysis } from './analysis.js';
import { initTuning } from './tuning.js';
import { qualityView, initQuality } from './quality.js';
import { passkeysSupported, platformReady, rememberedPasskey, passkeySignIn, offerPasskey, passkeysView, initPasskeys } from './passkeys.js';

const $ = (s, el = document) => el.querySelector(s);

// The top bar (and, on phones, the section menu under it) stays in place while
// the page scrolls. Their heights change as they wrap, so they are measured
// into --top-h and --nav-h for the sticky offsets in admin.css.
function measureBars() {
  const root = document.documentElement.style;
  const top = document.querySelector('.top');
  const nav = document.querySelector('.nav');
  root.setProperty('--top-h', `${top ? top.offsetHeight : 0}px`);
  const navOnTop = nav && matchMedia('(max-width: 760px)').matches && nav.offsetParent !== null;
  root.setProperty('--nav-h', `${navOnTop ? nav.offsetHeight : 0}px`);
}
if (window.ResizeObserver) {
  const ro = new ResizeObserver(measureBars);
  for (const el of document.querySelectorAll('.top, .nav')) ro.observe(el);
}
window.addEventListener('resize', measureBars);
measureBars();
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (n == null ? '–' : Number(n).toLocaleString());
const when = (ms) => (ms ? new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '–');
const day = (ms) => (ms ? new Date(ms).toLocaleDateString([], { dateStyle: 'medium' }) : '–');
const bytes = (b) => (b == null ? '–' : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(2)} GB`);
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');

const AUTH_URL = 'https://identitytoolkit.googleapis.com/v1';
const TOKEN_URL = 'https://securetoken.googleapis.com/v1';
const SESSION_KEY = 'flg-admin-session';
const IDLE_MS = 60 * 60_000;
// publisher: Book Studio only (admin/book-studio/); they never see this dashboard.
const ROLES = { publisher: 0.5, viewer: 1, moderator: 2, admin: 3, owner: 4 };
const TIER_NAMES = { basic: 'Basic', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', mensa: 'Quantum Physicist', theorist: 'Theoretical Physicist' };

let session = null; // { mode: 'firebase'|'passkey'|'token', key?, refreshToken?, idToken?, exp?, email?, keep?, seen? }
let me = null; // { email, role }
let firebaseKey = null;
let lastActive = Date.now();
// Back from a marketing site's sign-in (Connections and setup > Get the key).
let oauthBack = takeOAuthReturn();

// ------------------------------------------------------------- helpers
function announce(text) { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = text; }, 30); }
let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
}
const can = (role) => me && ROLES[me.role] >= ROLES[role];

// seen: the last tap or key press, so a dashboard reopened after a long break locks.
function saveSession() {
  try {
    if (session) session.seen = lastActive;
    const keep = !!session?.keep;
    (keep ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session));
    (keep ? sessionStorage : localStorage).removeItem(SESSION_KEY);
  } catch (e) { /* private window */ }
}
function loadSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
}
function clearSession() {
  try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
}
const lockWords = () => (rememberedPasskey()
  ? 'Locked after 1 hour without use. Use Face ID or your fingerprint to open it again.'
  : 'Locked after 1 hour without use. Sign in again to open it.');

class ApiError extends Error { constructor(code, message, status) { super(message || code); this.code = code; this.status = status; } }

async function firebase(path, body, base = AUTH_URL) {
  if (!firebaseKey) {
    const cfg = await fetch('/admin/v1/client-config').then((r) => r.json());
    firebaseKey = cfg.firebaseApiKey;
    if (!firebaseKey) throw new ApiError('not_set_up', 'Sign-in is not set up yet: add the FIREBASE_WEB_API_KEY secret to the Worker, or use the break-glass key.');
  }
  const res = await fetch(`${base}/${path}?key=${encodeURIComponent(firebaseKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = String(data.error?.message || `HTTP_${res.status}`).split(/[\s:]/)[0];
    const words = {
      INVALID_LOGIN_CREDENTIALS: 'That email and password do not match.', INVALID_PASSWORD: 'That email and password do not match.', EMAIL_NOT_FOUND: 'That email and password do not match.',
      TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a few minutes and try again.', USER_DISABLED: 'This account is switched off.', INVALID_EMAIL: 'Enter a valid email address.',
    };
    throw new ApiError(code, words[code] || 'Sign-in did not work. Please try again.');
  }
  return data;
}

async function bearer(force = false) {
  if (!session) throw new ApiError('sign_in', 'Please sign in.');
  if (session.mode === 'token' || session.mode === 'passkey') return session.key;
  if (!force && session.idToken && Date.now() < session.exp - 60_000) return session.idToken;
  const data = await firebase('token', { grant_type: 'refresh_token', refresh_token: session.refreshToken }, TOKEN_URL);
  session.idToken = data.id_token;
  session.refreshToken = data.refresh_token || session.refreshToken;
  session.exp = Date.now() + Number(data.expires_in || 3600) * 1000;
  saveSession();
  return session.idToken;
}

async function api(path, { method = 'GET', body } = {}) {
  if (session && Date.now() - lastActive > IDLE_MS) { signOut(lockWords()); throw new ApiError('sign_in', 'Signed out.'); }
  const res = await fetch(`/admin/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${await bearer()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) signOut(data.error === 'locked' ? lockWords() : 'Please sign in again.');
    throw new ApiError(data.error || `http_${res.status}`, data.message || `Request failed (${res.status}).`, res.status);
  }
  return data;
}

// A small form dialog. fields: [{ name, label, type, value, options, help }].
function ask({ title, text = '', fields = [], ok = 'OK', danger = false, check }) {
  const dlg = $('#dialog');
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = (text ? `<p>${text}</p>` : '') + fields.map((f, i) => {
    const id = `dlg-${i}`;
    if (f.type === 'select') return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" name="${f.name}">${f.options.map(([v, l]) => `<option value="${esc(v)}"${v === f.value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    if (f.type === 'textarea') return `<div class="field"><label for="${id}">${esc(f.label)}</label><textarea id="${id}" name="${f.name}" rows="3">${esc(f.value || '')}</textarea></div>`;
    return `<div class="field"><label for="${id}">${esc(f.label)}</label><input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value || '')}" autocomplete="off">${f.help ? `<span class="muted">${esc(f.help)}</span>` : ''}</div>`;
  }).join('');
  $('#dialog-ok').textContent = ok;
  $('#dialog-ok').className = `btn primary${danger ? ' danger' : ''}`;
  $('#dialog-error').hidden = true;
  const back = document.activeElement;
  return new Promise((resolve) => {
    const values = () => Object.fromEntries(fields.map((f) => [f.name, $(`[name="${f.name}"]`, dlg).value]));
    const done = (v) => { dlg.close(); $('#dialog-form').onsubmit = null; $('#dialog-cancel').onclick = null; $('#dialog-x').onclick = null; dlg.oncancel = null; resolve(v); back?.focus?.(); };
    $('#dialog-form').onsubmit = (e) => {
      e.preventDefault();
      const v = values();
      const problem = check && check(v);
      if (problem) { $('#dialog-error').textContent = problem; $('#dialog-error').hidden = false; return; }
      done(v);
    };
    $('#dialog-cancel').onclick = () => done(null);
    $('#dialog-x').onclick = () => done(null);
    dlg.oncancel = () => done(null);
    dlg.showModal();
    ($('input, select, textarea', $('#dialog-body')) || $('#dialog-ok')).focus();
  });
}

// Runs an action from a button, with feedback either way.
async function act(button, fn, okText) {
  if (button) button.disabled = true;
  try {
    await fn();
    if (okText) { toast(okText); announce(okText); }
    return true;
  } catch (e) {
    if (e.code !== 'sign_in') { toast(e.message); announce(e.message); }
    return false;
  } finally {
    if (button) button.disabled = false;
  }
}

// ------------------------------------------------------------- charts
// Bars per day; optional second series drawn inside the first, and a cap line.
function bars(title, values, { second, cap, labels = [], names = [] } = {}) {
  const w = 600;
  const h = 120;
  const max = Math.max(1, cap || 0, ...values);
  const n = values.length || 1;
  const bw = w / n;
  const y = (v) => h - (v / max) * (h - 6);
  const rects = values.map((v, i) => `<rect class="b1" x="${(i * bw + bw * 0.12).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(bw * 0.76).toFixed(1)}" height="${(h - y(v)).toFixed(1)}"><title>${esc(labels[i] || '')}: ${fmt(v)}${second ? `, ${esc(names[1] || '')} ${fmt(second[i])}` : ''}</title></rect>`).join('');
  const inner = second ? second.map((v, i) => `<rect class="b2" x="${(i * bw + bw * 0.3).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(bw * 0.4).toFixed(1)}" height="${(h - y(v)).toFixed(1)}"></rect>`).join('') : '';
  const capLine = cap ? `<line class="capline" x1="0" x2="${w}" y1="${y(cap).toFixed(1)}" y2="${y(cap).toFixed(1)}"></line>` : '';
  const total = values.reduce((s, v) => s + v, 0);
  const summary = `${title}: ${fmt(total)} in total, highest day ${fmt(Math.max(0, ...values))}${cap ? `, daily cap ${fmt(cap)}` : ''}.`;
  const legend = (names.length || cap) ? `<div class="legend">${names[0] ? `<span><i class="k1"></i>${esc(names[0])}</span>` : ''}${names[1] ? `<span><i class="k2"></i>${esc(names[1])}</span>` : ''}${cap ? '<span><i class="kc"></i>Daily cap</span>' : ''}</div>` : '';
  return `<figure class="chart"><h3>${esc(title)}</h3><p class="muted">${fmt(total)} in total</p>
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(summary)}"><line class="axis" x1="0" x2="${w}" y1="${h - 0.5}" y2="${h - 0.5}"></line>${rects}${inner}${capLine}</svg>${legend}</figure>`;
}

function meter(used, limit) {
  const f = limit ? Math.min(1, used / limit) : 0;
  const cls = f >= 0.9 ? 'bad' : f >= 0.7 ? 'warn' : '';
  return `<div class="meter" role="img" aria-label="${pct(used, limit)} of the free limit"><svg viewBox="0 0 100 10" preserveAspectRatio="none"><rect class="fill ${cls}" x="0" y="0" height="10" width="${(f * 100).toFixed(1)}"></rect></svg></div>`;
}

// A tile with a link opens that figure's details; extra data-* attributes ride on the link.
const tile = (label, value, sub = '', link = null) => {
  const inner = `<div class="label">${esc(label)}</div><div class="value">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
  if (!link) return `<div class="tile">${inner}</div>`;
  const { href, data = {} } = typeof link === 'string' ? { href: link } : link;
  const attrs = Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
  return `<a class="tile go" href="${esc(href)}"${attrs}>${inner}<span class="more">See details<span aria-hidden="true"> ›</span></span></a>`;
};

function table(head, rows, empty = 'Nothing yet.', { csv = true } = {}) {
  if (!rows.length) return `<p class="muted">${esc(empty)}</p>`;
  return `${csv ? '<button class="btn small link csv-btn" type="button" data-csv>Download this table (CSV)</button>' : ''}<div class="table-wrap"><table class="table"><thead><tr>${head.map((h) => `<th scope="col"${h.num ? ' class="num"' : ''}>${esc(h.label || h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${head[i].num ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ------------------------------------------------------------- spreadsheets
// Any table can be saved as a CSV file for Excel; cells a spreadsheet would
// read as a formula get an apostrophe, because some text comes from players.
function csvText(rows) {
  const cell = (v) => {
    let t = String(v ?? '').replace(/\s+/g, ' ').trim();
    if (/^[=+\-@]/.test(t)) t = `'${t}`;
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
function saveFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const slug = (t) => String(t || 'table').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'table';
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-csv]');
  if (b) {
    const tbl = b.nextElementSibling && b.nextElementSibling.querySelector('table');
    if (!tbl) return;
    const rows = [...tbl.rows].map((r) => [...r.cells].map((c) => c.innerText));
    const sec = b.closest('[data-view]');
    let h = b.previousElementSibling;
    while (h && !/^H[1-3]$/.test(h.tagName)) h = h.previousElementSibling;
    const title = [sec && sec.querySelector('h1') && sec.querySelector('h1').textContent, h && h.textContent].filter(Boolean).join(' ');
    saveFile(new Blob([csvText(rows)], { type: 'text/csv' }), `${slug(title)}-${new Date().toISOString().slice(0, 10)}.csv`);
    announce('Table saved as a CSV file.');
    return;
  }
  const x = e.target.closest('[data-export]');
  if (x) {
    await act(x, async () => {
      const res = await fetch(`/admin/v1/export/${x.dataset.export}.csv`, { headers: { Authorization: `Bearer ${await bearer()}` } });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new ApiError(d.error || 'export', d.message || `Download failed (${res.status}).`); }
      const name = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || `${x.dataset.export}.csv`;
      saveFile(await res.blob(), name);
    }, 'Download ready.');
  }
});

// ------------------------------------------------------------- views
const views = {};

function alertsHtml(a) {
  if (!a || !a.alerts.length) return '';
  return `<div class="note alerts" role="alert"><h2>Free limits</h2><ul>${a.alerts.map((x) => `<li><span class="badge ${x.level === 'full' ? 'bad' : 'warn'}">${x.percent}%</span> <b>${esc(x.label)}</b>: ${esc(x.text)}</li>`).join('')}</ul></div>`;
}

views.overview = async () => {
  const [d, al] = await Promise.all([api(`analytics?days=${$('#ov-days').value}`), api('alerts').catch(() => null)]);
  const p = d.players;
  const g = d.games;
  const plays = g.byDay.reduce((s, v) => s + v, 0);
  const solved = g.solvedByDay.reduce((s, v) => s + v, 0);
  const races = d.races.byDay.reduce((s, v) => s + v, 0);
  const errors = d.errors.byDay.reduce((s, v) => s + v, 0);
  const labels = d.dayList;
  setCount('#count-parts', d.review.parts.pending || 0);
  setCount('#count-names', d.review.namesWaiting || 0);
  setCount('#count-analysis', d.review.tuning || 0);
  setCount('#count-educators', d.review.educators || 0);
  setCount('#count-story-submissions', can('moderator') ? d.review.stories || 0 : 0);
  if (can('admin')) setCount('#count-licenses', d.review.keys || 0);
  setCount('#count-edu-feedback', can('moderator') ? d.review.educatorFeedback || 0 : 0);
  setCount('#count-fantastical', flgWaiting(d.review));
  const review = [];
  if (can('moderator') && d.review.parts.pending) review.push(`<a href="#stories">${fmt(d.review.parts.pending)} story ${d.review.parts.pending === 1 ? 'part' : 'parts'} waiting for review</a>`);
  const fb = d.review.feedback || {};
  const unread = d.review.messages || 0;
  setCount('#count-comm', can('moderator') ? (fb.idea || 0) + (fb.problem || 0) + unread : 0);
  if (can('moderator') && unread) review.push(`<a href="#communication">${fmt(unread)} unread ${unread === 1 ? 'message' : 'messages'} from players</a>`);
  if (can('moderator') && (fb.idea || fb.problem)) review.push(`<a href="#communication">${fmt(fb.idea || 0)} new ${fb.idea === 1 ? 'idea' : 'ideas'} and ${fmt(fb.problem || 0)} new ${fb.problem === 1 ? 'problem' : 'problems'} from players</a>`);
  if (can('admin') && d.review.keys) review.push(`<a href="#licenses">${fmt(d.review.keys)} free app ${d.review.keys === 1 ? 'key' : 'keys'} waiting for approval</a>`);
  if (can('moderator') && d.review.stories) review.push(`<a href="#story-submissions">${fmt(d.review.stories)} new storyline ${d.review.stories === 1 ? 'submission' : 'submissions'} waiting for review</a>`);
  if (can('moderator') && d.review.educators) review.push(`<a href="#educators">${fmt(d.review.educators)} educator ${d.review.educators === 1 ? 'request' : 'requests'} waiting for review</a>`);
  if (can('moderator') && d.review.educatorFeedback) review.push(`<a href="#edu-feedback">${fmt(d.review.educatorFeedback)} new ${d.review.educatorFeedback === 1 ? 'note' : 'notes'} from educators</a>`);
  if (can('moderator') && d.review.namesWaiting) review.push(`<a href="#names">${fmt(d.review.namesWaiting)} new or changed screen ${d.review.namesWaiting === 1 ? 'name' : 'names'} to check</a>`);
  $('#ov-body').innerHTML = `
    ${alertsHtml(al)}
    ${review.length ? `<div class="note">${review.join(' · ')}</div>` : ''}
    <h2>Players</h2>
    <p class="muted">Select a card to see the details behind it.</p>
    <div class="tiles">
      ${tile('Accounts', fmt(p.accounts), `${fmt(p.newAccounts.reduce((s, v) => s + v, 0))} new in this period`, { href: '#players', data: { 'players-section': 'all' } })}
      ${tile('Screen names', fmt(p.screenNames), `${fmt(p.newScreenNames)} new in this period`, can('moderator') ? '#names' : { href: '#players', data: { 'players-section': 'all' } })}
      ${tile('Scoring players', fmt(p.active7), `last 7 days · ${fmt(p.activePeriod)} in this period`, '#details/scoring')}
      ${tile('Banned', fmt(p.banned), '', { href: '#players', data: { 'players-section': 'blocked' } })}
      ${tile('Accounts deleted', fmt(p.deletedAccounts), 'in this period', '#details/accounts')}
    </div>
    <h2>Games</h2>
    <p class="muted">${esc(g.note)}</p>
    <div class="tiles">
      ${tile('Games finished', fmt(plays), '', '#details/games')}
      ${tile('Solved', fmt(solved), `${pct(solved, plays)} of games`, '#details/solved')}
      ${tile('Races started', fmt(races), `${fmt(d.races.open)} open now`, '#details/races')}
      ${tile('Race entries', fmt(d.races.entries), `${fmt(d.races.solved)} solved`, '#details/races')}
      ${tile('Free voices today', `${fmt(d.voices.today)} <span class="muted">/ ${fmt(d.voices.cap)}</span>`, d.voices.enabled ? meter(d.voices.today, d.voices.cap) : 'Switched off', '#details/voices')}
      ${tile('AI pictures today', `${fmt(d.pictures.today)} <span class="muted">/ ${fmt(d.pictures.cap)}</span>`, d.pictures.mode !== 'none' ? meter(d.pictures.today, d.pictures.cap) : 'Switched off', '#details/pictures')}
      ${tile('Error reports', fmt(errors), 'in this period', can('moderator') ? '#errortracking' : '#errors')}
      ${tile('Every game', 'Game stats', 'all 11 games side by side, and operations', '#gamestats')}
    </div>
    <div class="charts">
      ${bars('Games finished per day', g.byDay, { second: g.solvedByDay, labels, names: ['Finished', 'Solved'] })}
      ${bars('New accounts per day', p.newAccounts, { labels })}
      ${bars('Scores posted per day', d.scores.byDay, { labels })}
      ${bars('Races started per day', d.races.byDay, { labels })}
      ${bars('Free voice clips per day', d.voices.byDay, { cap: d.voices.cap, labels, names: ['Clips made'] })}
      ${bars('AI pictures per day', d.pictures.byDay, { cap: d.pictures.cap, labels, names: ['Pictures made'] })}
      ${bars('Error reports per day', d.errors.byDay, { labels })}
    </div>
    <h2>By theme</h2>
    ${table([{ label: 'Theme' }, { label: 'Games', num: 1 }, { label: 'Solved', num: 1 }, { label: 'Solve rate', num: 1 }, { label: 'Rating (1–5)', num: 1 }, { label: 'Minutes to solve', num: 1 }],
      g.byTheme.map((t) => [esc(t.id), fmt(t.n), fmt(t.solved), pct(t.solved, t.n), t.rating ?? '–', t.minutes ?? '–']), 'No games shared in this period.')}
    <h2>By difficulty</h2>
    ${table([{ label: 'Difficulty' }, { label: 'Games', num: 1 }, { label: 'Solved', num: 1 }, { label: 'Solve rate', num: 1 }, { label: 'Rating', num: 1 }, { label: 'Minutes', num: 1 }, { label: 'Hints', num: 1 }],
      sortTiers(g.byTier).map((t) => [esc(TIER_NAMES[t.id] || t.id), fmt(t.n), fmt(t.solved), pct(t.solved, t.n), t.rating ?? '–', t.minutes ?? '–', t.hints ?? '–']), 'No games shared in this period.')}
    <h2>Scoreboard solves by difficulty</h2>
    ${table([{ label: 'Difficulty' }, { label: 'Kind' }, { label: 'Solves', num: 1 }, { label: 'Average points', num: 1 }],
      sortTiers(d.scores.byTier).map((t) => [esc(TIER_NAMES[t.id] || t.id), t.kind === 'race' ? 'Race' : 'Solo', fmt(t.n), fmt(t.points)]), 'No scores in this period.')}
    <div class="charts">
      <div class="chart"><h3>Platforms</h3>${table([{ label: 'Platform' }, { label: 'Games', num: 1 }], g.byPlatform.map((x) => [esc(x.id), fmt(x.n)]))}</div>
      <div class="chart"><h3>How games ended</h3>${table([{ label: 'Outcome' }, { label: 'Games', num: 1 }], g.outcomes.map((x) => [esc(x.id), fmt(x.n)]))}</div>
      <div class="chart"><h3>How hard it felt</h3>${table([{ label: 'Answer' }, { label: 'Games', num: 1 }], g.feel.map((x) => [esc({ easy: 'Too easy', right: 'Just right', hard: 'Too hard' }[x.id] || x.id), fmt(x.n)]))}</div>
    </div>
    <p class="muted">Updated ${when(d.generatedAt)}. Figures are kept for two minutes to save free database reads.</p>`;
};
const TIER_ORDER = Object.keys(TIER_NAMES);
const sortTiers = (rows) => [...rows].sort((a, b) => TIER_ORDER.indexOf(a.id) - TIER_ORDER.indexOf(b.id) || String(a.kind).localeCompare(String(b.kind)));
function setCount(sel, n) { const el = $(sel); el.textContent = n; el.hidden = !n; el.setAttribute('aria-label', `${n} waiting`); }

// ---- Details: what sits behind one Overview card, from the same figures.
const dayRows = (labels, cols) => [...labels.keys()].reverse().map((i) => [esc(labels[i]), ...cols.map((c) => c(i))]);
const DETAILS = {
  games: {
    title: 'Games finished',
    intro: 'Every game players shared, solved or not, per day, theme, device and ending.',
    links: [['#quality', 'Puzzle quality', 'viewer'], ['#ratings', 'Ratings and insights', 'viewer']],
    render: (d) => {
      const g = d.games;
      const plays = g.byDay.reduce((s, v) => s + v, 0);
      return `<p class="muted">${esc(g.note)}</p>
        <div class="tiles">${tile('Games finished', fmt(plays))}${tile('Busiest day', fmt(Math.max(0, ...g.byDay)))}${tile('Themes played', fmt(g.byTheme.length))}</div>
        ${bars('Games finished per day', g.byDay, { second: g.solvedByDay, labels: d.dayList, names: ['Finished', 'Solved'] })}
        <h2>By theme</h2>
        ${table([{ label: 'Theme' }, { label: 'Games', num: 1 }, { label: 'Solved', num: 1 }, { label: 'Solve rate', num: 1 }], g.byTheme.map((t) => [esc(t.id), fmt(t.n), fmt(t.solved), pct(t.solved, t.n)]), 'No games shared in this period.')}
        <div class="charts">
          <div class="chart"><h3>Platforms</h3>${table([{ label: 'Platform' }, { label: 'Games', num: 1 }], g.byPlatform.map((x) => [esc(x.id), fmt(x.n)]))}</div>
          <div class="chart"><h3>How games ended</h3>${table([{ label: 'Outcome' }, { label: 'Games', num: 1 }], g.outcomes.map((x) => [esc(x.id), fmt(x.n)]))}</div>
        </div>
        <h2>Day by day</h2>
        ${table([{ label: 'Day (UTC)' }, { label: 'Finished', num: 1 }, { label: 'Solved', num: 1 }], dayRows(d.dayList, [(i) => fmt(g.byDay[i]), (i) => fmt(g.solvedByDay[i])]))}`;
    },
  },
  solved: {
    title: 'Solved games',
    intro: 'How many shared games ended solved, how hard each difficulty was, and how hard it felt to players.',
    links: [['#quality', 'Puzzle quality', 'viewer'], ['#ratings', 'Ratings and insights', 'viewer']],
    render: (d) => {
      const g = d.games;
      const plays = g.byDay.reduce((s, v) => s + v, 0);
      const solved = g.solvedByDay.reduce((s, v) => s + v, 0);
      return `<div class="tiles">${tile('Solved', fmt(solved))}${tile('Solve rate', pct(solved, plays), `of ${fmt(plays)} games`)}</div>
        ${bars('Solved games per day', g.solvedByDay, { labels: d.dayList })}
        <h2>By difficulty</h2>
        ${table([{ label: 'Difficulty' }, { label: 'Games', num: 1 }, { label: 'Solved', num: 1 }, { label: 'Solve rate', num: 1 }, { label: 'Minutes', num: 1 }, { label: 'Hints', num: 1 }],
          sortTiers(g.byTier).map((t) => [esc(TIER_NAMES[t.id] || t.id), fmt(t.n), fmt(t.solved), pct(t.solved, t.n), t.minutes ?? '–', t.hints ?? '–']), 'No games shared in this period.')}
        <h2>How hard it felt</h2>
        ${table([{ label: 'Answer' }, { label: 'Games', num: 1 }], g.feel.map((x) => [esc({ easy: 'Too easy', right: 'Just right', hard: 'Too hard' }[x.id] || x.id), fmt(x.n)]), 'No answers in this period.')}
        <h2>Day by day</h2>
        ${table([{ label: 'Day (UTC)' }, { label: 'Finished', num: 1 }, { label: 'Solved', num: 1 }, { label: 'Solve rate', num: 1 }], dayRows(d.dayList, [(i) => fmt(g.byDay[i]), (i) => fmt(g.solvedByDay[i]), (i) => pct(g.solvedByDay[i], g.byDay[i])]))}`;
    },
  },
  races: {
    title: 'Races',
    intro: 'Races players started in this period, who joined them and how many finished solved.',
    links: [['#players', 'Players', 'viewer'], ['#settings', 'Settings and switches (races on or off)', 'viewer']],
    render: (d) => {
      const r = d.races;
      return `<div class="tiles">${tile('Races started', fmt(r.byDay.reduce((s, v) => s + v, 0)))}${tile('Open now', fmt(r.open))}${tile('Race entries', fmt(r.entries))}${tile('Entries finished', fmt(r.finished), pct(r.finished, r.entries) + ' of entries')}${tile('Entries solved', fmt(r.solved), pct(r.solved, r.entries) + ' of entries')}</div>
        ${bars('Races started per day', r.byDay, { labels: d.dayList })}
        <h2>Race solves by difficulty</h2>
        ${table([{ label: 'Difficulty' }, { label: 'Solves', num: 1 }, { label: 'Average points', num: 1 }], sortTiers(d.scores.byTier.filter((t) => t.kind === 'race')).map((t) => [esc(TIER_NAMES[t.id] || t.id), fmt(t.n), fmt(t.points)]), 'No race scores in this period.')}
        <h2>Day by day</h2>
        ${table([{ label: 'Day (UTC)' }, { label: 'Races started', num: 1 }], dayRows(d.dayList, [(i) => fmt(r.byDay[i])]))}`;
    },
  },
  scoring: {
    title: 'Scoring players',
    intro: 'Signed-in players who posted a score to the scoreboard, with scores and points per day.',
    links: [['#players', 'Players', 'viewer'], ['#badges', 'Badges', 'viewer']],
    render: (d) => {
      const p = d.players;
      const s = d.scores;
      return `<div class="tiles">${tile('Last 7 days', fmt(p.active7), 'players who scored')}${tile('This period', fmt(p.activePeriod), 'players who scored')}${tile('Scores posted', fmt(s.byDay.reduce((a, v) => a + v, 0)))}${tile('Points earned', fmt(s.pointsByDay.reduce((a, v) => a + v, 0)))}</div>
        ${bars('Scores posted per day', s.byDay, { labels: d.dayList })}
        <h2>Scoreboard solves by difficulty</h2>
        ${table([{ label: 'Difficulty' }, { label: 'Kind' }, { label: 'Solves', num: 1 }, { label: 'Average points', num: 1 }],
          sortTiers(s.byTier).map((t) => [esc(TIER_NAMES[t.id] || t.id), t.kind === 'race' ? 'Race' : 'Solo', fmt(t.n), fmt(t.points)]), 'No scores in this period.')}
        <h2>Day by day</h2>
        ${table([{ label: 'Day (UTC)' }, { label: 'Scores', num: 1 }, { label: 'Points', num: 1 }], dayRows(d.dayList, [(i) => fmt(s.byDay[i]), (i) => fmt(s.pointsByDay[i])]))}`;
    },
  },
  accounts: {
    title: 'Accounts',
    intro: 'Accounts made and deleted in this period. A deleted account is only counted: its saves, screen name and scores are removed, and nobody can look it up afterwards.',
    links: [['#players', 'Players', 'viewer'], ['#visitors', 'Visitors', 'viewer']],
    render: (d) => {
      const p = d.players;
      const made = p.newAccounts.reduce((s, v) => s + v, 0);
      return `<div class="tiles">${tile('Accounts now', fmt(p.accounts))}${tile('New in this period', fmt(made))}${tile('Deleted in this period', fmt(p.deletedAccounts))}${tile('Change', `${made - p.deletedAccounts >= 0 ? '+' : ''}${fmt(made - p.deletedAccounts)}`, 'new minus deleted')}</div>
        ${bars('New accounts per day', p.newAccounts, { labels: d.dayList })}
        <h2>Day by day</h2>
        ${table([{ label: 'Day (UTC)' }, { label: 'New accounts', num: 1 }], dayRows(d.dayList, [(i) => fmt(p.newAccounts[i])]))}`;
    },
  },
  voices: {
    title: 'Free voices',
    intro: 'Voice clips the game\'s server made for players each day, against the daily cap. Past the cap, players hear the offline voices instead.',
    links: [['#settings', 'Settings and switches (voice cap)', 'viewer'], ['#usage', 'Usage and free limits', 'viewer']],
    render: (d) => {
      const v = d.voices;
      return `<div class="tiles">${tile('Today', `${fmt(v.today)} <span class="muted">/ ${fmt(v.cap)}</span>`, v.enabled ? meter(v.today, v.cap) : 'Switched off')}${tile('This period', fmt(v.byDay.reduce((s, x) => s + x, 0)))}${tile('Days at the cap', fmt(v.byDay.filter((x) => v.cap && x >= v.cap).length))}</div>
        ${bars('Free voice clips per day', v.byDay, { cap: v.cap, labels: d.dayList, names: ['Clips made'] })}
        <h2>Day by day</h2>
        ${table([{ label: 'Day (UTC)' }, { label: 'Clips', num: 1 }, { label: 'Of the cap' }], dayRows(d.dayList, [(i) => fmt(v.byDay[i]), (i) => meter(v.byDay[i], v.cap)]))}`;
    },
  },
  pictures: {
    title: 'AI pictures',
    intro: 'Pictures drawn with Cloudflare Workers AI\'s free allowance each day, against the daily cap.',
    links: [['#settings', 'Settings and switches (picture cap)', 'viewer'], ['#usage', 'Usage and free limits', 'viewer']],
    render: (d) => {
      const v = d.pictures;
      return `<div class="tiles">${tile('Today', `${fmt(v.today)} <span class="muted">/ ${fmt(v.cap)}</span>`, v.mode !== 'none' ? meter(v.today, v.cap) : 'Switched off')}${tile('This period', fmt(v.byDay.reduce((s, x) => s + x, 0)))}${tile('Days at the cap', fmt(v.byDay.filter((x) => v.cap && x >= v.cap).length))}</div>
        ${bars('AI pictures per day', v.byDay, { cap: v.cap, labels: d.dayList, names: ['Pictures made'] })}
        <h2>Day by day</h2>
        ${table([{ label: 'Day (UTC)' }, { label: 'Pictures', num: 1 }, { label: 'Of the cap' }], dayRows(d.dayList, [(i) => fmt(v.byDay[i]), (i) => meter(v.byDay[i], v.cap)]))}`;
    },
  },
};
views.details = async ({ arg } = {}) => {
  const def = DETAILS[arg];
  if (!def) { location.hash = 'overview'; return; }
  $('#h-details').textContent = def.title;
  $('#dt-intro').textContent = def.intro;
  $('#dt-body').innerHTML = '<p class="muted">Loading…</p>';
  if (document.activeElement !== $('#dt-days')) $('#h-details').focus();
  const d = await api(`analytics?days=${$('#dt-days').value}`);
  const links = def.links.filter(([, , role]) => can(role)).map(([href, label]) => `<a href="${href}">${esc(label)}</a>`);
  $('#dt-body').innerHTML = `${def.render(d)}
    ${links.length ? `<p>More: ${links.join(' · ')}</p>` : ''}
    <p class="muted">Updated ${when(d.generatedAt)}.</p>`;
};
$('#dt-days').onchange = () => { $('#ov-days').value = $('#dt-days').value; show(location.hash.slice(1), { keepFocus: true }); };
// Players cards open Players on the matching section.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-players-section]');
  if (!a) return;
  playerList.section = a.dataset.playersSection;
  playerList.page = 1;
});

// ---- Visitors: anonymous daily counts of people opening the game (visits.js).
const VIS_NAMES = {
  guest: 'Guests', player: 'Players',
  web: 'Website', desktop: 'Desktop app', android: 'Android app', ios: 'iPhone and iPad app',
  windows: 'Windows', mac: 'Mac', linux: 'Linux', chromeos: 'ChromeOS', other: 'Other',
  mobile: 'Mobile', tablet: 'Tablet',
};
let countryNames = null;
try { countryNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { /* older browser */ }
const countryName = (c) => (c === 'XX' ? 'Unknown' : (countryNames && countryNames.of(c)) || c);
const visCount = (list, id) => (list.find((x) => x.id === id) || { n: 0 }).n;

views.visitors = async () => {
  const d = await api(`visitors?days=${$('#vis-days').value}`);
  const share = (n) => pct(n, d.total);
  const visTile = (label, n) => tile(label, fmt(n), d.total ? `${share(n)} of visits` : '');
  const rows = (list) => list.map((x) => [esc(VIS_NAMES[x.id] || x.id), fmt(x.n), share(x.n)]);
  const head = (first) => [{ label: first }, { label: 'Visits', num: 1 }, { label: 'Share', num: 1 }];
  $('#vis-body').innerHTML = `
    <div class="tiles">
      ${tile('Visits', fmt(d.total), d.days === 1 ? 'today' : `last ${fmt(d.days)} days`)}
      ${d.days > 1 ? tile('Today', fmt(d.today)) : ''}
      ${visTile('Guests', visCount(d.who, 'guest'))}
      ${visTile('Players', visCount(d.who, 'player'))}
    </div>
    <h2>Device</h2>
    <div class="tiles">
      ${visTile('Mobile', visCount(d.device, 'mobile'))}
      ${visTile('Tablet', visCount(d.device, 'tablet'))}
      ${visTile('Desktop', visCount(d.device, 'desktop'))}
    </div>
    <h2>System</h2>
    <div class="tiles">
      ${visTile('Android', visCount(d.os, 'android'))}
      ${visTile('iOS', visCount(d.os, 'ios'))}
      ${visTile('Mac', visCount(d.os, 'mac'))}
      ${visTile('Windows', visCount(d.os, 'windows'))}
    </div>
    ${d.days > 1 ? `<div class="charts">${bars('Visits per day', d.dayList.map((_, i) => d.byDay.guest[i] + d.byDay.player[i]), { second: d.byDay.player, labels: d.dayList, names: ['All visits', 'Players'] })}</div>` : ''}
    <h2>Location</h2>
    <div class="charts">
      <div class="chart"><h3>Countries</h3>${table(head('Country'), d.country.map((x) => [esc(countryName(x.id)), fmt(x.n), share(x.n)]), 'No visits in this period.')}</div>
      <div class="chart"><h3>States and provinces</h3>${table(head('Place'), d.region.map((x) => [esc(x.id), fmt(x.n), share(x.n)]), 'None yet. Shown for the US, Canada and Australia.')}</div>
    </div>
    <h2>Details</h2>
    <div class="charts">
      <div class="chart"><h3>Which app</h3>${table(head('App'), rows(d.app), 'No visits in this period.')}</div>
      <div class="chart"><h3>Every system</h3>${table(head('System'), rows(d.os), 'No visits in this period.')}</div>
    </div>
    <p class="muted">Updated ${when(d.generatedAt)}.</p>`;
};

views.usage = async () => {
  const [s, u] = await Promise.all([api('storage'), api('usage?days=14')]);
  const L = s.limits;
  const cf = !u.configured
    ? `<div class="note"><p><b>Daily request and database counts are not connected.</b> To see them here, create a free Cloudflare API token with <i>Account Analytics: Read</i>, then add the Worker secrets <code>CF_API_TOKEN</code> and <code>CF_ACCOUNT_ID</code>. See admin/README.md.</p></div>`
    : u.error ? `<p class="error">Cloudflare's numbers did not load: ${esc(u.error)}</p>`
      : table([{ label: 'Day (UTC)' }, { label: 'Worker requests', num: 1 }, { label: 'of 100,000' }, { label: 'D1 rows read', num: 1 }, { label: 'of 5 million' }, { label: 'D1 rows written', num: 1 }, { label: 'of 100,000' }],
        [...u.days].reverse().map((x) => [esc(x.date), fmt(x.requests), meter(x.requests, L.workerRequestsPerDay), fmt(x.rowsRead), meter(x.rowsRead, L.d1RowsReadPerDay), fmt(x.rowsWritten), meter(x.rowsWritten, L.d1RowsWrittenPerDay)]), 'No usage yet.');
  $('#usage-body').innerHTML = `
    <h2>Database</h2>
    <div class="tiles">
      ${tile('Database size', bytes(s.databaseBytes), s.databaseBytes != null ? `${meter(s.databaseBytes, L.d1DatabaseBytes)}of ${bytes(L.d1DatabaseBytes)} free` : '')}
    </div>
    ${table([{ label: 'Table' }, { label: 'Rows (up to)', num: 1 }], s.tables.map((t) => [`<code>${esc(t.table)}</code>`, fmt(t.rows)]))}
    <h2>Cloudflare, last 14 days</h2>
    ${cf}
    <h2>Free allowances</h2>
    ${table(['Service', 'Free allowance', 'When it runs out'], [
    ['Cloudflare Workers', '100,000 requests a day', 'Requests are refused until midnight UTC'],
    ['Cloudflare D1', '5 million rows read and 100,000 rows written a day; 500 MB per database', 'Queries are refused until midnight UTC'],
    ['Firebase Authentication (Spark)', '50,000 monthly active players', 'New sign-ins are refused; Spark never bills'],
    ['Gemini voices (free tier)', 'Google\'s daily free limit; this game also stops at the voice cap in Settings', 'Players hear the offline Kokoro voices'],
  ])}`;
};

// ---- Story workshop: admins add story parts for every player.
let workshop = null;
let drafts = [];
const wsKind = () => $('#ws-kind').value;
const partText = (kind, v) => (kind === 'incidents' ? `${v.name}: ${v.text} (at stake: ${v.prize})` : String(v));
function showWsKind() {
  const k = workshop.kinds.find((x) => x.id === wsKind());
  $('#ws-tip').textContent = k ? k.tip : '';
  $('#ws-name-row').hidden = wsKind() !== 'incidents';
  $('#ws-prize-row').hidden = wsKind() !== 'incidents';
  $('#ws-error').hidden = true;
}
function renderDrafts() {
  $('#ws-drafts').innerHTML = drafts.map((d, i) => `<li><p>${esc(partText(d.kind, d.value))}</p>${d.ok
    ? `<div class="row"><button class="btn small" type="button" data-draft="${i}">Add for every player</button></div>`
    : `<p class="muted">Can't be used: ${esc((d.errors || [])[0] || '')}</p>`}</li>`).join('');
}
async function addPart(value, source, button) {
  const body = { story: $('#ws-story').value, kind: wsKind(), value, source };
  try {
    button.disabled = true;
    await api('workshop/add', { method: 'POST', body });
    toast('Added. Players get it within about 15 minutes.');
    announce('Story part added.');
    return true;
  } catch (e) {
    $('#ws-error').textContent = e.message;
    $('#ws-error').hidden = false;
    return false;
  } finally { button.disabled = false; }
}
$('#ws-kind').onchange = () => { drafts = []; renderDrafts(); showWsKind(); };
$('#ws-story').onchange = () => { drafts = []; renderDrafts(); };
$('#ws-form').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('#ws-text').value.trim();
  const value = wsKind() === 'incidents' ? { name: $('#ws-name').value.trim(), text, prize: $('#ws-prize').value.trim() } : text;
  if (await addPart(value, 'admin', $('#ws-form button[type=submit]'))) { $('#ws-text').value = ''; $('#ws-name').value = ''; $('#ws-prize').value = ''; show('stories', { keepFocus: true }); }
};
$('#ws-draft').onclick = async () => {
  const b = $('#ws-draft');
  $('#ws-error').hidden = true;
  b.disabled = true;
  b.textContent = 'Drafting…';
  try {
    const d = await api('workshop/draft', { method: 'POST', body: { story: $('#ws-story').value, kind: wsKind(), idea: $('#ws-idea').value } });
    drafts = d.drafts.map((x) => ({ ...x, kind: wsKind() }));
    renderDrafts();
    announce(`${drafts.length} drafts ready.`);
  } catch (err) {
    $('#ws-error').textContent = err.message;
    $('#ws-error').hidden = false;
  } finally { b.disabled = false; b.textContent = 'Draft story parts'; }
};
$('#ws-drafts').onclick = async (e) => {
  const b = e.target.closest('button[data-draft]');
  if (!b) return;
  const d = drafts[Number(b.dataset.draft)];
  if (await addPart(d.value, 'ai', b)) { drafts.splice(Number(b.dataset.draft), 1); renderDrafts(); show('stories', { keepFocus: true }); }
};

views.stories = async () => {
  if (!workshop) {
    workshop = await api('workshop');
    $('#ws-story').innerHTML = workshop.stories.map((s) => `<option value="${esc(s.key)}">${esc(s.name)}</option>`).join('');
    $('#ws-kind').innerHTML = workshop.kinds.map((k) => `<option value="${esc(k.id)}">${esc(k.name)}</option>`).join('');
    showWsKind();
  }
  const d = await api(`parts?status=${$('#parts-status').value}`);
  const text = (p) => (p.kind === 'incidents' ? `${p.value.name}: ${p.value.text} (at stake: ${p.value.prize})` : typeof p.value === 'string' ? p.value : JSON.stringify(p.value));
  $('#parts-list').innerHTML = d.parts.length ? d.parts.map((p) => `<li>
      <b>${esc(p.theme)} · ${esc(p.kind)}</b> ${p.source === 'ai' ? '<span class="badge">Drafted with AI</span>' : ''}${p.source === 'admin' ? '<span class="badge ok">Written here</span>' : ''} <span class="muted">${p.source === 'admin' || p.source === 'ai' ? 'added' : 'sent'} ${esc(p.submitted)}</span>
      <p>${esc(text(p))}</p>
      <div class="row">${p.status !== 'approved' ? `<button class="btn primary small" data-key="${esc(p.key)}" data-status="approved">Approve</button>` : ''}
      ${p.status !== 'rejected' ? `<button class="btn small" data-key="${esc(p.key)}" data-status="rejected">Reject</button>` : ''}
      ${p.status !== 'pending' ? `<button class="btn small" data-key="${esc(p.key)}" data-status="pending">Back to waiting</button>` : ''}</div></li>`).join('')
    : '<li class="muted">Nothing here.</li>';
};
$('#parts-status').onchange = () => show('stories');
$('#parts-list').onclick = async (e) => {
  const b = e.target.closest('button[data-key]');
  if (!b) return;
  const words = { approved: 'Approved.', rejected: 'Rejected.', pending: 'Moved back to waiting.' };
  if (await act(b, () => api('parts/review', { method: 'POST', body: { key: b.dataset.key, status: b.dataset.status } }), words[b.dataset.status])) show('stories', { keepFocus: true });
};

// ---- Communication: one inbox for messages, ideas, problems, error reports
// and emails to players, and sending messages, news and banners to players.
const FB_TOPICS = { story: 'Storyline idea', theme: 'Theme or topic idea', feature: 'Game feature idea', other: 'Other', play: 'Playing', sound: 'Sound and voices', pictures: 'Pictures', saving: 'Saving and sync', puzzle: 'Puzzle Problem (Report a Problem)', page: 'Web Page Issue (Report a Problem)' };
const MSG_TOPICS = { question: 'Question', idea: 'Idea', problem: 'Problem', team: 'Started by the team' };
const TYPE_NAMES = { message: 'Message', idea: 'Idea', problem: 'Problem', error: 'Error report', email: 'Email' };
const commTab = () => $('input[name=comm-tab]:checked').value;
let openThread = null;
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;

function commCounts(c) {
  const waiting = (c.unread || 0) + (c.idea || 0) + (c.problem || 0);
  setCount('#count-comm', waiting);
  setCount('#count-inbox', waiting);
  const parts = [];
  if ('message' in c) parts.push(`${plural(c.message, 'open conversation', 'open conversations')}${c.unread ? ` (${fmt(c.unread)} unread)` : ''}`, plural(c.idea, 'new idea', 'new ideas'), plural(c.problem, 'new problem', 'new problems'));
  parts.push(`${plural(c.error, 'error report', 'different error reports')} in the last 7 days`, plural(c.email, 'email waiting to go out', 'emails waiting to go out'));
  return `Waiting: ${parts.join(', ')}.`;
}

const FB_BADGES = { new: '<span class="badge">New</span>', addressed: '<span class="badge ok">Addressed</span>', done: '<span class="badge ok">Done</span>' };
// An error report the team marked addressed (fixed in a version), or a button to mark it.
let errItems = [];
const errFix = (i) => { const f = i.meta.fix; return !f ? (can('admin') ? `<div class="row"><button class="btn small" type="button" data-err="${errItems.indexOf(i)}">Mark addressed</button></div>` : '')
  : f.missed ? `<p class="fb-note"><span class="badge warn">Still happening</span> Marked fixed in ${esc(f.fixedIn)}, but this report is from ${esc(i.meta.version)}. ${esc(f.note)}</p>`
  : `<p class="fb-note"><span class="badge ok">Addressed</span> Fixed in ${esc(f.fixedIn)}: ${esc(f.note)}</p>`; };

// A puzzle problem's report: its tracking id and what the puzzle doctor found
// (scripts/puzzle-doctor.mjs, run every 15 minutes by the puzzle-reports Action).
const REPORT_STATES = {
  new: ['', 'Waiting for the puzzle doctor'], checking: ['', 'Being checked'],
  repaired: ['ok', 'Repaired automatically'], needs_fix: ['bad', 'Needs a fix in the code'], no_fault: ['', 'No fault in the puzzle'],
  manual: ['warn', 'Needs the team (no puzzle attached)'], page: ['warn', 'Web page issue'], done: ['ok', 'Done'],
};
const CATEGORY_NAMES = { puzzle: 'Puzzle', webstructure: 'Web structure' };
function reportHtml(r) {
  const [cls, words] = REPORT_STATES[r.status] || ['', r.status];
  return `<div class="fb-note"><p><b>Report ${esc(r.tracking)}</b> · ${esc(CATEGORY_NAMES[r.category] || 'Puzzle')} · ${esc(r.title || r.page || 'Untitled')}${r.tier ? ` · ${esc(TIER_NAMES[r.tier] || r.tier)}` : ''} <span class="badge ${cls}">${esc(words)}</span> <a href="#errortracking/${Number(r.id)}">Open in Error tracking</a></p>
    ${r.findings.length ? `<ul>${r.findings.map((f) => `<li>${esc(f.text)}</li>`).join('')}</ul>` : ''}
    ${r.status === 'repaired' ? `<p class="muted">${esc(r.note || '')} ${r.openedAt ? 'The player opened the repaired puzzle.' : 'The player has not opened the repaired puzzle yet.'}</p>` : ''}
    ${r.status === 'needs_fix' ? '<p class="muted">Today\'s puzzle maker still gets this wrong. The puzzle doctor\'s daily code-fix task picks it up; when its fix merges, the puzzle goes back to the doctor and the player is emailed the repaired puzzle automatically.</p>' : ''}
    <div class="row">${r.category !== 'webstructure' ? `<button class="btn small" type="button" data-report-file="${Number(r.id)}" data-tracking="${esc(r.tracking)}">Download the reported puzzle</button>` : ''}
    ${['needs_fix', 'no_fault'].includes(r.status) && can('admin') ? `<button class="btn small" type="button" data-report-retry="${Number(r.id)}">Check again</button>` : ''}</div></div>`;
}
document.addEventListener('click', async (e) => {
  const f = e.target.closest('button[data-report-file]');
  if (f) {
    await act(f, async () => {
      const res = await fetch(`/admin/v1/puzzle-reports/${Number(f.dataset.reportFile)}/puzzle`, { headers: { Authorization: `Bearer ${await bearer()}` } });
      if (!res.ok) throw new ApiError('download', `Download failed (${res.status}).`);
      saveFile(await res.blob(), `${f.dataset.tracking}.flg.json`);
    }, 'Puzzle file saved. Open it in the game with Saved puzzles > Open a puzzle file.');
    return;
  }
  const r = e.target.closest('button[data-report-retry]');
  if (r && await act(r, () => api(`puzzle-reports/${Number(r.dataset.reportRetry)}/retry`, { method: 'POST' }), 'Sent back to the puzzle doctor: it checks it now, or within 15 minutes.')) show(location.hash.startsWith('#errortracking') ? 'errortracking' : 'communication', { keepFocus: true });
});

// ---- Error tracking: every Report a Problem, in its two categories, and what
// the puzzle doctor has learned (server/src/puzzle-reports.js).
const FAULT_NAMES = { false_clue: 'A clue was not true', not_unique: 'More than one answer', contradiction: 'Clues disagreed', wrong_answer: 'Checked against the wrong answer',
  answer_key: 'Wrong answer key', solution: 'Mixed-up answer', blank_clue: 'Blank clue', blank_label: 'Blank name', question: 'Question answer missing', unreadable: 'Damaged puzzle', display: 'Display problem', page_issue: 'Web page issue' };
const STRATEGY_NAMES = { 'same-settings': 'Same story, rebuilt', 'same-theme': 'Same theme, rebuilt', 'all-options': 'All settings, rebuilt', 'new-seed': 'New story, same theme', hand: 'Fixed by hand' };
let etMore = null;
let etLogMore = null;
// The errors database (error_log): every step of every report.
const LOG_EVENTS = { received: ['', 'Received'], files: ['', 'Files attached'], doctor_called: ['ok', 'Doctor started'], doctor_waiting: ['', 'Waiting for the doctor'],
  reviewed: ['', 'Reviewed'], repaired: ['ok', 'Repaired'], needs_fix: ['bad', 'Needs a code fix'], no_fault: ['', 'No fault found'], display: ['warn', 'Display problem'],
  closed: ['ok', 'Closed by a code fix'], done: ['ok', 'Marked done'], alerted: ['', 'Admins alerted'] };
const logBadge = (ev) => { const [c, w] = LOG_EVENTS[ev] || ['', ev]; return `<span class="badge ${c}">${esc(w)}</span>`; };
const etLogRow = (l) => `<tr><td>${when(l.createdAt)}</td><td>${l.reportId ? `<button class="btn small link" type="button" data-et-open="${Number(l.reportId)}">${esc(l.tracking)}</button>` : esc(l.tracking)}</td><td>${logBadge(l.event)}</td><td>${esc(l.detail)}</td></tr>`;
const kb = (n) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
let etUrls = [];
// Attached pictures load with the admin's sign-in, so they are fetched here and
// shown from memory; other files download.
async function etFile(id, fid) {
  const res = await fetch(`/admin/v1/error-tracking/${Number(id)}/files/${Number(fid)}`, { headers: { Authorization: `Bearer ${await bearer()}` } });
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new ApiError(d.error || 'download', d.message || `Download failed (${res.status}).`); }
  return res.blob();
}
// The game's scene picture is saved as it sits in the page, without the SVG
// namespace a picture on its own needs (without it browsers show nothing), so
// it is added here; animation classes are dropped.
const svgUrl = (svg) => {
  const own = /^\s*<svg\b[^>]*\sxmlns=/i.test(svg) ? svg : svg.replace(/^\s*<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(own)))}`;
};

// Every game, by the id ideas and reports carry (server/src/feedback.js GAMES).
const GAME_NAMES = {
  'logic-grid': 'The Fantastical Logic Grid', 'number-place': 'NINETIMESNINE', 'cage-math': 'Cage Math', 'sum-cross': 'Sum Cross',
  'picture-grid': 'Picture Grid', 'more-or-less': 'More or Less', skyline: 'Skyline', 'star-field': 'Star Field', 'loop-line': 'Loop Line',
  'island-bridges': 'Island Bridges', crossword: 'Crossword',
};
// The same games by their play id (cm, sc, ...), for the game sections' links.
const GAME_FB = { cm: 'cage-math', sc: 'sum-cross', pg: 'picture-grid', ml: 'more-or-less', sk: 'skyline', sf: 'star-field', ll: 'loop-line', ib: 'island-bridges', cw: 'crossword' };
// The Game filters in Communication and Error tracking list every game.
for (const sel of ['#comm-game', '#et-game']) {
  const el = $(sel);
  if (!el) continue;
  for (const [id, name] of Object.entries(GAME_NAMES)) if (!el.querySelector(`option[value="${id}"]`)) el.add(new Option(name, id));
}
function openGameInbox(game) {
  $('input[name=comm-tab][value=inbox]').checked = true;
  $('#comm-type').value = 'all';
  $('#comm-game').value = game;
  location.hash = '#communication';
}
function etRowHtml(r) {
  const [cls, words] = REPORT_STATES[r.status] || ['', r.status];
  return `<tr>
    <td><button class="btn small link" type="button" data-et-open="${Number(r.id)}">${esc(r.tracking)}</button></td>
    <td>${esc(CATEGORY_NAMES[r.category] || r.category)}${r.game && r.game !== 'logic-grid' ? `<br><span class="badge">${esc(GAME_NAMES[r.game] || r.game)}</span>` : ''}</td>
    <td>${when(r.createdAt)}</td>
    <td>${esc(r.title || r.page || '–')}${r.theme ? `<br><span class="muted">${esc(r.theme)} · ${esc(TIER_NAMES[r.tier] || r.tier)} · ${esc(r.size)}</span>` : ''}</td>
    <td class="fb-text">${esc(r.text)}</td>
    <td>${r.findings.length ? r.findings.map((f) => esc(FAULT_NAMES[f.code] || f.code)).join(', ') : '–'}</td>
    <td>${esc(r.note || (r.strategy ? STRATEGY_NAMES[r.strategy] || r.strategy : '–'))}</td>
    <td><span class="badge ${cls}">${esc(words)}</span>${r.related.length ? `<br><span class="muted">${fmt(r.related.length)} related</span>` : ''}${r.files ? `<br><span class="muted">${fmt(r.files)} file${r.files === 1 ? '' : 's'} attached</span>` : ''}</td></tr>`;
}

views.errortracking = async ({ arg } = {}) => {
  const qs = new URLSearchParams();
  if ($('#et-category').value) qs.set('category', $('#et-category').value);
  if ($('#et-status').value) qs.set('status', $('#et-status').value);
  if ($('#et-game').value) qs.set('game', $('#et-game').value);
  if ($('#et-q').value.trim()) qs.set('q', $('#et-q').value.trim());
  const [d, p, log] = await Promise.all([api(`error-tracking?${qs}`), api('fault-patterns'), api('error-log')]);
  etLogMore = log.more;
  $('#et-log').innerHTML = log.events.length ? `<div class="table-wrap"><table class="table"><thead><tr><th scope="col">When</th><th scope="col">Report</th><th scope="col">Step</th><th scope="col">What happened</th></tr></thead>
    <tbody id="et-log-rows">${log.events.map(etLogRow).join('')}</tbody></table></div>${etLogMore ? '<div class="row"><button class="btn small" type="button" id="et-log-more">Show older steps</button></div>' : ''}`
    : '<p class="muted">Nothing logged yet. Every report\'s steps appear here the moment they happen.</p>';
  etMore = d.more;
  const waiting = d.counts.filter((c) => ['needs_fix', 'manual', 'page'].includes(c.status)).reduce((s, c) => s + c.n, 0);
  setCount('#count-errors', waiting);
  const total = (cat) => d.counts.filter((c) => c.category === cat).reduce((s, c) => s + c.n, 0);
  const st = (s) => d.counts.filter((c) => c.status === s).reduce((a, c) => a + c.n, 0);
  $('#et-body').innerHTML = `<div class="tiles">
      ${tile('Puzzle reports', fmt(total('puzzle')))}${tile('Web structure reports', fmt(total('webstructure')))}
      ${tile('Repaired automatically', fmt(st('repaired')))}${tile('Need a fix in the code', fmt(st('needs_fix')))}${tile('Waiting for the team', fmt(st('manual') + st('page')))}
    </div>
    ${d.reports.length ? `<button class="btn small link csv-btn" type="button" data-csv>Download this table (CSV)</button><div class="table-wrap"><table class="table"><thead><tr><th scope="col">Report</th><th scope="col">Category</th><th scope="col">When</th><th scope="col">Puzzle or page</th><th scope="col">The error</th><th scope="col">Reason for failure</th><th scope="col">Correction made</th><th scope="col">Status</th></tr></thead>
      <tbody id="et-rows">${d.reports.map(etRowHtml).join('')}</tbody></table></div>
      ${etMore ? '<div class="row"><button class="btn small" type="button" id="et-more">Show older reports</button></div>' : ''}` : '<p class="muted">No reports match.</p>'}
    <section class="card stack" id="et-detail" hidden aria-labelledby="et-detail-h"></section>`;
  $('#et-patterns').innerHTML = table([{ label: 'Category' }, { label: 'Fault' }, { label: 'Where' }, { label: 'Seen', num: 1 }, { label: 'Repaired', num: 1 }, { label: 'Needed a fix', num: 1 }, { label: 'Best repair' }, { label: 'False clue types' }, { label: 'Latest self-check' }],
    p.patterns.map((x) => {
      const best = Object.entries(x.strategies).filter(([, s]) => s.worked).sort((a, b) => b[1].worked / b[1].tried - a[1].worked / a[1].tried)[0];
      const check = x.probe_at ? `${x.probe_faults ? `<span class="badge bad">Still happening</span> ${fmt(x.probe_faults)} of ${fmt(x.probe_tested)}` : '<span class="badge ok">Gone</span>'} with engine ${esc(x.probe_engine || '?')} · ${when(x.probe_at)}` : x.category === 'puzzle' ? 'Not checked yet' : '–';
      return [esc(CATEGORY_NAMES[x.category] || x.category), esc(FAULT_NAMES[x.code] || x.code),
        esc(x.category === 'puzzle' ? `${x.theme || 'any theme'} · ${TIER_NAMES[x.tier] || x.tier || 'any level'}${x.size ? ` · ${x.size}` : ''}` : `${x.page} · version ${x.version}`),
        fmt(x.seen), fmt(x.repaired), fmt(x.needs_fix), best ? `${esc(STRATEGY_NAMES[best[0]] || best[0])} (${fmt(best[1].worked)} of ${fmt(best[1].tried)})` : '–',
        esc(Object.entries(x.clue_types).map(([t, n]) => `${t} ${n}`).join(', ') || '–'), check];
    }), 'Nothing learned yet. Patterns appear as reports are checked.');
  if (arg) await etOpen(Number(arg));
};

async function etOpen(id) {
  const r = await api(`error-tracking/${id}`);
  const [cls, words] = REPORT_STATES[r.status] || ['', r.status];
  const storyHtml = (s, label) => (s ? `<h3>${esc(label)}</h3><p><b>${esc(s.title)}</b> <span class="muted">${esc([s.theme, s.topic].filter(Boolean).join(' · '))}</span></p>
    ${s.paragraphs.map((t) => `<p>${esc(t)}</p>`).join('')}<details><summary>Clues (${fmt(s.clues.length)})</summary><ol>${s.clues.map((c) => `<li>${esc(c)}</li>`).join('')}</ol></details>` : '');
  const panel = $('#et-detail');
  panel.innerHTML = `<div class="head"><h2 id="et-detail-h" tabindex="-1">${esc(r.tracking)} · ${esc(CATEGORY_NAMES[r.category])}</h2><button class="btn small" type="button" data-et-close>Close</button></div>
    <p><span class="badge ${cls}">${esc(words)}</span> Reported ${when(r.createdAt)} on <b>${esc(r.page || '–')}</b> · ${esc(r.platform)} ${esc(r.version)}${r.screen ? ` · window ${esc(r.screen)}` : ''}${r.engine ? ` · checked with engine ${esc(r.engine)}` : ''}</p>
    <h3>The error (the player's words)</h3><p class="fb-text">${esc(r.text)}</p>
    <h3>Reason for failure</h3>${r.findings.length ? `<ul>${r.findings.map((f) => `<li><b>${esc(FAULT_NAMES[f.code] || f.code)}:</b> ${esc(f.text)}</li>`).join('')}</ul>` : `<p class="muted">${r.category === 'puzzle' && r.hasPuzzle ? (r.status === 'new' || r.status === 'checking' ? 'Not checked yet.' : 'Nothing wrong was found in the puzzle.') : 'Not checked automatically: read the player\'s words.'}</p>`}
    ${['needs_fix', 'no_fault', 'manual', 'page'].includes(r.status) ? '<p class="muted">The puzzle doctor\'s daily code-fix task looks at reports waiting here. When its fix merges, this report is marked done with a plain note and the version, and the player who asked is emailed. Mark done by hand only if you fixed it yourself.</p>' : ''}
    <h3>Correction made</h3><p>${esc(r.note || '–')}${r.strategy ? ` <span class="muted">(${esc(STRATEGY_NAMES[r.strategy] || r.strategy)})</span>` : ''}${r.status === 'repaired' ? ` ${r.openedAt ? 'The player opened the repaired puzzle.' : 'The player has not opened the repaired puzzle yet.'}` : ''}</p>
    ${r.related.length ? `<h3>Related reports in the other category</h3><p>${r.related.map((t) => `<code>${esc(t)}</code>`).join(' ')} <span class="muted">(same screen and app version)</span></p>` : ''}
    <h3>Screenshot, pictures and files from the player</h3>${r.attachments.length ? `<ul class="et-files">${r.attachments.map((f) => `<li>${f.image ? `<img class="et-attach" data-et-img="${Number(f.id)}" alt="Picture the player attached: ${esc(f.name)}">` : ''}
      <span><b>${esc(f.name)}</b> <span class="muted">${esc(kb(f.size))}</span></span> <button class="btn small" type="button" data-et-file="${Number(f.id)}" data-et-report="${Number(r.id)}" data-name="${esc(f.name)}">Download</button></li>`).join('')}</ul>`
      : `<p class="muted">${r.files ? 'The attached files were removed (they are kept for 90 days).' : 'None attached.'}</p>`}
    <h3>Doctor's log</h3>${r.log.length ? `<ol class="et-log">${r.log.map((l) => `<li><span class="muted">${when(l.createdAt)}</span> ${logBadge(l.event)} ${esc(l.detail)}</li>`).join('')}</ol>` : '<p class="muted">No steps logged (reported before the errors database began).</p>'}
    ${r.hasImage ? `<h3>Puzzle scene</h3><p class="muted">The picture at the top of the puzzle. The screenshot of the player's screen, when there is one, is under Screenshot, pictures and files from the player.</p><img class="et-picture" src="${svgUrl(r.image)}" alt="The puzzle's scene picture">` : ''}
    ${storyHtml(r.story, 'Storyline as reported')}${storyHtml(r.repairedStory, 'Storyline as repaired')}
    <div class="row">${r.hasPuzzle ? `<button class="btn small" type="button" data-report-file="${Number(r.id)}" data-tracking="${esc(r.tracking)}">Download the reported puzzle</button>` : ''}
      ${['needs_fix', 'no_fault'].includes(r.status) && r.hasPuzzle && can('admin') ? `<button class="btn small" type="button" data-report-retry="${Number(r.id)}">Check again</button>` : ''}
      ${['needs_fix', 'no_fault', 'manual'].includes(r.status) && r.category === 'puzzle' && r.hasPuzzle ? `<button class="btn small" type="button" data-et-fixed="${Number(r.id)}">Send a fixed copy</button>` : ''}
      ${['needs_fix', 'no_fault', 'manual', 'page'].includes(r.status) ? `<button class="btn small primary" type="button" data-et-done="${Number(r.id)}">Mark done with a note</button>` : ''}</div>`;
  panel.hidden = false;
  panel.scrollIntoView({ block: 'start' });
  $('#et-detail-h').focus();
  for (const u of etUrls) URL.revokeObjectURL(u);
  etUrls = [];
  for (const img of panel.querySelectorAll('[data-et-img]')) {
    etFile(r.id, img.dataset.etImg).then((b) => { const u = URL.createObjectURL(b); etUrls.push(u); img.src = u; }).catch(() => { img.replaceWith(Object.assign(document.createElement('span'), { className: 'muted', textContent: 'The picture could not be loaded.' })); });
  }
}

$('#et-filter').onsubmit = (e) => { e.preventDefault(); show('errortracking', { keepFocus: true }); };
$('#et-category').onchange = () => show('errortracking', { keepFocus: true });
$('#et-status').onchange = () => show('errortracking', { keepFocus: true });
$('#et-game').onchange = () => show('errortracking', { keepFocus: true });
document.addEventListener('click', async (e) => {
  const o = e.target.closest('[data-et-open]');
  if (o) { await act(o, () => etOpen(Number(o.dataset.etOpen))); return; }
  if (e.target.closest('[data-et-close]')) { $('#et-detail').hidden = true; return; }
  const file = e.target.closest('[data-et-file]');
  if (file) { await act(file, async () => saveFile(await etFile(file.dataset.etReport, file.dataset.etFile), file.dataset.name), 'File saved.'); return; }
  if (e.target.closest('#et-log-more')) {
    const d = await api(`error-log?before=${Number(etLogMore)}`);
    $('#et-log-rows').insertAdjacentHTML('beforeend', d.events.map(etLogRow).join(''));
    etLogMore = d.more;
    if (!etLogMore) $('#et-log-more').remove();
    return;
  }
  if (e.target.closest('#et-more')) {
    const qs = new URLSearchParams({ before: etMore });
    if ($('#et-category').value) qs.set('category', $('#et-category').value);
    if ($('#et-status').value) qs.set('status', $('#et-status').value);
    if ($('#et-game').value) qs.set('game', $('#et-game').value);
    const d = await api(`error-tracking?${qs}`);
    $('#et-rows').insertAdjacentHTML('beforeend', d.reports.map(etRowHtml).join(''));
    etMore = d.more;
    if (!etMore) $('#et-more').remove();
    return;
  }
  // A hand repair: the player asked for a change the doctor cannot make (a
  // level, headers, a story line, the right faces). Download the puzzle, change
  // it in the game and save it to a file, then send that file here: the player
  // gets the fixed copy by email, like an automatic repair.
  const fixed = e.target.closest('[data-et-fixed]');
  if (fixed) {
    const pick = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    pick.onchange = async () => {
      const file = pick.files && pick.files[0];
      if (!file) return;
      let puzzle;
      try { const data = JSON.parse(await file.text()); puzzle = (data && data.save && data.save.puzzle) || (data && data.puzzle) || data; } catch { puzzle = null; }
      if (!puzzle || !Array.isArray(puzzle.categories)) { toast('That file is not a puzzle file saved from the game.'); return; }
      const v = await ask({ title: 'Send a fixed copy', text: `Fixed puzzle: ${esc(String(puzzle.title || file.name))}. The player who asked is emailed a link that adds it to their Saved puzzles. Use plain, everyday words: the player reads both.`, ok: 'Send',
        fields: [{ name: 'found', label: 'What the player asked for', type: 'textarea' }, { name: 'note', label: 'What we changed', type: 'textarea' }],
        check: (x) => (x.note.trim() ? plainWords(x.note) : 'Write what was changed.') });
      if (!v) return;
      if (await act(fixed, () => api(`puzzle-reports/${Number(fixed.dataset.etFixed)}/hand-repair`, { method: 'POST', body: { puzzle, found: v.found.trim(), note: v.note.trim() } }), 'Fixed copy saved and sent.')) show('errortracking', { keepFocus: true });
    };
    pick.click();
    return;
  }
  const done = e.target.closest('[data-et-done]');
  if (done) {
    const v = await ask({ title: 'Mark done', text: 'Say what was done in plain, everyday words. A player who asked to hear back gets this note by email.', ok: 'Mark done',
      fields: [{ name: 'note', label: 'What was done', type: 'textarea' }], check: (x) => (x.note.trim() ? plainWords(x.note) : 'Write a short note.') });
    if (!v) return;
    if (await act(done, () => api(`error-tracking/${Number(done.dataset.etDone)}/done`, { method: 'POST', body: { note: v.note.trim() } }), 'Marked done.')) show('errortracking', { keepFocus: true });
  }
});

// A storyline (story idea): Approve or Disapprove, nothing to type. The player
// gets one email only if they ticked "Email me an update": approved, a
// congratulations with the first puzzle built from their storyline (a PDF with
// its answer key; the puzzle also goes into their Saved puzzles); disapproved,
// a thank-you for their input. The puzzle is built from the lists in the
// storyline (storyline-parse.js), shown here before approving.
// After Approve, Disapprove, Mark addressed or Mark done, the item stays
// where it is so the result is plain to see: its message folds away, a line
// says what was done and what happens next, and every button except Delete is
// greyed out. It leaves the list at the next refresh.
function settleItem(el, { badge, ok = true, text }) {
  const li = el.closest('li');
  if (!li) return;
  li.classList.add('settled');
  li.querySelector('.settled-note')?.remove();
  const note = document.createElement('p');
  note.className = 'fb-note settled-note';
  note.setAttribute('role', 'status');
  note.innerHTML = `<span class="badge${ok ? ' ok' : ''}">${esc(badge)}</span> ${esc(text)}`;
  const head = li.querySelector('.fb-text');
  if (head) head.before(note); else li.prepend(note);
  li.querySelectorAll('button').forEach((x) => { if (x.dataset.status !== 'delete') x.disabled = true; });
}

function storyApproveHtml(i) {
  const id = Number(i.id);
  const read = readStoryline(i.text, i.meta.themeName || '');
  const built = read.def
    ? `<b>Puzzle:</b> built from ${esc(read.summary)}.`
    : `<span class="badge warn">No puzzle</span> ${esc(read.reason)} Approving still sends the congratulations, without a puzzle.`;
  const mail = i.meta.storyEmail
    ? '<b>Approve:</b> they get a congratulations email with the puzzle (PDF and answer key), and it goes into their Saved puzzles. <b>Disapprove:</b> they get a thank-you for their input.'
    : 'This player did not ask for an email, so nothing is sent either way.';
  return `<p class="muted fb-story-info">${mail}${i.meta.storyEmail ? ` ${built}` : ''}</p>
    <p class="error" role="alert" hidden data-story-error="${id}"></p>`;
}
const storyButtons = (id) => `<button class="btn primary small" type="button" data-story-act="approve" data-story="${Number(id)}">Approve</button>
  <button class="btn small" type="button" data-story-act="decline" data-story="${Number(id)}">Disapprove</button>`;
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-story-act]');
  if (!btn) return;
  const id = Number(btn.dataset.story);
  const approve = btn.dataset.storyAct === 'approve';
  const err = $(`[data-story-error="${id}"]`);
  err.hidden = true;
  const buttons = [...document.querySelectorAll(`[data-story-act][data-story="${id}"]`)];
  buttons.forEach((b) => { b.disabled = true; });
  try {
    const r = await api(`feedback/${id}/${approve ? 'approve' : 'decline'}`, { method: 'POST', body: {} });
    const words = approve
      ? `Storyline approved.${r.emailed ? ' Within 15 minutes the player gets the congratulations email with their puzzle, and the puzzle goes into their Saved puzzles.' : ' No email: the player did not ask for one.'}`
      : `Storyline disapproved.${r.emailed ? ' The player gets a thank-you for their input within 15 minutes.' : ' No email: the player did not ask for one.'}`;
    settleItem(btn, { badge: approve ? 'Approved' : 'Disapproved', ok: approve, text: words.replace(/^Storyline (approved|disapproved)\. ?/, '') || 'Done.' });
    announce(words);
  } catch (ex) {
    err.textContent = ex.message;
    err.hidden = false;
    buttons.forEach((b) => { b.disabled = false; });
  }
});

function itemHtml(i) {
  const type = `<span class="badge${i.type === 'error' ? ' bad' : i.type === 'problem' ? ' warn' : ''}">${TYPE_NAMES[i.type]}</span>`;
  const state = i.type === 'message'
    ? (i.status === 'done' ? '<span class="badge ok">Done</span>' : i.meta.unread ? '<span class="badge warn">Unread</span>' : '<span class="badge">Open</span>')
    : i.type === 'error' || i.type === 'email' ? '' : FB_BADGES[i.status] || FB_BADGES.new;
  if (i.type === 'message') {
    const m = i.meta;
    return `<li>${type} ${state} <b>${esc(i.title)}</b>
      <p class="muted">${esc(m.name || 'A signed-in player')} · ${esc(MSG_TOPICS[m.topic] || m.topic)} · ${plural(m.count, 'message', 'messages')} · last from ${m.lastFrom === 'team' ? 'the team' : 'the player'} ${when(i.at)}</p>
      <p class="fb-text">${esc(i.text)}</p>
      <div class="row"><button class="btn primary small" type="button" data-open="${i.id}">Open and reply</button></div></li>`;
  }
  if (i.type === 'idea' || i.type === 'problem') {
    const m = i.meta;
    // A new storyline is decided with Approve or Disapprove (storyApproveHtml) instead of Mark addressed / Mark done.
    const storyline = i.type === 'idea' && m.topic === 'story' && i.status === 'new' && can('moderator');
    return `<li>${type} ${state} <b>${esc(FB_TOPICS[m.topic] || m.topic)}</b>${m.game && m.game !== 'logic-grid' ? ` <span class="badge">${esc(m.gameName || m.game)}</span>` : ''}${m.themeName ? ` <span class="badge">Theme: ${esc(m.themeName)}</span>` : ''}
      <span class="muted">${when(i.at)} · ${esc(m.platform)} ${esc(m.version)}${m.conversationId ? ' · the player asked for a reply' : ''}</span>
      <p class="fb-text">${esc(i.text)}</p>
      ${i.status === 'addressed' && m.note ? `<p class="fb-note"><b>What we did:</b> ${esc(m.note)} <span class="muted">${when(m.doneAt)}</span></p>` : ''}
      ${i.status === 'approved' ? `<p class="fb-note"><span class="badge ok">Approved</span> Waiting for the weekly fix run${m.approvedBy ? ` · approved by ${esc(m.approvedBy)}` : ''} ${when(m.approvedAt)}. Mark it fixed once the change is live.</p>` : ''}
      ${i.status === 'done' && m.declined ? '<p class="fb-note"><span class="badge">Disapproved</span> Closed with no change.</p>' : ''}
      ${storyline ? storyApproveHtml(i) : ''}<div class="row">${m.conversationId ? `<button class="btn small" type="button" data-open="${m.conversationId}">Reply</button>` : ''}
      ${storyline ? storyButtons(i.id)
    : i.status === 'new' ? `<button class="btn primary small" type="button" data-fb="${i.id}" data-status="approved">Approve</button>
        <button class="btn small" type="button" data-fb="${i.id}" data-status="declined">Disapprove</button>
        <button class="btn small" type="button" data-fb="${i.id}" data-status="addressed">Mark addressed</button>`
    : i.status === 'approved' ? `<button class="btn primary small" type="button" data-fb="${i.id}" data-status="addressed">Mark fixed</button>
        <button class="btn small" type="button" data-fb="${i.id}" data-status="declined">Disapprove</button>
        <button class="btn small" type="button" data-fb="${i.id}" data-status="new">Mark new</button>`
    : `<button class="btn small" type="button" data-fb="${i.id}" data-status="new">Mark new</button>`}
      <button class="btn small" type="button" data-fb="${i.id}" data-status="delete">Delete</button></div>
      ${i.report ? reportHtml(i.report) : ''}</li>`;
  }
  if (i.type === 'error') {
    const m = i.meta;
    return `<li>${type} <b>${esc(i.text)}</b> <span class="badge">${esc(i.title)}</span>
      <p class="muted">Seen ${plural(m.count, 'time', 'times')} · <code>${esc(m.place || '–')}</code> · ${esc(m.platform)} ${esc(m.version)} · ${esc(m.first)}${m.last !== m.first ? ` to ${esc(m.last)}` : ''}</p>${errFix(i)}</li>`;
  }
  return `<li>${type} <b>${esc(i.title)}</b> <span class="badge${i.meta.state === 'sent' ? ' ok' : i.meta.state === 'failed' ? ' bad' : ''}">${esc(i.text)}</span>
    <span class="muted">${when(i.at)}${i.meta.sentAt ? ` · sent ${when(i.meta.sentAt)}` : ''}</span></li>`;
}

views.communication = async () => {
  const tab = commTab();
  $('#comm-inbox').hidden = tab !== 'inbox';
  $('#comm-send').hidden = tab !== 'send';
  if (tab === 'send') { await sendView(); return; }
  const q = $('#comm-q').value.trim();
  const d = await api(`inbox?type=${$('#comm-type').value}&status=${$('#comm-status').value}&game=${$('#comm-game').value}&q=${encodeURIComponent(q)}`);
  for (const o of $('#comm-type').options) o.hidden = o.value !== 'all' && !d.types.includes(o.value);
  $('#comm-summary').textContent = `${commCounts(d.counts)} Showing ${plural(d.items.length, 'item', 'items')}${q ? ` with "${q}"` : ''}.`;
  const r = d.replies;
  $('#fb-replies').textContent = !r ? '' : r.enabled
    ? `Emails to players (thank-you notes, and notices of a team message for players who turned them on): ${fmt(r.sentToday)} sent in the last 24 hours, ${fmt(r.waiting)} waiting${r.failedToday ? `, ${fmt(r.failedToday)} could not be sent` : ''}. Limit ${fmt(r.cap)} a day. They go out every 15 minutes from support@thelogicgrid.com (or the game's Gmail as a backup); addresses are removed once sent.`
    : 'Emails to players are switched off (Settings and switches > Ideas and problems).';
  errItems = d.items;
  $('#comm-list').innerHTML = d.items.length ? d.items.map(itemHtml).join('') : '<li class="muted">Nothing here.</li>';
  if (openThread) await showThread(openThread, { keepFocus: true }).catch(() => closeThread());
};

async function showThread(id, { keepFocus = false } = {}) {
  const c = await api(`conversations/${id}`);
  openThread = id;
  const who = c.name ? esc(c.name) : 'The player';
  const panel = $('#comm-thread');
  panel.innerHTML = `<div class="head"><h2 id="thread-h" tabindex="-1">${esc(c.subject)}</h2><button class="btn small" type="button" data-thread="close">Back to the inbox</button></div>
    <p class="muted">${who}${c.name ? '' : ` (player id <code>${esc(c.uid)}</code>)`} · ${esc(MSG_TOPICS[c.topic] || c.topic)}${c.feedback ? ` from their ${c.feedback.kind === 'idea' ? 'idea' : 'problem report'}` : ''} · started ${when(c.createdAt)} ·
      ${c.status === 'done' ? '<span class="badge ok">Done</span>' : '<span class="badge">Open</span>'}${c.playerUnread ? ' · the player has not read the latest reply yet' : ''}</p>
    <ol class="messages">${c.messages.map((m) => `<li class="msg ${m.sender === 'team' ? 'team' : 'player'}">
      <p><b>${m.sender === 'team' ? `The team <span class="muted">(${esc(m.author || 'admin')})</span>` : who}</b> <span class="muted">${when(m.at)}</span></p>
      <p class="fb-text">${esc(m.text)}</p></li>`).join('')}</ol>
    ${c.puzzles && c.puzzles.length ? `<h3>Puzzles stored for this player</h3><ul class="plain">${c.puzzles.map((p) => `<li><b>${esc(p.title)}</b> <span class="muted">${esc(TIER_NAMES[p.tier] || p.tier)} · sent ${when(p.at)} · deleted ${when(p.expiresAt)} · ${p.openedAt ? 'opened' : 'not opened yet'}</span>
      <button class="btn small danger" type="button" data-thread="unpuzzle" data-pid="${Number(p.id)}">Remove</button></li>`).join('')}</ul>` : ''}
    <form id="reply-form" class="stack" novalidate>
      <div class="field"><label for="reply-text">Your reply (up to 2,000 characters). The player sees it signed "The team".</label><textarea id="reply-text" rows="4" maxlength="2000"></textarea></div>
      <div class="field"><label for="reply-puzzle">Attach a puzzle (optional)</label><input type="file" id="reply-puzzle" accept=".json,application/json">
        <p class="muted">A puzzle file saved from the game (Saved puzzles &gt; Save to a file), such as one made from this player's suggestion. They can play or download it from Messages &gt; Puzzles for you for 30 days, then it is deleted.</p></div>
      ${c.emailOn ? '<label class="check"><input type="checkbox" id="reply-email" checked> Also email them a notice (at most one a day; it never includes the message)</label>' : '<p class="muted">This player has not turned on email notices, so they will see the reply the next time they open Messages.</p>'}
      <label class="check"><input type="checkbox" id="reply-done"> Mark the conversation done after sending</label>
      <p class="error" id="reply-error" role="alert" hidden></p>
      <div class="row"><button class="btn primary" type="submit">Send reply</button>
        ${c.status === 'done' ? '<button class="btn" type="button" data-thread="open">Reopen</button>' : '<button class="btn" type="button" data-thread="done">Mark done</button>'}
        ${can('admin') ? '<button class="btn danger" type="button" data-thread="delete">Delete conversation</button>' : ''}</div>
    </form>`;
  panel.hidden = false;
  if (!keepFocus) { panel.scrollIntoView({ block: 'start' }); $('#thread-h').focus(); }
}
function closeThread() {
  openThread = null;
  $('#comm-thread').hidden = true;
  $('#comm-thread').innerHTML = '';
}

async function sendView() {
  const [n, a] = await Promise.all([api('news'), api('announcements')]);
  $('#news-list').innerHTML = n.news.length ? n.news.map((x) => `<li>
      ${x.live ? '<span class="badge ok">Showing now</span>' : '<span class="badge">Ended</span>'} <b>${esc(x.title)}</b>
      <p class="fb-text">${esc(x.text)}</p>
      <p class="muted">Since ${when(x.createdAt)} ${x.endsAt ? `until ${when(x.endsAt)}` : 'until ended'} · by ${esc(x.createdBy)}</p>
      ${can('admin') ? `<div class="row">${x.live ? `<button class="btn small" type="button" data-news="end" data-id="${x.id}">End now</button>` : ''}<button class="btn small danger" type="button" data-news="delete" data-id="${x.id}">Delete</button></div>` : ''}
    </li>`).join('') : '<li class="muted">No news yet.</li>';
  $('#ann-list').innerHTML = a.announcements.length ? a.announcements.map((x) => `<li>
      ${x.live ? '<span class="badge ok">Showing now</span>' : x.startsAt > Date.now() ? '<span class="badge">Scheduled</span>' : '<span class="badge">Ended</span>'}
      ${x.level === 'warning' ? '<span class="badge warn">Warning</span>' : ''}
      <p>${esc(x.text)}</p>
      <p class="muted">From ${when(x.startsAt)} ${x.endsAt ? `to ${when(x.endsAt)}` : 'until ended'} · by ${esc(x.createdBy)}</p>
      ${can('admin') ? `<div class="row">${x.live || x.startsAt > Date.now() ? `<button class="btn small" type="button" data-act="end" data-id="${x.id}">End now</button>` : ''}<button class="btn small danger" type="button" data-act="delete" data-id="${x.id}">Delete</button></div>` : ''}
    </li>`).join('') : '<li class="muted">No announcements yet.</li>';
}

$$('input[name=comm-tab]').forEach((r) => { r.onchange = () => show('communication', { keepFocus: true }); });
$('#comm-filter').onsubmit = (e) => { e.preventDefault(); closeThread(); show('communication', { keepFocus: true }); };
$('#comm-type').onchange = () => { closeThread(); show('communication', { keepFocus: true }); };
$('#comm-status').onchange = () => { closeThread(); show('communication', { keepFocus: true }); };
$('#comm-game').onchange = () => { closeThread(); show('communication', { keepFocus: true }); };
$('#comm-list').onclick = async (e) => {
  const o = e.target.closest('button[data-open]');
  if (o) { await act(o, () => showThread(Number(o.dataset.open))); return; }
  const eb = e.target.closest('button[data-err]');
  const x = eb && errItems[Number(eb.dataset.err)];
  if (x) {
    const m = x.meta;
    const v = await ask({ title: 'Mark this error addressed', text: `Every report of this error from ${esc(m.place ? m.place.split(':')[0] : 'this place')} counts as fixed for versions older than the one below.`, ok: 'Mark addressed',
      fields: [{ name: 'fixedIn', label: 'Fixed in version', value: '', help: 'The game version the fix shipped in, like 1.7.1.' }, { name: 'note', label: 'What was done', type: 'textarea' }],
      check: (y) => (!/^\d+(\.\d+){1,3}$/.test(y.fixedIn.trim()) ? 'Give a version like 1.7.1.' : y.note.trim() ? '' : 'Write a short note.') });
    if (!v) return;
    if (await act(eb, () => api('errors/fix', { method: 'POST', body: { message: x.text, place: m.place, fixedIn: v.fixedIn.trim(), note: v.note } }), 'Marked addressed.')) show('communication', { keepFocus: true });
    return;
  }
  const b = e.target.closest('button[data-fb]');
  if (!b) return;
  if (b.dataset.status === 'delete' && !(await ask({ title: 'Delete this message?', text: 'It cannot be brought back.', ok: 'Delete', danger: true }))) return;
  if (b.dataset.status === 'approved' && !(await ask({ title: 'Approve for processing?', text: 'It joins the queue the weekly improvement run works through: the weekly Claude task reads it privately and makes the fix when it is clear and safe. Nothing is sent to the player yet. Once the change is live, press Mark fixed with a short note, and a player who asked for email gets it.', ok: 'Approve' }))) return;
  if (b.dataset.status === 'declined' && !(await ask({ title: 'Disapprove?', text: 'It is closed with no change. A player who asked for email gets the plain thank-you. You can mark it new again later.', ok: 'Disapprove' }))) return;
  const words = { approved: 'Approved. It is queued for the weekly fix run.', declined: 'Disapproved and closed.', addressed: 'Marked addressed.', done: 'Marked done.', new: 'Marked new.', delete: 'Deleted.' };
  const body = { status: b.dataset.status };
  if (body.status === 'addressed') {
    const v = await ask({ title: 'Mark addressed', text: 'Say what was done in plain, everyday words a player would understand, like "Fixed: the grid no longer scrolls twice on tablets." If the player ticked "Email me an update", they get this note by email, with what they wrote.', ok: 'Mark addressed',
      fields: [{ name: 'note', label: 'What was done (plain words for the player)', type: 'textarea' }], check: (x) => (x.note.trim() ? plainWords(x.note) : 'Write a short note.') });
    if (!v) return;
    body.note = v.note;
  }
  let emailed = 0;
  if (await act(b, async () => { emailed = (await api(`feedback/${b.dataset.fb}`, { method: 'POST', body }))?.emailed || 0; }, '')) {
    const done = words[b.dataset.status] + (emailed ? ' The player gets an email update with your note.' : '');
    announce(done);
    const badges = { approved: 'Approved', declined: 'Disapproved', addressed: 'Addressed', done: 'Done' };
    const next = { approved: 'Queued for the weekly fix run. Press Mark fixed (under Approved) once the change is live.', declined: 'Closed with no change.', addressed: 'Closed with your note.', done: 'Closed.' };
    if (badges[b.dataset.status]) settleItem(b, { badge: badges[b.dataset.status], ok: b.dataset.status !== 'declined', text: `${next[b.dataset.status]}${emailed ? ' The player gets an email update.' : ''}` });
    else { toast(done); show('communication', { keepFocus: true }); }
  }
};
// The "What was done" note can go to the player by email, so it should read
// in everyday words: this catches the usual technical giveaways.
const TECH_WORDS = /\b[\w-]+\.(?:js|mjs|cjs|css|html|py|json|sql|yml)\b|\bPR\s*#?\d+|\b(?:commit|merged?|refactor(?:ed)?|regex|CSS|DOM|API|endpoint|null|undefined|stack trace|exception|D1|Worker|CI|repo|branch|viewport|z-index|async|callback|deploy(?:ed)?)\b/i;
function plainWords(note) {
  const m = note.match(TECH_WORDS);
  return m ? `"${m[0]}" is a technical word. Say what changed for the player in everyday words instead.` : '';
}
$('#comm-thread').onclick = async (e) => {
  const b = e.target.closest('button[data-thread]');
  if (!b) return;
  const kind = b.dataset.thread;
  if (kind === 'close') { closeThread(); $('#comm-list button, #comm-list')?.focus?.(); return; }
  if (kind === 'unpuzzle') {
    if (!(await ask({ title: 'Remove this puzzle?', text: 'The player will no longer see it under Puzzles for you. A copy they already saved stays on their device.', ok: 'Remove', danger: true }))) return;
    if (await act(b, () => api(`conversations/${openThread}/puzzles/${Number(b.dataset.pid)}/delete`, { method: 'POST' }), 'Puzzle removed.')) await showThread(openThread, { keepFocus: true });
    return;
  }
  if (kind === 'delete' && !(await ask({ title: 'Delete this conversation?', text: 'It goes from the player\'s Messages too, and cannot be brought back.', ok: 'Delete', danger: true }))) return;
  const id = openThread;
  const words = { done: 'Marked done.', open: 'Reopened.', delete: 'Deleted.' };
  if (await act(b, () => api(`conversations/${id}/status`, { method: 'POST', body: { status: kind } }), words[kind])) {
    if (kind === 'delete') closeThread();
    show('communication', { keepFocus: true });
  }
};
$('#comm-thread').addEventListener('submit', async (e) => {
  if (e.target.id !== 'reply-form') return;
  e.preventDefault();
  const text = $('#reply-text').value.trim();
  const err = $('#reply-error');
  err.hidden = true;
  if (text.length < 2) { err.textContent = 'Write the reply first.'; err.hidden = false; $('#reply-text').focus(); return; }
  const file = $('#reply-puzzle').files[0];
  let puzzle = null;
  if (file) {
    try {
      if (file.size > 450_000) throw new Error('too big');
      puzzle = JSON.parse(await file.text());
    } catch (ex) { err.textContent = 'That file could not be read as a puzzle file. Use a file saved from the game.'; err.hidden = false; $('#reply-puzzle').focus(); return; }
  }
  const btn = $('button[type=submit]', e.target);
  btn.disabled = true;
  try {
    const r = await api(`conversations/${openThread}/reply`, { method: 'POST', body: { text, email: $('#reply-email') ? $('#reply-email').checked : false, done: $('#reply-done').checked, ...(puzzle ? { puzzle } : {}) } });
    const note = { queued: ' An email notice will go out within 15 minutes.', limit: ' No email notice: they already got one today.', off: ' No email notice: emails to players are switched off.' }[r.email] || '';
    const stored = r.puzzle ? ` "${r.puzzle.title}" is stored for them until ${when(r.puzzle.expiresAt)}.` : '';
    toast(`Reply sent.${stored}${note}`);
    announce(`Reply sent.${stored}${note}`);
    await show('communication', { keepFocus: true });
    $('#thread-h')?.focus();
  } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
});

$('#msg-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = $('#msg-error');
  err.hidden = true;
  const to = $('#msg-to').value.trim();
  const text = $('#msg-text').value.trim();
  if (!to) { err.textContent = 'Write their screen name or player id.'; err.hidden = false; $('#msg-to').focus(); return; }
  if (text.length < 2) { err.textContent = 'Write the message first.'; err.hidden = false; $('#msg-text').focus(); return; }
  try {
    const r = await api('conversations', { method: 'POST', body: { to, subject: $('#msg-subject').value.trim(), text, email: $('#msg-email').checked } });
    $('#msg-form').reset();
    toast('Sent. It shows in their Messages, and in the inbox here.');
    announce('Message sent.');
    openThread = r.id;
    $('input[name=comm-tab][value=inbox]').checked = true;
    $('#comm-status').value = 'all';
    await show('communication', { keepFocus: true });
    $('#thread-h')?.focus();
  } catch (ex) { err.textContent = ex.message; err.hidden = false; }
};
$('#news-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = $('#news-error');
  err.hidden = true;
  const title = $('#news-title').value.trim();
  const text = $('#news-text').value.trim();
  if (title.length < 3) { err.textContent = 'Write a title of at least 3 characters.'; err.hidden = false; $('#news-title').focus(); return; }
  if (text.length < 3) { err.textContent = 'Write the news first.'; err.hidden = false; $('#news-text').focus(); return; }
  const end = $('#news-end').value ? new Date($('#news-end').value).getTime() : undefined;
  try {
    await api('news', { method: 'POST', body: { title, text, endsAt: end } });
    $('#news-form').reset();
    toast('Published. Players see it in Messages within about a minute.');
    show('communication', { keepFocus: true });
  } catch (ex) { err.textContent = ex.message; err.hidden = false; }
};
$('#news-list').onclick = async (e) => {
  const b = e.target.closest('button[data-news]');
  if (!b) return;
  if (b.dataset.news === 'delete' && !(await ask({ title: 'Delete this news?', ok: 'Delete', danger: true }))) return;
  if (await act(b, () => api(`news/${b.dataset.id}/${b.dataset.news}`, { method: 'POST' }), b.dataset.news === 'end' ? 'Ended.' : 'Deleted.')) show('communication', { keepFocus: true });
};
// Write to a player from their page under Players.
function messagePlayer(uid) {
  $('input[name=comm-tab][value=send]').checked = true;
  location.hash = 'communication';
  $('#msg-to').value = uid;
  setTimeout(() => $('#msg-subject').focus(), 50);
}

views.names = async () => {
  const d = await api(`names?status=${$('#names-status').value}`);
  $('#names-rows').innerHTML = d.names.length ? d.names.map((n) => `<tr>
      <td><b>${esc(n.name)}</b> ${n.flagged ? '<span class="badge warn">Check</span>' : ''}</td>
      <td>${day(n.updatedAt)}</td>
      <td>${n.banned ? '<span class="badge bad">Banned</span>' : n.reviewed ? `<span class="badge ok">Checked</span>` : '<span class="badge">To check</span>'}</td>
      <td><div class="actions">
        ${!n.reviewed ? `<button class="btn small primary" data-act="approve" data-uid="${esc(n.uid)}" aria-label="${esc(n.name)} looks fine">Looks fine</button>` : ''}
        <button class="btn small" data-act="rename" data-uid="${esc(n.uid)}" data-name="${esc(n.name)}">Rename</button>
        <button class="btn small" data-act="reset" data-uid="${esc(n.uid)}" data-name="${esc(n.name)}">Reset name</button>
        ${n.banned ? '' : `<button class="btn small danger" data-act="ban" data-uid="${esc(n.uid)}" data-name="${esc(n.name)}">Ban</button>`}
        <button class="btn small" data-act="open" data-uid="${esc(n.uid)}">Player</button>
      </div></td></tr>`).join('') : '<tr><td colspan="4" class="muted">Nothing here.</td></tr>';
};
$('#names-status').onchange = () => show('names');
$('#names-rows').onclick = async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const { uid, name } = b.dataset;
  if (b.dataset.act === 'open') { location.hash = `players/${encodeURIComponent(uid)}`; return; }
  const done = await playerAction(b.dataset.act, uid, name, b);
  if (done) show('names', { keepFocus: true });
};

// Rename, reset name, ban, unban, reset scores, delete. Returns true when done.
async function playerAction(kind, uid, name, button) {
  if (kind === 'approve') return act(button, () => api(`names/${uid}/approve`, { method: 'POST' }), 'Marked as looked at.');
  if (kind === 'rename') {
    const v = await ask({ title: `Rename ${name}`, fields: [{ name: 'name', label: 'New screen name (3 to 20 characters)', value: name }], ok: 'Rename', check: (x) => (x.name.trim().length < 3 ? 'Use at least 3 characters.' : null) });
    return v && act(button, () => api(`players/${uid}/rename`, { method: 'POST', body: { name: v.name } }), 'Renamed.');
  }
  if (kind === 'reset') {
    const v = await ask({ title: `Reset ${name}?`, text: 'The name becomes "Player" and four random letters. The player can choose a new name later.', ok: 'Reset name' });
    return v && act(button, () => api(`players/${uid}/rename`, { method: 'POST', body: { reset: true } }), 'Name reset.');
  }
  if (kind === 'ban') {
    const v = await ask({
      title: `Ban ${name || uid}?`, text: 'A banned player keeps their saves and can play alone, but cannot race, post scores or change their name, and is hidden from the scoreboard.',
      fields: [{ name: 'days', label: 'How long', type: 'select', value: '7', options: [['1', '1 day'], ['7', '7 days'], ['30', '30 days'], ['365', '1 year'], ['', 'No end']] }, { name: 'reason', label: 'Reason (only admins see it)', type: 'textarea' }],
      ok: 'Ban', danger: true,
    });
    return v && act(button, () => api(`players/${uid}/ban`, { method: 'POST', body: { days: v.days ? Number(v.days) : null, reason: v.reason } }), 'Banned.');
  }
  if (kind === 'unban') return act(button, () => api(`players/${uid}/unban`, { method: 'POST' }), 'Ban lifted.');
  if (kind === 'reset-scores') {
    const v = await ask({ title: `Reset scores for ${name || uid}?`, text: 'This removes their points from the scoreboard. It cannot be undone.', fields: [{ name: 'period', label: 'Which scores', type: 'select', value: 'week', options: [['week', 'This week only'], ['all', 'All time']] }], ok: 'Reset scores', danger: true });
    return v && act(button, () => api(`players/${uid}/reset-scores`, { method: 'POST', body: { period: v.period } }), 'Scores reset.');
  }
  if (kind === 'delete') {
    const v = await ask({
      title: 'Delete this account\'s data?',
      text: `This removes the player's synced saves, settings, screen name, scores and race entries from the game's server. It cannot be undone. Their sign-in stays in Firebase: delete it there too (Firebase console > Authentication > Users, search for the id).<br><br>Type the player id <code>${esc(uid)}</code> to confirm.`,
      fields: [{ name: 'confirm', label: 'Player id' }], ok: 'Delete', danger: true, check: (x) => (x.confirm.trim() !== uid ? 'The id does not match.' : null),
    });
    return v && act(button, () => api(`players/${uid}/delete`, { method: 'POST', body: { confirm: uid } }), 'Account data deleted.');
  }
  return false;
}

const SECTION_BADGES = {
  pending: '<span class="badge warn">To check</span>',
  active: '<span class="badge ok">Approved, active</span>',
  inactive: '<span class="badge">Approved, inactive</span>',
  blocked: '<span class="badge bad">Blocked</span>',
  account: '<span class="badge">No screen name yet</span>',
};
const playerList = { section: 'all', page: 1, dir: '' };
views.players = async ({ arg } = {}) => {
  const sort = $('#players-sort').value;
  const qs = new URLSearchParams({ q: $('#players-q').value.trim(), filter: playerList.section, sort, page: playerList.page, per: $('#players-per').value });
  if (playerList.dir) qs.set('dir', playerList.dir);
  const d = await api(`players?${qs}`);
  playerList.page = d.page;
  $$('#players-sections [data-section]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.section === d.filter));
    $('.n', b).textContent = `(${fmt(d.sections[b.dataset.section])})`;
  });
  $$('#players-table th[data-sort]').forEach((th) => (th.dataset.sort === d.sort ? th.setAttribute('aria-sort', d.dir === 'asc' ? 'ascending' : 'descending') : th.removeAttribute('aria-sort')));
  const moderator = can('moderator') && d.ids;
  const nameCell = (p) => {
    const label = p.name ? `${esc(p.name)}${p.autoNamed ? ' <span class="badge">Picked by the game</span>' : ''}` : `<i>No screen name</i>${moderator ? ` <code>${esc(p.uid)}</code>` : ''}`;
    return moderator ? `<a class="rowlink" href="#players/${encodeURIComponent(p.uid)}">${label}</a>` : label;
  };
  const actions = (p) => {
    if (!moderator) return '';
    const n = esc(p.name || '');
    return `<td><div class="actions">
      ${p.section === 'pending' ? `<button class="btn small primary" data-act="approve" data-uid="${esc(p.uid)}" data-name="${n}" aria-label="${n} looks fine">Looks fine</button>` : ''}
      ${p.banned ? `<button class="btn small" data-act="unban" data-uid="${esc(p.uid)}" data-name="${n}" aria-label="Unblock ${n || 'this player'}">Unblock</button>`
        : `<button class="btn small danger" data-act="ban" data-uid="${esc(p.uid)}" data-name="${n}" aria-label="Block ${n || 'this player'}">Block</button>`}
    </div></td>`;
  };
  const cols = moderator ? 8 : 7;
  $('#players-rows').innerHTML = d.players.length ? d.players.map((p) => `<tr>
      <td>${nameCell(p)}</td><td>${day(p.joined)}</td><td>${day(p.seen)}</td>
      <td class="num">${fmt(p.solves)}</td><td class="num">${fmt(p.races)}</td><td class="num">${fmt(p.points)}</td>
      <td>${SECTION_BADGES[p.section] || ''}</td>${actions(p)}</tr>`).join('')
    : `<tr><td colspan="${cols}" class="muted">No players here.</td></tr>`;
  const from = d.total ? (d.page - 1) * d.per + 1 : 0;
  const to = Math.min(d.total, d.page * d.per);
  $('#players-count').textContent = d.total ? `Showing ${fmt(from)} to ${fmt(to)} of ${fmt(d.total)} players.` : 'No players here.';
  $('#players-page').textContent = `Page ${fmt(d.page)} of ${fmt(d.pages)}`;
  $('#players-prev').disabled = d.page <= 1;
  $('#players-next').disabled = d.page >= d.pages;
  $('#players-name-all').hidden = !moderator || !d.sections.account;
  if (arg && moderator) openPlayer(arg);
  else if (!arg) $('#player-detail').innerHTML = '';
};
// Inactive account cleanup (server/src/inactive-accounts.js): who is next,
// loaded when the panel is opened.
const CLEANUP_STAGES = {
  delete: '<span class="badge bad">Deleted tonight</span>',
  waiting: '<span class="badge warn">Warned, waiting</span>',
  warn: '<span class="badge warn">Warning email next</span>',
  notice: '<span class="badge warn">No email: days start tonight</span>',
  kept: '<span class="badge ok">Never deleted</span>',
};
const KEEP_REASONS = { 'kept name': 'protected name', admin: 'admin account', blocked: 'blocked player' };
async function loadCleanup() {
  const d = await api('inactive-accounts');
  const state = !d.firebase ? 'Off: the FIREBASE_SERVICE_ACCOUNT Worker secret is not set, so nothing is deleted.'
    : d.enabled ? 'On.' : 'Off: nothing is deleted or emailed. This is what would happen once it is switched on.';
  $('#cleanup-status').textContent = `${state} After ${fmt(d.days)} days with no activity (warning ${fmt(d.warnDays)} days before); `
    + (d.nameDays ? `no screen name: ${fmt(d.nameDays)} days after the email. ` : 'no screen name: inactivity rule only. ')
    + `Tonight: ${fmt(d.counts.delete)} to delete, ${fmt(d.counts.warn + d.counts.notice)} to warn, ${fmt(d.counts.waiting)} warned and waiting.`
    + (d.lastDeletedAt ? ` Last deletion: ${day(d.lastDeletedAt)}.` : '');
  $('#cleanup-rows').innerHTML = d.accounts.length ? d.accounts.map((a) => `<tr>
      <td>${a.name ? esc(a.name) : `<i>No screen name</i> <code>${esc(a.uid)}</code>`}</td>
      <td>${a.rule === 'name' ? 'No screen name' : a.rule ? 'Inactive' : '–'}</td><td>${day(a.lastActive)}</td>
      <td>${CLEANUP_STAGES[a.stage] || ''}${a.keep ? ` <span class="muted">${esc(KEEP_REASONS[a.keep] || a.keep)}</span>` : ''}${a.stage === 'warn' || a.stage === 'waiting' ? (a.hasEmail ? '' : ' <span class="muted">no email</span>') : ''}</td>
      <td>${a.deleteOn ? day(a.deleteOn) : '–'}</td></tr>`).join('')
    : '<tr><td colspan="5" class="muted">No accounts are close to deletion.</td></tr>';
}
$('#cleanup').addEventListener('toggle', (e) => { if (e.target.open) loadCleanup().catch((err) => { $('#cleanup-status').textContent = err.message || 'Could not load.'; }); });
// Changing the list closes any open player page, so the address goes back to #players.
const reloadPlayers = () => {
  if (location.hash !== '#players') history.replaceState(null, '', '#players');
  return show('players', { keepFocus: true });
};
$('#players-form').onsubmit = (e) => { e.preventDefault(); playerList.page = 1; if (location.hash !== '#players') location.hash = 'players'; else reloadPlayers(); };
$('#players-sort').onchange = () => { playerList.page = 1; playerList.dir = ''; reloadPlayers(); };
$('#players-per').onchange = () => { playerList.page = 1; reloadPlayers(); };
$('#players-name-all').onclick = async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  try {
    const r = await api('players/name-all', { method: 'POST' });
    toast(r.named ? `Gave ${fmt(r.named)} ${r.named === 1 ? 'account a screen name' : 'accounts screen names'}. They are asked to keep or change it when they next sign in.` : 'No accounts needed a name. Accounts made in the last 15 minutes still have time to choose their own.');
    reloadPlayers();
  } catch (err) { toast(err.message); } finally { btn.disabled = false; }
};
$('#players-prev').onclick = () => { playerList.page -= 1; reloadPlayers(); };
$('#players-next').onclick = () => { playerList.page += 1; reloadPlayers(); };
$('#players-sections').onclick = (e) => {
  const b = e.target.closest('[data-section]');
  if (!b) return;
  playerList.section = b.dataset.section;
  playerList.page = 1;
  reloadPlayers();
};
// A column heading sorts by that column; a second press turns the order round.
$('#players-table thead').onclick = (e) => {
  const th = e.target.closest('th[data-sort]');
  if (!th || !e.target.closest('button')) return;
  const cur = th.getAttribute('aria-sort');
  playerList.dir = cur === 'descending' ? 'asc' : cur === 'ascending' ? 'desc' : (th.dataset.sort === 'name' ? 'asc' : 'desc');
  $('#players-sort').value = th.dataset.sort;
  playerList.page = 1;
  reloadPlayers();
};
$('#players-rows').onclick = async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const { uid, name } = b.dataset;
  const done = b.dataset.act === 'approve'
    ? await act(b, () => api(`names/${uid}/approve`, { method: 'POST' }), `${name} approved.`)
    : await playerAction(b.dataset.act, uid, name, b);
  if (done) reloadPlayers();
};

async function openPlayer(uid) {
  const box = $('#player-detail');
  box.innerHTML = '<p class="muted">Loading…</p>';
  let p;
  try { p = await api(`players/${encodeURIComponent(uid)}`); } catch (e) { box.innerHTML = `<p class="error">${esc(e.message)}</p>`; return; }
  const sc = p.scores;
  const name = p.screenName || 'this player';
  box.innerHTML = `<div class="card" tabindex="-1" id="player-card">
    <h2>${p.screenName ? esc(p.screenName) : 'No screen name'} ${p.ban ? '<span class="badge bad">Banned</span>' : ''}</h2>
    <p class="muted">Player id <code>${esc(p.uid)}</code></p>
    ${p.deletedAt ? `<p class="note">This account's data was deleted on ${when(p.deletedAt)}.</p>` : ''}
    ${p.ban ? `<p class="note">Banned by ${esc(p.ban.banned_by)} on ${when(p.ban.banned_at)}, ${p.ban.until ? `until ${when(p.ban.until)}` : 'with no end'}.${p.ban.reason ? ` Reason: ${esc(p.ban.reason)}` : ''}</p>` : ''}
    <div class="tiles">
      ${tile('Points', fmt((sc.solo?.points || 0) + (sc.race?.points || 0)), `solo ${fmt(sc.solo?.points || 0)} · races ${fmt(sc.race?.points || 0)}`)}
      ${tile('Scored solves', fmt((sc.solo?.solves || 0) + (sc.race?.solves || 0)))}
      ${tile('Races', fmt(p.races.entered), `${fmt(p.races.solved)} solved · ${fmt(p.races.hosted)} hosted`)}
      ${p.account ? tile('Synced account', `${fmt(p.account.saves)} saves`, `${bytes(p.account.bytes)} · since ${day(p.account.createdAt)} · last sync ${day(p.account.lastSync)}`) : tile('Synced account', 'None')}
      ${tile('Screen name', p.screenName ? (p.nameReviewed ? 'Checked' : 'To check') : '–', [p.autoNamed ? 'picked by the game; the player is asked to keep or change it' : '', p.nameSince ? `since ${day(p.nameSince)}` : ''].filter(Boolean).join(' · '))}
      ${p.signIn ? tile('Signed in', day(p.signIn.last), `first ${day(p.signIn.first)}`) : ''}
    </div>
    <div class="row">
      ${can('admin') && !p.deletedAt ? '<button class="btn primary" type="button" data-act="message">Send a message</button>' : ''}
      ${p.screenName ? `<button class="btn" data-act="rename">Rename</button><button class="btn" data-act="reset">Reset name</button>` : ''}
      ${p.ban ? '<button class="btn" data-act="unban">Lift ban</button>' : '<button class="btn danger" data-act="ban">Ban</button>'}
      ${can('admin') ? '<button class="btn danger" data-act="reset-scores">Reset scores</button><button class="btn danger" data-act="delete">Delete account data</button>' : ''}
    </div>
    ${playerBadgesHtml(badgeHelpers, p)}
    <section class="profile" aria-labelledby="h-profile">
      <div class="row"><h3 id="h-profile">Profile: what they play, when, where and how long</h3>
        <div class="field inline"><label for="pf-days">Period</label><select id="pf-days"><option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option><option value="180">Last 180 days</option></select></div></div>
      <div id="player-profile"><p class="muted">Loading…</p></div>
    </section>
    <h3>Latest scores</h3>
    ${table([{ label: 'When' }, { label: 'Kind' }, { label: 'Difficulty' }, { label: 'Cells', num: 1 }, { label: 'Time', num: 1 }, { label: 'Hints', num: 1 }, { label: 'Points', num: 1 }],
      p.recentScores.map((s) => [when(s.at), s.kind === 'race' ? 'Race' : 'Solo', esc(TIER_NAMES[s.tier] || s.tier), fmt(s.cells), `${Math.round(s.elapsedMs / 60000)} min`, fmt(s.hints), fmt(s.points)]), 'No scores.')}
  </div>`;
  $('#player-card').focus();
  $('#pf-days').onchange = () => loadProfile(uid, $('#pf-days').value);
  loadProfile(uid, $('#pf-days').value);
  $('#player-card').onclick = async (e) => {
    if (await playerBadgeClick(badgeHelpers, e, p, () => openPlayer(uid))) return;
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    if (b.dataset.act === 'message') { messagePlayer(uid); return; }
    if (await playerAction(b.dataset.act, uid, name, b)) { if (b.dataset.act === 'delete') show('players'); openPlayer(uid); }
  };
}

// ------------------------------------------------------------- player profile
// From the player's synced solve log and saves, and the rough places and
// times their signed-in game checked in from (server/src/profiles.js).
const dur = (ms) => {
  const m = Math.round((Number(ms) || 0) / 60000);
  if (!ms) return '–';
  if (m < 1) return 'under 1 min';
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
const mins = (m) => (m ? dur(m * 60000) : 'under 5 min');
const themeLabel = (id) => (id ? String(id).replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '–');
const placeLabel = (p) => [p.city, p.region, countryName(p.country)].filter(Boolean).join(', ');
const OS_NAMES = { windows: 'Windows', mac: 'Mac', android: 'Android', ios: 'iPhone or iPad', linux: 'Linux', chromeos: 'Chromebook', other: 'Other' };
const DEVICE_NAMES = { mobile: 'phone', tablet: 'tablet', desktop: 'computer' };
async function loadProfile(uid, days) {
  const box = $('#player-profile');
  if (!box) return;
  box.innerHTML = '<p class="muted">Loading…</p>';
  let d;
  try { d = await api(`players/${encodeURIComponent(uid)}/profile?days=${encodeURIComponent(days)}`); } catch (e) { box.innerHTML = `<p class="error">${esc(e.message)}</p>`; return; }
  if (!$('#player-profile') || $('#pf-days').value !== String(days)) return; // another player or period was opened meanwhile
  const st = d.stats, a = d.activity;
  const kind = (x) => [x.daily ? `Daily ${esc(x.daily)}` : '', x.race ? 'Race' : ''].filter(Boolean).join(' · ') || 'Free play';
  box.innerHTML = `
    <h4>Game statistics (all time)</h4>
    <div class="tiles">
      ${tile('Puzzles finished', fmt(st.played), `${fmt(st.recentPlayed)} in the last ${d.days} days${st.last ? ` · last ${day(st.last)}` : ''}`)}
      ${tile('Solved', fmt(st.solved), `${st.solveRate == null ? '–' : `${st.solveRate}%`} solved · ${fmt(st.revealed)} answers shown`)}
      ${tile('Time solving', dur(st.totalMs), `about ${dur(st.avgMs)} a puzzle`)}
      ${tile('Hints', fmt(st.hints), `${st.avgHints == null ? '–' : st.avgHints} a puzzle · ${fmt(st.noHints)} solved with none`)}
      ${tile('Checks and mistakes', `${fmt(st.checks)} · ${fmt(st.mistakes)}`, 'checks · mistakes')}
      ${tile('Daily puzzles', fmt(st.daily), `streak ${fmt(st.streak.current)} · best ${fmt(st.streak.best)}`)}
      ${tile('Races finished', fmt(st.races))}
      ${tile('Playing since', day(st.first))}
    </div>
    <h4>When and how long (last ${d.days} days)</h4>
    <div class="tiles">
      ${tile('Days played', fmt(a.daysActive))}
      ${tile('Time in the game', a.daysActive ? mins(a.minutes) : '–', `${fmt(a.sessions)} visits`)}
      ${tile('Places', fmt(a.places.length), a.places[0] ? `mostly ${esc(placeLabel(a.places[0]))}` : '')}
    </div>
    <p class="muted">Times are rough: the game checks in about every 5 minutes while it is open and signed in. Places are approximate (city, region and country from the connection, never an exact address), and are kept for 180 days.</p>
    ${table([{ label: 'Day' }, { label: 'First seen' }, { label: 'Last seen' }, { label: 'Time in the game', num: 1 }, { label: 'Visits', num: 1 }],
      a.perDay.map((x) => [esc(x.day), new Date(x.first).toLocaleTimeString([], { timeStyle: 'short' }), new Date(x.last).toLocaleTimeString([], { timeStyle: 'short' }), mins(x.minutes), fmt(x.sessions)]),
      'No signed-in play in this period yet.')}
    <h4>From where</h4>
    ${table([{ label: 'Place (approximate)' }, { label: 'Days', num: 1 }, { label: 'Time', num: 1 }, { label: 'Last seen' }],
      a.places.map((x) => [esc(placeLabel(x)), fmt(x.days), mins(x.minutes), when(x.last)]), 'No places in this period yet.')}
    <h4>On what</h4>
    ${table([{ label: 'Device' }, { label: 'Days', num: 1 }, { label: 'Time', num: 1 }],
      a.devices.map((x) => [`${esc(OS_NAMES[x.os] || x.os)} ${esc(DEVICE_NAMES[x.device] || x.device)}`, fmt(x.days), mins(x.minutes)]), 'No devices in this period yet.')}
    <h4>By difficulty</h4>
    ${table([{ label: 'Difficulty' }, { label: 'Finished', num: 1 }, { label: 'Solved', num: 1 }, { label: 'Average time', num: 1 }, { label: 'Best time', num: 1 }, { label: 'Hints a puzzle', num: 1 }],
      d.byTier.map((x) => [esc(TIER_NAMES[x.tier] || x.tier || '–'), fmt(x.played), fmt(x.solved), dur(x.avgMs), dur(x.bestMs), String(x.avgHints)]), 'No finished puzzles yet.')}
    <h4>Favorite themes</h4>
    ${table([{ label: 'Theme' }, { label: 'Finished', num: 1 }], d.byTheme.map((x) => [esc(themeLabel(x.theme)), fmt(x.played)]), 'No themes yet.')}
    <h4>Puzzles in progress</h4>
    ${table([{ label: 'Puzzle' }, { label: 'Difficulty' }, { label: 'Theme' }, { label: 'Done', num: 1 }, { label: 'Time so far', num: 1 }, { label: 'Hints', num: 1 }, { label: 'Started' }, { label: 'Last played' }],
      d.inProgress.map((x) => [esc(x.name || '–'), esc(TIER_NAMES[x.tier] || x.tier || '–'), esc(themeLabel(x.theme)), `${x.percent}%`, dur(x.ms), fmt(x.hints), when(x.started), when(x.lastPlayed)]), 'No puzzles in progress.')}
    <h4>Latest finished puzzles</h4>
    ${table([{ label: 'When' }, { label: 'Kind' }, { label: 'Difficulty' }, { label: 'Theme' }, { label: 'Time', num: 1 }, { label: 'Hints', num: 1 }, { label: 'Checks', num: 1 }, { label: 'Mistakes', num: 1 }, { label: 'Result' }],
      d.recent.map((x) => [when(x.at), kind(x), esc(TIER_NAMES[x.tier] || x.tier || '–'), esc(themeLabel(x.theme)), dur(x.ms), fmt(x.hints), fmt(x.checks), fmt(x.mistakes), x.revealed ? 'Answer shown' : 'Solved']), 'No finished puzzles yet.')}
    <p class="muted">Puzzles and stats come from what the player's game syncs to their account, so a guest or someone who plays signed out is not counted. Star ratings stay anonymous and are never linked to a player.</p>`;
}

const NP_GROUP = 'NINETIMESNINE';
const NP_LEVEL_NAMES = { basic: 'Basic', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', master: 'Master' };
const NP_TECH_NAMES = { nakedSingle: 'Only number left', hiddenSingle: 'Only place left', intersection: 'Line and box overlap', nakedPair: 'Matching pair', hiddenPair: 'Hidden pair', nakedTriple: 'Matching three', hiddenTriple: 'Hidden three', xWing: 'Rectangle', swordfish: 'Three-line pattern', xyWing: 'Bent triple' };
views.numberplace = async () => {
  const [d, st] = await Promise.all([api(`number-place?days=${$('#np-days').value}`), api('settings')]);
  const editable = can('admin');
  const list = st.settings.filter((s) => s.group === NP_GROUP);
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');
  const tuned = (t) => (t == null ? '–' : t > 0.58 ? `${t} (tougher)` : t < 0.42 ? `${t} (gentler)` : `${t} (middle)`);
  const levelRows = d.levels.filter((l) => l.games).map((l) => [
    `<b>${esc(NP_LEVEL_NAMES[l.level])}</b>`, l.games, pct(l.solved, l.games), l.revealed, l.abandoned,
    l.medianMinutes == null ? '–' : `${Math.round(l.medianMinutes * 10) / 10} min`, l.avgHints ?? '–',
    `${l.feels.easy} / ${l.feels.right} / ${l.feels.hard}`, esc(tuned(d.tuning.toughness[l.level] ?? null)),
  ]);
  const control = (s) => {
    const dis = editable ? '' : ' disabled';
    if (s.type === 'bool') return `<label class="check"><input type="checkbox" data-np-key="${s.key}"${s.value ? ' checked' : ''}${dis}> <span>${s.value ? 'On' : 'Off'}</span></label>`;
    const save = editable ? `<button class="btn small" data-np-save="${s.key}">Save</button>` : '';
    const label = `<label class="sr-only" for="npset-${s.key}">${esc(s.label)}</label>`;
    if (s.type === 'int') return `<div class="row"><div class="field">${label}<input id="npset-${s.key}" type="number" min="${s.min}" max="${s.max}" value="${s.value}" inputmode="numeric"${dis}></div>${save}</div>`;
    return `<div class="row"><div class="field">${label}<select id="npset-${s.key}"${dis}>${s.options.map((o) => `<option value="${esc(o.value)}"${o.value === s.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>${save}</div>`;
  };
  $('#np-body').innerHTML = `
    <div class="card"><h2>Games since ${esc(d.since)}</h2>
      <p><b>${d.games}</b> finished NINETIMESNINE games${d.games ? `: ${Object.entries(d.modes).map(([m, n]) => `${n} ${esc({ free: 'free play', daily: 'daily', race: 'race', file: 'from a file' }[m] || m)}`).join(', ')}` : ''}.
      Shared tuning uses ${d.tuning.games} games from the last 90 days; a level needs 10 before it moves.</p>
      ${levelRows.length ? table([{ label: 'Level' }, { label: 'Games', num: true }, { label: 'Solved', num: true }, { label: 'Answer shown', num: true }, { label: 'Given up', num: true }, { label: 'Typical time', num: true }, { label: 'Hints a game', num: true }, { label: 'Felt easy / right / hard' }, { label: 'Shared tuning' }], levelRows) : '<p class="muted">No NINETIMESNINE games yet in this period.</p>'}
    </div>
    <div class="card"><h2>Where players ask for help</h2>
      ${d.stuck.length ? table([{ label: 'Technique' }, { label: 'Hints asked', num: true }], d.stuck.map((s) => [esc(NP_TECH_NAMES[s.technique] || s.technique), s.count])) : '<p class="muted">No hints asked yet.</p>'}
      <p class="muted">Players who keep asking about a technique get practice puzzles that need it (Practice puzzles, below).</p>
    </div>
    <div class="card"><h2>Ideas and problems from NINETIMESNINE</h2>
      ${table([{ label: 'Box' }, { label: 'New', num: true }, { label: 'Approved', num: true }, { label: 'Addressed', num: true }, { label: 'Done', num: true }],
    [['Ideas', d.feedback.idea], ['Problems', d.feedback.problem]].map(([label, c]) => [label, fmt(c.new || 0), fmt(c.approved || 0), fmt(c.addressed || 0), fmt(c.done || 0)]))}
      <p>Report a Problem from the NINETIMESNINE screen: ${fmt(d.feedback.reports.puzzle)} puzzle, ${fmt(d.feedback.reports.webstructure)} web page.</p>
      <div class="row">${can('moderator') ? '<button class="btn small" type="button" data-np-inbox>Read them in Communication</button>' : ''}<button class="btn small" type="button" data-np-errors>Open in Error tracking</button></div>
      <p class="muted">Kept apart from the Logic Grid's. Puzzle reports from NINETIMESNINE carry no puzzle file, so the team reads them (the puzzle doctor only checks Logic Grid puzzles).</p>
    </div>
    <div class="card"><h2>Learning from all games</h2>
      ${d.tuning.crowd ? `<p>NINETIMESNINE also learns from every game's players: ${fmt(d.tuning.crowd.games.logicGrid)} Logic Grid and ${fmt(d.tuning.crowd.games.numberPlace)} NINETIMESNINE games from the last 90 days, pooled by how tough a level is. A level with few games of its own follows this until it has enough.</p>
      ${table([{ label: 'Band' }, { label: 'Levels' }, { label: 'How players found it' }], [['gentle', 'Basic, Easy'], ['middle', 'Medium, Hard'], ['tough', 'Expert, Master']].map(([b, levels]) => {
    const v = d.tuning.crowd.lean[b];
    return [esc(b[0].toUpperCase() + b.slice(1)), levels, v == null ? 'Not enough games yet' : v > 0.1 ? `${v} (too easy: puzzles get tougher)` : v < -0.1 ? `${v} (too hard: puzzles get gentler)` : `${v} (about right)`];
  }))}` : `<p class="muted">${d.sharedLearning ? 'Turn on Learn from NINETIMESNINE games to pool its games with the others.' : 'Off: each game tunes only from its own games. Turn on Learn across all games under Settings and switches > Learning.'}</p>`}
    </div>
    <div class="card"><h2>NINETIMESNINE settings</h2>${editable ? '' : '<p class="note">You can see the settings. Changing them needs the admin role.</p>'}
      ${list.map((s) => `<div class="setting"><div><b id="lbl-${s.key}">${esc(s.label)}</b><p class="help">${esc(s.help)}</p>${s.updatedBy ? `<p class="meta">Changed by ${esc(s.updatedBy)} on ${when(s.updatedAt)}</p>` : ''}</div><div>${control(s)}</div></div>`).join('')}
    </div>`;
  $$('#np-body input[type=checkbox][data-np-key]').forEach((c) => c.setAttribute('aria-labelledby', `lbl-${c.dataset.npKey}`));
};
async function saveNpSetting(key, value, button) {
  await act(button, () => api('settings', { method: 'POST', body: { key, value } }), 'Saved. Players get it within about a minute.');
  show('numberplace', { keepFocus: true });
}
$('#np-body').onchange = (e) => {
  const c = e.target.closest('input[type=checkbox][data-np-key]');
  if (c) saveNpSetting(c.dataset.npKey, c.checked, c);
};
$('#np-body').onclick = (e) => {
  if (e.target.closest('[data-np-inbox]')) {
    $('input[name=comm-tab][value=inbox]').checked = true;
    $('#comm-type').value = 'all';
    $('#comm-game').value = 'number-place';
    location.hash = '#communication';
    return;
  }
  if (e.target.closest('[data-np-errors]')) { $('#et-game').value = 'number-place'; location.hash = '#errortracking'; return; }
  const b = e.target.closest('button[data-np-save]');
  if (!b) return;
  const input = $(`#npset-${b.dataset.npSave}`);
  saveNpSetting(b.dataset.npSave, input.type === 'number' ? Number(input.value) : input.value, b);
};
$('#np-days').onchange = () => show('numberplace', { keepFocus: true });

// The grid-kit games (Cage Math, Sum Cross, Picture Grid, More or Less, Skyline,
// Star Field, Loop Line, Island Bridges, Crossword): one section each, the same shape as
// NINETIMESNINE's (server/src/kit-games.js), with its own settings group.
const KIT_SECTIONS = {
  cm: { view: 'cagemath', group: 'Cage Math' }, sc: { view: 'sumcross', group: 'Sum Cross' }, pg: { view: 'picturegrid', group: 'Picture Grid' },
  ml: { view: 'moreorless', group: 'More or Less' }, sk: { view: 'skyline', group: 'Skyline' }, sf: { view: 'starfield', group: 'Star Field' },
  ll: { view: 'loopline', group: 'Loop Line' }, ib: { view: 'islandbridges', group: 'Island Bridges' },
  cw: { view: 'crossword', group: 'Crossword', fb: 'crossword' },
};
const KIT_TECH_NAMES = {
  cm: { nakedSingle: 'Only number left', hiddenSingle: 'Only place left', cageCombo: 'Cage combinations', cageLine: 'Cage claims a line', nakedPair: 'Matching pair', hiddenPair: 'Hidden pair', nakedTriple: 'Matching three', cageTotal: 'Line total' },
  sc: { nakedSingle: 'Only number left', hiddenSingle: 'A run needs it here', combo: 'Run combinations', comboFit: 'Fitting the combinations', nakedPair: 'Matching pair', nakedTriple: 'Matching three' },
  pg: { overlap: 'Overlapping runs', finish: 'Finished line', edge: 'Pushing from the edge', reach: 'Out of reach', cross: 'Working both ways', probe: 'What if' },
  // The same names as each engine's list of steps (engine/src/<game>.js).
  ml: { nakedSingle: 'Only number left', hiddenSingle: 'Only place left', signLimit: 'Sign limits', signChain: 'Sign chains', nakedPair: 'Matching pair', hiddenPair: 'Hidden pair', nakedTriple: 'Matching three' },
  sk: { nakedSingle: 'Only number left', hiddenSingle: 'Only place left', edgeOne: 'Edge 1', edgeAll: 'Edge sees all', distance: 'Distance limits', visibility: 'Visibility counting', nakedPair: 'Matching pair', hiddenPair: 'Hidden pair', nakedTriple: 'Matching three' },
  sf: { neighbour: 'Stars never touch', finished: 'Finished line or region', onlyPlace: 'Only room left', squeeze: 'Region claims a line', touchAll: 'Touching every choice', blocks: 'One star per 2×2 block', noRoom: 'No room left', groups: 'Regions share lines', chain: 'Following it through' },
  ll: { zero: 'A zero', full: 'Finished number', fill: 'Every open side', dotFull: 'Two lines at a dot', deadEnd: 'Dead end', goOn: 'A line must go on', closed: 'The loop is closed', corner: 'Corner rule', smallLoop: 'No early loops', enter: 'A line into a 1 or a 3', threes: 'Two 3s side by side', pass2: 'A line through a 2', diag3: 'Two 3s corner to corner', whatIf: 'Follow it through' },
  cw: { easy: 'Start with an easy clue', crossing: 'Use the crossing letters', theme: 'Crack the theme', tough: 'A tricky clue' },
  ib: { cross: 'Bridges can\'t cross', full: 'Island is complete', room: 'Not enough room', only: 'Every bridge it can get', must: 'Not enough without it', isolate: 'Don\'t close off a group', reach: 'Must reach the rest', whatIf: 'Follow it through' },
};
for (const [id, k] of Object.entries(KIT_SECTIONS)) {
  views[k.view] = async () => {
    const [d, st] = await Promise.all([api(`kit-game/${id}?days=${$(`#kit-${id}-days`).value}`), api('settings')]);
    const editable = can('admin');
    const list = st.settings.filter((s) => s.group === k.group);
    const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');
    const tuned = (t) => (t == null ? '–' : t > 0.58 ? `${t} (tougher)` : t < 0.42 ? `${t} (gentler)` : `${t} (middle)`);
    const levelRows = d.levels.filter((l) => l.games).map((l) => [
      `<b>${esc(NP_LEVEL_NAMES[l.level])}</b>`, l.games, pct(l.solved, l.games), l.revealed, l.abandoned,
      l.medianMinutes == null ? '–' : `${Math.round(l.medianMinutes * 10) / 10} min`, l.avgHints ?? '–',
      `${l.feels.easy} / ${l.feels.right} / ${l.feels.hard}`, esc(tuned(d.tuning.toughness[l.level] ?? null)),
    ]);
    const control = (s) => {
      const dis = editable ? '' : ' disabled';
      if (s.type === 'bool') return `<label class="check"><input type="checkbox" data-kit-key="${s.key}"${s.value ? ' checked' : ''}${dis}> <span>${s.value ? 'On' : 'Off'}</span></label>`;
      const save = editable ? `<button class="btn small" data-kit-save="${s.key}">Save</button>` : '';
      const label = `<label class="sr-only" for="kitset-${s.key}">${esc(s.label)}</label>`;
      if (s.type === 'int') return `<div class="row"><div class="field">${label}<input id="kitset-${s.key}" type="number" min="${s.min}" max="${s.max}" value="${s.value}" inputmode="numeric"${dis}></div>${save}</div>`;
      return `<div class="row"><div class="field">${label}<select id="kitset-${s.key}"${dis}>${s.options.map((o) => `<option value="${esc(o.value)}"${o.value === s.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>${save}</div>`;
    };
    const sizes = Object.entries(d.sizes).sort((a, b) => a[0] - b[0]).map(([n, c]) => `${c} at ${n}×${n}`).join(', ');
    $(`#kit-${id}-body`).innerHTML = `
      <div class="card"><h2>Games since ${esc(d.since)}</h2>
        <p><b>${d.games}</b> finished ${esc(d.name)} games${d.games ? `: ${Object.entries(d.modes).map(([m, n]) => `${n} ${esc({ free: 'free play', daily: 'daily', file: 'from a file' }[m] || m)}`).join(', ')}` : ''}.${sizes ? ` Grid sizes: ${esc(sizes)}.` : ''}
        Shared tuning uses ${d.tuning.games} games from the last 90 days; a level needs 10 before it moves.</p>
        ${levelRows.length ? table([{ label: 'Level' }, { label: 'Games', num: true }, { label: 'Solved', num: true }, { label: 'Answer shown', num: true }, { label: 'Given up', num: true }, { label: 'Typical time', num: true }, { label: 'Hints a game', num: true }, { label: 'Felt easy / right / hard' }, { label: 'Shared tuning' }], levelRows) : `<p class="muted">No ${esc(d.name)} games yet in this period.</p>`}
      </div>
      <div class="card"><h2>Where players ask for help</h2>
        ${d.stuck.length ? table([{ label: 'Step' }, { label: 'Hints asked', num: true }], d.stuck.map((s) => [esc(KIT_TECH_NAMES[id][s.technique] || s.technique), s.count])) : '<p class="muted">No hints asked yet.</p>'}
        <p class="muted">Players who keep asking about a step get practice puzzles that need it (Practice puzzles, below).</p>
      </div>
      ${d.feedback ? `<div class="card"><h2>Ideas and problems from ${esc(d.name)}</h2>
        ${table([{ label: 'Box' }, { label: 'New', num: true }, { label: 'Approved', num: true }, { label: 'Addressed', num: true }, { label: 'Done', num: true }],
    [['Ideas', d.feedback.idea], ['Problems', d.feedback.problem]].map(([label, c]) => [label, fmt(c.new || 0), fmt(c.approved || 0), fmt(c.addressed || 0), fmt(c.done || 0)]))}
        <p>Report a Problem from the ${esc(d.name)} screen: ${fmt(d.feedback.reports.puzzle)} puzzle, ${fmt(d.feedback.reports.webstructure)} web page.</p>
        <div class="row">${can('moderator') ? `<button class="btn small" type="button" data-kit-inbox="${esc(GAME_FB[id])}">Read them in Communication</button>` : ''}<button class="btn small" type="button" data-kit-errors="${esc(GAME_FB[id])}">Open in Error tracking</button></div>
      </div>` : ''}
      <div class="card"><h2>${esc(d.name)} settings</h2>${editable ? '' : '<p class="note">You can see the settings. Changing them needs the admin role.</p>'}
        ${list.map((s) => `<div class="setting"><div><b id="lbl-${s.key}">${esc(s.label)}</b><p class="help">${esc(s.help)}</p>${s.updatedBy ? `<p class="meta">Changed by ${esc(s.updatedBy)} on ${when(s.updatedAt)}</p>` : ''}</div><div>${control(s)}</div></div>`).join('')}
      </div>`;
    $$(`#kit-${id}-body input[type=checkbox][data-kit-key]`).forEach((c) => c.setAttribute('aria-labelledby', `lbl-${c.dataset.kitKey}`));
  };
  const save = async (key, value, button) => {
    await act(button, () => api('settings', { method: 'POST', body: { key, value } }), 'Saved. Players get it within about a minute.');
    show(k.view, { keepFocus: true });
  };
  $(`#kit-${id}-body`).onchange = (e) => {
    const c = e.target.closest('input[type=checkbox][data-kit-key]');
    if (c) save(c.dataset.kitKey, c.checked, c);
  };
  $(`#kit-${id}-body`).onclick = (e) => {
    const inbox = e.target.closest('[data-kit-inbox]');
    if (inbox) { openGameInbox(inbox.dataset.kitInbox); return; }
    const errs = e.target.closest('[data-kit-errors]');
    if (errs) { $('#et-game').value = errs.dataset.kitErrors; location.hash = '#errortracking'; return; }
    const b = e.target.closest('button[data-kit-save]');
    if (!b) return;
    const input = $(`#kitset-${b.dataset.kitSave}`);
    save(b.dataset.kitSave, input.type === 'number' ? Number(input.value) : input.value, b);
  };
  $(`#kit-${id}-days`).onchange = () => show(k.view, { keepFocus: true });
}
// Game stats and operations (server/src/game-stats.js): every game side by
// side, then each game on its own, then the running of the app. A game's name
// opens its own dashboard.
const PLATFORM_LABELS = { web: 'Browser', desktop: 'Windows app', android: 'Android app', ios: 'iPhone/iPad app' };
const LEVEL_LABELS = { ...NP_LEVEL_NAMES, ...TIER_NAMES };
views.gamestats = async () => {
  const d = await api(`game-stats?days=${$('#gs-days').value}`);
  const pctOf = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');
  const trend = (now, before) => {
    if (!before) return now ? 'new this period' : '–';
    const c = Math.round(((now - before) / before) * 100);
    return c === 0 ? 'same as before' : `${c > 0 ? 'up' : 'down'} ${Math.abs(c)}%`;
  };
  const mins = (m) => (m == null ? '–' : `${m} min`);
  const stars = (g) => (g.rated ? `${g.rating} (${fmt(g.rated)})` : '–');
  const feelText = (f) => (f.easy + f.right + f.hard ? `${f.easy} / ${f.right} / ${f.hard}` : '–');
  const link = (g) => `<a href="#${esc(g.view)}">${esc(g.name)}</a>`;
  const labels = d.dayList;
  const t = d.totals;
  const busiest = [...d.games].sort((a, b) => b.games - a.games)[0];
  const sideBySide = table([
    { label: 'Game' }, { label: 'Games', num: true }, { label: 'Change', num: true }, { label: 'Solved', num: true }, { label: 'Answer shown', num: true }, { label: 'Given up', num: true },
    { label: 'Typical time', num: true }, { label: 'Hints a game', num: true }, { label: 'Mistakes a game', num: true }, { label: 'Stars (ratings)', num: true },
    { label: 'Felt easy / right / hard' }, { label: 'Daily puzzles', num: true }, { label: 'Last played' },
  ], d.games.map((g) => [link(g), fmt(g.games), esc(trend(g.games, g.previous)), pctOf(g.solved, g.games), fmt(g.revealed), fmt(g.abandoned),
    mins(g.minutes), g.hints ?? '–', g.mistakes ?? '–', stars(g), feelText(g.feel), fmt(g.daily), esc(g.lastPlayed || 'not yet')]));
  const people = table([
    { label: 'Game' }, { label: 'Races', num: true }, { label: 'Race entries', num: true }, { label: 'Finished', num: true }, { label: 'Scores', num: true }, { label: 'Players scoring', num: true },
    { label: 'Ideas', num: true }, { label: 'Problems', num: true }, { label: 'Waiting (ideas / problems)', num: true }, { label: 'Reports', num: true }, { label: 'Reports open', num: true },
  ], d.games.map((g) => [link(g), fmt(g.races), fmt(g.raceEntries), fmt(g.raceFinished), fmt(g.scores), fmt(g.scorePlayers),
    fmt(g.ideas), fmt(g.problems), `${fmt(g.ideasOpen)} / ${fmt(g.problemsOpen)}`, fmt(g.reports), g.reportsOpen ? `<b>${fmt(g.reportsOpen)}</b>` : '0']));
  const each = d.games.map((g) => `
    <details class="card gs-game" data-gs-game="${esc(g.key)}">
      <summary><h3>${esc(g.name)}</h3> <span class="muted">${fmt(g.games)} ${g.games === 1 ? 'game' : 'games'}, ${pctOf(g.solved, g.games)} solved</span></summary>
      <div class="tiles">
        ${tile('Games finished', fmt(g.games), esc(trend(g.games, g.previous)))}
        ${tile('Solved', pctOf(g.solved, g.games), `${fmt(g.solved)} of ${fmt(g.games)}`)}
        ${tile('Typical solve time', mins(g.minutes), 'average of solved games')}
        ${tile('Hints a game', g.hints ?? '–', `${g.mistakes ?? '–'} mistakes a game`)}
        ${tile('Stars', g.rated ? `${g.rating} / 5` : '–', `${fmt(g.rated)} ${g.rated === 1 ? 'rating' : 'ratings'}`)}
        ${tile('Daily puzzles', fmt(g.daily), 'finished in this period')}
        ${tile('Races', fmt(g.races), `${fmt(g.raceEntries)} entries, ${fmt(g.raceFinished)} finished`)}
        ${tile('Open reports', fmt(g.reportsOpen), `${fmt(g.reports)} new in this period`)}
      </div>
      <div class="charts">${bars(`${g.name}: games per day`, g.perDay, { labels })}</div>
      <div class="cols">
        <div><h4>On which app</h4>${table([{ label: 'App' }, { label: 'Games', num: true }, { label: 'Share', num: true }], g.platforms.map((p) => [esc(PLATFORM_LABELS[p.id] || p.id), fmt(p.n), pctOf(p.n, g.games)]), 'No games yet.', { csv: false })}</div>
        <div><h4>By level</h4>${table([{ label: 'Level' }, { label: 'Games', num: true }, { label: 'Solved', num: true }], g.levels.map((l) => [esc(LEVEL_LABELS[l.id] || l.id), fmt(l.n), pctOf(l.solved, l.n)]), 'No games yet.', { csv: false })}</div>
      </div>
      <p><a class="btn small" href="#${esc(g.view)}">Open the ${esc(g.name)} dashboard</a></p>
    </details>`).join('');
  const o = d.ops;
  const upkeepAge = o.lastCleanup ? Math.round((d.checkedAt - o.lastCleanup) / 3600000) : null;
  $('#gs-body').innerHTML = `
    <div class="tiles">
      ${tile('Games finished, every game', fmt(t.games), esc(trend(t.games, t.previous)))}
      ${tile('Solved', pctOf(t.solved, t.games), `${fmt(t.solved)} games`)}
      ${tile('Most played', busiest && busiest.games ? esc(busiest.name) : '–', busiest && busiest.games ? `${fmt(busiest.games)} games` : '')}
      ${tile('Games with play', `${d.games.filter((g) => g.games).length} <span class="muted">/ ${d.games.length}</span>`, 'had a finished game')}
      ${tile('Races started', fmt(t.races), 'all games')}
      ${tile('Open puzzle reports', fmt(t.reportsOpen), `${fmt(t.reports)} new in this period`, can('moderator') ? '#errortracking' : null)}
    </div>
    <div class="charts">${bars('Games finished per day, every game', t.perDay, { labels })}</div>
    <div class="card"><h2>Every game side by side</h2>
      <p class="muted">Since ${esc(d.since)}. Change compares with the ${fmt(d.days)} days before. Typical time is the average of solved games. Games only count when the player has Learn from how I play on and the game's learning switch is on.</p>
      ${sideBySide}
    </div>
    <div class="card"><h2>Races, scores, ideas and reports by game</h2>${people}
      <p class="muted">Waiting counts every idea and problem not yet looked at, from any time. Reports open counts Report a Problem reports still being checked or needing the team.</p>
    </div>
    <h2>Each game on its own</h2>
    ${each}
    <h2>Operations</h2>
    <div class="tiles">
      ${tile('App errors', fmt(o.errors.n), `${fmt(o.errors.kinds)} different ${o.errors.kinds === 1 ? 'error' : 'errors'}`, can('moderator') ? '#errortracking' : '#errors')}
      ${tile('New accounts', fmt(o.accounts.made), `${fmt(o.accounts.deleted)} deleted`, '#players')}
      ${tile('Visits', fmt((o.visits.guest || 0) + (o.visits.player || 0)), `${fmt(o.visits.player || 0)} by players, ${fmt(o.visits.guest || 0)} by guests`, '#visitors')}
      ${tile('Guest puzzles today', fmt(o.guestsToday.puzzles), `on ${fmt(o.guestsToday.devices)} ${o.guestsToday.devices === 1 ? 'device' : 'devices'}`)}
      ${tile('Alerts waiting to send', fmt(o.alertsWaiting), 'owner alerts in the queue', '#settings')}
      ${tile('Nightly cleanup', o.lastCleanup ? (upkeepAge > 30 ? `<span class="badge bad">${fmt(upkeepAge)} h ago</span>` : `${fmt(upkeepAge)} h ago`) : 'never', o.lastCleanup ? when(o.lastCleanup) : 'has not run yet', '#status')}
    </div>
    <div class="charts">${bars('App errors per day', o.errors.perDay, { labels })}</div>
    <div class="cols">
      <div class="card"><h3>Most common errors</h3>${table([{ label: 'Error' }, { label: 'App' }, { label: 'Version' }, { label: 'Times', num: true }, { label: 'Last seen' }],
    o.errors.top.map((e) => [esc(e.message), esc(PLATFORM_LABELS[e.platform] || e.platform), esc(e.version), fmt(e.n), esc(e.last)]), 'No app errors in this period.')}</div>
      <div class="card"><h3>App versions players are on (last 7 days)</h3>${table([{ label: 'Version' }, { label: 'Games', num: true }], o.versions.map((v) => [esc(v.id), fmt(v.n)]), 'No games with a version yet.')}
        <h3>Apps, every game</h3>${table([{ label: 'App' }, { label: 'Games', num: true }, { label: 'Share', num: true }], t.platforms.map((p) => [esc(PLATFORM_LABELS[p.id] || p.id), fmt(p.n), pctOf(p.n, t.games)]), 'No games yet.')}</div>
    </div>
    <p class="muted">Service health, free limits, scheduled jobs and backups are checked live on <a href="#status">Status (live)</a> and <a href="#usage">Usage and free limits</a>.</p>`;
};
$('#gs-days').onchange = () => show('gamestats', { keepFocus: true });
$('#gs-refresh').onclick = () => show('gamestats', { keepFocus: true });

const KIT_GROUP_DASH = Object.fromEntries(Object.entries(KIT_SECTIONS).map(([id, k]) => [k.group, id]));

// Which dashboard each settings group belongs to. The Fantastical Logic
// Grid's own switches are on its dashboard (Game settings and switches),
// NINETIMESNINE's on its page, and everything shared by the whole app (sign-in,
// messages, ideas and problems, languages, support, alerts, backups) stays
// under App settings and switches. A new group shows under App until it is
// listed here.
const GAME_GROUPS = new Set(['Play', 'Celebrations', 'Characters', 'Voices', 'Sounds', 'Pictures', 'Puzzle emails', 'Printable puzzle packs', 'Educators', 'Learning']);
const settingsScope = (s) => (s.group === NP_GROUP ? 'ntn' : KIT_GROUP_DASH[s.group] || (GAME_GROUPS.has(s.group) ? 'game' : 'app'));
const SETTINGS_BODY = { app: '#settings-body', game: '#game-settings-body' };
let settingsRoute = 'settings';

views.settings = () => renderSettings('app');
views['game-settings'] = () => renderSettings('game');

async function renderSettings(scope) {
  settingsRoute = scope === 'game' ? 'game-settings' : 'settings';
  const body = SETTINGS_BODY[scope];
  if (scope === 'app') renderAlerts().catch((e) => { $('#alerts-body').innerHTML = `<div class="card"><h2>My alerts</h2><p class="note">${esc(e.message)}</p></div>`; });
  const d = await api('settings');
  const groups = {};
  for (const s of d.settings) if (settingsScope(s) === scope) (groups[s.group] ||= []).push(s);
  const editable = can('admin');
  const control = (s) => {
    const dis = editable ? '' : ' disabled';
    if (s.type === 'bool') return `<label class="check"><input type="checkbox" data-key="${s.key}"${s.value ? ' checked' : ''}${dis}> <span>${s.value ? 'On' : 'Off'}</span></label>`;
    const save = editable ? `<button class="btn small" data-save="${s.key}">Save</button>` : '';
    const label = `<label class="sr-only" for="set-${s.key}">${esc(s.label)}</label>`;
    if (s.type === 'int') return `<div class="row"><div class="field">${label}<input id="set-${s.key}" type="number" min="${s.min}" max="${s.max}" value="${s.value}" inputmode="numeric"${dis}></div>${save}</div>`;
    if (s.type === 'choice') return `<div class="row"><div class="field">${label}<select id="set-${s.key}"${dis}>${s.options.map((o) => `<option value="${esc(o.value)}"${o.value === s.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>${save}</div>`;
    if (s.type === 'model') return `<div class="row"><div class="field">${label}<input id="set-${s.key}" type="text" value="${esc(s.value)}" autocomplete="off" spellcheck="false"${dis}></div>${save}</div>`;
    if (s.type === 'url') return `<div class="row"><div class="field">${label}<input id="set-${s.key}" type="url" value="${esc(s.value)}" placeholder="https://" autocomplete="off" spellcheck="false"${dis}></div>${save}</div>`;
    if (s.type === 'themes') return `${editable ? `<button class="btn small" data-save="${s.key}">Save themes</button>` : ''}`;
    if (s.type === 'days') return `${editable ? `<button class="btn small" data-save="${s.key}">Save dates</button>` : ''}`;
    return `${editable ? `<button class="btn small" data-save="${s.key}">Save words</button>` : ''}`;
  };
  const extra = (s) => {
    if (s.type === 'themes') return `<fieldset class="themes"><legend class="sr-only">${esc(s.label)}</legend>${d.themes.map((t) => `<label class="check"><input type="checkbox" name="theme-${s.key}" value="${esc(t.id)}"${s.value.includes(t.id) ? ' checked' : ''}${editable ? '' : ' disabled'}> ${esc(t.name)}${s.key === 'disabled_themes' ? ' off' : ''}</label>`).join('')}</fieldset>`;
    if (s.type === 'days') return `<div class="field words"><label for="set-${s.key}">One date per line, like 2026-11-03</label><textarea id="set-${s.key}" rows="4"${editable ? '' : ' disabled'}>${esc(s.value.join('\n'))}</textarea></div>`;
    if (s.type === 'words') return `<div class="field words"><label for="set-${s.key}">One word per line</label><textarea id="set-${s.key}" rows="4"${editable ? '' : ' disabled'}>${esc(s.value.join('\n'))}</textarea></div>`;
    return '';
  };
  const keyLine = (ok, name, what) => `<p>${ok ? '<span class="badge ok">Set</span>' : '<span class="badge warn">Not set</span>'} <b>${esc(name)}</b>: ${esc(what)}</p>`;
  const services = `<div class="card"><h2>Keys and services</h2><div class="services">
    ${keyLine(d.services.gemini, 'GEMINI_API_KEY', 'server voices and the Story workshop\'s AI writer (Google\'s free tier).')}
    ${keyLine(d.services.pictures, 'Workers AI', 'AI pictures (the AI binding in wrangler.toml, on Cloudflare\'s free allowance).')}
    <p class="muted">Keys are never typed here or kept in the game. Add or change them in Cloudflare: Workers &amp; Pages &gt; flg-api &gt; Settings &gt; Variables and Secrets, as type Secret.</p>
    <p><a href="#connections">Every key, service and setting, with steps: Connections and setup</a></p></div></div>`;
  $(body).innerHTML = (scope === 'app' ? services : '') + (editable ? '' : '<p class="note">You can see the settings. Changing them needs the admin role.</p>')
    + Object.entries(groups).map(([g, list]) => `<div class="card"><h2>${esc(g)}</h2>${list.map((s) => `<div class="setting">
      <div><b id="lbl-${s.key}">${esc(s.label)}</b><p class="help">${esc(s.help)}</p>${s.updatedBy ? `<p class="meta">Changed by ${esc(s.updatedBy)} on ${when(s.updatedAt)}</p>` : ''}</div>
      <div>${control(s)}</div>${extra(s)}</div>`).join('')}</div>`).join('');
  $$(`${body} input[type=checkbox][data-key]`).forEach((c) => c.setAttribute('aria-labelledby', `lbl-${c.dataset.key}`));
}
// ------------------------------------------------------------- The Fantastical Logic Grid
// The game's own dashboard home: what is waiting for review, how the game is
// played, and a way into each of its sections. App-wide things (players,
// sign-in, messages, the website, marketing) are on The Logic Grid dashboard.
const FLG_SECTIONS = [
  ['#daily', 'Daily puzzles', 'Plan and check each day\'s puzzle.', 'moderator'],
  ['#characters', 'Characters', 'The cast, and characters players suggest.', 'moderator'],
  ['#media', 'Media library', 'Music, sound effects, voices, scenes and pictures.', 'viewer'],
  ['#quality', 'Puzzle quality', 'Where players give up, and what is too hard or too easy.', 'viewer'],
  ['#ratings', 'Ratings and insights', 'Stars and findings by level, mode and story part.', 'viewer'],
  ['#mail', 'Puzzle emails', 'The weekly and special edition puzzle emails.', 'viewer'],
  ['#stories', 'Story workshop and review', 'Write and review story parts.', 'moderator'],
  ['#puzzle-submissions', 'Puzzle submissions', 'Puzzles players sent in: awaiting approval, awaiting edits, approved and published.', 'moderator'],
  ['#story-submissions', 'Storyline submissions', 'Storylines sent in by players.', 'moderator'],
  ['#educators', 'Educator requests', 'Printable puzzle packages for classes.', 'moderator'],
  ['#edu-feedback', 'Educator feedback', 'Notes from teachers.', 'moderator'],
  ['#badges', 'Badges', 'Special badges and who has them.', 'viewer'],
  ['#game-settings', 'Game settings and switches', 'Play, themes, voices, sounds, celebrations and more.', 'viewer'],
];
function flgWaiting(r) {
  return can('moderator') ? (r.parts.pending || 0) + (r.stories || 0) + (r.educators || 0) + (r.educatorFeedback || 0) : 0;
}
views.fantastical = async () => {
  const d = await api(`analytics?days=${$('#fg-days').value}`);
  const r = d.review;
  setCount('#count-fantastical', flgWaiting(r));
  const g = d.games;
  const plays = g.byDay.reduce((s, v) => s + v, 0);
  const solved = g.solvedByDay.reduce((s, v) => s + v, 0);
  const races = d.races.byDay.reduce((s, v) => s + v, 0);
  const waiting = [];
  if (can('moderator') && r.parts.pending) waiting.push(`<a href="#stories">${fmt(r.parts.pending)} story ${r.parts.pending === 1 ? 'part' : 'parts'} waiting for review</a>`);
  if (can('moderator') && r.stories) waiting.push(`<a href="#story-submissions">${fmt(r.stories)} new storyline ${r.stories === 1 ? 'submission' : 'submissions'}</a>`);
  if (can('moderator') && r.educators) waiting.push(`<a href="#educators">${fmt(r.educators)} educator ${r.educators === 1 ? 'request' : 'requests'}</a>`);
  if (can('moderator') && r.educatorFeedback) waiting.push(`<a href="#edu-feedback">${fmt(r.educatorFeedback)} new ${r.educatorFeedback === 1 ? 'note' : 'notes'} from educators</a>`);
  $('#fg-body').innerHTML = `
    ${waiting.length ? `<div class="note">${waiting.join(' · ')}</div>` : '<p class="muted">Nothing is waiting for review in this game.</p>'}
    <h2>Play</h2>
    <div class="tiles">
      ${tile('Games finished', fmt(plays), '', '#details/games')}
      ${tile('Solved', fmt(solved), `${pct(solved, plays)} of games`, '#details/solved')}
      ${tile('Races started', fmt(races), `${fmt(d.races.open)} open now`, '#details/races')}
      ${tile('Themes played', fmt(g.byTheme.length))}
    </div>
    <h2>Sections</h2>
    <div class="tiles">${FLG_SECTIONS.filter(([, , , min]) => can(min)).map(([href, name, help]) => `<a class="tile go" href="${href}"><div class="label">${esc(name)}</div><div class="sub">${esc(help)}</div><span class="more">Open<span aria-hidden="true"> ›</span></span></a>`).join('')}</div>`;
};
$('#fg-days').onchange = () => show('fantastical', { keepFocus: true });

// ------------------------------------------------------------- my alerts
// Push alerts on this phone or computer, and email to an address typed in
// here (server/src/alerts.js). Each admin sets up their own.
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const deviceGuess = () => {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || isIos()) return 'iPad';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
  if (/Windows/.test(ua)) return 'Windows computer';
  if (/Mac/.test(ua)) return 'Mac';
  return 'This device';
};
const keyBytes = (b64) => { const s = b64.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0)); };
async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration('/admin/');
  return reg ? reg.pushManager.getSubscription() : null;
}
let alertState = null;
async function renderAlerts() {
  const d = await api('notify');
  const sub = await currentSubscription().catch(() => null);
  alertState = { ...d, endpoint: sub?.endpoint || null };
  let saved = null;
  try { saved = Number(localStorage.getItem('flgAlertDevice')); } catch (e) { /* optional */ }
  const here = sub ? d.devices.find((x) => x.id === saved) : null;
  const p = d.prefs;
  let pushPart;
  if (!pushSupported() && isIos() && !isStandalone()) {
    pushPart = '<p class="note">On iPhone and iPad, alerts only work from the installed app: tap Share, then <b>Add to Home Screen</b>, open the dashboard from your Home Screen, and come back here.</p>';
  } else if (!pushSupported()) {
    pushPart = '<p class="note">This browser cannot show push alerts. Try Chrome, Edge, Firefox or Safari, or use email below.</p>';
  } else if (Notification.permission === 'denied') {
    pushPart = '<p class="note">Notifications are blocked for this site. Allow them in this browser\'s site settings (or the phone\'s Settings &gt; Notifications), then reload.</p>';
  } else if (here) {
    pushPart = `<p><span class="badge ok">On</span> Alerts are on for this device (<b>${esc(here.label)}</b>).</p>`;
  } else {
    pushPart = `<div class="row"><div class="field grow"><label for="alert-label">Name for this device</label><input id="alert-label" type="text" maxlength="60" value="${esc(deviceGuess())}" autocomplete="off"></div>
      <button class="btn primary" id="alert-on" type="button">Turn on alerts on this device</button></div>`;
  }
  const devices = d.devices.length ? `<ul class="alert-devices">${d.devices.map((x) => `<li><b>${esc(x.label || 'Device')}</b>${here && here.id === x.id ? ' <span class="muted">(this one)</span>' : ''}
      <span class="muted">· added ${when(x.createdAt)}${x.lastSentAt ? ` · last alert ${when(x.lastSentAt)}` : ''}</span>${x.lastError ? ` <span class="badge warn">Last try failed</span>` : ''}
      <button class="btn small" type="button" data-alert-remove="${x.id}">Remove</button></li>`).join('')}</ul>` : '<p class="muted">No devices yet.</p>';
  const box = (name, label, help) => `<label class="check"><input type="checkbox" name="alert-${name}"${p[name] ? ' checked' : ''}> <span><b>${label}</b> <span class="muted">${help}</span></span></label>`;
  $('#alerts-body').innerHTML = `<div class="card" id="alerts-card"><h2>My alerts</h2>
    <p class="help">Get a push on your phone or computer, an email, or both, when something needs you. Only you see these choices (${esc(d.signedInAs)}).</p>
    <h3>Push on this device</h3>${pushPart}
    <h3>Your devices</h3>${devices}
    <h3>Email</h3>
    ${d.emailReady ? '' : '<p class="note">Emails need the <b>RESEND_API_KEY</b> secret on the Worker (Connections and setup). Push alerts work without it.</p>'}
    <div class="row"><div class="field grow"><label for="alert-email">Send alerts to this email address</label>
      <input id="alert-email" type="email" maxlength="254" value="${esc(p.emailTo)}" autocomplete="email" spellcheck="false" inputmode="email" placeholder="you@example.com"></div></div>
    <label class="check"><input type="checkbox" name="alert-emailOn"${p.emailOn ? ' checked' : ''}> <span>Email me alerts too</span></label>
    <h3>What to alert me about</h3>
    ${box('problems', 'Problems', 'a new kind of error, a disputed payment, failed maintenance. Sent at once.')}
    ${box('approvals', 'Waiting for you', 'educator requests and character suggestions at once; screen names and new ads with the hourly round-up.')}
    ${box('messages', 'Messages', 'player messages, replies, ideas and problem reports, gathered into one alert at most once an hour.')}
    <div class="row"><button class="btn primary" type="button" id="alert-save">Save my alert choices</button>
      <button class="btn" type="button" id="alert-test"${d.devices.length || p.emailOn ? '' : ' disabled'}>Send a test alert</button></div></div>`;
}
async function turnOnPush(button) {
  const ok = await act(button, async () => {
    if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications were not allowed. Allow them for this site, then try again.');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(alertState.publicKey) });
    const j = sub.toJSON();
    const r = await api('notify/devices', { method: 'POST', body: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, label: $('#alert-label')?.value || deviceGuess() } });
    try { localStorage.setItem('flgAlertDevice', String(r.id)); } catch (e) { /* optional */ }
  }, 'Alerts are on for this device.');
  if (ok) renderAlerts();
}
$('#alerts-body').onclick = async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.id === 'alert-on') return turnOnPush(t);
  if (t.id === 'alert-save') {
    const body = { emailTo: $('#alert-email').value.trim(), emailOn: $('[name=alert-emailOn]').checked };
    for (const k of ['problems', 'approvals', 'messages']) body[k] = $(`[name=alert-${k}]`).checked;
    if (await act(t, () => api('notify/prefs', { method: 'POST', body }), 'Your alert choices are saved.')) renderAlerts();
    return;
  }
  if (t.id === 'alert-test') {
    await act(t, async () => {
      const r = await api('notify/test', { method: 'POST', body: {} });
      const parts = [r.pushed ? `pushed to ${r.pushed} device${r.pushed === 1 ? '' : 's'}` : '', r.emailed ? 'emailed' : ''].filter(Boolean);
      if (!parts.length) throw new Error(r.failed ? 'The test could not be delivered. Remove the device and turn alerts on again.' : 'Nothing to send to yet: turn on a device or email first.');
      toast(`Test alert ${parts.join(' and ')}.`); announce(`Test alert ${parts.join(' and ')}.`);
    });
    renderAlerts();
    return;
  }
  if (t.dataset.alertRemove) {
    const id = Number(t.dataset.alertRemove);
    const ok = await act(t, async () => {
      await api(`notify/devices/${id}/remove`, { method: 'POST', body: {} });
      let mine = null;
      try { mine = Number(localStorage.getItem('flgAlertDevice')); } catch (err) { /* optional */ }
      if (mine === id) {
        try { localStorage.removeItem('flgAlertDevice'); } catch (err) { /* optional */ }
        await (await currentSubscription())?.unsubscribe();
      }
    }, 'Device removed. It gets no more alerts.');
    if (ok) renderAlerts();
  }
};
async function saveSettingValue(key, value, button) {
  await act(button, () => api('settings', { method: 'POST', body: { key, value } }), 'Saved. Players get it within about a minute.');
  show(settingsRoute, { keepFocus: true });
}
function onSettingsChange(e) {
  const c = e.target.closest('input[type=checkbox][data-key]');
  if (c) saveSettingValue(c.dataset.key, c.checked, c);
}
function onSettingsClick(e) {
  const b = e.target.closest('button[data-save]');
  if (!b) return;
  const key = b.dataset.save;
  if (key === 'disabled_themes' || key === 'premium_themes') saveSettingValue(key, $$(`input[name=theme-${key}]:checked`).map((x) => x.value), b);
  else if (key === 'blocked_words' || key === 'hand_picked_days') saveSettingValue(key, $(`#set-${key}`).value.split(/[\s,]+/).filter(Boolean), b);
  else if ($(`#set-${key}`).type === 'number') saveSettingValue(key, Number($(`#set-${key}`).value), b);
  else saveSettingValue(key, $(`#set-${key}`).value.trim(), b);
}
for (const sel of Object.values(SETTINGS_BODY)) { $(sel).onchange = onSettingsChange; $(sel).onclick = onSettingsClick; }

const SUP_TIER = ['', 'Bronze', 'Silver', 'Gold', 'Platinum'];
const SUP_SOURCE = { admin: 'Added here', kofi: 'Ko-fi', lemonsqueezy: 'Lemon Squeezy' };
const SUP_ENDED = { ended: 'Ended', refund: 'Refunded', chargeback: 'Chargeback', blocked: 'Blocked' };
views.supporters = async () => {
  const [d, b] = await Promise.all([api('supporters'), api('supporters/blocks')]);
  $('#sup-rows').innerHTML = d.supporters.length ? d.supporters.map((s) => `<tr>
      <td>${s.name ? `<bdi>${esc(s.name)}</bdi><br>` : ''}<span class="muted">${esc(s.email || s.uid || '')}</span>${s.note ? `<br><small>${esc(s.note)}</small>` : ''}</td>
      <td>${s.kind === 'premium' ? 'Premium' : 'Supporter'}${s.active ? '' : ` <span class="badge${s.endedReason === 'chargeback' || s.endedReason === 'blocked' ? ' warn' : ''}">${SUP_ENDED[s.endedReason] || 'Ended'}</span>`}</td>
      <td>${SUP_TIER[s.tier] || 'Bronze'}</td>
      <td>${esc(SUP_SOURCE[s.source] || s.source)}${s.createdBy ? `<br><small class="muted">${esc(s.createdBy)}</small>` : ''}</td>
      <td>${when(s.createdAt)}</td>
      <td>${s.until ? when(s.until) : 'Never'}</td>
      <td><div class="row">${s.active ? `<button class="btn small" data-sup-end="${s.id}" data-reason="refund">Refunded</button>
        <button class="btn small danger" data-sup-end="${s.id}" data-reason="chargeback">Chargeback</button>
        <button class="btn small" data-sup-end="${s.id}" data-reason="ended">End now</button>` : ''}
        ${s.source === 'admin' ? '' : `<button class="btn small" data-sup-evidence="${s.id}">Dispute evidence</button>`}</div></td>
    </tr>`).join('') : '<tr><td colspan="7" class="muted">No supporters yet.</td></tr>';
  $('#sup-blocks').innerHTML = b.blocks.length ? b.blocks.map((x) => `<tr>
      <td><span class="muted">${esc(x.email || x.uid || '')}</span>${x.note ? `<br><small>${esc(x.note)}</small>` : ''}</td>
      <td>${when(x.createdAt)}${x.createdBy ? `<br><small class="muted">${esc(x.createdBy)}</small>` : ''}</td>
      <td><button class="btn small" data-sup-unblock="${x.id}">Lift the block</button></td>
    </tr>`).join('') : '<tr><td colspan="3" class="muted">No one is blocked.</td></tr>';
};
const SUP_ASK = {
  refund: { title: 'Mark as refunded?', text: 'Use this after you refund the payment in the payment service. The badge and any extras for this payment stop now. The record stays here.', ok: 'Mark refunded' },
  chargeback: { title: 'Mark as a chargeback?', text: 'Use this when the payment service tells you about a dispute or chargeback. Every badge and extra this player has stops now, the records stay here for the dispute, and new payments from them add nothing until you lift the block. Download the dispute evidence to answer the payment service.', ok: 'Mark chargeback', danger: true, fields: [{ name: 'note', label: 'Dispute id or note (optional, for you)' }] },
  ended: { title: 'End this grant now?', text: 'The badge and any extras stop for this player. A payment service may add a new grant if they pay again.', ok: 'End now', danger: true },
};
$('#sup-form').onsubmit = async (e) => {
  e.preventDefault();
  const who = $('#sup-who').value.trim();
  const err = $('#sup-error');
  err.hidden = true;
  if (!who) { err.textContent = 'Give the player\'s email or player id.'; err.hidden = false; $('#sup-who').focus(); return; }
  const day = $('#sup-until').value;
  const body = { kind: $('#sup-kind').value, tier: Number($('#sup-tier').value), note: $('#sup-note').value.trim(), until: day ? new Date(`${day}T23:59:59`).getTime() : null, ...(who.includes('@') ? { email: who } : { uid: who }) };
  try {
    await api('supporters', { method: 'POST', body });
    $('#sup-form').reset();
    toast('Added. They see it the next time the game checks, within a few minutes.');
    show('supporters', { keepFocus: true });
  } catch (ex) { err.textContent = ex.message; err.hidden = false; }
};
$('#sup-rows').onclick = async (e) => {
  const ev = e.target.closest('button[data-sup-evidence]');
  if (ev) {
    await act(ev, async () => {
      const res = await fetch(`/admin/v1/supporters/${ev.dataset.supEvidence}/evidence`, { headers: { Authorization: `Bearer ${await bearer()}` } });
      if (!res.ok) throw new ApiError('evidence', `The download failed (${res.status}).`);
      const name = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'payment-evidence.txt';
      saveFile(await res.blob(), name);
    }, 'Download ready.');
    return;
  }
  const b = e.target.closest('button[data-sup-end]');
  if (!b) return;
  const reason = b.dataset.reason || 'ended';
  const v = await ask(SUP_ASK[reason]);
  if (!v) return;
  const done = { refund: 'Marked refunded.', chargeback: 'Marked as a chargeback. Their perks stopped and new payments are blocked.', ended: 'Ended.' }[reason];
  if (await act(b, () => api(`supporters/${b.dataset.supEnd}/remove`, { method: 'POST', body: { reason, note: (v.note || '').trim() } }), done)) show('supporters', { keepFocus: true });
};
$('#sup-blocks').onclick = async (e) => {
  const b = e.target.closest('button[data-sup-unblock]');
  if (!b) return;
  if (!(await ask({ title: 'Lift this block?', text: 'New payments from this player will add a badge and extras again. Do this once the dispute is settled in your favor or the player has paid it back.', ok: 'Lift the block' }))) return;
  if (await act(b, () => api(`supporters/blocks/${b.dataset.supUnblock}/remove`, { method: 'POST' }), 'Block lifted.')) show('supporters', { keepFocus: true });
};
views.connections = () => {
  renderSiteAccounts($('#acct-box'), { api, esc, when, toast, announce, ask, can });
  return renderConnections($('#connections-view'), { api, esc, when, toast, announce, ask });
};

$('#ann-form').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('#ann-text').value.trim();
  const err = $('#ann-error');
  err.hidden = true;
  if (text.length < 3) { err.textContent = 'Write at least 3 characters.'; err.hidden = false; $('#ann-text').focus(); return; }
  const start = $('#ann-start').value ? new Date($('#ann-start').value).getTime() : undefined;
  const end = $('#ann-end').value ? new Date($('#ann-end').value).getTime() : undefined;
  try {
    await api('announcements', { method: 'POST', body: { text, level: $('#ann-level').value, startsAt: start, endsAt: end } });
    $('#ann-form').reset();
    toast('Published. Players see it within about a minute.');
    show('communication', { keepFocus: true });
  } catch (ex) { err.textContent = ex.message; err.hidden = false; }
};
$('#ann-list').onclick = async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  if (b.dataset.act === 'delete' && !(await ask({ title: 'Delete this announcement?', ok: 'Delete', danger: true }))) return;
  if (await act(b, () => api(`announcements/${b.dataset.id}/${b.dataset.act}`, { method: 'POST' }), b.dataset.act === 'end' ? 'Ended.' : 'Deleted.')) show('communication', { keepFocus: true });
};


let auditBefore = null;
views.audit = async ({ more } = {}) => {
  const actor = $('#audit-actor').value.trim();
  const d = await api(`audit?actor=${encodeURIComponent(actor)}${more && auditBefore ? `&before=${auditBefore}` : ''}`);
  const rows = d.entries.map((x) => `<tr><td>${when(x.at)}</td><td>${esc(x.actor)} ${x.role ? `<span class="badge">${esc(x.role)}</span>` : ''}</td>
    <td>${esc(x.action)}${x.detail ? `<br><span class="muted">${esc(JSON.stringify(x.detail)).slice(0, 300)}</span>` : ''}</td><td>${x.target ? `<code>${esc(x.target)}</code>` : ''}</td>
    <td>${x.status < 300 ? '<span class="badge ok">Done</span>' : `<span class="badge bad">Refused ${x.status}</span>`}</td></tr>`).join('');
  if (more) $('#audit-rows').insertAdjacentHTML('beforeend', rows);
  else $('#audit-rows').innerHTML = rows || '<tr><td colspan="5" class="muted">Nothing logged yet.</td></tr>';
  auditBefore = d.entries.length ? d.entries[d.entries.length - 1].id : auditBefore;
  $('#audit-more').hidden = d.entries.length < 100;
};
let auditTimer;
$('#audit-actor').oninput = () => { clearTimeout(auditTimer); auditTimer = setTimeout(() => show('audit', { keepFocus: true }), 400); };
$('#audit-more').onclick = () => views.audit({ more: true }).catch((e) => toast(e.message));

const ARCHIVE_STATUS = { exported: ['warn', 'Made; email not confirmed'], sent: ['ok', 'Sent'], empty: ['ok', 'Nothing to archive'], off: ['', 'Switched off'], not_set_up: ['warn', 'Email not set up'], failed: ['bad', 'Failed'] };

views.backups = async () => {
  const d = await api('archive');
  const owner = can('owner');
  const yes = (ok, text) => `<span class="badge ${ok ? 'ok' : 'warn'}">${ok ? 'Done' : 'Not yet'}</span> ${text}`;
  const viaGitHub = d.route === 'github';
  const ready = d.setUp.binding && d.setUp.to;
  const mode = !d.emailOn ? 'Off. The daily cleanup removes old rows without a backup, as before.'
    : d.removeOn ? 'On. Each Monday the rows below are emailed, then removed.'
      : 'Email only. Each Monday the rows below are emailed and nothing is removed, so they pile up until removal is switched on.';
  const lastSent = d.runs.find((r) => r.status === 'sent' || r.status === 'empty');
  const pendingRows = d.plan.flatMap((p) => [[`<b>${esc(p.label)}</b><br><span class="muted">${esc(p.table)}${p.children.length ? ` + ${esc(p.children.join(', '))}` : ''}</span>`,
    `${p.keepDays} days`, esc(p.why), fmt([p.table, ...p.children].reduce((s, t) => s + (d.pending[t] || 0), 0))]]);
  const runs = d.runs.map((r) => {
    const [cls, label] = ARCHIVE_STATUS[r.status] || ['', r.status];
    const rows = Object.values(r.rows || {}).reduce((s, n) => s + n, 0);
    return [when(r.ranAt), esc(r.trigger === 'weekly' ? 'Weekly' : r.trigger), `<span class="badge ${cls}">${esc(label)}</span>${r.message ? `<br><span class="muted">${esc(r.message)}</span>` : ''}`,
      fmt(rows), bytes(r.bytes), r.removed ? 'Yes' : 'No'];
  });
  const route = viaGitHub
    ? `<p><b>Sent by:</b> the GitHub Action "Weekly archive email", from the game's Gmail account. Last sent: ${lastSent ? when(lastSent.ranAt) : 'not yet'}.</p>
      <p class="muted">It needs the repository secrets <code>FLG_ADMIN_TOKEN</code>, <code>GMAIL_USER</code>, <code>GMAIL_APP_PASSWORD</code> and <code>ARCHIVE_TO</code> (steps in <code>server/ARCHIVE.md</code>). To send now, run that workflow from the repository's Actions tab.</p>`
    : `<ul class="plain">
        <li>${yes(d.setUp.binding, 'Cloudflare Email Routing connected to the Worker (the <code>ARCHIVE_EMAIL</code> binding)')}</li>
        <li>${yes(d.setUp.to, 'Where it goes: the <code>ARCHIVE_TO</code> secret, a verified destination address')}</li>
      </ul>`;
  $('#backups-body').innerHTML = `<div class="card"><h2>Status</h2>
      <p><b>Weekly email:</b> ${esc(mode)} <a href="#settings">Change in Settings and switches</a> (group Backups).</p>
      <p><b>When:</b> ${esc(d.schedule)}.</p>
      ${route}
      ${owner ? `<div class="row">${viaGitHub ? '' : `<button class="btn primary" type="button" id="archive-send"${ready ? '' : ' disabled'}>Send the archive email now</button>`}
        <button class="btn" type="button" id="archive-download">Download the zip now</button></div>
        <p class="muted">Rows are removed only after an email is confirmed sent and both Backups switches are on. Downloading never removes anything.</p>` : ''}
    </div>
    <div class="card"><h2>What gets archived</h2>
      <p class="muted">Rows older than the number of days shown. "Waiting" is how many would go in the next archive.</p>
      ${table(['What', 'Kept in the database', 'Why the game does not need older rows', { label: 'Waiting', num: true }], pendingRows)}
      <h3>Personal data in the zip</h3><ul>${d.personalData.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    </div>
    <h2>Recent runs</h2>
    ${table(['When', 'Started by', 'Result', { label: 'Rows', num: true }, { label: 'Zip', num: true }, 'Removed'], runs, 'No runs yet.')}`;
};
$('#backups-body').onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'archive-send') {
    const ok = await ask({ title: 'Send the archive email now?', text: 'The zip goes to the ARCHIVE_TO address. Rows are removed afterwards only if both Backups switches are on.', ok: 'Send' });
    if (!ok) return;
    let r;
    if (await act(b, async () => { r = await api('archive/run', { method: 'POST', body: {} }); })) {
      toast(r.status === 'sent' ? `Sent${r.removed ? ' and removed' : ''}.` : (ARCHIVE_STATUS[r.status] || [, r.status])[1]);
      show('backups', { keepFocus: true });
    }
  }
  if (b.id === 'archive-download') {
    await act(b, async () => {
      const res = await fetch('/admin/v1/archive/download', { headers: { Authorization: `Bearer ${await bearer()}` } });
      if (!res.ok) throw new ApiError('download', `The download failed (${res.status}).`);
      const name = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'flg-archive.zip';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await res.blob());
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }, 'Downloaded. Nothing was removed.');
  }
};

views.admins = async () => {
  const d = await api('admins');
  const rows = [
    `<tr><td>${d.owner ? esc(d.owner) : '<i>Not set: add the OWNER_EMAIL secret</i>'}</td><td><span class="badge ok">owner</span></td><td><span class="badge ok">Always</span></td><td>–</td><td></td></tr>`,
    ...d.admins.map((a) => {
      // Admins and publishers always have Book Studio; the switch is for moderators and viewers.
      const fixed = a.role === 'admin' || a.role === 'publisher';
      const pub = fixed ? '<span class="badge ok">Always</span>'
        : `<label class="check"><input type="checkbox" data-publish-email="${esc(a.email)}"${a.publishing ? ' checked' : ''}> Can publish books</label>`;
      return `<tr><td>${esc(a.email)}</td><td><span class="badge">${esc(a.role)}</span></td><td>${pub}</td><td>${day(a.addedAt)} by ${esc(a.addedBy)}</td>
      <td><div class="actions"><button class="btn small danger" data-email="${esc(a.email)}">Remove</button></div></td></tr>`;
    }),
  ];
  $('#admin-rows').innerHTML = rows.join('');
  // Assistant keys (server/src/admin-keys.js).
  const k = await api('admin-keys');
  const STATE = { active: ['Working', 'ok'], ended: ['Ended', ''], revoked: ['Revoked', 'bad'] };
  $('#key-rows').innerHTML = k.keys.length ? k.keys.map((x) => {
    const [sw, cls] = STATE[x.state];
    return `<tr><td>${esc(x.name)} <span class="muted">…${esc(x.hint)}</span></td><td><span class="badge">${esc(x.role)}</span></td><td>${day(x.createdAt)} by ${esc(x.createdBy)}</td>
      <td>${day(x.expiresAt)}</td><td>${x.lastUsedAt ? when(x.lastUsedAt) : 'Never'}</td><td><span class="badge ${cls}">${sw}</span></td>
      <td>${x.state === 'active' ? `<div class="actions"><button class="btn small danger" type="button" data-key-revoke="${x.id}">Revoke</button></div>` : ''}</td></tr>`;
  }).join('') : '<tr><td colspan="7" class="muted">No keys yet.</td></tr>';
};
$('#key-form').onsubmit = async (e) => {
  e.preventDefault();
  let made;
  if (await act(e.submitter, async () => { made = await api('admin-keys', { method: 'POST', body: { name: $('#key-name').value.trim(), role: $('#key-role').value, days: Number($('#key-days').value) } }); }, 'Key made. Copy it now.')) {
    $('#key-value').textContent = made.key;
    $('#key-new').hidden = false;
    $('#key-copy').focus();
    show('admins', { keepFocus: true });
  }
};
$('#key-copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('#key-value').textContent); toast('Copied.'); announce('Copied.'); } catch (e) { toast('Select the key and copy it by hand.'); }
};
$('#key-hide').onclick = () => { $('#key-value').textContent = ''; $('#key-new').hidden = true; $('#key-name').focus(); };
$('#key-rows').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-key-revoke]');
  if (!b) return;
  if (!(await ask({ title: 'Revoke this key?', text: 'It stops working at once. Anything already done with it stays in the audit log.', ok: 'Revoke', danger: true }))) return;
  if (await act(b, () => api(`admin-keys/${b.dataset.keyRevoke}/revoke`, { method: 'POST' }), 'Revoked.')) show('admins', { keepFocus: true });
});
$('#admin-form').onsubmit = async (e) => {
  e.preventDefault();
  const email = $('#admin-email').value.trim();
  if (!email) { $('#admin-email').focus(); return; }
  const role = $('#admin-role').value;
  const done = role === 'publisher' ? `${email} can now use Book Studio. Send them ${location.origin}/admin/book-studio/ and have them sign in with a confirmed game account with that email.`
    : `${email} can now sign in. They must use a game account with that email, confirmed.`;
  if (await act(e.submitter, () => api('admins', { method: 'POST', body: { email, role, publishing: $('#admin-publishing').checked } }), done)) { $('#admin-form').reset(); show('admins', { keepFocus: true }); }
};
// Book Studio access for one moderator or viewer.
$('#admin-rows').addEventListener('change', async (e) => {
  const box = e.target.closest('input[data-publish-email]');
  if (!box) return;
  const email = box.dataset.publishEmail;
  box.disabled = true;
  try {
    await api('admins/publishing', { method: 'POST', body: { email, on: box.checked } });
    toast(box.checked ? `${email} can now publish books in Book Studio.` : `${email} can no longer publish books.`);
  } catch (err) { box.checked = !box.checked; toast(err.message); } finally { box.disabled = false; }
});
$('#admin-rows').onclick = async (e) => {
  const b = e.target.closest('button[data-email]');
  if (!b) return;
  if (!(await ask({ title: `Remove ${b.dataset.email}?`, text: 'They lose access within an hour, when their sign-in next refreshes, and right away for new requests.', ok: 'Remove', danger: true }))) return;
  if (await act(b, () => api('admins/remove', { method: 'POST', body: { email: b.dataset.email } }), 'Removed.')) show('admins', { keepFocus: true });
};

views.search = async () => {
  const d = await api('search');
  $('#search-refresh').hidden = !can('admin');
  $('#search-body').innerHTML = [['google', 'Google Search Console'], ['bing', 'Bing Webmaster Tools']].map(([key, title]) => searchSource(title, key, d.sources[key])).join('');
};
const SEARCH_SETUP = {
  google: 'Add the Worker secret <code>GSC_SERVICE_ACCOUNT</code> (a Google Cloud service account key that is a user on the Search Console property). Steps are in admin/README.md.',
  bing: 'Add the Worker secret <code>BING_WEBMASTER_KEY</code> (Bing Webmaster Tools, Settings, API access), and the same key as a GitHub repository secret so Bing can be fetched from GitHub. Steps are in admin/README.md.',
};
function searchSource(title, key, s) {
  const head = `<h2>${esc(title)}</h2>`;
  if (!s.connected && !s.data) return `<div class="card">${head}<p class="note">Not connected yet. ${SEARCH_SETUP[key]}</p></div>`;
  const status = s.retryAt
    ? `<p class="note">Bing asked us to slow down (it limits how often one internet address can ask, and our server shares its address with other sites). Nothing is wrong with the site. ${s.data ? `The numbers below are from ${when(s.fetchedAt)}. ` : ''}It will try again by itself ${s.retryAt > Date.now() ? `after ${when(s.retryAt)}` : 'within the hour'}, and the GitHub Action fetches Bing every 6 hours from an address Bing does not limit.</p>`
    : s.error
    ? `<p class="error">The last fetch (${when(s.triedAt)}) failed: ${esc(s.error)}${s.data ? ' The numbers below are from the last good fetch.' : ''}</p>`
    : s.fetchedAt ? `<p class="muted">Fetched ${when(s.fetchedAt)}${s.data?.via === 'github' ? ' (by the GitHub Action, which Bing does not limit)' : ''}. It refreshes by itself.</p>` : '<p class="muted">Not fetched yet: it refreshes by itself every night at 2 am Eastern (and catches up hourly if that fails), or press Refresh now.</p>';
  const x = s.data;
  if (!x) return `<div class="card">${head}${status}</div>`;
  const t = x.totals;
  const short = (u) => esc(String(u).replace(/^https?:\/\/(www\.)?thelogicgrid\.com/, '') || '/');
  const rows = (list, label, link) => table([{ label }, { label: 'Clicks', num: 1 }, { label: 'Impressions', num: 1 }, { label: 'CTR', num: 1 }, { label: 'Position', num: 1 }],
    list.map((r) => [link ? `<span title="${esc(r.key)}">${short(r.key)}</span>` : esc(r.key), fmt(r.clicks), fmt(r.impressions), r.ctr == null ? '–' : `${r.ctr}%`, r.position ?? '–']), 'No data yet.');
  const maps = x.sitemaps.length ? table([{ label: 'Sitemap' }, { label: 'Submitted' }, { label: 'Last read' }, { label: 'Pages', num: 1 }, { label: 'Indexed', num: 1 }, { label: 'Status' }],
    x.sitemaps.map((m) => [short(m.path), m.lastSubmitted ? when(Date.parse(m.lastSubmitted)) : '–', m.lastDownloaded ? when(Date.parse(m.lastDownloaded)) : '–', fmt(m.submitted), m.indexed == null ? '–' : fmt(m.indexed),
      m.errors ? `<span class="badge bad">${fmt(m.errors)} errors</span>` : m.pending ? '<span class="badge">Waiting</span>' : m.status ? esc(m.status) : '<span class="badge ok">OK</span>'])) : '<p class="muted">No sitemaps listed.</p>';
  const index = key === 'google'
    ? (x.home ? `<p>Home page: <span class="badge ${x.home.verdict === 'PASS' ? 'ok' : 'warn'}">${esc(x.home.coverage || x.home.verdict || 'Unknown')}</span>${x.home.lastCrawl ? ` · last crawled ${when(Date.parse(x.home.lastCrawl))}` : ''}</p>` : '')
    : (x.crawl ? `<p>Pages in Bing's index: <b>${fmt(x.crawl.inIndex)}</b> · crawled ${fmt(x.crawl.crawled)} on ${esc(x.crawl.date)}${x.crawl.errors ? ` · <span class="badge bad">${fmt(x.crawl.errors)} crawl errors</span>` : ''}</p>` : '');
  return `<div class="card">${head}${status}
    ${x.errors?.length ? `<p class="note">Some parts did not load: ${esc(x.errors.join(' · '))}</p>` : ''}
    <p class="muted">${esc(x.start)} to ${esc(x.end)}</p>
    <div class="tiles">${tile('Clicks', fmt(t.clicks))}${tile('Impressions', fmt(t.impressions))}${tile('Click rate', `${t.ctr ?? 0}%`)}${t.position != null ? tile('Average position', t.position) : ''}</div>
    <div class="charts">${bars('Clicks per day', x.byDay.map((r) => r.clicks), { labels: x.byDay.map((r) => r.date) })}${bars('Impressions per day', x.byDay.map((r) => r.impressions), { labels: x.byDay.map((r) => r.date) })}</div>
    <h3>Indexing and sitemaps</h3>${index}${maps}
    <h3>Top searches</h3>${rows(x.queries, 'Search')}
    <h3>Top pages</h3>${rows(x.pages, 'Page', true)}</div>`;
}
$('#search-refresh').onclick = async (e) => {
  if (await act(e.currentTarget, () => api('search/refresh', { method: 'POST' }), 'Fetched the latest numbers.')) show('search', { keepFocus: true });
};

$('#ov-days').onchange = () => { $('#dt-days').value = $('#ov-days').value; show('overview'); };
$('#vis-days').onchange = () => show('visitors');

// ---- Daily puzzles: preview the coming days and plan changes.
let dailyData = null;
views.daily = async () => {
  const d = dailyData = await api('daily');
  const plan = new Map(d.plan.map((p) => [p.date, p]));
  const theme = (id) => (d.themes.find((t) => t.id === id) || {}).name || id;
  const tier = (id) => (d.tiers.find((t) => t.id === id) || {}).name || id;
  const days = (d.upcoming && d.upcoming.days) || [];
  const built = d.upcoming ? `Preview from the site build of ${when(Date.parse(d.upcoming.built))}.` : '';
  const rows = days.map((u) => {
    const p = plan.get(u.date);
    const changed = p && (!u.planned || (p.updatedAt && Date.parse(d.upcoming.built) < p.updatedAt));
    const want = p ? [p.theme && theme(p.theme), p.difficulty && tier(p.difficulty), p.categories && `${p.categories} × ${p.items}`, p.reroll && `new story ${p.reroll}`].filter(Boolean).join(', ') : '';
    return `<tr><td><b>${esc(new Date(`${u.date}T12:00:00Z`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }))}</b></td>
      <td><b>${esc(u.title)}</b><br><span class="muted">${esc(u.opening)}</span>${p && p.note ? `<br><span class="badge">${esc(p.note)}</span>` : ''}${changed ? `<br><span class="badge warn">Changes after the next build</span>${want ? ` <span class="muted">(${esc(want)})</span>` : ''}` : p ? ' <span class="badge ok">Planned</span>' : ''}</td>
      <td>${esc(u.themeName)}</td><td>${esc(u.difficultyName)}</td><td class="num">${u.categories} × ${u.items}</td>
      <td>${can('admin') ? `<div class="row"><button class="btn small" data-plan="${esc(u.date)}">Change</button><button class="btn small" data-plan-new="${esc(u.date)}">New story</button>${p ? `<button class="btn small" data-plan-reset="${esc(u.date)}">Back to automatic</button>` : ''}</div>` : ''}</td></tr>`;
  }).join('');
  // Changes for days past the preview are listed too.
  const later = d.plan.filter((p) => !days.some((u) => u.date === p.date));
  $('#daily-body').innerHTML = `
    ${d.siteError ? `<p class="error">The preview could not be loaded: ${esc(d.siteError)}</p>` : `<p class="muted">${built}</p>`}
    ${days.length ? `<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Day (UTC)</th><th scope="col">Puzzle</th><th scope="col">Theme</th><th scope="col">Difficulty</th><th scope="col" class="num">Size</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
    ${later.length ? `<h2>Planned further ahead</h2>${table([{ label: 'Day' }, { label: 'Change' }, { label: 'Note' }, { label: '' }], later.map((p) => [esc(p.date), esc([p.theme && theme(p.theme), p.difficulty && tier(p.difficulty), p.categories && `${p.categories} × ${p.items}`, p.reroll && `new story ${p.reroll}`].filter(Boolean).join(', ') || 'automatic'), esc(p.note || ''), can('admin') ? `<button class="btn small" data-plan="${esc(p.date)}">Change</button> <button class="btn small" data-plan-reset="${esc(p.date)}">Back to automatic</button>` : '']), '', { csv: false })}` : ''}
    ${can('admin') ? `<form id="daily-other" class="row card" novalidate><div class="field"><label for="daily-date">Plan another day (up to ${d.aheadDays} days ahead)</label><input id="daily-date" type="date" min="${esc(d.today)}"></div><button class="btn" type="submit">Plan this day</button></form>` : ''}`;
};
function sizesFor(tierId) {
  const t = dailyData.tiers.find((x) => x.id === tierId);
  if (!t) return [];
  const out = [];
  for (let k = t.categories[0]; k <= t.categories[1]; k++) for (let n = t.items[0]; n <= t.items[1]; n++) out.push(`${k}x${n}`);
  return out;
}
async function planDay(date, button) {
  const p = dailyData.plan.find((x) => x.date === date) || {};
  const sizes = ['3x3', '3x4', '3x5', '4x4', '4x5', '5x5', '5x6', '6x6', '6x7', '6x8'];
  const v = await ask({
    title: `Plan ${new Date(`${date}T12:00:00Z`).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}`,
    text: 'Leave a choice on Automatic to keep that day\'s usual pick.',
    fields: [
      { name: 'theme', label: 'Theme', type: 'select', value: p.theme || '', options: [['', 'Automatic'], ...dailyData.themes.map((t) => [t.id, t.name])] },
      { name: 'difficulty', label: 'Difficulty', type: 'select', value: p.difficulty || '', options: [['', 'Automatic (by weekday)'], ...dailyData.tiers.map((t) => [t.id, t.name])] },
      { name: 'size', label: 'Size (categories × items)', type: 'select', value: p.categories ? `${p.categories}x${p.items}` : 'auto', options: [['auto', 'Automatic (the level\'s usual size)'], ...sizes.map((x) => [x, x.replace('x', ' × ')])] },
      { name: 'note', label: 'Note for other admins (optional)', value: p.note || '' },
    ],
    ok: 'Save the plan',
    check: (x) => {
      if (x.size !== 'auto' && x.difficulty && !sizesFor(x.difficulty).includes(x.size)) return `That size is outside ${dailyData.tiers.find((t) => t.id === x.difficulty).name}'s usual sizes (${sizesFor(x.difficulty).map((z) => z.replace('x', ' × ')).join(', ')}). It still works, but the puzzle may feel harder or easier than the level says. Choose Automatic or one of those sizes.`;
      return null;
    },
  });
  if (!v) return;
  if (await act(button, () => api(`daily/${date}`, { method: 'POST', body: v }), 'Saved. It shows after the next site build.')) show('daily', { keepFocus: true });
}
$('#daily-body').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.plan) planDay(b.dataset.plan, b);
  else if (b.dataset.planNew) {
    const date = b.dataset.planNew;
    const p = dailyData.plan.find((x) => x.date === date) || {};
    const body = { theme: p.theme || '', difficulty: p.difficulty || '', size: p.categories ? `${p.categories}x${p.items}` : 'auto', note: p.note || '', newStory: true };
    if (await act(b, () => api(`daily/${date}`, { method: 'POST', body }), 'A different story will be picked at the next site build.')) show('daily', { keepFocus: true });
  } else if (b.dataset.planReset) {
    if (await act(b, () => api(`daily/${b.dataset.planReset}/reset`, { method: 'POST', body: {} }), 'Back to automatic.')) show('daily', { keepFocus: true });
  }
});
$('#daily-body').addEventListener('submit', (e) => {
  if (e.target.id !== 'daily-other') return;
  e.preventDefault();
  const date = $('#daily-date').value;
  if (!date) { toast('Pick a day first.'); return; }
  planDay(date, e.target.querySelector('button'));
});

// ---- Characters (characters.js): the game's own cast and narrators.
views.characters = () => characterView({ api, esc, toast, announce, act, can, setCount });
views.media = () => mediaView({ api, esc, toast, announce, act, can, table });

// ---- Puzzle quality (quality.js): what to fix first, and the problem puzzles themselves.
const qualityHelpers = { api, esc, fmt, when, tile, table, can, act, ask, toast, announce, setCount };
views.quality = () => qualityView(qualityHelpers);
initQuality(qualityHelpers, (name, o) => show(name, o));
$('#q-days').onchange = () => show('quality');

// ---- Ratings and insights (ratings.js): stars after each solve, and what they say.
const ratingHelpers = { api, esc, fmt, when, tile, table, can, act, setCount };
views.ratings = () => ratingsView(ratingHelpers);
initRatings(ratingHelpers, (name, o) => show(name, o));

// ---- Marketing (marketing.js): campaigns, ads, media, tracked links and their numbers.
const marketingHelpers = { api, esc, fmt, when, tile, table, can, act, ask, toast, announce };
views.marketing = () => marketingView(marketingHelpers);
initMarketing(marketingHelpers, (name, o) => show(name, o));
const educatorHelpers = { api, esc, fmt, when, can, act, ask, setCount };
views.educators = () => educatorsView(educatorHelpers);
initEducators(educatorHelpers, (name, o) => show(name, o));
// ---- Amazon KDP (kdp.js): each book's KDP listing, checked against KDP's rules, and its sales.
const kdpHelpers = { api, esc, fmt, when, tile, bars, can, act, ask, toast };
views.kdp = (o) => kdpView(kdpHelpers, o);
initKdp(kdpHelpers, (name, o) => show(name, o));
// ---- Kindle editions (kindle.js): the interactive Kindle ebooks, built by the Kindle book Action.
views.kindle = () => kindleView(kdpHelpers);
initKindle(kdpHelpers);
// ---- Editions outside Amazon (channels.js): ebook stores, wide print, printable packs, game sites, Reddit, Microsoft Store.
for (const c of CHANNEL_IDS) views[`ed-${c}`] = (o) => channelView(kdpHelpers, c, o);
// ---- App keys for the Windows and Android apps (licenses.js).
const licenseHelpers = { api, esc, fmt, when, tile, act, ask, toast, setCount };
views.licenses = () => licensesView(licenseHelpers);
initLicenses(licenseHelpers, (name, o) => show(name, o));
views['edu-feedback'] = () => educatorFeedbackView(educatorHelpers);
// ---- Storyline submissions (story-submissions.js): the Storyline Submission Database.
const storyHelpers = { api, esc, fmt, when, can, act, ask, setCount, toast };
views['story-submissions'] = (o) => storySubmissionsView(storyHelpers, o);
initStorySubmissions(storyHelpers, (name, o) => show(name, o));
// ---- Puzzle submissions (puzzle-submissions.js): the same database, in four sections.
views['puzzle-submissions'] = () => puzzleSubmissionsView(storyHelpers);
initPuzzleSubmissions(storyHelpers, (name, o) => show(name, o));
// ---- Story beat pictures (beat-images.js): pictures the game shows with story beats.
const beatImageHelpers = { api, esc, when, can, act, ask, toast };
views['beat-images'] = () => beatImagesView(beatImageHelpers);
initBeatImages(beatImageHelpers, (name, o) => show(name, o));
initEducatorFeedback(educatorHelpers, (name, o) => show(name, o));
// ---- Badges (badges.js): special badges by hand and for milestones.
const badgeHelpers = { api, esc, fmt, when, day, table, can, act, ask, toast, announce };
views.badges = () => badgesView(badgeHelpers);
initBadges(badgeHelpers, (name, o) => show(name, o));

// ---- Books and covers (books.js): puzzle books to publish, from every game, and their covers.
const bookHelpers = { api, esc, fmt, when, can, ask, toast, announce };
views.books = () => booksView(bookHelpers);

// ---- Voice engine (voice-engine.js): Vox on the owner's computer, its learning, auto-tune and versions.
const voiceHelpers = { esc, fmt, when, tile, table, can, act, ask, toast, announce, api, bearer };
views['voice-engine'] = () => voiceEngineView(voiceHelpers);
initVoiceEngine(voiceHelpers);

// ---- Status (status.js): a live page of everything worth watching.
views.status = () => statusView();
initStatus({ api, esc, announce });

// ---- Analysis report (analysis.js): every number by topic, the market and what to build next.
const analysisHelpers = { api, esc, fmt, when, day, bytes, tile, table, bars, can, act, ask, toast, announce, setCount };
views.analysis = () => analysisView(analysisHelpers);
initAnalysis(analysisHelpers, (name, o) => show(name, o));
initTuning(analysisHelpers);

// ---- Puzzle emails (puzzle-mail.js): the weekly and special edition lists, sends and planner.
views.mail = () => puzzleMailView();
views.website = () => websiteView();

// ---- Passwords (vault.js): the owner's password manager, locked on this device.
const vaultHelpers = { api, esc, fmt, when, tile, act, ask, toast, announce };
views.vault = () => vaultView(vaultHelpers);
initVault(vaultHelpers);

// ---- Face ID and fingerprint (passkeys.js): this admin's devices.
views.signin = () => passkeysView();
initPasskeys({ api, esc, when, toast, act, ask, show, me: () => me, mode: () => session?.mode });
initPuzzleMail({ api, esc, fmt, when, tile, table, can, act, ask, toast, show });
initWebsite({ api, esc, when, table, can, act, ask, toast });
if (isEditorWindow) document.body.classList.add('web-editor-window');
initWebsiteEvents();

// ------------------------------------------------------------- navigation
const MIN_ROLE = { ...Object.fromEntries($$('#nav-list a').map((a) => [a.hash.slice(1), a.dataset.min])), details: 'viewer' };

// Dashboards: The Logic Grid (the app: players, sign-in, messages, website,
// marketing, keys, settings shared by every game), The Fantastical Logic Grid
// NINETIMESNINE and each grid-kit game, plus Passwords (owner only, one page
// with no section menu; #passwords also opens it). The menu shows the open dashboard's sections. Every
// address (#daily, #settings, ...) still works and opens its own dashboard.
const DASH_HOME = {
  main: 'overview', flg: 'fantastical', ntn: 'numberplace', cm: 'cagemath', sc: 'sumcross', pg: 'picturegrid',
  ml: 'moreorless', sk: 'skyline', sf: 'starfield', ll: 'loopline', ib: 'islandbridges', cw: 'crossword', vault: 'vault',
};
const dashOf = (view) => $(`#nav-list a[href="#${view}"]`)?.closest('li')?.dataset.dash;
function setDash(dash) {
  if (!DASH_HOME[dash]) return;
  $('#nav-list').dataset.current = dash;
  $$('#dash-switch [data-dash]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dash === dash)));
}
$('#dash-switch').onclick = (e) => {
  const b = e.target.closest('button[data-dash]');
  if (!b || $('#nav-list').dataset.current === b.dataset.dash) return;
  setDash(b.dataset.dash);
  location.hash = DASH_HOME[b.dataset.dash];
};

// Older links: the idea and problem inbox, error reports and announcements now live in Communication.
const ALIASES = { feedback: { type: 'idea' }, errors: { type: 'error' }, announcements: { tab: 'send' } };

async function show(route, { keepFocus = false } = {}) {
  // #players/<id> opens a player's page under the list.
  let [name, ...rest] = String(route || '').split('/');
  const arg = rest.length ? decodeURIComponent(rest.join('/')) : undefined;
  if (name === 'passwords') { name = 'vault'; history.replaceState(null, '', '#vault'); }
  const alias = ALIASES[name];
  if (alias) {
    if (alias.type) { $('input[name=comm-tab][value=inbox]').checked = true; $('#comm-type').value = alias.type; }
    if (alias.tab) $(`input[name=comm-tab][value=${alias.tab}]`).checked = true;
    history.replaceState(null, '', '#communication');
    name = 'communication';
  }
  // The website editor's own window (Website > Open in a new window) shows only the Website page.
  if (isEditorWindow) { name = 'website'; if (location.hash !== '#website') history.replaceState(null, '', `${location.search}#website`); }
  if (!views[name] || !can(MIN_ROLE[name])) name = 'overview';
  $$('[data-view]').forEach((s) => { s.hidden = s.dataset.view !== name; });
  // Details pages belong under Overview in the menu.
  const navName = name === 'details' ? 'overview' : name;
  setDash(dashOf(navName));
  $$('#nav-list a').forEach((a) => (a.hash === `#${navName}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  try { await views[name]({ arg }); } catch (e) {
    if (e.code === 'sign_in') return;
    const sec = $(`[data-view="${name}"]`);
    $('.load-error', sec)?.remove();
    sec.insertAdjacentHTML('beforeend', `<p class="error load-error">${esc(e.message)}</p>`);
  }
  if (!keepFocus && !arg) $(`[data-view="${name}"] h1`)?.focus?.();
}
$$('[data-view] h1').forEach((h) => h.setAttribute('tabindex', '-1'));
addEventListener('hashchange', () => { if (me) show(location.hash.slice(1)); });
// Home: back to the Overview from anywhere. Already on #overview there is no
// hashchange, so reload it and go back to the top here.
$('#home').onclick = (e) => {
  if (location.hash !== '#overview') return;
  e.preventDefault();
  scrollTo(0, 0);
  show('overview');
};

// ------------------------------------------------------------- sign-in
async function enter() {
  me = await api('me');
  // Book Studio is its own page. Publishers only ever go there; anyone else
  // with publishing access goes there when they signed in from its link.
  if (me.canPublish && (me.role === 'publisher' || location.hash === '#book-studio')) { location.replace('/admin/book-studio/'); return; }
  // Books and covers lives in Book Studio now (its Grid books tab).
  if (me.canPublish && location.hash === '#books') { location.replace('/admin/book-studio/#gridbooks'); return; }
  $('#login').hidden = true;
  $('#verify').hidden = true;
  $('#app').hidden = false;
  $('#who').hidden = false;
  $('#who-email').textContent = me.email;
  $('#who-role').textContent = me.role;
  $$('#nav-list a').forEach((a) => { a.parentElement.hidden = !can(a.dataset.min) || ('publish' in a.dataset && !me.canPublish); });
  $$('#dash-switch [data-min]').forEach((b) => { b.hidden = !can(b.dataset.min); });
  $$('main [data-min]').forEach((el) => { el.hidden = !can(el.dataset.min); });
  show(location.hash.slice(1) || 'overview');
  if (location.hash !== '#status') statusCount();
  offerPasskey();
  if (oauthBack) { const back = oauthBack; oauthBack = null; finishOAuth(back, { api, ask, esc, toast }); }
}

function signOut(message) {
  lockVault();
  // A passkey session also ends on the server, so its key is useless if copied.
  if (session?.mode === 'passkey') fetch('/admin/v1/session/end', { method: 'POST', headers: { Authorization: `Bearer ${session.key}` }, keepalive: true }).catch(() => {});
  const email = session?.email || me?.email;
  session = null;
  me = null;
  clearSession();
  $('#app').hidden = true;
  $('#who').hidden = true;
  $('#login').hidden = false;
  if (email && email.includes('@') && !$('#login-email').value) $('#login-email').value = email;
  if (message) { const err = $('#login-error'); err.textContent = message; err.hidden = false; }
  showPasskeyButton();
}

// "Sign in with Face ID or fingerprint" shows when this device has a passkey
// for the dashboard, or could have one (Face ID, a fingerprint reader or
// Windows Hello). Focus goes to it, so a locked phone opens with one tap.
async function showPasskeyButton() {
  const box = $('#passkey-signin-box');
  box.hidden = !passkeysSupported() || !(rememberedPasskey() || (await platformReady()));
  if (!$('#login').hidden) (box.hidden ? $('#login-email') : $('#passkey-signin')).focus();
}

async function tryEnter() {
  const err = $('#login-error');
  err.hidden = true;
  try { await enter(); } catch (e) {
    if (e.code === 'verify_email') {
      $('#verify-email').textContent = session.email || 'your email';
      $('#verify').hidden = false;
      $('#login').hidden = false;
      $('#verify-done').focus();
      return;
    }
    if (e.status === 401) return; // signOut() has said why
    if (e.code !== 'sign_in') { session = null; clearSession(); }
    err.textContent = e.message;
    err.hidden = false;
  }
}

$('#login-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = $('#login-error');
  err.hidden = true;
  const email = $('#login-email').value.trim();
  const password = $('#login-password').value;
  if (!email || !password) { err.textContent = 'Enter your email and password.'; err.hidden = false; return; }
  try {
    const d = await firebase('accounts:signInWithPassword', { email, password, returnSecureToken: true });
    lastActive = Date.now();
    session = { mode: 'firebase', email: d.email, idToken: d.idToken, refreshToken: d.refreshToken, exp: Date.now() + Number(d.expiresIn || 3600) * 1000, keep: $('#login-keep').checked };
    saveSession();
    $('#login-password').value = '';
    await tryEnter();
  } catch (ex) { err.textContent = ex.message; err.hidden = false; }
};
$('#passkey-signin').onclick = async (e) => {
  const err = $('#login-error');
  err.hidden = true;
  const b = e.currentTarget;
  b.disabled = true;
  try {
    const d = await passkeySignIn();
    lastActive = Date.now();
    session = { mode: 'passkey', key: d.token, email: d.email, exp: d.expiresAt, keep: $('#login-keep').checked };
    saveSession();
    await tryEnter();
  } catch (ex) {
    if (ex.code !== 'cancelled') { err.textContent = ex.message; err.hidden = false; }
    if (ex.code === 'unknown_passkey') showPasskeyButton();
  } finally { b.disabled = false; }
};
$('#token-form').onsubmit = async (e) => {
  e.preventDefault();
  const key = $('#token-input').value.trim();
  if (!key) return;
  lastActive = Date.now();
  session = { mode: 'token', key };
  saveSession();
  $('#token-input').value = '';
  await tryEnter();
};
$('#forgot').onclick = async () => {
  const email = $('#login-email').value.trim();
  if (!email) { $('#login-email').focus(); toast('Enter your email first.'); return; }
  try { await firebase('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email }); } catch (e) { if (e.code === 'not_set_up') { toast(e.message); return; } }
  toast('If that email has an account, a reset link is on its way.');
};
$('#verify-send').onclick = async (e) => {
  await act(e.currentTarget, async () => firebase('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await bearer() }), 'Link sent. Check your email.');
};
$('#verify-done').onclick = async (e) => {
  // A fresh ID token carries the confirmed flag.
  await act(e.currentTarget, async () => { await bearer(true); await tryEnter(); });
};
$('#sign-out').onclick = () => signOut();

// Activity keeps the dashboard open; the time is saved now and then so a
// reopened app knows how long it was away.
let savedSeen = 0;
for (const ev of ['pointerdown', 'keydown']) {
  addEventListener(ev, () => {
    lastActive = Date.now();
    if (session && lastActive - savedSeen > 30_000) { savedSeen = lastActive; saveSession(); }
  }, { passive: true });
}
const idleCheck = () => { if (session && Date.now() - lastActive > IDLE_MS) signOut(lockWords()); };
setInterval(idleCheck, 60_000);
// Back from another app: lock at once if the break was long, otherwise carry on.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') idleCheck(); });
addEventListener('pageshow', idleCheck);

// Pull down to refresh on a phone. The session is kept in storage, so a
// refresh keeps the admin signed in; typed text that is not saved yet is lost,
// so ask first.
initPullRefresh({
  beforeReload: () => {
    const unsaved = $$('#main textarea, #main input[type=text], #main input:not([type])').some((i) => i.value.trim() && i.value !== i.defaultValue);
    return !unsaved || confirm('Some text you typed is not saved yet. Refresh anyway?');
  },
});

session = loadSession();
if (session?.seen) lastActive = session.seen;
if (session && Date.now() - lastActive > IDLE_MS) signOut(lockWords());
else if (session) tryEnter();
else { $('#login').hidden = false; showPasskeyButton(); }

// ------------------------------------------------------------- install
// The dashboard installs as an app (manifest.webmanifest, sw.js). Chrome and
// Edge offer their install prompt through the header button; iPhone users add
// it from Safari's Share menu (steps on the sign-in page).
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' }).catch(() => {});
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); if (window.__FLG_ADMIN_DESKTOP__) return; installPrompt = e; $('#install').hidden = false; });
window.addEventListener('appinstalled', () => { installPrompt = null; $('#install').hidden = true; toast('Installed. Open Grid Admin from your home screen or apps.'); });
$('#install').onclick = async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  $('#install').hidden = true;
};
// The Windows app (desktop-admin/) opens this same page and marks itself with
// __FLG_ADMIN_DESKTOP__, so neither the download nor the install steps show there.
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone || window.__FLG_ADMIN_DESKTOP__;
if (installed) $('#phone-help').hidden = true;
$('#get-windows').hidden = installed || !/Windows/.test(navigator.userAgent);

// The copyright and trademark notice (web/js/legal.js, copied as game-legal.js).
if ($('#admin-legal')) $('#admin-legal').textContent = legalNotice();
