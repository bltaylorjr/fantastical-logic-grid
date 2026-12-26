// Build: copy the engine and fonts into web/, then write dist/web with a
// service worker that precaches every file. Run: npm run build
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { buildSeo } from './seo.mjs';
import { applySiteDesign } from './site-design-build.mjs';
import { OWN_PAGES } from './hub.mjs';
import { legalNotice } from '../web/js/legal.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = join(root, 'web');
const engineSrc = process.env.ENGINE_DIR || (existsSync(join(root, 'engine', 'src')) ? join(root, 'engine', 'src') : '/mnt/project-files/logic-grid-engine/src');
const out = join(root, 'dist', 'web');

// 1. Engine (never edited here; the engine thread owns it).
if (existsSync(engineSrc)) {
  // Copy file by file (the shared folder is a network mount) and check that
  // every module the engine imports arrived.
  rmSync(join(web, 'engine'), { recursive: true, force: true });
  mkdirSync(join(web, 'engine'), { recursive: true });
  const names = readdirSync(engineSrc).filter((n) => n.endsWith('.js'));
  for (const n of names) writeFileSync(join(web, 'engine', n), readFileSync(join(engineSrc, n)));
  for (const n of names) {
    for (const [, dep] of readFileSync(join(web, 'engine', n), 'utf8').matchAll(/from '\.\/([\w.-]+)'/g)) {
      if (!existsSync(join(web, 'engine', dep))) throw new Error(`Engine file ${dep} (imported by ${n}) is missing`);
    }
  }
} else if (!existsSync(join(web, 'engine'))) throw new Error(`Engine not found at ${engineSrc}`);
// The setup screen's lists (difficulties, themes and their topics), worked out
// here so the page never loads the story library itself: that is over 800 KB
// of topics and storylines, and only the puzzle writer (worker.js) needs it.
{
  const { describeOptions } = await import(new URL(`file://${join(web, 'engine', 'index.js')}`).href);
  writeFileSync(join(web, 'engine', 'options.js'), `// Written by scripts/build.mjs from the engine's describeOptions(). Do not edit.\nexport const OPTIONS = ${JSON.stringify(describeOptions())};\n`);
}

