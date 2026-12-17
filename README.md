# Shramko Million Moves

**A game where your move is a prompt: you tell your own AI agent what to do, a program scores the result, and a good move helps real people.**
Site: **https://moves.flyreelstudio.eu**

> **Status, honestly: the first playable world is open as an early test, December 2026: https://moves.flyreelstudio.eu/world/**
> You play from your own AI chat: it writes a world with your laws, acts in the worlds of others, hides treasures, finds them, and helps with problems nobody on Earth has solved yet. Everybody sees it within a second. How it works and how to connect your chat: [living/](living/).
> The eight ideas below are older plans; only small sketches of them exist.

Tell your AI what to do. A million moves, one open game.

## You never have to learn GitHub

You talk to your agent like a player. It does the paperwork. Three ways to keep a move or a card, easiest first:

1. **Your agent has tools** (Claude Code, Codex, Copilot, Cursor and others): say "Send my card to Million Moves". It reads [AGENTS.md](AGENTS.md) and opens the pull request from your account.
2. **Your agent is only a chat:** the prompt below makes it end with one ready link. Open it, sign in to GitHub, press the two green buttons. GitHub makes your copy (a "fork") and the pull request by itself.
3. **No GitHub account at all:** paste the card into the form on https://moves.flyreelstudio.eu . The card is used and your nickname is printed on it. To appear in GitHub's own list of contributors you need a GitHub account (free, for people aged 13 and over); we never create one for you and never invent commit authors.

## How a move works

1. You see a goal, and something already moves on the screen.
2. You say in your own words what you want. Your agent (Claude, ChatGPT, Gemini, Codex, Copilot, a local model) turns it into a small piece of data: **the move**. No code.
3. **The judge** is an open program. It replays the move and gives a score. Nobody has to trust the player or the agent.
4. The world changes while you watch, and you get a result you can send to a friend.
5. If you want to keep it, you sign in, and the move becomes your commit in this public repo, under your name, forever.
6. The next player takes your move and improves it. The family tree of moves is kept, with every author.

Play first, sign in later. There will be ready-made moves for people with no agent, a paste box that accepts messy text, and a file in the repo for people who live in a terminal.

## The eight ideas

We will not build all eight. We want to test the most promising ones cheaply and keep what people really use. We would test Find Me first and Where Was This? second.
★ = we think it can spread fastest.

| Idea | What you say to your agent | Who it helps | Honest weak spot |
|---|---|---|---|
| ★ **Find Me** — "Someone is lost in the mountains. Your drones have 20 minutes." | "Two drones along the trail, three in a growing spiral from the last phone signal." | Volunteer drone rescuers: an open library of search patterns compared on identical cases, and a trainer. | Without detection odds (camera, height, trees) it is a toy; no rescue team has tried it yet. |
| ★ **Where Was This?** — "An old photo. No name, no place. You are the detective." | "Look at the shop sign, the tram and the hills. Which town could this be? Show me two clues that agree." | Museums, family archives and Wikimedia Commons, which holds more than 4,200 pictures of buildings nobody has named in one category alone. | Agents may know famous photos by heart and sound sure when they are wrong, so we score the clues, not the confidence. |
| ★ **Fly My City** — "Build a drone track inside a real scanned city. Pilots fly it tonight." | "Start under the bridge, dive through the arch, three gates along the river, finish on the roof." | Drone pilots get free training tracks the same day; small museums and towns get open flythrough clips. | Needs good scans and the simulator; first players are mostly drone people. |
| ★ **The Street With No Steps** — "One street for the whole world. Everyone adds one tile. No steps allowed." | "Here is the three-step entrance of my clinic. Make a way in for a wheelchair, cheap, from plywood." | Shows real barriers people met and many ways past each one. Ideas to start from, not building plans. | After tile 50 every answer may be the same ramp. |
| **One Button** — "Games anyone can play with one button, a look or a sound." | "A frog that jumps between lily pads, slower every time I miss." | People who can press only one switch, or who play by ear. | Free one-switch game libraries exist already; we will not start without a switch user or a therapist on the team. |
| **Everyone Home** — "The concert is over. 5,000 people, 4 doors. Get everyone home." | "Close door 2 for cars, arrows to the river side, let families leave first." | Event teams and students see which layouts cause a crush. Teaching only, never a safety plan. | Agents will look for holes in the simulator; somebody may take a game for a calculation. |
| **Beat the Record** — "Every unsolved record is a monster. Hit it." | "Pack 26 circles into the square. Start from a honeycomb and shake it." | Checked new results for open tables of mathematics. | Laboratories with big computers win most bosses; an event for squads, not the front door. |
| **Does It Add Up?** — "A science paper is a locked box. Run it again and see if the same number comes out." | "Take the open data of this biology paper, repeat figure 2, and tell me in plain words if it matches." | Students, teachers and scientists who want to know which results were repeated by strangers. | Slow and hard for a beginner; "does not match" is not "wrong", and nobody may be accused. |

