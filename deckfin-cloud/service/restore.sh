#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
if [[ ${1:-} != --auto ]];then exec 8>/root/.deckfin-release.lock;flock -n 8;fi
old=$(cat cloud.ref)
front=$(cat proxy.ref)
now=$(docker inspect -f '{{.Id}}' root-portfolio-frontend-1)
if [[ "$now" != "$front" ]];then
  # The website was rebuilt since. Its interface stays; the service can still go back.
  echo 'The website container changed since this release. Restoring the service only.'
  front=$now;moved=1
fi
[[ "$(docker inspect -f '{{.Id}}' "$old")" == "$old" ]]
active=$(docker inspect -f '{{.Id}}' deckfin-cloud 2>/dev/null || true)
if [[ -n "$active" && "$active" != "$old" ]];then
  [[ "$(docker inspect -f '{{.Image}}' "$active")" == "$(cat cloud-image.ref)" ]]
  if [[ -s cloud-next.ref ]];then [[ "$active" == "$(cat cloud-next.ref)" ]];fi
fi
if [[ -f published && -z ${moved:-} ]];then bash rollback.sh --auto;mv published reverted-ui;fi
if [[ -n "$active" && "$active" != "$old" ]];then
  docker update --restart=no "$active" >/dev/null
  docker stop "$active" >/dev/null
  docker rename "$active" "$(cat previous.ref)-reverted"
fi
if [[ "$active" != "$old" ]];then docker rename "$old" deckfin-cloud;fi
docker update --restart=unless-stopped "$old" >/dev/null
docker start "$old" >/dev/null
docker exec "$front" nginx -t
docker exec "$front" nginx -s reload
for n in {1..12};do
  if [[ $(curl -sS --max-time 8 -o /dev/null -w '%{http_code}' https://adrianpop.tech/deckfin/cloud/api/trips) == 401 ]];then
    echo 'Original Cloud service restored. Additive tables retained to preserve later data.';exit 0
  fi
  sleep 1
done
echo 'Cloud rollback could not be verified.' >&2
exit 1