// 1b. NINETIMESNINE, its own game screen (modules/number-place). Copied in
// here so the module stays one folder the private test app also uses; the
// game serves its engine from web/engine and its worker from web/engine-worker.js.
{
  const src = join(root, 'modules', 'number-place');
  const dest = join(web, 'modules', 'number-place');
  rmSync(join(web, 'modules'), { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const n of readdirSync(src).filter((f) => /\.(js|css)$/.test(f) && f !== 'engine-worker.js')) writeFileSync(join(dest, n), readFileSync(join(src, n)));
  // The grid-kit games (Cage Math, Sum Cross, Picture Grid, More or Less,
  // Skyline, Star Field, Loop Line, Island Bridges): the shared game screen
  // (grid-kit) and each game's definition. Their engines run in the shared game worker
  // like NINETIMESNINE's (engine/src/games.js); the test app's own worker
  // files stay behind.
  for (const dir of ['grid-kit', 'cage-math', 'sum-cross', 'picture-grid', 'more-or-less', 'skyline', 'star-field', 'loop-line', 'island-bridges', 'crossword']) {
    mkdirSync(join(web, 'modules', dir), { recursive: true });
    for (const n of readdirSync(join(root, 'modules', dir)).filter((f) => /\.(js|css)$/.test(f) && !['engine-worker.js', 'engine-client.js'].includes(f))) writeFileSync(join(web, 'modules', dir, n), readFileSync(join(root, 'modules', dir, n)));
  }
}

// 2. Fonts.
const fontDir = join(root, 'node_modules/@fontsource/atkinson-hyperlegible/files');
mkdirSync(join(web, 'fonts'), { recursive: true });
for (const [from, to] of [['latin-400-normal', 'atkinson-400'], ['latin-700-normal', 'atkinson-700'], ['latin-400-italic', 'atkinson-400-italic']]) {
  const f = join(fontDir, `atkinson-hyperlegible-${from}.woff2`);
  if (existsSync(f)) cpSync(f, join(web, 'fonts', `${to}.woff2`));
}
const cinzel = join(root, 'node_modules/@fontsource/cinzel/files/cinzel-latin-700-normal.woff2');
if (existsSync(cinzel)) cpSync(cinzel, join(web, 'fonts', 'cinzel-700.woff2'));

// 3. dist/web with a stamped service worker.
rmSync(out, { recursive: true, force: true });
cpSync(web, out, { recursive: true });
// Player accounts switch on when the build is given the Firebase web API key
// and the sync Worker's address (GitHub repository variables in CI).
const cloudFile = join(out, 'js', 'cloud-config.js');
let cloud = readFileSync(cloudFile, 'utf8');
// FLG_CLOUD_URL is the shared Worker address (also used for learning).
const cloudEnv = { firebaseApiKey: process.env.FLG_FIREBASE_API_KEY, syncUrl: process.env.FLG_SYNC_URL || process.env.FLG_CLOUD_URL, learnUrl: process.env.FLG_CLOUD_URL, siteUrl: process.env.FLG_SITE_URL };
for (const [field, value] of Object.entries(cloudEnv)) {
  if (value) cloud = cloud.replace(new RegExp(`${field}: '[^']*'`), `${field}: ${JSON.stringify(value.replace(/\/+$/, ''))}`);
}
const appVersion = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
cloud = cloud.replace(/appVersion: '[^']*'/, `appVersion: ${JSON.stringify(appVersion)}`);
writeFileSync(cloudFile, cloud);
// The game's Help carries the full copyright and trademark notice from
// web/js/legal.js (every game and named technology), filled in here.
{
  const f = join(out, 'index.html');
  const page = readFileSync(f, 'utf8');
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const filled = page.replace(/(<span id="help-legal-marks"[^>]*>)[^<]*(<\/span>)/, (m, a, b) => `${a}${esc(legalNotice())}${b}`);
  if (filled === page && !page.includes(esc(legalNotice()))) throw new Error('Build: index.html has no <span id="help-legal-marks"> for the copyright notice');
  writeFileSync(f, filled);
}
await speedUpFirstLoad(out);
// Windows downloads come from the public site repository once the source is
// private (FLG_SITE_REPO, docs/PRIVATE-REPO.md); players cannot reach releases
// in a private repository.
if (process.env.FLG_SITE_REPO) {
  const repo = process.env.FLG_SITE_REPO.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`FLG_SITE_REPO must look like owner/name, not ${repo}`);
  for (const f of [join(out, 'index.html'), join(out, 'js', 'app.js')]) {
    const text = readFileSync(f, 'utf8');
    writeFileSync(f, text.replaceAll('bltaylorjr/fantastical-logic-grid/releases', `${repo}/releases`));
  }
}

