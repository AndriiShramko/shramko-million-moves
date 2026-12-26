#!/usr/bin/env bash
# Puts living/ (the living world) live on the hub, in place, and proves that it answers.
#   bash deploy/world.sh            # tests, upload, backup of the world, swap, restart, health or revert
#   bash deploy/world.sh --check    # tests and a read-only look at the hub, no upload
#   bash deploy/world.sh --turn F   # the same with a new form of the save: F (turn.mjs <old file> <new file>) turns it over while the world stands
# What players built lives in $BASE/data/world and is never replaced: only copied to the backups.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$HERE/lib.sh"
load_hub_env "${MOVES_HUB_ENV:-$HERE/hub.env}"
hub_setup
SRC="$HERE/../living"
TURN=""
[ "${1:-}" = --turn ] && { TURN="${2:-}"; [ -s "$TURN" ] || die "--turn needs the script that turns the save"; }
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

[ -d "$SRC/server/node_modules/quickjs-emscripten-core" ] || die "run npm ci --ignore-scripts in living/server first"
# the whole suite, in four parts at the same time
pids=(); for i in 1 2 3 4; do (cd "$SRC/server" && exec node test/run.js "$i/4") > "$WORK/tests$i.txt" 2>&1 & pids+=("$!"); done
passed=yes; for p in "${pids[@]}"; do wait "$p" || passed=no; done
grep -h -A 8 "FAIL" "$WORK"/tests?.txt | cut -c1-600 || true
[ "$passed" = yes ] && [ "$(grep -l "all checks passed" "$WORK"/tests?.txt | wc -l)" = 4 ] || { grep -h "^FAIL" "$WORK"/tests?.txt | cut -c1-160 | sed "s/^FAIL/RED:/" || true; die "the tests of the world do not pass (all red ones are named above); nothing was uploaded"; }
echo "tests of the world: $(cat "$WORK"/tests?.txt | grep -c "^ok ") passed"
"${SSH[@]}" "df -Pm $(rq "$BASE") | awk 'NR==2{print \"free on the hub: \" \$4 \" MB\"; exit (\$4<2048)}'" || die "less than 2 GB free on the hub"
[ "${1:-}" = --check ] && exit 0

mkdir "$WORK/living"
cp -R "$SRC/client" "$SRC/seed" "$SRC/server" "$WORK/living/"
# the Library (things players gave to the open code) lies beside living/ in the repository; on the hub it goes into living/,
# where server.js finds it (/app/library) when LIBRARY_DIR is not set. The facts of the checks travel inside server/facts/
cp -R "$SRC/../library" "$WORK/living/library"
# the map of what is given for what and the way to change it: server/mechanics.js finds them in living/docs/ there
mkdir "$WORK/living/docs"
cp "$SRC/../docs/mechanics.md" "$WORK/living/docs/mechanics.md"
cp "$SRC/../.claude/skills/change-the-mechanics/SKILL.md" "$WORK/living/docs/change-the-mechanics.md"
# the open folder of the problems of people: the game reads only the names of the files, to show the links
cp -R "$SRC/../problems" "$WORK/living/problems"
cp -R "$SRC/../life" "$WORK/living/life" # the animals, cars and what flies (server/beings.js reads them)
for f in enigma nl16; do [ -s "$WORK/living/server/facts/$f.json" ] || die "living/server/facts/$f.json is missing; nothing was uploaded"; done
rm -rf "$WORK/living/server/data" "$WORK/living/server/test"
find "$WORK/living" -name '*.log' -delete
tar -czf "$WORK/living.tgz" -C "$WORK/living" .
upload "$WORK/living.tgz" "$BASE/incoming/living.tgz"
[ -z "$TURN" ] || upload "$TURN" "$BASE/incoming/turn.mjs"
remote "$BASE" "$BACKUPS" "$VHOST" "${TURN:+turn}" <<'REMOTE' || die "world.sh stopped (see above)"
set -euo pipefail
BASE="$1"; BACKUPS="$2"; VHOST="$3"; TURN="${4:-}"
cd "$BASE"
exec 9>>"$BASE/.deploy.lock"
flock -n 9 || { echo "REFUSED: another deploy holds the lock"; exit 1; }
grep -q 'container_name: moves-world' compose.yml || { echo "REFUSED: compose.yml on the hub has no moves-world"; exit 1; }
rm -rf living.new && mkdir living.new
tar -xzf incoming/living.tgz -C living.new --no-same-owner --no-same-permissions
rm -f incoming/living.tgz
chmod -R u+rwX,go+rX,go-w living.new
mkdir -p data/world living turn.new
rm -f turn.new/turn.mjs
[ -z "$TURN" ] || mv -f incoming/turn.mjs turn.new/turn.mjs
box() { docker run --rm --network none --read-only --user "$(stat -c %u:%g data/world)" --memory 900m -v "$BASE/living.new:/app:ro" -v "$BASE/turn.new:/turn:ro" "$@"; }
# the new server has to come up on a copy of the world as it is now, in the Node that will run it, before anybody is asked to leave
box --tmpfs /tmp:mode=1777 -v "$BASE/data/world:/from:ro" node:20-alpine sh -c '
  [ ! -e /from/before ] || [ ! -f /turn/turn.mjs ] || { echo "data/world/before is there from the last turn of the save: take it away first"; exit 1; }
  mkdir /tmp/w && cd /tmp/w
  if [ -f /from/world.jsonl ]; then
    if [ -f /turn/turn.mjs ]; then node /turn/turn.mjs /from/world.jsonl /tmp/w/world.jsonl || exit 1; else cp /from/world.jsonl . || exit 1; fi
  fi
  DATA_DIR=/tmp/w CLIENT_DIR=/app/client PORT=8091 node --max-old-space-size=512 /app/server/server.js > /tmp/log 2>&1 &
  for i in $(seq 60); do
    wget -q -O /tmp/health http://127.0.0.1:8091/api/world/health && echo "on a copy: $(cat /tmp/health)" && exit 0
    kill -0 $! 2>/dev/null || break
    sleep 1
  done
  tail -n 20 /tmp/log; exit 1' || { rm -rf living.new turn.new; echo "REFUSED: the new server does not come up on a copy of the world; the live one was not touched"; exit 1; }
