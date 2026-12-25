// Coins on a problem of people (stake.js): they move, none are made and none are lost. node test/stake.js : the laws with a clock of their own,
// a greedy player for a thousand rounds, then a server with the way from the coins to the field and the lantern
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process'),
  { Store } = require('../store.js'),
  { Problems } = require('../problems.js'),
  { Stakes } = require('../stake.js');
const DAY = 864e5,
  CARD = (o) =>
    Object.assign(
      {
        title: 'Frogs die on the road by the school',
        wrong: 'Every spring the frogs cross the road at night and many of them are run over.',
        who: 'the children of a school',
        known: 'Nobody has counted them.',
        solved: 'there is a plan that the town accepts',
        by: 'asker',
        steps: [{ what: 'Look which roads other towns close at night', min: 10 }],
      },
      o,
    );
const ok = (r) => {
    assert(!r.error, r.error);
    return r;
  },
  no = (r, re) => {
    assert(r.error, 'it was let through');
    assert(re.test(r.error), r.error);
  };

function small(names = 6) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stake-')),
    db = new Store(path.join(dir, 'w.jsonl')),
    t = { now: Date.UTC(2026, 11, 24, 12), letters: [], players: new Map(), home: new Map(), dir };
  db.load();
  const W = () => ({ players: t.players, moves: new Map() });
  t.p = (id, home, coins = 100) => {
    const p = { id, name: 'P ' + id, since: t.now, coins };
    t.players.set(id, p);
    t.home.set(id, home || id);
    t[id] = p;
    return p;
  };
  for (let i = 1; i <= names; i++) t.p('p' + i);
  t.open = () => {
    const s = new Problems({
      db,
      W,
      now: () => t.now,
      home: (a, b) => t.home.get(a) === t.home.get(b),
      tell: (pid, o) => t.letters.push(Object.assign({ to: pid }, o)),
      dir,
      base: 'https://game.test',
      onSolved: (p, id) => {
        const r = s.get(id);
        s.stakes.share(r, s.state(r));
      },
    });
    s.load();
    s.stakes = new Stakes({ P: s, W, now: () => t.now });
    return s;
  };
  t.again = async () => {
    await db.flush();
    t.s = t.open();
  }; // the server ended and started
  // all coins there are: in the hands of the players and on the problems
  t.all = () =>
    [...t.players.values()].reduce((n, p) => n + p.coins, 0) +
    [...t.s.all.values()].reduce((n, r) => n + t.s.stakes.sum(r), 0);
  t.s = t.open();
  t.end = () => fs.rmSync(dir, { recursive: true, force: true });
  t.held = (id, p, by, text) => {
    const n = ok(
      t.s.result(p, id, { text: (text || 'A list of twelve towns that close such roads, with their rules. ') + p.id }),
    ).e.n;
    ok(t.s.check(by, id, n, { same: true, how: 'I looked at three of the towns: the same.' }));
    return n;
  };
  return t;
}

