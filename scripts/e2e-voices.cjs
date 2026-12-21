// Natural voices: they download by themselves on first launch, speech waits for
// them instead of using robotic voices, and each character's voice suits their name.
const { chromium } = require('playwright');
const assert = (c, m) => { if (!c) { console.error(`FAIL: ${m}`); process.exitCode = 1; } else console.log(`ok  ${m}`); };
const { spawn } = require('child_process');
(async () => {
  const server = spawn('node', [require('path').join(__dirname,'serve.mjs'), require('path').join(__dirname,'..','dist','web'), '8131'], { stdio: 'ignore' });
  await require('./wait-port.cjs')('8131');
  const b = await chromium.launch(); const page = await b.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.addInitScript(() => {
    // These checks hear the cast while solving, which starts off (Settings > Sound).
    try { const s = JSON.parse(localStorage.getItem('flg.settings') || '{}'); if (s.speechPlay === undefined) { s.speechPlay = true; localStorage.setItem('flg.settings', JSON.stringify(s)); } } catch (e) { /* no storage */ }
    window.__k = []; const Real = Worker;
    // Stand-in for the Kokoro worker: a 6 s "download" (long enough that a busy
    // test machine still opens a puzzle before it ends), then tiny WAV clips.
    window.Worker = function (url, o) {
      if (!String(url).includes('kokoro-worker')) return new Real(url, o);
      const w = { postMessage(m) {
        if (m.type === 'load') { let i = 0; const t = setInterval(() => { i++; w.onmessage({ data: { type: 'progress', file: 'model', loaded: i, total: 12 } }); if (i === 12) { clearInterval(t); w.onmessage({ data: { id: m.id, ok: true } }); } }, 500); }
        if (m.type === 'speak') { window.__k.push(m.voice + '@' + m.speed); const wav = new ArrayBuffer(44); setTimeout(() => w.onmessage({ data: { id: m.id, ok: true, wav } }), 20); }
      } };
      return w;
    };
    HTMLMediaElement.prototype.play = function () { setTimeout(() => this.onended && this.onended(), 10); return Promise.resolve(); };
    window.__dev = 0; speechSynthesis.speak = () => { window.__dev++; };
  });
  await page.goto('http://localhost:8131/');
  await page.waitForSelector('#dlg-welcome[open]'); await page.keyboard.press('Escape');
  // The first download waits until the page has loaded and is idle (about 8 s), so it never slows the first screen.
  const started = await page.waitForFunction(() => /natural voices ready/.test(document.querySelector('#toasts').innerText), null, { timeout: 15000 }).then(() => true, () => false);
  assert(started, 'natural voices start downloading on first launch');
  await page.check('input[name=tier][value=easy]', { force: true });
  await page.check('input[name=theme][value=mystery]', { force: true });
  await page.click('#gen-btn'); await page.waitForSelector('#screen-play:not([hidden])', { timeout: 30000 });
  await page.click('#read-story');
  assert(/still getting ready/.test(await page.textContent('#status')), 'Read aloud waits for the natural voices');
  await page.waitForFunction(() => /Natural voices are ready/.test(document.querySelector('#toasts').innerText), null, { timeout: 15000 }).catch(() => {});
  assert(/Natural voices are ready/.test(await page.locator('#toasts').innerText()), 'player is told when they are ready');
  assert(await page.evaluate(async () => (await (await import('./js/store.js')).loadSettings()).kokoroReady === true), 'ready state saved');
  const k = await page.evaluate(() => window.__k);
  assert(k.length && k[0].startsWith('am_michael'), 'the narrator is the American male voice');
  // Each character sounds like their portrait looks.
  const cast = await page.$$eval('.cast-btn', (bs) => bs.map((x) => [x.dataset.who, x.querySelector('[data-gender]') && x.querySelector('[data-gender]').dataset.gender]));
  for (const [who, g] of cast) {
    const before = (await page.evaluate(() => window.__k.length));
    await page.click(`.cast-btn[data-who="${who}"]`); await page.waitForTimeout(300);
    const v = (await page.evaluate((n) => window.__k.slice(n), before))[0] || '';
    assert(g && v[1] === g && v[2] === '_', `${who} looks ${g === 'f' ? 'like a woman' : 'like a man'} and speaks with a ${g === 'f' ? "woman's" : "man's"} voice (${v})`);
  }
  assert(await page.evaluate(() => window.__dev) === 0, 'no robotic computer voice was used');
  // Clock times are said as words, never "ten zero zero PM".
  const said = await page.evaluate(async () => (await import('./js/ai.js')).speechText('Ann arrived at 10:00 PM. Bo came at 9:45 p.m., Cy at 7:05 AM and Di at 12:30.'));
  assert(said === 'Ann arrived at ten PM. Bo came at nine forty-five PM, Cy at seven oh five AM and Di at twelve thirty.', `times are spoken as words (${said})`);
  // A plural possessive's apostrophe is dropped so no voice reads it as a
  // closing quote and stops mid-sentence (player report: "judges' ... table").
  const poss = await page.evaluate(async () => (await import('./js/ai.js')).speechText("A red sweater was spotted near the judges' table. It was the judge's call, and she said 'fine' at once."));
  assert(poss === "A red sweater was spotted near the judges table. It was the judge's call, and she said 'fine' at once.", `a plural possessive loses its apostrophe, nothing else does (${poss})`);
  // A scale that "read" a value is the past tense, said "red"; "read the clues"
  // is left alone (player report PZ-4W26P5V8).
  const read = await page.evaluate(async () => (await import('./js/ai.js')).speechText('The shelter scale read 12 pounds. The scale at the weigh station read 40 pounds. Read the story, then read 3 clues.'));
  assert(read === 'The shelter scale red 12 pounds. The scale at the weigh station red 40 pounds. Read the story, then read 3 clues.', `past-tense read is said "red" (${read})`);
  // "Hmph" is said as "Hmm", never spelled out, and Rollie like Raleigh
  // (PZ-7D4RJ2GF, PZ-FAXSH5QD, PZ-C9TJ9GWP).
  const sounds = await page.evaluate(async () => (await import('./js/ai.js')).speechText('Hmph. Not bad, Rollie. hmph.'));
  assert(sounds === 'Hmm. Not bad, Rawlee. hmm.', `Hmph and Rollie are said the way they sound (${sounds})`);
  // "Seat" before a number is said as one sound, not "see-at" (PZ-EBUPXW4S).
  const seat = await page.evaluate(async () => (await import('./js/ai.js')).speechText('A riddle was found at Seat 2. Seats 1 and 6 are empty. Take a seat by the window.'));
  assert(seat === 'A riddle was found at Seet 2. Seets 1 and 6 are empty. Take a seat by the window.', `Seat before a number is said "seet" (${seat})`);
  // "Hooray" is said with the stress on "ray" (PZ-QMMMF2S3).
  const basil = await page.evaluate(async () => (await import('./js/ai.js')).speechText('Basil sat by the window. Ada, Basil and Clara arrived. Ida added Basil and planted the Basil. Saint Basil\'s rang.'));
  assert(basil === "Bazzle sat by the window. Ada, Bazzle and Clara arrived. Ida added Basil and planted the Basil. Saint Basil's rang.", `the name Basil is said BAZ-il, the herb stays as it is (${basil})`);
  // The name Bea is said "Bee" (PZ-94C347EF); words like Beat and Bear stay.
  const bea = await page.evaluate(async () => (await import('./js/ai.js')).speechText("Bea and Ada arrived. Bea's soup beat the Bear's."));
  assert(bea === "Bee and Ada arrived. Bee's soup beat the Bear's.", `the name Bea is said Bee (${bea})`);
  // The name Levon is said "LEE-vohn" (PZ-QJ9EWZAF).
  const levon = await page.evaluate(async () => (await import('./js/ai.js')).speechText("Levon's hat is royal. Ask Levon."));
  assert(levon === "Lee-vohn's hat is royal. Ask Lee-vohn.", `the name Levon is said LEE-vohn (${levon})`);
  const yay = await page.evaluate(async () => (await import('./js/ai.js')).speechText('Hooray! Three, two, one, hooray!'));
  assert(yay === 'Hurray! Three, two, one, hurray!', `Hooray is said hurray (${yay})`);
  assert(!errs.length, 'no page errors');
  await b.close(); server.kill();
})();
