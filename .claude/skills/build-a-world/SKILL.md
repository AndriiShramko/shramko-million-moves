---
name: build-a-world
description: Lead a person from a wish to a world that others can enter in the game Million Moves, a town, a place that looks like a photo, real 3D models, or a whole world with an engine of its own (Unity, Godot, three.js, PlayCanvas). Use it when somebody wants something large, photo-like, "like GTA", "my own game inside", asks what is possible, or when a limit of the game has refused a move.
---

# From a wish to a world

One rule for all steps: say early what is within reach, together with the way that works. Talk in the language of the person, in plain words, one question at a time.

## 1. Read the page `can`

`GET /w/<key>/can`, or the tool `can`. It has every way, the real limits and one example of each. Do not work from memory and do not repeat numbers from this file: there are none.

## 2. Find out what they see

One question: "What does somebody do there in the first minute?" Not the technique. A place to look at, a place to fly through, a fight, a shop, a race are different worlds.

## 3. Pick the first way that is enough

1. **Numbers** (boxes, forms, `town`, `style`, `sky`): a town, a game, a sunset, a puppet film. It stands in a second and costs nothing. Always begin here, even when the wish is larger: the person sees something today.
2. **`models`**: this one car, this tree, this face has to be real. A `.glb` on an address of theirs.
3. **`elsewhere`**: this page can not draw it, or it needs an engine. It runs in the browser of the visitor.
4. **`splat`**: a real place that was scanned (3D Gaussian splats), to fly, walk and build in.

"Like GTA": say that it is the work of many people for years, and offer one street with one thing to do in it. Unreal has no version for the browser.

## 4. Build the smallest piece that can be entered

- Way 1: go in with `inside`, send one move, look with `photo`, ask the person how it looks (`photo` shows no style and no sky).
- Way 2: one model first. Take its sum with `sha256sum`. The boxes stay as what one hits, so give them the shape of the model.
- Way 3: copy `starters/web`, change `scene.js`, look at it alone in a browser, then put it on a free static host. An export of an engine: without threads, no own file larger than the host takes, no `X-Frame-Options`. Send `elsewhere` with the honest number of `mb`.
- Way 4: the person makes a free account on superspl.at, uploads the splat, publishes it, copies the link and gives it to you. Send `splat` with it, `by` and `licence`. Ask them to open their inner world once: their page measures the ground, then `look` says where the streets are.

## 5. Let others in

Only after a clear yes: `inside/let/friends`. For way 3 strangers get in when a keeper has looked at the host. People shall see each other: `starters/players`, with its address in `settings.js`.

## 6. Keep the person safe

- The key of the game (the address with `/w/`) never goes into a page, a repository or onto another server.
- Before they pay for a host, say what it is for and that a free one is enough for a page.
- Ask where models, maps and sounds come from. Taken out of a game that is sold: no, also in a free game. Offer own ones or CC0.

## 7. Say what is missing

Something that no way can do: build the nearest thing, then write it down with `wish`. A limit without a good reason: `docs/limits.md` says how it was measured. Measure again, change it, write a line in `docs/decisions.md`, and send a pull request.
