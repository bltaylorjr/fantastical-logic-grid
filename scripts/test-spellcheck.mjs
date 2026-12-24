// Every place a player types words for their own puzzle (Puzzle Wizard text
// boxes) must have the browser's spelling check on, so misspelled list items
// and story words get the red underline before the puzzle is sent.
// Number-only boxes and the real-name box are left out.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../web/js/wizard-form.js', import.meta.url), 'utf8');
const fields = src.match(/<(?:input type="text"|textarea)[^>]*>/g) || [];
let checked = 0;
for (const tag of fields) {
  if (/inputmode="numeric"|credit\.real/.test(tag)) continue;
  assert.match(tag, /spellcheck="true"/, `Wizard text box has no spelling check: ${tag.slice(0, 90)}`);
  checked++;
}
assert.ok(checked >= 9, `expected at least 9 wizard word boxes, found ${checked}`);
console.log(`spellcheck: ${checked} wizard word boxes have spelling check on`);
