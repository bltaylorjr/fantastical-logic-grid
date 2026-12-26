// Marketing: every campaign and ad, the media they use, tracked links, and
// what each link brought in.
//
//   POST /v1/m                          one anonymous event from the game: a visit
//                                       from a campaign link or another site, and
//                                       later plays, solves, returns within a week,
//                                       installs and Windows downloads from that
//                                       visit (web/js/campaign.js); the website's own pages
//                                       count visits the same way (web/js/page-visit.js).
//                                       Educator requests, confirmed school emails and
//                                       packages sent are counted by the Worker
//                                       (educators.js, SERVER_EVENTS), never from here
//   GET  /admin/v1/marketing?days=      campaigns, ads, media and their numbers (viewer)
//   POST /admin/v1/marketing/campaigns  add or change a campaign (admin)
//   POST /admin/v1/marketing/campaigns/:id/delete   with its ads (admin)
//   POST /admin/v1/marketing/ads        add or change an ad (admin)
//   POST /admin/v1/marketing/ads/:id/delete
//   POST /admin/v1/marketing/media      add or change a media entry (admin)
//   POST /admin/v1/marketing/media/:id/delete
//   GET  /admin/v1/export/marketing.csv  the numbers as a spreadsheet (admin)
//
// Privacy: an event is a count in campaign_stats for one day, campaign,
// source, medium, ad, event and platform. Nothing about the player, device or
// address is kept, so numbers can never be tied to a person. Codes the
// dashboard does not know are counted as '(other)' or 'other', so nobody can
// fill the table with made-up names.
import { alert } from './alerts.js';
import { json, readText, TooLarge } from './http.js';
import { SEEDS } from './marketing-seed.js';
import { getSettings, checkSetting, saveSetting } from './settings.js';
import { publicLinks } from './site-repo.js';
import { NETWORKS, DEFAULT_LINKS, BAD_LINKS } from '../../web/js/social.js';

const DAY = 24 * 3600_000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
// The poster works in Eastern time (scripts/marketing-post.py), so "today" for
// Post now and Launch is the day in New York.
const easternDay = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const POSTER_URL = 'https://api.github.com/repos/bltaylorjr/fantastical-logic-grid/actions/workflows/marketing-post.yml/dispatches';

// Starts the poster now for these ads (the GITHUB_DISPATCH_TOKEN Worker secret).
// Without the secret they wait for the next 10:07 am run.
async function startPoster(env, day, ids) {
  if (!env.GITHUB_DISPATCH_TOKEN || !ids.length) return false;
  try {
    const res = await fetch(POSTER_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'flg-api', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs: { mode: 'post', day, ads: ids.join(',') } }),
    });
    return res.ok;
  } catch (e) { return false; }
}
// Sent by the game (POST /v1/m).
export const CLIENT_EVENTS = ['visit', 'play', 'solve', 'return', 'install', 'download', 'support'];
// Counted by the Worker itself, never accepted from /v1/m: an educator's
// package request, the school address confirmed, and the package emailed
// (educators.js), for the campaign the educator came from.
export const SERVER_EVENTS = ['edu_request', 'edu_confirm', 'edu_sent'];
export const EVENTS = [...CLIENT_EVENTS, ...SERVER_EVENTS];
export const MEDIUMS = ['social', 'video', 'forum', 'community', 'directory', 'store', 'email', 'referral', 'search', 'print', 'qr', 'other'];
export const CAMPAIGN_STATUS = ['draft', 'active', 'paused', 'ended'];
export const AD_STATUS = ['draft', 'approved', 'posted', 'removed'];
export const MEDIA_KINDS = ['video', 'image', 'text', 'other'];
const PLATFORMS = new Set(['web', 'desktop', 'android', 'ios']);
// Sources the game names from the page a visitor came from (campaign.js),
// always accepted. Ads add their own channels.
export const KNOWN_SOURCES = ['portal', 'google', 'bing', 'duckduckgo', 'yahoo', 'ecosia', 'brave', 'reddit', 'facebook', 'instagram', 'x', 'threads', 'bluesky', 'mastodon',
  'youtube', 'tiktok', 'pinterest', 'linkedin', 'discord', 'itch', 'producthunt', 'hackernews', 'indiehackers', 'alternativeto', 'microsoftstore', 'github', 'quora', 'email', 'other'];
