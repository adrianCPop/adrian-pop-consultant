#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
shasum -a 256 -c SHA256SUMS
remote=(ssh -o BatchMode=no -o StrictHostKeyChecking=yes -o ConnectTimeout=10 root@adrianpop.tech)
stage=$("${remote[@]}" 'umask 077; mktemp -d /root/deckfinactivity.XXXXXXXX')
[[ "$stage" =~ ^/root/deckfinactivity\.[A-Za-z0-9]{8}$ ]] || exit 1
echo "Release directory: $stage"
COPYFILE_DISABLE=1 tar --no-xattrs -cf - ui SHA256SUMS expected.sha activity.sha publish.sh rollback.sh patch.py | "${remote[@]}" "cd '$stage' && tar -xf - && bash publish.sh"
open 'https://adrianpop.tech/deckfin/cloud/'
