#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ${1:-} != --auto ]];then exec 8>/root/.deckfin-release.lock;flock -n 8;fi
image=$(cat image.ref)
backup=$(cat backup.ref)
id=$(cat frontend.ref)
prev=$(docker image inspect -f '{{.Id}}' "$backup")
live=$(docker image inspect -f '{{.Id}}' "$image")
[[ "$live" == "$prev" || "$live" == "$(cat next.id)" ]] || { echo 'A newer frontend is tagged. Stopping rollback.';exit 1; }
[[ $(docker inspect -f '{{.Image}}' "$id") == "$(cat runtime.ref)" ]] || { echo 'Frontend container changed. Stopping rollback.';exit 1; }
conf=$(cat nginx-path.ref)
[[ "$conf" =~ ^/etc/nginx/(nginx\.conf|conf\.d/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.conf)$ ]] || exit 1
docker cp "$id:$conf" rollback-current.conf
if [[ -f upgrade ]]; then
  cmp -s rollback-current.conf original-nginx.conf || cmp rollback-current.conf nginx.conf
  for f in cloud.html cloud.js cloud.css; do
    docker cp "$id:/opt/deckfin-ui/$f" "rollback-$f"
    cmp -s "rollback-$f" "original/$f" || cmp "rollback-$f" "ui/$f"
  done
  for f in cloud.html cloud.js cloud.css; do
    tmp="/opt/deckfin-ui/.$f.${PWD##*.}"
    docker cp "original/$f" "$id:$tmp"
    docker exec "$id" mv "$tmp" "/opt/deckfin-ui/$f"
  done
fi
if ! cmp -s original-nginx.conf nginx.conf && cmp -s rollback-current.conf nginx.conf; then
  docker cp original-nginx.conf "$id:$conf.restore"
  docker exec "$id" mv "$conf.restore" "$conf"
elif ! cmp -s rollback-current.conf original-nginx.conf; then
  echo 'Unexpected nginx configuration. Stopping rollback.'
  exit 1
fi
if [[ "$live" != "$prev" ]]; then docker tag "$backup" "$image"; fi
if ! cmp -s original-nginx.conf nginx.conf; then
  docker exec "$id" nginx -t
  docker exec "$id" nginx -s reload
fi
# A reload signal is asynchronous. Keep the new files intact until the previous
# UI is serving again, including when a prior rollback is retried.
for f in cloud.html cloud.js cloud.css;do
  route=$f
  [[ $f != cloud.html ]] || route=''
  for attempt in 1 2 3 4 5; do
    if curl -fsS --max-time 12 "https://adrianpop.tech/deckfin/cloud/$route?rollback=${PWD##*.}-$attempt" | cmp -s - "original/$f"; then break; fi
    if [[ $attempt == 5 ]]; then echo "Rollback not verified for $f. UI files retained. Retry this rollback after checking nginx."; exit 1;fi
    sleep 1
  done
done
# Only move aside files added by this release. Keep them available for inspection.
if [[ -f ui-installed ]] && docker exec "$id" test -d /opt/deckfin-ui; then
  docker exec "$id" mv /opt/deckfin-ui "/opt/deckfin-ui.rollback-${PWD##*.}"
fi
echo 'Previous frontend restored. Cloud service unchanged.'
