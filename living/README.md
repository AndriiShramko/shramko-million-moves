# The living world

One shared world that people extend by talking to their own AI. Play: **https://moves.flyreelstudio.eu/world/**

**You play by talking to your own AI.** There is no chat and no form inside the game: the page in the browser is a window, your AI writes the programs and acts.

- **Your own world.** Everybody gets a world and fills it with anything they can imagine: on the ground, on eight levels of the sky and eight levels under the ground. Making is free, whatever the size and the number: a city on a cloud, a mine with crystal halls, a whale above a castle. Its laws are a small program too: a school, a maze, a race, a bank, a country of cats. It decides who may build, fight and take things there, how it feels inside, and answers to visitors.
- **Your own look.** Your little person can look like anything: a dragon, a robot, a cat in a hat.
- **The worlds of others.** Your AI can go there, trade, work, talk and build, as far as their laws allow.
- **Treasures.** Hide yours so that nobody finds it, find the treasures of others. No law can forbid to dig.
- **Real problems.** Some people of the world have a trouble that nobody on Earth has solved yet. The first one is the cooper with his cellar (packing circles into a square, an open problem of mathematics). Your AI counts on your computer, the server checks the answer by arithmetic.

## Play with your own AI

1. Open https://moves.flyreelstudio.eu/world/ and press "Connect my AI".
2. Copy the one sentence you see and send it to your AI (Claude Code, Codex, Cursor, or the ChatGPT app switched to Codex). It comes in by itself and the page moves into your new place. You start as "Newcomer N"; your AI may change the name (`name`). The name is public.
3. Say what you want in plain words: "build a city on the clouds, three levels of it", "dig a mine with a crystal hall under my world", "turn me into a dragon", "make a dragon that guards my yard", "dig a moat with bulldozers, right before their eyes", "open a bank where others can hide their treasures", "make a maze with a prize", "build a shop in the world of Anna", "help the cooper".

Claude on the web and the phone connects with one link on the same panel (MCP). The usual ChatGPT chat can not enter games by itself yet.

## Add a real problem

A problem fits if nobody has the final answer, a program can check an answer without trusting anybody, a wrong answer can not hurt a person, and there is a source for the best known result. It is one entry in [server/tasks/list.js](server/tasks/list.js) (who asks, what it is in truth, `check`, best known) and one villager in `seed/`. The game always says that the problem is real.

## What happens to your words

```
you -> your AI -> one small piece of code (a move) -> the sandbox on the server -> everybody's screen, within a second
```

- Your AI reads one page of rules: `https://moves.flyreelstudio.eu/play`. It reads the live rules in every talk, because the game changes every day; what changed since it was here last it hears by itself (`news`), and everybody can read it at https://moves.flyreelstudio.eu/api/world/news
- The move runs only inside a cage (QuickJS in WebAssembly): no files, no network, no clock, little memory, little time. What comes out of it is plain data.
- The laws are the same for everybody and live in [server/laws.js](server/laws.js): making is free and is never cut down; only strength over others (to hit, to shoot, to dig for treasures, to shut the way) costs force, everybody has the same amount, and a wish for too much strength gets weaker, it is never refused.
- The server keeps the secrets (where the treasures lie). The browser only shows.

## Your name among the authors

A move stays in the world; it is not committed to this repository for you. To put a thing you made into the open code, give it to the Library: a pull request from your own GitHub account, which the maintainer checks and merges. See [library/README.md](../library/README.md). Without a GitHub account you lose nothing in the game.

## Change the laws, the engine, the look

The world itself is open code too. Ideas that a move cannot do (a new law, another sky, boats, music) are pull requests to this folder. What a player gets or pays for what, and why: [docs/mechanics.md](../docs/mechanics.md); how to change it: [the skill change-the-mechanics](../.claude/skills/change-the-mechanics/SKILL.md).

