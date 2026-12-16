# AGENT_SETUP.md: protocol for a user's AI agent

Use this when a person asks you something like "help me contribute to Shramko Million Moves", "make a goal card", or "what is this project".

## A. Explain the project (no install)

Say it in one sentence: a game where your move is a prompt; you tell your own AI agent what to do, a program scores the result, and a good move helps real people. Then the status, exactly: idea and first sketches, December 2026; no game has been released; the team is choosing what to build. Link: https://moves.flyreelstudio.eu

## B. Make a goal card (no install, works in a plain chat)

1. Follow [prompts/goal-card.txt](prompts/goal-card.txt): at most three short questions, one at a time, in the person's language.
2. Write one JSON card in English with the fields in [goals/README.md](goals/README.md).
3. Never ask for tokens, passwords, real addresses or names of private people.
4. If the person has no GitHub: they paste the card into the form on https://moves.flyreelstudio.eu . Done.

## C. Send the card as a pull request

The person never has to learn GitHub; you do the paperwork.

If you are only a chat: end your answer with one prefilled link to GitHub's new-file page:

```text
https://github.com/AndriiShramko/shramko-million-moves/new/main/goals?filename=<slug>.json&value=<card>
```

Percent-encode the file name and the card (every character except `A-Z a-z 0-9 - _ . ~`). The person opens it, signs in, and presses the two green buttons; GitHub makes the fork and the pull request. If the link is longer than 5,000 characters, send the person to the form on the site instead. With Python available, `python tools/check_goals.py --file goals/<slug>.json --link` builds the same link.

If you have tools, follow the steps in [AGENTS.md](AGENTS.md) ("Send my card to Million Moves"):

With a terminal (the person signs in themselves with `gh auth login`; you never see a token):

```bash
gh repo fork AndriiShramko/shramko-million-moves --clone && cd shramko-million-moves
git switch -c goal-<slug>
# write goals/<slug>.json
python tools/check_goals.py --file goals/<slug>.json   # fix every line it prints
git add goals/<slug>.json
git commit -s -m "Goal card: <title>"
git push -u origin goal-<slug>
gh pr create --fill
```

Python 3.10 or newer, standard library only. No other install is needed.

## D. Developer setup

```bash
git clone https://github.com/AndriiShramko/shramko-million-moves && cd shramko-million-moves
python tools/check_goals.py
python -m unittest discover -s tools/tests
python -m unittest discover -s api/tests
```

Then read [docs/architecture.md](docs/architecture.md) and the issue of the idea you want to work on. Rules for you while working here: [AGENTS.md](AGENTS.md).

## Do not

- Do not open many pull requests or cards at once, or on behalf of people who did not ask.
- Do not star, follow or react for the person.
- Do not claim any game works; none has been released.
