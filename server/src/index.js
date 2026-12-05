// The game's Cloudflare Worker. Routes:
//   /v1/learn/*, /v1/tts, /admin/learn/*  shared learning and voices (learn.js)
//   POST /v1/sync, DELETE /v1/account    account sync (sync.js), signed in only
//   /v1/profile, /v1/scores, /v1/scoreboard, /v1/races*
//                                        screen names, races, scoreboard (compete.js)
//   POST /v1/sign-in/name                sign in with a screen name instead of an email (name-sign-in.js)
//   POST /v1/errors, GET /admin/errors   anonymous error reports from the apps (errors.js)
//   POST /v1/feedback                    the game's idea and problem boxes (feedback.js)
//   POST /v1/puzzle-report, GET /v1/repaired/:token   Report a problem on a puzzle, and its repaired copy (puzzle-reports.js)
//   /v1/messages*                        messages between signed-in players and the team (messages.js)
//   POST /v1/picture                     AI pictures from Workers AI (pictures.js)
//   /v1/characters*                      the game's own characters and player suggestions (characters.js)
//   GET /v1/beat-images[/:id]           story beat pictures (story-images.js)
//   GET /v1/config                       announcements, switched-off themes, features (settings.js)
//   GET /v1/daily/plan                   daily puzzle changes for the website build (daily.js)
//   GET /v1/site/design                  the published website design, for the website build (site-design.js)
//   /v1/daily/:date/(start|result|stats) everyone's numbers for a daily puzzle (daily-results.js)
//   /v1/daily-email[/unsubscribe]       daily puzzle by email for signed-in players (daily-email.js)
//   /v1/mail[/signup|confirm|unsubscribe|settings]  weekly and special edition puzzle emails, players and guests (puzzle-mail.js)
//   GET /v1/specials                     special edition puzzles for the website build (editions.js)
//   GET /v1/quality                      average rating and best-rated daily puzzles (quality.js)
//   POST /v1/translate                   the game's text in another language (translate.js)
//   POST /v1/v                           anonymous daily visitor counts (visits.js)
//   POST /v1/guest-play                  a guest's new puzzles today, counted per device and connection (guest-plays.js)
//   POST /v1/m                           anonymous counts of visits from campaign links (marketing.js)
//   GET /v1/links                        the newest posts for the link-in-bio page (marketing.js)
//   /v1/challenges[/:code[/result]]       Challenge a friend links, no account (challenges.js)
//   GET|POST /v1/print-packs             printable puzzle packs for signed-in players (print-packs.js)
//   GET /v1/perks                        a signed-in player's supporter perks (supporters.js)
//   GET /v1/badges                       a signed-in player's special badges (special-badges.js)
//   /v1/educators/*                      free printable puzzle packages for educators (educators.js)
//   /admin/*                             the admin dashboard and its API (admin.js)
//   GET /v1/health[?deep=1]              a quick check that the Worker (and with
//                                        deep=1, the database and daily cleanup) is up
// scheduled(): the hourly round-up of owner alerts (alerts.js), the nightly maintenance at 2 am Eastern (nightly.js: cleanup of
// old data, database tidy-up, Google and Bing search numbers) and the weekly
// archive email (archive.js), on the crons in wrangler.toml.

import { nameNamelessAccounts } from './auto-names.js';
import { handlePuzzles } from './puzzles.js';
import { handleLearn } from './learn.js';
import { handleCompete } from './compete.js';
import { handleNameSignIn } from './name-sign-in.js';
import { handleChallenges } from './challenges.js';
import { handleErrors } from './errors.js';
import { handleVaultDropKey } from './vault.js';
import { handleFeedback } from './feedback.js';
import { handleStorySubmissions } from './story-submissions.js';
import { handleBeatImages } from './story-images.js';
import { handlePuzzleReports } from './puzzle-reports.js';
import { handleMessages } from './messages.js';
import { handlePictures } from './pictures.js';
import { handleCharacters } from './characters.js';
import { handleDaily } from './daily.js';
import { handleSiteDesign } from './site-design.js';
import { handleDailyResults } from './daily-results.js';
import { handleQuality } from './quality.js';
import { handleDailyEmail } from './daily-email.js';
import { handlePrintPacks } from './print-packs.js';
import { handlePuzzleMail } from './puzzle-mail.js';
import { handleSpecials } from './editions.js';
import { handleTranslate } from './translate.js';
import { handleAdmin } from './admin.js';
import { NIGHTLY_CRONS, isMaintenanceHour, runNightly } from './nightly.js';
import { catchUpSearch } from './search.js';
import { kickSocialPosts } from './social-kick.js';
import { handleMarketing } from './marketing.js';
import { handleVisits } from './visits.js';
import { handleGuestPlays } from './guest-plays.js';
import { handlePerks } from './supporters.js';
import { handleLicenses } from './licenses.js';
import { handleBadges } from './special-badges.js';
import { handleEducators } from './educators.js';
import { publicConfig } from './settings.js';
import { deepHealth } from './upkeep.js';
import { runArchive } from './archive.js';
import { sendWaiting, alert } from './alerts.js';
import { handleReminders, sendReminders } from './reminders.js';
import { handleSync, handleDeleteAccount, isDeleted, recordSignIn } from './sync.js';
import { verifyIdToken, AuthError } from './auth.js';
import { json, corsHeaders, secured } from './http.js';

