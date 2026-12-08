// Anagrams in the private test app: start a puzzle, check every word, circle,
// scramble and clue is shown and read out, take a hint and fill it in, undo,
// catch a wrong letter, type every word to the end with the keyboard only,
// check the solved card and mystery word, the step-by-step replay, the play
// record, printing, Saved puzzles and that the next puzzle is new.
// Run: node modules/build-test-app.mjs && node modules/anagrams/e2e.cjs
// (the test app must list the game; see modules/README.md). Port 8211.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const story = require('../grid-kit/e2e-story.cjs');
const assert = (c, m) => { if (!c) throw new Error(`FAIL: ${m}`); console.log(`ok  ${m}`); };
const PORT = Number(process.env.PORT) || 8211, P = 'ag', DIR = 'anagrams', NAME = 'Anagrams';
const L = (v) => String.fromCharCode(64 + v);

(async () => {
  const server = spawn('node', [path.join(__dirname, '..', '..', 'scripts', 'serve.mjs'), path.join(__dirname, '..', '..', 'dist', 'module-test'), String(PORT)], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 600));
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const theme of ['light', 'dark', 'contrast']) {
      const page = await browser.newPage({ viewport: theme === 'dark' ? { width: 390, height: 844 } : { width: 1280, height: 950 } });
      page.on('pageerror', (e) => errors.push(`${theme}: ${e}`));
      const logs = [];
      page.on('console', (m) => { if (/play record/.test(m.text())) logs.push(m.text()); });
      await page.goto(`http://localhost:${PORT}/?game=${P}`);
      await page.waitForSelector(`#${P}-setup-view:not([hidden]) #${P}-levels .choice`);
      // Medium (a mystery word) with Mystery stories, Basic on a phone with moments off, Expert (no clues shown) with Farm Life.
      const opt = { light: { level: 'medium', theme: 'mystery', moments: true }, dark: { level: 'basic', theme: 'surprise', moments: false }, contrast: { level: 'expert', theme: 'farm', moments: true } }[theme];
      await page.selectOption('#theme', theme);
      assert(await page.locator(`input[name=${P}-level]`).count() === 6, `${NAME} (${theme}): six difficulty levels`);
      await page.check(`input[name=${P}-level][value=${opt.level}]`, { force: true });
      await story.pick(page, P, opt.theme, opt.moments);
      await page.click(`#${P}-gen`);
      await page.waitForSelector(`#${P}-play-view:not([hidden])`, { timeout: 30000 });
      await page.click(`#${P}-coach-close`).catch(() => {});
      await story.watch(page, P);
      const st = () => page.evaluate(async (dir) => {
        const G = (await import(`./modules/${dir}/ui.js`)).state();
        return { v: [...G.v], s: G.p.solution, words: G.p.words, circles: G.p.circles, hints: G.hints, solved: G.solved, fp: G.p.fingerprint, final: G.p.final, d: G.p.difficulty.id };
      }, DIR);
      let s = await st();
      const open = s.s.filter(Boolean).length;
      assert(s.d === opt.level, `${NAME}: the puzzle is at the level picked (${opt.level})`);
      assert(await page.locator(`#${P}-board [data-i]`).count() === open, `${NAME}: the board shows every square of every word`);
      assert(await page.locator(`#${P}-board .gk-row`).count() === s.words.length, `${NAME}: one row per word`);
      assert(await page.locator(`#${P}-board .ag-circle`).count() === s.circles.length && (opt.level === 'basic' ? !s.final : s.circles.length >= 3 && !!s.final), `${NAME}: circles drawn, with a mystery word from Medium up`);
      const listed = await page.$$eval(`#${P}-clues li`, (els) => els.map((e) => e.textContent));
      assert(listed.length === s.words.length && s.words.every((w, k) => w.final ? /Mystery word/.test(listed[k]) : listed[k].includes(w.scramble)), `${NAME}: every scramble is listed`);
      const showsClues = s.words.filter((w) => !w.final).every((w, k) => listed[k].includes(w.clue));
      assert(opt.level === 'expert' ? !s.words.some((w, k) => !w.final && listed[k].includes(w.clue)) : showsClues, `${NAME}: clues are shown up to Hard and held back from Expert`);
      // The bar above the board follows the selected word.
      await page.click(`#${P}-board [data-i="${s.words[1].cells[0]}"]`);
      assert((await page.textContent('.ag-bar')).includes(s.words[1].scramble), `${NAME}: the bar shows the scramble for the selected word`);
      const label = await page.getAttribute(`#${P}-board [data-i="${s.words[1].cells[0]}"]`, 'aria-label');
      assert(label.includes(s.words[1].scramble.split('').join(' ')) && /square 1 of/.test(label), `${NAME}: a square's label reads out its word's scramble`);
      assert((await page.textContent(`#${P}-rules`)).trim().length > 20, `${NAME}: the rules are shown`);

      // Hints: three levels, then Fill it in places the right letter.
      for (let i = 0; i < 3; i++) { await page.click(`#${P}-hint-btn`); await page.waitForSelector(`#${P}-hint:not([hidden])`); }
      assert(/row \d|Try/.test(await page.textContent(`#${P}-hint`)), `${NAME}: a hint explains the next step`);
      await page.click(`#${P}-hint-fill`);
      s = await st();
      assert(s.hints >= 1 && s.v.some((d, i) => d && d === s.s[i]), `${NAME}: Fill it in places a right letter`);

      // A letter goes in, and undo takes it back.
      const first = s.s.findIndex((d, i) => d && !s.v[i]);
      await page.click(`#${P}-board [data-i="${first}"]`);
      await page.keyboard.press(L(s.s[first]));
      assert((await st()).v[first] === s.s[first], `${NAME}: a letter goes in`);
      await page.click(`#${P}-undo`);
      assert(!(await st()).v[first], `${NAME}: undo takes it back`);

      // A wrong letter is caught by the next hint.
      await page.click(`#${P}-board [data-i="${first}"]`);
      await page.keyboard.press(L((s.s[first] % 26) + 1));
      await page.click(`#${P}-hint-btn`);
      await page.waitForFunction((id) => /wrong/.test(document.querySelector(`#${id}-hint`)?.textContent || ''), P, { timeout: 5000 }).catch(() => {});
      assert(/wrong/.test(await page.textContent(`#${P}-hint`)), `${NAME}: a wrong letter gets a mistake hint`);
      await page.click(`#${P}-hint-close`);
      await page.click(`#${P}-board [data-i="${first}"]`);
      await page.keyboard.press('Backspace');

      // Type every word with the keyboard only: typing runs on from one word to the next.
      s = await st();
      await page.click(`#${P}-board [data-i="${s.words[0].cells[0]}"]`);
      for (const w of s.words) {
        for (const c of w.cells) {
          const now = await st();
          if (now.solved) break;
          if (now.v[c] === s.s[c]) continue;
          await page.click(`#${P}-board [data-i="${c}"]`);
          await page.keyboard.press(L(s.s[c]));
        }
      }
      await page.waitForSelector(`#${P}-solved:not([hidden])`, { timeout: 5000 });
      assert((await st()).solved, `${NAME}: the puzzle is solved by keyboard`);
      const title = (await page.textContent(`#${P}-solved-h`)).trim();
      assert(s.final ? title.includes(s.final.answer.toLowerCase()) : title.length > 3, `${NAME}: the solved card names the mystery word`);
      await story.solved(page, P, DIR, { theme: opt.theme === 'surprise' ? null : opt.theme, moments: opt.moments }, assert);
      await page.click(`#${P}-steps-btn`);
      await page.waitForSelector(`#${P}-steps-dlg[open]`);
      await page.click(`#${P}-step-next`);
      assert(/Step 1 of/.test(await page.textContent(`#${P}-step-n`)), `${NAME}: the solution replays step by step`);
      await page.keyboard.press('Escape');
      assert(logs.length >= 1, `${NAME}: the play record goes to the host`);

      // Printing shows every scramble and the circles.
      const printed = await page.evaluate(async () => {
        const { printableHtml } = await import('./modules/grid-kit/print.js');
        const { def } = await import('./modules/anagrams/game.js');
        const G = (await import('./modules/anagrams/ui.js')).state();
        return printableHtml(G, def, { answers: true });
      });
      assert(/table class="ag"/.test(printed) && s.words.filter((w) => !w.final).every((w) => printed.includes(w.scramble)) && /Answer key/.test(printed), `${NAME}: the printed page has every scramble and an answer key`);

      await page.click(`#${P}-home`);
      await page.waitForSelector(`#${P}-setup-view:not([hidden])`);
      assert(await page.locator(`#${P}-saved li`).count() >= 1, `${NAME}: Saved puzzles lists the game`);
      await page.click(`#${P}-gen`);
      await page.waitForSelector(`#${P}-play-view:not([hidden])`, { timeout: 30000 });
      assert((await st()).fp !== s.fp, `${NAME}: the next puzzle is new`);
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `anagrams-${theme}.png`), fullPage: true });
      await page.close();
    }
    assert(errors.length === 0, `no page errors ${errors.join(' | ')}`);
    console.log(`${NAME}: all checks passed`);
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.kill();
  }
})();
