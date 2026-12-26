# Limits: how much can be built, and why not more

Every limit that a builder can meet, looked at on 25.12.2026. The numbers live in the code; this table says where, why they are there, and whether somebody has measured them. An AI of a player reads the page `can` (`living/server/can.js`), which takes the numbers from the code.

**Measured** means: with the real classes of the server on a laptop (Windows, Node 22), one inner world, memory after a collection. The live server has half a processor, so its times are longer; how much longer was not measured. **Guessed** means that no number was ever taken.

What a limit protects: **machine** (900 MB for the container, 512 MB of heap for the program, half a processor), **neighbours** (other people on the common land), **cards** (weak graphics cards of visitors), **safety** (of visitors and of us).

## One move and one kind

| Limit | Common land | Inner world | Where | Why | Measured |
|---|---|---|---|---|---|
| boxes of one kind (`look`) | 300 | **1,200** (was 300) | `laws.js` `BOXES`, `INNER.boxes` | cards; on a plot neighbours have to draw it too | 1,200 boxes: 30 KB of text, 0.5 MB, 11 ms more to read than 300 |
| boxes of all poses of a kind | 900, at most 300 a pose | the same | `laws.js:norm` | cards | guessed |
| poses | 12 | the same | `laws.js:norm` | nobody remembers | guessed |
| boxes of all things of one player, each as often as it stands | at most 1.8 million by the lines around | **1.8 million** (new) | `INNER.drawn` | cards: 6,000 things of 1,200 boxes would be 7.2 million boxes, 86 million triangles, for every visitor | counted, not seen on a card |
| pieces of one kind (`count`, `at`) | 200 | **1,000** (was 200) | `COUNT`, `INNER.count` | neighbours | 6,000 things made in 0.3 s |
| `spread` | 14 steps | **300** (was 14) | `INNER.spread` | a plot is 14 steps to a side; an inner world is not | no cost |
| kinds in a move | **200** (was 40) | **200** | `KINDS` | the text of the move holds it anyway | 200 kinds of 12 boxes: 29 ms more than 40 |
| pieces of `build` | 120 | **1,000** (was 120) | `BUILDS`, `INNER.builds` | on a plot 120 pieces can already lay it full 120 times; inside, the cells are the limit | cells, below |
| signs of code | 60,000 | **120,000** (was 60,000) | `CODE`, `INNER.code` | machine: while it is read, everybody waits | 46,000 signs 173 ms, 92,000 signs 196 ms, 120,000 signs 216 ms, about 125 ms of each are the start of the cage |
| what the code gives, as plain text | 200,000 | **600,000** (was 200,000) | `JSON`, `INNER.json` | machine; it refused towns with more than about 4,000 corners of houses | 4,000 houses read in 169 ms |
| size of a box | 29 wide and deep, 120 high, middle at most 13 from the middle of the thing | the same | `laws.js:looks` | neighbours. Inside it has no good reason, but near, blocking, seats, photo and the page all count on 13 | not widened, see "next" |
| words on a box | 40 letters | the same | `laws.js:looks` | readable | guessed |
| marked places (`zones`) | 24, radius 6, on the plot | **100, radius 60, anywhere** (was 24, 6, 14 steps from the middle) | `lands.js:rules` | a plot; inside it was a leftover | no cost worth a number |
| how far `put` and `to` send somebody | 14 steps | **4,000** (was 14) | `fields.js:side` | the same leftover: a lift or a plane could not leave the middle of an inner world | no cost |

Before 25.12.2026 a kind too much, a box too much and a place too much were left out **in silence**. The answer of make says it now, and where there is more room.

## One player and the whole server