const SLUG = /^[a-z0-9][a-z0-9_-]{0,39}$/;
// A page on the website, optionally with simple settings such as ?play=now
// (the game opens a quick Easy puzzle straight away).
const LANDING = /^\/[\w\-./]{0,100}(\?[\w-]+=[\w-]*(&[\w-]+=[\w-]*){0,4})?$/;
export const DEFAULT_LANDING = '/?play=now';
const CODES_CACHE_MS = 300_000;
let codes = null; // { at, campaigns: Map(code -> Set(content)), sources: Set }

const slug = (v) => String(v ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const dateOrNull = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);

async function knownCodes(env, now = Date.now()) {
  if (codes && now - codes.at < CODES_CACHE_MS) return codes;
  // Starter campaigns count from the first visit, even before anyone opens the dashboard.
  await applySeeds(env, now);
  const { results } = await env.DB.prepare('SELECT c.code, a.channel, a.content FROM campaigns c LEFT JOIN campaign_ads a ON a.campaign_id = c.id').all();
  const campaigns = new Map();
  const sources = new Set(KNOWN_SOURCES);
  for (const r of results) {
    if (!campaigns.has(r.code)) campaigns.set(r.code, new Set());
    if (r.content) campaigns.get(r.code).add(r.content);
    if (r.channel) sources.add(r.channel);
  }
  codes = { at: now, campaigns, sources };
  return codes;
}
const forgetCodes = () => { codes = null; };

