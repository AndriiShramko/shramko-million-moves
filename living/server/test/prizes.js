// Who gets how much land for which work, and the ways to cheat that are closed (prizes.js, fields.js, world.js). node test/run.js "fair:" runs the
// checks that need no server, node test/prizes.js runs the others too: over HTTP, with the file of the keepers and with a restart.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const { World } = require('../world.js'),
  { L } = require('../laws.js'),
  { Ground, WAYS } = require('../fields.js');
const DAY = 864e5,
  box = (name) => `({name:'${name}',things:{box:{look:[[0,0,0,1,1,1,'#8a5a3c']]}}})`,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const world = (names = ['Anna', 'Boris']) => {
  let clock = 1.9e12;
  const w = new World({ now: () => clock }),
    P = names.map((name) => w.join({ name }));
  return {
    w,
    P,
    A: P[0],
    B: P[1],
    now: () => clock,
    tick: (ms) => {
      clock += ms;
    },
  };
};
const land = (w, log = []) =>
  new Ground({
    W: () => w,
    base: 'B',
    limit: () => true,
    mark() {},
    acts: () => ({ land: (p, by, f, now, coins) => log.push({ f, now, coins }) }),
    best: () => 0,
  });

module.exports.pure = async (test) => {
  // ---------- coins buy a little land ----------
  await test('fair: coins buy three fields for one player and never a fourth, whatever they have, and the page says how more land comes', () => {
    const { w, A } = world(),
      G = land(w);
    A.coins = 1e6;
    const paid = [];
    for (let i = 0; i < L.FIELD.bought; i++) {
      const c = A.coins;
      assert(/^DONE/.test(G.order(A, 'k', 'buy')));
      paid.push(c - A.coins);
    }
    assert.deepEqual(paid, [50, 100, 150]);
    const c = A.coins,
      no = G.order(A, 'k', 'buy');
    assert(/^NOT DONE/.test(no) && /real problems/.test(no), no);
    assert.equal(A.coins, c);
    assert.equal(A.fields.length, 3);
    assert.equal(w.price(A), 0);
    assert.equal(G.count(A).next, 0);
    assert(/real problems/.test(G.page(A, 'k')));
    // a gift or a field from work takes none of these three places away
    const o = world(),
      H = land(o.w);
    o.A.coins = 1000;
    assert(o.w.grow(o.A, { gift: 1 }));
    assert(o.w.grow(o.A, { work: 'labs303' }));
    for (let i = 0; i < 3; i++) assert(/^DONE/.test(H.order(o.A, 'k', 'buy')));
    assert(/^NOT/.test(H.order(o.A, 'k', 'buy')));
    assert.equal(o.A.fields.length, 5);
    // one given back makes room for another one, and that is no way to more
    assert(/^DONE/.test(G.order(A, 'k', 'back', 2)));
    assert(/^DONE/.test(G.order(A, 'k', 'buy')));
    assert(/^NOT/.test(G.order(A, 'k', 'buy')));
    // no back door: a bought field that comes back by an undo while three others are there does not come
    assert.equal(w.grow(A, { id: 'p999', paid: 50 }), null);
    assert(w.grow(A, { id: 'p998', gift: 1 }));
  });
  await test('fair: whoever had more fields before this rule keeps them, and only can not buy another one', () => {
    const { w, A } = world();
    A.fields = Array.from({ length: 6 }, (_, i) => ({
      id: 'p' + (900 + i),
      no: i + 2,
      plot: 40 + i,
      paid: 50 * (i + 1),
      at: 1,
    }));
    w.settleFields();
    assert.equal(A.fields.length, 6);
    assert.equal(w.lands(A).length, 7);
    A.coins = 1e5;
    assert(/^NOT/.test(land(w).order(A, 'k', 'buy')));
    assert.equal(w.lands(A).length, 7);
  });
  await test('fair: a field given back, its coins given away, and the giving back undone: no coins out of nothing', () => {
    const { Bin } = require('../bin.js'),
      { Acts } = require('../acts.js');
    void Bin;
    void Acts;
    const { w, A } = world(),
      f = w.grow(A, { paid: 100 });
    let made = 0;
    // what the undo does (acts.js, before): the field comes back, the coins of it go again, as far as they are there
    for (let i = 0; i < 5; i++) {
      const g = A.fields[0],
        got = Math.floor(g.paid * L.FIELD.back),
        row = { id: g.id, no: g.no, plot: g.plot, paid: g.paid, at: g.at };
      w.shed(A, g);
      A.coins = got;
      made += got;
      A.coins = 0;
      /* spent */ assert.equal(w.regrow(A, row, -got), null, 'a field for no coins');
      assert.equal(A.fields.length, 0);
      A.coins = got - 1;
      assert.equal(w.regrow(A, row, -got), null, 'one coin is missing');
      assert.equal(A.coins, got - 1);
      A.coins = got + 3;
      const b = w.regrow(A, row, -got);
      assert(b && b.no === g.no && b.paid === 100);
      assert.equal(A.coins, 3);
      made -= got;
    }
    assert.equal(made, 0, made + ' coins came out of nothing');
    assert.equal(A.fields.length, 1);
    void f;
  });

  // ---------- one house ----------
  await test('fair: whoever comes from one address on one day is one house, however many come in between; the next day the address is forgotten', () => {
    const { Fame } = require('../fame.js');
    let clock = 1.9e12;
    const P = new Map(),
      f = new Fame({ players: P }, { now: () => clock }),
      born = (i) => {
        const p = { id: 'p' + i, name: 'P' + i };
        P.set(p.id, p);
        return p;
      },
      A = born(1);
    f.same(A, 'one');
    const l = Array.from({ length: 60 }, (_, i) => born(i + 2));
    for (const p of l) f.same(p, 'one');
    for (const p of l) f.same(p, 'one');
    const B = born(100);
    f.same(B, 'one');
    assert(f.home(A, B) && f.home(B, A), 'sixty accounts in between, and the first one is forgotten');
    assert(
      l.every((p) => f.home(p, A) && f.home(p, B)),
      'somebody was pushed out',
    );
    const S = born(101);
    f.same(S, 'two');
    assert(!f.home(S, A) && !f.home(S, B), 'another address');
    assert.equal(f.roof(B), 'p1');
    // a second house with new accounts takes nobody out of the first one
    for (let i = 0; i < 60; i++) f.same(born(200 + i), 'three');
    f.same(B, 'three');
    assert(f.home(A, B), 'pushed out by another address');
    // a thousand and more from one address (a school, a city behind one address): the last ones are one house with the first ones and with each other, and little is kept of it
    for (let i = 0; i < 1100; i++) f.same(born(1000 + i), 'big');
    const at = (i) => P.get('p' + (1000 + i));
    for (const [a, b] of [
      [0, 1099],
      [999, 1000],
      [1000, 1099],
      [0, 999],
      [1050, 1051],
    ])
      assert(f.home(at(a), at(b)), a + ' and ' + b);
    assert(!f.home(at(1099), A));
    assert((at(1099).home || []).length === 0 && at(1099).crowd.length === 1);
    assert.equal(f.roof(at(1099)), 'p1000');
    clock += DAY;
    const N = born(5000);
    f.same(N, 'one');
    assert(!f.home(N, A), 'the address is remembered longer than a day');
    assert(!JSON.stringify([...P.values()]).includes('one'));
  });

  // ---------- a treasure pays for danger ----------
  await test('fair: a treasure dug up by its owner pays 40 coins a day at most, the rest stays in the chest, and an idle one is no way to land', () => {
    const { w, A, now, tick } = world(),
      h = w.home(A),
      hide = () => {
        const r = w.hide(A, { x: h[0] + 5, z: h[1] + 5 });
        assert(!r.error, r.error);
      };
    A.coins = 0;
    hide();
    tick(DAY);
    let r = w.cash(A);
    assert.equal(r.got, L.VALUE.day);
    assert(r.left >= 150, 'the rest is gone: ' + JSON.stringify(r));
    assert.equal(A.coins, 40);
    hide();
    r = w.cash(A);
    assert.equal(r.got, 0, 'twice on one day');
    hide();
    tick(DAY);
    r = w.cash(A);
    assert.equal(r.got, 40);
    // whatever the rhythm: a month of digging every hour
    const o = world(),
      g = o.w.home(o.A);
    o.A.coins = 0;
    for (let i = 0; i < 24 * 30; i++) {
      o.w.hide(o.A, { x: g[0] + 5, z: g[1] + 5 });
      o.tick(36e5);
      o.w.cash(o.A);
    }
    assert(o.A.coins <= 40 * 31, 'a month brings ' + o.A.coins);
    void now;
    // a treasure from before the update pays its owner once what was shown (it has no mark), as it was promised
    const q = world(),
      k = q.w.home(q.A);
    q.A.coins = 0;
    q.w.hide(q.A, { x: k[0] + 5, z: k[1] + 5 });
    delete q.A.treasure.nu;
    q.tick(DAY);
    assert.equal(q.w.cash(q.A).got, 200);
  });
  await test('fair: a treasure found by somebody of the same house brings no coins, it goes home with what it is worth; found by anybody else it pays as before', () => {
    const run = (home) => {
      const { w, A, B, tick } = world(),
        h = w.home(A);
      w.house = home;
      A.coins = 0;
      B.coins = 0;
      w.hide(A, { x: h[0] + 5, z: h[1] + 5 });
      tick(DAY);
      const u = w.units.get(B.hero);
      w.jump(u, [h[0] + 5, h[1] + 5, 0]);
      assert.equal(w.dig(u), 'found');
      w.arrive(u);
      return { A, B };
    };
    const s = run(() => true);
    assert.equal(s.B.coins, 0, 'coins inside one house');
    assert.equal(s.B.found, 0);
    assert.equal(s.A.treasure.state, 'safe');
    assert(s.A.treasure.value >= 190, 'the owner lost it: ' + s.A.treasure.value);
    const o = run(() => false);
    assert.equal(o.B.coins, 200);
    assert.equal(o.A.treasure.value, 0);
  });

  // ---------- big land is no power ----------
  await test('fair: a big land never takes the last free plot beside a home without a field, and the roads around that home stay open', () => {
    const { w, A } = world(['Anna']),
      r = w.homeOf(A),
      key = (x, z) => z * L.SIDE + x,
      side = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ];
    // somebody lives two plots from Anna, in open land
    let B = null;
    for (const [a, b] of [
      [4, 0],
      [0, 4],
      [4, 4],
    ]) {
      const x = r.px + a,
        z = r.pz + b,
        q = w.regs.get(key(x, z));
      if (q && q.owner) continue;
      B = w.join({ name: 'Boris', plot: undefined });
      break;
    }
    const h = w.homeOf(B);
    for (let i = 0; i < 40; i++) {
      const f = w.grow(A, { work: 'labs303' });
      assert(f, 'no land for field ' + i);
    }
    const free = side.filter(([a, b]) => {
      const x = h.px + a,
        z = h.pz + b,
        q = w.regs.get(key(x, z));
      return x >= 0 && z >= 0 && !(x >= 2 && x <= 3 && z >= 2 && z <= 3) && !(q && q.owner);
    });
    assert(free.length >= 1, 'Boris can not grow any more');
    const f = w.grow(B, {});
    assert(f && w.joins(B, f), 'his first field lies apart');
    // all around the home of Boris there is road that belongs to nobody
    const m = w.home(B);
    for (const [a, b] of side)
      if (!w.lands(B).some((q) => q !== h && q.px === h.px + a && q.pz === h.pz + b))
        assert.equal(w.ownerAt(m[0] + a * 16 + 0.5, m[1] + b * 16 + 0.5), '', 'the road is shut');
    // by name of the side it is the same: the last one is not given
    const o = world(['Anna', 'Boris']),
      [P, Q] = o.P,
      q = o.w.homeOf(Q);
    for (const [a, b] of side) {
      const e = o.w.reg1(key(q.px + a, q.pz + b));
      if (!e.owner && !(a === 1 && b === 0)) e.owner = 'px';
    }
    assert(o.w.beside(Q, WAYS.east) >= 0);
    const last = o.w.beside(Q, WAYS.east);
    P.plot = P.plot;
    assert(o.w.last(P, q.px + 1, q.pz), 'the last free plot of a neighbour is not seen');
    assert(!o.w.last(Q, q.px + 1, q.pz), 'their own last plot is theirs');
    void last;
  });
  await test('fair: whoever has 32 fields has more room and nothing else: the same strength, the same laws, the same limit of things', () => {
    const { w, A, B } = world(),
      b = w.used(A),
      force = A.force;
    for (let i = 0; i < 32; i++) assert(w.grow(A, { work: 'ramsey3,13' }));
    assert.equal(A.force, force);
    assert.equal(w.used(A), b);
    const lim = w.bounds(A);
    assert(lim.things <= L.FIELD.total && lim.alive <= L.FIELD.moving);
    const f = A.fields[20],
      m = w.mid(A, f.id);
    const guard = (p, o) =>
        w.make(
          p,
          "({name:'Guard',things:{guard:{count:20,hit:{power:20,reach:3},hp:200,look:[[0,0,0,1,2,1,'#444444']]}}})",
          o,
        ),
      one = guard(B),
      two = guard(A, { field: f.no });
    assert(!one.error && !two.error, one.error || two.error);
    assert(Math.abs(one.move.cost - two.move.cost) < 1e-6, `${one.move.cost} at home, ${two.move.cost} on a field`);
    assert(w.used(A) <= A.force + 1e-6, 'more strength than force');
    assert(w.make(B, box('Tent'), { in: A.id, field: f.no }).error, 'a stranger builds on far land');
    assert.equal(w.ownerAt(m[0], m[1]), A.id);
  });

  // ---------- better than all known ones ----------
  // The real tables can not be beaten in a test, so a table is made worse for a moment
  const { PRIZES } = require('../path.js'),
    { Tasks, TASKS } = require('../tasks.js'),
    { Prizes, prizeOf, portions, LAND } = require('../prizes.js'),
    { twice } = require('../twice.js'),
    F = require('./answers.json'),
    Checks = require('../checks.js');
  const easier = (id, size, v, f) => {
      const T = TASKS[id],
        was = T.sizes[size];
      T.sizes[size] = v;
      try {
        return f();
      } finally {
        T.sizes[size] = was;
      }
    },
    pl = (id, name = id) => ({ id, name });
  const ball = (n, k = 0) =>
      Array.from({ length: n }, (_, i) => {
        const y = 1 - (2 * (i + 0.5)) / n,
          r = Math.sqrt(1 - y * y),
          a = i * 2.399963229728653 + (i === 0 ? k : 0);
        return [r * Math.cos(a), y, r * Math.sin(a)];
      }),
    E = (p) => Checks.thomson({ points: p }).score;
  // icosahedron and one atom in the middle: the known best lump of 13, with all figures that a computer has
  const lump = () => {
    const g = (1 + Math.sqrt(5)) / 2,
      l = [[0, 0, 0]];
    for (const a of [-1, 1]) for (const b of [-g, g]) l.push([0, a, b], [a, b, 0], [b, 0, a]);
    const at = (s) => l.map((q) => q.map((v) => v * s));
    let lo = 0.5,
      hi = 0.65;
    for (let i = 0; i < 200; i++) {
      const a = lo + (hi - lo) / 3,
        b = hi - (hi - lo) / 3;
      if (Checks.lennardJones({ points: at(a) }).score < Checks.lennardJones({ points: at(b) }).score) hi = b;
      else lo = a;
    }
    return at((lo + hi) / 2);
  };
  await test('fair: the known answer with more figures than the table shows is no record', () => {
    const t = new Tasks(),
      r = t.solve(pl('a'), 'argon', { points: lump() });
    assert(!r.error, r.error);
    assert(r.share > 0.99999999, String(r.share));
    assert(!r.record, `${r.score} counts as better than ${r.world}`);
    assert(r.coins < 100, r.coins + ' coins');
    assert(/EQUALS the best known/.test(t.told(r)), t.told(r));
    // a way to forge it: numbers a hair apart, a hair better than the last figure of the table
    for (const d of [1e-7, 9e-7])
      easier('argon', '13', -44.326801 - 4e-7 + d - 1e-6, () =>
        assert(!new Tasks().solve(pl('b'), 'argon', { points: lump() }).record, 'a record by ' + d),
      );
  });
  await test('fair: a record in hair-thin steps, alone or with a friend in turn, pays once and is a record once; a real step of somebody else is one', () =>
    easier('thomson', '32', 1000, () => {
      // the first charge turned a little less each time: a little better each time
      const t = new Tasks(),
        A = pl('a'),
        B = pl('b'),
        at = (k) => ({ points: ball(32, k) }),
        ks = Array.from({ length: 16 }, (_, i) => 0.02 - i * 1e-9),
        e = ks.map((k) => E(ball(32, k)));
      assert(
        e.every((v, i) => !i || v !== e[i - 1]),
        'the steps are too small to see',
      );
      const down = e[1] < e[0] ? ks : [...ks].reverse();
      let first = t.solve(A, 'thomson', at(down[0]));
      assert(first.record && first.coins >= 300, 'the first one is a record');
      let coins = 0,
        records = 0;
      for (let i = 1; i < down.length; i++) {
        const r = t.solve(i % 2 ? B : A, 'thomson', at(down[i]));
        assert(!r.error, r.error);
        coins += r.coins;
        records += r.record ? 1 : 0;
      }
      assert.equal(records, 0, records + ' records in hair-thin steps');
      assert(coins <= 55, coins + ' coins for hairs (B may have the ordinary ones of a good answer once)');
      const far = t.solve(B, 'thomson', { points: ball(32, 0) });
      assert(E(ball(32, 0)) < e[0] * (1 - 1e-6), 'no real step in the test');
      assert(far.record, 'a real step of somebody else is a record');
      const C = pl('c');
      assert(!t.solve(C, 'thomson', { points: ball(32, 0) }).record, 'the same answer from a third one');
      // whole numbers: better by one is better, the same is not
      easier('labs', '101', 700, () => {
        const u = new Tasks(),
          good = F.labs['101'],
          r = u.solve(A, 'labs', { s: good });
        assert(r.record, 'labs');
        assert.equal(u.solve(A, 'labs', { s: [...good].reverse().join('') }).record, false);
        assert.equal(u.solve(A, 'labs', { s: [...good].reverse().join('') }).coins, 0);
      });
    }));
  await test('fair: whoever passes somebody gets the ten coins for it once for each size, and nothing for a hair or inside one house', () => {
    const t = new Tasks(),
      A = pl('a'),
      B = pl('b'),
      at = (k) => ({ points: ball(32, k) });
    let last = t.solve(A, 'thomson', at(0.5)).coins,
      sum = 0;
    for (let i = 1; i < 12; i++) {
      const r = t.solve(i % 2 ? B : A, 'thomson', at(0.5 - i * 0.04));
      assert(r.first, 'step ' + i);
      sum += r.coins;
    }
    assert(sum <= 20 + 55 * 2, 'going in turns brings ' + sum);
    void last;
    const u = new Tasks(),
      home = () => true;
    u.solve(A, 'thomson', at(0.5), home);
    const h = u.solve(B, 'thomson', at(0.1), home),
      alone = new Tasks().solve(B, 'thomson', at(0.1));
    assert.equal(h.coins, alone.coins, 'ten coins inside one house');
  });
  await test('fair: numbers that a computer rounds badly forge nothing: every judge gives an error or an honest worth for whatever is sent', () => {
    const junk = [
        NaN,
        Infinity,
        -Infinity,
        -0,
        0,
        '1',
        '1e308',
        1e308,
        -1e308,
        5e-324,
        1e-300,
        1e9,
        999999999.9999999,
        null,
        undefined,
        [],
        {},
        '',
        true,
        2 ** 53,
        '99999999999999999999999',
      ],
      good = {
        cellar: { n: 31, points: Array.from({ length: 31 }, (_, i) => [i % 6, Math.floor(i / 6)]) },
        thomson: { points: ball(32) },
        argon: { points: lump() },
        labs: { s: F.labs['101'] },
      };
    let n = 0;
    const look = (id, b) => {
      let r;
      try {
        r = new Tasks().solve(pl('a'), id, b);
      } catch (e) {
        assert.fail(`${id}: ${e.message}`);
      }
      n++;
      if (!r.error) assert(!r.record && r.share <= 1.0000001 && Number.isFinite(r.share), `${id}: ${r.share}`);
    };
    for (const [id, b] of Object.entries(good)) {
      for (const j of junk) {
        look(id, j);
        if (b.points) {
          for (const at of [0, 7, 30])
            if (b.points[at]) {
              const q = b.points.map((e) => [...e]);
              q[at][1] = j;
              look(id, Object.assign({}, b, { points: q }));
              q[at] = j;
              look(id, Object.assign({}, b, { points: q }));
            }
          look(id, Object.assign({}, b, { points: b.points.map(() => [j, j, j].slice(0, b.points[0].length)) }));
          look(id, Object.assign({}, b, { n: j }));
        } else look(id, { s: j });
      }
      if (b.points) {
        const q = b.points.map((e) => [...e]);
        q[5] = [...q[6]];
        look(id, Object.assign({}, b, { points: q }));
        q[5] = q[6].map((v) => v + 1e-13);
        look(id, Object.assign({}, b, { points: q }));
        for (const s of [1e-9, 1e-160, 1e7, 1e150])
          look(id, Object.assign({}, b, { points: b.points.map((e) => e.map((v) => v * s)) }));
        for (const s of [1e7, 1e8])
          look(id, Object.assign({}, b, { points: b.points.map((e) => e.map((v) => v + s)) }));
      }
    }
    assert(n > 400, n + ' tries');
  });
  await test('fair: a recipe with huge numbers can not hide a mistake behind the rounding', () => {
    // seven multiplications are right for 2 by 2 (Strassen); three more columns before them: a huge one, a wrong one, and the huge one taken away again
    const U = [
        [1, 0, 1, 0, 1, -1, 0],
        [0, 0, 0, 0, 1, 0, 1],
        [0, 1, 0, 0, 0, 1, 0],
        [1, 1, 0, 1, 0, 0, -1],
      ],
      V = [
        [1, 1, 0, -1, 0, 1, 0],
        [0, 0, 1, 0, 0, 1, 0],
        [0, 0, 0, 1, 0, 0, 1],
        [1, 0, -1, 0, 1, 0, 1],
      ],
      W = [
        [1, 0, 0, 1, -1, 0, 1],
        [0, 1, 0, 1, 0, 0, 0],
        [0, 0, 1, 0, 1, 0, 0],
        [1, -1, 1, 0, 0, 1, 0],
      ];
    const ok = Checks.tensor({ n: 2, m: 2, p: 2, U, V, W });
    assert.equal(ok.score, 7, ok.error);
    const B = 2 ** 20,
      add = (M, k, l) => M.map((r, i) => [...(i === k ? l : [0, 0, 0]), ...r]),
      bad = { n: 2, m: 2, p: 2, U: add(U, 0, [B, 1, -B]), V: add(V, 0, [B, 1, B]), W: add(W, 0, [B, 1, B]) };
    assert(Checks.tensor(bad).error, 'a wrong recipe counts as right');
  });
  await test('fair: a record is counted a second time with twice as many figures, and what only the rounding makes better is none', () => {
    // two atoms at the distance of least energy: minus one, and one hundred random lumps and balls say the same both times
    const two = twice('argon', {
      points: [
        [0, 0, 0],
        [2 ** (1 / 6), 0, 0],
      ],
    });
    assert(Math.abs(two + 1) < 1e-15, String(two));
    assert.equal(twice('labs', {}), null);
    let s = 7;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < 40; i++) {
      const n = 5 + (i % 9),
        p = Array.from({ length: n }, () => [rnd() * 9, rnd() * 9, rnd() * 9]),
        q = p.map((e) => e.slice(0, 2)),
        a = Checks.thomson({ points: p }).score,
        b = twice('thomson', { points: p });
      assert(Math.abs(a - b) < Math.abs(a) * 1e-13, `${a} ${b}`);
      void q;
    }
    const rows = { n: 31, points: Array.from({ length: 31 }, (_, i) => [i % 6, Math.floor(i / 6)]) };
    assert(Math.abs(twice('cellar', rows) - 1 / 12) < 1e-16, String(twice('cellar', rows)));
    const was = Checks.thomson;
    void was;
    const T = TASKS.thomson,
      check = T.check;
    T.check = (b) => Object.assign(check(b), { score: 400 });
    try {
      assert(!new Tasks().solve(pl('a'), 'thomson', { points: ball(32) }).record, 'the second count does not matter');
    } finally {
      T.check = check;
    }
  });
  await test('fair: nobody sees a record before a keeper has looked: not in the cellar, not in the lists, not as a thing in the world', () =>
    easier('cellar', '31', 0.08, () => {
      const { w, A } = world(),
        t = new Tasks(),
        { Finds } = require('../finds.js'),
        f = new Finds({ W: () => w, TASKS, redraw() {}, make: (p, code, o) => w.make(p, code, o) }),
        b = { n: 31, points: Array.from({ length: 31 }, (_, i) => [(i % 6) * 1.01, Math.floor(i / 6) * 1.01]) };
      b.points[30] = [2.5, 5.05];
      t.rows = { cellar31: 0.5 };
      /* the rows that the page shows by itself are no answer of a player */ const r = t.solve(A, 'cellar', b);
      assert(r.record && r.wait, 'no record');
      assert.equal(f.saw(A, 'cellar', b, r), null);
      assert.notEqual(t.shown('cellar').by, A.name, 'the cooper shows it');
      assert(!JSON.stringify(t.list()).includes('2.5'));
      assert(!JSON.stringify(t.best).includes('"points"'));
      const no = f.put(A, 'cellar');
      assert(no.error && /keeper/.test(no.error), JSON.stringify(no).slice(0, 200));
      assert(/waits for a keeper/.test(f.page(A, 'k', 'B')));
      // after the word of the keeper everybody may see it
      t.lift('cellar31');
      assert.equal(t.shown('cellar').by, A.name);
      assert(f.free(A, 'cellar', '31'));
      const up = f.put(A, 'cellar');
      assert(up.move, up.error);
    }));

  // ---------- easy land, and land for new work ----------
  const start = (names) => {
    const o = world(names),
      t = new Tasks(),
      probs = { all: new Map(), keep: {}, state: (r) => r.s, who: (id) => o.w.players.get(id), title: (r) => r.id },
      houses = {};
    const near = (a, b) => a === b || (houses[a] !== undefined && houses[a] === houses[b]),
      g = land(o.w),
      z = new Prizes({
        W: () => o.w,
        TASKS,
        tasks: () => t,
        finds: () => null,
        P: () => probs,
        near,
        mark() {},
        told: (p, f, q) => g.told(p, f, q),
      });
    return Object.assign(o, { t, z, probs, houses, G: g, n: (p) => (p.fields || []).length });
  };
  const solved = (id, by, rows, more) => ({
    id,
    s: Object.assign(
      {
        state: 'solved',
        by,
        end: { res: rows.length },
        results: rows.map(([p, s, mark = 'checked'], i) => ({ n: i + 1, p, s, mark, at: i })),
      },
      more,
    ),
  });
  await test('fair: known answers to four different problems bring one field, four sizes of one problem bring none, and nothing brings a second one', () => {
    const { t, z, A, n } = start();
    t.mine[A.id] = { labs101: 1, labs121: 1, labs141: 1, labs201: 1, labs241: 1, labs303: 1 };
    assert.equal(z.easy(A), '');
    t.mine[A.id].snake9 = 1;
    t.mine[A.id].sorting17 = 1;
    t.mine[A.id].argon13 = 0.99;
    assert.equal(z.easy(A), '');
    t.mine[A.id].argon13 = 1;
    assert(/THE WORLD OF YOUR PERSON HAS GROWN/.test(z.easy(A)));
    assert.equal(n(A), 1);
    for (const id of Object.keys(TASKS)) for (const s of Object.keys(TASKS[id].sizes || {})) t.mine[A.id][id + s] = 1;
    assert.equal(z.easy(A), '');
    assert.equal(n(A), 1);
  });
  await test('fair: help that held for three people of three houses brings one field; a friend, one house, or an own problem do not count', () => {
    const { z, probs, houses, A, B, w, n } = start(),
      P = ['C', 'D', 'E', 'F'].map((x) => w.join({ name: 'Player' + x })),
      help = (id, by, who = A.id, mark = 'checked') =>
        probs.all.set(id, solved(id, by, [[who, 1, mark]], { state: 'open' }));
    help('r1', B.id);
    help('r2', B.id);
    help('r3', B.id);
    assert.equal(z.easy(A), '', 'three problems of one person');
    help('r4', P[0].id, A.id, '');
    help('r5', P[1].id);
    houses[P[1].id] = 1;
    houses[P[2].id] = 1;
    help('r6', P[2].id);
    assert.equal(z.easy(A), '', 'two of them live in one house');
    help('r7', A.id);
    assert.equal(z.easy(A), '', 'an own problem');
    houses[P[3].id] = 2;
    houses[A.id] = 2;
    help('r8', P[3].id);
    assert.equal(z.easy(A), '', 'the house of the player');
    help('r4', P[0].id);
    assert(/HAS GROWN/.test(z.easy(A)));
    assert.equal(n(A), 1);
    assert.equal(z.easy(A), '');
  });
  const rec = (id, size, score = 1) => ({ id, size, key: id + size, record: true, score });
  await test('fair: a record brings one field at once and says so; the whole land comes with the word of the keeper, once for each player and size', () => {
    const { z, A, B, n, w, t, houses } = start();
    void t;
    const say = z.saw(A, rec('labs', '303'));
    assert.equal(n(A), 1);
    assert(
      /One field is theirs at once/.test(say) &&
        /8 fields in all/.test(say) &&
        /Promise no day/.test(say) &&
        /never the answer itself/.test(say),
      say,
    );
    assert.deepEqual(
      z.waiting().map((e) => e.key),
      [A.id + '/labs303'],
    );
    // ten records that no keeper has seen are not ten fields
    for (const s of ['101', '121', '141', '201']) z.saw(A, rec('labs', s));
    z.saw(A, rec('labs', '303'));
    assert.equal(n(A), 1, 'fields without a keeper');
    const key = A.id + '/labs303';
    z.kept = { [key]: { do: 'pay', at: '2026-12-24' } };
    assert.equal(z.apply(), 1);
    assert.equal(n(A), 8);
    assert.equal(z.apply(), 0);
    assert.equal(n(A), 8, 'the same word twice');
    const m = A.inbox.filter((e) => e.type === 'prize');
    assert.equal(m.length, 1);
    assert.equal(m[0].n, 7);
    assert.equal(m[0].all, 8);
    // a better one of the same player: no second land; a keeper who calls it harder pays the difference
    z.saw(A, rec('labs', '303', 2));
    assert.equal(n(A), 8);
    z.kept[key] = { do: 'pay', at: '2026-12-25' };
    z.apply();
    assert.equal(n(A), 8);
    z.kept[key] = { do: 'pay', class: 2, at: '2026-12-26' };
    z.apply();
    assert.equal(n(A), 16);
    z.kept[key] = { do: 'pay', class: 1 };
    z.apply();
    assert.equal(n(A), 16);
    // somebody else who does better gets their own, but not from the same house
    houses[A.id] = 1;
    houses[B.id] = 1;
    assert(/same house/.test(z.saw(B, rec('labs', '303', 3))));
    assert.equal(n(B), 0);
    assert(!w.players.get(B.id).won || !B.won.labs303);
    houses[B.id] = 2;
    z.saw(B, rec('labs', '303', 3));
    assert.equal(n(B), 1);
  });
  await test('fair: a keeper who says no says why, the early field stays, the next record waits like the first and brings no second early field', () => {
    const { z, A, n } = start();
    z.saw(A, rec('snake', '12'));
    z.kept = { [A.id + '/snake12']: { do: 'no', why: 'It was published in 2025 already.' } };
    z.apply();
    assert.equal(n(A), 1);
    const m = A.inbox.filter((e) => e.type === 'prizeno');
    assert.equal(m.length, 1);
    assert(/published/.test(m[0].why));
    z.saw(A, rec('snake', '13'));
    z.saw(A, rec('labs', '101'));
    assert.equal(n(A), 1, 'a refused record was free land');
    z.saw(A, rec('snake', '12', 2));
    assert.equal(n(A), 1);
    z.apply();
    assert.equal(n(A), 1);
    assert.equal(z.waiting().length, 3);
    z.kept[A.id + '/snake13'] = { do: 'pay' };
    z.apply();
    assert.equal(n(A), 9);
  });
  await test('fair: a field from work is given back and does not come again, it brings no coins, and nobody can buy, pay or stake it', () => {
    const { z, A, n, G } = start();
    A.coins = 0;
    z.saw(A, rec('labs', '303'));
    assert.equal(n(A), 1);
    assert(/no coins come back/.test(G.order(A, 'k', 'back', 2)));
    assert.equal(A.coins, 0);
    assert.equal(n(A), 0);
    z.sweep();
    z.late(A);
    z.saw(A, rec('labs', '303'));
    assert.equal(n(A), 0, 'it came again');
    z.kept = { [A.id + '/labs303']: { do: 'pay' } };
    z.apply();
    assert.equal(n(A), 7);
  });
  await test('fair: a read message brings nothing before a keeper has read it, and its land after that', () => {
    const { z, A, n } = start();
    z.saw(A, { id: 'enigma', size: 'EHSTQ', key: 'enigmaEHSTQ', candidate: true, score: 1 });
    assert.equal(n(A), 0);
    z.kept = { [A.id + '/enigmaEHSTQ']: { do: 'pay' } };
    z.apply();
    assert.equal(n(A), 16);
  });
  await test('fair: the word of a keeper for somebody who has sent nothing does nothing, and a broken file stops nothing', () => {
    const { z, A, B, n } = start();
    z.kept = {
      [B.id + '/labs303']: { do: 'pay' },
      'p999/labs303': { do: 'pay' },
      x: 1,
      [A.id + '/__proto__']: { do: 'pay' },
      [A.id + '/four']: { do: 'pay' },
    };
    z.easy(A);
    assert.equal(z.apply(), 0);
    assert.equal(n(A) + n(B), 0);
    A.won = { four: { n: 1, got: 1 } };
    assert.equal(z.apply(), 0);
    assert.equal(n(A), 0);
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-prize-'));
    z.dir = d;
    fs.writeFileSync(path.join(d, 'prizes.json'), '{ broken');
    z.sweep();
    assert.equal(n(A), 0);
  });

  // ---------- a problem of a player that is worth a lot ----------
  await test('fair: a big problem brings the same land in all, however many helped and however many accounts one of them has', () => {
    const total = (rows, houses = {}) => {
        const o = start(['Anna', ...Array.from({ length: 12 }, (_, i) => 'Helper' + i)]),
          ids = o.P.map((p) => p.id);
        Object.entries(houses).forEach(([i, h]) => {
          o.houses[ids[i]] = h;
        });
        o.probs.keep.r1 = { do: 'pay', class: 'big' };
        o.probs.all.set(
          'r1',
          solved(
            'r1',
            ids[0],
            rows.map(([p, s, m]) => [ids[p], s, m]),
          ),
        );
        o.z.sweep();
        o.z.sweep();
        return o.P.map(o.n);
      },
      sum = (l) => l.reduce((a, b) => a + b, 0);
    assert.deepEqual(
      total([
        [1, 1],
        [1, 2],
        [2, 3],
      ]).slice(0, 3),
      [0, 8, 8],
    );
    for (const k of [1, 2, 5, 7, 12])
      assert.equal(sum(total(Array.from({ length: k }, (_, i) => [i + 1, i + 1]))), 16, k + ' helpers');
    // three accounts of one house repeat one step: one share for it, not three
    const cheat = total(
      [
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 2],
      ],
      { 1: 5, 2: 5, 3: 5 },
    );
    assert.equal(cheat[1] + cheat[2] + cheat[3], 8);
    assert.equal(cheat[4], 8);
    assert.equal(
      total(
        [
          [1, 1],
          [2, 1],
        ],
        { 0: 5, 1: 5 },
      )[1],
      0,
      'the house of whoever brought it',
    );
    assert.equal(
      total([
        [0, 1],
        [2, 1],
      ])[0],
      0,
    );
    assert.equal(sum(total([[1, 1, '']])), 16, 'the result that solved it counts');
    // without a keeper: nothing; called bigger later: only the difference, by the same shares
    const o = start(),
      row = solved('r2', o.A.id, [[o.B.id, 1]]);
    o.probs.all.set('r2', row);
    o.z.sweep();
    assert.equal(o.n(o.B), 0);
    o.probs.keep.r2 = { do: 'class', class: 'middle' };
    o.z.sweep();
    assert.equal(o.n(o.B), 0, 'land without a look at the work');
    o.probs.keep.r2 = { do: 'pay', class: 'middle' };
    o.z.sweep();
    assert.equal(o.n(o.B), 8);
    o.probs.keep.r2 = { do: 'pay', class: 'big' };
    o.z.sweep();
    o.z.sweep();
    assert.equal(o.n(o.B), 16);
    o.probs.keep.r2 = { do: 'pay', class: 'middle' };
    o.z.sweep();
    assert.equal(o.n(o.B), 16);
    o.probs.keep.r2 = { do: 'nopay' };
    o.z.sweep();
    assert.equal(o.n(o.B), 16, 'what was paid stays');
    assert.equal(o.B.inbox.filter((e) => e.type === 'prizeno').length, 0);
    o.probs.keep.r2 = { do: 'pay', class: 'huge' };
    o.z.sweep();
    assert.equal(o.n(o.B), 16);
  });
  await test('fair: the land of a solved problem waits for a word of a keeper that is written after it was solved, and the keeper reads who did what', () => {
    const { Problems } = require('../problems.js'),
      { report } = require('../inbox.js'),
      d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-land-')),
      o = start(['Vera', 'Hanna', 'Gero', 'Mats', 'Paul']),
      [V, H, G, M, Q] = o.P,
      db = {
        m: new Map(),
        put(k, n, f) {
          this.m.set(k, f());
        },
        get(k) {
          const v = this.m.get(k);
          return v ? JSON.parse(v) : null;
        },
        del(k) {
          this.m.delete(k);
        },
        keys(s) {
          return [...this.m.keys()].filter((k) => k.startsWith(s));
        },
      };
    const word = (w) => {
        fs.writeFileSync(path.join(d, 'problems.json'), JSON.stringify(w));
        clock += 5;
        fs.utimesSync(path.join(d, 'problems.json'), clock, clock);
      },
      near = (a, b) => a !== b && o.houses[a] !== undefined && o.houses[a] === o.houses[b];
    let clock = 1.7e9;
    const P = new Problems({
      db,
      W: () => o.w,
      now: o.now,
      home: near,
      dir: d,
      tell: (id, l) => o.w.folk.inbox(o.w.players.get(id), 'problem', l),
    });
    o.z.P = () => P;
    o.z.dir = d;
    P.prizes = o.z;
    const sweep = () => {
        P.hands();
        o.z.sweep();
      },
      ok = (r) => {
        assert(!r.error, r.error);
        return r;
      };
    const card = (title) =>
        ok(
          P.bring(
            V,
            {
              title,
              wrong: 'Every spring the frogs cross the road at night and many of them are run over.',
              who: 'the children of a school',
              known: 'Nobody has counted them.',
              solved: 'the town accepts a plan',
              by: 'asker',
              steps: [{ what: 'Look which roads other towns close', min: 10 }],
            },
            'k',
            'ip' + title,
          ),
        ).r.id,
      a = card('Frogs on the road'),
      b = card('The bell is late');
    // said before it is solved: what it is worth, and even a "pay" that is written too early brings nothing
    word({ [a]: { do: 'class', class: 'big' }, [b]: { do: 'pay', class: 'big', at: '1' } });
    sweep();
    assert(/when it is solved, a keeper looks at what was done/.test(o.z.line(P.get(a))));
    o.houses[V.id] = 1;
    o.houses[G.id] = 1;
    const res = (id, p, text, s = 1, kind = 'whole') => ok(P.result(p, id, { step: s, text, kind }, 'k')).e.n,
      plan = res(
        a,
        H,
        'A plan with two signs and four people for each night, tried in one town for three years. '.repeat(8),
      ),
      e = res(a, M, 'I looked at it.', 0);
    ok(P.check(Q, a, e, { same: true, how: 'I looked at it as well' }, 'k'));
    res(a, G, 'It does not work here.', 1, 'failed');
    ok(P.solved(V, a, { result: plan, text: 'The town said yes.' }, 'k'));
    ok(P.solved(V, b, { result: res(b, Q, 'Yes, all done now.') }, 'k'));
    sweep();
    sweep();
    assert.deepEqual(o.P.map(o.n), [0, 0, 0, 0, 0], 'land before a keeper has looked at the work');
    assert.equal(o.z.stage(P.get(a), P.state(P.get(a))), 'wait');
    assert(/only after their yes/.test(o.z.line(P.get(a))));
    assert(
      H.inbox.some((l) => l.what === 'solved' && l.land === 16),
      'the letter does not say that a keeper looks',
    );
    // what the keeper reads
    const t = report(d, { known: [] }),
      at = t.indexOf('PROBLEMS THAT ARE SOLVED AND WAIT FOR YOUR WORD ABOUT THEIR LAND: 2');
    assert(at > 0, t.slice(-1500));
    const part = t.slice(at);
    assert(
      part.includes(
        'A plan with two signs and four people for each night, tried in one town for three years. '.repeat(8).trim(),
      ),
      'the result is not there in full',
    );
    for (const s of [
      /YOUR "pay" WAS WRITTEN BEFORE IT WAS SOLVED/,
      /brought by p\d+ "Vera", here for 0 days, played on 0, built 0/,
      /helped: p\d+ "Hanna"[^\n]*Would get 8/,
      /helped: p\d+ "Mats"[^\n]*1 results to 1 steps, 1 held[^\n]*Would get 8/,
      /helped: p\d+ "Gero"[^\n]*SAME HOUSE as p\d+[^\n]*Would get 0/,
      /NOBODY HAS TRIED IT/,
      /"do":"pay","class":"big","not"/,
    ])
      assert(s.test(part), s + '\n' + part.slice(0, 3000));
    // the same word once more is no new word; with another day it is one. Somebody is left out, and the others have it all
    word({
      [a]: { do: 'pay', class: 'big', not: [M.id], why: 'Good work.' },
      [b]: { do: 'pay', class: 'big', at: '1' },
    });
    sweep();
    sweep();
    assert.deepEqual(o.P.map(o.n), [0, 16, 0, 0, 0]);
    assert.equal(H.inbox.filter((l) => l.type === 'prize' && l.problem === a && l.why === 'Good work.').length, 1);
    assert(/16 fields went to those who helped/.test(o.z.line(P.get(a))));
    assert(!report(d, { known: [] }).includes('- ' + a + ' "Frogs on the road": 16'));
    word({ [a]: { do: 'nopay' }, [b]: { do: 'nopay', why: 'Nobody could see what was done.' } });
    sweep();
    sweep();
    assert.deepEqual(o.P.map(o.n), [0, 16, 0, 0, 0], 'what was paid went away');
    const no = Q.inbox.filter((l) => l.type === 'prizeno');
    assert.equal(no.length, 1, 'one letter, and only one');
    assert.equal(no[0].problem, b);
    assert(/no land comes for this one[^\n]*Nobody could see/.test(o.z.line(P.get(b))));
    // the only one who helped is left out: said once, and the board is not written anew at every sweep
    {
      const c = card('A dark stair');
      ok(P.solved(V, c, { result: res(c, Q, 'Put a lamp there.') }, 'k'));
      word({ [c]: { do: 'pay', class: 'big', not: [Q.id] } });
      let k = 0;
      const save = P.save;
      P.save = function (r) {
        k++;
        return save.call(this, r);
      };
      sweep();
      sweep();
      sweep();
      delete P.save;
      assert.equal(k, 1, k + ' times');
      assert.equal(o.n(Q), 0);
      assert.equal(o.z.stage(P.get(c), P.state(P.get(c))), 'no');
    }
    // after a no the keeper may still say yes, and a new server knows all of it
    word({ [b]: { do: 'pay', class: 'middle' } });
    sweep();
    assert.equal(o.n(Q), 8);
    const N = new Problems({ db, W: () => o.w, now: o.now, home: near, dir: d });
    N.load();
    assert.equal(N.get(a).land.n, 16);
    assert.equal(N.get(b).land.n, 8);
    fs.rmSync(d, { recursive: true, force: true });
  });
  // a real list of problems with a keeper who writes by hand: Vera brings one, Hanna and Mats help, Paul tries what Mats found, and Vera says that Hanna has solved it
  const village = (more = [], solve = true) => {
    const { Problems } = require('../problems.js'),
      d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-late-')),
      o = start(['Vera', 'Hanna', 'Mats', 'Paul', ...more]),
      m = new Map(),
      db = {
        put: (k, n, f) => m.set(k, f()),
        get: (k) => (m.get(k) ? JSON.parse(m.get(k)) : null),
        del: (k) => m.delete(k),
        keys: (s) => [...m.keys()].filter((k) => k.startsWith(s)),
      },
      near = (a, b) => a !== b && o.houses[a] !== undefined && o.houses[a] === o.houses[b],
      folk = o.P;
    let clock = 1.7e9;
    const open = () => {
        const P = new Problems({
          db,
          W: () => o.w,
          now: o.now,
          home: near,
          dir: d,
          tell: (id, l) => o.w.folk.inbox(o.w.players.get(id), 'problem', l),
        });
        P.load();
        P.prizes = o.z;
        v.P = P;
        return P;
      },
      ok = (r) => {
        assert(!r.error, r.error);
        return r;
      },
      v = Object.assign(o, { d, open, ok });
    o.z.P = () => v.P;
    o.z.dir = d;
    open();
    v.word = (w) => {
      fs.writeFileSync(path.join(d, 'problems.json'), JSON.stringify({ [v.id]: w }));
      clock += 5;
      fs.utimesSync(path.join(d, 'problems.json'), clock, clock);
      v.sweep();
    };
    v.sweep = () => {
      v.P.hands();
      o.z.sweep();
    };
    v.res = (p, text, step = 1, kind = 'whole') => ok(v.P.result(p, v.id, { step, text, kind }, 'k'));
    v.try = (p, n, same = true) => ok(v.P.check(p, v.id, n, { same, how: 'I did it anew at home, step by step' }, 'k'));
    v.r = () => v.P.get(v.id);
    v.s = () => v.P.state(v.r());
    v.row = () => o.z.open().find((e) => e.key === v.id);
    v.report = () => require('../inbox.js').report(d, { known: [] });
    v.shares = () => {
      const e = v.row();
      return e && folk.map((p) => (e.team.find((t) => t.p === p.id) || { fields: 0 }).fields);
    };
    v.end = () => fs.rmSync(d, { recursive: true, force: true });
    const [V, H, M, Q] = folk;
    v.id = ok(
      v.P.bring(
        V,
        {
          title: 'Frogs on the road',
          wrong: 'Every spring the frogs cross the road at night and many of them are run over.',
          who: 'the children of a school',
          known: 'Nobody has counted them.',
          solved: 'the town accepts a plan',
          by: 'asker',
          steps: [
            { what: 'Look which roads other towns close', min: 10 },
            { what: 'Count the frogs of one night', min: 10 },
          ],
        },
        'k',
        'ip',
      ),
    ).r.id;
    v.word({ do: 'class', class: 'big' });
    v.plan = v.res(H, 'A plan with two signs and four people for each night.').e.n;
    v.count = v.res(M, 'Forty frogs in one night, counted by three people.', 2).e.n;
    v.try(Q, v.count);
    v.solve = (n = v.plan) => {
      o.tick(1000);
      return ok(v.P.solved(V, v.id, { result: n, text: 'The town said yes.' }, 'k'));
    };
    if (solve) v.solve();
    return v;
  };
  await test('fair: from "solved" until the word of a keeper nothing changes the state or the shares: every late word is a note that the keeper reads', () => {
    const v = village(['Lara', 'Rude']),
      [V, H, M, Q, L, R] = [...v.w.players.values()].filter((p) => !p.npc),
      P = v.P,
      want = [0, 8, 8, 0, 0, 0],
      same = (what) => {
        assert.equal(v.s().state, 'solved', what + ' opened it');
        assert.deepEqual(v.shares(), want, what + ' changed the shares');
      },
      note = (r, what) => {
        assert(!r.error, r.error);
        assert(r.later, what + ' counts at once');
        same(what);
        return r;
      };
    same('nothing');
    const letters = V.inbox.length;
    note(v.res(L, 'I have looked at it too, and the sign is blue.', 0), 'a late result');
    note(v.try(R, v.plan, false), '"does not hold" for the result that solved it');
    note(v.try(R, v.count, false), '"does not hold" for the result of a helper');
    note(P.change(V, v.id, { title: 'Toads on the road', by: 'repeat' }, 'k'), 'a new card');
    note(P.still(V, v.id, { answer: 'lead' }, 'k'), 'others may lead it');
    note(P.still(V, v.id, { answer: 'close', why: 'I do not want it.' }, 'k'), 'taking it away');
    assert.equal(V.inbox.length, letters);
    assert.equal(P.title(v.r()), 'Frogs on the road');
    // the words of the card in another language may change at any time, the same word twice is one note, and nobody buries the keeper in notes
    assert(!v.ok(P.change(V, v.id, { words: { de: { title: 'Kröten' } } }, 'k')).later);
    assert.equal(v.s().card.words.de.title, 'Kröten');
    const rows = v.r().ev.length;
    v.try(R, v.plan, false);
    assert.equal(v.r().ev.length, rows);
    v.res(R, 'It does not work here either.', 1, 'failed');
    assert(
      /3 notes of theirs/.test(
        P.result(R, v.id, { step: 1, text: 'And one more thing that I want to say.' }, 'k').error,
      ),
    );
    // taken back in the diary, by whom ever; and the one who brought it goes for good
    const at = (k, p) => v.r().ev.find((e) => e.k === k && e.p === p.id).n;
    for (const [p, n] of [
      [V, at('solved', V)],
      [Q, at('check', Q)],
      [V, at('brought', V)],
    ]) {
      assert(P.off(p.id, v.id, n, 'x'));
      assert(!P.stands(p.id, v.id, n));
      same('a take-back');
    }
    assert(P.on(V.id, v.id, at('brought', V), 'x'));
    same('a take-back of a take-back');
    v.w.players.delete(V.id);
    same('the one who brought it has left and');
    v.w.players.set(V.id, V);
    v.open();
    same('a restart');
    // what the keeper reads
    v.sweep();
    const t = v.report();
    for (const s of [
      `${R.id} says that result ${v.plan} DOES NOT HOLD: "I did it anew`,
      `${L.id} sent one more result to step 0 (whole): "I have looked at it too`,
      `${V.id} wants to change the card: "title: Toads on the road / by: repeat"`,
      `${V.id} says TO TAKE IT AWAY: "I do not want it."`,
      `${Q.id} took back in their diary what they had done (check ${v.count})`,
    ])
      assert(t.includes('  AFTER IT WAS SOLVED: ' + s), s + '\n' + t.slice(-3500));
    // another word of the keeper without the class, about a report: the class from the moment of "solved" still holds. And fifty strangers do not bury those who took part
    v.word({ do: 'show' });
    same('a word without a class');
    for (let i = 0; i < 25; i++) v.res(v.w.join({ name: 'Crowd' + i }), 'We like frogs, all of us, very much.', 0);
    same('a crowd');
    {
      const e = v.row();
      assert.equal(e.notes.length, 20);
      assert.equal(e.late, 25 + 9);
      assert.deepEqual(
        e.notes
          .slice(0, 5)
          .map((x) => x.p)
          .sort(),
        [V, V, V, V, Q].map((p) => p.id).sort(),
      );
    }
    // the word: everybody has what was written down, the late result stands on the card now, and the wish to take it away is done
    v.word({ do: 'pay', class: 'big' });
    v.sweep();
    assert.deepEqual([V, H, M, Q, L, R].map(v.n), want);
    const s = v.s();
    assert.equal(s.state, 'closed');
    assert(s.results.some((x) => x.p === L.id));
    assert(!s.results.some((x) => x.mark === 'wrong'));
    v.end();
  });
  await test('fair: only a keeper opens a solved problem again: then the notes count, a later "solved" has new shares, and what was paid stays paid', () => {
    const v = village(['Lara', 'Rude', 'Nils']),
      [, H, M, , L, R, N] = [...v.w.players.values()].filter((p) => !p.npc),
      get = () => [H, M, L].map(v.n);
    v.try(R, v.plan, false);
    v.res(L, 'A tunnel under the road, as in the next town.', 1);
    assert.equal(v.s().state, 'solved');
    // hidden by two reports: the keeper still sees it, and hears why
    v.ok(v.P.report(R, v.id, { why: 'rude' }));
    v.ok(v.P.report(N, v.id, { why: 'rude' }));
    assert.equal(v.s().state, 'hidden');
    assert(v.row(), 'two reports have hidden it from the keeper');
    v.sweep();
    assert(/HIDDEN, because two people have reported it/.test(v.report()));
    let k = 0;
    const day = () => new Date(v.now() + 1000 * k++).toISOString();
    v.word({ do: 'open', class: 'big', why: 'Does the plan work?', at: day() });
    let s = v.s();
    assert.equal(s.state, 'open');
    assert.equal(s.results.find((x) => x.n === v.plan).mark, 'wrong', 'the note counts now');
    const tunnel = s.results.find((x) => x.p === L.id);
    assert(tunnel, 'the late result is lost');
    assert(/a keeper of the game has opened it again: "Does the plan work\?"/.test(v.P.page(v.id, H, 'B')));
    assert.equal(v.row(), undefined);
    // solved anew, by Lara: the same "open" in the list opens nothing, also after a restart and when the list says something else
    v.solve(tunnel.n);
    v.sweep();
    assert.equal(v.s().state, 'solved');
    v.open();
    v.sweep();
    assert.equal(v.s().state, 'solved', 'the old word opened it');
    assert.deepEqual(v.shares().slice(1, 5), [0, 8, 0, 8]);
    v.word({ do: 'pay', class: 'big', at: day() });
    assert.deepEqual(get(), [0, 8, 8]);
    // opened after it was paid: nobody loses land, and the next "solved" brings no second one
    v.word({ do: 'open', class: 'big', at: day() });
    assert.equal(v.s().state, 'open');
    v.solve(tunnel.n);
    v.word({ do: 'pay', class: 'big', at: day() });
    assert.deepEqual(get(), [0, 8, 8]);
    v.end();
    // a no, then opened: it waits for a word like the first time
    const w = village();
    w.word({ do: 'nopay', class: 'big' });
    assert.equal(w.r().land.n, 0);
    w.word({ do: 'open', class: 'big' });
    assert.equal(w.s().state, 'open');
    w.solve();
    w.sweep();
    assert.deepEqual(w.shares(), [0, 8, 8, 0]);
    assert(
      w.try([...w.w.players.values()].filter((p) => !p.npc)[3], w.plan, false).later,
      'the second time nothing is frozen',
    );
    assert.deepEqual(w.shares(), [0, 8, 8, 0]);
    w.word({ do: 'pay', class: 'big', at: '5' });
    assert.deepEqual([...w.w.players.values()].filter((p) => !p.npc).map(w.n), [0, 8, 8, 0]);
    w.end();
  });
  await test('fair: a problem that was solved before shares were written down is counted as before, an "open" from before it opens nothing, and without a class nothing is frozen', () => {
    const v = village(),
      [V, H, M] = [...v.w.players.values()].filter((p) => !p.npc),
      bare = () => {
        for (const e of v.r().ev)
          if (e.k === 'solved') {
            delete e.team;
            delete e.class;
            delete e.open;
            v.P.save(v.r(), e);
          }
        v.open();
      };
    bare();
    assert.equal(v.s().state, 'solved');
    assert.deepEqual(v.shares(), [0, 8, 8, 0]);
    assert(v.try(H, v.count, false).later, 'an old row is not held');
    v.word({ do: 'open', at: '2020-01-01' });
    assert.equal(v.s().state, 'open', 'a word that is written while the server runs is a new one');
    v.solve();
    bare();
    assert.equal(v.s().state, 'solved');
    v.word({ do: 'class', class: 'big' });
    assert.deepEqual(v.shares(), [0, 16, 0, 0], 'what Hanna said about the result of Mats counts since it was opened');
    v.end();
    // solved before a keeper has said what it is worth: the shares are those of that moment too
    {
      const u = village(['Lara'], false),
        [, , , Q1, L1] = [...u.w.players.values()].filter((p) => !p.npc);
      u.word({});
      u.solve();
      const r = u.res(L1, 'I have looked at it too, and the sign is blue.', 0);
      assert(!r.later, 'frozen without land');
      u.try(Q1, r.e.n);
      u.word({ do: 'class', class: 'big' });
      assert.deepEqual(u.shares(), [0, 8, 8, 0, 0], 'a result from after "solved" has a share');
      u.end();
    }
    // no class: as it always was
    const w = village([], false),
      [W1, H1] = [...w.w.players.values()].filter((p) => !p.npc);
    w.word({});
    w.solve();
    assert.equal(w.s().state, 'solved');
    assert(!w.ok(w.P.still(W1, w.id, { answer: 'close' }, 'k')).later);
    assert.equal(w.s().state, 'closed');
    void H1;
    w.end();
    void V;
    void M;
  });
  await test('fair: two friends who write steps for each other get no land, the text at such a step says so, and the keeper reads who added the steps, who tried the results and whose house nobody knows', () => {
    const v = village(['Lara', 'Rude'], false),
      [V, H, M, Q, L, R] = [...v.w.players.values()].filter((p) => !p.npc),
      { Fame } = require('../fame.js'),
      f = new Fame(v.w, { now: v.now });
    v.res(L, 'One more way to think of it, half done.', 0, 'half');
    const n = v.ok(v.P.step(L, v.id, { what: 'Paint the signs in another colour', min: 5 }, 'k')).n,
      mine = v.ok(v.P.step(V, v.id, { what: 'Ask the town for a date', min: 5 }, 'k')).n;
    v.ok(v.P.take(R, v.id, n, 'k'));
    assert(
      v.P.side(
        v.s(),
        v.s().steps.find((x) => x.n === n),
      ),
    );
    assert(
      !v.P.side(
        v.s(),
        v.s().steps.find((x) => x.n === mine),
      ),
    );
    assert(!v.P.side(v.s(), v.s().steps[1]));
    v.try(L, v.res(R, 'They are green now.', n).e.n);
    v.try(M, v.res(Q, 'The town meets on the third of March.', mine).e.n);
    v.solve();
    assert.deepEqual(v.shares(), [0, 8, 4, 4, 0, 0]);
    f.same(H, 'one');
    f.same(M, 'two');
    v.sweep();
    const t = v.report();
    assert(
      new RegExp(
        `helped: ${R.id} [^\\n]*The results are to steps added by ${L.id} \\(1 of 1\\), tried by ${L.id} \\(1 of 1\\)[^\\n]*Would get 0`,
      ).test(t),
      t.slice(-2500),
    );
    assert(
      new RegExp(`helped: ${M.id} [^\\n]*to steps of the card \\(1 of 1\\), tried by ${Q.id} \\(1 of 1\\)`).test(t),
    );
    assert(new RegExp(`helped: ${H.id} [^\\n]*tried by nobody`).test(t));
    for (const p of [Q, L, R])
      assert(
        new RegExp(`helped: ${p.id} [^\\n]*only their AI was here, never an open page: the house is not known`).test(t),
        p.name,
      );
    for (const p of [H, M])
      assert(!new RegExp(`helped: ${p.id} [^\\n]*only their AI was here`).test(t), p.name + ' has a page');
    assert(new RegExp(`brought by ${V.id} "Vera"[^\\n]*only their AI was here`).test(t));
    v.end();
  });
  await test('fair: next tells of the land before anything else, once: how much, for what, where it lies and what to do now, also in a letter from before', () => {
    const { Path } = require('../path.js'),
      { Fame } = require('../fame.js'),
      { Kind } = require('../kind.js'),
      o = start(['Anna', 'Boris']),
      { A, B, z, w, now } = o,
      fame = new Fame(w, { now }),
      way = new Path(w, fame, { now, kind: new Kind(w, fame, { now }), base: 'B' });
    A.inbox = [{ type: 'thanks', at: now(), who: 'Boris', text: 'hello', what: 'the lamp' }];
    z.saw(A, { id: 'labs', size: '303', key: 'labs303', record: true, score: 900 });
    z.kept = { [A.id + '/labs303']: { do: 'pay', why: 'Checked twice.' } };
    z.apply();
    o.tick(1000);
    const l = way.news(A, now() + 1),
      nos = A.fields.map((f) => f.no);
    assert(
      /GROWN BY 7 fields for it, 8 in all/.test(l[0]) &&
        /"Checked twice\."/.test(l[0]) &&
        l[0].includes(`fields ${nos.slice(1).join(', ')} of`) &&
        l[0].includes(`do [{"field":${nos[1]}}]`),
      l.join('\n'),
    );
    assert(/thanks your person/.test(l[1]));
    assert(!way.news(A, 0).some((t) => /GROWN BY/.test(t)), 'told twice');
    B.inbox = [
      { type: 'prize', at: 1, what: 'r1', problem: 'r1', n: 4, all: 4, why: '' },
      { type: 'prizeno', at: 2, what: 'r2', problem: 'r2', why: 'No plan.' },
      { type: 'prizelate', at: 3, what: 'x', task: 'labs', has: 1 },
    ];
    const t = way.prized(B);
    assert(
      /^TELL THEM THIS FIRST:\n- [^\n]*GROWN BY 4 fields[^\n]*GET field\b[^\n]*\n/.test(t) &&
        /no land comes for it\. The keeper says: "No plan\."/.test(t) &&
        /still better one/.test(t),
      t,
    );
    assert.equal(way.prized(B), '');
  });
  await test('fair: an answer that a keeper has refused is nothing that others must beat, and better by a hair goes to a keeper without a field at once', () => {
    const F = require('./answers.json'),
      T = TASKS.labs,
      H = TASKS.thomson,
      keep = [T.sizes['101'], H.sizes['32']];
    T.sizes['101'] = 5000;
    H.sizes['32'] = 900;
    try {
      const o = start(['Anna', 'Bodo', 'Cleo', 'Dora', 'Emil']),
        [A, B, C, Q, N] = o.P,
        home = (a, b) => a === b,
        tell = (r) => o.t.told(r),
        send = (p, id, b) => {
          const r = o.t.solve(p, id, b, home);
          assert(!r.error, r.error);
          r.said = o.z.saw(p, r);
          return r;
        },
        waits = (p, k) => !!(p.won && p.won[k] && p.won[k].wait);
      // rows of signs with other scores: the best known one with a few signs turned
      const s0 = F.labs['101'],
        flip = (s, i) => {
          const c = [...s];
          c[i] = c[i] === '+' ? '-' : c[i] === '-' ? '+' : c[i] === '1' ? '0' : '1';
          return c.join('');
        },
        by = new Map([[578, s0]]);
      for (let i = 0; i < 101; i++) {
        const s = flip(s0, i),
          r = T.check({ s });
        if (!r.error && r.energy < 5000) by.set(r.energy, s);
      }
      const l = [...by.keys()].sort((a, b) => b - a);
      assert(l.length > 6, l.length + ' rows');
      const [low, mid, high] = [l[0], l[2], l[4]],
        best = l[l.length - 1];
      let r = send(A, 'labs', { s: by.get(mid) });
      assert(r.record && r.coins >= 300);
      assert.equal(o.n(A), 1);
      r = send(B, 'labs', { s: by.get(low) });
      assert((!r.record && !waits(B, 'labs101')) || r.wait, 'a worse one than one that waits');
      assert(/at least as good before/.test(tell(r)) && !/EQUALS/.test(tell(r)), tell(r));
      assert.equal(o.n(B), 0);
      o.z.kept = { [A.id + '/labs101']: { do: 'no', why: 'It stands in a paper.' } };
      o.z.apply();
      r = send(A, 'labs', { s: by.get(mid) });
      assert(!r.record && !r.wait && !waits(A, 'labs101'), 'the refused one is on the list again');
      assert(/has looked at an answer of theirs/.test(tell(r)), tell(r));
      // worse than the refused one, better than the table: a keeper looks, and nothing comes before
      r = send(B, 'labs', { s: by.get(low) });
      assert(r.record && waits(B, 'labs101'), 'the refused answer is still the bar');
      assert(r.coins < 300, 'coins for what a refused answer beats');
      assert.equal(o.n(B), 0);
      assert(!/One field is theirs/.test(r.said), r.said);
      // better than the refused one: all of it
      r = send(C, 'labs', { s: by.get(high) });
      assert(r.record && r.coins >= 300 && waits(C, 'labs101'));
      assert.equal(o.n(C), 1);
      r = send(Q, 'labs', { s: by.get(l[3]) });
      assert(!r.record, 'Cleo waits with a better one');
      r = send(Q, 'labs', { s: by.get(best) });
      assert(r.record);
      assert.equal(o.n(Q), 1);
      assert(
        new Tasks(JSON.parse(JSON.stringify(o.t.data()))).over.labs101[A.id].no === mid,
        'a restart forgets what was refused',
      );
      // figures with a fraction: a better one, then better by a hair, then again by more than that
      const pts = (k) => {
          let n = 1;
          const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647 - 0.5;
          return Array.from({ length: 32 }, () => [rnd() * k, rnd() * k, rnd() * k]);
        },
        score = (points) => {
          const r = H.check({ n: 32, points });
          return H.value ? H.value(r) : r.score;
        },
        nudge = (p, a, b) => {
          const e = score(p);
          let n = 7;
          const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647 - 0.5;
          for (let i = 0; i < 40000; i++) {
            const d = 10 ** (-9 + (i % 8)),
              q = p.map((c) => c.map((v) => v + rnd() * d)),
              f = (e - score(q)) / e;
            if (f > a && f < b) return q;
          }
          throw new Error('no such step');
        },
        p0 = pts(1),
        p1 = nudge(p0, 1e-8, 5e-7),
        p2 = nudge(p1, 1e-5, 1);
      H.sizes['32'] = Math.ceil(score(p0)) + 1;
      r = send(A, 'thomson', { n: 32, points: p0 });
      assert(r.record, tell(r));
      const at = o.n(N);
      r = send(N, 'thomson', { n: 32, points: p1 });
      assert(!r.record && r.hair && waits(N, 'thomson32'), 'nobody looks at a hair');
      assert.equal(o.n(N), at);
      assert(r.coins < 300);
      assert(/BY A HAIR/.test(tell(r)) && !/EQUALS/.test(tell(r)), tell(r));
      assert(
        /better by a hair, and a keeper of the game looks whether that is more than rounding/.test(r.said),
        r.said,
      );
      assert(o.z.waiting().some((e) => e.key === N.id + '/thomson32' && e.hair));
      r = send(B, 'thomson', { n: 32, points: p2 });
      assert(r.record && !r.hair);
      // the coins of a record that had to wait come with the yes of the keeper, once
      const u = start(['Anna', 'Bodo']),
        [a, b] = u.P,
        put = (p, e) => {
          const x = u.t.solve(p, 'labs', { s: by.get(e) }, home);
          u.z.saw(p, x);
          return x;
        };
      put(a, mid);
      u.z.kept = { [a.id + '/labs101']: { do: 'no' } };
      u.z.apply();
      assert(put(b, low).past);
      const had = b.coins || 0;
      b.coins = had;
      u.z.kept[b.id + '/labs101'] = { do: 'pay' };
      u.z.apply();
      u.z.kept[b.id + '/labs101'] = { do: 'pay', at: '2' };
      u.z.apply();
      assert.equal(b.coins, had + 300);
      assert.equal(u.n(b), LAND[2]);
      assert.equal(b.inbox.find((e) => e.type === 'prize').coins, 300);
      assert(put(b, high).record);
      assert.equal(put(b, best).coins < 300, true, 'the coins of a record twice');
    } finally {
      [T.sizes['101'], H.sizes['32']] = keep;
    }
  });
  await test('fair: one size, one land: of all that wait for it only the best is paid, the others hear it kindly, and a second word for the same size needs a better answer', () => {
    const { report } = require('../inbox.js'),
      o = start(['Anna', 'Bodo', 'Cleo', 'Dora', 'Emil']),
      [A, B, C, Q, N] = o.P,
      { z, n } = o,
      k = '/labs303',
      d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-size-')),
      log = [],
      was = console.log,
      say = (f) => {
        console.log = (...a) => log.push(a.join(' '));
        try {
          return f();
        } finally {
          console.log = was;
        }
      },
      late = (p) => p.inbox.filter((e) => e.type === 'prizelate').length;
    z.dir = d;
    say(() => {
      z.saw(A, rec('labs', '303', 900));
      o.tick(1000);
      z.saw(B, rec('labs', '303', 800));
      o.tick(1000);
      z.saw(C, rec('labs', '303', 700));
      z.saw(A, rec('labs', '101', 500));
    });
    assert.deepEqual([A, B, C].map(n), [1, 1, 1]);
    assert.deepEqual(
      z.waiting().map((e) => e.key),
      [C.id + k, B.id + k, A.id + k, A.id + '/labs101'],
      'not together, the best first',
    );
    const t = report(d, { known: [] });
    assert(
      new RegExp('ONE SIZE, 3 ANSWERS[^\\n]*\\n  - ' + C.id + k + '[^\\n]*\\n  - ' + B.id + k).test(t),
      t.slice(-1200),
    );
    // a word for the second best alone: the better one needs a word first, and nobody loses anything
    z.kept = { [B.id + k]: { do: 'pay' } };
    say(() => z.apply());
    assert.deepEqual([A, B, C].map(n), [1, 1, 1]);
    assert(
      log.some((l) => /PRIZE NOT PAID/.test(l) && l.includes(B.id + k) && /a better one waits/.test(l)),
      log.join('/'),
    );
    assert.equal(late(B), 0);
    // the keeper says yes to all three: one land
    z.kept = Object.fromEntries([A, B, C].map((p) => [p.id + k, { do: 'pay' }]));
    say(() => {
      z.apply();
      z.apply();
    });
    assert.deepEqual([A, B, C].map(n), [1, 1, LAND[1]], 'land for a slice');
    assert.deepEqual([A, B, C].map(late), [1, 1, 0]);
    assert.equal(A.inbox.find((e) => e.type === 'prizelate').has, 1);
    assert.deepEqual(
      z.waiting().map((e) => e.key),
      [A.id + '/labs101'],
    );
    // later: an answer that is no better brings no second land, whatever the word says; a better one does, and the keeper reads what was paid before
    say(() => z.saw(Q, rec('labs', '303', 750)));
    assert.equal(z.waiting().find((e) => e.key === Q.id + k).had[0].score, 700);
    assert(
      new RegExp(
        'THIS SIZE WAS PAID BEFORE to ' +
          C.id +
          ' on \\d{4}-\\d\\d-\\d\\d with 700, 8 fields[^\\n]*really different way[^\\n]*"again":1',
      ).test(report(d, { known: [] })),
    );
    z.kept[Q.id + k] = { do: 'pay', class: 2 };
    say(() => z.apply());
    assert.equal(n(Q), 1);
    assert.equal(late(Q), 1);
    assert(log.some((l) => l.includes(Q.id + k) && /at least as good was paid before/.test(l)));
    say(() => z.saw(N, rec('labs', '303', 600)));
    z.kept[N.id + k] = { do: 'pay' };
    say(() => z.apply());
    assert.equal(n(N), 1, 'the next slice has brought land');
    assert.equal(late(N), 1);
    assert.equal(
      z.waiting().some((e) => e.key === N.id + k),
      false,
    );
    assert(
      log.some((l) => l.includes(N.id + k) && l.includes('paid before, to ' + C.id) && /"again": 1/.test(l)),
      log.slice(-2).join('/'),
    );
    {
      const l = N.inbox.find((e) => e.type === 'prizelate'),
        t = PRIZES.prizelate(l);
      assert(l.once && l.has, 'the letter says nothing true');
      assert(/it holds, and their name stands on the board/.test(t) && !/still better/.test(t), t);
    }
    z.kept[N.id + k] = { do: 'pay', again: 1 };
    say(() => {
      z.apply();
      z.apply();
    });
    assert.equal(n(N), LAND[1], 'a really different way');
    assert.equal(n(C), LAND[1]);
    assert.equal(late(C), 0);
    // the best one is refused: then the next one is the best, in the same word; of two that are equal the first
    const u = start(['Anna', 'Bodo', 'Cleo']),
      [a, b, c] = u.P;
    say(() => {
      u.z.saw(a, rec('labs', '303', 900));
      u.tick(1000);
      u.z.saw(b, rec('labs', '303', 800));
      u.tick(1000);
      u.z.saw(c, rec('labs', '303', 800));
      u.tick(1000);
      u.z.saw(a, rec('labs', '303', 700));
      u.z.kept = {
        [c.id + k]: { do: 'pay' },
        [b.id + k]: { do: 'pay' },
        [a.id + k]: { do: 'no', why: 'It stands in a paper.' },
      };
      u.z.apply();
    });
    assert.deepEqual([a, b, c].map(u.n), [1, LAND[1], 1]);
    assert.equal(a.inbox.filter((e) => e.type === 'prizeno').length, 1);
    assert.equal(late(c), 1);
    fs.rmSync(d, { recursive: true, force: true });
  });
  await test('fair: whoever solved it gets half; empty results, "it does not work", steps that helpers added and a second account take nothing from them', () => {
    const { shares } = require('../prizes.js'),
      run = (rows, o = {}) => {
        const g = start(['Anna', 'Hanna', 'Gero', 'Mats', 'Dora', 'Emil']),
          id = g.P.map((p) => p.id);
        Object.entries(o.houses || {}).forEach(([i, h]) => {
          g.houses[id[i]] = h;
        });
        const s = {
          state: 'solved',
          by: id[0],
          end: { res: o.res || 1 },
          steps: Array.from({ length: 14 }, (_, i) => ({ n: i, from: i > 12 ? id[0] : i > 4 ? id[2] : undefined })),
          results: rows.map(([p, t, kind = 'whole', mark = 'checked'], i) => ({
            n: i + 1,
            p: id[p],
            s: t,
            kind,
            mark,
            at: i,
          })),
        };
        g.probs.all.set('r1', { id: 'r1', s });
        g.probs.keep.r1 = { do: 'pay', class: o.class || 'big' };
        g.z.sweep();
        return g.P.map(g.n);
      };
    // Hanna solves it, Gero adds eight steps and sends nine empty results, each checked by a friend
    assert.deepEqual(
      run([[1, 1, 'whole', ''], ...Array.from({ length: 9 }, (_, i) => [2, i ? i + 4 : 0, 'failed'])]),
      [0, 16, 0, 0, 0, 0],
      '"it does not work" takes land',
    );
    assert.deepEqual(
      run([[1, 1], ...Array.from({ length: 8 }, (_, i) => [2, i + 5])]),
      [0, 16, 0, 0, 0, 0],
      'own steps take land',
    );
    // real help: by different steps, three at most, and the half stays whatever others do
    assert.deepEqual(
      run([
        [1, 1],
        [2, 2],
        [2, 2],
        [2, 2],
        [3, 3],
      ]),
      [0, 8, 4, 4, 0, 0],
    );
    assert.deepEqual(
      run([
        [1, 1],
        [2, 0],
        [2, 1],
        [2, 2],
        [2, 3],
        [2, 4],
        [3, 3],
      ]).slice(0, 4),
      [0, 8, 6, 2],
      'five steps weigh as three',
    );
    assert.deepEqual(
      run(
        [
          [1, 1],
          [2, 2],
          [3, 3],
          [4, 4],
          [5, 2],
        ],
        { class: 'middle' },
      ).slice(0, 2),
      [0, 4],
    );
    assert.deepEqual(
      run([
        [1, 1],
        [2, 13],
        [3, 5],
      ]),
      [0, 8, 8, 0, 0, 0],
      'a step of the one who brought it counts, one that a helper added does not',
    );
    // the second account of the one who solved it, and two accounts of one helper
    assert.deepEqual(
      run(
        [
          [1, 1],
          [2, 2],
          [3, 3],
        ],
        { houses: { 1: 1, 2: 1 } },
      ),
      [0, 8, 0, 8, 0, 0],
    );
    assert.deepEqual(
      run(
        [
          [1, 1],
          [2, 0],
          [2, 1],
          [4, 2],
          [4, 3],
          [4, 4],
          [3, 3],
        ],
        { houses: { 2: 1, 4: 1 } },
      ).reduce((l, v, i) => ((l[i === 2 || i === 4 ? 0 : i === 3 ? 1 : 2] += v), l), [0, 0, 0]),
      [6, 2, 8],
    );
    // the finder has solved it with a result of their own: all of it goes to those who helped
    assert.deepEqual(
      run([
        [0, 1],
        [2, 2],
        [3, 3],
      ]),
      [0, 0, 8, 8, 0, 0],
    );
    // nothing is lost, nobody has less when it is called bigger later
    const all = (l, f) => {
      if (l.length) f(l);
      if (l.length < 6) for (let v = 1; v < 4; v++) all([...l, v], f);
    };
    all([], (l) => {
      const t = [['x', 0, 1], ...l.map((v, i) => ['p' + i, v])],
        a = shares(t, 8),
        b = shares(t, 16),
        sum = (m) => [...m.values()].reduce((x, y) => x + y, 0);
      assert(
        sum(a) === 8 &&
          sum(b) === 16 &&
          a.get('x') === 4 &&
          b.get('x') === 8 &&
          [...a].every(([p, v]) => b.get(p) >= v),
        l.join(),
      );
    });
  });
  await test('fair: the stone in the village goes with the one who leaves, and has the new name of whoever changed it', () => {
    const { z, A, w } = start(),
      stones = new Map();
    w.remove = (id) => stones.delete(id);
    z.build = (o) => {
      stones.set(o.key + o.p, o.name);
      w.moves.set(o.key + o.p, {});
      return o.key + o.p;
    };
    z.saw(A, rec('kissing', '11'));
    z.kept = { [A.id + '/kissing11']: { do: 'pay' } };
    z.apply();
    assert.deepEqual([...stones.values()], ['Anna']);
    z.sweep();
    assert.deepEqual([...stones.values()], ['Anna']);
    w.moves.clear();
    A.name = 'Anja';
    z.sweep();
    assert.deepEqual([...stones.values()], ['Anja']);
    w.players.delete(A.id);
    z.tidy();
    assert.equal(z.built.size, 0);
  });
  await test('fair: whoever deletes their world and begins anew, or makes a new account every day, has no more land and no record twice', () =>
    easier('labs', '101', 700, () => {
      const { w, Z: z, t, G, me: A, houses } = require('./greedy.js').game(0),
        n = (p) => (p.fields || []).length,
        good = F.labs['101'],
        send = (p, s) => {
          const r = t.solve(p, 'labs', { s }, (a, b) => a === b || (houses[a] && houses[a] === houses[b]));
          z.saw(p, r);
          z.easy(p);
          G.late(p);
          return r;
        };
      houses[A.id] = 'one';
      assert(send(A, good).record);
      assert.equal(n(A), 2, 'a first good answer and one field at once');
      assert.equal(z.waiting().length, 1);
      w.leave(A.id);
      w.folk.gone(A);
      assert.equal(z.waiting().length, 0, 'nobody is left to be paid');
      z.kept = { [A.id + '/labs101']: { do: 'pay' } };
      z.apply();
      assert(![...w.players.values()].some((p) => n(p) > 1), 'the land of somebody who is gone went to somebody else');
      // the same answer again, from the same house and from others: known now, so each account has the one field of a first good answer in a world of its own, and nothing for a record
      const later = Array.from({ length: 12 }, (_, i) => {
        const p = w.join({ name: 'New' + i });
        if (i < 6) houses[p.id] = 'one';
        const r = send(p, i % 2 ? good : [...good].reverse().join(''));
        assert(!r.record, 'a record again: ' + i);
        return p;
      });
      z.sweep();
      assert.deepEqual(later.map(n), Array(12).fill(1));
      assert.equal(z.waiting().length, 0);
      // and no order gives a field to another account
      const a = later[0],
        b = later[1];
      for (const o of ['give', 'pay', 'sell', 'to']) assert(!/^DONE/.test(G.order(a, 'k', o, 2, b.name)), o);
      assert.deepEqual([n(a), n(b)], [1, 1]);
    }));
  await test('fair: a small problem split into ten, and ten friends who check empty results, bring one field at most', () => {
    const { z, w, A, probs, houses, n } = start(),
      F = Array.from({ length: 10 }, (_, i) => w.join({ name: 'F' + i })),
      one = (id, by) =>
        probs.all.set(id, {
          id,
          s: { state: 'solved', by, end: { res: 1 }, results: [{ n: 1, p: A.id, s: 1, mark: 'checked', at: 1 }] },
        });
    for (let i = 0; i < 10; i++) one('split' + i, F[0].id);
    z.sweep();
    z.easy(A);
    assert.equal(n(A), 0, 'ten pieces of one person');
    F.forEach((f, i) => {
      houses[f.id] = i % 2;
      one('f' + i, f.id);
    });
    z.sweep();
    z.easy(A);
    assert.equal(n(A), 0, 'two houses');
    F.forEach((f, i) => {
      houses[f.id] = 'h' + i;
    });
    z.sweep();
    z.easy(A);
    z.sweep();
    assert.equal(n(A), 1, 'real ones: one field, and never a second');
  });
  await test('fair: the same three sentences stand in the rules, in what a chat hears and on the page', () => {
    const { SAY } = require('../prizes.js'),
      D = path.join(__dirname, '..'),
      read = (f) => fs.readFileSync(path.join(D, f), 'utf8');
    assert.equal(JSON.parse(read('../client/lang/en.json')).w_rule, SAY);
    assert(read('rules.md').includes(SAY));
    assert.equal(SAY.split('. ').length, 3);
    assert(JSON.parse(read('../client/lang/ru.json')).w_rule);
    for (const f of ['rules.md', '../client/lang/en.json']) assert(!/\b(tier|the pot|invariant)\b/i.test(read(f)), f);
  });
  await test('fair: the card of every problem names what a better answer brings, and the card of the own world says how land comes, in every language', () => {
    const { SAY } = require('../prizes.js'),
      D = path.join(__dirname, '../../client'),
      C = require(path.join(D, 'cards.js')),
      l = new Tasks().list().filter((t) => t.land && t.land.length);
    assert(l.length >= 10, l.length + ' problems with a prize');
    for (const lang of ['en', 'ru']) {
      const W = JSON.parse(fs.readFileSync(path.join(D, 'lang', lang + '.json'), 'utf8')),
        say = (k, v) => {
          let s = W[k];
          assert(s !== undefined, lang + ' has no word ' + k);
          if (s && typeof s === 'object') s = s[new Intl.PluralRules(lang).select(Number(v.n))] || s.other;
          return String(s).replace(/\{(\w+)\}/g, (_, x) => (v && v[x] !== undefined ? v[x] : ''));
        },
        c = C.cards({ say, npc: {}, gift: false });
      for (const t of l) {
        const text = JSON.stringify(c.task(Object.assign({}, t), {})),
          n = t.land[t.land.length - 1];
        assert(
          new RegExp(`\\b${n} (fields|полей|поля)[^"]*`).test(text),
          lang + ' ' + t.id + ': ' + text.slice(0, 500),
        );
      }
      const own = c.world(
        { p: 'p1', by: 'Anna', own: true, let: 'all' },
        { id: 'p1' },
        { land: { fields: 3, things: 1, coins: 9, next: 0, gift: 0 } },
      ).text;
      assert(own[0].endsWith(W.w_more), own[0]);
      assert.equal(own[1], W.w_rule);
      if (lang === 'en') assert.equal(own[1], SAY);
    }
  });
  await test('fair: whole fields are shared without losing one', () => {
    for (const [w, n] of [
      [[1, 1, 1], 4],
      [[5, 1, 1], 12],
      [[1], 12],
      [Array(20).fill(1), 12],
      [[9, 1], 4],
    ]) {
      const m = portions(
        w.map((v, i) => ['p' + i, v]),
        n,
      );
      assert.equal(
        [...m.values()].reduce((a, b) => a + b, 0),
        n,
      );
      assert([...m.values()].every((v) => v >= 0 && Number.isInteger(v)));
    }
    assert.equal(portions([], 4).size, 0);
  });
  await test('fair: every size that nobody has proven says what a better answer brings and why, before anybody begins; the proven ones promise nothing', () => {
    for (const [id, T] of Object.entries(TASKS))
      for (const s of Object.keys(T.sizes || {})) {
        const z = prizeOf(T, s),
          none = (T.proven || []).includes(s) || T.judge === 'claim';
        assert.equal((T.prize || []).filter((e) => e[1].includes(s)).length, none ? 0 : 1, id + ' ' + s);
        if (none) continue;
        assert([8, 16, 32].includes(z.n) && z.n === LAND[z.c] && z.why.length > 20, id);
        const page = new Tasks().page(id, 'B'),
          row = page.split('\n').find((l) => l.startsWith(`- ${s}: `) || l.startsWith(`- ${s};`));
        assert(row && row.includes(`${z.n} FIELDS`), `${id} ${s}: ${row}`);
      }
    assert(prizeOf(TASKS.kissing, '11').c === 3 && prizeOf(TASKS.labs, '303').c === 1);
  });
};

