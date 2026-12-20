#!/bin/bash
set -euo pipefail
umask 077
trap 'echo "Release check failed at line $LINENO" >&2' ERR
cd "$(dirname "$0")"
here=$PWD
src=/root/APT/adrian-pop-consultant/frontend/public/deckfin
web=/usr/share/nginx/html/deckfin
compose=/root/docker-compose.yml
exec 8>/root/.deckfin-release.lock
flock -n 8
sha256sum -c SHA256SUMS
test -d "$src" && test -f "$compose"
mapfile -t ids < <(docker ps -q --filter "label=com.docker.compose.project.config_files=$compose" --filter "ancestor=adrian-pop-consultant-frontend")
if (( ! ${#ids[@]} )); then mapfile -t ids < <(docker ps -q --filter "label=com.docker.compose.project.config_files=$compose" --filter name=portfolio-frontend); fi
(( ${#ids[@]} == 1 )) || { echo "Expected exactly one production frontend; stopping."; exit 1; }
id=${ids[0]}
service=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$id")
image=$(docker inspect -f '{{.Config.Image}}' "$id")
before=$(docker inspect -f '{{.Image}}' "$id")
[[ "$service" =~ ^[a-zA-Z0-9._-]*frontend[a-zA-Z0-9._-]*$ && "$image" =~ ^[a-zA-Z0-9./_-]*frontend(:[a-zA-Z0-9._-]+)?$ ]]
[[ $(docker image inspect -f '{{.Id}}' "$image") = "$before" ]]
docker cp "$id:$web/index.html" prior-landing.html
base=https://adrianpop.tech/deckfin
check_auth() {
  test "$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' "$base/cloud/api/trips")" = 401
  test "$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' "$base/voyage.html")" = 303
}
cloud_id=$(docker inspect -f '{{.Id}}' deckfin-cloud)
check_auth
mkdir original
for f in cloud.html cloud.js cloud.css;do
  route=$f
  [[ $f != cloud.html ]] || route=''
  curl -fsS --max-time 20 "$base/cloud/$route" > "original/$f"
  if cmp -s "ui/$f" "original/$f";then echo 'Already updated or partial release. Stopping.'; exit 1;fi
done
(cd original && sha256sum -c ../expected.sha)
curl -fsS --max-time 20 https://adrianpop.tech/api/voyage -o /dev/null
# Keep the existing container and every network endpoint. No Compose recreation.
echo 'Checking the running frontend and its mounted paths'
conf=$(docker exec "$id" nginx -T | python3 patch.py --detect)
printf '%s\n' "$conf" > nginx-path.ref
echo "Active Deckfin configuration: $conf"
[[ $(docker inspect -f '{{.HostConfig.ReadonlyRootfs}}' "$id") == false ]] || { echo 'Read-only frontend. No changes applied.';exit 1; }
docker inspect -f '{{json .Mounts}}' "$id" | python3 -c '
import json,sys
for mount in json.load(sys.stdin):
    root=mount["Destination"].rstrip("/")
    for path in (sys.argv[1],"/opt/deckfin-ui"):
        if path==root or path.startswith(root+"/") or root.startswith(path+"/"):
            sys.exit("Frontend has a managed mount at the update path. No changes applied.")
' "$conf"
docker exec "$id" test -f "$conf"
docker exec "$id" test ! -e /opt/deckfin-ui || { echo 'Existing UI directory found. No changes applied.';exit 1; }
docker exec "$id" nginx -t
docker cp "$id:$conf" original-nginx.conf
chmod 644 original-nginx.conf
python3 patch.py original-nginx.conf nginx.conf
backup=deckfin-activity-backup:${here##*.}
backup=${backup,,}
next=deckfin-activity:${backup#*:}
docker tag "$before" "$backup"
printf '%s\n' "$image" > image.ref
printf '%s\n' "$backup" > backup.ref
printf '%s\n' "$id" > frontend.ref
mkdir build
cp -R ui build/ui
cp nginx.conf build/nginx.conf
chmod 755 build/ui
chmod 644 build/ui/* build/nginx.conf
printf 'FROM %s\nCOPY ui/ /opt/deckfin-ui/\nCOPY nginx.conf %s\n' "$backup" "$conf" >build/Dockerfile
docker build --pull=false -q -t "$next" build
# Test static routing in a networkless container. Upstream names resolve to
# loopback only in this test. The live nginx test uses the real Docker DNS.
echo 'Checking the candidate image in isolation'
docker run --rm --network none --add-host deckfin-cloud:127.0.0.1 --add-host portfolio-backend:127.0.0.1 --entrypoint sh "$next" -ec '
 nginx -t
 nginx
 for f in cloud.html cloud.css cloud.js; do
   route="$f"; if [ "$f" = cloud.html ]; then route=""; fi
   wget -S -O /tmp/asset "http://127.0.0.1/deckfin/cloud/$route" 2>/tmp/headers || { echo "Candidate request failed for $f"; exit 1; }
   cmp /tmp/asset "/opt/deckfin-ui/$f"
   case "$f" in
      cloud.html) grep -qi "Content-Type: text/html" /tmp/headers;;
      cloud.js) grep -Eqi "Content-Type: (application|text)/javascript" /tmp/headers;;
      cloud.css) grep -qi "Content-Type: text/css" /tmp/headers;;
   esac
 done
 nginx -s quit
'
docker image inspect -f '{{.Id}}' "$next" > next.id
[[ $(docker image inspect -f '{{.Id}}' "$image") = "$before" ]]
docker cp "$id:$conf" current.conf
cmp original-nginx.conf current.conf
echo "Rollback: bash $here/rollback.sh"
trap 'rc=$?; if (( rc )); then bash "$here/rollback.sh" --auto; fi; exit "$rc"' EXIT
echo 'Updating only the Cloud UI and gracefully reloading nginx'
docker cp build/ui "$id:/opt/deckfin-ui"
touch ui-installed
docker cp build/nginx.conf "$id:$conf.pending"
docker exec "$id" mv "$conf.pending" "$conf"
docker exec "$id" nginx -t
docker exec "$id" nginx -s reload
# Keep the same frontend image tag ready for later container recreation.
docker tag "$next" "$image"
for f in cloud.html cloud.css cloud.js;do
  route=$f
  [[ $f != cloud.html ]] || route=''
  for attempt in 1 2 3 4 5; do
    if curl -fsS --max-time 15 "$base/cloud/$route?v=${here##*.}-$attempt" | cmp -s - "ui/$f"; then break; fi
    if [[ $attempt == 5 ]]; then echo "Public verification failed for $f"; exit 1;fi
    sleep 1
  done
done
check_auth
curl -fsS --max-time 15 "$base/" | cmp - prior-landing.html
curl -fsS --max-time 15 https://adrianpop.tech/api/voyage -o /dev/null
[[ $(docker inspect -f '{{.Id}}' deckfin-cloud) = "$cloud_id" ]]
trap - EXIT
echo "Deckfin activity charts verified. Rollback: bash $here/rollback.sh"
