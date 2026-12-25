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
4a7602f7f1cbe73b44aef7af9e22596550701ffffb8625616b1fcec00e90539e  server.py
e06401066983576c70d15cf443ba913b8cb69f796db255cc87712e874f8e3233  adventures.py
de7d9d1d770d5017e7081d436fb917ab2600d2572d0c7f8085c58606adf55dca  photos.py
980bb7a12f9a006a23dbd8ea84fcf1bf8d0ce88bc7da03a05555dab1f0fdce62  passport.py
a7b2f2eebc99f03c065e49bc83756c1c8416c7e34e18a20efcf8b89f4a5e10a1  journal.py
3354c8f49dee0ead8c1fcad9cd307d77e1267898062d04a46cab24e9b8e3db4f  ai.py
3a9cbd24e4a67005913f5d8fc48f6664324a29b6ab35ce8dbb1593a9608e78c9  weather.py
780226573a1d482c6c59691424f0793c9b65255e90ccf56c9a1c9394e7beaace  school.py
305b984365ff8936e7cfbb8c16b8c7dba72cd7bcaa930511ff857442dc89dc8a  school_access.py
a3d77937499b469f8fb30d3f2adc130e28ddd5ba355fdc1006a2f862db20a0c2  school_places.py
a88b74971606815393f3a1524d5a0d1c94de0db70efc643329e3a48413fb858c  school_record.py
2f4b3f030835770f746fc09c085e63abfb1f1e1c22f4930757858a3bf6d6435c  geocode.py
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
cp service/server.py service/adventures.py service/photos.py service/passport.py service/journal.py service/ai.py service/weather.py service/school.py service/school_access.py service/school_places.py service/school_record.py service/geocode.py cloud-build/
chmod 644 cloud-build/*.py
printf 'FROM deckfin-sharing-base:%s\nCOPY server.py adventures.py photos.py passport.py journal.py ai.py weather.py school.py school_access.py school_places.py school_record.py geocode.py /app/\n' "$tag" > cloud-build/Dockerfile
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
