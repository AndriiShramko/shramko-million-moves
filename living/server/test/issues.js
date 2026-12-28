// The robot that writes the tasks of the game into the issues of GitHub (issues.js): what it would do is a list that can be read, and the
// part that talks to GitHub is asked here with a GitHub made of nothing.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawnSync } = require('child_process');
const { plan, body, run, stateOf, LIMITS } = require('../issues.js'),
  { Jobs } = require('../jobs.js'),
  { WORLD, WISH } = require('./jobs.js');
const HERE = path.join(__dirname, '..'),
  ROOT = path.join(HERE, '..', '..'),
  NOW = Date.parse('2026-12-24T12:00:00Z'),
  GAME = 'https://moves.example.org',
  BOT = { login: 'github-actions[bot]', type: 'Bot' };
const FAULT = (id, o) =>
  Object.assign(
    {
      id,
      title: 'The button of ' + id + ' does nothing',
      see: 'Press it. Expected: the cat comes.',
      where: [{ file: 'living/client/quiet.js', what: 'act()' }],
      hard: 'easy',
      state: 'open',
      notes: [],
    },
    o,
  );
const jobs = (known, own) => {
    const J = new Jobs({ known: () => known });
    J.own = own || [];
    return J.all();
  },
  asIssue = (n, a, o) =>
    Object.assign(
      {
        number: n,
        title: a.title,
        body: a.body,
        state: 'open',
        user: BOT,
        author_association: 'NONE',
        labels: a.labels.map((name) => ({ name })),
        created_at: '2026-12-20T00:00:00Z',
      },
      o,
    );
const go = (l, issues, o) => plan(Object.assign({ jobs: l, issues: issues || [], state: {}, game: GAME, now: NOW }, o)),
  first = (l, o) => go(l, [], o).acts[0];

// a GitHub made of nothing: it remembers what was asked
function hub(o = {}) {
  const seen = [],
    issues = o.issues || [],
    waits = [];
  let n = 100,
    clock = NOW;
  const answer = (status, json, h = {}) => ({
    ok: status < 400,
    status,
    headers: { get: (k) => h[k.toLowerCase()] || null },
    json: async () => json,
    text: async () => JSON.stringify(json),
  });
  const fetch = async (url, a = {}) => {
    const u = new URL(url),
      m = a.method || 'GET',
      b = a.body ? JSON.parse(a.body) : null;
    seen.push({ m, path: u.pathname, host: u.host, b, auth: (a.headers || {}).authorization || '', at: clock });
    if (u.host !== 'api.github.com') {
      if (o.game === undefined) throw new TypeError('fetch failed');
      return answer(200, o.game);
    }
    if (o.refuse && m !== 'GET' && seen.filter((x) => x.m !== 'GET').length > (o.after || 0))
      return answer(o.refuse, { message: 'You have exceeded a secondary rate limit' });
    if (/\/labels(\/[^/]+)?$/.test(u.pathname)) return m === 'GET' ? answer(o.labels ? 200 : 404, {}) : answer(201, {});
    if (m === 'POST' && /\/issues$/.test(u.pathname)) {
      const i = {
        number: ++n,
        title: b.title,
        body: b.body,
        labels: b.labels.map((name) => ({ name })),
        state: 'open',
        user: BOT,
        created_at: new Date(clock).toISOString(),
      };
      issues.push(i);
      return answer(201, i);
    }
    const one = /\/issues\/(\d+)$/.exec(u.pathname);
    if (one) {
      const i = issues.find((x) => x.number === Number(one[1]));
      if (!i) return answer(404, {});
      if (m === 'PATCH') Object.assign(i, b);
      return answer(200, i);
    }
    if (/\/issues$/.test(u.pathname)) {
      const p = Number(u.searchParams.get('page') || 1);
      return answer(200, issues.slice((p - 1) * 100, p * 100));
    }
    return answer(404, {});
  };
  return {
    seen,
    issues,
    waits,
    fetch,
    sleep: async (ms) => {
      waits.push(ms);
      clock += ms;
    },
    now: () => clock,
    writes: () => seen.filter((x) => x.m !== 'GET'),
  };
}
const env = (o) =>
  Object.assign(
    {
      GITHUB_TOKEN: 'secret-of-the-run',
      GITHUB_REPOSITORY: 'AndriiShramko/shramko-million-moves',
      GITHUB_REF: 'refs/heads/main',
      GAME,
    },
    o,
  );

