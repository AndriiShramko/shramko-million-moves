# The map of the code

For people and their AIs who want to change the game itself. It covers `living/server` (the world) and `living/client` (the page). Read "Find your place" first: most changes need one row of it and nothing else.

- `world.js:make` means: the function `make` in the file `world.js`. Search the file for that name. Line numbers are not given, they move every day.
- Files stand without their folder. The page has files with the same names as the server; those are written `client/entry.js`.
- The code has one look and small files: `living/tools/format.mjs` and `living/tools/check-shape.mjs`, see the end.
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
| a new property of a thing (`look`, `speed`, `teeth`…) | `laws.js:norm` reads it, `world.js:def` sends it to the page, `client/shapes.js:shape` or `client/things.js:actor` draws it | `rules.md` tells the AI |
| what the program of a thing can see | `world.js:ask`; is it night there: `lands.js:dark` | `rules.md` |
| what the program of a thing can do | `world.js:once` | `rules.md` |
| a helper inside the cage (`dist`, `nearest`…) | `PRELUDE` in `cage-thread.js` | `rules.md` |
| walking, hitting, falling, healing | `world.js:act`, `world.js:route`, `world.js:hurt`, `world.js:mend`, `world.js:upkeep` | |
| what a player can order their person to do | `server.js:doit` checks it, `world.js:orders` does it | `play.md`, tool `do` in `doors/tools.js` |
| treasures | hide it: `world.js:hide`. Dig up the own one: `world.js:cash`. Somebody finds it: `world.js:dig`, carries it home: `world.js:arrive`. Its worth: `world.js:worth`. The circle around it: `near.js:hints` | `docs/mechanics.md`; both letters to the owner: see "a letter to one player" |
| the laws a player gives to their own world (who may build, how it feels, weather) | A law is a part of the code of a move and is kept with it. `lands.js:rules` reads it, `lands.js:relaw` picks the one in force, `lands.js:rule` gives it out, `lands.js:may` is asked everywhere, `lands.js:event` and `lands.js:obey` run what it wants to happen | `rules.md` |
| who gets which place, who is awake | `near.js:freePlot`, `near.js:drowse`, `near.js:stow` | `test/far.js` |
| floors, walls, water, levels | `cells.js` keeps them, `laws.js:plan` reads a move, `client/ground.js:paint` draws | |
| what the page hears | `view.js:frame` (moving things, events), `view.js:plot` (one place), `view.js:chart` (the big map), `view.js:face` (a person), `view.js:card` (a world in a list) | |
| something visible that happens | `world.js:ev` sends it, `client/show.js:happen` shows it | |
| a line in the news of the whole world | `world.js:news` sends it, `LINE` in `server.js` says it to an AI, `client/quiet.js:news` to a person | `client/lang/en.json` |
| a letter to one player ("somebody found your treasure") | `world.js:inbox` sends it with a type. The sentences for that type stand in three places: `MINE` in `server.js` (AI), `mine_<type>` in `client/lang/en.json` (person), `path.js:news` (AI, when the player comes back) | other uses of the type: search `'found'` in `path.js`, `kind.js` |
| a new word (tool) for the AI | what is said about it: `doors/tools.js`, in `TOOLS` for a connector and in `WORDS` for an address. What it does: `server.js:tool` for a connector and a branch in `server.js:route` for an address. Both, they are two doors to one thing. Then the sets in `server.js`: `READS` or `DEEDS` (without it this word never brings the news of the game), `QUIET` when it only looks something up | `play.md` or `rules.md`, `news.json` |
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
| how the world is drawn, camera, sound, weather (which weather it is: the laws of that world, `feel.weather` in `lands.js:rules`) | `client/frame.js:frame` (every picture), `client/live.js:refresh`, `client/ground.js:paint`, `client/ground.js:sheet`, `client/input.js:click`, `client/sound.js:notes`, `client/show.js:weather` | |
| flying | the flight `client/cockpit.js`, what flies or drives `client/garage.js`, `client/drone.js` and `client/roam.js`, where `client/place.js`, keys, fingers and sticks `client/hands.js`, the window before it `client/hangar.js`, what stands over the picture `client/instruments.js`; walls and the ground under a drone `client/solid.js` (also used by the server), slowing down before a wall `client/brake.js`; on the server `fly.js` (times of laps, coins caught in the air, others in the air), `track.js` (gates). These coins are points of the pilots, not money of the purse, and a finished lap pays nothing. The sentences: `flBtn`, `flHead` and the like in `client/lang/en.json`. More: [flying.md](flying.md), and before anything new is built, the cockpit paper of the flight | `docs/mechanics.md`, `test/fly.js` |
| radios, sticks, keys | what a radio says and when the motors may run `client/sticks.js`, how it is found `client/radio-find.js`, its setup `client/radio-wizard.js`, what others may ask of it `client/radio.js`, a DJI controller with a screen `client/radio-dji.js`, the sticks as a mouse for a window `client/sticks-menu.js`, the way in for goggles `client/goggles.js` | `docs/flying.md` |
| a setting of a pilot | what there is `client/pilot-list.js` and its limits `client/pilot-values.js`, the window `client/settings.js`, where it is kept `client/kept.js` and `pilots.js` | `test/pilots.js` |
| racing | the road and one step of a car `client/ribbon.js`, the common track `client/karting.js`, how it looks `client/arena.js`; the driver's side `client/race.js` with its parts `race-*.js`; the judge `race.js:tick`, `race.js:drive`, `race.js:lap`. More: [racing.md](racing.md) | the page and the judge run the same files; `test/race.js` |
| a race that a player makes (`race` in a move) | `event.js:read` fits it into limits, `client/course.js:build` makes the road of it, `client/stage.js` draws it, `client/starts.js` says when it begins; ready ones in `patterns/` | `rules.md`, `test/event.js` |
| a new vehicle | `client/rides.js` (numbers and limits), a line in `client/garage.js:MAKERS` and one in `client/hulls.js:HULLS`, its two sentences `fl_name` and `fl_nameP` | `docs/cockpit.md`, `docs/racing.md`; `test/cockpit.js` sits down in it |
| animals, cars, things in the sky | one small file for each kind in `life/`, checked by `check-life.js`; where each one is `client/ways.js`, how it looks `client/life.js`, what somebody does to it `beings.js:act` | [add-an-animal.md](add-an-animal.md), `test/creatures.js` |
| the numbers about the game and the page of its owner | what is counted `stats.js`, the page `report.js`, who gets in `owner.js` | sums of days only, no name of a player; `test/stats.js`, `test/owner.js` |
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
| `doors/tools.js` | the words of an AI as data: tools of the connector, words of an address, the first instructions | desk |

