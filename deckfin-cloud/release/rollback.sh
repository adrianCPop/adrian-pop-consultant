#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ${1:-} != --auto ]];then exec 8>/root/.deckfin-release.lock;flock -n 8;fi
image=$(cat image.ref)
backup=$(cat backup.ref)
service=$(cat service.ref)
prev=$(docker image inspect -f '{{.Id}}' "$backup")
live=$(docker image inspect -f '{{.Id}}' "$image")
if [[ "$live" != "$prev" ]];then
  [[ "$live" == "$(cat next.id)" ]] || { echo 'Unexpected newer release. Refusing rollback.';exit 1; }
  docker tag "$backup" "$image"
fi
(cd /root && docker compose -f /root/docker-compose.yml up -d --no-deps --no-build --pull never --force-recreate "$service")
echo 'Previous frontend restored. Cloud service unchanged.'
