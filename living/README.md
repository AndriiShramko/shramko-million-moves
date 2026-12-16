# The living world

One shared world that people extend by talking to their own AI. Play: **https://moves.flyreelstudio.eu/world/**

**The game in one line:** hide your treasure so that nobody finds it, find the treasures of others. Guards, dogs, banks, detective agencies, dragons, schools: all of that is invented by the players. There is no list of allowed things.

## Play with your own AI

1. Open https://moves.flyreelstudio.eu/world/ and press "Play with my AI". Type a name.
2. Copy the sentence you get and send it to your chat (Claude Code, Codex, Cursor). It contains your personal address.
3. Say what you want in plain words: "make a dragon that guards my yard", "dig a moat with bulldozers, right before their eyes", "open a bank where others can hide their treasures".

Claude in the browser connects with one button on the same panel. Chats that cannot open addresses (most of the free ones) get a prompt to copy and a box to paste the answer.

## What happens to your words

```
you -> your AI -> one small piece of code (a move) -> the sandbox on the server -> everybody's screen, within a second
                                                                                -> this repository, under your GitHub name
```

- Your AI reads one page of rules: `https://moves.flyreelstudio.eu/play`.
- The move runs only inside a cage (QuickJS in WebAssembly): no files, no network, no clock, little memory, little time. What comes out of it is plain data.
- The laws are the same for everybody and live in [server/laws.js](server/laws.js): strength costs force, everybody has the same amount, a wish that is too strong gets smaller, it is never refused.
- The server keeps the secrets (where the treasures lie). The browser only shows.

## Your name among the authors

Ask your AI: "put my moves on GitHub". It gives you a link to a prefilled issue; press Create. The issue proves that the player is you. After that each of your moves becomes a commit in [moves/](moves/) with you as the author, the earlier ones too. Nobody needs write access: the commits are made on the maintainer's computer by [tools/moves_to_git.py](tools/moves_to_git.py), the server has no token. Without a GitHub account you lose nothing in the game.

## Change the laws, the engine, the look

The world itself is open code too. Ideas that a move cannot do (a new law, another sky, boats, music) are pull requests to this folder.

| Folder | What is inside |
|---|---|
| `server/` | the world: `laws.js` (prices and limits), `world.js` (what happens), `cage.js` and `cage-thread.js` (where moves of players run), `server.js` (addresses for agents, MCP, browser), `guide.md` (the page every AI reads) |
| `client/` | what you see: one page, three.js |
| `seed/` | the four villagers who lived here first; they are ordinary moves, good examples |
| `moves/` | moves of players, one file each |
| `tools/` | moves into git |

Run it at home, with an empty world of your own:

```bash
cd living/server
npm ci --ignore-scripts
npm test
npm start        # http://localhost:8091/world/
```

three.js r128 (`client/three.min.js`) is MIT, copyright three.js authors. QuickJS is MIT, by Fabrice Bellard and Charlie Gordon; the WebAssembly build is quickjs-emscripten by Jake Teton-Landis, MIT.
