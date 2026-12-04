// Kindle ebook money math, shared by admin > Kindle editions (kindle.js) and
// the Kindle book maker (media/kindle/make-kindle.mjs). Plain functions, no DOM.
//
// KDP's rules for ebooks sold on Amazon.com (KDP help, "Digital Book Pricing
// Page" and "eBook Royalties", checked 2026-12-04):
//   - 70% royalty for list prices from $2.99 to $9.99 (and at least 20% below
//     any print edition of the same book), minus a delivery cost of $0.15 per
//     megabyte of the converted file;
//   - 35% outside that band, with no delivery cost;
//   - Kindle Unlimited (KDP Select only) pays per page read (KENP) from a
//     monthly fund; the rate moves each month, so it is an input here.
// KENP pages are counted by Amazon after upload. The estimate here uses about
// 1,800 characters of text per KENP page (a rule of thumb, not KDP's formula).
export const EBOOK = {
  min70: 2.99, max70: 9.99, deliveryPerMB: 0.15, minPrice: 0.99, maxPrice: 200,
  kenpRate: 0.0045, charsPerKenp: 1800, checked: '2026-12-04',
};

const round2 = (n) => Math.round(n * 100) / 100;

// One sale at this list price: { rate, delivery, amount, note }.
export function ebookRoyalty({ price, megabytes = 1, printPrice = 0, plan } = {}) {
  const p = Number(price) || 0;
  const mb = Math.max(0.01, Number(megabytes) || 0);
  const in70 = p >= EBOOK.min70 && p <= EBOOK.max70 && (!printPrice || p <= printPrice * 0.8);
  const rate = plan === 35 || !in70 ? 35 : 70;
  const delivery = rate === 70 ? round2(Math.max(0.01, mb * EBOOK.deliveryPerMB)) : 0;
  const amount = round2(rate === 70 ? 0.7 * (p - delivery) : 0.35 * p);
  let note = '';
  if (p < EBOOK.minPrice) note = `KDP's lowest ebook price is $${EBOOK.minPrice}.`;
  else if (!in70 && plan !== 35) note = p < EBOOK.min70 ? `Below $${EBOOK.min70} only the 35% royalty is offered.` : p > EBOOK.max70 ? `Above $${EBOOK.max70} only the 35% royalty is offered.` : 'The 70% royalty needs the ebook at least 20% below the paperback.';
  return { rate, delivery, amount: Math.max(0, amount), note };
}

// Kindle Unlimited: KENP pages and what one full read-through pays.
export function kuEstimate({ chars = 0, kenp = 0, rate = EBOOK.kenpRate } = {}) {
  const pages = Math.max(1, Math.round(kenp || chars / EBOOK.charsPerKenp));
  return { kenp: pages, rate, fullRead: round2(pages * rate) };
}

// A month: copies sold, KU pages read (in pages, not borrows).
export function monthEstimate({ price, megabytes, sales = 0, kuPages = 0, rate = EBOOK.kenpRate, printPrice = 0 } = {}) {
  const r = ebookRoyalty({ price, megabytes, printPrice });
  const fromSales = round2(r.amount * (Number(sales) || 0));
  const fromKu = round2((Number(kuPages) || 0) * rate);
  return { perSale: r.amount, rate: r.rate, fromSales, fromKu, total: round2(fromSales + fromKu) };
}
