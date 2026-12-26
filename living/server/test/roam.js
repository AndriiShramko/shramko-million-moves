// Checks of driving in the open: cars, boats and ships among walls, on steps, roofs and hills, on water and without it, in every gravity, with any hands
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  R = require('../../client/roam.js'),
  M = require('../../client/solid.js'),
  Rides = require('../../client/rides.js'),
  Track = require('../track.js'),
  { upright } = require('../../client/rigid.js');
const ALL = Object.keys(Rides.RIDES),
  ROLL = ['car', 'offroad', 'boat'],
  AIR = ['ship', 'submarine'],
  hyp = Math.hypot;
const box = (x, y, z, w, h, d, turn = 0) => ({
  x,
  y: y + h / 2,
  z,
  w: w / 2,
  h: h / 2,
  d: d / 2,
  c: Math.cos(turn),
  s: Math.sin(turn),
});
const land = (boxes = [], more = {}) => {
  const solid = new M.Space();
  solid.put(1, boxes);
  if (more.ground) solid.ground = more.ground;
  return { solid, ...more };
};
const go = (V, hands, sec, fps = 60, each) => {
    for (let i = 0; i < Math.round(sec * fps); i++) {
      V.step(typeof hands === 'function' ? hands(i / fps) : hands, 1 / fps);
      if (each) each(i / fps);
    }
    return V.at;
  },
  fast = (V) => hyp(...V.at.v);
// a chance that is the same every time
const dice = (n) => () => {
  n = (n * 1103515245 + 12345) % 2147483648;
  return n / 2147483648;
};
// a street with houses at every angle, low steps and roofs, for drives without a plan
function town(seed) {
  const r = dice(seed),
    l = [];
  for (let i = 0; i < 60; i++)
    l.push(
      box(
        20 + r() * 80,
        r() < 0.15 ? 2 + r() * 4 : 0,
        20 + r() * 80,
        0.4 + r() * 9,
        0.2 + r() * r() * 12,
        0.4 + r() * 9,
        r() * 6.28,
      ),
    );
  return l;
}

