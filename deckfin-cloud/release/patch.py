"""Install only the three public UI resources ahead of the existing Cloud API proxy."""
from pathlib import Path
import re
import sys

CLOUD = re.compile(r'(?m)^[ \t]*location\s+\^~\s+/deckfin/cloud/\s*\{')
PATH = re.compile(r'/etc/nginx/(?:nginx\.conf|conf\.d/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.conf)')
# The map layers of the interface. The service sends the same list.
IMAGES = "img-src 'self' data: https://tile.openstreetmap.org https://t1.openseamap.org https://tiles.emodnet-bathymetry.eu https://ows.emodnet-bathymetry.eu;"
EARLIER = ("img-src 'self' data: https://tile.openstreetmap.org;",
           "img-src 'self' data: https://tile.openstreetmap.org https://t1.openseamap.org;")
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
        add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; {IMAGES} connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
    }}''')
    return source[:match.start()]+'    '+'\n    '.join(parts)+'\n'+source[match.start():]

def layers(source):
    """Update only image sources inside the three existing Deckfin UI locations."""
    matches=list(EXACT.finditer(source))
    if len(matches)!=3:
        raise SystemExit('Unexpected Cloud locations. No changes made.')
    for match in reversed(matches):
        a,b=match.end(),source.index('}',match.end())
        body=source[a:b]
        found=[p for p in (IMAGES,*EARLIER) if p in body]
        if '{' in body or 'root /opt/deckfin-ui;' not in body or len(found)!=1 or body.count('img-src')!=1:
            raise SystemExit('Unexpected Cloud image policy. No changes made.')
        source=source[:a]+body.replace(found[0],IMAGES)+source[b:]
    return source

VISITOR = """
        # Traefik in front names the visitor. The service limits failed sign-ins by it.
        set_real_ip_from 10.0.0.0/8;
        set_real_ip_from 172.16.0.0/12;
        set_real_ip_from 192.168.0.0/16;
        real_ip_header X-Forwarded-For;
        proxy_set_header X-Real-IP $remote_addr;"""

def visitor(source):
    """Pass the visitor's address on the Cloud API route, once. Everything else stays as it is."""
    matches=list(CLOUD.finditer(source))
    if len(matches)!=1:
        raise SystemExit('Cloud route is ambiguous. No changes made.')
    at=matches[0].end()
    body=source[at:].split('}',1)[0]
    # nginx drops inherited headers where a location sets its own, so add ours only where some are set.
    if 'X-Real-IP' in body or 'real_ip' in body or 'proxy_set_header Host' not in body:
        return source
    return source[:at]+VISITOR+source[at:]

if __name__=='__main__':
    if sys.argv[1:] == ['--detect']:
        print(detect(sys.stdin.read()))
    elif sys.argv[1]=="--layers":
        Path(sys.argv[3]).write_text(visitor(layers(Path(sys.argv[2]).read_text())))
    else:
        Path(sys.argv[2]).write_text(patched(Path(sys.argv[1]).read_text()))
