# The map of the code

For people and their AIs who want to change the game itself. It covers `living/server` (the world) and `living/client` (the page). Read "Find your place" first: most changes need one row of it and nothing else.

- `world.js:make` means: the function `make` in the file `world.js`. Search the file for that name. Line numbers are not given, they move every day.
- Files stand without their folder. The page has files with the same names as the server; those are written `client/entry.js`.
- `node living/tools/check-map.mjs` checks every name here against the code. It is red when a file is missing in this map or a function it names is gone.
- What a player gets for what, with every number: [mechanics.md](mechanics.md). Why things are as they are: [decisions.md](decisions.md). What is built badly today and what comes instead: [crutches.md](crutches.md), [cutting-plan.md](cutting-plan.md).

```
the AI of a player ── /w/<key>/… or /mcp ─┐
                                          ├─ server.js ── world.js + cells near view lands fields ── cage.js (code of players)
the page (client/) ── /api/world/… ───────┘      │
   asks again 0.38 s after every answer          └─ store.js ── data/world.jsonl
```

One process, one `World`, one thread. Code of players runs in a second thread, in QuickJS. No database, no framework, one npm dependency.

## Find your place

| You want to change | Go to | Do not forget |
|---|---|---|
| a price, a limit, a ceiling | `laws.js` (the object `L`; `laws.js:price`, `laws.js:norm`); for flying at the top of `fly.js` | the row in `docs/mechanics.md` |
| a new property of a thing (`look`, `speed`, `teeth`…) | `laws.js:norm` reads it, `world.js:def` sends it to the page, `client/app.js:shape` or `client/app.js:actor` draws it | `rules.md` tells the AI |
| what the program of a thing can see | `world.js:ask`; is it night there: `lands.js:dark` | `rules.md` |
| what the program of a thing can do | `world.js:once` | `rules.md` |
| a helper inside the cage (`dist`, `nearest`…) | `PRELUDE` in `cage-thread.js` | `rules.md` |
| walking, hitting, falling, healing | `world.js:act`, `world.js:route`, `world.js:hurt`, `world.js:mend`, `world.js:upkeep` | |
| what a player can order their person to do | `server.js:doit` checks it, `world.js:orders` does it | `play.md`, tool `do` in `TOOLS` |
| treasures | hide it: `world.js:hide`. Dig up the own one: `world.js:cash`. Somebody finds it: `world.js:dig`, carries it home: `world.js:arrive`. Its worth: `world.js:worth`. The circle around it: `near.js:hints` | `docs/mechanics.md`; both letters to the owner: see "a letter to one player" |
| the laws a player gives to their own world (who may build, how it feels, weather) | A law is a part of the code of a move and is kept with it. `lands.js:rules` reads it, `lands.js:relaw` picks the one in force, `lands.js:rule` gives it out, `lands.js:may` is asked everywhere, `lands.js:event` and `lands.js:obey` run what it wants to happen | `rules.md` |
| who gets which place, who is awake | `near.js:freePlot`, `near.js:drowse`, `near.js:stow` | `test/far.js` |
| floors, walls, water, levels | `cells.js` keeps them, `laws.js:plan` reads a move, `client/app.js:paint` draws | |
| what the page hears | `view.js:frame` (moving things, events), `view.js:plot` (one place), `view.js:chart` (the big map), `view.js:face` (a person), `view.js:card` (a world in a list) | |
| something visible that happens | `world.js:ev` sends it, `client/app.js:happen` shows it | |
| a line in the news of the whole world | `world.js:news` sends it, `LINE` in `server.js` says it to an AI, `client/quiet.js:news` to a person | `client/lang/en.json` |
| a letter to one player ("somebody found your treasure") | `world.js:inbox` sends it with a type. The sentences for that type stand in three places: `MINE` in `server.js` (AI), `mine_<type>` in `client/lang/en.json` (person), `path.js:news` (AI, when the player comes back) | other uses of the type: search `'found'` in `path.js`, `kind.js` |
| a new word (tool) for the AI | `TOOLS` and `server.js:tool` for MCP, for plain HTTP the long pattern `start\|rules\|news\|…` in `server.js:route` and a branch below it. Both, they are two doors to one thing. Then the sets in `server.js`: `READS` or `DEEDS` (without it this word never brings the news of the game), `QUIET` when it only looks something up | `play.md` or `rules.md`, `news.json` |
| what an AI reads first | `play.md`, `rules.md` (parts begin at `<<<PART n>>>`), `server.js:guide` | `news.json`, then `--seal` |
| what the AI offers next | the list `STEPS` in `path.js` | `test/run.js` |
| what an AI is told about news of the game | `news.json`, `news.js:greet` | `node living/server/news.js --seal` |
| fame | `fame.js:side`, `fame.js:event` | `docs/mechanics.md` |
| thanks, sorry, helping, somebody who bothers others | `kind.js` | |
| a real task that nobody solved yet | `TASKS` in `tasks.js`, its judge in `checks.js`, its person in `living/seed/` | `test/checks.js`, `test/answers.json` |
| land for work on problems | who gets how much: `prizes.js` (`LAND`, `prizes.js:easy`, `prizes.js:apply`); what a field is, where it lies, what the AI says about it: `fields.js` | `docs/mechanics.md`, `test/prizes.js`, `test/greedy.js` |
| an answer that stands in the world as a thing | `finds.js` | `test/finds.js` |
| from a thing somebody built to a real problem | `lead.js` | `test/lead.js` |
| coins laid on a problem | `stake.js` | `test/stake.js` |
| problems that people bring | the laws `problems.js`, the sentences `desk.js`, the board in the world `board.js`, the folder on GitHub `folder.js`, the window `client/problems.js` | `test/problems.js` |
| keys, browsers, who may come in | `access.js`, `entry.js`, `client/entry.js` | `test/access.js`, `test/entry.js` |
| the bin, "What changed", back to a moment | `bin.js` keeps, `story.js:plan` decides, `entry.js:restore` makes the old moves again, and with them the laws of the world. `acts.js` takes back the rest: friends, letters, coins, what strangers built under a law that is gone | `test/story.js`, `test/after.js` |
| the picture an AI looks at | `photo.js:shot` | |
| the library | `library.js`, `server.js:giving`, the check `check-library.js` | `library/README.md` |
| faults and wishes that players tell | `tell.js`, `ideas.js`, `known.json`; from the page: `client/tell.js`; the keepers read them with `inbox.js` | |
| a word on the page | `client/lang/en.json`, `client/lang/ru.json`; other languages come from players: `words.js` | no text inside the code |
| which words may stand over the world | `client/texts.js:layout`, `client/quiet.js:gather` | `test/page.js` |
| the card of a thing, the bar, the bell | `client/cards.js`, `client/quiet.js:open`, `client/quiet.js:bar`, `client/quiet.js:news` | `test/life.js` |
| how the world is drawn, camera, sound, weather (which weather it is: the laws of that world, `feel.weather` in `lands.js:rules`) | `client/app.js`: `frame`, `refresh`, `paint`, `sheet`, `click`, `notes`, `weather` | |
| flying | `client/fly.js`, `client/radio.js` (sticks), `client/solid.js` (walls, also used by the server), `fly.js` (times of laps, coins caught in the air, others in the air), `track.js` (gates). These coins are points of the pilots, not money of the purse, and a finished lap pays nothing. The sentences: `flBtn`, `flHead` and the like in `client/lang/en.json` | `docs/mechanics.md`, `test/fly.js` |
| how often somebody may ask | calls of `server.js:limit`; the outer wall is `deploy/nginx.conf` | |
| something new about a player | Put it on the player and call `mark(p)` (`server.js`; inside the world `this.marked.add(p.id)`). It is then saved and comes back by itself; `server.js:playerRow` lists only what is left out. **Who hears it:** nobody, until you add it: other people's pages get what `view.js:face` and `view.js:card` list, the own page `server.js:mine`, the own AI `server.js:look` | an old save must still load; `acts.js` when a stranger's change must be taken back |
| something that keeps its own rows | its own prefix in the store, see "Where things are kept" | |
| what happens at the start | `server.js:load`, then `server.js:begin` | |
| what the game can do, as told outside of it (site, `llms.txt`, cards for AIs) | the list `site/content/facts.json`, once; the texts are made from it by `node site/build.mjs` | the place in the code that proves it; `node site/tools/check-facts.mjs` |

