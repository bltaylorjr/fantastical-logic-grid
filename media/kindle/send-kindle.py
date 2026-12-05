"""Emails built files to the owner inbox as attachments, from the game's Gmail.
Used by .github/workflows/kindle-book.yml (and the wide ebook builds): the
repository is public, so built books are never uploaded as Action artifacts
or releases. They go to the owner by email instead.

    python3 -I media/kindle/send-kindle.py --subject "..." --body-file notes.md file1 file2 ...

Needs: GMAIL_USER, GMAIL_APP_PASSWORD; OWNER_TO (defaults to GMAIL_USER).
Prints only the subject and file names. Python standard library only.
"""
import argparse
import mimetypes
import os
import smtplib
import ssl
import sys
from email.message import EmailMessage

TYPES = {'.epub': 'application/epub+zip', '.jpg': 'image/jpeg', '.html': 'text/html', '.json': 'application/json', '.md': 'text/markdown', '.pdf': 'application/pdf', '.zip': 'application/zip'}
LIMIT = 24 * 1024 * 1024  # Gmail takes 25 MB in all


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--subject', required=True)
    ap.add_argument('--body-file', required=True)
    ap.add_argument('files', nargs='+')
    a = ap.parse_args()
    user = os.environ.get('GMAIL_USER', '').strip()
    password = ''.join(os.environ.get('GMAIL_APP_PASSWORD', '').split())
    to = os.environ.get('OWNER_TO', '').strip() or user
    if not user or not password:
        sys.exit('Missing the GMAIL_USER or GMAIL_APP_PASSWORD secret.')
    with open(a.body_file, encoding='utf-8') as f:
        body = f.read()
    msg = EmailMessage()
    msg['From'] = f'The Logic Grid <{user}>'
    msg['To'] = to
    msg['Subject'] = a.subject
    msg.set_content(body)
    total = 0
    for path in a.files:
        size = os.path.getsize(path)
        total += size
        if total > LIMIT:
            sys.exit(f'The attachments are over 24 MB at {os.path.basename(path)}.')
        kind = TYPES.get(os.path.splitext(path)[1].lower()) or mimetypes.guess_type(path)[0] or 'application/octet-stream'
        main_type, sub_type = kind.split('/', 1)
        with open(path, 'rb') as f:
            msg.add_attachment(f.read(), maintype=main_type, subtype=sub_type, filename=os.path.basename(path))
    try:
        with smtplib.SMTP_SSL('smtp.gmail.com', 465, context=ssl.create_default_context(), timeout=120) as smtp:
            smtp.login(user, password)
            smtp.send_message(msg)
    except smtplib.SMTPAuthenticationError:
        sys.exit('Gmail refused the sign-in. Check the GMAIL_USER and GMAIL_APP_PASSWORD secrets.')
    print(f'Sent: {a.subject} ({", ".join(os.path.basename(p) for p in a.files)})')


if __name__ == '__main__':
    main()
