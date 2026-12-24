# Inner worlds: the numbers before anything is built

**Nothing of this exists in the game yet.** The decisions are in [decisions.md](decisions.md) (24.12.2026, D1 to D8). Here is what was measured on copies on 24.12.2026, and what follows from it. The laptop used is about as fast per step as our server, but **our server gives the world half of one processor**: of the 200 ms between two steps only 100 ms are ours. All ceilings below count from 100.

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

## 2. The empty inner world

Everybody has one, and nothing is stored for it. It is computed on the page from the number of the player:

- horizon, soft light, a ground of one colour, the way back, a sign: "Nothing is here yet. Say to your AI what this should be." in the language of the visitor;
- the server answers `{ space: 'p12', empty: true }`, no `World` is made, no row written, nothing steps;
- the first thing somebody makes there writes the first row, and only then the space exists.

Cost for 100,000 players who never build: 0 bytes, 0 ms.

A frame of a land with nobody but the visitor is 194 bytes today, so even an empty space with a visitor inside costs next to nothing.

**The word "door" is taken.** `door` is the tool that opens the world of a player on another device. Decision D3 needs another word for the way into an inner world, in the code and for people. Proposal: *the way in* (`inside`), and `inside` as the word of the AI.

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

**The open list has the same fault today.** `/api/world/export` gives out every move ever made, also 35 of 55 that their players removed or replaced, with the words the person said. Row 16 of [crutches.md](crutches.md).

## 5. The private part: the backup

- Every release of the world writes a copy of the save, the newest 14 are kept.
- To be done with the public copy: a daily copy of `data/world` to a computer of ours, encrypted, fetched from there (the server gets no key), and a test that starts the game from the newest copy and counts players, moves and things.

## 6. The sealed frame (step 5), what is known before

- It needs an address of its own. A frame from our own address could read what the page keeps for the player.
- `sandbox="allow-scripts"` without `allow-same-origin`, a policy of its own that allows no connection at all, and messages with a fixed list of words. The page draws the way out itself, outside the frame.
- First a small test page with nothing but the frame, and an agent that tries to break out. Only then a word about it in the game.

## What this changes in the decisions

- D1: "wakes in less than 2 seconds" stays, and a second rule comes: no waking world may hold up the common land for more than 10 ms at a time.
- D3: another word than "door".
- D6: 256 KB and 60 KB are right; the ceilings of section 1 are added.
- D7: the words a person said to their AI are not public; a new name every year instead of only a new history.
