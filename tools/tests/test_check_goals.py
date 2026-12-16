"""Tests of tools/check_goals.py.

Run from the repository root:   python -m unittest discover -s tools/tests -v
Stdlib only. Every rule has a pair: a good card passes, the same card with one thing broken fails
with the plain-language message for that rule (negative control inside each test).
"""
from __future__ import annotations

import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

TOOLS = Path(__file__).resolve().parents[1]
ROOT = TOOLS.parent
sys.path.insert(0, str(TOOLS))
import check_goals as cg  # noqa: E402

GOOD = {
    "title": "Three steps at a test door",
    "who": "Wheelchair users",
    "problem": "A door has three steps and no ramp.",
    "move": "Make a way in for a wheelchair from plywood.",
    "judge": "A wheel must roll through; slope and width are checked.",
    "risk": "A tile could be taken for a building plan.",
    "game": "no-steps",
    "author": "test-user",
    "source": "https://example.org/page?a=1",
}


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def put(self, name: str, card=None, raw: bytes | None = None) -> Path:
        p = self.dir / name
        if raw is None:
            raw = json.dumps(GOOD if card is None else card, ensure_ascii=False, indent=2).encode("utf-8")
        p.write_bytes(raw)
        return p

    def errs(self, name: str = "a-card.json", card=None, raw: bytes | None = None) -> list[str]:
        return cg.check_card(self.put(name, card, raw))[0]

    def changed(self, **kw) -> dict:
        c = dict(GOOD)
        for k, v in kw.items():
            if v is None:
                c.pop(k, None)
            else:
                c[k] = v
        return c

    def assertFails(self, errs: list[str], needle: str):
        self.assertTrue(any(needle in e for e in errs), f"expected {needle!r} in {errs}")


class Rules(Base):
    def test_good_card_passes(self):
        self.assertEqual(self.errs(), [])

    def test_source_is_optional(self):
        self.assertEqual(self.errs(card=self.changed(source=None)), [])

    def test_required_fields(self):
        for f in cg.REQUIRED:
            with self.subTest(field=f):
                self.assertFails(self.errs(card=self.changed(**{f: None})), f'required field "{f}" is missing')

    def test_unknown_field(self):
        self.assertFails(self.errs(card=self.changed(extra="x")), '"extra" is not part of a goal card')

    def test_lengths(self):
        for f, limit in cg.LIMITS.items():
            if f in ("game", "author", "source"):
                continue
            with self.subTest(field=f):
                self.assertEqual(self.errs(card=self.changed(**{f: "a" * limit})), [])
                self.assertFails(self.errs(card=self.changed(**{f: "a" * (limit + 1)})), f"the limit is {limit}")

    def test_author_length_and_shape(self):
        self.assertEqual(self.errs(card=self.changed(author="a" * 39)), [])
        self.assertFails(self.errs(card=self.changed(author="a" * 40)), "the limit is 39")
        self.assertFails(self.errs(card=self.changed(author="two words")), 'field "author" must be')

    def test_empty_and_not_text(self):
        self.assertFails(self.errs(card=self.changed(who="   ")), '"who" is empty')
        self.assertFails(self.errs(card=self.changed(who=5)), '"who" must be text')
        self.assertFails(self.errs(card=self.changed(who=" padded")), "starts or ends with spaces")

    def test_known_game(self):
        for g in cg.GAMES:
            self.assertEqual(self.errs(card=self.changed(game=g)), [], g)
        self.assertFails(self.errs(card=self.changed(game="chess")), 'the field "game" is \'chess\'')

    def test_https_source(self):
        self.assertFails(self.errs(card=self.changed(source="http://example.org")), "starting with https://")
        self.assertFails(self.errs(card=self.changed(source="https://exa mple.org")), "starting with https://")
        self.assertFails(self.errs(card=self.changed(source="javascript:alert(1)")), "starting with https://")

    def test_file_name_is_slug(self):
        self.assertEqual(self.errs("good-name-2.json"), [])
        for bad in ("Bad-Name.json", "two--hyphens.json", "space name.json", "-start.json", "a" * 61 + ".json"):
            with self.subTest(name=bad):
                self.assertFails(self.errs(bad), "is not a slug")
        self.assertFails(self.errs("card.txt"), "must end with .json")

    def test_example_file_skips_slug_rule_only(self):
        self.assertEqual(self.errs("_example.json"), [])
        self.assertFails(self.errs("_example.json", card=self.changed(title=None)), "is missing")

    def test_email(self):
        self.assertFails(self.errs(card=self.changed(problem="Write to someone@example.com please")), "e-mail address")

    def test_phone(self):
        for ph in ("+48 600 123 456", "(555) 123-4567", "600123456"):
            with self.subTest(phone=ph):
                self.assertFails(self.errs(card=self.changed(risk=f"Call {ph}")), "phone number")
        # numbers that are not phones stay allowed
        ok = self.changed(problem="5,000 people, 4 doors; found 31 of 40 in 6:12; 26 circles; tile 50.")
        self.assertEqual(self.errs(card=ok), [])

    def test_control_and_invisible_characters(self):
        for ch in ("\n", "\t", "\x00", "​", "‮"):
            with self.subTest(ch=repr(ch)):
                self.assertFails(self.errs(card=self.changed(move=f"go{ch}left")), "control or invisible character")

    def test_size(self):
        big = self.changed()
        raw = json.dumps(big).encode() + b" " * cg.MAX_BYTES
        self.assertFails(self.errs(raw=raw), "smaller than 8192 bytes")
        self.assertEqual(self.errs(raw=json.dumps(big).encode() + b" " * 100), [])

    def test_not_json_bom_duplicate_keys_and_array(self):
        self.assertFails(self.errs(raw=b'{"title": "x",}'), "not valid JSON")
        self.assertFails(self.errs(raw=b"[]"), "one JSON object")
        self.assertFails(self.errs(raw=b'{"title": "a", "title": "b"}'), "appears twice")
        self.assertFails(self.errs(raw=b"\xef\xbb\xbf" + json.dumps(GOOD).encode()), "byte-order mark")
        self.assertFails(self.errs(raw=b'{"title": "\xff"}'), "not UTF-8")


