// Daily case reminders for players (reminders.js): run with `npm test` in server/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { b64u, fromB64u } from '../src/webpush.js';
import { due, localNow, caseNumber, validTz } from '../src/reminders.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://thelogicgrid.com';
const sent = [];
let mf;
let db;

before(async () => {
  mf = new Miniflare({
    modules: true,
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    modulesRoot: join(root, '..'),
    scriptPath: join(root, 'src/index.js'),
    compatibilityDate: '2026-08-01',
    d1Databases: ['DB'],
    outboundService: async (req) => { sent.push(req.url); return new Response('{}', { status: req.url.includes('gone') ? 410 : 201 }); },
    bindings: { FIREBASE_PROJECT_ID: 'flg-test', ALLOWED_ORIGINS: ORIGIN },
  });
  db = await mf.getD1Database('DB');
  for (const f of readdirSync(join(root, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(root, 'migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
});
after(() => mf.dispose());

const call = async (path, body) => {
  const r = await mf.dispatchFetch(`https://api.test${path}`, {
    method: body === undefined ? 'GET' : 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' }, body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};
const device = async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return { p256dh: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) };
};

test('the game gets the push key', async () => {
  const r = await call('/v1/reminders/key');
  assert.equal(r.status, 200);
  assert.equal(fromB64u(r.body.publicKey).length, 65);
});

test('only real push services, real time zones and daytime hours are accepted', async () => {
  const keys = await device();
  assert.equal((await call('/v1/reminders', { endpoint: 'https://evil.example.com/x', ...keys, hour: 9, tz: 'America/New_York' })).body.error, 'bad_device');
  assert.equal((await call('/v1/reminders', { endpoint: 'https://fcm.googleapis.com/fcm/send/a1', ...keys, hour: 23, tz: 'America/New_York' })).body.error, 'bad_hour');
  assert.equal((await call('/v1/reminders', { endpoint: 'https://fcm.googleapis.com/fcm/send/a1', ...keys, hour: 9, tz: 'Mars/Olympus' })).body.error, 'bad_tz');
  assert.equal((await call('/v1/reminders', { endpoint: 'https://fcm.googleapis.com/fcm/send/a1', p256dh: 'x', auth: 'y', hour: 9, tz: 'UTC' })).body.error, 'bad_device');
});

test('turning a reminder on, changing it and turning it off', async () => {
  const keys = await device();
  const endpoint = 'https://web.push.apple.com/abc';
  assert.equal((await call('/v1/reminders', { endpoint, ...keys, hour: 8, tz: 'America/Chicago' })).status, 200);
  assert.equal((await call('/v1/reminders', { endpoint, ...keys, hour: 18, tz: 'America/Chicago' })).status, 200);
  const row = await db.prepare('SELECT hour, tz FROM reminder_devices WHERE endpoint = ?1').bind(endpoint).first();
  assert.deepEqual({ ...row }, { hour: 18, tz: 'America/Chicago' });
  assert.equal((await call('/v1/reminders/stop', { endpoint })).status, 200);
  assert.equal(await db.prepare('SELECT 1 FROM reminder_devices WHERE endpoint = ?1').bind(endpoint).first(), null);
});

test('a reminder is due once a day, from the chosen hour, never late at night', () => {
  const at = Date.parse('2026-12-02T14:30:00Z'); // 9:30 am in New York
  assert.equal(localNow('America/New_York', at).hour, 9);
  assert.equal(due({ hour: 9, tz: 'America/New_York', last_day: null }, at), true);
  assert.equal(due({ hour: 10, tz: 'America/New_York', last_day: null }, at), false);
  assert.equal(due({ hour: 9, tz: 'America/New_York', last_day: '2026-12-02' }, at), false);
  assert.equal(due({ hour: 9, tz: 'Asia/Tokyo', last_day: null }, at), false); // 23:30 in Tokyo
  assert.equal(caseNumber(Date.parse('2026-10-25T12:00:00Z')), 1);
  assert.equal(validTz('Europe/London') && !validTz('../etc'), true);
});

test('the hourly run sends what is due and drops devices that are gone', async () => {
  const now = Date.now();
  const tz = 'UTC';
  const hour = Math.min(21, new Date(now).getUTCHours());
  for (const endpoint of ['https://fcm.googleapis.com/fcm/send/due1', 'https://fcm.googleapis.com/fcm/send/gone1']) {
    assert.equal((await call('/v1/reminders', { endpoint, ...(await device()), hour, tz })).status, 200);
  }
  sent.length = 0;
  const worker = await mf.getWorker();
  await worker.scheduled({ cron: '23 * * * *' });
  await new Promise((r) => setTimeout(r, 500));
  const late = new Date(now).getUTCHours() >= 22;
  if (late) { assert.equal(sent.filter((u) => u.includes('/fcm/')).length, 0); return; }
  assert.ok(sent.some((u) => u.endsWith('/due1')) && sent.some((u) => u.endsWith('/gone1')));
  const left = await db.prepare("SELECT endpoint, last_day FROM reminder_devices WHERE endpoint LIKE '%fcm%'").all();
  assert.deepEqual(left.results.map((r) => r.endpoint), ['https://fcm.googleapis.com/fcm/send/due1']);
  assert.equal(left.results[0].last_day, new Date(now).toISOString().slice(0, 10));
  // Not again today.
  sent.length = 0;
  await worker.scheduled({ cron: '23 * * * *' });
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(sent.filter((u) => u.includes('/fcm/')).length, 0);
});
