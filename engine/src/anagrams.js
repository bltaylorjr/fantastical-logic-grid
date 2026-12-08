// Anagrams: scrambled-word puzzles, made fresh for each player with the same
// engine abilities as every Logic Grid game: a seed always gives the same
// puzzle, levels from Basic to Master, puzzles tuned to the player
// (toughness), a story theme, hints that teach, a step-by-step solve, and no
// repeats in free play (avoid).
//
//   generateAnagrams({ difficulty, size, seed, avoid, toughness, usedStories, story, theme })
//   getAnagramHint(puzzle, entries)    a nudge (the letters and clue), then the first letter, then a letter
//   checkAnagrams(puzzle)              every rule, checked again on the finished puzzle
//   solveAnagrams(puzzle)              the step solver: unscrambles each row from a blank board
//
// A puzzle is a column of rows. Each row is one word with its letters shuffled
// (the scramble); the player writes the word back in order. From Medium up,
// some squares of each word are circled, and the circled letters, shuffled
// together, spell one more word: the mystery word in the last row, which comes
// from the story theme's word list when one fits ("a farm animal").
//
// Accuracy. Every word comes from the Crossword's dictionary
// (crossword-words.js: WordNet 3.0 answers, clues and word scores), and every
// clue is one of that word's own dictionary clues. The rules:
//   * every answer is a real dictionary answer: one plain word, no names
//   * every scramble uses exactly its answer's letters, is not the answer, is
//     not itself a dictionary answer, and leaves few letters where they were
//   * one answer only: no other dictionary answer (of any score, name or
//     phrase included) is spelled with the same letters, for every row and for
//     the mystery word
//   * no two answers share a word root, and no clue gives its answer away
//   * the circled letters are exactly the mystery word's letters
import { makeRng } from './rng.js';
import { clamp01, fingerprint, pickByToughness, KIT_LEVEL_NAMES } from './kit-common.js';
import { kitThemeStory } from './kit-story.js';
import { WORDS } from './crossword-words.js';
import { THEME_SETS } from './crossword-themes.js';
import { cluesFor, isAnswer, answerInfo, tokensOf, sameRoot, clueGivesAway } from './crossword.js';

// sizes: rows on the board (the mystery word counts as a row). lens: word
// lengths. floor: lowest word score (wordfreq, 0-100) a word may have; it may
// relax a little, never below hardFloor. showClue: the clue sits beside the
// scramble (from Expert up it is held back for the hints). clue: which clue
// levels to prefer (0 easy, 1 medium, 2 hard). final: a mystery word from the
// circled letters.
export const AG_TIERS = {
  basic: { name: 'Basic', sizes: [4, 5], lens: [4, 5], floor: 50, hardFloor: 42, showClue: true, clue: [0, 0], final: false },
  easy: { name: 'Easy', sizes: [5, 6], lens: [4, 6], floor: 45, hardFloor: 38, showClue: true, clue: [0, 1], final: false },
  medium: { name: 'Medium', sizes: [6, 7], lens: [5, 6], floor: 40, hardFloor: 34, showClue: true, clue: [0, 1], final: true },
  hard: { name: 'Hard', sizes: [7], lens: [5, 7], floor: 35, hardFloor: 30, showClue: true, clue: [1, 2], final: true },
  expert: { name: 'Expert', sizes: [7, 8], lens: [6, 8], floor: 30, hardFloor: 26, showClue: false, clue: [1, 2], final: true },
  master: { name: 'Master', sizes: [8], lens: [7, 9], floor: 26, hardFloor: 22, showClue: false, clue: [2, 2], final: true },
};
export const AG_SIZES = [4, 5, 6, 7, 8];
export const AG_MAX_COLS = 10;

export const AG_TECHNIQUES = {
  clue: { level: 1, name: 'Read the clue' },
  unscramble: { level: 2, name: 'Unscramble the letters' },
  long: { level: 3, name: 'A long word' },
  final: { level: 4, name: 'Spell the mystery word' },
};

// ---------- the dictionary: which answers share each set of letters ----------

