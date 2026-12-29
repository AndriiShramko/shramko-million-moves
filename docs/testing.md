# What is checked, and when

One command knows every check of the game. It needs Node.js 20.19 or newer and, once, from the root of the repository:

```bash
npm ci --ignore-scripts --prefix living/server
npm ci --ignore-scripts --prefix living/tools
npm ci --ignore-scripts --prefix site        # for facts, and for the checks that open a page; they use your Chrome
```

## You changed something

```bash
node living/tools/check.mjs for            # what to run for the files you changed (or: for living/client/race.js)
node living/tools/check.mjs commit         # before every commit, under a minute
node living/tools/check.mjs release        # before you send it: everything that a release needs
```

A Windows without a graphics card: set `NO_GPU=1`, then Chrome draws with the processor. An older Node is refused before anything runs, so it leaves no red behind.

A line begins with `ok` or `RED`. What your computer can not do (no Chrome, no Python, no Docker) is named and is not red; CI and the maintainer run it. A release without Docker: push the commit to the branch `release`, wait for CI, and when its job `containers` is green, write that down for `nginx`, `doors` and `fakehub`: `check.mjs done nginx green "CI run <number>"`.

## Five kinds

| Kind | When | Red means |
|---|---|---|
| `commit` | before every commit, all of them, under a minute | no commit |
| `release` | before every release, always whole: the suite of the world in four parts, the API, the list of facts, a world that begins today | the release script stops by itself |
| `part` | before a release that changed its part of the code; git says whether it did | the release script stops by itself |
| `live` | right after every release, on the running game, in a real browser | repaired or rolled back at once |
| `rare` | after so many days or releases; every release takes the two that have waited longest, `check.mjs due` names them | a line among the known faults, or no release when it hurts people |

`deploy/world.sh` and `deploy/deploy.sh` ask `check.mjs release --gate` before they send anything and write down what they brought out. The gate wants a clean
folder, and what was green for the same content already is not run twice. Then: `node living/tools/check.mjs live`.

## A new check

1. See the fault first: the check has to be **red without your change**. Without touching the files:
   `BREAK='{"file":"living/server/x.js","from":"text that stands there once","to":""}' NODE_OPTIONS="--require $PWD/living/tools/checks/break.cjs"` before the command.
2. Where it belongs: rules, numbers and addresses of the server into a file of `living/server/test/` (`run.js` calls it); what a person sees or drives into
   `living/tools/browser/`, which opens the page of a world in Chrome; the running game only for what no copy can show.
3. Give it a line in [living/tools/checks/list.json](../living/tools/checks/list.json): one plain sentence that says what it proves, the command, the kind, and
   which parts of the code it speaks of (`about`). A check file without a line, or a file of the code that no check speaks of, turns `commit` red.
4. A person had found the fault? `node living/tools/check.mjs found people "what was wrong" <check that sees it now>`. A check found it: `found check "..."`.

An obligatory check has to be worth its time on every release. Which kind? It guards what every player meets: `release`. It guards one part: `part`. It is
slow, needs a person, or guards what seldom changes: `rare`. A rare one that has found a fault twice moves up; a slow one whose faults another check sees as well
moves down, with the reason in the text of the commit.

**The line in ten seconds.** A file `living/server/test/x.js`: under `"suite"` add `"x.js": ["One sentence that says what is proved.", ["server/x", "client/x"]]`. No
check but a helper of one: under `"helpers"` add `"living/server/test/x.js": "what it is for"`. Then `node living/tools/check.mjs run list`; it names what is missing.

**A check that needs a server** exports `server(test)` and its name goes into `OWN` in `living/server/test/groups.js` (or into `WITH`, then a server is given to it: `server(test, req, world)`).
It takes its port and its patience from `own-server.js`: `freePort()`, `answers(base, process)`, and `saved(base)` where it waits for the disk. Never wait for a
number of seconds when you can ask: on a full computer the seconds are too few, on an empty one too many.

## What the game can do, and who checks it

`node living/tools/check.mjs functions` reads from the code what an AI can say, the addresses, the buttons, the vehicles with keys, finger and radio, the
kinds of races, the settings of a pilot and the pages of the site, and names the checks that speak of each. `--page FILE` writes it as a page for people. A new function without a check turns
`commit` red. The ones that nobody has checked until now stand in [functions.json](../living/tools/checks/functions.json) under `holes`; this list only grows
shorter. "Speaks of" means that a check uses the word; whether it asks enough is for you to read.

Do the checks see it when something breaks? `node living/tools/broken.mjs` breaks the places of [broken.json](../living/tools/checks/broken.json) one after
the other, in memory only, and names every break that nobody noticed. With words behind it only those: `broken.mjs race.js`. You changed something that would
hurt people? Put the line that guards them there.

## Red

- The last output of every check lies in `work/checks/last/`, the log in `work/checks/log.jsonl` (`check.mjs log`); git takes neither. All working copies on one computer share them.
- Red once and then green on the same code: the check shakes, and that green does not count. Find out why, write it down
  (`check.mjs shaky <check> "why"`), repair it (`check.mjs repaired <check>`). Until somebody has said why, the gate stays shut.
- Everything on one computer: only one whole suite at a time, or both are slow and time limits lie.
- `node living/tools/check.mjs share` deals the suite out to its four parts anew, by the times of the last whole run.
