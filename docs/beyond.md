# More than boxes: models, and worlds on other servers

Asked for by the owner of the game on 25.12.2026: nobody shall be held back in what they can imagine, up to a world that looks like a photo, and it has to be safe for the visitor, for the owner of that world and for us.

Our server has half a processor and no graphics card. It keeps text and numbers. So there are three ways to build, and an AI picks the first one that is enough:

| Way | Where it runs | Where the files lie | What it is for |
|---|---|---|---|
| 1. `look`, forms, `town`, styles | our page | our server, as text | nearly everything, stands in a second |
| 2. `models` | our page | an address of the owner | things with real shape and skin: a car, a tree, a face |
| 3. `elsewhere` | a sealed frame in our page | a server of the owner | a whole world with an engine of its own: Unity, Godot, PlayCanvas, three.js, all of it in the browser of the visitor, for many visitors at once |

Ways 2 and 3 exist only in an inner world. **Our server never opens an address that a player gives**: only the browser of a visitor does. So nobody can use our server to reach into another network, and no file of a stranger lies with us.

This replaces the second step of the decision of 2026-12-24 about style (a program of the player in a frame that we host). A free static address does the same, and the program is never ours to hand out.

## Way 3: `elsewhere`

In a move made in the own inner world:

```js
elsewhere: { url: 'https://name.github.io/my-city/', name: 'Night city', mb: 180, seats: 0 }
```

The world runs in the browser of the visitor, like a professional browser game: the files come from any static host, and when its people are to see each other, its page connects to a server of its owner that passes on numbers and no pictures. Pictures made on a server (pixel streaming) are refused, also as `kind: 'stream'`: one graphics card holds one or a few people. That is a decision of the owner of the game, 25.12.2026.

`mb`: what a visitor downloads, said to them before; without it the visitor reads that nobody has said it. `seats`: a ceiling for whoever has a server that holds only so many, 0 or nothing is no limit. Only the owner of the inner world can say it, not whoever may build there. One inner world has one; the newest move that has it counts, and removing that move removes it.

**The address.** `https`, the usual port, a real name with a dot. Refused, each with a reason: numbers instead of a name, `localhost`, `.local`, `.internal`, `.test`, `.home.arpa` and other names that lead nowhere in public, names that stand for any number (`nip.io`), a dot at the end, a space or an invisible sign, a user or password in it, more than 300 signs, our own domain, everything under it and beside it (`*.flyreelstudio.eu`: a browser counts all of them as one site with ours). What stands behind `#` is cut off.

**Who sees it.** The owner at once. Friends when the owner has let them in. Everybody (`let all`) only when the host is in `worlds` of the list `living/server/hosts.json` (it is empty at the start; `models` there is another list), which grows by pull request after a keeper has looked. We can not pin a page on another server, it can change tomorrow; so the open door stays with people.

**The frame** (`client/beyond.js`):

- `sandbox="allow-scripts allow-same-origin allow-pointer-lock"` and nothing else: no way to move our page, open windows, download, or send forms. `allow-same-origin` gives the page back its OWN origin, which engines need for their storage; it is safe only because our own domain is refused.
- `allow="gamepad; autoplay; xr-spatial-tracking"`. No camera, microphone, place, payment, USB, clipboard. No fullscreen for the frame: our page goes fullscreen, so our bar stays.
- `referrerpolicy="no-referrer"`, and `credentialless` where the browser has it (only Chrome). There the storage of the world is empty at every visit, and Safari gives such a frame no IndexedDB at all: a world must not count on saving anything in the browser. What has to last is kept on the server of its owner, by `you.id`.
- The page of that world has to allow a frame: no `X-Frame-Options`, no `frame-ancestors` against us. Our pages never send `Cross-Origin-Opener-Policy` or `Cross-Origin-Embedder-Policy`, because hosts like GitHub Pages could not be shown then. So a world has no `SharedArrayBuffer`: an engine is built without threads.
- Above it, outside the frame, always a bar of ours: whose world, on which host, "not a page of the game", "report", "back". Back always works and takes the frame out of the page.
- Before the first time a card: the host by name, how many MB, that this server sees the visitor's internet address, name in the game and language, that it never needs a key or password of the game. The answer is kept per host in the browser, with the MB; a bigger download is asked about again.
- The frame loads a second page: the frame is closed and the card says so. So a world never loads itself again and never goes to another address; the tricks that do it to get threads (`coi-serviceworker`) do not work here.
- The owner changes the word while somebody is in: the frame is closed and the card asks again.
- While the frame is there our own picture stands still, so the graphics card belongs to it.

