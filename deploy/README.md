# Deploying Shramko Million Moves

The site is static; the game's world page (`living/`) runs in the visitor's browser and talks to the
world server. The hub serves the built files
from `site/dist/` (written by `npm run build`) and a tiny API (feedback, reports, counters, health). Nothing is built on the hub.
The hub is shared with other services, so these scripts never touch anything that is not ours.

## Settings: `deploy/hub.env`

Everything about the hub (address, SSH port, user, key, paths) lives in `deploy/hub.env`, which is
gitignored. Copy [`hub.env.example`](hub.env.example) and fill it in. The scripts **parse** it
(one `MOVES_NAME=value` per line). They never source it, because Git Bash rewrites exported values
that look like paths (`/srv/moves` becomes `C:/Program Files/Git/srv/moves`).

Every hub command below goes through [`hub.sh`](hub.sh), which reads the same file. `$BASE` and
`$BACKUPS` are set for the command:

```bash
bash deploy/hub.sh 'docker ps --filter name=moves-'
bash deploy/hub.sh 'cd "$BASE" && ls -la'
bash deploy/hub.sh                       # interactive shell
```

## What is where on the hub

| Path (`$BASE` = `MOVES_BASE`) | What it is |
|---|---|
| `$BASE/compose.yml` | `moves-web` (nginx, static site, on `web-proxy` + `moves-internal`) and `moves-api` (python, `moves-internal` only). No host ports. |
| `$BASE/nginx.conf` | copy of [`nginx.conf`](nginx.conf), mounted read-only into `moves-web` as a single file |
| `$BASE/config.env` | `TG_BOT_TOKEN`, `TG_CHAT_ID` for the API. Secrets: only on the hub, never in git |
| `$BASE/api/` | the API code, mounted read-only at `/app` in `moves-api` |
| `$BASE/data/` | what the API stores (reports, leads, counters) |
| `$BASE/living/` | the living world (`living/client`, `seed`, `server`), mounted read-only at `/app` in `moves-world` (node, on `moves-cage` only: no internet, no host port) |
| `/var/cache/nginx/moves-page` inside `moves-web` | nginx's own store of the files of the world's page, 24 MB at most, filled by itself and empty after the container is made anew. Nothing has to be emptied at a release: see the remark at `proxy_cache_path` in [`nginx.conf`](nginx.conf). `moves-web` has a disk of its own that can be written; whoever makes it `read_only` gives it `tmpfs: ["/var/cache/nginx:size=32m", "/var/run"]` |
| `$BASE/data/world/` | what players built: `world.jsonl` (the state), what players told the makers: `wishes.jsonl`, `notes.jsonl`, `private.jsonl`, `reports.jsonl`, `marks.jsonl`, `faults.json` (none grows over 12 MB; the game promises that the keepers read them, so before every new version: `bash deploy/inbox.sh`), `admin.json`. Never replaced by a deploy |
| `$MOVES_BACKUPS/moves-world-<UTC>.tgz` | a copy of `data/world`, written by every `world.sh`; the newest 14 are kept |
| `$BASE/releases/<id>/` | unpacked releases; the newest `MOVES_KEEP_RELEASES` (5) are kept, plus the previous live one |
| `$BASE/releases/current` | symlink to the live release; nginx serves `/srv/releases/current` |
| `$BASE/incoming/` | uploads in flight (removed after unpacking) |
| `$MOVES_BACKUPS/moves-predeploy-<UTC>-<id>.tgz` | written before every switch; the newest `MOVES_KEEP_BACKUPS` (10) are kept |

**The release id** is the `sha` in the build's own `release.json`. `the site build`
writes it as `{"sha": "<12 hex>", "built": "<time>"}`, and it is a content hash of the build. The
page reads `/release.json`, its error reports carry the same `sha`, and the hub keeps the release
in `releases/<sha>/`. So all three name the same release.

- If a build has no `release.json` with a `sha`, `deploy.sh` computes a content hash itself and
  writes `{"sha", "built", "commit"}`.
- If that id is already on the hub with identical content (`release.json` aside), the existing
  release is kept.
- If that id is already on the hub with different content (a stale `release.json`), the deploy is
  refused before anything changes.

## First deploy (staging certificate first)

Before you start:

- The DNS `A` record for `moves.flyreelstudio.eu` points at the hub.
- The SSH user can run `docker` and can write `MOVES_BACKUPS`.
- `site/dist/` (from `npm run build` in `site/`) and `api/server.py` exist.

1. **Neighbours before.** `python deploy/neighbours.py snap deploy/snapshots/before-init`
   (`deploy/snapshots/` is gitignored).
2. **Directories and files.** `bash deploy/deploy.sh --init`
   - It refuses if `moves-web` or `moves-api` already exist, or if the external network `web-proxy` is
     missing.
   - It creates `releases/ incoming/ data/ api/`, then copies `compose.yml`,
     `compose.staging.yml`, `nginx.conf` and `api/` (without tests or caches).
   - It does **not** create `config.env`. It prints the command that does.
3. **Secrets.** Run the printed `bash deploy/hub.sh '(umask 077 && grep -E "^(TG_BOT_TOKEN|TG_CHAT_ID)=" ...'`
   line. It copies only those two lines from `MOVES_TG_CONFIG_SRC` into `$BASE/config.env` (mode
   600), and prints `2` (the number of lines), never the values.
4. **Start with the Let's Encrypt staging issuer:**
   `bash deploy/hub.sh 'cd "$BASE" && docker compose -f compose.yml -f compose.staging.yml up -d'`.
   Then `bash deploy/hub.sh 'docker ps --filter name=moves-'`: both containers should be up and,
   after about 30 s, `healthy`. `curl -kI https://moves.flyreelstudio.eu/healthz` should answer `200`.
5. **First release:** `bash deploy/deploy.sh --insecure-tls`. The flag lets the public check accept
   the untrusted staging certificate. Use it only now.
6. **Production certificate:**
   `bash deploy/hub.sh 'cd "$BASE" && docker compose -f compose.yml up -d --force-recreate moves-web'`.
   After a few minutes, `curl -sI https://moves.flyreelstudio.eu/en/` must work **without** `-k`.
   Check the issuer with
   `openssl s_client -connect moves.flyreelstudio.eu:443 -servername moves.flyreelstudio.eu </dev/null 2>/dev/null | openssl x509 -noout -issuer`
   (it must not say STAGING). If it still does, read the acme-companion log for `moves`. Never run
   acme-companion's `force_renew`: it renews every neighbour's certificate too.
7. **Neighbours after:** `python deploy/neighbours.py snap deploy/snapshots/after-init`, then
   `python deploy/neighbours.py diff deploy/snapshots/before-init deploy/snapshots/after-init`. Ours (`moves-web`,
   `moves-api`, the `moves-internal` network, the new vhost) are allowed. Anything else means STOP and
   undo (`docker compose down` in `$BASE`, which removes only our two containers and our network).

## Deploying a release

```bash
(cd site && npm run build)       # writes site/dist/ and its release.json
bash deploy/deploy.sh            # or --check: pack the artifact + read-only preflight, no upload
```

`deploy.sh` stops at the first failed step. Every step prints what it found.

1. **Artifact.** `dist/` is copied without dotfiles, takes its id from `release.json`, and is
   packed into `dist-<id>.tgz` with its sha256.
2. **Preflight (read-only).** `$BASE` exists and `moves-web` is running. There is enough free disk:
   at least 2 GB, and at least 3x the artifact. The hub's `nginx.conf` **and** the copy `moves-web`
   actually sees are byte-identical to `deploy/nginx.conf`. If any of this fails, nothing is
   uploaded.
3. **Upload.** The artifact goes over ssh (no scp) into `incoming/`, then `sha256sum -c` runs on the
   hub. It is unpacked into `releases/<id>/`. A release without `en/index.html` is refused, and so
   is an id already on the hub with different content.
4. **Backup.** `$BASE` is packed without `releases/` and `incoming/`, but with the live release and
   its symlink. No backup means no switch.
5. **Switch.** `ln -sfn` + `mv -T` (an atomic rename), then `nginx -t && nginx -s reload` in
   `moves-web`.
6. **Checks.**
   - Inside `moves-web`, `/release.json` must name the new id, and `/en/` must answer 200 with the
     CSP header.
   - From your machine, `https://moves.flyreelstudio.eu/release.json` must name the new id, and `/en/`
     must answer 200.
   - If either check fails, the previous release is put back. The public check puts it back only
     while `current` is still the new id. On a first deploy there is nothing to put back: the
     release stays, and the script says so.
