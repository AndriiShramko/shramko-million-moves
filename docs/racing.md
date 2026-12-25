# Racing: the common track, races of players, and how to add a vehicle

Cars, boats, space ships and submarines are driven on the page of the world, with keys, fingers, a gamepad or the radio of a real drone. No account and no AI are needed to drive. The Crater Ring belongs to everybody; every player can have races of their own, made by their AI with the word `race` in a move (`living/server/rules.md`, "A race").

## Who does what

| File | What it does |
|---|---|
| `living/client/ribbon.js` | The road as a ribbon and one step of a vehicle on it. The page and the judge run the same code |
| `living/client/karting.js` | The Crater Ring: its road, what is drawn there, where the coins hang |
| `living/client/rides.js` | The kinds of vehicles, the numbers an AI may change and how far, their looks, and who may come on whose road (`guests`) |
| `living/client/bodies.js` with `wheels.js`, `afloat.js`, `glide.js` | How they move: [vehicles.md](vehicles.md) |
| `living/client/race-guest.js`, `stage-guest.js` | Another vehicle than that of the maker: the buttons over the start, its water or its planks |
| `living/client/course.js` | Builds the road of a race out of the points of a player: bends, floors, coins, time of a round |
| `living/client/stage.js` | Draws the races of players; its road, its channel and its rings are `stage-road.js`, `stage-water.js` and `stage-space.js` |
| `living/client/crafts.js` | How a vehicle looks and leans; the cars are `karts.js` |
| `living/client/race.js` | The driver's side, put together out of `race-*.js`: hands, driving, the others, the talk with the judge, camera, instruments, windows |
| `living/server/event.js` | Reads the word `race`: limits, what waits as a draft and why, when it starts, who may come |
| `living/server/race.js` | The judge of all races |
| `living/client/robots.js` | How a robot drives: how good it is in which lap, its small mistakes, the limit it never passes |
| `living/client/standing.js`, `board.js`, `race-rank.js` | Who is where and how many seconds behind; the board that shows it, the same for any competition; its rows in a race. `laps-rank.js` with `living/server/lapboard.js` gives it the laps flown with a drone |
| `living/client/starts.js` | When the common start is: every day or week at an hour of the clocks where its maker lives, every so many minutes, or once. The page and the judge read the same file |
| `living/server/patterns/` | Ready races for every AI to take and change: `boat-race`, `star-race`, `tower-climb`, `snow-rally`; and ready things to drive in the open: `yacht`, `dragon`, `moon-drone` |

## The judge

The page tells only what was pressed. The server drives the same vehicle over the same road once more, and places, times and coins come from there. So nobody can claim a time, a tool can only drive well.

## The board

Everybody who takes part has a row: place, name, seconds behind the first one, lap, last lap. A row moves the moment somebody passes. The seconds are measured where the first one passed the same point, so they say how long ago, not how far. Whoever is home stands there with the whole time, and what the judge says at the end is final. More people than there is room for: the first three and those around you stay, the rest comes by scrolling. A new competition brings only its rows (`board.show([{ key, name, me, cells }, ...])`).

## Every track for every vehicle

- A road is open to every kind that can move there (`guests` in `rides.js`): car, off-road car, boat and drone share a road or a channel; space ship, submarine and drone share a tunnel of rings. The road stays the road of its maker. A boat brings its water along, wheels get planks over a channel or over a hole that they could not jump.
- Each kind has its own start, its own robots and its own table of best times. Everybody on the road sees everybody, whatever they sit in.
- The maker may narrow it with `also: ['boat']` or `also: false`. Without a word all may come.
- One chooses over the start, in the pause and at the end. A link may choose too: `/world/?race=g12&ride=boat`.
- A track that is only a line of gates (the word `track`) is open to all in free driving. What drives or swims passes under the gates, a ship and a submarine go through them. There the page says where it is, as it does for drones; the server counts the gates and takes away a lap that was faster than the engine (`server/fly.js:hurried`). Things of players drive there too, in a table of own builds.

## Robots

A robot is computed, never sent: every page and the judge get the same one out of the clock, the number of the start and how good the people of this start are. Nobody can lose its trace, and the server has no work with it.

- It begins `BELOW` under the people of its start, never under `LEAST`, so a beginner can pass all of them and win.
- With every lap it closes most of what is missing to its limit (`LEARN`), and makes fewer mistakes: too wide in a bend, too late on the brake.
- `LIMIT` is measured, not guessed: the best lap that the vehicle can do when its driver sees everything as late as a person does (0.2 seconds) and has hands as slow as a person. `test/robots.js` drives that lap again and compares.
- Races without laps grow the same way with the time, and in a race for coins a robot collects as many as it drives by.

## A race of a player

- It is data: points of a road, a vehicle, laps, coins, robots, a start time, who may come. No code of a player runs in it.
- What is too much is made to fit, and the answer to `make` says what changed. What cannot work stays in the move as a draft with its reason; nothing is lost.
- The address `/world/?race=g12` stays the same while the race is changed.
- The best times belong to exactly this road and vehicle. Another road begins a new table; the old road brings the old times back.
- Its coins are bronze only and count under the same ceiling of a day as all others: an own race is for fun, not for getting rich.

## Add a vehicle

1. A new kind in `RIDES` of `living/client/rides.js`: how it moves (one of the ways that are there: on a road, on water, in the air), its law and its numbers, those of a real one with its source in [vehicles.md](vehicles.md). Its place in `MIX` says on whose road it may come. Its boxes in `HULL` of `living/client/crafts.js`.
2. Its name in `living/client/lang/en.json` and the other languages (`raSit_<kind>`).
3. In `living/server`: `node test/run.js "events:"`, `"guests:"` and `"bodies:"`. Every kind is driven around every road there, on the page and by the judge, and both must agree to the last step.
4. One line in the section "A race" of `living/server/rules.md`, so that every AI knows it.

## A first pull request

One evening, one file, and nothing can break:

- **A race for the Library.** Copy `living/server/patterns/snow-rally.js`, lead the road another way, choose the ground and the vehicle, build one thing beside it. `node test/run.js "events: the patterns"` rides it with every vehicle and says what does not fit.
- **A vehicle** that is missing: a hovercraft, a tractor, a jet ski. The five steps are above.
