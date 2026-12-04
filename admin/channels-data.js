// The editions sold or shown outside Amazon (admin > Editions; server/src/channels.js).
// One "channel" is one kind of edition, with its own admin page: wide ebooks,
// game sites, printable packs, wide print, the Reddit daily game and the
// Microsoft Store. Each channel lists its stores (sign-up, upload steps, what
// they keep), how its files are built, and the rules a listing is checked
// against before it is typed into the store. Shared by the admin page and the
// Worker, so both check a listing the same way.
//
// Store terms move: RATES_CHECKED says when the numbers here were last read.
// "approx" marks a figure from memory that still needs checking on the store.

export const RATES_CHECKED = '2026-12-04';

export const STATUSES = {
  planning: 'Planning',
  building: 'Building the files',
  submitted: 'Submitted, in review',
  live: 'Live',
  paused: 'Paused or removed',
};

// What one sale earns, before tax, in USD. price: list price. extra: the
// listing's own numbers (print cost, chosen discount).
const pct = (rate) => (price) => price * rate;
export const STORES = {
  // ---- wide ebooks
  apple: { name: 'Apple Books', channel: 'ebooks', signup: 'https://authors.apple.com', upload: 'https://authors.apple.com', reports: 'https://itunesconnect.apple.com', cost: 'Free', keeps: '30%', earn: pct(0.7),
    steps: ['Sign in at Apple Books for Authors with an Apple ID (no Mac needed for an EPUB).', 'Add tax and bank details.', 'New book: upload the EPUB and the cover JPG from the build email.', 'Paste the title, description and price from this page; choose the categories.', 'Submit. Apple reviews it, usually within a few days.', 'Once live, paste the Apple Books link here.'] },
  google: { name: 'Google Play Books', channel: 'ebooks', signup: 'https://play.google.com/books/publish', upload: 'https://play.google.com/books/publish', reports: 'https://play.google.com/books/publish', cost: 'Free', keeps: 'about 30% (approx)', earn: pct(0.7),
    steps: ['Sign up at Google Play Books Partner Center (use fantasticallogicgrid@gmail.com).', 'Add payment and tax details.', 'Add a book: Google gives a free GGKEY id (no ISBN needed).', 'Upload the EPUB and cover; paste the description and price.', 'Turn the book on for sale and publish.', 'Once live, paste the Google Play link here.'] },
  kobo: { name: 'Kobo Writing Life', channel: 'ebooks', signup: 'https://www.kobo.com/writinglife', upload: 'https://www.kobo.com/writinglife', reports: 'https://www.kobo.com/writinglife', cost: 'Free', keeps: '30% at $2.99 and up, 55% below', earn: (p) => p * (p >= 2.99 ? 0.7 : 0.45),
    steps: ['Sign up at Kobo Writing Life.', 'Add payment and tax details.', 'Create a new eBook: upload the EPUB and cover.', 'Paste the description; price at $2.99 or more for the 70% rate.', 'Optional: tick Kobo Plus so subscribers can read it (paid per minute read).', 'Publish, then paste the Kobo link here.'] },
  bn: { name: 'Barnes & Noble Press (ebook)', channel: 'ebooks', signup: 'https://press.barnesandnoble.com', upload: 'https://press.barnesandnoble.com', reports: 'https://press.barnesandnoble.com', cost: 'Free', keeps: '30%', earn: pct(0.7),
    steps: ['Sign up at Barnes & Noble Press.', 'Add payment and tax details.', 'Create a new eBook project and upload the EPUB and cover.', 'Paste the description and price.', 'Publish (B&N pays once $25 has built up), then paste the B&N link here.'] },

  // ---- game sites (free to play, paid from adverts)
  crazygames: { name: 'CrazyGames', channel: 'portals', signup: 'https://developer.crazygames.com', upload: 'https://developer.crazygames.com', reports: 'https://developer.crazygames.com', cost: 'Free', keeps: 'share set per game', earn: null, zip: 'the-fantastical-logic-grid-crazygames.zip',
    steps: ['Sign up at the CrazyGames Developer Portal.', 'Submit a new game: HTML5, upload the CrazyGames zip below.', 'Use the CrazyGames QA tool to check adverts show only between puzzles.', 'Add the cover and screenshots (the store pictures in the repo, media/store/).', 'Submit for review. CrazyGames tests it with players first.', 'Once live, paste the game link here.'] },
  gamedistribution: { name: 'GameDistribution', channel: 'portals', signup: 'https://developer.gamedistribution.com', upload: 'https://developer.gamedistribution.com', reports: 'https://developer.gamedistribution.com', cost: 'Free', keeps: '67% (you get 33% of net advert revenue)', earn: null, zip: 'the-fantastical-logic-grid-gamedistribution.zip',
    steps: ['Sign up at GameDistribution and add a new game.', 'Copy its Game ID into the repository variable FLG_GD_GAME_ID (admin > Connections and setup > Game sites with adverts), then press Build now.', 'Upload the GameDistribution zip below.', 'Fill in the title, description and pictures; submit.', 'GameDistribution wants the upload kept to the newest version: upload the new zip after each game update.', 'Once live, paste the game link here.'] },
  poki: { name: 'Poki', channel: 'portals', signup: 'https://developers.poki.com', upload: 'https://developers.poki.com', reports: 'https://developers.poki.com', cost: 'Free', keeps: 'share agreed per game', earn: null, zip: 'the-fantastical-logic-grid-poki.zip',
    steps: ['Apply at Poki for Developers (Poki picks the games it takes).', 'Upload the Poki zip below to Poki\'s test tool and play it there.', 'If Poki accepts it, agree the deal (Poki offers web-exclusive or flat-fee deals; ask before signing an exclusive one).', 'Once live, paste the game link here.'] },
  itch: { name: 'itch.io', channel: 'portals', signup: 'https://itch.io/register', upload: 'https://itch.io/game/new', reports: 'https://itch.io/dashboard', cost: 'Free', keeps: 'you choose (default 10%)', earn: null, zip: 'the-fantastical-logic-grid-web-game.zip',
    steps: ['Steps in docs/PORTALS.md: Kind of project HTML, upload the itch.io zip, tick "This file will be played in the browser".', 'Once live, paste the game link here.'] },

  // ---- printable packs
  payhip: { name: 'Payhip', channel: 'packs', signup: 'https://payhip.com/signup', upload: 'https://payhip.com/products', reports: 'https://payhip.com/dashboard', cost: 'Free plan', keeps: '5% plus PayPal or Stripe fees (approx 2.9% + $0.30)', earn: (p) => p * (1 - 0.05 - 0.029) - 0.3,
    steps: ['Sign up free at Payhip (Free plan: 5% a sale).', 'Connect PayPal or Stripe to get paid.', 'Add a Digital product: upload the pack PDF from the build email.', 'Paste the title, description and price; add the cover picture.', 'Publish, then paste the product link here.'] },
  etsy: { name: 'Etsy', channel: 'packs', signup: 'https://www.etsy.com/sell', upload: 'https://www.etsy.com/your/shops/me/tools/listings', reports: 'https://www.etsy.com/your/shops/me/stats', cost: '$0.20 a listing (approx), needs Bobby\'s OK', keeps: '6.5% plus payment fees (approx)', earn: (p) => p * (1 - 0.065 - 0.03) - 0.25 - 0.2, paid: true,
    steps: ['Etsy charges listing and sale fees, so only after Bobby says yes.', 'Open a shop, choose Digital download for the listing.', 'Upload the pack PDF, cover and the 4 preview pictures.', 'Paste the title, description, tags (13) and price.', 'Publish, then paste the listing link here.'] },

  // ---- wide print
  ingram: { name: 'IngramSpark', channel: 'print', signup: 'https://www.ingramspark.com', upload: 'https://myaccount.ingramspark.com', reports: 'https://myaccount.ingramspark.com', cost: 'Free setup; needs an ISBN (check for a free one at sign-up; a bought ISBN costs money, so ask Bobby first)', keeps: 'the discount you set + printing', earn: (p, x) => p * (1 - (x.discount ?? 0.55)) - (x.printCost || 0),
    steps: ['Sign up at IngramSpark (free).', 'Get an ISBN for this edition (KDP\'s free ISBN cannot be used here).', 'Add a title: paperback, same trim as the KDP book; upload the interior and the IngramSpark cover from the build email.', 'Set the wholesale discount (55% lets bookstores order it; returns off).', 'Order a proof, check it, then approve.', 'Keep KDP Expanded Distribution OFF for this book, so the two do not clash.', 'Once live, paste the IngramSpark or bookstore link here.'] },
  bnprint: { name: 'Barnes & Noble Press (print)', channel: 'print', signup: 'https://press.barnesandnoble.com', upload: 'https://press.barnesandnoble.com', reports: 'https://press.barnesandnoble.com', cost: 'Free; free ISBN', keeps: 'B&N\'s share + printing', earn: (p, x) => p * (1 - (x.discount ?? 0.45)) - (x.printCost || 0),
    steps: ['Sign in at Barnes & Noble Press (same account as the ebook).', 'Create a print project; take B&N\'s free ISBN.', 'Upload the interior and the B&N cover from the build email.', 'Check the print previewer, set the price, publish.', 'Once live, paste the B&N link here.'] },
  lulu: { name: 'Lulu', channel: 'print', signup: 'https://www.lulu.com', upload: 'https://www.lulu.com/create', reports: 'https://www.lulu.com/account', cost: 'Free; free ISBN', keeps: 'Lulu\'s share + printing', earn: (p, x) => (p - (x.printCost || 0)) * (1 - (x.discount ?? 0.2)),
    steps: ['Not built yet: Lulu wants a 1 inch inside margin for books of 151 to 400 pages, wider than these books\' 0.75 inch, so it needs its own layout. Ask Claude if you want a Lulu copy.', 'Sign up at Lulu.', 'Create a print book; upload the interior and cover.', 'Set the price, publish, then paste the link here.'] },

  // ---- Reddit daily game
  reddit: { name: 'Reddit (Devvit)', channel: 'reddit', signup: 'https://developers.reddit.com', upload: 'https://developers.reddit.com/my/apps', reports: 'https://developers.reddit.com/my/apps', cost: 'Free', keeps: 'Nothing; Reddit Developer Funds may pay for engagement (check its current terms)', earn: null,
    steps: ['Create a Reddit account for the game (u/TheLogicGrid or similar) and open developers.reddit.com.', 'Create a subreddit for it (r/TheLogicGrid) where the daily case is posted.', 'Run `npx devvit login` on a computer with Node.js and add the contents of the token file as the GitHub secret DEVVIT_AUTH_TOKEN (Connections and setup > Reddit daily game), then press Build now.', 'Install the app on the subreddit; it posts the daily case every morning.', 'Read Reddit Developer Funds and apply when the app qualifies.', 'Paste the subreddit link here.'] },

  // ---- Microsoft Store
  msstore: { name: 'Microsoft Store', channel: 'msstore', signup: 'https://storedeveloper.microsoft.com', upload: 'https://partner.microsoft.com/dashboard/apps-and-games/overview', reports: 'https://partner.microsoft.com/dashboard/insights/analytics/overview', cost: 'Free for individual developers', keeps: 'Nothing on a free app; 12% for games on paid apps (approx)', earn: (p) => p * 0.88,
    steps: ['Free account at storedeveloper.microsoft.com: Individual developer.', 'Reserve the name "The Fantastical Logic Grid" in Partner Center.', 'Open PWABuilder (pwabuilder.com), enter https://thelogicgrid.com, choose Windows, and paste the Package ID and Publisher from Partner Center > Product identity.', 'Download the package and upload the .msixbundle in a new submission.', 'Paste the listing text from this page; add the screenshots from media/store/.', 'Submit. Certification usually takes 1 to 3 days. Then paste the Store link here.'] },
};

