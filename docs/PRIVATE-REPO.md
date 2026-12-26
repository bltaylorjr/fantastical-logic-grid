# Private source, public site

Bobby chose on 2026-10-26 to keep the source code private so nobody can read
or copy it. Players still need three things from GitHub, so those come from a
second, **public** repository that holds only built files:

| What | Private repo `bltaylorjr/fantastical-logic-grid` | Public repo `bltaylorjr/thelogicgrid` |
| --- | --- | --- |
| Source, tests, workflows, secrets | yes | no |
| Website (thelogicgrid.com) | built here | served by GitHub Pages from its `gh-pages` branch (minified files only, one fresh commit per publish, no history) |
| Windows installer + `latest.json` for updates | released here | copied here by `release.yml` (job `mirror`) |
| Android app (`.apk`) | added to the release by `mobile.yml` | copied by `public-copies.yml` |
| Admin app and Book Studio for Windows (releases `admin-desktop`, `book-studio-desktop`) | released here | copied by `public-copies.yml`, never marked latest |
| Marketing pictures and videos (`media/marketing`, `media/promo`, the free sample pack, `seo/media`) | kept here | copied to its `media` branch by `public-copies.yml` (finished files only, no history) |
| Game-site zips (`web-portal`) | released here | **not copied**: only the owner downloads them, signed in, and they hold the offline puzzle engine |

Builds run on our own free server, because private repos get only 2,000 free
GitHub Actions minutes a month and the project uses about 1,500 a day.

## How the switches work

Everything is off until these repository **variables** are set (Settings >
Secrets and variables > Actions > Variables). Removing them goes back to the
old way, so each step can be undone.

- `FLG_RUNNER` = `["self-hosted","flg"]`: every Linux job runs on the Oracle
  build server instead of GitHub's machines. Pull requests from forks always
  stay on GitHub's machines. Windows releases (`windows-latest`) and the paused
  mobile workflow always use GitHub's machines (Windows minutes count double,
  but a release takes about 15 minutes).
- `FLG_SITE_REPO` = `bltaylorjr/thelogicgrid`: `pages.yml` pushes the built
  site to the public repo instead of deploying Pages here, `release.yml`
  mirrors each release there, `health.yml` checks the update file there, and
  the build points the game's Download for Windows and Android buttons at it.
  The build also links the privacy page to our own security page instead of
  GitHub's, leaves `DEPLOY.md` out, and **stops** if any built file still links
  to the private repository (`scripts/site-repo.mjs`). `public-copies.yml`
  copies the other downloads and the pictures, and the marketing autopilot
  gives the social sites the public picture addresses.
- Cloudflare Worker setting `FLG_SITE_REPO`, the same value, added as type
  **Secret** because a deploy clears dashboard values of the plain type. The
  admin dashboard has no build step, so the Worker changes its links as it
  serves them (`server/src/site-repo.js`): the two Windows apps' downloads and
  the marketing files.
- Secret `SITE_REPO_TOKEN`: a fine-grained personal access token with
  **Contents: read and write** on `bltaylorjr/thelogicgrid` only.

The Windows app (from the first release after 2026-10-26) checks for updates at the public repo first and the old
address second (`plugins.updater.endpoints` in `desktop/src-tauri/tauri.conf.json`).
The Windows admin app and Book Studio check the old address first and the public
one second, from their first version after 2026-12-25.
Copies older than that only know the old address, so a release that carries the new
address must ship **before** the source goes private, and the old address stops
working once it does. Anyone still on an older copy can reinstall from the
website.

## The build server

`scripts/runner/oracle-cloud-init.sh` sets up an Oracle Cloud Always Free
Ampere A1 VM (4 Arm cores, 24 GB, Ubuntu 24.04): Docker, then three GitHub
Actions runners (labels `self-hosted`, `flg`), each in its own container so
tests with fixed ports never collide. The image has Node 22, the GitHub CLI,
ffmpeg, Python and Playwright's Chromium (`CHROME_PATH` for Lighthouse).
Security updates install themselves. To rebuild a runner, run the script again
on the VM with a fresh registration token.

