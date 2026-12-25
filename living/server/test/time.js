// A task for the time that somebody's AI has left (works/time.js, client/jobs-time.js): ten minutes, an hour, an evening, a weekend.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { COST, TIMES, timeOf, meant } = require('../works/time.js'),
  { Jobs, FILES } = require('../jobs.js'),
  { TASKS } = require('../tasks.js');
const HERE = path.join(__dirname, '..'),
  LANG = path.join(HERE, '..', 'client', 'lang');

async function pure(test) {
  await test('time: every task has one of four sizes, and what a person says in minutes or hours means one of them', () => {
    assert.deepStrictEqual(TIMES, ['10min', 'hour', 'evening', 'weekend']);
    for (const [n, t] of [
      [5, '10min'],
      [20, '10min'],
      [21, 'hour'],
      [60, 'hour'],
      [61, 'evening'],
      [180, 'evening'],
      [181, 'weekend'],
      [6000, 'weekend'],
    ])
      assert.equal(timeOf(n), t, String(n));
    for (const [s, t] of [
      ['hour', 'hour'],
      [' Evening ', 'evening'],
      ['45', 'hour'],
      [15, '10min'],
      ['2h', 'evening'],
      ['2 hours', 'evening'],
      ['8h', 'weekend'],
      ['90 min', 'evening'],
      ['', ''],
      [null, ''],
      ['0', ''],
      ['-5', ''],
      ['a while', ''],
      ['__proto__', ''],
      ['constructor', ''],
    ])
      assert.equal(meant(s), t, JSON.stringify(s));
  });

  await test('time: a link to a size is never a link to an empty list, and outside the game itself something waits too', () => {
    const l = new Jobs({ known: FILES.known, jobs: FILES.jobs, TASKS }).all().filter((j) => j.state === 'open');
    for (const t of TIMES) {
      const of = l.filter((j) => timeOf(j.minutes) === t);
      assert(of.length >= 3, `${t}: ${of.length} tasks`);
      assert(
        of.some((j) => j.kind !== 'game'),
        `${t}: only the game itself`,
      );
    }
  });

  await test('time: the page knows the same four words, reads them out of a link, and has a name for each in every language', () => {
    const { asked, clock, line, TIMES: page } = require('../../client/jobs-time.js');
    assert.deepStrictEqual(page, TIMES, 'the page and the server have different sizes');
    for (const [s, t] of [
      ['?jobs=hour', 'hour'],
      ['?lang=ru&jobs=10min', '10min'],
      ['?jobs=weekend&x=1', 'weekend'],
      ['?jobs=all', 'all'],
      ['?jobs', 'all'],
      ['?jobs=', 'all'],
      ['?jobs=%3Cb%3E', 'all'],
      ['', ''],
      ['?job=known/a', ''],
      ['?myjobs=hour', ''],
    ])
      assert.equal(asked(s), t, s);
    for (const f of fs.readdirSync(LANG).filter((n) => /^(?:en|ru)\.json$/.test(n))) {
      const D = JSON.parse(fs.readFileSync(path.join(LANG, f), 'utf8')),
        S = { ...D, say: (k, v) => D[k].replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m)) };
      for (const t of TIMES) {
        assert(D['c_j_for_' + t], `${f}: no name for ${t}`);
        const w = line(S, t);
        assert(w.includes(D['c_j_for_' + t]) && w.includes(`time=${t}`) && !/[{}]/.test(w), `${f}: ${w}`);
      }
    }
    const card = (o) => ({ text: [], more: ['b'], ...o }),
      S = { jOthers: 'More', jCost: 'small', jCostBig: 'big', jCostMore: 'a' };
    assert.equal(clock(S, card(), { time: 'hour' }).text.length, 1);
    for (const j of [{ time: 'hour', mine: 1 }, { time: 'hour', sent: 'in' }, {}])
      assert.equal(clock(S, card(), j).text.length, 0, JSON.stringify(j));
    assert.deepStrictEqual(
      TIMES.map((time) => clock(S, card(), { time }).note),
      ['small', 'small', 'big', 'big'],
      'a big task promises the seconds of a small one',
    );
    assert.deepStrictEqual(clock(S, card(), { time: 'hour' }).more, ['a', 'b']);
    assert.deepStrictEqual(
      clock(S, card({ over: 1 }), { time: 'hour' }),
      card({ over: 1 }),
      'a solved one costs nothing',
    );
  });

  await test('time: what a task costs is said with the numbers that were measured, and with what nobody has measured', () => {
    const measured = (t) => (t.match(/\d+/g) || []).join();
    assert.equal(measured(COST), '41,80');
    assert(/nobody has measured/.test(COST) && /name no number/.test(COST));
    for (const l of ['en', 'ru']) {
      const D = JSON.parse(fs.readFileSync(path.join(LANG, l + '.json'), 'utf8'));
      for (const k of ['jCost', 'jCostBig']) {
        assert.equal(measured(D[k]), '41,80', `${l}: ${k} has other numbers than the AI`);
        assert(/nobody has measured|никто не измерял/.test(D[k]), `${l}: ${k} hides what nobody knows`);
      }
    }
  });

  await require('./long.js').pure(test);
}

