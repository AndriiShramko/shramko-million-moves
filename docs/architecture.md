# The map of the code

For people and their AIs who want to change the game itself. It covers `living/server` (the world) and `living/client` (the page). Read "Find your place" first: most changes need one row of it and nothing else.

- `world/make.js:make` means: the function `make` in the file `world/make.js`. Search the file for that name. Line numbers are not given, they move every day.
- Files stand without their folder. The page has files with the same names as the server; those are written `client/entry.js`.
- The code has one look and small files: `living/tools/format.mjs` and `living/tools/check-shape.mjs`, see the end.
- `node living/tools/check-map.mjs` checks every name here against the code. It is red when a file is missing in this map or a function it names is gone.
- What a player gets for what, with every number: [mechanics.md](mechanics.md). Why things are as they are: [decisions.md](decisions.md). What is built badly today and what comes instead: [crutches.md](crutches.md), [cutting-plan.md](cutting-plan.md).

```
the AI of a player ── /w/<key>/… or /mcp ─┐
                                          ├─ doors/ ── server.js ── world.js + world/ cells near view lands fields ── cage.js (code of players)
the page (client/) ── /api/world/… ───────┘                │
   asks again 0.38 s after every answer                    └─ store.js ── data/world.jsonl
```

One process, one `World`, one thread. Code of players runs in a second thread, in QuickJS. No database, no framework, one npm dependency.

## Find your place

| You want to change | Go to | Do not forget |
|---|---|---|
| a price, a limit, a ceiling | `laws.js` (the object `L`; `laws.js:price`, `laws.js:norm`); for flying at the top of `fly.js` | the row in `docs/mechanics.md` |
| a new property of a thing (`look`, `speed`, `teeth`…) | `laws.js:norm` reads it, `world/build.js:def` sends it to the page, `client/shapes.js:shape` or `client/things.js:actor` draws it | `rules.md` tells the AI |
| what the program of a thing can see | `world/minds.js:ask`; is it night there: `lands.js:dark` | `rules.md` |
| what the program of a thing can do | `world/minds.js:once` | `rules.md` |
| a helper inside the cage (`dist`, `nearest`…) | `PRELUDE` in `cage-thread.js` | `rules.md` |
| walking, hitting, falling, healing | `world/orders.js:act`, `world/paths.js:route`, `world.js:hurt`, `world.js:mend`, `world.js:upkeep` | |
| what a player can order their person to do | `deeds.js:doit` checks it, `world/orders.js:orders` does it | `play.md`, tool `do` in `doors/tools.js` |
| treasures | hide it: `world/treasures.js:hide`. Dig up the own one: `world/treasures.js:cash`. Somebody finds it: `world/treasures.js:dig`, carries it home: `world/treasures.js:arrive`. Its worth: `world/treasures.js:worth`. The circle around it: `near.js:hints` | `docs/mechanics.md`; both letters to the owner: see "a letter to one player" |
| the laws a player gives to their own world (who may build, how it feels, weather) | A law is a part of the code of a move and is kept with it. `lands.js:rules` reads it, `lands.js:relaw` picks the one in force, `lands.js:rule` gives it out, `lands.js:may` is asked everywhere, `lands.js:event` and `lands.js:obey` run what it wants to happen | `rules.md` |
| who gets which place, who is awake | `near.js:freePlot`, `near.js:drowse`, `near.js:stow` | `test/far.js` |
| floors, walls, water, levels | `cells.js` keeps them, `laws.js:plan` reads a move, `client/ground.js:paint` draws | |
| what the page hears | `doors/live.js` (the answer), `view.js:picture` (moving things, the same for all who look there), `view.js:happened` (events), `view.js:plot` (one place), `view.js:chart` (the big map), `view.js:face` (a person), `view.js:card` (a world in a list) | |
| something visible that happens | `world.js:ev` sends it, `client/show.js:happen` shows it | |
| a line in the news of the whole world | `world.js:news` sends it, `LINE` in `look.js` says it to an AI, `client/quiet-news.js:news` to a person | `client/lang/en.json` |
| a letter to one player ("somebody found your treasure") | `folk.js:inbox` sends it with a type. The sentences for that type stand in three places: `MINE` in `look.js` (AI), `mine_<type>` in `client/lang/en.json` (person), `path.js:news` (AI, when the player comes back) | other uses of the type: search `'found'` in `path.js`, `kind.js` |
| a task that somebody can take | a fault: `known.json`; a wish or a problem of the world: `jobs.json`; work that is never over: `standing.js`. The number on GitHub comes by itself (`issues.js`) | `test/jobs.js`, `test/standing.js` |
| a new word (tool) for the AI | two places. What is said about it: an entry in `TOOLS`, `doors/tools.js`. What it does: a row under the same name in `doors/words.js`; the connector and the address `/w/<key>/<word>` are both made from it, and the row says whether the AI hears the news of the game with it | `play.md` or `rules.md`, `news.json` |
| what an AI reads first | `play.md`, `rules.md` (parts begin at `<<<PART n>>>`), `doors/hello.js:guide` | `news.json`, then `--seal` |
| what the AI offers next | the list `STEPS` in `path.js` (driving and racing: `path-drive.js`) | `test/run.js` |
| what an AI is told about news of the game | `news.json`, `news.js:greet` | `node living/server/news.js --seal` |
| fame | `fame.js:side`, `fame.js:event` | `docs/mechanics.md` |
| thanks, sorry, helping, somebody who bothers others | `kind.js` | |
| a real task that nobody solved yet | `TASKS` in `tasks/list.js`, its judge in `checks.js`, its person in `living/seed/` | `test/checks.js`, `test/answers.json` |
| land for work on problems | who gets how much: `prizes.js` (`LAND`, `prizes.js:easy`, `prizes.js:apply`); what a field is, where it lies, what the AI says about it: `fields.js` | `docs/mechanics.md`, `test/prizes.js`, `test/greedy.js` |
| an answer that stands in the world as a thing | `finds.js` | `test/finds.js` |
| from a thing somebody built to a real problem | `lead.js` | `test/lead.js` |
| coins laid on a problem | `stake.js` | `test/stake.js` |
| problems that people bring | the laws `problems.js`: a deed in `problems/deeds.js`, what follows from it in `problems/state.js`, a number in `problems/terms.js`; the sentences `desk/say.js`, the board in the world `board.js`, the folder on GitHub `folder.js`, the window `client/problems.js` | `test/problems.js` |
| keys, browsers, who may come in | `access.js` and the folder `access/`, `entry.js`, `client/entry.js` and its parts `client/entry-*.js` | `test/access.js`, `test/entry.js` |
| the bin, "What changed", back to a moment | `bin.js` keeps, `story.js:plan` decides, `entry.js:restore` makes the old moves again, and with them the laws of the world. `acts.js` takes back the rest: friends, letters, coins, what strangers built under a law that is gone | `test/story.js`, `test/after.js` |
| the picture an AI looks at | `photo.js:shot` | |
| the library | `library.js`, `giving.js:giving`, the check `check-library.js` | `library/README.md` |
| faults and wishes that players tell | `tell.js`, `ideas.js`, `known.json`; from the page: `client/tell.js`; the keepers read them with `inbox.js` | |
| a word on the page | `client/lang/en.json`, `client/lang/ru.json`; other languages come from players: `words.js` | no text inside the code |
| which words may stand over the world | `client/texts.js:layout`, `client/quiet-over.js:gather` | `test/page.js` |
| the card of a thing, the bar, the bell | `client/cards.js`, `client/quiet-card.js:open`, `client/quiet-bar.js:bar`, `client/quiet-news.js:news` | `test/life.js` |
| how the world is drawn, camera, sound, weather (which weather it is: the laws of that world, `feel.weather` in `lands.js:rules`) | `client/frame.js:frame` (every picture), `client/live.js:refresh`, `client/ground.js:paint`, `client/turf.js:sheet`, `client/input.js:click`, `client/sound.js:notes`, `client/show.js:weather` | |
| flying | the flight `client/cockpit.js`, what flies or drives `client/garage.js`, `client/drone.js` and `client/roam.js`, where `client/place.js`, keys, fingers and sticks `client/hands.js`, the window before it `client/hangar.js`, what stands over the picture `client/instruments.js`; walls and the ground under a drone `client/solid.js` (also used by the server), slowing down before a wall `client/brake.js`; on the server `fly.js` (times of laps, coins caught in the air, others in the air), `track.js` (gates). These coins are points of the pilots, not money of the purse, and a finished lap pays nothing. The sentences: `flBtn`, `flHead` and the like in `client/lang/en.json`. More: [flying.md](flying.md), what the simulator has and the game not [simulator-and-game.md](simulator-and-game.md), and before anything new is built, the cockpit paper of the flight | `docs/mechanics.md`, `test/fly.js` |
| acro, horizon, level | `client/mode.js` alone says which it is, `client/sticks.js:forDrone` tells the drone, `client/mark.js` shows what it was told | `test/radio.js`, `docs/flying.md` |
| radios, sticks, keys | what a radio says and when the motors may run `client/sticks.js`, how it is found `client/radio-find.js`, its setup `client/radio-wizard.js`, a wheel and a trigger `client/radio-wheel.js`, a gamepad that needs none `client/radio-pad.js`, what others may ask of it `client/radio.js`, a DJI controller with a screen `client/radio-dji.js`, the sticks as a mouse for a window `client/sticks-menu.js`, the way in for goggles `client/goggles.js` | `docs/flying.md` |
| a setting of a pilot | what there is `client/pilot-list.js` and its limits `client/pilot-values.js`, the window `client/settings.js`, where it is kept `client/kept.js` and `pilots.js` | `test/pilots.js` |
| racing | the road and one step of a car `client/ribbon.js`, the common track `client/karting.js`, how it looks `client/arena.js`; the driver's side `client/race.js` with its parts `race-*.js`; the judge `race.js:tick`, `race.js:drive`, `race.js:lap`. More: [racing.md](racing.md) | the page and the judge run the same files; `test/race.js` |
| a race that a player makes (`race` in a move) | `event.js:read` fits it into limits, `client/course.js:build` makes the road of it, `client/stage.js` draws it, `client/starts.js` says when it begins; ready ones in `patterns/` | `rules.md`, `test/event.js` |
| a new vehicle | `client/rides.js` (numbers and limits), a line in `client/garage.js:MAKERS` and one in `client/hulls.js:HULLS`, its two sentences `fl_name` and `fl_nameP` | `docs/cockpit.md`, `docs/racing.md`; `test/cockpit.js` sits down in it, `test/guests.js` drives it round every road |
| how a car, a boat or a ship moves | one file for each law: `client/wheels.js`, `client/afloat.js`, `client/glide.js`; a new law is one more file and a word in `client/bodies.js:LAWS` | [vehicles.md](vehicles.md); `test/bodies.js` holds it against measured vehicles |
| which vehicle may come on whose road | `client/rides.js:guests`, the word `also` of a race; `client/course.js:guest` makes the same road for it | `rules.md`, `test/guests.js` |
| animals, cars, things in the sky | one small file for each kind in `life/`, checked by `check-life.js`; where each one is `client/ways.js`, how it looks `client/life.js`, what somebody does to it `beings.js:act` | [add-an-animal.md](add-an-animal.md), `test/creatures.js` |
| the numbers about the game and the page of its owner | what is counted `stats.js` with `stats/site.js` and `stats/ais.js`, who asks `access/label.js:asks`, the page `report.js` with `report/top.js`, who gets in `owner.js` | sums of days only, no name of a player; `test/stats.js`, `test/owner.js` |
| something that asks where a person is | `spaces.at(p)` gives the place, a `World`; never the common land by name. The page of somebody gets only that place: `doors/pages.js:eye` | `test/inside.js` |
| how much can be built, and why not more | the numbers in `laws.js` (`INNER` for inner worlds), `town.js`, `open.js`, `models.js`; what an AI reads of them `can.js` | [limits.md](limits.md) with every number and its measurement; `test/can.js` |
| a world on the server of its owner (`elsewhere` in a move) | which address may be opened `beyond.js:host`, the word itself `beyond.js:read`, who sees it `beyond.js:sight`; the list of hosts `hosts.json`; seats `seats.js`, the signed pass `pass.js`; the card, the frame and the bar `client/beyond.js`, what the two pages say `client/beyond-talk.js` | [beyond.md](beyond.md), `deploy/nginx.conf` (`frame-src`), `test/beyond.js` |
| an address that the page asks | its row in `PAGES`, `doors/pages.js` | `living/tools/same-page.mjs` asks it too |
| how often somebody may ask | calls of `limit.js:limit`; the outer wall is `deploy/nginx.conf` | |
| something new about a player | Put it on the player and call `mark(p)` (`save.js`; inside the world `this.marked.add(p.id)`). It is then saved and comes back by itself; `save.js:playerRows` lists only what is left out. **Who hears it:** nobody, until you add it: other people's pages get what `view.js:face` and `view.js:card` list, the own page `look.js:mine`, the own AI `look.js:look` | an old save must still load; `acts.js` when a stranger's change must be taken back |
| something that keeps its own rows | its own prefix in the store, see "Where things are kept" | |
| what happens at the start | `server.js:load` with `save.js:back`, then `parts.js:begin` | |
| what the game can do, as told outside of it (site, `llms.txt`, cards for AIs) | the list `site/content/facts.json`, once; the texts are made from it by `node site/build.mjs` | the place in the code that proves it; `node site/tools/check-facts.mjs` |