const sigOf = (w) => [...w].sort().join('');
let IDX = null;
function index() {
  if (IDX) return IDX;
  const bySig = new Map();
  for (const line of WORDS.split('\n')) {
    const ans = line.slice(0, line.indexOf('\t'));
    if (!ans) continue;
    const s = sigOf(ans);
    const list = bySig.get(s);
    if (list) list.push(ans); else bySig.set(s, [ans]);
  }
  IDX = { bySig, pools: new Map() };
  return IDX;
}
// Every dictionary answer spelled with exactly these letters.
export const anagramsOf = (letters) => index().bySig.get(sigOf(letters)) || [];
// A word players can be sure of: one plain word, not a name, and the only
// dictionary answer with its letters.
export const onlyAnagram = (ans) => { const a = anagramsOf(ans); return a.length === 1 && a[0] === ans; };

// Plain single words of length L at or above a score floor, best first.
function poolFor(L, floor) {
  const key = `${L}:${floor}`, { pools } = index();
  let p = pools.get(key);
  if (p) return p;
  p = [];
  for (const line of WORDS.split('\n')) {
    const [ans, score, phrase, proper] = line.split('\t', 4);
    if (!ans || ans.length !== L || phrase || proper === '1' || Number(score) < floor || !/^[A-Z]+$/.test(ans)) continue;
    if (!onlyAnagram(ans)) continue;
    if (!cluesFor(ans).some((c) => fairClue(c, ans))) continue;
    p.push(ans);
  }
  pools.set(key, p);
  return p;
}

const has = (word, letters) => {
  const left = [...word];
  for (const ch of letters) { const k = left.indexOf(ch); if (k < 0) return false; left.splice(k, 1); }
  return true;
};
const rootClash = (ans, used) => used.some((u) => tokensOf(ans).some((t) => tokensOf(u).some((v) => sameRoot(t, v))));

// ---------- scrambles ----------

// How many letters a scramble may leave where they were.
const maxFixed = (L) => Math.floor(L / 4);
const fixedCount = (s, ans) => [...s].filter((ch, k) => ch === ans[k]).length;
export const scrambleOk = (s, ans) => s.length === ans.length && sigOf(s) === sigOf(ans) && s !== ans && !isAnswer(s) && fixedCount(s, ans) <= maxFixed(ans.length);
// A scramble that passes scrambleOk and does not open with the answer's first
// two letters (that gives it away too easily), or null when the word has none.
function scrambleOf(ans, rng) {
  for (let t = 0; t < 80; t++) {
    const s = rng.shuffle([...ans]).join('');
    if (scrambleOk(s, ans) && s.slice(0, 2) !== ans.slice(0, 2)) return s;
  }
  return null;
}

// ---------- clues ----------

// Clues a player can use: never one that gives the answer away, one about a
// person or place of the same name ("English statesman and philosopher" for
// BACON), or one not for every age.
const named = (t) => /^[A-Z][a-z]+(ish|ian|an|ese|ch)\b/.test(t) || /\s[A-Z][a-z]/.test(t);
const adult = /marijuana|cocaine|heroin|narcotic|opium|sexual|genital|penis|vagin|prostitut|whore|drunk|copulat|orgasm|erotic|urin|feces|faeces|excrement|defecat/i;
export const fairClue = (c, ans) => !clueGivesAway(c.text, ans) && !named(c.text) && !adult.test(c.text);

function pickClue(ans, prefs, rng, avoidWords, toughness) {
  const all = cluesFor(ans).filter((c) => fairClue(c, ans));
  const ok = all.filter((c) => !c.text.toUpperCase().split(/[^A-Z]+/).some((t) => t.length >= 3 && avoidWords.has(t)));
  const list = ok.length ? ok : all;
  const want = prefs[Math.min(prefs.length - 1, Math.floor(clamp01(toughness) * prefs.length))];
  const scored = list.map((c) => ({ c, s: Math.abs(c.level - want) * 10 + Math.min(c.text.length, 90) / 7 + (c.text.split(' ').length > 8 ? 6 : 0) + rng.next() * 3 }));
  scored.sort((a, b) => a.s - b.s);
  return scored[0]?.c || null;
}

// ---------- the mystery word ----------

const STORY_THEMES = ['farm', 'parks', 'nautical', 'cooking', 'music', 'astronomy', 'sports', 'fantasy', 'mystery', 'travel', 'science', 'seasons', 'pets', 'biology', 'math'];

