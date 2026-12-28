// The robot that keeps the issues on GitHub the same as the list of tasks in the game (jobs.js). It runs only in the workflow tasks.yml on main,
// with the token of that run, which can write issues and nothing else. plan() says what is to do and touches nothing; run() does it, slowly.
// It knows its own issues by a hidden mark, and believes the mark only in an issue that it wrote itself or that the owner wrote. An issue
// of somebody else that a keeper took into the list ("issue": 57) gets a label and is closed at the end; its words are never touched.
// node living/server/issues.js --list prints the list, DRY=1 shows what it would do.
'use strict';
const { Jobs, FILES, MARK, REF, JUDGE, HARD } = require('./jobs.js'),
  { doors } = require('./standing.js');
const REPO = 'AndriiShramko/shramko-million-moves',
  GAME = 'https://moves.flyreelstudio.eu',
  DAY = 864e5,
  WEEK = 7 * DAY;
// new ones a day and a week, changed ones in one run, and the pause between two new ones. Everybody who writes in the name of the project shares one bigger
// ceiling, 100 a day: four runs by the clock are 70 at most
const LIMITS = { day: 10, week: 20, edits: 15, pause: 65000, breath: 5000 };
const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  date = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
  };
// words from a list inside a page of GitHub stay words: no person is called, no number becomes a link, no markup works
const md = (s) =>
    String(s || '')
      .replace(/\s+/g, ' ')
      .replace(/@/g, '(at)')
      .replace(/[\\`*_{}[\]<>#|!~]/g, '\\$&')
      .trim(),
  flat = (s) =>
    String(s || '')
      .replace(/\s+/g, ' ')
      .replace(/@/g, '(at)')
      .trim(),
  dot = (s) => (/[.!?…]$/.test(s) ? s : s + '.');
const same = (s) =>
    String(s || '')
      .replace(/\r\n/g, '\n')
      .trim(),
  NOWLINE = /<!-- now -->[^]*?<!-- \/now -->/,
  own = (i) => !i.pull_request && ((i.user || {}).login === 'github-actions[bot]' || i.author_association === 'OWNER');
const markOf = (i) => {
  const l = [...String(i.body || '').matchAll(MARK)];
  return l.length && String(i.body).startsWith(l[0][0]) ? l[0][1] : '';
};

// ---------- the text of one issue ----------
const now_ = (s) =>
  `<!-- now -->${!s ? 'Nobody is at it now.' : s.s === 'sent' ? `Something came in on ${date(s.day)} and is being checked. A better one is welcome all the same.` : `Somebody in the game is at it, until ${date(s.day).replace(/ \d{4}$/, '')} at the latest. You may begin all the same: the better one goes in.`}<!-- /now -->`;
const GETS = (j) =>
  j.gain
    ? j.gain
    : j.kind === 'game'
      ? 'When a keeper has taken your change in, your name stands on it, here and in the game, and everybody plays with it.'
      : j.judge === 'official'
        ? 'Your name in the game beside what you did, and there on the site of that project, if they show names.'
        : j.judge === 'count' || j.judge === 'read'
          ? `Your name in the game beside the answer, and on it in the open folder.${j.to === 'folder' ? '' : ' A result that is new for the world is one you can bring to those who keep the record.'}`
          : 'When a keeper has seen that somebody else gets the same, your name stands on it, here and in the game.';
// where an answer goes, for somebody who reads it on GitHub
const TO_ = {
  asker:
    'Somebody asked for it in public, at the place it comes from, and answers are welcome there: you can bring yours there yourself, in your own words. The game never writes there.',
  folder:
    'Into the open folder of this repository, with the place it comes from named. Nobody there has asked for it, so please write to nobody.',
};
const month = (s) => {
  const [y, m] = s.split('-');
  return m ? `${MONTHS[m - 1]} ${y}` : y;
};
function result(j) {
  if (j.here) return j.here; // work that is never over says itself what one does here
  if (j.where)
    return `**Here, with a pull request.** Make your own copy (Fork), change it, send it: [how](https://github.com/${REPO}/blob/main/CONTRIBUTING.md) (CONTRIBUTING.md). You need not ask first. Write \`smm:${j.ref}\` into its text, then the game knows that it belongs here.`;
  if (j.judge === 'official')
    return '**Here.** Do it on the site of that project, as their rules say. Then write a comment in one sentence: what you did, and the page where one can see it.';
  if (j.folder)
    return `**Here.** Write a comment with what came out and how somebody else can do the same again. The whole card with its small steps: [${j.folder}](https://github.com/${REPO}/tree/main/${j.folder}).`;
  return `**Here.** Write a comment with your answer and everything that somebody else needs to do the same again: the program, the numbers, the steps.${/^job\//.test(j.ref) ? ` Longer than a comment? A pull request with a file in \`answers/${j.ref.slice(4)}/\` ([how](https://github.com/${REPO}/blob/main/answers/README.md)).` : ''}${j.how ? ` The form of an answer: ${md(j.how)}` : ''}`;
}
// what a person gives to their own AI, tried by fresh ones that knew nothing else (28.12.2026). The first is for a change of the code, the second for an answer
const CODE = (ref, list) =>
    `Help me with one task of the open game Shramko Million Moves: ${ref}. Its entry stands in ${list} of https://github.com/${REPO} . Read CONTRIBUTING.md and AGENTS.md there first. I may be no programmer: explain every word you need from me.
Get the code onto my computer; my own copy on GitHub (a fork) is needed only for sending. node -v must say 20.19 or newer; if it is older, install the current LTS from nodejs.org with me. Run "npm ci --ignore-scripts --prefix" for living/server, living/tools and site. Only then run "node living/tools/check.mjs release" once in the background, before you change anything: it takes 5 to 10 minutes and the whole computer. What is red already is not my fault: tell me what it is and go on.
If something is broken, make it happen first and show me a picture of it, also 375 and 320 wide when it is about the page, and say in one sentence why it happens. It happens in another way than the entry says, or not at all? Tell me what you saw, look into git log for a repair, and repair only what is left. If nothing is left, stop, and offer me one sentence for the task on GitHub that says so.
If the task is a new thing, read how one knows that it is done, then ask me what I want it to be, with an example that I can simply agree to.
Change only what this task needs, never known.json or jobs.json. If it is code, add a check and show me its result twice: red without your change, green with it. Then run the formatter and "check.mjs commit".
Before the first commit tell me which name and e-mail everybody will see, and offer the private address of GitHub; if my computer has none for git yet, ask me. After the commit run "check.mjs release" once more.
Start my own world on this computer with the change in it; if there is nothing to look at yet, build it there. Give me the link straight to it, tell me what to do there, and how I stop it and start it again. What only a person can do, ask me to do it, and write in the pull request whether it was done.
Write the text of the pull request with smm:${ref} in it and show it to me. Send anything only when I say yes.`,
  ANSWER = (ref, list) =>
    `Help me with one open problem from the game Shramko Million Moves: ${ref}. Its entry stands in ${list} of https://github.com/${REPO} , how an answer looks stands in answers/README.md there. Read both first.
Open the source that the task names. Look at that place, in the folder answers/ and in the task on GitHub whether somebody has answered it already. Tell me in two sentences what is known and what is not.
Do the first step of the task (the field "first") with me: give me one link or one picture, ask what I see and wait for my answer. If I can not tell, go on, and write that no person looked.
Then do the rest. Write down every step, program and number, so that a stranger can do the same again, and check the result once more in a second way. Keep what was seen apart from what we guess. Where the task leaves a limit open, choose one and say so. If it does not work out, say that: it is an answer too.
A short answer is one comment for the task on GitHub; a longer one is the file that answers/README.md describes, sent as a pull request. Ask me which name shall stand on it, and show it to me. Send it only when I say yes. Write to nobody else, unless the task itself says that answers are welcome there.`;
// only for what stands in one of the two lists and is answered here: work that is never over and the sites of others have words of their own
function prompt(j) {
  const list = /^known\//.test(j.ref)
    ? 'living/server/known.json'
    : /^job\//.test(j.ref)
      ? 'living/server/jobs.json'
      : '';
  if (!list || j.here || j.folder || j.judge === 'official' || (j.state && j.state !== 'open')) return '';
  return `<details><summary><b>Give this to your AI</b></summary>\n\n\`\`\`text\n${(j.where ? CODE : ANSWER)(j.ref, list)}\n\`\`\`\n\n</details>`;
}
const door = (j, game) =>
  `<${game}/world/?${j.ref.replace(/^problem\//, 'problem=').replace(/^(?=[a-z]+\/)/, 'job=')}>`;
function body(j, state, game = GAME) {
  const l = [
    `<!-- smm:${j.ref} -->`,
    `**${j.kind === 'game' ? 'What is wrong or missing' : 'What it is about'}.** ${md(j.what)}`,
  ];
  if (j.who) l.push(`**Whom it helps.** ${md(j.who)}`);
  if (j.finder) l.push(`**Found by.** ${md(j.finder)}, who plays the game.`);
  l.push(
    `**The first 10 minutes.** ${md(j.first)}`,
    `**How one knows that it is done.** ${dot(md(j.done))}`,
    `**Who says so.** ${JUDGE[j.judge]}`,
  );
  if (j.where) l.push(`**Where.**\n${j.where.map((w) => `- \`${w.file}\`: ${md(w.what)}`).join('\n')}`);
  if (j.source && j.source.length)
    l.push(
      `**Where it comes from.** ${j.source.map((u) => `<${u}>`).join(' ')}${j.licence ? ` (${md(j.licence)})` : ''}${j.since ? ` Open since ${/^\d{4}-\d\d-\d\d$/.test(j.since) ? date(j.since) : month(j.since)}.` : ''}${j.looked ? ` Looked at on ${date(j.looked)}: still open.` : ''}`,
    );
  if (j.to) l.push(`**Where an answer goes.** ${TO_[j.to]}`);
  if (j.care) l.push(`**Take care.** ${md(j.care)}`);
  l.push(
    `**How long.** ${{ easy: 'Easy', middle: 'Middle', hard: 'Hard' }[j.hard]}, about ${j.minutes < 90 ? `${j.minutes} minutes` : `${Math.round(j.minutes / 60)} hours`} with an AI beside you.`,
    `**What you get.** ${GETS(j)}`,
    now_(state),
    '---',
    '### Two doors to the same task',
    result(j),
    ...(prompt(j) ? [prompt(j)] : []),
    `**In the game, without a GitHub account.** ${door(j, game)} Your own AI takes it with you, step by step, and hands it in for you.`,
  );
  return l.join('\n\n').replace('-->\n\n', '-->\n');
}
// what stands there when it is over
// a solved one has a house in the town of the solved ones (solved.js): the link opens its card there
const house = (j, game) =>
  ` It has its place in the Town of Solved Problems: <${game}/world/?solved=${j.ref.replace(/^problem\//, '')}>`;
const over = (j, game) =>
  j.state === 'over'
    ? `**It is over in the game since ${date(j.when)}.** How it ended: ${door(j, game)}${j.won ? house(j, game) : ''}`
    : j.state === 'repaired'
      ? `**Done on ${date(j.when)}**${j.by ? ` by ${md(j.by)}` : ''}${j.pr ? `, with #${j.pr}` : ''}. Thank you! It is in the game for everybody.${j.kind === 'game' ? '' : house(j, game)}`
      : `**It stays as it is.** ${md(j.why)}`;
const ended = (j, game) => body(j, null, game).replace(NOWLINE, () => `<!-- now -->${over(j, game)}<!-- /now -->`);
const labels = (j) => ['game-task', 'help wanted', ...(j.hard === 'easy' ? ['good first issue'] : [])],
  title = (j) => flat(j.title).slice(0, 120);
// what the game says about who is at it: only numbers of the list, three words and a day come through; over only for a problem, whose card does not know it
function stateOf(x) {
  if (!x || typeof x !== 'object' || !x.jobs || typeof x.jobs !== 'object' || Array.isArray(x.jobs)) return null;
  const out = {};
  for (const [k, v] of Object.entries(x.jobs).slice(0, 5000))
    if (
      REF.test(k) &&
      v &&
      (['hands', 'sent'].includes(v.s) || (v.s === 'over' && k.startsWith('problem/'))) &&
      /^\d{4}-(0[1-9]|1[0-2])-\d\d$/.test(v.day || '')
    )
      out[k] = v.won ? { s: v.s, day: v.day, won: 1 } : { s: v.s, day: v.day };
  return out;
}

// ---------- what is to do ----------
// o: jobs the list, issues what GitHub has (open and closed), state stateOf() or null when the game is silent, game its address, now
function plan(o) {
  const L = LIMITS,
    acts = [],
    open = [],
    notes = [],
    mine = new Map(),
    byNo = new Map(o.issues.map((i) => [i.number, i])),
    refs = new Map(o.jobs.map((j) => [j.ref, j]));
  for (const i of o.issues)
    if (own(i)) {
      const r = markOf(i);
      if (r && (!mine.has(r) || i.number < mine.get(r).number)) mine.set(r, i);
    }
  const S = (j) => (o.state || {})[j.ref],
    still = (j) => {
      const s = S(j);
      return s && s.s === 'over' ? Object.assign({}, j, { state: 'over', when: s.day, won: s.won }) : j;
    },
    fresh = (ms) => [...mine.values()].filter((i) => o.now - Date.parse(i.created_at) < ms).length,
    room = Math.max(0, Math.min(L.day - fresh(DAY), L.week - fresh(WEEK)));
  for (const j of o.jobs.map(still)) {
    if (j.issue) {
      const i = byNo.get(j.issue);
      if (!i || i.pull_request || i.state !== 'open') continue;
      if (j.state !== 'open')
        acts.push({
          do: 'set',
          n: i.number,
          ref: j.ref,
          state: 'closed',
          reason: j.state === 'repaired' ? 'completed' : 'not_planned',
        });
      else if (!(i.labels || []).some((l) => l.name === 'in-the-game'))
        acts.push({ do: 'mark', n: i.number, ref: j.ref, add: 'in-the-game' });
      continue;
    }
    const i = mine.get(j.ref);
    if (!i) {
      if (j.state === 'open') open.push(j);
      continue;
    }
    if (i.state !== 'open') {
      if (j.state === 'open')
        notes.push(
          `${j.ref} is open in the list and #${i.number} is closed: a keeper decides which of the two is right`,
        );
      continue;
    }
    if (j.state !== 'open') {
      acts.push({
        do: 'set',
        n: i.number,
        ref: j.ref,
        title: title(j),
        body: ended(j, o.game),
        state: 'closed',
        reason: j.state === 'stays' ? 'not_planned' : 'completed',
      });
      continue;
    }
    let b = body(j, S(j), o.game);
    if (!o.state) {
      const was = NOWLINE.exec(same(i.body));
      if (was) b = b.replace(NOWLINE, () => was[0]);
    }
    if (same(i.body) !== same(b) || i.title !== title(j))
      acts.push({ do: 'set', n: i.number, ref: j.ref, title: title(j), body: b });
  }
  for (const [r, i] of mine)
    if (!refs.has(r) && i.state === 'open')
      acts.push({ do: 'set', n: i.number, ref: r, state: 'closed', reason: 'not_planned' }); // it left the list
  const near = (j) => HARD.indexOf(j.hard) * 10 + ['game', 'people', 'check', 'world'].indexOf(j.kind);
  open.sort((a, b) => near(a) - near(b));
  const news = open
    .slice(0, room)
    .map((j) => ({ do: 'open', ref: j.ref, title: title(j), body: body(j, S(j), o.game), labels: labels(j) }));
  if (open.length > news.length) notes.push(`${open.length - news.length} more wait for their day`);
  return { acts: [...acts.slice(0, L.edits), ...news], notes };
}

// ---------- the part that talks to GitHub ----------
// o: jobs, fetch, sleep(ms), now(), log(line). code 0: all well, 1: GitHub refused something and nothing more was sent, 2: not allowed to run here
async function run(env, o = {}) {
  const fetch = o.fetch || globalThis.fetch,
    sleep = o.sleep || ((ms) => new Promise((r) => setTimeout(r, ms))),
    now = o.now || Date.now,
    log = o.log || console.log,
    game = env.GAME || GAME,
    base = `https://api.github.com/repos/${REPO}`;
  if (env.GITHUB_REPOSITORY !== REPO || env.GITHUB_REF !== 'refs/heads/main' || !env.GITHUB_TOKEN) {
    log('It runs only on main of ' + REPO + ', in its workflow.');
    return { code: 2 };
  }
  const ask = async (method, at, b) => {
    const r = await fetch(at.startsWith('/') ? base + at : at, {
      method,
      headers: {
        authorization: 'Bearer ' + env.GITHUB_TOKEN,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'million-moves-tasks',
        ...(b ? { 'content-type': 'application/json' } : {}),
      },
      body: b ? JSON.stringify(b) : undefined,
      signal: AbortSignal.timeout(30000),
    });
    return r;
  };
  const issues = [];
  for (let p = 1; p <= 30; p++) {
    const r = await ask('GET', `/issues?state=all&per_page=100&page=${p}`);
    if (!r.ok) {
      log(`GitHub does not show the issues (${r.status}), nothing was changed`);
      return { code: 1 };
    }
    const l = await r.json();
    issues.push(...l);
    if (l.length < 100) break;
    if (p === 30) {
      log('more issues than this robot reads: nothing was changed');
      return { code: 1 };
    }
  }
  let state = null;
  try {
    const r = await fetch(`${game}/api/world/jobs/state`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    state = r.ok ? stateOf(JSON.parse((await r.text()).slice(0, 1e6))) : null;
  } catch (e) {
    /* the game sleeps: the tasks are the same without it */
  }
  if (!state) log('the game did not say who is at what, those lines stay as they are');
  const p = plan({ jobs: o.jobs, issues, state, game, now: now() });
  for (const n of p.notes) log(n);
  if (!p.acts.length) {
    log('nothing to do');
    return { code: 0, done: 0 };
  }
  if (env.DRY) {
    for (const a of p.acts) log(`would ${a.do} ${a.ref}${a.n ? ' #' + a.n : ''}${a.state ? ' ' + a.state : ''}`);
    return { code: 0, done: 0 };
  }
  const stop = (a, r) => {
    log(`${a}: GitHub said ${r.status}. Nothing more is sent in this run.`);
    return { code: 1 };
  };
  let wrote = 0,
    last = 0;
  for (const [name, color, description] of [
    ['game-task', '7a5cff', 'A task that stands in the game and here'],
    ['in-the-game', '7a5cff', 'Taken into the list of tasks of the game'],
    [
      'found-problem',
      '1d9a6c',
      'Somebody found a real problem that nobody has solved',
    ] /* the form sets it, GitHub leaves out a label that does not exist */,
  ]) {
    const r = await ask('GET', '/labels/' + name);
    if (r.status === 404) {
      const m = await ask('POST', '/labels', { name, color, description });
      if (!m.ok) return stop('label ' + name, m);
      await sleep(LIMITS.breath);
    } else if (!r.ok) return stop('label ' + name, r);
  }
  for (const a of p.acts) {
    if (a.do === 'open') {
      const wait = last ? LIMITS.pause - (now() - last) : 0;
      if (wait > 0) await sleep(wait);
      last = now();
    } else if (wrote) await sleep(LIMITS.breath);
    const r =
      a.do === 'open'
        ? await ask('POST', '/issues', { title: a.title, body: a.body, labels: a.labels })
        : a.do === 'mark'
          ? await ask('POST', `/issues/${a.n}/labels`, { labels: [a.add] })
          : await ask(
              'PATCH',
              `/issues/${a.n}`,
              Object.assign(
                a.title ? { title: a.title, body: a.body } : {},
                a.state ? { state: a.state, state_reason: a.reason } : {},
              ),
            );
    if (!r.ok) return stop(`${a.do} ${a.ref}`, r);
    wrote++;
    log(`${a.do} ${a.ref} ${a.n ? '#' + a.n : '#' + (await r.json()).number}`);
  }
  return { code: 0, done: wrote };
}
const list = () =>
  new Jobs({
    known: FILES.known,
    jobs: FILES.jobs,
    TASKS: require('./tasks.js').TASKS,
    doors: doors(),
    problems: require('path').join(__dirname, '..', '..', 'problems'),
  }).all();
module.exports = { plan, body, run, stateOf, LIMITS };
if (require.main === module) {
  if (process.argv.includes('--list'))
    for (const j of list()) console.log(`${j.ref}  ${j.state}  ${j.hard}  ${j.title}`);
  else
    run(process.env, { jobs: list() }).then(
      (r) => {
        process.exitCode = r.code;
      },
      (e) => {
        console.log('stopped:', e.message);
        process.exitCode = 1;
      },
    );
}
