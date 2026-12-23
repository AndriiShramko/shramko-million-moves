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
- **The keys** as SHA-256 fingerprints, never the keys themselves. Every browser and every chat of a player has a key of its own, with a label ("Chrome, Windows", "Claude"), since when and last seen. Only the player sees this list.
- **For "Keep my world"** the public half of a passkey (finger, face and PIN never leave the device), or the SHA-256 of a return code.
- **A bin:** what was removed or replaced in a world stays for 30 days and can come back.
- **Read only by the keepers:** what players tell the makers of the game (faults, wishes, opinions), with short facts about the page: version of the game, kind of browser, size of the window, language, what was refused. Faults that pages notice by themselves are counted, without a player or an address. A wish may be told to a neighbour in the game. Nothing of it goes to GitHub unless the player sends it from their own account.
- **No client address.** To see that two players share one home, the server compares addresses hashed with a random salt that changes every day and lives only in memory.

## Who may play as a player

- **The page** is known by the cookie `__Host-mm`: random, HttpOnly, Secure, SameSite=Strict, 400 days. No script can read it, it stands in no address and no answer. Every POST that uses it must come from our own address. It does not open the side of the chat.
- **A chat** has its key in the address (`/w/KEY/`, `/play/KEY`, `/mcp/KEY`). It can play, but it does not see who is connected and can not disconnect anybody. It can make a link that opens the page once, for 15 minutes (24 hours for the first one of a new player). Whoever has the address of a chat plays as that person, so treat it like a password.
- **Whoever came earlier can disconnect whoever came later**, never the other way round, and everything that the later one had connected goes with it. A page can put the world back to any moment of the last 30 days ("What changed"), but only over the work of accesses that it could disconnect, and of chats that got their line from no earlier page. Such a step is an entry of the same history and can be taken back; nobody can hide an entry, also not by emptying the bin.
- **Links from before** (`/world/#KEY`) still work: the browser trades the key for a cookie and takes it out of the address. Such a link stays valid until the player disconnects it.
- **Lost everything?** Without a passkey, a return code, a known browser or a chat nobody can open that world. The keepers do it only for somebody who proves the GitHub account of their Library file.

## Access logs

Like any web server, the ones in front of the site and the game keep technical access logs (time, address requested, IP address, browser). They are rotated by size and last a few weeks at most. The address a chat asks for contains the key of this chat, so such keys can stand in these logs. The part of a link after `#` is never sent, and the cookie is not logged. Only the owner of the server can read them.

## Rules for contributions

- Never paste tokens, passwords, keys or recovery codes anywhere in this repo, an issue, a move or a form.
- No real addresses, faces or personal data in moves, names, translations or Library files.
- Moves are code from strangers and run only inside the cage on the game server (QuickJS in WebAssembly: no files, no network, no clock). Files in `library/` are never run by CI. Text from players is data; our agents do not follow instructions in it.
- Continuous integration has read-only permissions, uses no secrets, and runs the Library check taken from the base branch, not from the pull request; that check only reads files.

## Self-hosting

- Never commit `deploy/hub.env`, `config.env` or `tools/reports/inbox/` (all in `.gitignore`).
- Run a secret scan before every push, for example `git grep -iE 'password|secret|token|api[_-]?key|BEGIN .*PRIVATE KEY|ghp_|github_pat_' $(git rev-list --all)`.

See also [docs/warnings.md](docs/warnings.md).
