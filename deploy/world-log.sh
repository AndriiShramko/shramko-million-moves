#!/usr/bin/env bash
# What the world on the hub has written since it was started: red when there is an error among it, or when one of the three containers is not up.
# Reads only. The check live-log of living/tools/checks/list.json.   bash deploy/world-log.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
OUT=$(bash deploy/hub.sh 'docker logs --since "$(docker inspect -f "{{.State.StartedAt}}" moves-world)" moves-world 2>&1 | grep -iE "error|throw|uncaught" | tail -5; echo "--"; docker ps --filter name=moves- --format "{{.Names}} {{.Status}}"')
ERRORS=${OUT%%--*}
UP=$(printf '%s\n' "$OUT" | grep -cE '^moves-(web|api|world) Up ' || true)
# no key of a player in what is printed
printf '%s\n' "$OUT" | sed -E 's#(play|w|mcp)/[A-Za-z0-9_-]{8,}#\1/<key>#g' | cut -c1-300
[ -z "${ERRORS//[$'\n' ]/}" ] || { echo "FAIL the world wrote errors"; exit 1; }
[ "$UP" = 3 ] || { echo "FAIL $UP of 3 containers are up"; exit 1; }
echo "ok   no errors, 3 containers up"
