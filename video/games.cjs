// Records the "See the games" videos for the grid-kit games from the real
// website, with the narration for each scene, two for each game:
//   video/out-game-<dir>/scenes.json        "<Game> in a minute" (web/media/games/<dir>.*)
//   video/out-game-<dir>-how/scenes.json    the in-depth how-to-play (web/media/games/<dir>-how-to-play.*)
// Everything said comes from the game itself: its card text (scripts/hub.mjs
// GAME_PAGES), its levels, rules, tips and hints (the same words the player
// sees), so the videos stay right when a game changes. Run from the repo root
// after `npm run build`:
//   node video/games.cjs                 # every grid-kit game
//   GAMES=cm,sk node video/games.cjs     # only some
//   VIDEO=game-cage-math python3 video/build.py --install
//   VIDEO=game-cage-math-how python3 video/build.py --install
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const SITE_PORT = 8174;
const SITE = `http://localhost:${SITE_PORT}`;
const VIEW = { width: 1440, height: 810 };
const SCALE = 4 / 3;
const CSS = `
  #__hl{position:fixed;pointer-events:none;z-index:2147483646;border:4px solid #f5a524;border-radius:14px;box-shadow:0 0 0 9999px rgba(10,15,30,.38),0 0 0 8px rgba(245,165,36,.35)}`;
// The grid-kit games: page folder, screen id, front-page card id. The smallest
// grid at Easy keeps the walkthrough short and easy to follow.
const KIT = [
  ['ninetimesnine', 'np'], ['cage-math', 'cm'], ['sum-cross', 'sc'], ['picture-grid', 'pg'], ['more-or-less', 'ml'], ['skyline', 'sk'],
  ['star-field', 'sf'], ['loop-line', 'll'], ['island-bridges', 'ib'], ['crossword', 'cw'],
];

const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const sentence = (t) => { t = clean(t); return /[.!?:]$/.test(t) ? t : `${t}.`; };
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
// "4×4, adding only" -> "a 4×4 with adding only" is too clever: read the note as written.
const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
// "NINETIMESNINE-Rival Grid" -> "Rival Grid", "NINETIMESNINE: classic" -> "Classic".
const styleName = (n, game) => { const t = n.replace(new RegExp(`^${game}\\s*[:\\-–]?\\s*`), '') || 'Classic'; return t.charAt(0).toUpperCase() + t.slice(1); };

(async () => {
  const { GAME_PAGES } = await import(path.join(ROOT, 'scripts/hub.mjs'));
  const only = (process.env.GAMES || '').split(',').filter(Boolean);
  const site = spawn('node', [path.join(ROOT, 'scripts/serve.mjs'), path.join(ROOT, 'dist', 'site'), String(SITE_PORT)], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    for (const [dir, P] of KIT) {
      if (only.length && !only.includes(P) && !only.includes(dir)) continue;
      const g = GAME_PAGES.find((x) => x.page === `${dir}/`);
      if (!g) { console.log(`${dir}: not on the front page, skipped`); continue; }
      console.log(`recording ${g.name}`);
      await recordGame(browser, dir, P, g);
    }
  } finally {
    await browser.close();
    site.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });

function helpers(p, out, scenes) {
  const shots = path.join(out, 'shots');
  const clear = () => p.evaluate(() => document.querySelectorAll('#__hl').forEach((e) => e.remove()));
  return {
    async hl(sels, pad = 10) {
      await p.addStyleTag({ content: CSS });
      await p.evaluate(({ sels, pad }) => {
        document.querySelectorAll('#__hl').forEach((e) => e.remove());
        const rs = sels.flatMap((s) => [...document.querySelectorAll(s)]).map((e) => e.getBoundingClientRect()).filter((r) => r.width);
        if (!rs.length) return;
        const x = Math.min(...rs.map((r) => r.left)) - pad; const y = Math.min(...rs.map((r) => r.top)) - pad;
        const w = Math.max(...rs.map((r) => r.right)) + pad - x; const h = Math.max(...rs.map((r) => r.bottom)) + pad - y;
        const d = document.createElement('div'); d.id = '__hl';
        Object.assign(d.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        document.body.append(d);
      }, { sels: [].concat(sels), pad });
    },
    async view(sel, offset = -120) {
      await p.evaluate(({ sel, offset }) => { const e = document.querySelector(sel); if (e) window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY + offset); }, { sel, offset });
      await p.waitForTimeout(250);
    },
    async scene(name, sentences) {
      await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(shots, `${name}.png`), timeout: 90000 });
      scenes.push({ shot: `shots/${name}.png`, sentences: sentences.filter(Boolean) });
      await clear();
    },
    clear,
  };
}

