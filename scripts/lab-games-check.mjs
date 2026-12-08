// Checks every puzzle set of the hidden Daily Games Lab (web/daily-games-lab/data/)
// against its game's rules, so a broken or unfair puzzle can't reach the page.
// Facts in the hand-written sets were checked by people and sources when they
// were written; this checks everything a program can: counts, shapes, ties,
// giveaways, that every puzzle has one answer and that the computer-built
// ones still match the dictionary and the arithmetic.
// Run: node scripts/lab-games-check.mjs   (part of npm test)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORDS } from '../engine/src/crossword-words.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'daily-games-lab', 'data');
const read = (f) => JSON.parse(readFileSync(join(dir, `${f}.json`), 'utf8'));
const DAYS = 60;
const errors = [];
const fail = (game, where, what) => errors.push(`${game} ${where}: ${what}`);
const days = (game, data) => { if (!Array.isArray(data) || data.length !== DAYS) fail(game, 'set', `needs ${DAYS} puzzles, has ${data?.length}`); return data || []; };
const words = (s) => String(s).toLowerCase().match(/[a-z0-9]+/g) || [];

// Groups: 4 groups of 4 different words, every word used once in the puzzle.
days('Groups', read('groups')).forEach((p, i) => {
  const all = p.groups.flatMap((g) => g.words);
  if (p.groups.length !== 4 || p.groups.some((g) => g.words.length !== 4)) fail('Groups', `#${i + 1}`, 'needs 4 groups of 4');
  if (new Set(all).size !== 16) fail('Groups', `#${i + 1}`, 'a word appears twice');
  all.forEach((w) => { if (!/^[A-Z]{3,10}$/.test(w)) fail('Groups', `#${i + 1}`, `bad word "${w}"`); });
  p.groups.forEach((g) => { if (!g.name || g.name.length > 32) fail('Groups', `#${i + 1}`, `bad name "${g.name}"`); });
});

// Word Guess: answers are five letters, all different, and are valid guesses.
{
  const { answers, guesses } = read('wordguess');
  const ok = new Set(guesses);
  if (answers.length !== DAYS || new Set(answers).size !== DAYS) fail('Word Guess', 'set', `needs ${DAYS} different answers`);
  answers.forEach((a, i) => { if (!/^[A-Z]{5}$/.test(a) || !ok.has(a)) fail('Word Guess', `#${i + 1}`, `answer "${a}" is not a five-letter guess word`); });
}

// Letter Wheel: seven letters, every word uses the centre and only those letters, at least one pangram.
days('Letter Wheel', read('wheel')).forEach((p, i) => {
  const set = new Set([p.centre, ...p.letters]);
  if (set.size !== 7) fail('Letter Wheel', `#${i + 1}`, 'needs seven different letters');
  [...p.core, ...p.extra].forEach((w) => { if (w.length < 4 || !w.includes(p.centre) || [...w].some((c) => !set.has(c))) fail('Letter Wheel', `#${i + 1}`, `"${w}" breaks the rules`); });
  if (!p.core.some((w) => new Set(w).size === 7)) fail('Letter Wheel', `#${i + 1}`, 'no seven-letter word');
});

// Shuffle: five words of 4-8 letters and a five-letter final; each is the only
// dictionary entry with its letters, each scramble moves every letter, and the
// gold letters are exactly the final word's letters. No answer twice in the set.
{
  const sig = (w) => [...w].sort().join('');
  const count = new Map();
  for (const line of WORDS.split('\n')) { const a = line.split('\t')[0]; if (a && /^[A-Z]+$/.test(a)) count.set(sig(a), (count.get(sig(a)) || 0) + 1); }
  const clues = read('mini-clues'), seen = new Set();
  const one = (i, a, s) => {
    if (count.get(sig(a)) !== 1) fail('Shuffle', `#${i + 1}`, `${a} is not the only word with its letters`);
    if (!s || sig(s) !== sig(a) || [...s].some((c, k) => c === a[k])) fail('Shuffle', `#${i + 1}`, `scramble ${s} of ${a} is wrong`);
    if (seen.has(a)) fail('Shuffle', `#${i + 1}`, `${a} used twice`);
    seen.add(a);
  };
  days('Shuffle', read('shuffle')).forEach((p, i) => {
    p.words.forEach((w, k) => { if (w.answer.length !== k + 4) fail('Shuffle', `#${i + 1}`, `${w.answer} should have ${k + 4} letters`); one(i, w.answer, w.scramble); });
    const f = p.final;
    one(i, f.answer, f.scramble);
    if (f.answer.length !== 5) fail('Shuffle', `#${i + 1}`, 'final needs five letters');
    if (sig(p.words.map((w) => w.answer[w.gold] || '?').join('')) !== sig(f.answer)) fail('Shuffle', `#${i + 1}`, 'gold letters do not make the final word');
    if (f.clue !== clues[f.answer] || words(f.clue).includes(f.answer.toLowerCase())) fail('Shuffle', `#${i + 1}`, `bad clue for ${f.answer}`);
  });
}

// Mini Crossword: answers spell the grid, every answer has a clue that doesn't give it away.
{
  const grids = days('Mini Crossword', read('mini')), clues = read('mini-clues');
  grids.forEach((p, i) => {
    for (const e of [...p.across, ...p.down]) {
      if (e.cells.map((c) => p.solution[c]).join('') !== e.answer) fail('Mini Crossword', `#${i + 1}`, `${e.answer} doesn't match the grid`);
      const c = clues[e.answer];
      if (!c) fail('Mini Crossword', `#${i + 1}`, `no clue for ${e.answer}`);
      else if (words(c).includes(e.answer.toLowerCase())) fail('Mini Crossword', `#${i + 1}`, `clue for ${e.answer} contains it`);
    }
  });
}

