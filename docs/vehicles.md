# Vehicles: what makes them move, and why these laws

A car drives like a car, a boat swims like a boat, a drone flies like a drone, everywhere: on the common land, on every track, in every inner world. None of them is a drone in another shape. This page says which laws were chosen, where they come from and which numbers of real vehicles they have to meet. The checks in `living/server/test/bodies.js` measure these numbers again with every change.

## One way for all

A vehicle is a list of numbers (`living/client/rides.js`) and one of the laws (`living/client/bodies.js` lists them). A law is one file:

| Law | File | Who |
|---|---|---|
| wheels | `living/client/wheels.js` | car, off-road car |
| hull | `living/client/afloat.js` | boat |
| thrusters | `living/client/glide.js` | space ship, submarine |
| drone | `living/client/drone.js`, `living/client/gsfpv.js` | the drones, with the model of the simulator ShramkoGSFPV |

A law never asks where it is. It asks what is around it: where is the floor under this point, what is it made of, is there water, is there a wall, how strong is gravity, how thick is the air. Two files answer: `living/client/track.js` for a road, a channel or a tunnel of rings, `living/client/land.js` for free land with houses and things of players. So a new law works on every track and in every world at once, and a new kind of ground works for every vehicle.

The page and the judge run the same files step by step, 120 steps a second. Only what was pressed goes over the wire.

## What was chosen, and what was not

**No ready physics engine.** Rapier (`@dimforge/rapier3d-deterministic` 0.21, Apache-2.0) gives the same result on every machine and has a vehicle on rays, but it brings 1.6 MB of WebAssembly and 0.2 MB of script, more than twice what the whole page weighs today, and the judge would need a world of its own for every driver. `cannon-es` 0.20 (MIT, 0.8 MB) has the same kind of vehicle and is no longer kept up. Neither of them knows a tyre that gives way little by little, nor a planing hull. What a vehicle here needs is one stiff body, four wheels and some panels of a hull: a few hundred lines that a player's AI can read and change.

**The body** is one stiff body with mass, three moments of inertia and a centre of gravity. Weight shifts, noses dive, cars roll over because forces act where they act, not because somebody wrote a lean.

**Wheels: a ray, a spring and a damper for each** (the usual vehicle on rays), with a tyre of its own:

* The tyre follows TMeasy (Hirschberg, Rill, Weinfurter, *Vehicle System Dynamics* 2007, [doi 10.1080/00423110701776284](https://doi.org/10.1080/00423110701776284)): slip along and slip across make one common slip, the force grows with it, has a peak, and falls to the value of a sliding tyre. So a wheel that is locked no longer steers, a wheel that spins no longer holds the bend, and a drift comes by itself. The Magic Formula (Bakker, Pacejka, Lidner) describes the same curve with more numbers that nobody here could measure.
* Close to standing the formula of slip divides by nothing. There the slip is counted against a small speed of its own, as in Bernard and Clover, *Tire Modeling for Low-Speed and High-Speed Calculations*, SAE 950311 ([doi 10.4271/950311](https://doi.org/10.4271/950311)), and wheel and force are solved together, so nothing trembles.
* The engine has a torque curve, gears, an axle or two that it drives, and brakes on both axles; the hand brake locks the rear ones.
* Drifting with the front wheels turned against the slide is a balance that real cars hold: Velenis and others, *Steady-state drifting stabilization of RWD vehicles*, Control Engineering Practice 2011 ([paper](https://dcsl.gatech.edu/papers/cep10.pdf)).

**The ground** gives every tyre less or more, with the values of J. Y. Wong, *Theory of Ground Vehicles*, as listed [here](https://hpwizard.com/tire-friction-coefficient.html): peak and sliding.

| Ground | Peak | Sliding |
|---|---|---|
| dry asphalt | 0.80 to 0.90 | 0.75 |
| dry earth | 0.68 | 0.65 |
| gravel | 0.60 | 0.55 |
| hard snow | 0.20 | 0.15 |
| ice | 0.10 | 0.07 |

**Water: a hull made of strips.** Kerner's model for games ([part 1](https://www.gamedeveloper.com/programming/water-interaction-model-for-boats-in-video-games), [part 2](https://www.gamedeveloper.com/programming/water-interaction-model-for-boats-in-video-games-part-2)) cuts the mesh of the hull at the water line and needs some made-up coefficients for planing. Naval architects cut the hull into strips from bow to stern: Zarnick 1978, *A nonlinear mathematical model of motions of a planing boat in regular waves* ([DTNSRDC-78/032](https://apps.dtic.mil/sti/pdfs/ADA052039.pdf)). This is what the boat does here, for each side of the hull on its own:

* What is under water is carried (Archimedes).
* Water that a strip pushes down leaves the stern with that speed, and this lifts the boat: it rises and planes when it is fast enough. The sum is measured against the formula of Savitsky, *Hydrodynamic Design of Planing Hulls*, 1964 ([doi 10.5957/mt1.1964.1.4.71](https://doi.org/10.5957/mt1.1964.1.4.71)).
* In a bend the hull slips a little sideways, the outer side of the V hits the water harder, and the boat leans into the bend. Nobody wrote that down as a rule, it follows from the two sides.
* The skin rubs on the water with the line of the ITTC of 1957. The propeller is a disk that throws water back: strong when standing, weaker with speed, nothing when it is out of the water. The leg of the outboard engine is also the rudder, and a rudder needs speed.

**Thrusters** are for what does not exist yet or swims under water: they push within their strength, and a computer holds the nose where one steers.

## Real vehicles are the measure

The numbers of a vehicle are put in, its behaviour comes out and is compared. The ordinary car, the rigid inflatable and the fishing boat are no vehicles of the game, they are there because tests of them were published: when the law with their numbers brakes, turns and planes like the real ones, the law is right and not tuned for one toy.

| Vehicle | What it is | Published | Source |
|---|---|---|---|
| ordinary car | Toyota Corolla 2017: 1,341 kg, 132 hp, front axle, wheelbase 2.70 m | 0 to 60 mph 9.5 s, 0 to 100 mph 29.7 s, from 70 mph to a stop 183 ft, 0.82 g on a circle; turning circle 35.6 ft | [Car and Driver](https://autos.yahoo.com/2017-toyota-corolla-automatic-221300998.html), [Edmunds](https://www.edmunds.com/toyota/corolla/2017/st-401668050/features-specs) |
| car | a kart with gears, class KZ: 175 kg with its driver, 6 gears, close to 50 hp | 0 to 60 mph in about 4 s | [FIA Karting](https://www.fia.com/events/karting/season-2020/fia-karting-kz-championships), [British Superkart Racing Club](https://gbsuperkarts.com/classinfo/classinfo-125kz) |
| off-road car | Polaris RZR Trail 900: 522 kg dry, 75 hp, wheelbase 2.01 m, wheels travel 25 cm, all wheels driven | | [Polaris](https://www.polaris.com/en-us/off-road/rzr/2020/2-seat/rzr-trail-900/rzr-trail-900-white-2020-rzr/) |
| rigid inflatable | Zodiac Open 5.5: 1,036 kg on the test, 115 hp | 0 to 30 mph 10.2 s, 46.5 mph | [BoatTest](https://www.boattest.com/review/zodiac/3951_open-5-5) |
| fishing boat | Tracker Pro Guide V-165 WT: 900 kg on the test, 115 hp | 0 to 30 mph 9.2 s, 42.7 mph | [BoatTest](https://www.boattest.com/review/tracker/3691_pro-guide-v-165-wt) |
| boat | a racing inflatable, class ThunderCat P750: at least 325 kg with its crew, 50 hp | more than 60 mph, more than 2 g in tight bends | [APBA rules](https://apba.org/documents/1436037217-08292018-2018%20THUNDERCATrules.pdf), [Powerboat News](https://powerboat.news/thundercats-head-to-cocoa-beach-as-ihra-offshore-adds-inflatable-class/), [Sail-World](https://www.sail-world.com/-58482/) |

And what a stop on other ground costs, against dry asphalt: about 1.5 times the way on gravel, 4.5 times on packed snow, 9 times on ice (University of Illinois).

## What the driver gets for free

A person sits before a screen and feels nothing of the seat. So each law has a few helps, all of them in reach of a good driver, none of them lifts or pushes a vehicle:

- No wheel locks or spins by the pedals, and a slide is caught when one steers against it (`help` in `RIDES`; without it both cars spin round, `test/bodies.js` tries it).
- The front wheels turn only as far as the tyres hold, and as far as a high car bears before it falls over (`bear` in `wheels.js`, from its width, its height and its springs). When it begins to lean on two wheels, they turn back.
- The leg of the outboard engine turns less when the boat is fast, a light boat with a strong engine less than others. When it leans far, leg and gas give way.
- Whoever lies on the side for a second stands on wheels or keel again.
- A wall of a race track takes speed (`RUB` in `track.js`), always more than steering would have cost, and it turns a slow nose along the road (`LEAD`), so nobody gets stuck.

What stays impossible: no hands lift a car from the ground or a boat from the water. In the air there is only falling, and no step makes speed out of nothing. All three are checks.

## Open land and other worlds

On free land `living/client/land.js` answers the four questions of a law: the floor under a point out of houses, hills and things, what the floor is made of, walls, and gravity and air of the place. A boat on dry land has a pond of its own under it, level like water, so a boat goes everywhere from the first second; the pond carries it over hills. Waves of a channel (`waves` in a race) are drawn out of the same numbers that lift the hull, so what one sees is what one feels.

## Change a vehicle with numbers

An AI changes a vehicle with shares of the usual one, in a race or in a thing (`living/server/rules.md`). 1 is as usual; what is too much comes to the limit, and the answer says so.

| Word | Wheels | Hull | Space ship, submarine |
|---|---|---|---|
| `mass` | 0.5 to 3 | 0.6 to 3 | |
| `power` | 0.4 to 2 | 0.4 to 1.6 | 0.5 to 1.8 |
| `acc`, the same as `power` | 0.4 to 2 | 0.4 to 1.6 | 0.5 to 1.8 |
| `top` | 0.5 to 1.5 | 0.5 to 1.5 | 0.5 to 1.5 |
| `brake` | 0.5 to 1.5 | | 0.5 to 1.6 |
| `grip` | 0.4 to 1.4 | 0.4 to 1.8 | 0.4 to 1.6 |
| `turn` | 0.6 to 1.5 | 0.6 to 1.4 | 0.6 to 1.4 |
| `springs` | 0.8 to 1.6 | | |
| `height` | 0.6 to 1.4 | | |
| `drive` | `front`, `rear`, `all` | | |
| `hull`, how steep its V is | | 0.4 to 1.6 | |
| `lift` | | | 0.5 to 1.6 |
| `help: false` | no helps | no helps | |

The words live in `DIALS` of `living/client/rides.js`. A new word is one line there: which numbers it moves, from where to where. `node test/run.js "bodies:"` drives every edge of every word with wild hands, and many edges together: whatever numbers somebody writes, it drives, stops, and gets up again when it has fallen over. The limits end where that ends. Whoever wants a monster truck makes the whole thing bigger with its `look`: size, mass and engine grow together (`resize`).

## Another law

Hovercraft, a tank on tracks, a sailing boat, a bicycle: whoever wants a vehicle that none of the laws can describe writes one file.

1. `living/client/<name>.js` exports `PART` (which numbers travel between page and judge), `stand(V, where)`, which gives a vehicle at rest, and `step(c, u, dt, V, A)`: one step of `dt` seconds. `V` are its numbers, `c` its place, turn and speed, `u` the hands, `A` answers what is around it. The head of `bodies.js` says it in full; look at `glide.js` first, it is the shortest.
2. One line in `living/client/bodies.js`, a kind with this `law` in `RIDES`, its words in `DIALS`.
3. Rules that hold for every law, and that `test/bodies.js` asks: the same input gives the same result to the last digit, on the page and on the server; nothing is kept between two steps outside `c`; no step makes speed out of nothing; it never leaves the way it belongs to; no clock, no chance, no question to the page.
4. The measure: at least two published numbers of a real vehicle of this kind (time to a speed, way to a stop, top speed, circle), with their addresses in the table above, and a check that fails when the law is more than a third away.

## A first pull request

- **A ground.** One line in `living/client/grounds.js` (rails, cobbles, wet leaves): how well a tyre holds before and after it slides, how much it brakes, how rough it is, its two colours, and where the numbers come from. Races use it with `ground: '<name>'` at once; add its name to the section "A race" of `living/server/rules.md`.
- **A real vehicle as a measure.** Find a road test of a car, a boat or a buggy that is not in the table, add its published numbers with the address and a check like the one of the Corolla in `living/server/test/bodies.js`. When our law is far away from it, you have found something worth mending.