| Limit | Common land | Inner world | Where | Why | Measured |
|---|---|---|---|---|---|
| things of one player in one place | 2,000, 300 more with a field, 6,000 at most | **6,000** (was 2,000) | `MAX_PER_PLAYER`, `FIELD`, `INNER.things` | machine; neighbours | 2,000: 2.3 MB. 6,000: 5.5 MB, with 300 boxes each 10 MB. Standing still they take no time of a step |
| moving ones among them | 150, 50 more with a field, 400 at most | **400** (was 150) | `MAX_ALIVE`, `INNER.moving` | machine | without a program: 150 cost 0.2 ms a step, 400 0.3 ms, 1,000 0.7 ms |
| thinking ones | inside the 150 | **150** (stays, has a line of its own now) | `INNER.thinking` | machine: a step may take 200 ms, and there is half a processor | 60: 8 ms a step, 150: 10 ms, 400: 22 ms (up to 54) |
| things of all players in all places that are awake | **300,000** (was 600,000 for each place) | together | `MAX_THINGS` | machine: 600,000 would be about 550 MB, more than the program has | from 6,000 things, 0.9 KB each |
| ground: floors, walls, water | the plot | 65,536 cells a move, 270,000 a world, 3,800,000 all that are awake | `open.js`, `GROUND` | machine | measured before ([inner-worlds.md](inner-worlds.md), section 8). One full move takes about 80 ms while everybody waits, so a move does not get more; the next move goes on |
| **text of one player**: code and plan of all moves | **4 MB** (new, was without end) | together | `TEXT.player`, `stock.js` | machine: the code is in memory and on the disk | 400 moves of 58 KB: 22 MB of text and 23 MB of memory in 0.9 s |
| **disk of the moves of all players**, asleep or awake | **100 MB** and **50,000 moves**; from half of it on 8 MB and 2,500 moves for one house | together | `TEXT.all`, `TEXT.moves`, `TEXT.house` | machine: a sleeping world costs its rows on the disk and about 300 bytes of memory a move | what the server can start from again, see "The start with a full save" |
| **memory of one player's moves**: 130 bytes for a box, 900 for a thing, 5,500 for a move, one or two for a sign of code | **20 MB** (new) | together | `HELD.player`, `stock.js` | machine: a loop of 100 signs makes 42,000 boxes, 5.4 MB for 0.6 MB of text | 42,000 boxes: 5.4 MB, the same nearly to the byte |
| **memory of the moves that are awake** | **120 MB** on the common land, **160 MB** in the inner worlds that are awake, a fair part of it for each address | apart | `HELD.land`, `HELD.awake`, `turns.js` | machine: the heap has 512 MB | 26.12.2026, both full (the land with 180 MB then) and 15 full players there: heap 346 MB, the whole program 466 MB; the same 15 asleep: 28 and 180 MB |
| **new players**, less than 3 days here, once more than half of a common room (text, memory, ground) is taken | a twentieth: 200 KB of text, 1 MB of memory, 13,500 cells | the same | `YOUNG`, `stock.js:share` | fairness: a key costs nothing, and 15 new ones could have taken the rest from everybody | counted: more than 200 keys now. It is slower and dearer, not impossible |
| **free disk** | nothing new under **1 GB** (new) | together | `TEXT.free` | the save needs room to be written anew | only with a made-up disk |
| races of a player | 40 | none | `RACES` | guessed | |
| thinking time | 36 ms a step for all; whoever takes more thinks more rarely | the same, and 40 ms a step for all inner worlds together | `world/minds.js:BUDGET`, `spaces.js:ROOM` | fairness | yes ([inner-worlds.md](inner-worlds.md)) |
| **guests** who walk about at the same time | **300** (was 400) | together | `limit.js:GUESTS` | machine: half a core | yes, "People at the same time" below |
| moves an hour | 300 | the same | `deeds.js:make` | machine | guessed |
| memory of things (`mem`) | 20,000 signs a thing, 100,000 a player | the same | `world.js`, `cage-thread.js` | disk | guessed |

## People at the same time

Measured on 26.12.2026 with `living/server/test/people.js` on an i9-7980XE (Windows, Node 22), not on the live server. **Three other lines of work ran on the same computer**, so a line can be a quarter worse than it had to be. Every page asks like the real one; "play" means: they all stand within 12 steps of the well, 85 % walk to a new place every three seconds, 15 % fly, 6 AIs build a new version of a small world every five seconds. The server was held to **half a core** by the system, as on the hub. How fast a core of the hub is beside this one was not measured.

| People, all in one place | Core used (0.5 is all there is) | `live`: middle / 95 % / worst, ms | A move of an AI, middle / worst, ms | Steps a second | Answers, Mbit/s |
|---|---|---|---|---|---|
| 200 play | 0.35 | 8 / 28 / 52 | 8 / 26 | 5 | 24 |
| 400 play | 0.40 to 0.46 | 10 to 13 / 44 to 86 / 136 | 7 / 52 | 5 | 73 |
| 500 play | 0.47, full | 22 / 216 / 241 | 89 / 216 | 5 | 96 |
| 800 play | 0.48, full | 204 / 258 / 1,979 | 284 / 389 | 5 | 178 |
| 600, half of them play | 0.49 | 12 / 80 / 234 | 10 / 65 | 5 | 86 |
| 800, half of them play | 0.50, full | 17 / 174 / 275 | 24 / 337 | 5 | 135 |
| 800 only look | 0.26 | 8 / 14 / 21 | none | 5 | 21 |
| 100, half play, **40 AIs build** (470 moves a minute) | 0.27 | 12 / 30 / 35 | 6 / 42 | 5 | 6 |

