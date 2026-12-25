// The admin dashboard's Game stats page: every game's numbers side by side,
// each game on its own, and the running of the app around them.
//
//   GET /admin/v1/game-stats?days=   (viewer)  { since, days, games: [...], totals, ops }
//
// Each game comes from its own anonymous play table: plays (The Fantastical
// Logic Grid), np_plays (NINETIMESNINE) and kit_plays (the grid-kit games and
// Crossword, by game). Races and scoreboard points come from races, race_entries
// and scores (by their game column); ideas, problems and Report a Problem from
// feedback and puzzle_reports (by the game the player sent them from).
//
// ops is the operational side for the same period: app errors, which app
// versions and platforms players are on, accounts made and deleted, guests'
// puzzles today, owner alerts waiting, and when the nightly cleanup last ran.
// The live health of every service is on the Status page; this page links there.
//
// Every query stands alone and an empty answer is used if a table is not there
// yet, so one missing table never blanks the page. Nothing here changes anything
// and nothing personal is read: only counts.

import { KIT_GAMES } from './kit-games.js';

const DAY = 24 * 3600_000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

// Every game, in the order the app shows them. key: the play table's id (and
// races/scores game id); fb: the id ideas and reports carry (feedback.js GAMES);
// view: the game's own section in the dashboard.
export const GAME_LIST = [
  { key: 'flg', fb: 'logic-grid', name: 'The Fantastical Logic Grid', view: 'fantastical', dash: 'flg' },
  { key: 'np', fb: 'number-place', name: 'NINETIMESNINE', view: 'numberplace', dash: 'ntn' },
  { key: 'cm', fb: 'cage-math', view: 'cagemath' },
  { key: 'sc', fb: 'sum-cross', view: 'sumcross' },
  { key: 'pg', fb: 'picture-grid', view: 'picturegrid' },
  { key: 'ml', fb: 'more-or-less', view: 'moreorless' },
  { key: 'sk', fb: 'skyline', view: 'skyline' },
  { key: 'sf', fb: 'star-field', view: 'starfield' },
  { key: 'll', fb: 'loop-line', view: 'loopline' },
  { key: 'ib', fb: 'island-bridges', view: 'islandbridges' },
  { key: 'cw', fb: 'crossword', view: 'crossword' },
].map((g) => ({ dash: g.key, name: KIT_GAMES[g.key]?.name, ...g }));

const OPEN_REPORTS = "('new', 'checking', 'needs_fix', 'manual', 'page')";

// The same summary columns for each play table. The Logic Grid's level column
// is tier; the others' is level.
const SUMMARY = `COUNT(*) AS games, COALESCE(SUM(outcome = 'solved'), 0) AS solved, COALESCE(SUM(outcome = 'revealed'), 0) AS revealed,
  COALESCE(SUM(outcome = 'abandoned'), 0) AS abandoned, AVG(CASE WHEN outcome = 'solved' THEN minutes END) AS minutes,
  AVG(hints) AS hints, AVG(mistakes) AS mistakes, COUNT(rating) AS rated, AVG(rating) AS rating,
  COALESCE(SUM(feel = 'easy'), 0) AS easy, COALESCE(SUM(feel = 'right'), 0) AS rightFeel, COALESCE(SUM(feel = 'hard'), 0) AS hard,
  COALESCE(SUM(mode = 'daily'), 0) AS daily, MAX(day) AS last`;
// All play tables as one: g is the game key.
const ALL_PLAYS = `SELECT 'flg' AS g, day, platform, version, outcome, tier AS level FROM plays
  UNION ALL SELECT 'np', day, platform, version, outcome, level FROM np_plays
  UNION ALL SELECT game, day, platform, version, outcome, level FROM kit_plays`;

const round = (v, d = 1) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