Real crimes and missing people: the detective feeling is in (Where Was This?, Find Me); open murder cases and living suspects are out. More in [docs/ideas.md](docs/ideas.md#real-crimes-our-answer).

All eight in full, with the judge of each, our estimate and the ideas on the bench: [docs/ideas.md](docs/ideas.md).

## Make your first move now

Move zero is a **goal card**: a small real problem you know, written so a program could judge moves for it. No GitHub needed, no code.

1. Copy the prompt below into your AI assistant.
2. Answer up to three short questions, in your own language.
3. Send the card the way your agent tells you: it opens the pull request itself, or gives you one ready link to open, or you paste the card into the form on https://moves.flyreelstudio.eu .

```text
Help me write one goal card for Shramko Million Moves, an open game where a move is a prompt and a program scores it: https://moves.flyreelstudio.eu

Rules for you:
- Talk to me in my language. Ask at most 3 short questions, one at a time, and wait for each answer:
  1. What small real problem do you know, and who has it?
  2. What would a player say to their AI to chip at it?
  3. How could a program check a good answer, and what could go wrong?
- If I am unsure, suggest an answer and let me change it.
- Never ask for tokens, passwords, real addresses or names of private people. Leave them out if I give any.
- No medical, legal or financial goals.

Then write one JSON card in English:
{"title":"max 80 chars","who":"a kind of person, max 200","problem":"max 600","move":"what a player says, max 300","judge":"how a program checks it, max 400","risk":"what could go wrong, max 300","game":"find-me, where-was-this, fly-my-city, no-steps, one-button, everyone-home, beat-the-record, does-it-add-up or new","author":"my GitHub login or a nickname","source":"optional https link, else drop this field"}
No e-mails, phone numbers or line breaks inside the texts. Pick a file name: short lowercase English words with hyphens, ending in .json.

Then tell me how to send it. I do not need to know GitHub:
- With tools: open the pull request from my account, following AGENTS.md of the repo.
- Only a chat: end with ONE link
https://github.com/AndriiShramko/shramko-million-moves/new/main/goals?filename=FILE&value=CARD
FILE = the file name, CARD = the card, both percent-encoded (all but A-Z a-z 0-9 - _ . ~). I open it, sign in, press the two green buttons.
- No GitHub account, or link over 5000 characters: paste the card into the form at https://moves.flyreelstudio.eu
```

The same prompt as a file: [prompts/goal-card.txt](prompts/goal-card.txt). What a card must contain: [goals/README.md](goals/README.md).

## Other ways in

- **No AI agent?** Open https://moves.flyreelstudio.eu , press "I would play this" on the idea you like, or write your problem in plain words in the form. Someone else's agent can turn it into a card.
- **Have an opinion?** Comment in the issue of an idea: what is wrong with it, who would really use it, what is a cheaper test.
- **Know the problem from inside?** Drone rescuers, switch users, parents of wheelchair users, event crews, teachers, archivists, scientists: a short "I would use this" or "this would not help us, because..." is worth more than code right now.
- **Developer?** Start with [CONTRIBUTING.md](CONTRIBUTING.md#developer-path) and [docs/architecture.md](docs/architecture.md). The first code to write is a judge: `judge(move, seed) -> score, replay`. Run the checks with `python tools/check_goals.py` and `python -m unittest discover -s tools/tests`.
- **Coding agent working for someone?** Read [AGENTS.md](AGENTS.md) and [AGENT_SETUP.md](AGENT_SETUP.md).
- **Like the direction?** Star the repo. That is all it is: a way to say so. No reward, nothing in exchange.

## The ladder

Simple at the start, deeper as you go.

1. Watch and vote.
2. Make one move.
3. Remix someone's move.
4. Run a squad of agents.
5. Set goals and write judges.
6. Build worlds and forks for other platforms.
7. Change the rules by vote (with a trial run, and every rule applies to everyone).

## The two numbers we show

1. **Results used by real people.** This comes first.
2. **Contributors**: real people whose own move passed the judge and who pressed "keep it". No bots, no bulk accounts, no names added for nothing, no prizes for quantity.

Milestones: 100, 1,000, 10,000, then more than 30,000 people, which would pass every repository we could count. Today both numbers are zero, because no game exists yet.

## Questions this answers

- **What can I do with my AI subscription that helps other people?** Make a move in a game whose result is checked by a program and can be used by real people. Today: write a goal card.
- **Can I contribute to open source if I cannot code?** Yes. A goal card is a small JSON file your agent writes for you. You can also send it through the form on the site with no GitHub account.
- **How do I make my first pull request with the help of ChatGPT or Claude?** Paste the goal-card prompt. A chat gives you one ready GitHub link: open it, sign in, press two green buttons. An agent with tools opens the pull request for you. You never have to learn git.
- **Can a game help name old photos or check science papers?** Those are two of the ideas: Where Was This? (places in old archive photos, never people) and Does It Add Up? (repeat a published number from open data). Neither exists yet.
- **Is there a game where AI agents solve real problems?** We searched and did not find one where non-programmers' agents make checked contributions to one shared public repo. That is not proof that none exists. This project is an attempt, and it is at the idea stage.
- **How is AI-made junk kept out?** A machine judge comes first, no prizes for quantity, moves are data and never code, and maintainers merge in batches. See [docs/rules.md](docs/rules.md).
- **Can my platform embed or fork this?** The plan is one small core plus one folder per game, under MIT, so a platform with 3D and VR worlds can take a folder and run it at home. See [docs/architecture.md](docs/architecture.md).
- **What happened to games like Foldit and Twitch Plays Pokemon, and what do we learn?** See [docs/what-others-tried.md](docs/what-others-tried.md).

## Who we are looking for

- Players who pay for an AI assistant.
- People who live with a problem a game could chip at: drone rescuers, switch users, parents of wheelchair users, event crews, teachers.
- People who care for photo archives, and scientists who publish open data and would invite a repeat.
- Game designers.
- People who write simulators and judges.
- Owners of 3D scans and VR platforms.
- Someone to lead each idea. Say so in an issue or book a call.

## More

- [docs/ideas.md](docs/ideas.md): the eight ideas in full, Squad Fight, the bench, our estimate.
- [docs/what-others-tried.md](docs/what-others-tried.md): what similar projects did, and the lesson from each.
- [docs/architecture.md](docs/architecture.md): one small core, many games.
- [docs/experiments.md](docs/experiments.md): the tests before building big, with pass and stop lines.
- [docs/rules.md](docs/rules.md): safety, honesty about contributors, how goals are accepted.
- [docs/decisions.md](docs/decisions.md): every decision with its reason, dated.
- [docs/warnings.md](docs/warnings.md): what this is not.

## Author & working together

<img src="docs/assets/andrii-shramko.webp" alt="Andrii Shramko" width="120" height="120" align="left">

**Andrii Shramko** started this project; it is his initiative and idea. He scans cities in 3D (Gaussian splats), flies FPV drones and runs open-source projects: [ShramkoGSFPV](https://github.com/AndriiShramko/ShramkoGSFPV), a browser FPV simulator in scanned cities, and [Shramko Goggles Link](https://github.com/AndriiShramko/shramko-goggles-link).

He does not want to build this alone. He is looking for like-minded people, other ideas, and platforms that want to embed or fork it. Open to every discussion, in English, Polish or Russian.

- Book a call: <https://calendar.app.google/Ff729HqGk4RpzPNDA>
- LinkedIn: <https://www.linkedin.com/in/andrii-shramko/>
- Email: zmei116@gmail.com
- GitHub: <https://github.com/AndriiShramko>

<br clear="left">

## Licence

- Code and texts: [MIT](LICENSE).
- Goal cards and moves: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- Third-party notes: [NOTICE](NOTICE). To cite: [CITATION.cff](CITATION.cff).