Before (8a4cd75), the same village and the same half core: 400 who play 0.50, 10 / 102 / 217 ms, 224 Mbit/s, and nginx had to pack all of that. Memory stays under 210 MB. A large move is another matter: 46,000 signs of code hold everybody up for 0.17 s (above), and two such moves a second would take all there is.

**nginx in front** (the same half core on the hub), nginx 1.29.4 for Windows, half of the people play: with 200 people 0.48 of a core before and 0.20 now, with 400 now 0.34. Before, **400 people ended in "502"**: every question opened a new way to the world server, and a used port is blocked for a while. On Linux about 28,000 ports for 60 seconds are 470 questions a second, some 150 people; that is reckoned from the usual settings, not measured. Now 64 ways stay open.

**So the present server carries about 400 people who play in one place, or about 600 of whom half only look.** The half core of the game is full first; nginx is close behind it. `limit.js:GUESTS` is 300 (was 400): at 300 about a fifth of the half core is left for worlds that are awake elsewhere, and whoever comes later still sees everything. Players with a name are never refused, so the ceiling holds only the guests back.

**The next step, and when.** Watch `msLate` and `guests` of `/api/world/health`.

| When | What |
|---|---|
| 200 people at the same time, or the slowest step over 150 ms again and again | give the game a whole core and nginx a whole one (`cpus` in `deploy/compose.yml`); the hub has two for all its containers, so ask who else needs them |
| 400 people at the same time, day after day | a server only for the game, and the page is told what changed instead of asking. It costs money: the word of the owner first. **Not before** |
| 1,000 and more | places in processes of their own, by the six rules in [architecture.md](architecture.md), "Rules for places" |

Not measured: the live server itself, the web server of the hub that does the encryption, phones on a real net, many inner worlds awake together with a crowd.

## The start with a full save (26.12.2026)

A ceiling may never allow a save from which the server does not come up. A release (`deploy/world.sh`) waits 60 s for a trial on a copy and 30 s for the live one, with half a processor; and the copy lies in the memory of the trial, in the same 900 MB as the program. Measured on the machine of a maker with saves that a script wrote, 512 MB of heap. Half a processor takes twice the time of the processor. A processor slower than that one, and a disk that has to be read cold, come on top and were not measured.

| Save | File | Until health answers | Processor | Heap | Program |
|---|---|---|---|---|---|
| 600 MB of moves, 100,000 asleep, as many old lines | 1,172 MB | 5.7 s | 7.8 s | 93 MB | 206 MB |
| 27,000 small moves on the common land | 9 MB | 20.2 s, now 5.5 s | 21.6 s, now 7.2 s | 162 MB | 290 MB |
| all ceilings of today, small moves on the land | 184 MB | 4.8 s | 6.5 s | 117 MB | 285 MB |
| all ceilings of today, moves of many boxes on the land | 184 MB | 5.4 s | 6.9 s | 183 MB | 316 MB |

So today: 14 s of the 30, and 500 MB of the 900. The 600 MB would have come up alive, but their copy does not fit into the trial, and no release would have been possible any more. A save writes only what has changed, at the end of the file (6 ms). When more than half of the file is old lines it is written anew, in pieces: the step goes on (46 ms at most), but a word that waits for the disk waits as long: 3.9 s with today's ceilings, 9.8 s with 600 MB.

## The disk

Could one player fill it without end? **Yes, until today**: a move with one box and 58 KB of comment is allowed, 300 of them an hour, so about 400 MB a day, and no ceiling anywhere. `stock.js` ends that. What was looked at beside it:

- the bin: 9 MB for a player at most, on four shelves, thirty days (`bin.js`);
- letters: 80 in a box (`folk.js`); news: 400 lines, 100 for an inner world;
- notes, finds, jobs: files that never grow over 2 x 6 MB (`shelf.js`). `asks.jsonl` and `claims.jsonl` had no end; they are such files now;
- the save itself is written anew when more than half of it is old, so for a moment there are two of it;
- **not closed**: `drafts` do not exist yet. New players are held only by "60,000 an hour" and 200 from one address; each is about 1 KB. Answers to problems (`solving.js:keep`) are written without a ceiling, but only checked ones.