**The world: what happens**

| File | What it does | needs |
|---|---|---|
| `world.js` | the class `World`: players, moves, things, one step, fights, treasures, building | laws track bin cage, and the five below |
| `cells.js` | the ground: places, floors, walls, water, kept only where something is built | laws |
| `beings.js` | animals, cars and things in the sky: what somebody does to one of them. Where they are follows from the clock (`client/ways.js`), nothing is kept | laws cells problems check-life |
| `near.js` | who is where, who is awake, search, memory of things | laws cells client/karting.js |
| `lands.js` | the laws of a place: who may build, hit, take; the program `rules.on` | laws cells |
| `view.js` | what one page gets: only what is around it | laws cells event |
| `fields.js` | a world of more than one place: whose land it is, where the next field lies; also what the AI hears about it (`Ground`) | laws cells prizes |
| `laws.js` | limits, prices, reading of what a player wrote into plain safe data | track event |
| `track.js` | gates in the air: from a short line in a move to boxes | laws |
| `cage.js`, `cage-thread.js` | the only place where code of players runs: one worker thread, QuickJS, limits of time and memory | |
| `photo.js` | a PNG of a part of the world for an AI, without a graphics card | laws client/course.js client/ribbon.js |
| `fly.js` | flights: tracks, times of laps, points for coins in the air, who is in the air | laws cells client/solid.js client/karting.js |
| `event.js` | the word `race` of a move: what is too much is made to fit, what can not work stays as a draft with its reason | client/course.js client/ribbon.js client/rides.js client/starts.js |
| `vehicle.js` | the word `ride` of a thing: how it drives, who may, its two buttons; what is too much is made to fit | client/rides.js client/roam.js |
| `race.js` | the judge of all races: the page says what was pressed, the same car is driven here once more | laws event, and of the page course karting ribbon solid |
| `ride.js` | a thing of a player that somebody drives: who may sit down, where it is, what its program hears, its way home. Not connected yet, it waits for the cockpit | vehicle.js |
| `pilots.js` | the settings of a pilot, one small plain object for each player | |

