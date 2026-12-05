// Kindle editions (admin > Kindle editions, admin/kindle.js): start the
// "Kindle book" GitHub Action (.github/workflows/kindle-book.yml), which runs
// media/kindle/make-kindle.mjs with these settings, emails the EPUB and cover
// to the owner inbox (nothing is published: the repository is public) and
// opens a pull request with the volume's story ids, so no story is reused.
//
//   GET  /admin/v1/kindle         { dispatch } (whether the Worker can start the Action)
//   POST /admin/v1/kindle/build   { volume, theme, count, price, title, subtitle } (admin)
//
// Starting the Action needs the optional GITHUB_DISPATCH_TOKEN Worker secret
// (the one Educator packages and Marketing use). Without it the page shows a
// link to run the Action by hand on GitHub with the same settings.
const DISPATCH_URL = 'https://api.github.com/repos/bltaylorjr/fantastical-logic-grid/actions/workflows/kindle-book.yml/dispatches';
// The themes the engine knows (engine/src/themes.js ids); checked again by the maker.
const THEME_ID = /^[a-z]{2,20}$/;
// Titles go to KDP: no Kindle, Amazon or KDP in them (KDP's metadata rules).
const BANNED = /\b(kindle|amazon|kdp)\b/i;

export function checkBuild(body) {
  const b = body && typeof body === 'object' ? body : {};
  const volume = Number(b.volume);
  if (!Number.isInteger(volume) || volume < 1 || volume > 99) return { error: 'Volume is a whole number from 1 to 99.' };
  const theme = String(b.theme || 'mystery');
  if (!THEME_ID.test(theme)) return { error: 'Pick a theme.' };
  const count = Number(b.count || 100);
  if (!Number.isInteger(count) || count < 10 || count > 200) return { error: 'A volume has 10 to 200 puzzles.' };
  const price = Math.round(Number(b.price || 2.99) * 100) / 100;
  if (!(price >= 0.99 && price <= 200)) return { error: 'The price is $0.99 to $200.' };
  const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f"\\`$<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  const title = clean(b.title, 120);
  const subtitle = clean(b.subtitle, 200);
  if (BANNED.test(`${title} ${subtitle}`)) return { error: 'KDP does not allow Kindle, Amazon or KDP in a title or subtitle.' };
  return { value: { volume: String(volume), theme, count: String(count), price: price.toFixed(2), title, subtitle } };
}

export function kindleRoutes(Refusal) {
  return [
    ['GET', /^kindle$/, 'viewer', 'kindle.view', async ({ env }) => ({ body: { dispatch: !!env.GITHUB_DISPATCH_TOKEN }, quiet: true })],
    ['POST', /^kindle\/build$/, 'admin', 'kindle.build', async ({ env, body }) => {
      const c = checkBuild(body);
      if (c.error) throw new Refusal(400, 'bad_build', c.error);
      if (!env.GITHUB_DISPATCH_TOKEN) throw new Refusal(409, 'no_dispatch', 'The Worker cannot start GitHub Actions yet (GITHUB_DISPATCH_TOKEN is not set). Use Run on GitHub instead.');
      let res;
      try {
        res = await fetch(DISPATCH_URL, {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'flg-api', 'Content-Type': 'application/json' },
          body: JSON.stringify({ ref: 'main', inputs: c.value }),
        });
      } catch (e) {
        throw new Refusal(502, 'github_down', 'GitHub did not answer. Try again in a minute.');
      }
      if (!res.ok) throw new Refusal(502, 'github_refused', `GitHub refused to start the build (${res.status}). Check that GITHUB_DISPATCH_TOKEN can run Actions.`);
      return { body: { started: true, build: c.value } };
    }],
  ];
}
