#!/usr/bin/env bash
# The page with the numbers of the game for its owner, https://moves.flyreelstudio.eu/admin/ : who may open it.
#   bash deploy/owner.sh link      # prints an address that lets ONE browser in, once, within 15 minutes
#   bash deploy/owner.sh list      # how many browsers are in
#   bash deploy/owner.sh revoke    # everybody is out, unused links too
# The address is a key: it goes to the owner only, never into a message, a report or a commit.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
case "${1:-}" in link|list|revoke) ;; *) echo "bash deploy/owner.sh link | list | revoke"; exit 1 ;; esac
exec bash "$HERE/hub.sh" "docker exec moves-world node /app/server/owner.js $1"
