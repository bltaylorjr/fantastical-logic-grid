// Ad pictures for The Fantastical Logic Grid Christmas Puzzle Book (KDP
// paperback, media/christmas-book). One per channel size, drawn here with the
// book's own cover, colours and fonts, so there is nothing to license.
//
// Needs: the built cover (node media/christmas-book/make-christmas-book.mjs
// writes media/christmas-book/out/cover-front.png), Playwright, and
//   npm i --no-save @fontsource/playfair-display @fontsource/mountains-of-christmas @fontsource/source-sans-3
// Run:  node media/marketing/tools/make-christmas-book-images.mjs
// Writes media/marketing/christmas-book-*.png (+ .jpg twins for Instagram),
// the admin previews admin/marketing-christmas-book-*.png, and the book page's
// pictures in media/christmas-book/site/ (cover.jpg, og-1200x630.jpg).
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { C, star, flake } from '../../christmas-book/art.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const bookDir = join(root, 'media', 'christmas-book');
const coverPng = join(bookDir, 'out', 'cover-front.png');
if (!existsSync(coverPng)) throw new Error('Build the book first: node media/christmas-book/make-christmas-book.mjs');
const PRICE = JSON.parse(readFileSync(join(bookDir, 'store.json'), 'utf8')).price;
const cover = `data:image/png;base64,${readFileSync(coverPng).toString('base64')}`;
const sample = `data:image/jpeg;base64,${readFileSync(join(bookDir, 'site', 'sample-spread.jpg')).toString('base64')}`;

const font = (family, pkg, w, f) => `@font-face{font-family:"${family}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(join(root, 'node_modules', '@fontsource', pkg, 'files', f)).toString('base64')}) format('woff2')}`;
const FONTS = [
  font('Source Sans 3', 'source-sans-3', 600, 'source-sans-3-latin-600-normal.woff2'),
  font('Source Sans 3', 'source-sans-3', 800, 'source-sans-3-latin-800-normal.woff2'),
  font('Playfair Display', 'playfair-display', 700, 'playfair-display-latin-700-normal.woff2'),
  font('Playfair Display', 'playfair-display', 900, 'playfair-display-latin-900-normal.woff2'),
  font('Mountains of Christmas', 'mountains-of-christmas', 700, 'mountains-of-christmas-latin-700-normal.woff2'),
].join('');

// Falling snow with a fixed seed, so every build matches.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const snow = (w, h, n) => Array.from({ length: n }, () => {
  const x = rnd() * w, y = rnd() * h, r = 1.2 + rnd() * 3.2;
  return rnd() < 0.1 ? flake(x, y, r * 3.2, 'rgba(255,255,255,.55)') : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"/>`;
}).join('');

const css = (W, H) => `${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;overflow:hidden;font-family:"Source Sans 3",sans-serif;color:#fff;
 background:radial-gradient(ellipse at 30% 40%,#b4182f 0,${C.deep} 50%,#5a0614 100%);position:relative}
.snow{position:absolute;inset:0}
.book{position:absolute;box-shadow:0 24px 60px rgba(0,0,0,.55),0 4px 10px rgba(0,0,0,.4);border-radius:3px 6px 6px 3px}
.book::before{content:"";position:absolute;inset:0 auto 0 0;width:4%;background:linear-gradient(90deg,rgba(0,0,0,.35),rgba(255,255,255,.08) 60%,transparent);border-radius:3px 0 0 3px}
.book img{display:block;width:100%;height:100%;border-radius:3px 6px 6px 3px}
.txt{position:absolute}
.kicker{font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:${C.goldL}}
.head{font-family:"Mountains of Christmas",cursive;font-weight:700;line-height:.95;text-shadow:0 3px 0 rgba(0,0,0,.25)}
.sub{font-family:"Playfair Display",serif;font-weight:700;line-height:1.15;font-variant-numeric:lining-nums}
ul{list-style:none}
li{display:flex;gap:.45em;align-items:baseline;font-weight:600;line-height:1.3}
li::before{content:"★";color:${C.gold}}
.badge{display:inline-flex;align-items:center;gap:.5em;background:${C.gold};color:${C.deep};font-weight:800;border-radius:999px;padding:.35em .95em;box-shadow:0 4px 0 rgba(0,0,0,.25)}
.badge b{font-family:"Playfair Display",serif;font-weight:900;font-variant-numeric:lining-nums}
.site{font-weight:600;opacity:.92}
.green{position:absolute;left:0;right:0;bottom:0;background:${C.pine};border-top:4px solid ${C.gold}}
`;

