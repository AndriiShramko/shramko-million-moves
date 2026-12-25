#!/usr/bin/env bash
# Puts living/ (the living world) live on the hub, in place, and proves that it answers.
#   bash deploy/world.sh            # tests, upload, backup of the world, swap, restart, health or revert
#   bash deploy/world.sh --check    # tests and a read-only look at the hub, no upload
# What players built lives in $BASE/data/world and is never replaced: only copied to the backups.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$HERE/lib.sh"
load_hub_env "${MOVES_HUB_ENV:-$HERE/hub.env}"
hub_setup
SRC="$HERE/../living"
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
remote "$BASE" "$BACKUPS" "$VHOST" <<'REMOTE' || die "world.sh stopped (see above)"
set -euo pipefail
BASE="$1"; BACKUPS="$2"; VHOST="$3"
cd "$BASE"
exec 9>>"$BASE/.deploy.lock"
flock -n 9 || { echo "REFUSED: another deploy holds the lock"; exit 1; }
grep -q 'container_name: moves-world' compose.yml || { echo "REFUSED: compose.yml on the hub has no moves-world"; exit 1; }
rm -rf living.new && mkdir living.new
tar -xzf incoming/living.tgz -C living.new --no-same-owner --no-same-permissions
rm -f incoming/living.tgz
chmod -R u+rwX,go+rX,go-w living.new
# every file of the server, whatever is new in this release, in one container
docker run --rm --network none --read-only -v "$BASE/living.new:/app:ro" node:20-alpine sh -c 'n=0; for f in $(find /app/server -name "*.js" ! -path "*/node_modules/*"); do node --check "$f" || exit 1; n=$((n+1)); done; [ $n -gt 0 ] && echo "$n server files parse"' || { rm -rf living.new; echo "REFUSED: a file of the server does not parse"; exit 1; }
mkdir -p data/world living
if [ -f data/world/world.json ] || [ -f data/world/world.jsonl ]; then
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
rm -rf living.prev && cp -R living living.prev
sync_tree living.new living
start() { if docker inspect moves-world >/dev/null 2>&1; then docker restart -t 10 moves-world >/dev/null; else docker compose up -d --no-deps moves-world; fi; }
start
code=""
for _ in $(seq 1 30); do code=$(health); [ "$code" = 200 ] && break; sleep 1; done
rm -rf living.new
if [ "$code" != 200 ]; then
  docker logs --tail 20 moves-world 2>&1 || true
  if [ -f living.prev/server/server.js ]; then sync_tree living.prev living; start; fi
  echo "ROLLED BACK: /api/world/health answered ${code:-nothing}"
  exit 1
fi
echo "living/: live, /api/world/health 200 (previous files kept in living.prev)"
REMOTE
say "public: $(curl -fsS --max-time 15 "$PUBLIC_URL/api/world/health")"
