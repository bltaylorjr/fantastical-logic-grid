// Holiday bonus puzzles in every game (Bobby, 2026-12-25: "Send out puzzles
// for every the logic grid family of games"). A special edition out today or
// yesterday (Eastern), the same window as its box on the Daily card, is also
// a bonus puzzle in each of the other games: the same seed for everyone, with
// a story for its holiday (theme 'holiday/<topic>', engine/src/kit-story-words.js
// HOLIDAYS) or its theme. The list comes from the website (specials/index.json,
// scripts/specials-built-in.json and the admin planner), so nothing here
// changes when a new holiday is added.
import { specials } from './editions.js';
import { puzzleDay, addDays } from './daily.js';

const ID = /^se-[\w-]{1,40}$/;
const WORD = /^[a-z0-9]{1,40}$/;

// [{ id, title, note, theme }], newest first.
export async function bonusList() {
  const today = puzzleDay();
  const list = await specials();
  return list
    .filter((x) => ID.test(x.id) && x.date <= today && x.date >= addDays(today, -1))
    .map((x) => ({
      id: x.id,
      title: String(x.editionTitle || x.title).slice(0, 80),
      note: String(x.note || '').slice(0, 400),
      theme: WORD.test(x.theme || '') ? (WORD.test(x.topic || '') ? `${x.theme}/${x.topic}` : x.theme) : 'surprise',
    }));
}