// Mystery-word candidates for W words: the story theme's own words first.
function finalCandidates(W, storyTheme, rng) {
  const lo = W, hi = Math.min(2 * W, AG_MAX_COLS);
  const fits = (w) => w.length >= lo && w.length <= hi && /^[A-Z]+$/.test(w) && isAnswer(w) && onlyAnagram(w);
  const themed = [];
  for (const set of THEME_SETS.filter((s) => s.themes.includes(storyTheme))) {
    for (const w of set.words.map((x) => x.toUpperCase())) if (fits(w)) themed.push({ answer: w, set });
  }
  const plain = [];
  for (let L = lo; L <= Math.min(hi, lo + 3); L++) for (const w of poolFor(L, 45)) plain.push({ answer: w, set: null });
  return [...rng.shuffle(themed), ...rng.shuffle(plain).slice(0, 40)];
}

// Share the mystery word's letters out: one to every word, the rest to words picked at random (at most two each).
function shareLetters(F, W, rng) {
  const letters = rng.shuffle([...F]);
  const groups = Array.from({ length: W }, () => []);
  letters.slice(0, W).forEach((ch, k) => groups[k].push(ch));
  const extra = rng.shuffle([...Array(W).keys()]);
  letters.slice(W).forEach((ch, k) => groups[extra[k]].push(ch));
  return groups;
}

// ---------- making a puzzle ----------

const LETTER = (ch) => ch.charCodeAt(0) - 64;

// Words for each row, one holding each group of mystery letters (none when there is no mystery word).
function pickRows(tier, groups, rng, floor, taken) {
  const words = [];
  const lens = Array.from({ length: tier.lens[1] - tier.lens[0] + 1 }, (_, k) => tier.lens[0] + k);
  for (const letters of groups) {
    let got = null;
    for (const L of rng.shuffle(lens)) {
      const pool = poolFor(L, floor);
      const start = rng.int(Math.max(1, pool.length));
      for (let t = 0; t < pool.length && !got; t++) {
        const w = pool[(start + t) % pool.length];
        if (words.includes(w) || rootClash(w, [...words, ...taken]) || !has(w, letters)) continue;
        got = w;
      }
      if (got) break;
    }
    if (!got) return null;
    words.push(got);
  }
  return words;
}

function attemptOnce(tier, rows, rng, floor, storyTheme) {
  const W = tier.final ? rows - 1 : rows;
  const done = (words, groups, final) => {
    const scrambles = words.map((w) => scrambleOf(w, rng));
    return scrambles.includes(null) ? null : { words, groups, final, scrambles };
  };
  if (!tier.final) {
    const words = pickRows(tier, Array.from({ length: W }, () => []), rng, floor, []);
    return words && done(words, words.map(() => []), null);
  }
  for (const c of finalCandidates(W, storyTheme, rng).slice(0, 8)) {
    const groups = shareLetters(c.answer, W, rng);
    const words = pickRows(tier, groups, rng, floor, [c.answer]);
    if (words) return done(words, groups, c);
  }
  return null;
}

export function generateAnagrams({ difficulty = 'medium', size, seed = Math.random().toString(36).slice(2), avoid = [], toughness = 0.5, usedStories = [], story = true, theme = null } = {}) {
  const tier = AG_TIERS[difficulty];
  if (!tier) throw new Error(`Unknown difficulty "${difficulty}".`);
  const rows = tier.sizes.includes(Number(size)) ? Number(size) : tier.sizes[0];
  const seen = new Set(avoid);
  const t01 = clamp01(toughness);
  const themeRng = makeRng(`${seed}:ag:story-theme`);
  const storyTheme = theme && theme !== 'surprise' ? theme : themeRng.pick(STORY_THEMES);
  const found = [];
  for (let attempt = 0; attempt < 80 && found.length < 4; attempt++) {
    const rng = makeRng(`${seed}:ag:${attempt}`);
    const floor = Math.max(tier.hardFloor, tier.floor - Math.floor(attempt / 8) * 2);
    const res = attemptOnce(tier, rows, rng, floor, storyTheme);
    if (!res) continue;
    const fp = fingerprint('ag', [...res.words, res.final?.answer || ''].join(','));
    if (seen.has(fp) || found.some((f) => f.fp === fp)) continue;
    const avg = res.words.reduce((s, w) => s + (answerInfo(w)?.score || 0), 0) / res.words.length;
    found.push({ ...res, fp, avg, attempt });
  }
  if (!found.length) throw new Error('Could not build an anagram puzzle for those options. Try again.');
  // Higher-scoring (more common) words are gentler: toughness picks along that line.
  const pick = pickByToughness(found.map((f) => ({ ...f, score: -f.avg })), t01);
  return buildPuzzle({ tier, difficulty, rows, seed, pick, t01, story, theme, storyTheme, usedStories });
}

