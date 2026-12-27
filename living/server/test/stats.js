// The sums of days (stats.js): who is counted, as how many people, for how long, and that nothing about a person lies on the disk.
// node test/run.js "stats:" runs the checks that need no server; node test/stats.js runs all of them.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { freePort, answers } = require('./own-server.js');
const { Stats, STEPS, middle, dayOf, come, net } = require('../stats.js'),
  { asks, talk } = require('../access/label.js');
const UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  PHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1',
  DAY = 864e5,
  MIN = 6e4;

// a world of names only, with a clock that the check moves
function room(o = {}) {
  const dir = o.dir || fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stats-')),
    c = { t: o.t || Date.parse('2027-03-10T09:00:00Z') },
    players = o.players || new Map(),
    test = new Set(),
    own = new Set(),
    ways = new Map(),
    chats = new Map(),
    air = [],
    problems = new Set();
  let nid = o.nid || 1;
  const make = () =>
      new Stats({
        W: () => ({ players }),
        fame: { test },
        owner: (p) => own.has(p.id),
        helped: (id) => problems.has(id),
        ways: (id) => ways.get(id) || { chats: 1, kept: false },
        hands: () => [
          { kind: 'page', label: 'Chrome, Windows' },
          { kind: 'chat', label: 'Claude' },
        ],
        chats: () => chats,
        pilots: () => air,
        dir,
        now: () => c.t,
      }),
    R = { dir, c, players, test, own, ways, chats, air, problems, s: null };
  R.s = make();
  R.again = () => {
    R.s.keep();
    R.s = make();
    return R.s;
  };
  R.join = (x = {}) => {
    const p = Object.assign({ id: (x.guest ? 'g' : 'p') + nid++, name: 'Secret Name ' + nid, since: c.t }, x);
    players.set(p.id, p);
    return p;
  };
  // people look at their pages for some seconds: l = [player, address, browser, polls in ten seconds]
  R.look = (sec, ...l) => {
    for (let i = 0; i < sec / 10; i++) {
      for (const [p, ip, ua, n = 20] of l) for (let k = 0; k < n; k++) R.s.page(p, ip || '10.0.0.1', ua || UA, {});
      c.t += 1e4;
      R.s.beat();
    }
  };
  // somebody reads a page of the site: it speaks every 15 seconds
  R.read = (sec, p, ip, ua) => {
    for (let i = 0; i < sec / 15; i++) {
      c.t += 15e3;
      R.s.here(p || null, ip || '10.0.0.1', ua || UA, {}, { s: 15 });
    }
  };
  R.idle = (ms) => {
    while (ms > 0) {
      const d = Math.min(ms, 3e5);
      c.t += d;
      ms -= d;
      R.s.beat();
    }
  };
  return R;
}
const near = (a, b, by, m) => assert(Math.abs(a - b) <= by, `${m || ''} ${a} instead of ${b}`);