## The server, file by file

`needs` lists files of our own. Nothing needs `server.js`: it is the top. A file of `doors/` takes what is only a function by `require`; the living parts of the game (the world, the accounts, the tasks) are handed in once at the start by `server.js:main`, through its function `meet`. A part that nobody has handed in stops the start and says its name.

**The top**

| File | What it does | needs |
|---|---|---|
| `server.js` | start, the clock, who leaves, what the keepers write in `admin.json`, stop | almost all |
| `parts.js` | the parts of the game: each is made here once and told how to reach the others; `game` holds them by their names | almost all of the game, no doors |
| `doors/http.js` | the door over HTTP: who asks, how often, for what; the words of an AI as addresses | laws limit where address, answer files hello letters mcp pages tools |
| `doors/files.js` | the files of the page: read and packed once, "nothing new" for whoever has them; the page itself goes out with the head of its link | where limit answer head |
| `doors/head.js` | the head of the page for each link: name, words, picture, for whoever makes a preview | where, links words |
| `doors/shown.js` | what strangers see beside the page: the picture of a link, the readable page of a world `/world/w/<number>/`, the list of these pages for search engines | where limit, answer head links postcard desk |
| `public.js` | what is public in the game as one packed file, read-only, once an hour; which fields of a move are open | |
| `doors/live.js` | what a page asks several times a second: the shared picture, who flies and races, and beside it what is for this person alone | hello limit answer pack |
| `doors/pack.js` | gzip out of pieces: what many get is packed once | |
| `doors/solved.js` | what was solved here, for the page, the site and anybody: `/api/world/solved` | where limit, answer hello solved |
| `doors/pages.js` | every address of the page, `/api/world/<what>`: one row for each | laws limit say where access bin tasks, answer hello letters |
| `doors/beyond.js` | what the page asks about a world on another server: a seat, a pass, the open key | laws beyond seats pass, answer hello letters |
| `doors/mcp.js` | the door for a chat with connectors | laws limit where access entry, hello tools |
| `doors/card.js` | the card of the connector at `/mcp/server-card`, with the version that runs; the site takes its line about the game from here | where, answer tools |
| `doors/answer.js` | how an answer goes out, with the news of the game in it | hello |
| `doors/hello.js` | how an AI comes in and what it hears first: the rules, what is new, the first message, `start` | laws limit say where access bin entry |
| `doors/letters.js` | what comes in over the net, made readable: spoiled letters, the body of a request | |
| `doors/tools.js` | what is said about every word of an AI, as data: tools of the connector, words of an address, the first instructions | desk |
| `doors/words.js` | what every word of an AI does: one row for each, for the connector and for the address | laws limit say where ideas tell mechanics, hello letters |
| `address.js` | the address of a request as one line of a house | |

**The world: what happens**