7. **Pruning.** Old releases and backups beyond the limits are removed, but never the live release
   or the previous one.

A lock (`$BASE/.deploy.lock`) stops two deploys or rollbacks from running at the same time.

## Rolling back

```bash
bash deploy/rollback.sh            # releases on the hub, newest first; * = live
bash deploy/rollback.sh <id>       # switch, nginx -t + reload, check inside moves-web and in public
```

If `nginx -t` fails, or `moves-web` does not serve that id, the release that was live is put back.

**Restoring from a backup** (when `$BASE` itself is damaged):
`bash deploy/hub.sh 'tar -tzf "$BACKUPS"/moves-predeploy-<UTC>-<id>.tgz'` lists what is inside. To
restore, unpack it into `$BASE` with `tar -xzf ... -C "$BASE"`. It holds `compose.yml`,
`nginx.conf`, `config.env`, `api/`, `data/`, `releases/current` and the release `current` pointed
to. Then run `docker restart moves-web moves-api`.

## Changing nginx.conf

```bash
bash deploy/deploy.sh --sync-config
```

This changes the config and deploys `dist/` in one run. Before the release switch it:

1. uploads `deploy/nginx.conf` as `nginx.conf.new`;
2. tests it with `nginx -t` in a throwaway container from `moves-web`'s image, with the same mounts;
3. keeps the live file as `nginx.conf.prev`;
4. writes the new file **in place**: the inode stays the same, so the single-file bind mount sees
   it;
5. runs `nginx -t` inside `moves-web` and reloads.

If the hub file had been replaced earlier (new inode), `moves-web` is restarted instead. Any failure
puts `nginx.conf.prev` back and stops before the switch. The running nginx keeps the config it had
loaded.

Rules the file keeps (they are also comments in [`nginx.conf`](nginx.conf)):

- Every `location` repeats the full security header block. An `add_header` in a location drops the
  server-level set.
- The API is reached through a variable (`proxy_pass $api_upstream...`) with Docker's resolver. That
  way `nginx -t` passes without the API, and a recreated `moves-api` is found again within 10 s.
- The client address comes from the `X-Forwarded-For` value that nginx-proxy appends. It is read
  from the right, and private hops are trusted. The API gets exactly that address in `X-Real-IP`
  and `X-Forwarded-For`, so a forged header changes nothing.
- `/api/stats` answers only to requests from inside `moves-web`:
  `bash deploy/hub.sh 'docker exec moves-web wget -qO- http://127.0.0.1/api/stats'`.

## Changing the API (`api/`)

```bash
bash deploy/deploy.sh --sync-api
```

1. It uploads `api/` (without tests or caches).
2. It parses every `.py` file with the API's own `python:3.12-alpine` in a throwaway container.
3. It keeps the live files in `$BASE/api.prev/`.
4. It copies the new files in place and removes files that are no longer shipped.
5. It restarts `moves-api`. `/api/health` must then answer 200 through `moves-web` within 30 s.
   Otherwise the previous files come back and `moves-api` is restarted again.

`docker restart` does **not** re-read `config.env`. After changing it, recreate the container:
`bash deploy/hub.sh 'cd "$BASE" && docker compose up -d --force-recreate moves-api'`.

## Changing the living world (`living/`)

```bash
bash deploy/world.sh --check   # all checks and a look at the hub, nothing is uploaded
bash deploy/world.sh           # all checks, upload, a trial start on a copy of the world, backup of data/world, swap, restart, health or revert
bash deploy/world.sh --turn F  # the same when the save gets a new form: F turns it over while the world stands (some seconds)
```

Players keep everything they built: moves are compiled again at the start from `world.jsonl`. People are away for
two or three seconds. To take a move or a player out of the world, write `$BASE/data/world/admin.json`:
`{"removeMoves": ["m12"], "removePlayers": ["p5"], "github": {"p7": "1234+name"}}`; the server reads it within three seconds.

**The cookie of the world.** `nginx.conf` lets one cookie through to the world, `__Host-mm`. The web server must have this rule before a world server
that knows it is started: without it no page is recognised.

**The password of `/admin/`.** The owner sets it himself: he copies it and runs `node deploy/owner-password.mjs` in PowerShell. It takes the clipboard, makes the
hash on his computer and sends only that (`owner.sh password`). `nginx.conf` has the address of the form, `/admin/enter`, so the web server must have this rule before
the password is of any use. `bash deploy/owner.sh no-password` takes it away; then only the one-time link opens the page.

