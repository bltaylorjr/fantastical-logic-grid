# The Daily Case File on Reddit

A Reddit app (Devvit Web) that posts the website's daily puzzle to the game's
subreddit every morning (11:05 UTC, about 6 am Eastern; tried again every hour
until evening if it is not up, never posted twice) and lets people solve
it right in the post. Admin: **Editions > Reddit daily game**.

- `src/server/index.js`: Devvit's server. Takes the day's case from the cases bundled
  with the app (`src/server/cases.json`) and keeps it in Redis, sends it to the post without the answers, checks a solve on the
  server, times it from when that player first opened the case, and keeps
  the day's board of fastest solvers.
- `src/server/logic.js`: the parts that do not need Reddit (tested in
  `test/logic.test.mjs`).
- `src/client/`: the post's page: story, clues and the grid (tap: X, then ●).
- `devvit.json`: the post, the server, the hourly cron, the install and update triggers, a
  moderator menu item **Post today's case**. No fetch permission: the app
  makes no outside requests.
- `scripts/bundle-cases.mjs`: run by `npm run build`. Writes
  `src/server/cases.json`: yesterday, today and the next 60 days of the
  website's daily puzzle, from the site's own daily chain (`dailyChain` in
  `scripts/seo.mjs`), so Reddit and the website get the same case. It holds
  answers for days not yet out, so it is git-ignored and only goes into the
  app's server bundle.

## Fetch Domains

None. Reddit's HTTP fetch policy refuses personal domains, so instead of
fetching `thelogicgrid.com` the app carries its cases. The **Reddit app**
workflow uploads a fresh set every Sunday and installs it on r/TheLogicGrid
(about 60 days ahead, so a failed week still leaves about 7 weeks of cases). A change planned in the
admin dashboard for a day already bundled reaches Reddit with the next upload;
a day already played on Reddit never changes.

## Build and upload

```
cd reddit && npm install && npm run build && npm test && node test/client.e2e.cjs
npx devvit upload
```

The **Reddit app** workflow (`.github/workflows/reddit-app.yml`, admin
**Build now**) builds and tests it, then uploads and installs it when the GitHub secret
`DEVVIT_AUTH_TOKEN` is set. The CLI reads that variable in place of
`~/.devvit/token`: its value is the whole contents of that file after
`npx devvit login` on any computer.

## Owner steps

1. Make a Reddit account for the game and log in at https://developers.reddit.com.
2. Create the subreddit r/TheLogicGrid (or change `dev.subreddit` in `devvit.json`).
3. On a computer with Node.js: `npx devvit login`, then copy the contents of
   `~/.devvit/token` (Windows: `%USERPROFILE%\.devvit\token`) into the GitHub
   secret `DEVVIT_AUTH_TOKEN` (Connections and setup > Reddit daily game).
4. Press **Build now** on the admin page; then install the app on the
   subreddit from https://developers.reddit.com/my/apps. It posts the first
   case when installed and a new one each morning.
5. Before publishing, add the terms
   (`https://thelogicgrid.com/terms/`) and privacy (`https://thelogicgrid.com/privacy/`)
   links at https://developers.reddit.com/apps/logic-grid-daily/developer-settings,
   then run `npx devvit publish` (unlisted). Approval comes by email.
6. Community text (sidebar, rules, welcome post) is in `COMMUNITY.md`; profile
   and app listing text in `PROFILE.md`; banner and icon in `media/marketing/`
   (`tools/reddit/` rebuilds them). Reddit Developer Funds: check the current terms on
   developers.reddit.com before counting on payouts.
