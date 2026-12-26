# The simulator and the game: what a pilot finds in each

The flight of the game comes from [ShramkoGSFPV](https://gsfpv.flyreelstudio.eu) (`docs/flying.md`). A pilot who knows the simulator looks for the same things here. This is the whole list, compared on 25.12.2026 with the [catalogue of the simulator](https://github.com/AndriiShramko/ShramkoGSFPV/blob/main/docs/settings.md) and its keys. Three answers are possible: it is **there**, it is **missing** and stands as an open task, or it is **left out** with a reason. Whoever adds or drops something changes the line here in the same commit.

What is missing is open to everybody, with your own AI: the word in brackets is its number in the list of tasks (`living/server/jobs.json`). In the game you ask your AI "how can I help the game?", on GitHub it is an issue with the same number.

## Flying with a radio

| What | Simulator | Game |
|---|---|---|
| Acro, horizon, angle | the mode chip, M, a switch | there: the mark at the top left, M, a switch. The last one who spoke decides |
| Camera angle | the settings | there, and in the air too: arrow keys up and down, a tap on the angle, a switch. One angle for acro and one for level |
| Rates of all five kinds, throttle curve, PID | there | there, with the lines for the command line of Betaflight |
| Rates and switches out of `diff all` of Betaflight | there | there |
| Throttle from zero or from the middle | J, the settings | there: J, and the page says so when a throttle that springs back cannot start |
| Arming by a switch, a button or Space, and the reason why the motors wait | the arm card | there, in one line at the bottom |
| Order and direction of the channels, dead band, stick mode | there | there |
| What each switch does | a panel | there: arm, mode, camera, safe place, start, pause, instruments, two buttons of a thing one drives, hand brake |
| Speed, height, throttle, time in the air, battery | the display, H hides it | there, H hides it |
| Delay of a real FPV link, noise of an analogue picture | the delay | there, both |
| Crosshair, units, large words | the crosshair | there |
| The menu with the sticks alone | there | there: motors off, yaw left and pitch forward |
| The list of the keys | the card "How to fly", K | there: in the window before the flight and in the pause |
| Shake of the gamepad or the phone at a crash | the phone | missing (`job/feel-a-crash`) |
| Frame times and the delay of the own computer | F3 | missing (`job/frame-times`) |

## Remotes

| What | Simulator | Game |
|---|---|---|
| Radios as a USB joystick, DJI remotes, DJI RC 2, dongles | there | there |
| Gamepad | a setup of its sticks | flies and drives at once when the browser knows it, and can be set up like a radio |
| The remote of a model car: a wheel and a trigger, two channels | nothing to drive | there: four movements are asked for, then it drives everything on wheels and on water. It cannot fly a drone, and the page says so and offers a car or a boat |
| One setup for everything | only drones | there: four sticks fly and drive, a wheel and a trigger drive |
| A radio through the small helper program | there | left out: the helper answers only the address of the simulator |

Most of these remotes were played by a program and not yet held in a hand (`docs/flying.md`, "Tried how"). If you have one, that is the most useful thing you can do here (`job/try-your-remote`).

## The drone and the air

| What | Simulator | Game |
|---|---|---|
| The drones | nine presets, the Taurus with several cameras | the same sheets |
| Thrust to weight, motors, drag, propellers, prop wash, idle, load | there | there. A changed drone has its own table of times on a track |
| Gravity, and what the motors do under it | there | there. Inside a world of a player the world decides |
| Wind and gusts | own, of the scan, live | own. Live wind is left out: a made-up place has no weather on Earth |
| Battery that runs down, and when it is full again | there: on, full at the start | there: the same with a radio; with keys and fingers it is off at first |
| Which drone flies, its camera, wind and battery | the picker, the display | there: one sentence in the window and in the first seconds of a flight with a radio |
| The clock: sticks at their own moment, a slow picture caught up to 250 ms | there | there, the same parts. A check flies all drones in both, zero apart (`living/tools/gsfpv/flights.cjs`) |
| Motor sound | there | there |
| The form to send a better sheet for a drone | there | left out: a drone belongs to the simulator, a better sheet there comes here with the next build |

## Crashes and coming back

| What | Simulator | Game |
|---|---|---|
| Crashes on and off, how hard a hit may be | there | there, one limit for walls and one for the ground |
| Back by itself, how soon, how far back or to the start | there | there |
| Back by hand | Y, and R to the start | R, and T to the start |
| Standing in the air after that until the throttle lifts it | the platform | there |
| Armed again without a flip of the switch | a setting | always so |
| Back when it lies on its back or is stuck | there | there |
| Slow down before walls | no | there, for keys and fingers only |
| Turning the drone over with its own motors (turtle mode) | no | missing in both (`job/turtle-mode`) |

## After the flight

| What | Simulator | Game |
|---|---|---|
| A card with time, speed, height and way of the flight | there | missing (`job/flight-card`) |
| Looking at the flight again | replays | missing (`job/see-it-again`) |
| A video of the flight | F9, export as a film | missing (`job/flight-as-video`) |
| Settings for a friend | a link | there as one line of text; as a link it is missing (`job/profile-link`) |
| Your drone, rates, throttle curve, camera, limits and remotes from the one into the other | "Export settings" writes a file | there: the button "My settings from the simulator" takes that file, and one press brings the old ones back |
| Your drone, rates and radios on another computer | a file | there: they stay with the player |

## Places and company

| What | Simulator | Game |
|---|---|---|
| Real places, scanned | there | left out: the game is a world that people build |
| Size of the scan, holes and specks in it, voxels, ceiling | there | left out: what is built here has exact walls |
| Next scene, favourites | there | the map and the worlds of the players |
| Course of gates | an editor in the page | tracks are built by telling one's own AI, for drones, cars and boats (`docs/racing.md`) |
| Flying together | rooms with votes | always: everybody is in the same world, a link brings a friend beside you |
| Flying by ear, for pilots who do not see the picture | Fly by Sound | missing (`job/fly-by-ear`) |
