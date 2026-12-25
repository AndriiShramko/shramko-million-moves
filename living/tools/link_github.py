"""Links players of the living world to the GitHub names that proved it: whoever opened a public issue with the secret code
of a player is the owner of that player.

    python living/tools/link_github.py            reads the public issues, writes the new names into admin.json on the hub
    ... --claims FILE    world.jsonl of a local world instead of the hub (for tests)
    ... --dry            show, change nothing

Runs only on the maintainer's computer: the server has no token. It writes nothing into this repository: moves are not
committed for anybody, what players give comes as pull requests from their own accounts.
"""
import argparse
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPO = "AndriiShramko/shramko-million-moves"
LOGIN = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})")
BODY = re.compile(r"player (p\d{1,9})\s+code ([0-9a-f]{10})\b")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "link-github", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def hub(command, data=None):
    """One command on the hub through deploy/hub.sh (the key of the maintainer's computer)."""
    r = subprocess.run(["bash", "deploy/hub.sh", command], cwd=ROOT, input=data, capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit("hub: " + (r.stderr or r.stdout).strip()[-400:])
    return r.stdout


def issues():
    out, page = [], 1
    while page <= 10:
        part = get(f"https://api.github.com/repos/{REPO}/issues?state=all&sort=created&direction=asc&per_page=100&page={page}")
        out += [i for i in part if "pull_request" not in i]
        if len(part) < 100:
            return out
        page += 1
    return out


def players(text):
    """The players of a save file. The last line of a player counts; a save without its closing line "c" does not."""
    kept, wait = {}, {}
    for row in text.split("\n"):
        if row.startswith('{"c":'):
            kept.update(wait)
            wait = {}
        elif row.startswith('{"k":"p:'):
            try:
                r = json.loads(row)
            except ValueError:
                continue
            wait[r["k"]] = r["v"]
    return [p for p in kept.values() if p]


def link(a):
    """The author of an issue that carries the player's secret code is the owner of that player."""
    save = Path(a.claims).read_text("utf-8") if a.claims else hub(
        'cd "$BASE/data/world" && grep -E \'^[{]"(k":"p:|c":)\' world.jsonl')
    claims = {p["id"]: p for p in players(save) if p.get("claim")}
    found = {}
    for i in issues():
        m = BODY.search(i.get("body") or "")
        p = claims.get(m.group(1)) if m else None
        if not p or p.get("github") or p["id"] in found or p["claim"] != m.group(2) or not LOGIN.fullmatch(i["user"]["login"]):
            continue
        found[p["id"]] = f'{i["user"]["id"]}+{i["user"]["login"]}'
    print("new links:", found or "none")
    if not found or a.dry:
        return
    path = Path(a.claims).parent / "admin.json" if a.claims else None
    old = path.read_text("utf-8") if path and path.exists() else "{}" if path else hub('cat "$BASE/data/world/admin.json" 2>/dev/null || echo "{}"')
    admin = json.loads(old)
    admin.setdefault("github", {}).update(found)
    text = json.dumps(admin, ensure_ascii=False, indent=1)
    if path:
        path.write_text(text, "utf-8")
    else:
        hub('cat > "$BASE/data/world/admin.json.new" && mv "$BASE/data/world/admin.json.new" "$BASE/data/world/admin.json"', text)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--claims")
    ap.add_argument("--dry", action="store_true")
    link(ap.parse_args())