**What the two pages say to each other.** `postMessage`, only to and from the exact origin of `url`, only objects with `smm: 1`; everything else is dropped without a word.

| From | Message | Meaning |
|---|---|---|
| game | `{ smm: 1, t: 'hello', world: 'world12', you: { id, name, lang }, pass }` | once, after the first `ready` |
| game | `{ smm: 1, t: 'pass', pass }` | the answer to `pass` of the world |
| world | `{ smm: 1, t: 'ready' }` | it listens now |
| world | `{ smm: 1, t: 'progress', of: 0..1 }` | loading, shown in the bar |
| world | `{ smm: 1, t: 'pass' }` | asks for a new pass, after `hello`; at most one a minute, more are dropped. The answer comes as `pass`, or not at all when the server does not answer |
| world | `{ smm: 1, t: 'leave' }` | the visitor wants out |

`you.id` is another one in every world (made from the player and the owner with a secret of the server), so it says nothing outside of that world. `you.name` is the public name in the game: two worlds that compare names can still guess that it is the same person, and a name can change. So a world knows people by `id`, and shows `name` as plain text, never as HTML. A key of a player is never in a message.

**The pass** protects the owner. It is a signed line (Ed25519, form of a JWT, five minutes; `iss` the address of the game, `aud` the origin, `sub` the id, `world`, `name`, `iat`, `exp`; `alg` in its head is `EdDSA`). Whoever tries it checks the signature, `iss`, `aud`, `world` and `exp`: any player may give the address of somebody else for their own world, so `aud` alone lets in whoever they let in. The public key: `GET /api/world/pass/key`, as JWK. The server with which a world connects its players lets in only a good pass: so it knows who is who without an account of its own, and nobody uses it without the game. The page gets one from `POST /api/world/pass`, and only a person who may be in that world and has a seat gets it. The pass can be used again until it ends, so that server keeps one place for one `sub`.

