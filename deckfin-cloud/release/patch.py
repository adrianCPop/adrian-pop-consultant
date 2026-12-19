"""Install only the three public UI resources ahead of the existing Cloud API proxy."""
from pathlib import Path
import sys
def patched(source):
    anchor='location ^~ /deckfin/cloud/ {'
    if (source.count(anchor)!=1 or 'proxy_pass http://deckfin-cloud:8080;' not in source
        or '/opt/deckfin-ui' in source or 'location = /deckfin/cloud/' in source):
        raise SystemExit('Unexpected Cloud configuration. No changes made.')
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
    return source.replace(anchor,'\n    '.join(parts+[anchor]))
if __name__=='__main__':
    Path(sys.argv[2]).write_text(patched(Path(sys.argv[1]).read_text()))