// Turns what the game sent into one stats row, or null if it is not an event.
export function cleanEvent(body, known, allowed = CLIENT_EVENTS) {
  const event = allowed.includes(body?.e) ? body.e : null;
  if (!event) return null;
  let campaign = slug(body.c);
  let content = slug(body.k);
  if (!campaign) { campaign = '(none)'; content = ''; } else if (!known.campaigns.has(campaign)) { campaign = '(other)'; content = ''; } else if (content && !known.campaigns.get(campaign).has(content)) content = 'other';
  const s = slug(body.s);
  const source = s && known.sources.has(s) ? s : 'other';
  const medium = MEDIUMS.includes(body.m) ? body.m : (campaign === '(none)' ? 'referral' : 'other');
  const platform = PLATFORMS.has(body.p) ? body.p : 'web';
  return { campaign, source, medium, content, event, platform };
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Returns a Response for POST /v1/m, or null for anything else.
// The link-in-bio page (thelogicgrid.com/links/, scripts/seo.mjs) lists the
// newest posts from the sites whose captions cannot hold a clickable link,
// each with its own tracked link, so a visit from the bio counts for the post
// that sent it. Only what is already public: titles, tracked links, post links.
export const BIO_CHANNELS = ['instagram', 'tiktok', 'youtube', 'pinterest'];
export async function bioLinks(env, limit = 6) {
  const site = env.SITE_URL || 'https://thelogicgrid.com';
  const marks = BIO_CHANNELS.map((_, i) => `?${i + 2}`).join(', ');
  const { results } = await env.DB.prepare(`SELECT a.channel, a.medium, a.content, a.title, a.landing, a.post_url AS postUrl, a.posted_at AS postedAt, c.code
    FROM campaign_ads a JOIN campaigns c ON c.id = a.campaign_id
    WHERE a.status = 'posted' AND a.channel IN (${marks}) ORDER BY a.posted_at DESC, a.id DESC LIMIT ?1`).bind(limit, ...BIO_CHANNELS).all();
  return results.map((a) => ({
    // Ad titles read "Instagram Reel: launch"; the page shows the part after the colon.
    title: ((t) => t.charAt(0).toUpperCase() + t.slice(1))(String(a.title || '').replace(/^[^:]{0,40}:\s*/, '')) || 'Our latest post',
    channel: a.channel, link: trackedLink(site, a, a.code), postUrl: a.postUrl || null, postedAt: a.postedAt,
  }));
}

export async function handleMarketing(req, env, url) {
  if (url.pathname === '/v1/links' && req.method === 'GET') {
    return json(req, env, { links: await bioLinks(env) }, 200, { 'Cache-Control': 'public, max-age=300' });
  }
  if (url.pathname !== '/v1/m' || req.method !== 'POST') return null;
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  if (env.LIMIT_AUTHLESS && !(await env.LIMIT_AUTHLESS.limit({ key: (await sha256(`flg-m|${ip}`)).slice(0, 32) })).success) return json(req, env, { error: 'slow_down' }, 429, { 'Retry-After': '60' });
  let body;
  try { body = JSON.parse(await readText(req, 1_000)); } catch (e) { return json(req, env, { error: e instanceof TooLarge ? 'too_large' : 'bad_request' }, e instanceof TooLarge ? 413 : 400); }
  const row = cleanEvent(body, await knownCodes(env));
  if (!row) return json(req, env, { error: 'bad_request' }, 400);
  await addCount(env, row);
  return json(req, env, { ok: true });
}

function addCount(env, row, now = Date.now()) {
  return env.DB.prepare(`INSERT INTO campaign_stats (day, campaign, source, medium, content, event, platform, n) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1)
    ON CONFLICT (day, campaign, source, medium, content, event, platform) DO UPDATE SET n = n + 1`)
    .bind(isoDay(now), row.campaign, row.source, row.medium, row.content, row.event, row.platform).run();
}

// The campaign tags a form sent with its own request ({ c, s, m, k } from
// campaign.js attribution()), cleaned like a game event so only known codes
// are kept. Returns null when the visitor came from no campaign or site.
export async function cleanTags(env, tags) {
  if (!tags || typeof tags !== 'object' || !(tags.c || tags.s)) return null;
  const row = cleanEvent({ ...tags, e: 'edu_request', p: 'web' }, await knownCodes(env), SERVER_EVENTS);
  return row && { c: row.campaign, s: row.source, m: row.medium, k: row.content };
}

// One server-side event (SERVER_EVENTS) for tags from cleanTags(), stored as JSON.
export async function countServerEvent(env, event, tags, now = Date.now()) {
  if (!SERVER_EVENTS.includes(event)) return;
  let t = tags;
  if (typeof t === 'string') { try { t = JSON.parse(t); } catch (e) { return; } }
  if (!t || typeof t !== 'object' || !t.c) return;
  await addCount(env, { campaign: String(t.c).slice(0, 40), source: String(t.s || 'other').slice(0, 40), medium: MEDIUMS.includes(t.m) ? t.m : 'other', content: String(t.k || '').slice(0, 40), event, platform: 'web' }, now);
}

// ------------------------------------------------------------- starter campaigns
// Each seed is added once. Media are matched by their url, so a seed can
// point its ads at media by key.
export async function applySeeds(env, now = Date.now()) {
  const done = new Set((await env.DB.prepare('SELECT id FROM marketing_seeds').all()).results.map((r) => r.id));
  let added = 0;
  for (const seed of SEEDS) {
    if (done.has(seed.id)) continue;
    const mediaIds = {};
    for (const [key, m] of Object.entries(seed.media || {})) {
      const have = await env.DB.prepare('SELECT id FROM marketing_media WHERE url = ?1').bind(m.url).first();
      mediaIds[key] = have ? have.id : (await env.DB.prepare(`INSERT INTO marketing_media (title, kind, url, preview, size, notes, created_by, created_at)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'starter plan', ?7) RETURNING id`).bind(m.title, m.kind, m.url, m.preview || null, m.size || '', m.notes || '', now).first()).id;
    }
    const c = seed.campaign;
    const exists = await env.DB.prepare('SELECT id FROM campaigns WHERE code = ?1').bind(c.code).first();
    if (!exists) {
      const { id } = await env.DB.prepare(`INSERT INTO campaigns (code, name, goal, notes, status, starts, ends, created_by, created_at, updated_at)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'starter plan', ?8, ?8) RETURNING id`).bind(c.code, c.name, c.goal || '', c.notes || '', c.status || 'draft', c.starts || null, c.ends || null, now).first();
      const stmts = (seed.ads || []).map((a) => env.DB.prepare(`INSERT INTO campaign_ads (campaign_id, channel, medium, content, title, body, media, landing, status, where_to, notes, post_on, created_by, created_at, updated_at)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?12, ?9, ?10, ?13, 'starter plan', ?11, ?11)`)
        .bind(id, a.channel, a.medium, a.content, a.title, a.body, JSON.stringify((a.media || []).map((k) => mediaIds[k]).filter(Boolean)), a.landing || DEFAULT_LANDING, a.where || '', a.notes || '', now, AD_STATUS.includes(seed.adStatus) ? seed.adStatus : 'draft', a.postOn || null));
      if (stmts.length) await env.DB.batch(stmts);
    }
    await env.DB.prepare('INSERT OR IGNORE INTO marketing_seeds (id, at) VALUES (?1, ?2)').bind(seed.id, now).run();
    added++;
  }
  if (added) forgetCodes();
  return added;
}

// ------------------------------------------------------------- links
export function trackedLink(site, ad, code) {
  const base = String(site || 'https://thelogicgrid.com').replace(/\/+$/, '');
  const [path, query] = LANDING.test(ad.landing || '') ? ad.landing.split('?') : ['/', ''];
  const q = new URLSearchParams(query || '');
  q.set('utm_source', ad.channel);
  q.set('utm_medium', ad.medium);
  q.set('utm_campaign', code);
  if (ad.content) q.set('utm_content', ad.content);
  return `${base}${path}?${q}`;
}

// ------------------------------------------------------------- numbers
const blank = () => Object.fromEntries(EVENTS.map((e) => [e, 0]));
function add(map, key, extra, event, n) {
  if (!map.has(key)) map.set(key, { ...extra, ...blank() });
  map.get(key)[event] += n;
}

export async function overview(env, days, now = Date.now()) {
  await applySeeds(env, now);
  const since = isoDay(now - (days - 1) * DAY);
  const [campaigns, ads, media, stats] = await Promise.all([
    env.DB.prepare('SELECT id, code, name, goal, notes, status, starts, ends, created_by AS createdBy, created_at AS createdAt, updated_at AS updatedAt FROM campaigns ORDER BY created_at DESC').all(),
    env.DB.prepare(`SELECT id, campaign_id AS campaignId, channel, medium, content, title, body, media, landing, status, where_to AS "where", post_url AS postUrl, posted_at AS postedAt, notes,
      post_on AS postOn, auto_note AS autoNote, created_at AS createdAt, updated_at AS updatedAt FROM campaign_ads ORDER BY campaign_id, channel, id`).all(),
    env.DB.prepare('SELECT id, title, kind, url, preview, size, notes, created_at AS createdAt FROM marketing_media ORDER BY id').all(),
    env.DB.prepare('SELECT day, campaign, source, medium, content, event, platform, SUM(n) AS n FROM campaign_stats WHERE day >= ?1 GROUP BY day, campaign, source, medium, content, event, platform').bind(since).all(),
  ]);
  const byCode = new Map(campaigns.results.map((c) => [c.code, c]));
  const byCampaign = new Map(), bySource = new Map(), byAd = new Map(), byDay = new Map(), byPlatform = new Map();
  const totals = blank();
  for (const r of stats.results) {
    totals[r.event] += r.n;
    add(byCampaign, r.campaign, { campaign: r.campaign, name: byCode.get(r.campaign)?.name || (r.campaign === '(none)' ? 'No campaign (links from other sites)' : 'Unknown campaign codes') }, r.event, r.n);
    add(bySource, `${r.source}|${r.medium}`, { source: r.source, medium: r.medium }, r.event, r.n);
    add(byAd, `${r.campaign}|${r.source}|${r.content}`, { campaign: r.campaign, source: r.source, content: r.content }, r.event, r.n);
    add(byDay, r.day, { day: r.day }, r.event, r.n);
    add(byPlatform, r.platform, { platform: r.platform }, r.event, r.n);
  }
  const trend = [];
  for (let t = now - (days - 1) * DAY; isoDay(t) <= isoDay(now); t += DAY) trend.push(byDay.get(isoDay(t)) || { day: isoDay(t), ...blank() });
  const sorted = (m) => [...m.values()].sort((a, b) => b.visit - a.visit || b.solve - a.solve);
  const site = env.SITE_URL || 'https://thelogicgrid.com';
  const codeOf = new Map(campaigns.results.map((c) => [c.id, c.code]));
  const adStats = new Map([...byAd.values()].map((s) => [`${s.campaign}|${s.source}|${s.content}`, s]));
  return {
    since, days, site, events: EVENTS, mediums: MEDIUMS, campaignStatus: CAMPAIGN_STATUS, adStatus: AD_STATUS, mediaKinds: MEDIA_KINDS, sources: KNOWN_SOURCES,
    totals, trend,
    byCampaign: sorted(byCampaign), bySource: sorted(bySource), byPlatform: sorted(byPlatform),
    campaigns: campaigns.results,
    ads: ads.results.map((a) => {
      const code = codeOf.get(a.campaignId);
      const s = adStats.get(`${code}|${a.channel}|${a.content}`);
      return { ...a, media: JSON.parse(a.media || '[]'), link: trackedLink(site, a, code), stats: s ? Object.fromEntries(EVENTS.map((e) => [e, s[e]])) : blank() };
    }),
    media: media.results.map((m) => ({ ...m, url: publicLinks(m.url, env) })),
  };
}

// Approved ads of active campaigns whose posting day has come, ready to post:
// the words with the tracked link filled in, and the files they use.
export async function due(env, day, now = Date.now()) {
  await applySeeds(env, now);
  const settings = await getSettings(env, now);
  const site = env.SITE_URL || 'https://thelogicgrid.com';
  const [ads, media] = await Promise.all([
    env.DB.prepare(`SELECT a.id, a.channel, a.medium, a.content, a.title, a.body, a.media, a.landing, a.where_to AS "where", a.notes, a.post_on AS postOn, a.auto_note AS autoNote, c.code
      FROM campaign_ads a JOIN campaigns c ON c.id = a.campaign_id
      WHERE a.status = 'approved' AND c.status = 'active' AND a.post_on IS NOT NULL AND a.post_on <= ?1 ORDER BY a.post_on, a.id`).bind(day).all(),
    env.DB.prepare('SELECT id, title, kind, url FROM marketing_media').all(),
  ]);
  const files = new Map(media.results.map((m) => [m.id, m]));
  return {
    day, autopost: settings.marketing_autopost !== false, reminders: settings.marketing_reminders !== false,
    ads: ads.results.map((a) => {
      const link = trackedLink(site, a, a.code);
      const { body, media: ids, code, ...rest } = a;
      return { ...rest, campaign: code, link, words: String(body || '').replaceAll('{link}', link), media: JSON.parse(ids || '[]').map((id) => files.get(id)).filter(Boolean) };
    }),
  };
}

export async function statsCsv(env, now = Date.now()) {
  const { results } = await env.DB.prepare('SELECT day, campaign, source, medium, content, event, platform, n FROM campaign_stats ORDER BY day, campaign, source, content, event').all();
  const cell = (v) => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; };
  const q = (v) => `"${cell(v).replace(/"/g, '""')}"`;
  return ['day,campaign,source,medium,ad,event,platform,count', ...results.map((r) => [r.day, r.campaign, r.source, r.medium, r.content, r.event, r.platform, r.n].map(q).join(','))].join('\r\n');
}