## The server, file by file

`needs` lists files of our own. Nothing needs `server.js`: it is the top.

**The top**

| File | What it does | needs |
|---|---|---|
| `server.js` | HTTP and MCP, the wiring of all parts, start, save, the clock; also most sentences an AI hears, orders, giving, names, villagers | almost all |

**The world: what happens**

| File | What it does | needs |
|---|---|---|
| `world.js` | the class `World`: players, moves, things, one step, fights, treasures, building | laws track bin cage, and the five below |
| `cells.js` | the ground: places, floors, walls, water, kept only where something is built | laws |
| `near.js` | who is where, who is awake, search, memory of things | laws cells |
| `lands.js` | the laws of a place: who may build, hit, take; the program `rules.on` | laws cells |
| `view.js` | what one page gets: only what is around it | laws cells |
| `fields.js` | a world of more than one place: whose land it is, where the next field lies; also what the AI hears about it (`Ground`) | laws cells prizes |
| `laws.js` | limits, prices, reading of what a player wrote into plain safe data | track |
| `track.js` | gates in the air: from a short line in a move to boxes | laws |
| `cage.js`, `cage-thread.js` | the only place where code of players runs: one worker thread, QuickJS, limits of time and memory | |
| `photo.js` | a PNG of a part of the world for an AI, without a graphics card | laws |
| `fly.js` | flights: tracks, times of laps, points for coins in the air, who is in the air | laws cells client/solid.js |

