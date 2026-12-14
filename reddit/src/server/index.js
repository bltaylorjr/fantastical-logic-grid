// The Reddit app's server (Devvit Web). Bundled by build.mjs into
// dist/server/index.cjs. Routes:
//   GET  /api/case                  today's case for this post (no answers) and the board
//   POST /api/solve { marks }       checks the marks, records the time
//   POST /internal/scheduler/daily-case   each morning (devvit.json cron): posts the day's case
//   POST /internal/menu/post-today        moderator menu: post it now
//   POST /internal/on-install             post the first case when installed
import { createServer, context, getServerPort, reddit, redis } from '@devvit/web/server';
import { loadCase, forPlayer, startClock, solve, leaderboard, postTitle, todayUtc, validDate } from './logic.js';

// Devvit refuses replies without a Content-Length, so always send one.
const json = (res, status, body) => {
  const s = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(s) });
  res.end(s);
};
const readBody = (req) => new Promise((resolve) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 100_000) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch (e) { resolve({}); } });
});

async function postDate() {
  const d = context.postData?.date;
  return validDate(d) ? d : todayUtc();
}

// The website publishes each UTC day's case just after midnight Eastern
// (04:17 or 05:17 UTC), so before then "today" has no case yet: post the
// newest one there is, yesterday's, rather than failing.
const dayBefore = (d) => new Date(Date.parse(`${d}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

async function postToday() {
  let date = todayUtc();
  let puzzle;
  try {
    puzzle = await loadCase(date, { redis, fetcher: fetch });
  } catch (e) {
    date = dayBefore(date);
    puzzle = await loadCase(date, { redis, fetcher: fetch }).catch(() => { throw e; });
  }
  const done = await redis.get(`posted:${context.subredditName}:${date}`);
  if (done) return { navigateTo: `https://www.reddit.com/comments/${done}` };
  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: postTitle(date, puzzle),
    entry: 'default',
    postData: { date },
    textFallback: { text: `Today's logic grid case: ${puzzle.title}. Open the post to play, or play at https://thelogicgrid.com/daily/` },
  });
  await redis.set(`posted:${context.subredditName}:${date}`, post.id);
  return { navigateTo: post.url };
}

const routes = {
  // The small launch card in the feed: what the case is and how it is going,
  // without starting the player's clock (that starts when they open the case).
  'GET /api/summary': async () => {
    const date = await postDate();
    const user = context.userId || null;
    const puzzle = await loadCase(date, { redis, fetcher: fetch });
    const solved = user ? await redis.zScore(`board:${date}`, user) : null;
    const board = await leaderboard(date, user, { redis });
    return { date, title: puzzle.title, difficulty: puzzle.difficulty?.name || '', solvers: board.solvers, solvedIn: solved ?? null };
  },
  'GET /api/case': async () => {
    const date = await postDate();
    const user = context.userId || null;
    const puzzle = await loadCase(date, { redis, fetcher: fetch });
    const started = user ? await startClock(date, user, { redis, now: Date.now() }) : null;
    const solved = user ? await redis.zScore(`board:${date}`, user) : null;
    return { date, puzzle: forPlayer(puzzle), started, solvedIn: solved ?? null, board: await leaderboard(date, user, { redis }), signedIn: !!user };
  },
  'POST /api/solve': async (body) => {
    const date = await postDate();
    const user = context.userId;
    if (!user) return { ok: false, why: 'Sign in to Reddit to go on the board.' };
    const puzzle = await loadCase(date, { redis, fetcher: fetch });
    const r = await solve(date, user, body.marks, { redis, puzzle, now: Date.now() });
    if (!r.ok) return r;
    const board = await leaderboard(date, user, { redis });
    // Show names on the board: keep each solver's Reddit name beside their id.
    const name = await reddit.getCurrentUsername().catch(() => null);
    if (name) await redis.hSet(`names:${date}`, { [user]: name });
    return { ...r, board };
  },
  'POST /internal/scheduler/daily-case': async () => { await postToday(); return {}; },
  // Show the moderator why it failed instead of a bare error.
  'POST /internal/menu/post-today': async () => {
    try { return { showToast: 'Today\'s case is posted.', ...(await postToday()) }; }
    catch (e) { return { showToast: `Could not post: ${String(e.message || e)}` }; }
  },
  // Never fail the install: until Reddit approves fetching thelogicgrid.com
  // the first post cannot be made, and the morning task posts it later.
  'POST /internal/on-install': async () => { await postToday().catch((e) => console.log(`First post skipped: ${e.message || e}`)); return {}; },
};

const server = createServer(async (req, res) => {
  const path = String(req.url || '').split('?')[0];
  const route = routes[`${req.method} ${path}`];
  if (!route) return json(res, 404, { error: 'not found' });
  try {
    const body = req.method === 'POST' ? await readBody(req) : {};
    const out = await route(body);
    // Names for the board, added after the scores.
    if (out?.board?.top?.length) {
      const date = await postDate();
      const names = await redis.hGetAll(`names:${date}`).catch(() => ({}));
      out.board.top = out.board.top.map((t) => ({ ...t, user: names?.[t.user] || 'a solver' }));
    }
    json(res, 200, out);
  } catch (e) {
    json(res, 500, { error: String(e.message || e) });
  }
});
server.listen(getServerPort());
