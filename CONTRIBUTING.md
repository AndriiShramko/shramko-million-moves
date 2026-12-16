# Contributing to Shramko Million Moves

Thank you for looking. This project is at the idea stage: **no game has been released, and we are choosing what to build.** So the most useful help right now is small and does not need code.

You do not need to be a programmer. If you pay for an AI assistant (Claude, ChatGPT, Gemini, Copilot or any other), it can do the technical part with you.

## You never have to learn GitHub

You talk to your agent like a player. It does the paperwork. Three ways to send a card, easiest first:

1. **Your agent has tools** (Claude Code, Codex, Copilot, Cursor and others): say "Send my card to Million Moves". It reads [AGENTS.md](AGENTS.md) and opens the pull request from your account.
2. **Your agent is only a chat:** the goal-card prompt makes it end with one ready link to GitHub's own "new file" page, already filled in. Open it, sign in, press the two green buttons ("Commit changes" or "Propose changes", then "Create pull request"). GitHub makes your copy (a "fork") and the pull request by itself.
3. **No GitHub account at all:** paste the card into the form on https://moves.flyreelstudio.eu . The card is used and your nickname is printed on it. GitHub's own list of contributors shows only people with a GitHub account (free, for people aged 13 and over), so to appear there you need one. We never create an account for anyone and never invent commit authors.

If you want to talk first, open an issue. Talking is never a step you have to pass.

## Path 1: no programming (start here)

### A. Send a goal card (about ten minutes)

A goal card is a short proposal: who needs something, what a move would look like, how a program could judge it, what could go wrong.

1. Copy the prompt from [`prompts/goal-card.txt`](prompts/goal-card.txt) (the same text is in the [README](README.md#make-your-first-move-now)).
2. Paste it into your AI assistant and answer its questions in your language.
3. Send the card it writes in one of the three ways above.

### B. If you want to understand the steps

You do not need this; the link or your agent does it. If you prefer to walk through it yourself, paste this into your agent:

```text
I want to add one file to the GitHub repo AndriiShramko/shramko-million-moves through a pull request, and I have never done it.
The file is goals/<file name>.json and its content is the card below.
Walk me through it one step at a time, in my language, using only the GitHub website (no command line) unless I say otherwise.
Explain the "Sign off" line (DCO) when we get to the commit. Never ask me for my password or a token.
<paste the card here>
```

On the GitHub website the steps are: sign in (or create a free account; you must be 13 or older), open the repo, go to the `goals` folder, **Add file > Create new file**, type the name and paste the card, then **Propose changes** and **Create pull request**. GitHub makes a copy of the repo for you (a "fork"); that is normal.

### C. Other small ways to help

- Press "I would play this" on an idea on the site.
- Comment in the issue of an idea: who would really use it, what is wrong with it, what is a cheaper test.
- Report a bug or something unclear on the site or in an issue.
- If you live with one of the problems (drone rescue, switch access, wheelchair access, crowds at events, teaching), tell us what would and would not help. That counts as much as code.

## Path 2: developers

The core and the games do not exist yet. Read [docs/architecture.md](docs/architecture.md) first; it has the draft move format, the judge interface and the open question.

Good first work:

- **A judge for one idea** (`judge(move, seed) -> score, replay`): deterministic, standard library or a small pinned dependency, with tests. Each idea's issue names an entry point and a done criterion.
- **The checker and its tests** in [`tools/`](tools/).
- **A cheap test from [docs/experiments.md](docs/experiments.md)**, written so others can repeat it.

Checks to run before you send:

```bash
python tools/check_goals.py
python -m unittest discover -s tools/tests
python -m unittest discover -s api/tests
```

Rules for code:

- Moves are data, never code. Nothing in a move is ever executed.
- A judge must give the same score for the same move and seed on any computer.
- No secrets, tokens, personal data, real addresses or faces in commits.
- One change per pull request. Say what you changed and how you checked it.
- Edits to `AGENTS.md`, `AGENT_SETUP.md`, `llms.txt`, `prompts/` or `.github/` go in a separate pull request with nothing else in it, and are checked by hand. Hidden instructions for agents (in comments, invisible characters or data) are rejected.

## Sign-off (DCO), in simple words

Every commit needs one extra line at the end of its message:

```text
Signed-off-by: Your Name <your-email@example.com>
```

It means: "I wrote this, or I have the right to send it, and I agree it is published under this project's licence." That is the [Developer Certificate of Origin 1.1](https://developercertificate.org/). It is not a contract you sign anywhere else.

- In a terminal: `git commit -s` adds the line for you.
- On the GitHub website: GitHub can add it when you commit; if you forget, we will ask you to add it before we merge.
- You may use the private e-mail GitHub gives you (`...@users.noreply.github.com`) to keep your address private.

## Licence of contributions

- Code and texts: MIT, the same as the project.
- Goal cards and moves: CC0-1.0 (public domain dedication), so anyone can use them.
- Inbound = outbound: what you send is published under the same licence.
- Do not send anything copied from a source whose licence you do not know.

## What happens after you send it

1. The automatic checks run on your pull request. If one fails, it prints what to fix; give that text to your agent.
2. A maintainer reads it. We may ask questions or suggest changes.
3. Accepted changes are merged in batches by the maintainers. Nobody outside gets write access, and you keep authorship of your commits.
4. You are credited: see [CONTRIBUTORS.md](CONTRIBUTORS.md).

We cannot promise how fast we answer. This is a small project. A polite reminder in the pull request after a while is welcome.

A card that passes the checker is well formed. It becomes a goal in a game only if a program can judge it, a wrong answer cannot hurt anyone, and a real person or group says "I would use this". See [docs/rules.md](docs/rules.md).

## Be kind

Read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Security problems go by e-mail, not in issues: [SECURITY.md](SECURITY.md).

## Talk

Issues of this repo, the form on https://moves.flyreelstudio.eu , or Andrii directly (contacts in the [README](README.md#author--working-together)).
