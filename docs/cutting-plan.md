# How the big files are cut

The plan for step 2 of the rebuilding: first the same code in short lines, then big files in parts. Nothing a player sees changes in this step. Why: [crutches.md](crutches.md). What stands where today: [architecture.md](architecture.md).

Section 1 and 2 are done since 25.12.2026. Whoever has a branch from before that uses "How an open branch is carried over".

## 1. Before anything is formatted (done)

On a formatted copy 7 checks of the suite turned red, and none of them was about the game: they read the code as text. So first, each a commit of its own with the whole suite green:

1. A release parses the files in folders of the server too, and they count for the version of the game.
2. The fingerprint of the news reads the tools, the words of an address and the first instructions as data (`doors/tools.js`), not out of the text of `server.js`.
3. `docs/mechanics.md` and `site/content/facts.json` quote pieces of the code. They are found however the lines are broken, and `.3` is the same as `0.3` (`living/tools/plain.cjs`). Two numbers in the middle of a line got a name in `laws.js`.
4. Three functions of `client/app.js` that a test cut out by the look of their first line stand in `client/npc.js`, and the test loads the file.

`test/run.js` and `test/tell.js` still look for words in named files, so they are looked at again with every cut.

## 2. One commit that only formats (done)

- Tool: `node living/tools/format.mjs` (prettier 3.10.3, 120 signs, single quotes, commas at the end; `living/.prettierrc.json`). `living/tools/` has a `package.json` of its own, the server keeps its one dependency.
- What: `living/server`, `living/client`, their tests and tools. **Never:** `three.min.js`, `gsfpv.js` (built or foreign), `library/` (files of players), `living/seed/` and `living/server/patterns/` (read as text, word for word).
- Proof: the tool compares the tree of every file before and after, without places and remarks, and leaves a file alone that would change. It runs until nothing changes: three files are at rest only after the second time.
- The number of the commit stands in `.git-blame-ignore-revs`. `git config blame.ignoreRevsFile .git-blame-ignore-revs`, once in your copy, and `git blame` still shows who wrote a line.
- CI says no to a file that is not formatted, and prints the one command that repairs it.

## 3. The checks that keep it so

`living/tools/check-shape.mjs`, run by CI:

- **Size.** A file of the server or the page has at most 800 lines, a test 1,200, a function 150 (a function that only wraps a whole file is not counted, nor are functions in tests). What is larger stands in `living/tools/shape.json` with its size. The number there may only fall; `--write` writes down the sizes of today, and one that rises needs its reason in the commit.
- **Who may know whom.** Read from the `require` lines. Which file belongs to which part stands in `shape.json`, a new file is put there too. Who knows too much today stands there with what ends it:

| Part | May know |
|---|---|
| laws and data (`laws`, `track`, `event`, `checks`, texts) | only each other, and the files of the page that hold only arithmetic (`ribbon`, `course`, `rides`, `starts`, `karting`, `solid`, `ways`) |
| the world (`world.js`, `world/`, `cage`, `cells`, `lands`) | laws and data |
| the game (`tasks`, `problems`, `fame`, `path`, `inbox`, …) | the world, laws and data |
| the save (`store`, `save`) | the world and the game |
| the doors (`doors/`) | all of the above |
| `server.js` | everything; nobody knows it |

- **The map.** `check-map.mjs`, run by CI too, is red when a file is not in `docs/architecture.md`, or a name in the map does not exist.
- **Names.** `check-names.mjs`, run by CI too, is red when a file uses a name that nobody in it knows: a constant that stayed behind when its function moved. The tests see it only if one of them comes to that very line. Of the page it looks at the files that are modules. It can not see a name that is known but means something else in its new file: compare the names that were local there by hand.
- **Names said twice.** `check-doubled-names.mjs`, run by CI too, is red when an object or a class says one name twice. The later one wins without a word: so the key `raw` of the cockpit was lost when two lines of work had been put together.

