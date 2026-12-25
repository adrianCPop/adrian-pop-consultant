#!/bin/bash
# Copy Deckfin's data from the server to this Mac. Changes no Deckfin data.
#   deckfin-backup.sh            take a copy now
#   deckfin-backup.sh --install  also take one every day at 13:00, or when the Mac next wakes
set -euo pipefail
umask 077
host=${DECKFIN_HOST:-root@adrianpop.tech}
home=${DECKFIN_BACKUP:-$HOME/DeckfinBackup}
label=tech.adrianpop.deckfin-backup
keep=30
mkdir -p "$home/databases" "$home/files"
if [[ ${1:-} == --install ]];then
  plist=$HOME/Library/LaunchAgents/$label.plist
  mkdir -p "$(dirname "$plist")"
  cp "$0" "$home/deckfin-backup.sh"; chmod 700 "$home/deckfin-backup.sh"
  cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$label</string>
<key>ProgramArguments</key><array><string>/bin/bash</string><string>$home/deckfin-backup.sh</string></array>
<key>StartCalendarInterval</key><dict><key>Hour</key><integer>13</integer><key>Minute</key><integer>0</integer></dict>
<key>StandardOutPath</key><string>$home/last.log</string>
<key>StandardErrorPath</key><string>$home/last.log</string>
</dict></plist>
PLIST
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$plist"
  echo "Daily copy set up."
fi
failed(){ osascript -e 'display notification "The daily copy did not work. See DeckfinBackup/last.log." with title "Deckfin backup"' >/dev/null 2>&1 || true; }
trap 'rc=$?; rm -f "$home"/databases/.new-*; if (( rc ));then failed;fi; exit "$rc"' EXIT
connect=(ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=20)
new=$home/databases/.new-$$.sqlite3
# A consistent copy while Deckfin keeps running. It never sits in the service's memory.
"${connect[@]}" "$host" 'docker exec -i deckfin-cloud python -' > "$new" <<'PY'
import os,shutil,sqlite3,sys
os.umask(0o077)
db=os.environ["DECKFIN_DB"];tmp=db+".daily-copy"
def clear():
    for x in (tmp,tmp+"-wal",tmp+"-shm",tmp+"-journal"):
        if os.path.exists(x):os.remove(x)
clear()
try:
    src=sqlite3.connect("file:"+db+"?mode=ro",uri=True);dst=sqlite3.connect(tmp)
    src.backup(dst);dst.execute("PRAGMA journal_mode=DELETE");dst.close()
    with open(tmp,"rb") as f:shutil.copyfileobj(f,sys.stdout.buffer)
finally:clear()
PY
volume=$("${connect[@]}" "$host" "docker volume inspect -f '{{.Mountpoint}}' deckfin-cloud-data")
[[ "$volume" =~ ^/[A-Za-z0-9/_.-]+$ ]]
# Pictures never change, so only new ones travel. A picture removed in Deckfin stays here.
for part in photos logbook;do
  if "${connect[@]}" "$host" "test -d '$volume/$part'";then
    mkdir -p "$home/files/$part"
    rsync -a -e "${connect[*]}" "$host:$volume/$part/" "$home/files/$part/"
  fi
done
# A copy that cannot be opened is no copy.
python3 - "$new" "$home/files" <<'PY'
import sqlite3,sys
from pathlib import Path
c=sqlite3.connect("file:"+sys.argv[1]+"?mode=ro&immutable=1",uri=True);files=Path(sys.argv[2])
if c.execute("PRAGMA integrity_check").fetchone()!=("ok",):sys.exit("The database copy is damaged.")
n={t:c.execute("SELECT count(*) FROM "+t).fetchone()[0] for t in ("users","points","logbook","experience","photos","memories","trip_expenses","log_pages")}
if not n["users"]:sys.exit("The database copy is empty.")
# Photos of past trips came later: a database from before them has no such table.
have={name for (name,) in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
gone=[i for table,part in (("photos","photos"),("log_pages","logbook"),("trip_photos","logbook")) if table in have for (i,) in c.execute("SELECT id FROM "+table) if not (files/part/(i+".jpg")).is_file()]
if gone:sys.exit(f"{len(gone)} pictures are missing from the copy.")
print("Copied and checked: "+", ".join(f"{v:,} {k}" for k,v in n.items()))
PY
mv "$new" "$home/databases/deckfin-$(date +%Y-%m-%d).sqlite3"
# Keep the newest copies by date in the name.
find "$home/databases" -name 'deckfin-????-??-??.sqlite3' | sort -r | tail -n +$((keep+1)) | while IFS= read -r old;do rm -f -- "$old";done
echo "$(date '+%Y-%m-%d %H:%M') Done. $home"
