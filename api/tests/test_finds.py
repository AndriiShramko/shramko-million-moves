"""Tests of api/finds.py: the finds that stand in the main line come over once an hour, whole or not at all. No network."""
from __future__ import annotations

import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import finds  # noqa: E402
import github  # noqa: E402


def blob(raw: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(raw) + raw).hexdigest()


class Finds(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.t, self.asked, self.main, self.over, self.more = 1000.0, [], {}, {}, {}
        self.r = finds.Finds(Path(self.tmp.name), get=self.get, now=lambda: self.t)

    def get(self, url, tag):
        self.asked.append(url)
        name = url.rsplit("/", 1)[1]
        if url in self.over:
            said = self.over[url]
            if isinstance(said, Exception):
                raise said
            return said
        if url == finds.LIST:
            tree = [{"path": n, "type": "blob", "mode": "100644", "sha": blob(b), "size": len(b)} for n, b in self.main.items()]
            return 200, json.dumps({"tree": tree, "truncated": False, **self.more}).encode(), ""
        return 200, self.main[name], ""

    def look(self):
        """One hour later: what it said, and what stands in its file."""
        self.t += finds.EVERY
        self.asked = []
        said = self.r.look()
        return said, json.loads(self.r.file.read_text(encoding="utf-8"))["files"] if self.r.file.exists() else None

    def test_a_find_comes_over_once_and_is_not_fetched_again(self):
        self.main = {"r12.json": '{ "id": "r12", "title": "Żółw" }\n'.encode()}
        self.assertEqual(self.look(), ("read", {"r12.json": '{ "id": "r12", "title": "Żółw" }\n'}))
        self.assertEqual(self.r.file.name, "found.json")
        self.assertEqual(len(self.asked), 2)
        self.main["r40.json"] = b"{}\n"
        self.assertEqual(sorted(self.look()[1]), ["r12.json", "r40.json"])
        self.assertEqual([u.rsplit("/", 1)[1] for u in self.asked[1:]], ["r40.json"])
        self.main["r12.json"] = b"{ }\n"
        self.assertEqual(self.look()[1]["r12.json"], "{ }\n", "a file that has changed is fetched again")
        del self.main["r12.json"]
        self.assertEqual(sorted(self.look()[1]), ["r40.json"], "what is taken out there is out here")

    def test_only_once_an_hour(self):
        self.assertGreaterEqual(finds.EVERY, 3600)
        self.look()
        self.t += 60
        self.asked = []
        self.assertEqual((self.r.look(), self.asked), ("", []))

    def test_a_new_start_of_the_service_fetches_nothing_twice(self):
        self.main = {"r12.json": b"{}\n"}
        self.look()
        self.r = finds.Finds(Path(self.tmp.name), get=self.get, now=lambda: self.t)
        self.look()
        self.assertEqual(self.asked, [finds.LIST])

    def test_what_is_no_find_is_not_even_asked_for(self):
        big = b" " * (finds.BIG + 1)
        self.main = {"README.md": b"x", "r1.json.js": b"x", "../r2.json": b"x", "r3.json?x=1": b"x", "r4.json": big, "R5.json": b"x", "r6.json\n": b"x"}
        self.assertEqual(self.look(), ("read", {}))
        self.assertEqual(self.asked, [finds.LIST])
        row = {"path": "r7.json", "type": "blob", "mode": "120000", "sha": blob(b"/etc/passwd"), "size": 11}
        self.more = {"tree": [row, None, 7, {"path": "r8.json"}, {**row, "type": "tree"}, {**row, "mode": "100644", "sha": "x"}]}
        self.assertEqual(self.look(), ("read", {}))
        self.assertEqual(self.asked, [finds.LIST], "a link, a folder and a row without a sum are no files")

    def test_the_text_has_to_be_the_one_that_stands_there(self):
        self.main = {"r12.json": b"{}\n", "r13.json": b"{}\n", "r14.json": b"\xff\xfe\n"}
        self.over = {finds.FILE % "r12.json": (200, b'{"other":1}\n', "")}
        self.assertEqual(self.look()[1], {"r13.json": "{}\n"}, "an old copy of a cache, or something else: not taken")
        self.over = {}
        self.assertEqual(sorted(self.look()[1]), ["r12.json", "r13.json"], "asked again an hour later")

    def test_silent_or_strange_and_the_last_good_copy_stays(self):
        self.main = {"r12.json": b"{}\n"}
        self.look()
        for bad in [(404, b"", ""), (500, b"", ""), (200, b"{", ""), (200, b"[]", ""), (200, b'{"tree":7}', ""), (200, b" " * (github.MOST + 1), ""), TimeoutError()]:
            self.over = {finds.LIST: bad}
            said, files = self.look()
            self.assertNotEqual(said, "read")
            self.assertEqual(files, {"r12.json": "{}\n"}, str(bad)[:40])
        self.over, self.more = {}, {"truncated": True}
        self.assertEqual(self.look()[1], {"r12.json": "{}\n"})
        self.main["r13.json"], self.more = b"{}\n", {}
        self.over = {finds.FILE % "r13.json": TimeoutError()}
        self.assertEqual(self.look()[1], {"r12.json": "{}\n"}, "one that does not come leaves the others alone")

    def test_many_at_once_come_over_piece_by_piece(self):
        self.main = {f"r{i}.json": b'{"n":%d}\n' % i for i in range(finds.FRESH + 5)}
        self.assertEqual(len(self.look()[1]), finds.FRESH)
        self.assertEqual(len(self.look()[1]), finds.FRESH + 5)

    def test_too_much_means_a_long_pause(self):
        self.over = {finds.LIST: (429, b"", "")}
        self.look()
        self.t += finds.EVERY
        self.asked = []
        self.assertEqual((self.r.look(), self.asked), ("", []))
        self.t += github.REST
        self.r.look()
        self.assertEqual(self.asked, [finds.LIST])

    def test_no_folder_there_yet_is_nothing_to_talk_about(self):
        self.over = {finds.LIST: (404, b"", "")}
        self.assertEqual(self.look(), ("", None))

    def test_the_addresses_are_fixed(self):
        self.assertEqual(finds.LIST, "https://api.github.com/repos/AndriiShramko/shramko-million-moves/git/trees/main:problems/found")
        self.assertEqual(finds.FILE % "r1.json", "https://raw.githubusercontent.com/AndriiShramko/shramko-million-moves/main/problems/found/r1.json")
        self.assertLessEqual(3600 // github.EVERY * (github.PAGES + github.ASKS) + 3600 // finds.EVERY, 50, "both together stay under the 60 an hour")

    def test_no_world_no_file(self):
        r = finds.Finds(Path(self.tmp.name) / "none", get=self.get, now=lambda: self.t)
        self.assertEqual((r.look(), self.asked), ("", []))


if __name__ == "__main__":
    unittest.main()
