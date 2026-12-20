"""Install only the three public UI resources ahead of the existing Cloud API proxy."""
from pathlib import Path
import re
import sys

CLOUD = re.compile(r'(?m)^[ \t]*location\s+\^~\s+/deckfin/cloud/\s*\{')
PATH = re.compile(r'/etc/nginx/(?:nginx\.conf|conf\.d/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.conf)')
EXACT = re.compile(r'(?m)^[ \t]*location\s+=\s+/deckfin/cloud/(?:cloud\.(?:css|js))?\s*\{')

def detect(dump):
    # nginx -T lists active files. Never print the configuration or its directives.
    sections=re.split(r'(?m)^# configuration file ([^\r\n]+):\r?$',dump)
    matches=[path for path,body in zip(sections[1::2],sections[2::2]) if CLOUD.search(body)]
    if len(matches)!=1 or not PATH.fullmatch(matches[0]):
        raise SystemExit(f'Expected a unique active Deckfin Cloud route in nginx.conf or conf.d. Found {len(matches)} matching files. No changes made.')
    return matches[0]

def patched(source):
    matches=list(CLOUD.finditer(source))
    if len(matches)!=1 or '/opt/deckfin-ui' in source or EXACT.search(source):
        raise SystemExit('Cloud route is ambiguous or already customized. No changes made.')
    match=matches[0]
    # Only add exact static URLs in front of an existing proxy. Leave its
    # upstream, API, redirect and authenticated simulator routes byte-for-byte intact.
    body=source[match.end():].split('}',1)[0]
    body=re.sub(r'(?m)#.*$', '', body)
    if (not re.search(r'(?:^|;)\s*proxy_pass\s+[^;]+;',body)
        or '{' in body or re.search(r'(?:^|;)\s*(?:auth_\w+|allow|deny|satisfy|include|return|rewrite|internal)\b',body)):
        raise SystemExit('Cloud prefix has custom access or routing rules. No changes made.')
    parts=[]
    for path,filename in (('', 'cloud.html'),('cloud.css','cloud.css'),('cloud.js','cloud.js')):
        parts.append(f'''location = /deckfin/cloud/{path} {{
        root /opt/deckfin-ui;
        try_files /{filename} =404;
        add_header Cache-Control "no-store" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-Frame-Options "DENY" always;
        add_header Referrer-Policy "no-referrer" always;
        add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
    }}''')
    return source[:match.start()]+'    '+'\n    '.join(parts)+'\n'+source[match.start():]

if __name__=='__main__':
    if sys.argv[1:] == ['--detect']:
        print(detect(sys.stdin.read()))
    else:
        Path(sys.argv[2]).write_text(patched(Path(sys.argv[1]).read_text()))