async function card(browser, out, name, c) {
  const cp = await browser.newPage({ viewport: VIEW, deviceScaleFactor: SCALE });
  await cp.goto(`file://${path.join(__dirname, 'card.html')}#g=${encodeURIComponent(JSON.stringify(c))}`);
  await cp.waitForTimeout(500);
  await cp.screenshot({ path: path.join(out, 'shots', `card-${name}.png`) });
  await cp.close();
  return `shots/card-${name}.png`;
}

async function newPage(browser) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { if (!localStorage.getItem('flg.settings')) localStorage.setItem('flg.settings', JSON.stringify({ introOffered: true, welcomed: true, voiceProvider: 'device', silent: true })); });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('page error:', e.message));
  return p;
}

function folder(name) {
  const out = path.join(__dirname, `out-${name}`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'shots'), { recursive: true });
  return out;
}

// What the game says on screen, read from the page.
async function read(p, P) {
  return p.evaluate((P) => {
    const t = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
    const $ = (id) => document.getElementById(`${P}-${id}`);
    return {
      levels: [...document.querySelectorAll(`#${P}-levels .choice`)].map((l) => ({ id: l.querySelector('input').value, name: t(l.querySelector('b')), note: t(l.querySelector('small')) })),
      sizes: [...document.querySelectorAll(`#${P}-sizes .choice`)].map((l) => ({ value: l.querySelector('input').value, name: t(l.querySelector('b')) })),
      styles: [...document.querySelectorAll(`#${P}-styles .choice`)].map((l) => ({ id: l.querySelector('input').value, name: t(l.querySelector('b')), note: t(l.querySelector('small')) })),
      daily: !!$('daily-btn') && $('daily-btn').getBoundingClientRect().width > 0,
      theme: !!$('theme'),
    };
  }, P);
}

async function playState(p, P) {
  return p.evaluate((P) => {
    const t = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
    const $ = (id) => document.getElementById(`${P}-${id}`);
    const shown = (id) => !!$(id) && $(id).getBoundingClientRect().width > 0;
    return {
      rules: [...document.querySelectorAll(`#${P}-rules li`)].map(t).filter(Boolean),
      notes: shown('notes-btn'), auto: shown('auto'), pens: shown('pen-fill') ? [t($('pen-fill')).replace(/^×\s*/, ''), t($('pen-cross')).replace(/^×\s*/, '')] : null,
      digits: shown('digits'), clues: shown('clues'), story: t($('story')), title: t($('title')),
    };
  }, P);
}

// Coach tips: the four tips a first-time player sees, one at a time.
async function tips(p, P) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    const vis = await p.locator(`#${P}-coach`).isVisible().catch(() => false);
    if (!vis) break;
    out.push(clean(await p.textContent(`#${P}-coach-text`)));
    if (!(await p.locator(`#${P}-coach-next`).isVisible())) break;
    await p.click(`#${P}-coach-next`);
    await p.waitForTimeout(250);
  }
  await p.click(`#${P}-coach-close`).catch(() => {});
  await p.waitForTimeout(200);
  return out;
}

