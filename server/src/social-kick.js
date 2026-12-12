// Starts the morning social posts on time. GitHub's own schedule can run hours
// late when it is busy (4 Dec 2026: the 8:41 am daily puzzle post started at
// 4:38 pm), so the Worker's hourly cron (23 minutes past) starts them itself:
//   12:23 am New York time -> pages.yml (the site build that publishes the new day's puzzles)
//   8:23 am New York time  -> daily-puzzle-social.yml (today's daily puzzles)
//   10:23 am New York time -> marketing-post.yml, mode post (approved ads due today)
// The GitHub schedules stay as a backup. A second run is safe: sites that
// already have today's puzzle are skipped, and posted ads are no longer due.
// Needs the optional GITHUB_DISPATCH_TOKEN Worker secret; without it nothing
// changes and the GitHub schedules post as before. Pausing still works the same
// way (repository variable DAILY_PUZZLE_SOCIAL = off, admin marketing_autopost).
const REPO_API = 'https://api.github.com/repos/bltaylorjr/fantastical-logic-grid/actions/workflows';

export const SOCIAL_KICKS = [
  { hour: 0, workflow: 'pages.yml', inputs: {} }, // 12:23 am: publish the new day's puzzles on time
  { hour: 8, workflow: 'daily-puzzle-social.yml', inputs: {} },
  { hour: 10, workflow: 'marketing-post.yml', inputs: { mode: 'post' } },
];

export const nyHour = (ms) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date(ms)));

export async function kickSocialPosts(env, at = Date.now(), fetcher = fetch) {
  if (!env.GITHUB_DISPATCH_TOKEN) return { started: [], why: 'no token' };
  const hour = nyHour(at);
  const started = [];
  for (const k of SOCIAL_KICKS.filter((x) => x.hour === hour)) {
    try {
      const res = await fetcher(`${REPO_API}/${k.workflow}/dispatches`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'flg-api', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: 'main', inputs: k.inputs }),
      });
      started.push({ workflow: k.workflow, ok: res.ok, status: res.status });
    } catch (e) {
      started.push({ workflow: k.workflow, ok: false, error: String(e?.message || e).slice(0, 100) });
    }
  }
  return { started };
}
