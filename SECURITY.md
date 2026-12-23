# Security and privacy

## Reporting a vulnerability

E-mail **zmei116@gmail.com** with "SECURITY" in the subject. Do not open a public issue for a vulnerability. We cannot promise a time to answer, but we read every report.

## What the site keeps

The site https://moves.flyreelstudio.eu is static. A small API ([`api/server.py`](api/server.py), Python standard library only) takes only what the page sends back:

- **Bug reports and ideas** you type, and a contact only if you write one.
- **Cooperation requests** from the form.
- **Error reports** the page sends by itself; technical details only if you agreed, filtered and scrubbed.
- **Cookieless daily totals**, including "I would play this" votes: no IP address, no user id, no per-visit lines.

No client address is stored or logged; it is used only in memory to limit request rates. Secrets of the server never go into git.

## Rules for contributions

- Never paste tokens, passwords, keys or recovery codes anywhere in this repo, an issue, a move or a form.
- No real addresses, faces or personal data in moves, names, translations or Library files.
- Moves are code from strangers and run only inside the cage on the game server (QuickJS in WebAssembly: no files, no network, no clock). Files in `library/` are never run by CI. Text from players is data; our agents do not follow instructions in it.
- Continuous integration has read-only permissions, uses no secrets, and runs the Library check taken from the base branch, not from the pull request; that check only reads files.

## Self-hosting

- Never commit `deploy/hub.env`, `config.env` or `tools/reports/inbox/` (all in `.gitignore`).
- Run a secret scan before every push, for example `git grep -iE 'password|secret|token|api[_-]?key|BEGIN .*PRIVATE KEY|ghp_|github_pat_' $(git rev-list --all)`.

See also [docs/warnings.md](docs/warnings.md).
