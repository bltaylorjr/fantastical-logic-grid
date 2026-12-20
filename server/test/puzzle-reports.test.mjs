// Report a problem with a puzzle: the report keeps the puzzle under a tracking
// id; the puzzle doctor's repair marks it addressed, queues the apology email
// with its link for a player who asked, and the link returns the repaired puzzle.
// Run with `npm test` in server/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { makeSigner } from './signer.mjs';
import { generatePuzzle } from '../../engine/src/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = 'flg-test';
const ORIGIN = 'https://thelogicgrid.com';
const OWNER = 'owner@example.com';
const DAY = 24 * 3600_000;
const signer = makeSigner(PROJECT);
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
    assets: { directory: join(root, '..', 'admin'), binding: 'ASSETS', routerConfig: { invoke_user_worker_ahead_of_assets: true, has_user_worker: true } },
    ratelimits: { LIMIT_ADMIN: { namespace_id: '1', simple: { limit: 400, period: 60 } } },
    bindings: {
      FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: ORIGIN, TEST_JWKS: JSON.stringify(signer.jwks), ADMIN_TOKEN: 'break-glass-token-for-tests-1234',
      OWNER_EMAIL: OWNER, FIREBASE_WEB_API_KEY: 'test-web-key', DAILY_TTS_CAP: '300',
    },
  });
  db = await mf.getD1Database('DB');
  for (const f of readdirSync(join(root, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(root, 'migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
});
after(() => mf.dispose());

const token = (sub, email) => signer.token({ sub, email, email_verified: true });
async function call(path, { auth, body } = {}) {
  const r = await mf.dispatchFetch(`https://api.test${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(auth ? { Authorization: `Bearer ${await auth}` } : {}), Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}

import { examine, probe } from '../../scripts/puzzle-doctor.mjs';
import { seal } from '../../scripts/hand-repair.mjs';

test('reports are filed by category, checked, repaired, cross-referenced and learned from', async () => {
  const owner = token('owner-uid', OWNER);
  const fay = token('fay-uid', 'fay@example.com');
  const good = generatePuzzle({ difficulty: 'easy', categories: 3, items: 4, seed: 'report-test' });
  const broken = JSON.parse(JSON.stringify(good));
  broken.answerKey.rows[0][1] = broken.answerKey.rows[1][1];

  assert.equal((await call('/v1/puzzle-report', { body: { text: 'x', puzzle: broken } })).status, 400, 'too short');
  assert.equal((await call('/v1/puzzle-report', { body: { text: 'Something is wrong', puzzle: { nope: 1 } } })).status, 400, 'a puzzle that cannot be read');
  assert.equal((await call('/v1/puzzle-report', { body: { kind: 'page', text: 'Something is wrong' } })).status, 400, 'a page issue says where');
  const sent = await call('/v1/puzzle-report', { auth: fay, body: { kind: 'puzzle', text: 'The answer key says the wrong thing', puzzle: broken, image: '<svg xmlns="http://www.w3.org/2000/svg"></svg>', page: 'Puzzle screen: Test', version: '2.0.0', reply: true } });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.match(sent.body.tracking, /^PZ-[A-Z2-9]{8}$/);
  assert.equal(sent.body.category, 'puzzle');
  assert.equal(sent.body.reply, 'queued');
  // A Web Page Issue on the same screen and version, then a sound puzzle reported there.
  const page = await call('/v1/puzzle-report', { body: { kind: 'page', text: 'The grid is cut off on my tablet', page: 'Puzzle screen: Another', version: '2.0.0', screen: '800x1280' } });
  assert.equal(page.status, 200);
  assert.match(page.body.tracking, /^WS-[A-Z2-9]{8}$/, 'a web page issue is filed as web structure');
  const anon = await call('/v1/puzzle-report', { body: { kind: 'puzzle', text: 'The last row will not fill in', puzzle: good, page: 'Puzzle screen: Fine', version: '2.0.0' } });
  assert.equal(anon.status, 200);

  const inbox = (await call('/admin/v1/inbox?type=problem&status=new', { auth: owner })).body;
  const item = inbox.items.find((i) => i.report && i.report.tracking === sent.body.tracking);
  assert.equal(item.report.status, 'new');
  assert.match(item.text, new RegExp(sent.body.tracking));

  // The doctor's round: only puzzle reports.
  const claim = (await call('/admin/v1/puzzle-reports/claim', { auth: owner, body: { limit: 5 } })).body;
  assert.equal(claim.reports.length, 2);
  const results = claim.reports.map((r) => ({ id: r.id, ...examine(r.puzzle, claim.playbook) }));
  const done = (await call('/admin/v1/puzzle-reports/done', { auth: owner, body: { results } })).body;
  assert.deepEqual([done.repaired, done.noFault, done.display, done.emailed], [1, 1, 1, 1]);

  // Both categories used together: the sound puzzle is explained by the page issue.
  const list = (await call('/admin/v1/error-tracking', { auth: owner })).body.reports;
  const fine = list.find((r) => r.text.startsWith('The last row'));
  assert.equal(fine.status, 'no_fault');
  assert.equal(fine.findings[0].code, 'display');
  assert.ok(fine.related.includes(page.body.tracking), 'linked to the web page issue');
  const ws = list.find((r) => r.tracking === page.body.tracking);
  assert.equal(ws.category, 'webstructure');
  assert.ok(ws.related.length >= 1, 'the web page issue links back to the puzzle reports');
  const mine = list.find((r) => r.tracking === sent.body.tracking);
  assert.equal(mine.status, 'repaired');
  const detail = (await call(`/admin/v1/error-tracking/${mine.id}`, { auth: owner })).body;
  assert.ok(detail.story.paragraphs.length, 'the storyline as reported');
  assert.ok(detail.repairedStory, 'and as repaired');
  assert.match(detail.image, /^<svg/, 'the picture');
  assert.match(detail.findings[0].text, /answer key/, 'the reason for failure');
  assert.match(detail.note, /rebuilt your puzzle/, 'the correction made');

  // The apology email, with what was found, what was done and the link.
  const mail = await db.prepare("SELECT explain, note, link FROM feedback_replies WHERE email = 'fay@example.com' AND kind = 'problem_repaired'").first();
  assert.ok(mail, 'apology queued');
  assert.match(mail.explain, /answer key/);
  const tokenId = mail.link.split('repaired=')[1];
  assert.match(tokenId, /^[A-Za-z0-9_-]{32}$/);
  const got = await call(`/v1/repaired/${tokenId}`);
  assert.equal(got.status, 200);
  assert.equal(got.body.tracking, sent.body.tracking);
  assert.deepEqual(got.body.puzzle.answerKey, good.answerKey, 'the repaired puzzle has the right answer key');
  assert.equal((await call('/v1/repaired/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')).status, 404);

  // Learning: the repair is counted for its fault, and the playbook prefers it.
  const learned = (await call('/admin/v1/fault-patterns', { auth: owner })).body;
  const key = learned.patterns.find((p) => p.code === 'answer_key');
  assert.equal(key.repaired, 1);
  assert.ok(learned.playbook.answer_key.length, 'a playbook for that fault');
  assert.ok(learned.patterns.some((p) => p.category === 'webstructure'), 'web page issues are learned too');

  // Self-diagnosis: a fault today's engine no longer makes sends its waiting reports back.
  await db.prepare(`UPDATE puzzle_reports SET status = 'needs_fix', findings = '[{"code":"answer_key","text":"x"}]' WHERE tracking = ?1`).bind(sent.body.tracking).run();
  await db.prepare('UPDATE fault_patterns SET probe_at = NULL, resolved_at = NULL').run();
  const again = (await call('/admin/v1/puzzle-reports/claim', { auth: owner, body: { limit: 5 } })).body;
  assert.ok(again.probes.some((p) => p.code === 'answer_key'), 'the known fault is probed');
  const probes = again.probes.map((p) => ({ key: p.key, ...probe(p, 3, 'test') }));
  const after = (await call('/admin/v1/puzzle-reports/done', { auth: owner, body: { results: [], probes } })).body;
  assert.equal(after.requeued, 1, 'the waiting report goes back for repair');
  assert.equal((await db.prepare('SELECT status FROM puzzle_reports WHERE tracking = ?1').bind(sent.body.tracking).first()).status, 'new');

  // The team closes a web page issue with a note.
  assert.equal((await call(`/admin/v1/error-tracking/${ws.id}/done`, { auth: owner, body: { note: 'The grid now fits small tablets.' } })).status, 200);
});

test('a merged code fix closes its reports with the player note and version', async () => {
  const owner = token('owner-uid', OWNER);
  const gus = token('gus-uid', 'gus@example.com');
  const good = generatePuzzle({ difficulty: 'easy', categories: 3, items: 4, seed: 'close-test' });
  const page = (await call('/v1/puzzle-report', { auth: gus, body: { kind: 'page', text: 'The menu runs off my phone', page: 'Menu', version: '2.1.0', reply: true } })).body;
  // A puzzle report the doctor said needs a fix in the puzzle maker.
  const pz = (await call('/v1/puzzle-report', { auth: gus, body: { kind: 'puzzle', text: 'Two answers seem to work', puzzle: good, page: 'Puzzle screen: X', version: '2.1.0', reply: true } })).body;
  await db.prepare(`UPDATE puzzle_reports SET status = 'needs_fix', findings = '[{"code":"not_unique","text":"x"}]' WHERE tracking = ?1`).bind(pz.tracking).run();

  assert.equal((await call('/admin/v1/error-tracking/close', { auth: owner, body: { trackings: [page.tracking], note: '' } })).status, 400, 'a note is required');
  const gusOnly = await call('/admin/v1/error-tracking/close', { auth: gus, body: { trackings: [page.tracking], note: 'x' } });
  assert.ok(gusOnly.status === 401 || gusOnly.status === 403, 'owner only');

  const r = (await call('/admin/v1/error-tracking/close', { auth: owner, body: { trackings: [page.tracking, pz.tracking, 'WS-NOTAREAL', 'nonsense'], note: 'The menu now fits on small phones', fixedIn: '2.1.1' } })).body;
  assert.equal(r.closed, 1);
  assert.equal(r.requeued, 1, 'the puzzle report goes back to the doctor');
  assert.equal(r.emailed, 1);
  assert.deepEqual(r.skipped, ['WS-NOTAREAL']);
  const ws = await db.prepare('SELECT status, note FROM puzzle_reports WHERE tracking = ?1').bind(page.tracking).first();
  assert.equal(ws.status, 'done');
  assert.equal(ws.note, 'The menu now fits on small phones. Fixed in version 2.1.1.');
  const mail = await db.prepare("SELECT r.status, r.note FROM feedback_replies r JOIN puzzle_reports p ON p.feedback_id = r.feedback_id WHERE p.tracking = ?1").bind(page.tracking).first();
  assert.equal(mail.status, 'waiting', 'the player who asked is emailed');
  assert.match(mail.note, /Fixed in version 2\.1\.1/);
  const fb = await db.prepare('SELECT f.status, f.note FROM feedback f JOIN puzzle_reports p ON p.feedback_id = f.id WHERE p.tracking = ?1').bind(page.tracking).first();
  assert.equal(fb.status, 'addressed', 'marked Addressed in the admin app');

  // The doctor finds nothing left to repair: the report closes with the fix note.
  const claim = (await call('/admin/v1/puzzle-reports/claim', { auth: owner, body: { limit: 5 } })).body;
  const mine = claim.reports.filter((x) => x.puzzle.seed === good.seed);
  assert.equal(mine.length, 1);
  const done = (await call('/admin/v1/puzzle-reports/done', { auth: owner, body: { results: mine.map((x) => ({ id: x.id, ...examine(x.puzzle, claim.playbook) })) } })).body;
  assert.equal(done.closed, 1);
  const p = await db.prepare('SELECT status, note FROM puzzle_reports WHERE tracking = ?1').bind(pz.tracking).first();
  assert.equal(p.status, 'done');
  assert.match(p.note, /^The menu now fits on small phones\. Fixed in version 2\.1\.1\.$/);
  assert.equal((await call('/admin/v1/error-tracking/close', { auth: owner, body: { trackings: [pz.tracking], note: 'again' } })).body.skipped[0], pz.tracking, 'a closed report stays closed');
});

test('attachments are kept with the report, and every step is logged in the errors database', async () => {
  const owner = token('owner-uid', OWNER);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7, 7]).toString('base64');
  const svg = Buffer.from('<svg onload="alert(1)"/>').toString('base64');
  const refused = await call('/v1/puzzle-report', { body: { kind: 'page', text: 'The menu is cut off', page: 'Home screen', version: '2.1.0', files: [{ name: 'x.svg', data: svg }] } });
  assert.equal(refused.status, 400);
  assert.equal(refused.body.error, 'file_type');

  const sent = await call('/v1/puzzle-report', { body: { kind: 'page', text: 'The menu is cut off on my phone', page: 'Home screen', version: '2.1.0', screen: '360x640',
    files: [{ name: 'screen shot.jpg', data: png }, { name: 'console.log', data: Buffer.from('TypeError: x is undefined').toString('base64') }] } });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.equal(sent.body.files, 2);
  assert.equal(sent.body.doctor, 'reviewed', 'a page issue is reviewed at once');

  const good = generatePuzzle({ difficulty: 'easy', categories: 3, items: 4, seed: 'report-log-test' });
  const puzzle = await call('/v1/puzzle-report', { body: { kind: 'puzzle', text: 'Clue 2 seems wrong to me', puzzle: good, page: 'Puzzle screen: Log', version: '2.1.0' } });
  assert.equal(puzzle.body.doctor, 'queued', 'without the dispatch secret the next round picks it up');

  const list = (await call('/admin/v1/error-tracking?category=webstructure', { auth: owner })).body.reports;
  const row = list.find((r) => r.tracking === sent.body.tracking);
  assert.equal(row.files, 2);
  const detail = (await call(`/admin/v1/error-tracking/${row.id}`, { auth: owner })).body;
  assert.deepEqual(detail.attachments.map((f) => [f.name, f.mime, f.image]), [['screen shot.png', 'image/png', true], ['console.log', 'text/plain', false]]);
  assert.deepEqual(detail.log.map((l) => l.event), ['received', 'files', 'reviewed', 'alerted']);
  assert.ok(!detail.log.some((l) => l.detail.includes('cut off on my phone')), "the player's words stay out of the log");

  const pic = await mf.dispatchFetch(`https://api.test/admin/v1/error-tracking/${row.id}/files/${detail.attachments[0].id}`, { headers: { Authorization: `Bearer ${await owner}`, Origin: ORIGIN } });
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get('Content-Type'), 'image/png');
  assert.equal(pic.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal((await pic.arrayBuffer()).byteLength, 11);
  const txt = await mf.dispatchFetch(`https://api.test/admin/v1/error-tracking/${row.id}/files/${detail.attachments[1].id}`, { headers: { Authorization: `Bearer ${await owner}`, Origin: ORIGIN } });
  assert.equal(txt.headers.get('Content-Type'), 'application/octet-stream', 'anything but a picture downloads');
  assert.match(txt.headers.get('Content-Disposition'), /^attachment/);

  // The doctor's verdict is logged and reported too.
  const claim = (await call('/admin/v1/puzzle-reports/claim', { auth: owner, body: { limit: 5 } })).body;
  const results = claim.reports.map((r) => ({ id: r.id, ...examine(r.puzzle, claim.playbook) }));
  await call('/admin/v1/puzzle-reports/done', { auth: owner, body: { results } });
  const pz = (await call('/admin/v1/error-tracking?category=puzzle', { auth: owner })).body.reports.find((r) => r.tracking === puzzle.body.tracking);
  const events = (await call(`/admin/v1/error-tracking/${pz.id}`, { auth: owner })).body.log.map((l) => l.event);
  assert.deepEqual(events.slice(0, 3), ['received', 'doctor_waiting', 'alerted']);
  assert.ok(events.includes('reviewed') && events.includes('no_fault'), events.join());
  const alerts = (await db.prepare("SELECT title FROM alert_queue WHERE category = 'problems' ORDER BY id").all()).results.map((a) => a.title);
  assert.ok(alerts.includes(`New problem report ${sent.body.tracking}`));
  assert.ok(alerts.some((t) => t.startsWith(`Doctor: ${puzzle.body.tracking}`)));

  // The Report a Problem page sends its files as form parts beside the JSON.
  const boundary = '----flgtest7e3a';
  const multipart = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="report"\r\n\r\n${JSON.stringify({ kind: 'page', text: 'The footer overlaps the grid', page: 'Puzzle screen', version: '2.1.0' })}\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="grid.png"\r\nContent-Type: image/png\r\n\r\n`),
    Buffer.from(png, 'base64'),
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const multi = await mf.dispatchFetch('https://api.test/v1/puzzle-report', { method: 'POST', body: multipart,
    headers: { Origin: ORIGIN, 'Content-Type': `multipart/form-data; boundary=${boundary}`, 'Content-Length': String(multipart.length) } });
  const mb = await multi.json();
  assert.equal(multi.status, 200, JSON.stringify(mb));
  assert.equal(mb.files, 1);
  assert.match(mb.tracking, /^WS-/);

  const latest = (await call('/admin/v1/error-log', { auth: owner })).body.events;
  assert.ok(latest.length >= 8);
  assert.ok(latest[0].id > latest[latest.length - 1].id, 'newest first');
});

test('a hand repair sends the player a fixed copy, plainly from the admin app or sealed through an Action', async () => {
  const owner = token('owner-uid', OWNER);
  const ivy = token('ivy-uid', 'ivy@example.com');
  const mine = generatePuzzle({ difficulty: 'easy', categories: 3, items: 4, seed: 'hand-test' });
  const sent = (await call('/v1/puzzle-report', { auth: ivy, body: { kind: 'puzzle', text: 'Please make my puzzle Expert', puzzle: mine, page: 'Puzzle screen: Mine', version: '2.2.0', reply: true } })).body;
  const other = (await call('/v1/puzzle-report', { auth: ivy, body: { kind: 'puzzle', text: 'Please rename the first heading', puzzle: mine, page: 'Puzzle screen: Mine', version: '2.2.0', reply: true } })).body;
  await db.prepare("UPDATE puzzle_reports SET status = 'no_fault' WHERE tracking IN (?1, ?2)").bind(sent.tracking, other.tracking).run();
  const { id } = await db.prepare('SELECT id FROM puzzle_reports WHERE tracking = ?1').bind(sent.tracking).first();

  const fixed = JSON.parse(JSON.stringify(mine));
  fixed.difficulty = { ...fixed.difficulty, id: 'hard' };
  const path = `/admin/v1/puzzle-reports/${id}/hand-repair`;
  assert.equal((await call(path, { auth: ivy, body: { puzzle: fixed, note: 'x' } })).status >= 401, true, 'the team only');
  assert.equal((await call(path, { auth: owner, body: { puzzle: { nope: 1 }, note: 'We changed it.' } })).status, 400, 'not a puzzle');
  assert.equal((await call(path, { auth: owner, body: { puzzle: fixed, note: '' } })).status, 400, 'a note is required');
  const ok = await call(path, { auth: owner, body: { puzzle: fixed, found: 'You asked for the level to be Expert.', note: 'We set your puzzle to Expert.' } });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.emailed, 1);
  assert.equal((await call(path, { auth: owner, body: { puzzle: fixed, note: 'again' } })).status, 409, 'once only');

  const row = await db.prepare('SELECT status, note, strategy FROM puzzle_reports WHERE id = ?1').bind(id).first();
  assert.deepEqual([row.status, row.note, row.strategy], ['repaired', 'We set your puzzle to Expert.', 'hand']);
  const fb = await db.prepare('SELECT f.status FROM feedback f JOIN puzzle_reports p ON p.feedback_id = f.id WHERE p.id = ?1').bind(id).first();
  assert.equal(fb.status, 'addressed', 'marked Addressed');
  const mail = await db.prepare("SELECT r.kind, r.explain, r.note, r.link FROM feedback_replies r JOIN puzzle_reports p ON p.feedback_id = r.feedback_id WHERE p.id = ?1").bind(id).first();
  assert.deepEqual([mail.kind, mail.explain, mail.note], ['problem_repaired', 'You asked for the level to be Expert.', 'We set your puzzle to Expert.']);
  const got = (await call(`/v1/repaired/${mail.link.split('repaired=')[1]}`)).body;
  assert.equal(got.puzzle.difficulty.id, 'hard', 'the link opens the fixed copy');

  // Sealed: nothing readable passes through the public Action.
  const key = (await call('/admin/v1/puzzle-reports/repair-key', { auth: owner })).body.key;
  assert.equal((await call('/admin/v1/puzzle-reports/repair-key', { auth: owner })).body.key, key, 'one key, kept');
  const renamed = JSON.parse(JSON.stringify(mine));
  renamed.categories[1].name = 'Zanzibar Headings';
  const sealed = await seal(key, [{ tracking: other.tracking, puzzle: renamed, found: 'You asked for a new heading.', note: 'We renamed the heading.' }, { tracking: 'PZ-NOTAREAL', puzzle: renamed, note: 'x' }]);
  assert.ok(!/Zanzibar|renamed|heading/i.test(sealed + Buffer.from(sealed, 'base64').toString()), 'sealed text reads as noise');
  assert.equal((await call('/admin/v1/puzzle-reports/hand-repair-sealed', { auth: owner, body: { sealed: 'bm9wZQ==' } })).status, 400, 'a broken seal is refused');
  const r = (await call('/admin/v1/puzzle-reports/hand-repair-sealed', { auth: owner, body: { sealed } })).body;
  assert.equal(r.repaired, 1);
  assert.equal(r.emailed, 1);
  assert.deepEqual(r.refused, [{ tracking: 'PZ-NOTAREAL', error: 'gone' }]);
  const two = await db.prepare('SELECT status, repaired FROM puzzle_reports WHERE tracking = ?1').bind(other.tracking).first();
  assert.equal(two.status, 'repaired');
  assert.equal(JSON.parse(two.repaired).categories[1].name, 'Zanzibar Headings');
});