exports.pure = async (test) => {
  await test('roam: whatever drives, swims or flies fits through a gate of every height, a drone too low under a hanging one does not count', () => {
    for (const like of ALL)
      for (const size of [2.5, 3, 5])
        for (let y = size / 2; y < 7; y += 0.25) {
          const solid = new M.Space(),
            fly = AIR.includes(like);
          solid.put(
            1,
            Track.frame(y, size, 1, '2').map(([a, b, c, w, h, d]) => ({
              x: a,
              y: b + h / 2,
              z: c,
              w: w / 2,
              h: h / 2,
              d: d / 2,
              c: 1,
              s: 0,
            })),
          );
          const V = R.make(like, { solid });
          V.put(0, fly ? y - V.body.h / 2 : 0, 9, 0); // a ship aims at the middle, as a drone does
          for (let i = 0; i < 240 && V.at.z > -3; i++) V.step({ forward: 0.6 }, 1 / 60);
          assert(
            V.at.z < -3,
            `${like} is stuck at ${V.at.z.toFixed(1)} before a gate ${size} wide with its middle ${y} up`,
          );
        }
    const at = (y, h) => M.through({ x: 0, y, z: 0, size: 3, turn: 0 }, [0, h, 1], [0, h, -1], 0.15);
    assert(at(3, 0.3) > 0, 'a gate near the ground stands on it');
    assert.equal(at(5, 2), -1, 'under a hanging gate is not through it');
    assert.equal(at(3, 5), -1, 'over a gate is not through it');
  });
  await test('roam: every vehicle gets going, stops, goes back and turns to the side one steers', () => {
    for (const like of ALL) {
      const V = R.make(like, land());
      V.put(300, 0, 300, 90);
      go(V, { forward: 1 }, 6);
      const top = fast(V);
      assert(top > V.V.top * 0.8 && top <= V.most, `${like}: ${top.toFixed(1)} of ${V.V.top}`);
      // open earth is uneven: two metres to the side in a hundred, and that is all
      assert(
        V.at.x > 340 && Math.abs(V.at.z - 300) < (V.at.x - 300) * 0.02,
        `${like} does not go where its nose shows: ${V.at.z}`,
      );
      go(V, { forward: -1 }, 1.2);
      assert(fast(V) < top * 0.75, like + ' does not brake');
      go(V, { forward: -1 }, 6);
      assert(V.at.v[0] < -1, like + ' does not go back');
      const a = V.at.yaw;
      go(V, { forward: 1 }, 4);
      go(V, { forward: 1, turn: 1 }, 0.5);
      assert(V.at.yaw > a + 0.2, like + ' does not turn to the right');
    }
  });
  await test('roam: what its own program holds stands still in a moment whatever the hands do, and goes on when it is let go', () => {
    for (const like of ALL) {
      const V = R.make(like, land());
      V.put(300, 0, 300, 90);
      go(V, { forward: 1, lift: 1 }, 5);
      go(V, { forward: 1, strafe: 1, lift: 1, hold: 1 }, 2);
      const a = { ...V.at };
      go(V, { forward: 1, strafe: 1, lift: 1, hold: 1 }, 5);
      const far = hyp(V.at.x - a.x, V.at.y - a.y, V.at.z - a.z);
      assert(far < 0.6, `${like} drifts ${far.toFixed(2)} m at its anchor`);
      go(V, { forward: 1, hold: 0 }, 4);
      assert(fast(V) > V.V.top * 0.5, like + ' does not get going again');
    }
  });
  await test('roam: it drives alike on a slow and on a fast computer', () => {
    const P = land(town(3)),
      hands = (t) => ({
        forward: Math.sin(t * 0.7) > -0.6 ? 1 : -1,
        turn: Math.sin(t * 1.9),
        lift: Math.sin(t * 0.4) * 0.5,
        strafe: 0,
      });
    for (const like of ALL) {
      const l = [60, 30, 20].map((fps) => {
        const V = R.make(like, P);
        V.put(10, 0, 10, 130);
        for (let k = 0; k < 4; k++) go(V, hands(k * 0.5), 1, fps);
        return [V.at.x, V.at.y, V.at.z];
      });
      for (const p of l)
        assert(hyp(p[0] - l[0][0], p[1] - l[0][1], p[2] - l[0][2]) < 0.02, `${like}: ${JSON.stringify(l)}`);
    }
  });
  await test('roam: no drive ends inside a wall, under the ground or without a way out', () => {
    let hits = 0;
    for (let n = 0; n < 60; n++) {
      const like = ALL[n % 5],
        P = land(town(n + 1)),
        V = R.make(like, P),
        r = dice(n * 7 + 5);
      V.put(20 + r() * 80, 0, 20 + r() * 80, r() * 360);
      let h = {};
      const O = {};
      go(
        V,
        (t) => {
          if (Math.floor(t * 60) % 45 === 0)
            h = {
              forward: r() < 0.8 ? 1 : -1,
              turn: r() * 2 - 1,
              strafe: r() * 2 - 1,
              lift: r() * 2 - 1,
              slide: r() < 0.3 ? 1 : 0,
            };
          return h;
        },
        24,
        60,
        () => {
          const c = V.c;
          hits += V.hit > 2;
          assert([c.x, c.y, c.z, c.yaw, ...V.at.q, ...V.at.v].every(Number.isFinite), like + ': not a number');
          assert(c.y > (like === 'boat' ? -1 : -0.3), `${like} under the ground: ${c.y}`);
          if (!c.held)
            assert(
              AIR.includes(like)
                ? P.solid.dist(c.x, c.y + V.body.h / 2, c.z) > V.body.h * 0.3 // it is round at its edges
                : !P.solid.wall(c.x, c.z, V.body.r * 0.5, c.y + V.body.step + 0.05, c.y + V.body.h - 0.05, O),
              `${like} inside a wall, town ${n + 1}`,
            );
        },
      );
      // now it wants out: one of the four ways has to lead away from here
      let best = 0;
      for (const [forward, turn] of [
        [1, 0],
        [-1, 0],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const x = V.at.x,
          z = V.at.z;
        go(V, { forward, turn, lift: AIR.includes(like) ? 1 : 0 }, 2);
        best = Math.max(best, hyp(V.at.x - x, V.at.z - z));
      }
      assert(best > 1.5, `${like} is locked in, town ${n + 1}: ${best.toFixed(2)}`);
    }
    assert(hits > 40, 'the towns had no walls: ' + hits);
  });
  await test('roam: a low step is driven up, a wall is not, from a roof one falls down', () => {
    for (const like of ROLL) {
      const P = land([box(50, 0, 30, 12, 0.5, 12), box(50, 0, 0, 12, 4, 12)]),
        V = R.make(like, P);
      V.put(50, 0, 50, 0);
      let high = 0;
      go(V, { forward: 0.6 }, 9, 60, () => {
        high = Math.max(high, V.c.y);
      });
      assert(high > 0.45 && high < 1.3, `${like} went up to ${high}`);
      assert(V.at.z > 6 && V.at.z < 10.5, `${like} did not stop at the wall: ${V.at.z}`);
      assert.strictEqual(V.state, 'ok', 'before a wall one goes back by oneself');
      const from = V.at.z;
      go(V, { forward: -1 }, 2);
      assert(V.at.z > from + 3 && V.state === 'ok', `${like} does not get away from the wall`);
      V.put(50, 5, 0, 180);
      assert(Math.abs(V.at.y - 4) < 0.1, `${like} does not stand on the roof: ${V.at.y}`);
      let land1 = 0;
      go(V, { forward: 1 }, 3, 60, () => {
        land1 = Math.max(land1, V.land);
      });
      assert(V.at.y < 0.6 && land1 > 6, `${like} fell with ${land1}`);
    }
  });
  await test('roam: only who gets out neither forward nor back is stuck', () => {
    for (const like of ROLL) {
      const V = R.make(like, land([box(50, 0, 40, 30, 4, 12), box(50, 0, 60, 30, 4, 12)]));
      V.put(50, 0, 50, 0);
      go(V, { forward: 1 }, 6);
      assert.equal(V.state, 'ok', like + ' is thrown back from a wall');
      const S = land([box(50, 0, 46.2, 30, 4, 4), box(50, 0, 53.8, 30, 4, 4)]),
        U = R.make(like, S);
      U.put(50, 0, 50, 90);
      Object.assign(U.c, { x: 50, z: 50, yaw: 0, ...upright(0) });
      go(U, (t) => ({ forward: t % 1 < 0.5 ? 1 : -1 }), 5);
      assert.equal(U.state, 'stuck', `${like} between two walls: ${U.at.z}`);
      U.put(50, 0, 80, 0);
      assert.equal(U.state, 'ok');
    }
  });
  await test('roam: on hills wheels stay on the ground, up and down, also below the ground of home', () => {
    const ground = (x, z) => 9 * Math.sin(x / 13) * Math.cos(z / 13) - 3;
    for (const like of ROLL) {
      const V = R.make(like, land([], { ground })),
        r = dice(11);
      V.put(100, 0, 100, 40);
      let low = 0,
        high = 0,
        bent = 0,
        h = {};
      go(
        V,
        (t) => {
          if (Math.floor(t * 60) % 80 === 0) h = { forward: 1, turn: r() * 2 - 1 };
          return h;
        },
        40,
        60,
        () => {
          const d = V.c.y - ground(V.c.x, V.c.z);
          low = Math.min(low, d);
          if (!V.c.air) high = Math.max(high, d);
          bent = Math.max(bent, Math.abs(V.at.lean));
        },
      );
      assert(low > { car: -0.2, offroad: -0.4, boat: -1.2 }[like], `${like} is ${-low} m in the hill`);
      assert(high < (like === 'boat' ? 2.2 : 0.7), `${like} hangs ${high} m over the hill`);
      assert(bent > 0.2 && bent < 1.2, `${like} leans ${bent}`);
    }
    for (const like of AIR) {
      const V = R.make(like, land([], { ground }));
      V.put(100, 20, 100, 0);
      go(V, { forward: 1, lift: -1 }, 20, 60, () => assert(V.c.y > ground(V.c.x, V.c.z) - 0.01, like + ' in the hill'));
    }
  });
  await test('roam: a boat swims at the height of the water, and where there is none it brings its own along', () => {
    const water = (x) => (x < 100 ? 5 : null),
      dry = R.make('boat', land()),
      V = R.make('yacht', land([], { water }));
    assert.strictEqual(V.like, 'boat');
    dry.put(50, 0, 50, 0);
    go(dry, { forward: 1 }, 1);
    assert(dry.wave && Math.abs(dry.at.y) < 0.2, 'at ' + dry.at.y);
    V.put(50, 0, 50, 90);
    assert(Math.abs(V.at.y - 5) < 0.01 && !V.wave, 'at ' + V.at.y);
    go(V, { forward: 1 }, 2);
    assert(Math.abs(V.at.y - 5) < 0.6, 'at ' + V.at.y);
    go(V, { forward: 1 }, 6);
    assert(V.at.x > 110 && Math.abs(V.at.y) < 0.6 && V.wave, 'on dry land it stops being a boat');
    const slow = R.make('car', land([], { water })),
      free = R.make('car', land());
    for (const c of [slow, free]) {
      c.put(40, 0, 50, 0);
      go(c, { forward: 1 }, 3);
    }
    assert(fast(slow) < fast(free) * 0.75, 'a car does not feel the water');
    assert(slow.at.y < 0.01, 'a car swims');
  });
  await test('roam: gravity of the place holds for wheels, nobody falls faster than the server believes', () => {
    const fall = (gravity, h) => {
      const V = R.make('car', land([box(50, 0, 50, 6, h, 6)], { nature: { gravity } }));
      V.put(50, h + 1, 50, 0);
      let t0 = 0,
        t1 = 0,
        most = 0;
      go(V, { forward: 1 }, 40, 60, (t) => {
        if (V.c.air && !t0) t0 = t;
        if (t0 && !V.c.air && !t1) t1 = t;
        most = Math.max(most, hyp(...V.at.v));
      });
      assert(most <= V.most + 0.01, `falls with ${most}`);
      return t1 - t0;
    };
    const home = fall(9.81, 12),
      moon = fall(1.6, 12),
      big = fall(25, 12);
    assert(Math.abs(home - Math.sqrt(24 / 9.81)) < 0.15, 'home ' + home);
    assert(Math.abs(moon / home - Math.sqrt(9.81 / 1.6)) < 0.2, 'moon ' + moon);
    assert(big < home * 0.7, 'heavy ' + big);
    fall(25, 150);
    fall(NaN, 12);
  });
  await test('roam: the nature of a place is taken when one gets in, within its limits, and an engine hums in hertz', () => {
    const at = (nature) => land([], { nature });
    assert.notEqual(R.mark(at({ gravity: 1.62 })), R.mark(at(null)), 'another gravity makes it anew');
    assert.equal(
      R.mark(at({ gravity: 1e9 })),
      R.mark(at({ gravity: 25 })),
      'one function reads nature, with its limits',
    );
    const L = at({ gravity: 1.62 }),
      V = R.make('car', L);
    V.put(0, 0, 0, 0);
    L.nature.gravity = 25;
    V.c.y = 10;
    go(V, {}, 1);
    assert(V.at.y > 5, 'nothing changes while somebody drives: ' + V.at.y);
    for (const like of Object.keys(Rides.RIDES)) {
      const X = R.make({ like, top: 9, acc: 9 }, land());
      assert(X.sound > 30 && X.sound < 440 && X.most <= 75, like + ' ' + X.sound + ' ' + X.most);
      assert.equal(X.pays, false, 'free driving wins nothing');
    }
  });

  await test('roam: a ship and a submarine rise, sink and go sideways, and end at the lid and at the edge', () => {
    const size = { x0: 0, z0: 0, x1: 200, z1: 200, low: -50, high: 60 };
    for (const like of AIR) {
      const V = R.make(like, land([], { size }));
      V.put(100, 10, 100, 0);
      go(V, { lift: 1 }, 2);
      assert(V.at.y > 14, like + ' does not rise');
      const x = V.at.x;
      go(V, { strafe: 1 }, 2);
      assert(V.at.x > x + 6 && Math.abs(V.at.yaw) < 0.01, like + ' does not go sideways');
      go(V, { lift: 1 }, 30);
      assert(Math.abs(V.at.y - 60) < 0.01, like + ' above the lid');
      go(V, { forward: 1 }, 10);
      assert.equal(V.state, 'ok', like + ' is thrown back from the edge');
      go(V, { forward: 1, lift: -1 }, 30);
      assert(V.at.y > -0.01 && V.at.z >= V.body.r - 0.01, like + ' left the place');
    }
    // where the ground is open the deepest place is the end
    const D = R.make('submarine', land([], { size, ground: () => -400 }));
    D.put(100, 0, 100, 0);
    go(D, { lift: -1 }, 40);
    assert(Math.abs(D.at.y + 50) < 0.01, 'deeper than the place: ' + D.at.y);
    const U = R.make('ship', land());
    U.put(10, 10, 10, 0);
    go(U, { lift: 1 }, 60);
    assert(Math.abs(U.at.y - R.HIGH) < 0.01);
  });
  await test('roam: hands that are no numbers move nothing and break nothing', () => {
    for (const like of ALL) {
      const V = R.make(like, land(town(4)));
      V.put(10, 0, 10, 0);
      const x = V.at.x,
        z = V.at.z;
      for (const h of [
        {},
        { forward: NaN, turn: 'a', lift: null, strafe: Infinity, slide: {} },
        { forward: undefined },
      ])
        go(V, h, 1);
      assert(hyp(V.at.x - x, V.at.z - z) < 0.01, like + ' moves by itself');
      go(V, { forward: 1e9, turn: 0 }, 5);
      assert(fast(V) <= V.most);
      for (const dt of [NaN, -1, 1e9, undefined]) V.step({ forward: 1 }, dt);
      assert([V.at.x, V.at.y, V.at.z, ...V.at.q].every(Number.isFinite));
    }
  });
  await test('roam: a vehicle answers everything that the cockpit asks of one', () => {
    const file = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', ...p), 'utf8'),
      part = file('docs', 'cockpit.md')
        .split(/^## /m)
        .find((s) => /^2\. /.test(s)),
      asked = [...part.matchAll(/^\| ((?:`[^`]+`(?:, )?)+) \|/gm)].flatMap((m) =>
        [...m[1].matchAll(/`(\w+)/g)].map((n) => n[1]),
      ),
      may = [...part.matchAll(/^\| ((?:`[^`]+`(?:, )?)+) \|[^\n]*missing/gim)].flatMap((m) =>
        [...m[1].matchAll(/`(\w+)/g)].map((n) => n[1]),
      ),
      groups = file('living', 'client', 'pilot-list.js').split('const GROUPS = [')[1].split('\n];')[0];
    assert(asked.length > 10 && asked.includes('step') && asked.includes('look'), 'the table is not read: ' + asked);
    for (const ride of Object.keys(Rides.RIDES)) {
      const V = R.make(ride, { solid: new M.Space() });
      for (const n of asked)
        assert(
          (['make', 'mark'].includes(n) ? R : V)[n] !== undefined || may.includes(n),
          `${ride} does not answer "${n}"`,
        );
      assert.deepEqual(V.look, { ride, look: undefined, color: undefined });
      for (const g of V.fits)
        assert(new RegExp(`\\[\\s*'${g}',`).test(groups), 'the pilot has no such group of settings: ' + g);
    }
    const look = [[0, 0.4, 0, 1, 0.5, 2, '#c0392b']];
    assert.equal(R.make({ like: 'boat', look }).look.look, look);
  });

  await test('roam: numbers of a player stay inside the limits and what was squeezed is said', () => {
    const V = R.make(
        { like: 'boat', top: 9, grip: 0.8, wings: 3, acts: ['anchor', 'horn', 'third'], size: [2, 2, 7] },
        land(),
      ),
      usual = R.make('boat', land());
    assert.strictEqual(V.V.top, +(usual.V.top * 1.5).toFixed(3));
    assert(V.cut.join().includes('top') && V.odd.join() === 'wings', JSON.stringify([V.cut, V.odd]));
    assert.deepStrictEqual(V.acts, ['anchor', 'horn']);
    assert(V.body.l > usual.body.l && V.eye.back > usual.eye.back);
    assert.strictEqual(R.make({ like: 'teapot' }, land()), null);
    assert.strictEqual(R.make('drone', land()), null);
    const T = R.make({ like: 'car', size: [900, 900, 900] }, land());
    assert(T.body.r <= 5 && T.body.h <= 16, 'a car as big as a town');
  });
  await test('roam: what is built where somebody drives lets them out, and nobody gets in where there is no room', () => {
    for (const like of ALL) {
      const P = land(),
        V = R.make(like, P);
      V.put(50, 0, 50, 0);
      P.solid.put(2, [box(50, 0, 50, 8, 6, 8)]);
      let was = null;
      go(V, { forward: 1 }, 5, 60, () => {
        const c = V.c;
        if (was) assert(hyp(c.x - was[0], c.z - was[1]) < V.V.top / 60 + 0.9, like + ' is thrown out in one jump');
        was = [c.x, c.z];
      });
      assert(hyp(V.at.x - 50, V.at.z - 50) > 8, `${like} is walled in: ${V.at.x} ${V.at.y} ${V.at.z}`);
      const O = {};
      V.put(50, 0, 50, 0);
      assert(
        !P.solid.wall(V.at.x, V.at.z, V.body.r, V.at.y + V.body.step, V.at.y + V.body.h, O),
        like + ' stands in the house',
      );
    }
  });
};
