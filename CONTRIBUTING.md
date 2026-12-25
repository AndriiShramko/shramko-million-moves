# Contributing to Shramko Million Moves

Thank you for looking. You do not need to be a programmer: if you have an AI (ChatGPT, Claude, Gemini or another one), it does the technical part with you. There are four ways to help, easiest first.

## 1. From the game: give a thing to the Library

This is how most people become contributors. Play first: https://moves.flyreelstudio.eu/world/

When something you made is visited, used or liked, your AI asks whether you want to give it to the Library, the open code of the game (three times at most, and never again after a "never"). Say yes, later or never; nothing changes in the game if you say no. If you say yes, the thing becomes one file in [library/](library/), sent from **your own GitHub account**:

1. **A page with the steps.** It shows your thing, its name and what you said, then opens GitHub with the file already written, or with an empty field where you paste it with one shortcut. Change nothing else; press **Fork this repository** (only the first time), **Commit changes...**, **Propose changes** and **Create pull request** (twice). No GitHub account yet? Making one takes two minutes; GitHub asks you to be 13 or older.
2. **Terminal commands** the game gives your AI, if you already use GitHub on your computer. You only sign in; your AI runs the rest.

What a file looks like and the rules: [library/README.md](library/README.md). In short: your own thing only, one thing per file, nothing that would be refused in the game.

### Or add an animal

The hares, cats, dogs, cars and paragliders of the world are small files without any code in [life/](life/). Tell your AI: "Read https://github.com/AndriiShramko/shramko-million-moves/blob/main/docs/add-an-animal.md and make a hedgehog with me." It takes about five minutes, in the browser, with four green buttons: [docs/add-an-animal.md](docs/add-an-animal.md).

## 2. Translate the page

The game speaks English. Any player can translate the page into any language with their own AI: ask it "translate the game into Polish" (or any language). Your AI sends the words through the game, and they appear on the page at once. A word nobody has translated yet is taken at once; a word somebody else already translated changes only when a second player sends the same. The languages that live in the repository ([living/client/lang/](living/client/lang/)) change by a pull request.

The languages kept in the repository are in [living/client/lang/](living/client/lang/). A pull request that fixes a word there is welcome.

## 3. Something is broken: your AI can repair it

Tell your AI in the game what is wrong, in your own words: "something is broken here: ...". It looks at what your page and the server noticed, helps right away if it can, and writes the rest down. That note has arrived, you need no GitHub for it. Then it asks once whether you want to repair it together:

- **Your AI can run commands on your computer** (Claude Code, Codex, Cursor, Gemini CLI): it makes your own copy of the code, finds the place, writes a check that fails, repairs it, runs all checks and lets you try the game at home. Only after your clear yes it sends the pull request from your account.
- **It can not:** a small change in one file (a word, a translation, a number, a colour) goes over the website of GitHub. Your AI tells you exactly what to find, what to write there and which button comes next.
- **Neither:** then the note is enough.

You have no fault of your own and want to help? Ask your AI "how can I help the game?". It knows the open small things from [living/server/known.json](living/server/known.json) and offers one that suits you. When something is repaired, everybody who told about it hears it from their AI, with the name of the one who did it.

