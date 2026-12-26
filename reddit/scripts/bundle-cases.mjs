// Writes src/server/cases.json: the Daily Case File for yesterday, today and
// the next CASE_DAYS days, built by the website's own daily chain
// (scripts/seo.mjs dailyChain), so Reddit players get the same case as
// thelogicgrid.com/daily/ with no outside requests from the app. Reddit's
// fetch policy refuses personal domains, so the app carries its cases instead.
//
// Days already published (up to tomorrow) are read from the live site as they
// are; later days are built the same way the site will build them. A change
// planned in the admin dashboard after an upload only reaches Reddit with the
// next upload (the Reddit app workflow uploads a fresh set every week).
//
// cases.json holds answers for days not yet out, so it is never committed
// (reddit/.gitignore) and only goes into the app's server bundle.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const CASE_DAYS = 60;
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, '..', 'src', 'server', 'cases.json');

const easternDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Past days must match what players already saw, so stop rather than build
// from defaults if the site's plan cannot be read. FLG_DAILY_PLAN_REQUIRED=0
// (tests only) builds without it.
process.env.FLG_DAILY_PLAN_REQUIRED ??= '1';
const base = (process.env.FLG_SITE_URL || 'https://thelogicgrid.com').replace(/\/+$/, '');
const today = process.env.FLG_TODAY || easternDay(new Date());

const { dailyChain } = await import(pathToFileURL(join(root, 'scripts', 'seo.mjs')).href);
const engineDir = join(root, 'engine', 'src');
const { THEMES, TIERS, getTopics, generatePuzzle } = await import(pathToFileURL(join(engineDir, 'index.js')).href);
const { houseDailyOptions } = await import(pathToFileURL(join(engineDir, 'house-tuning.js')).href);

const { allDays } = await dailyChain({ base, today, generatePuzzle, houseDailyOptions, THEMES, TIERS, getTopics, aheadDays: CASE_DAYS });
const cases = {};
for (let d = addDays(today, -1); d <= addDays(today, CASE_DAYS); d = addDays(d, 1)) {
  const p = allDays.get(d);
  if (!p?.categories || !p?.solution) throw new Error(`No daily case was built for ${d}.`);
  cases[d] = p;
}
const days = Object.keys(cases);
writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), first: days[0], last: days.at(-1), cases }));
console.log(`Bundled ${days.length} daily cases (${days[0]} to ${days.at(-1)}). Upload again before ${days.at(-1)}.`);