`cells.js` stands alone. `near.js`, `lands.js`, `view.js` and `Fields` of `fields.js` are methods of `World` in files of their own: inside them `this` is the world, so they see and change everything `world.js` has. `beings.js` is a class of its own that stands on the world as `W.beings`.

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
| `stats.js` | sums of days: how many people came, played, came back; no name, no address | |
| `report.js`, `owner.js`, `qr.js` | the page of the owner of the game under `/admin/`: the numbers, who gets in, the link as a picture for the phone | stats inbox tell |
| `shelf.js` | files that strangers fill, never larger than a limit | |
| `store.js` | the save on the disk | |

**Run by hand or by CI:** `check-library.js`, `check-problems.js`, `check-life.js` (pull requests with files of strangers), `inbox.js` (what players told us), `node news.js --seal`, `node owner.js link` (through `deploy/owner.sh`).
**Data:** `play.md`, `rules.md`, `known.json`, `font.json`, `facts/`, and ready races for every AI to change: `patterns/boat-race.js`, `patterns/star-race.js`, `patterns/tower-climb.js`.

## The page, file by file

Modules of the browser, sent as they are, without a build. A file says with `import` what it needs, so their order means nothing. `client/index.html` starts `client/tell.js` and `client/main.js` and names all others in `modulepreload`, or they would come one round after another; `test/page.js` holds that list complete. On `window` stand only things of others (`THREE`, `GSFPV`, `MMStat` of the main site) and `__mm`, a handle for checks from outside.

