# How the big files are cut

The plan for step 2 of the rebuilding: first the same code in short lines, then big files in parts. Nothing a player sees changes in this step. Why: [crutches.md](crutches.md). What stands where today: [architecture.md](architecture.md).

**It begins only when the open work is in `main`** (news, world1, issues, life, race, flight). Look with `git branch -r --merged origin/main`. Whoever still has a branch open then uses "How an open branch is carried over".

## 1. Before anything is formatted

The whole suite ran on a formatted copy on 24.12.2026: 336 checks green, 7 red, and none of the 7 is about the game. All of them read the code as text. So first, each a small commit of its own with the whole suite green:

1. The fingerprint of the news (`news.js:texts`, 4 red checks) takes the tools, the words of an address and the first instructions from data, not out of the text of `server.js`. The first seal with the new way is made in the same commit.
2. `docs/mechanics.md` names 199 places in the code (2 red checks): 54 are values such as `L.FORCE = 100` and stay right, 145 are pieces of a line, and 14 of those are not found after formatting. When the comparison leaves out spaces and line ends, 7 remain; when it also reads `.3` as `0.3`, 2 remain (the force of a thing that hits, the steps of a task). `test/mechanics.js` learns both, and the 2 get a name in `laws.js`.
3. `test/life.js` (1 red check) takes three functions of `app.js` by the look of their first line; they move into a file that a test can load. `test/run.js` and `test/tell.js` stay green, but search in named files, so they are looked at again with every cut.
4. `site/content/facts.json` proves what we say about the game with 21 pieces of code (`site/tools/check-facts.mjs`, a check of its own in CI, not in the suite). One of them is not found after formatting, only because of spaces: the same comparison as in 2. The name of the connector comes from data, as in 1.
5. The loop behind `//` in `server.js:begin` runs again and names broken files of the library.

## 2. One commit that only formats

- Tool: prettier 3.10.3, 120 signs, single quotes, commas at the end. It lives in `living/tools/` with a `package.json` of its own; the server keeps its one dependency.
- What: `living/server`, `living/client`, their tests and tools. **Never:** `three.min.js`, `gsfpv.js` (built or foreign), `library/` (files of players), `living/seed/` (the server reads them as text and looks for words in them).
- Proof: the tree of every file before and after is compared without places and comments. Tried on 84 files: 84 equal. Three files (`server.js`, `problems.js`, `news.js`) are stable only after the second run, so the tool runs until nothing changes.
- Size: 11,592 lines become 58,738, 13 % more bytes unpacked.
- The number of this commit goes into `.git-blame-ignore-revs`, so `git blame` still shows who wrote a line.
- CI then says no to a file that is not formatted, and prints the one command that repairs it.

## 3. The checks that keep it so

`living/tools/check-shape.mjs`, run by CI:

- **Size.** A file of the server or the page has at most 800 lines, a test 1,200, a function 150. What is larger today stands in a list with its size. The number in the list may only fall.
- **Who may know whom.** Read from the `require` lines:

| Part | May know |
|---|---|
| laws and data (`laws`, `track`, `event`, `checks`, texts) | only each other, and the files of the page that hold only arithmetic (`ribbon`, `course`, `rides`, `starts`, `karting`, `solid`, `ways`) |
| the world (`world.js`, `world/`, `cage`, `cells`, `lands`) | laws and data |
| the game (`tasks`, `problems`, `fame`, `path`, `inbox`, …) | the world, laws and data |
| the save (`store`, `save`) | the world and the game |
| the doors (`doors/`) | all of the above |
| `server.js` | everything; nobody knows it |

- **The map.** `check-map.mjs` is red when a file is not in `docs/architecture.md`, or a name in the map does not exist.

In the first commit with a folder: `deploy/world.sh` and `tell.js:version` walk through folders too, `ci.yml` already takes whole folders. Files that exist stay where they are; only new parts go into folders. So a pull request that is open meanwhile still finds its file.

## 4. The cuts, one commit each

Order: what most people touch comes first. Sizes are of today, in KB.