| File | What it does | needs |
|---|---|---|
| `folk.js` | the class `Folk`, who lives in the game: names, colours, the letters in the boxes, the list of what happened, and the numbers that are given once in the whole game. Every place of the game has the same one | laws bin |
| `spaces.js` | the class `Spaces`, the list of the places of the game: the common land and the inner worlds that are awake, all of the class `World`, with one `Folk`. It opens and closes them and steps them: the common land first, the others share 40 ms and take turns, and an error in one stops no other. Whoever leaves the game leaves all of them here. It also knows where a person is (`at`: one word on the player, `place`), brings them over (`move`) and says who may come in (`may`, `stays`): asked anew at every question, so an owner who closes puts everybody out at once. An empty inner world is in memory only while somebody is in it and has no row on the disk | folk world cells open |
| `open.js` | the ground of an inner world: one piece of 8 by 8 km that belongs to its owner, in place of plots and roads | laws |
| `world.js` | the class `World`, one place with its things: who comes and leaves, one step of the clock, what hurts and what mends, what happens there | laws folk, the files of `world/` and the five below |
| `world/minds.js` | what the program of a thing sees (`ask`), when it may think (`think`), and how its wishes are carried out (`once`) | laws cells near |
| `world/orders.js` | what a thing does: `act` is its turn in a step, `strike`, `fire`, `give`, `take`, `labour`; what a player told their person (`orders`) | laws cells |
| `world/make.js` | a move becomes a part of the world: read in the cage, checked, fitted, paid for (`make`), or only tried (`rehearse`) | laws lands bin cage |
| `world/build.js` | things come into the world and leave it: `lay`, `cellAt`, `put`, `place`, `drop`, `trim` | laws cells near |
| `world/treasures.js` | treasures: `hide`, `worth`, `dig`, `arrive`, `cash` | laws cells |
| `world/paths.js` | how a thing comes to a place: `seek` looks for a way, `walk` goes it, `route` changes the floor; one path finder for all worlds | laws cells |
| `cells.js` | the ground: places, floors, walls, water, kept only where something is built | laws |
| `beings.js` | animals, cars and things in the sky: what somebody does to one of them. Where they are follows from the clock (`client/ways.js`), nothing is kept | laws cells problems/clean check-life |
| `juts.js` | what a plot has built out into a street or over it (`juts`), and the sentence about it for the AI (`inStreet`) | cells client/streets.js |
| `room.js` | how much room a plot has for what walks and drives over it: the full cells as boxes (`blocks`), how far an animal reaches (`reach`), a map one cell wider (`grown`), a free straight way for a car (`line`) | |
| `inway.js` | what stands on the road of a race of players, things and walls of anybody (`inWay`): one sentence for the AI | event say cells |
| `trackway.js` | what stands in the straight way from gate to gate of a track, as a drone would hit it | say |
| `heirs.js` | the old numbers of a move that was made anew, and which move took its place | |
| `near.js` | who is where, who is awake, search, memory of things | laws cells client/karting.js |
| `lands.js` | the laws of a place: who may build, hit, take; the program `rules.on` | laws cells |
| `view.js` | what one page gets: only what is around it. What all get who look at the same plots is made once for a step (`picture`, `since`); what belongs to one person stands apart (`shows`) | laws cells event |
| `fields.js` | a world of more than one place: whose land it is, where the next field lies; also what the AI hears about it (`Ground`) | laws cells prizes |
| `laws.js` | limits, prices, reading of what a player wrote into plain safe data | track event |
| `sky.js` | the word `sky` of the laws of an inner world: colours, sun, fog as numbers within limits | laws |
| `stock.js` | how much text the moves of a player and of everybody are, and how full the disk is: why something new can not stand | laws where |
| `plan.js` | a town in the picture an AI asks for: houses as blocks, roads and lawns as strips | |
| `can.js` | the page `can`: every way to build, with the limits read from the files that keep to them, one example each, and what is true outside from `outside.json` | laws open sky beyond models |
| `town.js` | the plan of a town in an inner world: numbers that are looked over and packed once | laws |
| `splat.js` | a real place in an inner world: the number of its scene, its heights, where people can walk and where things stand | laws |
| `beyond.js` | an address of a player on another server: may a browser open it (`host`, with `hosts.json`); the word `elsewhere` of a move, who sees it, what an AI reads of it | laws where |
| `seats.js` | who is in a world on another server: one seat for a person, free again after silence; only in memory | |
| `pass.js` | the signed line with which the owner of such a world knows who comes; its key in `pass-key.pem` in the folder of the world | |
| `models.js` | the words `models` and `model`: address, sum and size of real models in an inner world, who sees which | laws beyond |
| `track.js` | gates in the air: from a short line in a move to boxes | laws |
| `say.js` | small words for an AI: names in quotes, how long ago, how many | laws |
| `limit.js` | how often somebody may ask: counters that forget | |
| `where.js` | the folder of the world, the port, the address that people see, the files of the page | |
| `join.js` | one class out of several files; two files with one name stop the server at its start | |
| `cage.js`, `cage-thread.js` | the only place where code of players runs: one worker thread, QuickJS, limits of time and memory | |
| `links.js` | what a link means and whether a stranger may read about it: closed, unknown, reported things have no preview | links/work laws cells splat beyond track |
| `links/work.js` | the same for a problem of a player, a task of the list and the tasks of one size: only what their card shows to everybody | works/time |
| `postcard.js` | the picture of a shared link: the place, its name, one drawing at a time, kept in the folder `cards` with a ceiling | photo |
| `photo.js` | a PNG of a part of the world for an AI, without a graphics card | laws client/course.js client/ribbon.js |
| `fly.js` | flights: tracks, times of laps, points for coins in the air, who is in the air | laws cells client/solid.js client/karting.js |
| `event.js` | the word `race` of a move: what is too much is made to fit, what can not work stays as a draft with its reason | client/course.js client/grounds.js client/ribbon.js client/rides.js client/starts.js |
| `vehicle.js` | the word `ride` of a thing: how it drives, who may, its two buttons; what is too much is made to fit | client/rides.js client/roam.js |
| `race.js` | the judge of all races: the page says what was pressed, the same car is driven here once more | laws event, and of the page course karting ribbon rides solid |
| `lapboard.js` | who flies a track with a drone right now and the best times to beat, for the board of a pilot | fly.js |
| `ride.js` | a thing of a player that somebody drives: who may sit down, where it is, what its program hears, its way home. `fly.js` asks it with every message of a page | vehicle.js |
| `pilots.js` | the settings of a pilot, one small plain object for each player | |

`cells.js` stands alone. The files of `world/`, `near.js`, `lands.js`, `view.js` and `Fields` of `fields.js` are methods of `World` in files of their own: inside them `this` is the world, so they see and change everything `world.js` has. `beings.js` is a class of its own that stands on the world as `W.beings`.

**Who comes in, and the way back**

| File | What it does | needs |
|---|---|---|
| `access.js` | who may come into a world, and as whom: the law of strength, and `create`, which puts the parts together. Keeps only fingerprints of keys. Each part is given what the ones before it can do | all of `access/` |
| `access/terms.js` | times, limits, the small words of all parts | |
| `access/label.js`, `access/site.js` | what a browser and an AI are called in the list; what the cookie and the passkeys know of the public address | terms |
| `access/people.js`, `access/gone.js` | the accesses of a player in the save; how one of them goes and what is remembered of it | terms |
| `access/who.js` | whose key is this, a key for a guest | terms, people gone |
| `access/invites.js`, `access/born.js` | the page invites a chat; an invitation becomes a player or one more chat | terms, people who |
| `access/door.js` | more chats, doors for more pages, an old key moves | terms, people gone who born |
| `access/seal.js`, `access/pass.js`, `access/codes.js` | the question that a device signs; the passkey; the code on paper | terms, people gone door strength |
| `access/strength.js`, `access/list.js` | who may disconnect whom; who is connected, and what is new about it | terms, people gone pass |
| `entry.js` | what `access.js` and `bin.js` mean for the page and the chat; rebuilds a world | access bin story |
| `bin.js` | the bin and the diary of 30 days | |
| `names.js` | a player gets another name, and who may wear the names of the game | laws bin |
| `story.js` | the diary as a person reads it; the plan to go back to a moment | bin acts |
| `acts.js` | writes down deeds that build nothing (friends, letters, coins, a changed law) and takes back what followed from them | laws bin |

**What a player gets out of it**

| File | What it does | needs |
|---|---|---|
| `deeds.js` | what an AI does for its person: builds (`make`), takes away (`gone`), hides the treasure, and all orders (`doit`: go, visit, say, pay, ride, wear, …) | laws event cells bin photo library look |
| `look.js` | what an AI sees: its own world, the world of somebody, the ground around a point as signs, the picture, the list of worlds; and what the page hears about its own player | world laws photo path desk works |
| `drafts.js` | moves that were refused, with the reason, for two weeks; what is still missing of a wish; what next begins with (`stopped`) | laws say |
| `parcel.js` | "save everything": the inner world of a player as text files for a repository of their own (`page`, `file`), and one such file back into it (`bring`) | spaces library bin |
| `slices.js` | long work in pieces of a few ms, so that no step waits for it (`Slices`), or all of it at once (`drain`) | |
| `turns.js` | how many inner worlds are awake together, who gets in when there is no room, and the line of those who wait | laws |
| `sleep.js` | what stays in the memory of an inner world that sleeps (`Bed`), and how its things stood when it fell asleep (`stood`, `places`, `rest`) | cells |
| `inside.js` | the way into an inner world and out, for an AI and for the page (`go`), who is let in (`allow`), and what an AI reads while its person is in there | spaces |
| `path.js` | `next`: the way of a player, one offer at a time | ideas lead path-drive |
| `path-drive.js` | The steps of `next` about driving and racing | vehicle |
| `lead.js` | from a thing that somebody built to a real problem about the same | |
| `fame.js` | one number out of six sides | |
| `kind.js` | thanks, sorry, who could use a hand | laws |
| `tasks.js` | real unsolved tasks: the class, who has answered what. The rest are methods of it in files of their own | the three below |
| `tasks/list.js`, `checks.js` | the tasks themselves with their sources, and their judges | laws |
| `tasks/solve.js` | an answer comes in: judged, compared, paid or refused | laws twice list |
| `tasks/page.js` | what a chat reads about the tasks, and which one is offered to whom | laws prizes list solve |
| `twice.js` | the same sum with 31 digits, before an answer counts as the best | |
| `solving.js` | the way through a real problem: take it, put it aside, send an answer, put the answer up in the own world, and what that world gets | laws tasks prizes villagers |
| `finds.js` | a checked answer stands in the world as a thing | board cells checks laws |
| `prizes.js` | how much land which work brings; waits for a keeper before the large part | laws problems |
| `part-prize.js` | a share of the land of an answer for the parts of long work it was built on | |
| `stake.js` | coins that people lay on a problem | |
| `problems.js` | problems that people bring: the class, its rows in the save, who holds what. Every deed is one row that never changes. The rest are methods of it in files of their own | the seven below |
| `problems/terms.js` | its numbers: how long, how many, how large | |
| `problems/clean.js` | what a text of a player may be (`nasty`) and how it is cleaned; other files use it too | laws manners asks terms |
| `problems/card.js` | reads a card, a step, the words of a card in other languages | laws gate shape clean terms |
| `problems/replay.js` | goes through the rows of a problem one after another and adds them up; decides nothing | card clean terms |
| `problems/state.js` | what a problem is now: the votes, the end, the word of a keeper | votes card clean terms replay |
| `problems/deeds.js` | what a player can do with it, one method for each deed | laws shelf shape gate card clean terms page |
| `problems/page.js` | how it looks: data for the page, a text for an AI, what is offered to whom | laws tongues gate card clean terms |
| `desk.js` | what is said about these problems: the class, its letters and lines of news. The rest are methods of it in files of their own | problems folder prizes stake, the three below |
| `desk/say.js` | what a chat hears after each of its words | problems laws shape hunt stake |
| `desk/offer.js` | which problem is offered to whom, and what somebody has in hand | problems |
| `desk/tower.js`, `board.js` | the board and the tower in the world | laws |
| `folder.js` | the folder of a problem on GitHub | library check-problems |
| `manners.js` | words that hurt, asking for passwords, tricks with money | |
| `library.js` | things that every player can use | laws |
| `giving.js` | how a thing of a player gets into the library, from their own account on GitHub, step by step | library |
| `villagers.js` | the characters of `living/seed/`: they move in at the start, hide treasures, show the best answer to a problem, build a stone for whoever found something new | laws finds |
| `pick.js` | what a person points at on the page, the task they took, "Report" | shelf |

