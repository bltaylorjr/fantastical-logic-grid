// Makes the computer-built puzzle sets for the hidden Daily Games Lab page
// (web/daily-games-lab/): Word Guess, Letter Wheel, Shuffle, Mini Crossword
// grids and Target. The hand-written sets (Groups, Timeline, Higher or Lower, Trivia
// Ladder, Clue Reveal, Estimation, and the Mini Crossword clues) live beside
// them in web/daily-games-lab/data/ and are checked by scripts/lab-games-check.mjs.
//
// Run: node scripts/lab-games-build.mjs
// Words come from the Crossword game's dictionary (engine/src/crossword-words.js:
// WordNet words with wordfreq scores), single words only, no names.
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORDS } from '../engine/src/crossword-words.js';
import { makeRng } from '../engine/src/rng.js';
import { generateCrossword, checkCrossword } from '../engine/src/crossword.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'web', 'daily-games-lab', 'data');
mkdirSync(out, { recursive: true });
const DAYS = 60;
// Name sets to build only those, e.g. node scripts/lab-games-build.mjs shuffle
const ONLY = process.argv.slice(2);
const want = (name) => !ONLY.length || ONLY.includes(name);

// The dictionary: answer -> score, single words, not names.
const LEX = new Map();
for (const line of WORDS.split('\n')) {
  const [a, s, phrase, name] = line.split('\t');
  if (!a || phrase || name === '1' || !/^[A-Z]+$/.test(a)) continue;
  LEX.set(a, +s);
}
// Words a person reviewed and left out of answers (obscure, abbreviations,
// British-only spellings, unkind or grown-up words): scripts/lab-word-exclude.txt.
const EXCLUDE = join(root, 'scripts', 'lab-word-exclude.txt');
if (existsSync(EXCLUDE)) for (const w of readFileSync(EXCLUDE, 'utf8').split(/\s+/)) if (/^[A-Z]+$/.test(w)) LEX.delete(w);
const words = (len, min) => [...LEX].filter(([w, s]) => w.length === len && s >= min).map(([w]) => w);
const shuffle = (a, rng) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const write = (f, data) => { writeFileSync(join(out, f), JSON.stringify(data, null, 1) + '\n'); console.log(`wrote ${f} (${data.length ?? Object.keys(data).length})`); };

// ---------- Word Guess ----------
// Answers: 60 friendly, common words picked by hand (no plurals, names,
// places or grim words), in a fixed shuffled order. Guesses: every 5-letter
// dictionary word, plus the answers.
if (want('wordguess')) {
  const rng = makeRng('lab-wordguess');
  const PICKED = 'APPLE BEACH BRAVE CHAIR CLOUD DREAM EAGLE FLAME GRAPE HEART HONEY HOUSE JOLLY LEMON LIGHT MAPLE NIGHT OCEAN PAINT PIANO PLANT RIVER SALAD SHINE SMILE SPOON STONE STORM SUGAR TABLE TIGER TOAST TOWER TRAIN WATER WHALE WORLD ZEBRA BLOOM CANDY CLOCK CORAL CROWN DAISY FEAST FROST GLOBE HAPPY MANGO MEDAL NOVEL ORBIT PEARL PIZZA RADIO SCARF SHELF SPARK THUMB WHEAT'.split(' ');
  if (PICKED.length !== DAYS || new Set(PICKED).size !== DAYS) throw new Error(`Word Guess: need ${DAYS} different answers, have ${new Set(PICKED).size}`);
  const answers = shuffle(PICKED, rng);
  const guesses = [...new Set([...words(5, 0), ...PICKED])].sort();
  write('wordguess.json', { answers, guesses });
}