module.exports.pure = async (test) => {
  await test('coins on a problem: solved, they go in equal parts to those whose results held, never to who brought it and never to who laid them', async () => {
    const t = small();
    try {
      const id = ok(t.s.bring(t.p1, CARD())).r.id,
        r = () => t.s.get(id),
        S = t.s.stakes,
        all = t.all();
      no(S.lay(t.p2, id, 101), /They have 100 coins/);
      no(S.lay(t.p2, id, 2.5), /whole number/);
      no(S.lay(t.p2, id, -3), /whole number/);
      no(S.lay(t.p2, id), /whole number/);
      no(S.lay(t.p2, 'r99', 5), /no problem/);
      no(S.lay(t.p2, id, 0), /No coins of theirs/);
      assert.equal(ok(S.lay(t.p2, id, 25)).sum, 25);
      assert.equal(t.p2.coins, 75);
      assert.equal(ok(S.lay(t.p1, id, 10)).sum, 35, 'who brought it may lay some too');
      assert.equal(ok(S.lay(t.p3, id, 7)).sum, 42);
      assert.equal(t.s.pub(t.s.state(r())).coins, 42);
      assert.equal(t.all(), all);
      const n = t.held(id, t.p3, t.p5);
      t.held(id, t.p4, t.p5);
      ok(t.s.result(t.p5, id, { text: 'Something that nobody has tried.' }));
      ok(t.s.solved(t.p1, id, { result: n }));
      // 25 of p2: 12 each for p3 and p4, 1 back. 10 of p1: 5 each. 7 of p3: all of it for p4
      assert.deepEqual(
        ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].map((k) => t[k].coins),
        [90, 76, 93 + 12 + 5, 100 + 12 + 5 + 7, 100, 100],
      );
      assert.equal(S.sum(r()), 0);
      assert.equal(t.all(), all, 'coins were made or lost');
      assert.deepEqual(
        t.letters
          .filter((l) => l.what === 'share')
          .map((l) => [l.to, l.coins])
          .sort(),
        [
          ['p3', 17],
          ['p4', 24],
        ],
      );
      assert.deepEqual(
        t.letters.filter((l) => l.what === 'refund').map((l) => [l.to, l.coins]),
        [['p2', 1]],
      );
      S.share(r(), t.s.state(r()));
      S.sweep();
      assert.equal(t.p4.coins, 124, 'paid twice');
      no(S.lay(t.p2, id, 5), /solved/);
      await t.again();
      t.s.stakes.sweep();
      assert(t.s.get(id).ev.length > 5);
      assert.equal(t.p4.coins, 124, 'paid again after a restart');
      assert.equal(t.all(), all);
    } finally {
      t.end();
    }
  });

  await test('coins on a problem: taken back any time until a result has held; thirty days of silence or a closed card bring them home', () => {
    const t = small();
    try {
      const id = ok(t.s.bring(t.p1, CARD())).r.id,
        S = t.s.stakes,
        all = t.all();
      S.lay(t.p2, id, 30);
      S.lay(t.p2, id, 5);
      assert.equal(ok(S.lay(t.p2, id, 0)).gone, 35);
      assert.equal(t.p2.coins, 100);
      no(S.lay(t.p2, id, 0), /No coins of theirs/);
      S.lay(t.p2, id, 30);
      // laying coins is no news of the problem: it does not keep it awake
      const since = t.s.state(t.s.get(id)).since;
      t.now += DAY;
      S.lay(t.p3, id, 1);
      assert.equal(t.s.state(t.s.get(id)).since, since);
      t.held(id, t.p4, t.p5);
      no(S.lay(t.p2, id, 0), /held already/);
      t.now += 29 * DAY;
      S.sweep();
      assert.equal(t.p2.coins, 70);
      t.now += DAY + 1;
      S.sweep();
      assert.equal(t.p2.coins, 100);
      assert.equal(t.p3.coins, 100);
      assert.equal(t.all(), all);
      assert.equal(t.letters.filter((l) => l.what === 'refund').length, 2);
      const b = ok(t.s.bring(t.p1, CARD({ title: 'Another trouble of the school' }))).r.id;
      S.lay(t.p2, b, 12);
      ok(t.s.still(t.p1, b, { answer: 'close' }));
      S.sweep();
      assert.equal(t.p2.coins, 100);
      no(S.lay(t.p2, b, 5), /closed/);
      S.sweep();
      assert.equal(t.all(), all);
      // nobody but who laid them had a result that held: all of it goes back
      const c = ok(t.s.bring(t.p1, CARD({ title: 'A third trouble of the school' }))).r.id;
      S.lay(t.p4, c, 9);
      const n = t.held(c, t.p4, t.p5);
      ok(t.s.solved(t.p1, c, { result: n }));
      assert.equal(t.p4.coins, 100);
      assert.equal(t.all(), all);
      // two accounts of one house: they can not pay each other over a problem
      const d = ok(t.s.bring(t.p1, CARD({ title: 'A fourth trouble of the school' }))).r.id;
      t.home.set('p6', 'p4');
      S.lay(t.p6, d, 40);
      const k = t.held(d, t.p4, t.p5);
      ok(t.s.solved(t.p1, d, { result: k }));
      assert.deepEqual([t.p4.coins, t.p6.coins], [100, 100]);
      assert.equal(t.all(), all);
      // the one who brought it says what solves it: neither they nor a second account of their house get the coins that others laid
      t.p('p7', 'p1');
      for (const who of ['p1', 'p7']) {
        const e = ok(t.s.bring(t.p1, CARD({ title: 'A trouble of the school, brought for ' + who }))).r.id;
        S.lay(t.p2, e, 40);
        const m = t.held(e, t[who], t.p5),
          was = t[who].coins;
        ok(t.s.solved(t.p1, e, { result: m }));
        assert.equal(t[who].coins, was, who + ' took the coins of a stranger');
        assert.equal(t.p2.coins, 100);
        assert.equal(t.all(), all + 100);
      }
    } finally {
      t.end();
    }
  });

  await test('coins on a problem: what a stranger laid in my name comes back with "Not me", what was given out stays', () => {
    const t = small();
    try {
      const id = ok(t.s.bring(t.p1, CARD())).r.id,
        S = t.s.stakes,
        all = t.all();
      S.lay(t.p2, id, 40, 'x1');
      const e = t.s.get(id).ev.find((x) => x.k === 'stake');
      assert.equal(t.s.off('p2', id, e.n, 'b1'), true);
      assert.equal(t.p2.coins, 100);
      assert.equal(S.sum(t.s.get(id)), 0);
      assert.equal(t.s.off('p2', id, e.n, 'b2'), false);
      assert.equal(t.p2.coins, 100);
      assert.equal(t.s.on('p2', id, e.n, 'b1'), true);
      assert.equal(t.p2.coins, 60);
      assert.equal(S.sum(t.s.get(id)), 40);
      t.s.off('p2', id, e.n, 'b3');
      t.p2.coins = 10;
      assert.equal(t.s.on('p2', id, e.n, 'b3'), false, 'coins that are not there any more');
      t.p2.coins = 100;
      assert.equal(t.s.on('p2', id, e.n, 'b3'), true);
      const n = t.held(id, t.p4, t.p5);
      ok(t.s.solved(t.p1, id, { result: n }));
      assert.equal(t.p4.coins, 140);
      assert.equal(t.s.off('p2', id, e.n, 'b4'), false, 'given out and taken back');
      assert.equal(t.p2.coins, 60);
      assert.equal(t.all(), all);
    } finally {
      t.end();
    }
  });

  await test('coins on a problem: a greedy player with four accounts, a thousand rounds of everything: not one coin more, not one less', async () => {
    const t = small(4);
    try {
      t.home.set('p2', 'p1');
      t.home.set('p3', 'p1');
      let a = 11;
      const rand = (n) => {
          a = (a * 16807) % 2147483647;
          return a % n;
        },
        all = t.all(),
        P = ['p1', 'p2', 'p3', 'p4'].map((k) => t[k]),
        ids = [];
      let laid = 0,
        shared = 0;
      for (let i = 0; i < 1000; i++) {
        const p = P[rand(4)],
          id = ids[rand(ids.length || 1)],
          r = id && t.s.get(id),
          s = r && t.s.state(r),
          S = t.s.stakes;
        t.now += rand(5) * 36e5 * 6;
        switch (rand(9)) {
          case 0: {
            const e = t.s.bring(p, CARD({ title: 'Trouble number ' + i }));
            if (!e.error) ids.push(e.r.id);
            break;
          }
          case 1:
          case 2:
            if (r && !S.lay(p, id, 1 + rand(60)).error) laid++;
            break;
          case 3:
            if (r) S.lay(p, id, 0);
            break;
          case 4:
            if (r) t.s.result(p, id, { text: 'Something new about it, number ' + i });
            break;
          case 5:
            if (s && s.results.length)
              t.s.check(p, id, s.results[rand(s.results.length)].n, {
                same: rand(4) > 0,
                how: 'Looked at it myself, way ' + i,
              });
            break;
          case 6:
            if (r) {
              const before = S.sum(r);
              if (!t.s.solved(p, id, {}).error && before) shared++;
            }
            break;
          case 7:
            if (r) {
              const e = r.ev.filter((x) => x.k === 'stake')[0];
              if (e) rand(2) ? t.s.off(e.p, id, e.n, 'b') : t.s.on(e.p, id, e.n, 'b');
            }
            break;
          default:
            S.sweep();
            if (rand(20) === 0) await t.again();
            else if (r && rand(6) === 0) t.s.still(p, id, { answer: 'close' });
        }
        assert.equal(t.all(), all, 'round ' + i);
        assert(
          P.every((q) => Number.isInteger(q.coins) && q.coins >= 0),
          'round ' + i,
        );
      }
      assert(laid > 50 && shared > 3, `too little happened: ${laid} laid, ${shared} shared`);
      t.now += 40 * DAY;
      t.s.stakes.sweep();
      assert.equal(
        P.reduce((n, q) => n + q.coins, 0),
        all,
        'something is left on a problem for ever',
      );
    } finally {
      t.end();
    }
  });
};

