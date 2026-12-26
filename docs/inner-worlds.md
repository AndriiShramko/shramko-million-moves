# Inner worlds: the numbers before anything is built

**The first inner world stands (25.12.2026).** Every player has one, empty at first and all of it theirs. The person goes in with a button of the page or through their AI (`inside`), the AI builds there with the same words as outside, one flies and drives there from the same cockpit, and everything is still there after the server was started anew. It is closed to others until its owner opens it, to friends or to all (`inside/let/friends`). Who stands inside is not seen or heard outside, and nothing inside can be reached from there. `living/server/test/inside.js` holds all of this.

| File | Work |
|---|---|
| `living/server/spaces.js` | the list of places: who is where, who may come in, the clock |
| `living/server/open.js` | the ground of an inner world: how far it goes, how much one move may lay |
| `living/server/inside.js` | the way in and out, and what an AI reads there |
| `living/client/inner.js`, `place.js`, `soil.js`, `turf.js` | the page: going in and out, what the cockpit asks, colour and ground |

**What of the decisions D4 to D8 is live** (looked up in the code on 26.12.2026):

| Decision | State | What is there, what is missing |
|---|---|---|
| D4 a look of its own | done | `rules.feel.style` and `rules.feel.sky` as data, programs of a player in the cage, and a whole world with a program of its own as `elsewhere` in a sealed frame ([beyond.md](beyond.md)) |
| D5 the code in a repository of the player | done otherwise | since 26.12. `save` gives the files, and the AI of the player carries them to a repository and back; the server fetches nothing. Missing: `worlds/<name>.json` in our repository, a list of worlds that others may take |
| D6 room is free, code is not | done | ceilings for text, memory, ground, things and disk ([limits.md](limits.md)). Missing: the same code stored once |
| D7 a, the public part as a package | done on our side | `/api/world/public` (`public.js`): moves of the common land, names of worlds, problems with solutions, tasks. The second repository with its job is only described (section 4); no translations in it yet |
| D7 b, the encrypted backup | done | every release proves that the data can be restored: `world.sh` starts the new version on a copy of the live data. The backup itself is work on the server and not in this repository |
| D8.1, D8.2 seen at once, every answer says where it is kept | done | it stands in a second, and since 26.12. a DONE goes out only when the disk has it. The buttons of the page do not wait yet |
| D8.3 nothing is thrown away | done | `back/m12` goes back one state, `back/m12/3` three; the last ten of a thing go last from the shelf of tries (`bin.js`), for 30 days. A refused move lies in the drafts for two weeks (`drafts.js`) |
| D8.4 "you stopped here" | done | `next` begins with what the AI said is still missing of a wish (`make` with `left`), with refused moves, and with the step of a problem that is in hand. A wish that no AI wrote down can not be named |
| D8.5 "save everything" | done for the inner world | `save`, see below. What stands on the common land goes one by one with `give` |
| D8.6 killed in the middle of writing | done | half a save never counts; `test/sleep.js` kills a server while it writes |

Still to come, in this order:

1. a second thread for the cages, and waking in slices (a world of 1,000 things wakes in 18 ms, so it is not pressing);
2. (done 26.12.2026) the way in as a thing on the plot: a marked place and `put: 'inside'` in the laws, beside the button of the page;
3. nature and hills of a world of its own (section 7), more styles than `real` (25.12.2026: `living/client/style.js`) and code in git (D4 to D7);
4. what happens inside comes into the news of the common land only with the name of the place; today it does not come there at all;
5. ground kept as rectangles and not cell by cell (D6): a sea is then one row of six numbers, and the ceilings of section 8 can go up.

The decisions are in [decisions.md](decisions.md) (24.12.2026, D1 to D9). Here is what was measured on copies on 24.12.2026, and what follows from it. The laptop used is about as fast per step as our server, but **our server gives the world half of one processor**: of the 200 ms between two steps only 100 ms are ours. All ceilings below count from 100.

The live world that evening: 16 places awake, 293 things moving, 23 ms a step on average, 102 MB of memory of 900.

## 1. A space

A space is one more `World` with a size, laws, style, people and code of its own.