The release, the version of the game and CI walk through folders. Files that exist stay where they are; only new parts go into folders. So a pull request that is open meanwhile still finds its file.

## 4. The cuts, one commit each

Order: what most people touch comes first. Sizes are of today, in KB.

| # | From | To | What goes |
|---|---|---|---|
| 1, done | `server.js` 155 | `doors/tools.js`, `doors/words.js` | one table of all words of an AI: name, what is said about it and its fields in the first file, whether it reads or does and the function in the second. MCP and addresses are made from it; `QUIET`, `READS`, `DEEDS` and the two long chains are gone |
| 2, done | | `doors/http.js`, `doors/pages.js`, `doors/mcp.js`, `doors/hello.js`, `doors/answer.js`, `doors/letters.js`; `limit.js`, `say.js`, `where.js` | `route`, with the addresses of the page as a table; `mcp`; what an AI hears when it comes; `send`; the letters. Three small files hold what all others need |
| 3, done | | `save.js` | what is a row, `playerRows`, `moveRow`, when it is written, how the world comes back. In a commit of its own the save got its new form, see below |
| 4, done | | `look.js` | what an AI sees: `look`, `realm`, `places`, `around`, `photo`, the sentences for the news of the world and for letters; `mine`, the same for the page |
| 5, done | | `deeds.js`, `solving.js`, `names.js` | what an AI does for its person (`make`, `gone`, `doit`); the way through a real problem (`job`, `solve`, `upNext`); the names of the players. What a person says to the keepers and the words of the page went to `doors/words.js`, beside their rows |
| 6, done | | `giving.js`, `villagers.js`, `parts.js` | the way into the library; the villagers; who is connected with whom. The barrels of the cellar as a field of their task come with the cut of `tasks.js` |
| | what stays | `server.js` | start, clock, stop, 270 lines |
| 7, done | `world.js` 101 | `world/paths.js` | `seek`, `walk`, `route` and the three tables: one path finder for all worlds |
| 8, done | | `world/make.js`, `world/build.js`, `world/treasures.js` | a move becomes a part of the world (`make`, `read`, `rehearse`); things come and leave (`lay`, `place`, `trim`, `drop`); treasures (`hide`, `dig`, `arrive`, `cash`) |
| 9, done | | `world/minds.js`, `world/orders.js` | `ask`, `think`, `once`, `will`, `tell`; `act`, `labour`, `orders` |
| 10, done | `client/app.js` 70 | `state.js` (what all of them share), `net.js`, `scene.js`, `shapes.js`, `ground.js`, `things.js`, `rings.js`, `plots.js`, `live.js`, `me.js`, `show.js`, `sound.js`, `eye.js`, `input.js`, `windows.js`, `worlds.js`, `give.js`, `frame.js` | one file for one thing, none over 370 lines; `app.js` only connects them |
| 11, done | `client/fly.js` 58, `race.js` 54, `entry.js` 42, `quiet.js` 37 | two or three each; `fly.js` along the lines of the cockpit, by the line of the flight: `seat.js`, `engine.js`, `cockpit.js`, `place.js`, `drone.js`, `hands.js`, `hangar.js`, `instruments.js`, `air.js`, `pilots.js`, `coins.js`, `laps.js`, `looks.js`; also `radio.js`, `settings.js` and `pilot.js`, four, three and four files; `entry.js` in twelve, one for each window: `entry-state.js`, `entry-window.js`, `entry-chat.js`, `entry-back.js`, `entry-keep.js`, `entry-names.js`, `entry-who.js`, `entry-out.js`, `entry-plan.js`, `entry-story.js`, `entry-bar.js`; `quiet.js` in thirteen: `quiet-state.js`, `quiet-tasks.js`, `quiet-over.js`, `quiet-room.js`, `quiet-say.js`, `quiet-hunt.js`, `quiet-card.js`, `quiet-cards.js`, `quiet-touch.js`, `quiet-bar.js`, `quiet-news.js`, `quiet-start.js` | the wizard of the radio, the race, the hits; the door, the pages of the key, giving; the list of what a card says |
| 12, done | all of `client/` | modules of the browser | `import` instead of `window` and the order in `index.html`; the server and the tests load the same files with `require` |
| 13, done | `problems.js` 81 | `problems/` | the class, reading what a person writes, the page of a card |
| 14, done | `access.js` 37 | `access/` with 14 files | one function of 30 KB: the accesses of a player, whose key it is, invitations, doors, passkeys, codes on paper, who may disconnect whom, the list; `access.js` keeps the law of strength and puts the parts together |
| 15, done | `tasks.js` 71, `tell.js` 52, `desk.js` 37 | texts beside them | sentences go into a file for their subject |
| 16 | `test/run.js` | one file for one subject | with the subject that was cut |
| 17 | `client/three.min.js` and all files of the page | version in the address | kept by the browser for a year; the only commit here that a visitor can feel |

