// Checks of the guests on a track: every vehicle that can move on its way may race there, each kind with its own robots and its own table, and the maker has the last word
'use strict';
const assert = require('assert'),
  { Fly } = require('../fly.js'),
  { Race } = require('../race.js'),
  { World } = require('../world.js'),
  { Library } = require('../library.js'),
  W = require('../../client/ribbon.js'),
  Rides = require('../../client/rides.js'),
  Course = require('../../client/course.js'),
  KART = require('../../client/karting.js'),
  Robots = require('../../client/robots.js'),
  { driver } = require('./driver.js');
const LOOP = [
    [-10, 0.3, 10, 3.4],
    [-11, 0.3, -2, 3.2],
    [-7, 0.3, -11, 3],
    [3, 0.3, -10, 3.4],
    [10, 0.3, -11, 3],
    [11, 0.3, -1, 3.2],
    [3, 0.3, 2, 3],
    [4, 0.3, 10, 3.4],
  ],
  // a road with a jump for a car
  LEAP = [
    [-11, 0.3, -10],
    [0, 0.3, -11],
    [11, 0.3, -10],
    [12, 0.3, 0],
    [11, 1.5, 10],
    [3, 1.5, 11, 3],
    [-4, 1.5, 11, 3, 'jump'],
    [-11, 0.3, 10],
    [-12, 0.3, 0],
  ];
function place() {
  const c = { t: 1.8e12 },
    w = new World({ now: () => c.t }),
    fly = new Fly({ world: () => w, now: () => c.t }),
    race = (fly.race = new Race({ world: () => w, now: () => c.t, fly }));
  fly.load();
  race.load();
  const make = (name, body) => {
    const p = w.join({ name }),
      r = w.make(p, typeof body === 'string' ? body : '(' + JSON.stringify(body) + ')');
    assert(!r.error, r.error);
    return { p, m: r.move, d: r.move.race, id: r.move.race && r.move.race.id, notes: r.notes.join(' | ') };
  };
  const set = (name, o = {}) =>
    make(name, { name: 'Event', race: { name: 'Lake', ride: 'boat', road: LOOP, laps: 2, ...o } });
  return { c, w, fly, race, make, set };
}
const hands = (K, V) => driver(K, V, V.law === 'hull' ? { gain: 0.4, far: 0.35, look: 2 } : { gain: 0.7, far: 0.5 });
// one round by itself: how long, and the longest time for ten metres
function round(C) {
  const { K, deep } = C,
    r = W.stand(K, 0),
    h = hands(K, K.V),
    L = W.round(K);
  let slow = 0,
    from = 0,
    far = 0,
    t = 0;
  for (; t < 200 && r.g.top < L; t += W.STEP) {
    W.step(K, r, W.keys(W.press(h(r.c), K.V)), deep);
    if (r.g.top > far + 10) {
      slow = Math.max(slow, t - from);
      far = r.g.top;
      from = t;
    }
  }
  return { t, slow: Math.max(slow, t - from), over: r.g.top >= L };
}
// somebody who drives to the end of the race, and says it to the judge as a page does
function ride(x, me, id, kind) {
  const go = x.race.go(me, { c: id, r: kind });
  assert(go.k, JSON.stringify(go));
  const { K, deep } = x.race.course(id, kind),
    h = hands(K, K.V),
    sim = W.stand(K, go.slot);
  let n = 0;
  x.c.t = go.heat[1];
  for (let q = 0; q < 2400; q++) {
    const u = [];
    for (let i = 0; i < 12; i++) {
      const k = W.press(h(sim.c), K.V);
      W.step(K, sim, W.keys(k), deep);
      u.push([1, ...k]);
    }
    x.c.t += 100;
    const r = x.race.tick({ k: go.k, h: go.heat[0], i: n, u, t: x.c.t - go.heat[1], e: W.spot(sim.c) });
    assert(!r.error, JSON.stringify(r));
    n += u.length;
    if (r.fin) return { go, r };
  }
  assert.fail(`${kind} has not come to the end`);
}

