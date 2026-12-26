// The clue writer for the starter languages (lang-packs.js). A logic puzzle
// is only fair if every clue means exactly what the English means, so clues
// are not translated as whole sentences. Each clue is rebuilt from its logic
// (puzzle.clues[].logic) into short, plain parts that a translator gets right,
// and every part is checked before it is shown:
//
//   single subject   "Ada: was not in the library."  The part after the colon
//                    comes from translating "The woman was not in the
//                    Library." (the man / the woman for a name whose gender
//                    the game knows, the person otherwise) and taking the
//                    subject off, so words agree with who it is about.
//   several people   "1 = Ada; 2 = the person who drank cocoa. Person 1 is
//                    younger than person 2."  Numbered people keep names and
//                    "the person who ..." whole, in the form a list shows
//                    them, whatever the sentence does with its grammar.
//
// The checks, for every translated part: "not" is there exactly when the
// English has it; "if", "or" and "the other" words are there when the English
// has them; every number survives; each item's name (as the grid shows it in
// that language) is in the sentence; "younger than" and "older than" do not
// come back as the same words; and a name is never changed. A clue that fails
// any check is shown in English, marked, and never guessed at.
import { modelFromPuzzle } from '../engine/play.js';
import { PACKS, hasPack } from './lang-packs.js';

const NEG_EN = /\b(not|n't|neither|nor|never|no)\b/i;
const OR_EN = /\b(either|or)\b/i;
const toAscii = (s) => s.normalize('NFKC')
  .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
  .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966));
