// The Daily Case File on Reddit: the parts that do not need Reddit, so they
// can be tested on their own (test/logic.test.mjs). index.js wires them to
// Devvit's server, Redis and Reddit API.
//
// The puzzle is the website's own daily puzzle (thelogicgrid.com/daily/),
// bundled into the app at upload time (no outside requests), so
// Reddit players and website players solve the same case each day. A solve
// counts only when the server checks the marks against the answer, and the
// time runs from when that player first opened the case (kept on the server).
import { isSolved } from '../../../engine/src/play.js';

export const CASE_START = '2026-10-25'; // Case #1, as on the website (web/js/daily.js)
export const caseNumber = (d) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${CASE_START}T00:00:00Z`)) / 86400_000) + 1;
// Days run on US Eastern time, like the website's daily puzzle.
export const todayEastern = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
const DATE = /^20\d\d-\d\d-\d\d$/;
export const validDate = (d) => typeof d === 'string' && DATE.test(d);

export const postTitle = (date, puzzle) => `Daily Case File #${caseNumber(date)}: ${puzzle.title} (${puzzle.difficulty?.name || 'Daily'})`;

// What the player's screen gets: everything but the answers.
export function forPlayer(puzzle) {
  const { solution, answerKey, solvePath, notes, ...rest } = puzzle;
  return { ...rest, questions: puzzle.questions.map(({ answer, ...q }) => q) };
}

// Finds the day's case in the cases bundled with the app (src/server/cases.json,
// written by scripts/bundle-cases.mjs from the website's own daily chain), so
// the app makes no outside requests. The first time a day is used it is kept
// in Redis, so a later upload can never change a case people already played.
export async function loadCase(date, { redis, bundle }) {
  if (!validDate(date)) throw new Error('bad date');
  const key = `case:${date}`;
  const kept = await redis.get(key);
  if (kept) return JSON.parse(kept);
  const puzzle = bundle?.cases?.[date];
  if (!puzzle?.categories || !puzzle?.solution) throw new Error(`This version of the app has no case for ${date}.`);
  await redis.set(key, JSON.stringify(puzzle));
  return puzzle;
}

const dayBefore = (d) => new Date(Date.parse(`${d}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

// Posts the day's case, once: every later call (the hourly retries, an update,
// the moderator menu) finds it posted and does nothing. If today's case is
// somehow missing, the day before's is used rather than failing.
// submit({ date, puzzle }) makes the Reddit post and returns { id, url }.
export async function postCase({ date, subreddit, redis, bundle, submit }) {
  let puzzle;
  try {
    puzzle = await loadCase(date, { redis, bundle });
  } catch (e) {
    date = dayBefore(date);
    puzzle = await loadCase(date, { redis, bundle }).catch(() => { throw e; });
  }
  const key = `posted:${subreddit}:${date}`;
  const done = await redis.get(key);
  if (done) return { posted: false, id: done };
  // Two calls at the same moment must not both post. The claim runs out by
  // itself, so a call that died halfway does not block the next retry. Reading
  // it back shows whose it is, whatever Redis answers when the key was taken.
  const claim = `posting:${subreddit}:${date}`;
  const mine = `${Date.now()}-${Math.random()}`;
  await redis.set(claim, mine, { nx: true, expiration: new Date(Date.now() + 10 * 60_000) });
  if ((await redis.get(claim)) !== mine) return { posted: false, id: null };
  let post;
  try { post = await submit({ date, puzzle }); } catch (e) { await redis.del(claim).catch(() => {}); throw e; }
  await redis.set(key, post.id);
  return { posted: true, id: post.id, url: post.url };
}

// marks: [{ a, b, mark: 'O' | 'X' }], at most one per pair of items.
export function cleanMarks(marks) {
  if (!Array.isArray(marks) || marks.length > 2000) return null;
  const out = [];
  for (const m of marks) {
    if (!m || typeof m.a !== 'string' || typeof m.b !== 'string' || !['O', 'X'].includes(m.mark) || m.a.length > 40 || m.b.length > 40) return null;
    out.push({ a: m.a, b: m.b, mark: m.mark });
  }
  return out;
}

// Records the first time a player opens a case; returns when that was.
export async function startClock(date, user, { redis, now }) {
  const key = `start:${date}:${user}`;
  const was = await redis.get(key);
  if (was) return Number(was);
  await redis.set(key, String(now));
  return now;
}

// Checks a solve and, the first time, puts the player's time on the board.
export async function solve(date, user, marks, { redis, puzzle, now }) {
  const clean = cleanMarks(marks);
  if (!clean) return { ok: false, why: 'Those marks could not be read.' };
  if (!isSolved(puzzle, clean)) return { ok: false, why: 'Not solved yet: some marks are wrong or missing.' };
  const board = `board:${date}`;
  const already = await redis.zScore(board, user);
  if (already != null) return { ok: true, seconds: already, first: false };
  const start = Number(await redis.get(`start:${date}:${user}`)) || now;
  const seconds = Math.max(5, Math.round((now - start) / 1000));
  await redis.zAdd(board, { member: user, score: seconds });
  return { ok: true, seconds, first: true };
}

export async function leaderboard(date, user, { redis }) {
  const board = `board:${date}`;
  const top = await redis.zRange(board, 0, 9, { by: 'rank' });
  const count = await redis.zCard(board);
  const mine = user ? await redis.zRank(board, user) : null;
  return { top: top.map((x, i) => ({ rank: i + 1, user: x.member, seconds: x.score })), solvers: count, myRank: mine == null ? null : mine + 1 };
}

export const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
