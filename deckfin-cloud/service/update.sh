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
bbf93a5f47e3e864b35710cea42f645566fb6e0f4d8ed7e8722bceca67147ff7  server.py
04ef2f66497b6d877bb773bef1f3ae9f35245137c1ece5a9dd067ed0b9ab04a4  adventures.py
f5d753b5b4cd8b577406c38bbf8cc081e19063ce73f76cbc11c08eb0f80c8b30  photos.py
e44db0ceb8c6ab8f51a4dbbd102de84073e77716a6826e547d05cd6e3b66e22d  passport.py
afaf91858bf8e6fab4fc1448bea922960b80ebb0b7b02d27228e54462a24d9d4  journal.py
2e83425d31f3ecdcd278548738ad002796b803185bf09d7da9d8d4ecb41e1d7b  ai.py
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
docker exec "$old" python -c '
import sqlite3,os,sys
src=sqlite3.connect("file:"+os.environ["DECKFIN_DB"]+"?mode=ro",uri=True)
dst=sqlite3.connect(":memory:")
src.backup(dst)
sys.stdout.buffer.write(dst.serialize())' > cloud.sqlite3
python3 - <<'PY'
import sqlite3
c=sqlite3.connect("file:cloud.sqlite3?mode=ro&immutable=1",uri=True)
if c.execute("PRAGMA integrity_check").fetchone()!=("ok",):raise SystemExit("Backup failed verification")
for table in ("users","points","devices","sessions","invites","logbook","shares","invite_crew","plans","adventure_members","memories","photos"):
 c.execute("SELECT 1 FROM "+table+" LIMIT 1")
PY
# Rehearse the migration on a copy of the real data. Every earlier row must survive.
docker run --rm -i --network none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m -e DECKFIN_DB=/tmp/copy.sqlite3 --entrypoint python "$image" -c '
import sys,sqlite3
open("/tmp/copy.sqlite3","wb").write(sys.stdin.buffer.read())
def rows():
 c=sqlite3.connect("/tmp/copy.sqlite3")
 return {t:c.execute("SELECT * FROM "+t+" ORDER BY rowid").fetchall() for t in ("users","points","devices","sessions","invites","logbook","shares","plans","invite_crew","adventures","adventure_members","adventure_links","memories","photos","comments","reactions")}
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
