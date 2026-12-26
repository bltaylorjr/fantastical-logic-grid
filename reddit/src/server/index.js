// The Reddit app's server (Devvit Web). Bundled by build.mjs into
// dist/server/index.cjs. Routes:
//   GET  /api/case                  today's case for this post (no answers) and the board
//   POST /api/solve { marks }       checks the marks, records the time
//   POST /internal/scheduler/daily-case   each morning, then hourly until evening
//                                 (devvit.json cron): posts the day's case if it is not up yet
//   POST /internal/menu/post-today        moderator menu: post it now
//   POST /internal/on-install             installed or updated: post the day's case if it is not up yet
import { createServer, context, getServerPort, reddit, redis } from '@devvit/web/server';
import { loadCase, postCase, forPlayer, startClock, solve, leaderboard, postTitle, todayEastern, validDate } from './logic.js';
// The cases bundled at upload time (scripts/bundle-cases.mjs); see logic.js.
import bundle from './cases.json';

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
  return validDate(d) ? d : todayEastern();
}

const postToday = () => postCase({
  date: todayEastern(), subreddit: context.subredditName, redis, bundle,
  submit: ({ date, puzzle }) => reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: postTitle(date, puzzle),
    entry: 'default',
    postData: { date },
    textFallback: { text: `Today's logic grid case: ${puzzle.title}. Open the post to play, or play at https://thelogicgrid.com/daily/` },
  }),
});

const routes = {
  // The small launch card in the feed: what the case is and how it is going,
  // without starting the player's clock (that starts when they open the case).
  'GET /api/summary': async () => {
    const date = await postDate();
    const user = context.userId || null;
    const puzzle = await loadCase(date, { redis, bundle });
    const solved = user ? await redis.zScore(`board:${date}`, user) : null;
    const board = await leaderboard(date, user, { redis });
    return { date, title: puzzle.title, difficulty: puzzle.difficulty?.name || '', solvers: board.solvers, solvedIn: solved ?? null };
  },
  'GET /api/case': async () => {
    const date = await postDate();
    const user = context.userId || null;
    const puzzle = await loadCase(date, { redis, bundle });
    const started = user ? await startClock(date, user, { redis, now: Date.now() }) : null;
    const solved = user ? await redis.zScore(`board:${date}`, user) : null;
    return { date, puzzle: forPlayer(puzzle), started, solvedIn: solved ?? null, board: await leaderboard(date, user, { redis }), signedIn: !!user };
  },
  'POST /api/solve': async (body) => {
    const date = await postDate();
    const user = context.userId;
    if (!user) return { ok: false, why: 'Sign in to Reddit to go on the board.' };
    const puzzle = await loadCase(date, { redis, bundle });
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
    try {
      const r = await postToday();
      if (!r.id) return { showToast: 'Today\'s case is being posted. Refresh in a minute.' };
      return { showToast: 'Today\'s case is posted.', navigateTo: r.url || `https://www.reddit.com/comments/${r.id.replace(/^t3_/, '')}` };
    }
    catch (e) { return { showToast: `Could not post: ${String(e.message || e)}` }; }
  },
  // Never fail the install: the hourly task posts the case later if this fails.
  'POST /internal/on-install': async () => { await postToday().catch((e) => console.log(`Post after install or update skipped: ${e.message || e}`)); return {}; },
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