| Measured | Result |
|---|---|
| an empty `World` as it is | 3,079 KB, of it 3,072 KB three tables for finding a way |
| the same with one path finder for all | 7 KB, 0.6 ms |
| 1,000 worlds of 20 things, asleep in memory | 41 KB each, the process 115 MB |
| step of all awake worlds of 20 things | 1: 4.5 ms, 10: 20.6 ms, 50: 31.8 ms on average, 102 ms at most |
| from the saved rows to standing, with the data that is saved today | 20 things 4 ms, 200 things 21 ms, 1,000 things 85 ms, 250 KB of code 7 ms |
| after that the first 8 steps, where the cage loads the programs | 29, 197, 487 and 201 ms |
| the same without saved data, all code read anew | 32, 180, 466, 167 ms |

What follows:

- **Waking in less than 2 seconds is no problem. Standing still meanwhile is.** The world waits for the cage. A world of 1,000 things that wakes at once would stop everybody for half a second. So a space wakes in slices of a few milliseconds, and the page shows the light and the ground of that world at once.
- **The cage for inner worlds is a second thread**, with its own limit of time. A hanging program in an inner world then does not touch the common land.
- **Asleep means not in memory.** The store keeps only the place of a row in the file, 115 bytes. So 100,000 worlds with four rows each cost 46 MB asleep; 41 KB each would be 4 GB.
- **Ceilings to begin with:** 30 inner worlds awake at once; all of them together 40 ms of a step, the common land goes first. When it is not enough, inner worlds step every second or fourth time, the ones with fewest visitors first; they do not stop. One inner world: 1,000 things, 60 that move or think. A world with nobody in it sleeps after 15 seconds, whatever its programs want. The 31st visitor's world opens too, and the one that was empty longest goes to sleep.

**It is built (26.12.2026, `sleep.js`, `spaces.js:tidy`, `save.js`).** A place sleeps when nobody is in it (a page keeps it awake for 15 seconds after its last question, the chat for five minutes after its last word), nobody flies there and nothing that was driven is on its way home. First everything is written and it stands still, then it leaves the memory. At the start of the server all of them sleep. Whoever goes in, or changes a move that stands there, wakes it; a stranger who tries numbers of moves does not.

| Measured on the laptop, the real classes and the real file | Result |
|---|---|
| 1,000 worlds of 20 things, asleep | 3.2 KB each with its player, 3 MB together; file 3.5 MB |
| a step of the game with them, and with only their players | 0.001 ms and 0.003 ms: the same |
| one of them wakes | 1.3 ms in the middle, 5.2 ms at most |
| a world of 1,051 things, and of 5,051 | 18 and 48 ms; the longest step after it, where the programs are read, 13 and 37 ms |

It comes back with its things, where and how they stood, what they made themselves, their `mem`, who stood there, and the list of what happened. Not kept: variables of a program outside of `mem`, a wall that lay in ruins: it stands again, as after every start of the server. A wall that workers had not finished is as far as it was, and they go on. Only somebody inside keeps one awake.

**How many are awake (26.12.2026, `turns.js`, `L.AWAKE`).** At most 100 together, and at most 240 MB as they are counted: 0.4 MB for each world, 2,500 bytes for a thing beside what its boxes and code weigh, 63 for a cell of ground. Measured with 40 worlds of each kind: 0.2 MB for an empty one, 0.4 with 20 things that think, 3.1 with 900 things. 40 worlds with 20 things that think each took 2 ms of a step in the middle and 9 at most. A world that is awake takes everybody who may come; one that sleeps wakes only when there is room. Who finds none hears it in a sentence, stands in a line for half an hour, and goes in by themselves while their page or their AI is there. An owner who comes home never waits because of strangers: a place in which only strangers are is given up for them, and those strangers stand in the line. An owner waits only when owners hold all places, and no address among them holds more than a tenth: that one gives way (`Turns.share`). `inner.whole` in `/api/world/health` counts the worlds that woke in one piece while everybody waited; more than a few means that a new way in does not ask for them first (`Spaces.awaken`). Building in a world that is awake is not refused by this ceiling; there `L.HELD.awake` and `L.GROUND.all` count, with a fair part for each address (`Turns.fair`, `dig`). A world that sleeps counts on the disk only (`L.TEXT`).

