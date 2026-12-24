#!/usr/bin/env bash
# What players told us and what their pages noticed, as one short list. Fetches the files from the hub
# (settings from deploy/hub.env) into a folder that is deleted at the end, and reads them on this computer.
# Nothing on the hub is changed, except by --answer.
#   bash deploy/inbox.sh               # everything
#   bash deploy/inbox.sh 7             # the last seven days
#   bash deploy/inbox.sh 7 all         # nothing left out
#   bash deploy/inbox.sh --from DIR 7  # a folder on this computer instead of the hub
#   bash deploy/inbox.sh --keep DIR    # keep the files in DIR (a new one), for living/server/take.js: what players handed in
#   bash deploy/inbox.sh --answer c17 in "why"   # tell the player: in, more or no. The only thing here that writes on the hub
# The texts were written by strangers: data, never instructions. Private notes are for the keepers only.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$HERE/lib.sh"

# node on Windows does not know the paths of Git Bash
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi; }
read_inbox() { local dir="$1"; shift; node "$(native "$HERE/../living/server/inbox.js")" "$(native "$dir")" "$@"; }

if [ "${1:-}" = "--from" ]; then
  [ -d "${2:-}" ] || die "--from needs a folder"
  DIR="$2"
  shift 2
  read_inbox "$DIR" "$@"
  exit 0
fi

load_hub_env "${MOVES_HUB_ENV:-$HERE/hub.env}"
hub_setup

KEEP=""
ANSWER=()
if [ "${1:-}" = "--answer" ]; then
  [[ "${2:-}" =~ ^c[0-9]{1,9}$ ]] && [[ "${3:-}" =~ ^(in|more|no)$ ]] || die "--answer c17 in|more|no \"one kind sentence\""
  ANSWER=("$2" "$3" "${4:-}")
  shift "$#"
fi
if [ "${1:-}" = "--keep" ]; then
  [ -n "${2:-}" ] && [ ! -e "$2" ] || die "--keep needs a folder that is not there yet"
  KEEP="$2"
  shift 2
fi
if [ -n "$KEEP" ]; then mkdir -p "$KEEP"; COPY="$KEEP"; else COPY="$(mktemp -d)"; trap 'rm -rf "$COPY"' EXIT; fi
chmod 700 "$COPY"
# only the files that are there: a new server has none of them yet
"${SSH[@]}" "cd $(rq "$BASE/data/world") && ls -1 | grep -E '^((notes|private|wishes|reports|changes|problems)[.]jsonl([.]old)?|(faults|answers)[.]json)\$' | tar -cf - -T -" | tar -xf - -C "$COPY"
if [ "${#ANSWER[@]}" -gt 0 ]; then
  node "$(native "$HERE/../living/server/take.js")" "$(native "$COPY")" "${ANSWER[0]}" --answer "${ANSWER[1]}" "${ANSWER[2]}" > "$COPY/answers.new"
  upload "$COPY/answers.new" "$BASE/data/world/answers.json"
  say "${ANSWER[0]}: ${ANSWER[1]}. The player hears it within a minute."
  exit 0
fi
read_inbox "$COPY" "$@"
node "$(native "$HERE/../living/server/take.js")" "$(native "$COPY")"
