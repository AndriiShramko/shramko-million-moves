#!/usr/bin/env python3
"""Check goal cards in goals/*.json. Python standard library only.

Usage, from the repository root:
    python tools/check_goals.py                  # every card in goals/
    python tools/check_goals.py --file goals/my-card.json
    python tools/check_goals.py --dir path/to/goals

Exit code 0 when every card passes, 1 when any card has a problem, 2 for a usage error.
Every problem is printed as one plain sentence that says what is wrong and how to fix it,
so a beginner (or the beginner's AI agent) can repair the card without reading this code.

The rules are the same as in goals/README.md and goals/schema.json; a test keeps them equal.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DIR = ROOT / "goals"

GAMES = ("find-me", "where-was-this", "fly-my-city", "no-steps", "one-button", "everyone-home",
         "beat-the-record", "does-it-add-up", "new")

# GitHub's own prefilled "new file" page: opening it makes the fork and the pull request for the player.
NEW_FILE_URL = "https://github.com/AndriiShramko/shramko-million-moves/new/main/goals"
LINK_MAX = 5000  # longer links are cut by some browsers and chats; such cards go through the site form


def new_file_link(filename: str, card_text: str) -> str:
    """The prefilled GitHub link: ?filename=<slug>.json&value=<card>, both percent-encoded."""
    from urllib.parse import quote
    value = json.dumps(json.loads(card_text), ensure_ascii=False, indent=2) + "\n"
    return f"{NEW_FILE_URL}?filename={quote(filename, safe='')}&value={quote(value, safe='')}"

# field -> maximum length in characters; all of them are required except "source"
LIMITS = {
    "title": 80,
    "who": 200,
    "problem": 600,
    "move": 300,
    "judge": 400,
    "risk": 300,
    "game": 20,
    "author": 39,
    "source": 500,
}
REQUIRED = ("title", "who", "problem", "move", "judge", "risk", "game", "author")
OPTIONAL = ("source",)
MAX_BYTES = 8 * 1024
NOT_CARDS = {"schema.json"}  # files in goals/ that are not cards

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SLUG_MAX = 60
AUTHOR_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9_.-]*[A-Za-z0-9])?$")
URL_RE = re.compile(r"^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?::\d+)?(?:[/?#][^\s<>\"]*)?$")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
# a run of digits with spaces, dots, dashes or brackets between them, starting with + or a digit
PHONE_RE = re.compile(r"\+?\(?\d[\d\s().-]{6,}\d")
PHONE_MIN_DIGITS = 9


def _bad_char(s: str) -> str | None:
    """The first control or invisible character in s, described for a human, or None."""
    for ch in s:
        cat = unicodedata.category(ch)
        if cat in ("Cc", "Cf", "Co", "Cs") or ch in (" ", " "):
            name = unicodedata.name(ch, "no name")
            return f"U+{ord(ch):04X} ({name})"
    return None


def _has_phone(s: str) -> bool:
    for m in PHONE_RE.finditer(s):
        if sum(c.isdigit() for c in m.group(0)) >= PHONE_MIN_DIGITS:
            return True
    return False


def norm_title(t: str) -> str:
    return " ".join(t.casefold().split())


def _no_dup_keys(pairs):
    seen = {}
    for k, v in pairs:
        if k in seen:
            raise ValueError(f'the field "{k}" appears twice; keep only one of them')
        seen[k] = v
    return seen


def check_card(path: Path) -> tuple[list[str], str | None]:
    """Problems of one card (plain sentences) and its title (None when unreadable)."""
    errs: list[str] = []
    name = path.name
    stem = path.stem
    example = stem.startswith("_")  # _example.json: a template, not a real card

    if path.suffix != ".json":
        errs.append(f"the file name must end with .json (it is {name!r}).")
    if not example:
        if not SLUG_RE.match(stem) or len(stem) > SLUG_MAX:
            errs.append(
                f"the file name {name!r} is not a slug. Use only small English letters, digits and single "
                f"hyphens, at most {SLUG_MAX} characters before .json, for example 'clinic-entrance-ramp.json'."
            )

    raw = path.read_bytes()
    if len(raw) >= MAX_BYTES:
        errs.append(f"the file is {len(raw)} bytes; it must be smaller than {MAX_BYTES} bytes (8 KB). Shorten the texts.")
        return errs, None
    if raw.startswith(b"\xef\xbb\xbf"):
        errs.append("the file starts with an invisible byte-order mark (BOM). Save it as UTF-8 without BOM.")
        raw = raw[3:]
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as e:
        errs.append(f"the file is not UTF-8 text (bad byte at position {e.start}). Save it as UTF-8.")
        return errs, None
    try:
        data = json.loads(text, object_pairs_hook=_no_dup_keys)
    except ValueError as e:
        if isinstance(e, json.JSONDecodeError):
            errs.append(
                f"the file is not valid JSON: {e.msg} at line {e.lineno}, column {e.colno}. "
                "Check commas, quotes and brackets around that place."
            )
        else:
            errs.append(f"{e}.")
        return errs, None
    if not isinstance(data, dict):
        errs.append("the card must be one JSON object: it starts with { and ends with }.")
        return errs, None

    for key in data:
        if key not in LIMITS:
            errs.append(
                f'the field "{key}" is not part of a goal card. Remove it. Allowed fields: '
                + ", ".join(REQUIRED + OPTIONAL) + "."
            )
    for key in REQUIRED:
        if key not in data:
            errs.append(f'the required field "{key}" is missing. Add it.')

    title = None
    for key, limit in LIMITS.items():
        if key not in data:
            continue
        v = data[key]
        if not isinstance(v, str):
            errs.append(f'the field "{key}" must be text in quotes, not {type(v).__name__}.')
            continue
        if not v.strip():
            errs.append(f'the field "{key}" is empty. Write something in it' + (
                " or remove it." if key in OPTIONAL else "."))
            continue
        if v != v.strip():
            errs.append(f'the field "{key}" starts or ends with spaces. Remove them.')
        if len(v) > limit:
            errs.append(f'the field "{key}" is {len(v)} characters long; the limit is {limit}. Make it shorter.')
        bad = _bad_char(v)
        if bad:
            errs.append(
                f'the field "{key}" contains a control or invisible character {bad}. '
                "Remove it; line breaks and tabs are not allowed inside a field either."
            )
        if EMAIL_RE.search(v):
            errs.append(f'the field "{key}" contains an e-mail address. Remove it: cards are public and must not hold contacts.')
        if key != "source" and _has_phone(v):
            errs.append(f'the field "{key}" looks like it contains a phone number. Remove it: cards are public.')
        if key == "title":
            title = v
        if key == "game" and v not in GAMES:
            errs.append(f'the field "game" is {v!r}; it must be one of: ' + ", ".join(GAMES) + '. Use "new" for a new game.')
        if key == "author" and not AUTHOR_RE.match(v):
            errs.append(
                'the field "author" must be your GitHub login or a nickname: letters, digits, "-", "_" or ".", '
                "no spaces, at most 39 characters."
            )
        if key == "source" and not URL_RE.match(v):
            errs.append('the field "source" must be one web link starting with https:// (or remove the field).')
    for key in data:
        bad = _bad_char(key) if isinstance(key, str) else None
        if bad:
            errs.append(f"a field name contains a control or invisible character {bad}. Retype the field names.")
    return errs, title


def collect(dir_: Path) -> list[Path]:
    return sorted(p for p in dir_.glob("*.json") if p.is_file() and p.name not in NOT_CARDS)


def run(files: list[Path], others: list[Path], out=None) -> int:
    """Check `files`; titles of `others` are compared too (for --file). Returns the number of bad cards."""
    out = out or sys.stdout
    titles: dict[str, Path] = {}
    for p in others:
        if p.resolve() in {f.resolve() for f in files}:
            continue
        try:
            _, t = check_card(p)
        except OSError:
            continue
        if t:
            titles.setdefault(norm_title(t), p)
    bad = 0
    for p in files:
        try:
            errs, t = check_card(p)
        except OSError as e:
            errs, t = [f"the file cannot be read ({e.strerror})."], None
        if t:
            key = norm_title(t)
            if key in titles:
                errs.append(f"another card ({titles[key].name}) already has the title {t!r}. Choose a different title.")
            else:
                titles[key] = p
        if errs:
            bad += 1
            for e in errs:
                print(f"{p.name}: {e}", file=out)
    n = len(files)
    if bad:
        print(f"\n{bad} of {n} card(s) need a fix. Change the card, then run this check again.", file=out)
    else:
        print(f"OK: {n} card(s) checked, no problems.", file=out)
    return bad


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Check goal cards (goals/*.json).")
    ap.add_argument("--dir", type=Path, default=DEFAULT_DIR, help="folder with the cards (default: goals/)")
    ap.add_argument("--file", type=Path, help="check one card; its title is also compared with the cards in --dir")
    ap.add_argument("--link", action="store_true",
                    help="with --file: if the card passes, print GitHub's prefilled new-file link for it")
    a = ap.parse_args(argv)
    if a.link and not a.file:
        print("--link needs --file.", file=sys.stderr)
        return 2
    if a.file:
        if not a.file.is_file():
            print(f"No such file: {a.file}", file=sys.stderr)
            return 2
        files = [a.file]
        others = collect(a.dir) if a.dir.is_dir() else []
    else:
        if not a.dir.is_dir():
            print(f"No such folder: {a.dir}", file=sys.stderr)
            return 2
        files = collect(a.dir)
        others = []
        if not files:
            print(f"No .json cards found in {a.dir}.", file=sys.stderr)
            return 2
    if run(files, others):
        return 1
    if a.link:
        url = new_file_link(a.file.name, a.file.read_text(encoding="utf-8-sig"))
        if len(url) > LINK_MAX:
            print(f"The link would be {len(url)} characters (limit {LINK_MAX}). Send this card through the form "
                  "on https://moves.flyreelstudio.eu instead.")
            return 1
        print(url)
    return 0


if __name__ == "__main__":
    sys.exit(main())