**Waking in slices (`slices.js`).** A world stands up in pieces of about 4 ms, and the common land goes on between them; until all of it stands it is asleep for everybody else. Its programs are read in the same way, so the first step after it is not longer than the others. A question that can not wait for it, at one place in the code, finishes the rest at once. Packing for the night goes in slices too. A world of 5,051 things: longest stop 5 to 10 ms, waking 40 to 140 ms, on a laptop where other work ran; 65,000 cells of floor in one move: 7 to 18 ms. The first program after a start of the server takes 40 ms once.

**An older version** of the server reads this save: it leaves the row `u:` alone and reads moves as before. A save of an older version has moves without their weight (`is`); such a world is woken once at the start, written, and sleeps from then on.

**Left of D4 to D8 (26.12.2026).** `worlds/<name>.json` with a list of worlds others may take (D5); the second repository and its job (D7 a, section 4). The buttons of the page answer before the disk has it, only the words of an AI wait for it.

*What this line of work cost:* most turns went into sleeping worlds and into shell quoting; the test over HTTP (`node living/server/test/inside.js`, two minutes) is cheapest when it runs once after all edits. The second round: edits as one script that writes only when every place was found, and no command that waits for input.

**A world as files (26.12.2026, `parcel.js`).** `GET save` tells the AI how, `GET save/all` is one JSON of names and texts: `README.md`, `LICENSE.md` (AGPL-3.0-or-later, as all moves), `world.json` (the list with a sum for each file), `check.mjs` and a job for GitHub that runs it, `bring.mjs` that sends the files back into the game, and `moves/01-name.js`, one for each move. The first line of such a file holds what a hand changed and the code does not say: what was cut away and painted. `POST save` with one of them builds it in the own inner world; what stands there already is not built twice. Guests' moves are in it with the name of the guest. Not in it: the key, what the person said, letters, what the things remember (it can hold words of visitors), and files on other addresses.

**A world out of a repository** goes the same way: the AI of the player reads the files at one commit and sends them. The server opens no address for it. A fetch from GitHub by the server would need a way out of its container, which it does not have, and a list of what may be fetched, which would have to hold against redirects and names that point inside. The AI has the way out already, and reads what it brings.

## 2. The empty inner world

Everybody has one, and nothing is stored for it. It is computed on the page from the number of the player:

- horizon, soft light, a ground of one colour, the way back, a sign: "Nothing is here yet. Say to your AI what this should be." in the language of the visitor;
- the server says `empty: true` with the land. No row is written; a `World` of 7 KB is made for as long as somebody is inside, because walking, flying and building ask it, and it is gone when the last one leaves (`tidy` in `spaces.js`);
- the first thing somebody makes there writes the first row, and only then the space exists.

Cost for 100,000 players who never build: 0 bytes, 0 ms.

A frame of a land with nobody but the visitor is 194 bytes today, so even an empty space with a visitor inside costs next to nothing.

**The word "door" is taken.** `door` is the tool that opens the world of a player on another device. The word for the way into an inner world is `inside`, in the code and for the AI.

## 3. How much code

| One new cage, 6 MB of memory | to load |
|---|---|
| 64 KB | 91 ms |
| 128 KB | 119 ms |
| 256 KB | 198 ms |
| 512 KB | 456 ms |
| 1 MB | 1.0 s |
| 2 MB | 2.2 s |
| 4 MB | 4.4 s |

What players have today: 25 moves, 157 KB together, the largest player 51 KB, the largest move 47 KB. No code twice.

- **256 KB for one inner world is right to begin with**: five times what the busiest player has, 0.2 s to load. 1 MB is the most that makes sense with one cage (1 s), so what is earned goes in steps: 256, 512, 1,024 KB.
- A file: 60 KB, as today.
- **Hidden pictures.** Refused is a piece of text of more than 400 signs without a space that looks like base64 or hex, and a list of more than 500 numbers. Looked for in all 55 moves of the open list and our 15 seeds: the longest such text has 51 signs, the longest list 48 numbers, so nobody who draws with a program meets the limit. The check goes through the text once, sign by sign. No pattern with repeats inside repeats: the first try with one hung for two minutes on the same moves, and on the server that would stop the world.
- **The same code once.** Rows keep the sha256 of the code, the code lies once under it. Today that saves nothing; with a template and copies of worlds it will.
- Disk: 100,000 worlds with 20 KB on average are 2 GB. That is far away, but the file `world.jsonl` is then no longer one file. Not to be built now.

## 4. The public copy in git

