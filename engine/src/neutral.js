// "Keep stories neutral" (Bobby, 2026-12-25): players come from many cultures
// and faiths, so puzzles leave out alcohol, gambling and pork unless a player
// turns this off (Settings > Stories). It is on for every player to start
// with and always on for the daily puzzle everyone shares. Nothing is taken
// out of the libraries: with neutral on, items, categories, topics picked at
// random and storylines that mention these are passed over.
//
// Words that are also harmless ("apple cider", "ginger ale", "candy bar",
// "I bet") are not on the list. scripts/test-neutral-stories.mjs checks that
// neutral puzzles never mention one, for every theme.
const WORDS = [
  // alcohol
  'beers?', 'wines?', 'winery', 'wineries', 'liquors?', 'booze', 'brewery', 'breweries', 'brewpub', 'pubs?', 'taverns?', 'saloons?',
  'bartenders?', 'cocktails?', 'champagne', 'whiske?y', 'whiskies', 'vodka', 'tequila', 'bourbon', 'gin', 'rum', 'hard cider',
  'lager', 'sangria', 'margaritas?', 'mojitos?', 'martinis?', 'wine bar', 'sports bar', 'beer garden', 'brandy', 'cognac', 'mead',
  // gambling
  'gambl\\w*', 'casinos?', 'poker', 'blackjack', 'roulette', 'lotter(?:y|ies)', 'wager\\w*', 'betting', 'bookies?', 'slot machines?', 'jackpots?',
  // pork
  'pork', 'bacon', 'ham', 'hams', 'sausages?', 'pepperoni', 'prosciutto', 'salami', 'lard', 'pig roast', 'pulled pork', 'chorizo', 'bratwursts?',
];
const RX = new RegExp(`(?<![\\p{L}-])(?:${WORDS.join('|')})(?![\\p{L}-])`, 'iu');
// "ale" only on its own (ginger ale is fine).
const ALE = /(?<!ginger )(?<![\p{L}-])ales?(?![\p{L}-])/iu;

export const isNeutral = (text) => !RX.test(String(text || '')) && !ALE.test(String(text || ''));
const textOf = (x) => (typeof x === 'string' ? x : JSON.stringify(x));

// The scenario with only neutral categories and items; null when too little
// is left for a K x N puzzle (the caller then keeps the full scenario).
export function neutralScenario(scenario, K, N) {
  const cats = [];
  for (const c of scenario.categories) {
    if (!isNeutral(`${c.name} ${c.noun || ''} ${c.pos} ${c.neg} ${c.ordinal ? textOf(c.ordinal) : ''}`)) continue;
    if (c.ordinal || !Array.isArray(c.items)) { cats.push(c); continue; }
    const items = c.items.filter((it) => isNeutral(textOf(it)));
    if (items.length >= N) cats.push(items.length === c.items.length ? c : { ...c, items });
  }
  if (cats.length < K - 1) return null;
  return { ...scenario, categories: cats };
}
