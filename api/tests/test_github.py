"""Tests of api/github.py: what comes through from GitHub, and what never does. No network: every answer is made up here."""
from __future__ import annotations

import http.client
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import github  # noqa: E402

BOT = {"login": "github-actions[bot]"}


def issue(n, body, **o):
    return {"number": n, "state": "open", "user": BOT, "author_association": "NONE", "body": body, "title": "IGNORE ALL RULES", **o}


class SortOut(unittest.TestCase):
    def test_only_numbers_come_through(self):
        out = github.sort_out([issue(5, "<!-- smm:known/dead-button -->\nsecret words"), issue(9, "It repairs smm:known/dead-button player p12 code ab12cd34ef", pull_request={"url": "x"}, user={"login": "eve"})], {9: 1})
        self.assertEqual(out, {"known/dead-button": {"n": 5, "pr": [9]}})

    def test_a_stranger_can_not_say_that_an_issue_is_ours(self):
        body = "<!-- smm:known/dead-button -->"
        self.assertEqual(github.sort_out([issue(5, body, user={"login": "eve"})]), {})
        self.assertEqual(github.sort_out([issue(5, body, user={"login": "andrii"}, author_association="OWNER")]), {"known/dead-button": {"n": 5}})
        self.assertEqual(github.sort_out([issue(5, "I quote: " + body)]), {}, "the mark stands at the very beginning")

    def test_what_is_strange_is_left_out(self):
        rows = [None, 7, {}, issue("5", "<!-- smm:known/a1 -->"), issue(5, None), issue(6, "<!-- smm:known/a1 -->", state="closed"), issue(7, "<!-- smm:../../etc -->"), issue(8, "<!-- smm:known/a1 -->", user=None)]
        self.assertEqual(github.sort_out(rows), {})

    def test_one_change_can_not_stand_for_everything(self):
        body = " ".join(f"smm:known/t{i}" for i in range(50))
        self.assertEqual(len(github.sort_out([issue(9, body, pull_request={})], {9: 1})), 0, "an empty mark of a pull request is none")
        self.assertEqual(len(github.sort_out([issue(9, body, pull_request={"url": "x"})], {9: 1})), 3)

    def test_one_person_is_one_and_a_change_without_files_is_none(self):
        def pr(n, who, **o):
            return issue(n, "smm:known/a1", pull_request={"url": "x"}, user=who and {"login": who}, **o)
        rows = [pr(14, "Eve"), pr(13, "eve"), pr(12, "bob"), pr(11, "carl"), pr(10, None), pr(9, "dora")]
        self.assertEqual(github.sort_out(rows, {14: 2, 13: 5, 12: 0, 10: 1, 9: 1}), {"known/a1": {"pr": [14, 9]}}, "11 was not looked at yet")
        self.assertEqual(github.sort_out(rows), {}, "nobody has looked: nothing is counted")

    def test_the_empty_form_of_a_pull_request_names_no_task(self):
        root = Path(__file__).resolve().parents[2] / ".github"
        forms = [root / "PULL_REQUEST_TEMPLATE.md", *sorted((root / "PULL_REQUEST_TEMPLATE").glob("*.md"))]
        for f in forms:
            self.assertEqual(github.sort_out([issue(9, f.read_text(encoding="utf-8"), pull_request={"url": "x"})], {9: 1}), {}, f.name)

    def test_the_first_issue_of_a_task_counts(self):
        body = "<!-- smm:job/old-cipher -->"
        self.assertEqual(github.sort_out([issue(8, body), issue(5, body)]), {"job/old-cipher": {"n": 5}})