class Folder(Base):
    def run_main(self, *args) -> tuple[int, str]:
        out = io.StringIO()
        old = sys.stdout
        sys.stdout = out
        try:
            code = cg.main(list(args))
        finally:
            sys.stdout = old
        return code, out.getvalue()

    def test_duplicate_titles(self):
        self.put("one.json")
        self.put("two.json", self.changed(title="Another title"))
        self.assertEqual(self.run_main("--dir", str(self.dir))[0], 0)
        self.put("three.json", self.changed(title="  three STEPS at a test   door "))
        code, out = self.run_main("--dir", str(self.dir))
        self.assertEqual(code, 1)
        self.assertIn("already has the title", out)

    def test_file_mode_compares_titles_with_folder(self):
        self.put("one.json")
        other = Path(self.tmp.name) / "sub"
        other.mkdir()
        p = other / "new-card.json"
        p.write_text(json.dumps(GOOD), encoding="utf-8")
        code, out = self.run_main("--file", str(p), "--dir", str(self.dir))
        self.assertEqual(code, 1, out)
        self.assertIn("already has the title", out)
        p.write_text(json.dumps(self.changed(title="Fresh title")), encoding="utf-8")
        self.assertEqual(self.run_main("--file", str(p), "--dir", str(self.dir))[0], 0)

    def test_file_mode_does_not_clash_with_itself(self):
        p = self.put("one.json")
        self.assertEqual(self.run_main("--file", str(p), "--dir", str(self.dir))[0], 0)

    def test_schema_json_is_not_a_card(self):
        self.put("one.json")
        (self.dir / "schema.json").write_text("{}", encoding="utf-8")
        self.assertEqual(self.run_main("--dir", str(self.dir))[0], 0)

    def test_usage_errors(self):
        self.assertEqual(self.run_main("--dir", str(self.dir / "missing"))[0], 2)
        self.assertEqual(self.run_main("--dir", str(self.dir))[0], 2)  # empty folder


