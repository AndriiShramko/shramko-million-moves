# The cockpit: one way to fly and drive, in every place, with every vehicle

**Built (25 December 2026):** the cockpit of sections 1 to 3, the common land as a place, the drone as a vehicle, and car, off-road car, boat, ship and submarine as five more (`client/roam.js`). The same day came getting into a thing that a player made, the inner world of a player as a second place, and a list of pilots for each place on the server (section 4). The race keeps a seat of its own, for the reason in [decisions.md](decisions.md), and shares the hands with it. Whoever builds a place (the common land, a race track, an inner world) answers section 1, whoever builds a vehicle answers section 2, and nobody writes a second cockpit. What an inner world answers is described in full in `docs/inner-worlds.md`, with the same names.

**A new place** is an object with the answers of section 1, given to `F.enter(place)`; `F.enter()` leads back to the common land. **A new vehicle** is one more line in `MAKERS` of `client/garage.js` and one in `HULLS` of `client/hulls.js`. `test/cockpit.js` sits down in both and tells what is missing.

**What it is.** The cockpit is everything around a vehicle: the choice of the vehicle, the radio (`MMRadio`), keys, gamepad, thumbs, the settings of the pilot (`MMPilot`, `MMKept`), camera, instruments, crash and way back, the others around, pause and the way out. It does not know where it is and what it drives. It has one **place** and one **vehicle** and asks both the same questions everywhere. A new place or a new vehicle never changes the cockpit; if it has to, this paper is wrong and is changed first.

## 1. The place
A plain object of the page. Every answer is there at once, without waiting for the network. `null` means "nothing special here".

| Name | Answer | Used for |
|---|---|---|
| `id` | `''` the common land, `'p12'` an inner world | sent with every message to the server; a lap belongs to it |
| `name` | what the person reads, or `''` | the line at the start |
| `size` | `{ x0, z0, x1, z1, low, high }`, never `null` | soft edge, soft lid and the deepest a submarine may go: one is led back, never stopped in the air. What a link says is cut to it, and whoever starts near it looks into the place: behind it stands no wall, so there one would see farthest |
| `roads` | `true`: streets run between the plots here and are drawn far away too. Missing: none | the line between the ground and the sky, from high up |
| `soil` | `[r, g, b]`, the colour of the land far away; `null`: the grass of the common land | the ground up to the horizon |
| `start(kind)` | `{ x, z }` for `air`, `ground`, `water`, `space`, never `null`: the point beside which room is looked for; `turn` when one should look a certain way, `y` when one starts high up. Without water `water` is the same as `ground` | the first second, and the way back when no good place is remembered |
| `solid` | an `MMSolid.Space` | the flight model, the brake before walls, the wheels, the camera |
| `ground(x, z)` | height of the firm ground | wheels, height over ground (never `y` itself), sinking gently |
| `hill(x, y, z)` | `{ d, x, y, z }`: how far the ground is and which way is out of it. A place with flat ground does not have it. The common land answers only in the crater of the race track. What is steep ahead comes before the ground right below | the brake: without it a hill is no wall for it |
| `water(x, z)` | height of the surface, or `null` | what swims lies on it; a drone that falls in is a crash |
| `nature` | `{ gravity, air, wind, from, gust }`, each or all missing | section 3 |
| `light` | `day` or `night` | lamps, instruments |
| `may(kind)` | `true`, `'friends'` or `'nobody'` | the button is there but says who may. Asked with every message: whoever may no longer is set down at once and stands there on foot |
| `stamp` | changes when any answer changed | read again only then |
| `ready(x, z)` | is everything solid around here loaded? An inner world comes in one piece, so one yes or no | nobody starts inside a wall that has not come yet |
| `near(x, z, now, wait)` | load around this point; does nothing in an inner world. Asked for every picture, so it takes a few milliseconds and no more; `wait` is true while somebody stands before the start and nothing moves yet | the pilot moves faster than a walker |
| `play()` | `{ tracks, coins }` of this place. The list comes from the place, `server/fly.js` judges it, the same for all. In an inner world `coins` is always empty: its owner chooses the walls and the gravity | gates, laps, coins |
| `leave(at)` | one stands on foot at `at`, or at the start when there is no room; when the place does not answer, on the common land where one came from | the way out always works |