// One page per channel.
export const CHANNELS = {
  ebooks: {
    nav: 'Ebook stores', title: 'Ebook stores: Apple Books, Google Play Books, Kobo, B&N',
    intro: 'The same puzzle casebook as an EPUB for every ebook store except Amazon. Every case has tap-to-check answer pages and a hint trail, so it plays on any reader. Stories are new: never the ones in the Kindle edition (KDP Select wants those only on Amazon), the paperbacks or the sample pack.',
    price: true, isbn: true,
    build: { workflow: 'ebook-edition.yml', waiting: 'The ebook build switches on once the Kindle edition is finished, because it shares the Kindle book maker.', what: 'Makes the EPUB, cover and a preview page, and emails them to the game inbox (fantasticallogicgrid@gmail.com). Nothing is published anywhere public.', inputs: ['volume', 'theme', 'count', 'price'] },
    limits: { title: 200, subtitle: 200, description: 4000, keywords: 7, keyword: 50 },
    defaults: { price: 3.99, author: 'Bobby Taylor' },
  },
  portals: {
    nav: 'Game sites', title: 'Game sites: CrazyGames, GameDistribution, Poki, itch.io',
    intro: 'The web game on the big free game sites. Players there play free; the sites pay a share of their advert money. Each site gets its own copy with its advert kit: adverts only between puzzles, sound held while they play, and no sign-in, payments or links out (the sites\' rules).',
    price: false,
    build: { workflow: 'portal.yml', what: 'Rebuilds every copy from the newest game and puts the zips on the public web-portal release (the game is free, so that is fine). It also runs by itself after every game change.', release: 'https://github.com/bltaylorjr/fantastical-logic-grid/releases/tag/web-portal' },
    limits: { title: 60, description: 1500, keywords: 10, keyword: 30 },
    defaults: {},
  },
  packs: {
    nav: 'Printable packs', title: 'Printable and pen-ready puzzle packs',
    intro: 'Themed packs of new puzzles as PDFs to print at home or write on with a pen tablet (Kindle Scribe, Kobo Elipsa, reMarkable, iPad). Each puzzle has room for notes and a blank record table, then the answer keys. Sold as a download on Payhip (free plan); Etsy only after your OK, because it charges fees.',
    price: true,
    build: { workflow: 'printable-pack.yml', what: 'Makes the print PDF, the pen-ready PDF (screen-sized pages, wide margins), a cover and preview pictures, and emails them to the game inbox. Nothing is published anywhere public.', inputs: ['theme', 'count', 'level', 'price'] },
    limits: { title: 140, description: 4000, keywords: 13, keyword: 20 },
    defaults: { price: 4.99 },
  },
  print: {
    nav: 'Wide print', title: 'Wide print: IngramSpark, Barnes & Noble Press, Lulu',
    intro: 'The paperbacks already made for KDP, printed and sold through other printers too, so bookstores and libraries can order them. Same interior; each printer gets a cover with its own spine width and barcode box.',
    price: true, isbn: true,
    build: { workflow: 'wide-print.yml', what: 'Remakes a KDP book (same stories, page for page) with each printer\'s padding and cover spine (IngramSpark, B&N Press) and emails the files to the game inbox. Nothing is published anywhere public. About 10 minutes a printer.', inputs: ['book', 'printer'] },
    limits: { title: 200, subtitle: 200, description: 4000, keywords: 7, keyword: 50 },
    defaults: { price: 12.99, author: 'Bobby Taylor' },
  },
  reddit: {
    nav: 'Reddit daily game', title: 'Reddit daily game',
    intro: 'The daily case as a game inside Reddit posts (a Devvit app). Each morning it posts that day\'s case to the game\'s subreddit; players solve it right in the post, and solve times show in the comments. Free to make and run.',
    price: false,
    build: { workflow: 'reddit-app.yml', what: 'Builds the Reddit app from the game\'s engine and, when DEVVIT_AUTH_TOKEN is set, uploads the new version to Reddit. Steps: reddit/README.md.' },
    limits: { title: 300, description: 500, keywords: 0, keyword: 0 },
    defaults: {},
  },
  msstore: {
    nav: 'Microsoft Store', title: 'Microsoft Store',
    intro: 'The game in the Microsoft Store on Windows. It is the website\'s web app, packaged by the free PWABuilder tool; Microsoft signs it for free and it updates itself when the website changes. Registration is free for individual developers.',
    price: true,
    build: { what: 'Nothing to build here: PWABuilder packages the live website. Steps below; the full guide is docs/MICROSOFT-STORE.md.' },
    limits: { title: 256, description: 10000, keywords: 7, keyword: 40 },
    defaults: { price: 0 },
  },
};

