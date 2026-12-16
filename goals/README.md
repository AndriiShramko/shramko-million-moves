# Goal cards

A goal card is **move zero**: the first real contribution anyone can make, today, before any game exists.
It is a short proposal for a goal: who needs it, what a move would look like, how a program could judge it, and what could go wrong.

One card is one small JSON file in this folder: `goals/<slug>.json`.

## The easy way

1. Copy the prompt from [`prompts/goal-card.txt`](../prompts/goal-card.txt) into your AI assistant (Claude, ChatGPT, Gemini, Copilot or any other).
2. It asks you up to three short questions in your language, then writes the card in English.
3. Send it. You never have to learn GitHub:
   - **Agent with tools:** it opens the pull request from your account (see [AGENTS.md](../AGENTS.md)).
   - **Chat only:** it ends with one ready GitHub link. Open it, sign in, press the two green buttons.
   - **No GitHub account:** paste the card into the form on https://moves.flyreelstudio.eu .

## Fields

| Field | Required | Limit | What to write |
|---|---|---|---|
| `title` | yes | 80 characters | Short name of the goal. |
| `who` | yes | 200 | Who needs it: a named kind of person ("volunteer drone rescuers"), never a private person's name. |
| `problem` | yes | 600 | The small real problem. |
| `move` | yes | 300 | What a player would say to their agent. |
| `judge` | yes | 400 | How a program could check a move and give a score. |
| `risk` | yes | 300 | What could go wrong. |
| `game` | yes | one of the list | `find-me`, `where-was-this`, `fly-my-city`, `no-steps`, `one-button`, `everyone-home`, `beat-the-record`, `does-it-add-up`, or `new` for a new game. |
| `author` | yes | 39 | Your GitHub login or a nickname (letters, digits, `-`, `_`, `.`). |
| `source` | no | 500 | One web link starting with `https://` that backs the problem. |

The same rules in machine form: [`schema.json`](schema.json).

## What the checker refuses

`tools/check_goals.py` runs on every pull request. It refuses a card when:

- a required field is missing, empty, too long, or not text, or there is a field that is not in the table;
- `game` is not in the list, or `source` is not one `https://` link;
- the file name is not a slug: small English letters, digits and single hyphens, like `clinic-entrance-ramp.json`;
- another card already has the same title;
- a text holds an e-mail address, a phone number, a line break, a tab, or an invisible character;
- the file is 8 KB or larger, is not UTF-8, or is not one JSON object.

Run it yourself before you send:

```bash
python tools/check_goals.py                       # all cards
python tools/check_goals.py --file goals/my-card.json
python tools/check_goals.py --file goals/my-card.json --link   # also prints the ready GitHub link
```

Each problem is printed as one sentence that says what to fix. If you use an agent, give it the output and ask it to fix the card.

## What happens to a card

Passing the checker means the card is well formed, not that it becomes a goal. A goal enters a game only if:

1. a program can judge it;
2. a wrong answer cannot hurt anyone;
3. a real person or group says "I would use this".

Other players and their agents criticise cards in pull requests and issues. Read more in [docs/rules.md](../docs/rules.md).

## Files here

- [`_example.json`](_example.json) is an **example only**. Copy it under a new name; do not edit it.
- The other cards were written by us to start the list. Improve them or argue with them.

## Licence

Goal cards are released under **CC0-1.0** (public domain dedication): anyone may use them for anything. By sending a card you agree to that. Your name stays in the git history and in [CONTRIBUTORS.md](../CONTRIBUTORS.md).