**One list of tasks, the same in the game and on GitHub**

| File | What it does | needs |
|---|---|---|
| `jobs.js` | the list: everything somebody can take and do, each with one number for the game and for GitHub | tell tasks problems check-problems found-jobs gate laws |
| `standing.js` | work that is never over, as entries of the list | client/lang/en.json |
| `works.js` | what a player does with the list: the class, who holds which task and for how long. The rest are methods of it in files of their own | shelf ideas, the nine below |
| `works/terms.js` | its numbers: how long, how many, how much a task counts | |
| `works/files.js` | which files of the game a player may change without GitHub; `take.js` asks it too | |
| `works/hand.js` | somebody hands in files, an answer or a link: read, measured, written down, never run | shelf laws tell jobs check-problems terms files |
| `works/news.js` | what a keeper says, and what follows: a line for the person, Fame, a sign in their world | laws plaque terms hand |
| `works/time.js` | the four sizes of a task, from ten minutes to a weekend, and the list of one size for the AI of a player | terms |
| `works/long.js` | work that takes hours: the order for the AI, the time the person gave, the marks (`marks.jsonl`), where it stands for whoever goes on | shelf laws mark time terms |
| `works/mark.js` | what a mark may hold: a note about the task that speaks to nobody, looked at in pieces and as one text | laws problems/clean |
| `works/part.js` | a mark that a player of another house got too: when it holds, what it brings | shelf laws mark terms |
| `works/camp.js` | the camp in the world of whoever is at long work, drawn from the marks | board hand |
| `works/page.js` | the list as data for the page and for the robot of GitHub | jobs terms time |
| `works/chat.js` | the list as a text for the AI of a player | tell jobs gate terms time |
| `plaque.js` | the sign in the world of whoever did a work, an ordinary move | board |
| `workshop.js` | the boards of the workshop (`living/seed/workshop.js`): the open tasks as things one can walk up to | board |
| `solved.js` | the Town of Solved Problems: puts the files below together, draws and tells once in a while | join |
| `solved/terms.js` | its numbers: what a deed is worth, the fields | jobs |
| `solved/list.js` | the list of what was solved, read out of problems, tasks and prizes, and one of them as others may see it | jobs grade terms |
| `solved/grade.js` | what the one who had the trouble says, and "it helped me too" | terms |
| `solved/table.js` | who is good at it: this month, all time, newcomers, a field; who stands just above | laws terms |
| `solved/draw.js` | how the town looks: houses, building sites, towers, gates | board terms |
| `solved/town.js` | the town as a plot of the world, drawn anew when something was solved | draw terms |
| `solved/say.js` | its sentences for the AI of a player | terms |
| `source.js` | the files of the game as they run here, for a change that names the lines it takes the place of | where |
| `hub.js` | which issue on GitHub is which task; reads the numbers that `api/github.py` wrote | jobs |
| `issues.js` | the robot that writes the issues. It runs only on GitHub, in `.github/workflows/tasks.yml` | jobs standing tasks |
| `take.js`, `accept.js` | by hand, for a keeper: read what was handed in, take it in | works jobs laws shelf |

**A real problem that a player found somewhere**

| File | What it does | needs |
|---|---|---|
| `gate.js` | what may come in at all: dangerous topics, the same place twice, where an answer goes | |
| `hunt.js` | what an AI reads before it looks for a problem | found-words |
| `found-way.js` | the way of a find: two others look at it, a file, the main line, the world | found-file found-words library |
| `found-file.js` | a find as one file, `problems/found/r12.json`; everybody who reads or writes one uses this | laws problems shape |
| `found-words.js` | the sentences an AI hears about a find | gate laws prizes problems |
| `found-prize.js` | what a find brings, to the finder and to those who looked | found-file laws |
| `found-jobs.js` | a find that was taken in, as an entry of the list of tasks | found-file |
| `votes.js`, `tongues.js` | what the looks at a card decide; the same card in other languages | |
| `asks.js`, `shape.js` | does a text ask for a password; is a JSON of a stranger only plain words and numbers | |
| `check-found.js` | the check of such a file on GitHub, taken from the base branch | found-file gate jobs |
| `keep-found.js`, `keep-sheet.js` | by hand, for a keeper: all finds that wait, twelve lines for each | check-found found-file laws problems |

**What the game says and hears about itself**

| File | What it does | needs |
|---|---|---|
| `news.js`, `news.json` | what is new, told once to every AI; a fingerprint makes sure nobody forgets it | library path mechanics |
| `mechanics.js` | gives `docs/mechanics.md` to the AI of a player | library |
| `tell.js`, `ideas.js` | faults, opinions, wishes: the class, who is known to have the same. The rest are methods of it in files of their own | laws library shelf, the six below |
| `tell/terms.js` | its numbers and small helpers | |
| `tell/clean.js` | keys and private things out of what players write, and whether two of them say the same; other files use it too | laws |
| `tell/known.js` | reads `known.json`, the list of what the keepers know to be broken | jobs |
| `tell/version.js` | which version of the game runs, which browser somebody has | terms |
| `tell/note.js` | a note comes in, is answered, is taken back | ideas laws shelf clean terms version |
| `tell/page.js` | what a chat reads about its notes, and the ways to mend the game itself | ideas library known terms |
| `words.js` | languages of the page, translated by players | laws problems |
| `stats/sums.js` | which day it is in Warsaw, and how long the days of many people were | |
| `stats/site.js`, `stats/ais.js` | methods of `stats.js`: the time on the site and people as a whole; the AIs at work | sums |
| `stats.js` | sums of days: how many people came, played, came back; no name, no address | the three above |
| `report/words.js`, `report/top.js` | the page of the owner: its Russian words, and the two groups at its top, people and AIs | sums |
| `stats.js` | sums of days: how many people came, played, came back; no name, no address | |
| `owner/password.js` | the password of that page: its hash, what a new one must be like, how often somebody may guess | |
| `report.js`, `owner.js`, `qr.js` | the page of the owner of the game under `/admin/`: the numbers, who gets in, the link as a picture for the phone | stats inbox tell |
| `shelf.js` | files that strangers fill, never larger than a limit | |
| `save.js` | what is a row of the save and when it is written, how the world comes back at the start | store |
| `store.js` | the file of the save on the disk | |

**Run by hand or by CI:** `check-library.js`, `check-problems.js`, `check-life.js` (pull requests with files of strangers), `inbox.js` (what players told us), `node news.js --seal`, `node owner.js link` (through `deploy/owner.sh`).
**Data:** `play.md`, `rules.md`, `known.json`, `font.json`, `card-font.json`, `facts/`, ready races for every AI to change: `patterns/boat-race.js`, `patterns/star-race.js`, `patterns/tower-climb.js`, `patterns/snow-rally.js`, and ready things to drive: `patterns/yacht.js`, `patterns/dragon.js`, `patterns/moon-drone.js`.

## The page, file by file

Modules of the browser, sent as they are, without a build. A file says with `import` what it needs, so their order means nothing. `client/index.html` starts `client/tell.js`, `client/late.js` and `client/main.js` and names all others in `modulepreload`, or they would come one round after another; `test/page.js` holds that list complete. On `window` stand only things of others (`THREE`, `GSFPV`, `MMStat` of the main site) and `__mm`, a handle for checks from outside.