async function hintLines(p, P) {
  return p.$$eval(`#${P}-hint li`, (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
}

// One whole hint: Hint until it can be filled in. Returns its lines.
async function takeHint(p, P) {
  for (let i = 0; i < 5; i++) {
    if (await p.locator(`#${P}-hint-fill`).isVisible().catch(() => false)) break;
    await p.click(`#${P}-hint-btn`);
    await p.waitForTimeout(250);
  }
  return hintLines(p, P);
}

async function fill(p, P) {
  if (await p.locator(`#${P}-hint-fill`).isVisible().catch(() => false)) await p.click(`#${P}-hint-fill`);
  else await p.click(`#${P}-hint-close`).catch(() => {});
  await p.waitForTimeout(250);
}

const solved = (p, P) => p.locator(`#${P}-solved`).isVisible().catch(() => false);

async function solveWithHints(p, P, max = 400) {
  for (let i = 0; i < max && !(await solved(p, P)); i++) {
    await takeHint(p, P);
    await fill(p, P);
  }
  await p.waitForSelector(`#${P}-solved:not([hidden])`, { timeout: 20000 });
  await p.waitForTimeout(600);
}

async function startPuzzle(p, P, level, size) {
  await p.check(`input[name=${P}-level][value=${level}]`, { force: true });
  if (size) await p.check(`input[name=${P}-size][value="${size}"]`, { force: true }).catch(() => {});
  await p.click(`#${P}-gen`);
  await p.waitForSelector(`#${P}-play-view:not([hidden])`, { timeout: 90000 });
  await p.waitForTimeout(900);
}

async function recordGame(browser, dir, P, g) {
  const tag = g.tag.replace(/s$/, '').toLowerCase();

  // ------------------------------------------------ the in-depth how-to-play
  {
    const out = folder(`game-${dir}-how`);
    const scenes = [];
    const p = await newPage(browser);
    const { hl, view, scene } = helpers(p, out, scenes);

    scenes.push({ shot: await card(browser, out, 'title', { kicker: 'How to play', title: g.name, text: g.text }),
      sentences: [`How to play ${g.name}.`, g.text] });

    // The front page card.
    await p.goto(`${SITE}/`);
    await p.waitForSelector('.games .card');
    const cardSel = `.card[data-game="${g.cls}"]`;
    if (await p.locator(cardSel).count()) {
      await view(cardSel, -140);
      await hl(cardSel, 6);
      await scene('card', [`Every game lives on The Logic Grid's front page, at thelogicgrid.com. Choose Play on the ${g.name} card to open it.`]);
    }

    await p.goto(`${SITE}/${dir}/`);
    await p.waitForSelector(`#${P}-gen`);
    await p.waitForTimeout(500);
    const info = await read(p, P);
    // NINETIMESNINE: its ways to play, then Classic for the walkthrough.
    if (info.styles.length > 1) {
      await hl(`#${P}-styles`, 8);
      await scene('styles', [`${g.name} has ${info.styles.length === 5 ? 'five' : info.styles.length} ways to play.`,
        ...info.styles.map((x) => { const n = styleName(x.name, g.name); const note = x.note.replace(new RegExp(`^${n}\\s*:\\s*`, 'i'), ''); return `${n}: ${lower(note)}${/[.!?]$/.test(note) ? '' : '.'}`; })]);
      await p.check(`input[name=${P}-style][value=${info.styles[0].id}]`, { force: true });
      await p.waitForTimeout(300);
      Object.assign(info, await read(p, P));
    }
    const levels = info.levels;
    const easy = levels.find((l) => l.id === 'easy') || levels[1] || levels[0];
    const first = levels[0]; const last = levels[levels.length - 1];
    await hl(`#${P}-levels`, 8);
    await scene('levels', [
      `Choose a difficulty. There are ${levels.length === 6 ? 'six' : levels.length} levels.`,
      `${first.name}: ${lower(first.note)}.`,
      `Each level asks a little more, up to ${last.name}: ${lower(last.note)}.`,
    ]);
    await p.check(`input[name=${P}-level][value=${easy.id}]`, { force: true });
    await p.waitForTimeout(300);
    const sizes = (await read(p, P)).sizes.sort((a, b) => Number(a.value) - Number(b.value));
    const small = sizes.slice().sort((a, b) => Number(a.value) - Number(b.value))[0];
    await view(`#${P}-size-field`, -260);
    await hl([`#${P}-size-field`].concat(info.daily ? [`#${P}-daily-btn`] : []), 8);
    await scene('sizes', [
      sizes.length > 1 ? `Pick a size. At ${easy.name}, the grid can be ${list(sizes.map((s) => s.name)).replace(/ and ([^ ]+)$/, ' or $1')}.` : `At ${easy.name}, the grid is ${sizes[0].name}.`,
      info.daily ? "Or choose Today's puzzle: one new puzzle for everyone, every day." : '',
    ]);
    if (info.theme) {
      await view(`#${P}-theme-field`, -300);
      await hl(`#${P}-theme-field`, 8);
      await scene('theme', ['Story theme wraps each puzzle in a short story. Surprise me picks one for you.',
        'More options has silent mode, sound effects, and puzzles tuned to how you play.']);
    }
    await view(`#${P}-gen`, -400);
    await hl(`#${P}-gen`, 8);
    await scene('start', [`We'll play ${/^[AEIOU]/.test(easy.name) ? 'an' : 'a'} ${easy.name} ${small.name}. Choose Start puzzle. Every puzzle is new to you, with exactly one answer.`]);

    await startPuzzle(p, P, easy.id, small.value);
    const tipLines = await tips(p, P);
    const st = await playState(p, P);
    await view(`#${P}-board`, -170);
    await hl([`#${P}-kicker`, `#${P}-title`, `#${P}-story`, `#${P}-time`, `#${P}-progress`], 8);
    await scene('play', ['Each puzzle has a title and a short story. The timer and your progress are shown too.']);

    // The rules, as the game states them.
    await hl(`#${P}-board`, 10);
    await scene('rules-1', st.rules.slice(0, 2).map(sentence));
    if (st.rules.length > 2) {
      await hl(`#${P}-board`, 10);
      await scene('rules-2', st.rules.slice(2).map(sentence));
    }

    // How to make a move: the game's own first-time tips.
    if (tipLines.length) {
      const tools = st.digits ? `#${P}-digits` : st.pens ? `#${P}-pen-fill` : `#${P}-board`;
      await hl([`#${P}-board`, tools].concat(st.pens ? [`#${P}-pen-cross`] : []), 8);
      await scene('tips', tipLines.slice(0, 2).map(sentence));
    }

    // Hints: a nudge, then where to look, then why.
    await p.click(`#${P}-hint-btn`);
    await p.waitForTimeout(400);
    let h = await hintLines(p, P);
    await hl([`#${P}-hint-btn`, `#${P}-hint`], 8);
    await scene('hint-1', ['Not sure where to start? Hint begins with a gentle nudge.', sentence(h[h.length - 1])]);
    await p.click(`#${P}-hint-btn`);
    await p.waitForTimeout(400);
    h = await hintLines(p, P);
    await hl(`#${P}-hint`, 8);
    await scene('hint-2', ['Ask again, and it shows where to look.', sentence(h[h.length - 1])]);
    h = await takeHint(p, P);
    await hl(`#${P}-hint`, 8);
    await scene('hint-3', ['Once more, and it explains why, in plain words.', sentence(h[h.length - 1]),
      'Then make the move yourself, or let the hint fill it in.']);
    await fill(p, P);
    await view(`#${P}-board`, -170);
    await hl(`#${P}-board`, 10);
    await scene('move-1', ["That's the whole game: find the move the rules force, make it, and look again. No guessing, ever."]);

    // Two more steps, each with its reason.
    for (let i = 2; i <= 3; i++) {
      h = await takeHint(p, P);
      await hl(`#${P}-hint`, 8);
      await scene(`step-${i}`, [i === 2 ? 'The next step.' : 'And the next.', sentence(h[h.length - 1])]);
      await fill(p, P);
    }

    // The tools.
    await view(`#${P}-board`, -170);
    await hl([`#${P}-undo`, `#${P}-redo`, `#${P}-erase`], 8);
    await scene('undo', ['Undo and Redo take back any move. Erase clears the cell you are on.']);
    if (st.notes) {
      await hl([`#${P}-notes-btn`, `#${P}-auto`], 8);
      await scene('notes', ['Notes lets you pencil in what a cell could be.', st.auto ? 'Fill notes writes in every number each empty cell could still be, so you can cross them off as you go.' : '']);
    } else if (st.pens) {
      await hl([`#${P}-pen-fill`, `#${P}-pen-cross`], 8);
      await scene('pens', [`Switch the pen between ${st.pens[0]} and ${st.pens[1]}. A ${st.pens[1].toLowerCase()} marks a place you know stays empty.`]);
    }
    await hl([`#${P}-check`, `#${P}-mistakes`], 8);
    await scene('check', ['Check finds any mistakes and marks them in red. Or switch on Show mistakes as I play.']);
    await p.evaluate((P) => { const d = document.querySelector(`#${P}-rules`)?.closest('details'); if (d) d.open = true; }, P);
    await view(`#${P}-rules`, -260);
    await hl([`#${P}-rules`, `#${P}-print`, `#${P}-new`], 8);
    await scene('more', ['Rules and keys keeps the rules close by.', 'Print the puzzle, save it to a file, or start a new one from here too.']);
    await p.evaluate((P) => { const d = document.querySelector(`#${P}-rules`)?.closest('details'); if (d) d.open = false; }, P);

    // Play it to the end.
    await solveWithHints(p, P);
    await view(`#${P}-solved`, -40);
    await hl(`#${P}-solved`, 8);
    await scene('solved', ['Keep going the same way until the puzzle is done.', 'Solved! Rate the puzzle, and tell the game how it felt. Your answer tunes the next puzzle to you.']);
    await hl([`#${P}-steps-btn`, `#${P}-again`, `#${P}-share`], 8);
    await scene('after', ['Watch the solution replays the logic, one step at a time.', 'Next puzzle is always a new one. Share my result sends your time to friends.']);
    await p.click(`#${P}-home`).catch(() => {});
    await p.waitForSelector(`#${P}-setup-view:not([hidden])`).catch(() => {});
    await p.waitForTimeout(500);
    if (await p.locator(`#${P}-saved-h`).isVisible().catch(() => false)) {
      await view(`#${P}-saved-h`, -160);
      await hl([`#${P}-saved-h`, `#${P}-saved`, `#${P}-stats-h`, `#${P}-stats`], 8);
      await scene('saved', ['Back on the setup page, your puzzles save as you play, and Stats and badges keeps your times and rewards.']);
    }
    scenes.push({ shot: await card(browser, out, 'outro', { title: `Play ${g.name}`, steps: ['Pick a level', 'Follow the rules', 'Use a hint when stuck'], text: 'Free at thelogicgrid.com', outro: true }),
      sentences: [`Play ${g.name} free, at thelogicgrid.com.`] });
    fs.writeFileSync(path.join(out, 'scenes.json'), JSON.stringify({ game: dir, kind: 'how-to-play', scenes }, null, 1));
    await p.context().close();
  }

  // ------------------------------------------------ "<Game> in a minute"
  {
    const out = folder(`game-${dir}`);
    const scenes = [];
    const p = await newPage(browser);
    const { hl, view, scene } = helpers(p, out, scenes);
    scenes.push({ shot: await card(browser, out, 'title', { kicker: g.tag, title: g.name, text: 'Free on The Logic Grid' }),
      sentences: [`${g.name}: ${tag}s, free on The Logic Grid.`] });
    await p.goto(`${SITE}/${dir}/`);
    await p.waitForSelector(`#${P}-gen`);
    const info = await read(p, P);
    const easy = info.levels.find((l) => l.id === 'easy') || info.levels[0];
    const small = info.sizes.slice().sort((a, b) => Number(a.value) - Number(b.value))[0];
    await startPuzzle(p, P, easy.id, small && small.value);
    await tips(p, P);
    const st = await playState(p, P);
    await view(`#${P}-board`, -170);
    // The main rules, as many as fit in a quick look.
    const main = [];
    for (const r of st.rules) { if (main.length && main.join(' ').length + r.length > 230) break; main.push(sentence(r)); }
    if (info.styles.length > 1) main.push(`Play it ${info.styles.length === 5 ? 'five' : info.styles.length} ways: ${list(info.styles.map((x) => styleName(x.name, g.name)))}.`);
    await scene('board', main);
    const h = await takeHint(p, P);
    await hl(`#${P}-hint`, 8);
    await scene('hint', ['Every step has a reason, and Hint explains it in plain words.', sentence(h[h.length - 1])]);
    await fill(p, P);
    for (let i = 0; i < 4 && !(await solved(p, P)); i++) { await takeHint(p, P); await fill(p, P); }
    await view(`#${P}-board`, -170);
    await scene('progress', ['Each move follows from the last. No guessing, ever.']);
    await solveWithHints(p, P);
    await view(`#${P}-solved`, -40);
    await scene('solved', [`Solved. One answer, reached by logic alone, and a new puzzle every time.`]);
    scenes.push({ shot: await card(browser, out, 'outro', { title: g.name, text: 'Play free at thelogicgrid.com', outro: true }),
      sentences: [`Play ${g.name} free, at thelogicgrid.com.`] });
    fs.writeFileSync(path.join(out, 'scenes.json'), JSON.stringify({ game: dir, kind: 'short', scenes }, null, 1));
    await p.context().close();
  }
}
