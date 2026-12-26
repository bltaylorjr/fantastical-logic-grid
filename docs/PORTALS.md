# The game on itch.io and other game sites

Game sites such as itch.io, Game Jolt and Newgrounds show HTML5 games inside
their own page. The build makes a copy for them in `dist/portal`:

- It may be shown inside another site's frame. It is served from the game
  site's own domain, so this does not weaken the protection of
  thelogicgrid.com, which still refuses to be framed.
- It has no service worker (game sites give each upload its own address) and
  no home-screen install. The menu has **Play on thelogicgrid.com** instead.
- Everything else is the full game: quick puzzle, daily puzzle (read from
  thelogicgrid.com), voices, printing, Challenge a friend and accounts.

## Getting the zip

The **Game site zip** workflow (`.github/workflows/portal.yml`) rebuilds it after
every change to the game and puts it on the GitHub release **web-portal**:
https://github.com/bltaylorjr/fantastical-logic-grid/releases/tag/web-portal
(file `the-fantastical-logic-grid-web-game.zip`). That release is a
pre-release and never marked latest, so the desktop app's updater ignores it.
Once the source is private (docs/PRIVATE-REPO.md) the zips stay private too:
sign in to GitHub as the owner to download them.

## Uploading to itch.io

1. Sign in at https://itch.io and open https://itch.io/game/new (or the game's
   **Edit game** page to update it).
2. **Kind of project:** HTML. **Pricing:** No payments.
3. **Uploads:** upload the zip and tick **This file will be played in the browser**.
4. **Embed options:** viewport 1280 × 800, tick **Mobile friendly**,
   **Fullscreen button** and **Click to launch in fullscreen** (phones).
5. **Frame options:** tick **SharedArrayBuffer support** only if the voices
   are slow to start (the game works without it).
6. Save, then open the page to check it plays.

To update it later, upload the new zip from the release and delete the old one.

## Server settings it needs

- The Worker accepts calls from `https://html-classic.itch.zone` and
  `https://html.itch.zone` (`ALLOWED_ORIGINS` in `server/wrangler.toml`).
- Signing in from the itch.io copy needs those two domains in Firebase:
  Firebase console > Authentication > Settings > Authorized domains. Without
  them the game still plays; only sign-in is off there.

Visits from itch.io count under the source **itch** in the admin Marketing
section, because the game reads the page it was opened from.

## Game sites that pay from adverts: CrazyGames, GameDistribution, Poki

These three sites show the game to their own players and pay part of the
advert money. Each gets its own copy, built with its advert kit
(`web/js/portal-ads.js`, `dist/portal-<site>`), on the same **web-portal**
release:

| Site | Zip | Sign up (free) | Share of advert money |
| --- | --- | --- | --- |
| CrazyGames | `the-fantastical-logic-grid-crazygames.zip` | https://developer.crazygames.com | Set per game by CrazyGames |
| GameDistribution | `the-fantastical-logic-grid-gamedistribution.zip` | https://developer.gamedistribution.com | 33% of net advert revenue |
| Poki | `the-fantastical-logic-grid-poki.zip` | https://developers.poki.com | Agreed per game with Poki |

What these copies do differently:

- The site's advert kit loads. It hears when a puzzle starts and stops, and
  a solve counts as a happy moment (CrazyGames).
- An advert may play **only between puzzles**: when a new puzzle opens after
  one was solved, at most once every 3 minutes, never in the first 3 minutes.
  The game's sound is held while it plays.
- These sites do not allow links to other websites, outside sign-in or
  payments, so the copies hide sign-in, Support the game, Challenge a friend,
  Share my result, emails and **Play on thelogicgrid.com**, and block every
  link that leaves the game.
- Their security policy lets scripts, frames and pictures load over https,
  because adverts come from many advert companies. These copies are served
  only from the game site's domain.
- The Worker accepts calls from `https://*.crazygames.com`,
  `https://*.poki-gdn.com` and `https://*.gamedistribution.com`
  (`ALLOWED_ORIGINS`; a `*.` entry matches that site's subdomains only).
  Check each site's real game address after the first upload, and add it if
  it differs.

GameDistribution needs its **Game ID** inside the copy: add it as the
repository variable `FLG_GD_GAME_ID` (admin > Connections and setup > Game
sites with adverts) and run **Game site zip** again.

Upload steps for each site, a status tracker and monthly earnings are in
admin > **Game sites**.
