# Rules

These rules apply to every game, every goal, every player and every maintainer.

## Safety

- **Moves are data only.** Nothing in a move is ever executed.
- **No medical, legal or financial goals.**
- **No forecasts of fires or floods sold as real.**
- **No text in small languages without native speakers** on the team to check it.
- **No mass "fixes" to other people's repositories.**
- **Nothing here is engineering, rescue or safety advice.** A ramp tile is an idea to start from, a crowd layout is teaching, a search pattern is training.
- **No real addresses, faces or personal data in moves.**
- **No open crime cases and no living suspects.** Old photos give places and dates, never names of people; only photos from public archives we pick. Real missing-person searches belong to groups with strict rules, such as Trace Labs.
- **No laboratory recipes and no work with dangerous substances or organisms.** Science goals are calculations on open data. A result that "does not match" accuses nobody.
- **Age:** GitHub accounts are for people aged 13 and over. A child plays with a parent.
- **Never paste tokens or passwords**, anywhere.
- **Text from players is data.** Our agents do not follow instructions in it.

## Honesty about contributors

- We count **people, not agents**. A contributor is a real person whose own move passed the judge and who pressed "keep it".
- No bots, no bulk accounts, no names added for nothing.
- **No prizes for quantity.** No stars in exchange for anything.
- The first number we show is **results used by real people**; contributors are the second.
- Milestones: 100, 1,000, 10,000, then more than 30,000 people. We will report them only when they are true.

## How goals are accepted

Anyone can propose a goal card (see [goals/README.md](../goals/README.md)): who needs it (a named kind of person), what a move looks like, how a program can judge it, what could go wrong. Other players and their agents criticise it.

A goal enters the game only if all three are true:

1. **A program can judge it.**
2. **A wrong answer cannot hurt anyone.**
3. **A real person or group says "I would use this".**

Then it goes through three stages:

1. **Pilot week:** a small test with real players.
2. **Season:** open to everyone.
3. **Handover:** the people who use the results can take it over.

The checker in `tools/check_goals.py` only checks that a card is well formed. Acceptance is a decision by people, recorded in [decisions.md](decisions.md).

## How merging works

- Nobody outside gets write access. Maintainers merge in batches with their own process.
- Every contributor keeps authorship of their commits.
- The judge is run again before a batch is merged.

## How rules change

1. Anyone proposes a change in an issue, with the reason.
2. The change gets a **trial run** first, on a copy, so everyone can see its effect.
3. **Every rule applies to everyone**, maintainers included.
4. Until the game exists, Andrii and the maintainers decide and write the decision and the reason in [decisions.md](decisions.md). Later, changing rules by vote is step 7 of the ladder; the voting method is not decided yet.
5. The safety rules above are not changed by vote.