| File | Exports | What it does |
|---|---|---|
| `client/tell.js` | `join`, `report`, `speak` | first and without any import, so that it sees faults of all others; "Something wrong or missing?" |
| `client/main.js` | | the start: which language, the words, then `client/app.js` |
| `client/words.js` | `WORDS`, `build` | every word of the page in the language of the person |
| `client/three.js`, `client/three.min.js` | `THREE` | three.js r128, not ours; the first file takes it from `window` |
| `client/texts.js` | `layout` and others | which words may stand over the world; pure, tested without a browser |
| `client/cards.js` | `cards` | facts in, card out; pure |
| `client/problems.js` | `cards`, `page` and others | problems of people: list, card, steps |
| `client/quiet.js` | `QUIET` | puts words, cards, news and the bar on the screen |
| `client/entry.js` | `MMEntry` | coming in, coming back, who is connected, what changed |
| `client/ribbon.js` | the road | a road through the air and how a car drives on it; the server uses the same file |
| `client/karting.js` | the ring | the Crater Ring: its road, its coins, its earth (the only ground of the game that is not flat); the server uses the same file |
| `client/solid.js` | the boxes | walls and ground for a drone; the server uses the same file |
| `client/brake.js` | the brake | who flies with keys or fingers slows down before a wall and before earth that rises like one |
| `client/radio.js` | `R` | every radio or gamepad: what others may ask; loaded with the simulator |
| `client/sticks.js`, `client/radio-find.js`, `client/radio-wizard.js`, `client/radio-dji.js` | `step`, `heard`; `again`, `cable`; `setup`, `draw`; `MMRadioDji` | the sticks in flight; a radio is found, learned; a DJI controller with a screen |
| `client/kept.js`, `client/pilot.js` | `MMKept`, `MMPilot` | where the settings of a pilot live, what they are |
| `client/pilot-list.js`, `client/pilot-values.js`, `client/pilot-line.js` | `GROUPS`, `values`, `lines` | the list of the settings; one setting and its limits; a profile as one line of text |
| `client/settings.js`, `client/settings-feel.js`, `client/settings-hands.js` | `show`; `rates`, `pid`; `hands`, `keys` | the window for them: groups and search; the curves; channels, switches and keys |
| `client/sticks-menu.js`, `client/goggles.js` | `MMSticksMenu`, `MMGoggles` | the sticks as a mouse; the way in for a pilot with goggles on |
| `client/horizon.js` | `MMHorizon` | how far one sees from high up |
| `client/fly.js` | `MMFly` | the door to the flight: the page gives it what it needs and gets what others may ask |
| `client/seat.js` | `seat`, `app`, small tools | who sits in the cockpit, where he is; it knows none of the files below |
| `client/engine.js` | `load`, `G`, `P`, `R` | loads `client/gsfpv.js` (the simulator, built by `living/tools/gsfpv/build.mjs`, never edited by hand), the settings and the radio, only when somebody flies |
| `client/cockpit.js` | `enter`, `take`, `frame`, `pause`, `land` and others | the flight and the drive from the seat: getting in, crash and way back, pause, getting out, every picture. It knows no place and no vehicle ([cockpit.md](cockpit.md)) |
| `client/place.js`, `client/spot.js`, `client/nature.js` | `LAND`; `free`, `gateFront`, `view`; `read`, `over`, `thin` | the common land as a place; where there is room to start; gravity, air and wind of a place |
| `client/garage.js`, `client/drone.js` | `MAKERS`, `choose`; `make`, `mark` | what one may sit in and what is chosen; the drone: how it is made, flies, breaks and gets stuck |
| `client/hulls.js`, `client/motor.js` | `HULLS`, `spin`; `hum` | how a vehicle looks from outside; how the own one sounds |
| `client/hands.js` | `hands`, `acts`, `lock`, `thumb` | keys, mouse, fingers and sticks become the same numbers |
| `client/hangar.js`, `client/instruments.js`, `client/tips.js` | `open`, `draw`, `invited`; `cfg`, `dress`, `hud`, `drive` and others; `tip` | the window before a flight; what stands over the picture; the one line of advice |
| `client/air.js`, `client/pilots.js` | `net`, `pts`; `others`, `call`, `live` and others | what the server hears and says; the others in the air |
| `client/coins.js`, `client/laps.js` | `coins`, `paint`; `gates`, `tracks`, `next` | coins in the air; tracks, gates and the lap |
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
| `client/race-others.js`, `client/race-view.js`, `client/race-sound.js` | `others`, `camera`, `hum` | the other drivers; camera, ghost, how much a slow computer draws; the engine |
| `client/race-hud.js`, `client/race-windows.js`, `client/race-start.js` | `hud`, `end`, `sit` | instruments and map; pause and end; the button over a start |
| `client/roam.js` | `make` | driving in the open: car, off-road car, boat, ship, submarine as one vehicle of [cockpit.md](cockpit.md) |
| `client/ways.js` | `make` | where the animals and cars are at a moment; the server uses the same file |
| `client/life.js` | `MMLife` | draws them, and what a tap on one does |
| `client/npc.js` | `MMNpc` | the sentences of the characters of the game in the language of the page |
| `client/state.js` | `here` and others | what the parts below share: the world as the server told it, and where this page stands in it |
| `client/net.js` | `get`, `post`, `order` | what goes to the server and comes back |
| `client/scene.js`, `client/shapes.js` | `scene`, `cam`, `shape` and others | canvas, camera, sun; a look from the server becomes boxes |
| `client/ground.js` | `paint`, `raise`, `plant` and others | grass, roads, floors, walls, water, stairs, trees |
| `client/things.js`, `client/rings.js` | `actor`, `stills`, `rings` and others | moving and still things; circles, chests, the flowers for a thank-you |
| `client/plots.js`, `client/live.js` | `fit`, `build`, `poll` and others | places come and go with the look; the server is asked again and again |
| `client/me.js` | `mine`, `hud`, `told` | the person of this page: letters, treasure |
| `client/show.js`, `client/sound.js` | `happen`, `burst`, `notes` and others | what happens is seen and heard |
| `client/eye.js`, `client/input.js`, `client/under.js` | `look`, `level`, `flag`, `under` and others | where one looks; click, finger, wheel, keys; the thing that the finger is on |
| `client/windows.js`, `client/worlds.js`, `client/give.js` | `alone`, `toast`, `worlds`, `givePage` and others | one window at a time; the worlds of others; the page of a gift |
| `client/frame.js` | `frame` | every picture: light, things on their way, camera |
| `client/app.js` | | puts the parts together and starts them |

