// Shows the clue list in the player's language through the checked clue
// writer (clue-lang.js) for the starter languages. Clues are never machine
// translated as whole sentences there: a clue whose translation fails a check
// stays in English, marked, so its meaning is always exact. Other languages
// keep the page translator (i18n.js) as before.
import * as i18n from './i18n.js';
import { writeClues } from './clue-lang.js';
import { hasPack } from './lang-packs.js';
import { knownGender } from './gender.js';

let view = null; // { puzzle, list, lang, written: Map(number -> {text, ok}) | null, busy }
let retry = null;

const useWriter = () => hasPack(i18n.current()) && !i18n.isEnglish();

export function showClues(puzzle, list) {
  clearTimeout(retry);
  view = { puzzle, list, lang: null, written: null, busy: false, tries: 0 };
  apply();
}

async function write(v) {
  v.busy = true;
  const lang = i18n.current();
  const out = await writeClues(v.puzzle, lang, { translate: (texts) => i18n.tAll(texts), genderOf: knownGender });
  v.busy = false;
  if (view !== v || i18n.current() !== lang) return;
  v.lang = lang;
  v.written = new Map(out.map((c) => [c.number, c]));
  apply();
  // Translations still on their way: one more go once they have arrived.
  if (out.some((c) => !c.ok) && v.tries++ < 2) retry = setTimeout(() => { if (view === v) { v.written = null; v.lang = null; apply(); } }, 15_000);
}

function apply() {
  const v = view;
  if (!v || !v.list.isConnected) return;
  const on = useWriter();
  for (const li of v.list.querySelectorAll('li[data-n]')) {
    const txt = li.querySelector('.txt');
    if (!txt) continue;
    if (!txt.dataset.en) txt.dataset.en = txt.textContent;
    const n = Number(li.dataset.n);
    const w = on && v.written && v.lang === i18n.current() ? v.written.get(n) : null;
    if (!on) {
      // English, or a language the page translator handles.
      txt.removeAttribute('translate'); txt.removeAttribute('lang'); txt.classList.remove('clue-en'); txt.removeAttribute('title');
      if (txt.textContent !== txt.dataset.en) txt.textContent = txt.dataset.en;
      continue;
    }
    // The page translator must never reword a clue in these languages.
    txt.setAttribute('translate', 'no');
    const text = w && w.ok ? w.text : txt.dataset.en;
    if (txt.textContent !== text) txt.textContent = text;
    txt.setAttribute('lang', w && w.ok ? i18n.tagOf(i18n.current()) : 'en');
    txt.classList.toggle('clue-en', !!w && !w.ok);
    if (w && !w.ok) txt.title = 'Shown in English so its meaning stays exact'; else txt.removeAttribute('title');
  }
  if (on && !v.busy && (!v.written || v.lang !== i18n.current())) write(v);
}
i18n.onChange(apply);

// The clue as shown, for reading aloud: { text, translated }.
export function shownClue(number, english) {
  const v = view;
  const w = v && useWriter() && v.written && v.lang === i18n.current() ? v.written.get(number) : null;
  return w && w.ok ? { text: w.text, translated: true } : { text: english, translated: false };
}