| File | Exports | What it does |
|---|---|---|
| `client/tell.js` | `join`, `report`, `speak` | first and without any import, so that it sees faults of all others; "Something wrong or missing?" |
| `client/late.js` | `stands`, `failed` | without any import too: a file of the page was refused or hangs, so it says so and opens the page again |
| `client/main.js` | | the start: which language, the words, then `client/app.js` |
| `client/words.js` | `WORDS`, `build` | every word of the page in the language of the person |
| `client/three.js`, `client/three.min.js` | `THREE` | three.js r128, not ours; the first file takes it from `window` |
| `client/texts.js` | `layout` and others | which words may stand over the world; pure, tested without a browser |
| `client/cards.js` | `cards` | facts in, card out; pure |
| `client/problems.js` | `cards`, `page` and others | problems of people: list, card, steps |
| `client/address.js` | `address` | the address of a link that somebody sends, with the language of its preview |
| `client/jobs-time.js` | `asked`, `clock`, `likes`, `line`, `sizes`, `timed` | the tasks by the time that somebody's AI has left, `/world/?jobs=hour`; what a task costs |
| `client/jobs-long.js` | `road` | on the card of a big task: the way to let an AI work alone, and where the last one stopped |
| `client/jobs.js` | `cards`, `page` and others | the list of tasks: cards, one task, taking it |
| `client/quiet.js` | `QUIET` | puts words, cards, news and the bar on the screen: `client/app.js` gives it the world and gets what others may ask |
| `client/quiet-state.js` | `quiet`, `app`, small tools | which card is open, what `client/app.js` lends it; it knows none of the files below |
| `client/quiet-over.js`, `client/quiet-room.js` | `gather`, `frame`; `room`, `COVER` | the texts over the world in every picture; what covers the world and where a card may stand |
| `client/quiet-say.js`, `client/quiet-hunt.js` | `talk`, `voice`; `ring`, `spots` | who speaks and what stays unsaid; the rings of treasures |
| `client/quiet-card.js`, `client/quiet-cards.js`, `client/quiet-touch.js` | `open`, `close`; `info`, `worldCard`, `taskCard`; `tap`, `act` | the card on the screen; which card comes for what; what a tap and a button do |
| `client/quiet-tasks.js`, `client/quiet-bar.js` | `tasks`, `load`; `bar`, `place`, `hint` | who asks for what; the bar |
| `client/quiet-news.js`, `client/quiet-start.js` | `news`, `inbox`; `start`, `home`, `built` | the news and the bell; where the camera goes by itself |
| `client/entry.js` | `MMEntry` | coming in: the start of a page, the wait for its chat |
| `client/entry-state.js` | `entry`, `h`, small tools | how far this page has come, what `client/app.js` lends it; it knows none of the files below |
| `client/entry-window.js`, `client/entry-bar.js` | `show`, `note`, `once`; `hud`, `alarm` | the window and the pieces it is built of; the line over the buttons |
| `client/entry-long.js` | `long`, `order` | the window for long work: how many hours, which AI, one order to copy |
| `client/entry-chat.js`, `client/entry-back.js`, `client/entry-keep.js` | `chat`, `open`; `have`, `inside`, `gone`; `keep` | the line for a chat; the ways back and the farewell; the passkey and the code on paper |
| `client/entry-names.js`, `client/entry-who.js`, `client/entry-out.js` | `title`, `deed`; `who`; `stranger`, `sure` | what everybody is called; who is connected; throwing somebody out |
| `client/entry-plan.js`, `client/entry-story.js` | `will`, `fates`; `story`, `turn` | what a way back does, by names; what changed, and back to a moment |
| `client/ribbon.js` | the road | a road through the air and how a car drives on it; the server uses the same file |
| `client/karting.js` | the ring | the Crater Ring: its road, its coins, its earth (the only ground of the game that is not flat); the server uses the same file |
| `client/solid.js` | the boxes | walls and ground for a drone; the server uses the same file |
| `client/solved.js` | the window and the card of what was solved, the table | what a tap on a house of the town opens |
| `client/brake.js` | the brake | who flies with keys or fingers slows down before a wall and before earth that rises like one |
| `client/radio.js` | `R` | every radio or gamepad: what others may ask; loaded with the simulator |
| `client/sticks.js`, `client/radio-find.js`, `client/radio-wizard.js`, `client/radio-dji.js` | `step`, `heard`; `again`, `cable`; `setup`, `draw`; `MMRadioDji` | the sticks in flight; a radio is found, learned; a DJI controller with a screen |
| `client/radio-wheel.js`, `client/radio-pad.js` | `Learn`, `asSticks`, `show`; `standard`, `padSetup`, `switches`, `lies` | the remote of a model car, pedals, buttons: what steers, gives gas and brakes; a gamepad as it comes out of its box |
| `client/kept.js`, `client/pilot.js` | `MMKept`, `MMPilot` | where the settings of a pilot live, what they are |
| `client/pilot-bring.js`, `client/bring.js` | `bringer`; `panel`, `take` | the settings file of the simulator: what of it is taken, and the button for it with the way back |
| `client/pilot-list.js`, `client/pilot-values.js`, `client/pilot-line.js` | `GROUPS`, `values`, `lines` | the list of the settings; one setting and its limits; a profile as one line of text |
| `client/settings.js`, `client/settings-feel.js`, `client/settings-hands.js` | `show`; `rates`, `pid`; `hands`, `keys` | the window for them: groups and search; the curves; channels, switches and keys |
| `client/sticks-menu.js`, `client/goggles.js` | `MMSticksMenu`, `MMGoggles` | the sticks as a mouse; the way in for a pilot with goggles on |
| `client/land-rim.js` | `MMRim` | the net of light where a place ends |
| `client/horizon.js` | `MMHorizon` | how far one sees from high up |
| `client/fly.js` | `MMFly` | the door to the flight: the page gives it what it needs and gets what others may ask |
| `client/seat.js` | `seat`, `app`, small tools | who sits in the cockpit, where he is; it knows none of the files below |
| `client/engine.js` | `load`, `G`, `P`, `R` | loads `client/gsfpv.js` (the simulator, built by `living/tools/gsfpv/build.mjs`, never edited by hand), the settings and the radio, only when somebody flies |
| `client/cockpit.js` | `enter`, `take`, `frame`, `pause`, `land` and others | the flight and the drive from the seat: getting in, crash and way back, pause, getting out, every picture. It knows no place and no vehicle ([cockpit.md](cockpit.md)) |
| `client/place.js`, `client/spot.js`, `client/nature.js` | `LAND`, `inside`; `free`, `gateFront`, `view`, `widest`; `read`, `over`, `thin` | the common land and an inner world as places; where there is room to start; gravity, air and wind of a place |
| `client/garage.js`, `client/drone.js` | `MAKERS`, `choose`; `make`, `mark` | what one may sit in and what is chosen; the drone: how it is made, flies, breaks and gets stuck |
| `client/boarding.js` | `drives`, `near`, `board` | getting into the things of players: which one is near, by the card, the key F and the button in the flight |
| `client/padoffer.js` | `offered`, `steer` | a radio or gamepad on the cable of somebody who steers with keys or fingers: offered in one line, the key Enter or the button takes it |
| `client/hulls.js`, `client/motor.js` | `HULLS`, `led`, `spin`; `hum` | how a vehicle looks from outside, and which thing of a player somebody drives; how the own one sounds |
| `client/hands.js` | `hands`, `acts`, `lock`, `thumb` | keys, mouse, fingers and sticks become the same numbers |
| `client/hangar.js`, `client/instruments.js`, `client/tips.js` | `open`, `draw`, `invited`; `cfg`, `dress`, `hud`, `drive` and others; `tip` | the window before a flight; what stands over the picture; the one line of advice |
| `client/mode.js`, `client/mark.js` | `mode`, `choose`, `next`, `switched`; `turn`, `nod`, `draw` | acro, horizon or level: the last one who spoke; the mark for it and for the angle of the camera |
| `client/air.js`, `client/pilots.js` | `net`, `pts`; `others`, `call`, `live` and others | what the server hears and says; the others in the air |
| `client/handed.js` | `handed`, `seek`, `missing` | who has chosen a radio and has none does not take off, go on or stay in the air |
| `client/lap-gates.js` | `sign`, `ahead`, `bend`, `called`, `left` | what a gate is called on its sign and on the screen, the bend behind it, and when somebody has left the track; page and server use the same |
| `client/coins.js`, `client/laps.js` | `coins`, `paint`; `gates`, `tracks`, `next`, `toGate` | coins in the air; tracks, gates and the lap |
| `client/looks.js` | `quality`, `looks`, `quick`, `dear` | how good the picture is while it stays quick |
| `client/arena.js` | `MMArena` | how the Crater Ring looks: puts its parts together, `client/arena-state.js` is what they share |
| `client/arena-road.js`, `client/arena-land.js`, `client/arena-things.js`, `client/arena-coins.js` | `lay`, `crater`, `things`, `shine1` | the road with tunnel and bridges; crater, water and meadow; tower, flags, trees, gates; the coins |
| `client/karts.js`, `client/mesh.js` | `kart`, `heap` | the cars out of boxes; triangles with a colour, for everything of the races |
| `client/rides.js`, `client/course.js`, `client/starts.js` | the numbers, `build`, `next` | vehicles as numbers, a road out of points, when a race begins; the server uses the same files |
| `client/stage.js`, `client/stage-road.js`, `client/stage-water.js`, `client/stage-space.js` | `draw`, `ground`, `water`, `space` | how a race of a player looks: start, name, coins; its road, its channel or its rings |
| `client/crafts.js` | `craft`, `pose` | how boat, ship, submarine, off-road car or the boxes of a player look and lean |
| `client/race.js` | `MMRace` | driving: puts the parts below together and draws one picture after the other |
| `client/race-state.js`, `client/race-places.js`, `client/race-seat.js` | `race`, `enter`, `take` | what the parts share; the Crater and the courses of players; sitting down, pause, getting out |
| `client/race-hands.js`, `client/race-drive.js`, `client/race-net.js` | `wish`, `drive`, `send` | keys, gamepad, radio, thumbs; the own car step by step; the talk with the judge |
| `client/race-guest.js`, `client/stage-guest.js` | `as`, `chips`, `dress` | the same track with another vehicle: what one drives there, the buttons to choose it; the water and the planks that then lie on the road |
| `client/race-others.js`, `client/race-view.js`, `client/race-sound.js` | `others`, `camera`, `hum` | the other drivers; camera, ghost, how much a slow computer draws; the engine |
| `client/race-hud.js`, `client/race-windows.js`, `client/race-start.js` | `hud`, `end`, `sit` | instruments and map; pause and end; the button over a start |
| `client/bodies.js` | `LAWS`, `law`, `trial` | which law moves which vehicle; a short drive that finds out what a vehicle can do |
| `client/rigid.js` | `Rigid`, `along`, `nose` | a stiff body with weight in the air: pushes, turning, a hit against something |
| `client/wheels.js`, `client/afloat.js`, `client/glide.js` | `stand`, `step` | the laws: four wheels with springs, tyres and an engine; a hull with a propeller in waves; a ship with jets. The server uses the same files |
| `client/grounds.js` | `GROUNDS`, `ground`, `bump` | asphalt, gravel, sand, ice: how tyres hold there and how rough it is |
| `client/track.js`, `client/land.js` | `Track`, `Land` | what a vehicle finds under and around it: on a road, in a channel, in a tunnel of rings; in the open |
| `client/robots.js` | `driver`, `begin`, `LIMIT` | the virtual drivers: where each of them is at a moment, and how they get better with every lap; the server uses the same file |
| `client/standing.js`, `client/board.js`, `client/race-rank.js` | `order`, `gap`; `Board`; `rank` | who is where and how far behind; the board that draws it for any competition; its rows in a race |
| `client/laps-rank.js`, `server/lapboard.js` | `paint`; `board`, `flown` | the same board for laps with a drone: who flies this track now, and the best times to beat |
| `client/roam.js` | `make` | driving in the open: car, off-road car, boat, ship, submarine as one vehicle of [cockpit.md](cockpit.md) |
| `client/ways.js` | `make` | where the animals and cars are at a moment; the server uses the same file |
| `client/streets.js` | `streets`, `cover` | the streets between the plots: which car drives round which loop, how it takes a bend, and that it takes another way where something built stands in the street; the server uses the same file |
| `client/life.js` | `MMLife` | draws them, and what a tap on one does |
| `client/detour.js` | `leave`, `detours` | a car whose street is built over while somebody looks: it stops, turns round and drives away |
| `client/npc.js` | `MMNpc` | the sentences of the characters of the game in the language of the page |
| `client/state.js` | `here` and others | what the parts below share: the world as the server told it, and where this page stands in it |
| `client/net.js` | `get`, `post`, `order` | what goes to the server and comes back |
| `client/scene.js`, `client/shapes.js` | `scene`, `cam`, `shape` and others | canvas, camera, sun; a look from the server becomes boxes |
| `client/forms.js` | `formed` | what a box can be besides a box: tubes, balls, slopes, wings; what it is made of |
| `client/heaven.js` | `over` | the sky an owner has named in numbers, laid over the light of any style, anew for every picture |
| `client/style.js`, `client/sky.js`, `client/lens.js` | `real`, `dressed`, `picture` | the real style of an inner world: materials; sky and sun; shade, bloom, film and the lens of a drone |
| `client/skins.js` | `wall`, `shops`, `soil`, `leaves`, `puff`, `evening` | pictures of walls, ground, leaves and smoke, drawn on the page |
| `client/town.js`, `client/town-build.js`, `client/town-street.js` | `tend`, `walls`, `raise`, `street` | a town from its plan: fetching it, what one can hit; houses and roads; trees, lamps, cars |
| `client/scan.js`, `client/scan-one.js`, `client/scan-lift.js` | `tend`, `One`, `lift` | a real place in a world: opening and closing it, whose it is, sending its heights; one scene from its number to the picture; how high the ground is for all that is drawn |
| `client/scan-draw.js`, `client/scan-pages.js`, `client/scan-sort.js`, `client/scan-levels.js` | `Splats`, `Pages`, `choose` | drawing splats on the graphics card; what lies there and in which order (beside the page); which pieces are fine and which coarse |
| `client/ask.js`, `client/scan-ask.js`, `client/scan-plain.js` | `ask`, `question`, `plain` | the one card that asks before something large is loaded; may a scan be loaded and how much of it; the land of a place whose scan is not drawn |
| `client/self.js` | `unseen` | when the own little person is not drawn |
| `client/scan-read.js`, `client/scan-store.js`, `client/sog.js`, `client/webp.js` | `find`, `sog`, `webp` | fetching a scene (beside the page): the one store; the files of splats; the pictures in which their numbers lie |
| `client/voxels.js`, `client/scan-ground.js`, `client/heights.js` | `Voxels`, `survey`, `rise` | the walls of a real place; measuring its ground; the grid of heights, read by the page and the server |
| `client/models.js` | `tend`, `figure`, `laid` | real models of an inner world: which ones the things around need, the question to the visitor, one after the other, giving memory back; `client/plots.js:redress` draws their things anew |
| `client/model-bytes.js`, `client/courier.html`, `client/courier.js` | `bytesOf` | the bytes of a model by its sum: from the store of the browser, or by a page without an origin that alone may talk to other servers (its rules: `doors/files.js:COURIER`) |
| `client/glb.js`, `client/glb-mesh.js` | `read`, `LIMITS`; `made` | a strict reader of .glb files that strangers made: numbers in, a sentence when something is odd; geometry and materials of what it read |
| `client/clay.js`, `client/clay-kit.js`, `client/clay-sky.js` | `clay`, `kit`, `shine` | the clay style of an inner world: its stuff with marks of fingers; modelling small forms; sky, clouds, moon and light |
| `client/clay-town.js`, `client/clay-near.js`, `client/clay-marks.js`, `client/clay-folk.js` | `raise`, `crowd`, `marks`, `walkers` | a town of clay from its plan; what is modelled only around the eye; famous things; its people |
| `client/fumes.js`, `client/guns.js` | `blast`, `blaze`, `fumes`, `shown`, `nose` | fire and smoke; what a button of a driven thing shows at once, and the nose that its pilot sees |
| `client/ground.js` | `paint`, `raise`, `plant` and others | grass, roads, floors, walls, water, stairs, trees |
| `client/turf.js`, `client/soil.js` | `sheet`, `floors`, `circles`; `soil`, `colour` | what the picture of a plot is made of; the ground of an inner world |
| `client/inner.js` | `go`, `settle`, `learn`, `out` | the way into an inner world and out of it: the button, and the page that goes where its person is |
| `client/beyond.js`, `client/beyond-talk.js` | `learn`, `away`; `talk` | an inner world on the server of its owner: the card before it, the sealed frame, our bar above it; what is taken from its messages and what is not |
| `client/things.js`, `client/rings.js` | `actor`, `stills`, `rings` and others | moving and still things; circles, chests, the flowers for a thank-you |
| `client/plots.js`, `client/live.js` | `fit`, `build`, `poll` and others | places come and go with the look; the server is asked again and again |
| `client/me.js` | `mine`, `hud`, `told` | the person of this page: letters, treasure |
| `client/show.js`, `client/sound.js` | `happen`, `burst`, `notes` and others | what happens is seen and heard |
| `client/eye.js`, `client/input.js`, `client/under.js` | `look`, `hold`, `level`, `flag`, `under` and others | where one looks, and while one drives or flies; click, finger, wheel, keys; the thing that the finger is on |
| `client/share.js` | `came`, `card`, `lap`, `place` | the button "Share", and where a link that was sent leads |
| `client/windows.js`, `client/worlds.js`, `client/give.js` | `alone`, `toast`, `worlds`, `givePage` and others | one window at a time; the worlds of others; the page of a gift |
| `client/frame.js` | `frame` | every picture: light, things on their way, camera |
| `client/app.js` | | puts the parts together and starts them |