A version that is not longer than the one before always comes in, also at a ceiling: whoever is full can repair and shorten.

## Pictures of shared links

| Limit | Number | Where | Why | Measured |
|---|---|---|---|---|
| new pictures, for everybody together | 20 a minute, one at a time, 12 in line | `postcard.js` | machine: half a processor | one costs 50 to 200 ms and 60 to 360 ms of processor time on a laptop (nine worlds with 1,000 to 40,000 boxes), the server stands still for 26 ms at the longest, 15 to 40 MB more memory while it is drawn. Not measured on the live server |
| a new one of the same thing, for each of its two languages | one a minute; until then the old one is shown | `postcard.js` | a world that is being built changes all the time | |
| the folder `cards` | 1,500 pictures, 150 MB, the oldest go first; nothing new under 1 GB of free disk | `postcard.js` | disk | one is 13 to 40 KB |
| heads of the page kept packed | 400 | `doors/files.js` | machine | finding what a link means takes 0.2 to 0.4 ms |

## A town, a look, the light

| Limit | Number | Where | Why | Measured |
|---|---|---|---|---|
| town, one move | 1,500 houses, 500 roads, 3,000 trees, 1,200 cars, 200 walks, 120 famous things | `town.js:MOST` | cards. The next move goes on, so it is no end | on one strong card only |
| a town in the picture of `photo` (new) | plain blocks and strips, no windows, no roofs | `plan.js` | before, an AI saw an empty field where its city stood | with a town of about 1,300 houses 27 ms a picture, without one 15 ms |
| town, one world | 1.5 million signs | `town.js:ROOM` | cards, and what a visitor downloads | guessed |
| animation words | `spin roll bob flap step glow blink words` | `laws.js:MOTION` | each needs its code on the page | |
| sounds | a melody of 96 notes, four waves | `lands.js`, `laws.js:tune` | text only | |
| effects | 10 | `world/minds.js:FX` | each needs its code on the page | |
| **sky** (new) | colours above, at the edge, of the haze and of the sun; height 1 to 90 degrees, side, strength 0 to 2, fog 15 to 4,000 steps, stars | `sky.js`, `client/heaven.js` | under 15 steps of fog nobody finds the way back | the server keeps a few numbers; looked at in three styles |
| text only | no picture, sound or model on our server | `gate.js`, decision of 2026-12-24 | safety, disk | |

## Out of the page

Models: `models.js:MOST`. Worlds on other servers: `beyond.js`. Both with their reasons in [beyond.md](beyond.md). What hosts and engines allow stands with its day in `living/server/outside.json`, nowhere else; those numbers were collected and not measured.

## Next, more than one small file

1. **Joints**: a box that hangs on another one and turns around a point (`on: 'arm', turn: [axis, from, to, seconds]`). A crane, a walking robot, a windmill. The page, the picture (`photo.js`) and what a drone hits (`solid.js`) all have to know it.
2. **Larger boxes and things inside**: 13 steps are in `near`, `block1`, `seat`, `photo` and the page. First one name for the number, then another value for a place.
3. **Hills**: heights for each step (section 7 of [inner-worlds.md](inner-worlds.md)). The page, the wheels and the server must mean the same ground.
4. **Steady smoke, fire, a fountain** as a word of a box. The particles are there (`client/fumes.js`), a place in the list of effects of a style for 50 of them at once is not.
5. **A way of the camera**: a list of points that a visitor is taken along once.

## The Town of Solved Problems

Measured on 26.12.2026 on a laptop with other work running, on copies with 0, 3 and 3,000 solved problems and 60 players (`server/solved.js`).

| Limit | How much | Where | Why |
|---|---|---|---|
| houses, building sites, gates | the 8 newest, 4, one for each house | `solved/draw.js` | one plot |
| bricks of a tower | 160; then a brick is 2, 4, 8 solved ones | `solved/draw.js:per` | cards of visitors: 300 boxes a kind |
| drawing the town anew | when something changed, once in 5 minutes at most | `solved/town.js:WAIT` | a new move goes to everybody who looks at it. With 3,000: 164 ms at the start |
| the table | made anew once a minute at most, when somebody asks | `solved/table.js:tables` | with 3,000 an answer took 3 ms, the list 9 to 27 ms |
| step of the world | nothing moves or thinks there | | 0.12 ms a step with 3, 0.13 ms with 3,000, nobody there |
| one page of the list | 50 | `solved/terms.js:PAGE` | 11 KB for 50 |