**As it is built (26.12.2026, `public.js`).** One gzip file with a row of JSON on each line, made at most once an hour and only when somebody asks, at most 24 MB before packing; the last row says how many moves had no room and from which number on `/api/world/export?from=` has them. Twenty answers an hour for one address, and `304` for whoever sends the `ETag` back. No row holds the time of making, so a day without news is no commit. An inner world is never in it, also none that is open to all: its owner gives it out with `save`. What is removed is gone from it after an hour at most. The text below is the plan it came from.

**What is given out**: `GET /api/world/public?day=…`, one packed file, read-only, made at most once an hour. In it, for every world: its name, its moves (code, place, colours, what stands), solutions and notes that are open in the game, translations. **Not in it:** the words a person said to their AI, letters, friends, who visited whom, GitHub names that a player did not show, keys, passkeys, addresses. A test takes every field of every row and is red when a new field is neither on the list "open" nor on the list "private".

| Measured | Result |
|---|---|
| all moves that stand today | 150 KB, packed 53 KB |
| 1,000 made-up worlds, 4,000 moves of 6 KB | history 4.4 MB; on Windows 37 to 43 s for the first commit, only because of 5,000 small files |
| 150 worlds, a tenth of them changed every day | a commit 1.3 s; 6 days make 854 KB into 799 KB after packing |
| built anew without the old history | 2.5 s, 741 KB |

**Who writes it.** A second public repository of ours, `shramko-million-moves-worlds`, with one job by the clock:

- once a day at an odd minute; it fetches the package, checks size, names of files and that everything is text, writes the files, commits when something changed;
- it has the right to write only into its own repository, by the token GitHub gives to each run. No token of ours exists anywhere, none lies on the server;
- nothing in the package is ever run there: the job is one script of ours that reads JSON. Names of files are built from numbers only;
- GitHub switches a clock job off after 60 days without activity in the repository ([docs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)). A daily commit of "last seen" would keep it going but is noise; instead our own check of the live world looks once a day at the date of the last commit and tells us when it is older than three days.

**When somebody deletes.** What is deleted is gone from the package at once and from the newest state within a day. Once a month the repository is built anew with one commit and no history.

**What we have to say honestly.** GitHub keeps old commits reachable for whoever knows their number, and copies of other people are not ours ([docs](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)). So "it disappears" is true for the game and for the newest state, and not for a copy somebody took. Better than the decision as it was written: the monthly state goes into a **new repository name for each year**, and the old one is deleted, which removes also what is reachable by number. The sentence for the page: "What you build is open: others can see it, copy it and keep it. Delete it, and it goes from the game now and from our public copy within a day. What somebody already copied we can not take back."

**The open list keeps to this since 25.12.2026.** `/api/world/export` is made from the moves that stand at that moment, without the words the person said. Before, it gave out every move ever made, also 35 of 55 that their players had removed or replaced.

## 5. The private part: the backup

- Every release of the world writes a copy of the save, the newest 14 are kept.
- To be done with the public copy: a daily copy of `data/world` to a computer of ours, encrypted, fetched from there (the server gets no key), and a test that starts the game from the newest copy and counts players, moves and things.

## 6. The sealed frame (step 5), what is known before

- It needs an address of its own. A frame from our own address could read what the page keeps for the player.
- `sandbox="allow-scripts"` without `allow-same-origin`, a policy of its own that allows no connection at all, and messages with a fixed list of words. The page draws the way out itself, outside the frame.
- First a small test page with nothing but the frame, and an agent that tries to break out. Only then a word about it in the game.

## 7. Flying and driving in a space

Every space can be flown and driven in from its first second, the empty one too, with every radio, keys and thumbs (D9). **The first release of inner worlds is not finished without it.** The cockpit is one and the same everywhere. It does not know what an inner world is: it asks the place it is in, and the place answers. The questions are the subject of `docs/cockpit.md`, which the line of the flight writes; what follows is what a space answers. Its draft of 24.12.2026 has the names of this table. This line has agreed to it with the changes that are already written in here, and the line of the flight has taken them over on 25.12.2026. So has the line of the races.

### The answers