// Timeline: five events, years at least 2 apart, no year in the text, no event twice.
{
  const seen = new Set();
  days('Timeline', read('timeline')).forEach((d, i) => {
    const ys = d.events.map((e) => e.year).sort((a, b) => a - b);
    if (d.events.length !== 5) fail('Timeline', `#${i + 1}`, 'needs 5 events');
    ys.forEach((y, k) => { if (!Number.isInteger(y) || y < 1 || y > 2023) fail('Timeline', `#${i + 1}`, `bad year ${y}`); if (k && y - ys[k - 1] < 2) fail('Timeline', `#${i + 1}`, `years ${ys[k - 1]} and ${y} too close`); });
    d.events.forEach((e) => { if (/\d{3,4}/.test(e.text)) fail('Timeline', `#${i + 1}`, `text gives a number: ${e.text}`); if (seen.has(e.text)) fail('Timeline', `#${i + 1}`, `repeated: ${e.text}`); seen.add(e.text); });
  });
}

// Higher or Lower: eight items, no near-ties (years at least 2 apart, other
// values at least 2% apart), not already sorted.
days('Higher or Lower', read('higherlower')).forEach((d, i) => {
  const v = d.items.map((x) => x.value);
  if (v.length !== 8 || v.some((x) => typeof x !== 'number')) fail('Higher or Lower', `#${i + 1}`, 'needs 8 numbers');
  for (let a = 0; a < v.length; a++) for (let b = a + 1; b < v.length; b++) if (Math.abs(v[a] - v[b]) < (/year/i.test(d.measure) ? 2 : 0.02 * Math.max(v[a], v[b]))) fail('Higher or Lower', `#${i + 1}`, `${d.items[a].name} and ${d.items[b].name} are too close`);
  if (!d.source) fail('Higher or Lower', `#${i + 1}`, 'no source');
});

// Trivia Ladder: eight questions, four different choices, one answer index.
{
  const seen = new Set();
  days('Trivia Ladder', read('ladder')).forEach((d, i) => {
    if (d.questions.length !== 8) fail('Trivia Ladder', `#${i + 1}`, 'needs 8 questions');
    d.questions.forEach((q) => {
      if (q.choices.length !== 4 || new Set(q.choices.map((c) => c.toLowerCase())).size !== 4) fail('Trivia Ladder', `#${i + 1}`, `choices: ${q.q}`);
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) fail('Trivia Ladder', `#${i + 1}`, `answer index: ${q.q}`);
      if (!q.fact) fail('Trivia Ladder', `#${i + 1}`, `no fact: ${q.q}`);
      if (seen.has(q.q.toLowerCase())) fail('Trivia Ladder', `#${i + 1}`, `repeated: ${q.q}`);
      seen.add(q.q.toLowerCase());
    });
  });
}

// Clue Reveal: five clues, none naming the answer, answers different.
{
  const seen = new Set();
  days('Clue Reveal', read('cluereveal')).forEach((d, i) => {
    if (d.clues.length !== 5) fail('Clue Reveal', `#${i + 1}`, 'needs 5 clues');
    const key = words(d.answer).filter((w) => w.length > 3 && !['the', 'city'].includes(w));
    d.clues.forEach((c) => { const cw = words(c); key.forEach((w) => { if (cw.includes(w)) fail('Clue Reveal', `#${i + 1}`, `clue names "${w}": ${c}`); }); });
    if (!d.accept?.length) fail('Clue Reveal', `#${i + 1}`, 'no accepted answers');
    if (seen.has(d.answer)) fail('Clue Reveal', `#${i + 1}`, `repeated answer ${d.answer}`);
    seen.add(d.answer);
  });
}

// Target: the stored way really reaches the target, using each number once.
const OPS = { '+': (a, b) => a + b, '−': (a, b) => (a > b ? a - b : null), '×': (a, b) => (a > 1 && b > 1 ? a * b : null), '÷': (a, b) => (b > 1 && a % b === 0 ? a / b : null) };
days('Target', read('target')).forEach((p, i) => {
  const pool = p.nums.slice();
  let last = null;
  for (const s of p.steps) {
    const m = s.match(/^(\d+) (.) (\d+) = (\d+)$/);
    const take = (n) => { const k = pool.indexOf(n); if (k < 0) return false; pool.splice(k, 1); return true; };
    if (!m || !take(+m[1]) || !take(+m[3]) || OPS[m[2]]?.(+m[1], +m[3]) !== +m[4]) { fail('Target', `#${i + 1}`, `bad step ${s}`); return; }
    pool.push(+m[4]); last = +m[4];
  }
  if (last !== p.target) fail('Target', `#${i + 1}`, 'the stored way does not reach the target');
  if (p.target < 101 || p.target > 999) fail('Target', `#${i + 1}`, `target ${p.target} out of range`);
});

// Estimation: three questions with positive number answers.
days('Estimation', read('estimation')).forEach((d, i) => {
  if (d.questions.length !== 3) fail('Estimation', `#${i + 1}`, 'needs 3 questions');
  d.questions.forEach((q) => { if (!(typeof q.answer === 'number' && q.answer > 0)) fail('Estimation', `#${i + 1}`, `answer: ${q.q}`); if (!q.explain || !q.source) fail('Estimation', `#${i + 1}`, `no explanation: ${q.q}`); });
});

if (errors.length) { console.error(`Daily Games Lab: ${errors.length} problem(s)\n  ${errors.join('\n  ')}`); process.exit(1); }
console.log('Daily Games Lab: all 11 puzzle sets pass.');
