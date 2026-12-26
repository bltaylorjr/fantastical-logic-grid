// Builds the Reddit app: the server (one CommonJS file, as Devvit wants) and
// the post's web page. Then `npx devvit upload` sends it to Reddit.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyrightLine } from '../web/js/legal.js';

const here = dirname(fileURLToPath(import.meta.url));
// The same copyright line as the website, at the top of each built script.
const banner = { js: `/*! Daily Case File, from The Logic Grid. ${copyrightLine()} Terms: https://thelogicgrid.com/terms/ */` };
rmSync(join(here, 'dist'), { recursive: true, force: true });
mkdirSync(join(here, 'dist', 'client'), { recursive: true });
await build({ entryPoints: [join(here, 'src/server/index.js')], bundle: true, platform: 'node', format: 'cjs', target: 'node22', outfile: join(here, 'dist/server/index.cjs'), banner, logLevel: 'warning' });
// game.js: the full case (Expanded Mode). splash.js: the launch card in the feed.
for (const name of ['game', 'splash']) {
  await build({ entryPoints: [join(here, `src/client/${name}.js`)], bundle: true, platform: 'browser', format: 'esm', target: 'es2020', outfile: join(here, `dist/client/${name}.js`), minify: true, banner, charset: 'utf8', logLevel: 'warning' });
}
for (const f of ['index.html', 'splash.html', 'style.css']) cpSync(join(here, 'src/client', f), join(here, 'dist/client', f));
console.log('Built reddit/dist (server and client).');
