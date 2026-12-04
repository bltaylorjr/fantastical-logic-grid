#!/usr/bin/env python3
"""Email built edition files (packs, wide print, wide ebooks) to the game inbox.

The repository is public, so paid editions are never put on a release or an
Actions artifact: the build emails them and the runner deletes them.

  python3 media/editions/email-files.py --subject "..." --body-file body.txt file1 file2 ...

Needs GMAIL_USER and GMAIL_APP_PASSWORD; sends to OWNER_TO (defaults to
GMAIL_USER, the game inbox). Gmail takes up to 25 MB a message, so files are
split across as many emails as needed (one file over 24 MB stops the run).
"""
import argparse
import mimetypes
import os
import smtplib
import sys
from email.message import EmailMessage

LIMIT = 24 * 1024 * 1024


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--subject', required=True)
    ap.add_argument('--body-file')
    ap.add_argument('files', nargs='+')
    a = ap.parse_args()
    user = os.environ.get('GMAIL_USER', '').strip()
    password = ''.join(os.environ.get('GMAIL_APP_PASSWORD', '').split())
    to = os.environ.get('OWNER_TO', '').strip() or user
    if not user or not password:
        sys.exit('GMAIL_USER and GMAIL_APP_PASSWORD are needed (Connections and setup > Email).')
    body = open(a.body_file, encoding='utf-8').read() if a.body_file else ''
    groups, cur, size = [], [], 0
    for f in a.files:
        n = os.path.getsize(f)
        if n > LIMIT:
            sys.exit(f'{os.path.basename(f)} is {n // 1048576} MB, over the email limit.')
        if cur and size + n > LIMIT:
            groups.append(cur)
            cur, size = [], 0
        cur.append(f)
        size += n
    if cur:
        groups.append(cur)
    with smtplib.SMTP_SSL('smtp.gmail.com', 465, timeout=120) as s:
        s.login(user, password)
        for i, g in enumerate(groups):
            m = EmailMessage()
            m['From'] = user
            m['To'] = to
            m['Subject'] = a.subject + (f' ({i + 1} of {len(groups)})' if len(groups) > 1 else '')
            m.set_content(body + '\n\nAttached: ' + ', '.join(os.path.basename(f) for f in g))
            for f in g:
                kind = (mimetypes.guess_type(f)[0] or 'application/octet-stream').split('/')
                with open(f, 'rb') as fh:
                    m.add_attachment(fh.read(), maintype=kind[0], subtype=kind[1], filename=os.path.basename(f))
            s.send_message(m)
    print(f'Sent {len(a.files)} files in {len(groups)} email(s).')


if __name__ == '__main__':
    main()
