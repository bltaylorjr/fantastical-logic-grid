// The launch card shown in the feed (devvit.json entry "default"). It fits the
// post without scrolling and opens the full case (entry "game") in Expanded
// Mode, where the story, clues, grid and board have room.
import { requestExpandedMode } from '@devvit/web/client';

const $ = (s) => document.querySelector(s);
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

$('#open').addEventListener('click', (e) => requestExpandedMode(e, 'game'));

fetch('/api/summary').then((r) => r.json().then((j) => { if (!r.ok) throw new Error(j.error || 'The case file could not be opened.'); return j; })).then((s) => {
  $('#title').textContent = s.title;
  const solvers = `${s.solvers} ${s.solvers === 1 ? 'detective has' : 'detectives have'} solved it`;
  $('#meta').textContent = [s.difficulty, solvers].filter(Boolean).join(' · ');
  if (s.solvedIn != null) {
    $('#open').textContent = `Solved in ${clock(s.solvedIn)} · See the board`;
  }
}).catch((e) => { $('#meta').textContent = e.message; });