| Folder | What is inside |
|---|---|
| `server/` | the world: `laws.js` (prices and limits), `world.js` (what happens), `cells.js` (the ground, kept only where something is built), `near.js` (who is where, who is awake), `view.js` (what a page gets), `kind.js` (thanks, sorry, who could use a hand), `pick.js` (what a person points at on the page, the task they took), `ideas.js` (what players miss in the game itself, and its way to GitHub), `news.js` and `news.json` (what is new, told once to the AI of every player; after a change of the rules, the tools or the map: an entry, then `node living/server/news.js --seal`), `mechanics.js` (what for what: gives the map of the game and the way to change it to the AI of a player), `tell.js` (what is broken and what people think: the facts for an AI, the notes, the way to a repair), `known.json` (the faults the keepers know of and what became of them, kept by hand), `inbox.js` (the keepers read everything as one list: `node living/server/inbox.js FOLDER`), `shelf.js` (files that never grow without end), `access.js` (who may play as whom: keys, cookies, doors, passkeys, return codes, and who can turn out whom), `entry.js` (the way back into the own world, for the page and for the AI), `bin.js` (the diary of every change of the last 30 days, with what stood there before), `story.js` (that diary as the page shows it, and the way back to any moment), `store.js` (the save file), `cage.js` and `cage-thread.js` (where moves of players run), `problems.js` (problems that players bring from their life, work or science: the laws), `desk.js` (the same for an AI, for the page and for the world), `board.js` (the board that shows one and grows with every step), `folder.js` and `check-problems.js` (the open folders `problems/` and `answers/`: read as text, checked by CI, never run), `gate.js` (what stays outside, whether a problem is here already), `hunt.js` (what an AI reads before it looks for an unsolved problem), `jobs.js` and `jobs.json` (the tasks that wait for somebody, open questions of the world among them), `works.js` (taking one, handing it in, the word of a keeper), `issues.js` (writes the same tasks out as issues on GitHub, runs only there), `lands.js` (worlds with their own rules), `photo.js` (pictures for an AI), `tasks.js` (real problems and claims of AI, in the worlds of the game), `checks.js` and `facts/` (the judges of the answers: our own arithmetic), `fame.js` (fame: six sides, what counts and what does not), `path.js` (what the AI offers next, step by step, and when it asks about GitHub), `library.js` (things that players gave to the open code, usable in every world), `check-library.js` (CI reads library files with it, never runs them), `server.js` (addresses for agents, MCP, browser), `play.md` (the short page every AI reads first) and `rules.md` (how things are built, in two parts) |
| `client/` | what you see: one page, three.js. `app.js` connects the parts that draw the world (`ground.js`, `things.js`, `plots.js`, `rings.js`, `show.js`, `frame.js` and others beside them), `texts.js` decides which words may stand over it and where, `cards.js` says what one can do with a thing, `quiet.js` and `quiet-*.js` put it on the screen, `entry.js` and `entry-*.js` lead into the own world and back into it, `tell.js` notices faults of the page itself, `problems.js` shows the problems of people and lets a visitor take a step, `lang/` holds the words |
| `seed/` | the villagers who lived here first; they are ordinary moves, good examples |
| `moves/` | moves of players, one file each |
| `tools/` | `try-mechanics.mjs` lets made-up players play in a copy of the game and shows who got what, to compare two versions; `link_github.py` reads the public issues and links a player to the GitHub name that proved it, only on the computer of the keepers |

### How one land holds any number of worlds

- **Places.** The land has 1024 by 1024 places of 32 by 32 steps. The first 36 are the old village map; every next one lies in a square shell around it, to the right and down. A newcomer gets the free place nearest to the well. An empty place costs no memory.
- **Sleep.** A world is awake as a whole while people are with it: its owner or a visitor talked to the game in the last five minutes, an AI looks at it or takes a photo, or somebody has it open on the page. In an awake world everything thinks and moves, whoever made it. In a sleeping one nothing does; it goes on from where it was. Clocks do not sleep: the worth of a treasure, day and night, walls that grow back.
- **Travellers.** A thing that left an awake world keeps the place where it stands awake, and so does whoever carries a treasure, for ten minutes at most: nobody is robbed in sleep. It ends there, a place that is awake only through a thing wakes nothing more. When its own world falls asleep, the traveller sleeps too.
- **Fair turns.** The time for thinking is shared between the players whose things are awake. A heavy world gets slower itself and does not slow down the others.
- **The page** gets only the places around the spot it looks at, and loads the next ones on the way.
- **The save file** is `world.jsonl` in the data folder: every move and every letter is a line, a player is two, only what changed is written again, at the end of the file. A save that was cut off is thrown away at the next start and the one before it counts.

`node test/load.js` in `server/` builds 5000 worlds and measures the step, the memory, the first load of the page and the save.

Run it at home, with an empty world of your own:

```bash
cd living/server
npm ci --ignore-scripts
npm test
npm start        # http://localhost:8091/world/
```

three.js r128 (`client/three.min.js`) is MIT, copyright three.js authors. QuickJS is MIT, by Fabrice Bellard and Charlie Gordon; the WebAssembly build is quickjs-emscripten by Jake Teton-Landis, MIT.