export async function gameStats(env, days = 30, now = Date.now()) {
  const db = env.DB;
  const since = isoDay(now - (days - 1) * DAY);
  const prev = isoDay(now - (2 * days - 1) * DAY);
  const sinceMs = Date.parse(`${since}T00:00:00Z`);
  const today = isoDay(now);
  const q = (sql, ...args) => db.prepare(sql).bind(...args).all().then((r) => r.results || []).catch(() => []);
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first().catch(() => null);

  const [flg, np, kit, prevRows, byDay, byPlatform, byLevel, races, entries, scores, feedback, openFeedback, reports,
    errors, errorsByDay, errorsTop, versions, accounts, guests, alertsWaiting, upkeep, visits] = await Promise.all([
    q(`SELECT 'flg' AS g, ${SUMMARY} FROM plays WHERE day >= ?1`, since),
    q(`SELECT 'np' AS g, ${SUMMARY} FROM np_plays WHERE day >= ?1`, since),
    q(`SELECT game AS g, ${SUMMARY} FROM kit_plays WHERE day >= ?1 GROUP BY game`, since),
    q(`SELECT g, COUNT(*) AS games, COALESCE(SUM(outcome = 'solved'), 0) AS solved FROM (${ALL_PLAYS}) WHERE day >= ?1 AND day < ?2 GROUP BY g`, prev, since),
    q(`SELECT g, day, COUNT(*) AS games, COALESCE(SUM(outcome = 'solved'), 0) AS solved FROM (${ALL_PLAYS}) WHERE day >= ?1 GROUP BY g, day`, since),
    q(`SELECT g, platform AS id, COUNT(*) AS n FROM (${ALL_PLAYS}) WHERE day >= ?1 GROUP BY g, platform`, since),
    q(`SELECT g, level AS id, COUNT(*) AS n, COALESCE(SUM(outcome = 'solved'), 0) AS solved FROM (${ALL_PLAYS}) WHERE day >= ?1 GROUP BY g, level`, since),
    q('SELECT game AS g, COUNT(*) AS n FROM races WHERE created_at >= ?1 GROUP BY game', sinceMs),
    q('SELECT r.game AS g, COUNT(*) AS n, COALESCE(SUM(e.solved), 0) AS solved FROM race_entries e JOIN races r ON r.code = e.code WHERE e.joined_at >= ?1 GROUP BY r.game', sinceMs),
    q('SELECT game AS g, COUNT(*) AS n, COUNT(DISTINCT user_id) AS players, COALESCE(SUM(points), 0) AS points FROM scores WHERE created_at >= ?1 GROUP BY game', sinceMs),
    q('SELECT game AS g, kind, COUNT(*) AS n FROM feedback WHERE created_at >= ?1 GROUP BY game, kind', sinceMs),
    q("SELECT game AS g, kind, COUNT(*) AS n FROM feedback WHERE status = 'new' GROUP BY game, kind"),
    q(`SELECT game AS g, COUNT(*) AS n, COALESCE(SUM(created_at >= ?1), 0) AS recent FROM puzzle_reports WHERE created_at >= ?1 OR status IN ${OPEN_REPORTS} GROUP BY game`, sinceMs)
      .then(async (rows) => {
        const open = await q(`SELECT game AS g, COUNT(*) AS n FROM puzzle_reports WHERE status IN ${OPEN_REPORTS} GROUP BY game`);
        const o = Object.fromEntries(open.map((r) => [r.g, r.n]));
        return rows.map((r) => ({ g: r.g, recent: r.recent, open: o[r.g] || 0 }));
      }),
    one('SELECT COUNT(DISTINCT fingerprint) AS kinds, COALESCE(SUM(count), 0) AS n FROM app_errors WHERE day >= ?1', since),
    q('SELECT day, COALESCE(SUM(count), 0) AS n FROM app_errors WHERE day >= ?1 GROUP BY day', since),
    q('SELECT message, platform, version, SUM(count) AS n, MAX(day) AS last FROM app_errors WHERE day >= ?1 GROUP BY fingerprint ORDER BY n DESC LIMIT 5', since),
    q(`SELECT version AS id, COUNT(*) AS n FROM (${ALL_PLAYS}) WHERE day >= ?1 AND version IS NOT NULL GROUP BY version ORDER BY n DESC LIMIT 8`, isoDay(now - 6 * DAY)),
    one('SELECT COALESCE(SUM(made), 0) AS made, COALESCE(SUM(deleted), 0) AS deleted FROM account_days WHERE day >= ?1', since),
    // Each guest puzzle is counted once under its device (who 'd:...') and once under its connection ('n:...').
    one("SELECT COUNT(*) AS devices, COALESCE(SUM(n), 0) AS n FROM guest_plays WHERE day = ?1 AND who LIKE 'd:%'", today),
    one('SELECT COUNT(*) AS n FROM alert_queue WHERE sent_at IS NULL'),
    one('SELECT MAX(ran_at) AS at FROM upkeep_log'),
    q('SELECT who, COALESCE(SUM(n), 0) AS n FROM visit_stats WHERE day >= ?1 GROUP BY who', since),
  ]);

  const by = (rows) => Object.fromEntries(rows.map((r) => [r.g, r]));
  const summary = by([...flg, ...np, ...kit]);
  const prevBy = by(prevRows);
  const dayList = Array.from({ length: days }, (_, i) => isoDay(sinceMs + i * DAY));
  const games = GAME_LIST.map((g) => {
    const s = summary[g.key] || {};
    const n = s.games || 0;
    const perDay = Object.fromEntries(byDay.filter((r) => r.g === g.key).map((r) => [r.day, r.games]));
    const fb = (kind, rows) => rows.filter((r) => r.g === g.fb && r.kind === kind).reduce((a, r) => a + r.n, 0);
    const rep = reports.find((r) => r.g === g.fb) || {};
    return {
      key: g.key, name: g.name, view: g.view, dash: g.dash,
      games: n, solved: s.solved || 0, revealed: s.revealed || 0, abandoned: s.abandoned || 0, daily: s.daily || 0,
      solveRate: n ? round((s.solved || 0) / n, 3) : null,
      minutes: round(s.minutes), hints: round(s.hints), mistakes: round(s.mistakes),
      rated: s.rated || 0, rating: round(s.rating, 2),
      feel: { easy: s.easy || 0, right: s.rightFeel || 0, hard: s.hard || 0 },
      lastPlayed: s.last || null,
      previous: prevBy[g.key]?.games || 0,
      perDay: dayList.map((d) => perDay[d] || 0),
      platforms: byPlatform.filter((r) => r.g === g.key).sort((a, b) => b.n - a.n).map(({ id, n: c }) => ({ id, n: c })),
      levels: byLevel.filter((r) => r.g === g.key).sort((a, b) => b.n - a.n).map(({ id, n: c, solved }) => ({ id, n: c, solved })),
      races: races.find((r) => r.g === g.key)?.n || 0,
      raceEntries: entries.find((r) => r.g === g.key)?.n || 0,
      raceFinished: entries.find((r) => r.g === g.key)?.solved || 0,
      scores: scores.find((r) => r.g === g.key)?.n || 0,
      scorePlayers: scores.find((r) => r.g === g.key)?.players || 0,
      ideas: fb('idea', feedback), problems: fb('problem', feedback),
      ideasOpen: fb('idea', openFeedback), problemsOpen: fb('problem', openFeedback),
      reports: rep.recent || 0, reportsOpen: rep.open || 0,
    };
  });
  const sum = (k) => games.reduce((a, g) => a + (g[k] || 0), 0);
  const totals = {
    games: sum('games'), solved: sum('solved'), previous: sum('previous'), daily: sum('daily'), races: sum('races'),
    ideas: sum('ideas'), problems: sum('problems'), reports: sum('reports'), reportsOpen: sum('reportsOpen'),
    perDay: dayList.map((_, i) => games.reduce((a, g) => a + g.perDay[i], 0)),
    platforms: Object.entries(byPlatform.reduce((m, r) => ({ ...m, [r.id]: (m[r.id] || 0) + r.n }), {})).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n })),
  };
  const errDay = Object.fromEntries(errorsByDay.map((r) => [r.day, r.n]));
  const ops = {
    errors: { n: errors?.n || 0, kinds: errors?.kinds || 0, perDay: dayList.map((d) => errDay[d] || 0), top: errorsTop.map((r) => ({ message: String(r.message).slice(0, 160), platform: r.platform, version: r.version, n: r.n, last: r.last })) },
    versions,
    accounts: { made: accounts?.made || 0, deleted: accounts?.deleted || 0 },
    guestsToday: { devices: guests?.devices || 0, puzzles: guests?.n || 0 },
    visits: Object.fromEntries(visits.map((r) => [r.who, r.n])),
    alertsWaiting: alertsWaiting?.n || 0,
    lastCleanup: upkeep?.at || null,
  };
  return { since, days, dayList, games, totals, ops, checkedAt: now };
}