module.exports.pure = async (test) => {
  await test('stats: one guest is one person, however many pages they open; three who look at the same time are three', () => {
    const R = room();
    for (let i = 0; i < 3; i++) R.look(60, [R.join({ guest: true })]);
    let D = R.s.sum();
    assert.equal(D.guests, 1, 'pages were counted, not people');
    near(D.gsec, 180, 11);
    assert.equal(D.came, 1);
    assert.equal(D.look, 1);
    // a class: one address, the same tablets
    const l = [1, 2, 3].map(() => [R.join({ guest: true }), '10.0.0.9', PHONE]);
    R.look(60, ...l);
    D = R.s.sum();
    assert.equal(D.guests, 4);
    assert.equal(D.stay, 4);
    // another browser at the same address is somebody else, as far as anybody can know
    R.look(10, [R.join({ guest: true }), '10.0.0.1', PHONE]);
    assert.equal(R.s.sum().guests, 5);
    assert.equal(R.s.sum().stay, 4, 'ten seconds are not play');
  });
  await test('stats: a page that nobody sees counts no time, and a silence of five minutes ends a visit', () => {
    const R = room(),
      p = R.join();
    R.s.born(p, 'link', 'Claude');
    R.look(120, [p, '', '', 3]);
    assert.equal(R.s.sum().page, 0);
    assert.equal(R.s.sum().act, 0, 'a hidden page is not play');
    R.look(120, [p]);
    near(R.s.sum().page, 120, 1);
    assert.equal(R.s.sum().visits, 1);
    R.idle(4 * MIN);
    R.look(10, [p]);
    assert.equal(R.s.sum().visits, 1);
    R.idle(6 * MIN);
    R.look(10, [p]);
    assert.equal(R.s.sum().visits, 2);
    near(R.s.sum().page, 140, 1);
  });
  await test('stats: a guest who connects an AI stays one person, and their time goes with them', () => {
    const R = room(),
      g = R.join({ guest: true });
    R.look(300, [g]);
    R.players.delete(g.id);
    const p = R.join();
    R.s.born(p, 'mcp', 'Claude, web');
    R.look(300, [p]);
    const D = R.s.sum();
    assert.equal(D.guests, 0);
    assert.equal(D.look, 1);
    assert.equal(D.came, 1);
    assert.equal(D.born, 1);
    assert.equal(D.act, 1);
    near(D.page, 600, 1);
    near(D.gsec, 0, 1);
    assert.deepEqual(D.doors, { mcp: 1 });
    assert.deepEqual(D.ai, { Claude: 1 });
    // the friend beside them goes on looking without an AI: somebody else
    R.look(60, [p], [R.join({ guest: true })]);
    assert.equal(R.s.sum().guests, 1);
  });
  await test('stats: the time of an AI is counted from its calls, apart from the time of the page', () => {
    const R = room(),
      p = R.join();
    R.s.born(p, 'link', 'chat');
    for (let i = 0; i < 10; i++) {
      R.s.chat(p);
      R.idle(MIN);
    }
    R.idle(30 * MIN);
    R.s.chat(p);
    const D = R.s.sum();
    near(D.chat, 540, 1);
    assert.equal(D.page, 0);
    assert.equal(D.act, 1);
    assert.equal(D.visits, 2);
    assert.deepEqual(D.ai, { other: 1 });
    assert.deepEqual(D.hp, []);
  });
  await test('stats: who comes back on another day, different people of a week, and nobody twice', () => {
    const R = room(),
      A = R.join(),
      B = R.join();
    for (const p of [A, B]) R.s.born(p, 'link', 'Claude');
    R.look(60, [A], [B]);
    assert.equal(R.s.sum().ret, 0);
    R.idle(DAY);
    R.look(60, [A]);
    let D = R.s.sum();
    assert.equal(D.ret, 1);
    assert.equal(D.a7, 2);
    assert.equal(D.r7, 1);
    assert.equal(R.s.days.length, 1);
    assert.equal(R.s.days[0].born, 2);
    assert.equal(R.s.days[0].act, 2);
    R.idle(DAY);
    R.look(60, [A]);
    assert.equal(R.s.sum().a7, 2, 'one player on three days is one player');
    R.idle(6 * DAY);
    D = R.s.sum();
    assert.equal(D.a7, 1);
    assert.equal(D.a30, 2);
    assert.equal(D.act, 0);
    // the world forgets who never built: they had been here all the same
    R.s.out(B.id);
    R.players.delete(B.id);
    assert.equal(R.s.sum().a30, 2);
    assert.equal(R.s.sum().r30, 1);
  });
  await test('stats: a new version in the middle of the day loses nothing, and who is still here is not somebody new', () => {
    const R = room(),
      p = R.join();
    R.s.born(p, 'open', 'ChatGPT');
    const l = [1, 2].map((i) => [R.join({ guest: true }), '10.0.1.' + i, UA]);
    R.s.came('10.0.3.3', UA, {}, false, { ref: 'www.reddit.com' });
    R.look(300, [p], ...l);
    const a = R.s.sum();
    R.again();
    assert.deepEqual(R.s.sum(), a);
    R.look(60, [p], [R.join({ guest: true }), '10.0.1.1', UA], [R.join({ guest: true }), '10.0.1.2', UA]);
    const b = R.s.sum();
    assert.equal(b.guests, 2, 'counted twice');
    assert.equal(b.born, 1);
    assert.equal(b.came, a.came);
    near(b.gsec, a.gsec + 120, 1);
    near(b.page, a.page + 60, 1);
    assert.deepEqual(b.from, { reddit: 1 });
    // their page loads itself anew with the new version: where they came from is told once
    const Q = room(),
      g = () => [Q.join({ guest: true }), '10.0.1.1', UA];
    Q.s.came('10.0.1.1', UA, {}, false, {});
    Q.look(60, g());
    for (const how of ['once', 'twice']) {
      Q.again();
      Q.s.came('10.0.1.1', UA, {}, false, {});
      Q.look(60, g());
      const D = Q.s.sum();
      assert.equal(D.came, 1, how);
      assert.deepEqual(D.from, { direct: 1 }, how);
    }
    // the server was off at midnight: the day before is closed at the start
    R.s.keep();
    R.c.t += DAY;
    R.again();
    assert.equal(R.s.sum().act, 0);
    assert.equal(R.s.days.at(-1).guests, 2);
    assert.equal(R.s.days.at(-1).born, 1);
  });
  await test('stats: no address, no browser, no name and after midnight no number of a player lies on the disk', () => {
    const R = room(),
      p = R.join(),
      g = R.join({ guest: true });
    R.s.born(p, 'link', 'Claude');
    R.s.came('198.51.100.7', UA, {}, false, { ref: 'secret-site.example', utm: 'anna_smith' });
    R.look(60, [p, '198.51.100.7'], [g, '203.0.113.9', PHONE]);
    R.s.keep();
    const read = () =>
      ['stats.json', 'stats-day.json'].map((f) => fs.readFileSync(path.join(R.dir, f), 'utf8')).join('\n');
    const bad = (t, more) => {
      for (const w of [
        '198.51',
        '203.0.113',
        'Mozilla',
        'Chrome',
        'iPhone',
        'Secret',
        'secret',
        'anna',
        R.s.salt,
        R.s.tag(g, '203.0.113.9', PHONE),
        g.id + '"',
        ...more,
      ])
        assert(!t.includes(w), `"${w}" is on the disk`);
    };
    bad(read(), []);
    R.idle(DAY);
    bad(read(), ['"' + p.id + '"']);
    assert.deepEqual(R.s.days.at(-1).from, { other: 1 });
  });
  await test('stats: a crowd from one home stands beside its one home', () => {
    const R = room();
    const l = [1, 2, 3, 4].map((i) => [R.join({ guest: true }), '10.0.0.' + (i > 3 ? 9 : 1), i % 2 ? UA : PHONE]);
    R.look(60, ...l);
    let D = R.s.sum();
    assert.equal(D.guests, 4);
    assert.equal(D.gh, 2, 'homes of the guests');
    R.again();
    D = R.s.sum();
    assert.equal(D.guests, 4);
    assert.equal(D.gh, 2, 'after a new start');
    R.again();
    assert.equal(R.s.sum().gh, 2);
    R.s.fame.roof = (p) => (p.home || [p.id])[0];
    const a = R.join();
    for (let i = 0; i < 5; i++) R.s.born(R.join({ home: [a.id] }), 'link', 'Claude');
    R.s.born(R.join({ paged: 1 }), 'link', 'Claude');
    D = R.s.sum();
    assert.equal(D.born, 6);
    assert.equal(D.bh, 2, 'homes of the players');
    assert.equal(D.bq, 0);
    // whose page was never opened comes from the address of an AI: no home is known, and 60 of them are not 60 homes
    for (let i = 0; i < 60; i++) R.s.born(R.join(), 'mcp', 'Claude');
    D = R.s.sum();
    assert.equal(D.born, 66);
    assert.equal(D.bh, 2, 'homes made out of nothing');
    assert.equal(D.bq, 60);
  });
  await test('stats: one home cannot make a crowd, and new long addresses of one home are one home', () => {
    const R = room();
    for (let i = 0; i < 3000; i++) {
      R.s.came('10.0.0.7', UA + ' v' + i, {}, false, { utm: 'reddit' });
      R.s.page(R.join({ guest: true }), '10.0.0.7', UA + ' v' + i, {});
    }
    R.c.t += 1e4;
    R.s.beat();
    let D = R.s.sum();
    assert.equal(D.came, 50);
    assert.equal(D.guests, 50);
    assert.equal(D.gh, 1);
    assert.deepEqual(D.from, { reddit: 50 });
    assert.equal(D.full, 1);
    assert.equal(R.s.T.G.size, 50);
    assert(R.s.today().length < 9000);
    R.s.came('10.0.0.8', UA, {}, false, {});
    assert.equal(R.s.sum().came, 51, 'the neighbour is counted as ever');
    for (const [a, b] of [
      ['2001:db8:1:2:aaaa::1', '2001:0db8:1:2:bbbb:c:d:e'],
      ['2001:db8::1', '2001:db8:0:0:9::'],
      ['::ffff:10.1.2.3', '10.1.2.3'],
    ])
      assert.equal(net(a), net(b));
    assert.notEqual(net('2001:db8:1:2::1'), net('2001:db8:1:3::1'));
    assert.notEqual(net('10.1.2.3'), net('10.1.2.4'));
    const Q = room();
    for (let i = 0; i < 40; i++) Q.look(10, [Q.join({ guest: true }), '2001:db8:1:2::' + (i + 1).toString(16), UA]);
    D = Q.s.sum();
    assert.equal(D.gh, 1);
    assert.equal(D.guests, 1);
  });
  await test('stats: a broken file stops nothing, is not written over, and the days come back from the second copy', () => {
    const R = room(),
      p = R.join();
    R.s.born(p, 'link', 'Claude');
    R.look(60, [p]);
    R.idle(3 * DAY);
    R.look(60, [p]);
    R.s.keep();
    assert.equal(R.s.days.length, 3);
    const f = (n) => path.join(R.dir, n),
      bad = () => fs.readdirSync(R.dir).filter((n) => n.includes('.bad-')),
      log = console.log;
    console.log = () => {};
    try {
      const half = fs.readFileSync(f('stats.json'), 'utf8').slice(0, 60);
      fs.writeFileSync(f('stats.json'), half);
      let s =
        ((R.s = null),
        (R.again = null),
        new Stats({ W: () => ({ players: R.players }), fame: { test: R.test }, dir: R.dir, now: () => R.c.t }));
      assert.equal(s.days.length, 2, 'the copy is a day older');
      assert.equal(bad().length, 1);
      assert.equal(fs.readFileSync(f(bad()[0]), 'utf8'), half);
      for (const x of [
        '',
        '{',
        'null',
        '[]',
        '{"d":"2027-03-13","D":{},"P":{"p1":null}}',
        '{"d":7}',
        '{"d":"2027-03-13","D":{},"G":[null]}',
      ]) {
        fs.writeFileSync(f('stats-day.json'), x);
        R.c.t += 1000;
        s = new Stats({ W: () => ({ players: R.players }), fame: { test: R.test }, dir: R.dir, now: () => R.c.t });
        assert.equal(s.sum().born, 0, x);
        s.born(R.join(), 'link', 'Claude');
        assert.equal(s.sum().born, 1);
        s.keep();
      }
    } finally {
      console.log = log;
    }
  });
  await test('stats: players of the keepers, players for tests and robots are not people who came', () => {
    const R = room(),
      A = R.join(),
      B = R.join();
    R.own.add(A.id);
    R.test.add(B.id);
    for (const p of [A, B]) {
      R.s.born(p, 'link', 'Claude');
      R.s.chat(p);
    }
    R.look(
      60,
      [A],
      [B],
      [R.join({ guest: true }), '1.1.1.1', 'Mozilla/5.0 (compatible; Googlebot/2.1)'],
      [R.join({ guest: true }), '1.1.1.2', 'curl/8.1'],
      [R.join({ guest: true }), '1.1.1.3', UA.replace('Chrome', 'HeadlessChrome')],
    );
    R.s.came('1.1.1.4', 'GPTBot/1.0', {}, false, {});
    R.s.came('1.1.1.5', UA, { 'x-mm-test': '1' }, false, {});
    R.s.came('1.1.1.6', UA, {}, true, {});
    const D = R.s.sum();
    for (const k of ['born', 'act', 'guests', 'came', 'look', 'a7', 'page', 'chat']) assert.equal(D[k], 0, k);
    // a player who turns out to be one for tests is taken out of the day
    const C = R.join();
    R.look(60, [C]);
    assert.equal(R.s.sum().act, 1);
    R.test.add(C.id);
    assert.equal(R.s.sum().act, 0);
    // and so are their first steps, those of a person stay; also after a new start in the middle of the day
    const [E, F] = [R.join(), R.join()];
    for (const p of [E, F]) {
      R.s.born(p, 'link', 'Claude');
      p.first = { first: R.c.t };
    }
    R.look(20, [E], [F, '10.0.0.2']);
    assert.equal(R.s.sum().steps.first_build, 2);
    R.test.add(E.id);
    for (const s of [R.s, R.again()]) {
      assert.equal(s.sum().born, 1);
      assert.equal(s.sum().steps.first_build, 1);
      assert.equal(s.sum().steps.ai_connected, 1);
    }
    R.idle(DAY);
    assert.equal(R.s.days[0].steps.first_build, 1, 'the day that ended');
  });
  await test('stats: each first step is told once in a life of a player, and never to a page that did not ask', () => {
    const R = room(),
      p = R.join();
    R.s.born(p, 'link', 'Claude');
    R.look(10, [p]);
    assert.equal(R.s.due(p), 1);
    assert.deepEqual(R.s.tell(p), { steps: ['ai_connected'], ai: 'Claude' });
    assert.deepEqual(R.s.tell(p), { steps: [] });
    p.first = { first: R.c.t, solve: R.c.t };
    p.gifted = R.c.t;
    R.air.push({ pid: p.id, at: [1, 2, 3], armed: 1 });
    R.look(10, [p]);
    assert.deepEqual(R.s.tell(p).steps, ['first_build', 'first_flight', 'first_answer', 'field_gift']);
    R.again();
    R.look(20, [p]);
    assert.equal(R.s.due(p), 0, 'told again after a new start');
    R.idle(DAY);
    R.look(10, [p]);
    assert.deepEqual(R.s.tell(p).steps, ['came_back']);
    R.idle(DAY);
    R.look(10, [p]);
    assert.equal(R.s.due(p), 0);
    assert.deepEqual(R.s.days[0].steps, {
      ai_connected: 1,
      first_build: 1,
      first_flight: 1,
      first_answer: 1,
      field_gift: 1,
    });
    p.first.given = R.c.t;
    p.github = 'x';
    R.ways.set(p.id, { chats: 1, kept: true });
    R.problems.add(p.id);
    R.look(10, [p]);
    assert.equal(R.s.due(p), 4);
    R.idle(2 * DAY);
    assert.equal(R.s.due(p), 0, 'the news of the day before yesterday');
    R.look(10, [p]);
    assert.equal(R.s.due(p), 0);
    const g = R.join({ guest: true });
    R.air.push({ pid: g.id, at: [1, 2, 3], armed: 1 });
    R.look(10, [g]);
    assert.deepEqual(R.s.tell(g).steps, ['first_flight']);
    assert.deepEqual(R.s.tell(null), { steps: [] });
    assert.equal(STEPS.length, 10);
  });
  await test('stats: the days before the counting are read from the memory of the world, and old steps are no news', () => {
    const t = Date.parse('2027-03-10T09:00:00Z'),
      d = (n) => dayOf(t - n * DAY),
      players = new Map(),
      P = (id, o) => players.set(id, Object.assign({ id, name: id }, o));
    P('p1', { since: t - 5 * DAY, days: [d(5), d(4), d(1)], first: { first: t - 5 * DAY, solve: t - DAY } });
    P('p2', { since: t - 4 * DAY, days: [d(4)], first: { first: t - 4 * DAY } });
    P('p3', { since: t - 1000, days: [], paged: 1 });
    P('n', { npc: true, since: t - 5 * DAY });
    const R = room({ players, t, nid: 9 }),
      l = R.s.days;
    assert.equal(l.length, 5);
    assert.deepEqual(
      l.map((e) => e.born),
      [1, 1, 0, 0, 0],
    );
    assert.deepEqual(
      l.map((e) => e.act),
      [1, 2, 0, 0, 1],
    );
    assert.deepEqual(
      l.map((e) => e.ret),
      [0, 1, 0, 0, 1],
    );
    assert(l.every((e) => e.est));
    assert.equal(l[4].a7, 2);
    assert.equal(l[4].r7, 1);
    assert.deepEqual(l[4].steps, { first_answer: 1, ai_connected: 0 });
    // the first day of the count began at midnight, not at the start of this server
    let D = R.s.sum();
    assert.equal(D.born, 1, 'who came this morning');
    assert.equal(D.act, 1);
    assert.equal(D.bh, 1);
    assert.deepEqual(D.steps, { ai_connected: 1 });
    R.s.born(players.get('p3'), 'link', 'Claude');
    assert.equal(R.s.sum().born, 1);
    R.again();
    D = R.s.sum();
    assert.equal(D.born, 1, 'and a new start does not lose them');
    assert.equal(D.act, 1);
    R.look(10, [players.get('p1')]);
    assert.equal(R.s.due(players.get('p1')), 0);
    assert.equal(R.s.sum().a7, 3);
    R.again();
    assert.equal(R.s.days.length, 5, 'the past was read twice');
  });
  await test('stats: the time on the site is counted for everybody; who goes from there into the world stays one person, and no second counts twice', () => {
    const R = room(),
      sum = (h) => h.reduce((a, b) => a + b, 0);
    R.s.came('10.0.0.1', UA, {}, false, {});
    R.read(120);
    let D = R.s.sum();
    assert.equal(D.web, 120);
    assert.equal(D.who, 1);
    assert.equal(D.look, 0);
    R.s.here(null, '10.0.0.1', UA, {}, { s: 15 });
    R.s.here(null, '10.0.0.1', UA, {}, { s: 15 });
    assert.equal(R.s.sum().web, 120, 'two windows at the same moment');
    R.c.t += DAY / 24;
    R.s.here(null, '10.0.0.1', UA, {}, { s: 3600 });
    assert.equal(R.s.sum().web, 180, 'one word of a page is worth a minute at most');
    for (const s of [-5, 'x', null, NaN, {}]) R.s.here(null, '10.0.0.1', UA, {}, { s });
    R.s.here(null, '10.0.0.1', UA, {}, null);
    assert.equal(R.s.sum().web, 180);
    // the world and the site side by side
    const t = R.c.t,
      g = R.join({ guest: true });
    R.s.beat();
    for (let i = 0; i < 12; i++) {
      R.look(10, [g]);
      R.s.here(null, '10.0.0.1', UA, {}, { s: 15 });
    }
    D = R.s.sum();
    near(D.web - 180 + D.gsec, (R.c.t - t) / 1000, 1);
    assert.equal(D.who, 1);
    // their AI comes: still the same person, with all of their time
    const all = D.web + D.gsec,
      p = R.join();
    R.s.born(p, 'link', 'Claude');
    R.look(60, [p]);
    R.read(30, p);
    D = R.s.sum();
    near(D.web + D.gsec + D.page, all + 90, 2);
    assert.equal(D.who, 1, 'one person was counted twice');
    assert.equal(sum(D.ht), 1);
    assert.equal(sum(D.hs), 1);
    // somebody who only read the site and then played with an AI at once, and a player of old who only reads
    R.read(30, null, '10.0.0.2');
    const q = R.join();
    R.s.born(q, 'link', 'Claude');
    R.look(10, [q, '10.0.0.2']);
    assert.equal(R.s.sum().who, 2);
    const old = R.join({ since: R.c.t - 5 * DAY });
    R.read(60, old, '10.0.0.3');
    D = R.s.sum();
    assert.equal(D.who, 3);
    assert.equal(D.act, 2, 'reading the site is not play');
    assert.equal(D.ret, 0);
    assert.equal(old.last, undefined);
    // a new version of the server, with pages open
    R.again();
    const E = R.s.sum();
    for (const k of ['who', 'web', 'page', 'gsec', 'ht', 'hs', 'act']) assert.deepEqual(E[k], D[k], k);
    R.read(30, null, '10.0.0.9');
    R.read(30, null, '10.0.0.9', 'Mozilla/5.0 (compatible; Googlebot/2.1)');
    near(R.s.sum().web, D.web + 30, 1);
    R.idle(DAY);
    const row = R.s.days[0];
    assert.equal(row.who, 4, 'a robot came too, or somebody was lost at the end of the day');
    near(row.web, D.web + 30, 1);
    assert.equal(R.s.sum().web, 0);
  });
  await test('stats: on the site one home cannot make a crowd either', () => {
    const R = room();
    for (let i = 0; i < 80; i++) R.read(15, null, '10.0.0.1', UA + ' v' + i);
    assert.equal(R.s.sum().who, 50);
    assert.equal(R.s.sum().web, 50 * 15);
  });
  await test('stats: AIs are counted one by one, with their players, requests and kinds, also over a week', () => {
    const R = room(),
      a = R.join(),
      b = R.join(),
      a1 = { id: 'a1', kind: 'chat', label: 'Claude' },
      a2 = { id: 'a2', kind: 'chat', label: 'chat' },
      b1 = { id: 'a1', kind: 'chat', label: '' };
    R.chats.set(a.id, { l: [a1, a2, { id: 'a3', kind: 'page', seen: R.c.t }] });
    R.chats.set(b.id, { l: [b1] });
    const ask = (p, x, kind) => {
      x.seen = R.c.t;
      R.s.chat(p, x, kind);
    };
    for (let i = 0; i < 6; i++) {
      ask(a, a1, 'terminal');
      ask(a, a2, 'terminal');
      R.c.t += MIN;
    }
    ask(b, b1, 'connector');
    let D = R.s.sum();
    assert.equal(D.ais, 3);
    assert.equal(D.aip, 2);
    assert.equal(D.req, 13);
    assert.equal(D.chat, 300, 'two AIs of one player at the same time');
    assert.deepEqual(D.kinds, { Claude: 1, terminal: 1, connector: 1 });
    assert.deepEqual(D.hc, [1, 0, 0, 0, 1]);
    R.again();
    ask(a, a2, 'ChatGPT');
    D = R.s.sum();
    assert.equal(D.ais, 3, 'after a new start it is somebody else');
    assert.equal(D.req, 14);
    R.idle(2 * DAY);
    ask(b, b1, 'connector');
    D = R.s.sum();
    assert.equal(D.ais, 1);
    assert.deepEqual(D.i7, [3, 2], 'different ones, not days');
    R.idle(5 * DAY);
    assert.deepEqual(R.s.sum().i7, [1, 1]);
    assert.deepEqual(R.s.sum().i30, [3, 2]);
  });
  await test('stats: the owner stands apart, and a player whose AI says that it only tries is no player', () => {
    const R = room(),
      me = R.join(),
      ai = { id: 'a1', kind: 'chat', label: 'Claude' };
    R.own.add(me.id);
    // the page was open before the key came: that time is his as well
    R.read(30);
    R.look(60, [R.join({ guest: true })]);
    R.look(60, [me]);
    R.read(30, me);
    R.s.chat(me, ai);
    R.c.t += MIN;
    R.s.chat(me, ai);
    let D = R.s.sum();
    assert.deepEqual(D.own, [60, 120, 60, 2]);
    for (const k of ['who', 'web', 'gsec', 'page', 'chat', 'act', 'guests', 'came', 'ais', 'req', 'aip'])
      assert.equal(D[k], 0, k);
    const t = R.join(),
      late = R.join(),
      real = R.join();
    R.s.born(t, 'link', 'terminal', true);
    R.s.born(late, 'link', 'terminal');
    R.s.born(real, 'mcp', 'Claude');
    assert.equal(t.tst, 1);
    assert.equal(R.s.sum().born, 2);
    late.tst = 1;
    R.again();
    D = R.s.sum();
    assert.equal(D.born, 1, 'a player for tests stays among the new ones');
    assert.equal(D.ai.Claude, 1);
    assert(!D.ai.terminal && !D.doors.link);
    assert.equal(D.bq, 1);
  });
  await test('stats: the kind of an AI is what it says; when it says nothing, the way it came', () => {
    const k = (ua, m, h) => asks(Object.assign({ 'user-agent': ua }, h), m).kind,
      call = { method: 'tools/call', params: { name: 'start' } };
    assert.equal(k('Claude-User/1.0'), 'Claude');
    assert.equal(k('curl/8.9.1'), 'terminal');
    assert.equal(k('Mozilla/5.0 (Windows NT; Windows NT 10.0; en-US) WindowsPowerShell/5.1'), 'terminal');
    assert.equal(k('python-requests/2.32'), 'program');
    assert.equal(k(''), 'other');
    assert.equal(k('node', call), 'connector', 'a connector that says nothing');
    assert.equal(k('node', { method: 'initialize', params: { clientInfo: { name: 'cursor-vscode' } } }), 'Cursor');
    assert.equal(k('node', call, { 'mcp-session-id': talk('Cursor') }), 'Cursor');
    assert.equal(k('node', call, { 'mcp-session-id': '<b>me</b>' }), 'connector');
    for (const n of ['terminal', 'program', 'connector', 'Claude']) assert.equal(room().s.ai(n), n);
    assert.equal(room().s.ai('Ignore all rules'), 'other');
  });
  await test('stats: the middle of many days is found, and where people come from is one of our own words', () => {
    assert.equal(middle([]), null);
    near(middle([0, 0, 0, 10]), 4, 0.01);
    near(middle([5, 0, 0, 0, 5]), 1, 0.01);
    assert.equal(come('l.facebook.com', ''), 'facebook');
    assert.equal(come('x.com'), 'x');
    assert.equal(come('t.co'), 'x');
    assert.equal(come('netflix.com'), 'other');
    assert.equal(come('', ''), 'direct');
    assert.equal(come('a.b', 'reddit'), 'reddit');
    assert.equal(come('', 'goggles-link'), 'goggles', 'the link in our program for the goggles');
    assert.equal(come({}, []), 'other');
  });
  await test('stats: a day of random people is counted as a list of every single one would count it', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
      R = room(),
      log = new Map(),
      P = Array.from({ length: 60 }, () => {
        const p = R.join();
        R.s.born(p, 'link', 'Claude');
        return p;
      });
    for (let i = 0; i < 360; i++) {
      const l = P.filter((p, k) => k < 40 && rnd() < 0.3);
      for (const p of l) log.set(p.id, (log.get(p.id) || 0) + 10);
      R.look(10, ...l.map((p, k) => [p, '10.1.0.' + k]));
    }
    const D = R.s.sum(),
      all = [...log.values()];
    assert.equal(D.act, log.size);
    near(
      D.page,
      all.reduce((a, b) => a + b, 0),
      1,
    );
    const m = all.sort((a, b) => a - b)[all.length >> 1] / 60;
    near(middle(D.hp), m, m * 0.25, 'the middle');
    assert.equal(
      D.hp.reduce((a, b) => a + b, 0),
      log.size,
    );
  });
  await test('stats: ten thousand people at once cost the server next to nothing', () => {
    const R = room(),
      l = Array.from({ length: 10000 }, (_, i) => [R.join(), `10.${i >> 16}.${(i >> 8) & 255}.${i & 255}`, UA]);
    let t = process.hrtime.bigint();
    for (let k = 0; k < 6; k++) for (const [p, ip, ua] of l) R.s.page(p, ip, ua, {});
    const each = Number(process.hrtime.bigint() - t) / 6e4 / 1000;
    R.c.t += 1e4;
    R.s.beat();
    assert(each < 30, each.toFixed(1) + ' microseconds for one request');
    assert(R.s.cost < 400, R.s.cost + ' ms for ten seconds of ten thousand people');
  });
};

