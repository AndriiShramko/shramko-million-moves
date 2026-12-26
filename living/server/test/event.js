// Checks of the races that players make: what a move may say, that every vehicle comes round its course, the lasting address, who may come, the common start, coins, and nonsense
'use strict';
const assert = require('assert'),
  { Fly, CEILING } = require('../fly.js'),
  { Race, LEAD } = require('../race.js'),
  { World, base } = require('../world.js'),
  W = require('../../client/ribbon.js'),
  Vehicle = require('../vehicle.js'),
  Rides = require('../../client/rides.js'),
  Course = require('../../client/course.js'),
  Event = require('../event.js'),
  Starts = require('../../client/starts.js'),
  L = require('../laws.js').L,
  { Library } = require('../library.js'),
  { driver } = require('./driver.js');
const DT = 1 / 120,
  code = (o) => '(' + JSON.stringify(o) + ')';
// a road that everything can take: a round of about 80 steps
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
  HIGH = LOOP.map((p, i) => [p[0], 6 + (i % 4) * 2, p[2], 3.6]),
  UP = Array.from({ length: 30 }, (_, i) => [
    +(Math.cos((i / 9) * 6.28) * (12.5 - i * 0.17)).toFixed(2),
    +(0.3 + i * 0.8).toFixed(2),
    +(Math.sin((i / 9) * 6.28) * (12.5 - i * 0.17)).toFixed(2),
  ]);
function place(db) {
  const c = { t: 1.8e12 },
    w = new World({ now: () => c.t }),
    fly = new Fly({ world: () => w, now: () => c.t, db }),
    race = (fly.race = new Race({ world: () => w, now: () => c.t, fly, db }));
  fly.load();
  race.load();
  return { c, w, fly, race };
}
// a player with one race. o: what the race says, more: what the move has besides
const set = (x, name, o = {}, more = {}) => {
  const p = x.w.join({ name }),
    r = x.w.make(p, code({ name: 'Event', race: { name: 'Lake', ride: 'boat', road: LOOP, laps: 2, ...o }, ...more }));
  assert(!r.error, r.error);
  return { p, m: r.move, d: r.move.race, id: r.move.race && r.move.race.id, notes: r.notes.join(' | ') };
};
const again = (x, s, o, more = {}) => {
  const r = x.w.make(
    s.p,
    code({ name: 'Event', race: { name: 'Lake', ride: 'boat', road: LOOP, laps: 2, ...o }, ...more }),
    { replace: s.m.id },
  );
  assert(!r.error, r.error);
  return { p: s.p, m: r.move, d: r.move.race, id: r.move.race && r.move.race.id, notes: r.notes.join(' | ') };
};
// the page of a driver: says every 100 ms what was pressed
function page(x, me, id, o = {}) {
  const go = x.race.go(me, { c: id }, o.ip);
  assert(go.k, JSON.stringify(go));
  const C = x.race.course(id),
    K = C.K,
    V = o.V || K.V,
    p = { go, r: null, got: [], done: [], falls: 0, fixes: 0, fin: 0 },
    drive =
      o.drive ||
      driver(K, V, { ...(V.law === 'hull' ? { gain: 0.4, far: 0.35, look: 2 } : { gain: 0.7, far: 0.5 }), ...o });
  let sim = W.stand(K, go.slot, V),
    log = [],
    base = 0,
    n = 0;
  p.car = () => sim.c;
  p.g = () => sim.g;
  p.heat = () => (p.r ? p.r.heat : go.heat);
  p.step = () => {
    x.c.t += DT * 1000;
    const h = p.heat();
    if (x.c.t >= h[1]) {
      const q = W.press(drive(sim.c), V);
      if (W.step(K, sim, W.keys(q), C.deep)) p.falls++;
      const e = log[log.length - 1];
      if (e && !e.shut && q.every((v, i) => v === e.u[i + 1])) e.u[0]++;
      else log.push({ u: [1, ...q] });
      log[log.length - 1].t = x.c.t - h[1];
    }
    if (++n % 12 === 0) p.say();
  };
  p.say = (more) => {
    const l = log.slice(0, 300),
      e = l[l.length - 1];
    if (e) e.shut = 1;
    const r = x.race.tick({
      k: go.k,
      h: p.heat()[0],
      i: base,
      u: l.map((q) => q.u),
      t: e ? e.t : 0,
      e: l.length === log.length ? W.spot(sim.c) : undefined,
      ...more,
    });
    assert(!r.error, JSON.stringify(r));
    if (r.ack > base) {
      log.splice(0, r.ack - base);
      base = r.ack;
    }
    if (r.fix) {
      p.fixes++;
      sim = W.unpack(K, r.slot, r.fix, V);
      log = [];
    }
    p.r = r;
    p.got.push(...r.got);
    if (r.done) p.done.push(r.done);
    if (r.fin) p.fin = r.res;
    return r;
  };
  p.run = (sec, until) => {
    for (let i = 0; i < sec / DT; i++) {
      p.step();
      if (until && until()) return true;
    }
    return false;
  };
  return p;
}

