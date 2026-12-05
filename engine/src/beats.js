// Story beats: short moments of story that appear while the player solves,
// one after another as grid sections are finished. They move the story along
// after the opening (shown at the start).
//
// The game shows beats unless the admin dashboard switches them off
// (web/js/director.js). Generated puzzles do not change: beats are
// worked out from a finished puzzle, so the same puzzle always gets the same
// beats.
//
// Beats never give away the answer. They only use the cast word ("ghost
// hunter"), a cast member picked without looking at the solution, and the
// theme's own words.
//
// HOW TO WRITE BEATS (a good first task):
//   Each theme has three lists. "early" beats show after the first section,
//   "middle" beats around halfway, "late" beats just before the last section.
//   Write each beat as one or two short sentences. You can use these slots:
//     {one}  the cast word, e.g. "ghost hunter"   {One}  same, capitalized
//     {many} the plural, e.g. "ghost hunters"     {Many} same, capitalized
//     {name} one of the cast (any of them, picked at random)
//     {prize} what the story is about, e.g. "the signed playbill"
//     {ask}   the goal question without its "?", e.g. "who waited in the Wings"
//   Beats follow the puzzle's own story: talk about {prize} or {ask}, and
//   never add new events, people or places the opening did not set up.
//   A theme with an empty list uses the "default" lines instead.
//
// Lab puzzles (Timeline Case, Seating Plan; modes.js) use their own story
// moments, written in lab-stories.js (LAB_BEATS), with the same rules.
import { hashString } from './rng.js';
import { LAB_BEATS } from './lab-stories.js';

export const BEATS = {
  // Lines for any theme. They follow the puzzle's own story (Bobby,
  // 2026-12-05: stories veered off path as play went on): each one talks
  // about the event at stake ({prize}) or the question the player is
  // answering ({ask}), and never invents new happenings, people or places.
  default: {
    early: [
      'The first facts are in place, and the question about {prize} starts to take shape.',
      'One part of the grid is settled. The {many} are easier to tell apart now.',
    ],
    middle: [
      'Halfway there. Every clue so far points back to {prize}.',
      'More of the grid is filled in, and the big question is getting closer: {ask}?',
    ],
    late: [
      'Only one part of the grid is left. Soon you will know {ask}.',
      'Almost done. One last part, and the truth about {prize} will be clear.',
    ],
  },
  // For puzzles saved before stories named their event: lines that only use
  // the cast word, so they still fit the story.
  plain: {
    early: [
      'The first facts are in place.',
      'One part of the grid is settled. The {many} are easier to tell apart now.',
    ],
    middle: [
      'Halfway there, and the answer is taking shape.',
      'More of the grid is filled in, and the {many} wait to hear what you find.',
    ],
    late: [
      'Only one part of the grid is left.',
      'Almost done. One last part, and the answer will be clear.',
    ],
  },
  // Bobby's beats for the Mystery theme go here.
  mystery: { early: [], middle: [], late: [] },
};

// Words the narrator whispers when a beat ends with them: the rest of the
// beat is read softly, then a pause, then these words as a slow, hushed
// whisper. A leading "and" is whispered with them. None for now: the whisper
// near the end of a puzzle sounded creepy (Bobby, 2026-11-16), so every beat
// is read in the narrator's clear, normal voice.
export const WHISPERS = [];

// The whispered end of a beat ("and everyone goes quiet."), or null.
export function whisperPart(text) {
  const low = String(text || '').toLowerCase();
  for (const w of WHISPERS) {
    let at = low.lastIndexOf(w);
    if (at < 0) continue;
    if (low.slice(0, at).endsWith('and ')) at -= 4;
    return text.slice(at).trim();
  }
  return null;
}

const STAGES = ['early', 'middle', 'late'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The beats for a puzzle: [{ stage, after, text }], where `after` is the
// number of finished sections that shows it. A puzzle with 3 sections gets
// 2 beats, one with 4 or more gets 3. The last section never has a beat, so
// the ending stays the final word.
export function storyBeats(puzzle, beats = BEATS) {
  const sections = puzzle.grid.blocks.length;
  const count = Math.min(STAGES.length, sections - 1);
  if (count < 1) return [];
  // A Lab puzzle's moments come from its mode's own lists.
  const lab = puzzle.mode && LAB_BEATS[puzzle.mode];
  if (lab) beats = lab;
  const prize = puzzle.story.prize;
  const goal = String(puzzle.story.goal || '').replace(/\?$/, '');
  const ask = goal ? goal.charAt(0).toLowerCase() + goal.slice(1) : '';
  // Puzzles from before stories named their event use the plain lines.
  if (!lab && beats === BEATS && !(prize && ask)) beats = { ...beats, default: beats.plain };
  const own = beats[puzzle.theme.id] || {};
  const seed = hashString(String(puzzle.story.id));
  const names = puzzle.categories[0].items.map((it) => it.label);
  const one = puzzle.cast.one, many = puzzle.cast.many;
  const stages = count === STAGES.length ? STAGES : count === 2 ? ['early', 'late'] : ['middle'];
  return stages.map((stage, i) => {
    const list = own[stage] && own[stage].length ? own[stage] : beats.default[stage];
    const text = list[(seed + i * 7) % list.length];
    const name = names[(seed >>> 3) % names.length];
    const vars = { one, One: cap(one), many, Many: cap(many), name, ...(prize ? { prize } : {}), ...(ask ? { ask } : {}) };
    if (lab) {
      const w = puzzle.story.beatWords || {};
      Object.assign(vars, { thing: w.thing || 'the missing thing', scene: w.scene || 'the party', Scene: cap(w.scene || 'the party') });
    }
    // Beats spread evenly over the sections before the last one.
    const after = Math.max(1, Math.round(((i + 1) * (sections - 1)) / count));
    const filled = text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    const whisper = whisperPart(filled);
    return whisper ? { stage, after, text: filled, whisper } : { stage, after, text: filled };
  });
}
