// The Reddit app's server (Devvit Web). Bundled by build.mjs into
// dist/server/index.cjs. Routes:
//   GET  /api/case                  today's case for this post (no answers) and the board
//   POST /api/solve { marks }       checks the marks, records the time
//   POST /internal/scheduler/daily-case   each morning (devvit.json cron): posts the day's case
//   POST /internal/menu/post-today        moderator menu: post it now
//   POST /internal/on-install             post the first case when installed
import { createServer, context, getServerPort, reddit, redis } from '@devvit/web/server';
import { loadCase, forPlayer, startClock, solve, leaderboard, postTitle, todayUtc, validDate } from './logic.js';

const json = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const readBody = (req) => new Promise((resolve) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 100_000) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch (e) { resolve({}); } });
});

async function postDate() {
  const d = context.postData?.date;
  return validDate(d) ? d : todayUtc();
}

async function postToday() {
  const date = todayUtc();
  const done = await redis.get(`posted:${context.subredditName}:${date}`);
  if (done) return { navigateTo: `https://www.reddit.com/comments/${done}` };
  const puzzle = await loadCase(date, { redis, fetcher: fetch });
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
  'POST /internal/menu/post-today': async () => ({ showToast: 'Today\'s case is posted.', ...(await postToday()) }),
  'POST /internal/on-install': async () => { await postToday(); return {}; },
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