**A seat** (`POST /api/world/seat`) is counted by our server: one for each person, also with two tabs (the newer one has it). The page says every 20 seconds that it is there. The seat is free when it leaves, or after 90 silent seconds.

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
- **The courier.** The page may talk only to our server and to the store of the splats (way 4), never to an address of a player, and that stays. `/world/courier.html` is served with its own policy: `sandbox allow-scripts` (so it has no origin and can read nothing of ours) and `connect-src https:`. It fetches, stops at the size that was said, and hands the bytes over. From a host on the list it does not follow a server that sends on to another address (GitHub Pages does it for a name of one's own), because nobody asked the visitor about that one; only hosts under `jumps` of the list may (Hugging Face keeps its files so). The page takes them only from this window and only when its origin is `null`, checks the sum, and keeps the file in the browser (200 MB at most, the oldest go first). The host has to allow it (`Access-Control-Allow-Origin: *`; GitHub Pages and Hugging Face do).
- Limits, for the sake of weak graphics cards: one file 12 MB, one inner world 60 MB, 40 models, 100,000 corners and 100,000 triangles for one model, 96 MB of the graphics card for one and 320 MB for all (96 MB on a weak card), 12 million triangles for all that stand around (1.2 million on a weak card; the heaviest model gives way to its boxes), skins drawn down to 1024 dots, 512 on a weak card (there is no choice of the picture on the page yet; when there is one, 2048 belongs to the best). A file is loaded only when a thing that wears it stands near. Nothing is loaded before a visitor has said yes once for that world when it is over 10 MB or from a host that is not on the list.
- The address follows the rules of way 3. In a world that is open to all, a stranger gets only the models whose host is in `models` of the list, and sees the boxes of the others; the owner and their friends get all of them. The world can be opened all the same, because the boxes stand there anyway. The server asks the list at every answer, so a host that a keeper takes off is gone at once. `*.github.io`, `raw.githubusercontent.com` and `huggingface.co` are on it for models, because the sum pins the file.

## What an AI has to know

One page, `GET /w/<key>/can` (tool `can`): what can be built, which way for which wish, the real limits with their reason, what each way costs its owner. `rules.md` names it in one line, and every refusal that comes from a limit names the way that is wider. `starters/` in the repository holds worlds that work and can be copied: `starters/web` (three.js, one folder, for a free static address) and `starters/players` (a small server that connects the people of a world: it tries the pass and passes on where everybody is).

Said honestly there: a photo-like square or a race track is within reach of one person with an AI; a game like the big studios make is years of many people. Files taken out of a game that is sold may not be used.

## Way 4: `splat`, a real place inside our own engine

Decided by the owner of the game on 25.12.2026, together with "no video streams". A scan of a real place (Gaussian splats) becomes the ground and the walls of an inner world, and everything of the game works in it: things, drones, shots, villagers.

What the AI tells its person: make a free account on SuperSplat (superspl.at), upload the splat there, publish it, copy the link of the scene, give it to me. The same way as in the simulator ShramkoGSFPV.

```js
splat: { url: 'https://superspl.at/scene/70b50d42', name: 'Old town', at: [0, 0], up: 0, turn: 0, size: 1, by: 'who made the scan', licence: 'CC BY 4.0' }
```

- Our server reads only the id of the scene (6 to 32 hex signs) out of the link and keeps it. It never opens it. Every other address is refused with the four steps above. `at` is where the middle of the scene (its 0,0,0) lies, in steps from the middle of the world; `up` lifts it, `turn` is in degrees, `size` 0.02 to 50. One world has one: the newest move that brings one counts, and it goes with its move. A town may stand beside it.
- The page of the visitor fetches the scene from the public store of SuperSplat (one fixed host in `connect-src` of /world) and draws it in the same picture as our things, so that a thing behind a wall is behind it.
- The walls of the scene are where a drone hits, a shot ends and a person stands. They are its voxels; a scene that was published without them gets coarse ones, which the page makes from the splats around the start.
- Our server knows no walls. The page of the owner measures the ground once and sends it (`POST /api/world/splat`) as a grid of at most 128 by 128 whole numbers: how high the ground is, and where one can walk to from the start. Only the key of the owner's own page may do that, only for the scene that stands there now. So things stand on the street or on the roof, `up` counts from there, people walk around the houses, whoever comes in arrives where the scene begins, and `look`, `around` and `photo` tell the AI where streets and roofs are. The gates of a track and the floors of the levels count from height 0 as everywhere.
- Nothing goes to the store before the visitor has said yes, the owner too. One card (`client/ask.js`, the same as for models) names the host and the most that will come: 250 MB, 60 MB on a phone or a weak graphics card, 800 MB for the finer picture. The page counts and stops there. The answer is kept in the browser for this scene. After a no the land stands there as a plain model of its heights, hard and playable, and a line under the picture loads the scan later.
- Weak graphics cards first: a budget of splats for each step of quality, levels of detail, near first. The coarsest files come first: the whole place is there in rough after a few megabytes.
- Only scenes that a person may show: own ones, or ones whose author allows it. The page can not ask SuperSplat who the author is (its list answers only its own site), so the AI says it: `by` and `licence`. They and the link of the scene always stand under the picture; without `by` the link alone.
- What the page can open: scenes published as SOG, with levels or as one file, which is what SuperSplat makes of an upload today. An older scene (one .ply), a moving one, a private or a deleted one is told in a plain sentence, and the world stays as it is.