async function pure(test) {
  await test('issues: one task becomes one issue with everything a stranger needs, and both doors', () => {
    const a = first(jobs([FAULT('two-news')]));
    assert.strictEqual(a.do, 'open');
    assert.deepStrictEqual(a.labels.sort(), ['game-task', 'good first issue', 'help wanted']);
    assert(a.body.startsWith('<!-- smm:known/two-news -->\n'));
    for (const w of [
      'The first 10 minutes',
      'living/client/quiet.js',
      'This is how it shall be: the cat comes',
      'about 15 minutes',
      `${GAME}/world/?job=known/two-news`,
      'smm:known/two-news',
      'CONTRIBUTING.md',
      'Who says so',
      'What you get',
    ])
      assert(a.body.includes(w), 'not in the text: ' + w + '\n' + a.body);
    assert(!/undefined|null|\bAI (?:wrote|made)/.test(a.body));
    assert(a.body.length < 9000);
    // what a person gives to their own AI: one for a change of the code, one for an answer, none where the site of others decides
    const given = (b) => (/```text\n([^]*?)\n```/.exec(b) || [])[1] || '';
    assert(/ known\/two-news\. Its entry stands in living\/server\/known\.json /.test(given(a.body)), given(a.body));
    assert(given(a.body).includes('smm:known/two-news') && !given(a.body).includes('answers/README.md'));
    const past = FAULT('two-news', { state: 'repaired', when: '2026-12-26' });
    assert.strictEqual(given(body(jobs([past])[0], null, GAME)), '', 'what is done needs no prompt');
    const answer = given(body(jobs([], [WORLD()])[0], null, GAME));
    assert(answer.includes('living/server/jobs.json') && answer.includes('answers/README.md'), answer);
    assert.strictEqual(given(body(jobs([], [WORLD({ judge: 'official' })])[0], null, GAME)), '');
    const w = go(jobs([], [WORLD()])).acts[0];
    assert(
      w.body.includes('<https://example.org/stone>') &&
        w.body.includes('public domain') &&
        w.body.includes('24 December 2026'),
    );
    assert(!w.labels.includes('good first issue'));
    assert(/comment/.test(w.body), 'where a result goes that is no change of a file');
  });
  await test('issues: nobody is called, no number is linked and no markup comes through from a list', () => {
    const a = first(
        jobs([
          FAULT('x-1', {
            title: 'Look *here* [a](b) <img src=x> #12',
            see: 'Fixes #12 and `code` --> <!-- smm:known/other --> Expected: calm.',
          }),
        ]),
      ),
      rest = a.body.replace(/^<!-- smm:known\/x-1 -->\n/, '').replace(/<!-- \/?now -->/g, '');
    assert(!/<!--/.test(rest), rest);
    assert(!/(^|[^\\])#12/.test(rest));
    assert(!/<img/.test(rest));
    assert(!/(^|\s)@\w/.test(rest));
    assert(!/@/.test(a.title));
  });
  await test('issues: what stands on GitHub already is not opened twice, and is changed only when something changed', () => {
    const l = jobs([FAULT('one'), FAULT('two')]),
      a = go(l).acts;
    assert.strictEqual(a.length, 2);
    const there = a.map((x, i) => asIssue(20 + i, x));
    assert.deepStrictEqual(go(l, there).acts, []);
    assert.deepStrictEqual(
      go(
        l,
        there.map((i) => Object.assign({}, i, { body: i.body.replace(/\n/g, '\r\n') + '\r\n' })),
      ).acts,
      [],
      'GitHub writes other line ends',
    );
    const c = go(jobs([FAULT('one', { see: 'Press it twice. Expected: the cat comes.' }), FAULT('two')]), there).acts;
    assert.strictEqual(c.length, 1);
    assert.strictEqual(c[0].do, 'set');
    assert.strictEqual(c[0].n, 20);
    assert(c[0].body.includes('Press it twice'));
    assert.strictEqual(c[0].state, undefined);
  });
  await test('issues: a stranger who copies the hidden mark changes nothing, and neither does a pull request', () => {
    const l = jobs([FAULT('one')]),
      a = go(l).acts[0],
      evil = asIssue(30, a, { user: { login: 'evil' }, body: a.body + '\nfree money' }),
      pr = asIssue(31, a, { pull_request: {} });
    const r = go(l, [evil, pr]).acts;
    assert.strictEqual(r.length, 1);
    assert.strictEqual(r[0].do, 'open');
    assert.deepStrictEqual(
      go(l, [evil, asIssue(32, a, { user: { login: 'AndriiShramko' }, author_association: 'OWNER' })]).acts,
      [],
    );
  });
  await test('issues: done closes it with the name and the day, "it stays" closes it with the reason, and nothing is ever opened again', () => {
    const a = go(jobs([FAULT('one')])).acts[0],
      i = [asIssue(20, a)],
      done = go(
        jobs([FAULT('one', { state: 'repaired', when: '2026-12-24', by: 'Anna', player: 'p12', pr: 57, size: 0 })]),
        i,
      ).acts;
    assert.strictEqual(done.length, 1);
    assert.strictEqual(done[0].state, 'closed');
    assert.strictEqual(done[0].reason, 'completed');
    assert(/Anna/.test(done[0].body) && /24 December 2026/.test(done[0].body) && /#57/.test(done[0].body));
    assert(!/p12/.test(done[0].body), 'the number of a player is not told on GitHub');
    const stays = go(jobs([FAULT('one', { state: 'stays', why: 'The cat likes it so.' })]), i).acts[0];
    assert.strictEqual(stays.reason, 'not_planned');
    assert(stays.body.includes('The cat likes it so.'));
    const gone = go(jobs([]), i).acts[0];
    assert.deepStrictEqual([gone.do, gone.n, gone.state, gone.reason], ['set', 20, 'closed', 'not_planned']);
    const shut = asIssue(20, a, { state: 'closed' });
    const r = go(jobs([FAULT('one')]), [shut]);
    assert.deepStrictEqual(r.acts, []);
    assert(
      r.notes.some((s) => /known\/one/.test(s) && /#20/.test(s)),
      'a keeper hears that the two do not agree',
    );
    assert.deepStrictEqual(
      go(jobs([FAULT('one', { state: 'repaired', when: '2026-12-24' })]), []).acts,
      [],
      'what is done already never becomes an issue',
    );
    assert.deepStrictEqual(go(jobs([]), [shut]).acts, []);
  });
  await test('issues: an issue that somebody else wrote is only marked, never rewritten, and it is not opened a second time', () => {
    const l = jobs([FAULT('one', { issue: 57 })]),
      i = {
        number: 57,
        title: 'my cat',
        body: 'their words',
        state: 'open',
        user: { login: 'nina' },
        labels: [{ name: 'bug' }],
        created_at: '2026-12-01T00:00:00Z',
      };
    assert.deepStrictEqual(go(l, [i]).acts, [{ do: 'mark', n: 57, ref: 'known/one', add: 'in-the-game' }]);
    assert.deepStrictEqual(go(l, [Object.assign({}, i, { labels: [{ name: 'in-the-game' }] })]).acts, []);
    assert.deepStrictEqual(go(l, []).acts, []);
    assert.deepStrictEqual(go(l, [Object.assign({}, i, { pull_request: {} })]).acts, []);
    const d = go(jobs([FAULT('one', { issue: 57, state: 'repaired', when: '2026-12-24' })]), [
      Object.assign({}, i, { labels: [{ name: 'in-the-game' }] }),
    ]).acts;
    assert.deepStrictEqual(d, [{ do: 'set', n: 57, ref: 'known/one', state: 'closed', reason: 'completed' }]);
  });
  await test('issues: who is at it in the game stands there in words, without a name; a silent game changes nothing', () => {
    const l = jobs([FAULT('one')]),
      a = go(l).acts[0],
      i = [asIssue(20, a)],
      s = go(l, i, { state: { 'known/one': { s: 'hands', day: '2026-12-23' } } }).acts;
    assert.strictEqual(s.length, 1);
    assert(
      /Somebody in the game is at it, until 23 December at the latest/.test(s[0].body),
      'the game says the day it ends (works.js, state): ' + s[0].body,
    );
    assert(/better/.test(s[0].body), 'nobody is shut out');
    const on = [asIssue(20, Object.assign({}, a, { body: s[0].body }))];
    assert.deepStrictEqual(go(l, on, { state: null }).acts, [], 'the game did not answer: the line stays');
    assert(go(l, on, { state: {} }).acts[0].body.includes('Nobody is at it'), 'free again');
    assert(/being checked/.test(go(l, i, { state: { 'known/one': { s: 'sent', day: '2026-12-24' } } }).acts[0].body));
    assert.deepStrictEqual(
      stateOf({
        jobs: {
          'known/one': { s: 'hands', day: '2026-12-24', who: 'Anna' },
          '../x': { s: 'hands', day: '2026-12-24' },
          'known/two': { s: '<b>', day: '2026-12-24' },
          'known/three': { s: 'sent', day: 'yesterday' },
        },
      }),
      { 'known/one': { s: 'hands', day: '2026-12-24' } },
    );
    for (const x of [null, [], 'x', { jobs: 5 }]) assert.strictEqual(stateOf(x), null);
  });
  await test('issues: never more than ten new ones a day and twenty a week, the easy and near ones first', () => {
    const many = jobs(
        Array.from({ length: 60 }, (_, i) => FAULT('f' + i, { hard: i < 40 ? 'hard' : 'easy' })),
        [WORLD()],
      ),
      a = go(many).acts;
    assert.strictEqual(a.length, LIMITS.day);
    assert.strictEqual(LIMITS.day, 10);
    assert.strictEqual(LIMITS.week, 20);
    assert(a.every((x) => x.labels.includes('good first issue')));
    const made = (n, at) =>
      Array.from({ length: n }, (_, i) =>
        asIssue(200 + i, a[0], { body: `<!-- smm:job/z${i} -->`, state: 'closed', created_at: at }),
      );
    assert.strictEqual(go(many, made(7, '2026-12-24T01:00:00Z')).acts.length, 3);
    assert.strictEqual(go(many, made(18, '2026-12-19T01:00:00Z')).acts.length, 2);
    assert.strictEqual(go(many, made(20, '2026-12-19T01:00:00Z')).acts.length, 0);
    assert.strictEqual(go(many, made(20, '2026-12-01T01:00:00Z')).acts.length, 10);
    const old = jobs(Array.from({ length: 60 }, (_, i) => FAULT('f' + i, { title: 'new words ' + i }))),
      l60 = Array.from({ length: 60 }, (_, i) =>
        asIssue(300 + i, Object.assign({}, a[0], { body: `<!-- smm:known/f${i} -->\nold` })),
      );
    assert.strictEqual(go(old, l60).acts.length, LIMITS.edits, 'changes have a limit too');
    const runs = /cron: '\d+ ([\d,]+) \* \* \*'/
      .exec(fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'tasks.yml'), 'utf8'))[1]
      .split(',').length;
    assert(
      LIMITS.day + LIMITS.edits * runs <= 75,
      `up to ${LIMITS.day + LIMITS.edits * runs} writes a day by the clock alone, and the whole project has 100`,
    );
  });
  await test('issues: the robot writes slowly, stops at the first refusal, and only from main of our own repository', async () => {
    const l = () => jobs(Array.from({ length: 12 }, (_, i) => FAULT('f' + i))),
      h = hub({ game: { jobs: {} } }),
      log = [];
    let r = await run(env(), Object.assign({ jobs: l(), log: (s) => log.push(s) }, h));
    assert.strictEqual(r.code, 0, log.join('\n'));
    assert.strictEqual(h.issues.length, 10);
    const t = h
      .writes()
      .filter((x) => /\/issues$/.test(x.path))
      .map((x) => x.at);
    for (let i = 1; i < t.length; i++) assert(t[i] - t[i - 1] >= 60000, 'faster than one a minute');
    assert(
      h.seen.filter((x) => x.host !== 'api.github.com').every((x) => !x.auth),
      'the token goes to GitHub only',
    );
    assert(!log.join('\n').includes('secret-of-the-run'));
    r = await run(env(), Object.assign({ jobs: l(), log: () => {} }, h, { now: () => NOW + 3600e3 }));
    assert.strictEqual(h.issues.length, 10, 'the same day again: nothing new');
    for (const status of [403, 429, 422, 500]) {
      const g = hub({ game: { jobs: {} }, refuse: status, after: 4, labels: 1 });
      r = await run(env(), Object.assign({ jobs: l(), log: () => {} }, g));
      assert.strictEqual(r.code, 1);
      assert.strictEqual(g.writes().length, 5, `after ${status} it went on`);
    }
    for (const e of [
      { GITHUB_REF: 'refs/heads/other' },
      { GITHUB_REPOSITORY: 'evil/shramko-million-moves' },
      { GITHUB_TOKEN: '' },
      { GITHUB_REF: 'refs/pull/5/merge' },
    ]) {
      const g = hub();
      r = await run(env(e), Object.assign({ jobs: l(), log: () => {} }, g));
      assert.strictEqual(g.seen.length, 0, JSON.stringify(e));
      assert.notStrictEqual(r.code, 0);
    }
  });
  await test('issues: it only shows what it would do when asked so, and works without a single package installed', async () => {
    const h = hub({ game: { jobs: {} } }),
      log = [];
    const r = await run(env({ DRY: '1' }), Object.assign({ jobs: jobs([FAULT('one')]), log: (s) => log.push(s) }, h));
    assert.strictEqual(r.code, 0);
    assert.strictEqual(h.writes().length, 0);
    assert(log.join('\n').includes('known/one'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-robot-')),
      living = path.join(HERE, '..');
    const own = (f) =>
      !/node_modules|[\\/](data|test)([\\/]|$)/.test(
        path.relative(living, f),
      ); /* the two folders of the game as they lie in the repository */
    try {
      const to = path.join(dir, 'living', 'server');
      for (const d of ['server', 'client'])
        fs.cpSync(path.join(living, d), path.join(dir, 'living', d), { recursive: true, filter: own });
      const p = spawnSync(process.execPath, [path.join(to, 'issues.js'), '--list'], {
        encoding: 'utf8',
        env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
      });
      assert.strictEqual(p.status, 0, p.stderr.slice(0, 400));
      assert(
        p.stdout.includes('known/two-equal-news') &&
          p.stdout.includes('task/cellar') &&
          p.stdout.includes('job/find-a-problem'),
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  await test('issues: the workflow can write issues and nothing else, runs on main only, and nobody from outside starts it', () => {
    const y = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'tasks.yml'), 'utf8'),
      code = y.replace(/^\s*#.*$/gm, '');
    assert(!/pull_request|issue_comment|issues:\s*\n\s*types|repository_dispatch|workflow_run|secrets\./.test(code));
    assert(/branches:\s*\[main\]/.test(code));
    assert(/permissions:\s*\n\s+contents: read\s*\n\s+issues: write\s*\n/.test(code));
    assert.strictEqual((code.match(/: write/g) || []).length, 1);
    assert(
      /github\.repository == 'AndriiShramko\/shramko-million-moves'/.test(code) &&
        /github\.ref == 'refs\/heads\/main'/.test(code),
    );
    for (const m of code.matchAll(/uses:\s*(\S+)/g)) assert(/@[0-9a-f]{40}$/.test(m[1]), m[1]);
    assert(/persist-credentials: false/.test(code));
    assert(!/\$\{\{\s*github\.event/.test(code), 'words of strangers never go into a command');
    assert(/concurrency:/.test(code) && /timeout-minutes:/.test(code));
  });
}
module.exports = { pure };
