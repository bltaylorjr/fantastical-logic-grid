// The one copyright and trademark notice for every game, the website, the
// admin app, the apps and the books. Change names here, never in a footer.
//
// Used by: scripts/seo.mjs and scripts/hub.mjs (every website page and the
// terms page), scripts/build.mjs (the game's Help, filled in at build time),
// admin/game-legal.js (a copy made by scripts/admin-media.mjs) for the admin
// footer and the Grid books copyright page, and the book makers in media/.
//
// Brand names only: never add how something works, where it runs, who
// supplies it or any other detail that is not public (Bobby, 2026-12-14).
// A new game on the website must be added to GAMES (scripts/seo.mjs stops the
// build when one is missing).

export const OWNER = 'Bobby Taylor';
export const FIRST_YEAR = 2026;

// The names over every game.
export const BRANDS = ['The Logic Grid', 'The Fantastical Logic Grid'];

// Every game, in the website's order. `mark: false` for a plain word that
// cannot be a trademark on its own; it is still named as the owner's game.
export const GAMES = [
  { name: 'NINETIMESNINE' },
  { name: 'Cage Math' },
  { name: 'Sum Cross' },
  { name: 'Picture Grid' },
  { name: 'More or Less' },
  { name: 'Skyline' },
  { name: 'Star Field' },
  { name: 'Loop Line' },
  { name: 'Island Bridges' },
  { name: 'Crossword', mark: false },
];

// The named technology behind the games, by brand name only.
export const TECH = [
  { name: 'Logic Grid puzzle and story engines', mark: false },
  { name: 'Vox', after: ' voice engine' },
  { name: 'Book Studio' },
  { name: 'Puzzle Wizard' },
  { name: 'Puzzle Doctor' },
  { name: 'Daily Case File' },
];

const tm = (x) => `${x.name}${x.mark === false ? '' : '™'}${x.after || ''}`;
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** "© 2026 Bobby Taylor. All rights reserved." (a range once the year moves on). */
export function copyrightLine(year = new Date().getFullYear()) {
  return `© ${FIRST_YEAR}${year > FIRST_YEAR ? `–${year}` : ''} ${OWNER}. All rights reserved.`;
}

/** Every brand, game and piece of technology, as one plain sentence pair. */
export function trademarkLine() {
  return `${list(BRANDS.map((b) => `${b}™`))}, the games ${list(GAMES.map(tm))}, and the technology and features behind them, including the ${list(TECH.map(tm))}, are trademarks and property of ${OWNER}.`;
}

/** Both together, for a footer. */
export function legalNotice(year) {
  return `${copyrightLine(year)} ${trademarkLine()}`;
}

/** Every name the notice claims, for checks. */
export const ALL_NAMES = [...BRANDS, ...GAMES.map((g) => g.name), ...TECH.map((t) => t.name)];