class Link(Base):
    """The prefilled GitHub link must carry the exact card and file name through percent-encoding."""

    def decode(self, url: str) -> tuple[str, str, dict]:
        from urllib.parse import parse_qs, urlsplit
        u = urlsplit(url)
        self.assertEqual(f"{u.scheme}://{u.netloc}{u.path}", cg.NEW_FILE_URL)
        q = parse_qs(u.query, keep_blank_values=True, strict_parsing=True)
        self.assertEqual(sorted(q), ["filename", "value"])
        return q["filename"][0], q["value"][0], json.loads(q["value"][0])

    def test_round_trip_with_awkward_characters(self):
        card = self.changed(problem='Quotes " & ampersand + plus # hash % percent ? / = ; Zürich, Łódź, 東京 — dash',
                            source="https://example.org/a?b=1&c=2#d")
        p = self.put("awkward-card.json", card)
        url = cg.new_file_link(p.name, p.read_text(encoding="utf-8"))
        for ch in ' "&+#{}\n':
            self.assertNotIn(ch, url.split("&value=", 1)[1], repr(ch))
        name, value, data = self.decode(url)
        self.assertEqual(name, "awkward-card.json")
        self.assertEqual(data, card)
        # negative control: a naive link (no encoding) loses the text after "&" and "#"
        naive = f"{cg.NEW_FILE_URL}?filename={p.name}&value={json.dumps(card, ensure_ascii=False)}"
        from urllib.parse import parse_qs, urlsplit
        broken = parse_qs(urlsplit(naive).query).get("value", [""])[0]
        self.assertNotEqual(broken, json.dumps(card, ensure_ascii=False))

    def test_cli_prints_link_only_for_a_good_card(self):
        p = self.put("good-card.json")
        out = io.StringIO()
        old, sys.stdout = sys.stdout, out
        try:
            code = cg.main(["--file", str(p), "--dir", str(self.dir), "--link"])
        finally:
            sys.stdout = old
        self.assertEqual(code, 0)
        url = out.getvalue().strip().splitlines()[-1]
        self.assertEqual(self.decode(url)[2], GOOD)
        bad = self.put("bad-card.json", self.changed(game="chess"))
        out = io.StringIO()
        old, sys.stdout = sys.stdout, out
        try:
            code = cg.main(["--file", str(bad), "--dir", str(self.dir), "--link"])
        finally:
            sys.stdout = old
        self.assertEqual(code, 1)
        self.assertNotIn("https://github.com", out.getvalue())

    def test_repo_cards_fit_in_a_link(self):
        for p in cg.collect(ROOT / "goals"):
            url = cg.new_file_link(p.name, p.read_text(encoding="utf-8"))
            self.assertLess(len(url), cg.LINK_MAX, p.name)
            self.assertEqual(self.decode(url)[2], json.loads(p.read_text(encoding="utf-8")))


class RepoCards(unittest.TestCase):
    def test_prompt_is_short_and_lists_every_game(self):
        text = (ROOT / "prompts" / "goal-card.txt").read_text(encoding="utf-8")
        self.assertLess(len(text), 1800)
        for g in cg.GAMES:
            self.assertIn(g, text)
        self.assertIn(cg.NEW_FILE_URL + "?filename=", text)

    def test_readme_holds_the_same_prompt(self):
        prompt = (ROOT / "prompts" / "goal-card.txt").read_text(encoding="utf-8").strip()
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn(prompt, readme)


    def test_repo_cards_pass(self):
        files = cg.collect(ROOT / "goals")
        self.assertGreaterEqual(len(files), 4)
        self.assertEqual(cg.run(files, [], out=io.StringIO()), 0)

    def test_schema_matches_checker(self):
        s = json.loads((ROOT / "goals" / "schema.json").read_text(encoding="utf-8"))
        self.assertEqual(tuple(s["required"]), cg.REQUIRED)
        self.assertEqual(set(s["properties"]), set(cg.LIMITS))
        for f, limit in cg.LIMITS.items():
            self.assertEqual(s["properties"][f]["maxLength"], limit, f)
        self.assertEqual(tuple(s["properties"]["game"]["enum"]), cg.GAMES)
        self.assertFalse(s["additionalProperties"])


if __name__ == "__main__":
    unittest.main()