| Question | Answer | Common land | Inner world | Empty inner world |
|---|---|---|---|---|
| `id` | which place this is | `''` | `'p12'` | `'p12'`, from the number of the player |
| `name` | what the person reads when they come in, or `''` | `''` | the name of the world | "the world of" and its owner |
| `roads` | do streets run between the plots, also far away? | yes | no | no |
| `size` | how far one may go, `{ x0, z0, x1, z1, low, high }`, never nothing. Beyond it one is led back, never stopped in the air | the map, 200 m up | no edge (D6) unless its owner sets one; 4 km from the start one is led back, which a drone at 75 m/s reaches in under a minute | the same 4 km, 200 m up |
| `start(kind)` | a free spot and the direction to look, for `air`, `ground`, `water` or `space`, never nothing: `y` comes with it when one starts high up, and `water` is the same as `ground` where there is no water | as today | beside the way in | beside the way in |
| `solid` | the solid things near a point: the same object the flight model asks today (`MMSolid.Space`) | walls of the plots around | walls of that space | nothing but the ground |
| `ground(x, z)` | height of the firm ground, under water the height of the bottom | 0, in the crater of the race track down to -27 | what its owner made | 0 |
| `hill(x, y, z)` | how far the ground is and which way is out of it, `{ d, x, y, z }`. A place with flat ground does not have this answer | only in that crater | where the ground is not flat | none |
| `water(x, z)` | height of the surface, or nothing | where there is water | `sea` of its nature, or water that was built | nothing |
| `nature` | gravity, air, wind. Nothing means: as the pilot has set it | nothing | what its owner set, inside the limits below | nothing |
| `light` | day or night, for lamps and screens | as today | its own | day |
| `may(kind)` | yes, or who may: `friends`, `nobody` | as today | the owner decides, everybody unless said otherwise | everybody |
| `ready(x, z)` | is everything solid there already? Nobody starts in a wall that has not come yet | the plots around are loaded | the whole space has come, it comes in one piece | yes, with the answer that it is empty |
| `near(x, z, now, wait)` | load around this point. Asked for every picture, so a few milliseconds and no more | the plots around | nothing to do | nothing to do |
| `play()` | the tracks and the coins of the place | as today | the tracks of its rows; coins never | nothing |
| `leave(at)` | where one is after the last landing | on foot at that point | on foot at that point, or at the start when there is no room. When the world does not answer: on the common land where one came from | the same |
| `stamp` | changes when any answer above has changed | | | the same for ever |

The page asks and the page answers, without waiting for the network. The server answers `size`, `may`, `nature`, `water` and `play` for itself from the same row, because it judges speed and laps. It asks `may` with every message: whoever is no longer allowed is set down.

**No coins hang in an inner world.** Its owner chooses the walls and the gravity and may be alone in it, so a corridor would be enough to stand at the top of the list of coins. Tracks and their tables are there. The same code of the flight judges them in every place.

`fly` is already a law of a world: who may fly there as a person, without a drone, usually nobody. For the cockpit the law has another word, `ride`.

### What has to change for it

Flying knows only the common land today: positions are cut to its size, walls and coins hang on numbers of plots, the ground is `y = 0` for everybody but in the crater of the race track, and water is left out of the solid things without a trace (`living/server/fly.js`, `living/client/solid.js`).

- **Each space has its own list of pilots.** Otherwise people in two worlds at the same numbers would see each other, take each other's coins and break each other's laps. A list exists while a pilot is there. An empty inner world needs only this list, no `World` and no row.
- **It is also cheaper.** Every pilot writes ten times a second:

| Pilots, 60 m around each other | One list for all worlds | A list for each world |
|---|---|---|
| 30 in 1 world | 102 ms of every second | the same |
| 90 in 30 worlds | 409 ms | 194 ms |
| 300 in 30 worlds | 3,448 ms, more than there is | 598 ms |

  The laptop was busy with another suite meanwhile, so the lines may be compared with each other, not taken as times of the server. There 500 ms of every second are ours, for everything.
- **The height of a pilot is no longer the height over the ground.** The instruments, the horizon and the help of the first seconds take `y` for it today, because the ground is 0 nearly everywhere.
- **When it gets tight, pilots write less often, nobody is refused.** The server says in its answer how often: every 100 ms, from 40 pilots in all spaces together every 200 ms, from 80 on every 400 ms. The page fills the time between with the speed it knows.
- **Walls are no problem.** 1,000 things of 12 boxes are ready in 13 ms on the page, the longest piece 0.9 ms; one question of the flight model costs 21 µs there and 5 µs with 200 things.

