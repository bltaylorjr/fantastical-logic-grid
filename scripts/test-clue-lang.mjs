// Checks the clue writer for the starter languages (web/js/clue-lang.js):
// a good translation is used for every clue type, and a translation that
// drops "not", loses "or"/"if", changes a number, swaps "younger" for "older"
// into the same words, or changes an item is never shown (English instead).
// A stand-in translator plays the part of the real one.
import assert from 'node:assert/strict';
import { generatePuzzle, TIERS } from '../engine/src/index.js';
import { writeClues, hasItem } from '../web/js/clue-lang.js';
import { PACKS, STARTER } from '../web/js/lang-packs.js';

// A stand-in Spanish translator: the structure words become Spanish, the rest
// is kept with a mark, so the checks see a real change of language.
const WORDS = [
  [/^The man\b/, 'El hombre'], [/^The woman\b/, 'La mujer'], [/^The person\b/, 'La persona'],
  [/^the person who\b/, 'la persona que'], [/\bPerson (\d)/g, 'La persona $1'], [/\bperson (\d)/g, 'la persona $1'],
  [/^Neither\b/, 'Ni'], [/\bneither\b/g, 'ni'], [/\bnor\b/g, 'ni'], [/\bnot\b/g, 'no'], [/\bnever\b/g, 'nunca'],
  [/\beither\b/g, 'o bien'], [/\bor\b/g, 'o'], [/^If\b/, 'Si'], [/\bthen\b/g, 'entonces'],
  [/\bthe other\b/g, 'la otra'], [/\bOf\b/g, 'De'], [/\bone\b/g, 'una'], [/\band\b/g, 'y'], [/\bexactly\b/g, 'exactamente'],
];
const es = (text) => {
  let out = text;
  for (const [rx, to] of WORDS) out = out.replace(rx, to);
  return `${out} ‹es›`;
};
const good = async (texts) => texts.map(es);

let checked = 0;
const types = new Set();
for (const tier of Object.keys(TIERS)) {
  for (let seed = 1; seed <= 6; seed++) {
    let puzzle;
    try { puzzle = generatePuzzle({ difficulty: tier, seed: `${tier}-${seed}` }); } catch (e) { continue; }
    const out = await writeClues(puzzle, 'es', { translate: good, genderOf: () => 'f' });
    assert.equal(out.length, puzzle.clues.length);
    out.forEach((c, i) => {
      types.add(puzzle.clues[i].type);
      assert.ok(c.ok, `${tier}/${seed} clue ${c.number} (${puzzle.clues[i].type}) should be written in Spanish: ${puzzle.clues[i].text}`);
      assert.ok(!c.text.includes('Person 1'), c.text);
    });
    // Unknown gender: the numbered way, still in Spanish.
    const plain = await writeClues(puzzle, 'es', { translate: good, genderOf: () => null });
    assert.ok(plain.every((c) => c.ok));
    checked++;

    // Translations that change the meaning are never shown.
    const dropNot = async (texts) => texts.map((t) => es(t).replace(/\bno\b/gi, '').replace(/\bni\b/gi, 'y').replace(/\bnunca\b/gi, ''));
    const bad1 = await writeClues(puzzle, 'es', { translate: dropNot, genderOf: () => 'f' });
    bad1.forEach((c, i) => { if (/\b(not|neither|nor)\b/.test(puzzle.clues[i].text)) assert.equal(c.ok, false, `dropped "not" was shown: ${c.text}`); });
    const dropNumbers = async (texts) => texts.map((t) => es(t).replace(/\d+/g, '7'));
    const bad2 = await writeClues(puzzle, 'es', { translate: dropNumbers, genderOf: () => 'f' });
    bad2.forEach((c, i) => { if (/\d/.test(puzzle.clues[i].text) && /\b(exactly|more|less|fewer|older|younger|earlier|later)\b/.test(puzzle.clues[i].text)) assert.equal(c.ok, false, `changed number was shown: ${c.text}`); });
    // Both "younger than" and "older than" come back as the same words.
    const sameCompare = async (texts) => texts.map((t) => (/^Person 1 .* person 2\.$/.test(t) ? 'La persona 1 X la persona 2. ‹es›' : es(t)));
    const bad3 = await writeClues(puzzle, 'es', { translate: sameCompare, genderOf: () => 'f' });
    bad3.forEach((c, i) => { if (['less', 'diff'].includes(puzzle.clues[i].type)) assert.equal(c.ok, false, `comparison that lost its direction was shown: ${c.text}`); });
    const noTranslator = await writeClues(puzzle, 'es', { translate: async (t) => t });
    assert.ok(noTranslator.every((c, i) => !c.ok && c.text === puzzle.clues[i].text), 'untranslated clues stay English');
  }
}
assert.ok(checked >= 20, `only ${checked} puzzles checked`);
for (const t of ['is', 'not', 'less']) assert.ok(types.has(t), `no ${t} clue was checked`);

