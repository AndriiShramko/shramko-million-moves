# More than boxes: models, and worlds on other servers

Asked for by the owner of the game on 25.12.2026: nobody shall be held back in what they can imagine, up to a world that looks like a photo, and it has to be safe for the visitor, for the owner of that world and for us.

Our server has half a processor and no graphics card. It keeps text and numbers. So there are three ways to build, and an AI picks the first one that is enough:

| Way | Where it runs | Where the files lie | What it is for |
|---|---|---|---|
| 1. `look`, forms, `town`, styles | our page | our server, as text | nearly everything, stands in a second |
| 2. `models` | our page | an address of the owner | things with real shape and skin: a car, a tree, a face |
| 3. `elsewhere` | a sealed frame in our page | a server of the owner | a whole world with an engine of its own: Unity, Godot, PlayCanvas, splats in the browser, Unreal as a video stream |

Ways 2 and 3 exist only in an inner world. **Our server never opens an address that a player gives**: only the browser of a visitor does. So nobody can use our server to reach into another network, and no file of a stranger lies with us.

This replaces the second step of the decision of 2026-12-24 about style (a program of the player in a frame that we host). A free static address does the same, and the program is never ours to hand out.

## Way 3: `elsewhere`

In a move made in the own inner world:

```js
elsewhere: { url: 'https://name.github.io/my-city/', name: 'Night city', kind: 'web', mb: 180, seats: 0 }
```

`kind`: `web` (runs in the browser of the visitor) or `stream` (a video from a graphics card of the owner). `mb`: what a visitor downloads, said to them before. `seats`: how many may be in at once, 0 is no limit; a stream needs it, because every seat costs its owner money. One inner world has one; the newest move that has it counts, and removing that move removes it.

**The address.** `https`, the usual port, a real name with a dot. Refused, each with a reason: numbers instead of a name, `localhost`, `.local`, `.internal`, `.test`, `.home.arpa`, a user or password in it, more than 300 signs, our own domain and everything under it (a page there would share our site). What stands behind `#` is cut off.

**Who sees it.** The owner at once. Friends when the owner has let them in. Everybody (`let all`) only when the host is on the list `living/server/hosts.json`, which grows by pull request after a keeper has looked. We can not pin a page on another server, it can change tomorrow; so the open door stays with people.

**The frame** (`client/beyond.js`):

- `sandbox="allow-scripts allow-same-origin allow-pointer-lock"` and nothing else: no way to move our page, open windows, download, or send forms. `allow-same-origin` gives the page back its OWN origin, which engines need for their storage; it is safe only because our own domain is refused.
- `allow="gamepad; autoplay; xr-spatial-tracking"`. No camera, microphone, place, payment, USB, clipboard. No fullscreen for the frame: our page goes fullscreen, so our bar stays.
- `referrerpolicy="no-referrer"`, and `credentialless` where the browser has it.
- Above it, outside the frame, always a bar of ours: whose world, on which host, "not a page of the game", "report", "back". Back always works and takes the frame out of the page.
- Before the first time a card: the host by name, how many MB, that this server sees the visitor's internet address, that it never needs a key or password of the game. The answer is kept per host in the browser.
- The frame loads a second page: the frame is closed and the card says so.
- While the frame is there our own picture stands still, so the graphics card belongs to it.

**What the two pages say to each other.** `postMessage`, only to and from the exact origin of `url`, only objects with `smm: 1`; everything else is dropped without a word.

| From | Message | Meaning |
|---|---|---|
| game | `{ smm: 1, t: 'hello', world: 'world12', you: { id, name, lang }, pass }` | once, after `ready` |
| world | `{ smm: 1, t: 'ready' }` | it listens now |
| world | `{ smm: 1, t: 'progress', of: 0..1 }` | loading, shown in the bar |
| world | `{ smm: 1, t: 'pass' }` | asks for a new pass; at most one a minute |
| world | `{ smm: 1, t: 'leave' }` | the visitor wants out |

`you.id` is another one in every world (made from the player and the owner with a secret of the server), so two worlds can not find out that it is the same person. A key of a player is never in a message.

**The pass** protects the owner. It is a signed line (Ed25519, form of a JWT, five minutes; `aud` the origin, `sub` the id, `world`, `name`, `exp`). The public key: `GET /api/world/pass/key`, as JWK. A server with an expensive graphics card starts a picture only for a good pass, so nobody can run up its bill by calling it directly. The page gets one from `POST /api/world/pass`, and only a person who may be in that world and has a seat gets it.

