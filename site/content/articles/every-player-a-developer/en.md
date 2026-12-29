---
title: Every player comes with their own developer
description: In Million Moves the AI you play with can also repair and change the game. How a wish becomes code, what your agent does by itself, what is checked first.
published: 2026-12-29
updated: 2026-12-29
picture: clay-street
alt: A wide city street that looks made of clay: brick houses, trees, small people and old cars under a blue sky with thick clouds
credit: Khreshchatyk in Kyiv, as my agent built it in my world inside the game. Streets and houses: © OpenStreetMap contributors.
---

Million Moves is a free 3D game in the browser that you play by talking to your own AI. When something breaks or you dislike a rule, the same AI can change the code of the game: in its own copy, with checks, while you watch. If you say yes, it sends the change to us under your name.

## How a street of clay got into the game

On 25 December I was an ordinary player. I asked my chat to build Khreshchatyk, the main street of Kyiv, and I wanted it to look like a clay cartoon. The game had no such look.

My agent's first answer was a separate little game beside ours. I sent it back: build it in the same world where everybody plays, and put whatever is missing into the code. That evening it sent [a change of about five thousand lines](https://github.com/AndriiShramko/shramko-million-moves/pull/24). Forty-four minutes later it was in the main code.

Now anybody can ask their AI for a town of clay, with houses, trees and people who walk about. It began with one wish of one player.

## What your agent does by itself

You say it in plain words: "this is broken", "this rule is unfair", "I miss this". Then your agent goes through it step by step:

1. **It looks for the cause.** The game tells it what your page and the server noticed. Often the mistake sits in something you built, and it is repaired on the spot.
2. **It writes the fault down** when the game itself is to blame. The note reaches us, and you need no GitHub account for it.
3. **It asks whether you want to repair it together,** and makes a copy of the whole game on your computer. The copy has a world of its own, so nothing you try there touches the real one.
4. **It writes a check that fails because of the fault,** and then repairs the code until that check passes.
5. **It lets you play the repaired copy.** "It works" is your word, not the agent's.
6. **It sends the change only after your yes,** from your GitHub account. If you have none, it hands the change in through the game.

For all of this the agent needs a terminal, like the one Claude Code or Codex has. An ordinary chat can still help you change a word or a colour on the GitHub website: it says what to write, and you press the buttons.

## What we check before everybody gets it

Here is a real case from 29 December. Our list of faults said: a link to a world that no longer exists shows you another world and doesn't say a word about it. In a trial, one of our agents took a clean copy of the game and repaired this for one kind of link.

When we checked its work, we found four kinds of such links, so all four were repaired. The new check was red on the old page and green on the new one. Then the full set ran, 1,065 checks that day. The server saved a copy of the world with everything people had built, and only then did the new version go out. After that we opened all four kinds of links again, in the live game. [The task is closed](https://github.com/AndriiShramko/shramko-million-moves/issues/14).

A change doesn't get in if somebody loses what they built because of it, or if it lets players' programs out of the closed box they run in. Whatever we decide, you get the reason, even when it is a no. And when a fault is repaired, everybody who reported it hears that from their own AI, with the name of the person who fixed it.

## More players, more hands

From 16 to 29 December 2026 the code of the game got 776 changes, not counting merges. I'll say it straight: so far all of them come from me and my agents. No repair from an outside player is in the game yet, and yours may well be the first.

Usually every new user makes the queue of wishes longer. I want to find out whether here every new player can make it shorter, because they bring somebody who can do the work. I wrote about what this means for software in general in [my main article](https://shramko.flyreelstudio.eu/en/articles/software-is-over/?utm_source=moves&utm_medium=article&utm_campaign=software-is-over).

## How to try it

1. [Open the world](@world), press "Connect my AI" and give the line to your agent.
2. Build something, so that you see how the game works.
3. Ask: "How can I help the game?" It will offer you one small open task.

Would you rather start with the code? Give your agent the page [Your own copy](https://github.com/AndriiShramko/shramko-million-moves/blob/main/docs/your-own-copy.md). This is an early test: the game changes every day, and things do break.

## Short answers

### Do I have to be a programmer?

No. You say what is wrong and how it should be, and you try the result. The agent reads and writes the code.

### Can my change break the game for others?

Your copy is separate from the real game. Your change reaches others only after it has passed the checks and we have looked at it.

### Can I keep my change to myself?

Yes. The code is open under the AGPL licence, so you may change it for yourself. If you let other people use your version, you have to open its code to them too.

### What does it cost?

The game is free and needs no sign-up. You use the AI you already have, and its usual limits apply.
