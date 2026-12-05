// Screen names, races and scoreboard tests: run with `npm test` in server/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { makeSigner } from './signer.mjs';
import { checkName, nameKey, hasBlockedWords, isSuggestedName, SUGGEST_ADJ, SUGGEST_NOUN } from '../src/names.js';
import { pointsFor } from '../src/compete.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = 'flg-test';
const ORIGIN = 'https://thelogicgrid.com';
const signer = makeSigner(PROJECT);
let mf;
let db;

before(async () => {
  mf = new Miniflare({
    modules: true,
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    modulesRoot: join(root, '..'), // learn.js uses the engine's story-part rules
    scriptPath: join(root, 'src/index.js'),
    compatibilityDate: '2026-08-01',
    d1Databases: ['DB'],
    bindings: { FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: ORIGIN, TEST_JWKS: JSON.stringify(signer.jwks) },
  });
  db = await mf.getD1Database('DB');
  for (const f of readdirSync(join(root, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(root, 'migrations', f), 'utf8').replace(/--.*$/gm, '');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
  // These checks cover the "Hold typed screen names until approved" switch turned on
  // (off by default; name-review.test.mjs covers the default). Set before the first
  // request: the Worker keeps settings for 30 seconds.
  await db.prepare("INSERT INTO settings (key, value, updated_at, updated_by) VALUES ('names_need_approval', 'true', 0, 'test')").run();
});
after(() => mf.dispose());

const call = async (path, { as, method = 'POST', body } = {}) => {
  const r = await mf.dispatchFetch(`https://api.test${path}`, {
    method,
    headers: { ...(as ? { Authorization: `Bearer ${signer.token({ sub: as })}` } : {}), Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};
// Sets a screen name and, unless asked not to, approves it the way an admin
// does, so other players see it.
const name = async (as, screenName, { approve = true } = {}) => {
  const r = await call('/v1/profile', { as, method: 'PUT', body: { screenName } });
  if (approve && r.status === 200) {
    await db.prepare("INSERT OR REPLACE INTO name_reviews (user_id, name_key, reviewed_by, reviewed_at) SELECT user_id, name_key, 'test', 1 FROM players WHERE user_id = ?1").bind(as).run();
  }
  return r;
};

// A small 3 x 3 puzzle in the engine's shape.
function puzzle(storyId, extra = {}) {
  const cats = ['who', 'pet', 'hat'].map((id) => ({ id, name: id, items: [0, 1, 2].map((i) => ({ id: `${id}:${i}`, label: `${id} ${['Ada', 'Bo', 'Cy'][i]}` })) }));
  return {
    title: 'The Case of the Missing Hat', difficulty: { id: 'easy', name: 'Easy' }, categories: cats,
    solution: [0, 1, 2].map((i) => ({ who: `who:${i}`, pet: `pet:${(i + 1) % 3}`, hat: `hat:${(i + 2) % 3}` })),
    story: { id: storyId, paragraphs: ['Three friends lost a hat.'], ending: 'Found it.' },
    clues: [{ number: 1, text: 'Ada has no cat.' }], questions: [], cast: ['Ada', 'Bo', 'Cy'], ...extra,
  };
}
const answers = (p) => p.solution.flatMap((r) => [[r.who, r.pet], [r.who, r.hat], [r.pet, r.hat]]);

test('name rules: length, characters, words and look-alikes', () => {
  assert.equal(checkName('Sky Fox'), null);
  assert.equal(checkName('Scunthorpe Sleuth'), null, 'place names with a hidden word are fine');
  assert.equal(checkName('Classic Cassie'), null);
  assert.equal(checkName('ab').code, 'name_length');
  assert.equal(checkName('a'.repeat(21)).code, 'name_length');
  assert.equal(checkName('<script>').code, 'name_chars');
  assert.equal(checkName('12345').code, 'name_digits');
  assert.equal(checkName('Admin Bobby').code, 'name_reserved');
  for (const bad of ['sh1t', 'Big_Fuk', 'S.H.I.T man', 'f u c k', 'B1TCHY', 'shiiiit', 'Ass']) assert.equal(checkName(bad)?.code, 'name_blocked', bad);
  assert.equal(nameKey('Sky_Fox'), nameKey('sky fox'));
  assert.equal(nameKey('SKYF0X'), nameKey('skyfox'));
  assert.equal(hasBlockedWords('The wrapped gift was trapped in the cocker spaniel\'s basket.', { strict: false }), false);
});

test('points reward harder, bigger, faster and less helped solves', () => {
  const base = { tier: 'easy', cells: 48, elapsedMs: 8 * 60_000, hints: 0, checks: 0 };
  assert.ok(pointsFor({ ...base, tier: 'hard' }) > pointsFor(base));
  assert.ok(pointsFor({ ...base, cells: 150 }) > pointsFor(base));
  assert.ok(pointsFor({ ...base, elapsedMs: 3 * 60_000 }) > pointsFor(base));
  assert.ok(pointsFor({ ...base, hints: 3 }) < pointsFor(base));
  assert.ok(pointsFor({ ...base, hints: 100 }) >= 1);
});

test('screen names need sign-in and must be unique', async () => {
  assert.equal((await call('/v1/profile', { method: 'GET' })).status, 401);
  assert.equal((await call('/v1/profile', { as: 'ann', method: 'GET' })).body.screenName, null);
  assert.equal((await name('ann', '  Sky   Fox ')).body.screenName, 'Sky Fox', 'spaces are tidied');
  const dup = await name('ben', 'sky_f0x');
  assert.equal(dup.status, 409);
  assert.match(dup.body.message, /already has that screen name/);
  const rude = await name('ben', 'Sh1thead');
  assert.equal(rude.status, 422);
  assert.equal(rude.body.error, 'name_blocked');
  assert.equal((await name('ben', 'Bold Badger')).status, 200);
  assert.equal((await name('ann', 'Sky Fox II')).body.screenName, 'Sky Fox II', 'a player can change their name');
  assert.equal((await name('cal', 'Sky Fox')).status, 200, 'the old name is free again');
});

test('a screen name can be checked before the account is made', async () => {
  const check = (screenName) => call('/v1/names/check', { body: { screenName } });
  const ok = await check('  Quiet   Owl 42 ');
  assert.equal(ok.status, 200, 'no sign-in needed');
  assert.equal(ok.body.screenName, 'Quiet Owl 42');
  assert.equal((await check('sky f0x')).status, 409, 'a taken name (look-alikes count) is refused');
  assert.equal((await check('Sh1thead')).body.error, 'name_blocked');
  assert.equal((await check('ab')).body.error, 'name_length');
  assert.equal((await call('/v1/names/check', { method: 'GET' })).status, 404);
});

test('scores need a screen name, count once, and fill the scoreboard', async () => {
  const s = { storyId: 'st-1', tier: 'medium', categories: 4, items: 4, elapsedMs: 600_000, hints: 1, checks: 0 };
  assert.equal((await call('/v1/scores', { as: 'nobody', body: s })).status, 403);
  const first = await call('/v1/scores', { as: 'ben', body: s });
  assert.equal(first.status, 200);
  assert.ok(first.body.points > 0 && first.body.counted);
  assert.equal((await call('/v1/scores', { as: 'ben', body: s })).body.counted, false, 'the same puzzle cannot score twice');
  assert.equal((await call('/v1/scores', { as: 'ben', body: { ...s, storyId: 'st-2', elapsedMs: -100 } })).status, 400, 'impossible times are refused');
  assert.equal((await call('/v1/scores', { as: 'ben', body: { ...s, storyId: 'st-2', tier: 'legendary' } })).status, 400);
  await call('/v1/scores', { as: 'ann', body: { ...s, storyId: 'st-9', tier: 'easy' } });

  const board = await call('/v1/scoreboard?period=week', { method: 'GET' });
  assert.equal(board.status, 200, 'anyone can see the scoreboard');
  assert.deepEqual(board.body.rows.map((r) => r.name), ['Bold Badger', 'Sky Fox II']);
  assert.equal(board.body.rows[0].rank, 1);
  assert.equal(board.body.me, null);
  assert.ok(!('uid' in board.body.rows[0]), 'player ids are never shown');
  const mine = await call('/v1/scoreboard?period=all', { as: 'ann', method: 'GET' });
  assert.equal(mine.body.me.rank, 2);
  assert.equal(mine.body.rows.find((r) => r.me).name, 'Sky Fox II');
});

test('new and changed names show as New player to others until approved', async () => {
  const s = { storyId: 'st-new-1', tier: 'easy', categories: 3, items: 3, elapsedMs: 300_000, hints: 0, checks: 0 };
  const saved = await name('newbie', 'Quiet Otter', { approve: false });
  assert.equal(saved.body.nameApproved, false, 'the player is told their name waits for approval');
  await call('/v1/scores', { as: 'newbie', body: s });
  const others = await call('/v1/scoreboard?period=all', { as: 'ann', method: 'GET' });
  assert.ok(others.body.rows.some((r) => r.name === 'New player'));
  assert.ok(!others.body.rows.some((r) => r.name === 'Quiet Otter'), 'other players do not see a name before approval');
  const self = await call('/v1/scoreboard?period=all', { as: 'newbie', method: 'GET' });
  assert.equal(self.body.rows.find((r) => r.me).name, 'Quiet Otter', 'a player always sees their own name');
  assert.equal((await call('/v1/profile', { as: 'newbie', method: 'GET' })).body.nameApproved, false);

  await db.prepare("INSERT OR REPLACE INTO name_reviews (user_id, name_key, reviewed_by, reviewed_at) VALUES ('newbie', 'quietotter', 'test', 1)").run();
  assert.equal((await call('/v1/profile', { as: 'newbie', method: 'GET' })).body.nameApproved, true, 'approved by an admin');

  // Changing an approved name sends it back for approval.
  assert.equal((await name('newbie', 'Loud Otter', { approve: false })).body.nameApproved, false);

  // A name from Suggest a name is approved straight away; a look-alike typed
  // with other words is not.
  assert.equal((await name('newbie', 'SwiftOwl42', { approve: false })).body.nameApproved, true);
  assert.equal((await name('newbie', 'SwiftOwl4', { approve: false })).body.nameApproved, false);
  assert.equal((await name('newbie', 'SwiftGoblin42', { approve: false })).body.nameApproved, false);

});

test('the server knows the same suggested-name words as the game', () => {
  const src = readFileSync(join(root, '..', 'web', 'js', 'compete.js'), 'utf8');
  const list = (n) => JSON.parse(src.match(new RegExp(`const ${n} = (\\[[^\\]]*\\]);`))[1].replace(/'/g, '"'));
  assert.deepEqual(list('NAME_ADJ'), SUGGEST_ADJ);
  assert.deepEqual(list('NAME_NOUN'), SUGGEST_NOUN);
  for (let i = 0; i < 50; i++) {
    const n = `${SUGGEST_ADJ[i % 20]}${SUGGEST_NOUN[(i * 7) % 20]}${10 + i}`;
    assert.ok(isSuggestedName(n) && !checkName(n), n);
  }
});

test('a race: host and rival solve the same puzzle, fastest wins', async () => {
  const p = puzzle('race-story-1');
  assert.equal((await call('/v1/races', { as: 'nobody', body: { puzzle: p } })).status, 403, 'racing needs a screen name');
  assert.equal((await call('/v1/races', { as: 'ann', body: { puzzle: { ...p, solution: [] } } })).status, 400);
  const rude = await call('/v1/races', { as: 'ann', body: { puzzle: puzzle('x', { title: 'The Sh1t Case' }) } });
  assert.equal(rude.status, 422, 'puzzles with blocked words cannot be shared');
  const made = await call('/v1/races', { as: 'ann', body: { puzzle: p } });
  assert.equal(made.status, 200);
  const code = made.body.code;
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal(made.body.players.length, 1);
  assert.equal(made.body.players[0].status, 'solving');

  // Ben finds it as an open race and joins.
  const found = await call('/v1/races/find', { as: 'ben', body: { tier: 'easy' } });
  assert.equal(found.body.code, code);
  assert.equal(found.body.storyId, 'race-story-1');
  assert.equal((await call('/v1/races/find', { as: 'ann', body: {} })).status, 404, 'you are not matched with your own race');
  const joined = await call(`/v1/races/${code}/join`, { as: 'ben' });
  assert.equal(joined.status, 200);
  assert.deepEqual(joined.body.puzzle.solution, p.solution, 'the rival gets the very same puzzle');
  assert.equal((await call('/v1/races/find', { as: 'ben', body: {} })).status, 404, 'a joined race is not offered again');

  // Wrong answers are refused; a too-short time is raised to the real clock.
  assert.equal((await call(`/v1/races/${code}/finish`, { as: 'ben', body: { elapsedMs: 60_000, hints: 0, checks: 0, pairs: answers(p).slice(1) } })).status, 422);
  const ben = await call(`/v1/races/${code}/finish`, { as: 'ben', body: { elapsedMs: 60_000, hints: 0, checks: 0, pairs: answers(p) } });
  assert.equal(ben.status, 200);
  assert.ok(ben.body.points > 0);
  assert.ok(ben.body.race.players.find((x) => x.me).elapsedMs <= 10_000, 'time is never longer than the server saw');
  assert.equal(ben.body.race.players[0].name, 'Bold Badger');

  const ann = await call(`/v1/races/${code}/finish`, { as: 'ann', body: { elapsedMs: 4_000, hints: 2, checks: 0, pairs: answers(p) } });
  const standings = ann.body.race.players;
  assert.deepEqual(standings.map((x) => [x.name, x.place]), [['Bold Badger', 1], ['Sky Fox II', 2]], 'hints add a penalty to the race time');
  assert.equal(standings[1].raceMs, 5_000 + 2 * 60_000);
  const again = await call(`/v1/races/${code}/finish`, { as: 'ann', body: { elapsedMs: 1, hints: 0, checks: 0, pairs: answers(p) } });
  assert.equal(again.body.points, null, 'a result cannot be changed');

  // Cal gives up (reveals the solution).
  await call(`/v1/races/${code}/join`, { as: 'cal' });
  const cal = await call(`/v1/races/${code}/finish`, { as: 'cal', body: { elapsedMs: 20_000, hints: 0, checks: 0, revealed: true } });
  assert.equal(cal.body.race.players[2].status, 'gave_up');
  assert.equal(cal.body.points, null);

  const view = await call(`/v1/races/${code}`, { as: 'cal', method: 'GET' });
  assert.equal(view.body.players.length, 3);
  assert.equal((await call('/v1/races/ZZZZZZ', { as: 'cal', method: 'GET' })).status, 404);

  const board = await call('/v1/scoreboard?period=week', { method: 'GET' });
  assert.equal(board.body.rows.find((r) => r.name === 'Bold Badger').wins, 1, 'the winner gets a race win');
  assert.equal(board.body.rows.find((r) => r.name === 'Sky Fox II').wins, 0);
});

test('races in every game: NINETIMESNINE, Cage Math, Sum Cross, Picture Grid and the newer grid-kit games', async () => {
  const root2 = join(root, '..', 'engine', 'src');
  const make = {
    np: async () => (await import(join(root2, 'np-ops.js'))).OPS.generate({ difficulty: 'easy', seed: 'race-np' }),
    cm: async () => (await import(join(root2, 'cm-ops.js'))).OPS.generate({ difficulty: 'easy', size: 4, seed: 'race-cm' }),
    sc: async () => (await import(join(root2, 'sc-ops.js'))).OPS.generate({ difficulty: 'easy', size: 6, seed: 'race-sc' }),
    pg: async () => (await import(join(root2, 'pg-ops.js'))).OPS.generate({ difficulty: 'easy', size: 10, seed: 'race-pg' }),
    ml: async () => (await import(join(root2, 'ml-ops.js'))).OPS.generate({ difficulty: 'easy', size: 5, seed: 'race-ml' }),
    sk: async () => (await import(join(root2, 'sk-ops.js'))).OPS.generate({ difficulty: 'easy', size: 5, seed: 'race-sk' }),
    sf: async () => (await import(join(root2, 'sf-ops.js'))).OPS.generate({ difficulty: 'easy', size: 6, seed: 'race-sf' }),
    // The line games: answers are edges, not cells.
    ll: async () => (await import(join(root2, 'll-ops.js'))).OPS.generate({ difficulty: 'easy', size: 5, seed: 'race-ll' }),
    ib: async () => (await import(join(root2, 'ib-ops.js'))).OPS.generate({ difficulty: 'easy', size: 7, seed: 'race-ib' }),
  };
  // A wrong value for one answer: a cell number moved on, or a mark swapped
  // (Picture Grid, Star Field, Loop Line: 1 for 2; Island Bridges: 1 and 2 bridges, 3 none).
  const wrongAt = (game, p, v) => (['pg', 'sf', 'll'].includes(game) ? (v === 1 ? 2 : 1) : game === 'ib' ? (v === 1 ? 2 : 1) : (v % p.size) + 1);
  for (const [game, gen] of Object.entries(make)) {
    const p = await gen();
    assert.equal((await call('/v1/races', { as: 'ann', body: { game, puzzle: { ...p, solution: [1] } } })).status, 400, `${game}: a broken puzzle is refused`);
    assert.equal((await call('/v1/races', { as: 'ann', body: { game: 'chess', puzzle: p } })).status, 400, 'an unknown game is refused');
    const made = await call('/v1/races', { as: 'ann', body: { game, puzzle: p } });
    assert.equal(made.status, 200, `${game}: ${JSON.stringify(made.body)}`);
    assert.equal(made.body.game, game);
    const code = made.body.code;
    // Found only when looking for this game; the Logic Grid's find never offers it.
    const found = await call('/v1/races/find', { as: 'ben', body: { game } });
    assert.equal(found.body.code, code, `${game}: found`);
    assert.equal(found.body.game, game);
    const flgFind = await call('/v1/races/find', { as: 'ben', body: {} });
    assert.notEqual(flgFind.body.code, code, `${game}: not offered to Logic Grid players`);
    const joined = await call(`/v1/races/${code}/join`, { as: 'ben' });
    assert.equal(joined.body.game, game);
    assert.deepEqual(joined.body.puzzle.solution, p.solution);
    // Answers: every cell. Wrong ones are refused.
    const answers = p.solution.slice();
    const wrong = answers.slice();
    const i = answers.findIndex((v) => v);
    wrong[i] = wrongAt(game, p, answers[i]);
    assert.equal((await call(`/v1/races/${code}/finish`, { as: 'ben', body: { elapsedMs: 60_000, hints: 0, checks: 0, answers: wrong } })).status, 422, `${game}: wrong answers refused`);
    // Crosses and dots are the player's own notes: left undecided they still solve it.
    if (['sf', 'll', 'ib'].includes(game)) for (let j = 0; j < answers.length; j++) if (answers[j] === (game === 'ib' ? 3 : 2)) answers[j] = 0;
    const ben = await call(`/v1/races/${code}/finish`, { as: 'ben', body: { elapsedMs: 60_000, hints: 1, checks: 0, answers } });
    assert.equal(ben.status, 200, `${game}: ${JSON.stringify(ben.body)}`);
    assert.ok(ben.body.points > 0, `${game}: points`);
    assert.equal(ben.body.race.players.find((x) => x.me).status, 'solved');
    const row = await db.prepare('SELECT game FROM scores WHERE story_id = ?1').bind(`${game}:${p.fingerprint}`).first();
    assert.equal(row.game, game);
  }
});

test('private races are not offered to strangers', async () => {
  const made = await call('/v1/races', { as: 'ann', body: { puzzle: puzzle('private-1'), public: false } });
  const found = await call('/v1/races/find', { as: 'ben', body: {} });
  assert.notEqual(found.body.code, made.body.code);
  assert.equal((await call(`/v1/races/${made.body.code}/join`, { as: 'ben' })).status, 200, 'but anyone with the code can join');
});

test('leaving the scoreboard and deleting the account remove everything', async () => {
  await call('/v1/profile', { as: 'ben', method: 'DELETE' });
  assert.equal((await call('/v1/profile', { as: 'ben', method: 'GET' })).body.screenName, null);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM scores WHERE user_id = 'ben'").first()).n, 0);
  const board = await call('/v1/scoreboard?period=all', { method: 'GET' });
  assert.ok(!board.body.rows.some((r) => r.name === 'Bold Badger'));

  const r = await mf.dispatchFetch('https://api.test/v1/account', { method: 'DELETE', headers: { Authorization: `Bearer ${signer.token({ sub: 'ann' })}`, Origin: ORIGIN } });
  assert.equal(r.status, 200);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM players WHERE user_id = 'ann'").first()).n, 0);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM race_entries WHERE user_id = 'ann'").first()).n, 0);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM races WHERE host_id = 'ann'").first()).n, 0, 'hosted races stay for the others, without the host');
  assert.equal((await name('ann', 'Back Again')).status, 401, 'a deleted account cannot come back');
});

test('the in-game rules table matches the real points formula', () => {
  const html = readFileSync(join(root, '..', 'web', 'index.html'), 'utf8');
  const table = html.slice(html.indexOf('id="dlg-rules"'), html.indexOf('</table>', html.indexOf('id="dlg-rules"')));
  const rows = [...table.matchAll(/<th scope="row">([\w ]+?) (\d) × (\d)<\/th><td>[^<]*<\/td><td>(\d+)<\/td><td>(\d+)<\/td><td>(\d+)<\/td>/g)];
  assert.equal(rows.length, 7);
  const PAR = { basic: 0.12, easy: 0.16, medium: 0.22, hard: 0.3, expert: 0.36, mensa: 0.42, theorist: 0.63 };
  for (const [, label, k, n, atPar, fast, slow] of rows) {
    const tier = label === 'Quantum Physicist' ? 'mensa' : label === 'Theoretical Physicist' ? 'theorist' : label.toLowerCase();
    const cells = (k * (k - 1) / 2) * n * n;
    const par = cells * PAR[tier] * 60_000;
    const pts = (ms) => pointsFor({ tier, cells, elapsedMs: ms, hints: 0, checks: 0 });
    assert.deepEqual([+atPar, +fast, +slow], [pts(par), pts(par / 2), pts(par * 3)], label);
  }
});

test('challenges: invite a player by screen name, who accepts or declines', async () => {
  await name('dee', 'Daring Dee');
  await name('eli', 'Eli Sleuth');
  await name('fay', 'Fay Finder');
  const made = await call('/v1/races', { as: 'dee', body: { puzzle: puzzle('invite-story-1'), public: false } });
  const code = made.body.code;
  const inv = (as, screenName, c = code) => call(`/v1/races/${c}/invite`, { as, body: { screenName } });

  assert.equal((await inv('dee', 'nobody here')).status, 404, 'unknown names are refused');
  assert.equal((await inv('dee', 'daring_dee')).status, 400, 'you cannot challenge yourself');
  assert.equal((await inv('eli', 'Fay Finder')).status, 403, 'only players in the race can invite');
  const sent = await inv('dee', 'eli sleuth');
  assert.equal(sent.status, 200);
  assert.equal(sent.body.invited, 'Eli Sleuth', 'names match however they are typed');
  assert.equal((await inv('dee', 'Eli Sleuth')).body.already, true, 'a second invite to the same race is not sent again');

  const list = await call('/v1/invites', { as: 'eli', method: 'GET' });
  assert.equal(list.body.invites.length, 1);
  assert.equal(list.body.invites[0].from, 'Daring Dee');
  assert.equal(list.body.invites[0].code, code);
  assert.equal((await call('/v1/invites', { as: 'fay', method: 'GET' })).body.invites.length, 0, 'others see nothing');

  let standing = await call(`/v1/races/${code}`, { as: 'dee', method: 'GET' });
  assert.deepEqual(standing.body.players.map((p) => [p.name, p.status]), [['Daring Dee', 'solving'], ['Eli Sleuth', 'invited']], 'the host sees who was challenged');

  // Eli accepts by joining.
  assert.equal((await call(`/v1/races/${code}/join`, { as: 'eli' })).status, 200);
  assert.equal((await call('/v1/invites', { as: 'eli', method: 'GET' })).body.invites.length, 0, 'an accepted challenge leaves the list');
  standing = await call(`/v1/races/${code}`, { as: 'dee', method: 'GET' });
  assert.deepEqual(standing.body.players.map((p) => p.status), ['solving', 'solving']);
  assert.equal((await inv('dee', 'Eli Sleuth')).status, 409, 'a player already in the race is not invited');

  // Eli brings Fay in; Fay says no, and stays a no.
  await inv('eli', 'Fay Finder');
  const fayList = await call('/v1/invites', { as: 'fay', method: 'GET' });
  assert.equal(fayList.body.invites[0].from, 'Eli Sleuth');
  await call(`/v1/invites/${fayList.body.invites[0].id}/decline`, { as: 'fay' });
  assert.equal((await call('/v1/invites', { as: 'fay', method: 'GET' })).body.invites.length, 0);
  assert.equal((await inv('dee', 'Fay Finder')).body.already, true, 'a declined challenge is not sent again');
  standing = await call(`/v1/races/${code}`, { as: 'dee', method: 'GET' });
  assert.equal(standing.body.players.find((p) => p.name === 'Fay Finder').status, 'declined');

  // Fay turns challenges off.
  const off = await call('/v1/profile', { as: 'fay', method: 'PUT', body: { acceptInvites: false } });
  assert.equal(off.body.screenName, 'Fay Finder', 'the switch keeps the name');
  assert.equal((await call('/v1/profile', { as: 'fay', method: 'GET' })).body.acceptInvites, false);
  const other = await call('/v1/races', { as: 'dee', body: { puzzle: puzzle('invite-story-2'), public: false } });
  const refused = await inv('dee', 'Fay Finder', other.body.code);
  assert.equal(refused.status, 403);
  assert.match(refused.body.message, /not taking challenges/);

  // Leaving the scoreboard removes challenges too.
  await call('/v1/profile', { as: 'eli', method: 'DELETE' });
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM race_invites WHERE from_id = 'eli' OR to_id = 'eli'").first()).n, 0);
});

test('an account that left without choosing a name gets a suggested one and is asked to keep or change it', async () => {
  const uid = 'auto-named-1';
  // Signed in just now: still time to choose at sign-up, so no name yet.
  let r = await call('/v1/profile', { as: uid, method: 'GET' });
  assert.equal(r.status, 200);
  assert.equal(r.body.screenName, null);
  assert.equal(r.body.autoNamed, false);
  // Twenty minutes later the next sign-in gives it a suggested, approved name.
  await db.prepare('UPDATE account_logins SET first_at = first_at - ?2 WHERE user_id = ?1').bind(uid, 20 * 60_000).run();
  r = await call('/v1/profile', { as: uid, method: 'GET' });
  assert.equal(r.status, 200);
  assert.ok(isSuggestedName(r.body.screenName), r.body.screenName);
  assert.equal(r.body.autoNamed, true);
  assert.equal(r.body.nameApproved, true);
  const picked = r.body.screenName;
  // The same name on the next sign-in, still waiting for the player to keep it.
  r = await call('/v1/profile', { as: uid, method: 'GET' });
  assert.equal(r.body.screenName, picked);
  assert.equal(r.body.autoNamed, true);
  // Keeping it clears the flag.
  r = await call('/v1/profile', { as: uid, method: 'PUT', body: { screenName: picked } });
  assert.equal(r.status, 200);
  assert.equal(r.body.autoNamed, false);
  r = await call('/v1/profile', { as: uid, method: 'GET' });
  assert.equal(r.body.autoNamed, false);
});

test('the hourly run names every account still without a name', async () => {
  const { nameNamelessAccounts } = await import('../src/auto-names.js');
  const old = Date.now() - 2 * 3600_000;
  await db.prepare('INSERT INTO sync_users (user_id, rev, created_at) VALUES (?1, 0, ?2)').bind('auto-named-old-sync', old).run();
  await db.prepare('INSERT INTO account_logins (user_id, first_at, last_at, counted) VALUES (?1, ?2, ?2, 1)').bind('auto-named-old-login', old).run();
  await db.prepare('INSERT INTO account_logins (user_id, first_at, last_at, counted) VALUES (?1, ?2, ?2, 1)').bind('auto-named-new', Date.now()).run();
  await db.prepare('INSERT INTO account_logins (user_id, first_at, last_at, counted) VALUES (?1, ?2, ?2, 1)').bind('auto-named-banned', old).run();
  await db.prepare("INSERT INTO bans (user_id, reason, banned_by, banned_at, until) VALUES ('auto-named-banned', 'test', 'test', 1, NULL)").run();
  const named = await nameNamelessAccounts({ DB: db });
  const uids = named.map((x) => x.uid).sort();
  assert.ok(uids.includes('auto-named-old-sync'));
  assert.ok(uids.includes('auto-named-old-login'));
  assert.ok(!uids.includes('auto-named-new'));
  assert.ok(!uids.includes('auto-named-banned'));
  for (const x of named) assert.ok(isSuggestedName(x.name));
  const row = await db.prepare('SELECT auto_named, name_key FROM players WHERE user_id = ?1').bind('auto-named-old-sync').first();
  assert.equal(row.auto_named, 1);
  assert.ok(await db.prepare('SELECT 1 FROM name_reviews WHERE user_id = ?1 AND name_key = ?2').bind('auto-named-old-sync', row.name_key).first());
  // Nothing left to do on a second run.
  assert.equal((await nameNamelessAccounts({ DB: db })).filter((x) => x.uid.startsWith('auto-named-old')).length, 0);
});