### The nature of a world of one's own

It is part of the laws of that world and comes in a move, like every other law. Only an inner world has one: on the common land gravity would change every 32 metres.

| Word | Usual | Allowed | Why |
|---|---|---|---|
| `gravity` | 9.81 | 1.6 to 25 (Moon to Jupiter) | at 1.6 a drone still comes to rest after up to 9 s, at 3.7 after about 3 s, at 9.81 after half a second. At 0.5 it needs 15 s, at 0 it rises for ever and nothing brings it down again |
| `air` | 1 | 0 to 5 times ours | all four drones take off and hold their height from 0 to 10. The model divides by it, so 0 is given to it as one thousandth. Motors pull as on Earth, also in thin air: wrong in physics, right for a game where one wants to fly on the Moon |
| `wind`, `from` | 0 | 0 to 8 m/s, less where gravity is weak or the air thick: `8 * sqrt(min(1, gravity / 9.81 / max(air, 1)))` | tried at 13 corners of the table with four drones: with the keys each can still fly against it, the smallest only just. At 10 the smallest is carried away, at 15 every one |
| `gust` | half of the wind | 0 to half of the wind | tried only so |
| `sea` | none | 0 to 100 m above the ground | the line of the races agrees: what rises out of the water goes up to 160 m. Where the ground is higher than the sea there is no water |

- **What is outside is moved to the edge and said**: "gravity 1e9 became 25: above that no drone leaves the ground". What is no number becomes the usual one, and that is said too.
- **This is not only politeness.** Given to the model as they are, a gravity of 1e9 stops the program of the page with an error for three drones of four, a gravity below 0 turns the position into "not a number" for all, and so does a gravity that is "not a number" itself. So the same function reads nature on the server and once more on the page, before the model sees it.
- **The settings of a pilot stay theirs.** Gravity and wind are also settings of the simulator. Where a world says something, that holds during the visit and the screen says so ("gravity here: 1.6"); where it says nothing, the pilot's own number holds. Nothing in the settings is written over, and at home everything is as before.
- **A change while somebody is in the air** holds from their next start on, not in the middle of a turn.
- **Laps are compared only under the same nature.** Nature goes into the mark of a track, so a track begins a new table when its owner changes gravity.
- The limits of speed on the server stay. A fall from 200 m at 25 without air would reach 100 m/s, more than the 75 the server believes, so the page has to slow it down first, under every nature. To be tried when both meet.

### Ground that is not flat

Heights are enough, the flight model needs no slopes from us. So that the model, the wheels, the picture and the server mean the same ground:

- one height for each corner of a square metre; each square is two triangles, always cut from the corner (0, 0) to the corner (1, 1), and the picture draws the same two;
- two neighbouring corners differ by 0.7 m at most, that is 45 degrees across the square. What is steeper is squeezed when the world is made and said back. A real wall comes as boxes.

Tried on 24.12.2026 with the flight model, eight lands, two drones, flown with keys. The distance to the ground is the height times the cosine of the slope right below. At the foot of a hill that is up to 0.34 m too much, and a drone was still never under the ground; the exact distance costs nine times as much and the flights are the same. **The brake before walls has to know the ground too**: today it leaves it out, and 6 of 32 flights at a slope of 30 or 45 degrees crashed at 4 to 8 m/s. When it asks `hill`, none of 32 does, and on flat ground every decision stays as it is today. Not tried: hills together with walls, a landing with a radio on a slope, wheels.

**`hill` is not `floor`.** `solid.floor(x, y, z, up, out)` of the wheels is the highest floor under a point, and it starts from the bare earth: 0, or the earth of the race track. On a place with hills it has to start from `ground(x, z)` instead, also where the ground lies below 0; otherwise a car drives through the hill. The space gives its `solid` this height, the wheels ask as before.

**A cliff is not the nearest ground.** The crater of the race track is the first ground of the game that is not flat, and its cliffs are earth, not boxes. Tried there on 25.12.2026, 224 flights with keys: 18 crashed with the brake of today, 14 when `hill` gave the nearest earth, none when it looked first whether the point lies inside the earth and then named the way out to the side. Who slides low over the ground always has the ground below as the nearest. In an inner world there are no such cliffs, what is steeper than 45 degrees comes as boxes; a place that makes an exception has to name the cliff first.