const fold = (s) => toAscii(String(s)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const count = (rx, s) => (String(s).match(new RegExp(rx.source, rx.flags.includes('g') ? rx.flags : `${rx.flags}g`)) || []).length;
const capFirst = (s) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// Whether a translated item name is in a sentence. Words change their endings
// in many languages (библиотека, в библиотеке), so each word's start is
// enough; scripts without spaces compare most of the name.
export function hasItem(sentence, shown) {
  const text = fold(sentence);
  const words = fold(shown).split(/[\s\-–—,.;:!?'’"«»()]+/u).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (!words.length) return true;
  return words.every((w) => {
    const chars = [...w];
    if (chars.length <= 3) return text.includes(w);
    const keep = Math.max(3, Math.ceil(chars.length * 0.6));
    return text.includes(chars.slice(0, keep).join(''));
  });
}

// The plan for one clue: what to translate and what each part must keep.
// Returns null for a clue type this writer does not handle (shown in English).
function planOf(m, c) {
  const { L, model } = m;
  const order = (x, y) => (L.isKey(y) || (!L.isKey(x) && L.catOf(y) < L.catOf(x)) ? [y, x] : [x, y]);
  const single = (subject, pred, extra = {}) => ({ kind: 'single', subject, pred, items: [], ...extra });
  const multi = (refs, en, extra = {}) => ({ kind: 'multi', refs, en, items: [], ...extra });
  const items = (...gs) => gs.filter((g) => !L.isKey(g));
  const listOf = (tpl, ys, conj) => tpl.replace('{x}', L.list(ys, conj));
  switch (c.type) {
    case 'is': { const [x, y] = order(c.a, c.b); return single(x, L.pos(y), { items: items(y) }); }
    case 'not': { const [x, y] = order(c.a, c.b); return single(x, L.neg(y), { items: items(y) }); }
    case 'neither': {
      const xs = L.inGridOrder(c.xs);
      if (L.isKey(c.b)) return single(c.b, listOf(model.cats[L.catOf(xs[0])].neg, xs, 'or'), { items: items(...xs) });
      return multi(xs, `Neither person 1 nor person 2 ${L.pos(c.b)}.`, { items: items(c.b) });
    }
    case 'either': {
      const [b1, b2] = L.inGridOrder([c.b1, c.b2]);
      if (L.isKey(b1)) return { kind: 'eitherNames', subject: c.a, names: [L.label(b1), L.label(b2)], items: [] };
      return single(c.a, `either ${L.pos(b1)} or ${L.pos(b2)}`, { items: items(b1, b2), or: true });
    }
    case 'pairs': {
      const [x1, x2] = L.inGridOrder([c.x1, c.x2]);
      const [y1, y2] = L.inGridOrder([c.y1, c.y2]);
      return multi([x1, x2], `Of person 1 and person 2, one ${L.pos(y1)} and the other ${L.pos(y2)}.`, { items: items(y1, y2), other: true });
    }
    case 'allDiff': {
      const [x, y] = order(c.items[0], c.items[1]);
      const z = c.items[2];
      return multi([x, y], `Person 1 ${L.neg(y)}. Neither person 1 nor person 2 ${L.pos(z)}.`, { items: items(y, z) });
    }
    case 'less': {
      const o = L.ordinal(c.o);
      return multi([c.a, c.b], `Person 1 ${o.less} person 2.`, { contrast: `Person 1 ${o.more} person 2.` });
    }
    case 'diff': {
      const o = L.ordinal(c.o);
      const d = `exactly ${o.gaps[c.d]}`;
      return multi([c.a, c.b], `Person 1 ${o.lessBy.replace('{d}', d)} person 2.`, { contrast: `Person 1 ${o.moreBy.replace('{d}', d)} person 2.` });
    }
    case 'ifthen': {
      const [p0, p1] = order(c.p[0], c.p[1]);
      const [q0, q1] = order(c.q[0], c.q[1]);
      return multi([p0, q0], `If person 1 ${L.pos(p1)}, then person 2 ${L.pos(q1)}.`, { items: items(p1, q1), cond: true });
    }
    case 'next': {
      const o = L.ordinal(c.o);
      return multi([c.b, c.a], `Person 1 ${o.next} person 2.`, { contrast: o.prev ? `Person 1 ${o.prev} person 2.` : null });
    }
    case 'between': {
      const o = L.ordinal(c.o);
      const refs = [c.m];
      const end = (g) => { if (L.catOf(g) === c.o) return L.label(g); refs.push(g); return `person ${refs.length}`; };
      const a = end(c.a), b = end(c.b);
      const labels = [c.a, c.b].filter((g) => L.catOf(g) === c.o);
      return multi(refs, `Person 1 ${o.betweenA} ${a} ${o.betweenB} ${b}.`, { items: labels });
    }
    case 'first':
    case 'last': {
      const o = L.ordinal(c.o);
      const other = c.type === 'first' ? o.last : o.first;
      return single(c.a, o[c.type], { contrastPred: other });
    }
    case 'nextTo':
    case 'across':
    case 'left2':
    case 'notNext':
      return multi([c.a, c.b], `Person 1 ${L.ordinal(c.o)[c.type]} person 2.`);
    default:
      return null;
  }
}

// The English a translator is asked for, for each part of a plan.
const relEn = (L, g) => `the person who ${L.pos(g)}`;
const anchorEn = { m: 'The man', f: 'The woman', p: 'The person' };

// The checks every translated part must pass.
function sameMeaning(pack, en, out, { or = false, cond = false, other = false } = {}) {
  if (!out || clean(out) === clean(en)) return false; // not translated (yet)
  if (NEG_EN.test(en) !== (count(pack.neg, out) > 0)) return false;
  if (or && !count(pack.or, out)) return false;
  if (cond && !count(pack.cond, out)) return false;
  if (other && !count(pack.other, out)) return false;
  const digits = (s) => (toAscii(s).match(/\d+/g) || []).sort().join(',');
  if (digits(en) !== digits(out)) return false;
  return true;
}

// Writes the clues of a puzzle in a starter language.
//   translate(texts) -> Promise<[translation or the English when none]>
//   genderOf(name)   -> 'f' | 'm' | null (null: not known for sure)
// Returns [{ number, text, ok }]: ok false means text is the English clue.
export async function writeClues(puzzle, lang, { translate, genderOf = () => null }) {
  const english = puzzle.clues.map((c) => ({ number: c.number, text: c.text, ok: false }));
  if (!hasPack(lang) || !puzzle.clues.every((c) => c.logic)) return english;
  const pack = PACKS[lang];
  let m;
  try { m = modelFromPuzzle(puzzle); } catch (e) { return english; }
  const { L } = m;
  const plans = m.clues.map((c) => { try { return planOf(m, c); } catch (e) { return null; } });

  // Everything to translate, once each.
  const want = new Set();
  const subjectEn = (g) => (L.isKey(g) ? null : relEn(L, g));
  const genderFor = (g) => (L.isKey(g) ? genderOf(L.label(g)) : 'p');
  for (const p of plans) {
    if (!p) continue;
    for (const g of p.items) want.add(L.label(g));
    if (p.kind === 'single') {
      const gen = genderFor(p.subject);
      if (!L.isKey(p.subject)) want.add(subjectEn(p.subject));
      if (gen) {
        want.add(`${anchorEn[gen]} ${p.pred}.`);
        if (p.contrastPred) want.add(`${anchorEn[gen]} ${p.contrastPred}.`);
      }
      // The numbered way, when the name's gender is not known.
      want.add(`Person 1 ${p.pred}.`);
      if (p.contrastPred) want.add(`Person 1 ${p.contrastPred}.`);
    } else if (p.kind === 'multi') {
      for (const g of p.refs) if (!L.isKey(g)) want.add(subjectEn(g));
      want.add(p.en);
      if (p.contrast) want.add(p.contrast);
    } else if (p.kind === 'eitherNames') {
      if (!L.isKey(p.subject)) want.add(subjectEn(p.subject));
    }
  }
  const list = [...want];
  let got = [];
  try { got = await translate(list); } catch (e) { return english; }
  const tr = new Map(list.map((en, i) => [en, typeof got[i] === 'string' ? clean(got[i]) : null]));
  const T = (en) => tr.get(en) || null;

  // "the person who drank cocoa", or a name as it is.
  const subject = (g) => {
    if (L.isKey(g)) return L.label(g);
    const en = subjectEn(g);
    const out = T(en);
    if (!sameMeaning(pack, en, out) || !count(pack.person, out)) return null;
    if (!hasItem(out, T(L.label(g)) || L.label(g))) return null;
    return out.replace(/[.。।]+$/u, '');
  };
  const itemsIn = (p, out) => p.items.every((g) => hasItem(out, T(L.label(g)) || L.label(g)));
  const keyOf = (refs) => {
    const parts = refs.map((g, i) => { const s = subject(g); return s == null ? null : `${i + 1} = ${s}`; });
    return parts.includes(null) ? null : parts.join(pack.join) + pack.stop;
  };
  const numbered = (refs, en, p, contrast) => {
    const out = T(en);
    if (!sameMeaning(pack, en, out, p) || !itemsIn(p, out)) return null;
    for (let i = 1; i <= refs.length; i++) if (!new RegExp(`(^|\\D)${i}(\\D|$)`).test(toAscii(out))) return null;
    if (contrast) { const c2 = T(contrast); if (!c2 || fold(c2) === fold(out)) return null; }
    const key = keyOf(refs);
    return key && `${key} ${toAscii(out)}`;
  };

  return puzzle.clues.map((clue, i) => {
    const p = plans[i];
    const fallback = { number: clue.number, text: clue.text, ok: false };
    if (!p) return fallback;
    let text = null;
    if (p.kind === 'single') {
      const gen = genderFor(p.subject);
      const s = subject(p.subject);
      if (gen && s != null) {
        const en = `${anchorEn[gen]} ${p.pred}.`;
        const out = T(en);
        const a = pack.anchors[gen];
        const hits = out ? count(a, out) : 0;
        if (hits === 1 && sameMeaning(pack, en, out, p) && itemsIn(p, out)) {
          const rest = clean(out.replace(new RegExp(a.source, a.flags.replace('g', '')), ' ')).replace(/^[,،、]\s*/u, '');
          let contrastOk = true;
          if (p.contrastPred) { const c2 = T(`${anchorEn[gen]} ${p.contrastPred}.`); contrastOk = !!c2 && fold(c2) !== fold(out); }
          if (rest && contrastOk) text = `${capFirst(s)}${pack.colon}${toAscii(rest)}`;
        }
      }
      if (!text) text = numbered([p.subject], `Person 1 ${p.pred}.`, p, p.contrastPred ? `Person 1 ${p.contrastPred}.` : null);
    } else if (p.kind === 'multi') {
      text = numbered(p.refs, p.en, p, p.contrast);
    } else if (p.kind === 'eitherNames') {
      const s = subject(p.subject);
      if (s != null) text = pack.eitherNames(capFirst(s), p.names[0], p.names[1]);
    }
    if (text && !/[.。।!?؟]$/u.test(text)) text += pack.stop;
    return text ? { number: clue.number, text, ok: true } : fallback;
  });
}