| # | From | To | What goes |
|---|---|---|---|
| 1 | `server.js` 155 | `doors/tools.js` | one table of all words of an AI: name, what is said about it, its fields, whether it reads or does, the function. MCP and addresses are made from it; `TOOLS`, `QUIET`, `READS`, `DEEDS` and the long pattern go |
| 2 | | `doors/mcp.js`, `doors/http.js` | `mcp`; `route` as a table of addresses, `send`, the files of the page, limits per address |
| 3 | | `save.js` | what is a row, `playerRow`, `moveRow`, `load`, the open list |
| 4 | | `look.js` | `places`, `realm`, `look`, around |
| 5 | | `deeds.js` | `doit`, `made`, `gone`, `solve` |
| 6 | | `giving.js`, `villagers.js` | the way into the library; the villagers and the barrels of the cellar as a field of their task |
| | what stays | `server.js` | start, clock, stop, who is connected with whom, under 300 lines |
| 7 | `world.js` 101 | `world/paths.js` | `seek`, `walk`, `route` and the three tables: one path finder for all worlds |
| 8 | | `world/build.js` | `make`, `trim`, `lay`, `place`, `hide`, `dig` |
| 9 | | `world/minds.js`, `world/orders.js` | `ask`, `think`, `once`, `will`, `tell`; `act`, `labour`, `orders` |
| 10 | `client/app.js` 70 | `ground.js`, `show.js`, `frame.js` | `paint`, `raise`, `stills`, `flowers`, `rings`; `happen`; the parts of `frame` |
| 11 | `client/fly.js` 58, `race.js` 54, `entry.js` 42, `quiet.js` 37 | two or three each; `fly.js` along the lines of the cockpit, by the line of the flight | the wizard of the radio, the race, the hits; the door, the pages of the key, giving; the list of what a card says |
| 12 | all of `client/` | modules of the browser | `import` instead of `window` and the order in `index.html` |
| 13 | `problems.js` 81 | `problems/` | the class, reading what a person writes, the page of a card |
| 14 | `access.js` 37 | `access/` | one function of 30 KB: codes, guests, the shut door |
| 15 | `tasks.js` 71, `tell.js` 52, `desk.js` 37 | texts beside them | sentences go into a file for their subject |
| 16 | `test/run.js` | one file for one subject | with the subject that was cut |
| 17 | `client/three.min.js` and all files of the page | version in the address | kept by the browser for a year; the only commit here that a visitor can feel |

**A cut** is moving, nothing else. In one commit: the functions move, `require` lines change, the map changes, and the names of files in `docs/mechanics.md` and `site/content/facts.json` change with them. In the facts the five lines of `cannot` with `until` are looked at by hand: they do not turn red when the code goes to another file. No better name, no repair, no new sentence. What comes to mind goes into `crutches.md`.

**It is done when** the whole suite is green, `check-map`, `check-shape` and `check-facts` are green, the server starts on a copy of the live world, and `/look`, `/next` and `/rules` of three players on the copy give the same text as before the cut, sign for sign. After cuts 2, 9 and 12 also: a fresh player from the first sentence to a finished wish.

**Release** after 6, after 9, after 12 and after 17, not after every cut.

## How an open branch is carried over

Formatting both sides first takes away more than half of the trouble. Tried with the five branches that were open on 24.12.2026, each pair: 69 places of conflict fell to 30, 128 KB to read fell to 19 KB, `server.js` from 25 to 6. Only `mechanics.js` got worse, from 2 to 4.

The order matters. Merging `main` first and formatting afterwards gives all the trouble of today. The place where the branch left `main` has to be formatted too, then git compares three texts of the same shape. `F` is the commit in `main` that formats, `format` the same tool in the same version, kept outside the folder because the old commits do not have it.

```
git switch -c carry-base $(git merge-base <branch> F)
format && git commit -s -a -m "Format"         # where the branch began, formatted
git switch -c carry-main F
git merge -s ours carry-base                    # main as it is, only knows the new beginning
git switch <branch>
format && git commit -s -a -m "Format"
git merge -s ours carry-base
git merge carry-main                            # the real merge: solve what there is
```

Tried on copies on 24.12.2026 with two open branches, 3 to 4 minutes each. `issues`: no conflict in the code, and the result is the same in every file as merging first and formatting afterwards. `life`, the branch that clashes most: 9 places in the code became 5; the 8 in `news.json`, `rules.md` and `decisions.md` stay, they are texts and not formatted. The commit that formats brings these lines as a tool, `living/tools/carry.mjs`, so that nobody types them.

- A file is cut only when no open branch of ours changes it: `git diff --name-only origin/main...<branch>`. If one does, that branch goes first or the cut waits; the next cut in the table can go ahead.
- If a function moved while somebody changed it, the commit of the cut says from where to where. The change is put in by hand at the new place, and the test that came with it proves it.
- Pull requests of players are carried over by us, in a branch of ours, with their commits and their names. Nobody outside is asked to do this.