`play().coins(k)` gives the middle of the heap that the server calls `k`, `{ x, z }`, or `null`.

## 2. The vehicle
| Name | Answer |
|---|---|
| `kind` | `air`, `ground`, `water`, `space` |
| `make(numbers, place)` | a new one, or `null` when there is none for these numbers. The nature of the place is already in it |
| `mark(place, numbers)` | beside `make`: a text that changes when it has to be made anew, because the pilot or the place changed something. Read at every start, never in the air |
| `put(x, y, z, turn, left)` | stands there, whole, at rest; `left` is how much of its battery is left, only a drone asks for it; `turn` in degrees, 0 is north (-z), 90 is east. It gives back `at`: what drives may stand somewhat beside the point |
| `step(hands, dt, now)` | moves; `hands` below; `dt` in seconds, up to a quarter of one after a slow picture; `now` the clock of the page in milliseconds. It gives back `at` |
| `still(now)`, `hear(channels, t)` | only what has a clock of its own: a picture of the pause, in which no time goes by; what the sticks of a radio said at the time `t`, between two pictures. The drone has both. Missing: the pictures are its clock |
| `at` | `{ x, y, z, q, v, yaw }`: where, how it is turned (w x y z), how fast, and its direction in radians. Read by camera, instruments, network |
| `eye` | `fov` its width in degrees; `back`, `up`, `look`: how far behind and over the vehicle the view from outside stands, and how high over it that view looks. With only these it is always seen from outside. A seat to look out from: `high` over the middle, and `q` with `tilt` (the eye is fixed to the vehicle) or `turn`, up, side, roll in degrees (the pilot turns it). `p` and `o`: where the picture shows the vehicle, when that is not `at` |
| `aim(dx, dy)` | the mouse or a finger looks around. Missing: it can not |
| `state` | `'ok'`, `'off'` (motors not running), `'stuck'` (it gets out by no hands, so it is brought back; who only stands before a wall is not), `'broken'` |
| `on`, `turns`, `charge` | do the motors run, how hard do they work (0 to 1, for the sound), how full is the battery (0 to 1). Each may be missing: they run, the speed is heard, no battery is shown |
| `body` | `{ r, step }`: half its width and how high a step it drives up, in metres. Where it starts there is a way of this width. Missing: it goes through the air and needs none |
| `most` | the fastest it can ever be: the server believes no more |
| `fits` | which groups of the settings of the pilot mean something here (`rates` for a drone, not for a boat). The others are not shown, never changed |
| `look`, `sound` | `{ ride, … }`, which `client/hulls.js` turns into boxes, and the tone of the motors in hertz |
| `scale` | how much larger than real it is drawn. Missing: as large as it is |
| `pays` | `false`: free driving, in which one wins no coins. Missing: one does; the server decides it by itself from the name of the vehicle. Laps through gates count in everything, each kind has a table of its own (`server/fly.js:side`); what drives or swims passes under a gate, so for it only the way across counts (`flat`) |
| `acts` | the names of its two free actions (`a` and `b` below), or none |

**Hands** are numbers from -1 to 1 and nothing else: `{ forward, strafe, turn, lift, slide, hold, a, b }`, the same from keys, thumbs, gamepad and radio. `slide` is the hand brake, 0 to 1; `hold` says that the program of the thing holds it where it is, so it only turns; `a` and `b` belong to the vehicle, or to the program of a thing that a player made. No name or number of a device, only for the person who sits in it.
Only a drone flown with a radio gets something else, the raw channels (`{ raw }`: roll, pitch, throttle, yaw, arm, mode), because rates and modes are its work. What is a drone the cockpit sees by `sim`, the simulator inside it; `par`, `easy`, `arm`, `low`, `wallAt`, `roofAt`, `hill` and `waits` are for the checks from outside and for the advice to a drone (`client/tips.js`), no other vehicle has them.

A remote with a wheel and a trigger gives the same numbers, so a vehicle never asks which remote it is (`docs/flying.md`, "One remote for everything"). How a radio drives what is no drone. A car answers in the open as on the race track, so both read the sticks with one function (`sticks` in `client/ribbon.js`):

