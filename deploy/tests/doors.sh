#!/usr/bin/env bash
# The doors for AIs in the real nginx: deploy/nginx.conf + the built site (site/dist), in one throwaway container.
#   bash deploy/tests/doors.sh          with Docker on this computer
#   bash deploy/tests/doors.sh --hub    on the hub, for a computer without a running Docker (needs deploy/hub.env)
# The container has no network, 96 MB of memory and no mounts: everything goes in through its standard input and is gone with
# it. Nothing is written on the hub and nothing that runs there is touched.
set -euo pipefail
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
IMG=nginx:1.29-alpine
[ -f "$ROOT/site/dist/llms.txt" ] || { echo "build the site first: cd site && node build.mjs"; exit 1; }

INSIDE='
set -e
mkdir -p /t && tar -xzf - -C /t
cp /t/deploy/nginx.conf /etc/nginx/conf.d/default.conf
# a world that knows one owner and nobody else, to see what nginx lets through to it and what comes out
sed -i "s#server moves-world:8091 resolve;#server 127.0.0.1:8099;#" /etc/nginx/conf.d/default.conf
echo "server { listen 127.0.0.1:8099; access_log off; location = /mcp/server-card { types { } default_type application/mcp-server-card+json; return 200 \"{}\"; } location ~ ^/world/kept/ { root /made; add_header X-Made \$request_id always; add_header X-Heard \"[\$http_cookie] \$http_accept_encoding \$uri\" always; add_header Cache-Control no-cache; } location / { default_type text/html; add_header X-Was \"[\$http_cookie] \$request_method\" always; add_header X-Letter \"\$content_length\" always; if (\$http_cookie ~ ^__Secure-mm-owner=g) { return 200 numbers; } return 404 \"Nothing here. Agents: read\"; } }" > /etc/nginx/conf.d/world.conf
mkdir -p /made/world/kept && echo one > /made/world/kept/a.js && touch -t 202601010000 /made/world/kept/a.js
mkdir -p /srv/releases && mv /t/site/dist /srv/releases/r1 && ln -s r1 /srv/releases/current
rm -f /var/log/nginx/*.log  # the image points them at the terminal; the test reads them
nginx -t 2>&1 | tail -1
nginx
sh /t/deploy/tests/doors-inside.sh
'
# the name says whose it is: neighbours.py of a release that runs at the same time leaves it out
RUN=(docker run -i --rm --name "moves-doors-$$-$RANDOM" --network none --memory 96m --pids-limit 64 --entrypoint sh "$IMG" -c "$INSIDE")
PACK=(tar -czf - -C "$ROOT" --exclude=site/dist/img --exclude=site/dist/assets deploy/nginx.conf deploy/tests/doors-inside.sh site/dist)
if [ "${1:-}" = --hub ]; then
  # shellcheck source=../lib.sh
  . "$HERE/../lib.sh"
  load_hub_env "${MOVES_HUB_ENV:-$HERE/../hub.env}"
  hub_setup
  "${PACK[@]}" | "${SSH[@]}" "$(rq "${RUN[@]}")"
else
  "${PACK[@]}" | "${RUN[@]}"
fi
