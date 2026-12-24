---
name: change-the-mechanics
description: Think through and build a change of how the game Million Moves works, what a player gets or pays for what (force, coins, treasures, thanks, fame, permissions, real problems, drones). Use it when somebody says "it would be better if", "why only", "that is unfair", "I would do it differently", or wants to balance, change or add a rule of the game.
---

# Change what is given for what

Any player may change how the game works. You think it through with them; they decide. Talk in their language, in plain words, one question at a time. Do not defend the game: it is as good as the last idea somebody had for it.

Before you begin, say in two sentences what for what it is today. The numbers stand in `docs/mechanics.md`, in the game at `mechanics` (never from memory). Then ask what they would do. What they say goes down word for word: it stands at the top of the pull request.

## 1. For which trouble, or for which joy?

Write it in one sentence of the person: "I hid my treasure for three days and got nothing for it." No sentence, no change: ask what happened to them. Look into `docs/decisions.md` and at the end of `docs/mechanics.md`. It was decided on purpose? Tell them the reason, and ask what they think of it. A reason can be old. What stays as it is (safety, kindness, no power for money, nobody loses their world) is not up for change.

## 2. What for what

- Who does something, and what does it cost them: coins, force, time, courage?
- Who gives and who gets? Is it the same person?
- Where do the coins or the force come from, and where do they go? From nowhere means there will be more and more of them. To nowhere means somebody loses something.
- What happens on the first day, after a month, and when a thousand people do it at once?

## 3. Who is worse off?

Go through them one by one and say it aloud, also when the answer is "nobody":

- a newcomer who came a minute ago, and a child who plays with a parent;
- somebody who is alone and has no friends here;
- somebody who is hunted by another player;
- a greedy player who does only this, all day long: how much do they get?
- a hundred made-up players of one person: what do they get together?

Somebody is worse off? Change the idea until they are not, or say it openly in the pull request.

## 4. Try it small

- Rules of their own world can do it (`rules`, `zones`, `on`, `pay`, `let`)? Then build it there first, today, and let people play. It needs no GitHub, and often it is all they wanted.
- Otherwise in an own copy of the game: `cd living/server && npm ci --ignore-scripts && npm start`, then http://localhost:8091/world/ .
- Two or three made-up players show what a rule does with people: `node living/tools/try-mechanics.mjs --out before.json` before the change, `node living/tools/try-mechanics.mjs --against before.json` after it. An ordinary one, a greedy one and a newcomer play for a minute, and you see their coins, force and fame. Show it to the person. It is a try-out, not a proof: real people find other ways.

## 5. Build it

1. A test in `living/server/test/` that fails before the change and passes after it. See it fail first.
2. The change, as small as it can be. Nobody loses what they have already.
3. The row in `docs/mechanics.md`. `node test/run.js mechanics` says which row does not fit the code.
4. One line at the end of `docs/decisions.md`: the day, what was decided, why. It replaces an older one? Say which.
5. The AIs of all players must hear of it: one entry at the top of `living/server/news.json`, what an AI does differently now, then `node living/server/news.js --seal` from the root of the repository.
6. All tests: `node test/run.js` in `living/server`.

## 6. Send it

- One change, one pull request, from the person's own account, and only after their clear yes. "Ok" or "you decide" is not a yes to publishing. Say before what becomes public: their GitHub name, their words, the code. Not under 13.
- Fill in `.github/PULL_REQUEST_TEMPLATE/mechanics.md`. What the person decided stands at the top, in their own words.
- Write only what the test and the try-out really said.
- Promise nothing. What decides stands in `CONTRIBUTING.md`; the number of votes does not decide, and a "no" comes with a reason too.
- They do not want GitHub, or it did not work out? The idea stays written down in the game (`wish` with the part of the map), and the makers read it.
