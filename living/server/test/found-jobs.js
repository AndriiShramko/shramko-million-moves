// A find that a keeper took into the open repository is a task like every other: it stands in the one list, it gets its issue, and when the
// game says that it is over, the issue is closed too. pure(test) needs no server and no internet.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Jobs, JUDGE } = require('../jobs.js');
const { plan, body, stateOf } = require('../issues.js');
const { Works } = require('../works.js');
const { World } = require('../world.js');
const { Problems } = require('../problems.js');
const { file, card } = require('./found-file.js');

const GAME = 'https://moves.example.org',
  NOW = Date.parse('2026-12-24T12:00:00Z'),
  DAY = 864e5;
const AT = (n) => `${GAME}/world/?problem=r${n}`;

// a folder problems/ with these files in found/
function place(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-found-')),
    dir = path.join(root, 'found');
  fs.mkdirSync(dir);
  for (const [name, raw] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), raw);
  return { root, end: () => fs.rmSync(root, { recursive: true, force: true }) };
}
const quiet = (f) => {
  const log = console.log;
  console.log = () => {};
  try {
    return f();
  } finally {
    console.log = log;
  }
};

async function pure(test) {
  await test('found in the list: what stands in problems/found is a task with everything a person needs, and says who found it', () => {
    const p = place({
      'r12.json': file('r12'),
      'r9.json': file('r9', card(3, { by: 'repeat' })),
      'README.md': '# x',
      'r13.json': file('r12'),
      'r14.json': '{',
    });
    try {
      const l = quiet(() => new Jobs({ problems: p.root }).all());
      assert.deepEqual(
        l.map((j) => j.ref),
        ['problem/r9', 'problem/r12'],
        'a broken file and one with another number are left out',
      );
      const [two, j] = l;
      assert.equal(two.judge, 'second');
      assert(JUDGE[j.judge] && JUDGE[two.judge]);
      assert.deepEqual(
        [j.kind, j.judge, j.state, j.since, j.to, j.minutes],
        ['world', 'count', 'open', '2014-05', 'folder', 20],
      );
      assert.equal(j.title, 'The smallest grid without a straight line, board 11');
      assert.equal(j.first, 'Write a small program that tries boards of eleven rows');
      assert.deepEqual(j.source, ['https://puzzling.stackexchange.com/questions/4711/no-three-in-a-line']);
      assert.equal(j.finder, 'Vera');
    } finally {
      p.end();
    }
  });

  await test('found in the list: its issue names the finder, the page it comes from and a door that opens', () => {
    const p = place({ 'r12.json': file('r12', card(), { id: 'p7', name: 'Vera @anna [x](y)', mark: '0123456789' }) });
    try {
      const [j] = quiet(() => new Jobs({ problems: p.root }).all()),
        b = body(j, null, GAME);
      assert(b.startsWith('<!-- smm:problem/r12 -->\n'));
      for (const w of [
        '**Found by.** Vera',
        'stackexchange.com/questions/4711',
        'Open since May 2014',
        AT(12),
        'problems/found/r12.json',
      ])
        assert(b.includes(w), w + '\n' + b);
      assert(!b.includes('?job=problem/'), 'the page of tasks does not know this number');
      assert(!/undefined|null|@anna/.test(b), b);
      const a = plan({ jobs: [j], issues: [], state: {}, game: GAME, now: NOW }).acts;
      assert.deepEqual(
        a.map((x) => [x.do, x.ref]),
        [['open', 'problem/r12']],
      );
    } finally {
      p.end();
    }
  });

  await test('found in the list: over in the game means closed on GitHub, and it is not offered again', () => {
    const p = place({ 'r12.json': file('r12'), 'r13.json': file('r13', card(5)) });
    try {
      const jobs = new Jobs({ problems: p.root, ended: (id) => (id === 'r12' ? NOW - DAY : 0) }),
        w = new World({ now: () => NOW });
      assert.deepEqual(
        jobs.all().map((j) => j.state),
        ['over', 'open'],
      );
      const W = new Works({
        W: () => w,
        jobs,
        dir: p.root,
        base: 'B',
        now: () => NOW,
        mark: () => {},
        limit: () => true,
        isKey: () => false,
        read: () => null,
        names: () => [],
      });
      assert.deepEqual(
        W.list(null).list.map((j) => j.ref),
        ['problem/r13'],
      );
      const said = W.state();
      assert.deepEqual(said, { jobs: { 'problem/r12': { s: 'over', day: '2026-12-23' } } });

      // the robot has only the files, and hears from the game that one of them is over
      const l = new Jobs({ problems: p.root }).all(),
        bot = { login: 'github-actions[bot]' };
      const issue = (n, j) => ({
        number: n,
        title: j.title,
        body: body(j, null, GAME),
        state: 'open',
        user: bot,
        labels: [],
        created_at: '2026-12-20T00:00:00Z',
      });
      const go = (state, issues) => plan({ jobs: l, issues, state: stateOf(state), game: GAME, now: NOW }).acts;
      const [a, ...rest] = go(said, [issue(5, l[0]), issue(6, l[1])]);
      assert.equal(rest.length, 0);
      assert.deepEqual([a.do, a.n, a.state, a.reason], ['set', 5, 'closed', 'completed']);
      assert(
        a.body.includes('23 December 2026') && a.body.includes(AT(12)) && !/Nobody is at it now/.test(a.body),
        a.body,
      );
      assert.deepEqual(go(said, [issue(6, l[1])]), [], 'what is over gets no new issue');
      assert.deepEqual(
        go(said, [Object.assign(issue(5, l[0]), { body: a.body, state: 'closed' }), issue(6, l[1])]),
        [],
      );
    } finally {
      p.end();
    }
  });

  await test('found in the list: only the number of a problem can be over that way', () => {
    const day = '2026-12-23';
    assert.deepEqual(
      stateOf({
        jobs: {
          'known/one': { s: 'over', day },
          'job/find-a-problem': { s: 'over', day },
          'problem/r1': { s: 'over', day },
        },
      }),
      { 'problem/r1': { s: 'over', day } },
    );
  });

  await test('found in the list: the game knows since when a problem is over', () => {
    const w = new World({ now: () => NOW });
    const P = new Problems({
      W: () => w,
      now: () => NOW,
      limit: () => true,
      tell: () => {},
      changed: () => {},
      home: () => false,
      hand: () => new Set(),
      db: { put() {}, del() {}, rows: () => [] },
    });
    const p = w.join({ name: 'Anna' }),
      trouble = {
        title: 'Which day are the bins?',
        wrong: 'Nobody in our street knows when they are fetched.',
        who: 'our street',
        solved: 'one page says the day',
        by: 'asker',
        steps: [{ what: 'Look what the page of the town says', by: 'a person', min: 10, out: 'a day' }],
      };
    const r = P.bring(p, trouble, 'k', 'ip');
    assert(!r.error, r.error);
    assert.equal(P.ended(r.r.id), 0);
    assert.equal(P.ended('r99'), 0, 'a card of another world is no reason to close anything');
    const c = P.still(p, r.r.id, { answer: 'close' }, 'k');
    assert(!c.error, c.error);
    assert.equal(P.ended(r.r.id), NOW);
  });
}
module.exports = { pure };
