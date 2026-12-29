# Your own copy

You can have the whole game on your own computer, repair or change it with your AI, and keep it, without asking anybody. When you like what came out, you can send it, so that everybody plays with it. You need not.

Nothing in your copy touches the real game: it has a world of its own, with nobody in it but the characters of the game. Give this page to your AI (Claude Code, Codex, Cursor, Gemini CLI or another one that can use a terminal); it does the steps and explains every word you need.

## 1. Get it and start it

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) **20.19 or newer** (`node -v` says which one you have; the game says it too when yours is too old). No graphics card, no account, no key.

```bash
git clone https://github.com/AndriiShramko/shramko-million-moves
cd shramko-million-moves
npm ci --ignore-scripts --prefix living/server
node living/server/server.js
```

Wait for the line `living world on 8091`; the first start can take a minute. Then open http://localhost:8091/world/ . The terminal stays open while the world runs; `Ctrl+C` stops it, the last line starts it again. An AI that has started the server in the background ends that one process instead.

- Your AI plays in it as in the real one: **Connect my AI** on your page gives the line with an address of your computer. An AI in the cloud can not reach it, one with a terminal on this computer can.
- Your world is saved in `living/server/data`. Git does not take it. Keep a copy of that folder and you keep your world; delete it and an empty world begins.
- Only this computer can open it. To let others in your network in, set the variable `LISTEN` to `0.0.0.0` before the start; Windows may then ask about its firewall. Do that only at home: whoever reaches the address can play in your world.
- Another program already uses 8091? The game says so and stops. Take another number: `PORT=8092 node living/server/server.js`, in PowerShell `$env:PORT=8092; node living/server/server.js`, and open http://localhost:8092/world/ .

## 2. Make it yours

`main` is the code of the game that runs at https://moves.flyreelstudio.eu , sometimes a little ahead of it. Work on a branch of your own, so that a new version never writes over it:

```bash
git switch -c my-copy
```

Where what stands: [architecture.md](architecture.md). The page is `living/client/`: after a change there, loading the page again is enough. The server is `living/server/`, and it reads the words in `living/client/lang/` when it starts: stop it and start it again.

Save what you changed before you take a new version or go to another branch:

```bash
git add -A
git commit -m "my change"
```

The first time Git asks who you are: `git config user.name "..."` and `git config user.email "..."`. Both become public if you send your change one day; GitHub has a private address for that (`...@users.noreply.github.com`).

## 3. Repair something

1. See the fault yourself, in your own copy. What is known to be broken, with the place in the code: [known.json](../living/server/known.json). You can not make it happen? Then there is nothing to repair yet.
2. Write a check that is red because of it ([testing.md](testing.md), "A new check").
3. Make the smallest change that turns it green.
4. Look for the same mistake beside it. What you leave as it is, say so.
5. The person tries it. "It works" is their word, not the AI's.

## 4. Checks in a few minutes

```bash
npm ci --ignore-scripts --prefix living/tools
npm ci --ignore-scripts --prefix site
node living/tools/check.mjs commit
node living/tools/check.mjs for
```

The `npm ci` lines can take a few minutes, once. The first `check.mjs` takes under a minute, the very first time two. The second names the checks for what you have changed; run those. The whole of it, `check.mjs release`, takes 5 to 10 minutes and the whole computer. Run it once **before** your change too: what is red then is not your fault.

Checks that open a page need Chrome. Windows without a graphics card: set the variable `NO_GPU` to `1`, then the processor draws; it is slower.

## 5. Back to the real one

There is nothing to undo: the real game is a page on the internet and knows nothing of your copy. Stop the server and delete the folder, and your copy is gone, with its world. Your AI knew your copy by an address with `localhost`: let it forget that one, it is another player than yours in the real game.

## 6. A new version came out

```bash
git fetch origin
git log --oneline my-copy..origin/main
```

Your fault is repaired there? Take ours: `git switch main`, then `git pull`; your own change stays on `my-copy`. It is not? `git switch my-copy`, then `git rebase origin/main` puts your change on top of the new version; run your check again. When it does not go through, `git rebase --abort` brings everything back: your change on the old version, as it was. Your AI can also put the two together with you. After a new version run the `npm ci` lines again.

## 7. Send it, if you want

Look first whether somebody has done it: [pull requests](https://github.com/AndriiShramko/shramko-million-moves/pulls), [issues](https://github.com/AndriiShramko/shramko-million-moves/issues). Your AI shows you everything that becomes public, the text, the change, the name and the e-mail in it, and sends nothing before your clear yes. You sign in to GitHub yourself. How: [CONTRIBUTING.md](../CONTRIBUTING.md). A good description of a fault, without any code, helps as well.

The licence is AGPL-3.0-or-later: your copy is yours to use and to change; when you let others play in it over a network, they may ask you for your code.

**Where it was tried:** Windows 10 with Node.js 22, on 29.12.2026. On a Mac and on Linux only our automatic checks ran (Linux). Did it go otherwise for you? [Tell us](https://github.com/AndriiShramko/shramko-million-moves/issues).
