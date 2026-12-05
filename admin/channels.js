// Editions outside Amazon (admin > Editions; server/src/channels.js;
// admin/channels-data.js): one page per kind of edition, each with
//   1. Build: what makes its files, and a Build now button that starts the
//      GitHub Action (paid editions are emailed to the game inbox, never
//      published; the free game-site copies go on the web-portal release);
//   2. Stores: sign-up, cost and what each store keeps;
//   3. Listings: one per store, checked against the store rules and the
//      trademark watch list, with that store's upload checklist;
//   4. Earnings: what it earned each month, typed in from the store's report.
// The stores have no free API, so nothing here changes a store.
import { CHANNELS, STORES, STATUSES, RATES_CHECKED, storesOf, checkListing, earning } from './channels-data.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const REPO = 'https://github.com/bltaylorjr/fantastical-logic-grid';
const STATUS_BADGE = { planning: '', building: 'warn', submitted: 'warn', live: 'ok', paused: 'bad' };
const money = (v) => (v == null || Number.isNaN(v) ? '—' : `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(2)}`);

let h = null;
let ch = '';        // the channel shown
let data = null;    // GET channels/:ch
let cur = null;     // the listing open: { id, store, status, link, isbn, listing }
let saved = '';
let sales = [];
const canEdit = () => h.can('admin');
const sec = () => $(`[data-view="ed-${ch}"]`);
const dirty = () => cur && JSON.stringify(read()) !== saved;

const blank = () => {
  const c = CHANNELS[ch];
  return {
    id: null, store: storesOf(ch)[0].id, status: 'planning', link: '', isbn: '',
    listing: { title: '', subtitle: '', author: c.defaults.author || '', series: '', description: '', keywords: Array(c.limits.keywords).fill(''), categories: '', price: c.defaults.price ?? 0, printCost: 0, ownerOk: false, steps: {}, notes: '' },
  };
};

// ---------------------------------------------------------------- page
function buildCard() {
  const e = h.esc;
  const c = CHANNELS[ch];
  const b = c.build;
  const inputs = (b.inputs || []).map((k) => {
    if (k === 'book') return `<div class="field"><label for="ch-in-book">Book</label><select id="ch-in-book"><option value="casebook-1">Mystery Casebook, volume 1</option><option value="christmas">Christmas Puzzle Book</option></select></div>`;
    if (k === 'printer') return `<div class="field"><label for="ch-in-printer">Printer</label><select id="ch-in-printer"><option value="all">Both</option><option value="ingram">IngramSpark</option><option value="bn">B&amp;N Press</option></select></div>`;
    if (k === 'level') return `<div class="field"><label for="ch-in-level">Level</label><select id="ch-in-level"><option value="mixed">Mixed, easy to hard</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="expert">Expert</option></select></div>`;
    const label = { volume: 'Volume', theme: 'Theme (blank: a mix)', count: 'Puzzles', price: 'Price (USD)' }[k];
    const value = { volume: 1, theme: '', count: ch === 'packs' ? 20 : 25, price: c.defaults.price ?? '' }[k];
    return `<div class="field"><label for="ch-in-${k}">${label}</label><input id="ch-in-${k}" value="${e(value)}" ${k === 'theme' ? 'placeholder="for example Space"' : 'inputmode="decimal"'} autocomplete="off"></div>`;
  }).join('');
  const zips = ch === 'portals' ? `<ul class="plain">${storesOf('portals').map((s) => `<li><a href="${REPO}/releases/download/web-portal/${s.zip}">${e(s.zip)}</a> <small class="muted">for ${e(s.name)}</small></li>`).join('')}</ul>` : '';
  return `<div class="card stack"><h2>Build</h2><p>${e(b.what)}</p>${zips}
    ${b.workflow ? `${inputs ? `<div class="row">${inputs}</div>` : ''}
    <div class="row">${canEdit() ? `<button class="btn primary" type="button" data-ch-build${data.canBuild && !b.waiting ? '' : ' disabled'}>Build now</button>` : ''}
      <a class="btn small" href="${REPO}/actions/workflows/${b.workflow}" target="_blank" rel="noopener">See the builds on GitHub</a></div>
    ${b.waiting ? `<p class="muted">${e(b.waiting)}</p>` : data.canBuild ? '' : '<p class="muted">Build now needs <b>GITHUB_DISPATCH_TOKEN</b> (Connections and setup). Until then, open the workflow on GitHub and press <b>Run workflow</b>.</p>'}` : ''}
  </div>`;
}