const bullets = ['100 brand-new holiday story puzzles', 'Easy to expert, with a full answer key', 'Big 8.5 x 11 pages with room for notes'];
const priceBadge = (size) => `<span class="badge" style="font-size:${size}px">Paperback <b>$${PRICE}</b> on Amazon</span>`;

const LAYOUTS = {
  // Instagram and Facebook feed posts.
  'square-1080': [1080, 1080, (W, H) => `
<div class="book" style="left:600px;top:150px;width:410px;height:531px;transform:rotate(4deg)"><img src="${cover}" alt=""></div>
<div class="txt" style="left:70px;top:90px;width:520px">
 <p class="kicker" style="font-size:26px">New paperback</p>
 <h1 class="head" style="font-size:118px;margin-top:14px">Christmas<br>logic<br>puzzles</h1>
 <p class="sub" style="font-size:38px;margin-top:22px">100 cozy holiday mysteries to solve with a pencil</p>
</div>
<div class="green" style="height:300px"></div>
<div class="txt" style="left:70px;top:836px;width:940px">
 <ul style="font-size:38px;line-height:1.45">${bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
</div>
<div class="txt" style="left:70px;top:715px">${priceBadge(36)}</div>
<div class="txt" style="right:56px;top:742px;font-size:26px"><span class="site">thelogicgrid.com</span></div>`],
  // X, Bluesky, Mastodon, LinkedIn, Reddit.
  'wide-1600x900': [1600, 900, (W, H) => `
<div class="book" style="left:110px;top:120px;width:500px;height:647px;transform:rotate(-3deg)"><img src="${cover}" alt=""></div>
<div class="txt" style="left:720px;top:100px;width:820px">
 <p class="kicker" style="font-size:28px">New Christmas paperback</p>
 <h1 class="head" style="font-size:132px;margin-top:10px">Christmas logic puzzles</h1>
 <p class="sub" style="font-size:44px;margin-top:22px">100 cozy holiday story mysteries.<br>One pencil. No guessing.</p>
 <ul style="font-size:32px;margin-top:30px">${bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
 <div style="margin-top:40px">${priceBadge(38)}</div>
</div>
<div class="txt" style="right:50px;bottom:34px;font-size:26px"><span class="site">thelogicgrid.com</span></div>`],
  // Pinterest.
  'pin-1000x1500': [1000, 1500, (W, H) => `
<div class="txt" style="left:60px;top:70px;width:880px;text-align:center">
 <p class="kicker" style="font-size:28px">Stocking stuffer for puzzle fans</p>
 <h1 class="head" style="font-size:122px;margin-top:12px">Christmas Logic Puzzles</h1>
 <p class="sub" style="font-size:40px;margin-top:16px">100 holiday story puzzles, easy to expert</p>
</div>
<div class="book" style="left:270px;top:470px;width:460px;height:595px;transform:rotate(2deg)"><img src="${cover}" alt=""></div>
<div class="green" style="height:330px"></div>
<div class="txt" style="left:80px;top:1228px;width:840px">
 <ul style="font-size:38px;line-height:1.45">${bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
</div>
<div class="txt" style="left:0;right:0;top:1118px;text-align:center">${priceBadge(36)}</div>
<div class="txt" style="right:46px;bottom:28px;font-size:24px"><span class="site">thelogicgrid.com</span></div>`],
  // Instagram and Facebook stories, TikTok, YouTube Shorts still.
  'story-1080x1920': [1080, 1920, (W, H) => `
<div class="txt" style="left:70px;top:180px;width:940px;text-align:center">
 <p class="kicker" style="font-size:32px">New paperback</p>
 <h1 class="head" style="font-size:150px;margin-top:14px">Christmas Logic Puzzles</h1>
 <p class="sub" style="font-size:46px;margin-top:20px">100 cozy holiday mysteries.<br>One pencil. No guessing.</p>
</div>
<div class="book" style="left:270px;top:740px;width:540px;height:699px;transform:rotate(-2deg)"><img src="${cover}" alt=""></div>
<div class="txt" style="left:0;right:0;top:1530px;text-align:center">${priceBadge(42)}</div>
<div class="txt" style="left:0;right:0;top:1640px;text-align:center;font-size:34px"><span class="site">A gift for puzzle fans · thelogicgrid.com</span></div>`],
  // A look inside: the first puzzle's two pages (wide, for X/Bluesky/Mastodon/Reddit).
  'inside-1600x900': [1600, 900, (W, H) => `
<div class="txt" style="left:70px;top:56px;width:1460px;display:flex;justify-content:space-between;align-items:flex-end">
 <div><p class="kicker" style="font-size:26px">Look inside</p><h1 class="sub" style="font-size:54px;margin-top:6px">Every puzzle is a little Christmas story</h1></div>
 ${priceBadge(30)}
</div>
<img src="${sample}" alt="" style="position:absolute;left:295px;top:196px;width:1010px;border-radius:6px;box-shadow:0 20px 50px rgba(0,0,0,.5)">
<div class="txt" style="left:0;right:0;bottom:14px;text-align:center;font-size:22px"><span class="site">The Fantastical Logic Grid Christmas Puzzle Book · thelogicgrid.com</span></div>`],
  // The book page's link preview (og:image).
  'og-1200x630': [1200, 630, (W, H) => `
<div class="book" style="left:80px;top:60px;width:390px;height:505px;transform:rotate(-3deg)"><img src="${cover}" alt=""></div>
<div class="txt" style="left:540px;top:70px;width:610px">
 <p class="kicker" style="font-size:22px">New Christmas paperback</p>
 <h1 class="head" style="font-size:96px;margin-top:8px">Christmas logic puzzles</h1>
 <p class="sub" style="font-size:32px;margin-top:16px">100 holiday story puzzles, easy to expert, with a full answer key</p>
 <div style="margin-top:30px">${priceBadge(30)}</div>
</div>`],
};