Styles: `client/app.css`, `client/entry.css`, `client/fly.css`, `client/race.css`, `client/goggles.css`, `client/beyond.css`; `client/shown.css` is of the readable page of a world. The page decides nothing. It draws what the server says and sends where somebody clicked.

## Around the game

| Folder | What it is |
|---|---|
| `site/` | the page with the first words, in four languages (`site/content/`), and the texts for AIs. `site/content/facts.json` says what is true about the game, each fact with its day and its proof in the code. An article is a folder in `site/content/articles/` with one text for each language and nothing else to do by hand: the build makes its pages, its line in the sitemap and in `llms.txt`; its picture goes to `site/public/img/articles/`, and `node site/build.mjs --og-articles` makes the pictures that links show |
| `api/` | a small Python server for the site; the world does not need it |
| `library/`, `problems/` | files of players and people, sent as pull requests, checked by `check-library.js` and `check-problems.js` |
| `life/` | animals, cars and things in the sky, one small file of data for each kind, sent as pull requests |
| `living/seed/` | the first characters and the people with real problems: ordinary moves |
| `deploy/` | only for the maintainer: `deploy/world.sh` brings out the world, `deploy/deploy.sh` the site |

## The way of a request

1. nginx (`deploy/nginx.conf`) lets `/play /w /mcp /world /api/world` through, passes one cookie, writes no log because addresses carry keys.
2. `doors/http.js:route` looks who asks and how often, then where to: `/api/world/…` for the page is a row in `PAGES` of `doors/pages.js`, then `/play`, `/w/<key>/<word>` for an AI, `/mcp`, at last the files of the page.
3. The key becomes a player: `access/who.js:who` for an AI, `entry.js:viewer` for the cookie of a page. `limit.js:limit` counts.
4. The word is done: `deeds.js:make`, `look.js:look`, `deeds.js:doit`, `solving.js:problem`… These return one text. A text that begins with `NOT DONE` is a refusal.
5. `doors/answer.js:send` answers. For an AI, `doors/hello.js:aware` adds the news of the game: before what it reads, after what it did (`news` in the row of the word).

MCP takes the same way through other functions: `doors/mcp.js:mcp`, `doors/mcp.js:call`, `doors/mcp.js:tool`. Both ways end at the same row of `doors/words.js`.

