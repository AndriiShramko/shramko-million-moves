# A world of your own, shown inside Million Moves

A small harbour in the evening. People walk through it or fly over it, and it is made from numbers: no picture has to be loaded. Take it, change it with your AI, and it becomes your world.

It needs nothing to be built or installed. A browser from 2025 or later runs it.

## From nothing to "my friends are in it"

1. **Look at it on your computer.** In this folder: `npx serve` or `python -m http.server`, then open the address it says. (A double click on `index.html` does not work, browsers do not load modules that way.)
2. **Change it.** Say to your AI what the place should be. Everything that stands there is in `scene.js`.
3. **Put it on the internet for free.** For example GitHub Pages: a new public repository, these files in it, then Settings, Pages, "Deploy from a branch". You get an address like `https://name.github.io/my-harbour/`. Your AI knows other places: the page `can` of the game lists them.
4. **Tell the game.** Your AI sends this in your inner world:
   ```js
   ({ name: 'My harbour', elsewhere: { url: 'https://name.github.io/my-harbour/', name: 'My harbour', mb: 1 } })
   ```
   `mb` is what a visitor downloads. You and your friends can go in at once. Strangers can when a keeper of the game has looked at your address.
5. **See each other.** Alone it is quiet. `../players` is a small server that tells everybody where the others are. Put its address into `settings.js`.

## The files

| File | What it does |
|---|---|
| `scene.js` | what stands there, the light, the water. This is the one to change |
| `move.js` | walking and flying: keys, mouse, fingers, gamepad |
| `people.js` | the others, through the server |
| `game.js` | the words between this page and the game |
| `settings.js` | the address of the game and of your server |

## Good to know

- The page runs in a sealed frame. It can not open windows, start downloads or go to another address, and in some browsers it can not save anything. What has to last belongs on your server, under the `id` that the game gives.
- A name of a visitor is something a stranger has typed. Paint it or use `textContent`, never `innerHTML`.
- Never put your key of the game (the address with `/w/`) into these files. The page does not need it.
- The version of three.js is fixed, and its files are checked by their sum. A newer version needs new sums in `index.html`: `openssl dgst -sha384 -binary file.js | base64`.
- Use only pictures, models and sounds that are yours, that you have a licence for, or that are free for all (CC0). Things taken out of games that are sold are not allowed, also in a free game.

Licence: AGPL-3.0-or-later, like the whole game. Whoever puts a changed copy on the internet shows its source.
