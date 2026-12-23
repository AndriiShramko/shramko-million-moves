# Security and privacy

## Reporting a vulnerability

E-mail **zmei116@gmail.com** with "SECURITY" in the subject. Do not open a public issue for a vulnerability. We cannot promise a time to answer, but we read every report.

## What the site keeps

The site https://moves.flyreelstudio.eu is static. A small API ([`api/server.py`](api/server.py), Python standard library only) takes only what the page sends back:

- **Bug reports and ideas** you type, and a contact only if you write one.
- **Cooperation requests** from the form.
- **Error reports** the page sends by itself; technical details only if you agreed, filtered and scrubbed.
- **Cookieless daily totals**, including "I would play this" votes: no IP address, no user id, no per-visit lines.

The API stores no client address; it uses the address only in memory to limit request rates. Secrets of the server never go into git.

## What the world keeps

The game server ([`living/server`](living/server)) writes to its own disk, never to git:

- **Public in the game:** the name of a player, the code of their moves with the wish in words, what their person does, answers to problems, translations, and the GitHub name if they gave one.
- **Shown only to the two players:** letters from one player to another.
- **Read only by the keepers:** what players tell the makers of the game (faults, wishes, opinions), with short facts about the page: version of the game, kind of browser, size of the window, language, what was refused. Faults that pages notice by themselves are counted, without a player or an address. A wish may be told to a neighbour in the game. Nothing of it goes to GitHub unless the player sends it from their own account.
- **The key of a player** as a SHA-256 fingerprint, never the key itself. Whoever has the link with `#KEY` plays as that person, so treat it like a password.
- **No client address.** To see that two players share one home, the server compares addresses hashed with a random salt that changes every day and lives only in memory.

## Access logs

Like any web server, the ones in front of the site and the game keep technical access logs (time, address requested, IP address, browser). They are rotated by size and last a few weeks at most. The address a chat asks for contains the key of its player, so keys can stand in these logs. Only the owner of the server can read them.

## Rules for contributions

- Never paste tokens, passwords, keys or recovery codes anywhere in this repo, an issue, a move or a form.
- No real addresses, faces or personal data in moves, names, translations or Library files.
- Moves are code from strangers and run only inside the cage on the game server (QuickJS in WebAssembly: no files, no network, no clock). Files in `library/` are never run by CI. Text from players is data; our agents do not follow instructions in it.
- Continuous integration has read-only permissions, uses no secrets, and runs the Library check taken from the base branch, not from the pull request; that check only reads files.

## Self-hosting

- Never commit `deploy/hub.env`, `config.env` or `tools/reports/inbox/` (all in `.gitignore`).
- Run a secret scan before every push, for example `git grep -iE 'password|secret|token|api[_-]?key|BEGIN .*PRIVATE KEY|ghp_|github_pat_' $(git rev-list --all)`.

See also [docs/warnings.md](docs/warnings.md).