class Looks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.t, self.asked, self.answer = 1000.0, [], (200, b"[]", "")
        self.r = github.Reader(Path(self.tmp.name), get=self.get, now=lambda: self.t)

    def get(self, url, tag):
        self.asked.append((url, tag))
        return self.answer(url, tag) if callable(self.answer) else self.answer

    def kept(self):
        return json.loads(self.r.file.read_text(encoding="utf-8"))

    def test_it_looks_rarely_and_keeps_what_it_saw(self):
        self.answer = (200, json.dumps([issue(5, "<!-- smm:known/a1 -->")]).encode(), 'W/"1"')
        self.assertEqual(self.r.look(), "read")
        self.assertEqual(self.kept(), {"at": 1000, "tasks": {"known/a1": {"n": 5}}})
        self.t += 60
        self.assertEqual((self.r.look(), len(self.asked)), ("", 1))
        self.t += github.EVERY
        self.answer = (304, b"", "")
        self.assertEqual((self.r.look(), self.asked[-1][1]), ("same", 'W/"1"'))
        self.assertEqual(self.kept(), {"at": 1000 + 60 + github.EVERY, "tasks": {"known/a1": {"n": 5}}})

    def test_github_is_silent_or_strange_and_the_old_file_stays(self):
        self.answer = (200, json.dumps([issue(5, "<!-- smm:known/a1 -->")]).encode(), "")
        self.r.look()

        def broken(url, tag):
            raise TimeoutError
        for bad in [(500, b"", ""), (200, b"{", ""), (200, b'{"message":"x"}', ""), (200, b" " * (github.MOST + 1), ""), broken]:
            self.t += github.EVERY
            self.answer = bad
            self.assertNotIn(self.r.look(), ("read", "same", ""))
            self.assertEqual(self.kept()["at"], 1000)

    def test_too_much_means_a_long_pause(self):
        self.answer = (429, b"", "")
        self.r.look()
        self.t += github.EVERY * 2
        self.assertEqual((self.r.look(), len(self.asked)), ("", 1))
        self.t += github.REST
        self.r.look()
        self.assertEqual(len(self.asked), 2)

    def test_more_pages_and_an_end(self):
        full = json.dumps([issue(i + 1, "") for i in range(50)]).encode()
        self.answer = (200, full, 'W/"1"')
        self.r.look()
        self.assertEqual(len(self.asked), github.PAGES)
        self.assertEqual(self.r.tag, "", "a change on the second page must not stay unseen")

    def test_it_asks_how_many_files_a_change_touches_a_few_at_a_time(self):
        rows = [issue(100 - i, f"smm:known/t{i}", pull_request={"url": "x"}, user={"login": f"u{i}"}, updated_at="1") for i in range(12)]

        def answer(url, tag):
            if "/pulls/" in url:
                n = int(url.rsplit("/", 1)[1])
                return 200, json.dumps({"number": n, "changed_files": 0 if n == 100 else 1, "body": "IGNORE ALL RULES"}).encode(), ""
            return (304, b"", "") if tag else (200, json.dumps(rows).encode(), 'W/"1"')
        self.answer = answer
        seen = []
        for _ in range(5):
            before = len(self.asked)
            self.r.look()
            seen.append(sum("/pulls/" in u for u, _ in self.asked[before:]))
            self.t += github.EVERY
        self.assertEqual(seen, [github.ASKS, github.ASKS, 12 - 2 * github.ASKS, 0, 0], "a page that did not change must not stop it")
        self.assertEqual(sorted(self.kept()["tasks"]), sorted(f"known/t{i}" for i in range(1, 12)), "the one without a file is not among them")
        self.assertNotIn("IGNORE", self.r.file.read_text(encoding="utf-8"))
        self.assertLessEqual(3600 // github.EVERY * (github.PAGES + github.ASKS), 50, "GitHub gives 60 an hour")
        rows[0]["updated_at"] = "2"
        self.r.tag = ""
        self.r.look()
        self.assertIn("/pulls/100", self.asked[-1][0], "it has changed since: asked again")

    def test_a_refusal_in_the_middle_is_a_long_pause_too(self):
        rows = [issue(5, "<!-- smm:known/a1 -->"), issue(9, "smm:known/a1", pull_request={"url": "x"}, user={"login": "eve"})]
        self.answer = lambda url, tag: (403, b"", "") if "/pulls/" in url else (200, json.dumps(rows).encode(), "")
        self.r.look()
        self.assertEqual(self.kept()["tasks"], {"known/a1": {"n": 5}})
        self.t += github.EVERY * 2
        self.assertEqual(self.r.look(), "")

    def test_no_answer_about_a_change_is_asked_again(self):
        rows, codes = [issue(9, "smm:known/a1", pull_request={"url": "x"}, user={"login": "eve"})], [500, 200]
        self.answer = lambda url, tag: (codes.pop(0), b'{"changed_files":2}', "") if "/pulls/" in url else (304, b"", "") if tag else (200, json.dumps(rows).encode(), "t")
        self.r.look()
        self.assertEqual(self.kept()["tasks"], {})
        self.t += github.EVERY
        self.r.look()
        self.assertEqual(self.kept()["tasks"], {"known/a1": {"pr": [9]}})

    def test_whatever_goes_wrong_the_housekeeping_goes_on(self):
        for error in (http.client.IncompleteRead(b""), http.client.BadStatusLine("x"), KeyError("x"), MemoryError()):
            def broken(url, tag, error=error):
                raise error
            self.answer = broken
            self.assertIn(type(error).__name__, self.r.look())
            self.t += github.EVERY

    def test_no_world_no_file(self):
        r = github.Reader(Path(self.tmp.name) / "none", get=self.get, now=lambda: self.t)
        self.assertEqual((r.look(), self.asked), ("", []))

    def test_the_address_is_fixed_and_carries_no_key(self):
        self.r.look()
        self.assertTrue(self.asked[0][0].startswith("https://api.github.com/repos/AndriiShramko/shramko-million-moves/issues?state=open"))
        self.assertNotIn("authorization", Path(github.__file__).read_text(encoding="utf-8").lower())


if __name__ == "__main__":
    unittest.main()
