"""Local preview of site/dist with the real CSP header from deploy/nginx.conf and a tiny /api stub.

python site/tools/serve.py [port]          (default 8787)
MM_API_FAIL=1 python site/tools/serve.py   every /api/report and /api/lead answers 503 (test "text is kept")
MM_WORLD=http://127.0.0.1:8095 …           passes /world /play /w /mcp /api/world to a local world server, as nginx does,
                                           so that an AI that knows only this address can try the whole way in
MM_DIST=<folder> …                         serves another build (site/build.mjs writes one with MM_SITE and MM_DIST)
MM_LOG=<file> …                            one line for each request: how many steps does an AI need that knows only the address?
Not for production: nginx serves the release (deploy/nginx.conf).
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = Path(os.environ.get("MM_DIST") or ROOT / "dist").resolve()
WORLD = os.environ.get("MM_WORLD", "").rstrip("/")
TO_WORLD = re.compile(r"/(play|w|mcp|world|api/world)(/|$)")
CARDS = {"/.well-known/ai-catalog.json": "application/ai-catalog+json", "/.well-known/api-catalog": "application/linkset+json"}
CONF = (ROOT.parent / "deploy" / "nginx.conf").read_text(encoding="utf-8")


def rules(name):
    """The lines of `map $uri $name` in nginx.conf, with the other maps of $uri that they name put in (their default)."""
    block = re.search(r"map \$uri \$%s \{(.*?)\n\}" % name, CONF, re.S).group(1)
    found = dict((k.strip('"'), v.strip('"')) for k, v in re.findall(r'^\s+("[^"]*"|\S+)\s+("[^"]*"|\S+);', block, re.M))
    return {k: re.sub(r"\$(moves_\w+)", lambda m: rules(m[1])["default"], v) for k, v in found.items()}


CSP_OF = {k: v for k, v in rules("moves_csp").items() if k.startswith("/")}  # a page with rules of its own
CSP = rules("moves_csp")["default"]
LANGS = ("en", "es", "pl", "ru")
FAIL = os.environ.get("MM_API_FAIL") == "1"
STEPS = os.environ.get("MM_LOG", "")
LOG = []


class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".md": "text/markdown; charset=utf-8",
                      ".js": "application/javascript", ".mjs": "application/javascript", ".woff2": "font/woff2",
                      ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".json": "application/json"}

    server_version, sys_version = "trial", ""

    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(DIST), **k)

    def end_headers(self):
        self.send_header("Content-Security-Policy", CSP_OF.get(self.path.split("?")[0], CSP))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *a):
        pass

    def log_request(self, code="-", size="-"):
        if STEPS:
            with open(STEPS, "a", encoding="utf-8") as f:
                f.write(f"{int(code)} {self.command} {self.path} | {self.headers.get('Accept', '')[:60]} | {self.headers.get('User-Agent', '')[:60]}\n")

    def _to_world(self, body=None):
        keep = {k: v for k, v in self.headers.items() if k.lower() in ("accept", "content-type", "accept-language", "mcp-session-id", "mcp-protocol-version", "authorization", "cookie", "origin", "user-agent", "x-mm-guest", "x-mm-test")}
        try:
            r = urllib.request.urlopen(urllib.request.Request(WORLD + self.path, data=body, headers=keep, method=self.command), timeout=30)
        except urllib.error.HTTPError as e:
            r = e
        data = r.read()
        self.send_response(r.status)
        for k, v in r.headers.items():
            if k.lower() in ("content-type", "location", "mcp-session-id", "set-cookie"):
                self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        SimpleHTTPRequestHandler.end_headers(self)
        self.wfile.write(data)

    def _file(self, fs, kind):
        body = fs.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0]
        markdown = "text/markdown" in self.headers.get("Accept", "")
        if WORLD and TO_WORLD.match(path) and path not in CARDS:
            return self._to_world()
        if path in CARDS:
            return self._file(DIST / path.lstrip("/"), CARDS[path])
        terminal = self.headers.get("Accept", "*/*") == "*/*" and re.match(r"(curl|wget)/", self.headers.get("User-Agent", ""), re.I)
        if path == "/" and (markdown or terminal) and (DIST / "index.md").is_file():
            return self._file(DIST / "llms.txt", "text/markdown; charset=utf-8")
        if path == "/":
            return self._redirect("/en/")
        if path in ("/fpv", "/fpv/"):
            return self._redirect("/en/fpv/")
        if markdown and re.match(r"/(en|es|pl|ru)/", path) and path.endswith("/") and (DIST / path.lstrip("/") / "index.md").is_file():
            return self._file(DIST / path.lstrip("/") / "index.md", "text/markdown; charset=utf-8")
        if re.fullmatch(r"/(en|es|pl|ru)", path):
            return self._redirect(path + "/")
        if path == "/api/world/health":
            return self._json(200, {"ok": True, "players": 3, "moves": 42, "worlds": 15})
        if path == "/api/world/fame":
            side = {"host": 0, "helper": 0, "hunter": 0, "trader": 0, "thinker": 0, "author": 0}
            return self._json(200, {"season": "2026-12", "players": 3, "top": [
                {"name": "Ola", "title": "Host", "score": 180, "sides": dict(side, host=150, author=60), "github": ""},
                {"name": "Tomas", "title": "Hunter", "score": 120, "sides": dict(side, hunter=100, thinker=40), "github": "tomas-example"},
                {"name": "Mira", "title": "Thinker", "score": 90, "sides": dict(side, thinker=90), "github": ""}], "fresh": [], "sides": list(side)})
        if path == "/api/world/problem":
            return self._json(200, {"open": 1, "list": [{"id": "p1", "title": "The bus stop has no shade in summer", "state": "open", "step": {"id": 1, "text": "Find three shops that sell sun sails", "min": 10, "easy": True}},
                                                        {"id": "p2", "title": "<img src=x onerror=alert(1)> stays a text", "state": "open", "step": {"id": 2, "text": "", "min": 5}}]})
        if path == "/api/world/news":
            return self._json(200, {"version": "2026-12-24", "news": [{"id": "n1", "at": "2026-12-24T17:00:00Z", "kind": "new", "who": {"en": "You can now fly a drone over everything that people built here.", "ru": "Теперь можно летать на дроне над всем, что здесь построили люди."}}]})
        if path.startswith("/api/"):
            return self._json(404, {"ok": False})
        fs = DIST / path.lstrip("/")
        if path.endswith("/"):
            fs = fs / "index.html"
        if not fs.exists():
            body = (DIST / "404.html").read_bytes()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()

    def do_DELETE(self):
        return self._to_world() if WORLD and TO_WORLD.match(self.path.split("?")[0]) else self._json(404, {"ok": False})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n)
        if WORLD and TO_WORLD.match(self.path.split("?")[0]):
            return self._to_world(raw)
        try:
            body = json.loads(raw or b"{}")
        except ValueError:
            return self._json(400, {"ok": False})
        LOG.append((self.path, body))
        print("POST", self.path, json.dumps(body)[:160], flush=True)
        if self.path in ("/api/e", "/api/world/came", "/api/world/here"):
            self.send_response(204)
            self.end_headers()
            return
        if FAIL:
            return self._json(503, {"ok": False})
        if self.path == "/api/report":
            if body.get("kind") not in ("bug", "idea", "error") or not body.get("message"):
                return self._json(400, {"ok": False})
            return self._json(200, {"ok": True, "id": "R-20261216-0001", "diagnostics": bool(body.get("diagnosticsConsent")), "delivered": True})
        if self.path == "/api/lead":
            if body.get("consent") is not True or "@" not in str(body.get("email")):
                return self._json(400, {"ok": False})
            return self._json(200, {"ok": True, "id": "L-20261216-abcd1234", "delivered": True})
        return self._json(404, {"ok": False})

    def _redirect(self, to):
        self.send_response(302)
        self.send_header("Location", to)
        self.end_headers()

    def _json(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
    print(f"http://127.0.0.1:{port}/  (CSP from deploy/nginx.conf){' API FAIL mode' if FAIL else ''}", flush=True)
    ThreadingHTTPServer.allow_reuse_address = os.name != "nt"  # on Windows it would let two servers share the port, and a check would read the old build
    ThreadingHTTPServer.request_queue_size = 128  # five by default: a page opened in several windows at once was refused
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
