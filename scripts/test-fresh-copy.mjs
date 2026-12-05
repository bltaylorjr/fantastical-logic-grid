// 1. The stale-copy repair in app.js reads the file list out of sw.js with a
//    pattern. If the build ever wrote sw.js differently, the repair would
//    quietly fetch nothing and players would keep a broken copy
//    ("Cannot set properties of null (setting 'onclick')").
// 2. The scene picture prompt asks for whole people: "no faces in close-up"
// made the picture model paint people with no heads (run after npm run build).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const dir of ['dist/web', 'dist/site']) {
  const sw = readFileSync(`${dir}/sw.js`, 'utf8');
  const list = JSON.parse((sw.match(/const FILES = (\[[\s\S]*?\]);/) || [])[1] || '[]');
  assert.ok(list.includes('js/app.js'), `${dir}/sw.js: the file list the repair reads has js/app.js`);
  assert.ok(list.filter((f) => /\.(m?js|css|html)$/.test(f)).length > 50, `${dir}/sw.js: the repair finds the code files`);
}
const app = readFileSync('web/js/app.js', 'utf8');
assert.ok(app.includes("/const FILES = (\\[[\\s\\S]*?\\]);/"), 'app.js reads sw.js with the pattern tested here');
// 3. Code files from different versions ("c.onName is not a function": an old
//    compete.js next to a new compete-ui.js) are caught through the version
//    in cloud-config.js, which must match the version stamped into app.js.
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
for (const dir of ['dist/web', 'dist/site']) {
  const cloud = readFileSync(`${dir}/js/cloud-config.js`, 'utf8');
  assert.ok(cloud.includes(version), `${dir}/js/cloud-config.js carries version ${version}`);
}
assert.ok(/configVersion = .*CLOUD\.appVersion/.test(app), 'app.js compares cloud-config.js\'s version with its own');
// 4. A stale daily.js next to a fresh app.js and cloud-config.js gave
//    "k.caseNumber is not a function": the repair must also fire when an
//    export app.js uses is missing.
assert.ok(/staleModule = typeof daily\.caseNumber !== 'function'/.test(app), 'app.js checks daily.js has caseNumber');
assert.ok(/\(pageVersion !== codeVersion \|\| staleModule\)/.test(app), 'a missing export starts the fresh-copy repair');
const daily = readFileSync('web/js/daily.js', 'utf8');
assert.ok(/export const caseNumber\b/.test(daily), 'daily.js exports caseNumber');
// 5. If the refresh still leaves an old daily.js ("w.caseNumber is not a
//    function"), app.js uses its own stand-ins, which must match daily.js.
assert.ok(!/daily\.caseNumber\(|daily\.FREEZE_EVERY\b(?! \|\|)/.test(app), 'app.js calls daily.js new parts only through its stand-ins');
const start = (t) => (t.match(/CASE_START = '([\d-]+)'/) || [])[1];
assert.equal(start(app), start(daily), 'app.js case numbers start on the same day as daily.js');
assert.equal((app.match(/FREEZE_EVERY \|\| (\d+)/) || [])[1], (daily.match(/export const FREEZE_EVERY = (\d+)/) || [])[1], 'app.js streak freeze stand-in matches daily.js');
const { caseNumber } = await import('../web/js/daily.js');
const fallback = (d) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${start(app)}T00:00:00Z`)) / 86400_000) + 1;
for (const d of ['2026-10-25', '2026-12-04', '2027-03-14']) assert.equal(fallback(d), caseNumber(d), `case number for ${d}`);


const ai = readFileSync('web/js/ai.js', 'utf8');
const fn = ai.slice(ai.indexOf('export function sceneImage'), ai.indexOf('export function portraitImage'));
const scene = fn.slice(fn.indexOf('const prompt ='), fn.indexOf('\n', fn.indexOf('const prompt =')));
assert.ok(!/no faces/i.test(scene), 'the scene prompt never says "no faces"');
assert.ok(/head to feet/.test(scene), 'the scene prompt asks for whole figures');
console.log('ok  fresh-copy repair reads sw.js and spots mixed versions, scene pictures ask for whole people');