// ---------- Letter Wheel ----------
// Seven different letters from one common 7-letter word with no S; the centre
// letter must be in every word; words of 4+ letters. "core" words (common) set
// the score and the reveal; "extra" words are accepted but not required.
if (want('wheel')) {
  const rng = makeRng('lab-wheel');
  const CORE = 42, EXTRA = 18;
  const all = [...LEX].filter(([w]) => w.length >= 4 && !w.includes('S'));
  const seeds = shuffle(words(7, 55).filter((w) => new Set(w).size === 7 && !w.includes('S')), rng);
  const days = [], usedLetters = new Set();
  for (const seed of seeds) {
    if (days.length === DAYS) break;
    const key = [...seed].sort().join('');
    if (usedLetters.has(key)) continue;
    const set = new Set(seed);
    for (const centre of shuffle([...set], rng)) {
      const ok = all.filter(([w]) => w.includes(centre) && [...w].every((c) => set.has(c)));
      const core = ok.filter(([, s]) => s >= CORE).map(([w]) => w).sort();
      const extra = ok.filter(([, s]) => s >= EXTRA && s < CORE).map(([w]) => w).sort();
      if (core.length >= 18 && core.length <= 45) {
        usedLetters.add(key);
        days.push({ centre, letters: shuffle([...set].filter((c) => c !== centre), rng), core, extra, pangrams: core.filter((w) => new Set(w).size === 7) });
        break;
      }
    }
  }
  if (days.length < DAYS) throw new Error(`Letter Wheel: only ${days.length} days`);
  write('wheel.json', days);
}

// ---------- Shuffle ----------
// Five scrambled words of 4, 5, 6, 7 and 8 letters, then a final word made from
// one gold letter of each, with a clue from data/mini-clues.json. Every word
// (and the final) has exactly one answer: no other dictionary entry of any
// kind, names and rare words included, uses the same letters. A scramble never
// spells a word and leaves no letter where it belongs. No plurals or -ED forms,
// and no answer comes twice in the set.
if (want('shuffle')) {
  const rng = makeRng('lab-shuffle');
  const sig = (w) => [...w].sort().join('');
  const count = new Map(), raw = new Set();
  for (const line of WORDS.split('\n')) { const a = line.split('\t')[0]; if (a && /^[A-Z]+$/.test(a)) { raw.add(a); count.set(sig(a), (count.get(sig(a)) || 0) + 1); } }
  const unique = (w) => count.get(sig(w)) === 1;
  // A full scramble (no letter in its place) exists only if no letter fills over half the word.
  const canMix = (w) => Math.max(...[...new Set(w)].map((c) => w.split(c).length - 1)) * 2 <= w.length;
  // No plurals or -s verbs (only -SS, -US, -IS endings) and no -ED forms of 5+ letters;
  // the dictionary lacks some base words (EXCUSE), so this goes by the ending.
  const form = (w) => !(w.endsWith('S') && !/(SS|US|IS)$/.test(w)) && !(w.endsWith('ED') && w.length >= 5);
  // The answer is the only word with its letters, so any other order is not a word.
  const scramble = (w) => { for (let t = 0; t < 500; t++) { const s = shuffle([...w], rng).join(''); if ([...s].every((c, i) => c !== w[i])) return s; } return null; };
  const MINS = { 4: 55, 5: 55, 6: 52, 7: 50, 8: 48 };
  const pools = {};
  for (const L of [4, 5, 6, 7, 8]) pools[L] = shuffle(words(L, MINS[L]).filter((w) => unique(w) && form(w) && canMix(w)), rng);
  const clues = JSON.parse(readFileSync(join(out, 'mini-clues.json'), 'utf8'));
  const finals = shuffle(Object.keys(clues).filter((w) => w.length === 5 && (LEX.get(w) ?? -1) >= 50 && unique(w) && form(w) && canMix(w)), rng);
  const used = new Set(), days = [];
  for (const fin of finals) {
    if (days.length === DAYS) break;
    if (used.has(fin)) continue;
    // Give each letter of the final word to one of the five words, in a random order.
    const letters = shuffle([...fin], rng), picked = [];
    for (const [k, L] of [4, 5, 6, 7, 8].entries()) {
      const w = pools[L].find((x) => !used.has(x) && !finals.slice(0, DAYS * 2).includes(x) && x.includes(letters[k]) && !picked.some((p) => p.answer === x));
      if (!w) break;
      const spots = [...w].map((c, i) => (c === letters[k] ? i : -1)).filter((i) => i >= 0);
      picked.push({ answer: w, scramble: scramble(w), gold: spots[Math.floor(rng.next() * spots.length)] });
    }
    if (picked.length < 5) continue;
    picked.forEach((p) => used.add(p.answer)); used.add(fin);
    days.push({ words: picked, final: { answer: fin, scramble: scramble(fin), clue: clues[fin] } });
  }
  if (days.length < DAYS) throw new Error(`Shuffle: only ${days.length}`);
  write('shuffle.json', days);
}

