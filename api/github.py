"""What GitHub says about the tasks of the game: which issue belongs to which task, and whether somebody has sent a change.

The game itself (moves-world) has no way out to the internet, so this small reader runs beside the site's API. It reads one fixed
public address, without any token, a few times an hour, and writes numbers only: {"at": seconds, "tasks": {"known/x": {"n": 57,
"pr": [60]}}}. Not one word that a stranger wrote is kept or passed on. GitHub is silent or says something strange: the last file
stays as it is, and the game stops believing it after a day (living/server/works.js).
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

URL = "https://api.github.com/repos/AndriiShramko/shramko-million-moves/issues?state=open&per_page=50&page=%d"
EVERY = 900  # seconds between two looks; GitHub gives 60 an hour to somebody without a name
REST = 6 * 3600  # it said "too much" or "not allowed": a long pause
PAGES, MOST, WAIT = 6, 4_000_000, 15
REF = r"(?:known|job|task)/[a-z0-9][a-z0-9-]{0,39}|problem/r\d{1,9}"
MARK = re.compile(rf"<!-- smm:({REF}) -->")
LINE = re.compile(rf"(?<![\w/:-])smm:({REF})(?![\w/-])")


def sort_out(rows: list) -> dict:
    """The tasks out of what GitHub sent. Our own mark counts only in an issue of the robot or of the owner; a change names its task itself."""
    tasks: dict = {}
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("number"), int) or row.get("state") != "open":
            continue
        n, body = row["number"], row.get("body")
        if not isinstance(body, str) or not 0 < n < 10**9:
            continue
        if row.get("pull_request"):
            for ref in list(dict.fromkeys(LINE.findall(body)))[:3]:
                prs = tasks.setdefault(ref, {}).setdefault("pr", [])
                if n not in prs and len(prs) < 20:
                    prs.append(n)
            continue
        user = row.get("user") if isinstance(row.get("user"), dict) else {}
        if user.get("login") != "github-actions[bot]" and row.get("author_association") != "OWNER":
            continue
        m = MARK.match(body)
        if m:
            t = tasks.setdefault(m.group(1), {})
            t["n"] = min(n, t.get("n", n))
    return tasks


class Reader:
    """Called once a minute by the API's housekeeping; looks at GitHub when it is time and never raises."""

    def __init__(self, folder: Path, get=None, now=time.time):
        self.file, self.get, self.now, self.next, self.tag = Path(folder) / "github.json", get or self.fetch, now, 0.0, ""

    @staticmethod
    def fetch(url: str, tag: str) -> tuple[int, bytes, str]:
        head = {"accept": "application/vnd.github+json", "user-agent": "million-moves-game", "x-github-api-version": "2022-11-28"}
        if tag:
            head["if-none-match"] = tag
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=WAIT) as r:
                return r.status, r.read(MOST + 1), r.headers.get("etag") or ""
        except urllib.error.HTTPError as e:
            return e.code, b"", ""

    def look(self) -> str:
        now = self.now()
        if now < self.next or not self.file.parent.is_dir():
            return ""
        self.next = now + EVERY
        try:
            rows, first = [], ""
            for page in range(1, PAGES + 1):
                code, raw, tag = self.get(URL % page, self.tag if page == 1 else "")
                if code == 304 and page == 1:
                    return self.same(now)
                if code in (403, 429):
                    self.next = now + REST
                if code != 200 or len(raw) > MOST:
                    return f"github said {code}"
                part = json.loads(raw)
                if not isinstance(part, list):
                    return "github sent no list"
                rows += part
                first = tag if page == 1 else first
                if len(part) < 50:
                    break
            # only one page: the next look may ask "has it changed?"; with more pages a change on the second one would stay unseen
            self.write({"at": int(now), "tasks": sort_out(rows)})
            self.tag = first if len(rows) < 50 else ""
            return "read"
        except (OSError, ValueError, RecursionError) as e:
            return f"github: {type(e).__name__}"

    def same(self, now: float) -> str:
        try:
            old = json.loads(self.file.read_text(encoding="utf-8"))
            old["at"] = int(now)
            self.write(old)
            return "same"
        except (OSError, ValueError, TypeError):
            self.tag, self.next = "", 0.0  # our own file is gone: read it whole next time
            return "again"

    def write(self, data: dict) -> None:
        tmp = self.file.with_suffix(".json.new")
        tmp.write_bytes(json.dumps(data, separators=(",", ":")).encode())
        os.chmod(tmp, 0o644)
        os.replace(tmp, self.file)
