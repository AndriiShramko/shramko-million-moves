"""Puts the moves of the living world into this repository, each under the GitHub name of its author.

    python living/tools/moves_to_git.py link      who proved which moves are theirs (reads the public issues)
    python living/tools/moves_to_git.py commit    one commit per move, author = the player
    ... --world URL      another world (default: the public one)
    ... --claims FILE    world.jsonl (or an old world.json) of a local world instead of the hub (for tests)
    ... --dry            show, change nothing

Runs only on the maintainer's computer: the server has no token and cannot write here. Moves are
text for this script: it never runs them. File names are built here, from checked ids only.
A player without a GitHub name loses nothing: their moves stay in the world and are committed, all
of them, on the day the player links a name.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MOVES = ROOT / "living" / "moves"
LOG = MOVES / "log.jsonl"
REPO = "AndriiShramko/shramko-million-moves"
PID, MID = re.compile(r"p\d{1,9}"), re.compile(r"m\d{1,9}")
LOGIN = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})")
BODY = re.compile(r"player (p\d{1,9})\s+code ([0-9a-f]{10})\b")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "moves-to-git", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def hub(command, data=None):
    """One command on the hub through deploy/hub.sh (the key of the maintainer's computer)."""
    r = subprocess.run(["bash", "deploy/hub.sh", command], cwd=ROOT, input=data, capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit("hub: " + (r.stderr or r.stdout).strip()[-400:])
    return r.stdout


def git(*args, env=None, data=None):
    r = subprocess.run(["git", *args], cwd=ROOT, input=data, capture_output=True, text=True, encoding="utf-8", env={**os.environ, **(env or {})})
    if r.returncode:
        sys.exit(f"git {args[0]}: " + (r.stderr or r.stdout).strip()[-400:])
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
    if not text.startswith(('{"k":', '{"c":')):
        return json.loads(text)["players"]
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
        'cd "$BASE/data/world" && { grep -E \'^[{]"(k":"p:|c":)\' world.jsonl 2>/dev/null || cat world.json; }')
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


def line(s):
    return re.sub(r"[\x00-\x1f\x7f  ]+", " ", str(s or "")).strip()


def commit(a):
    done = {json.loads(s)["n"] for s in LOG.read_text("utf-8").splitlines() if s} if LOG.exists() else set()
    rows, at = [], 0
    while True:
        r = get(f"{a.world}/api/world/export?from={at}")
        rows += r["rows"]
        if not r["rows"]:
            break
        at = r["next"]
    ready = [r for r in rows if r.get("github") and r["n"] not in done]
    waiting = {r["p"] for r in rows if not r.get("github")}
    print(f"moves {len(rows)}, to commit {len(ready)}, players without a GitHub name {len(waiting)}")
    if ready and not a.dry and git("status", "--porcelain", "--", "living/moves").strip():
        sys.exit("living/moves has uncommitted changes")
    for r in ready:
        gid, _, login = r["github"].partition("+")
        if not (gid.isdigit() and LOGIN.fullmatch(login) and PID.fullmatch(r["p"]) and MID.fullmatch(r["id"]) and isinstance(r["n"], int)):
            print("skipped, bad ids:", r["n"])
            continue
        folder = MOVES / r["p"]
        name, words = line(r["name"])[:80] or r["id"], line(r["words"])[:400]
        print(f'{r["id"]} {login}: {name}')
        if a.dry:
            continue
        folder.mkdir(parents=True, exist_ok=True)
        old = folder / f'{r["replaces"]}.js' if MID.fullmatch(r.get("replaces") or "") else None
        if old and old.exists():
            old.unlink()
        head = f"// {name}\n// by {login}, the player said: {words or '(nothing)'}\n"
        (folder / f'{r["id"]}.js').write_text(head + r["code"].replace("\r\n", "\n").rstrip() + "\n", "utf-8", newline="\n")
        with LOG.open("a", encoding="utf-8", newline="\n") as f:
            f.write(json.dumps({"n": r["n"], "id": r["id"], "p": r["p"], "by": login, "name": name, "at": r["at"]}, ensure_ascii=False) + "\n")
        git("add", "--", "living/moves")
        message = f'{name}\n\n{words}\n\nMove {r["id"]} of the living world: {a.world}/world/\n'
        git("commit", "-q", "-F", "-", "--", "living/moves", data=message, env={
            "GIT_AUTHOR_NAME": login, "GIT_AUTHOR_EMAIL": f"{gid}+{login}@users.noreply.github.com", "GIT_AUTHOR_DATE": r["at"]})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=["link", "commit"])
    ap.add_argument("--world", default="https://moves.flyreelstudio.eu")
    ap.add_argument("--claims")
    ap.add_argument("--dry", action="store_true")
    args = ap.parse_args()
    {"link": link, "commit": commit}[args.what](args)
