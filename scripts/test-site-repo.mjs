// Private source (docs/PRIVATE-REPO.md): with FLG_SITE_REPO set, nothing that
// people outside open may point at the private repository, and without it every
// address stays as it was. Run: node scripts/test-site-repo.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync, rmSync } from 'node:fs';
import { join, dirname, delimiter } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { SOURCE_REPO, sourceRepoLinks, finishPublicBuild } from './site-repo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'bltaylorjr/thelogicgrid';
const ok = (c, m) => { if (!c) { console.error(`FAIL: ${m}`); process.exitCode = 1; } else console.log(`ok  ${m}`); };
const tmp = mkdtempSync(join(tmpdir(), 'site-repo-'));
const text = (f) => readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');

try {
  // ---- The check at the end of a public build.
  const dist = join(tmp, 'dist');
  mkdirSync(join(dist, 'site', 'js'), { recursive: true });
  writeFileSync(join(dist, 'site', 'DEPLOY.md'), `github.com/${SOURCE_REPO}`);
  writeFileSync(join(dist, 'site', 'js', 'app.js'), `https://github.com/${SITE}/releases/latest`);
  finishPublicBuild(dist);
  ok(!existsSync(join(dist, 'site', 'DEPLOY.md')), 'the hosting guide is left out of a public build');
  writeFileSync(join(dist, 'site', 'js', 'app.js'), `https://github.com/${SOURCE_REPO}/releases/latest`);
  ok(sourceRepoLinks([join(dist, 'site')]).join() === 'site/js/app.js', 'a link to the private repository is found');
  let stopped = '';
  try { finishPublicBuild(dist); } catch (e) { stopped = e.message; }
  ok(stopped.includes('site/js/app.js'), 'and stops the build');

  // ---- Marketing pictures (scripts/marketing-post.py).
  const python = ['python3', 'python'].find((p) => spawnSync(p, ['--version']).status === 0);
  const urls = [
    `https://github.com/${SOURCE_REPO}/raw/main/media/marketing/square-1080.png`,
    `https://raw.githubusercontent.com/${SOURCE_REPO}/main/media/promo/a.mp4`,
    `https://github.com/${SITE}/raw/media/media/marketing/square-1080.png`,
    'https://example.com/a.png',
  ];
  // Windows has no time zone list for Python; the script only needs one to know the day.
  const py = `import json, sys, importlib.util, zoneinfo, datetime
try: zoneinfo.ZoneInfo('America/New_York')
except Exception: zoneinfo.ZoneInfo = lambda k: datetime.timezone.utc
s = importlib.util.spec_from_file_location('m', sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
print(json.dumps([m.raw_url(u) for u in json.loads(sys.argv[2])]))`;
  const raw = (site) => {
    const r = spawnSync(python, ['-c', py, join(root, 'scripts', 'marketing-post.py'), JSON.stringify(urls)], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', FLG_SITE_REPO: site } });
    if (r.status !== 0) throw new Error(r.stderr);
    return JSON.parse(r.stdout);
  };
  const RAW = 'https://raw.githubusercontent.com';
  const pub = `${RAW}/${SITE}/media/media/marketing/square-1080.png`;
  ok(JSON.stringify(raw('')) === JSON.stringify([`${RAW}/${SOURCE_REPO}/main/media/marketing/square-1080.png`, urls[1], pub, urls[3]]), 'picture addresses are unchanged without FLG_SITE_REPO');
  ok(JSON.stringify(raw(SITE)) === JSON.stringify([pub, `${RAW}/${SITE}/media/media/promo/a.mp4`, pub, urls[3]]), 'with it, the sites get the public copies');

  // Every file the ads use is one that public-copies.yml copies.
  const { SEEDS } = await import('../server/src/marketing-seed.js');
  const { publicLinks } = await import('../server/src/site-repo.js');
  const copied = text('.github/workflows/public-copies.yml').match(/for d in (.+); do/)[1].split(' ');
  const used = SEEDS.flatMap((s) => Object.values(s.media || {})).map((m) => m.url).filter((u) => u.includes(SOURCE_REPO));
  const missed = used.filter((u) => { const p = u.split('/raw/main/')[1]; return !copied.includes(p.slice(0, p.lastIndexOf('/'))) || !existsSync(join(root, p)) || !publicLinks(u, { FLG_SITE_REPO: SITE }).includes(SITE); });
  ok(used.length > 20 && !missed.length, `all ${used.length} ad files are copied to the public repository ${missed.join(' ')}`);
  urls.splice(0, urls.length, ...used);
  ok(raw(SITE).every((u) => u.startsWith(`${RAW}/${SITE}/media/`)), 'and the poster asks for them there');

  // ---- Copying a release (scripts/mirror-release.sh), with a stand-in gh.
  const bin = join(tmp, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), `#!/bin/bash
echo "$GH_TOKEN $*" >> "$FAKE_LOG"
case "$*" in
  "release view"*"--repo ${SITE}"*--json*|"release view"*"--json assets"*) cat "$FAKE_HAVE" ;;
  "release view"*"--repo ${SITE}") [ -s "$FAKE_HAVE" ] ;;
  "release view"*"--json name"*) echo "A title" ;;
  "release view"*"--json body"*) echo "Some notes" ;;
  "release download"*)
    while [ $# -gt 0 ]; do [ "$1" = --dir ] && d=$2; shift; done
    printf setup > "$d/Setup.exe"; printf aab > "$d/app.aab"
    echo '{"url":"https://github.com/${SOURCE_REPO}/releases/download/admin-desktop/Setup.exe"}' > "$d/latest.json" ;;
  "release upload"*latest.json*) cp "$4" "$FAKE_LATEST" ;;
esac
`);
  chmodSync(join(bin, 'gh'), 0o755);
  const mirror = (tag, have, token = 'public') => {
    const log = join(tmp, 'log'), haveFile = join(tmp, 'have'), latest = join(tmp, 'latest.json');
    writeFileSync(log, ''); writeFileSync(haveFile, have); rmSync(latest, { force: true });
    const r = spawnSync('bash', ['-c', 'export PATH="$(cd "$FAKE_BIN" && pwd):$PATH"; exec bash scripts/mirror-release.sh "$1"', '-', tag], { cwd: root, encoding: 'utf8',
      env: { ...process.env, FAKE_BIN: bin.replace(/\\/g, '/'), FAKE_LOG: log.replace(/\\/g, '/'), FAKE_HAVE: haveFile.replace(/\\/g, '/'), FAKE_LATEST: latest.replace(/\\/g, '/'), GITHUB_REPOSITORY: SOURCE_REPO, SITE_REPO: SITE, SITE_REPO_TOKEN: token, GH_TOKEN: 'private' } });
    return { status: r.status, out: r.stdout + r.stderr, log: readFileSync(log, 'utf8').trim().split('\n'), latest: existsSync(latest) ? readFileSync(latest, 'utf8') : '' };
  };
  const first = mirror('admin-desktop', '');
  ok(first.status === 0, `a release is copied ${first.status === 0 ? '' : first.out}`);
  const writes = first.log.filter((l) => /release (create|upload|edit)/.test(l));
  ok(writes.length === 3 && writes.every((l) => l.startsWith('public ') && l.includes(`--repo ${SITE}`)), 'writes go only to the public repository, with its own key');
  ok(/create admin-desktop .*--latest=false/.test(writes[0]) && /Setup\.exe/.test(writes[1]) && /latest\.json/.test(writes[2]), 'the admin app is never "latest", and the update file goes last');
  ok(first.latest.includes(`github.com/${SITE}/releases/download/admin-desktop/`) && !first.latest.includes(SOURCE_REPO), 'the update file points at the public copy');
  ok(!first.log.some((l) => l.includes('.aab')), 'the Google Play bundle stays private');
  ok(/create v1\.2\.3 .*--latest=true/.test(mirror('v1.2.3', '').log.join('\n')), 'a game version is the latest');
  const again = mirror('admin-desktop', 'sha256:e7f8a2a4bd8a5d9d4c4e2d8e4ab8e0c1f0d6b7d0d1b7b0b6d0a0b0c0d0e0f000 Setup.exe\n');
  ok(again.log.some((l) => /release upload .*Setup\.exe/.test(l)), 'a changed file is copied again');
  ok(mirror('admin-desktop', '', '').status === 1, 'without the key it stops and says so');

  // ---- What installed copies and workflows know.
  for (const [app, tag] of [['desktop-admin', 'admin-desktop'], ['desktop-book-studio', 'book-studio-desktop']]) {
    const e = JSON.parse(text(`${app}/src-tauri/tauri.conf.json`)).plugins.updater.endpoints;
    ok(e[0] === `https://github.com/${SOURCE_REPO}/releases/download/${tag}/latest.json` && e[1] === `https://github.com/${SITE}/releases/download/${tag}/latest.json`, `${app} looks here first, then in the public repository`);
  }
  for (const [f, needs] of [['admin-desktop', 'publish'], ['book-studio-desktop', 'publish'], ['mobile', 'released']]) {
    const y = text(`.github/workflows/${f}.yml`);
    ok(y.includes("if: vars.FLG_SITE_REPO != '' && needs.") && y.includes(`outputs.${needs} == 'true'`) && y.includes('uses: ./.github/workflows/public-copies.yml'), `${f}.yml copies what it publishes, only when FLG_SITE_REPO is set`);
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
