#!/bin/bash
set -euo pipefail
umask 077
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
# Identify the existing single app network, never modify the outer TLS proxy.
mapfile -t networks < <(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{println $k}}{{end}}' "$id" | sed '/^$/d')
(( ${#networks[@]} == 1 )) || { echo "Unusual frontend networking; manual integration needed."; exit 1; }
network=${networks[0]}
[[ "$network" != bridge && "$network" != host && "$network" != none ]]
docker exec "$id" test -f /etc/nginx/conf.d/default.conf
docker cp "$id:/etc/nginx/conf.d/default.conf" original-nginx.conf
python3 patch.py original-nginx.conf nginx.conf
backup=deckfin-activity-backup:${here##*.}
backup=${backup,,}
next=deckfin-activity:${backup#*:}
docker tag "$before" "$backup"
printf '%s\n' "$image" > image.ref
printf '%s\n' "$backup" > backup.ref
printf '%s\n' "$service" > service.ref
mkdir build
cp -R ui build/ui
cp nginx.conf build/nginx.conf
chmod 755 build/ui
chmod 644 build/ui/* build/nginx.conf
printf 'FROM %s\nCOPY ui/ /opt/deckfin-ui/\nCOPY nginx.conf /etc/nginx/conf.d/default.conf\n' "$backup" >build/Dockerfile
docker build --pull=false -q -t "$next" build
docker run --rm --network "$network" --entrypoint nginx "$next" -t
# Check resource paths, MIME types in an isolated candidate.
docker run --rm --network "$network" --entrypoint sh "$next" -ec '
 nginx
 for f in cloud.html cloud.css cloud.js; do
   route="$f"; if [ "$f" = cloud.html ]; then route=""; fi
   wget -S -O /tmp/asset "http://127.0.0.1/deckfin/cloud/$route" 2>/tmp/headers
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
echo "Rollback: bash $here/rollback.sh"
trap 'rc=$?; if (( rc )); then bash "$here/rollback.sh" --auto; fi; exit "$rc"' EXIT
docker tag "$next" "$image"
(cd /root && docker compose -f "$compose" up -d --no-deps --no-build --pull never --force-recreate "$service")
for f in cloud.html cloud.css cloud.js;do
  route=$f
  [[ $f != cloud.html ]] || route=''
  curl -fsS --retry 5 --retry-all-errors --max-time 15 "$base/cloud/$route?v=${here##*.}" | cmp - "ui/$f"
done
check_auth
curl -fsS --max-time 15 "$base/" | cmp - prior-landing.html
curl -fsS --max-time 15 https://adrianpop.tech/api/voyage -o /dev/null
[[ $(docker inspect -f '{{.Id}}' deckfin-cloud) = "$cloud_id" ]]
trap - EXIT
echo "Deckfin activity charts verified. Rollback: bash $here/rollback.sh"