const out = join(root, 'media', 'marketing');
const site = join(bookDir, 'site');
mkdirSync(site, { recursive: true });
const browser = await chromium.launch();
for (const [name, [W, H, body]] of Object.entries(LAYOUTS)) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  seed = 7 + W + H;
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${css(W, H)}</style></head><body>
<svg class="snow" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${snow(W, H, Math.round((W * H) / 9000))}${star(W - 70, 70, 26)}</svg>
${body(W, H)}
</body></html>`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const png = name.startsWith('og-') ? join(site, `${name}.png`) : join(out, `christmas-book-${name}.png`);
  await page.screenshot({ path: png });
  await page.close();
  console.log('wrote', png);
}
await browser.close();

// JPEG twins (Instagram takes JPEG only), the admin previews and the site pictures.
execFileSync('python3', ['-c', `
from PIL import Image
import glob, os
for f in glob.glob('${out}/christmas-book-*.png'):
    im = Image.open(f).convert('RGB'); im.save(f[:-4] + '.jpg', quality=88, optimize=True)
    name = os.path.basename(f)[len('christmas-book-'):].split('-')[0]
    p = im.copy(); p.thumbnail((480, 480)); p.save('${root}/admin/marketing-christmas-book-' + name + '.png', optimize=True)
og = '${site}/og-1200x630.png'
Image.open(og).convert('RGB').save(og[:-4] + '.jpg', quality=86, optimize=True); os.remove(og)
Image.open('${coverPng}').convert('RGB').save('${site}/cover.jpg', quality=86, optimize=True)
`], { stdio: 'inherit' });
console.log('done');