## Way 2: `models`

```js
models: { car: { url: 'https://name.github.io/things/car.glb', sha256: '<64 signs>', kb: 2400 } },
things: { taxi: { name: 'Taxi', at: [0, 5], model: { name: 'car', size: 4.5, turn: 0 }, look: [[0, 0.7, 0, 2, 1.4, 4.5, '#d8b13a']] } }
```

- `look` stays: it is what one hits, what `photo` shows, and what stands there until the model has come or when it does not come. `size` is the longest side in steps (0.1 to 60; without it the longest side of the boxes), `turn` is in degrees. The model stands on the ground with its middle over the place of the thing, its front to the south, as glTF has it. Words, moving boxes, poses and `tint` belong to the boxes and go with them.
- `kb` is the size of the file in units of 1024 bytes, rounded up: the courier stops at the first byte more. `models` and the things that wear them stand in the same move.
- What is wrong with a model is said in the answer to the move, and its thing stays its boxes.
- Only `.glb` (glTF 2.0 in one file), and the address ends with it. Skins inside as PNG, JPEG or WebP, up to 4096 dots a side. No program, no address inside, no extension we do not know. Ours reads it itself (`client/glb.js`), strictly: a number out of its range refuses the file, never the page. The owner of the world reads why on their page.
- **A model stands still, or moves as a whole** with its thing. Animations inside the file are not played; a body with bones stands as it was saved. All parts of a file are joined by their materials (60 at most), so a car of three hundred parts costs a weak card a few calls.
- Drawn: colours, colour skins, metal, roughness, relief, light of its own, clear and cut-out parts, colours on the corners, `KHR_materials_unlit`, `KHR_materials_emissive_strength`, `KHR_texture_transform`, `KHR_mesh_quantization`, `EXT_texture_webp`. Glass, varnish and cloth (`KHR_materials_transmission`, `_clearcoat`, `_sheen` and their like) are passed by. Refused: files squeezed with Draco, meshopt or Basis (each needs a program of others), lines and dots, sparse lists. A slow computer draws colour and light only.
- **The sum of the file is part of the move.** Another file at the same address does not appear. So a model is as fixed as text is.
- **The courier.** The page may talk only to our server (`connect-src 'self'`) and that stays. `/world/courier.html` is served with its own policy: `sandbox allow-scripts` (so it has no origin and can read nothing of ours) and `connect-src https:`. It fetches, stops at the size that was said, and hands the bytes over. The page takes them only from this window and only when its origin is `null`, checks the sum, and keeps the file in the browser (200 MB at most, the oldest go first). The host has to allow it (`Access-Control-Allow-Origin: *`; GitHub Pages and Hugging Face do).
- Limits, for the sake of weak graphics cards: one file 12 MB, one inner world 60 MB, 40 models, 100,000 corners and 100,000 triangles for one model, 96 MB of the graphics card for one and 320 MB for all (96 MB on a weak card), skins drawn down to 1024 dots, 512 on a weak card (there is no choice of the picture on the page yet; when there is one, 2048 belongs to the best). A file is loaded only when a thing that wears it stands near. Nothing is loaded before a visitor has said yes once for that world when it is over 10 MB or from a host that is not on the list.
- The address follows the rules of way 3. In a world that is open to all, a stranger gets only the models whose host is in `models` of the list, and sees the boxes of the others; the owner and their friends get all of them. The world can be opened all the same, because the boxes stand there anyway. The server asks the list at every answer, so a host that a keeper takes off is gone at once. `*.github.io`, `raw.githubusercontent.com` and `huggingface.co` are on it for models, because the sum pins the file.

## What an AI has to know

One page, `GET /w/<key>/can` (tool `can`): what can be built, which way for which wish, the real limits with their reason, what each way costs its owner. `rules.md` names it in one line, and every refusal that comes from a limit names the way that is wider. `starters/` in the repository holds worlds that work and can be copied: `starters/web` (three.js, one folder, for a free static address) and `starters/stream` (what stands between an Unreal stream and the game: pass and seats).

Said honestly there: a photo-like square or a race track is within reach of one person with an AI; a game like the big studios make is years of many people. Files taken out of a game that is sold may not be used.
