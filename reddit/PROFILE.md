# u/thelogicgrid profile and the logic-grid-daily app listing

Paste-ready text. Pictures are in `media/marketing/` (see the last section).

## u/thelogicgrid profile

Open https://www.reddit.com/settings/profile while signed in as u/thelogicgrid.

| Field | Value |
| --- | --- |
| Display name (30 max) | `The Logic Grid` |
| About / description (200 max) | see below |
| Avatar | `media/marketing/reddit-icon-512.png` (use **Upload** under Profile images, not the Snoo avatar builder) |
| Banner | `media/marketing/reddit-banner-1920x384.png` |
| NSFW | Off |
| Allow people to follow you | On |
| Content visibility | On (show posts and comments) |
| Active in communities | On |
| Social links | Website: `https://thelogicgrid.com` · Daily puzzle: `https://thelogicgrid.com/daily/` |

About (about 175 characters):

```
Official account of The Logic Grid: free logic puzzle games where every grid tells a story. A new mystery case every morning in r/TheLogicGrid. Play at thelogicgrid.com
```

## logic-grid-daily app listing

Open https://developers.reddit.com/apps/logic-grid-daily and fill in the app's
details (Edit / App details).

| Field | Value |
| --- | --- |
| Display name | `The Daily Case File` |
| Tagline (short description) | `A new logic grid mystery every morning, solved right in the post.` |
| Category | Games |
| Icon | `media/marketing/reddit-icon-512.png` |
| Website | `https://thelogicgrid.com` |
| Support / contact | `https://thelogicgrid.com/report/` |
| Terms | `https://thelogicgrid.com/terms/` |

Description:

```
The Daily Case File brings The Logic Grid's daily mystery to your community.

Every morning at 11:05 UTC (about 6 am Eastern) the app posts a new logic grid case. Players read the story, work through the clues and mark the grid right in the post: tap once for ✗, twice for ●. The app checks each solve on the server, times it from when the player first opened the case, and keeps a leaderboard of the day's fastest solvers.

Features
- A fresh case every day, the same one as on thelogicgrid.com/daily
- Solve inside the post, on desktop and mobile
- Fair timing: the clock starts when you first open the case
- Daily leaderboard of the fastest solvers
- Answers never reach the player's device before they solve
- Moderator menu item "Post today's case" to post on demand

Data and permissions
The app reads the day's case from thelogicgrid.com (the only outside site it contacts). It stores the case, solve times and the Reddit usernames of players who finish, for the daily leaderboard, in the app's Reddit storage. It collects nothing else.
```

Why it fetches thelogicgrid.com (for Reddit's review, if asked):

```
The app fetches one public JSON file a day, https://thelogicgrid.com/daily/puzzles/<date>.json, which is the day's puzzle published by our own website. It caches it in Redis and makes no other outside requests. thelogicgrid.com is owned and run by the app's developer.
```

## Pictures

| File | Size | Use |
| --- | --- | --- |
| `media/marketing/reddit-icon-512.png` | 512 x 512 | Profile avatar, app icon, community icon |
| `media/marketing/reddit-banner-1920x384.png` | 1920 x 384 | Profile banner, community banner |
| `media/marketing/logic-grid-wide-1600x900.png` | 1600 x 900 | App screenshot / gallery if the listing asks for one |