export const storesOf = (channel) => Object.entries(STORES).filter(([, s]) => s.channel === channel).map(([id, s]) => ({ id, ...s }));

// What one sale earns at this store (null: paid from adverts or funds, not per sale).
export function earning(storeId, price, extra = {}) {
  const s = STORES[storeId];
  if (!s?.earn) return null;
  const v = s.earn(Math.max(0, Number(price) || 0), extra);
  return Math.round(v * 100) / 100;
}

// Everything to fix before the listing goes into the store. Returns { problems: [text], ready }.
export function checkListing(channel, storeId, l = {}) {
  const c = CHANNELS[channel];
  const s = STORES[storeId];
  const problems = [];
  if (!c) return { problems: ['Unknown edition.'], ready: false };
  if (!s || s.channel !== channel) problems.push('Choose the store.');
  const lim = c.limits;
  const title = String(l.title || '').trim();
  if (title.length < 2) problems.push('Add a title.');
  if (title.length > lim.title) problems.push(`The title is ${title.length - lim.title} characters too long.`);
  if (lim.subtitle && String(l.subtitle || '').length > lim.subtitle) problems.push('The subtitle is too long.');
  const desc = String(l.description || '');
  if (desc.trim().length < 50) problems.push('Write a description of at least 50 characters.');
  if (desc.length > lim.description) problems.push(`The description is ${desc.length - lim.description} characters too long.`);
  const kws = (l.keywords || []).filter((k) => String(k).trim());
  if (lim.keywords && kws.length > lim.keywords) problems.push(`Use at most ${lim.keywords} keywords.`);
  kws.forEach((k, i) => { if (String(k).length > lim.keyword) problems.push(`Keyword ${i + 1} is over ${lim.keyword} characters.`); });
  const words = `${title} ${l.subtitle || ''} ${desc} ${kws.join(' ')}`.toLowerCase();
  for (const bad of ['bestseller', 'best seller', 'free', '#1', 'kindle', 'amazon']) {
    if (new RegExp(`(^|\\W)${bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`).test(words) && !(bad === 'free' && channel === 'portals')) problems.push(`Leave out "${bad}": stores refuse claims and other stores' names in listings.`);
  }
  if (c.price && storeId !== 'msstore' && !(Number(l.price) > 0)) problems.push('Set a price.');
  if (s?.paid && !l.ownerOk) problems.push(`${s.name} charges fees: tick "Bobby said yes to the fees" first.`);
  return { problems, ready: !problems.length };
}
