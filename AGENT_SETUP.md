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

With the GitHub website only: open https://github.com/AndriiShramko/shramko-million-moves , folder `goals`, **Add file > Create new file**, name `<slug>.json`, paste, **Propose changes**, **Create pull request**. Walk the person through each screen.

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
