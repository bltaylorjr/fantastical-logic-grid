// Builds the Reddit app: the server (one CommonJS file, as Devvit wants) and
// the post's web page. Then `npx devvit upload` sends it to Reddit.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
rmSync(join(here, 'dist'), { recursive: true, force: true });
mkdirSync(join(here, 'dist', 'client'), { recursive: true });
await build({ entryPoints: [join(here, 'src/server/index.js')], bundle: true, platform: 'node', format: 'cjs', target: 'node22', outfile: join(here, 'dist/server/index.cjs'), logLevel: 'warning' });
await build({ entryPoints: [join(here, 'src/client/game.js')], bundle: true, format: 'esm', target: 'es2020', outfile: join(here, 'dist/client/game.js'), minify: true, logLevel: 'warning' });
for (const f of ['index.html', 'style.css']) cpSync(join(here, 'src/client', f), join(here, 'dist/client', f));
console.log('Built reddit/dist (server and client).');