function buildPuzzle({ tier, difficulty, rows, seed, pick, t01, story, theme, storyTheme, usedStories }) {
  const { words, groups, final, scrambles } = pick;
  const rng = makeRng(`${seed}:ag:build`);
  const cols = Math.max(...words.map((w) => w.length), final ? final.answer.length : 0);
  const blocks = Array(rows * cols).fill(1), solution = Array(rows * cols).fill(0);
  const allTokens = new Set([...words, ...(final ? [final.answer] : [])].flatMap((w) => [w, ...tokensOf(w)]));
  const circles = [];
  const entries = words.map((ans, r) => {
    const cells = [...ans].map((_, c) => r * cols + c);
    cells.forEach((x, c) => { blocks[x] = 0; solution[x] = LETTER(ans[c]); });
    // Circle one square for each of this word's share of the mystery letters.
    const mine = [];
    for (const ch of groups[r]) {
      const spots = cells.filter((x, c) => ans[c] === ch && !mine.includes(x));
      mine.push(rng.pick(spots));
    }
    circles.push(...mine);
    const own = new Set([ans, ...tokensOf(ans)]);
    const c = pickClue(ans, tier.clue, rng, new Set([...allTokens].filter((t) => !own.has(t))), t01);
    return { n: r + 1, cells, answer: ans, scramble: scrambles[r], clue: c.text, clueLevel: c.level, clueKind: c.kind, circles: mine.sort((a, b) => a - b), final: false };
  });
  let finalOut = null;
  if (final) {
    const r = rows - 1, F = final.answer;
    const cells = [...F].map((_, c) => r * cols + c);
    cells.forEach((x, c) => { blocks[x] = 0; solution[x] = LETTER(F[c]); });
    let clue, clueLevel = 0, clueKind = 'theme';
    if (final.set) clue = `A${/^[aeiou]/.test(final.set.one) ? 'n' : ''} ${final.set.one}`;
    else { const c = pickClue(F, [0], rng, new Set(), 0); clue = c.text; clueLevel = c.level; clueKind = c.kind; }
    entries.push({ n: rows, cells, answer: F, scramble: '', clue, clueLevel, clueKind, circles: [], final: true });
    finalOut = { answer: F, set: final.set ? final.set.id : '', clue };
  }
  const shown = (e) => e.final || tier.showClue;
  // A solving order a person might take: short, common, clued words first; the mystery word last.
  const solvePath = entries.slice().sort((a, b) => (a.final - b.final) || (a.answer.length - b.answer.length) || ((answerInfo(b.answer)?.score || 0) - (answerInfo(a.answer)?.score || 0))).map((e) => {
    const technique = e.final ? 'final' : e.answer.length >= 7 ? 'long' : shown(e) ? 'clue' : 'unscramble';
    const circled = entries.filter((x) => !x.final).flatMap((x) => x.circles.map((i) => String.fromCharCode(64 + solution[i])));
    return {
      technique, techniqueName: AG_TECHNIQUES[technique].name,
      marks: e.cells.map((x, q) => [x, LETTER(e.answer[q])]), cells: e.cells,
      why: e.final
        ? `The circled letters, ${circled.join(', ')}, spell ${e.answer}: ${e.clue.toLowerCase()}.`
        : `Row ${e.n}: ${e.scramble} unscrambles to ${e.answer}${shown(e) ? ` ("${e.clue}")` : ''}. No other word uses exactly those letters.`,
    };
  });
  const p = {
    kind: 'anagrams', game: 'ag',
    id: `ag-${rows}-${difficulty}-${seed}`, seed,
    difficulty: { id: difficulty, name: KIT_LEVEL_NAMES[difficulty] },
    size: rows, cols,
    blocks, solution, givens: Array(rows * cols).fill(0),
    circles: circles.sort((a, b) => a - b),
    words: entries.map((e) => ({ ...e, showClue: shown(e) })),
    final: finalOut,
    solvePath,
    techniques: [...new Set(solvePath.map((s) => s.technique))],
    toughness: Math.round(100 - pick.avg),
    fingerprint: pick.fp,
    rules: [
      'Write each scrambled word back in order, one letter in each square of its row.',
      'Every word comes from a real dictionary, and its letters spell no other word.',
      ...(finalOut ? ['The circled letters, shuffled together, spell the mystery word in the last row.'] : []),
    ],
  };
  p.report = checkAnagrams(p);
  if (!p.report.ok) throw new Error(`Anagram puzzle failed its own check: ${p.report.failed.join('; ')}`);
  if (story) {
    const s = kitThemeStory('ag', seed, { theme: theme && theme !== 'surprise' ? theme : storyTheme, used: usedStories, classic: () => ({ id: `ag-classic-${String(seed).slice(0, 12)}`, title: 'The Word Shuffle', intro: 'Somebody shook the letters loose. Put every word back in order.', ending: 'Every word is back where it belongs.' }) });
    if (s) p.story = s;
  }
  return p;
}

