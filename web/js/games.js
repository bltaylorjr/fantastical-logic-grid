// The Logic Grid's games: the cards on the first screen (#screen-games).
// Each game opens its own screen. A new game adds one entry here (with
// soon: true until it is ready) and an opener in app.js. `video` names its
// intro (web/media/games/<video>.mp4, .vtt and .jpg) and is optional: a game
// without one has no Watch button. Coming-soon games have a video explaining the idea.
const MARK_GRID = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><path d="M11 2v28M21 2v28M2 11h28M2 21h28" stroke="var(--hero-ink)" stroke-width="1.6"/><circle cx="16" cy="16" r="3.4" fill="var(--hero-ink)"/><path d="M4.8 4.8l3.4 3.4M8.2 4.8l-3.4 3.4M23.8 23.8l3.4 3.4M27.2 23.8l-3.4 3.4" stroke="var(--hero-ink)" stroke-width="1.6" stroke-linecap="round"/></svg>';
const MARK_NINE = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><path d="M11 2v28M21 2v28M2 11h28M2 21h28" stroke="var(--hero-ink)" stroke-width="1.6"/><g fill="var(--hero-ink)" font-family="inherit" font-weight="700" font-size="7" text-anchor="middle"><text x="6.5" y="9">9</text><text x="16" y="18.5">9</text><text x="25.5" y="28">9</text></g></svg>';
const MARK_CAGE = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><path d="M16 2v14H2M16 16h14M23 16v14" stroke="var(--hero-ink)" stroke-width="2.2"/><g fill="var(--hero-ink)" font-family="inherit" font-weight="700" font-size="6.5"><text x="4.5" y="9.5">6+</text><text x="18.5" y="9.5">2÷</text><text x="4.5" y="23.5">12×</text></g></svg>';
const MARK_CROSS = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><path d="M2 12h28M12 2v28M21 12v18M12 21h18" stroke="var(--hero-ink)" stroke-width="1.6"/><path d="M3 3l9 9" stroke="var(--hero-ink)" stroke-width="1.2"/><g fill="var(--hero-ink)" font-family="inherit" font-weight="700" font-size="5.5"><text x="7.5" y="7">9</text><text x="3" y="11">4</text><text x="15" y="18.5">3</text><text x="24" y="18.5">1</text></g></svg>';
const MARK_PICTURE = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><g fill="var(--hero-ink)"><rect x="12" y="8" width="4" height="4"/><rect x="16" y="8" width="4" height="4"/><rect x="8" y="12" width="16" height="4"/><rect x="8" y="16" width="16" height="4"/><rect x="12" y="20" width="8" height="4"/><rect x="14" y="24" width="4" height="3"/></g></svg>';
const MARK_MORELESS = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><path d="M11.3 2v28M20.7 2v28M2 11.3h28M2 20.7h28" stroke="var(--hero-ink)" stroke-width="1.4"/><g fill="none" stroke="var(--hero-ink)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.6 5.3l-2.6 1.4 2.6 1.4M18.8 14.6l2.6 1.4-2.6 1.4M5.3 19.4l1.4 2.6 1.4-2.6"/></g><g fill="var(--hero-ink)" font-family="inherit" font-weight="700" font-size="6.5" text-anchor="middle"><text x="6.6" y="9">1</text><text x="16" y="18.3">3</text><text x="25.4" y="27.7">2</text></g></svg>';
const MARK_SKYLINE = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><g fill="var(--hero-ink)"><rect x="8" y="17" width="4" height="9"/><rect x="13" y="9" width="5" height="17"/><rect x="19" y="13" width="4" height="13"/><rect x="24" y="20" width="3" height="6"/></g><text x="5" y="10" fill="var(--hero-ink)" font-family="inherit" font-weight="700" font-size="7" text-anchor="middle">2</text></svg>';
const MARK_STARS = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><path d="M16 2v14H2M16 16h14M16 16v14" fill="none" stroke="var(--hero-ink)" stroke-width="2.2"/><g fill="var(--hero-ink)"><path d="M9 4.9l1.4 2.9 3.2.4-2.3 2.2.6 3.1-2.9-1.5-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z"/><path d="M23.5 18.9l1.4 2.9 3.2.4-2.3 2.2.6 3.1-2.9-1.5-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z"/></g></svg>';
const MARK_LOOP = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><g fill="var(--hero-ink)"><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="8" r="1.2"/><circle cx="24" cy="8" r="1.2"/><circle cx="8" cy="16" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="24" cy="16" r="1.2"/><circle cx="8" cy="24" r="1.2"/><circle cx="16" cy="24" r="1.2"/><circle cx="24" cy="24" r="1.2"/></g><path d="M8 8h16v8h-8v8H8z" fill="none" stroke="var(--hero-ink)" stroke-width="2.2" stroke-linejoin="round"/><g fill="var(--hero-ink)" font-family="inherit" font-weight="700" font-size="6.5" text-anchor="middle"><text x="12" y="14.3">2</text><text x="20" y="22.3">1</text></g></svg>';
const MARK_BRIDGES = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><g stroke="var(--hero-ink)" stroke-width="1.6"><path d="M13 8.2h10M13 10.8h10M9.5 13v10M13 25h10"/></g><g fill="none" stroke="var(--hero-ink)" stroke-width="1.6"><circle cx="9.5" cy="9.5" r="4"/><circle cx="23" cy="9.5" r="4"/><circle cx="9.5" cy="25" r="3.6"/><circle cx="23" cy="25" r="3.6"/></g><g fill="var(--hero-ink)" font-family="inherit" font-weight="700" font-size="5.5" text-anchor="middle"><text x="9.5" y="11.5">3</text><text x="23" y="11.5">2</text><text x="9.5" y="27">2</text><text x="23" y="27">1</text></g></svg>';
const MARK_CROSSWORD = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><g fill="var(--hero-ink)"><rect x="16" y="6" width="5" height="5"/><rect x="6" y="16" width="5" height="5"/><rect x="21" y="21" width="5" height="5"/></g><path d="M6 6h20v20H6zM11 6v20M16 6v20M21 6v20M6 11h20M6 16h20M6 21h20" fill="none" stroke="var(--hero-ink)" stroke-width="1.2"/></svg>';
const MARK_SOON = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="3" width="26" height="26" rx="6" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/><path d="M16 11v10M11 16h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

