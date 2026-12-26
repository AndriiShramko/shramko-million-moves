// One list of everything that somebody can take and do here, whoever wrote it down: faults of the game (known.json), wishes and problems of the
// world that a keeper took into the list (jobs.json), the troubles of the characters (tasks.js), and problems of people whose card lies in
// the open repository (problems/), and work that is never over (standing.js). Everything has ONE number in the game and on GitHub, for example known/two-equal-news. The game (works.js) and
// the robot that writes the issues (issues.js) read the same view from here, so what stands in the one stands in the other.
// Nothing in here was written by a stranger just now: every file comes through a keeper. It is still cleaned like the words of anybody.
'use strict';
const fs = require('fs'),
  path = require('path');
const { DIR } = require('./check-problems.js'),
  { readKnown } = require('./tell/known.js'),
  { nasty } = require('./problems/clean.js'),
  { topic, twin, since, TO } = require('./gate.js'),
  { found } = require('./found-jobs.js');
const HARD = ['easy', 'middle', 'hard'],
  STATES = ['open', 'repaired', 'stays'],
  KINDS = ['wish', 'world', 'check'],
  TIME = { easy: 15, middle: 60, hard: 180 };
const FIELDS = [
  'id',
  'kind',
  'title',
  'what',
  'first',
  'done',
  'who',
  'judge',
  'source',
  'since',
  'to',
  'field',
  'licence',
  'looked',
  'where',
  'hard',
  'minutes',
  'likes',
  'said',
  'state',
  'when',
  'by',
  'player',
  'pr',
  'why',
  'issue',
  'size',
];
const REF = /^(known|job|task)\/([a-z0-9][a-z0-9-]{0,39})$|^(problem)\/(r\d{1,9})$/,
  MARK = /<!-- smm:((?:known|job|task)\/[a-z0-9][a-z0-9-]{0,39}|problem\/r\d{1,9}) -->/g;
// what an open problem of the world is about, and who can say that an answer is right
const AREAS = ['maths', 'computing', 'sky', 'earth', 'nature', 'language', 'history', 'places', 'society', 'arts'],
  JUDGES = ['keeper', 'second', 'official', 'count', 'document'];
const { unseen } = require('./laws.js'),
  HIDDEN = { test: (s) => unseen(s) || /[\t\r\n]/.test(s) },
  ADDRESS = /https?:|www\.|@|\/w\/|\b\d{1,3}(?:\.\d{1,3}){3}\b/,
  day = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s));
