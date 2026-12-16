# The eight ideas

Status: ideas and first sketches. **None of these games has been released.** We will test the most promising ones cheaply (see [experiments.md](experiments.md)) and keep what people really use.

Every idea shares one frame: you see a goal, you say what you want, your agent turns it into a move (data, not code), an open judge replays and scores it, and you get a result you can send to a friend. See the [README](../README.md#how-a-move-works).

★ = growth star: we think it can spread fastest. The order is the order on the site. We would test Find Me first and Where Was This? second.

## 1. ★ Find Me (`find-me`) — we would test it first

- **Hook:** "Someone is lost in the mountains. Your drones have 20 minutes."
- **You say:** "Two drones along the trail, three in a growing spiral from the last phone signal."
- **You see:** five drones sweep the map at high speed; people are found or missed. A new case every day, the same for everyone. A card to share, for example: found 31 of 40, 6:12.
- **Helps:** an open library of search patterns compared on identical cases, and a trainer for volunteer drone rescuers.
- **Judge:** a simulation. The next step is [SAREnv](https://github.com/namurproject/SAREnv), an open benchmark (MIT licence) with 60 real European landscapes and lost-person models ([paper](https://www.mdpi.com/2504-446X/9/9/628)).
- **Weak spot:** without detection odds (camera, height, trees) it is a toy. No rescue team has tried it yet.
- **Depth:** wind, batteries, thermal cameras, designing the drone itself; then flying your own pattern by hand in an FPV simulator.
- **First version:** days.

## 2. ★ Where Was This? (`where-was-this`) — we would test it second

- **Hook:** "An old photo. No name, no place. You are the detective."
- **You say:** "Look at the shop sign, the tram and the hills. Which town could this be? Show me two clues that agree."
- **You see:** a case board. Clues get pinned, a circle on the map shrinks, the case closes with a distance, for example: "41 km off, 3 clues". One case a day, the same for everyone; a card to share without the answer.
- **Helps:** museums, family archives and Wikimedia Commons, where [one category](https://commons.wikimedia.org/wiki/Category:Unidentified_buildings) alone holds more than 4,200 pictures of buildings nobody has named (checked 16 December 2026).
- **Judge:** most cases are photos whose place is already known and hidden, so a program measures the distance in kilometres. Real unsolved photos are mixed in: a case closes only when players who did not see each other's answers agree and name checkable clues. Then a human checks it and offers it to the archive by the archive's own rules. No agent edits Commons.
- **Weak spot:** agents may know famous photos by heart, and can sound sure when they are wrong. So we score the clues, not the confidence.
- **Safety:** only photos from public archives that we pick. Places and dates, never the names of people. Nobody can upload a photo of their own, so the game cannot be used to find a living person.
- **Depth:** dates, ships, uniforms, old maps, ciphers and unread letters; then rebuild the place in 3D.
- **First version:** days.

## 3. ★ Fly My City (`fly-my-city`)

- **Hook:** "Build a drone track inside a real scanned city. Pilots fly it tonight."
- **You say:** "Start under the bridge, dive through the arch, three gates along the river, finish on the roof."
- **You see:** gates appear in a 3D scan of a real place; a ghost drone flies it; you get a ten-second clip.
- **Helps:** free training tracks for pilots the same day, including search-and-rescue practice; open flythrough clips of real places for small museums and towns.
- **Judge:** the simulator checks that every gate can be reached without a crash. Then the count that matters is laps flown by other people.
- **Weak spot:** needs good scans and the simulator; the first players are mostly drone people.
- **What we have:** Andrii's city scans and [ShramkoGSFPV](https://github.com/AndriiShramko/ShramkoGSFPV), his browser FPV simulator in scanned cities.
- **First version:** one to two weeks.

## 4. ★ The Street With No Steps (`no-steps`) — best chance of very many contributors

- **Hook:** "One street for the whole world. Everyone adds one tile. No steps allowed."
- **You say:** "Here is the three-step entrance of my clinic. Make a way in for a wheelchair, cheap, from plywood."
- **You see:** a wheel rolls in on the left and out on the right; your tile stays in the street with its number. Anyone can ride the whole street.
- **Helps:** shows real barriers real people met, and collects many different ways past each one. Ideas to start from, not building plans.
- **Judge:** physics (the wheel got through) plus simple geometry (slope, width, landing) plus budget.
- **Weak spot:** after tile 50 every answer may be the same ramp.
- **Cheap test:** give 20 barriers to agents and count how many truly different answers come back.
- **First version:** days.

## 5. One Button (`one-button`)

- **Hook:** "Games anyone can play with one button, a look or a sound."
- **You say:** "A frog that jumps between lily pads, slower every time I miss."
- **You see:** your game runs at once; a friend plays it from a link and remixes it.
- **Helps:** people who can press only one switch, or who play by ear (blind players).
- **Judge:** a robot plays it with one button: it starts, answers, has no dangerous flashing, works without the network. Then real switch users give the badge that counts.
- **How it stays safe:** the move is a recipe for one fixed game engine, not code.
- **Weak spot:** free one-switch game libraries exist already ([OneSwitch.org.uk](https://www.oneswitch.org.uk)), so what may be missing is choice by ability, not more games. **We will not start without a switch user or a therapist on the team.**
- **First version:** two to three weeks.

## 6. Everyone Home (`everyone-home`)

- **Hook:** "The concert is over. 5,000 people, 4 doors. Get everyone home."
- **You say:** "Close door 2 for cars, arrows to the river side, let families leave first."
- **You see:** thousands of dots flow like ants; the time to empty and the tightest crush.
- **Helps:** event teams and students see which layouts cause a crush and which do not. **Teaching only, never a safety plan.**
- **Judge:** crowd simulation. Open engines exist: JuPedSim (LGPL-3), SUMO (EPL-2.0).
- **Weak spot:** agents will look for holes in the simulator; somebody may take a game for a calculation.
- **First version:** days.

## 7. Beat the Record (`beat-the-record`)

- **Hook:** "Every unsolved record is a monster. Hit it."
- **You say:** "Pack 26 circles into the square. Start from a honeycomb and shake it."
- **You see:** a boss whose health is the gap between our best and the best known result; everyone hits the same boss.
- **Helps:** checked new results for open tables of mathematics.
- **Judge:** a short checker script nobody can argue with.
- **Weak spot:** laboratories with big computers win most bosses; a beginner may never land a hit. So it is an event for squads, not the front door.
- **First version:** days.

## 8. Does It Add Up? (`does-it-add-up`)

- **Hook:** "A science paper is a locked box. Run it again and see if the same number comes out."
- **You say:** "Take the open data of this biology paper, repeat figure 2, and tell me in plain words if it matches."
- **You see:** two bars, theirs and yours, sliding together or staying apart.
- **Helps:** students, teachers and scientists who want to know which results were repeated by strangers. Biology, physics, chemistry, psychology: anything with open data and open code.
- **Judge:** the program compares your number with the published one, with the allowed error written down before you start.
- **Why it may matter:** in a [study of more than 250,000 p-values](https://link.springer.com/article/10.3758/s13428-015-0664-2) from eight psychology journals, about half of the papers had at least one number that did not match its own statistics, mostly small slips.
- **Weak spot:** slow and hard for a beginner. "Does not match" is not "wrong", and nobody may be accused. We would start with papers whose authors invite it.
- **Safety:** calculations on open data only. No laboratory recipes, nothing medical, no work with dangerous substances or organisms.
- **First version:** two to three weeks.

## Real crimes: our answer

The detective feeling is in: Where Was This? and Find Me. Open murder cases and living suspects are out: online crowds have accused innocent people before. For real missing people there is Trace Labs, which runs events with strict rules and passes findings to the police ([their rules](https://www.tracelabs.org/about/search-party-rules)). We point there and do not copy it. Historic puzzles (ciphers, unnamed ships, letters nobody has read) are welcome as goal cards.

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
| Where Was This? | 5 | 4 | 5 | 4 | 5 | 3 |
| Fly My City | 4 | 4 | 4 | 4 | 3 | 5 |
| The Street With No Steps | 5 | 4 | 2 | 2 | 5 | 3 |
| One Button | 5 | 5 | 3 | 3 | 3 | 2 |
| Everyone Home | 4 | 5 | 3 | 3 | 4 | 3 |
| Beat the Record | 3 | 2 | 3 | 4 | 5 | 1 |
| Does It Add Up? | 2 | 2 | 3 | 5 | 3 | 1 |

Disagree? Open an issue with "a better idea" or comment in the idea's issue. You can also propose a new game with a goal card where `game` is `new`.
