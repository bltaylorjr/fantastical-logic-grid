// Printers other than Amazon KDP, for the wide print edition (admin > Editions >
// Wide print). The book makers (media/casebook, media/christmas-book) read
// FLG_PRINTER (kdp, the default; ingram; bn) and make that printer's files:
// the same interior, padded the way the printer wants, and a cover with its
// spine width. FLG_SPINE_IN sets the spine by hand (from the printer's own
// cover template, which is always the final word).
//
// Lulu is not offered: its inside margin for 151 to 400 pages is 1 inch, wider
// than these books' 0.75 inch, so it would need a new layout.
import { execFileSync } from 'node:child_process';

export const PRINTERS = {
  kdp: { name: 'Amazon KDP', spinePerPage: 0.002252, evenLastBlank: false, calculator: 'https://kdp.amazon.com/cover-calculator' },
  // White 50 lb paper; IngramSpark wants an even page count with the last page blank.
  ingram: { name: 'IngramSpark', spinePerPage: 0.002252, evenLastBlank: true, calculator: 'https://myaccount.ingramspark.com/Portal/Tools/CoverTemplateGenerator' },
  bn: { name: 'Barnes & Noble Press', spinePerPage: 0.002252, evenLastBlank: false, calculator: 'https://press.barnesandnoble.com' },
};

export function printerFromEnv(env = process.env) {
  const id = String(env.FLG_PRINTER || 'kdp').toLowerCase();
  const p = PRINTERS[id];
  if (!p) throw new Error(`FLG_PRINTER is one of ${Object.keys(PRINTERS).join(', ')}.`);
  const spineIn = Number(env.FLG_SPINE_IN) || 0;
  return { id, ...p, spineIn, suffix: id === 'kdp' ? '' : `-${id}` };
}

// Blank pages the printer needs at the end: IngramSpark wants an even count
// ending on a blank page, so an odd book gets one and an even book two.
export const blanksFor = (printer, pages) => (printer.evenLastBlank ? (pages % 2 ? 1 : 2) : 0);

// Adds those blank pages to the PDF (pypdf, free). Returns the new page count.
export function padPdf(file, printer, pages) {
  const n = blanksFor(printer, pages);
  if (!n) return pages;
  execFileSync('python3', ['-c', `import sys
from pypdf import PdfReader, PdfWriter
r = PdfReader(sys.argv[1]); w = PdfWriter()
for p in r.pages: w.add_page(p)
box = r.pages[0].mediabox
for _ in range(int(sys.argv[2])): w.add_blank_page(width=float(box.width), height=float(box.height))
w.write(sys.argv[1])`, file, String(n)]);
  return pages + n;
}

export const spineFor = (printer, pages) => (printer.spineIn > 0 ? printer.spineIn : Math.round(pages * printer.spinePerPage * 10000) / 10000);