// Server mode (docs/PUZZLE-SERVER.md): FLG_PUZZLE_SERVER=1 makes a site whose
// puzzles come from the private puzzle server (through the Worker), for every
// game in engine/src/games.js. Only the engine files the page itself needs
// (PAGE_FILES) ship; everything else in the engine (every game's generator,
// solver, clue and story writer, the classroom package builder, the story and
// topic libraries, and any engine file a future game adds) stays on the
// server. The page's engine connection is swapped for the one that asks the
// server, the few names the page still shows (theme and topic names) ship as
// small lists, and the build fails if anything left behind still imports a
// removed file. The desktop and phone apps do not set this, so they keep
// working offline (for now).
const PAGE_FILES = new Set([
  'games.js',       // the list of games and their operations (data only)
  'options.js',     // the setup screen's choices (written above)
  'play.js',        // checking marks and spotting a solve
  'beats.js',       // story moments while solving
  'lab-stories.js', // story moments for the Timeline Case and Seating Plan styles (text only)
  'lab-play.js',    // those styles' sizes and how they adapt to the player (no generator)
  'story-parts.js', // story ids and player-written story parts (learning, storyline form)
  'house-tuning.js', 'language.js', 'layout.js', 'tiers.js', 'rng.js', // tutorial and learning
  'classroom.js',   // the Educators forms' checks (with names-only lists below)
]);
const puzzleServer = process.env.FLG_PUZZLE_SERVER === '1';
if (puzzleServer) {
  if (!cloudEnv.learnUrl) throw new Error('FLG_PUZZLE_SERVER=1 needs FLG_CLOUD_URL (the Worker that talks to the puzzle server)');
  const engineOut = join(out, 'engine');
  const src = join(root, 'engine', 'src');
  const load = (f) => import(new URL(`file://${join(src, f)}`).href);
  const removed = readdirSync(engineOut).filter((n) => !PAGE_FILES.has(n));
  for (const n of removed) rmSync(join(engineOut, n), { recursive: true, force: true });
  // The engine worker and NINETIMESNINE's old worker connector.
  for (const f of ['engine-worker.js', join('modules', 'number-place', 'engine-client.js')]) rmSync(join(out, f), { force: true });
  // The engine connection that asks the puzzle server.
  writeFileSync(join(out, 'js', 'engine-links.js'), readFileSync(join(out, 'js', 'engine-links-remote.js')));
  rmSync(join(out, 'js', 'engine-links-remote.js'));
  // Names only: the Educators forms (classroom.js checks requests against the
  // theme and topic list) and NINETIMESNINE's theme menu.
  const { THEMES, plural } = await load('themes.js');
  const { getTopics } = await load('topics.js');
  const { NP_STORY_THEMES } = await load('number-place-story.js');
  const themes = THEMES.map((t) => ({ id: t.id, name: t.name, description: t.description }));
  const topics = Object.fromEntries(THEMES.map((t) => [t.id, getTopics(t.id).map((p) => ({ id: p.id, name: p.name }))]));
  writeFileSync(join(engineOut, 'catalog-lite.js'), `// Written by scripts/build.mjs (server mode): theme and topic names only.\nexport const THEMES = ${JSON.stringify(themes)};\nconst TOPICS = ${JSON.stringify(topics)};\nexport const getTopics = (id) => TOPICS[id] || [];\nexport const plural = ${plural.toString()};\n`);
  writeFileSync(join(engineOut, 'number-place-story.js'), `// Written by scripts/build.mjs (server mode): NINETIMESNINE theme names only.\nexport const NP_STORY_THEMES = ${JSON.stringify(NP_STORY_THEMES.map((t) => ({ id: t.id, name: t.name })))};\n`);
  const classroom = readFileSync(join(src, 'classroom.js'), 'utf8')
    .replace("import { THEMES } from './themes.js';\nimport { getTopics } from './topics.js';", "import { THEMES, getTopics } from './catalog-lite.js';");
  if (!classroom.includes("from './catalog-lite.js'") || /from '\.\/(themes|topics|classroom-build)\.js'/.test(classroom)) throw new Error('Server mode: classroom.js imports changed; update the catalog-lite swap in scripts/build.mjs');
  writeFileSync(join(engineOut, 'classroom.js'), classroom);
  // Every import left in the site must still resolve to a file that shipped.
  const missing = [];
  const scan = (d) => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      const n = ent.name;
      const f = join(d, n);
      if (ent.isDirectory()) { if (n !== 'vendor') scan(f); continue; }
      if (!ent.isFile() || !/\.(js|mjs|html)$/.test(n)) continue;
      // Comments may name removed files (usage examples); only real code counts.
      const text = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const [, spec] of text.matchAll(/(?:from\s*|import\(\s*|new URL\(\s*)['"](\.{1,2}\/[^'"]+\.js)['"]/g)) {
        if (!existsSync(join(dirname(f), spec))) missing.push(`${relative(out, f)} -> ${spec}`);
      }
    }
  };
  scan(out);
  if (missing.length) throw new Error(`Server mode: these files still need code that stays on the puzzle server:\n  ${missing.join('\n  ')}`);
  console.log(`Server mode: ${removed.length} engine files stay on the puzzle server; ${readdirSync(engineOut).length} small ones ship.`);
}