async function pure(test) {
  await test('events: every vehicle can be drawn with a person, a robot and nobody in it, in its usual look and in one of a player', async () => {
    // three.js wants a window, the shadow under a vehicle is painted on a canvas: here both are empty
    const had = [globalThis.window, globalThis.document],
      paint = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
    globalThis.window = globalThis;
    globalThis.document = { createElement: () => ({ getContext: () => paint }) };
    try {
      const { lend } = await import('../../client/arena-state.js'),
        C = await import('../../client/crafts.js'),
        T = globalThis.THREE;
      // the page makes the boxes, here every one becomes a cube
      lend({
        scene: new T.Group(),
        body: (l) => {
          const g = new T.Group();
          for (const b of l) {
            assert(Array.isArray(b) && b.slice(0, 6).every(Number.isFinite), 'no box: ' + JSON.stringify(b));
            g.add(new T.Mesh(new T.BoxGeometry(b[3], b[4], b[5])));
          }
          return g;
        },
      });
      const look = [
        [0, 0.4, 0, 1, 0.5, 2, '#c0392b'],
        [0, 0.9, 0, 0.6, 0.5, 0.8, '#ffffff'],
      ];
      const boxes = (g) => {
        let n = 0;
        g.traverse((o) => (n += o.geometry ? o.geometry.attributes.position.count : 0));
        return n;
      };
      for (const ride of Object.keys(Rides.RIDES))
        for (const own of [{}, { look }, { color: '#2e86de' }]) {
          const [person, robot, empty] = [undefined, 2, null].map((no) =>
            boxes(C.craft({ ride, ...own }, '#e67e22', no)),
          );
          assert(
            empty > 0 && person > empty && robot > empty,
            `${ride} ${Object.keys(own)}: ${person} ${robot} ${empty}`,
          );
        }
    } finally {
      [globalThis.window, globalThis.document] = had;
    }
  });

  await test('events: a race says what it is, and the judge and the page build the same course out of it', () => {
    const x = place(),
      s = set(x, 'Ola'),
      d = s.d;
    assert(d && !d.draft, s.notes);
    assert.equal(d.ride, 'boat');
    assert.equal(d.laps, 2);
    assert(d.len > 60 && d.len < 110, 'length ' + d.len);
    assert(d.lap > 7 && d.lap < 40, 'lap ' + d.lap);
    const C = x.race.course(s.id),
      seen = JSON.parse(JSON.stringify(Event.show(d))),
      K = Course.build(seen);
    assert.equal(K.main.len, C.K.main.len);
    assert.deepEqual(K.coins, C.K.coins);
    assert.deepEqual(K.slots, C.K.slots);
    const t = Event.told(d, 'https://x/world/?race=' + s.id);
    assert(/boats/.test(t) && /2 laps/.test(t) && t.endsWith(s.id), t);
    assert(s.m.track && s.m.track.race === 1 && s.m.track.gates.length > 3, 'drones have no way there');
  });
  await test('events: every vehicle comes round its course, and the judge drives exactly the same way', () => {
    for (const [ride, road] of [
      ['car', LOOP],
      ['offroad', LOOP],
      ['boat', LOOP],
      ['ship', HIGH],
      ['submarine', HIGH],
    ]) {
      const x = place(),
        s = set(x, 'Ola', { ride, road }),
        A = x.w.join({ name: 'Anna' }),
        p = page(x, A, s.id);
      assert(!s.d.draft, ride + ': ' + s.notes);
      assert(
        p.run(LEAD / 1000 + s.d.lap * 6 + 20, () => p.fin),
        ride + ' does not come round: ' + JSON.stringify([p.g(), p.falls, s.d.lap]),
      );
      assert.equal(p.fixes, 0, ride + ': the page and the judge do not drive the same');
      assert.equal(p.done.length, 2);
      const best = p.done[1][2];
      assert(best > s.d.lap * 700 && best < s.d.lap * 2500, ride + ': a lap of ' + best + ', told ' + s.d.lap);
      assert.deepEqual(
        x.race.best(s.id)[0][1].map((e) => [e[1], e[2]]),
        [['Anna', best]],
      );
    }
  });
  await test('events: whatever an AI writes instead of a word, the answer is a sentence and not a fault of the server', () => {
    const x = place(),
      p = x.w.join({ name: 'Odd' }),
      box = [[0, 0.2, 0, 1, 1, 1, '#ff0000']];
    for (const o of [
      '{ toString: 1, valueOf: 1 }',
      'JSON.parse(\'{"toString":1,"__proto__":{"like":1}}\')',
      '[[[]]]',
      '1e308',
      "'constructor'",
    ])
      for (const race of [false, true])
        for (const k of ['ride', 'like', 'who', 'acts', 'also', 'ground', 'name', 'waves']) {
          const ride =
              k === 'ride'
                ? o
                : `{ like: ${k === 'like' ? o : "'car'"}, who: ${k === 'who' ? o : "'friends'"}, acts: ${k === 'acts' ? `[${o}]` : "['horn']"} }`,
            rest = `also: ${k === 'also' ? `[${o}]` : 'false'}, ground: ${k === 'ground' ? o : "'snow'"}, waves: ${k === 'waves' ? o : 0}, name: ${k === 'name' ? o : "'A'"}`,
            r = x.w.make(
              p,
              race
                ? `({ name: 'Event', race: { ride: ${ride}, road: ${JSON.stringify(LOOP)}, ${rest} } })`
                : `({ name: 'Event', things: { car: { look: ${JSON.stringify(box)}, ride: ${ride} } }, track: { gates: [[-10, 3, 8, 0], [-10, 3, -8, 0], [10, 3, -8, 180]], ${rest} } })`,
            );
          assert(r.error ? typeof r.error === 'string' : r.move, `${k}: ${o}`);
          if (r.move) x.w.remove(r.move.id, true);
        }
  });
  await test('events: a road of snow is white on the photo of the chat too', () => {
    const light = (ground) => {
      const x = place(),
        s = set(x, 'Olga', { ride: 'car', ground }),
        b = require('../photo.js').shot(x.w, base, { x: x.w.home(s.p)[0], z: x.w.home(s.p)[1], view: 'top' }).png,
        raw = require('zlib').inflateSync(b.subarray(b.indexOf('IDAT') + 4, b.indexOf('IEND') - 8));
      let n = 0;
      for (const v of raw) n += v;
      return n / raw.length;
    };
    assert(light('snow') > light('asphalt') + 5, 'the road has the colour of tarmac');
  });
  await test('events: a way from the first point to the last one ends at the last one', () => {
    const x = place(),
      s = set(x, 'Ola', { ride: 'offroad', line: true, laps: 5, road: UP }),
      p = page(x, x.w.join({ name: 'Anna' }), s.id);
    assert.equal(s.d.laps, 1);
    assert(
      p.run(150, () => p.fin),
      'never at the top: ' + JSON.stringify([p.g(), p.falls]),
    );
    assert.equal(p.done.length, 1);
    assert(W.spot(p.car())[1] * s.d.size > 14, 'the finish is not at the top: ' + W.spot(p.car()));
    assert.equal(p.fixes, 0);
  });
  await test('events: every vehicle can race from a start to a finish, the server drives the same way and keeps the time', () => {
    for (const [ride, road] of [
      ['car', LOOP],
      ['boat', LOOP],
      ['ship', UP],
      ['submarine', UP],
    ]) {
      const x = place(),
        s = set(x, 'Ola', { ride, road, line: true, laps: 1 });
      assert(s.d && !s.d.draft, ride + ': ' + s.notes);
      const p = page(x, x.w.join({ name: 'Anna' }), s.id);
      assert(
        p.run(150, () => p.fin),
        ride + ' never comes to the finish: ' + JSON.stringify([p.g(), p.falls]),
      );
      if (road === UP) assert(W.spot(p.car())[1] * s.d.size > 14, ride + ': the finish is not at the top');
      assert.deepEqual([p.done.length, p.fixes], [1, 0], ride + ': the page and the judge do not drive the same');
      assert.deepEqual(
        x.race.best(s.id).map(([kind, l]) => [kind, l.map((e) => [e[1], e[2]])]),
        [[ride, [['Anna', p.done[0][2]]]]],
      );
    }
  });
  await test('events: numbers beyond the limits are fitted, and the chat hears what was changed', () => {
    const x = place(),
      s = set(x, 'Ola', {
        ride: {
          like: 'boat',
          speed: 99,
          grip: 0,
          wings: 4,
          look: Array.from({ length: 200 }, () => [0, 0, 0, 1, 1, 1, '#ff0000']),
        },
        laps: 400,
        coins: 9999,
        robots: 50,
        time: 1e9,
        size: 40,
        magic: 1,
        road: LOOP.map((p) => [p[0], 0.3, p[2], 90]),
      }),
      d = s.d,
      V = Rides.RIDES.boat;
    assert(!d.draft, d.draft);
    assert.equal(d.V.top, V.top * 1.5);
    assert(Math.abs(d.V.keel - V.keel * 0.4) < 1e-6);
    assert(d.look.length <= 60, 'boxes: ' + d.look.length);
    assert.equal(d.coins, 40);
    assert.equal(d.robots, 7);
    assert.equal(d.time, 600);
    assert.equal(d.size, 1);
    assert(d.road.every((p) => p[3] <= 8));
    for (const w of ['magic', 'wings', 'speed', 'point 1'])
      assert(s.notes.includes(w), 'the chat does not hear about ' + w + ': ' + s.notes);
    const y = again(x, s, { laps: 400 });
    assert.equal(y.d.laps, 10);
    const many = again(x, y, {
      road: Array.from({ length: 90 }, (_, i) => [
        Math.cos((i / 90) * 6.283) * 13.4,
        0.3,
        Math.sin((i / 90) * 6.283) * 13.4,
      ]),
    });
    assert(!many.d.draft, many.d.draft);
    assert.equal(many.d.road.length, Event.MOST);
    assert(/at most 60 points/.test(many.notes), many.notes);
    const st = again(x, many, { ride: 'car', road: LOOP.map((p, i) => [p[0], i === 3 ? 60 : 0.4, p[2]]) });
    const R = Course.build(st.d).main;
    let m = 0;
    for (let i = 0; i < R.n; i++) m = Math.max(m, Math.abs(R.sl[i]));
    assert(m < 1.1, 'a wall of a road: ' + m);
    assert(/too steep/.test(st.notes), st.notes);
  });
  await test('events: a road stays on the land of its maker, also its bends', () => {
    // one point far outside and high up is brought back, the others stay where they were
    // two storeys more than the longest road for vehicles of that size: a draft, and it says how long it may be
    const L1 = place(),
      up = set(L1, 'Lea', {
        ride: 'ship',
        size: 0.3,
        road: Array.from({ length: 34 }, (_, i) => [i % 2 ? 13 : -13, 4 + i, i % 4 < 2 ? 11 : -11, 1.2]),
      }).d;
    assert(/may be 780/.test(up.draft), String(up.draft));
    const y = place(),
      one = set(y, 'Tom', { ride: 'ship', road: HIGH.map((p, i) => (i === 5 ? [140, 5000, 0, 3.6] : p)) }).d,
      o = y.w.home([...y.w.players.values()].find((p) => p.name === 'Tom'));
    assert(!one.draft, one.draft);
    assert(Math.max(...one.road.map((p) => p[1])) <= 96, 'as high as ' + Math.max(...one.road.map((p) => p[1])));
    for (const [who, up, ok] of [
      ['Ute', 400, (v) => v <= 96],
      ['Leo', -40, (v) => v >= 0.25],
    ]) {
      const f = set(y, who, { ride: 'ship', road: HIGH.map((p) => [p[0], up, p[2], p[3]]) }).d;
      assert(
        f.road.every((p) => ok(p[1])),
        `a road drawn at ${up} stands at ${f.road[0][1]}`,
      );
    }
    for (const i of [0, 2])
      assert(
        Math.hypot(one.road[i][0] - o[0] - HIGH[i][0], one.road[i][2] - o[1] - HIGH[i][2]) < 1.5,
        'one far point moved the whole road',
      );
    const x = place(),
      s = set(x, 'Ola', { road: LOOP.map((p) => [p[0] * 9, 0.3, p[2] * 9, 4]) });
    assert(!s.d.draft, s.d.draft);
    const h = x.w.home(s.p),
      K = Course.build(s.d),
      R = K.main,
      f = K.frame;
    for (let i = 0; i < R.n; i++)
      for (const q of [-1, 1]) {
        const X = f.x + (R.x[i] - R.tz[i] * R.hw[i] * q) * f.s - h[0],
          Z = f.z + (R.z[i] + R.tx[i] * R.hw[i] * q) * f.s - h[1];
        assert(
          Math.abs(X) < 16 && Math.abs(Z) < 16,
          'the road leaves the world at ' + X.toFixed(1) + ',' + Z.toFixed(1),
        );
      }
  });
  await test('events: a race uses all fields of its maker, over the border too, and never the land beside them', () => {
    const x = place(),
      w = x.w,
      p = w.join({ name: 'Eva' }),
      at = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ].find((e) => w.beside(p, e) >= 0),
      f = w.grow(p, { way: at }),
      h = w.home(p),
      m = w.mid(p, f.id);
    assert.deepEqual([m[0] - h[0], m[1] - h[1]], [at[0] * 32, at[1] * 32]);
    // a: along the way to the second field, b: across it
    const turn = (a, b) => (at[0] ? [a * at[0], b] : [b, a * at[1]]),
      road = (l) =>
        l.map(([a, b, r]) => {
          const q = turn(a, b);
          return [q[0], 0.3, q[1], r || 4];
        }),
      LONG = road([
        [-10, 9],
        [-10, -9],
        [6, -10],
        [24, -9],
        [42, -9],
        [42, 9],
        [24, 8],
        [6, 10],
      ]),
      make = (name, l, o, ride = 'car') => {
        const r = w.make(p, code({ name, race: { name, ride, road: l, laps: 2 } }), o);
        assert(!r.error, r.error);
        return { m: r.move, d: r.move.race, notes: r.notes.join(' | ') };
      };
    // the plot counts, not ownerAt: the strip at its edge is a way for everybody and still part of it
    const whose = (X, Z) => (w.regAt(X, Z) || {}).owner,
      long = make('Long', LONG);
    assert(!long.d.draft, long.d.draft);
    assert(!/was moved or made to fit/.test(long.notes), long.notes);
    const K = Course.build(long.d),
      R = K.main,
      c = K.frame;
    let far = 0;
    for (let i = 0; i < R.n; i++)
      for (const q of [-1, 1]) {
        const X = c.x + (R.x[i] - R.tz[i] * R.hw[i] * q) * c.s,
          Z = c.z + (R.z[i] + R.tx[i] * R.hw[i] * q) * c.s;
        assert.equal(whose(X, Z), p.id, `the road is on the land of others at ${X.toFixed(1)}, ${Z.toFixed(1)}`);
        far = Math.max(far, Math.hypot(X - h[0], Z - h[1]));
      }
    assert(far > 38, 'the road was drawn together to ' + far.toFixed(1));
    const D = page(x, w.join({ name: 'Guest' }), long.d.id);
    assert(
      D.run(300, () => D.fin),
      'nobody reaches the end',
    );
    assert.equal(D.fixes, 0);
    assert(D.done.length >= 2);
    const side = make('Side', LOOP, { field: 2 });
    assert(!side.d.draft, side.d.draft);
    side.d.road.forEach((q, i) =>
      assert(
        Math.hypot(q[0] - m[0] - LOOP[i][0], q[2] - m[1] - LOOP[i][2]) < 1.5,
        `point ${i + 1} of a race for field 2 stands at ${q[0]}, ${q[2]}, the field at ${m}`,
      ),
    );
    // a field under a road is not empty, else its next owner would find a race of somebody else there
    assert(!w.empty(f), 'a field with a race on it counts as empty');
    w.remove(side.m.id);
    assert(!w.empty(f), 'the road of the long race does not count');
    assert(w.stands(f).includes('Long'), 'who gives the field back does not hear of the race');
    w.remove(long.m.id);
    assert(w.empty(f), 'a race that is gone still holds the field');
    // a race only for drones is a line of gates: it goes over both fields and the strip between them as well, and a gate that has to be moved is said
    const fly = make(
        'Air',
        road([
          [-10, 0],
          [16, 9],
          [40, 9],
          [40, -9],
        ]),
        {},
        'drone',
      ),
      gates = fly.m.track.gates;
    [
      [-10, 0],
      [16, 9],
      [40, 9],
      [40, -9],
    ].forEach(([a, b], i) => {
      const q = turn(a, b);
      assert(
        Math.hypot(gates[i].x - h[0] - q[0], gates[i].z - h[1] - q[1]) < 0.01,
        `gate ${i + 1} stands at ${gates[i].x}, ${gates[i].z}`,
      );
    });
    assert(!/was moved/.test(fly.notes), fly.notes);
    assert(!w.empty(f), 'a field with gates counts as empty');
    assert(
      /gate 2 was moved/.test(
        make(
          'Out',
          road([
            [0, 0],
            [90, 0],
          ]),
          {},
          'drone',
        ).notes,
      ),
      'the chat does not hear that a gate was moved',
    );
    const off = make(
      'Off',
      road([
        [-10, 9],
        [-10, -9],
        [42, -9],
        [90, 0],
        [42, 9],
      ]),
    );
    assert(off.d.draft || /was moved or made to fit/.test(off.notes), 'a road over the land of others is taken');
    if (!off.d.draft) {
      const K1 = Course.build(off.d),
        g = K1.frame,
        Q = K1.main;
      for (let i = 0; i < Q.n; i++) assert.equal(whose(g.x + Q.x[i] * g.s, g.z + Q.z[i] * g.s), p.id);
    }
  });
  await test('events: a race that cannot work waits as a draft with its reason, and the mended one opens', () => {
    const x = place();
    let s = set(x, 'Ola', { ride: 'horse' });
    for (const [o, word] of [
      [{ ride: 'horse' }, 'no vehicle'],
      [{ road: [[0, 0, 0]] }, 'at least 3 points'],
      [{ road: undefined }, 'at least 3 points'],
      [
        {
          size: 1,
          road: [
            [-2, 0.3, 2],
            [-2, 0.3, -2],
            [2, 0.3, -2],
            [2, 0.3, 2],
          ],
        },
        'too short|only .* seconds',
      ],
      [
        {
          ride: { like: 'ship', speed: 1.5, power: 2, grip: 1.8 },
          size: 0.3,
          road: [
            [-4, 0.3, 4],
            [-4, 0.3, -4],
            [4, 0.3, -4],
            [4, 0.3, 4],
          ],
        },
        'takes only',
      ],
      [
        {
          ride: 'ship',
          size: 0.3,
          road: Array.from({ length: 60 }, (_, i) => [i % 2 ? 13 : -13, 1 + i, i % 4 < 2 ? 13 : -13]),
        },
        'steps long',
      ],
    ]) {
      s = again(x, s, o);
      assert(s.d && s.d.draft, 'it is open: ' + JSON.stringify(o).slice(0, 80));
      assert(new RegExp(word).test(s.d.draft), s.d.draft);
      assert(s.notes.includes(s.d.draft), 'the chat does not hear why');
      assert.equal(Event.show(s.d), undefined);
      assert.equal(x.race.course(s.id), null);
      assert.equal(x.race.go(null, { c: s.id }).error, 'nothing');
      assert.equal(x.race.list('').length, 0);
    }
    const id = s.id;
    s = again(x, s, {});
    assert(!s.d.draft);
    assert.equal(s.id, id);
    assert(x.race.go(null, { c: id }).k);
  });
  await test('events: a race keeps its address when it is changed, who drives there stands at the new start, and what is taken away is gone', () => {
    const x = place();
    let s = set(x, 'Ola');
    const id = s.id,
      m = s.m.id,
      p = page(x, null, id);
    p.run(LEAD / 1000 + 3);
    const h = p.heat()[0],
      v = p.heat()[7];
    s = again(x, s, { laps: 1 });
    assert(s.m.id !== m, 'the test means nothing: the move kept its number');
    assert.equal(s.id, id);
    const r = x.race.tick({ k: p.go.k });
    assert(!r.error && r.heat[0] !== h && r.heat[4] === 1 && r.heat[7] !== v, JSON.stringify(r.heat));
    assert.equal(x.race.about(x.race.course(id)).by, 'Ola');
    x.w.remove(s.m.id);
    assert.equal(x.race.tick({ k: p.go.k }).error, 'gone');
    assert.equal(x.race.course(id), null);
    assert.equal(x.race.list('').length, 0);
    const t = set(x, 'Tom');
    assert(t.id !== id, 'an old link leads to the race of somebody else');
  });
  await test('events: the best times belong to exactly this road and vehicle, and live through a new start of the server', () => {
    const F = new Map(),
      db = {
        get: (k) => (F.has(k) ? JSON.parse(F.get(k)) : undefined),
        put: (k, o, f) => F.set(k, f()),
        del: (k) => F.delete(k),
        keys: (q) => [...F.keys()].filter((k) => k.startsWith(q)),
      },
      x = place(db);
    let s = set(x, 'Ola');
    const sig = s.d.sig,
      p = page(x, x.w.join({ name: 'Anna' }), s.id);
    assert(p.run(90, () => p.done.length));
    const best = x.race.table(x.race.course(s.id));
    assert.equal(best.length, 1);
    s = again(x, s, { road: LOOP.map((q) => [q[0] * 0.95, q[1], q[2], q[3]]) });
    assert(s.d.sig !== sig);
    assert.equal(x.race.table(x.race.course(s.id)).length, 0);
    assert(/begins anew/.test(s.notes), s.notes);
    s = again(x, s, { coins: 3, laps: 7 });
    s = again(x, s, { coins: 3 });
    assert.equal(s.d.sig, sig, 'coins or laps change the table');
    assert.deepEqual(x.race.table(x.race.course(s.id)), best);
    const y = new Race({ world: () => x.w, now: () => x.c.t, fly: x.fly, db });
    y.load();
    assert.deepEqual(y.table(y.course(s.id)), best);
  });
  await test('events: the maker says who may come, and nobody comes into the race of somebody who shut them out', () => {
    const x = place();
    let s = set(x, 'Ola');
    const A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' }),
      may = () =>
        [s.p, A, B, null]
          .map((p) => {
            const r = x.race.go(p, { c: s.id });
            if (r.k) x.race.bye(r.k);
            return r.k ? 1 : r.error === 'closed' ? 0 : r.error;
          })
          .join(''),
      list = () => [s.p, A, B, null].map((p) => x.race.list(p ? p.id : '').length).join('');
    assert.equal(may(), '1111');
    s = again(x, s, { who: 'nobody' });
    assert.equal(may(), '1000');
    assert.equal(list(), '1000', 'a closed race is in the list of others');
    s = again(x, s, { who: ['anna'] });
    assert.equal(may(), '1100');
    s = again(x, s, { who: 'friends' });
    assert.equal(may(), '1000');
    x.w.folk.friendly = (a, b) => a === B.id && b === s.p.id;
    assert.equal(may(), '1010');
    s = again(x, s, { who: 'all' });
    x.w.closed = (a, b) => a === s.p.id && b === A.id;
    assert.equal(may(), '1011');
    x.w.closed = () => false;
    // who has only the link of a closed race hears that it is closed, and nothing about who made it, how it is called and who was fast
    {
      const y = place(),
        c = set(y, 'Ola', { who: 'nobody' }),
        seen = y.race.about(y.race.course(c.id), y.w.join({ name: 'Zed' }).id);
      assert.deepEqual(
        seen,
        { closed: 1 },
        'a stranger reads about a closed race: ' + JSON.stringify(seen).slice(0, 200),
      );
      assert(y.race.about(y.race.course(c.id), c.p.id).at, 'the maker does not see their own race');
    }
    // the host of the land shuts somebody out: that counts also for what a guest has built there
    x.w.folk.friendly = () => true;
    const H = x.w.join({ name: 'Host' }),
      g = x.w.make(
        x.w.join({ name: 'Guest' }),
        code({ name: 'Event', race: { name: 'Lake', ride: 'boat', road: LOOP } }),
        { in: H.id },
      ).move;
    assert(g.in === H.id && g.race.id, 'the race of a guest');
    x.w.closed = (a, b) => a === H.id && b === A.id;
    assert.deepEqual(
      [A, B].map((p) => x.race.go(p, { c: g.race.id }).error),
      ['closed', undefined],
    );
    x.w.closed = () => false;
    x.w.folk.friendly = () => false;
    // who is inside while the maker closes the door gets out
    const r = x.race.go(A, { c: s.id });
    assert(r.k);
    s = again(x, s, { who: 'nobody' });
    assert.equal(x.race.tick({ k: r.k }).error, 'gone');
  });
  await test('events: near the common start everybody goes to the same grid, long before it one may ride alone', () => {
    const x = place(),
      at = x.c.t + 600000,
      s = set(x, 'Ola', { at, every: 30 }),
      a = x.race.go(null, { c: s.id });
    assert(a.heat[1] - x.c.t < 60000 && !a.heat[8], 'one has to wait ten minutes: ' + (a.heat[1] - x.c.t));
    x.race.bye(a.k);
    x.c.t = at - 50000;
    const b = x.race.go(null, { c: s.id });
    for (let i = 0; i < 20; i++) {
      x.c.t += 1000;
      x.race.tick({ k: b.k });
    }
    const c = x.race.go(null, { c: s.id });
    assert.equal(b.heat[1], at);
    assert.equal(c.heat[0], b.heat[0]);
    assert.equal(b.heat[8], 1);
    assert.equal(Event.next(s.d, at + 1), at + 1800000);
    assert.equal(Event.next({ at, every: 0 }, at + 1), 0);
    assert(/not understood/.test(again(x, s, { at: 'tomorrow evening' }).notes));
  });
  await test('events: a start every day keeps its hour on the clocks of the players, also over summer time, and the chat hears when', () => {
    const say = [],
      read = (r) => {
        say.length = 0;
        return Starts.read(r, (t) => say.push(t));
      },
      hour = (zone, t) =>
        new Date(t).toLocaleString('en-GB', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit' });
    for (const [at, zone, word] of [
      ['18:00', 'Europe/Warsaw', '18:00'],
      ['friday 18:00', 'Europe/Warsaw', 'Fri 18:00'],
      ['Sunday 7:30', 'America/New_York', 'Sun 07:30'],
      ['06:15', 'Asia/Kolkata', '06:15'],
    ]) {
      const d = read({ at, zone });
      assert.deepEqual(say, [], say.join());
      let t = Date.parse('2027-01-01T00:00Z'),
        n = 0;
      const end = Date.parse('2028-01-01T00:00Z');
      while ((t = Starts.next(d, t + 1)) < end) {
        n++;
        const h = hour(zone, t).replace(',', '');
        assert(h.endsWith(word), `${at} in ${zone} is ${h}`);
      }
      assert.equal(n, /friday/.test(at) ? 53 : /day/i.test(at) ? 52 : 365, at + ': starts in a year');
    }
    // the same moments for whoever asks, in whatever order: the page and the judge have to agree
    {
      const page = require('./module.js').inside('starts.js', { Intl });
      const d = read({ at: 'friday 18:00', zone: 'Europe/Warsaw' });
      assert.equal(page.next({ ...d }, 1.8e12), Starts.next(d, 1.8e12));
    }
    const d = read({ at: '18:00', zone: 'Europe/Warsaw' }),
      e = { ...d },
      A = Date.parse('2027-03-27T12:00Z');
    for (let i = 0; i < 60; i++) {
      const t = A + ((i * 37) % 60) * 36e5;
      assert.equal(Starts.next(d, t), Starts.next({ ...e }, t));
    }
    assert.equal(read({ at: '2027-01-05T18:00', zone: 'Europe/Warsaw' }).at, Date.parse('2027-01-05T17:00Z'));
    assert.equal(read({ at: '2027-01-05T18:00+01:00', zone: 'Asia/Tokyo' }).at, Date.parse('2027-01-05T17:00Z'));
    assert.equal(read({ at: '2027-01-05T18:00Z', every: 'week' }).every, 10080);
    read({ at: '18:00' });
    assert(/UTC/.test(say.join()) && /zone/.test(say.join()), 'nobody said whose clock it is');
    read({ at: '18:00', zone: 'Mars/Base' });
    assert(/time zone/.test(say.join()));
    for (const r of [{ at: '25:00' }, { at: 'noon' }, { every: 'often' }, { at: {} }, { at: [], every: {} }]) {
      const o = read(r);
      assert(say.length, 'silence about ' + JSON.stringify(r));
      assert.equal(Starts.next(o, 1.8e12), 0);
    }
    const x = place();
    x.c.t = Date.parse('2026-12-24T12:00Z');
    const s = set(x, 'Ola', { at: '18:00', zone: 'Europe/Warsaw' }),
      t = Event.told(s.d, 'L', x.c.t);
    assert(/every day at 18:00 \(Europe\/Warsaw\), the next one at 2026-12-24T17:00Z, in 5 hours/.test(t), t);
    const h = x.race.go(null, { c: s.id });
    assert(h.heat[1] - x.c.t < 60000);
    x.race.bye(h.k);
    x.c.t = Date.parse('2026-12-24T16:59:30Z');
    assert.equal(x.race.go(null, { c: s.id }).heat[1], Date.parse('2026-12-24T17:00Z'));
    assert.equal(JSON.parse(JSON.stringify(Event.show(s.d))).zone, 'Europe/Warsaw');
  });
  await test('events: the maker hears of a bend that this vehicle does not steer round at speed, and who else may come', () => {
    const x = place(),
      road = [
        [-10, 0.3, 8],
        [-10, 0.3, -8],
        [-8.4, 0.3, -9.6],
        [-6.8, 0.3, -8],
        [-6.8, 0.3, 8],
        [-8.4, 0.3, 9.6],
      ],
      s = set(x, 'Ola', { ride: 'boat', road }),
      wide = again(x, s, { road: LOOP }),
      say = Vehicle.besides;
    assert(/narrower than this vehicle steers|is very tight/.test(s.notes), s.notes);
    assert(!/narrower than this vehicle steers|is very tight/.test(wide.notes), wide.notes);
    assert(/car, offroad, drone \(also: false/.test(say('boat')), say('boat'));
    assert(/: car \(also/.test(say('boat', ['car'])) && /under the gates/.test(say('drone')), say('drone'));
    assert(/^Nobody else/.test(say('boat', [])), say('boat', []));
  });
  await test('events: the link in the answer promises only what it keeps', () => {
    const x = place(),
      s = set(x, 'Ola');
    assert(/no account needed/.test(Event.told(s.d, 'L')));
    for (const who of ['friends', ['Anna']]) {
      const t = Event.told(again(x, s, { who }).d, 'L');
      s.m = [...x.w.races.values()][0];
      assert(!/no account needed/.test(t), 'a stranger is sent to a closed door: ' + t);
      assert(/AI of their own/.test(t) && /everybody else/.test(t), t);
    }
    assert(/maker alone/.test(Event.told(again(x, s, { who: 'nobody' }).d, 'L')));
  });
  await test('events: in the list the own race stands first, then where somebody drives, then a start that is near, then the newest', () => {
    const x = place(),
      a = set(x, 'Anna'),
      b = set(x, 'Boris', { every: 30 }),
      c = set(x, 'Carl'),
      d = set(x, 'Dora'),
      names = (p) =>
        x.race
          .list(p ? p.id : '')
          .map((e) => e.by)
          .join();
    assert.equal(names(), 'Boris,Dora,Carl,Anna');
    assert.equal(names(a.p), 'Anna,Boris,Dora,Carl');
    assert.deepEqual(
      x.race.list(a.p.id).map((e) => e.mine),
      [1, undefined, undefined, undefined],
    );
    const k = x.race.go(null, { c: c.id });
    x.race.tick({ k: k.k });
    assert.equal(names(), 'Carl,Boris,Dora,Anna');
    assert(d.id);
  });
  await test('events: the chat offers a race of their own once, and the link of a new race once for each race', () => {
    const { Fame } = require('../fame.js'),
      { Path, STEPS } = require('../path.js'),
      { Kind } = require('../kind.js'),
      x = place(),
      now = () => x.c.t,
      fame = new Fame(x.w, { now }),
      way = new Path(x.w, fame, { now, kind: new Kind(x.w, fame, { now }), base: 'B' }),
      p = x.w.join({ name: 'Ola' }),
      open = () => {
        const c = way.facts(p);
        return STEPS.filter((s) => s.due(c) && !s.done(c) && !way.heard(p, s, c));
      },
      ids = () => open().map((s) => s.id),
      box = (n) => x.w.make(p, `({name:'${n}',things:{a:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})`),
      race = (name, o = {}, id) =>
        x.w.make(p, code({ name, race: { name, ride: 'boat', road: LOOP, ...o } }), id ? { replace: id } : {}).move;
    box('A');
    box('B');
    assert(!ids().includes('race') && !ids().includes('ride'));
    box('C');
    assert(ids().includes('race'), 'nobody hears that a race of their own is possible');
    // the same for what one can sit down in: in general to somebody who has flown, by its name when something looks like a vehicle, never again when one drives
    const drive = () => open().find((e) => e.id === 'drive'),
      boat = (ride, id) =>
        x.w.make(
          p,
          code({ name: 'Bay', things: { a: { name: 'Little boat', look: [[0, 0, 0, 1, 1, 1, '#ffcc00']], ...ride } } }),
          id ? { replace: id } : {},
        ).move;
    assert.equal(drive(), undefined, 'it comes to somebody who has nothing to do with vehicles');
    way.flew = () => true;
    assert(/can be driven/.test(drive().say(way.facts(p))));
    way.flew = () => false;
    const bay = boat({});
    assert(/"Little boat"/.test(drive().say(way.facts(p))) && /ride: 'boat'/.test(drive().help(way.facts(p))));
    boat({ ride: 'boat' }, bay.id);
    assert.equal(drive(), undefined);
    const m = race('Swans'),
      step = () => open().find((s) => s.id === 'ride'),
      says = () => {
        const s = step();
        return s && s.say(way.facts(p));
      };
    assert(!ids().includes('race'));
    assert(says().includes('B/world/?race=' + m.race.id) && /Swans/.test(says()) && /no account/.test(says()), says());
    assert.equal(
      way.due(p).l.map((s) => s.id)[0],
      'ride',
      'the link of a race that was built just now comes after other offers',
    );
    const hear = () => {
      const c = way.facts(p),
        s = step();
      (p.offer = p.offer || {}).ride = { n: 1, at: now(), said: now(), k: String(s.key(c)), s: 1 };
    };
    hear();
    assert(!step(), 'the same link again');
    x.c.t += 40 * 864e5;
    assert(!step(), 'the same link again after a month');
    x.c.t += 60000;
    const two = race('Stars');
    assert(says().includes(two.race.id));
    hear();
    const shut = race('Secret', { who: 'nobody' });
    assert(!step(), 'a race that is open to nobody is offered to friends');
    race('Secret', { who: 'friends' }, shut.id);
    assert(!/no account/.test(says()), says());
  });
  await test('events: one player fills neither the list nor the memory with races', () => {
    const x = place();
    let s = set(x, 'Ola'),
      n = 1,
      r = null;
    const more = () => x.w.make(s.p, code({ name: 'More', race: { name: 'Lake', ride: 'boat', road: LOOP } }));
    while (n < 300) {
      r = more();
      if (r.error) break;
      n++;
    }
    assert(r.error, 'one player has 300 races');
    assert.equal(n, L.RACES);
    assert(/replace=/.test(r.error), r.error);
    assert(
      !x.w.make(s.p, code({ name: 'Event', race: { name: 'Lake 2', ride: 'boat', road: LOOP } }), { replace: s.m.id })
        .error,
      'a full player cannot mend a race',
    );
    assert(
      !x.w.make(x.w.join({ name: 'Tom' }), code({ name: 'More', race: { name: 'Lake', ride: 'boat', road: LOOP } }))
        .error,
      'another player pays for it',
    );
  });
  await test('events: a race against the clock ends for everybody at its time, and the most coins win', () => {
    const x = place(),
      s = set(x, 'Ola', { win: 'coins', time: 55, coins: 30, laps: 1 }),
      a = page(x, x.w.join({ name: 'Anna' }), s.id),
      b = x.race.go(x.w.join({ name: 'Boris' }), { c: s.id });
    assert.equal(s.d.robots, 5, 'a race for coins has nobody to run against');
    assert(
      a.run(95, () => {
        x.race.tick({ k: b.k });
        return a.fin;
      }),
      'it never ends',
    );
    assert(Math.abs(x.c.t - a.go.heat[1] - 55000) < 400, 'it ended after ' + (x.c.t - a.go.heat[1]));
    const me = a.fin.find((e) => e[1] === a.go.id);
    assert.equal(me[0], 55000);
    assert(me[5] > 3 && me[5] === a.got.length, JSON.stringify(me));
    assert(a.done.length > 1, 'after its first lap it was over: laps do not end a race against the clock');
    const n = a.got.length;
    a.run(3);
    assert.equal(a.got.length, n, 'coins after the end');
    // who sends the last seconds late and in one piece gets no more than the one who sent them in time
    const y = place(),
      z = set(y, 'Ola', { win: 'coins', time: 55, coins: 30, laps: 1 }),
      c = page(y, y.w.join({ name: 'Anna' }), z.id),
      say = c.say;
    c.run(LEAD / 1000 + 52);
    c.say = () => {};
    c.run(5);
    c.say = say;
    c.run(1, () => {
      c.say();
      return c.fin;
    });
    assert(c.fin, 'it did not end');
    assert.equal(c.got.length, n, 'coins of the time after the end');
  });
  await test('events: coins of players are copper only, under the one ceiling of the day, and the same coin is not there again after a change of the race', () => {
    const x = place();
    let s = set(x, 'Ola', { coins: 40 });
    const A = x.w.join({ name: 'Anna' });
    assert(
      Course.build(s.d).coins.every((c) => c[3] === 0),
      'a maker hangs out silver',
    );
    const p = page(x, A, s.id);
    p.run(LEAD / 1000 + 14);
    const n = p.got.length;
    assert(n > 5, 'coins: ' + n);
    assert.deepEqual(p.r.sum, [n, 0, 0]);
    s = again(x, s, { coins: 40, laps: 5 });
    x.race.bye(p.go.k);
    const q = page(x, A, s.id);
    q.run(LEAD / 1000 + 4);
    const early = q.got.length;
    assert(early <= 2, 'a change of the race fills the road again: ' + early);
    const y = place(),
      t = set(y, 'Ola', { coins: 40 }),
      B = y.w.join({ name: 'Boris' });
    y.fly.days.set(B.id, [Math.floor(y.c.t / 86400000), CEILING]);
    const z = page(y, B, t.id);
    z.run(LEAD / 1000 + 8);
    assert(z.got.length > 3 && z.got.every((g) => g[1] === -1), 'over the ceiling');
    assert.equal(z.r.full, 1);
  });
  await test('events: a page with a faster vehicle than the race has wins nothing', () => {
    const x = place(),
      s = set(x, 'Ola'),
      V = { ...x.race.course(s.id).K.V, top: 60, power: 200000, keel: 9 },
      p = page(x, x.w.join({ name: 'Anna' }), s.id, { V });
    p.run(LEAD / 1000 + s.d.lap * 2.2);
    assert(p.fixes > 3, 'nobody notices');
    const T = x.race.best(s.id)[0][1];
    assert(!T.length || T[0][2] > s.d.lap * 700, 'a lap of ' + JSON.stringify(T[0]));
  });
  await test('events: a drone race is a track, and a move with a track of its own keeps that one', () => {
    const x = place(),
      s = set(x, 'Ola', {
        ride: 'drone',
        road: [
          [-9, 3, 9],
          [-9, 4, -8],
          [9, 5, -8],
          [9, 3, 9],
        ],
      });
    assert(!s.d && s.m.track && !s.m.track.race && s.m.track.gates.length === 4, s.notes);
    const t = set(
      x,
      'Tom',
      {},
      {
        track: {
          name: 'Air',
          gates: [
            [-9, 3, 9],
            [9, 3, 9],
          ],
        },
      },
    );
    assert.equal(t.m.track.name, 'Air');
    assert(!t.m.track.race && !t.d.draft);
  });
  await test('events: the chat hears what stands in the way of the race', () => {
    const x = place(),
      s = set(
        x,
        'Ola',
        {},
        {
          things: {
            oak: {
              look: [[0, 0, 0, 1.4, 5, 1.4, '#2a7a3a']],
              at: [
                [-11, -2],
                [0, 6],
              ],
            },
            arch: {
              look: [
                [-3, 0, 0, 0.5, 4, 0.5, '#999999'],
                [3, 0, 0, 0.5, 4, 0.5, '#999999'],
                [0, 4, 0, 6.5, 0.5, 0.5, '#999999'],
              ],
              at: [-10.6, 4],
            },
          },
        },
      ),
      l = Event.blocks(s.d, x.w.units.values());
    assert.deepEqual(
      l.map((u) => u.T.kind),
      ['oak'],
      JSON.stringify(l.map((u) => [u.T.kind, u.x, u.z])),
    );
    assert(Math.abs(l[0].x - x.w.home(s.p)[0] + 11) < 1.6);
  });
  await test('events: the patterns of the game can be ridden as they are, and nobody stands behind them as an author', () => {
    const l = new Library('', '').own;
    for (const e of ['boat-race', 'star-race', 'tower-climb', 'snow-rally'].map((id) => l.get(id))) {
      const x = place(),
        r = x.w.make(x.w.join({ name: 'Ola' }), e.body);
      assert(!r.error, e.id + ': ' + r.error);
      const d = r.move.race;
      assert(d && !d.draft && !r.notes.length, e.id + ': ' + r.notes.join(' | '));
      assert.deepEqual(
        Event.blocks(d, x.w.units.values()).map((u) => u.T.kind),
        [],
        e.id,
      );
      assert(!e.p && !e.claim);
      assert.equal(r.move.cost, 0, e.id + ' costs force');
      const p = page(x, null, d.id);
      assert(
        p.run(LEAD / 1000 + 200, () => p.fin),
        e.id + ' does not come to its end: ' + JSON.stringify([p.g(), p.falls]),
      );
      assert.equal(p.fixes, 0);
      assert(p.falls < 3, e.id + ': falls ' + p.falls);
    }
  });
  await test('events: whatever a move says about a race, the server stands and answers soon', () => {
    const x = place(),
      p = x.w.join({ name: 'Ola' }),
      bad = [
        null,
        0,
        -1,
        1e300,
        '',
        'x'.repeat(5000),
        [],
        {},
        [[]],
        [[1, 2, 3]],
        true,
        '9',
        { like: { like: 'car' } },
        ['__proto__'],
        '__proto__',
        'constructor',
        [1, 'a', null],
        { x: 1, z: 1 },
      ],
      pick = (n) => bad[n % bad.length];
    let id = '',
      slow = 0,
      open = 0;
    for (let i = 0; i < 260; i++) {
      const r0 = i * 7919,
        race = {};
      [
        'name',
        'ride',
        'road',
        'laps',
        'line',
        'walls',
        'jumps',
        'coins',
        'win',
        'time',
        'at',
        'every',
        'who',
        'robots',
        'size',
        'level',
      ].forEach((k, j) => {
        if ((r0 >> (j % 11)) & 1) race[k] = pick(r0 + j * 31);
      });
      if (i % 3) {
        race.ride = ['car', 'ship', { like: 'boat', speed: pick(i), look: pick(i + 3) }, 'submarine'][i % 4];
        race.road =
          i % 5
            ? LOOP.map((q, j) => (j === i % 8 ? pick(i + j) : q))
            : Array.from({ length: 60 }, (_, j) => [pick(j + i), pick(j * 3), pick(j * 5 + i)]);
      }
      const t0 = process.hrtime.bigint(),
        r = x.w.make(
          p,
          code({ name: 'E', build: [{ floor: '#888888', from: [0, 0], to: [1, 1], fill: true }], race }),
          id ? { replace: id } : {},
        );
      slow = Math.max(slow, Number(process.hrtime.bigint() - t0) / 1e6);
      assert(!r.error, r.error + ' ' + JSON.stringify(race).slice(0, 200));
      id = r.move.id;
      const d = r.move.race;
      if (d && !d.draft) {
        open++;
        assert([d.len, d.lap, ...d.road.flat()].every(Number.isFinite), JSON.stringify(d).slice(0, 300));
        const g = x.race.go(p, { c: d.id });
        assert(g.k, JSON.stringify(g));
        x.race.tick({ k: g.k });
        x.race.bye(g.k);
      }
    }
    assert(open > 60, 'only ' + open + ' of them could be ridden');
    assert(slow < 700, 'one of them took ' + slow.toFixed(0) + ' ms');
    for (const id2 of ['g', 'g999', 'm1', '__proto__', 'constructor', '', 'g1e9'])
      assert.equal(x.race.course(id2), null, id2);
  });
}
module.exports = { pure };