Without the game: open an issue of the kind "Bug", its fields are the same as those of the note. Dangerous for others (a way into another person's world, a key that can be seen, code outside of its cage)? Never an issue: [SECURITY.md](SECURITY.md).

What a good repair looks like, for you and your AI:

1. See the fault yourself in your own copy (`cd living/server && npm ci --ignore-scripts && npm start`, then http://localhost:8091/world/).
2. Add a check to `living/server/test/` that fails because of it: `node test/run.js "words of its name"`.
3. Repair it as small as it can be, one thing in one pull request. The same check passes, then all of them.
4. In the text: what was wrong, what changed, what the checks really said. If it stands in `known.json`, set `state` to `repaired`, with the day in `when`, your name in `by` and your number in the game (`p12`) in `player`: then the game tells everybody who waited for it.

## 4. Code of the engine

The world itself is open: the server, the cage that runs moves, the laws, the picture, the real problems and their checks. Ideas a move cannot do (a new law, another sky, boats, music) are pull requests.

**You play and miss something, or do not like a rule?** Tell your AI: "I wish the game itself could ..." or "I want this rule to be different". It writes the idea down and asks once whether you want to send it. You can send it as a suggestion (an issue with the text already written) or let your AI build it in your own copy of the code, run the tests and send a pull request. Both go out from your own GitHub account and only after your yes.

### Change what is given for what

Anybody may think through and change how the game works: what a wall costs, what a treasure is worth, what one gets for a thank-you. [docs/mechanics.md](docs/mechanics.md) is the map of it, with every number and the reason; a test keeps it equal to the code. Tell your AI "it would be better if ..." or "that is unfair": it says what for what it is today, asks what you would do, and builds it with you, first in your own world or in your own copy. How a change is thought through: [the skill change-the-mechanics](.claude/skills/change-the-mechanics/SKILL.md), good reading for people too.

For the pull request take the template [mechanics.md](.github/PULL_REQUEST_TEMPLATE/mechanics.md) (add `?template=mechanics.md` to the address of the new pull request, or let your AI copy it). What decides is the same for everybody, the keepers too:

- the checks are green, with a new one that failed before the change;
- nobody loses what they have;
- it is kind: a newcomer, a child, somebody alone or hunted is not worse off;
- it was tried, and the text says what came out;
- it does one thing.

The keepers answer with a reason, also when it is a no. The number of votes does not decide. What stays as it is, and why, stands at the end of the map.

Start with [living/README.md](living/README.md) and the map in the [README](README.md#for-programmers).

You changed what the AIs of players work from (the rules, the tools, the map of what is given for what)? Tell them: an entry at the top of [living/server/news.json](living/server/news.json), then `node living/server/news.js --seal` from the root of the repository. Only the wording changed: `node living/server/news.js --words-only "why"`. After a merge keep the entries of both sides and seal again.

What the game can do, for whom it is and which AI can play stand once, in [site/content/facts.json](site/content/facts.json). You add, change or take away such a thing? Change its entry and build the site (`cd site && npm ci --ignore-scripts && node build.mjs && node tools/check-facts.mjs`): the page for AIs and `llms.txt` follow by themselves, and the check names every other text that is not true any more.

Run the checks before you send. CI runs these and a few more (problems, the site, the list of facts; all in [.github/workflows/ci.yml](.github/workflows/ci.yml)):

```bash
# the world (Node.js 20+)
cd living/server
npm ci --ignore-scripts
node test/run.js

# the Library check (from the repository root; it only reads files)
node living/server/check-library.js .

# the animals and cars in life/ (it only reads files too)
node living/server/check-life.js .

# the look of the code, the map of it, the sizes of files and functions
npm ci --ignore-scripts --prefix living/tools
node living/tools/format.mjs
npm run check --prefix living/tools

# the small API of the site (Python 3.10+, standard library only)
python -m unittest discover -s api/tests
```

### A good pull request

- Does **one thing**, and says in one or two sentences what changed and how you checked it.
- Comes with a test when it changes what the world does.
- Keeps the cage closed: code of players runs only inside QuickJS, never outside it, and nothing in `library/` is ever run by CI.
- Has no secrets, tokens, personal data, real addresses or faces.
- Changes agent-steering files (`AGENTS.md`, `AGENT_SETUP.md`, `llms.txt`, `.github/`) only in a pull request of their own, checked by hand. Hidden instructions for agents (in comments, invisible characters or data) are rejected.
- Does not change a decision silently: decisions and their reasons are in [docs/decisions.md](docs/decisions.md); propose a change in an issue.

## Sign-off (DCO), in simple words

Every commit of engine code needs one extra line at the end of its message:

```text
Signed-off-by: Your Name <your-email@example.com>
```

It means: "I wrote this, or I have the right to send it, and I agree it is published under this project's licence." That is the [Developer Certificate of Origin 1.1](https://developercertificate.org/). It is not a contract you sign anywhere else.

- In a terminal: `git commit -s` adds the line for you. The commands the game gives for the Library already use it.
- Coming from the game through the page with the steps: the first lines of your file already say that you give it under the MIT licence. You need to do nothing more.
- You may use the private e-mail GitHub gives you (`...@users.noreply.github.com`) to keep your address private.

## Licence of contributions

- Code and texts: MIT, the same as the project.
- Files in `library/`: MIT, as their first lines say.
- Moves that stay only in the game: CC0-1.0 (public domain dedication).
- Inbound = outbound: what you send is published under the same licence.
- Do not send anything copied from a source whose licence you do not know.

## What happens after you send it

1. The automatic checks run on your pull request. If one fails, it prints what to fix; give that text to your AI.
2. A maintainer reads it, and may ask questions or suggest changes.
3. The maintainer merges accepted pull requests. Only the maintainer (Andrii Shramko) and his own agents, on his own accounts, write to `main`. Nobody else gets write access: every change from anybody else comes as a pull request from their own fork, and the maintainer checks and merges it. You keep authorship of your commits.
4. You are credited: see [CONTRIBUTORS.md](CONTRIBUTORS.md).

There are no coins, prizes or rewards for pull requests, stars or forks. We cannot promise how fast we answer; this is a small project. A polite reminder in the pull request after a while is welcome.

## Be kind

Read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Security problems go by e-mail, not in issues: [SECURITY.md](SECURITY.md).

## Talk

Issues of this repository, the Feedback button on https://moves.flyreelstudio.eu , or Andrii directly (contacts in the [README](README.md#author)).