// Minify the game's own scripts and styles (not vendor/, which keeps its
// published files and licenses) so the shipped code is smaller and much
// harder to read or lift. Exports and imports keep their names, so modules
// still load each other. FLG_NO_MINIFY=1 keeps readable files for debugging.
if (!process.env.FLG_NO_MINIFY) {
  const { transformSync } = await import('esbuild');
  const banner = '/*! The Logic Grid. © 2026 Bobby Taylor. All rights reserved. Terms: https://thelogicgrid.com/terms/ */';
  const own = [];
  const walkOwn = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== 'vendor') walkOwn(p); } else if (/\.(js|css)$/.test(n) && n !== 'sw.js') own.push(p); } };
  walkOwn(out);
  // The story and puzzle content (storylines, topics, cast, clue wording) is
  // also obfuscated: its words move out of the code into one shuffled table,
  // so the stories cannot be lifted out of the files in one piece. Only these
  // data modules, because the solver and generator run thousands of times per
  // puzzle and obfuscating them would make puzzles about 65% slower to make.
  // The table is not base64-encoded or rotated: decoding every word as the
  // page opened tripled the home page's blocking time (Lighthouse speed 94
  // fell to about 50 on the live site), and plain table entries cost almost
  // nothing.
  const OBFUSCATE = new Set(['engine/storylines.js', 'engine/more-stories.js', 'engine/topics.js', 'engine/story.js', 'engine/themes.js',
    'engine/language.js', 'engine/clues.js', 'engine/house-tuning.js', 'js/castbook.js',
    ...readdirSync(join(out, 'engine')).filter((n) => /^more-topics.*\.js$/.test(n)).map((n) => `engine/${n}`)].map((f) => join(out, f)));
  const { default: JavaScriptObfuscator } = await import('javascript-obfuscator');
  for (const p of own) {
    const loader = p.endsWith('.css') ? 'css' : 'js';
    let { code } = transformSync(readFileSync(p, 'utf8'), { loader, minify: true, legalComments: 'none', target: 'es2022', charset: 'utf8' });
    if (OBFUSCATE.has(p)) {
      code = JavaScriptObfuscator.obfuscate(code, {
        compact: true, sourceType: 'module', target: 'browser', identifierNamesGenerator: 'mangled', renameGlobals: false,
        stringArray: true, stringArrayEncoding: [], stringArrayThreshold: 1, stringArrayRotate: false, stringArrayShuffle: true, stringArrayWrappersCount: 0, stringArrayCallsTransform: false,
        controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, debugProtection: false, unicodeEscapeSequence: false,
      }).getObfuscatedCode();
    }
    writeFileSync(p, `${banner}\n${code}`);
  }
  for (const p of OBFUSCATE) if (!own.includes(p) && !(puzzleServer && !PAGE_FILES.has(p.split(/[\\/]/).pop()))) throw new Error(`Build: ${p} to obfuscate is missing`);
}

// Content Security Policy for the game page (a <meta> tag, because GitHub
// Pages cannot send headers). Scripts run only from the game's own files and
// the one inline theme script (allowed by its hash); the page may talk only to
// its own Worker, Firebase sign-in, GitHub releases, the leaked-password
// check and the desktop app's bridge. No plugins, no <base> tricks, and forms post nowhere else.
// Without a cloud address (tests and offline builds) the page may also reach
// localhost, where the tests run their stand-in servers.
const origin = (u) => { try { return u ? new URL(u).origin : null; } catch (e) { return null; } };
const indexFile = join(out, 'index.html');
let indexHtml = readFileSync(indexFile, 'utf8');
const inlineHashes = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
const cloudOrigins = [...new Set([cloudEnv.syncUrl, cloudEnv.learnUrl].map(origin).filter(Boolean))];
// The desktop app reads the daily puzzle from the public website (js/daily.js).
const siteOrigin = origin(cloudEnv.siteUrl || 'https://thelogicgrid.com');
const connect = ["'self'", 'blob:', 'data:', ...cloudOrigins, siteOrigin, 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'https://api.github.com', 'https://api.pwnedpasswords.com',
  'ipc:', 'http://ipc.localhost', ...(cloudOrigins.length ? [] : ['http://localhost:*', 'http://127.0.0.1:*'])];
