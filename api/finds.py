"""The finds of the players that a keeper has taken into the open repository: problems/found/r12.json and its neighbours.

The game (moves-world) has no way out to the internet, so this reader, like github.py beside it, asks two fixed public addresses, without
any token: once an hour which files lie there, and then only the text of those that are new. It writes one file for the game:
{"at": seconds, "files": {"r12.json": "..."}}. The texts are data and nothing here looks into them: the game puts each one through the
same gate as on its way in (living/server/found-way.js, read). A text counts only when its sum is the one that GitHub names for it.
GitHub is silent or says something strange: the last good copy stays.
"""
from __future__ import annotations

import hashlib
import json
import re
import time
from pathlib import Path

import github

LIST = "https://api.github.com/repos/AndriiShramko/shramko-million-moves/git/trees/main:problems/found"
FILE = "https://raw.githubusercontent.com/AndriiShramko/shramko-million-moves/main/problems/found/%s"
EVERY = 3600  # seconds between two looks
NAME = re.compile(r"r\d{1,9}\.json")
BIG = 20 * 1024  # bytes of one find, as in living/server/found-file.js
ALL = 8_000_000  # bytes of all of them together
FRESH = 40  # so many new texts in one look, the others an hour later


def blob(raw: bytes) -> str:
    """The sum that git gives to a file with this text."""
    return hashlib.sha1(b"blob %d\0" % len(raw) + raw).hexdigest()


def listed(tree: list) -> dict:
    """Which finds lie there: {"r12.json": its sum}. Only plain files with the name and the size of a find."""
    out: dict = {}
    for row in tree:
        if not isinstance(row, dict) or row.get("type") != "blob" or row.get("mode") != "100644":
            continue
        name, sha, size = row.get("path"), row.get("sha"), row.get("size")
        if not isinstance(name, str) or not NAME.fullmatch(name) or not isinstance(size, int) or not 0 < size <= BIG:
            continue
        if isinstance(sha, str) and re.fullmatch(r"[0-9a-f]{40}", sha):
            out[name] = sha
    return out


class Finds(github.Reader):
    """Called once a minute by the API's housekeeping, like its neighbour; looks when it is time and never raises."""

    def __init__(self, folder: Path, get=None, now=time.time):
        super().__init__(folder, get, now)
        self.file = Path(folder) / "found.json"

    def kept(self) -> dict:
        try:
            files = json.loads(self.file.read_text(encoding="utf-8"))["files"]
            return {n: t for n, t in files.items() if isinstance(t, str)}
        except (OSError, ValueError, TypeError, KeyError, AttributeError):
            return {}

    def look(self) -> str:
        now = self.now()
        if now < self.next or not self.file.parent.is_dir():
            return ""
        self.next = now + EVERY
        try:
            code, raw, _ = self.get(LIST, "")
            if code in (403, 429):
                self.next = now + github.REST
            if code == 404 and not self.file.exists():
                return ""  # nobody has found anything yet
            if code != 200 or len(raw) > github.MOST:
                return f"finds: github said {code}"
            said = json.loads(raw)
            if not isinstance(said, dict) or not isinstance(said.get("tree"), list) or said.get("truncated"):
                return "finds: github sent no whole list"
            self.write({"at": int(now), "files": self.fetched(listed(said["tree"]), self.kept())})
            return "read"
        except Exception as e:  # noqa: BLE001  the housekeeping of the site runs in the same thread: it has to go on
            return f"finds: {type(e).__name__}"

    def fetched(self, there: dict, have: dict) -> dict:
        """The texts of all that lie there: what we have already, and the new ones, a few at a time."""
        files = {n: t for n, t in have.items() if blob(t.encode()) == there.get(n)}
        room = ALL - sum(len(t.encode()) for t in files.values())
        for name in [n for n in there if n not in files][:FRESH]:
            text = self.text(name, there[name])
            room -= len(text.encode())
            if room < 0:
                break
            if text:
                files[name] = text
        return files

    def text(self, name: str, sha: str) -> str:
        """One find as it stands there, or nothing: then it is asked again an hour later."""
        try:
            code, raw, _ = self.get(FILE % name, "")
            return raw.decode("utf-8") if code == 200 and blob(raw) == sha else ""
        except (OSError, ValueError):
            return ""
