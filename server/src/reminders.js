// Daily case reminders for players: an opt-in push, once a day, at the hour
// the player picked in their own time zone ("Case #42 is ready"). Free: the
// browser's own push service delivers it, signed with the same VAPID keys as
// the owner's alerts (alerts.js, webpush.js). No account, name or email is
// kept, only the browser's push address, and a player can stop it any time.
//
//   GET  /v1/reminders/key            { publicKey } for the browser to subscribe
//   POST /v1/reminders                { endpoint, p256dh, auth, hour, tz } turn on or change
//   POST /v1/reminders/stop           { endpoint } turn off
//
// The hourly cron (index.js, "23 * * * *") sends what is due: devices whose
// local hour has reached their chosen hour and that have not had today's
// reminder. A run sends at most reminders_per_run (Cloudflare's free plan
// allows 50 outside calls a run), so any left over go the next hour.
import { json, readText } from './http.js';
import { getSettings } from './settings.js';
import { pushHostAllowed, vapidKeys } from './alerts.js';
import { sendPush } from './webpush.js';

const ROUTE = /^\/v1\/reminders(?:\/(key|stop))?$/;
const CASE_START = Date.parse('2026-10-25T00:00:00Z');
const SITE = 'https://thelogicgrid.com';

// The player's local day and hour in their time zone.
export function localNow(tz, now = Date.now()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(now)).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}
export const validTz = (tz) => {
  if (typeof tz !== 'string' || tz.length > 64 || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch (e) { return false; }
};
// Today's case number on US Eastern time, like the website's daily puzzle.
export function caseNumber(now = Date.now()) {
  const d = localNow('America/New_York', now).day;
  return Math.round((Date.parse(`${d}T00:00:00Z`) - CASE_START) / 86400_000) + 1;
}
// Due: the chosen hour has come today, and today's reminder has not gone.
// Never after 10 pm, so a backlog is not sent late at night.
export const due = (row, now = Date.now()) => {
  const t = localNow(row.tz, now);
  return t.hour >= row.hour && t.hour < 22 && row.last_day !== t.day;
};

export async function handleReminders(req, env, url) {
  const m = url.pathname.match(ROUTE);
  if (!m) return null;
  const fail = (error, status = 400) => json(req, env, { error }, status);
  const s = await getSettings(env);
  if (!s.daily_reminders_enabled) return fail('off', 403);
  if (m[1] === 'key') {
    if (req.method !== 'GET') return fail('not_found', 404);
    const keys = await vapidKeys(env);
    return json(req, env, { publicKey: keys.publicKey }, 200, { 'Cache-Control': 'public, max-age=3600' });
  }
  if (req.method !== 'POST') return fail('not_found', 404);
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  if (env.LIMIT_AUTHLESS && !(await env.LIMIT_AUTHLESS.limit({ key: ip })).success) return fail('slow_down', 429);
  let b;
  try { b = JSON.parse(await readText(req, 2_000)); } catch (e) { return fail('bad_request'); }
  const endpoint = String(b?.endpoint || '');
  if (endpoint.length > 1000 || !pushHostAllowed(endpoint)) return fail('bad_device');
  if (m[1] === 'stop') {
    await env.DB.prepare('DELETE FROM reminder_devices WHERE endpoint = ?1').bind(endpoint).run();
    return json(req, env, { ok: true });
  }
  const hour = Number(b.hour);
  if (!Number.isInteger(hour) || hour < 0 || hour > 21) return fail('bad_hour');
  if (!validTz(b.tz)) return fail('bad_tz');
  if (!/^[\w-]{80,100}$/.test(String(b.p256dh)) || !/^[\w-]{16,32}$/.test(String(b.auth))) return fail('bad_device');
  const known = await env.DB.prepare('SELECT 1 FROM reminder_devices WHERE endpoint = ?1').bind(endpoint).first();
  if (!known) {
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM reminder_devices').first();
    if (n >= s.reminders_max_devices) return fail('full', 503);
  }
  await env.DB.prepare(`INSERT INTO reminder_devices (endpoint, p256dh, auth, hour, tz, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
    ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, hour = ?4, tz = ?5, last_error = NULL`)
    .bind(endpoint, String(b.p256dh), String(b.auth), hour, b.tz, Date.now()).run();
  return json(req, env, { ok: true });
}

// The message: today's case number, the streak nudge, and where a tap goes.
export const message = (now = Date.now()) => ({
  title: `Case #${caseNumber(now)} is ready`,
  body: 'A brand new mystery is waiting. Solve it to keep your streak going.',
  url: `${SITE}/fantastical/?play=daily`,
  tag: 'flg-daily-case',
});

// Send the reminders that are due. Never throws.
export async function sendReminders(env, { now = Date.now() } = {}) {
  const out = { sent: 0, failed: 0, removed: 0 };
  try {
    const s = await getSettings(env);
    if (!s.daily_reminders_enabled) return out;
    const { results } = await env.DB.prepare('SELECT id, endpoint, p256dh, auth, hour, tz, last_day FROM reminder_devices ORDER BY COALESCE(last_day, \'\'), id LIMIT 2000').all();
    const todo = results.filter((r) => validTz(r.tz) && due(r, now)).slice(0, s.reminders_per_run);
    if (!todo.length) return out;
    const keys = await vapidKeys(env);
    const payload = message(now);
    const subject = `mailto:${String(env.OWNER_EMAIL || 'support@thelogicgrid.com').trim()}`;
    for (const r of todo) {
      const day = localNow(r.tz, now).day;
      try {
        const res = await sendPush(r, payload, keys, subject, { ttl: 6 * 3600 });
        if (res.gone) { await env.DB.prepare('DELETE FROM reminder_devices WHERE id = ?1').bind(r.id).run(); out.removed++; continue; }
        await env.DB.prepare('UPDATE reminder_devices SET last_day = ?2, last_error = ?3 WHERE id = ?1').bind(r.id, day, res.ok ? null : `status ${res.status}`).run();
        if (res.ok) out.sent++; else out.failed++;
      } catch (e) {
        out.failed++;
        await env.DB.prepare('UPDATE reminder_devices SET last_day = ?2, last_error = ?3 WHERE id = ?1').bind(r.id, day, String(e.message).slice(0, 120)).run();
      }
    }
  } catch (e) { console.error('reminders', e); }
  return out;
}