**A cut** is moving, nothing else. In one commit: the functions move, `require` lines change, the map changes, and the names of files in `docs/mechanics.md` and `site/content/facts.json` change with them. In the facts the five lines of `cannot` with `until` are looked at by hand: they do not turn red when the code goes to another file. No better name, no repair, no new sentence. What comes to mind goes into `crutches.md`.

**It is done when** the whole suite is green, `check-map`, `check-shape` and `check-facts` are green, and `node living/tools/same-answers.mjs <checkout before> <checkout after> <copy of the live world>` says 0 different: it starts both servers on copies, with a clock that stands still, and compares some 440 answers for each player (every word as an address and as a tool, refusals too) and some 390 for the page (`same-page.mjs`: a new person comes, plays, and every address is asked in every way), heads and all, sign for sign. Then it compares every row that both have saved, starts both again from it and asks once more. After cuts 2, 9 and 12 also: a fresh player from the first sentence to a finished wish.

**The new form of the save**, done, is the one step here that is more than moving: letters and numbers of a player in rows of their own, an equal row is not written, the open list shows only what stands, and nothing is written for older servers any more. Nobody depends on the old form yet, so the server learned only the new one, and keeps no way in for the old. A script outside the repository turns the save over once, on a copy; what lived before and after is counted and compared; the script is thrown away. Before the release a whole copy of the world lies outside the server and was opened once for a trial.

**Release** after 6, after 9, after 12 and after 17, not after every cut.

## How an open branch is carried over

Formatting both sides first takes away more than half of the trouble. Tried with the five branches that were open on 24.12.2026, each pair: 69 places of conflict fell to 30, 128 KB to read fell to 19 KB, `server.js` from 25 to 6. Only `mechanics.js` got worse, from 2 to 4.

From a folder with the newest `main` (once: `npm ci --ignore-scripts --prefix living/tools`):

```
node living/tools/carry.mjs <folder of the open branch>
```

It formats the place where the branch began, the branch itself, tells git that both belong together, and makes the real merge of `origin/main`. What two people changed is left to solve by hand, as always. It pushes nothing and prints how to go back. The order matters: merging `main` first and formatting afterwards gives all the trouble of today.

Tried on copies with two open branches. `issues`: no conflict in the code, and the result is the same in every file as merging first and formatting afterwards. `life`, the branch that clashes most: 9 places in the code became 5; the 8 in `news.json`, `rules.md` and `decisions.md` stay, they are texts and not formatted.

- A file is cut only when no open branch of ours changes it: `git diff --name-only origin/main...<branch>`. If one does, that branch goes first or the cut waits; the next cut in the table can go ahead.
- If a function moved while somebody changed it, the commit of the cut says from where to where. The change is put in by hand at the new place, and the test that came with it proves it.
- Pull requests of players are carried over by us, in a branch of ours, with their commits and their names. Nobody outside is asked to do this.
