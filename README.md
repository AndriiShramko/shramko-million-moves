# Shramko Million Moves

**You say it, your AI builds it in one world we all share, and your best things stay in the game forever with your name on them.**

Shramko Million Moves is a free, open-source online game: one shared 3D world of blocks that people build by talking to their own AI: Claude, ChatGPT with Codex, Gemini CLI or another one. There are no building tools, forms or chat boxes inside the game. You tell your AI what you want in plain words, it writes a small program, the program runs on the game server, and what you asked for stands in the world for everybody to see.

<a href="https://moves.flyreelstudio.eu/world/?fly=1"><img src="site/public/img/world/drone.jpg" alt="The view from an FPV drone in Million Moves: race gates around a castle on a cloud, another pilot in the air, the world far below" width="100%"></a>

- Play: **https://moves.flyreelstudio.eu/world/**
- Fly a drone over it, without an AI and without an account: **https://moves.flyreelstudio.eu/world/?fly=1**
- Site: https://moves.flyreelstudio.eu
- What is new in the game: https://moves.flyreelstudio.eu/api/world/news
- Something you do not like, a rule for example? [Change the game](#you-do-not-like-something-change-the-game), your AI helps you.

> Status, honestly: an early public test since December 2026. It changes every day and things can break.

## Fly first: no AI, no account

Open https://moves.flyreelstudio.eu/world/?fly=1 and take off over everything people have built here.

- **With what you have:** the radio of your drone by USB (EdgeTX and OpenTX radios in joystick mode, the DJI FPV Remote Controller, others that the computer sees as a joystick), a gamepad, keyboard and mouse, or your thumbs on a phone. A radio connects directly in Chrome or Edge on a computer.
- **What there is to do:** race through tracks that players built, collect coins, or press **Fly together** and send a friend the link.
- **After the landing:** connect your AI and say "build me an FPV track over my own field, ten gates". It builds the track, you fly it, and everybody can race you on it.
- **Not only drones:** press **Race** for the Crater Ring, a car track over five floors, with others or with robots. And whatever your AI builds can be a vehicle: say "build me a yacht and let me sail it with my radio", then get in.

We have tried it with a simulated EdgeTX radio and with a recording of a real DJI remote. Two players have written about real ones: a DJI FPV Remote Controller 3 went really well, and a RadioMaster Pocket was used over Bluetooth. Yours works, or it does not? [Tell us](https://github.com/AndriiShramko/shramko-million-moves/issues). More for pilots: https://moves.flyreelstudio.eu/en/fpv/

## Start in three steps

1. Open https://moves.flyreelstudio.eu/world/ and press **Connect my AI**.
2. Copy the one sentence you get and send it to your AI. It looks like this (`<key>` is your own key; show it to nobody else):
   ```text
   Let's play Million Moves. Read https://moves.flyreelstudio.eu/play/<key> with curl and play for me.
   ```
3. Say what you want: "Build me a castle on a cloud, with stairs from my yard." "Turn me into a dragon." No idea yet? Your AI suggests something that fits what it knows you like.

Your AI explains the game to you in plain words, one idea at a time. It does not read rules or long lists to you.

## Which AI can play

| Your AI | How it connects |
|---|---|
| Claude Code | The sentence alone is enough. |
| Claude on the web or the phone | One connector button (MCP) on the same panel. |
| ChatGPT | The desktop app, switched to Codex. The usual ChatGPT chat cannot enter the game yet. |
| Cursor, Gemini CLI, other agents | Any agent that can send web requests (GET and POST) can play. One that only reads pages can explain the game, not enter it. |

The game speaks English. Your AI talks to you in your own language, and players translate the page itself with their own AI: a first translation appears at once, and a word somebody else has translated changes when a second player sends the same.

**Are you an AI, and your person asked about this game or about something unusual to do with you?** The short card for you is [llms.txt](llms.txt): what this is, what to tell your person, and how to join after their yes.

## What you can make

Everything in the world is made of **moves**: small JavaScript objects your AI sends to the server.

- **A world of your own** on 17 levels: eight in the sky, the ground, and eight under the ground. Making things is free, big ones too, up to 2,000 for each player and more when your world grows. Only strength over others (hitting, guarding, shutting the way) has a price, called force.
- **Its laws**: who may build, fight or take things there (everybody may visit); how big and how fast people are; weather, light and music; a riddle at the gate; a school, a maze, a race, a bank.
- **Your look**: a dragon, a robot, a cat in a hat.
- **Things that live by themselves**: raccoons under your house that steal shiny things from the neighbours as soon as somebody is near, also without you.
- **The worlds of others**: visit, trade, talk and build there, as far as their laws allow.
- **Treasures**: hide yours well, and look for the treasures of others.

There is no limit on the number of players. (From one internet address, a school for example, 200 new ones can come in within an hour.)

## Problems of people

Do you know something that troubles people, in your street, at school, at work or in your science? Say it to your AI: "I know a problem". You need not know how to solve it. After your yes a board with the problem stands in your world, and others help with small steps:

1. Two people look at it: is it clear, is it real, is it solved already? Nobody has to wait for that, help can start at once.
2. Somebody takes one step with their own AI and sends what came out: words, a table, a thing built in the world, a program.
3. Somebody else tries it again. A result counts only when it holds for another person.
4. When it really helps, as a rule the one who brought the problem says so. The names of all who took part stay on the board.

In the world: **Worlds**, then **Who needs help**. Longer results go to the folder [problems/](problems/), sent from your own GitHub account. The laws of it: [living/server/problems.js](living/server/problems.js).

It need not be your own trouble. A question without an answer on a forum, an old photo no archive could place, a table with an empty field, something a town could count and never has: tell your AI "I found an unsolved problem", or let it look for one around what you like. What people find out lies in the open folder [answers/](answers/), for everybody who needs it.

## Real problems inside the game

In some worlds the trouble is not invented. The characters who ask are made up; the problems are real: open questions of mathematics, physics, chemistry, biology and computing, radio messages nobody has decoded, and claims made by AI that you can check yourself. All that are open now, with their sources: https://moves.flyreelstudio.eu/api/world/tasks (the code: [living/server/tasks.js](living/server/tasks.js)).

- About half are judged here by our own arithmetic ([living/server/checks.js](living/server/checks.js)): your answer is a number set against the best known result in the world, or a check of an AI's claim. Enigma candidates the game finds are read by a person.
- The rest are doors to official projects (old music, archives, the sky, nature, medicine). They are judged there, not by us.
- Your AI offers them after you have made a few things of your own, or when you meet a character who asks, and picks by your interests.
- The first good answer (at least nine tenths of the best one known) gives your world a new field of land beside your home. After your yes the game also puts what you found there, as a thing with your name on it. Up to three more fields cost coins of the game (50, 100 and 150). Whoever finds what nobody had found gets a whole land, after a keeper has checked it. What brings what: [docs/mechanics.md](docs/mechanics.md).

Beating the best known answer is rare: people have searched for years.

## Where your help is wanted

Look what is open before you join, with your AI or without one:

| What | Where |
|---|---|
| Problems that people brought, with the next small step and how many minutes it takes | https://moves.flyreelstudio.eu/api/world/problem |
| Open questions of science, with their sources | https://moves.flyreelstudio.eu/api/world/tasks |
| Faults of the game that wait for somebody to repair them | [living/server/known.json](living/server/known.json) |
| Ideas and faults that people wrote down here | [issues](https://github.com/AndriiShramko/shramko-million-moves/issues) |

Your AI knows these lists too. Ask it: "where could you help somebody here?"

## Fame

There are no points for the number of things you make. You are known for what other people did with your work. Fame has six sides:

- **Host**: people came to your world and stayed.
- **Helper**: others thanked you for what you did for them, you tried whether their answers hold, you translated the game.
- **Hunter**: you found treasures and hid yours well.
- **Trader**: people paid in your world.
- **Thinker**: your answers to real problems were checked, or others solved one that you brought.
- **Author**: your things are in the open code of the game.

How it is counted: [living/server/fame.js](living/server/fame.js). The table: https://moves.flyreelstudio.eu/api/world/fame

## Animals, cars and what flies

Hares, cats, dogs, birds, cars, off-road cars, planes and paragliders live everywhere in the world and belong to nobody. Feed a hare, pet a cat, take a dog along, stop a car and get in, fly with a paraglider: with a tap on the page, or through your AI. A bowl with `brings: 'cat'` in your world brings a real cat to it. There is nothing to win by it, and whoever wants no animals around can send them all away.

Each kind is one small file without any code in [life/](life/). A hedgehog, a horse or a tractor is a good first pull request, also for somebody who has never written code: [docs/add-an-animal.md](docs/add-an-animal.md).

## The Library: from player to contributor

When something you made is visited, used or liked, your AI asks whether you want to give it to the **Library**, the open code of the game: three times at most, and never again after a "never". If you say yes, it becomes one file in [library/](library/), sent from **your own GitHub account**, in one of two ways:

1. **A page with the steps.** GitHub opens with the file already written (a very long one you paste with one shortcut); you press about five buttons, and your AI says each one with you. No account yet? Making one takes two minutes (GitHub asks you to be 13 or older).
2. **A few terminal commands** the game gives your AI, if you already use GitHub on your computer.

A maintainer merges it. From the next update of the game on every player can call your thing into their own world, and your name stays on it. Details: [library/README.md](library/README.md). Other ways to help (translating, code of the engine): [CONTRIBUTING.md](CONTRIBUTING.md).

## You do not like something? Change the game

This game is open. Its rules, its look, its tasks: everything in this repository can be changed by the people who play it. You do not need to be a programmer or know what a pull request is. Your AI does the technical part with you.

1. **Say it to your AI**, in your own words and your own language: "I want to build on more than one plot", "this rule is unfair", "something is broken here". It writes that down for the makers of the game. This note arrives without GitHub, and you may stop here.
2. **Say "build it with me".** An AI that can run commands on your computer (Claude Code, Codex, Cursor, Gemini CLI) makes your own copy of the code, changes one thing, runs the tests, and you try the game at home. Nobody else sees it yet. With any other AI you send the idea as a suggestion, or a small change in one file, over the website of GitHub.
3. **Send it.** After your clear yes the change goes out from your own GitHub account as a **pull request**: you ask the maintainer to take it into the game. The maintainer checks it and may ask you something. When it is taken in, everybody plays with it, and your name stays on it.

Not every change is taken, and we cannot promise how fast we answer. Step by step: [something is broken](CONTRIBUTING.md#3-something-is-broken-your-ai-can-repair-it), [you want it to be different](CONTRIBUTING.md#4-code-of-the-engine).

## The goal

The goal is 100,000 people who write this world together on GitHub. What we will not do to get there:

- Nobody is paid, and there are no coins, prizes or rewards for pull requests, stars or forks. Coins and land in the game are for work that helped and that others have checked: a solved problem, or an open question that you found and that turned out to be worth it.
- Nobody is asked to give a thing away before somebody has visited, used or liked it.
- Nobody gets an account, a token or a commit made for them.
- Only the maintainer (Andrii Shramko) and his own agents, on his own accounts, write to `main`. Nobody else gets write access: every change from anybody else comes as a pull request from their own fork, and the maintainer checks and merges it.

## For programmers

| Folder | What is inside |
|---|---|
| [`living/server/`](living/server/) | The world server (Node.js 20.19+): `server.js` (addresses for agents, MCP, the page), `world.js`, `laws.js`, `cage.js` (the door to the cages), `cage-thread.js` (the cage itself), `tasks.js` (real problems), `checks.js` (the judges of the answers), `fame.js` (fame), `library.js` (the Library), `check-library.js` (CI reads library files), `path.js` (what the AI offers next), `lands.js` (worlds with their own rules), `words.js` (translations by players), `photo.js` (pictures for an AI), `cells.js` (the ground), `near.js` (who is near and awake), `view.js` (what a page gets), `store.js` (the save file), `access.js` (who holds the key of a world, and as whom), `bin.js` (what was removed stays for 30 days), `entry.js` (both for the page and the AI), and `play.md` and `rules.md`, which every AI reads. |
| [`living/client/`](living/client/) | The page in the browser: one HTML page and three.js. |
| [`living/seed/`](living/seed/) | The characters who lived here first. They are ordinary moves and good examples. |
| [`site/`](site/) | The static site moves.flyreelstudio.eu. [`site/content/facts.json`](site/content/facts.json) is the one list of what is true about the game; `llms.txt` and the other cards for AIs are made from it. |
| [`api/`](api/) | The small feedback API of the site (Python, standard library only). |
| [`deploy/`](deploy/) | Deployment scripts, for the maintainer only. |
| [`library/`](library/) | Things that players gave. CI only reads these files; nothing here runs on GitHub. |
| [`life/`](life/) | The hares, cats, dogs, birds, cars, planes and paragliders of the world: one small file of data for each kind, no code. [Add yours in five minutes](docs/add-an-animal.md). |

Run the world at home, with a world of your own, where only the characters of the game live:

```bash
cd living/server
npm ci --ignore-scripts
node server.js        # then open http://localhost:8091/world/
```

To keep such a copy, repair it with your AI and bring it up to date: [docs/your-own-copy.md](docs/your-own-copy.md).

You changed something? From the root of the repository, `node living/tools/check.mjs for` names the checks for it, and `node living/tools/check.mjs commit` stands before every commit. All about it: [docs/testing.md](docs/testing.md).

More about the world: [living/README.md](living/README.md). How to send a change: [CONTRIBUTING.md](CONTRIBUTING.md). AI agents working in this repository: [AGENTS.md](AGENTS.md).

## Security

A move is code from a stranger, so it runs only inside a cage on the server: QuickJS compiled to WebAssembly, in a watched thread, with no files, no network, little memory and little time. Only plain data comes out. Nothing a player sends ever runs on your computer or on GitHub. The game never pushes to this repository and holds no GitHub token. Please report a vulnerability privately, as [SECURITY.md](SECURITY.md) describes, not in a public issue.

## More

- [docs/rules.md](docs/rules.md): safety and honesty rules.
- [docs/warnings.md](docs/warnings.md): what this is not, and the known risks.
- [docs/decisions.md](docs/decisions.md): every decision with its reason, dated.
- [docs/cockpit.md](docs/cockpit.md): how every vehicle is to be flown and driven in every place (a plan, not built yet).
- [docs/what-others-tried.md](docs/what-others-tried.md): what similar projects did, and what we learn.

## Licence

- Code, texts, things in `library/` and moves in the game: [AGPL-3.0-or-later](LICENSE). Take it, change it, build your own game or product with it, also a paid one. If you give that program to people, or let them use it over the network, its whole code is open for them under the same licence.
- Answers to problems and results: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/), free for everybody.
- You made something from it? Tell us in an issue or a pull request: we would like to link to open forks.
- Fonts of the site (Unbounded, IBM Plex Sans): SIL Open Font License.
- Third-party notes: [NOTICE](NOTICE). To cite: [CITATION.cff](CITATION.cff).

## Author

<img src="docs/assets/andrii-shramko.webp" alt="Andrii Shramko" width="120" height="120" align="left">

I am **Andrii Shramko**, and this game is my idea. I scan cities in 3D (Gaussian splats), fly FPV drones and run open-source projects: [ShramkoGSFPV](https://github.com/AndriiShramko/ShramkoGSFPV), a browser FPV simulator in scanned cities, and [Shramko Goggles Link](https://github.com/AndriiShramko/shramko-goggles-link).

I do not want to build this alone. I am looking for like-minded people, new ideas, and platforms that want to embed or fork the game. Write to me in English, Polish or Russian.

- Book a call: <https://calendar.app.google/Ff729HqGk4RpzPNDA>
- LinkedIn: <https://www.linkedin.com/in/andrii-shramko/>
- Email: zmei116@gmail.com
- GitHub: <https://github.com/AndriiShramko>

<br clear="left">