`cells.js` stands alone. `near.js`, `lands.js`, `view.js` and `Fields` of `fields.js` are methods of `World` in files of their own: inside them `this` is the world, so they see and change everything `world.js` has.

**Who comes in, and the way back**

| File | What it does | needs |
|---|---|---|
| `access.js` | keys, browsers, invitations, passkeys; keeps only fingerprints of keys | |
| `entry.js` | what `access.js` and `bin.js` mean for the page and the chat; rebuilds a world | access bin story |
| `bin.js` | the bin and the diary of 30 days | |
| `story.js` | the diary as a person reads it; the plan to go back to a moment | bin acts |
| `acts.js` | writes down deeds that build nothing (friends, letters, coins, a changed law) and takes back what followed from them | laws bin |

**What a player gets out of it**

| File | What it does | needs |
|---|---|---|
| `path.js` | `next`: the way of a player, one offer at a time | ideas lead |
| `lead.js` | from a thing that somebody built to a real problem about the same | |
| `fame.js` | one number out of six sides | |
| `kind.js` | thanks, sorry, who could use a hand | laws |
| `tasks.js`, `checks.js` | real unsolved tasks and their judges | laws prizes twice |
| `twice.js` | the same sum with 31 digits, before an answer counts as the best | |
| `finds.js` | a checked answer stands in the world as a thing | board cells checks laws |
| `prizes.js` | how much land which work brings; waits for a keeper before the large part | laws problems |
| `stake.js` | coins that people lay on a problem | |
| `problems.js` | problems that people bring: every deed is one row that never changes, the state is read out of the rows | shelf laws manners |
| `desk.js`, `board.js`, `folder.js` | the sentences, the board, the folder on GitHub for these problems | problems stake laws library check-problems |
| `manners.js` | words that hurt, asking for passwords, tricks with money | |
| `library.js` | things that every player can use | laws |
| `pick.js` | what a person points at on the page, the task they took, "Report" | shelf |

**What the game says and hears about itself**

| File | What it does | needs |
|---|---|---|
| `news.js`, `news.json` | what is new, told once to every AI; a fingerprint makes sure nobody forgets it | library path mechanics |
| `mechanics.js` | gives `docs/mechanics.md` to the AI of a player | library |
| `tell.js`, `ideas.js` | faults, opinions, wishes | laws library shelf |
| `words.js` | languages of the page, translated by players | laws problems |
| `shelf.js` | files that strangers fill, never larger than a limit | |
| `store.js` | the save on the disk | |

**Run by hand or by CI:** `check-library.js`, `check-problems.js` (pull requests with files of strangers), `inbox.js` (what players told us), `node news.js --seal`.
**Data:** `play.md`, `rules.md`, `known.json`, `font.json`, `facts/`.

## The page, file by file

Plain scripts, loaded in this order by `client/index.html`. No build, no modules: each file puts one name on `window`, the next ones use it.

| File | Gives | What it does |
|---|---|---|
| `client/tell.js` | `TELL` | first, so that it sees faults of all others; "Something wrong or missing?" |
| `client/three.min.js` | `THREE` | three.js r128, not ours |
| `client/texts.js` | `TEXTS` | which words may stand over the world; pure, tested without a browser |
| `client/cards.js` | `CARDS` | facts in, card out; pure |
| `client/problems.js` | `PROBLEMS` | problems of people: list, card, steps |
| `client/quiet.js` | `QUIET` | puts words, cards, news and the bar on the screen |
| `client/entry.js` | `MMEntry` | coming in, coming back, who is connected, what changed |
| `client/solid.js` | `MMSolid` | walls for a drone; the server uses the same file |
| `client/radio.js` | `MMRadio` | a radio or gamepad |
| `client/fly.js` | `MMFly` | a flight; loads `client/gsfpv.js` (the simulator, built by `living/tools/gsfpv/build.mjs`, never edited by hand) |
| `client/words.js` | `WORDS` | the languages; when the words are here it starts `app.js` |
| `client/app.js` | `__mm` | the window into the world: scene, ground, things, events, hands, sound, every frame |