const MAX_BODY = 4_000_000;
const WEEKLY_ARCHIVE_CRON = '47 4 * * 1';
const ALERTS_CRON = '23 * * * *';

async function signedIn(req, env) {
  const m = (req.headers.get('Authorization') || '').match(/^Bearer (.+)$/);
  if (!m) throw new AuthError('Not signed in');
  return verifyIdToken(m[1], env);
}

async function route(req, env, ctx) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req, env) });

  const admin = await handleAdmin(req, env, ctx, url, async () => (await handleLearn(req, env, ctx, url)) || (await handleErrors(req, env, url)) || json(req, env, { error: 'not_found' }, 404));
  if (admin) return admin;

  if (url.pathname === '/v1/vault-drop-key' && req.method === 'GET') {
    const r = await handleVaultDropKey(env);
    return json(req, env, r.body, r.status);
  }
  if (url.pathname === '/v1/config' && req.method === 'GET') {
    const ip = req.headers.get('CF-Connecting-IP') || 'local';
    if (env.LIMIT_AUTHLESS && !(await env.LIMIT_AUTHLESS.limit({ key: ip })).success) return json(req, env, { error: 'slow_down' }, 429, { 'Retry-After': '60' });
    return publicConfig(req, env);
  }

  const guestPlays = await handleGuestPlays(req, env, url);
  if (guestPlays) return guestPlays;

  const learn = await handleLearn(req, env, ctx, url);
  if (learn) return learn;

  const puzzles = await handlePuzzles(req, env, url);
  if (puzzles) return puzzles;

  const challenge = await handleChallenges(req, env, url);
  if (challenge) return challenge;

  const perks = await handlePerks(req, env, url, signedIn);
  if (perks) return perks;

  const license = await handleLicenses(req, env, url, signedIn);
  if (license) return license;
  const badges = await handleBadges(req, env, url, signedIn);
  if (badges) return badges;

  const nameSignIn = await handleNameSignIn(req, env, url);
  if (nameSignIn) return nameSignIn;

  const compete = await handleCompete(req, env, ctx, url, signedIn);
  if (compete) return compete;

  const errors = await handleErrors(req, env, url, ctx);
  if (errors) return errors;

  const report = await handlePuzzleReports(req, env, url, ctx);
  if (report) return report;

  const feedback = await handleFeedback(req, env, url, ctx);
  if (feedback) return feedback;

  const beatImages = await handleBeatImages(req, env, url);
  if (beatImages) return beatImages;

  const storySubmission = await handleStorySubmissions(req, env, url, ctx);
  if (storySubmission) return storySubmission;

  const educators = await handleEducators(req, env, ctx, url);
  if (educators) return educators;

  const messages = await handleMessages(req, env, url, signedIn, isDeleted, ctx);
  if (messages) return messages;

  const picture = await handlePictures(req, env, ctx, url);
  if (picture) return picture;

  const character = await handleCharacters(req, env, url, ctx);
  if (character) return character;

  const dailyResults = await handleDailyResults(req, env, url);
  if (dailyResults) return dailyResults;

  const reminders = await handleReminders(req, env, url);
  if (reminders) return reminders;

  const dailyEmail = await handleDailyEmail(req, env, url);
  if (dailyEmail) return dailyEmail;

  const printPacks = await handlePrintPacks(req, env, url);
  if (printPacks) return printPacks;

  const puzzleMail = await handlePuzzleMail(req, env, url);
  if (puzzleMail) return puzzleMail;

  const specials = await handleSpecials(req, env, url);
  if (specials) return specials;

  const quality = await handleQuality(req, env, url);
  if (quality) return quality;

  const daily = await handleDaily(req, env, url);
  if (daily) return daily;

  const siteDesign = await handleSiteDesign(req, env, url);
  if (siteDesign) return siteDesign;

  const translated = await handleTranslate(req, env, url);
  if (translated) return translated;

  const visit = await handleVisits(req, env, url);
  if (visit) return visit;

  const marketing = await handleMarketing(req, env, url);
  if (marketing) return marketing;

  if (url.pathname === '/v1/health') {
    if (url.searchParams.get('deep') !== '1') return json(req, env, { ok: true });
    const ip = req.headers.get('CF-Connecting-IP') || 'local';
    if (env.LIMIT_AUTHLESS && !(await env.LIMIT_AUTHLESS.limit({ key: ip })).success) return json(req, env, { error: 'slow_down' }, 429, { 'Retry-After': '60' });
    const health = await deepHealth(env);
    return json(req, env, health, health.ok ? 200 : 503);
  }

  const isSync = url.pathname === '/v1/sync' && req.method === 'POST';
  const isDelete = url.pathname === '/v1/account' && req.method === 'DELETE';
  if (!isSync && !isDelete) return json(req, env, { error: 'not_found' }, 404);

  if (Number(req.headers.get('Content-Length') || 0) > MAX_BODY) return json(req, env, { error: 'too_large' }, 413);
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  if (env.LIMIT_AUTHLESS && !(await env.LIMIT_AUTHLESS.limit({ key: ip })).success) return json(req, env, { error: 'slow_down' }, 429, { 'Retry-After': '60' });

  let user;
  try { user = await signedIn(req, env); } catch (e) {
    if (e instanceof AuthError) return json(req, env, { error: 'sign_in', detail: e.message }, 401);
    throw e;
  }
  if (env.LIMIT_SYNC && !(await env.LIMIT_SYNC.limit({ key: user.uid })).success) return json(req, env, { error: 'slow_down' }, 429, { 'Retry-After': '60' });
  if (await isDeleted(env, user.uid)) return json(req, env, { error: 'account_deleted' }, 401);
  if (isSync) await recordSignIn(env, user.uid, Date.now(), req);
  return isSync ? handleSync(req, env, user) : handleDeleteAccount(req, env, user);
}

