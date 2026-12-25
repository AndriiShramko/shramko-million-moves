# People see each other

A small server for a world of your own that is shown inside Million Moves (`../web`). It passes on where everybody is, ten times a second. It draws nothing, saves nothing and needs no packages: only Node 20 or later.

## Start it

```
PAGE=https://name.github.io WORLD=world12 node server.js
```

| Setting | What it is |
|---|---|
| `PAGE` | the address of your page, only up to the name: `https://name.github.io`, not what comes behind it |
| `WORLD` | the number of your world in the game, like `world12`: your AI reads it with the word `inside` |
| `PORT` | 8080 when you say nothing |
| `SEATS` | how many people at once, 200 when you say nothing |
| `GAME` | the address of the game, only when you run a game of your own |

Your page needs a safe address for it, `wss://people.example.com`: every host that runs Node gives one, or a proxy like Caddy in front of it. Write it into `settings.js` of your page. Opened in a browser, the same address says how many people are there.

## Who gets in

The game gives every visitor a **pass**, a signed line that is good for five minutes. `pass.js` checks the signature with the public key of the game, for which address and which world it is, and how old it is. The world matters: any player may say that their own world runs at your address, and without that check their visitors would come in, also those whom you have shut out. So nobody uses your server without the game, and you know who is who without accounts: `sub` is always the same for one person in your world.

- The pass is the first message and never stands in the address, because addresses are written into logs.
- One person has one place. A second window takes it over.
- Whoever sends too much (pings count too), too long messages or nothing for half a minute is out.
- There is no secret on this server. Never put your key of the game here.

## What it costs, honestly

The server passes on numbers, no pictures, so a small one is enough. What a host asks for it, ask the host: the game pays nothing of it. With 200 people each hears of the 60 nearest, about 30 KB a second for one person (counted from the length of a message, not measured with 200 real people).

## More than positions

A door that opens, a score, a ball: add a message in `server.js`. Believe nothing that a page sends, and decide on the server who has won.
