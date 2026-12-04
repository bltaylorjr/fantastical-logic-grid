// The interactive ebook pages, shared by the Kindle maker (make-kindle.mjs)
// and the wide-store ebook maker (media/ebooks/make-ebook.mjs). Plain XHTML
// and links only: Kindle books (and most ebook stores) run no scripts, but
// every reader follows a tapped link, so that is the whole interaction.
//   hintTrail(puzzle)                the game's own hints, one breakthrough a page
//   chapterMaker({ cases, mystery }) -> chapter(c): one case's XHTML file
//   writeEpub({...})                 EPUB 3 + NCX, zipped (mimetype first)
import { writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { getHint } = await import(pathToFileURL(join(root, 'engine/src/index.js')).href);
export const DOTS = { easy: 1, medium: 2, hard: 3, expert: 4, mensa: 5, basic: 1, theorist: 5 };

// The hint trail: the game's own step-by-step hints, played from an empty grid
// to the end, grouped so that each hint ends on a breakthrough (a new fact
// about someone in the first group).
// The last steps of each group are shown (the ones that lead to the match),
// at most three, so a hint is short enough to read at a glance.
export function hintTrail(p) {
  const marks = [];
  const trail = [];
  const first = `${p.categories[0].id}:`;
  let group = [];
  for (let guard = 0; guard < 2000; guard++) {
    const h = getHint(p, marks);
    if (h.kind !== 'step') break;
    marks.push(...h.marks);
    group.push(h);
    // A breakthrough is a new fact about the first group (usually the
    // people): "Hugo is 45". Matches between other groups ride along.
    const found = h.marks.filter((m) => m.mark === 'O' && (m.a.startsWith(first) || m.b.startsWith(first)));
    if (found.length) { trail.push({ steps: group.slice(-3), skipped: Math.max(0, group.length - 3), found }); group = []; }
  }
  if (group.length) trail.push({ steps: group.slice(-3), skipped: Math.max(0, group.length - 3), found: [] });
  // Big grids: two or three breakthroughs to a hint, so there are at most 12.
  const per = Math.ceil(trail.length / 12);
  if (per < 2) return trail;
  const merged = [];
  for (let i = 0; i < trail.length; i += per) {
    const part = trail.slice(i, i + per);
    const all = part.flatMap((t) => t.steps);
    merged.push({ steps: all.slice(-3), skipped: part.reduce((n, t) => n + t.skipped, 0) + Math.max(0, all.length - 3), found: part.flatMap((t) => t.found) });
  }
  return merged;
}

// ---------------------------------------------------------------- XHTML
// XHTML wants XML escaping and numeric entities only.
export const x = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const no = (n) => String(n).padStart(3, '0');
export const dots = (tier) => `${'●'.repeat(DOTS[tier])}${'○'.repeat(5 - DOTS[tier])}`;
export const label = (p, id) => { for (const c of p.categories) { const it = c.items.find((i) => i.id === id); if (it) return it.label; } return id; };
export const file = (c) => `c${no(c.n)}.xhtml`;
export const xhtml = (title, body, type = '') => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en-US" lang="en-US">
<head><meta charset="UTF-8"/><title>${x(title)}</title><link rel="stylesheet" type="text/css" href="../css/book.css"/></head>
<body${type ? ` epub:type="${type}"` : ''}>
${body}
</body>
</html>
`;
// Kindle keeps CSS simple: em sizes, no fixed positions, page breaks between
// sections. Links stay underlined (that is how a Kindle reader spots a tap).
export const CSS = `@charset "UTF-8";
body{margin:0;padding:0;font-family:serif;line-height:1.4;widows:2;orphans:2}
h1{font-size:1.5em;text-align:center;margin:1em 0 .2em;line-height:1.2;page-break-after:avoid}
h2{font-size:1.15em;margin:1em 0 .3em;page-break-after:avoid}
h3{font-size:1em;margin:.8em 0 .2em;page-break-after:avoid}
p{margin:0 0 .5em;text-indent:0}
.sec{page-break-before:always}
.first{page-break-before:avoid}
.kicker{text-align:center;font-size:.85em;letter-spacing:.08em;text-transform:uppercase;margin:0}
.meta{text-align:center;font-size:.9em;margin:0 0 1em}
.goal{font-weight:bold}
ol.clues{margin:0 0 .6em;padding-left:1.6em}
ol.clues li{margin:0 0 .35em}
ul.cast{margin:0 0 .6em;padding-left:1.2em}
ul.cast li{margin:0 0 .25em}
.taps{margin:1.1em 0 .4em}
.taps p,.pick p{margin:0 0 .75em;font-size:1.05em}
.pick{margin:.6em 0 0 .8em}
.nav{margin:1.2em 0 0;font-size:.95em}
.nav p{margin:0 0 .6em}
.box{border:1px solid #555;padding:.5em .7em;margin:.8em 0}
.ok{font-size:1.25em;font-weight:bold;margin:.6em 0 .4em}
.no{font-size:1.25em;font-weight:bold;margin:.6em 0 .4em}
.found{font-weight:bold;margin:.6em 0}
.step{margin:0 0 .5em}
.small{font-size:.85em}
.center{text-align:center}
table{border-collapse:collapse;margin:.5em 0 1em;font-size:.9em}
th,td{border:1px solid #444;padding:.2em .4em;text-align:left;vertical-align:top}
th{font-weight:bold}
.title-page h1{font-size:2em;margin-top:2em}
.title-page .sub{text-align:center;font-style:italic;margin:.6em 1em}
.title-page .by{text-align:center;margin-top:2em;font-size:1.1em}
.stop{text-align:center;margin-top:2em}
`;

// The pages of one case: the case, a spoiler stop page, tap-to-check answer
// pages (Correct / Not quite), the hint trail and the solution. cases is the
// whole book's list ({ n, p, paras, hints, topic, rank, tier }), for the
// Next links; mystery switches the wording (case file, Detective).
export function chapterMaker({ cases, mystery }) {
  const caseHead = (c) => `<p class="kicker">${mystery ? 'Case file' : 'Puzzle'} No. ${c.n}</p>`;
  const help = (c) => `<div class="taps">
  <p><a href="#c${c.n}-check">✔ Check my answer</a></p>
  <p><a href="#c${c.n}-h1">? Give me a hint</a></p>
  <p><a href="#c${c.n}-sol">★ Show the solution</a></p>
  </div>`;
  const nav = (c, more = '') => {
    const next = cases[c.n];
    return `<div class="nav">${more}<p><a href="#c${c.n}">← Back to ${mystery ? 'the case' : 'the puzzle'}</a></p>${next ? `<p><a href="${file(next)}#c${next.n}">→ Next: No. ${next.n}, ${x(next.p.title)}</a></p>` : '<p><a href="end.xhtml#end">→ The end of the book</a></p>'}<p><a href="contents.xhtml#contents">☰ Contents</a></p></div>`;
  };

  return function chapter(c) {
    const { p } = c;
    const out = [];
    // 1. The case.
    out.push(`<section id="c${c.n}" class="first">
  ${caseHead(c)}
  <h1>${x(p.title)}</h1>
  <p class="meta">${x(c.topic)} · ${x(c.rank)} ${dots(c.tier)}</p>
  ${c.paras.map((t, i) => `<p${i === c.paras.length - 1 ? ' class="goal"' : ''}>${x(t)}</p>`).join('\n')}
  <h2>Who and what</h2>
  <ul class="cast">${p.categories.map((cat) => `<li><b>${x(cat.name)}:</b> ${cat.items.map((i) => x(i.label)).join(', ')}</li>`).join('')}</ul>
  <p class="small">Each ${x(p.categories[0].name.toLowerCase())} goes with exactly one of each other thing. Sketch a grid or a table on paper (or a notebook page) to keep track.</p>
  <h2>The clues</h2>
  <ol class="clues">${p.clues.map((cl) => `<li>${x(cl.text)}</li>`).join('')}</ol>
  <h2>When you are ready</h2>
  ${help(c)}
  </section>`);
    // 2. A stop page, so turning the page does not spoil the answer.
    out.push(`<section id="c${c.n}-help" class="sec"><div class="stop">
  <p class="kicker">No. ${c.n} · ${x(p.title)}</p>
  <h2>Spoilers ahead</h2>
  <p>The next pages hold the answer checker, the hints and the solution for this ${mystery ? 'case' : 'puzzle'}. Tap where you want to go.</p>
  </div>${help(c)}${nav(c)}</section>`);
    // 3. Check my answer: one page per question, tap a choice.
    p.questions.forEach((q, i) => {
      const id = `c${c.n}-check${i ? `-${i + 1}` : ''}`;
      out.push(`<section id="${id}" class="sec">
  <p class="kicker">No. ${c.n} · Check your answer${p.questions.length > 1 ? ` (${i + 1} of ${p.questions.length})` : ''}</p>
  <h2>${x(q.text)}</h2>
  <p>Tap your answer.</p>
  <div class="pick">${q.options.map((o) => `<p><a href="#c${c.n}-q${i + 1}-${o === q.answer ? 'yes' : 'no'}">${x(label(p, o))}</a></p>`).join('')}</div>
  ${nav(c)}</section>`);
    });
    p.questions.forEach((q, i) => {
      const next = p.questions[i + 1];
      out.push(`<section id="c${c.n}-q${i + 1}-yes" class="sec">
  <p class="ok">✔ Correct!</p>
  <p>${x(q.text)} <b>${x(label(p, q.answer))}</b>.</p>
  ${next ? `<p><a href="#c${c.n}-check-${i + 2}">Next question: ${x(next.text)}</a></p>` : `<p>${mystery ? 'Case closed, Detective.' : 'Solved!'} <a href="#c${c.n}-sol">Read the full solution and the ending</a>.</p>`}
  ${nav(c)}</section>`);
      out.push(`<section id="c${c.n}-q${i + 1}-no" class="sec">
  <p class="no">✘ Not quite.</p>
  <p>That answer does not fit every clue. Go back over the clues you have not used yet, then try again.</p>
  <div class="taps"><p><a href="#c${c.n}-check${i ? `-${i + 1}` : ''}">↺ Try again</a></p><p><a href="#c${c.n}-h1">? Give me a hint</a></p><p><a href="#c${c.n}-sol">★ Show the solution</a></p></div>
  ${nav(c)}</section>`);
    });
    // 4. Hints, one breakthrough per page.
    c.hints.forEach((h, i) => {
      const last = i === c.hints.length - 1;
      const found = h.found.map((m) => { const [a, b] = m.b.startsWith(`${p.categories[0].id}:`) ? [m.b, m.a] : [m.a, m.b]; return `${x(label(p, a))} goes with ${x(label(p, b))}`; });
      out.push(`<section id="c${c.n}-h${i + 1}" class="sec">
  <p class="kicker">No. ${c.n} · Hint ${i + 1} of ${c.hints.length}</p>
  ${h.skipped ? `<p class="small">(After ${h.skipped} smaller step${h.skipped === 1 ? '' : 's'} that rule things out.)</p>` : ''}
  ${h.steps.map((s) => `<p class="step">${x(s.explanation)}</p>`).join('\n')}
  ${found.length ? `<p class="found">So: ${found.join('; ')}.</p>` : ''}
  <div class="taps">${last ? `<p><a href="#c${c.n}-check">✔ Check my answer</a></p>` : `<p><a href="#c${c.n}-h${i + 2}">? Next hint</a></p><p><a href="#c${c.n}-check">✔ Check my answer</a></p>`}<p><a href="#c${c.n}-sol">★ Show the solution</a></p></div>
  ${nav(c)}</section>`);
    });
    // 5. The solution.
    const ak = p.answerKey;
    out.push(`<section id="c${c.n}-sol" class="sec">
  <p class="kicker">No. ${c.n} · Solution</p>
  <h2>${x(p.title)}</h2>
  <table><thead><tr>${ak.columns.map((h) => `<th>${x(h)}</th>`).join('')}</tr></thead>
  <tbody>${ak.rows.map((r) => `<tr>${r.map((v, i) => (i ? `<td>${x(v)}</td>` : `<th>${x(v)}</th>`)).join('')}</tr>`).join('')}</tbody></table>
  ${ak.questions.map((q) => `<p>${x(q.question)} <b>${x(q.answer)}</b></p>`).join('')}
  <p><i>${x(p.story.ending)}</i></p>
  ${nav(c)}</section>`);
    return xhtml(`No. ${c.n}: ${p.title}`, out.join('\n'), 'bodymatter');
  }
}

// A deterministic urn:uuid from a seed (not a secret), so a rebuilt volume keeps its id.
export function uuidFrom(seed) {
  const h = createHash('sha256').update(String(seed)).digest('hex');
  return `urn:uuid:${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// Writes a reflowable EPUB 3 (with an NCX table of contents for older
// readers) to path. files: { 'name.xhtml': xhtml } in OEBPS/text/; spine: the
// reading order (names); toc: [{ label, href, children? }] with hrefs relative
// to text/; landmarks: { toc, start }. Uses the system zip tool: mimetype
// first and stored, the rest deflated, as EPUB asks.
export function writeEpub({ path, files, spine, css, title, author, year, description = '', uidSeed, series = '', position = 1, toc, landmarks, lang = 'en-US' }) {
  const stage = `${path}.d`;
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(join(stage, 'META-INF'), { recursive: true });
  mkdirSync(join(stage, 'OEBPS', 'text'), { recursive: true });
  mkdirSync(join(stage, 'OEBPS', 'css'), { recursive: true });
  const put = (p, s) => writeFileSync(join(stage, p), s);
  put('mimetype', 'application/epub+zip');
  put('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>
`);
  put('OEBPS/css/book.css', css);
  for (const [f, s] of Object.entries(files)) put(`OEBPS/text/${f}`, s);
  const uid = uuidFrom(uidSeed || title);
  const modified = `${new Date().toISOString().slice(0, 19)}Z`;
  const li = (t) => `<li><a href="${x(t.href)}">${x(t.label)}</a>${t.children ? `<ol>${t.children.map(li).join('')}</ol>` : ''}</li>`;
  put('OEBPS/text/nav.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">
<head><meta charset="UTF-8"/><title>Contents</title></head>
<body>
<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>
${toc.map(li).join('\n')}
</ol></nav>
<nav epub:type="landmarks" hidden="hidden"><ol>
<li><a epub:type="toc" href="${x(landmarks.toc)}">Table of Contents</a></li>
<li><a epub:type="bodymatter" href="${x(landmarks.start)}">Start reading</a></li>
</ol></nav>
</body></html>
`);
  let order = 0;
  const flat = toc.flatMap((t) => (t.children ? t.children : [t]));
  const np = (t) => `<navPoint id="np${++order}" playOrder="${order}"><navLabel><text>${x(t.label)}</text></navLabel><content src="text/${x(t.href)}"/></navPoint>`;
  put('OEBPS/toc.ncx', `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="${lang}">
<head><meta name="dtb:uid" content="${uid}"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head>
<docTitle><text>${x(title)}</text></docTitle>
<navMap>
${flat.map(np).join('\n')}
</navMap></ncx>
`);
  const id = (f) => f.replace(/\.xhtml$/, '').replace(/[^A-Za-z0-9_-]/g, '_');
  put('OEBPS/content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${uid}</dc:identifier>
<dc:title>${x(title)}</dc:title>
<dc:creator id="author">${x(author)}</dc:creator>
<dc:language>${lang}</dc:language>
<dc:publisher>Independently published</dc:publisher>
<dc:rights>Copyright © ${year} ${x(author)}. All rights reserved.</dc:rights>
${description ? `<dc:description>${x(description)}</dc:description>` : ''}
<dc:subject>Logic puzzles</dc:subject>
<meta property="dcterms:modified">${modified}</meta>
${series ? `<meta property="belongs-to-collection" id="series">${x(series)}</meta>
<meta refines="#series" property="collection-type">series</meta>
<meta refines="#series" property="group-position">${position}</meta>` : ''}
</metadata>
<manifest>
<item id="nav" href="text/nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="css" href="css/book.css" media-type="text/css"/>
${Object.keys(files).map((f) => `<item id="${id(f)}" href="text/${x(f)}" media-type="application/xhtml+xml"/>`).join('\n')}
</manifest>
<spine toc="ncx">
${spine.map((f) => `<itemref idref="${id(f)}"/>`).join('\n')}
</spine>
<guide><reference type="toc" title="Contents" href="text/${x(landmarks.toc.split('#')[0])}"/><reference type="text" title="Start reading" href="text/${x(landmarks.start.split('#')[0])}"/></guide>
</package>
`);
  rmSync(path, { force: true });
  execFileSync('zip', ['-X0q', path, 'mimetype'], { cwd: stage });
  execFileSync('zip', ['-Xr9Dq', path, 'META-INF', 'OEBPS'], { cwd: stage });
  rmSync(stage, { recursive: true, force: true });
  return { path, bytes: statSync(path).size, uid };
}