function storesCard() {
  const e = h.esc;
  return `<div class="card stack"><h2>Stores</h2><div class="table-wrap"><table class="table"><thead><tr><th scope="col">Store</th><th scope="col">Cost to join</th><th scope="col">What it keeps</th><th scope="col">Links</th></tr></thead><tbody>
    ${storesOf(ch).map((s) => `<tr><td><b>${e(s.name)}</b>${s.paid ? ' <span class="badge warn">Fees: needs OK</span>' : ''}</td><td>${e(s.cost)}</td><td>${e(s.keeps)}</td>
      <td><a href="${e(s.signup)}" target="_blank" rel="noopener">Sign up</a> · <a href="${e(s.upload)}" target="_blank" rel="noopener">Upload</a> · <a href="${e(s.reports)}" target="_blank" rel="noopener">Reports</a></td></tr>`).join('')}
    </tbody></table></div><small class="muted">Store terms checked ${e(RATES_CHECKED)}; "approx" figures need checking on the store.</small></div>`;
}

function listRows() {
  const e = h.esc;
  if (!data.listings.length) return `<tr><td colspan="6" class="muted">No listings yet.${canEdit() ? ' Press <b>New listing</b> for each store.' : ''}</td></tr>`;
  return data.listings.map((l) => `<tr${cur?.id === l.id ? ' aria-current="true"' : ''}>
    <td><button class="btn small" type="button" data-ch-open="${e(l.id)}">Open</button></td>
    <td><b>${e(l.title)}</b><br><small class="muted">${e(STORES[l.store]?.name || l.store)} · changed ${h.when(l.updatedAt)}</small></td>
    <td><span class="badge ${STATUS_BADGE[l.status] || ''}">${e(STATUSES[l.status] || l.status)}</span><br>${l.ready ? '<small class="ok-text">Ready for the store</small>' : `<small class="muted">${h.fmt(l.problems)} to fix</small>`}</td>
    <td>${CHANNELS[ch].price ? `${money(l.listing.price)}${l.perSale != null ? `<br><small class="muted">${money(l.perSale)} a sale</small>` : ''}` : '—'}</td>
    <td>${h.fmt(l.units)}</td>
    <td>${money(l.earnedCents / 100)}${l.link ? `<br><a href="${e(l.link)}" target="_blank" rel="noopener"><small>Open in the store</small></a>` : ''}</td>
  </tr>`).join('');
}

function frame() {
  const c = CHANNELS[ch];
  const e = h.esc;
  const units = ch === 'portals' || ch === 'reddit' ? 'Plays' : 'Sold';
  sec().innerHTML = `<div class="head"><h1 id="h-ed-${ch}" tabindex="-1">${e(c.title)}</h1>
      <div class="row">${canEdit() ? '<button class="btn primary" type="button" data-ch-new>New listing</button>' : ''}</div></div>
    <p class="muted">${e(c.intro)}</p>
    <div class="tiles" data-ch-tiles></div><div data-ch-chart></div>
    ${buildCard()}${storesCard()}
    <h2>Listings</h2>
    <div class="table-wrap"><table class="table"><thead><tr><th scope="col"><span class="sr-only">Open</span></th><th scope="col">Edition</th><th scope="col">Status</th><th scope="col">Price</th><th scope="col">${units}</th><th scope="col">Earned</th></tr></thead><tbody data-ch-rows></tbody></table></div>
    <div class="card stack" data-ch-editor hidden></div>`;
}

function summary() {
  const live = data.listings.filter((l) => l.status === 'live').length;
  const units = data.listings.reduce((s, l) => s + l.units, 0);
  const total = data.listings.reduce((s, l) => s + l.earnedCents, 0) / 100;
  $('[data-ch-tiles]', sec()).innerHTML = h.tile('Listings', h.fmt(data.listings.length), `${h.fmt(data.listings.filter((l) => l.ready).length)} ready`)
    + h.tile('Live', h.fmt(live)) + h.tile(ch === 'portals' || ch === 'reddit' ? 'Plays' : 'Sold', h.fmt(units), 'from the months entered') + h.tile('Earned', money(total));
  $('[data-ch-chart]', sec()).innerHTML = data.months.length > 1
    ? h.bars('Earned per month (USD)', data.months.map((m) => m.earned_cents / 100), { labels: data.months.map((m) => m.month) }) : '';
}