export const GAMES = [
  { id: 'logic-grid', name: 'The Fantastical Logic Grid', kind: 'Story logic puzzles', blurb: 'Every case is a brand new story. Read the clues, fill the grid, close the case.', mark: MARK_GRID, video: 'fantastical-logic-grid' },
  {
    id: 'ninetimesnine', name: 'NINETIMESNINE', kind: 'Number puzzles', blurb: 'Place 1 to 9 once in every row, column and box. Hints teach the next step.', mark: MARK_NINE, tag: 'New', video: 'ninetimesnine',
    // Its games (modules/number-place/styles.js), each with its own link under the card.
    modes: [
      { id: 'classic', name: 'Classic' }, { id: 'rival', name: 'Rival Grid' }, { id: 'chain', name: 'Chain Reaction' },
      { id: 'tide', name: 'Tidewater' }, { id: 'glyph', name: 'Glyph Quest' },
    ],
  },
  { id: 'cage-math', name: 'Cage Math', kind: 'Number puzzles', blurb: 'Fill each cage so its numbers make the target, with every number once in each row and column.', mark: MARK_CAGE, tag: 'New', video: 'cage-math' },
  { id: 'sum-cross', name: 'Sum Cross', kind: 'Number puzzles', blurb: 'A crossword of numbers: every run adds up to its clue, with no number twice.', mark: MARK_CROSS, tag: 'New', video: 'sum-cross' },
  { id: 'picture-grid', name: 'Picture Grid', kind: 'Picture puzzles', blurb: 'Shade the cells the row and column counts call for, and a picture appears for your gallery.', mark: MARK_PICTURE, tag: 'New', video: 'picture-grid' },
  { id: 'more-or-less', name: 'More or Less', kind: 'Number puzzles', blurb: 'Fill the grid with every number once in each row and column. The signs between cells say which is less.', mark: MARK_MORELESS, tag: 'New', video: 'more-or-less' },
  { id: 'skyline', name: 'Skyline', kind: 'Number puzzles', blurb: 'Build a city of towers. The numbers at the edge say how many you can see, because tall ones hide short ones.', mark: MARK_SKYLINE, tag: 'New', video: 'skyline' },
  { id: 'star-field', name: 'Star Field', kind: 'Placement puzzles', blurb: 'Place stars so every row, column and region has the same number, and no two stars touch.', mark: MARK_STARS, tag: 'New', video: 'star-field' },
  { id: 'loop-line', name: 'Loop Line', kind: 'Line puzzles', blurb: 'Draw one closed loop around the dots so every number shows how many of its sides the loop uses.', mark: MARK_LOOP, tag: 'New', video: 'loop-line' },
  { id: 'island-bridges', name: 'Island Bridges', kind: 'Line puzzles', blurb: 'Join every island with straight bridges so each has its number and all of them connect.', mark: MARK_BRIDGES, tag: 'New', video: 'island-bridges' },
  { id: 'crossword', name: 'Crossword', kind: 'Word puzzles', blurb: 'Fill the grid with words that match the clues, Across and Down. Every clue comes from a real dictionary.', mark: MARK_CROSSWORD, tag: 'New', video: 'crossword' },
];