Styles: `client/app.css`, `client/entry.css`, `client/fly.css`. The page decides nothing. It draws what the server says and sends where somebody clicked.

## Around the game

| Folder | What it is |
|---|---|
| `site/` | the page with the first words, in four languages (`site/content/`), and the texts for AIs. `site/content/facts.json` says what is true about the game, each fact with its day and its proof in the code |
| `api/` | a small Python server for the site; the world does not need it |
| `library/`, `problems/` | files of players and people, sent as pull requests, checked by `check-library.js` and `check-problems.js` |
| `living/seed/` | the first characters and the people with real problems: ordinary moves |
| `deploy/` | only for the maintainer: `deploy/world.sh` brings out the world, `deploy/deploy.sh` the site |

## The way of a request

1. nginx (`deploy/nginx.conf`) lets `/play /w /mcp /world /api/world` through, passes one cookie, writes no log because addresses carry keys.
2. `server.js:route` is one long chain of `if`: first `/api/world/…` for the page, then `/play`, `/w/<key>/<word>` for an AI, `/mcp`, at last the files of the page.
3. The key becomes a player: `access.js` (`who`) for an AI, `entry.js:viewer` for the cookie of a page. `server.js:limit` counts.
4. The word is done: `server.js:make`, `server.js:look`, `server.js:doit`, `server.js:problem`… These return one text. A text that begins with `NOT DONE` is a refusal.
5. `server.js:send` answers. For an AI, `server.js:aware` adds the news of the game: before what it reads (`READS`), after what it did (`DEEDS`).

MCP takes the same way through other functions: `server.js:mcp`, `server.js:call`, `server.js:tool`. A word lives twice, in `tool` and in `route`.

**A move** (`make`): `server.js:make` → `world.js:make` → `world.js:read` (runs the text in the cage once, gets plain data) → `laws.js:plan` (checks, fits, counts force) → ceilings and rights → the old version goes, the new one stands → `world.js:news`. Then `entry.js:made` or `entry.js:after` writes the diary, `server.js:note` the open list `moves.jsonl`.

**The page** asks `/api/world/live?since=…&x&z&r` again 0.38 s after every answer, every 4 s when nobody looks at it (`client/app.js:poll`). The answer has moving things, events, and version numbers of the places around. Only when a number is new it asks `/api/world/map` for that place, and `/api/world/defs` for shapes it has not seen.

## One step of the world

`world.js:step`, five times a second (`L.DT`), started by the clock in `server.js:main`. Only places that are awake take part.

1. Time goes on; those who were down stand up again.
2. Every 5th step `near.js:drowse`: who may sleep, who must wake. Every 3rd: the fields of things that push, slow, light.
3. Every 5th step `world.js:upkeep`: walls heal, open chests, things that make things. Then `lands.js:cross`: who walked into which world.
4. Every 2nd step `world.js:think`: the programs of things run in the cage, at most 36 ms in one step, shared fairly between players (`world.js:ponder`, `world.js:ask`). Their wishes wait and `world.js:once` carries them out.
5. `world.js:act` for everything that moves, `near.js:settle` puts it into the right place, shots land.

A thing thinks about once in 1.2 seconds. A heavy world slows down itself, not the others.

## Where things are kept

All in `DATA_DIR` (on the server `data/world`). `server.js:save` runs every 5 seconds: `server.js:memos` (memory of things), `server.js:gather` (what was marked), then `store.js:flush`.

**`world.jsonl`** is a list of lines that only grows. The newest line with a key counts. A line `{"c":n}` closes a save: what stands after the last one is thrown away at the start, so half a save never counts. When old lines take too much room, `store.js:compact` writes the file anew.

| Key | What | Written by |
|---|---|---|
| `h` | time, counters | `server.js:gather` |
| `p:<id>` | a player with everything about them, also their accesses | `server.js:playerRow` |
| `m:<id>` | a move: its code and the data read from it | `server.js:moveRow` |
| `q:<id>` | what the things of a player remember | `server.js:memos` |
| `l:<n>` | the last 400 lines of the news | `server.js:gather` |
| `b:` `d:` `n:` | the bin, the diary, former names of a world | `bin.js` |
| `r:<problem>:<n>` | one deed around a problem of somebody | `problems.js` |
| `t:` `f:` | times of laps, points of pilots | `fly.js` |
| `i:` | invitations that wait for a chat | `access.js` through `server.js` |
| `tasks` `words` `news` `problems` | answers to tasks, translations, news of the game, the counter of problems | `server.js`, `problems.js` |