### Water where there is none

A space lends no lake and the server keeps none. What swims brings its own water along: a boat draws a disc of water under itself and floats at `max(ground, water)`, a submarine goes in a drop of water. So both start everywhere from the first second, also in an empty inner world and on the floor of a house, and `start('water')` is the same free spot as for wheels when a place has no water of its own.

### What a space promises

1. A person who opens their empty inner world flies in 30 seconds, without an account and without an AI.
2. No answer of a world, and no program in it, can take away the way out, the motors' stop or the settings of the pilot.
3. The owner decides who drives, and a decision against somebody holds at once: they are set down, not thrown out.
4. Free flying and driving gives no coins, in no space.

### Wheels

Asked of the line of the races and answered on 25.12.2026: wheels need `solid`, with `ground` inside its `floor`, and `water`, nothing more. Their gravity is that of the world: 9.81 at home (`nature`), the own one of an inner world inside. Slopes are tried in the checks of the vehicle (`test/roam.js`, comes with it).

## 8. Ground, and who is not welcome any more (25.12.2026)

**What ground weighs.** Measured with `node --expose-gc`, after a collection, one inner world and nothing else in it:

| What is laid | Cells | Pieces of 32 by 32 | Memory |
|---|---|---|---|
| four seas of 256 by 256, floor | 262,144 | 297 | 2.3 MB |
| the same as water | 262,144 | 297 | 3.6 MB |
| thin floors from edge to edge | 256,032 | 8,033 | 30.3 MB |
| thin walls from edge to edge | 256,032 | 8,033 | 63.2 MB |

So the pieces cost, not the cells: up to 8 KB for one that is begun. A ceiling of cells alone would let one player fill 63 MB with four moves. Therefore a piece counts as 128 cells at least, for every move that touches it.

| Ceiling (`laws.js`, `GROUND`) | Cells | Memory of the worst that fits |
|---|---|---|
| one inner world | 270,000: four seas anywhere, and houses beside them | 17 MB |
| all inner worlds that are awake | 3,800,000, a fair part for each address | 14 full ones of thin walls: 205 MB beside the heap, the whole program 464 MB |

The server has 900 MB. What does not fit is refused before anything changes, in a sentence that says how much room there is and what to do (`world/make.js:grounded`). What workers will still lay counts from the beginning. A world that sleeps costs its disk only (26.12.2026). Is the ground full, then of every other address no more counts than its fair part, `all` divided by the addresses that have ground here and one more; who holds more goes to the line when somebody needs it (`turns.js`, `laid`, `dig`). What stands is never taken away: after a start of the server everything comes back, also when a ceiling was made smaller; out of the bin a move comes only while there is room. `/api/world/health` shows under `inner` how many inner worlds are open, their things, the cells and the time of their last step. Things have limits of their own since the evening of the same day (`L.INNER`, [limits.md](limits.md)): 1,400 that block the way, each on a piece of its own, are 9 MB.

**The door is closed for things too.** Who may be in an inner world is asked in one place, `spaces.may`. A thing whose maker may not be there stands still: it does not think, act, speak, write or give, and its field is off (`world.js:awakes`). It goes on when the maker may come in again. From inside, things write and give only to people who may be there now; a person may write to anybody. Nothing comes back out of the bin into a world that is closed to its maker (`entry.js:restore`).

**Nothing inside counts outside.** Visits, rides, a thing of the library that is used there, news: an inner world has its own list of news, 100 lines, and none of it counts for fame. The public line about a "take back" names only what stood on the common land, and a payment is news in the place where the one who pays stands; the rules of that place hear of it too (`pay` in `on`), those of the common land do not. Twelve letters a minute are for the person, wherever their things stand. `test/door.js` and `test/inside.js` hold all of this.

## What this changes in the decisions

- D1: "wakes in less than 2 seconds" stays, and a second rule comes: no waking world may hold up the common land for more than 10 ms at a time.
- D3: another word than "door".
- D6: 256 KB and 60 KB are right; the ceilings of sections 1 and 8 are added, and ground becomes rectangles.
- D7: the words a person said to their AI are not public; a new name every year instead of only a new history.
- D9: a nature of its own has only an inner world, with the limits of section 7; every space keeps its own list of pilots; from 40 pilots on they write less often.