export async function channelView(helpers, channel, { arg } = {}) {
  h = helpers;
  if (ch !== channel) { cur = null; saved = ''; }
  ch = channel;
  data = await h.api(`channels/${ch}`);
  frame();
  summary();
  $('[data-ch-rows]', sec()).innerHTML = listRows();
  wire();
  if (arg) await open(arg);
  else if (cur) render();
}

// ---------------------------------------------------------------- editor
const field = (id, label, value, { type = 'text', max, help = '', copy = false, attrs = '' } = {}) => {
  const e = h.esc;
  return `<div class="field grow"><label for="${id}">${e(label)}</label><div class="kdp-in">${type === 'textarea'
    ? `<textarea id="${id}" rows="8"${max ? ` data-max="${max}"` : ''} ${attrs}>${e(value)}</textarea>`
    : `<input id="${id}" type="${type}" value="${e(value)}" autocomplete="off"${max ? ` data-max="${max}"` : ''} ${attrs}>`}
    ${copy ? `<button class="btn small" type="button" data-ch-copy="${id}" aria-label="Copy ${e(label)}">Copy</button>` : ''}</div>
    ${max ? `<small class="muted kdp-count" data-for="${id}"></small>` : ''}${help ? `<small class="muted">${help}</small>` : ''}</div>`;
};
const select = (id, label, value, options) => `<div class="field grow"><label for="${id}">${h.esc(label)}</label><select id="${id}">${options.map(([v, l]) => `<option value="${h.esc(v)}"${v === value ? ' selected' : ''}>${h.esc(l)}</option>`).join('')}</select></div>`;