# with a new form of the save nothing may be written any more when it is turned over
if [ -n "$TURN" ]; then
  trap 'docker start moves-world >/dev/null 2>&1 || true' EXIT
  docker stop -t 10 moves-world >/dev/null
fi
if [ -f data/world/world.jsonl ]; then
  tar -czf "$BACKUPS/moves-world-$(date -u +%Y%m%dT%H%M%SZ).tgz" -C data world
  ls -1t "$BACKUPS"/moves-world-*.tgz | tail -n +15 | xargs -r rm -f
fi
sync_tree() {
  cp -R "$1/." "$2/"
  (cd "$2" && find . -type f) | while IFS= read -r f; do [ -e "$1/$f" ] || rm -f "$2/$f"; done
}
health() {
  docker exec moves-web wget -q -S -O /dev/null --header "Host: $VHOST" http://127.0.0.1/api/world/health 2>&1 |
    grep -E '^ +HTTP/' | tail -n 1 | awk '{print $2}' || true
}
if [ -n "$TURN" ]; then
  # the files of the old form stay in data/world/before, for the way back; the new one takes the place of the old one in a single step
  box -v "$BASE/data/world:/data" node:20-alpine sh -c '
    cd /data && rm -f world.turned && node /turn/turn.mjs /data/world.jsonl /data/world.turned && mkdir before &&
      for f in world.jsonl world.json moves.jsonl; do [ ! -f "$f" ] || cp "$f" before/ || exit 1; done &&
      mv world.turned world.jsonl && rm -f world.json moves.jsonl' ||
    { rm -rf living.new turn.new; echo "REFUSED: the save was not turned over; the old server runs again"; exit 1; }
fi
rm -rf living.prev && cp -R living living.prev
# nobody may get a new file from the old server: nginx keeps the files of the page for four seconds and relies on this (deploy/nginx.conf, moves_page)
if [ -z "$TURN" ] && docker inspect moves-world >/dev/null 2>&1; then
  trap 'docker start moves-world >/dev/null 2>&1 || true' EXIT
  docker stop -t 10 moves-world >/dev/null
fi
sync_tree living.new living
start() { if docker inspect moves-world >/dev/null 2>&1; then docker restart -t 10 moves-world >/dev/null; else docker compose up -d --no-deps moves-world; fi; }
start
code=""
for _ in $(seq 1 30); do code=$(health); [ "$code" = 200 ] && break; sleep 1; done
if [ "$code" != 200 ]; then
  docker logs --tail 20 moves-world 2>&1 || true
  if [ -n "$TURN" ]; then
    docker stop -t 10 moves-world >/dev/null || true
    box -v "$BASE/data/world:/data" node:20-alpine sh -c 'cd /data && cp world.jsonl world.turned && mv -f before/* . && rmdir before' ||
      { trap - EXIT; echo "STOPPED: the old save lies in data/world/before and the old files in living.prev; put them back by hand"; exit 1; }
  fi
  if [ -f living.prev/server/server.js ]; then sync_tree living.prev living; start; fi
  rm -rf living.new turn.new
  echo "ROLLED BACK: /api/world/health answered ${code:-nothing}"
  exit 1
fi
rm -rf living.new turn.new
echo "living/: live, /api/world/health 200 (previous files kept in living.prev)"
REMOTE
say "public: $(curl -fsS --max-time 15 "$PUBLIC_URL/api/world/health")"