const SAID = ['title', 'what', 'first', 'done'],
  LONG = { title: 100, what: 700, first: 400, done: 300, who: 100, licence: 80, by: 40, why: 400 };

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
function textFault(o, k, must, at = k) {
  const v = o[k];
  if (v === undefined && !must) return '';
  if (typeof v !== 'string' || !v.trim() || v.length > LONG[k]) return `${at}: a text of at most ${LONG[k]} signs`;
  return HIDDEN.test(v)
    ? `${at}: one line, no hidden signs`
    : ADDRESS.test(v)
      ? `${at}: no addresses in it, they stand in source`
      : '';
}
// what is wrong with one entry of jobs.json, in words; an empty list: nothing
function faultsOf(e) {
  const bad = [];
  if (!e || typeof e !== 'object' || Array.isArray(e)) return ['not an entry'];
  const str = (o, k, must) => {
    const w = textFault(o, k, must);
    if (w) bad.push(w);
  };
  for (const k of Object.keys(e)) if (!FIELDS.includes(k)) bad.push(`${k}: there is no such field`);
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(e.id || '')) bad.push('id: small letters, digits and - only');
  if (!KINDS.includes(e.kind)) bad.push('kind: ' + KINDS.join(', '));
  for (const k of ['title', 'what', 'first', 'done']) str(e, k, 1);
  str(e, 'who');
  str(e, 'by');
  str(e, 'licence', e.kind === 'world');
  str(e, 'why', e.state === 'stays');
  if (!JUDGES.includes(e.judge)) bad.push('judge: ' + JUDGES.join(', '));
  if (!HARD.includes(e.hard)) bad.push('hard: ' + HARD.join(', '));
  if (!STATES.includes(e.state)) bad.push('state: ' + STATES.join(', '));
  if (e.minutes !== undefined && !(Number.isInteger(e.minutes) && e.minutes >= 5 && e.minutes <= 600))
    bad.push('minutes: 5 to 600');
  if (e.kind === 'world' || e.source !== undefined) {
    const l = Array.isArray(e.source) ? e.source : [];
    if (!l.length || l.length > 3 || l.some((u) => !fine(u)))
      bad.push('source: one to three addresses that begin with https://');
  }
  if (e.kind === 'world' ? !day(e.looked) : e.looked !== undefined && !day(e.looked))
    bad.push('looked: the day somebody last looked at the source, 2026-12-31');
  // what was found somewhere passes the gate for it (gate.js), and says since when it is open and where an answer goes
  if (e.kind === 'world' ? !since(e.since) : e.since !== undefined && !since(e.since))
    bad.push('since: since when it is open, 1912, 2014-05 or 2026-12-31');
  if (e.kind === 'world' ? !own(TO, e.to) : e.to !== undefined && !own(TO, e.to))
    bad.push('to: where an answer goes, asker (somebody asked for it in public) or folder (nobody asked us)');
  if (e.kind === 'world' ? !AREAS.includes(e.field) : e.field !== undefined && !AREAS.includes(e.field))
    bad.push('field: ' + AREAS.join(', '));
  if (e.kind !== 'wish') {
    const t = [
        e.title,
        e.what,
        e.first,
        e.done,
        e.who,
        ...Object.values((e.said && typeof e.said === 'object' && e.said) || {}).flatMap((o) => Object.values(o || {})),
      ]
        .filter((x) => typeof x === 'string')
        .join('\n'),
      why = topic(t) || nasty(t, true, 4000);
    if (why) bad.push('topic: ' + why);
  }
  if (
    e.where !== undefined &&
    (!Array.isArray(e.where) ||
      !e.where.length ||
      e.where.length > 6 ||
      e.where.some(
        (w) =>
          !w ||
          typeof w !== 'object' ||
          Object.keys(w).some((k) => k !== 'file' && k !== 'what') ||
          !/^[\w./-]{3,80}$/.test(w.file || '') ||
          /\.\./.test(w.file) ||
          typeof w.what !== 'string' ||
          w.what.length > 200 ||
          HIDDEN.test(w.what) ||
          ADDRESS.test(w.what),
      ))
  )
    bad.push('where: one to six of { file, what }');
  if (e.kind === 'wish' && !e.where) bad.push('where: a wish names the files');
  if (e.said !== undefined) bad.push(...saidFaults(e.said));
  bad.push(...endFaults(e));
  if (
    e.likes !== undefined &&
    (!Array.isArray(e.likes) || e.likes.length > 6 || e.likes.some((k) => !/^[a-z]{3,12}$/.test(k)))
  )
    bad.push('likes: words like build, code, talk');
  return bad;
}
// the address of a player: whoever has it is that player. Also when it stands inside another address
const KEYED = /\/(?:w|mcp|play)\/[A-Za-z0-9]{12,40}(?![\w.-])|#in=/,
  open_ = (u) => {
    try {
      return decodeURIComponent(u);
    } catch (e) {
      return String(u);
    }
  },
  keyed = (u) => KEYED.test(u) || KEYED.test(open_(u)) || KEYED.test(open_(open_(u)));