// ---------- the rules check ----------

export function checkAnagrams(p) {
  const failed = [], passed = [];
  const rule = (ok, text) => (ok ? passed : failed).push(text);
  const spell = (e) => e.cells.map((x) => String.fromCharCode(64 + p.solution[x])).join('');
  const rows = p.words.filter((e) => !e.final), fin = p.words.find((e) => e.final);
  rule(p.words.length === p.size && rows.length >= 3, `One word in every row (${p.words.length} rows)`);
  rule(p.words.every((e) => spell(e) === e.answer), 'The grid spells every answer');
  rule(p.solution.every((v, i) => !!p.blocks[i] === !v) && p.words.reduce((s, e) => s + e.cells.length, 0) === p.blocks.filter((b) => !b).length, 'Every open square belongs to one word');
  rule(p.words.every((e) => isAnswer(e.answer) && /^[A-Z]+$/.test(e.answer) && !answerInfo(e.answer)?.phrase && !answerInfo(e.answer)?.proper), 'Every answer is one plain dictionary word, not a name');
  rule(rows.every((e) => scrambleOk(e.scramble, e.answer)), 'Every scramble uses exactly its answer\'s letters, and is neither the answer nor another word');
  rule(p.words.every((e) => onlyAnagram(e.answer)), 'No other dictionary answer uses the same letters (one answer only)');
  const answers = p.words.map((e) => e.answer);
  rule(new Set(answers).size === answers.length, 'No answer appears twice');
  let rootOk = true;
  for (let a = 0; a < answers.length && rootOk; a++) for (let b = a + 1; b < answers.length; b++) if (rootClash(answers[a], [answers[b]])) { rootOk = false; break; }
  rule(rootOk, 'No two answers share a word root');
  rule(rows.every((e) => cluesFor(e.answer).some((c) => c.text === e.clue && fairClue(c, e.answer))), "Every clue is one of its answer's own dictionary clues, fair for every age");
  rule(p.words.every((e) => !clueGivesAway(e.clue, e.answer)), 'No clue gives its answer away');
  if (fin) {
    const circled = rows.flatMap((e) => e.circles).map((x) => String.fromCharCode(64 + p.solution[x])).join('');
    rule(rows.every((e) => e.circles.length >= 1 && e.circles.every((x) => e.cells.includes(x))), 'Every word gives at least one circled letter');
    rule(sigOf(circled) === sigOf(fin.answer), 'The circled letters are exactly the mystery word\'s letters');
    const set = p.final?.set ? THEME_SETS.find((s) => s.id === p.final.set) : null;
    rule(set ? set.words.map((w) => w.toUpperCase()).includes(fin.answer) : cluesFor(fin.answer).some((c) => c.text === fin.clue), 'The mystery word\'s clue is true');
  } else rule(!(p.circles || []).length, 'No circles without a mystery word');
  return { ok: !failed.length, failed, passed, words: p.words.length, avgScore: Math.round(p.words.reduce((s, e) => s + (answerInfo(e.answer)?.score || 0), 0) / p.words.length) };
}

// ---------- solving, checking and hints ----------