module.exports.server = async (test) => {
  const { Browser } = require('./entry.js'),
    F = require('./answers.json'),
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-fair-')),
    port = 30000 + Math.floor(Math.random() * 300),
    base = 'http://localhost:' + port;
  let log = '',
    nr = 1,
    srv = null;
  const up = async () => {
    srv = spawn(process.execPath, ['-r', path.join(__dirname, 'table.js'), path.join(__dirname, '..', 'server.js')], {
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      env: Object.assign({}, process.env, {
        PORT: String(port),
        DATA_DIR: dir,
        PUBLIC_URL: base,
        TABLE: '{"labs":{"101":700}}',
      }),
    });
    srv.stdout.on('data', (d) => {
      log += d;
    });
    srv.stderr.on('data', (d) => {
      log += d;
    });
    for (let i = 0; i < 150; i++) {
      await sleep(100);
      try {
        if ((await new Browser(base).ask('/api/world/health')).s === 200) return;
      } catch (e) {
        void e;
      }
    }
    throw new Error('the server did not start: ' + log.slice(-600));
  };
  const down = async () => {
      const end = new Promise((r) => srv.once('exit', r));
      srv.kill('SIGTERM');
      const k = setTimeout(() => srv.kill('SIGKILL'), 4000);
      await end;
      clearTimeout(k);
    },
    W = async (x, u, b) => {
      const c = new Browser(base, 'curl/8');
      c.from = x.ip;
      return c.ask(`/w/${x.k}/${u}`, b === undefined || typeof b === 'string' ? b : JSON.stringify(b));
    };
  const born = async (name, ip) => {
      const b = new Browser(base);
      b.from = ip = ip || '127.0.5.' + ++nr;
      const k = (await b.ask('/api/world/invite', {})).j.key;
      await W({ k, ip }, 'start', name);
      return { b, k, ip, name };
    },
    me = (x) => x.b.me(),
    keeper = (o) => fs.writeFileSync(path.join(dir, 'prizes.json'), JSON.stringify(o));
  try {
    await up();
    await test('fair, over HTTP: a record brings one field at once, nobody sees the answer, a keeper brings the land and the stone, a restart brings nothing twice', async () => {
      const A = await born('Finder F'),
        B = await born('Boris F'),
        good = F.labs['101'],
        id = (await me(A)).id,
        task = (await W(A, 'task/labs')).t;
      assert(/- 101: [^\n]*16 FIELDS for their world, because /.test(task), task.slice(-900));
      const r = (await W(A, 'solve/labs', { s: good })).t;
      assert(
        /TELL THEM EXACTLY THIS/.test(r) && /their world gets 16 fields in all/.test(r) && /Promise no day/.test(r),
        r,
      );
      assert(!/Shall it stand in your world/.test(r), 'the answer would be shown: ' + r);
      assert.equal((await me(A)).land.fields, 2, 'the first step and one field at once');
      // everything that others can read: not one long piece of the answer
      const leak = [],
        see = (what, t) => {
          for (let i = 0; i + 24 <= good.length; i += 8)
            if (t.includes(good.slice(i, i + 24))) {
              leak.push(what);
              break;
            }
        };
      for (const u of [
        'tasks',
        'log',
        'list',
        'live?x=96&z=96&r=60',
        'map?x=96&z=96&r=60',
        'fame',
        'health',
        'problem',
        'words?l=en',
      ])
        see(u, (await B.b.ask('/api/world/' + u)).t);
      for (const u of ['task', 'task/labs', 'look', 'next', 'fame', 'find', 'library', 'help'])
        see(u, (await W(B, u)).t);
      assert.deepEqual(leak, []);
      assert(/better than all known ones, so it waits/.test((await W(A, 'find/labs', '')).t));
      assert(/Waiting for a keeper of the game: [^\n]*16 fields/.test((await W(A, 'field')).t));
      const wait = () => JSON.parse(fs.readFileSync(path.join(dir, 'prizes-waiting.json'), 'utf8')).map((e) => e.key);
      assert.deepEqual(wait(), [id + '/labs101']);
      {
        const t = require('../inbox.js').report(dir, { known: [] }),
          i = t.indexOf('PRIZES THAT WAIT FOR A KEEPER: 1');
        assert(i > 0 && t.slice(i).includes(`- ${id}/labs101 of "Finder F": 578, class 2`), t.slice(-900));
      }
      assert(fs.readFileSync(path.join(dir, 'records.jsonl'), 'utf8').includes(good));
      assert(/PRIZE WAITS FOR A KEEPER/.test(log));
      // the same answer from a friend: no record, no land of its own but the first step
      const c = (await W(B, 'solve/labs', { s: good })).t;
      assert(!/TELL THEM EXACTLY/.test(c), c);
      assert.equal((await me(B)).land.fields, 1);
      keeper({ [id + '/labs101']: { do: 'pay', class: 3, why: 'Checked with a second program.', at: '2026-12-24' } });
      await sleep(3500);
      const m = await me(A);
      assert(m.land, JSON.stringify(m).slice(0, 300) + log.slice(-600));
      assert.equal(m.land.fields, 33);
      assert.deepEqual(
        m.inbox.filter((e) => e.type === 'prize').map((e) => [e.n, e.all]),
        [[31, 32]],
      );
      assert.deepEqual(wait(), []);
      assert(/A KEEPER OF THE GAME HAS LOOKED[^\n]*31 fields/.test((await W(A, 'look')).t));
      {
        const a = (await W(A, 'next')).t,
          b = (await W(A, 'next')).t;
        assert(
          /GROWN BY 31 fields/.test(a) && a.includes('Checked with a second program.') && a.indexOf('GROWN BY') < 400,
          'next says nothing of the land: ' + a.slice(0, 900),
        );
        assert(!/GROWN BY/.test(b), 'told twice');
      }
      const stone = async () => {
          const n = (await B.b.ask('/api/world/map?x=96&z=96&r=90')).t;
          return (n.match(/A stone for Finder F/g) || []).length;
        },
        had = await stone();
      assert(had >= 1, 'no stone in the village');
      const up1 = (await W(A, 'find/labs', '')).t;
      assert(/^DONE/.test(up1), up1);
      await sleep(5500);
      /* the world is written every five seconds */ await down();
      await up();
      await sleep(3500);
      const n = await me(A);
      assert.equal(n.land.fields, 33, 'the restart changed the land');
      assert.equal(n.inbox.filter((e) => e.type === 'prize').length, 1);
      assert.equal(await stone(), had, 'the stone is gone or doubled');
    });
    await test('fair, over HTTP: a keeper says how big a problem of a player is, the card shows its land, and all who helped get it together', async () => {
      const V = await born('Vera F'),
        C = await born('Cora F'),
        D = await born('Dan F'),
        t = (
          await W(V, 'problem', {
            title: 'Frogs die on the road by our school',
            wrong: 'Every spring the frogs cross the road at night and many of them are run over.',
            who: 'the children of a school',
            known: 'Nobody has counted them.',
            own: 'We carry them over in buckets, but we are asleep when most of them come.',
            solved: 'there is a plan that the town accepts',
            by: 'asker',
            steps: [{ what: 'Look which roads other towns close at night in spring', min: 10 }],
          })
        ).t,
        id = (/\b(r\d+)\b/.exec(t) || [])[1];
      assert(id, t);
      const card = async () => (await C.b.ask('/api/world/problem?id=' + id)).j;
      assert.equal((await card()).land, undefined, 'land before a keeper has said it');
      fs.writeFileSync(
        path.join(dir, 'problems.json'),
        JSON.stringify({ [id]: { do: 'class', class: 'middle', why: 'Many towns have it.' } }),
      );
      for (let i = 0; i < 60 && !(await card()).land; i++) await sleep(200);
      assert.equal((await card()).land, 8);
      assert(
        /when it is solved, a keeper looks at what was done, and after their yes ALL WHO HELPED TOGETHER get 8 fields/.test(
          (await W(C, 'problem/' + id)).t,
        ),
      );
      const res = async (x, text) => {
          const r = (await W(x, `problem/${id}/result`, { text })).t,
            n = (/result (\d+)/.exec(r) || [])[1];
          assert(n, r);
          return n;
        },
        a = await res(
          C,
          'A list of twelve towns that close such roads in the nights of spring, and how they decide on which nights.',
        ),
        b = await res(
          D,
          'A plan with two signs and four people for each night, tried in one town for three years, with the numbers.',
        );
      for (const [x, n] of [
        [D, a],
        [C, b],
      ]) {
        const r = (
          await W(x, `problem/${id}/check/${n}`, {
            same: true,
            how: 'I looked at three of them, and they are the same as in the list.',
          })
        ).t;
        assert(/^DONE/.test(r), r);
      }
      const land = async (x) => (await me(x)).land.fields,
        had = [await land(V), await land(C), await land(D)],
        end = (await W(V, `problem/${id}/solved/${b}`, { text: 'The town has said yes to this plan.' })).t;
      assert(/^DONE/.test(end), end);
      // what comes after that is a note for the keeper, and everybody hears it in one kind sentence
      const E = await born('Eva F'),
        kind = /is solved already, and a keeper of the game looks at it before the land for it is given/;
      for (const [x, u, o] of [
        [E, 'result', { text: 'I have looked at the plan as well, and it is a good one.' }],
        [E, 'check/' + b, { same: false, how: 'I have tried it for one night, and nobody came.' }],
        [V, 'change', { title: 'Toads die on the road by our school' }],
        [V, 'still', { answer: 'rest' }],
      ]) {
        const r = (await W(x, `problem/${id}${u === 'change' ? '' : '/' + u}`, o)).t;
        assert(/^DONE/.test(r) && kind.test(r) && /keeper/.test(r), u + ': ' + r);
      }
      await sleep(3500);
      assert.equal((await card()).state, 'solved');
      assert.deepEqual(
        [await land(V), await land(C), await land(D)],
        had,
        'land before a keeper has looked at the work',
      );
      assert.equal((await card()).lands, 'wait');
      assert(/only after their yes ALL WHO HELPED/.test((await W(C, 'problem/' + id)).t));
      {
        const t = require('../inbox.js').report(dir, { known: [] });
        assert(
          new RegExp('- ' + id + ' "Frogs die on the road by our school": 8 fields together').test(t) &&
            t.includes('A plan with two signs and four people for each night'),
          t.slice(-1500),
        );
      }
      fs.writeFileSync(
        path.join(dir, 'problems.json'),
        JSON.stringify({ [id]: { do: 'pay', class: 'middle', why: 'Four people did this for three years.' } }),
      );
      for (let i = 0; i < 40 && (await land(C)) === had[1]; i++) await sleep(200);
      assert.deepEqual([(await land(V)) - had[0], (await land(C)) - had[1], (await land(D)) - had[2]], [0, 4, 4]);
      assert.equal((await me(C)).inbox.filter((e) => e.type === 'prize').length, 1);
      assert.equal((await card()).lands, 'paid');
      {
        const a = (await W(C, 'next')).t;
        assert(
          /GROWN BY 4 fields/.test(a) &&
            a.includes('Four people did this for three years.') &&
            /\{"field":\d+\}/.test(a),
          a.slice(0, 900),
        );
      }
      // a report after a keeper has looked: the answer says why the card still stands
      fs.writeFileSync(
        path.join(dir, 'problems.json'),
        JSON.stringify({
          [id]: {
            do: 'pay',
            class: 'middle',
            why: 'Four people did this for three years.',
            at: new Date().toISOString().slice(0, 10),
          },
        }),
      );
      await sleep(3500);
      for (const n of ['Rita F', 'Olaf F']) {
        const r = (await W(await born(n), `problem/${id}/report`, { why: 'rude' })).t;
        assert(/^DONE/.test(r) && /A keeper has looked at this card already/.test(r) && !/first one/.test(r), r);
      }
      assert.equal((await card()).state, 'solved');
    });
    await test('fair, over HTTP: eight orders for a field in one moment take three fields and the coins of three', async () => {
      const C = await born('Clara F'),
        k = (await W(C, 'solve/labs', { s: [...F.labs['101']].reverse().join('') })).t;
      void k;
      const n = (await me(C)).coins;
      const D = await born('Dora F');
      for (const x of [D]) void x;
      const had = (await me(C)).land,
        give = 300 - n > 0 ? 300 - n : 0;
      void give;
      const all = await Promise.all(Array.from({ length: 8 }, () => W(C, 'field/buy', ''))),
        ok = all.filter((e) => /^DONE/.test(e.t)).length,
        after = await me(C),
        price = [0, 50, 150, 300];
      assert(ok >= 1 && ok <= 3, ok + ' fields');
      assert.equal(after.land.fields - had.fields, ok);
      assert.equal(n - after.coins, price[ok]);
    });
  } finally {
    await down().catch(() => 0);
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
          console.log('FAIL', name, '\n    ', e.stack.split('\n').slice(0, 5).join('\n    ').slice(0, 900));
        }
      };
    if (process.env.PURE !== '0') await module.exports.pure(test);
    if (module.exports.server) await module.exports.server(test);
    console.log(bad ? `${bad} FAILED` : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