// ---------- Mini Crossword grids ----------
// 5x5 grids from the Crossword game's own engine (engine/src/crossword.js), so
// each one passes checkCrossword: symmetry, interlock, every square in an
// Across and a Down answer. Only grids whose answers are all common words are
// kept (dictionary score 40 or more, single words, not names, not on the
// exclude list), and no five-letter answer comes more than three times in the set.
// The clues are written by hand in data/mini-clues.json, keyed by answer; a
// grid is used only when every one of its answers already has a clue there.
if (want('mini')) {
  const MIN = 40;
  const cluesFile = join(out, 'mini-clues.json');
  const have = existsSync(cluesFile) ? JSON.parse(readFileSync(cluesFile, 'utf8')) : {};
  const days = [], seen = new Set(), uses = new Map();
  for (let i = 0; days.length < DAYS && i < 300000; i++) {
    const p = generateCrossword({ difficulty: 'basic', size: 5, seed: `lab-mini-${i}`, story: false });
    if (p.size !== 5 || !checkCrossword(p).ok) continue;
    const all = [...p.across, ...p.down];
    if (all.some((e) => !((LEX.get(e.answer) ?? -1) >= MIN) || !have[e.answer])) continue;
    if (all.some((e) => e.answer.length === 5 && (uses.get(e.answer) || 0) >= 3)) continue;
    all.forEach((e) => { seen.add(e.answer); uses.set(e.answer, (uses.get(e.answer) || 0) + 1); });
    const solution = p.blocks.map((b, c) => (b ? '.' : String.fromCharCode(64 + p.solution[c]))).join('');
    const entry = (e) => ({ n: e.n, cells: e.cells, answer: e.answer });
    days.push({ blocks: p.blocks.map((b, c) => (b ? c : -1)).filter((c) => c >= 0), solution, across: p.across.map(entry), down: p.down.map(entry) });
    if (days.length % 10 === 0) console.log(`  mini: ${days.length} grids from ${i + 1} seeds`);
  }
  if (days.length < DAYS) throw new Error(`Mini: only ${days.length}`);
  write('mini.json', days);
  console.log(`mini answers: ${seen.size}`);
}

// ---------- Target ----------
// Six numbers (two from 25 50 75 100, four from 1-10), a target 101-999 that
// can be made exactly. The full search finds every value reachable and the
// fewest steps to the target; the shortest way is stored as the answer.
if (want('target')) {
  const rng = makeRng('lab-target');
  // The signs are the ones the page shows: − minus, × times, ÷ divide.
  const ops = [['+', (a, b) => a + b], ['−', (a, b) => (a > b ? a - b : null)], ['×', (a, b) => (a > 1 && b > 1 ? a * b : null)], ['÷', (a, b) => (b > 1 && a % b === 0 ? a / b : null)]];
  const solve = (nums) => {
    const best = new Map(); // value -> shortest list of steps
    const seenStates = new Set();
    const rec = (list, steps) => {
      const key = list.slice().sort((a, b) => a - b).join(',');
      if (seenStates.has(key + '|' + steps.length)) return;
      seenStates.add(key + '|' + steps.length);
      for (const v of list) { const b = best.get(v); if (!b || b.length > steps.length) best.set(v, steps); }
      for (let i = 0; i < list.length; i++) for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        for (const [sym, f] of ops) {
          if ((sym === '+' || sym === '×') && i > j) continue;
          const v = f(list[i], list[j]);
          if (v === null || v === list[i] && sym !== '+') continue;
          const rest = list.filter((_, k) => k !== i && k !== j);
          rec([...rest, v], [...steps, `${list[i]} ${sym} ${list[j]} = ${v}`]);
        }
      }
    };
    rec(nums, []);
    return best;
  };
  const days = [];
  while (days.length < DAYS) {
    const large = shuffle([25, 50, 75, 100], rng).slice(0, 2);
    const small = shuffle([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10], rng).slice(0, 4);
    const nums = [...large, ...small].sort((a, b) => b - a);
    const best = solve(nums);
    // Targets that need at least three steps, so the day takes thought.
    const pool = [...best].filter(([v, s]) => v >= 101 && v <= 999 && s.length >= 3 && !nums.includes(v));
    if (!pool.length) continue;
    const [target, steps] = pool[Math.floor(rng.next() * pool.length)];
    days.push({ nums, target, steps });
  }
  write('target.json', days);
}
