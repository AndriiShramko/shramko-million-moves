// Nothing stands on a road. Whoever puts a tent, a lamp or a wall there hears it here, before anybody drives into it.
'use strict';
const assert = require('assert'),
  path = require('path');
const { World } = require('../world.js'),
  { Beings, WAYS } = require('../beings.js'),
  { kinds: KINDS } = require('../check-life.js').read(path.join(__dirname, '..', '..', '..', 'life')),
  { inWay } = require('../inway.js'),
  STREETS = require('../../client/streets.js'),
  { watch, through, body, touch } = require('./streets.js');

// three.js wants a window and a canvas to paint on: here both are empty. f gets the page's own arena, built for the eye of somebody who stands beside it
async function arena(f) {
  const had = [globalThis.window, globalThis.document],
    paint = new Proxy({}, { get: () => () => ({ addColorStop() {}, data: [] }), set: () => true });
  globalThis.window = globalThis;
  globalThis.document = { createElement: () => ({ getContext: () => paint }) };
  try {
    const { MMArena } = await import('../../client/arena.js'),
      { things } = await import('../../client/arena-things.js'),
      { group } = await import('../../client/arena-state.js'),
      KART = await import('../../client/karting.js'),
      T = globalThis.THREE;
    const body = (l) => {
      const g = new T.Group();
      for (const [x, y, z, w, h, d] of l) {
        const m = new T.Mesh(new T.BoxGeometry(w, h, d));
        m.position.set(x, y + h / 2, z);
        g.add(m);
      }
      return g;
    };
    const A = MMArena({ scene: new T.Group(), gl: {}, body, say: () => '' }),
      from = group.children.length;
    things();
    const stand = group.children.slice(from);
    A.frame(0, true, { x: KART.CX, y: 20, z: KART.CZ }, false, null);
    return f({ T, KART, stand, yard: A.yard });
  } finally {
    [globalThis.window, globalThis.document] = had;
  }
}
// every place of a thing's skin, no two farther from each other than `step`
function skin(T, thing, step, see) {
  thing.updateMatrixWorld(true);
  thing.traverse((m) => {
    if (!m.isMesh) return;
    const P = m.geometry.attributes.position,
      I = m.geometry.index,
      n = I ? I.count : P.count,
      v = [0, 1, 2].map(() => new T.Vector3()),
      p = new T.Vector3();
    for (let i = 0; i + 2 < n; i += 3) {
      v.forEach((q, k) => q.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m.matrixWorld));
      const c = Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / step) || 1;
      for (let a = 0; a <= c; a++)
        for (let b = 0; a + b <= c; b++)
          see(
            p
              .set(0, 0, 0)
              .addScaledVector(v[0], a / c)
              .addScaledVector(v[1], b / c)
              .addScaledVector(v[2], (c - a - b) / c),
          );
    }
  });
}

