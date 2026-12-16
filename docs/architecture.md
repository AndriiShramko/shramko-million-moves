# Architecture: one small core, many games

Status: **a plan, not code.** Nothing below exists yet except the goal checker in `tools/`. It is written down so people can argue with it before we build.

The aim is many cheap tests: the same core under every idea, so trying a new game costs a folder, not a new project.

## The core

| Part | What it does |
|---|---|
| Move format | A small piece of data the player's agent writes. Never code. |
| Judge interface | `judge(move, seed) -> score, replay`. Deterministic: the same move and seed give the same score on any computer, so anyone can repeat it. |
| Replay player | Shows the replay the judge returned, so you see the world change. |
| Public ledger of moves | Every kept move with its score, seed and author. |
| Family tree | Which move was built on which, with every author kept. |

## Move format (draft)

A move is one JSON object. A first draft, open for change:

```json
{
  "game": "find-me",
  "goal": "find-me-trail-or-spiral",
  "parent": null,
  "author": "nickname",
  "said": "Two drones along the trail, three in a growing spiral from the last phone signal.",
  "data": { }
}
```

- `game`: the game id, the same list as in goal cards.
- `goal`: the slug of the goal card it answers.
- `parent`: the id of the move it improves, or `null`. This builds the family tree.
- `author`: GitHub login or nickname.
- `said`: what the player told the agent, in the player's words (kept for others to learn from).
- `data`: the part the judge reads. Its shape is defined by the game's JSON Schema (for Find Me, for example, a list of drones with a pattern for each).

Rules: data only; checked against the game's schema before the judge sees it; size limited; licence CC0-1.0.

## Judge interface

```text
judge(move, seed) -> score, replay
```

- `move`: the parsed move, already valid against the game's schema.
- `seed`: picks the case (for Find Me: the map and the hidden people of the day). Everyone on the same day gets the same seed.
- `score`: numbers defined by the game (for example: found, time). Higher is better unless the game says otherwise.
- `replay`: what the renderer needs to show what happened.

A judge must not use the network, the clock or randomness outside the seed. It must stop within a time limit set by the game.

## A game is a folder

```text
games/<id>/
  goals/          goal cards for this game
  move.schema.json
  judge.*         the judge
  renderer/       draws the replay
  README.md       rules, what is judged, weak spots
```

A platform with 3D and VR worlds can take one folder and the core and run it at home, under MIT.

## How moves get into the repo

- A player who wants to keep a move signs in, and the move becomes their commit, under their name.
- Moves are merged **in batches by the maintainers' own process**. Nobody outside gets write access.
- Players keep authorship of their commits.
- The judge runs again on the maintainers' side before a batch is merged. A move is never trusted because of what the player or the agent says.

## Open question

**What is the smallest sign-in permission that still makes the player the real author of the commit?** We will check this in the pilot. Until then we do not ask anyone to grant any permission.

## What exists today

- `tools/check_goals.py`: checks goal cards (standard library only), with tests in `tools/tests/`.
- `api/server.py`: the small feedback API of the site.
- `site/`: the site, including a small sketch of idea 1 that saves nothing.