Styles: `client/app.css`, `client/entry.css`, `client/fly.css`, `client/race.css`, `client/goggles.css`. The page decides nothing. It draws what the server says and sends where somebody clicked.

## Around the game

| Folder | What it is |
|---|---|
| `site/` | the page with the first words, in four languages (`site/content/`), and the texts for AIs. `site/content/facts.json` says what is true about the game, each fact with its day and its proof in the code |
| `api/` | a small Python server for the site; the world does not need it |
| `library/`, `problems/` | files of players and people, sent as pull requests, checked by `check-library.js` and `check-problems.js` |
| `life/` | animals, cars and things in the sky, one small file of data for each kind, sent as pull requests |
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

**The page** asks `/api/world/live?since=…&x&z&r` again 0.38 s after every answer, every 4 s when nobody looks at it (`client/live.js:poll`). The answer has moving things, events, and version numbers of the places around. Only when a number is new it asks `/api/world/map` for that place, and `/api/world/defs` for shapes it has not seen.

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
| `t:` `f:` `w:` | times of laps, points of pilots, how many flights another program opened | `fly.js` |
| `race:<road>` | the best times on a road | `race.js` |
| `s:<id>` | the settings of a pilot | `pilots.js` |
| `i:` | invitations that wait for a chat | `access.js` through `server.js` |
| `tasks` `words` `news` `problems` | answers to tasks, translations, news of the game, the counter of problems | `server.js`, `problems.js` |

Files beside it: `moves.jsonl` (every move ever made, open at `/api/world/export`), `admin.json` (the keepers write, `server.js:admin` reads it every 3 seconds), `wishes.jsonl`, `notes.jsonl`, `faults.json` (what players and pages told), `picks.json`, `finds.json` (which answers stand where), `prizes.json` (the keepers write it: which new answer is right), `problems.json`, `problems.jsonl`, and lists for the keepers: `prizes-waiting.json`, `claims.jsonl`, `candidates.jsonl`, `records.jsonl`, `asks.jsonl`. The numbers: `stats.json` (one row for a day), `stats-day.json` (today), `stats-before.json` (the copy of before), and the folder `owner/` with fingerprints of who may open `/admin/`. `world.json` is the save of an older version, read only when there is no `world.jsonl`.

Never kept: places and life of things, who is awake, guests, limits. After a start everything is built again from the moves and begins where the move says.

**A new field of a player** is saved by itself when it is on the player and not in the list of exceptions in `playerRow`. Without `mark(p)` (`server.js`) after a change it is written only with the next change of that player.

## Start and stop

`server.js:main` → the cage → `server.js:load` (reads the store, players, then moves, then memory, then the villagers of `living/seed/`) → `server.js:begin` (fame, library, path, tell, desk, problems, flights, races, animals, numbers) → clocks: step 0.2 s, villagers and leaving guests 3 s, save 5 s, fame and numbers 10 s, fame anew 60 s. On SIGTERM it writes everything and closes. A move that does not start is kept and tried again next time.

## Wires you do not see