// The step solver: from a blank board, unscramble each row by its letters (the
// one dictionary answer they spell), then the mystery word from the circled
// letters those answers put in place.
export function solveAnagrams(p) {
  const values = Array(p.solution.length).fill(0);
  const rows = p.words.filter((e) => !e.final), fin = p.words.find((e) => e.final);
  for (const e of rows) {
    const found = anagramsOf(e.scramble);
    if (found.length !== 1) return { solved: false, values };
    e.cells.forEach((x, k) => { values[x] = LETTER(found[0][k]); });
  }
  if (fin) {
    const letters = rows.flatMap((e) => e.circles).map((x) => String.fromCharCode(64 + values[x])).join('');
    const found = anagramsOf(letters).filter((w) => w.length === fin.cells.length);
    if (found.length !== 1) return { solved: false, values };
    fin.cells.forEach((x, k) => { values[x] = LETTER(found[0][k]); });
  }
  return { solved: true, values };
}

export function checkAnagramEntries(p, entries = []) {
  const wrong = [];
  entries.forEach((v, i) => { if (v && !p.blocks[i] && v !== p.solution[i]) wrong.push(i); });
  return { wrong, solved: p.solution.every((v, i) => p.blocks[i] || entries[i] === v) };
}

const L2 = (v) => String.fromCharCode(64 + v);

export function getAnagramHint(p, entries = []) {
  const { wrong, solved } = checkAnagramEntries(p, entries);
  const rowOf = (i) => Math.floor(i / p.cols) + 1, colOf = (i) => (i % p.cols) + 1;
  const where = (i) => `row ${rowOf(i)}, square ${colOf(i)}`;
  if (wrong.length) {
    const w = wrong[0];
    return { kind: 'mistake', cells: wrong, levels: [`${wrong.length === 1 ? 'One letter is' : `${wrong.length} letters are`} wrong.`, `Check ${where(w)}.`, `The letter at ${where(w)} should be ${L2(p.solution[w])}.`] };
  }
  if (solved) return { kind: 'done', levels: ['Every word is in.'] };
  const open = (e) => e.cells.some((x) => entries[x] !== p.solution[x]);
  const rows = p.words.filter((e) => !e.final && open(e));
  // The word that is easiest now: most letters in, then shortest, then most common.
  const help = (e) => e.cells.filter((x) => entries[x] === p.solution[x]).length / e.cells.length;
  rows.sort((a, b) => (help(b) - help(a)) || (a.answer.length - b.answer.length) || ((answerInfo(b.answer)?.score || 0) - (answerInfo(a.answer)?.score || 0)));
  const fin = p.words.find((e) => e.final);
  const e = rows[0] || fin;
  const missing = e.cells.filter((x) => entries[x] !== p.solution[x]);
  const cell = missing[0];
  const have = e.cells.length - missing.length;
  if (e.final) {
    const circled = p.words.filter((x) => !x.final).flatMap((x) => x.circles).map((x) => L2(p.solution[x]));
    return {
      kind: 'step', technique: 'final', techniqueName: AG_TECHNIQUES.final.name,
      cell, digit: p.solution[cell], marks: [[cell, p.solution[cell]]], cells: e.cells,
      levels: [
        `Every word is in. Now the mystery word: ${e.clue.toLowerCase()} (${e.cells.length} letters).`,
        `Shuffle the circled letters: ${circled.join(', ')}.`,
        `The letter at ${where(cell)} is ${L2(p.solution[cell])}.`,
      ],
    };
  }
  const technique = e.answer.length >= 7 ? 'long' : e.showClue ? 'clue' : 'unscramble';
  return {
    kind: 'step', technique, techniqueName: AG_TECHNIQUES[technique].name,
    cell, digit: p.solution[cell], marks: [[cell, p.solution[cell]]], cells: e.cells,
    levels: [
      `Try row ${e.n}: ${e.scramble.split('').join(' ')} (${e.cells.length} letters${have ? `, ${have} already in` : ''}). Clue: "${e.clue}".`,
      `It starts with ${e.answer[0]}${e.answer.length >= 6 ? ` and ends with ${e.answer.at(-1)}` : ''}.`,
      `The letter at ${where(cell)} is ${L2(p.solution[cell])}.`,
    ],
  };
}