| Stick | car, off-road, boat | ship, submarine |
|---|---|---|
| pitch | gas, brake, back | forward, back |
| roll | steer | sideways |
| yaw | steer too, both add up. With both sticks at the side it is the hand brake | turn |
| throttle | gas too, for hands that know only that; at the bottom no gas, so nothing starts by itself | up and down around the middle, 15 % in the middle do nothing: this stick does not spring back |
| arm switch | nothing. Motors run when one sits in it, and only a drone waits for the switch | the same |

## 3. Nature belongs to the place, the settings to the pilot
`numbers for the model = settings of the pilot, then nature of the place on top`. Nature is put on top of a copy when one gets in and after every new start. **Nothing is ever written into the settings**, so at home everything is as before. What the place decides is shown at the instruments ("gravity here: 1.6") and is grey in the settings with the same sentence. A change while somebody is in the air holds from the next start on. Nature is part of the mark of a track: another nature, another table.
One function reads nature (limits of `inner-worlds.md`), on the server and once more on the page before the model sees it.

## 4. Others, and what the server keeps
- One list of pilots for each place, kept by `server/fly.js`; every message carries `w`, the id of the place. It asks the space for `size`, `may`, `nature`, `water`, `solid`, `play`.
- One line for each vehicle on the wire: number, kind (or the number of the thing, when it is a thing of a player), place, turn, speed, on or off. Boats and cars in the open travel in the same list as drones, so everybody sees everybody with one question.
- How often one writes: every 100 ms, from 40 pilots in all places together every 200, from 80 every 400. The server says it in its answer.
- What swims brings its own water along: a boat draws a disc of water under itself and floats at the higher one of `ground` and `water`, a submarine goes in a drop of water. So a boat drives everywhere from the first second, also in an empty world. The disc is a picture of the page, the server keeps no lake.
- Speed: `most` of the vehicle, never above the 75 m/s the server believes today.
- Seats: one person, one vehicle. Getting out, another place, a lost radio or a closed page stop the motors. Nobody seats, locks in or pushes somebody.

**A thing of a player as a vehicle** (`ride` in a move, `server/vehicle.js` reads it, `server/ride.js` keeps the seat):
- The page asks before it sits down (`/api/world/fly/go` with the number of the thing); the answer is the exact place where it stands, or one word why not: `gone`, `taken`, `broken`, `nobody`, `friends`, `shut`, `busy`, `many`, `often`. The page says it as a sentence, `flSeat…` in `lang/`.
- The thing stays one thing. While it is driven the server takes it off the ground (`Ride.lift`): it has no strength and is no wall. Its number travels with the driver, so every page moves the picture that it has already (`client/frame.js`, `led` in `client/hulls.js`) and draws no second one.
- The body that hits walls is the box of its look, at most 4 by 5 by 8 metres, else a castle would fit into no street. The server asks nothing about walls while somebody drives: a page that lies can drive through a house, and it wins nothing by it, because a driven thing pays no coins, has no strength and may not stop on closed land.
- Its program hears the hands as numbers from -1 to 1 and how often a button was pressed (`w.driver`), never the name or the kind of the device. What it answers about height and turn waits until it is home.
- No line on the disk says that it was driven. After a restart everything stands in its own place.

**The ground, the same for model, wheels, picture and server.** One height for each corner of a square metre; each square is two triangles, always cut from (0, 0) to (1, 1); two neighbouring corners differ by 0.7 m at most, steeper is a wall and comes as boxes.