These are the places where a change in one file breaks another without a word:

- `World` calls out through fields that somebody sets later: `keep`, `lose`, `newer`, `reline`, `luck`, `slept`, `slip`, `kind`, `owner`. Set in `server.js:load`, `server.js:begin`, `kind.js`, `acts.js`. `W.news` is replaced in `begin` so that fame and kindness hear it.
- `news.js:texts` takes a fingerprint of what the AIs work from: `play.md`, `rules.md`, the data in `doors/tools.js`, the words of the library, `docs/mechanics.md`.
- `docs/mechanics.md` and `site/content/facts.json` quote pieces of the code with the name of the file. Move or rewrite such a line and `test/mechanics.js` or `site/tools/check-facts.mjs` turns red. **One part stays silent:** the list `cannot` in the facts holds until certain words appear in a certain file. Move that code to another file and nobody notices when the sentence stops being true.
- Tests read the text of files too: `test/run.js`, `test/life.js`, `test/news.js`, `test/tell.js`, `test/fly.js` look for words and patterns in `client/*.js` and `server.js`.
- `.github/workflows/ci.yml` takes the three checks of what strangers give from the main branch, with the whole folders `living/server` and `living/client`. If one of them needs a file outside of these two, the check of every pull request turns red.
- Ten files of the page run on the server too: `client/solid.js`, `client/nature.js`, `client/karting.js`, `client/ribbon.js`, `client/rides.js`, `client/roam.js`, `client/course.js`, `client/starts.js`, `client/ways.js` and, in tests, `client/brake.js`. No `window` and no `THREE` in them. The server takes them with `require`, which reads modules since Node 20.19; `client/package.json` tells it that they are modules. Even `laws.js` needs four of them, through `event.js`.
- **The earth of the Crater Ring** goes down to 27 m below zero. `client/solid.js` knows it (`earth`, `slope`, and `hill` for the brake), and `near.js`, `world.js` and `client/ways.js` leave its sixteen places alone (`client/karting.js:kept`).
- Lines are long here. A remark with `//` in the middle of one switches off all that stands behind it; `test/swallowed.js` looks for that.
- `deploy/world.sh` lays out folders by name; it parses every file of the server, in folders too.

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
| `test/first.js` | the first minutes: what the page shows and says while somebody new comes in |
| `test/module.js` | no test: a file of the page in a made-up browser, with a clock and a memory of its own |
| `test/tell.js` `test/news.js` `test/mechanics.js` | faults, news, the map of the mechanics |
| `test/fly.js` `test/cockpit.js` `test/pilots.js` | flying; the cockpit in a made-up place with a made-up vehicle; the settings of a pilot |
| `test/race.js` `test/event.js` | the race track and its judge, races that players make |
| `test/roam.js` | driving in the open: walls, steps, hills, water, gravity |
| `test/ride.js` | things of players that somebody drives: the word `ride`, seats, no strength on the way, the way home |
| `test/creatures.js` | animals, cars, things in the sky |
| `test/stats.js` `test/owner.js` | the numbers, the page of the owner |
| `test/swallowed.js` | code that a remark in the middle of a line switches off |
| `test/load.js` | a crowd: 5,000 worlds; run by hand |
| `test/clock.js` `test/table.js` | no tests: a server whose clock a test can put forward, a server with a worse table of known answers |

## Before you send a change

1. A test that is red without your change.
2. An AI works from what you changed (`play.md`, `rules.md`, tools, addresses, mechanics)? One entry at the top of `news.json`, then `node living/server/news.js --seal`.
3. A new thing goes into a file of its own, not into `server.js` or `world.js`. A new file gets a row in this map, and a file of the server its part in `living/tools/shape.json`.
4. Once `npm ci --ignore-scripts --prefix living/tools`; then `node living/tools/format.mjs`, `npm run check --prefix living/tools` (look, map, shape), and all tests.
5. You only moved code? `node living/tools/same-answers.mjs <checkout before> <checkout after> <folder of a saved world>` shows that the game still says the same.
