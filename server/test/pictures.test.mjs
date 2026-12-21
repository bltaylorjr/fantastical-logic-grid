// Scene pictures keep their people but never ask for a crowd: quick picture
// models paint small crowd faces with holes and smears (PZ-GF9FZXH4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fewPeople, SCENE_PEOPLE, wordless } from '../src/pictures.js';

test('crowd words become a few people', () => {
  const out = fewPeople('A town square with a huge crowd of fans cheering near the stage, onlookers by the fountain.');
  assert.doesNotMatch(out, /crowd|onlookers|fans/i);
  assert.match(out, /a few people/);
});

test('people stay in the scene', () => {
  assert.equal(fewPeople('Two friends share a picnic by the lake.'), 'Two friends share a picnic by the lake.');
  assert.match(SCENE_PEOPLE, /complete face/);
  // Never "no faces": that made the model paint people without heads.
  assert.doesNotMatch(SCENE_PEOPLE, /\bno (people|faces|heads)\b/i);
});

test('the scene rules work with the wordless rules', () => {
  const out = fewPeople(wordless('An audience watches a banner go up.'));
  assert.match(out, /a few people/);
  assert.match(out, /blank banner/);
});

test('scenes ask for few, whole, distant people', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/pictures.js', import.meta.url), 'utf8');
  assert.match(src, /kind === 'scene' \? ` \$\{SCENE_PEOPLE\}`/);
});

test('devices repaint scenes made with the old crowd wording', async () => {
  const { readFileSync } = await import('node:fs');
  const ai = readFileSync(new URL('../../web/js/ai.js', import.meta.url), 'utf8');
  assert.match(ai, /\|scene-v5`/);
});

test('named places get plain fronts, so no misspelled sign is painted', () => {
  const out = wordless('Elves run past the train station and the bakery.');
  assert.match(out, /train station with plain unlettered fronts/);
  assert.match(out, /bakery with plain unlettered fronts/);
  assert.equal(wordless(out), out, 'running it twice changes nothing');
});
