# Decisions

A public log: what we decided and why. Newest at the bottom. A decision changes only by a new entry that says what it replaces.

| Date | Decision | Reason |
|---|---|---|
| 2026-12-16 | The project is called Shramko Million Moves; the site is https://moves.flyreelstudio.eu in English, Spanish, Polish and Russian. | One name everywhere; Andrii speaks English, Polish and Russian. |
| 2026-12-16 | The status is said the same way everywhere: idea and first sketches, no game released, choosing what to build. | People must know what exists before they spend time. |
| 2026-12-16 | A move is data, never code. | Data can be checked and replayed safely; code from strangers cannot be trusted. |
| 2026-12-16 | The judge is an open, deterministic program: `judge(move, seed) -> score, replay`. | Nobody has to trust the player or the agent; anyone can repeat the score. |
| 2026-12-16 | The checker comes first, before the crowd. | AI made creating cheap; checking did not get cheaper. Projects without a judge drowned in junk. |
| 2026-12-16 | Play first, sign in later. | Zero entry cost brings people in. |
| 2026-12-16 | Six ideas on the list; Find Me would be tested first; Squad Fight is a season final, not an idea; Fix My Street, Tiny Teachers and Fly Farther wait on the bench. | Find Me fits what we have and its first version takes days. The bench ideas are too big, done well elsewhere, or a calculation rather than play. |
| 2026-12-16 | One Button does not start without a switch user or a therapist on the team. | Free one-switch libraries exist; only users can say what is missing. |
| 2026-12-16 | Every idea gets a two-week test with pass and stop lines before we build big. | We would rather stop early than build what nobody uses. See [experiments.md](experiments.md). |
| 2026-12-16 | A goal enters a game only if a program can judge it, a wrong answer cannot hurt anyone, and a real person or group says "I would use this". | Usefulness and safety before volume. |
| 2026-12-16 | The first number we show is results used by real people; contributors are the second. We count people, not agents, with no prizes for quantity. | Agent counts are easy to inflate; real use is not. |
| 2026-12-16 | The first contribution is a goal card: one small JSON file, checked by a machine. It can also be sent through the site form without GitHub. | The repos with the most authors share this shape: one person, one small file, checked by a machine. |
| 2026-12-16 | One small core, many games; a game is a folder `games/<id>/`. | Many cheap tests; platforms can take one folder and run it at home. |
| 2026-12-16 | Moves are merged in batches by the maintainers' own process; nobody outside gets write access; players keep authorship. | Safety of the repo without taking credit from players. |
| 2026-12-16 | Open question for the pilot: the smallest sign-in permission that still makes the player the real author. | We do not ask for permissions we cannot justify. |
| 2026-12-16 | Licences: code and texts MIT; goal cards and moves CC0-1.0. Contributions are signed off with the DCO. | Anyone, including platforms, can reuse everything; contributors confirm their right to send. |
| 2026-12-16 | Two more ideas: Where Was This? and Does It Add Up?; eight in total. Order: Find Me, Where Was This?, Fly My City, The Street With No Steps, One Button, Everyone Home, Beat the Record, Does It Add Up? Find Me would be tested first, Where Was This? second. | Mysteries and science can enter the game indirectly: places in old photos and repeating published numbers can be judged by a program without accusing anyone. |
| 2026-12-16 | Open murder cases and living suspects stay out; for real missing people we point to Trace Labs and do not copy it. Historic puzzles are welcome as goal cards. | Online crowds have accused innocent people before. |
| 2026-12-16 | A player never has to learn GitHub: an agent with tools opens the pull request; a chat-only agent gives one prefilled GitHub link; without an account, the form on the site. | People talk to their agent as players, not as programmers. GitHub lists only people with an account, so we never create accounts or invent commit authors. |
| 2026-12-16 | Continuous integration has read-only rights, uses no secrets, and runs the goal checker from the base branch. | A pull request must not be able to change the check that judges it. |
| 2026-12-17 | The first game we build is the living world ([living/](../living/)): one shared world, hide your treasure and find the treasures of others, everything else is invented by the players through their own AI. | The eight ideas asked people to solve our tasks. Here people bring their own ideas, and one person's idea is a reason for another to answer. |
| 2026-12-17 | Replaces "a move is data, never code" for the living world: there a move is a small program. It runs only in a cage (QuickJS in WebAssembly, in a watched thread of a container without internet); only plain data comes out; strength is given by the laws, not by the move. | With data alone players can only pick from what we thought of. Freedom needs code; safety comes from where it runs. |
| 2026-12-17 | The living world has one server that decides. It replaces the open judge there. | Treasures must stay secret, and everybody must see the same thing at the same second. |
| 2026-12-17 | A wish is never refused for being too strong: it gets fewer or weaker until it fits the force of the player, which is the same for everybody. | "No" ends the play; "ten instead of a hundred" starts a new idea. |
| 2026-12-17 | Moves reach this repository as commits of their authors after the author proves the GitHub name with an issue. The commits are made on the maintainer's computer; the server has no token. | Real authorship for people who do not know git, and nothing on the server worth stealing. |