// ------------------------------------------------------------- admin routes
function checkUrl(v, Refusal, what) {
  const s = str(v, 500);
  if (!s) return '';
  let u;
  try { u = new URL(s); } catch (e) { throw new Refusal(400, 'bad_url', `${what} must be a full web address (https://…).`); }
  if (u.protocol !== 'https:') throw new Refusal(400, 'bad_url', `${what} must start with https://.`);
  return u.toString();
}

// Networks whose footer link was never set (no saved setting and no built-in
// default), so the autopilot may fill them in.
export async function unsetNetworks(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings WHERE key LIKE 'social\\_%' ESCAPE '\\'").all();
  // A saved link known to be wrong (BAD_LINKS) counts as not set, so the autopilot replaces it.
  const saved = new Set(results.filter((r) => !BAD_LINKS.has(String(r.value || '').replace(/\/+$/, ''))).map((r) => r.key));
  return NETWORKS.map((n) => n.id).filter((id) => !saved.has(`social_${id}`) && !DEFAULT_LINKS[id]);
}

export function marketingRoutes(Refusal) {
  const daysParam = (url) => Math.min(365, Math.max(1, Number(url.searchParams.get('days')) || 30));
  return [
    ['GET', /^marketing$/, 'viewer', 'marketing.view', async ({ env, url, now }) => ({ body: await overview(env, daysParam(url), now) })],
    ['GET', /^export\/marketing\.csv$/, 'admin', 'marketing.export', async ({ env, now }) => ({ file: await statsCsv(env, now), type: 'text/csv; charset=utf-8', name: `logic-grid-marketing-${isoDay(now)}.csv` })],

    ['POST', /^marketing\/campaigns$/, 'admin', 'marketing.campaign', async ({ env, body, who, now }) => {
      const name = str(body.name, 120);
      if (name.length < 2) throw new Refusal(400, 'bad_name', 'Give the campaign a name.');
      const code = slug(body.code || name);
      if (!SLUG.test(code)) throw new Refusal(400, 'bad_code', 'The link code needs letters or numbers (a-z, 0-9, - and _).');
      const status = CAMPAIGN_STATUS.includes(body.status) ? body.status : 'draft';
      const starts = dateOrNull(body.starts), ends = dateOrNull(body.ends);
      if (starts && ends && ends < starts) throw new Refusal(400, 'bad_dates', 'The end date must be after the start.');
      const id = Number(body.id) || null;
      const clash = await env.DB.prepare('SELECT id FROM campaigns WHERE code = ?1').bind(code).first();
      if (clash && clash.id !== id) throw new Refusal(409, 'code_taken', 'Another campaign already uses that link code.');
      let out;
      if (id) {
        const old = await env.DB.prepare('SELECT code FROM campaigns WHERE id = ?1').bind(id).first();
        if (!old) throw new Refusal(404, 'gone', 'That campaign is gone.');
        await env.DB.prepare('UPDATE campaigns SET code = ?2, name = ?3, goal = ?4, notes = ?5, status = ?6, starts = ?7, ends = ?8, updated_at = ?9 WHERE id = ?1')
          .bind(id, code, name, str(body.goal, 500), str(body.notes, 2000), status, starts, ends, now).run();
        out = { body: { id, code }, target: id, detail: { name, status, ...(old.code !== code ? { code: { from: old.code, to: code } } : {}) } };
      } else {
        const r = await env.DB.prepare(`INSERT INTO campaigns (code, name, goal, notes, status, starts, ends, created_by, created_at, updated_at)
          VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9) RETURNING id`).bind(code, name, str(body.goal, 500), str(body.notes, 2000), status, starts, ends, who.actor, now).first();
        out = { body: { id: r.id, code }, target: r.id, detail: { name, code, status } };
      }
      forgetCodes();
      return out;
    }],
    ['POST', /^marketing\/campaigns\/(\d+)\/delete$/, 'admin', 'marketing.campaign_delete', async ({ env, params: [id], body }) => {
      const c = await env.DB.prepare('SELECT code, name FROM campaigns WHERE id = ?1').bind(Number(id)).first();
      if (!c) throw new Refusal(404, 'gone', 'That campaign is gone.');
      if (body.confirm !== c.code) throw new Refusal(400, 'confirm', 'Type the campaign link code to confirm.');
      await env.DB.batch([
        env.DB.prepare('DELETE FROM campaign_ads WHERE campaign_id = ?1').bind(Number(id)),
        env.DB.prepare('DELETE FROM campaigns WHERE id = ?1').bind(Number(id)),
      ]);
      forgetCodes();
      return { body: { ok: true }, target: id, detail: { name: c.name, code: c.code } };
    }],

    ['POST', /^marketing\/ads$/, 'admin', 'marketing.ad', async ({ env, body, who, now }) => {
      const campaignId = Number(body.campaignId);
      if (!(await env.DB.prepare('SELECT id FROM campaigns WHERE id = ?1').bind(campaignId).first())) throw new Refusal(400, 'no_campaign', 'Choose a campaign.');
      const title = str(body.title, 200);
      if (title.length < 2) throw new Refusal(400, 'bad_title', 'Give the ad a short title.');
      const channel = slug(body.channel);
      if (!SLUG.test(channel)) throw new Refusal(400, 'bad_channel', 'Name the channel (for example reddit or facebook).');
      const content = slug(body.content || title);
      const medium = MEDIUMS.includes(body.medium) ? body.medium : 'social';
      const status = AD_STATUS.includes(body.status) ? body.status : 'draft';
      const landing = body.landing == null || body.landing === '' ? DEFAULT_LANDING : LANDING.test(String(body.landing)) && !/utm_/.test(body.landing) ? String(body.landing) : null;
      if (!landing) throw new Refusal(400, 'bad_landing', 'The page must start with / (for example /?play=now or /daily/).');
      const media = (Array.isArray(body.media) ? body.media : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 20);
      const postUrl = checkUrl(body.postUrl, Refusal, 'The post link') || null;
      const text = str(body.body, 5000), where = str(body.where, 500), notes = str(body.notes, 2000);
      const postOn = body.postOn ? String(body.postOn) : null;
      if (postOn && !DAY_RE.test(postOn)) throw new Refusal(400, 'bad_day', 'The posting day must be a date (YYYY-MM-DD).');
      const id = Number(body.id) || null;
      let out;
      if (id) {
        const old = await env.DB.prepare('SELECT status, posted_at FROM campaign_ads WHERE id = ?1').bind(id).first();
        if (!old) throw new Refusal(404, 'gone', 'That ad is gone.');
        const postedAt = status === 'posted' ? (old.posted_at || now) : old.posted_at;
        await env.DB.prepare(`UPDATE campaign_ads SET campaign_id = ?2, channel = ?3, medium = ?4, content = ?5, title = ?6, body = ?7, media = ?8, landing = ?9, status = ?10,
          where_to = ?11, post_url = ?12, posted_at = ?13, notes = ?14, updated_at = ?15, post_on = ?16 WHERE id = ?1`)
          .bind(id, campaignId, channel, medium, content, title, text, JSON.stringify(media), landing, status, where, postUrl, postedAt, notes, now, postOn).run();
        out = { body: { id }, target: id, detail: { title, channel, status, ...(old.status !== status ? { from: old.status } : {}) } };
      } else {
        const r = await env.DB.prepare(`INSERT INTO campaign_ads (campaign_id, channel, medium, content, title, body, media, landing, status, where_to, post_url, posted_at, notes, created_by, created_at, updated_at, post_on)
          VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15, ?16) RETURNING id`)
          .bind(campaignId, channel, medium, content, title, text, JSON.stringify(media), landing, status, where, postUrl, status === 'posted' ? now : null, notes, who.actor, now, postOn).first();
        // Ads the marketing autopilot writes (with the break-glass key) wait for approval.
        if (status === 'draft' && who.role === 'owner' && !who.uid) await alert(env, null, { category: 'approvals', instant: false, title: 'New ads to approve', body: `"${title}" for ${channel} is waiting in Marketing.`, link: 'marketing', dedupe: `ads-${new Date(now).toISOString().slice(0, 10)}` });
        out = { body: { id: r.id }, target: r.id, detail: { title, channel, status } };
      }
      forgetCodes();
      return out;
    }],
    ['POST', /^marketing\/ads\/(\d+)\/delete$/, 'admin', 'marketing.ad_delete', async ({ env, params: [id] }) => {
      const r = await env.DB.prepare('DELETE FROM campaign_ads WHERE id = ?1').bind(Number(id)).run();
      if (!r.meta.changes) throw new Refusal(404, 'gone', 'That ad is gone.');
      forgetCodes();
      return { body: { ok: true }, target: id };
    }],

    // The automatic poster (scripts/marketing-post.py, a daily GitHub Action):
    // the approved ads due by a day, with their words, link and files ready,
    // and where it reports each result.
    ['GET', /^marketing\/due$/, 'admin', 'marketing.due', async ({ env, url, now }) => {
      const day = DAY_RE.test(url.searchParams.get('day') || '') ? url.searchParams.get('day') : isoDay(now);
      return { body: await due(env, day, now) };
    }],
    ['POST', /^marketing\/ads\/(\d+)\/auto$/, 'admin', 'marketing.ad_auto', async ({ env, body, now, params: [id] }) => {
      const ad = await env.DB.prepare('SELECT id, status, title FROM campaign_ads WHERE id = ?1').bind(Number(id)).first();
      if (!ad) throw new Refusal(404, 'gone', 'That ad is gone.');
      const note = str(body.note, 300);
      if (body.ok) {
        if (ad.status !== 'approved') throw new Refusal(409, 'not_approved', 'Only approved ads are posted automatically.');
        const postUrl = checkUrl(body.postUrl, Refusal, 'The post link') || null;
        await env.DB.prepare("UPDATE campaign_ads SET status = 'posted', post_url = ?2, posted_at = ?3, auto_note = ?4, updated_at = ?3 WHERE id = ?1")
          .bind(ad.id, postUrl, now, note || 'Posted automatically').run();
        return { body: { ok: true }, target: ad.id, detail: { title: ad.title, posted: 'automatically' } };
      }
      await env.DB.prepare('UPDATE campaign_ads SET auto_note = ?2, updated_at = ?3 WHERE id = ?1').bind(ad.id, note || 'Automatic posting failed', now).run();
      return { body: { ok: true }, target: ad.id, detail: { title: ad.title, note } };
    }],

    // Footer links fill themselves in: the poster (scripts/marketing-post.py)
    // asks which networks have no footer link yet, looks up each connected
    // account's profile and sends the links back. Only networks the owner has
    // never set are filled, so a link changed or cleared in admin > Settings
    // and switches > Social links stays as the owner left it.
    ['GET', /^marketing\/profiles$/, 'admin', 'marketing.profiles', async ({ env }) => ({ body: { missing: await unsetNetworks(env) } })],
    ['POST', /^marketing\/profiles$/, 'admin', 'marketing.profiles_add', async ({ env, body }) => {
      const missing = new Set(await unsetNetworks(env));
      const links = body && typeof body.links === 'object' && body.links ? body.links : {};
      const added = [];
      for (const [id, link] of Object.entries(links)) {
        if (!missing.has(id) || typeof link !== 'string' || !link) continue;
        const r = checkSetting(`social_${id}`, link);
        if (r.error || !r.value) continue;
        await saveSetting(env, `social_${id}`, r.value, 'autopilot');
        added.push({ id, url: r.value });
      }
      return { body: { added }, detail: added.length ? { added: added.map((a) => a.id) } : undefined };
    }],

    // Post now: one approved ad goes out within a couple of minutes instead of on its posting day.
    ['POST', /^marketing\/ads\/(\d+)\/post-now$/, 'admin', 'marketing.ad_post_now', async ({ env, params: [id], now }) => {
      const ad = await env.DB.prepare('SELECT a.id, a.status, a.title, c.status AS campaign FROM campaign_ads a JOIN campaigns c ON c.id = a.campaign_id WHERE a.id = ?1').bind(Number(id)).first();
      if (!ad) throw new Refusal(404, 'gone', 'That ad is gone.');
      if (ad.status !== 'approved') throw new Refusal(409, 'not_approved', ad.status === 'posted' ? 'This ad is already posted.' : 'Approve the ad first (Edit > Status: Approved).');
      if (ad.campaign !== 'active') throw new Refusal(409, 'not_active', 'Its campaign is not running yet. Use Launch campaign, or set the campaign to Active.');
      const day = easternDay(now);
      await env.DB.prepare("UPDATE campaign_ads SET post_on = ?2, auto_note = 'Posting now…', updated_at = ?3 WHERE id = ?1").bind(ad.id, day, now).run();
      const started = await startPoster(env, day, [ad.id]);
      return { body: { ok: true, started, day }, target: ad.id, detail: { title: ad.title, started } };
    }],
    // Launch campaign: the campaign goes Active, and its approved ads that are
    // due (or have no day yet) are posted now. Later ads keep their days;
    // drafts still wait for approval.
    ['POST', /^marketing\/campaigns\/(\d+)\/launch$/, 'admin', 'marketing.campaign_launch', async ({ env, params: [id], now }) => {
      const c = await env.DB.prepare('SELECT id, name, status, starts FROM campaigns WHERE id = ?1').bind(Number(id)).first();
      if (!c) throw new Refusal(404, 'gone', 'That campaign is gone.');
      if (c.status === 'ended') throw new Refusal(409, 'ended', 'This campaign has ended. Edit it and set it to Active to run it again.');
      const day = easternDay(now);
      await env.DB.prepare("UPDATE campaigns SET status = 'active', starts = COALESCE(starts, ?2), updated_at = ?3 WHERE id = ?1").bind(c.id, day, now).run();
      const { results } = await env.DB.prepare("SELECT id FROM campaign_ads WHERE campaign_id = ?1 AND status = 'approved' AND (post_on IS NULL OR post_on <= ?2)").bind(c.id, day).all();
      const ids = results.map((r) => r.id);
      if (ids.length) {
        await env.DB.prepare(`UPDATE campaign_ads SET post_on = ?1, auto_note = 'Posting now…', updated_at = ?2 WHERE id IN (${ids.map(() => '?').join(',')})`).bind(day, now, ...ids).run();
      }
      const counts = (await env.DB.prepare("SELECT SUM(status = 'draft') AS drafts, SUM(status = 'approved' AND post_on > ?2) AS later FROM campaign_ads WHERE campaign_id = ?1").bind(c.id, day).first()) || {};
      const started = await startPoster(env, day, ids);
      return { body: { ok: true, started, day, now: ids.length, later: counts.later || 0, drafts: counts.drafts || 0 }, target: c.id, detail: { name: c.name, posting: ids.length, started } };
    }],

    ['POST', /^marketing\/media$/, 'admin', 'marketing.media', async ({ env, body, who, now }) => {
      const title = str(body.title, 200);
      if (title.length < 2) throw new Refusal(400, 'bad_title', 'Give the file a name.');
      const url = checkUrl(body.url, Refusal, 'The link');
      if (!url) throw new Refusal(400, 'bad_url', 'Add the link where the file can be seen or downloaded.');
      const kind = MEDIA_KINDS.includes(body.kind) ? body.kind : 'other';
      const id = Number(body.id) || null;
      if (id) {
        const r = await env.DB.prepare('UPDATE marketing_media SET title = ?2, kind = ?3, url = ?4, size = ?5, notes = ?6 WHERE id = ?1').bind(id, title, kind, url, str(body.size, 60), str(body.notes, 1000)).run();
        if (!r.meta.changes) throw new Refusal(404, 'gone', 'That file is gone.');
        return { body: { id }, target: id, detail: { title } };
      }
      const r = await env.DB.prepare(`INSERT INTO marketing_media (title, kind, url, size, notes, created_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) RETURNING id`)
        .bind(title, kind, url, str(body.size, 60), str(body.notes, 1000), who.actor, now).first();
      return { body: { id: r.id }, target: r.id, detail: { title, url } };
    }],
    ['POST', /^marketing\/media\/(\d+)\/delete$/, 'admin', 'marketing.media_delete', async ({ env, params: [id] }) => {
      const r = await env.DB.prepare('DELETE FROM marketing_media WHERE id = ?1').bind(Number(id)).run();
      if (!r.meta.changes) throw new Refusal(404, 'gone', 'That file is gone.');
      return { body: { ok: true }, target: id };
    }],
  ];
}