**A door for a player who has lost everything.** Only for somebody who proves the GitHub account whose Library file carries the mark of this
player (`player p12, code ...` in its second line); a story is no proof. Make a code and its fingerprint on your own computer: `code=$(openssl rand -hex 16); printf %s "$code" | sha256sum`.
Write only the fingerprint into `admin.json`: `"doors": [{"p": "p12", "h": "<sha256>", "at": "2026-12-23T12:00:00Z"}]`. Send the person the link
`https://moves.flyreelstudio.eu/world/#in=CODE` in a private message. It works once, for 24 hours from `at`, and the browser that opens it is stronger than all
others of this player, so that they can disconnect strangers. Take the line out afterwards.

## Changing compose.yml (limits, image versions)

1. Keep a copy: `bash deploy/hub.sh 'cp "$BASE/compose.yml" "$BASE/compose.yml.prev"'`.
2. Upload: `bash deploy/hub.sh 'cat > "$BASE/compose.yml"' < deploy/compose.yml`.
3. Recreate: `bash deploy/hub.sh 'cd "$BASE" && docker compose up -d'`. Compose recreates only the
   services whose definition changed.
4. Take neighbour snapshots before and after, as in "First deploy".

## Reading reports and leads

Reports (bugs and ideas from the site) live in `$BASE/data/` on the hub. There is no public URL
that lists them. `tools/reports/pull.py` reads them over SSH with this `hub.env`, through
`deploy/neighbours.py` (`HUB`, `SSH`, `require_hub()`), into `tools/reports/inbox/`. That folder is
gitignored, because it holds visitors' words and contacts.

```bash
python tools/reports/pull.py pull                    # copy the reports from the hub
python tools/reports/pull.py list --kind bug         # open bugs, newest first
python tools/reports/pull.py show R-20261002-0007    # one report and its diagnostics
python tools/reports/pull.py close R-20261002-0007 --note "fixed in <commit>"
```

From which site people come, day by day, and how many of them stay, connect an AI and build: `python tools/reports/sources.py`. These are the
sums of the page of the owner; players for tests and the owner are left out, and only sums leave the hub.

## Tests (local, no hub)

`deploy.sh` and `world.sh` ask `node living/tools/check.mjs release --gate` before they send anything, and stop when something is red.
All checks, their kinds and when they run: [docs/testing.md](../docs/testing.md).

| Script | What it proves |
|---|---|
| [`tests/nginx.sh`](tests/nginx.sh) | It runs `nginx -t` on this `nginx.conf` in `nginx:1.29-alpine`, then serves a fake release (behind a symlink) with a fake `moves-api`. It checks: the language redirect (cookie, Accept-Language, query string kept); `/en/` with the exact enforced CSP; the security headers on every kind of response; dotfiles answering 404; a symlink switch without a reload; the proxy (the real client address, no cookies, body limits, methods); `/api/stats` refused even with a forged `X-Forwarded-For: 127.0.0.1`; the API found again after it is recreated with a new address. |
| [`tests/doors.sh`](tests/doors.sh) | The doors for AIs in the real nginx with the built site: Markdown for whoever asks for it and the page for everybody else, the types of the cards, the redirects for guessed addresses, the short 404, the security headers. With `--hub` it runs in a throwaway container on the hub (no network, no mounts, nothing is written there), for a computer without Docker. |
| [`tests/fakehub.sh`](tests/fakehub.sh) | It runs `deploy.sh`, `rollback.sh` and `hub.sh` end to end against a fake hub. That is a local container running the real nginx and this config, plus a `docker` stub; `ssh` is replaced by `docker exec`. It covers: `--init`, then a refused second `--init`; the printed `config.env` command; first, repeat and second deploys; the nginx.conf guard; `--sync-config`, including a broken config; a failed internal check and a failed public check (each puts the previous release back); the lock; pruning; rollback (listing, switching, unknown ids); `--sync-api` (success, a parse error, a failed health check that puts the previous files back); bad `hub.env` files; `--check` making no changes. |

Both need Docker and curl. Run them with `bash deploy/tests/nginx.sh` and
`bash deploy/tests/fakehub.sh`.

**Not yet run against the real hub:** everything above was proven locally only. The first real run
is the "First deploy" section.
