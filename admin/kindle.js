// Kindle editions (admin > Kindle editions, server/src/kindle.js): the
// interactive Kindle ebooks, set up like the book build. Pick a volume's
// theme, size and price, see what it earns, then Build: the Kindle book
// GitHub Action (.github/workflows/kindle-book.yml) makes the EPUB and cover
// with the game's own engine (media/kindle/make-kindle.mjs), emails them to
// the owner inbox and opens a pull request with the volume's story ids, so no
// story is ever reused. Nothing is published: the files go to KDP by hand.
import { EBOOK, ebookRoyalty, kuEstimate, monthEstimate } from './kindle-calc.js';
import { KINDLE_VOLUMES, KINDLE_THEMES } from './kindle-volumes.js';

const $ = (s, el = document) => el.querySelector(s);
let h = null;
let info = { dispatch: false };

const REPO = 'https://github.com/bltaylorjr/fantastical-logic-grid';
const RUN_URL = `${REPO}/actions/workflows/kindle-book.yml`;
const KDP = {
  bookshelf: 'https://kdp.amazon.com/en_US/bookshelf',
  select: 'https://kdp.amazon.com/en_US/help/topic/G200798990',
  pricing: 'https://kdp.amazon.com/en_US/help/topic/G200634500',
  previewer: 'https://kdp.amazon.com/en_US/help/topic/G202131170',
};
// The average size of one puzzle in a built volume, for the estimates of a new one.
const perCase = (() => {
  const built = KINDLE_VOLUMES.filter((v) => v.built);
  if (!built.length) return { mb: 0.006, kenp: 6 };
  const n = built.reduce((s, v) => s + v.built.cases, 0);
  return { mb: built.reduce((s, v) => s + v.built.megabytes, 0) / n, kenp: built.reduce((s, v) => s + v.built.kenp, 0) / n };
})();
const money = (n) => `$${(Number(n) || 0).toFixed(2)}`;

export async function kindleView(helpers) {
  h = helpers;
  try { info = await h.api('kindle'); } catch (e) { info = { dispatch: false }; }
  render();
}

