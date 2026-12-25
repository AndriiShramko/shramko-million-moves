# Add your animal

Hares, cats, dogs, birds, cars, planes and paragliders live in [the world of Million Moves](https://moves.flyreelstudio.eu/world/). Each kind is **one small file** in the folder [`life/`](../life/). Add a file, and there is one more kind of creature in the world, for everybody. You do not have to know how to write code: a kind is a list of coloured boxes and a few words, and your AI can write it with you.

## The short way, five minutes

1. Say to your AI: **"Read https://github.com/AndriiShramko/shramko-million-moves/blob/main/docs/add-an-animal.md and make a hedgehog with me."** (Or a fox, a duck, a horse, a tractor, a hot air balloon.)
2. It asks you what the animal looks like and what it does when somebody pets it, and gives you the text of one file, for example `hedgehog.json`.
3. Open [a new file in `life/`](https://github.com/AndriiShramko/shramko-million-moves/new/main/life), give it that name, put the text in, and press "Propose changes". GitHub makes your own copy and offers a pull request: send it. A free account is all you need.
4. A check says in plain words if something is wrong with the file. Somebody looks at it, takes it, and with the next version of the game your animal walks around in the world. The commit carries your name.

## A whole kind, to copy and change

```json
{
  "home": "grass", "often": 0.7, "way": "walk", "speed": 1.1, "rest": 9,
  "idle": ["look", "eat", "lie"], "coats": ["#6b5644", "#4f4238"],
  "neck": [0, 0.22, 0.3], "rump": [0, 0.12, -0.2], "size": 0.9,
  "look": [
    [0, 0.1, -0.04, 0.5, 0.36, 0.62, "coat"], [0, 0.44, -0.06, 0.36, 0.1, 0.44, "coat-"],
    [0, 0.12, 0.36, 0.26, 0.22, 0.24, "#c9ab86", "head"], [0, 0.18, 0.5, 0.08, 0.08, 0.08, "#1f1a17", "head"],
    [0.1, 0.25, 0.47, 0.04, 0.05, 0.03, "#1f1a17", "head"], [-0.1, 0.25, 0.47, 0.04, 0.05, 0.03, "#1f1a17", "head"],
    [0.14, 0, 0.18, 0.09, 0.12, 0.1, "#8d7355", "leg"], [-0.14, 0, 0.18, 0.09, 0.12, 0.1, "#8d7355", "leg"],
    [0.14, 0, -0.2, 0.09, 0.12, 0.1, "#8d7355", "leg"], [-0.14, 0, -0.2, 0.09, 0.12, 0.1, "#8d7355", "leg"]
  ],
  "tap": "feed",
  "can": {
    "feed": { "does": "come", "act": "eat", "for": 16 },
    "pet": { "does": "come", "act": "look", "for": 10 },
    "shoo": { "does": "flee", "for": 20 }
  },
  "words": {
    "en": { "name": "hedgehog", "feed": "The hedgehog snuffles up to the bowl and eats very loudly.", "pet": "It lets you stroke it, but only in the right direction.", "shoo": "The hedgehog puffs and trots away." },
    "ru": { "name": "ёж", "feed": "Ёж сопя пришёл к миске и очень громко ест.", "pet": "Ёж даёт себя погладить, но только по шерсти.", "shoo": "Ёж фыркнул и потопал прочь." }
  },
  "by": "your nick"
}
```

## What the words mean

**Where it lives**

| Word | What it is |
|---|---|
| `home` | `"grass"`: walks about on free land and in the worlds of players. `"road"`: drives on the roads. `"sky"`: flies |
| `way` | how it moves. On grass: `"walk"`, `"hop"`, `"flock"` (several together, they fly up). On the road: `"drive"`. In the sky: `"line"` (straight across, like a plane) or `"circle"` (round and slowly down, like a paraglider) |
| `often` | how often one meets it, 0 to 8. A hare has 6 on free land, the hedgehog here 0.7. Or a number for each place: `{ "free": 1, "world": 4 }` (free land, worlds of players) |
| `speed` | steps in a second. A person walks 4, a hare hops 4.6, cars always drive 5 |
| `rest` | how many seconds it stays at a place before it goes on, at least 3 on grass, so that people can look at it |
| `size` | makes the whole look bigger or smaller, 0.3 to 3. Nothing that drives has it |

**What it looks like**

`look` is a list of up to 26 boxes: `[x, y, z, wide, high, deep, colour, part]`. x is to its side, y is the bottom of the box above the ground, z is to its front (it looks toward +z). One is one step; a person is 1.6 high. What drives is at most 1.1 wide, 2.3 long and 1.6 high: two of them pass each other between two fences. The last word is only for a box that moves:

| Part | What it does |
|---|---|
| `head` | nods and turns around `neck` |
| `ear`, `tail`, `leg` | they twitch, wag and walk by themselves |
| `wheel`, `lamp`, `prop`, `wing` | wheels and propellers turn, lamps shine at night, wings beat |

`coats` is a list of colours; every animal gets one of them. In the look, `"coat"` is that colour and `"coat-"` the same a little darker. `rump` is the point it sits down on.

**What it does while it rests**: `idle` is a list of `sit`, `look`, `eat`, `wash`, `lie`, `wag`, `peck`. What stands there twice happens twice as often.

**What people can do with it**

`can` has at least one of `feed`, `pet`, `call`, `shoo`, `wave`, `ride`, and `tap` says which of them a tap on it does first. What it answers is one of these, nothing else exists:

| `does` | For whom | What happens |
|---|---|---|
| `come` | animals | runs up to the person and does its `act`: `eat`, `purr`, `wag`, `glad`, `look`, `sit`, `peck` |
| `follow` | animals | runs along with the person for a while, 120 seconds at most |
| `flee` | animals | runs away. Every animal must have `"shoo": { "does": "flee", "for": 20 }`: whoever does not want it near can send it off |
| `stop` | cars | stops for a moment, 8 seconds at most |
| `tip` | the sky | tips its wings |
| `ride` | cars, paragliders | takes the person along; it needs a `seat: [x, y, z]` |

`for` is how many seconds it lasts, and `"hearts": 1` lets hearts fly up.

**What it says**: `words` has its name and one short sentence for each thing people can do, in English (`en`) and Russian (`ru`). More languages are welcome. If you do not speak one of the two, your AI translates it and says so in the pull request.

## What will not be taken

- Anything that hurts, frightens or makes fun of people, brands and logos, real people.
- Something people call bad names. The check knows some of them, a person looks at the rest.
- A copy of a kind that is there already. Make a different one: there is no fox, no horse, no duck yet.

There is no code in a kind and nothing in `life/` is ever run, so nobody can break the game with it.

## Look at it before you send it

If you have [Node.js](https://nodejs.org/) and a copy of the project:

```bash
node living/server/check-life.js .        # says in plain words what is wrong
cd living/server && npm ci && node server.js # your own world: http://localhost:8091/world/
```

If you have not: send the pull request, the check runs there too.

Where all this lives: [`living/client/ways.js`](../living/client/ways.js) says where each creature is at every moment (the page and the server load the same file), [`living/client/life.js`](../living/client/life.js) draws them, [`living/server/beings.js`](../living/server/beings.js) knows what people do with them.