async function pure(test) {
  await test('roads: nothing that stands beside the Crater Ring reaches into one of its roads, walls and free height included', () =>
    arena(({ T, KART, stand, yard }) => {
      const K = KART.road(),
        cells = new Map(),
        CELL = 0.25,
        at = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL),
        o = {};
      // half a metre of road under the asphalt, five metres of air over it, and the walls on both sides
      for (const V of K.ways)
        for (let s = 0; s < V.len; s += 0.2)
          for (let lat = -V.at(s, 0, o).hw - 0.3, e = -lat; lat <= e; lat += 0.2) {
            V.at(s, lat, o);
            const k = at(o.x, o.z);
            if (!cells.has(k)) cells.set(k, []);
            const l = cells.get(k);
            if (!l.some((y) => Math.abs(y - o.y) < 0.5)) l.push(o.y);
          }
      const hits = new Set(),
        look = (name, thing) =>
          skin(T, thing, 0.3, (p) => {
            if ((cells.get(at(p.x, p.z)) || []).some((y) => p.y > y - 0.5 && p.y < y + 5))
              hits.add(`${name} near ${Math.round((p.x - KART.CX) / 4) * 4}, ${Math.round((p.z - KART.CZ) / 4) * 4}`);
          });
      assert(stand.length > 5 && yard.length === 6 && cells.size > 1e4, 'nothing was built');
      stand.forEach((g) => look('a thing', g));
      yard.forEach((g, i) => look(`car ${i + 1} of the yard`, g));
      assert(!hits.size, `on the road, from the middle of the ring: ${[...hits].sort().join('; ')}`);
    }));
  await test('roads: a car stays in its strip along the border, the bends too, and a fence on the edge of a yard shuts no street', () => {
    const w = WAYS.make(KINDS, () => ({ free: true })),
      far = { in: 0, out: 9 };
    let cars = 0;
    for (let u = 20; u < 28; u++)
      for (let v = 20; v < 28; v++)
        for (const c of w.loops(u, v)) {
          const { w: W, l: L } = body(KINDS[c.kind]),
            [a, b, m, n] = c.q.map((k) => k * 32);
          cars++;
          for (let t = 0, rough = 0; t < 56; t += 0.05) {
            const s = w.base(c, t);
            rough = s.rough || w.base(c, t + 0.5).rough ? 0 : rough + 0.05;
            if (rough < 0.5) continue; // over open land it has left the street
            for (let k = 0; k < 40; k++) {
              const p = k < 20 ? ((k % 10) / 4.5 - 1) * W : (k % 2 ? 1 : -1) * W,
                q = k < 20 ? (k < 10 ? 1 : -1) * L : (((k - 20) >> 1) / 4.5 - 1) * L,
                x = s.x + p * Math.cos(s.a) + q * Math.sin(s.a),
                z = s.z - p * Math.sin(s.a) + q * Math.cos(s.a),
                d = Math.min(x - a, a + m - x, z - b, b + n - z);
              far.in = Math.max(far.in, d);
              far.out = Math.min(far.out, d);
            }
          }
        }
    assert(cars > 60, `only ${cars} cars`);
    assert(
      far.in < STREETS.EDGE && far.out > STREETS.STRIP[1][1],
      `a car needs the strip from ${far.out.toFixed(2)} to ${far.in.toFixed(2)} from the border`,
    );
    assert(!STREETS.outside([1.4, 1.4, 30.6, 30.6]) && STREETS.outside([1.3, 9, 9, 10]));
  });
  await test('roads: a car that somebody sees while its street is built over stops, turns round and drives away, and is in no wall', async () => {
    const { detours, leave } = await import('../../client/detour.js'),
      DT = 1 / 30,
      n = { cars: 0, back: 0, stay: 0, under: 0 };
    // a fence right across the street, in front of the car in many moments of its way, also in the middle of a bend
    for (let u = 20; u < 26; u++)
      for (let c0 = 0; c0 < 8; c0++) {
        let juts = null;
        const w = WAYS.make(KINDS, (i, j) => (juts && juts[i + ',' + j]) || { free: true }),
          l = w.loops(u, 21),
          c = l[c0 % (l.length || 1)],
          t0 = 3.1 * c0 + u;
        if (!c || w.base(c, t0 - 2).rough || w.base(c, t0 + 6).rough || w.base(c, t0 + 1).rough) continue;
        const s1 = w.base(c, t0 + 0.4 + c0 * 0.35),
          [i, j] = [Math.floor(s1.x / 32), Math.floor(s1.z / 32)],
          [x, z] = [s1.x - i * 32, s1.z - j * 32],
          along = Math.abs(Math.sin(s1.a)) > 0.7,
          wall = along ? [x - 0.1, z - 3, x + 0.1, z + 3] : [x - 3, z - 0.1, x + 3, z + 0.1];
        juts = { [i + ',' + j]: { life: [], cuts: [], shut: 0, juts: [wall] } };
        w.forget();
        w.near(s1.x, s1.z, 60, t0);
        const v = { c, K: KINDS[c.kind] },
          B = body(v.K),
          box = {
            x: i * 32 + (wall[0] + wall[2]) / 2,
            z: j * 32 + (wall[1] + wall[3]) / 2,
            w: (wall[2] - wall[0]) / 2,
            d: (wall[3] - wall[1]) / 2,
            s: 0,
            c: 1,
          },
          hits = (s) => touch({ x: s.x, z: s.z, w: B.w, d: B.l, s: Math.sin(s.a), c: Math.cos(s.a) }, box),
          first = w.base(c, t0);
        if (w.get(c.id)) continue; // another side of the road: this car is not in its way
        n.cars++;
        detours().lost(v, 0);
        let had = first,
          s;
        for (let k = 1; k < 30 * 25; k++) {
          s = leave(w, v, t0 + k * DT, DT, () => {});
          if (v.lost.end) break;
          assert(!hits(s), `${c.id} stands in the fence, ${(k * DT).toFixed(1)} s after it was built`);
          const step = Math.hypot(s.x - had.x, s.z - had.z),
            turn = Math.abs(Math.atan2(Math.sin(s.a - had.a), Math.cos(s.a - had.a)));
          assert(step < 7.5 * DT && turn < 4 * DT, `${c.id} jumps: ${step.toFixed(2)} steps, ${turn.toFixed(2)} round`);
          had = s;
        }
        if (v.lost.end) {
          n.under++;
          assert(hits(first) || hits(w.base(c, t0 + 0.2)), `${c.id} is gone though it had room to stop`);
        } else if (Math.hypot(s.x - box.x, s.z - box.z) > 20) n.back++;
        else n.stay++;
      }
    assert(n.cars > 20 && n.back > n.cars * 0.7, `they do not drive away: ${JSON.stringify(n)}`);
  });
  await test('roads: a street that somebody has built over has no car any more, the others drive on, and all is as before when it is gone', () => {
    const W = new World({}),
      B = (W.beings = new Beings(W, {})),
      p = W.join({ name: 'Anna' }),
      [x, z] = W.home(p),
      i = Math.floor(x / 32),
      j = Math.floor(z / 32),
      near = () => {
        // who drives by on each side of the plot in one round: north, east, south, west
        const n = [0, 0, 0, 0];
        for (let t = 0; t < 56; t += 0.25)
          for (const [c, s] of B.ways.near(x, z, 24, t)) {
            const a = s.x - i * 32,
              b = s.z - j * 32;
            if (c.id[0] !== 'c' || s.rough) continue;
            if (a > 6 && a < 26 && b > 0 && b < 2) n[0]++;
            if (b > 6 && b < 26 && a > 30 && a < 32) n[1]++;
            if (a > 6 && a < 26 && b > 30 && b < 32) n[2]++;
            if (b > 6 && b < 26 && a > 0 && a < 2) n[3]++;
          }
        return n;
      },
      make = (code) => {
        const r = W.make(p, code);
        assert(!r.error && !(r.bad && r.bad.length), r.error || r.bad);
        return r;
      },
      all = (n) => n.reduce((a, b) => a + b);
    W.touch(p, 400);
    W.step();
    const free = near();
    assert(all(free) > 0, 'nobody drives by');
    // a fence all around, its middle as far out as the game lets one put it
    const post = (a, b, w, d) => `{at:[${a},${b}],face:0,look:[[0,0,0,${w},1.2,${d},'#8a5a2b']]}`,
      ring = make(
        `({name:'Fence',things:{n:${post(0, -14.4, 28.6, 0.2)},s:${post(0, 14.4, 28.6, 0.2)},e:${post(14.4, 0, 0.2, 28.6)},w:${post(-14.4, 0, 0.2, 28.6)}}})`,
      );
    W.step();
    assert.deepEqual(near(), free, 'a fence on the edge of the yard changes the way of the cars');
    // a hut that stands out into the street on the side where most of them drive
    const side = free.indexOf(Math.max(...free)),
      at = [
        [0, -14.4],
        [14.4, 0],
        [0, 14.4],
        [-14.4, 0],
      ][side],
      hut = make(`({name:'Hut',things:{hut:${post(...at, 3, 3)}}})`);
    W.step();
    const now = near();
    assert(!now[side], `${now[side]} times a car goes through the hut`);
    const wide = B.ways.near(x, z, 90, 5).filter(([c]) => c.id[0] === 'c');
    assert(wide.length > 3, `only ${wide.length} cars are left around it`);
    assert(/STREET: .* on the (north|east|south|west)/.test(B.told(hut.move)), B.told(hut.move));
    assert(!/STREET/.test(B.told(ring.move)), B.told(ring.move));
    W.remove(hut.move.id);
    W.step();
    assert.deepEqual(near(), free, 'the cars do not come back');
    // walls of every kind and water: on the edges in the east and in the south they reach into the street
    assert(free[1] + free[2] > 0, 'nobody drives in the east and in the south');
    for (const k of ["wall:'light'", "wall:'stone'", 'moat:true']) {
      const r = make(`({name:'W',build:[{${k},from:[14,-3],to:[14,3]},{${k},from:[-3,14],to:[3,14]}]})`);
      W.step();
      const n = near();
      assert(!n[1] && !n[2], `cars go through ${k}`);
      assert(/STREET: .* on the east and south/.test(B.told(r.move)), `${k}: nobody is told`);
      W.remove(r.move.id);
      W.step();
    }
  });
  await test('roads: whoever makes a race over a wall or a hut hears where they stand, and so does whoever builds on the road of a race', () => {
    const W = new World({}),
      p = W.join({ name: 'Anna' }),
      make = (o) => {
        const r = W.make(p, '(' + JSON.stringify(o) + ')');
        assert(!r.error, r.error);
        return r.move;
      },
      road = [
        [-10, 0.3, 10, 3.4],
        [-11, 0.3, -2, 3.2],
        [-7, 0.3, -11, 3],
        [3, 0.3, -10, 3.4],
        [10, 0.3, -11, 3],
        [11, 0.3, -1, 3.2],
        [3, 0.3, 2, 3],
        [4, 0.3, 10, 3.4],
      ],
      race = (name) => make({ name, race: { name, ride: 'boat', road, laps: 2 } }),
      hut = { hut: { at: [-10, -1], look: [[0, 0, 0, 2, 2, 2, '#8a5a2b']] } };
    assert.equal(inWay(W, race('Free')), '');
    const wall = make({ name: 'Wall', build: [{ wall: 'light', from: [8, -5], to: [13, -5] }] }),
      [x, z] = W.home(p);
    assert(/^\nIN THE WAY of the race "Free".* a wall at /.test(inWay(W, wall)), inWay(W, wall));
    assert(/IN THE WAY of the race "Free".* #\d+ hut at /.test(inWay(W, make({ name: 'Hut', things: hut }))));
    assert.equal(inWay(W, make({ name: 'Aside', build: [{ wall: 'stone', from: [-3, -2], to: [-2, -2] }] })), '');
    const l = inWay(W, race('Second'));
    assert(/^ IN THE WAY/.test(l) && /hut at/.test(l) && /a wall at/.test(l), l);
    const near = [...l.matchAll(/ at (\d+),(\d+)/g)].every((m) => Math.hypot(m[1] - x, m[2] - z) < 20);
    assert(near, 'the places are not those of the world: ' + l);
  });
  await test('roads: no animal touches a wall or a thing with its nose or its tail, the one that a thing has brought neither, and nearly all of them walk', () => {
    const W = new World({}),
      B = (W.beings = new Beings(W, {})),
      plots = new Map(),
      seen = { all: 0, still: 0 };
    let seed = 7;
    const r = (a, b) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.round(a + (seed / 2147483648) * (b - a));
    };
    for (let n = 0; n < 60; n++) {
      const hedges = Array.from({ length: 5 }, () => {
          const [x, z, l] = [r(-13, 9), r(-13, 9), r(2, 6)];
          return { wall: 'hedge', from: [x, z], to: r(0, 1) ? [Math.min(13, x + l), z] : [x, Math.min(13, z + l)] };
        }),
        hut = { at: [r(-11, 11), r(-11, 11)], face: r(0, 60) / 10, look: [[0, 0, 0, 2.4, 2, 1.6, '#eeddcc']] },
        brings = ['dog', 'cat', 'hare'][n % 3],
        bowl = { at: [r(-9, 9), r(-9, 9)], brings, look: [[0, 0, 0, 0.8, 0.3, 0.8, '#c8553d']] },
        m = W.make(W.join({ name: 'P' + n }), JSON.stringify({ name: 'Y' + n, build: hedges, things: { bowl, hut } }));
      assert(!m.error, m.error);
    }
    for (const q of W.regs.values()) {
      const o = JSON.parse(W.plot(q, 0, new Set()));
      plots.set(q.px + ',' + q.pz, o);
      for (const [, way] of q.owner ? o.life : []) {
        seen.all++;
        if (way.length < 3) seen.still++;
      }
    }
    const l = through(plots, (n) => W.defs[n], B.kinds).hits;
    assert(!l.length, `${l.length}: ${l.slice(0, 4).join('; ')}`);
    assert(seen.all > 90 && seen.still < seen.all / 8, JSON.stringify(seen));
  });
}
// the world of the running server with all who live in it from the first day and what the checks have built there
async function server(test, o) {
  await test('roads: no car and no animal goes through anything that stands in the world of the first inhabitants', async () => {
    const r = await watch(o.base);
    assert(r.n.plots > 12 && r.n.cars > 12 && r.n.animals > 30, JSON.stringify(r.n));
    assert(!r.hits.length, r.hits.slice(0, 12).join('; '));
  });
}
module.exports = { pure, server };