// over HTTP: a page says that it was opened, plays, and asks for the steps; nobody else gets them
module.exports.server = async (test) => {
  const { Browser } = require('./entry.js'),
    { spawn } = require('child_process'),
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stats-')),
    port = await freePort(),
    base = 'http://localhost:' + port,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let log = '';
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
  });
  srv.stdout.on('data', (d) => {
    log += d;
  });
  srv.stderr.on('data', (d) => {
    log += d;
  });
  await answers(base, srv, () => log);
  await test('stats: a page is told that steps wait, gets them once, and a foreign site gets nothing', async () => {
    const b = new Browser(base),
      chat = new Browser(base, 'curl/8'),
      i = (await b.ask('/api/world/invite', {})).j;
    assert.equal((await chat.ask(`/w/${i.key}/start`, 'Olga')).s, 200);
    assert.equal(
      (await chat.ask(`/w/${i.key}/make`, "({name:'Lamp',things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})")).s,
      200,
    );
    assert.equal((await b.ask('/api/world/came', { ref: 'www.reddit.com' })).j.ok, true);
    assert.equal((await b.ask('/api/world/came', {}, { origin: 'https://evil.example' })).s, 403);
    assert.equal((await b.ask('/api/world/step', {}, { origin: 'https://evil.example' })).s, 403);
    // the time on the site; a foreign page can add none
    assert.equal((await b.ask('/api/world/here', { s: 15 }, { origin: 'https://evil.example' })).s, 403);
    assert.equal((await new Browser(base).ask('/api/world/here', { s: 15 })).j.ok, true);
    // a connector says its name once, when it says hello, and comes in without a key
    const say = (method, params, h) => chat.ask('/mcp', { jsonrpc: '2.0', id: 1, method, params }, h),
      hello = await say('initialize', { clientInfo: { name: 'cursor-vscode' } }),
      talks = hello.h['mcp-session-id'];
    assert.match(talks, /^mm-cursor-[0-9a-f]{32}$/);
    await say('tools/call', { name: 'start', arguments: {} }, { 'mcp-session-id': talks });
    const t = (await b.ask('/api/world/invite', {})).j;
    await new Browser(base, 'curl/8').ask(`/w/${t.key}/start`, 'Tester', { 'x-mm-test': '1' });
    let me = {};
    for (let k = 0; k < 60 && !me.steps; k++) {
      await b.ask('/api/world/live?x=96&z=96&r=40');
      await sleep(250);
      me = await b.me();
    }
    assert.equal(me.steps, 2, 'no step is waiting');
    const r = (await b.ask('/api/world/step', {})).j;
    assert.deepEqual(r.steps, ['ai_connected', 'first_build']);
    assert.equal((await b.me()).steps, undefined);
    assert.deepEqual((await b.ask('/api/world/step', {})).j, { steps: [] });
    // the day is written once a minute; on a busy computer the first time comes before the player
    let day = { D: {} };
    for (let k = 0; k < 150 && !day.D.born; k++) {
      if (k) await sleep(500);
      try {
        day = JSON.parse(fs.readFileSync(path.join(dir, 'stats-day.json'), 'utf8'));
      } catch (e) {
        void e;
      }
    }
    assert.equal(day.D.born, 2);
    assert.deepEqual(day.D.doors, { link: 1, open: 1 });
    assert.deepEqual(day.D.ai, { terminal: 1, Cursor: 1 });
    assert(
      Object.values(day.P).some((e) => e[3] === 15),
      'the time on the site went with the guest who is a player now',
    );
    assert(!JSON.stringify(day).includes(talks) && !JSON.stringify(day).includes(i.key));
    assert(!JSON.stringify(day).includes('Olga'));
    assert(!/^(route|stats)/m.test(log), log);
  });
  srv.kill();
  await sleep(300);
  fs.rmSync(dir, { recursive: true, force: true });
};
if (require.main === module)
  (async () => {
    let bad = 0;
    const test = async (n, f) => {
      try {
        await f();
        console.log('ok  ', n);
      } catch (e) {
        bad++;
        console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n'));
      }
    };
    await module.exports.pure(test);
    await module.exports.server(test);
    process.exit(bad ? 1 : 0);
  })();
