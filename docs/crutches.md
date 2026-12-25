# What is built badly today

An honest list of makeshift places in `living/`, measured on 24.12.2026 (8296167; sizes of files at 1740675, two hours later). Each has the structure that should replace it and its turn. When one is gone, its row goes too. Where things are: [architecture.md](architecture.md). How the big files are cut: [cutting-plan.md](cutting-plan.md).

"Copy" below is a copy of the live world of that evening: 14 players, 25 moves of players.

## In the order they go

| # | Where | What is wrong | What it costs, measured | What it should be | Turn |
|---|---|---|---|---|---|
| 2 | tests | `docs/mechanics.md` quotes 145 pieces of lines, `site/content/facts.json` 21, and six test files look for words in the text of the code | 7 of 343 checks and the check of the facts turn red when the code is only formatted, though the game is the same; five lines of the facts (`cannot`, `until`) would stay green after a move even when they are no longer true | the words of the AI are data that both read; tests call functions | step 2, before the cut |
| 3 | `server.js` | Knows everything: HTTP, MCP, orders, giving, names, villagers, save, start, 25 % sentences | 155 KB, 12 of them came in one evening. 93 of the 209 commits of the last week touched it. 25 of the 69 conflicts are here | one file for one thing, `server.js` only wires them | step 2 |
| 4 | `server.js:tool`, `server.js:route` | Every word of an AI is written twice, for MCP and for HTTP, and stands by hand in up to five lists (`TOOLS`, the pattern of addresses, `QUIET`, `READS`, `DEEDS`) | 28 tools and 31 words in addresses, each door reads its arguments in its own way | one table of words; both doors are made from it | step 2 |
| 5 | `server.js`, `tasks.js` | One villager is special: `cellar` and `npc-cooper` stand in the code of the server | 9 lines | a field of the task says who asks and what is drawn anew | step 2 |
| 6 | the server | 3 of 84 `catch` say nothing | what goes wrong there nobody hears | a `catch` says why it may be silent | with each cut of step 2 |
| 8 | `client/app.js`, `client/fly.js`, `client/entry.js`, `client/quiet.js` | Each is one piece of 37 to 73 KB | nobody can test a part alone | two or three files each ([cutting-plan.md](cutting-plan.md), rows 10 and 11) | step 2 |
| 9 | `server.js:send` | The page is never kept by the browser (`no-store` for every file), and each file is read from the disk by the one thread that also moves the world | 250 KB packed at every visit, 151 KB of it three.js that never changes; 2.5 ms of standstill for three.js alone, 0.3 ms for `app.js` | files with a version in their address, kept for a year; nginx gives them out | step 2, alone |
| 10 | `World` | Every world has its own three tables for finding a way | an empty world takes 3,079 KB. With one table for all: 7 KB. A thousand: 3 GB or 7 MB | one path finder for all spaces | step 3, first |
| 11 | `world.js:think`, `near.js:stow` | Time for thinking (36 ms) and room for cages (150) are counted for one world | fifty spaces would have fifty budgets and nothing above them | one clock and one shelf of cages above all spaces | step 3 |
| 12 | `laws.js` (`L`) | Size of the land, reach of a move (14 steps from the middle), ceilings are one constant for all | an inner world can not be larger or have other limits | a space brings its own size and ceilings | step 3 |
| 13 | `world.js` + `cells near lands view` | Five files, one `this` | 282 names, 78 used in two files or more, 18 in three or more; 92 of them are reached from files outside | parts with a state of their own, the world offers a short list | step 3, part by part |
| 14 | hooks on `World` | Nine empty fields that others fill; `W.news` is replaced from outside | the order of the start decides whether fame hears something | listeners: `world.on('news', …)` | step 3 |
| 15 | `server.js:playerRow` | A player is written whole for every small change | on the copy 6.2 of 7.75 MB: 1,057 rows of about 6 KB for 14 players. Of 1,043 written again 332 changed only times and counters, 474 a letter, 150 nothing at all. What lives in the file is 0.65 MB | letters in rows of their own, times in a small row, an equal row is not written | step 4 |
| 16 | `server.js:note`, `/api/world/export` | The open list keeps every move for ever | an earlier copy: 55 rows, 35 of them removed or replaced by their players and still open to everybody | the list says what stands; what is gone goes from it too | step 4, with the public copy |
| 17 | `cage.js` | One thread for the programs of all players. When it hangs, all cages are thrown away and built again | all awake worlds load their programs again: 90 ms for 64 KB, 200 ms for 256 KB each; how often it happens is counted nowhere | several threads, a space belongs to one; a counter in `health` | after step 3 |
| 18 | `tasks.js` and others | Sentences for people inside the code | 178 of 911 KB, 60 % of `tasks.js` | texts beside the code, one file for one subject | when a file is cut anyway |
| 19 | `server.js:load` | The way in for the save of an older version, and the repair of names, run at every start | 12 lines nobody can test on the live world | goes when a copy of the live save starts without it | step 4 |
| 20 | `fly.js`, `client/solid.js` | Flying knows only the common land: positions are cut to its size, walls and coins hang on numbers of plots, the ground is `y = 0` everywhere but in the crater of the race track, water is not known | with inner worlds, pilots at the same numbers in two worlds would meet; 300 pilots in 30 worlds cost 3,448 ms of a second in one list and 598 ms in a list for each world | the cockpit asks the place, each space has its own list ([inner-worlds.md](inner-worlds.md), section 7) | with the cockpit of the flight line, before inner worlds open |
| 21 | `client/brake.js`, `client/karting.js:earth` | The cliffs of the Crater Ring are earth and not boxes, and the brake leaves the earth out | with keys, 18 of 224 flights inside the crater crashed at 6 to 9 m/s (25.12.2026, small and five inch drone, seven starts, eight directions). When the crater answers the question `hill` and names a cliff before the road below: none | the brake asks `hill`, the crater answers it | with the cockpit, or sooner: it is in the game of today |

## What was said and is not so

- "The save is 7.7 MB, 7 MB of it one log." It is no log. The file keeps old lines until they are more than twice the living ones plus 8 MB, then `store.js:compact` writes it anew. The living part is 0.65 MB. The old lines come from row 15.
