#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
exec 8>/root/.deckfin-release.lock
flock -n 8
sha256sum -c SHA256SUMS
test ! -e cloud.ref
name=deckfin-cloud
front=root-portfolio-frontend-1
old=$(docker inspect -f '{{.Id}}' "$name")
tag=${PWD##*.}
tag=${tag,,}
previous="deckfin-previous-$tag"
image="deckfin-sharing:$tag"
docker exec -i "$old" sh -c 'cd /app && sha256sum -c -' <<'SUMS'
a74b6ec6a1f08f75cb0fbbc1c61a02ac5a8b573f9ad9d792bfc5fa3b315c46c4  server.py
a5cb0295d9b561d227959b27c6c852992320b1a043c681167d8bd2997a1b0c81  adventures.py
9e3d52e045a3606549d077369e51ed45d8b2edf22b8df57de56a122187f098e8  photos.py
8b7bfa851c3285cb18204ad4cc2f07c0289dd5f50a9ce0a04b1499d8161aeb16  passport.py
afaf91858bf8e6fab4fc1448bea922960b80ebb0b7b02d27228e54462a24d9d4  journal.py
3354c8f49dee0ead8c1fcad9cd307d77e1267898062d04a46cab24e9b8e3db4f  ai.py
3a9cbd24e4a67005913f5d8fc48f6664324a29b6ab35ce8dbb1593a9608e78c9  weather.py
SUMS
docker exec "$front" nginx -t
docker exec -i "$front" sh -c 'cd /opt/deckfin-ui && sha256sum -c -' <activity.sha
# Refuse to replace an unknown runtime. No environment values are logged.
base=$(docker inspect -f '{{.Image}}' "$old")
network=$(docker inspect "$old" | python3 -c '
import json,sys
c=json.load(sys.stdin)[0]; h=c["HostConfig"]; cfg=c["Config"]
net=list(c["NetworkSettings"]["Networks"])
m=c["Mounts"]
if not (c["State"]["Running"] and len(net)==1 and len(m)==1 and m[0].get("Name")=="deckfin-cloud-data" and m[0]["Destination"]=="/data" and m[0]["RW"] and cfg["User"]=="10001:10001" and cfg["Cmd"]==["python","server.py"] and not cfg["Entrypoint"] and not h["PortBindings"] and h["ReadonlyRootfs"] and h["RestartPolicy"]["Name"]=="unless-stopped"):
 sys.exit("Unexpected Cloud runtime. Stopping before migration.")
print(net[0])')
[[ $(docker inspect -f '{{json .Config.Env}}' "$old") == "$(docker image inspect -f '{{json .Config.Env}}' "$base")" ]]
docker tag "$base" "deckfin-sharing-base:$tag"
mkdir cloud-build
cp service/server.py service/adventures.py service/photos.py service/passport.py service/journal.py service/ai.py service/weather.py cloud-build/
chmod 644 cloud-build/*.py
printf 'FROM deckfin-sharing-base:%s\nCOPY server.py adventures.py photos.py passport.py journal.py ai.py weather.py /app/\n' "$tag" > cloud-build/Dockerfile
docker build --pull=false -q -t "$image" cloud-build
docker run --rm --network none -e DECKFIN_DB=/tmp/test.sqlite3 --entrypoint python "$image" -c 'import server;server.init();server.init()'
docker image inspect -f '{{.Id}}' "$image" > cloud-image.ref
printf '%s\n' "$old" > cloud.ref
docker inspect -f '{{.Id}}' "$front" > proxy.ref
printf '%s\n' "$previous" > previous.ref
# Online, consistent backup including the WAL. Keep it only inside this root-private release.
# It goes through a private file, not the memory the live service needs.
docker exec "$old" python -c '
import sqlite3,os,shutil,sys
os.umask(0o077)
db=os.environ["DECKFIN_DB"];tmp=db+".release-copy"
if os.path.exists(tmp):os.remove(tmp)
try:
 src=sqlite3.connect("file:"+db+"?mode=ro",uri=True);dst=sqlite3.connect(tmp)
 src.backup(dst);dst.execute("PRAGMA journal_mode=DELETE");dst.close()
 with open(tmp,"rb") as f:shutil.copyfileobj(f,sys.stdout.buffer)
finally:
 for x in (tmp,tmp+"-wal",tmp+"-shm",tmp+"-journal"):
  if os.path.exists(x):os.remove(x)' > cloud.sqlite3
python3 - <<'PY'
import sqlite3
c=sqlite3.connect("file:cloud.sqlite3?mode=ro&immutable=1",uri=True)
if c.execute("PRAGMA integrity_check").fetchone()!=("ok",):raise SystemExit("Backup failed verification")
for table in ("users","points","devices","sessions","invites","logbook","shares","invite_crew","plans","adventure_members","memories","photos"):
 c.execute("SELECT 1 FROM "+table+" LIMIT 1")
PY
# Rehearse the migration on a copy of the real data. Every earlier row must survive.
docker run --rm -i --network none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m -e DECKFIN_DB=/tmp/copy.sqlite3 --entrypoint python "$image" -c '
import sys,sqlite3,shutil,hashlib
with open("/tmp/copy.sqlite3","wb") as f:shutil.copyfileobj(sys.stdin.buffer,f)
c=sqlite3.connect("/tmp/copy.sqlite3")
# Every table there is, by the columns it has now. A later table or column is no change.
tables={t:",".join(chr(34)+x[1]+chr(34) for x in c.execute("PRAGMA table_info("+chr(34)+t+chr(34)+")")) for (t,) in c.execute("SELECT name FROM sqlite_master WHERE type=\"table\" AND name NOT LIKE \"sqlite_%\"").fetchall()}
c.close()
def rows():
 c=sqlite3.connect("/tmp/copy.sqlite3");out={}
 for t,columns in tables.items():
  h=hashlib.sha256();n=0
  for r in c.execute("SELECT "+columns+" FROM "+chr(34)+t+chr(34)+" ORDER BY "+columns):h.update(repr(r).encode());n+=1
  out[t]=(n,h.hexdigest())
 c.close();return out
before=rows()
import server
server.init();server.init()
if rows()!=before:sys.exit("Migration rehearsal changed existing data")
if sqlite3.connect("/tmp/copy.sqlite3").execute("PRAGMA integrity_check").fetchone()!=("ok",):sys.exit("Migration rehearsal failed")
print("Migration rehearsal passed on a copy of the live database")' < cloud.sqlite3
echo "Verified private database backup at $PWD/cloud.sqlite3"
echo "Rollback: bash $PWD/service/restore.sh"
[[ "$(docker inspect -f '{{.Id}}' "$name")" == "$old" ]]
trap 'rc=$?; if (( rc )); then bash service/restore.sh --auto || echo "Check rollback before retrying." >&2; fi; exit "$rc"' EXIT
docker update --restart=no "$old" >/dev/null
docker stop "$old" >/dev/null
docker rename "$old" "$previous"
docker run -d --name "$name" --restart unless-stopped --network "$network" --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m --cap-drop ALL --security-opt no-new-privileges --memory 512m --pids-limit 128 -v deckfin-cloud-data:/data "$image" > cloud-next.ref
for n in {1..15};do
  if docker exec "$name" python -c 'import urllib.request;urllib.request.urlopen("http://127.0.0.1:8080/deckfin/cloud/",timeout=3)' 2>/dev/null;then break;fi
  [[ "$n" != 15 ]] || exit 1
  sleep 1
done
docker exec "$front" nginx -t
docker exec "$front" nginx -s reload
for n in {1..12}; do
  if [[ $(curl -sS --max-time 8 -o /dev/null -w '%{http_code}' https://adrianpop.tech/deckfin/cloud/api/logbook) == 401 ]];then break;fi
  [[ "$n" != 12 ]] || exit 1
  sleep 1
done
bash publish.sh
touch published
trap - EXIT
echo "Deckfin Cloud updated. No access granted automatically. Rollback: bash $PWD/service/restore.sh"
