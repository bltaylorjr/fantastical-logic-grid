// Editions outside Amazon (admin > Editions, admin/channels.js): wide ebooks,
// game sites, printable packs, wide print, the Reddit daily game and the
// Microsoft Store. One listing per edition and store, checked against the
// rules in admin/channels-data.js, with its status in the store and what it
// earned each month. The stores have no API we can use for free, so nothing
// here changes a store; the owner types or pastes the listing in.
//
//   GET  /admin/v1/channels/:channel              that page's listings, totals and months
//   POST /admin/v1/channels/:channel              save { id?, store, status, link, isbn, listing }
//   POST /admin/v1/channels/:channel/:id/delete
//   POST /admin/v1/channels/:channel/:id/sales    { month: 'YYYY-MM', units, earned }
//   POST /admin/v1/channels/:channel/:id/sales/:month/delete
//   POST /admin/v1/channels/:channel/build        { inputs } starts the channel's build workflow
//                                                 (needs GITHUB_DISPATCH_TOKEN; files are emailed, never published)
import { CHANNELS, STORES, STATUSES, checkListing, earning } from '../../admin/channels-data.js';
import { watchListFindings } from './ip-scan.js';

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const text = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').slice(0, max);
const pick = (v, list, dflt) => (list.includes(v) ? v : dflt);
const newId = (now) => `ch-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const ID = /^ch-[\w-]{1,40}$/;
const MONTH = /^(20\d\d)-(0[1-9]|1[0-2])$/;
const CH = Object.keys(CHANNELS).join('|');
const REPO_API = 'https://api.github.com/repos/bltaylorjr/fantastical-logic-grid/actions/workflows';
// The inputs each build may take, and how each is cleaned.
const INPUTS = {
  volume: (v) => String(Math.min(99, Math.max(1, Math.round(Number(v)) || 1))),
  theme: (v) => clean(v, 60).replace(/[^\w -]/g, ''),
  count: (v) => String(Math.min(100, Math.max(5, Math.round(Number(v)) || 25))),
  level: (v) => pick(String(v), ['easy', 'medium', 'hard', 'expert', 'mixed'], 'mixed'),
  price: (v) => (Math.round(Math.max(0, Math.min(99, Number(v) || 0)) * 100) / 100).toFixed(2),
  book: (v) => pick(String(v), ['casebook-1', 'christmas'], 'casebook-1'),
  printer: (v) => pick(String(v), ['ingram', 'bn', 'all'], 'all'),
};

export function checkChannelListing(channel, body) {
  const c = CHANNELS[channel];
  const l = body.listing && typeof body.listing === 'object' ? body.listing : {};
  const title = clean(l.title, 300);
  if (title.length < 2) return { error: 'Give the listing a title.' };
  const store = pick(body.store, Object.keys(STORES).filter((s) => STORES[s].channel === channel), null);
  if (!store) return { error: 'Choose the store.' };
  let link = clean(body.link, 500);
  if (link && !/^https:\/\/[^\s"'<>]+$/.test(link)) return { error: 'The store link must start with https://.' };
  const isbn = clean(body.isbn, 20).replace(/[\s-]/g, '');
  if (isbn && !/^(97[89])?\d{9}[\dX]$/.test(isbn)) return { error: 'An ISBN is 10 or 13 digits.' };
  const num = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, Number(v) || 0)) * 100) / 100;
  const listing = {
    title, subtitle: clean(l.subtitle, 300), author: clean(l.author, 120), series: clean(l.series, 200),
    description: text(l.description, 12000),
    keywords: Array.from({ length: Math.max(c.limits.keywords, 0) }, (_, i) => clean(l.keywords?.[i], 80)),
    categories: clean(l.categories, 400),
    price: num(l.price, 0, 1000),
    printCost: num(l.printCost, 0, 100), discount: num(l.discount, 0, 0.7),
    ownerOk: !!l.ownerOk,
    steps: Object.fromEntries(Object.entries(l.steps || {}).slice(0, 30).filter(([k]) => /^\d{1,2}$/.test(k)).map(([k, v]) => [k, !!v])),
    notes: text(l.notes, 4000),
  };
  if (!l.discount && l.discount !== 0) delete listing.discount;
  return { value: { store, status: pick(body.status, Object.keys(STATUSES), 'planning'), link, isbn, listing } };
}

function review(channel, store, listing) {
  const rules = checkListing(channel, store, listing);
  const findings = watchListFindings([['Title', listing.title], ['Subtitle', listing.subtitle], ['Description', listing.description],
    ...listing.keywords.map((k, i) => [`Keyword ${i + 1}`, k])]);
  const perSale = CHANNELS[channel].price ? earning(store, listing.price, listing) : null;
  return { ...rules, findings, perSale, ready: rules.ready && !findings.some((f) => f.serious) };
}

const rowOut = (r) => ({
  id: r.id, channel: r.channel, store: r.store, status: r.status, title: r.title, link: r.link, isbn: r.isbn,
  listing: JSON.parse(r.listing || '{}'), liveAt: r.live_at, createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at,
  units: r.units ?? 0, earnedCents: r.earned_cents ?? 0, lastMonth: r.last_month ?? null,
});

export async function startBuild(env, channel, raw, fetcher = fetch) {
  const b = CHANNELS[channel]?.build;
  if (!b?.workflow) return { ok: false, why: 'This edition has nothing to build.' };
  if (b.waiting) return { ok: false, why: b.waiting };
  if (!env.GITHUB_DISPATCH_TOKEN) return { ok: false, why: 'GITHUB_DISPATCH_TOKEN is not set (Connections and setup > GitHub dispatch).' };
  const inputs = {};
  for (const k of b.inputs || []) if (raw?.[k] != null && raw[k] !== '') inputs[k] = INPUTS[k](raw[k]);
  try {
    const res = await fetcher(`${REPO_API}/${b.workflow}/dispatches`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'flg-api', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs }),
    });
    return res.ok ? { ok: true, inputs } : { ok: false, why: `GitHub said ${res.status}.` };
  } catch (e) { return { ok: false, why: 'GitHub could not be reached.' }; }
}

export function channelRoutes(Refusal) {
  const getRow = async (env, channel, id) => {
    const r = await env.DB.prepare('SELECT * FROM channel_listings WHERE id = ?1 AND channel = ?2').bind(id, channel).first();
    if (!r) throw new Refusal(404, 'gone', 'That listing is gone.');
    return r;
  };
  return [
    ['GET', new RegExp(`^channels/(${CH})$`), 'viewer', 'channels.view', async ({ env, params: [channel] }) => {
      const { results } = await env.DB.prepare(`SELECT k.*, COALESCE(SUM(s.units), 0) AS units, COALESCE(SUM(s.earned_cents), 0) AS earned_cents, MAX(s.month) AS last_month
        FROM channel_listings k LEFT JOIN channel_sales s ON s.listing_id = k.id WHERE k.channel = ?1 GROUP BY k.id ORDER BY k.updated_at DESC`).bind(channel).all();
      const months = await env.DB.prepare(`SELECT s.month, SUM(s.units) AS units, SUM(s.earned_cents) AS earned_cents FROM channel_sales s
        JOIN channel_listings k ON k.id = s.listing_id WHERE k.channel = ?1 GROUP BY s.month ORDER BY s.month DESC LIMIT 24`).bind(channel).all();
      const listings = results.map((r) => { const o = rowOut(r); const rv = review(channel, o.store, o.listing); return { ...o, ready: rv.ready, problems: rv.problems.length, perSale: rv.perSale }; });
      return { body: { listings, months: months.results.reverse(), canBuild: !!env.GITHUB_DISPATCH_TOKEN }, quiet: true };
    }],
    ['GET', new RegExp(`^channels/(${CH})/(ch-[\\w-]{1,40})$`), 'viewer', 'channels.one', async ({ env, params: [channel, id] }) => {
      const r = await getRow(env, channel, id);
      const o = rowOut(r);
      const { results } = await env.DB.prepare('SELECT month, units, earned_cents FROM channel_sales WHERE listing_id = ?1 ORDER BY month DESC').bind(id).all();
      return { body: { listing: o, sales: results, review: review(channel, o.store, o.listing) }, quiet: true };
    }],
    ['POST', new RegExp(`^channels/(${CH})$`), 'admin', 'channels.save', async ({ env, params: [channel], body, who, now }) => {
      const c = checkChannelListing(channel, body || {});
      if (c.error) throw new Refusal(400, 'bad_listing', c.error);
      const v = c.value;
      let id = typeof body.id === 'string' && ID.test(body.id) ? body.id : null;
      const json = JSON.stringify(v.listing);
      if (id) {
        const old = await getRow(env, channel, id);
        const liveAt = v.status === 'live' ? old.live_at || now : old.live_at;
        await env.DB.prepare('UPDATE channel_listings SET store = ?2, status = ?3, title = ?4, link = ?5, isbn = ?6, listing = ?7, live_at = ?8, updated_at = ?9 WHERE id = ?1')
          .bind(id, v.store, v.status, v.listing.title, v.link, v.isbn, json, liveAt, now).run();
      } else {
        id = newId(now);
        await env.DB.prepare('INSERT INTO channel_listings (id, channel, store, status, title, link, isbn, listing, live_at, created_by, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)')
          .bind(id, channel, v.store, v.status, v.listing.title, v.link, v.isbn, json, v.status === 'live' ? now : null, who.actor, now).run();
      }
      return { body: { ok: true, id }, target: id, detail: { channel, store: v.store, status: v.status } };
    }, { maxBody: 40_000 }],
    ['POST', new RegExp(`^channels/(${CH})/(ch-[\\w-]{1,40})/delete$`), 'admin', 'channels.delete', async ({ env, params: [channel, id] }) => {
      await getRow(env, channel, id);
      await env.DB.batch([env.DB.prepare('DELETE FROM channel_sales WHERE listing_id = ?1').bind(id), env.DB.prepare('DELETE FROM channel_listings WHERE id = ?1').bind(id)]);
      return { body: { ok: true }, target: id };
    }],
    ['POST', new RegExp(`^channels/(${CH})/(ch-[\\w-]{1,40})/sales$`), 'admin', 'channels.sales', async ({ env, params: [channel, id], body, now }) => {
      await getRow(env, channel, id);
      const month = String(body?.month || '');
      if (!MONTH.test(month)) throw new Refusal(400, 'bad_month', 'Choose the month.');
      if (month > new Date(now).toISOString().slice(0, 7)) throw new Refusal(400, 'bad_month', 'That month has not happened yet.');
      const units = Math.round(Number(body.units));
      if (!Number.isFinite(units) || units < 0 || units > 10_000_000) throw new Refusal(400, 'bad_units', 'Sales or plays must be 0 or more.');
      const earned = Number(body.earned);
      if (!Number.isFinite(earned) || Math.abs(earned) > 10_000_000) throw new Refusal(400, 'bad_earned', 'Enter what it earned in dollars, like 12.40.');
      await env.DB.prepare(`INSERT INTO channel_sales (listing_id, month, units, earned_cents, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
        ON CONFLICT (listing_id, month) DO UPDATE SET units = ?3, earned_cents = ?4, updated_at = ?5`).bind(id, month, units, Math.round(earned * 100), now).run();
      return { body: { ok: true }, target: id, detail: { month, units } };
    }],
    ['POST', new RegExp(`^channels/(${CH})/(ch-[\\w-]{1,40})/sales/(20\\d\\d-\\d\\d)/delete$`), 'admin', 'channels.sales-delete', async ({ env, params: [channel, id, month] }) => {
      await getRow(env, channel, id);
      await env.DB.prepare('DELETE FROM channel_sales WHERE listing_id = ?1 AND month = ?2').bind(id, month).run();
      return { body: { ok: true }, target: id };
    }],
    ['POST', new RegExp(`^channels/(${CH})/build$`), 'admin', 'channels.build', async ({ env, params: [channel], body }) => {
      const r = await startBuild(env, channel, body?.inputs || {});
      if (!r.ok) throw new Refusal(409, 'no_build', r.why);
      return { body: { ok: true, inputs: r.inputs }, target: channel, detail: r.inputs };
    }],
  ];
}