function render() {
  const e = h.esc;
  const c = CHANNELS[ch];
  const l = cur.listing;
  const s = STORES[cur.store];
  const ed = $('[data-ch-editor]', sec());
  ed.hidden = false;
  ed.innerHTML = `<div class="head"><h2>${cur.id ? e(l.title || 'Listing') : 'New listing'}</h2>
      <div class="row">${cur.link ? `<a class="btn small" href="${e(cur.link)}" target="_blank" rel="noopener">Open in the store</a>` : ''}<a class="btn small" href="${e(s.upload)}" target="_blank" rel="noopener">${e(s.name)}</a></div></div>
    <div data-ch-check aria-live="polite"></div>
    <div class="row">${select('ch-store', 'Store', cur.store, storesOf(ch).map((x) => [x.id, x.name]))}${select('ch-status', 'Where it is', cur.status, Object.entries(STATUSES))}</div>
    <div class="row">${field('ch-link', 'Store link (once it is live)', cur.link, { attrs: 'spellcheck="false" placeholder="https://"' })}${c.isbn ? field('ch-isbn', 'ISBN (optional)', cur.isbn, { attrs: 'spellcheck="false" inputmode="numeric"' }) : ''}</div>
    ${field('ch-title', 'Title', l.title, { max: c.limits.title, copy: true })}
    ${c.limits.subtitle ? field('ch-subtitle', 'Subtitle', l.subtitle, { max: c.limits.subtitle, copy: true }) : ''}
    ${c.defaults.author !== undefined ? `<div class="row">${field('ch-author', 'Author', l.author, { copy: true })}${field('ch-series', 'Series (optional)', l.series, { copy: true })}</div>` : ''}
    ${field('ch-desc', 'Description', l.description, { type: 'textarea', max: c.limits.description, copy: true })}
    ${c.limits.keywords ? `<fieldset class="stack"><legend>Keywords or tags (up to ${c.limits.keywords}, ${c.limits.keyword} characters each)</legend><div class="row wrap">${l.keywords.map((k, i) => field(`ch-kw-${i}`, `${i + 1}`, k, { attrs: `maxlength="${c.limits.keyword}"` })).join('')}</div></fieldset>` : ''}
    ${ch !== 'portals' && ch !== 'reddit' ? field('ch-cats', 'Categories (as chosen in the store)', l.categories, { copy: true, attrs: 'placeholder="Games & Activities > Puzzles"' }) : ''}
    ${c.price ? `<div class="row">${field('ch-price', 'Price (USD)', l.price, { attrs: 'inputmode="decimal"' })}
      ${ch === 'print' ? `${field('ch-print-cost', 'Printing cost a copy (from the printer\'s calculator)', l.printCost, { attrs: 'inputmode="decimal"' })}${field('ch-discount', 'Store share or discount (0.55 = 55%)', l.discount ?? '', { attrs: 'inputmode="decimal" placeholder="0.55"' })}` : ''}</div>
      <p data-ch-earn class="muted"></p>` : ''}
    ${s.paid ? `<label class="check"><input type="checkbox" id="ch-ok"${l.ownerOk ? ' checked' : ''}> Bobby said yes to ${e(s.name)}'s fees (${e(s.cost)})</label>` : ''}
    <fieldset class="stack"><legend>${e(s.name)} steps</legend>${s.steps.map((t, i) => `<label class="check"><input type="checkbox" data-ch-step="${i}"${l.steps[i] ? ' checked' : ''}> ${e(t)}</label>`).join('')}</fieldset>
    ${field('ch-notes', 'Notes', l.notes, { type: 'textarea' })}
    ${canEdit() ? `<div class="row"><button class="btn primary" type="button" data-ch-save>Save</button><button class="btn" type="button" data-ch-close>Close</button>${cur.id ? '<button class="btn danger" type="button" data-ch-delete>Delete</button>' : ''}</div>` : ''}
    ${cur.id ? `<h3>Earnings by month</h3>
      ${canEdit() ? `<div class="row"><div class="field"><label for="ch-m">Month</label><input id="ch-m" type="month" value="${new Date().toISOString().slice(0, 7)}"></div>
        <div class="field"><label for="ch-u">${ch === 'portals' || ch === 'reddit' ? 'Plays' : 'Copies sold'}</label><input id="ch-u" inputmode="numeric"></div>
        <div class="field"><label for="ch-r">Earned (USD)</label><input id="ch-r" inputmode="decimal"></div>
        <button class="btn" type="button" data-ch-sale>Save month</button></div>` : ''}
      <div class="table-wrap"><table class="table"><thead><tr><th scope="col">Month</th><th scope="col">${ch === 'portals' || ch === 'reddit' ? 'Plays' : 'Sold'}</th><th scope="col">Earned</th><th scope="col"><span class="sr-only">Delete</span></th></tr></thead><tbody>
      ${sales.length ? sales.map((m) => `<tr><td>${e(m.month)}</td><td>${h.fmt(m.units)}</td><td>${money(m.earned_cents / 100)}</td><td>${canEdit() ? `<button class="btn small" type="button" data-ch-sale-del="${e(m.month)}">Delete</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">No months yet.</td></tr>'}
      </tbody></table></div>` : ''}`;
  update();
}

function read() {
  const v = (id) => $(`#${id}`, sec())?.value ?? '';
  const c = CHANNELS[ch];
  const l = cur.listing;
  return {
    id: cur.id, store: v('ch-store') || cur.store, status: v('ch-status') || cur.status, link: v('ch-link').trim(), isbn: v('ch-isbn').trim(),
    listing: {
      title: v('ch-title'), subtitle: v('ch-subtitle'), author: v('ch-author'), series: v('ch-series'), description: v('ch-desc'),
      keywords: Array.from({ length: c.limits.keywords }, (_, i) => v(`ch-kw-${i}`)), categories: v('ch-cats'),
      price: Number(v('ch-price')) || 0, printCost: Number(v('ch-print-cost')) || 0,
      ...(v('ch-discount') !== '' ? { discount: Number(v('ch-discount')) } : {}),
      ownerOk: !!$('#ch-ok', sec())?.checked,
      steps: Object.fromEntries($$('[data-ch-step]', sec()).map((b) => [b.dataset.chStep, b.checked])),
      notes: v('ch-notes'),
      ...(l && !$('#ch-title', sec()) ? l : {}),
    },
  };
}

function update() {
  const e = h.esc;
  const body = read();
  $$('.kdp-count', sec()).forEach((s) => {
    const el = $(`#${s.dataset.for}`, sec());
    const max = Number(el.dataset.max);
    s.textContent = `${el.value.length} of ${max}`;
    s.classList.toggle('error', el.value.length > max);
  });
  const r = checkListing(ch, body.store, body.listing);
  $('[data-ch-check]', sec()).innerHTML = r.ready
    ? '<p class="ok-text"><b>Ready for the store.</b> Copy each box into the same box there.</p>'
    : `<div class="warnbox"><b>Before it goes in:</b><ul>${r.problems.map((p) => `<li>${e(p)}</li>`).join('')}</ul></div>`;
  const earn = $('[data-ch-earn]', sec());
  if (earn) {
    const per = earning(body.store, body.listing.price, body.listing);
    earn.textContent = per == null ? '' : `About ${money(per)} for each sale at ${STORES[body.store].name}, before tax.`;
  }
}

async function open(id) {
  if (dirty() && !(await h.ask({ title: 'Leave without saving?', text: 'Your changes to this listing will be lost.', ok: 'Leave', danger: true }))) return;
  if (id) {
    const d = await h.api(`channels/${ch}/${id}`);
    cur = { ...d.listing };
    sales = d.sales;
  } else { cur = blank(); sales = []; }
  render();
  saved = JSON.stringify(read());
  $('[data-ch-rows]', sec()).innerHTML = listRows();
  $('[data-ch-editor] h2', sec())?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function wire() {
  const s = sec();
  s.onclick = async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.matches('[data-ch-new]')) { await open(null); return; }
    if (t.dataset.chOpen) { await open(t.dataset.chOpen); return; }
    if (t.matches('[data-ch-build]')) {
      const inputs = Object.fromEntries($$('[id^="ch-in-"]', s).map((el) => [el.id.slice(6), el.value]));
      if (!(await h.ask({ title: 'Build now?', text: `${h.esc(CHANNELS[ch].build.what)} It takes a few minutes.`, ok: 'Build' }))) return;
      await h.act(t, () => h.api(`channels/${ch}/build`, { method: 'POST', body: { inputs } }), 'Build started. Watch it on GitHub; the files arrive by email or on the release.');
      return;
    }
    if (t.dataset.chCopy) {
      const v = $(`#${t.dataset.chCopy}`, s)?.value || '';
      navigator.clipboard?.writeText(v).then(() => h.toast('Copied. Paste it into the same box in the store.'), () => h.toast('Select the words and copy them.'));
      return;
    }
    if (t.matches('[data-ch-save]')) {
      const body = read();
      if (await h.act(t, async () => { const r = await h.api(`channels/${ch}`, { method: 'POST', body }); cur.id = r.id; }, 'Saved.')) {
        data = await h.api(`channels/${ch}`);
        Object.assign(cur, body, { id: cur.id });
        saved = JSON.stringify(read());
        summary();
        $('[data-ch-rows]', s).innerHTML = listRows();
        render();
      }
      return;
    }
    if (t.matches('[data-ch-close]')) {
      if (dirty() && !(await h.ask({ title: 'Close without saving?', text: 'Your changes to this listing will be lost.', ok: 'Close', danger: true }))) return;
      cur = null; saved = '';
      $('[data-ch-editor]', s).hidden = true;
      $('[data-ch-rows]', s).innerHTML = listRows();
      return;
    }
    if (t.matches('[data-ch-delete]')) {
      if (!(await h.ask({ title: 'Delete this listing?', text: 'Its details and every month entered here are deleted for good. Nothing changes in the store.', ok: 'Delete', danger: true }))) return;
      if (await h.act(t, () => h.api(`channels/${ch}/${cur.id}/delete`, { method: 'POST' }), 'Listing deleted.')) { cur = null; saved = ''; await channelView(h, ch); }
      return;
    }
    if (t.matches('[data-ch-sale]')) {
      const body = { month: $('#ch-m', s).value, units: $('#ch-u', s).value, earned: $('#ch-r', s).value };
      if (body.units === '' || body.earned === '') { h.toast('Enter both numbers.'); return; }
      if (await h.act(t, () => h.api(`channels/${ch}/${cur.id}/sales`, { method: 'POST', body: { ...body, units: Number(body.units), earned: Number(body.earned) } }), `${body.month} saved.`)) await refreshSales();
      return;
    }
    if (t.dataset.chSaleDel) {
      const m = t.dataset.chSaleDel;
      if (!(await h.ask({ title: `Delete ${m}?`, text: 'You can enter the month again from the store\'s report.', ok: 'Delete', danger: true }))) return;
      if (await h.act(t, () => h.api(`channels/${ch}/${cur.id}/sales/${m}/delete`, { method: 'POST' }), `${m} deleted.`)) await refreshSales();
    }
  };
  s.oninput = (e) => { if (e.target.closest('[data-ch-editor]')) update(); };
  s.onchange = (e) => {
    if (e.target.id === 'ch-store') { const keep = read(); cur = { ...cur, ...keep, listing: { ...keep.listing, steps: {} } }; render(); return; }
    if (e.target.closest('[data-ch-editor]')) update();
  };
}

async function refreshSales() {
  const [d, all] = await Promise.all([h.api(`channels/${ch}/${cur.id}`), h.api(`channels/${ch}`)]);
  const keep = read();
  sales = d.sales;
  data = all;
  Object.assign(cur, keep);
  summary();
  $('[data-ch-rows]', sec()).innerHTML = listRows();
  render();
}

export const CHANNEL_IDS = Object.keys(CHANNELS);