async function pure(test) {
  await test('guests: every vehicle knows its place on the road before its first step, the camera looks along it from there', () => {
    const K = KART.road();
    for (const like of ['car', 'offroad', 'boat'])
      for (const slot of [0, 7]) {
        const Q = like === 'car' ? K : Course.guest(K, Rides.RIDES[like]),
          r = W.stand(Q, slot);
        for (const again of [false, true]) {
          if (again) W.back(Q, Object.assign(r, { g: { far: 60, top: 60, way: 0 } }));
          for (const k of ['s', 'lat', 'hw', 'sl', 'k', 'tx', 'tz', 'fl'])
            assert(Number.isFinite(r.c[k]), `${like} on the place ${slot}: ${k} is ${r.c[k]}`);
        }
      }
  });

  await test('guests: every vehicle that may come gets round every course, and nowhere hangs on a wall', () => {
    const x = place(),
      lib = new Library('', '').own,
      ids = ['karting', x.make('Lea', { name: 'Leap', race: { name: 'Leap', ride: 'car', road: LEAP, laps: 2 } }).id];
    for (const e of lib.values()) if (/\brace:/.test(e.body)) ids.push(x.make('Own' + ids.length, e.body).id);
    let n = 0;
    for (const id of ids.filter(Boolean)) {
      const T = x.race.track(id);
      for (const kind of T.riders) {
        if (kind === 'drone' || kind === T.ride) continue;
        const o = round(x.race.course(id, kind));
        assert(o.over, `${T.name}: ${kind} does not come round`);
        assert(o.slow < 5, `${T.name}: ${kind} needs ${o.slow.toFixed(1)} s for ten metres`);
        n++;
      }
    }
    assert(n >= 8, n + ' rounds');
  });

  await test('guests: the road stays the road of its maker, only a hole that a guest can not jump over gets planks', () => {
    const x = place(),
      s = x.make('Lea', { name: 'Leap', race: { name: 'Leap', ride: 'car', road: LEAP, laps: 2 } }),
      own = x.race.course(s.id),
      holes = (K) => [...K.main.fl].filter((f) => f & W.GAP).length;
    assert(holes(own.K) > 5, 'no jump on this road');
    for (const [kind, most] of [
      ['offroad', holes(own.K)],
      ['boat', 0],
    ]) {
      const C = x.race.course(s.id, kind);
      assert(holes(C.K) <= most, `${kind}: ${holes(C.K)}`);
      for (const k of ['x', 'y', 'z', 'hw']) assert.equal(C.K.main[k], own.K.main[k]);
      assert.equal(C.K.gates, own.K.gates);
      assert.equal(C.K.coins, own.K.coins);
      assert.equal(C.K.V, Rides.RIDES[kind]);
      // the page builds the same one
      const P = Course.guest(Course.build(s.d), Rides.RIDES[kind]);
      assert.deepEqual([...P.main.fl], [...C.K.main.fl]);
      assert.equal(P.lap, C.K.lap);
    }
    assert(holes(own.K) > 5, 'a guest has filled the hole for everybody');
  });

  await test('guests: each kind has its own start, its own robots and its own table', () => {
    const x = place(),
      s = x.set('Ola'),
      a = x.w.join({ name: 'Boater' }),
      b = x.w.join({ name: 'Driver' });
    const A = ride(x, a, s.id, undefined),
      ms = (k) => x.race.table(x.race.course(s.id, k)).map((e) => e[0]);
    assert.deepEqual(ms('boat'), ['Boater']);
    assert.deepEqual(ms('car'), []);
    const go = x.race.go(a, { c: s.id });
    const B = ride(x, b, s.id, 'car');
    assert.deepEqual(ms('boat'), ['Boater']);
    assert.deepEqual(ms('car'), ['Driver']);
    assert.notEqual(B.go.heat[0], go.heat[0], 'a car stands in a start of boats');
    assert.equal(B.go.heat[B.go.heat.length - 1], 'car');
    assert.equal(A.go.heat[A.go.heat.length - 1], 'boat');
    // the robots beside a car are cars: they are as quick as cars can be there
    const C = x.race.course(s.id, 'car'),
      lap = (K, no) =>
        Robots.driver(K, { id: 1, start: 0, seed: 3, level: 1, laps: 2, robots: [no] }, no).arrives(W.round(K));
    assert(lap(C.K, 1) < lap(x.race.course(s.id).K, 1) * 0.95, 'the robots of the cars drive like boats');
    // the chat of the maker sees both tables
    assert.deepEqual(
      x.race.best(s.id).map(([k, l]) => [k, l.map((e) => e[1])]),
      [
        ['boat', ['Boater']],
        ['car', ['Driver']],
      ],
    );
  });

  await test('guests: whoever drives there is seen by all on the same road, whatever they sit in', () => {
    const x = place(),
      s = x.set('Ola'),
      a = x.race.go(x.w.join({ name: 'Boater' }), { c: s.id }),
      b = x.race.go(x.w.join({ name: 'Driver' }), { c: s.id, r: 'offroad' }),
      r = x.race.tick({ k: a.k });
    assert.deepEqual(
      r.o.map((e) => e[1]),
      ['Driver'],
    );
    assert.equal(r.o[0][11], b.heat[0]);
    assert.equal(r.h.find((h) => h[0] === b.heat[0]).pop(), 'offroad');
  });

  await test('guests: the maker says which vehicles may come, without a word all that can move there', () => {
    const x = place(),
      all = x.set('Ola'),
      none = x.set('Ben', { also: false }),
      some = x.set('Cia', { also: ['jeep', 'ship'] }),
      ship = x.set('Dan', { ride: 'ship', road: LOOP.map((p, i) => [p[0], 6 + (i % 4) * 2, p[2], 3.6]) }),
      kinds = (s) => x.race.track(s.id).riders,
      me = x.w.join({ name: 'Eve' });
    assert.deepEqual(kinds(all), ['boat', 'car', 'offroad', 'drone']);
    assert.deepEqual(kinds(ship), ['ship', 'submarine', 'drone']);
    assert.deepEqual(kinds(none), ['boat']);
    assert.deepEqual(kinds(some), ['boat', 'offroad']);
    assert(/also says which other vehicles/.test(some.notes), some.notes);
    assert(
      all.m.track && !none.m.track && !some.m.track,
      'gates for drones that may not come, or none for those who may',
    );
    for (const [s, r, ok] of [
      [all, 'car', 1],
      [none, 'car', 0],
      [some, 'offroad', 1],
      [some, 'car', 0],
      [ship, 'car', 0],
      [all, 'constructor', 0],
      [all, { a: 1 }, 0],
      [all, 'drone', 0],
    ]) {
      const go = x.race.go(me, { c: s.id, r });
      assert.equal(!!go.k, !!ok, `${s.p.name} ${r}: ${JSON.stringify(go).slice(0, 80)}`);
      if (go.k) x.race.bye(go.k);
    }
    // the list and the page are told
    assert.deepEqual(x.race.list('').find((e) => e.id === some.id).also, ['offroad']);
    assert.deepEqual(x.race.about(x.race.track(all.id), '').rides, ['boat', 'car', 'offroad', 'drone']);
  });
}
module.exports = { pure };
