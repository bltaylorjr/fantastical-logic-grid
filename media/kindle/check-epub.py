"""Checks an EPUB made by media/kindle/epub.mjs before it goes to a store.

    python3 -I media/kindle/check-epub.py book.epub

- mimetype is the first entry, stored (not compressed), exactly
  "application/epub+zip";
- every XHTML, OPF, NCX and XML file is well-formed XML;
- every file in the manifest is in the zip, and the spine names manifest items;
- every in-book link (href="file.xhtml#id" or "#id") lands on a real id;
- no scripts, forms or remote images (Kindle ignores them; stores reject some).
Exits 1 with a list of problems. Python standard library only.
"""
import re
import sys
import zipfile
import xml.dom.minidom as minidom

path = sys.argv[1]
problems = []
z = zipfile.ZipFile(path)
first = z.infolist()[0]
if first.filename != 'mimetype' or first.compress_type != zipfile.ZIP_STORED or z.read('mimetype') != b'application/epub+zip':
    problems.append('mimetype must be the first file, stored, reading application/epub+zip')
ids, links = {}, []
for name in z.namelist():
    if not name.endswith(('.xhtml', '.opf', '.ncx', '.xml')):
        continue
    text = z.read(name).decode('utf-8')
    try:
        minidom.parseString(text.encode('utf-8'))
    except Exception as e:  # noqa: BLE001
        problems.append(f'{name}: not well-formed XML ({e})')
        continue
    if name.endswith('.xhtml'):
        base = name.rsplit('/', 1)[-1]
        ids[base] = set(re.findall(r'\bid="([^"]+)"', text))
        links += [(base, h) for h in re.findall(r'\bhref="([^"]+)"', text)]
        if re.search(r'<(script|form|input|iframe)\b', text):
            problems.append(f'{name}: has a script, form or frame')
        if re.search(r'<img[^>]+src="https?:', text):
            problems.append(f'{name}: has a remote image')
opf = next(n for n in z.namelist() if n.endswith('.opf'))
opf_text = z.read(opf).decode('utf-8')
folder = opf.rsplit('/', 1)[0] + '/' if '/' in opf else ''
manifest = dict(re.findall(r'<item id="([^"]+)" href="([^"]+)"', opf_text))
for item_id, href in manifest.items():
    if folder + href not in z.namelist():
        problems.append(f'manifest item {item_id} ({href}) is missing from the zip')
for ref in re.findall(r'<itemref idref="([^"]+)"', opf_text):
    if ref not in manifest:
        problems.append(f'spine names {ref}, which is not in the manifest')
broken = 0
for src, href in links:
    if href.startswith(('http://', 'https://', 'mailto:')) or href.endswith('.css'):
        continue
    target, _, frag = href.partition('#')
    target = target or src
    if target not in ids or (frag and frag not in ids[target]):
        broken += 1
        if broken <= 10:
            problems.append(f'{src}: link {href} goes nowhere')
if broken > 10:
    problems.append(f'... and {broken - 10} more broken links')
print(f'{path}: {len(ids)} pages, {len(links)} links, {z.fp.seek(0, 2) / 1048576:.2f} MB')
if problems:
    print('\n'.join(problems))
    sys.exit(1)
print('EPUB check passed.')