module.exports.server = async (test) => {
  const { Browser } = require('./entry.js'),
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stake-')),
    port = 29600 + Math.floor(Math.random() * 300),
    base = 'http://localhost:' + port;
  let log = '',
    nr = 1;
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
  });
  srv.stdout.on('data', (d) => {
    log += d;
  });
  srv.stderr.on('data', (d) => {
    log += d;
  });
  const W = async (x, u, b) => {
      const c = new Browser(base, 'curl/8');
      c.from = x.ip;
      return c.ask(`/w/${x.k}/${u}`, b === undefined || typeof b === 'string' ? b : JSON.stringify(b));
    },
    done = async (x, u, b) => {
      const r = await W(x, u, b === undefined ? '' : b);
      assert(/^DONE/.test(r.t), u + ': ' + r.t);
      return r.t;
    };
  const born = async (name) => {
      const b = new Browser(base),
        ip = (b.from = '127.0.3.' + ++nr),
        k = (await b.ask('/api/world/invite', {})).j.key;
      await W({ k, ip }, 'start', name);
      return { b, k, ip, name };
    },
    me = (x) => x.b.me();
  try {
    for (let i = 0; i < 150; i++) {
      await sleep(100);
      try {
        if ((await new Browser(base).ask('/api/world/health')).s === 200) break;
      } catch (e) {
        void e;
      }
    }
    await test('one thread, over HTTP: coins on a problem, a result that holds, a field and a lantern with one question, and the coins when it is solved', async () => {
      const V = await born('Vera S'),
        E = await born('Emil S'),
        S = await born('Sato S'),
        L = await born('Lena S'),
        t = await done(V, 'problem', CARD()),
        id = /\b(r\d+)\b/.exec(t)[1],
        move = /move (m\d+)/.exec(t)[1];
      const page = (await W(L, 'problem/' + id)).t;
      assert(/They may lay coins of their own on it/.test(page), page);
      assert(/They have 10 coins/.test((await W(L, `problem/${id}/stake`, { coins: 11 })).t));
      const say = await done(L, `problem/${id}/stake`, { coins: 10 });
      assert(/10 coins of theirs lie on r\d+ now, 10 in all/.test(say) && /0 are left/.test(say), say);
      assert.equal((await me(L)).coins, 0);
      assert.equal((await V.b.ask('/api/world/problem?id=' + id)).j.coins, 10);
      assert.deepEqual(
        (await me(V)).inbox.filter((e) => e.type === 'problem').map((e) => [e.what, e.coins]),
        [['staked', 10]],
      );
      await sleep(3300);
      assert(/10 COINS/.test((await W(V, 'code/' + move)).t), 'the board does not show the coins');
      assert(/10 coins lie on it, 10 of them from YOUR PERSON/.test((await W(L, 'problem/' + id)).t));
      const n = Number(
        /result (\d+)/.exec(
          await done(E, `problem/${id}/result`, {
            text: 'A list of twelve towns that close such roads in the nights of spring.',
          }),
        )[1],
      );
      await done(S, `problem/${id}/check/${n}`, { same: true, how: 'I looked at three of them: the same.' });
      // they were away while it was tried: the field and the one question wait for them, and nothing else is offered with it
      const x = (await W(E, 'next')).t;
      assert(/THE WORLD OF YOUR PERSON HAS GROWN: field 2/.test(x), x);
      assert(/Shall a lantern with its name stand in your world, on the new field\?/.test(x), x);
      assert(!/NEXT STEP|ASK THIS/.test(x), 'two things at once: ' + x);
      assert(!/what shall stand there/.test(x), x);
      assert(!/Shall a lantern/.test((await W(E, 'next')).t), 'asked twice');
      const y = await done(E, `find/${id}/2`);
      assert(/stands in their world now as move m\d+, on field 2/.test(y), y);
      const c = /middle (\d+),(\d+)/.exec(/Field 2: middle \d+,\d+/.exec((await W(E, 'field')).t)[0]),
        map = JSON.stringify((await E.b.ask(`/api/world/map?x=${c[1]}&z=${c[2]}&d=20`)).j);
      assert(new RegExp(`"find":\\{"problem":"${id}","title":"Frogs die`).test(map), map.slice(0, 900));
      assert(/wait for those who help/.test((await W(L, `problem/${id}/stake`, { coins: 0 })).t));
      await done(V, `problem/${id}/solved`, { result: n });
      assert.equal((await me(E)).coins, 20);
      assert.equal((await me(L)).coins, 0);
      const w = (await W(E, 'next')).t;
      assert(/10 coins that others had laid on it are theirs now/.test(w), w);
      assert(/PROBLEMS OF PEOPLE|and it goes on|WHILE THEY WERE AWAY/.test(w));
    });
  } finally {
    const end = new Promise((r) => srv.once('exit', r));
    srv.kill('SIGTERM');
    const k = setTimeout(() => srv.kill('SIGKILL'), 4000);
    await end;
    clearTimeout(k);
    await sleep(200);
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch (e) {
      /* a temporary folder may stay */
    }
  }
  return log;
};

if (require.main === module)
  (async () => {
    await require('../cage.js').ready();
    let bad = 0;
    const only = process.argv[2] || '',
      test = async (name, f) => {
        if (only && !name.includes(only)) return;
        const t = Date.now();
        try {
          await f();
          console.log('ok  ', name, Date.now() - t, 'ms');
        } catch (e) {
          bad++;
          console.log('FAIL', name, '\n    ', String((e && e.stack) || e).slice(0, 2200));
        }
      };
    await module.exports.pure(test);
    await module.exports.server(test);
    console.log(bad ? `${bad} FAILED` : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