Oracle may reclaim an Always Free VM that stays almost idle for 7 days (CPU,
network and memory all under 20%). Daily builds normally keep it busy. If it
is ever reclaimed, create a new one with the same script.

## Order of the switch-over

1. Bobby: create the public repo, the token and the secret, and the Oracle VM
   (docs/owner-tasks/2026-10-26-private-source-part-1.md).
2. Set `FLG_RUNNER` and watch a few runs pass on the Oracle server. The server
   stopped taking jobs on 2026-12-25, so restart it first. Once it is healthy,
   revert PR 541: until then `pages.yml` runs on GitHub's own machines, which
   would use up the 2,000 free minutes a month of a private repo.
3. Set `FLG_SITE_REPO`, then run by hand, in this order:
   *Publish web version* (makes the `gh-pages` branch that releases need), then
   *Copy downloads and pictures to the public repository*. Check that the public
   repo has the site, the newest game release (installer, `latest.json`, and
   `.apk` if there is one), the `admin-desktop` and `book-studio-desktop`
   releases, and the `media` branch.
   Then add `FLG_SITE_REPO` to the Cloudflare Worker (type Secret).
4. Move GitHub Pages: remove the custom domain here, then set the public repo's
   Pages source to the `gh-pages` branch with custom domain `thelogicgrid.com`
   and Enforce HTTPS. DNS does not change (same `bltaylorjr.github.io` user).
5. Ship new versions that carry the new update address and wait for copies to
   update: the game, the admin app (`desktop-admin/src-tauri/tauri.conf.json`)
   and Book Studio (`desktop-book-studio/src-tauri/tauri.conf.json`). The last
   two only publish when their `version` is raised.
6. On the day, change the wording that says the source can be seen (below).
7. Signed out of GitHub (a private window), check: both download buttons on
   the website, the two Windows downloads in the admin app, and one marketing
   picture (Marketing > Pictures and videos > Open or download).
8. Bobby: Settings > General > Danger Zone > Change visibility > Private.
9. Run *Marketing autopilot* in `dry-run` mode and *Health check*.

## Wording to change on the day

These are true while the repository is public and wrong once it is private.
They are legal wording, so Bobby approves the new text:

- `LICENSE`: "The source is visible on GitHub so the game can be built and
  hosted, and so security researchers can review it. Being able to see it does
  not give anyone a license to use it."
- `LICENSE`: "GitHub's own Terms of Service also let GitHub users view and fork
  public repositories on GitHub; that is the only extra permission given, and a
  fork may not be used for any of the things listed above."
- Terms page (`scripts/seo.mjs`, `terms/`): "The code is visible on GitHub, but
  it is not open source", and its "Last updated" date.
- `SECURITY.md` (shown on the site as `security-policy.txt`): "What is covered"
  names folders of the repository, and "How the game protects players" names
  GitHub checks that may stop (next section).

## What else changes when the repository is private

- CodeQL, dependency review and the OpenSSF Scorecard are free for public
  repositories only, so `codeql.yml`, `dependency-review.yml` and
  `scorecard.yml` may fail or need a paid plan. Decide then whether to turn
  them off.
- Jobs that name `ubuntu-latest`, `windows-latest` or `macos-latest` directly
  use the 2,000 free minutes (Windows counts double, Mac ten times). Move the
  daily Linux ones to `FLG_RUNNER` first; `grep -n runs-on .github/workflows/*`
  lists them.
- Setting up the build server: `oracle-create-server.yml` sends the setup script
  along instead of downloading it. The `curl` of `oracle-cloud-init.sh` in
  docs/VOX-SERVER.md stops working; copy the file over SSH instead.
- Links in old owner emails and in docs/owner-tasks open only when signed in to
  GitHub as the owner.
- The admin app's installer holds the voice engine's own code (`vox-engine/`),
  readable by anyone who unpacks it. It is public today and stays so in the
  public repo, because the app's updater cannot sign in.
