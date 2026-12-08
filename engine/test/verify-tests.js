// The deep check every book puzzle passes before a print file is made
// (src/verify.js): node engine/test/verify-tests.js [--quick]
// Good puzzles from every holiday, season and occasion pass; puzzles broken
// on purpose (a wrong key, a missing clue, another holiday in the story...) fail.
import { generatePuzzle, TOPICS } from '../src/index.js';
import { verifyPuzzle, htmlText } from '../src/verify.js';
import { OPS } from '../src/flg-ops.js';

const quick = process.argv.includes('--quick');
let passed = 0, failed = 0;
const check = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const TIERS = ['basic', 'easy', 'medium', 'hard', 'expert'];

// 1. Every topic of the holiday, season and occasion themes, at several levels.
let n = 0;
for (const theme of ['holiday', 'seasons', 'occasion']) {
  for (const t of TOPICS[theme]) {
    for (let i = 0; i < (quick ? 1 : 3); i++) {
      const difficulty = TIERS[(i + t.id.length) % TIERS.length];
      const p = generatePuzzle({ difficulty, theme, topic: t.id, seed: `verify-${i}` });
      const r = verifyPuzzle(p, { expect: { theme, topic: t.id, difficulty } });
      n++;
      check(`${theme}/${t.id} ${difficulty} passes`, r.ok, r.problems.join(' | '));
    }
  }
}
// And a few general themes.
for (const theme of ['mystery', 'sports', 'cooking', 'science', 'parks']) {
  const p = generatePuzzle({ difficulty: 'medium', theme, seed: `verify-${theme}` });
  const r = verifyPuzzle(p);
  check(`${theme} passes`, r.ok, r.problems.join(' | '));
}

// 2. Broken on purpose.
const base = () => generatePuzzle({ difficulty: 'medium', theme: 'holiday', topic: 'newyear', seed: 'verify-broken' });
const fails = (name, change, opts = () => ({})) => {
  const p = base();
  change(p);
  const r = verifyPuzzle(p, opts(p));
  check(`catches: ${name}`, !r.ok, 'passed but should not');
};
fails('too few clues for one answer', (p) => { p.clues = p.clues.slice(0, 2); });
fails('a wrong answer key row', (p) => { const r = p.answerKey.rows; [r[0][1], r[1][1]] = [r[1][1], r[0][1]]; });
fails('a solution the clues do not give', (p) => { const k = p.categories[1].id; [p.solution[0][k], p.solution[1][k]] = [p.solution[1][k], p.solution[0][k]]; });
fails('clue words that do not match the clue', (p) => { [p.clues[0].text, p.clues[1].text] = [p.clues[1].text, p.clues[0].text]; });
fails('a clue about an item not in the grid', (p) => { p.clues[0].logic = { ...p.clues[0].logic, a: 'nope:9' }; });
fails('another holiday in the story', (p) => { p.story.text += ' Then everyone sang Christmas carols.'; });
fails('the wrong number of people in the story', (p) => { p.story.text = p.story.text.replace(/\b(three|four|five|six|seven|eight)\b/i, 'Nine'); });
fails('a cast member the story never names', (p) => { const name = p.categories[0].items[0].label; p.story.text = p.story.text.split(name).join('Someone'); });
fails('an unfilled blank', (p) => { p.story.text += ' {x}'; });
fails('a wrong question answer', (p) => { p.questions[0].answer = p.questions[0].options.find((o) => o !== p.questions[0].answer); });
fails('a puzzle from another topic than the book', () => {}, () => ({ expect: { topic: 'christmas' } }));
fails('a printed page without the clues', () => {}, (p) => ({ page: `<h1>${p.title}</h1>${p.story.paragraphs.map((x) => `<p>${x}</p>`).join('')}` }));
fails('a printed page with the story ending', () => {}, (p) => ({ page: `<h1>${p.title}</h1>${p.story.paragraphs.map((x) => `<p>${x}</p>`).join('')}${p.clues.map((c) => `<li>${c.text}</li>`).join('')}${p.categories.map((c) => c.items.map((it) => it.label).join(' ')).join(' ')}<p>${p.story.ending}</p>` }));
fails('a printed key with a wrong row', () => {}, (p) => ({ key: `<table>${p.answerKey.rows.map((r, i) => `<tr>${r.map((v, k) => `<td>${k === 1 ? p.answerKey.rows[(i + 1) % r.length][1] : v}</td>`).join('')}</tr>`).join('')}</table>` }));

// 3. The printed page and key as the game prints them pass.
{
  const p = base();
  const page = `<h1>${p.title}</h1>${p.story.paragraphs.map((x) => `<p>${x.replace(/&/g, '&amp;')}</p>`).join('')}<ol>${p.clues.map((c) => `<li>${c.text.replace(/'/g, '&#39;')}</li>`).join('')}</ol><table>${p.categories.map((c) => c.items.map((it) => `<th>${it.label}</th>`).join('')).join('')}</table>`;
  const key = `<table class="ptab">${p.answerKey.rows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>`;
  const r = verifyPuzzle(p, { page, key });
  check('a properly printed page and key pass', r.ok, r.problems.join(' | '));
  check('htmlText reads entities', htmlText('<b>Tom&#39;s &amp; Ann&apos;s</b>') === "Tom's & Ann's");
  // 4. The engine operation the Book maker calls.
  const out = OPS.verify({ items: [{ puzzle: p, page, key }, { puzzle: { ...p, clues: p.clues.slice(0, 1) } }] });
  check('the verify operation checks several puzzles at once', out.results.length === 2 && out.results[0].ok && !out.results[1].ok, JSON.stringify(out.results.map((x) => x.ok)));
}

console.log(`${n} topic puzzles checked. ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