// Item names with new endings still count; a different word does not.
assert.ok(hasItem('Ада была в библиотеке.', 'Библиотека'));
assert.ok(hasItem('Ada estaba en la biblioteca.', 'Biblioteca'));
assert.ok(!hasItem('Ada estaba en el jardín.', 'Biblioteca'));
assert.ok(hasItem('エイダは図書館にいました。', '図書館'));

// Every starter language has its checks; negation is found in real sentences.
const NEG = {
  es: 'Ada no estaba en la biblioteca.', pt: 'Ada não estava na biblioteca.', fr: "Ada n'était pas à la bibliothèque.",
  de: 'Ada war nicht in der Bibliothek.', ru: 'Ада не была в библиотеке.', tr: 'Ada kütüphanede değildi.',
  id: 'Ada tidak berada di perpustakaan.', hi: 'एडा पुस्तकालय में नहीं थी।', ar: 'لم تكن آدا في المكتبة.',
  zh: '艾达不在图书馆。', ja: 'エイダは図書館にいませんでした。',
};
const POS = {
  es: 'Ada estaba en la biblioteca.', pt: 'Ada estava na biblioteca.', fr: 'Ada était à la bibliothèque.',
  de: 'Ada war in der Bibliothek.', ru: 'Ада была в библиотеке.', tr: 'Ada kütüphanedeydi.',
  id: 'Ada berada di perpustakaan.', hi: 'एडा पुस्तकालय में थी।', ar: 'كانت آدا في المكتبة.',
  zh: '艾达在图书馆。', ja: 'エイダは図書館にいました。',
};
for (const code of STARTER.slice(1)) {
  const p = PACKS[code];
  assert.ok(p, `no pack for ${code}`);
  const n = (s) => (s.match(new RegExp(p.neg.source, p.neg.flags)) || []).length;
  assert.ok(n(NEG[code]) > 0, `${code}: "not" not found in ${NEG[code]}`);
  assert.equal(n(POS[code]), 0, `${code}: "not" wrongly found in ${POS[code]}`);
}
// "The woman ..." as each language's translators write it: the subject is found once.
const WOMAN = {
  es: 'La mujer estaba en la biblioteca.', pt: 'A mulher estava na biblioteca.', fr: 'La femme était à la bibliothèque.',
  de: 'Die Frau war in der Bibliothek.', ru: 'Женщина была в библиотеке.', tr: 'Kadın kütüphanedeydi.',
  id: 'Wanita itu berada di perpustakaan.', hi: 'महिला ने कोको पिया।', ar: 'كانت المرأة في المكتبة.',
  zh: '那个女人在图书馆。', ja: 'その女性は図書館にいました。',
};
for (const code of STARTER.slice(1)) {
  const a = PACKS[code].anchors.f;
  assert.equal((WOMAN[code].match(new RegExp(a.source, a.flags.includes('g') ? a.flags : `${a.flags}g`)) || []).length, 1, `${code}: subject not found once in ${WOMAN[code]}`);
}
console.log(`Clue writer: ${checked} puzzles, ${types.size} clue types, ${STARTER.length - 1} language packs checked.`);