export default {
  async fetch(req, env, ctx) {
    try {
      return secured(await route(req, env, ctx));
    } catch (e) {
      console.error(e);
      return secured(json(req, env, { error: 'server' }, 500));
    }
  },
  async scheduled(controller, env, ctx) {
    if (controller.cron === ALERTS_CRON) {
      // The hourly round-up of owner alerts (alerts.js), and the search
      // numbers caught up if a night's fetch failed (search.js), so they keep
      // themselves current without anyone pressing Refresh.
      ctx.waitUntil(sendWaiting(env).then((r) => { if (r.sent) console.log('alerts', JSON.stringify(r)); }));
      // Players' daily case reminders that are due this hour (reminders.js).
      ctx.waitUntil(sendReminders(env).then((r) => { if (r.sent || r.failed) console.log('reminders', JSON.stringify(r)); }));
      // Accounts that left without choosing a screen name get a suggested one (auto-names.js).
      ctx.waitUntil(nameNamelessAccounts(env).then((r) => { if (r.length) console.log('auto names', r.length); }, (e) => console.error('auto names', e)));
      // The morning social posts, started on time (social-kick.js): GitHub's own schedule can run hours late.
      ctx.waitUntil(kickSocialPosts(env, controller.scheduledTime || Date.now()).then((r) => { if (r.started.length) console.log('social kick', JSON.stringify(r)); }, (e) => console.error('social kick', e)));
      ctx.waitUntil(catchUpSearch(env).then((r) => { if (Object.values(r).some((v) => v === 'ok' || v === 'error')) console.log('search catch-up', JSON.stringify(r)); }, (e) => console.error('search catch-up', e)));
      return;
    }
    if (controller.cron === WEEKLY_ARCHIVE_CRON) {
      // Only when Cloudflare email is connected; otherwise the GitHub Action sends it.
      ctx.waitUntil(runArchive(env).then((r) => console.log('archive', r.status, JSON.stringify(r.rows || {}))));
      return;
    }
    // The nightly maintenance (nightly.js): of the two UTC crons, only the one
    // that falls at 2 am Eastern runs it.
    const at = controller.scheduledTime || Date.now();
    if (NIGHTLY_CRONS.includes(controller.cron) && !isMaintenanceHour(at)) return;
    ctx.waitUntil(runNightly(env).then((r) => console.log('nightly', JSON.stringify(r)), async (e) => {
      console.error('nightly', e);
      await alert(env, ctx, { category: 'problems', title: 'The nightly maintenance failed', body: String(e?.message || e).slice(0, 200), link: 'usage', dedupe: 'nightly-failed' });
    }));
  },
};
