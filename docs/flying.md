# Flying: radios, drones and the way in for pilots

A drone flies over the worlds that people built, in the browser, without an account and without an AI. The flight model, the reading of radios and the setup of a new radio are those of the open simulator [ShramkoGSFPV](https://gsfpv.flyreelstudio.eu), built into `living/client/gsfpv.js` by `living/tools/gsfpv/build.mjs`. What the simulator has and the game has not, and why: [simulator-and-game.md](simulator-and-game.md).

## Keys and fingers

Whoever flies with keys, mouse or thumbs says where to go, and the pilot of the simulator holds the drone level. Before a wall the drone gets slower, slides along it and stops (`living/client/brake.js`, the setting "Slow down before walls"). It asks what is solid near a point and where the ground rises like a wall, so it works in every place: of 224 test flights in the crater of the race track and of 16 at hills up to 45 degrees none broke. Without it, 179 of 231 test flights of all drones against walls, trees, corners and roofs ended broken, with it none. The sticks of a radio are never touched by it.

What the picture says while one flies (`living/client/tips.js`, `coins.js`, `laps.js`), so that nobody takes it for a fault:

- how one gets over a wall, as soon as the drone stands before it, also when the key is up again. Ground that rises too steeply is called a slope and not a wall;
- with a radio: after a start or a crash the drone stands in the air until the throttle lifts it, and the page says so. Where gravity is weak it says that a little throttle is enough, where it is strong that more is needed;
- a coin counts for whoever passes it within 2.2 metres. Further away the page says by how many metres it hangs higher or lower, up to 8. It says "+1", "+3" or "+10" where one took it, or in the middle of the picture when one flew right through it;
- whoever flies past the next gate: that it is more to the left or right, higher or lower. A gate counts only from one side: from the other side it is red, with a sign, and whoever flew through it that way reads that he can turn around and come back through it. Whoever only backs away for another try reads nothing;
- in a browser that does not let a page catch the mouse: that one holds a button to look around;
- that the evening or the morning comes, for eight seconds;
- where the place ends: "The land ends here. Turn around", in big letters, as soon as one comes into the last 4 metres, and again every 6 seconds while the nose still looks out. A car hears it too;
- where a drone starts there are 25 metres open before it, when such a spot is found within 18 metres, else the best one there is;
- the first flight of a page begins before the first gate of a track within 45 metres, when nobody has said where to start and the way behind that gate is open for 12 metres; of several it is the track with the longest open way. A later flight begins where one looks, with the nose to the nearest of these gates as long as the way there is open: the page speaks of that gate at once;
- from high up, where the next track is and how far, as long as no gate is near. A track further away than 900 metres is not shown.

## Acro or level, and where the camera looks

The mark at the top left stands on the picture through the whole flight: `ACRO`, `HORIZON` or `LEVEL`, and beside it the angle of the camera. It shows what the model of the drone is told and what the camera does, never what was only wished.

- **The last one who spoke sets the mode**, and there is no other rule. A click or a tap on the mark, the key M, the window, the settings and the switch of the radio all say it, also in the air. A switch speaks when somebody flips it. When a radio is connected for the first time its switch speaks once; a choice on the screen after that holds, over a new visit too, until the switch is flipped. Before, a DJI remote whose switch rested in N flew level while the window said acro.
- **Acro with a stick that springs back** (a gamepad, the DJI remote): the throttle is raw, as in the simulator, so the middle of the stick is half the power and a strong drone climbs fast. The page says so in big letters when it begins to count, after the start in acro or a change to it in the air.
- With keys, a mouse or thumbs one says where to go, and the drone holds itself level for it. A click on the mark says so.
- **The camera** goes up and down with the arrow keys while a radio or a gamepad flies the drone: one press is one degree, a held key runs on. `=` and `-` do the same always, also when the arrows fly, a finger taps the angle and gets a minus and a plus, and a switch or a button of the radio can do it (Settings, Sticks). Every drone keeps its own angles: one for acro and horizon, one for level.

One file owns the mode (`living/client/mode.js`), everybody else asks it.

The other keys of a pilot, all of them to be changed in the settings: T back to the start, R to a safe place, H hides the instruments (the mark of the mode stays), J says whether the throttle starts from zero or from the middle, P pause, V the view from behind, N sound. With a radio the line of the instruments also shows the throttle in percent and how long the motors have been running.

## Radios

Connected once, a radio is known in this browser: the next time it flies at once. For a player of the world the settings, the measured radios and the own profiles stay with the player, so another browser or a cleared one has them too (`living/server/pilots.js`, `living/client/kept.js`). "Tried how" is meant word for word. Where it says *simulated*, a program played the radio. *A player wrote* means that somebody told us about a real one; we have not held it ourselves. If you do, tell us how it went.

| Radio | In the simulator | In the game | Tried how |
|---|---|---|---|
| EdgeTX and OpenTX radios (RadioMaster, Jumper and others) in USB Joystick mode | the setup finds sticks and switches | the same | simulated, in Chrome; a player wrote on 29.12.2026 that they tried a real RadioMaster Pocket over Bluetooth (browser and device not named) |
| DJI FPV Remote Controller 2 and 3 | known by name, flies without a setup; the shutter button and C1 are the two actions of a thing | the same | the simulator has a recording of a real RC 3; in the game simulated, and a player wrote on 25.12.2026 that a real RC 3 of an Avata 2 went really well |
| DJI RC 2 | over USB: sticks only, Space starts the motors; the right dial is the two actions of a thing | the same | the simulator has a recording of a real one; in the game simulated |
| Any other radio, dongle or simulator adapter that is a USB joystick | the setup finds sticks and switches | the same | not tried |
| Gamepads (Xbox, PlayStation and others) | the setup finds sticks and buttons | fly and drive at once when the browser knows the gamepad; the setup is there for whoever wants other sticks | simulated |
| Remotes of model cars and boats with two channels, steering wheels with pedals | nothing to drive | the setup asks for four movements: right, left, gas, brake. Then they drive everything on wheels and on water | simulated: a wheel and a trigger on one axis, pedals on two, gas and brake on buttons |
| Keyboard and mouse, fingers on a phone | yes | yes | yes |

- A radio over USB needs Chrome or Edge on a computer. Firefox and Safari see gamepads only.
- A DJI RC 2 needs a driver on Windows and a permission on Linux. The game shows the same steps as the simulator, says what each step does and how to undo it, and starts nothing by itself.
- The simulator can also read a radio through a small helper program on the computer. That program answers only the simulator's own address, so the game does not use it.

### One remote for everything

A setup has two parts, and one is enough (`living/client/sticks.js`):

- **four sticks** fly a drone and drive a car, a boat or a ship too (which stick does what there: [cockpit.md](cockpit.md));
- **a wheel and a trigger** drive everything that rolls or swims.

The setup asks only what the chosen vehicle needs: four sticks for a drone, a wheel and a trigger for the rest when the remote is new. Whoever has one part and adds the other keeps both. The page finds out by itself which way the wheel turns, whether gas and brake lie on one axis, on two or on buttons, and which side is gas (`living/client/radio-wheel.js`).

A remote with two channels can not fly a drone, because a drone needs four. The page says so in one sentence, in the setup and wherever a drone is chosen with such a remote, and offers a car and a boat beside it.

A gamepad that the browser knows (its mapping is called "standard") needs nothing at all (`living/client/radio-pad.js`): sticks as in mode 2, A starts the motors, X changes the mode, Y brings the drone back, the cross moves the camera, Back goes to the start and Start is the pause. In a car the left stick steers, the right trigger is gas, the left one brakes, B is the hand brake. The page names the buttons as they are printed on it: the X of an Xbox lies where a PlayStation has its square.

**Another remote in the middle of a trip.** A remote that was pulled out does not count as connected any more. The next one that comes, by its first button or on the cable, is taken without a question when it can steer this vehicle; one that nobody knows yet is asked for its sticks. Somebody who flies with keys is only offered it, in one line.

## Drones

Eleven drones, all that the simulator has: small whoops (Meteor65 Pro, three kinds of Air65, Pavo Pico), cinewhoops (Pavo20 Pro, Pavo20 Pro II with two batteries), a five inch freestyle drone (Nazgul Evoque F5), a racing drone (Mach R5) and the big Taurus X8 that carries a cinema camera. A long range drone is missing: the simulator has no sheet for one, and an invented one would fly wrong.

## The link of a track

`/world/?track=<move>&at=<x>-<z>` opens the window of the flight with a drone, and the first take-off stands in front of the first gate. Nobody needs an account for it. The answer of `make` gives the link when a track stands, `next` offers it once (`living/server/track.js`, `path-drive.js`; on the page `hangar.js`, `invited`). `at` is where the page looks for the track; when the track is gone, one starts there.

## The button in Shramko Goggles Link

Address: `https://moves.flyreelstudio.eu/world/?fly=1&from=goggles`

What the button does:

1. It opens the address in Chrome or Edge, in a new window over the whole screen that the goggles show (`--new-window --start-fullscreen`; not tried yet together with a browser that is already open). Without that the page asks for the whole screen at the first key, because a browser allows it only then.
2. The page says one thing in big letters: move a stick. A radio that was here before flies at once. A new gamepad or a radio that the browser shows as one goes through the setup with the sticks alone.
3. A radio that only answers over USB needs one press the first time: Enter opens the list of the browser, D does it for a DJI RC 2. After that it comes by itself. Without a radio Space flies with the keys.
4. In the flight nothing lies over the picture but a line of help and the speed. With the motors off a line says how the menu opens: yaw left and pitch forward, as in Betaflight. In the menu pitch moves, roll right is yes, roll left is back.
5. After the flight a window offers to fly again, by the sticks too, and one sentence says that one's own AI can build a track here. `from=goggles` is only counted: one number, nothing about the person.