function render() {
  const e = h.esc;
  const next = Math.max(0, ...KINDLE_VOLUMES.map((v) => v.volume)) + 1;
  const last = KINDLE_VOLUMES.at(-1);
  const theme = last?.theme || 'mystery';
  $('#kindle-body').innerHTML = `
    <div class="tiles">
      ${h.tile('Volumes built', String(KINDLE_VOLUMES.filter((v) => v.built).length), 'each one 100 brand-new stories')}
      ${h.tile('Price we suggest', money(2.99), 'per volume, in KDP Select')}
      ${h.tile('You keep per sale', money(ebookRoyalty({ price: 2.99, megabytes: last?.built?.megabytes || 0.6 }).amount), '70% royalty, less delivery')}
      ${h.tile('Per full Kindle Unlimited read', money(kuEstimate({ kenp: last?.built?.kenp || 600 }).fullRead), `about ${last?.built?.kenp || 600} pages, about half a cent each`)}
    </div>

    <details class="card stack" open><summary><h2 style="display:inline">How the Kindle edition works, and how to sell it</h2></summary>
      <p><b>Format:</b> a reflowable Kindle ebook (an EPUB that KDP turns into Kindle format). Kindle books cannot run scripts, so no Kindle format can have a grid you tap to mark. What every Kindle does follow is a tapped link, so each puzzle has <b>Check my answer</b> (tap a name, the book says Correct or Not quite), <b>step-by-step hints</b> from the game's own hint engine (one breakthrough a tap) and the <b>solution</b>, with Next and Contents links everywhere. It works the same on Kindle e-readers (Paperwhite, Basic, Scribe, Colorsoft), Fire tablets and the Kindle apps.</p>
      <p><b>Not used:</b> Kindle Vella (Amazon closed it in February 2025), fixed-layout or print-replica books (tiny text on e-readers, no Kindle Unlimited reach worth having), and "write-on" Scribe books (not something KDP lets authors make).</p>
      <p><b>Selling plan:</b> volumes of 100 puzzles at <b>$2.99</b> each, enrolled in <b>KDP Select</b>. Amazon has no subscription you can run yourself; Kindle Unlimited is the subscription, and Select is how you join it: you get 70% of each $2.99 sale plus a share of the Kindle Unlimited fund for every page read. Add a new volume every month or two, then a 3-volume box set at $6.99 once there are three. Select lasts 90 days at a time; while a volume is in it, its ebook must not be sold anywhere else (the paperbacks and the free website game are fine).</p>
      <p class="muted">Royalty rules: <a href="${KDP.pricing}" target="_blank" rel="noopener">KDP pricing</a>, <a href="${KDP.select}" target="_blank" rel="noopener">KDP Select</a>. The Kindle Unlimited rate changes every month (about half a cent a page lately); change it in the calculator below.</p>
    </details>

    <div class="card stack">
      <h2>Volumes</h2>
      <div class="table-wrap"><table class="table"><thead><tr><th scope="col">Volume</th><th scope="col">Title</th><th scope="col">Puzzles</th><th scope="col">Built</th><th scope="col">File</th><th scope="col">Pages (KENP)</th><th scope="col">Price</th><th scope="col">Per sale</th></tr></thead>
      <tbody>${KINDLE_VOLUMES.map((v) => `<tr><td>${v.volume}</td><td>${e(v.title)}<br><small class="muted">${e(v.theme)} · ${e(v.subtitle || '')}</small></td><td>${v.built?.cases ?? v.count}</td><td>${v.built ? e(v.built.made) : '<span class="muted">not yet</span>'}</td><td>${v.built ? `${v.built.megabytes} MB` : ''}</td><td>${v.built ? `about ${v.built.kenp}` : ''}</td><td>${money(v.price)}</td><td>${v.built ? money(v.built.royalty) : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">No volumes yet.</td></tr>'}</tbody></table></div>
      <p class="muted">Each build emails the EPUB, the cover (1600 × 2560 JPEG), a preview page and the numbers to the game's inbox, then opens a pull request that records the volume's stories. Upload the EPUB and cover on the <a href="${KDP.bookshelf}" target="_blank" rel="noopener">KDP Bookshelf</a> (Create &gt; Kindle eBook) and check it in <a href="${KDP.previewer}" target="_blank" rel="noopener">Kindle Previewer</a> first. Keep its listing on the <a href="#kdp">Amazon KDP</a> page.</p>
    </div>

    <div class="card stack">
      <h2>Build a volume</h2>
      <div class="row">
        <div class="field"><label for="kb-volume">Volume</label><input id="kb-volume" type="number" min="1" max="99" value="${next}"></div>
        <div class="field grow"><label for="kb-theme">Theme</label><select id="kb-theme">${KINDLE_THEMES.map((t) => `<option value="${e(t.id)}"${t.id === theme ? ' selected' : ''}>${e(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="kb-count">Puzzles</label><input id="kb-count" type="number" min="10" max="200" value="100"></div>
        <div class="field"><label for="kb-price">Price (US$)</label><input id="kb-price" type="number" min="0.99" max="200" step="0.01" value="2.99"></div>
      </div>
      <div class="row">
        <div class="field grow"><label for="kb-title">Title (after "The Fantastical Logic Grid:")</label><input id="kb-title" maxlength="120" placeholder="Tap-and-Solve Mysteries, Volume ${next}"></div>
      </div>
      <div class="row"><div class="field grow"><label for="kb-subtitle">Subtitle</label><input id="kb-subtitle" maxlength="200" placeholder="100 Interactive Logic Grid Puzzle Stories with Tap-to-Check Answers and Step-by-Step Hints"></div></div>
      <p id="kb-est" class="muted" aria-live="polite"></p>
      <p id="kb-warn" class="warn" hidden></p>
      <div class="row">
        ${h.can('admin') ? `<button class="btn primary" type="button" id="kb-build"${info.dispatch ? '' : ' hidden'}>Build this volume</button>` : ''}
        <a class="btn${info.dispatch ? '' : ' primary'}" href="${RUN_URL}" target="_blank" rel="noopener">Run on GitHub</a>
      </div>
      <p class="muted small">${info.dispatch ? 'Build starts the Kindle book Action straight away; it takes 5 to 15 minutes, then the files arrive by email.' : 'To build from here, add the GITHUB_DISPATCH_TOKEN Worker secret (Connections and setup). Until then: Run on GitHub &gt; Run workflow, and type the same settings.'} Stories already used anywhere (earlier volumes, the paperbacks, the free sample pack and the website's daily puzzles) are skipped automatically.</p>
    </div>

    <div class="card stack">
      <h2>What it could earn in a month</h2>
      <div class="row">
        <div class="field"><label for="kc-price">Price (US$)</label><input id="kc-price" type="number" min="0.99" step="0.01" value="2.99"></div>
        <div class="field"><label for="kc-sales">Copies sold</label><input id="kc-sales" type="number" min="0" value="30"></div>
        <div class="field"><label for="kc-pages">Kindle Unlimited pages read</label><input id="kc-pages" type="number" min="0" value="10000"></div>
        <div class="field"><label for="kc-rate">Pay per page (US$)</label><input id="kc-rate" type="number" min="0" step="0.0001" value="${EBOOK.kenpRate}"></div>
      </div>
      <p id="kc-out" aria-live="polite"></p>
    </div>`;
  estimate();
  calc();
}

function estimate() {
  const count = Number($('#kb-count').value) || 100;
  const price = Number($('#kb-price').value) || 0;
  const r = ebookRoyalty({ price, megabytes: perCase.mb * count });
  const ku = kuEstimate({ kenp: perCase.kenp * count });
  $('#kb-est').textContent = `About ${(perCase.mb * count).toFixed(2)} MB and ${ku.kenp} Kindle Unlimited pages. At ${money(price)}: ${r.rate}% royalty, ${money(r.amount)} a sale${r.delivery ? ` (after ${money(r.delivery)} delivery)` : ''}; up to ${money(ku.fullRead)} each time a Kindle Unlimited reader goes through the whole book.${r.note ? ` ${r.note}` : ''}`;
  const t = `${$('#kb-title').value} ${$('#kb-subtitle').value}`;
  const vol = Number($('#kb-volume').value);
  const warn = /\b(kindle|amazon|kdp)\b/i.test(t) ? 'KDP does not allow Kindle, Amazon or KDP in a title or subtitle.'
    : KINDLE_VOLUMES.some((v) => v.volume === vol && v.built) ? `Volume ${vol} is already built. Building it again makes it with the same settings and stories (only useful to fix the file).` : '';
  $('#kb-warn').hidden = !warn;
  $('#kb-warn').textContent = warn;
}

function calc() {
  const m = monthEstimate({ price: $('#kc-price').value, megabytes: KINDLE_VOLUMES.at(-1)?.built?.megabytes || 0.6, sales: $('#kc-sales').value, kuPages: $('#kc-pages').value, rate: Number($('#kc-rate').value) });
  $('#kc-out').innerHTML = `Sales ${money(m.fromSales)} (${money(m.perSale)} each at ${m.rate}%) + Kindle Unlimited ${money(m.fromKu)} = <b>${money(m.total)}</b> a month for one volume.`;
}

export function initKindle(helpers) {
  h = helpers;
  document.addEventListener('input', (ev) => {
    if (!ev.target.closest?.('[data-view="kindle"]')) return;
    if (ev.target.id?.startsWith('kb-')) estimate();
    if (ev.target.id?.startsWith('kc-')) calc();
  });
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest?.('#kb-build');
    if (!b) return;
    const body = { volume: $('#kb-volume').value, theme: $('#kb-theme').value, count: $('#kb-count').value, price: $('#kb-price').value, title: $('#kb-title').value, subtitle: $('#kb-subtitle').value };
    const ok = await h.ask({ title: `Build volume ${body.volume}?`, text: `${h.esc(body.count)} new ${h.esc(body.theme)} puzzles at $${h.esc(body.price)}. The files arrive by email in 5 to 15 minutes, and a pull request records the stories. Nothing goes to Amazon.`, ok: 'Build' });
    if (!ok) return;
    await h.act(b, () => h.api('kindle/build', { method: 'POST', body }), 'Build started. Watch for the email.');
  });
}
