"""Where people come from, day by day, and how many of them connect an AI and build: the sums that the page of
the owner is made of (living/server/stats.js), without opening that page.

  python tools/reports/sources.py                       # the last 14 days, today up to this minute
  python tools/reports/sources.py --days 30
  python tools/reports/sources.py --json                # the same as JSON, for another program
  python tools/reports/sources.py --selftest            # on made-up days, no SSH

Only sums leave the hub: this file is sent there and adds up beside the world, so no number of a player, no name,
no address and no key ever comes to this computer. Nothing is written on the hub and no way into /admin/ is made.
The hub is named in deploy/hub.env (see pull.py).

What stands in a line, and which number of the page it is:
  came    people who opened a page of the site or of the game       "Пришли на сайт или прямо в игру"
  game    of them, those who opened the game                        "Открыли игру"
  stayed  guests who were in the game for a minute or longer        a part of "Играли"
  new     players whom their AI brought into the game               "Подключили свой ИИ"
  built   players who built their first thing that day              "Построили первую вещь"
  then a column for every source, a guest once a day; the words are FROM in living/server/stats.js. "direct": no
  site and no mark in the link, from a message for example. "unsaid": the page never told where they came from. The
  sources can be more than `came`: a guest who turned out to be a player from before, or the owner, leaves only `came`.

Not counted: a browser without a window, a program with the header x-mm-test, the players of `test` and `owner` in
admin.json, and whoever has a world here already. Counted, because nobody can tell: our own look at the site in
an ordinary browser without a player, and programs that call themselves an ordinary browser. `stayed` holds fewer of them.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path


# ---------------- on the hub, in the folder of the world ----------------

def read(folder: Path, name: str) -> dict:
    try:
        return json.loads((folder / name).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def line(r: dict, ours: int, theirs: int | None = None) -> dict:
    """ours: how many of the new players of this day are players for tests or of the owner. theirs: how many of those
    built their first thing that day, None when the server did not write it down (before the 27th of December 2026)."""
    steps = r.get("steps") or {}
    out = {"day": r["d"], "early": bool(r.get("est")), "came": r.get("came", 0), "game": r.get("look", 0),
           "stayed": r.get("stay", 0), "new": r.get("born", 0) - ours, "built": steps.get("first_build", 0), "from": r.get("from") or {}}
    out["unsaid"] = max(0, out["came"] - sum(out["from"].values()))
    # when all new ones were such, so were their things
    if theirs is not None:
        out["built"] -= theirs
    elif ours and not out["new"]:
        out["ours"] = {"new": ours, "built": min(ours, out["built"])}
        out["built"] -= out["ours"]["built"]
    return out


def sums(folder: Path) -> list[dict]:
    kept, now, admin = (read(folder, n) for n in ("stats.json", "stats-day.json", "admin.json"))
    rows = []
    for r in kept.get("days", []):
        # bh and bq: from how many homes the new players came, and how many have none. Neither: not one of them is a person
        nobody = not r.get("est") and "bh" in r and not r["bh"] and not r.get("bq")
        rows.append(line(r, r.get("born", 0) if nobody else 0))
    if now and now["d"] not in {r["day"] for r in rows}:
        guests = now.get("G", [])   # [seconds, how many in the game, of them players by now, ...]
        mine = {str(i) for k in ("test", "owner") for i in admin.get(k) or []}
        born = [str(e[0] if isinstance(e, list) else e) for e in now.get("b", [])]
        today = {**now["D"], "d": now["d"], "came": now.get("site", 0) + sum(max(1, g[1]) for g in guests),
                 "look": sum(g[1] for g in guests),
                 "stay": sum(g[1] - g[2] for g in guests if g[1] > g[2] and g[0] / (g[1] - g[2]) >= 60)}
        did = now.get("F")   # {player: the first steps of today, a bit for each; 2 is first_build}
        theirs = None if did is None else sum(1 for i, b in did.items() if i in mine and b & 2)
        rows.append({**line(today, sum(i in mine for i in born), theirs), "today": True})
    return rows


# ---------------- on this computer ----------------

GUESTS = ("came", "game", "stayed")     # nobody counted these before the first whole day of stats.js


def ask() -> list[dict]:
    import pull     # beside this file; it is not on the hub
    h = pull.hub()
    world = pull.shlex.quote(h["data"] + "/world")
    r = subprocess.run(h["ssh"] + [f"cd {world} && python3 -I - --sums"], input=Path(__file__).read_bytes(),
                       capture_output=True, timeout=120)
    if r.returncode != 0:
        sys.exit(f"the hub did not answer ({r.returncode}): {r.stderr.decode(errors='replace').strip()[-400:]}")
    return json.loads(r.stdout)


def table(rows: list[dict]) -> str:
    total: dict[str, int] = {}
    for r in rows:
        for k, v in r["from"].items():
            total[k] = total.get(k, 0) + v
    names = sorted(total, key=lambda k: (-total[k], k))
    head = ["came", "game", "stayed", "new", "built", "|", *names, "unsaid"]
    out, notes = [["day", *head]], []

    def cells(r: dict) -> list[str]:
        guests = ["-" if r.get("early") else str(r[k]) for k in GUESTS]
        where = [str(r["from"].get(k, 0) or ".") for k in names] + [str(r["unsaid"] or ".")]
        return [*guests, str(r["new"]), str(r["built"]), "|", *(where if not r.get("early") else ["-"] * len(where))]

    for r in rows:
        day = r["day"] + ("*" if r.get("ours") else "") + (" so far" if r.get("today") else "")
        out.append([day, *cells(r)])
        if r.get("ours"):
            o = r["ours"]
            notes.append(f"* {r['day']}: {o['new']} new and {o['built']} built are left out here, all of them players for "
                         "tests or of the owner; the page of the owner may still show them")
    known = [r for r in rows if not r.get("early")]
    whole = {"from": total, **{k: sum(r[k] for r in (rows if k in ("new", "built") else known))
                               for k in (*GUESTS, "new", "built", "unsaid")}}
    out.append(["sum of the days", *cells(whole)])
    wide = [max(len(r[i]) for r in out) for i in range(len(out[0]))]
    text = ["  ".join(c.ljust(w) if i == 0 else c.rjust(w) for i, (c, w) in enumerate(zip(r, wide))) for r in out]
    if any(r.get("early") for r in rows):
        notes.append("-: guests were not counted yet on that day")
    return "\n".join(text + notes + ["Days are those of Warsaw. A person who comes on two days is counted on both."])


# ---------------- self-test (no SSH) ----------------

def selftest() -> None:
    n = 0

    def check(got, want, what: str) -> None:
        nonlocal n
        if got != want:
            sys.exit(f"selftest FAILED: {what}\n  got  {got}\n  want {want}")
        n += 1

    days = [{"d": "2026-12-24", "est": 1, "born": 1, "steps": {"first_build": 1}},
            {"d": "2026-12-25", "born": 2, "bh": 0, "bq": 0, "steps": {"first_build": 2}, "from": {"direct": 3, "youtube": 1},
             "came": 3, "look": 2, "stay": 2},
            {"d": "2026-12-26", "born": 3, "bh": 1, "bq": 1, "steps": {"first_build": 1}, "from": {"facebook": 4}, "came": 4,
             "look": 4, "stay": 1}]
    today = {"d": "2026-12-27", "D": {"d": "2026-12-27", "born": 3, "steps": {"first_build": 1}, "from": {"github": 2, "direct": 1}},
             "b": [["p901", "link", "Claude"], ["p902", "mcp", "Claude"], ["p903", "link", "other"]], "site": 1, "P": {"p901": [9]},
             "G": [[40, 1, 0, 1, 0], [90, 2, 1, 0, 1], [0, 0, 0, 0, 2, 1, 15]]}
    with tempfile.TemporaryDirectory() as tmp:
        d = Path(tmp)

        def put(name: str, o: dict) -> None:
            (d / name).write_text(json.dumps(o), encoding="utf-8")

        def hub() -> str:
            r = subprocess.run([sys.executable, "-I", "-", "--sums"], input=Path(__file__).read_bytes(), cwd=d, capture_output=True)
            if r.returncode:
                sys.exit(f"selftest FAILED: {r.stderr.decode(errors='replace')}")
            return r.stdout.decode()

        put("stats.json", {"v": 1, "from": 1, "days": days})
        put("stats-day.json", today)
        put("admin.json", {"test": ["p902"], "owner": ["p903"], "doors": [{"p": "p7", "h": "f00d"}]})
        said = hub()        # the way it runs on the hub: this file on the standard input
        check([w for w in ("p90", "p7", "f00d") if w in said], [], "only sums leave the hub")
        rows = json.loads(said)
        check([r["day"][8:] for r in rows], ["24", "25", "26", "27"], "every day once, today last")
        check([r["new"] for r in rows], [1, 0, 3, 1], "players for tests and of the owner are no new people")
        check([r["built"] for r in rows], [1, 0, 1, 1], "and what only they built is not built by people")
        check([(r["came"], r["game"], r["stayed"]) for r in rows[1:]], [(3, 2, 2), (4, 4, 1), (5, 3, 1)], "who came, opened the game, stayed")
        check([r["unsaid"] for r in rows[1:]], [0, 0, 2], "whoever told no source stands apart")
        out = table(rows)
        print(out)
        lines = out.splitlines()
        check(lines[0].split(), "day came game stayed new built | direct facebook github youtube unsaid".split(), "a column for every source")
        check(lines[4].split(), "2026-12-27 so far 5 3 1 1 1 | 1 . 2 . 2".split(), "today, up to this minute")
        check(lines[5].split(), "sum of the days 12 9 4 5 3 | 4 4 2 1 2".split(), "the sum of the days")
        check("2 new and 2 built are left out" in out, True, "it says what it left out")
        put("stats-day.json", {**today, "D": {**today["D"], "steps": {"first_build": 3}}, "F": {"p901": 3, "p902": 2, "p903": 1}})
        check(json.loads(hub())[3]["built"], 2, "what a player for tests built today is taken out one by one")
        put("stats.json", {"days": [*days, {**days[2], "d": "2026-12-27"}]})
        check(len(json.loads(hub())), 4, "at midnight a day can stand in both files and is counted once")
        for f in d.iterdir():
            f.unlink()
        check(json.loads(hub()), [], "a new server has no days yet")
        check(table([]).splitlines()[0].split(), "day came game stayed new built | unsaid".split(), "and an empty table")
    print(f"selftest: OK ({n} checks, no SSH)")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--days", type=int, default=14)
    p.add_argument("--json", action="store_true")
    p.add_argument("--selftest", action="store_true")
    p.add_argument("--sums", action="store_true", help=argparse.SUPPRESS)   # what runs on the hub
    a = p.parse_args()
    if a.selftest:
        return selftest()
    if a.sums:
        return print(json.dumps(sums(Path("."))))
    rows = ask()[-max(1, a.days):]
    print(json.dumps(rows, indent=1) if a.json else table(rows))


if __name__ == "__main__":
    main()