async function server(test) {
  const { spawn } = require('child_process'),
    { Browser } = require('./entry.js'),
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-time-')),
    port = 28100 + Math.floor(Math.random() * 900),
    base = 'http://localhost:' + port;
  let log = '';
  const srv = spawn(process.execPath, [path.join(HERE, 'server.js')], {
    env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
  });
  for (const s of [srv.stdout, srv.stderr])
    s.on('data', (d) => {
      log += d;
    });
  for (let i = 0; ; i++) {
    await sleep(100);
    if (
      await new Browser(base).ask('/api/world/health').then(
        (r) => r.s === 200,
        () => false,
      )
    )
      break;
    if (i > 100) throw new Error('the server did not start: ' + log);
  }
  const chat = new Browser(base, 'curl/8'),
    b = new Browser(base),
    key = (await b.ask('/api/world/invite', {})).j.key,
    W = async (u, o) => (await chat.ask(`/w/${key}/${u}`, o)).t;
  await W('start', 'Tilda');

  await test('time: the public list says the size of each task and how many wait for it, and gives those of one size', async () => {
    const all = (await b.ask('/api/world/jobs')).j;
    assert(all.list.length > 20 && all.list.every((j) => TIMES.includes(j.time)));
    assert.equal(
      Object.values(all.times).reduce((n, x) => n + x, 0),
      all.list.length,
      'the numbers do not add up',
    );
    for (const t of TIMES) {
      const r = (await b.ask('/api/world/jobs?time=' + t)).j;
      assert(r.list.length && r.list.every((j) => j.time === t && timeOf(j.minutes) === t), t);
      assert.equal(r.list.length, all.times[t], t);
      assert.deepStrictEqual(r.times, all.times, 'the numbers of the others are gone');
    }
    assert.equal((await b.ask('/api/world/jobs?time=45')).j.list.length, all.times.hour);
    const no = await b.ask('/api/world/jobs?time=%3Cscript%3E');
    assert(no.s === 400 && !/script/.test(no.t) && /hour/.test(no.t), `${no.s} ${no.t}`);
  });

  await test('time: an AI that is told how long it has gets the tasks of that size, in every way it can ask', async () => {
    const menu = await W('job');
    assert(/job\?time=10min \(\d+ tasks\), hour \(\d+\), evening \(\d+\), weekend \(\d+\)/.test(menu), menu);
    const refs = (await b.ask('/api/world/jobs?time=hour')).j.list.map((j) => j.ref),
      of = (t) => [...t.matchAll(/^- ((?:known|job|task|problem)\/[a-z0-9-]+):/gm)].map((m) => m[1]),
      hour = await W('job?time=hour');
    assert(of(hour).length >= 3 && of(hour).every((r) => refs.includes(r)), hour);
    assert(
      hour.includes(`${base}/world/?jobs=hour`) && !/localhost:\d+\/w\/undefined/.test(hour),
      'no link for people: ' + hour,
    );
    assert.equal(await W('job?time=45'), hour, 'forty-five minutes are an hour');
    assert.deepStrictEqual(of(await W('job/all?time=hour')).sort(), [...refs].sort(), 'not all of them');
    assert(/^NOT DONE\. time is/.test(await W('job?time=soon')));
    // one of them says what it costs, and taken it is in the hand of the person
    const ref = of(hour)[0];
    assert((await W('job/' + ref)).includes(COST), 'the page of a task does not say what it costs');
    assert(/^DONE/.test(await W(`job/${ref}/take`, '{}')), ref);
    const mcp = (
      await chat.ask(
        '/mcp/' + key,
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'job', arguments: { time: 'evening' } },
        },
        { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      )
    ).t;
    assert(/Tasks for an evening/.test(mcp), mcp.slice(0, 600));
  });

  await require('./long.js').server(test, { b, chat, W, key });
  srv.kill();
  await sleep(300);
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) {
    void e; /* the system still holds it */
  }
  return log;
}
module.exports = { pure, server };
