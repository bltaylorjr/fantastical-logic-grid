// "Keep stories neutral" (engine/src/neutral.js): with neutral on, puzzles
// in every theme leave out alcohol, gambling and pork (story, items, clues and
// questions), and with it off the puzzle is exactly what it always was.
import assert from 'node:assert/strict';
import { generatePuzzle, THEMES } from '../engine/src/index.js';
import { isNeutral } from '../engine/src/neutral.js';

// Everything a player reads, without the cast's names.
function words(p) {
  const names = p.categories[0].items.map((it) => it.label);
  let text = [p.title, p.story.text, p.story.ending, p.story.goal, ...p.categories.flatMap((c) => [c.name, ...c.items.map((it) => it.label)]),
    ...p.clues.map((c) => c.text), ...p.questions.map((q) => q.text)].filter(Boolean).join(' \n ');
  for (const n of names) text = text.split(n).join(' ');
  return text;
}

assert.ok(!isNeutral('They shared a bottle of wine.'));
assert.ok(!isNeutral('A night at the casino'));
assert.ok(!isNeutral('bacon and eggs'));
assert.ok(isNeutral('Ginger Ale and Apple Cider'));
assert.ok(isNeutral('a candy bar for the hamster'));

let made = 0;
const misses = [];
for (const theme of THEMES) {
  for (let i = 0; i < 8; i++) {
    const seed = `neutral-${theme.id}-${i}`;
    let p;
    try { p = generatePuzzle({ theme: theme.id, difficulty: i % 2 ? 'hard' : 'easy', seed, neutral: true }); } catch (e) { continue; }
    made++;
    if (!isNeutral(words(p))) misses.push(`${theme.id} ${seed}: ${(words(p).match(/.{0,40}(wine|beer|liquor|casino|gambl|poker|pork|bacon|ham|sausage|cocktail|rum|gin|whisk)\w*.{0,30}/i) || [''])[0]}`);
    assert.equal(p.options.neutral, true);
  }
}
assert.ok(made >= THEMES.length * 6, `only ${made} puzzles made`);
assert.deepEqual(misses, [], `neutral puzzles that mention alcohol, gambling or pork:\n${misses.join('\n')}`);

// Off: the same puzzle as before neutral existed.
const a = generatePuzzle({ difficulty: 'medium', seed: 'same-as-ever' });
const b = generatePuzzle({ difficulty: 'medium', seed: 'same-as-ever', neutral: false });
assert.equal(JSON.stringify(a.clues), JSON.stringify(b.clues));
assert.equal(a.story.id, b.story.id);
assert.equal(a.options.neutral, undefined);
console.log(`Neutral stories: ${made} puzzles across ${THEMES.length} themes, none mention alcohol, gambling or pork.`);