## 5. Why it is so
- **Heights are enough, the flight model needs no slopes.** One height for each corner of a square metre. Tried on eight lands, 45 seconds each, with a small and a five inch drone: the distance to the ground as height times the cosine of the slope right below sees at most 0.34 m too far at the foot of a hill, no drone was ever under the ground, and the exact distance costs nine times as much for the same flights.
- **The brake has to ask for hills.** It leaves the ground out of the walls, for on flat ground one flies along it. With keys straight at a slope of 30 or 45 degrees 6 of 32 flights crashed, with the question `hill` none. In the crater of the race track, whose cliffs are earth and no boxes, 18 of 224 flights crashed without it; with `hill` none, as long as it names a cliff ahead before the road right below; the nearest earth alone still lets 14 crash. On flat ground nothing changes, because there `hill` answers `null`. `client/solid.js:hill` answers for the common land and for every place that gives its space a `ground`, and `test/fly.js` flies it.
- **What is below or beside the vehicle is no roof.** On 25 December 2026 the brake took the ground under a drone that had landed for a ceiling, and it could not rise again. Whoever asks for the room above leaves out what he touches from above or from the side.
- **Small gravity needs patience, not other motors.** Motors only push up, what brakes a climb is the weight. A drone that climbed for three seconds at 1.62 and is let go rises on, swings back and hangs still after 10 to 14 seconds; at 4 after two, at 9.81 and 25 at once. All four drones, tried on 25 December 2026.
- **Thin air makes no weak motors.** The density stands in two formulas of the model, the drag and the wake of the propellers. All four drones of the game took off, flew and stopped at a density of 0, 0.001, 1.2 and 6. In physics the thrust would fall with the air; here a drone on the Moon flies, and the page says "motors as on Earth" when somebody asks.
- **Gravity holds for wheels and hulls too**: every vehicle takes the gravity of the place, 9.81 at home as everywhere on Earth. With little of it tyres hold less, a car jumps further and a boat sits higher; nothing has a number of its own for that ([vehicles.md](vehicles.md)).
- **No coins in an inner world**: its owner chooses the walls and the gravity, a corridor full of coins would be the best way to the top of the list.

## 6. Which file asks and which one answers
| File | Work |
|---|---|
| `client/cockpit.js` with `seat.js`, `hands.js`, `instruments.js`, `tips.js`, `hangar.js`, `air.js`, `pilots.js`, `coins.js`, `laps.js`, `looks.js`, `horizon.js` | seat, camera, instruments, advice, crash and way back, others, pause, way out |
| `client/spot.js` | where there is room to start and to come back, asked from the walls and the ground of the place |
| `client/nature.js` | reads the nature of a place, with its limits (section 3) |
| `client/garage.js` | which vehicle one has chosen, `MAKERS`. A new one: a line there, a line in `HULLS`, its name in `RIDES` or among the drones of `server/fly.js`, and its two sentences `fl_name`, `fl_nameP` |
| `client/boarding.js` | which thing of a player is beside one, and in |
| `client/padoffer.js` | a radio or gamepad that is connected and not used yet: offered once in each trip |
| `client/hulls.js`, `client/motor.js` | how a vehicle looks from outside, `HULLS`; how it sounds |
| `client/place.js` | the common land as a place, `LAND`, and an inner world as a place, `inside(p)` |
| `client/drone.js` | the vehicle drone |
| `client/roam.js` | car, off-road car, boat, ship and submarine as one vehicle of this paper: hands in, picture and sound out |
| `client/bodies.js` with `wheels.js`, `afloat.js`, `glide.js` | how they move, one law in each file, the same in a race and in the open ([vehicles.md](vehicles.md)) |
| `client/land.js` | what they find under and around them in the open, asked from the place |
| `client/rides.js` | only their numbers, read by the page and the server |
| `client/brake.js`, `sticks.js`, `radio.js`, `radio-find.js`, `radio-wizard.js`, `radio-dji.js`, `pilot.js`, `settings.js` and their parts, `kept.js` | the hands and what a pilot sets for himself; none of them knows a place or a vehicle |
| `server/fly.js` | the list of pilots of each place, gates, laps with a table for each kind of vehicle, coins |
| `server/ride.js` | what holds for a thing of a player that somebody drives: `seat(player, thing)` yes or why not, `moved(thing, at)`, `hands(thing, numbers)`, `left(thing)`, `holds(thing)` its program holds it like an anchor, `handOver(...)` its move was made anew and its driver stays in it |
| `client/inner.js` | takes the page into an inner world and out of it: gives the cockpit the place when the server says that the person has moved |
| `server/spaces.js` | in which place a person is, asked with every message of a pilot |

The check that this paper holds is `test/cockpit.js`: a place of ten lines and a sledge of ten lines, both made up there; one drives, breaks, comes back and gets out, flies by the gravity of that place, and no word about the common land is found in the files of the cockpit.

## 7. A first pull request

A thing to drive for everybody: a sledge, a raft, an old bus. Copy `living/server/patterns/yacht.js`, change its boxes, its numbers in `ride` and what its two buttons do. `node test/run.js "ride:"` in `living/server` builds every pattern and sits down in it.