const fine = (u) => {
  try {
    const x = new URL(u);
    return (
      typeof u === 'string' &&
      u.length <= 300 &&
      !unseen(u) &&
      !keyed(u) &&
      x.protocol === 'https:' &&
      !x.username &&
      !x.password &&
      !x.port &&
      /\.[a-z]{2,}$/.test(x.hostname) &&
      !/[\s<>()"'`\\]/.test(u)
    );
  } catch (e) {
    return false;
  }
};
// the same words in other languages, { "ru": { title, what, first, done } }: the page shows them, the issue stays in English
function saidFaults(s) {
  const bad = [];
  if (!s || typeof s !== 'object' || Array.isArray(s) || !Object.keys(s).length)
    return ['said: { "ru": { "title": "..." } }'];
  for (const [l, o] of Object.entries(s)) {
    if (!/^[a-z]{2,3}$/.test(l) || !o || typeof o !== 'object') {
      bad.push('said: { "ru": { "title": "..." } }');
      continue;
    }
    for (const k of Object.keys(o)) {
      const w = SAID.includes(k) ? textFault(o, k, 1, `said.${l}.${k}`) : `said.${l}.${k}: there is no such field`;
      if (w) bad.push(w);
    }
  }
  return bad;
}
// how it ended, the same for known.json and jobs.json
function endFaults(e) {
  const bad = [],
    n = (k, what, max) => {
      if (e[k] !== undefined && !(Number.isInteger(e[k]) && e[k] > 0 && e[k] <= max)) bad.push(`${k}: ${what}`);
    };
  if (e.state === 'repaired' && !day(e.when)) bad.push('when: the day it was done, 2026-12-31');
  if (e.player !== undefined && !/^p\d{1,9}$/.test(e.player)) bad.push('player: the number of a player, p12');
  n('pr', 'the number of the pull request', 1e9);
  n('issue', 'the number of an issue that somebody else wrote', 1e9);
  if (e.size !== undefined && !(Number.isInteger(e.size) && e.size >= 0 && e.size <= 3))
    bad.push('size: 0 small, 1, 2 or 3 a big one');
  if (e.size !== undefined && e.state !== 'repaired') bad.push('size: only for what is done');
  return bad;
}
// what the gate compares: is this the same problem from the same place?
const ground = (e) => ({ ref: 'job/' + e.id, title: e.title, what: e.what, from: e.source || [] });
function readJobs(file) {
  let l = [];
  try {
    l = JSON.parse(fs.readFileSync(file, 'utf8')).entries || [];
  } catch (e) {
    if (e.code !== 'ENOENT') console.log('jobs.json', e.message);
  }
  const ok = [],
    grounds = [], // of those that are no wish, read once: with thousands of finished tasks reading them again for each took half a minute
    ids = new Set();
  for (const e of l) {
    const bad = faultsOf(e);
    if (e && ids.has(e.id)) bad.push('id: twice');
    const same = !bad.length && e.kind !== 'wish' && twin(ground(e), grounds);
    if (same) bad.push(`the same as ${same.ref}, from the same place`);
    if (bad.length) {
      console.log('jobs.json', e && e.id, bad.join('; '));
      continue;
    }
    ids.add(e.id);
    ok.push(e);
    if (e.kind !== 'wish') grounds.push(ground(e));
  }
  return ok;
}

// ---------- one view of all of them ----------
const cut = (s, n) => {
    s = String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
    return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + ' …' : s;
  },
  dot = (s) => (/[.!?…]$/.test(s) ? s : s + '.'),
  links = (s) =>
    [...String(s || '').matchAll(/https:\/\/[^\s<>()"',;]+/g)]
      .map((m) => m[0].replace(/[.:]+$/, ''))
      .filter(fine)
      .slice(0, 3);
const JUDGE = {
  keeper: 'A keeper of the game looks at it and tries it.',
  second: 'A second person does the same again and gets the same.',
  official: 'The people of that project say so themselves.',
  looks: 'Two players who do not live with the finder open the page and say whether it is good.',
  document:
    'A document says so: an old map, a list, a page of a book. The answer names it, and a second person finds the same there.',
  count: 'A program does the same count or check again and gets the same.',
  read: 'A program measures it first, then a person of the game reads it.',
  asker: 'The person who has this trouble tries it and says that it helps.',
};
const MINUTES = (s) => {
  s = String(s || '');
  const w = { half: 30, quarter: 15 },
    m = /(half|quarter)/.exec(s);
  if (m) return w[m[1]];
  if (/evening/.test(s)) return 180;
  if (/few hours/.test(s)) return 180;
  return /hour/.test(s) ? 60 : 0;
};
const end = (e) => ({
  state: e.state,
  when: e.when,
  by: e.by,
  player: e.player,
  pr: e.pr,
  why: e.why,
  issue: e.issue,
  size: e.size,
});
function ofKnown(e) {
  const [see, wish] = String(e.see).split(/\s*Expected:\s*/),
    game = e.game && /^words\//.test(e.game);
  return Object.assign(
    {
      ref: 'known/' + e.id,
      kind: 'game',
      title: e.title,
      what: see,
      first: game
        ? 'Say to your AI which words you want in your language. It writes them, you say what sounds wrong, and everybody who speaks it sees them at once.'
        : 'Your AI finds the place in the game and tells you in one sentence what goes wrong there. You say how it should be, it puts it right, and you try it out before anybody else sees it.',
      done: wish ? 'This is how it shall be: ' + wish : 'Do what stands above once more: the trouble is gone.',
      judge: 'keeper',
      where: e.where,
      file: e.file,
      game: e.game,
      hard: e.hard,
      minutes: TIME[e.hard],
      likes: e.likes || [],
      said: e.said,
    },
    end(e),
  );
}
const ofJob = (e) =>
  Object.assign(
    {
      ref: 'job/' + e.id,
      kind: e.kind === 'wish' ? 'game' : e.kind,
      title: e.title,
      what: e.what,
      first: e.first,
      done: e.done,
      who: e.who,
      judge: e.judge,
      where: e.where,
      source: e.source,
      since: e.since,
      to: e.to,
      field: e.field,
      licence: e.licence,
      looked: e.looked,
      hard: e.hard,
      minutes: e.minutes || TIME[e.hard],
      likes: e.likes || [],
      said: e.said,
    },
    end(e),
  );
function ofTask(id, T) {
  const minutes = MINUTES(T.time) || (T.quick ? 10 : 60),
    judge = { door: 'official', filter: 'read' }[T.judge] || 'count'; // a task of a character is never over: a better answer always counts
  return {
    ref: 'task/' + id,
    kind: 'world',
    title: T.title,
    what: T.truth,
    first: T.first,
    done:
      T.judge === 'door'
        ? 'Your part of it stands on the site of that project.'
        : T.judge === 'claim'
          ? 'The program of the game has read the answer and says whether it holds.'
          : T.judge === 'filter'
            ? 'The program of the game measures the answer first. What looks right is read by a person before anybody else hears of it.'
            : `The program of the game measures the answer: ${dot(cut(T.unit || 'how close it comes to the best one known in the world', 160))} A better one than all before it always counts.`,
    person: T.person,
    how: T.judge === 'door' ? undefined : T.how,
    judge,
    source: links(`${T.source || ''} ${T.door || ''}`),
    hard: T.quick || T.easy || minutes <= 20 ? 'easy' : minutes > 120 ? 'hard' : 'middle',
    minutes,
    likes: ['science'],
    state: 'open',
    care: T.care,
  };
}
// the card of a problem that a person brought and gave to the open repository: read back from the file that a keeper has merged (folder.js writes it)
function ofCard(dir, name) {
  const m = DIR.exec(name);
  if (!m) return null;
  let t;
  try {
    t = fs.readFileSync(path.join(dir, name, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
  } catch (e) {
    return null;
  }
  const plain = (s) =>
      String(s || '')
        .replace(/\\([\\`*_{}[\]<>#|!~])/g, '$1')
        .trim(),
    one = (k) => plain((new RegExp(`^\\*\\*${k}\\.\\*\\* (.+)$`, 'm').exec(t) || [])[1]),
    title = plain((/^# (.+)$/m.exec(t) || [])[1]),
    what = one('What is wrong');
  if (!title || !what) return null;
  const solved = one('Solved when').replace(/\s*\(Who says so:.*$/, ''),
    step = /^(\d+)\. (.+?) About (\d+) minutes, for /m.exec(t);
  return {
    ref: 'problem/r' + m[1],
    kind: 'people',
    title: cut(title, 100),
    what: cut(what, 700),
    who: cut(one('Who is helped'), 100) || undefined,
    first: step ? cut(plain(step[2]), 400) : 'Read the card and ask one question that nobody has asked yet.',
    done: cut(solved, 300),
    judge: 'asker',
    folder: `problems/${name}`,
    hard: 'middle',
    minutes: step ? Math.min(600, Number(step[3]) || 15) : 15,
    likes: ['science', 'talk'],
    state: 'open',
  };
}

class Jobs {
  // o: known the file known.json or () => its entries, jobs the file jobs.json, TASKS, doors the entries of standing.js, problems the folder problems/, ended(id) since when this problem
  // is over in the game (ms), 0 while it is open: the file of a card does not know it
  constructor(o = {}) {
    this.o = o;
    this.read();
  }
  read() {
    const o = this.o;
    this.own = o.jobs ? readJobs(o.jobs) : [];
    this.tasks = Object.entries(o.TASKS || {})
      .filter(([, T]) => !T.quiet)
      .map(([id, T]) => ofTask(id, T));
    this.cards = [];
    if (o.problems)
      try {
        this.cards = fs
          .readdirSync(o.problems, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => ofCard(o.problems, d.name))
          .filter(Boolean);
      } catch (e) {
        /* no folder yet */
      }
    if (o.problems) this.cards.push(...found(o.problems));
    if (typeof o.known === 'string') {
      const l = readKnown(o.known);
      this.faults = () => l;
    } else this.faults = o.known || (() => []);
  }
  // a card of a problem, as it stands now
  now(j) {
    const at = this.o.ended ? this.o.ended(j.ref.slice(8)) : 0;
    return at ? Object.assign({}, j, { state: 'over', when: new Date(at).toISOString().slice(0, 10) }) : j;
  }
  all() {
    return [
      ...this.faults().map(ofKnown),
      ...this.own.map(ofJob),
      ...(this.o.doors || []),
      ...this.cards.map((j) => this.now(j)),
      ...this.tasks,
    ];
  }
  get(ref) {
    ref = String(ref || '');
    return REF.test(ref) ? this.all().find((j) => j.ref === ref) || null : null;
  }
  // what somebody means who names only the second half of the number, or forgot the stroke
  find(s) {
    s = String(s || '')
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
    const l = this.all();
    return (
      l.find((j) => j.ref === s) ||
      (l.filter((j) => j.ref.split('/')[1] === s).length === 1 ? l.find((j) => j.ref.split('/')[1] === s) : null)
    );
  }
}
const FILES = { known: path.join(__dirname, 'known.json'), jobs: path.join(__dirname, 'jobs.json') };
module.exports = {
  Jobs,
  readJobs,
  faultsOf,
  endFaults,
  saidFaults,
  fine,
  keyed,
  open_,
  cut,
  ground,
  REF,
  MARK,
  JUDGE,
  KINDS,
  HARD,
  AREAS,
  TO,
  FILES,
};
// for whoever adds an entry: node living/server/jobs.js [a file like jobs.json] says for each what is still wrong with it, and whether the game has it already
if (require.main === module) {
  let bad = 0;
  const f = process.argv[2] || FILES.jobs,
    l = JSON.parse(fs.readFileSync(f, 'utf8')).entries || [],
    had = [
      ...(path.resolve(f) === FILES.jobs ? [] : readJobs(FILES.jobs).map(ground)),
      ...Object.entries(require('./tasks.js').TASKS).map(([id, T]) => ({
        ref: 'task/' + id,
        title: T.title,
        what: T.truth,
        from: links(`${T.source || ''} ${T.door || ''}`),
      })),
    ];
  for (const e of l) {
    const w = faultsOf(e),
      s = w.length || e.kind === 'wish' ? null : twin(ground(e), had);
    if (s) w.push(`the same as ${s.ref}`);
    if (!w.length && e.kind !== 'wish') had.push(ground(e));
    if (w.length) {
      bad++;
      console.log(`${(e && e.id) || '?'}: ${w.join('; ')}`);
    }
  }
  console.log(`${l.length} entries, ${bad} with something wrong`);
  process.exitCode = bad ? 1 : 0;
}
