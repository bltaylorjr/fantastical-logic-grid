// Every word a game says when a puzzle is finished is kind and encouraging
// (Bobby, 2026-12-20). Covers the Logic Grid cheers (castbook.js), admin-made
// characters' cheers (cast.js lineOf + the dashboard check), and the solved
// cards of NINETIMESNINE, every grid-kit game, races and challenges.
// Run: node scripts/test-kind-words.mjs
import { readFileSync } from 'node:fs';
import { unkindPart, isKind } from '../web/js/kind-words.js';
import { PERSONALITIES, CAST_NAMES, cheerOf, sayingOf } from '../web/js/castbook.js';
import { lineOf } from '../web/js/cast.js';

let failed = 0;
const assert = (c, m) => { if (!c) { failed++; console.error(`FAIL: ${m}`); } };

// 1. The guard itself catches the lines players reported, and lets praise through.
for (const bad of ['About time. Well done, I suppose.', 'Hmph. Not bad.', 'Almost as fast as I would be.', 'Finally!', 'That took you ages.', 'Better luck next time.', 'This one does not count as solved.']) {
  assert(!isKind(bad), `the guard catches "${bad}"`);
}
for (const good of ['Well done!', 'Brilliant! You solved it like a true champion.', 'Good race! The computer was quicker this time.', 'Here is the whole answer. You\'ll get the next one!']) {
  assert(isKind(good), `the guard lets "${good}" through (${unkindPart(good)})`);
}

// 2. Every built-in personality's cheers, with and without a story event.
for (const [id, p] of Object.entries(PERSONALITIES)) {
  for (const line of [...p.solve, ...p.story]) assert(isKind(line), `${id} cheer is kind: "${line}" (${unkindPart(line)})`);
}
for (const name of CAST_NAMES) {
  for (let n = 0; n < 4; n++) {
    for (const prize of ['', 'the missing golden cup']) {
      const c = cheerOf(name, prize, n);
      assert(c && isKind(c) && !/[{}]/.test(c), `${name}'s cheer is kind and whole: "${c}"`);
    }
    assert(isKind(sayingOf(name, 'solve', n)), `${name}'s plain cheer is kind`);
  }
}

// 3. An admin-made character's unkind cheer (saved before the check) is never said.
{
  const c = { name: 'Mo', lines: { solve: ['About time, I suppose.', 'Splendid work, my friend!'] } };
  for (let n = 0; n < 4; n++) assert(lineOf(c, 'solve', n) === 'Splendid work, my friend!', 'lineOf skips an unkind cheer');
  assert(lineOf({ lines: { solve: ['Not bad.'] } }, 'solve') === null, 'a character with only unkind cheers says none');
  const src = readFileSync(new URL('../server/src/characters.js', import.meta.url), 'utf8');
  assert(/unkindPart\(line\)/.test(src) && /must be kind and encouraging/.test(src), 'the dashboard check refuses unkind cheers (server/src/characters.js)');
}

// 4. The solved cards' own words, read from the source: every string literal
// in each end-of-puzzle function and praise list.
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
function region(src, start) {
  const i = src.indexOf(start);
  if (i < 0) return '';
  const rest = src.slice(i + start.length);
  const j = rest.search(/\n {0,2}(?:export )?(?:async )?function |\n\/\/ -{3,}/);
  return start + (j < 0 ? rest : rest.slice(0, j));
}
const literals = (code) => [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]).filter((t) => /[a-z]{3}/i.test(t));
const places = [
  ['web/js/app.js', 'const SOLVE_PRAISE'],
  ['web/js/app.js', 'function showSolved'],
  ['web/js/app.js', 'const won = save.elapsedMs < c.theirMs'],
  ['modules/grid-kit/kit.js', 'export const SOLVE_PRAISE'],
  ['modules/grid-kit/kit.js', 'function showSolved'],
  ['modules/grid-kit/kit.js', 'function nextLevelOffer'],
  ['modules/number-place/ui.js', 'export const NP_PRAISE'],
  ['modules/number-place/ui.js', 'function showSolved'],
  ['modules/number-place/ui.js', 'function styleSolvedText'],
  ['modules/number-place/ui.js', 'const FEEL_WORDS'],
  ['modules/crossword/game.js', 'solvedTitle'],
  ['web/js/compete-ui.js', 'function computerResult'],
];
let checked = 0;
for (const [file, start] of places) {
  const code = start.startsWith('const ') || start.startsWith('export const') || start === 'solvedTitle' ? (read(file).split('\n').find((l) => l.includes(start)) || '') : region(read(file), start);
  assert(code, `${file}: "${start}" is still there (update this test if it moved)`);
  for (const t of literals(code)) { checked++; assert(isKind(t), `${file} (${start}): "${t.slice(0, 90)}" says "${unkindPart(t)}"`); }
}
// The praise lists themselves are kind and say something.
for (const [file, name] of [['web/js/app.js', 'SOLVE_PRAISE'], ['modules/grid-kit/kit.js', 'SOLVE_PRAISE'], ['modules/number-place/ui.js', 'NP_PRAISE']]) {
  const m = read(file).match(new RegExp(`${name} = \\[([^\\]]+)\\]`));
  assert(m && literals(m[1]).length >= 3, `${file}: ${name} has at least three kind words`);
}
assert(checked > 40, `checked ${checked} end-of-puzzle lines`);

if (failed) { console.error(`${failed} end-of-puzzle line check(s) failed`); process.exit(1); }
console.log(`OK: every end-of-puzzle line is kind (${checked} source lines, ${Object.keys(PERSONALITIES).length} personalities, ${CAST_NAMES.size} characters)`);