// The game the player last opened, so the app opens there next time.
const KEY = 'flg.game';
export function lastGame() {
  try { const id = localStorage.getItem(KEY); return GAMES.some((g) => g.id === id && !g.soon) ? id : null; } catch (e) { return null; }
}
export function rememberGame(id) {
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ }
}

// The cards. Games that are ready are buttons; the rest show what is coming.
// A game with several ways to play lists them under its card, each opening
// the game with that one picked: onOpen(id, mode).
// `available(id)` lets the dashboard switch a game off. A game with a video
// gets a Watch button under its card: onWatch(video, title).
export function renderCards(list, { available = () => true, onOpen, onWatch = null }) {
  list.replaceChildren(...GAMES.filter((g) => g.soon || available(g.id)).map((g) => {
    const li = document.createElement('li');
    const card = document.createElement(g.soon ? 'div' : 'button');
    card.className = `game-card${g.soon ? ' soon' : ''}`;
    card.dataset.game = g.id;
    if (!g.soon) { card.type = 'button'; card.onclick = () => onOpen(g.id); }
    card.innerHTML = `<span class="game-art">${g.mark}</span><span class="game-text"><span class="game-kind"></span><span class="game-name" translate="no"></span><span class="game-blurb"></span></span>`;
    card.querySelector('.game-kind').textContent = g.kind;
    card.querySelector('.game-name').textContent = g.name;
    card.querySelector('.game-blurb').textContent = g.blurb;
    if (!g.soon) {
      const play = document.createElement('span');
      play.className = 'game-play';
      play.setAttribute('aria-hidden', 'true');
      play.textContent = 'Play →';
      card.querySelector('.game-text').append(play);
    }
    if (g.tag) {
      const t = document.createElement('span');
      t.className = 'menu-tag';
      t.textContent = g.tag;
      card.querySelector('.game-name').append(' ', t);
    }
    li.append(card);
    if (g.modes && !g.soon) {
      const modes = document.createElement('ul');
      modes.className = 'game-modes';
      modes.setAttribute('aria-label', `${g.name} games`);
      for (const m of g.modes) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn small';
        b.dataset.mode = m.id;
        b.textContent = m.name;
        b.setAttribute('aria-label', m.id === 'classic' ? g.name : `${g.name}-${m.name}`);
        b.onclick = () => onOpen(g.id, m.id);
        const item = document.createElement('li');
        item.append(b);
        modes.append(item);
      }
      li.append(modes);
    }
    if (g.video && onWatch) {
      const w = document.createElement('button');
      w.type = 'button';
      w.className = 'btn small game-watch';
      w.dataset.video = g.video;
      w.textContent = g.soon ? 'See how it works' : 'Watch the intro';
      const title = g.soon ? `${g.name}: coming soon` : `Introducing ${g.name}`;
      w.setAttribute('aria-label', `${w.textContent}: ${g.name}`);
      w.onclick = () => onWatch(g.video, title);
      li.append(w);
    }
    return li;
  }));
}
