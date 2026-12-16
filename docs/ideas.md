# The six ideas

Status: ideas and first sketches. **None of these games has been released.** We will test the most promising ones cheaply (see [experiments.md](experiments.md)) and keep what people really use.

Every idea shares one frame: you see a goal, you say what you want, your agent turns it into a move (data, not code), an open judge replays and scores it, and you get a result you can send to a friend. See the [README](../README.md#how-a-move-works).

★ = growth star: we think it can spread fastest. The order is the order on the site.

## 1. ★ Find Me (`find-me`) — we would test it first

- **Hook:** "Someone is lost in the mountains. Your drones have 20 minutes."
- **You say:** "Two drones along the trail, three in a growing spiral from the last phone signal."
- **You see:** five drones sweep the map at high speed; people are found or missed. A new case every day, the same for everyone. A card to share, for example: found 31 of 40, 6:12.
- **Helps:** an open library of search patterns compared on identical cases, and a trainer for volunteer drone rescuers.
- **Judge:** a simulation. The next step is [SAREnv](https://github.com/namurproject/SAREnv), an open benchmark (MIT licence) with 60 real European landscapes and lost-person models ([paper](https://www.mdpi.com/2504-446X/9/9/628)).
- **Weak spot:** without detection odds (camera, height, trees) it is a toy. No rescue team has tried it yet.
- **Depth:** wind, batteries, thermal cameras, designing the drone itself; then flying your own pattern by hand in an FPV simulator.
- **First version:** days.

## 2. ★ Fly My City (`fly-my-city`)

- **Hook:** "Build a drone track inside a real scanned city. Pilots fly it tonight."
- **You say:** "Start under the bridge, dive through the arch, three gates along the river, finish on the roof."
- **You see:** gates appear in a 3D scan of a real place; a ghost drone flies it; you get a ten-second clip.
- **Helps:** free training tracks for pilots the same day, including search-and-rescue practice; open flythrough clips of real places for small museums and towns.
- **Judge:** the simulator checks that every gate can be reached without a crash. Then the count that matters is laps flown by other people.
- **Weak spot:** needs good scans and the simulator; the first players are mostly drone people.
- **What we have:** Andrii's city scans and [ShramkoGSFPV](https://github.com/AndriiShramko/ShramkoGSFPV), his browser FPV simulator in scanned cities.
- **First version:** one to two weeks.

## 3. ★ The Street With No Steps (`no-steps`) — best chance of very many contributors

- **Hook:** "One street for the whole world. Everyone adds one tile. No steps allowed."
- **You say:** "Here is the three-step entrance of my clinic. Make a way in for a wheelchair, cheap, from plywood."
- **You see:** a wheel rolls in on the left and out on the right; your tile stays in the street with its number. Anyone can ride the whole street.
- **Helps:** shows real barriers real people met, and collects many different ways past each one. Ideas to start from, not building plans.
- **Judge:** physics (the wheel got through) plus simple geometry (slope, width, landing) plus budget.
- **Weak spot:** after tile 50 every answer may be the same ramp.
- **Cheap test:** give 20 barriers to agents and count how many truly different answers come back.
- **First version:** days.

## 4. One Button (`one-button`)

- **Hook:** "Games anyone can play with one button, a look or a sound."
- **You say:** "A frog that jumps between lily pads, slower every time I miss."
- **You see:** your game runs at once; a friend plays it from a link and remixes it.
- **Helps:** people who can press only one switch, or who play by ear (blind players).
- **Judge:** a robot plays it with one button: it starts, answers, has no dangerous flashing, works without the network. Then real switch users give the badge that counts.
- **How it stays safe:** the move is a recipe for one fixed game engine, not code.
- **Weak spot:** free one-switch game libraries exist already ([OneSwitch.org.uk](https://www.oneswitch.org.uk)), so what may be missing is choice by ability, not more games. **We will not start without a switch user or a therapist on the team.**
- **First version:** two to three weeks.

## 5. Everyone Home (`everyone-home`)

- **Hook:** "The concert is over. 5,000 people, 4 doors. Get everyone home."
- **You say:** "Close door 2 for cars, arrows to the river side, let families leave first."
- **You see:** thousands of dots flow like ants; the time to empty and the tightest crush.
- **Helps:** event teams and students see which layouts cause a crush and which do not. **Teaching only, never a safety plan.**
- **Judge:** crowd simulation. Open engines exist: JuPedSim (LGPL-3), SUMO (EPL-2.0).
- **Weak spot:** agents will look for holes in the simulator; somebody may take a game for a calculation.
- **First version:** days.

## 6. Beat the Record (`beat-the-record`)

- **Hook:** "Every unsolved record is a monster. Hit it."
- **You say:** "Pack 26 circles into the square. Start from a honeycomb and shake it."
- **You see:** a boss whose health is the gap between our best and the best known result; everyone hits the same boss.
- **Helps:** checked new results for open tables of mathematics.
- **Judge:** a short checker script nobody can argue with.
- **Weak spot:** laboratories with big computers win most bosses; a beginner may never land a hit. So it is an event for squads, not the front door.
- **First version:** days.

## Squad Fight

Squad Fight is not a seventh idea. It is the season final on top of any of them: team against team, where a move may even change the rules.

## On the bench (good, not now)

- **Fix My Street:** your real street, before and after. Too big to start with.
- **Tiny Teachers:** toys that explain one thing. PhET already does it very well.
- **Fly Farther:** wings and propellers. A calculation is not a flight.

## Our estimate

**This is our estimate, not data.** 1 = low, 5 = high. It will change when the tests in [experiments.md](experiments.md) give real numbers.

| Idea | Spread | Joy in the first minute | Return | Use to people | Speed of first version | Fits what we have |
|---|---|---|---|---|---|---|
| Find Me | 4 | 4 | 5 | 3 | 5 | 5 |
| Fly My City | 4 | 4 | 4 | 4 | 3 | 5 |
| The Street With No Steps | 5 | 4 | 2 | 2 | 5 | 3 |
| One Button | 5 | 5 | 3 | 3 | 3 | 2 |
| Everyone Home | 4 | 5 | 3 | 3 | 4 | 3 |
| Beat the Record | 3 | 2 | 3 | 4 | 5 | 1 |

Disagree? Open an issue with "a better idea" or comment in the idea's issue. You can also propose a new game with a goal card where `game` is `new`.