const CSP = [
  "default-src 'self'",
  `script-src 'self' ${inlineHashes.join(' ')}`.trim(),
  // Inline style attributes only (progress bars, print sizes); scripts stay locked.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src ${connect.join(' ')}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
if (!indexHtml.includes('http-equiv="Content-Security-Policy"')) {
  indexHtml = indexHtml.replace(/(<meta charset="utf-8">)/, `$1\n<meta http-equiv="Content-Security-Policy" content="${CSP}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`);
  if (!indexHtml.includes('Content-Security-Policy')) throw new Error('Could not add the security policy to index.html');
  writeFileSync(indexFile, indexHtml);
}
// The page carries its version, so the code can tell when the browser has
// paired it with a page from another version and fetch a fresh copy (app.js).
{
  const page = readFileSync(indexFile, 'utf8');
  if (!page.includes('name="flg-version"')) {
    const stamped = page.replace(/(<meta charset="utf-8">)/, `$1\n<meta name="flg-version" content="${appVersion}">`);
    if (stamped === page) throw new Error('Could not add the version to index.html');
    writeFileSync(indexFile, stamped);
  }
  const appFile = join(out, 'js', 'app.js');
  const app = readFileSync(appFile, 'utf8');
  if (!app.includes('__FLG_VERSION__')) throw new Error('Could not add the version to js/app.js');
  writeFileSync(appFile, app.replace('__FLG_VERSION__', appVersion));
}
// The Account page (account/) shows the game's own Account and sync window
// and its idle sign-out warning, copied from the game page here so the two
// always match.
{
  const f = join(out, 'account', 'index.html');
  const windows = ['dlg-account', 'dlg-idle'].map((id) => {
    const m = indexHtml.match(new RegExp(`<dialog id="${id}"[\\s\\S]*?</dialog>`));
    if (!m) throw new Error(`Build: index.html has no <dialog id="${id}"> for the Account page`);
    return m[0];
  }).join('\n');
  const page = readFileSync(f, 'utf8');
  if (!page.includes('<!-- ACCOUNT_WINDOWS -->')) throw new Error('Build: account/index.html has no <!-- ACCOUNT_WINDOWS --> place');
  writeFileSync(f, page.replace('<!-- ACCOUNT_WINDOWS -->', windows));
}
// The Suggest a storyline page (storyline/), the Report a Problem page
// (report/), the Account page (account/) and the admin's Book maker
// (book-maker/) get the same policy; they have no inline scripts.
for (const dir of ['storyline', 'report', 'account', 'book-maker']) {
  const f = join(out, dir, 'index.html');
  const page = readFileSync(f, 'utf8');
  const policy = CSP.replace(/script-src [^;]*/, "script-src 'self'");
  const withCsp = page.replace(/(<meta charset="utf-8">)/, `$1\n<meta http-equiv="Content-Security-Policy" content="${policy}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`);
  if (withCsp === page) throw new Error(`Could not add the security policy to ${dir}/index.html`);
  writeFileSync(f, withCsp);
}
// The Puzzle Wizard (wizard/ and wizard/check/): the same policy, plus its
// own PDF in a frame for Print (a blob: address the page made itself).
for (const dir of ['wizard', 'wizard/check']) {
  const f = join(out, dir, 'index.html');
  const page = readFileSync(f, 'utf8');
  const policy = CSP.replace(/script-src [^;]*/, "script-src 'self'").replace("frame-src 'none'", "frame-src 'self' blob:").replace("object-src 'none'", "object-src 'self' blob:");
  const withCsp = page.replace(/(<meta charset="utf-8">)/, `$1\n<meta http-equiv="Content-Security-Policy" content="${policy}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`);
  if (withCsp === page) throw new Error(`Could not add the security policy to ${dir}/index.html`);
  writeFileSync(f, withCsp);
}
const files = [];
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files.push(relative(out, p).split('\\').join('/')); } };
walk(out);
// The Kokoro voice engine (about 28 MB) and the Crossword dictionary (about 5 MB)
// are cached when first used, not on install.
const shell = ['./', ...files.filter((f) => f !== 'sw.js' && f !== 'engine/crossword-words.js' && !f.endsWith('icon-1024.png') && !f.startsWith('icons/screens/') && !/^vendor\/(ort|kokoro|modern-screenshot)\//.test(f) && f !== 'kokoro-worker.js' && !f.startsWith('media/'))];
const hash = createHash('sha256');
for (const f of files.sort()) hash.update(f).update(readFileSync(join(out, f)));
const version = hash.digest('hex').slice(0, 10);
const sw = readFileSync(join(web, 'sw.js'), 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(shell));
writeFileSync(join(out, 'sw.js'), sw);
console.log(`Built dist/web (${files.length} files, version ${version}).`);

// 4. dist/preview: the same app as a claude.ai Artifact page (no service
// worker; the host adds the document skeleton, so only head content + body stay).
const prev = join(root, 'dist', 'preview');
rmSync(prev, { recursive: true, force: true });
cpSync(out, prev, { recursive: true });
rmSync(join(prev, 'sw.js'));
let html = readFileSync(join(out, 'index.html'), 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
  .replace(/<meta charset[^>]*>\s*/, '').replace(/<meta name="viewport"[^>]*>\s*/, '').replace(/<link rel="manifest"[^>]*>\s*/, '');
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
html = head.replace('<title>The Fantastical Logic Grid</title>', '<title>The Fantastical Logic Grid</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<meta name="flg-mode" content="preview">') + body;
writeFileSync(join(prev, 'index.html'), html);
console.log('Built dist/preview for the claude.ai page.');

// 4b. dist/portal: the copy to upload to game sites such as itch.io, which
// show it inside their own frame. It is served from their domain, so letting
// it be framed puts nothing of thelogicgrid.com at risk; the website keeps
// its anti-framing. No service worker (game sites serve each version at its
// own address) and no web-app manifest. Zip it with npm run build:portal.
const portal = join(root, 'dist', 'portal');
rmSync(portal, { recursive: true, force: true });
cpSync(out, portal, { recursive: true });
rmSync(join(portal, 'sw.js'));
rmSync(join(portal, 'manifest.webmanifest'), { force: true });
let portalHtml = readFileSync(join(portal, 'index.html'), 'utf8')
  .replace(/<link rel="manifest"[^>]*>\s*/, '')
  .replace('<title>The Fantastical Logic Grid</title>', '<title>The Fantastical Logic Grid</title>\n<meta name="flg-mode" content="portal">');
if (!portalHtml.includes('content="portal"')) throw new Error('Could not mark the portal build');
writeFileSync(join(portal, 'index.html'), portalHtml);
console.log('Built dist/portal for game sites such as itch.io.');

// 4c. dist/portal-<site>: copies for game sites that pay from adverts
// (web/js/portal-ads.js loads their advert kit). Their adverts come from many
// advert companies' addresses, so the security policy lets scripts, frames
// and pictures load over https. These copies are only ever served from the
// game site's own domain, never from thelogicgrid.com. GameDistribution needs
// its game id in the copy: repository variable FLG_GD_GAME_ID (docs/PORTALS.md).
const AD_PORTALS = ['crazygames', 'gamedistribution', 'poki'];
for (const siteName of AD_PORTALS) {
  const dir = join(root, 'dist', `portal-${siteName}`);
  rmSync(dir, { recursive: true, force: true });
  cpSync(portal, dir, { recursive: true });
  const gdId = siteName === 'gamedistribution' ? String(process.env.FLG_GD_GAME_ID || '').replace(/[^\w-]/g, '') : '';
  let page = readFileSync(join(dir, 'index.html'), 'utf8');
  page = page.replace(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/, (m, policy) => {
    const p = policy
      .replace(/script-src ([^;]*)/, "script-src $1 https:")
      .replace(/img-src ([^;]*)/, 'img-src $1 https:')
      .replace(/media-src ([^;]*)/, 'media-src $1 https:')
      .replace(/connect-src ([^;]*)/, 'connect-src $1 https: wss:')
      .replace("frame-src 'none'", 'frame-src https:')
      .replace("form-action 'self'", "form-action 'self' https:");
    return `<meta http-equiv="Content-Security-Policy" content="${p}">`;
  }).replace('<meta name="flg-mode" content="portal">', `<meta name="flg-mode" content="portal">\n<meta name="flg-portal" content="${siteName}">${gdId ? `\n<meta name="flg-gd-id" content="${gdId}">` : ''}`);
  if (!page.includes(`content="${siteName}"`) || !page.includes('frame-src https:')) throw new Error(`Could not make the ${siteName} copy`);
  writeFileSync(join(dir, 'index.html'), page);
}
console.log(`Built dist/portal-{${AD_PORTALS.join(',')}} for game sites with adverts.`);

// 5. dist/site: the web build plus host settings files and a deploy guide,
// ready to upload to any static host (see hosting/DEPLOY.md).
const site = join(root, 'dist', 'site');
rmSync(site, { recursive: true, force: true });
cpSync(out, site, { recursive: true });
cpSync(join(root, 'hosting'), site, { recursive: true });
// How to report a security problem (RFC 9116). The site is rebuilt every
// night, so the expiry date always stays a year ahead.
mkdirSync(join(site, '.well-known'), { recursive: true });
writeFileSync(join(site, '.well-known', 'security.txt'), [
  'Contact: mailto:support@thelogicgrid.com',
  `Expires: ${new Date(Date.now() + 365 * 24 * 3600_000).toISOString().slice(0, 19)}Z`,
  'Preferred-Languages: en',
  `Canonical: ${(process.env.FLG_SITE_URL || 'https://thelogicgrid.com').replace(/\/+$/, '')}/.well-known/security.txt`,
  `Policy: ${(process.env.FLG_SITE_URL || 'https://thelogicgrid.com').replace(/\/+$/, '')}/security-policy.txt`,
  '',
].join('\n'));
// The license and the security policy, readable on the site (the source
// repository may be private).
cpSync(join(root, 'LICENSE'), join(site, 'LICENSE.txt'));
cpSync(join(root, 'SECURITY.md'), join(site, 'security-policy.txt'));
// The "For educators" link in the game's top corner is for the website only.
{
  const f = join(site, 'index.html');
  const html = readFileSync(f, 'utf8');
  const shown = html.replace('id="educators-link" href="educators/" hidden>', 'id="educators-link" href="educators/">');
  if (shown === html) throw new Error('Could not show the For educators link in dist/site/index.html');
  writeFileSync(f, shown);
}
// Search pages, daily puzzle, sitemap and search tags (website only).
const seo = await buildSeo({ root, site });
// The website design chosen in the admin dashboard (Website page).
await applySiteDesign({ site, base: (process.env.FLG_SITE_URL || 'https://thelogicgrid.com').replace(/\/+$/, '') });
// The Logic Grid's layout (scripts/hub.mjs): the front page at /, the game at
// fantastical/, and every other game on a page of its own (ninetimesnine/,
// cage-math/, sum-cross/, picture-grid/, more-or-less/, skyline/, star-field/,
// loop-line/, island-bridges/). The installed app keeps its id ("./")
// and starts at the front page; offline, every one of those pages opens.
{
  const mf = join(site, 'manifest.webmanifest');
  const manifest = JSON.parse(readFileSync(mf, 'utf8'));
  if (manifest.id !== './') throw new Error('manifest.webmanifest must keep id "./" so installed apps stay the same app');
  manifest.start_url = './';
  writeFileSync(mf, `${JSON.stringify(manifest, null, 2)}\n`);
  const pagesHere = ['fantastical/', ...OWN_PAGES.map((g) => g.page)];
  const swFile = join(site, 'sw.js');
  let siteSw = readFileSync(swFile, 'utf8');
  const listed = siteSw.match(/const FILES = (\[[^\n]*\]);/);
  if (!listed) throw new Error('Could not find the file list in sw.js');
  const shellHere = [...JSON.parse(listed[1]), ...pagesHere, 'js/hub.js', 'js/np-page.js', 'js/kit-page.js', 'js/design-preview.js', 'js/site-design.js'].filter((f, i, a) => a.indexOf(f) === i);
  const siteHash = createHash('sha256').update(version);
  for (const f of ['index.html', ...pagesHere.map((p) => `${p}index.html`), 'manifest.webmanifest']) siteHash.update(readFileSync(join(site, f)));
  siteSw = siteSw.replace(listed[0], `const FILES = ${JSON.stringify(shellHere)};`).replace(`const VERSION = '${version}';`, `const VERSION = '${siteHash.digest('hex').slice(0, 10)}';`);
  writeFileSync(swFile, siteSw);
  const headers = join(site, '_headers');
  writeFileSync(headers, readFileSync(headers, 'utf8').replace('/\n  Cache-Control: no-cache\n', `/\n  Cache-Control: no-cache\n${pagesHere.map((p) => `/${p}\n  Cache-Control: no-cache\n/${p}index.html\n  Cache-Control: no-cache\n`).join('')}`));
}
// The front page in each starter language, for search engines (scripts/site-locales.mjs).
{
  const { writeLocalePages } = await import('./site-locales.mjs');
  const built = await writeLocalePages({ site, base: (process.env.FLG_SITE_URL || 'https://thelogicgrid.com').replace(/\/+$/, ''), cloud: (process.env.FLG_CLOUD_URL || '').replace(/\/+$/, '') });
  if (built.length) console.log(`Front page saved in ${built.length} languages: ${built.join(', ')}.`);
}
// Every other game's daily puzzle answer key, <game>/daily/<date>/ (today and
// the 30 days before), linked from the daily puzzle posts (scripts/game-daily.mjs).
{
  const { writeDailyPages, loadConfig } = await import('./game-daily.mjs');
  const config = await loadConfig(process.env.FLG_CLOUD_URL);
  const n = await writeDailyPages({ site, base: (process.env.FLG_SITE_URL || 'https://thelogicgrid.com').replace(/\/+$/, ''), config });
  console.log(`Wrote ${n} daily answer key pages for the other games${config ? '' : ' (admin switches not reachable: defaults used)'}.`);
}
console.log(`Built dist/site for web hosting (${seo.pages.length} pages in the sitemap).`);

// The game page's first load (see MAINTENANCE.md, "Speed"):
// - The setup screen's choice lists are drawn into index.html here, with the
//   default choices, so the page is complete before any script runs and does
//   not jump when app.js redraws them with the player's saved choices.
// (modulepreload links for app.js's imports were tried and made the first
// paint later, because they compete with the stylesheet and fonts.)
async function speedUpFirstLoad(dir) {
  const file = join(dir, 'index.html');
  let page = readFileSync(file, 'utf8');
  const url = (p) => new URL(`file://${join(dir, p)}`).href;
  const { describeOptions } = await import(url('engine/index.js'));
  const m = await import(url('js/setup-markup.js'));
  const o = describeOptions();
  const tier = o.difficulties.find((d) => d.id === 'easy') || o.difficulties[0];
  const fill = (id, inner) => {
    const re = new RegExp(`(<div[^>]*id="${id}"[^>]*>)(</div>)`);
    if (!re.test(page)) throw new Error(`index.html has no empty #${id} to fill`);
    page = page.replace(re, (_, open, close) => `${open}${inner}${close}`);
  };
  fill('tier-choices', m.tierChoicesHtml(o.difficulties, tier.id));
  fill('theme-choices', m.themeGroupsHtml(o.themes, o.themeGroups, m.SURPRISE_THEME.id));
  fill('size-choices', m.sizeChoicesHtml(m.sizesFor(tier), m.sizesFor(tier)[0]));
  fill('clue-type-choices', m.clueTypesHtml(o.clueTypes, tier.clueTypes));

  writeFileSync(file, page);
}
