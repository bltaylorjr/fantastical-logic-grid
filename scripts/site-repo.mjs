// The public copy of what players download, once the source is private
// (docs/PRIVATE-REPO.md). scripts/build.mjs uses this when FLG_SITE_REPO names
// the public repository (owner/name); without it nothing here changes a build.
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';

export const SOURCE_REPO = 'bltaylorjr/fantastical-logic-grid';

const TEXT = /\.(html|js|mjs|css|json|webmanifest|txt|md|xml|svg|vtt|srt)$|^(_headers|\.htaccess|web\.config)$/i;

// Every text file under the folders that still names the private repository.
export function sourceRepoLinks(dirs) {
  const found = [];
  const walk = (base, d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(base, p);
      else if (TEXT.test(e.name) && readFileSync(p, 'utf8').toLowerCase().includes(SOURCE_REPO)) found.push(relative(base, p).split('\\').join('/'));
    }
  };
  for (const d of dirs) if (existsSync(d)) walk(join(d, '..'), d);
  return found;
}

// The last step of a build for the public repository: the owner's hosting
// guide stays behind (it is about the private repository), and the build stops
// if any page still links there, because players would only see "404".
export function finishPublicBuild(dist) {
  rmSync(join(dist, 'site', 'DEPLOY.md'), { force: true });
  const built = ['web', 'preview', 'portal', 'portal-crazygames', 'portal-gamedistribution', 'portal-poki', 'site'];
  const left = sourceRepoLinks(built.map((n) => join(dist, n)));
  if (left.length) throw new Error(`FLG_SITE_REPO is set, but these built files still link to the private repository ${SOURCE_REPO}:\n  ${left.join('\n  ')}`);
}