Files beside it: `moves.jsonl` (every move ever made, open at `/api/world/export`), `admin.json` (the keepers write, `server.js:admin` reads it every 3 seconds), `wishes.jsonl`, `notes.jsonl`, `faults.json` (what players and pages told), `picks.json`, `finds.json` (which answers stand where), `prizes.json` (the keepers write it: which new answer is right), `problems.json`, `problems.jsonl`, and lists for the keepers: `prizes-waiting.json`, `claims.jsonl`, `candidates.jsonl`, `records.jsonl`, `asks.jsonl`. `world.json` is the save of an older version, read only when there is no `world.jsonl`.

Never kept: places and life of things, who is awake, guests, limits. After a start everything is built again from the moves and begins where the move says.

**A new field of a player** is saved by itself when it is on the player and not in the list of exceptions in `playerRow`. Without `mark(p)` (`server.js`) after a change it is written only with the next change of that player.

## Start and stop

`server.js:main` → the cage → `server.js:load` (reads the store, players, then moves, then memory, then the villagers of `living/seed/`) → `server.js:begin` (fame, library, path, tell, desk, problems, flights) → clocks: step 0.2 s, villagers and leaving guests 3 s, save 5 s, fame 10 s and 60 s. On SIGTERM it writes everything and closes. A move that does not start is kept and tried again next time.

## Wires you do not see

These are the places where a change in one file breaks another without a word:

- `World` calls out through fields that somebody sets later: `keep`, `lose`, `newer`, `reline`, `luck`, `slept`, `slip`, `kind`, `owner`. Set in `server.js:load`, `server.js:begin`, `kind.js`, `acts.js`. `W.news` is replaced in `begin` so that fame and kindness hear it.
- `news.js:texts` reads `TOOLS`, the list of words and the greeting of `/mcp` out of the text of `server.js` with patterns.
- `docs/mechanics.md` and `site/content/facts.json` quote pieces of the code with the name of the file. Move or rewrite such a line and `test/mechanics.js` or `site/tools/check-facts.mjs` turns red. **One part stays silent:** the list `cannot` in the facts holds until certain words appear in a certain file. Move that code to another file and nobody notices when the sentence stops being true.
- Tests read the text of files too: `test/run.js`, `test/life.js`, `test/news.js`, `test/tell.js`, `test/fly.js` look for words and patterns in `client/*.js` and `server.js`.
- `.github/workflows/ci.yml` copies `check-library.js library.js laws.js track.js` and `check-problems.js` from the main branch into an empty folder and runs them there. If one of them needs another file, the check of every pull request turns red.
- `client/solid.js` runs in the browser and on the server.
- `deploy/world.sh` checks and lays out files by name.

## Tests

`cd living/server && npm ci --ignore-scripts && node test/run.js`. One part of four: `node test/run.js 2/4`. By name: `node test/run.js "words of the name"`; tests that need a server are then left out.

| File | Guards |
|---|---|
| `test/run.js` | runs everything, and holds most checks of the world and of HTTP |
| `test/far.js` | places, sleep, fair turns, the store, an old save |
| `test/access.js` `test/entry.js` `test/story.js` `test/after.js` | who comes in, the way back, what stays after a stranger |
| `test/problems.js` `test/stake.js` | problems of people, coins on them |
| `test/prizes.js` `test/fields.js` `test/finds.js` `test/lead.js` | land for work, answers as things, the way to a problem |
| `test/greedy.js` | the greediest player there can be: collecting stays less than the smallest prize for new work |
| `test/names.js` | words like `__proto__` in every place where a word is taken |
| `test/checks.js` | every judge with a good and a broken answer |
| `test/page.js` `test/window.js` `test/life.js` | page and chat of one player |
| `test/tell.js` `test/news.js` `test/mechanics.js` | faults, news, the map of the mechanics |
| `test/fly.js` | flying |
| `test/load.js` | a crowd: 5,000 worlds; run by hand |
| `test/clock.js` `test/table.js` | no tests: a server whose clock a test can put forward, a server with a worse table of known answers |

## Before you send a change

1. A test that is red without your change.
2. An AI works from what you changed (`play.md`, `rules.md`, tools, addresses, mechanics)? One entry at the top of `news.json`, then `node living/server/news.js --seal`.
3. A new thing goes into a file of its own, not into `server.js`, `world.js` or `client/app.js`. A new file gets a row in this map.
4. `node living/tools/check-map.mjs`, then all tests.
