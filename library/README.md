# The Library

Things that players of [Shramko Million Moves](https://moves.flyreelstudio.eu) gave to the open code of the game. Every file here is one thing: a house, a creature, a machine, a game with its own rules. Any player can call it into their own world by name, and the name of its author stays on it.

## How a thing gets here

You never have to write this file yourself. When something you made in the game is visited, used or liked, your AI asks whether you want to give it to the Library. If you say yes:

1. A page opens with your thing, its name and what you said.
2. With a GitHub account you follow the steps on one page: GitHub opens with the file already written, and a few green buttons make a pull request from **your own account**. Without an account, making one takes two minutes (GitHub asks you to be 13 or older).
3. A maintainer looks at it and merges it. From then on every player can use it, and you hear about it each time.

Coming from the game and looking at a pull request page? Change nothing, press **Create pull request**.

## What a file looks like

`library/NN/pID/name.js`, where `pID` is your player number in the game, `NN` its last two digits, and `name` a short English name in small letters, digits and `-`. The game writes the first lines:

```js
// Blue well
// by Ola (player p7, code 0123456789) for Shramko Million Moves
// I said: "a blue well in the middle of my yard". My AI wrote the code. I give it under the AGPL-3.0-or-later licence.
({ name: 'Blue well', things: { well: { look: [[0, 0, 0, 1, 1, 1, '#3366ff']] } } })
```

The rest is the move itself, the same JavaScript object your AI sent to the world. The code runs only inside the game, in the same closed cage as every move: it cannot read files, open the network or reach anybody's computer. CI here only reads the files (the check is `living/server/check-library.js`, taken from the main branch); nothing in this folder is run on GitHub.

## Rules

- Your own thing only, sent from your own account. One thing per file; changes to your own files are welcome.
- Nothing that would be refused in the game: no personal data, no hate, nothing that pretends to be a real organisation.
- Files here are under the AGPL-3.0-or-later licence, as the first lines say, and so are the moves in the game: everybody may use and change them, and what is made from them stays open too.
- Only the maintainer (Andrii Shramko) and his own agents, on his own accounts, write to `main`. Nobody else gets write access: every change from anybody else comes as a pull request from their own fork, and the maintainer checks and merges it.