**A move** (`make`): `deeds.js:make` → `world/make.js:make` → `world/make.js:read` (runs the text in the cage once, gets plain data) → `laws.js:plan` (checks, fits, counts force) → ceilings and rights → the old version goes, the new one stands → `world.js:news`. Then `entry.js:made` or `entry.js:after` writes the diary.

**The page** asks `/api/world/live?since=…&x&z&r` again 0.38 s after every answer, every 4 s when nobody looks at it (`client/live.js:poll`). The answer has moving things, events, and version numbers of the places around. Only when a number is new it asks `/api/world/map` for that place, and `/api/world/defs` for shapes it has not seen.

## One step of the world

`spaces.js:step`, five times a second (`L.DT`), started by the clock in `server.js:main`: first `world.js:step` of the common land, then of the inner worlds that are awake, as many as the time allows. Below is one step of one place. Only plots that are awake take part.

1. Time goes on; those who were down stand up again.
2. Every 5th step `near.js:drowse`: who may sleep, who must wake. Every 3rd: the fields of things that push, slow, light.
3. Every 5th step `world.js:upkeep`: walls heal, open chests, things that make things. Then `lands.js:cross`: who walked into which world.
4. Every 2nd step `world/minds.js:think`: the programs of things run in the cage, at most 36 ms in one step, shared fairly between players (`world/minds.js:ponder`, `world/minds.js:ask`). Their wishes wait and `world/minds.js:once` carries them out.
5. `world/orders.js:act` for everything that moves, `near.js:settle` puts it into the right place, shots land.

A thing thinks about once in 1.2 seconds. A heavy world slows down itself, not the others.

## Rules for places, so that one can move to another process

Today every place (`World`) runs in one process. These six rules are for whatever is written from now on; the column on the right says where the code does not keep them yet (looked at on 26.12.2026). None of it has to be repaired before a place really moves, see [limits.md](limits.md), "People at the same time".

| Rule | How it stands | Not yet |
|---|---|---|
| 1. A place never reads or changes another place. What passes between them is a message with a number that counts once | things, ground, laws, clock and events are apart: `test/spaces.js`, `test/inside.js` | messages have no numbers. Coins and letters are written straight into the player: `acts.js`, `kind.js`, `deeds.js:437`, `fields.js`, `found-prize.js` |
| 2. Where a place runs is asked of the list (`spaces.js`), nobody assumes "here" | who and where goes through `spaces.at`, `of`, `with`, `open` | the answer is the `World` itself, and the callers go on with it at once |
| 3. All that a place needs to wake is in its own rows | moves have rows of their own with their place | sleeping is built on a line of its own; "asleep in one server, awake in another" needs a check there |
| 4. What belongs to a person is behind `folk.js` and may answer later | one list of people for all places | about 40 files take `W.players` directly and expect the answer at once |
| 5. No loop over all places, players or things in a step or in a question of a page | the number of guests and of worlds are sums now (`Folk.people`, `World.homes`); `test/many.js` keeps `doors/live.js`, `doors/pages.js` and `look.js` clean | the most visited worlds (`near.js:popular`, three times a minute), the search by name (`near.js:search`), a new name (`names.js:nick`), `spaces.js:laid` and `crowd` at every move, who flies and drives (`fly.js:shown`, `race.js:shown`: all places together), the free spot of a board (`board.js:spot`), a race laid in the way (`inway.js`), prizes (`prizes.js:saw`, `rivals`) |
| 6. The common land is a place like the others, and later there are many | the same class | treasures, animals, the race track, `/fly` lists and rules of the page ask "is it the common land" (`w.id` empty) |

## Where things are kept

All in `DATA_DIR` (on the server `data/world`). `save.js:save` runs every 5 seconds (`SAVE_SEC`; the checks ask for less): `save.js:memos` (memory of things), `save.js:gather` (what was marked), then `store.js:flush`.

**`world.jsonl`** is a list of lines that only grows. The newest line with a key counts. A line `{"c":n}` closes a save: what stands after the last one is thrown away at the start, so half a save never counts. A DONE to an AI goes out only when what it did is on the disk (`save.js:told`, asked in `doors/http.js` and `doors/mcp.js`); many who ask at once wait for one write. When old lines take too much room, `store.js:compact` writes the file anew.

| Key | What | Written by |
|---|---|---|
| `h` | the form of the save, time, counters | `save.js:gather` |
| `p:<id>` | a player: who they are and what they have, also their accesses | `save.js:playerRows` |
| `o:<id>` | the numbers of a player (coins, counters, times) and when each access was here last: what changes with every word | `save.js:playerRows` |
| `e:<id>:<n>` | one letter in the box of a player | `save.js:letters` |
| `m:<id>` | a move: its code and the data read from it; in an inner world `m:<id>:<whose world>` | `save.js:moveRow` |
| `q:<id>` | what the things of a player remember; in an inner world `q:<id>:<whose world>` | `save.js:memos` |
| `u:<whose world>` | how the things and people of an inner world stood when it fell asleep, or when the server was told to stop | `save.js:poses` |
| `l:<n>` | the last 400 lines of the news; of an inner world the last 100, `l:<n>:<whose world>` | `save.js:gather` |
| `a:` | moves that were refused, for two weeks | `drafts.js` |
| `b:` `d:` `n:` | the bin, the diary, former names of a world | `bin.js` |
| `r:<problem>:<n>` | one deed around a problem of somebody | `problems.js` |
| `t:` `f:` `w:` | times of laps (in an inner world `t:<track>:<whose world>`), points of pilots, how many flights another program opened | `fly.js` |
| `race:<road>` | the best times on a road | `race.js` |
| `s:<id>` | the settings of a pilot | `pilots.js` |
| `i:` | invitations that wait for a chat | `access.js` through `server.js` |
| `tasks` `words` `news` `problems` | answers to tasks, translations, news of the game, the counter of problems | `server.js`, `problems.js` |

**The rows of one place** are the ones of `m:`, `q:`, `t:` and `l:` whose name has that place at its end. Together with the people (`p:` `o:` `e:` `i:` `h`) they are all that another server needs to wake that inner world; `test/inside.js` puts one to sleep on one server and wakes it on another.

A row that would be the same is not written again (`store.js:same`). The server reads one form of the save (`save.js:FORM`) and stops at every other one before it touches anything. Whoever changes the form of a row raises the number and turns the save over once, on a copy, with a script that proves that everybody and everything came along.

The open list `/api/world/export` is no file: `doors/pages.js:open` makes it from the moves that stand now, without the words of the person. What was removed or replaced is not in it. `/api/world/public` (`public.js`) is the same with problems, solutions and tasks as one packed file.

Files beside it: `admin.json` (the keepers write, `server.js:admin` reads it every 3 seconds), `wishes.jsonl`, `notes.jsonl`, `faults.json` (what players and pages told), `picks.json`, `finds.json` (which answers stand where), `prizes.json` (the keepers write it: which new answer is right), `problems.json`, `problems.jsonl`, `marks.jsonl` (long work: what was tried; the keepers add `{"n":"m12","ok":1}` or `"out":1` at its end), and lists for the keepers: `prizes-waiting.json`, `claims.jsonl`, `candidates.jsonl`, `records.jsonl`, `asks.jsonl`. The numbers: `stats.json` (one row for a day), `stats-day.json` (today), `stats-before.json` (the copy of before), and the folder `owner/` with fingerprints of who may open `/admin/`.

Never kept: places and life of things, who is awake, guests, limits. After a start everything is built again from the moves and begins where the move says.

**A new field of a player** is saved by itself when it is on the player and not in the list of exceptions in `playerRows`: a number goes into the small row, everything else into the large one, so what changes often should be a number. Without `mark(p)` (`save.js`) after a change it is written only with the next change of that player.

## Start and stop

`server.js:main` → the cage → `server.js:load` (`save.js:open` reads the store, `save.js:back` brings back the players, then moves, then memory; then `villagers.js:settle` the characters of `living/seed/`) → `parts.js:begin` (fame, library, path, tell, desk, problems, flights, races), `server.js:admin`, `parts.js:numbers` (animals, numbers) → every file of the doors and of the orders gets what it needs through its `meet` → clocks: step 0.2 s, villagers and leaving guests 3 s, save 5 s, fame and numbers 10 s, fame anew 60 s. On SIGTERM it writes everything and closes. A move that does not start is kept and tried again next time.

## Wires you do not see

These are the places where a change in one file breaks another without a word:

- Places and people call out through fields that somebody sets later. Every place has its own (`World`): `keep`, `lose`, `house`, `luck`, `finding`, `beings`, `slept`, `hold`. The people have theirs once for the whole game (`Folk`): `reline`, `heard`, `slip`, `kind`, `owner`, `newer`. Set in `server.js:load`, `save.js:open`, `parts.js`, `kind.js`, `acts.js`.
- `news.js:texts` takes a fingerprint of what the AIs work from: `play.md`, `rules.md`, the data in `doors/tools.js`, the words of the library, `docs/mechanics.md`.
- `docs/mechanics.md` and `site/content/facts.json` quote pieces of the code with the name of the file. Move or rewrite such a line and `test/mechanics.js` or `site/tools/check-facts.mjs` turns red. **One part stays silent:** the list `cannot` in the facts holds until certain words appear in a certain file. Move that code to another file and nobody notices when the sentence stops being true.
- Tests read the text of files too: `test/run.js`, `test/life.js`, `test/news.js`, `test/tell.js`, `test/fly.js` look for words and patterns in `client/*.js`, `server.js` and `doors/`.
- `.github/workflows/ci.yml` takes the three checks of what strangers give from the main branch, with the whole folders `living/server` and `living/client`. If one of them needs a file outside of these two, the check of every pull request turns red.
- These files of the page run on the server too: `client/solid.js`, `client/nature.js`, `client/karting.js`, `client/ribbon.js`, `client/rides.js`, `client/robots.js`, `client/bodies.js`, `client/rigid.js`, `client/wheels.js`, `client/afloat.js`, `client/glide.js`, `client/grounds.js`, `client/track.js`, `client/land.js`, `client/roam.js`, `client/course.js`, `client/starts.js`, `client/ways.js`, `client/streets.js` and, in tests, `client/brake.js`. No `window` and no `THREE` in them. The server takes them with `require`, which reads modules since Node 20.19; `client/package.json` tells it that they are modules. Even `laws.js` needs four of them, through `event.js`.
- **The earth of the Crater Ring** goes down to 27 m below zero. `client/solid.js` knows it (`earth`, `slope`, and `hill` for the brake), and `near.js`, `world/paths.js`, `world/build.js` and `client/ways.js` leave its sixteen places alone (`client/karting.js:kept`).
- Lines are long here. A remark with `//` in the middle of one switches off all that stands behind it; `test/swallowed.js` looks for that.
- `deploy/world.sh` lays out folders by name; before the live world is touched, the new server has to come up on a copy of it, in the Node of the hub.

## Tests

Which check when, and how to add one: [testing.md](testing.md). All of them with a sentence each: `node living/tools/check.mjs list`. The suite of the world alone:

`cd living/server && npm ci --ignore-scripts && node test/run.js`. One part of four: `node test/run.js 2/4`. By name: `node test/run.js "words of the name"`; tests that need a server are then left out.

| File | Guards |
|---|---|
| `test/run.js` | runs everything, and holds most checks of the world and of HTTP |
| `test/report.js` | what a run says: on GitHub every red check is a public annotation and is made again once alone |
| `test/far.js` | places, sleep, fair turns, the store, an old save |
| `test/spaces.js` | the common land and an inner world next to each other: the same people, nothing else in common |
| `test/door.js` | whoever may not be in an inner world does nothing there through their things either: these stand still, write to nobody who may not be there, and what happens inside pushes nothing out of the news of the common land |
| `test/public.js` | what is in the public package, what never is, its ceiling and that the world goes on while it is made |
| `test/drafts.js` | a refused move is kept, within ceilings, and is built later; next names what is not finished |
| `test/parcel.js` | the files of an inner world check themselves and build it again elsewhere; the last ten states of a thing stay in the bin |
| `test/sleep.js` | an inner world falls asleep and wakes the same, a thousand of them weigh next to nothing, a server that is killed loses nothing that was told as kept |
| `test/inside.js` | the way into an inner world and out: nobody in one place sees, hears or reaches what is in another, by the page or by an AI, and all of it stands there after the server was killed |
| `test/access.js` `test/entry.js` `test/story.js` `test/after.js` | who comes in, the way back, what stays after a stranger |
| `test/problems.js` `test/stake.js` | problems of people, coins on them |
| `test/prizes.js` `test/fields.js` `test/finds.js` `test/lead.js` | land for work, answers as things, the way to a problem |
| `test/jobs.js` `test/time.js` `test/long.js` `test/part.js` `test/solved.js` `test/standing.js` `test/workshop.js` `test/issues.js` | the one list of tasks, those for the time somebody has, the work that takes hours, its boards in the world, the robot that writes the issues |
| `test/found.js` `test/found-file.js` `test/found-jobs.js` `test/found-prize.js` | the way of a problem that a player found, its file, what it brings |
| `test/check-found.js` `test/keep-found.js` | the check of such a file on GitHub, the sheets of a keeper |
| `test/shape.js` | a JSON of a stranger with every trick inside |
| `test/house.js` `test/small.js` | two players are one house only by their pages, a small problem brings land |
| `test/cheat.js` | a group of cheaters with finds: they get less than one honest find brings |
| `test/greedy.js` | the greediest player there can be: collecting stays less than the smallest prize for new work |
| `test/doors.js` | every word of an AI has its row, for both doors |
| `test/many.js` | many people at one place: one picture for all, nothing private in it, nothing lost between two questions |
| `test/rows.js` | every kind of row on the disk has one file that writes and reads it; two files never give a class one name |
| `test/names.js` | words like `__proto__` in every place where a word is taken |
| `test/checks.js` | every judge with a good and a broken answer |
| `test/page.js` `test/window.js` `test/life.js` | page and chat of one player |
| `test/first.js` | the first minutes: what the page shows and says while somebody new comes in |
| `test/module.js` | no test: a file of the page in a made-up browser, with a clock and a memory of its own |
| `test/tell.js` `test/news.js` `test/mechanics.js` | faults, news, the map of the mechanics |
| `test/hands.js` | what a pilot brings from the simulator, a switch that presses a button of a thing, where a thing is aimed that one drives from behind |
| `test/fly.js` `test/cockpit.js` `test/land-end.js` `test/first-flight.js` `test/lap-gates.js` `test/trackway.js` `test/handed.js` `test/pilots.js` | flying; the cockpit in a made-up place with a made-up vehicle, and how one starts and what one hears where the place ends; where the first flight begins; the gates of a lap in words, and who has left it; what an AI hears about its track, and that its link stays; nobody flies without hands; the settings of a pilot |
| `test/settings.js` | what each number in the settings of a pilot does to the flight of the real simulator |
| `test/walls.js` | walls: which one falls first, and which one costs force |
| `test/race.js` `test/event.js` | the race track and its judge, races that players make |
| `test/bodies.js` | the laws of the vehicles against measured cars and boats, and that no step makes speed out of nothing |
| `test/own-copy.js` | a copy at home is shut for the network, an old Node is told in words |
| `test/guests.js` | every vehicle on every road: it gets round, its own start, its own table, the last word of the maker |
| `test/driver.js` | no checks: somebody who drives any vehicle on any road, for the others |
| `test/roam.js` | driving in the open: walls, steps, hills, water, gravity |
| `test/robots.js` | robots that learn: calm at first, better with every lap, never past the measured limit; the board and the order of a race |
| `test/links.js` | the head and the picture of a shared link, the readable page of a world, the button "Share" |
| `test/links-work.js` | the head and the picture of a link to a problem or a task, the languages of a picture, the card behind a link to an inner world |
| `test/can.js` | the limits, the ceiling of text, the sky, the page `can` with its examples, and the pass and the server of `starters/` |
| `test/town.js` | the plan of a town within its limits, and every form of a look inside its box |
| `test/splat.js`, `test/splat-files.js`, `test/splat-ask.js` | real places: links, heights, who may send them; reading a scene, broken files, walls, ground, levels; nothing is loaded before a yes, and never more than was said |
| `test/splat-page.js`, `test/client/splat-page.js` (with `test/splat-page.html`) | no check: one real place in a browser, to look at |
| `test/beyond.js` | worlds on servers of their owners: every trick with an address, seats, the pass, messages of the frame, our headers, the whole way over HTTP |
| `test/own-server.js` | no checks: a free port, the waiting for a server and for its disk (`freePort`, `answers`, `saved`), and a server of a check's own, with an old save, that can be killed and started anew |
| `test/models.js` | real models: the words of a move, who sees them, the courier, the question, and the reader with good, broken and spoiled files |
| `test/make-glb.js` | no checks: makes small .glb files. `node living/server/test/make-glb.js car.glb` writes one and says its sum |
| `test/ride.js` | things of players that somebody drives: the word `ride`, seats, no strength on the way, the way home |
| `test/creatures.js` | animals, cars, things in the sky |
| `test/roads.js` `test/streets.js` | nothing solid stands on a road: the Crater Ring, the streets of the cars and the paths of the animals. `node living/tools/roads.mjs <address>` asks the same of a running world |
| `test/stats.js` `test/owner.js` | the numbers, the page of the owner |
| `test/swallowed.js` | code that a remark in the middle of a line switches off |
| `test/load.js` | a crowd: 5,000 worlds; run by hand |
| `test/share.js` `test/times.json` | no tests: which of the four parts runs what, by the measured seconds |
| `test/groups.js` | no checks: the files that need a server, each with one of its own, four at a time in a part |
| `test/folder.js` | takes the throwaway repositories of the checks away; one that Windows still holds is no fault, a program left in it is |
| `test/people.js` | how many open pages, walkers, pilots and building AIs one server carries; run by hand |
| `test/clock.js` `test/table.js` | no tests: a server whose clock a test can put forward, a server with a worse table of known answers |

## Before you send a change

1. A test that is red without your change.
2. An AI works from what you changed (`play.md`, `rules.md`, tools, addresses, mechanics)? One entry at the top of `news.json`, then `node living/server/news.js --seal`.
3. A new thing goes into a file of its own, not into `server.js` or `world.js`. A new file gets a row in this map, and a file of the server its part in `living/tools/shape.json`.
4. Once `npm ci --ignore-scripts --prefix living/tools`; then `node living/tools/format.mjs`, `node living/tools/check.mjs commit`, and `node living/tools/check.mjs release` for all tests.
5. You only moved code? `node living/tools/same-answers.mjs <checkout before> <checkout after> <folder of a saved world>` shows that the game still says the same.
