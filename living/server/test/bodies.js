// The laws by which vehicles move, against vehicles that were measured. Whose numbers these are: docs/vehicles.md. node test/run.js "bodies:" runs these checks alone.
// Whoever writes another law, or changes one, sees here at once whether it is still a car or a boat
'use strict';
const assert = require('assert'),
  C = '../../client/',
  B = require(C + 'bodies.js'),
  { GROUNDS } = require(C + 'grounds.js'),
  KART = require(C + 'karting.js'),
  Rides = require(C + 'rides.js'),
  W = require(C + 'ribbon.js'),
  { driver, GOOD } = require('./driver.js'),
  { plan, waves } = require(C + 'afloat.js');
const DT = 1 / 120,
  MPH = 0.44704,
  G = 9.81,
  { abs, atan, atan2, asin, cos, hypot, max, min, PI, pow, sin, sqrt } = Math,
  still = { gas: 0, brake: 0, steer: 0, slide: 0, lift: 0, side: 0 },
  U = (o) => ({ ...still, ...o }),
  speed = (c) => hypot(c.vx, c.vz),
  up = (c) => 1 - 2 * (c.q1 * c.q1 + c.q3 * c.q3),
  nose = (c) => asin(-2 * (c.q2 * c.q3 - c.q0 * c.q1)),
  turn = (a) => atan2(sin(a), cos(a));
const flat = (ground = GROUNDS.asphalt, more = {}) => ({
  pull: G,
  air: 1,
  floor(x, y, z, o) {
    o.y = o.nx = o.nz = 0;
    o.ny = 1;
    o.g = ground;
    return true;
  },
  sea: (x, z, t, o) => ((o.y = o.v = 0), true),
  walls() {},
  lead: () => 0,
  ...more,
});
const water = (high) =>
  flat(GROUNDS.asphalt, { floor: () => false, sea: (x, z, t, o) => (waves(x, z, t, high, o), true) });
// drives V with the hands u for T seconds or until stop says so; gives the vehicle and the time
function drive(V, A, u, T, stop, v = 0) {
  const c = B.law(V).stand(V, { x: 0, y: 0, z: 0, yaw: 0, v });
  let t = 0;
  while (t < T && !(stop && stop(c, t))) {
    B.law(V).step(c, typeof u === 'function' ? u(c, t) : u, DT, V, A);
    t += DT;
  }
  return { c, t };
}
const near = (what, is, want, share) =>
  assert(abs(is - want) <= want * share, `${what}: ${is.toFixed(2)}, and ${want} was measured`);
const dice = (n) => () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;

// ---------- the vehicles that were measured, in the numbers of rides.js ----------
const LIKE = (like, more) => ({ ...Rides.RIDES[like], ...more });
const COROLLA = {
  law: 'wheels',
  way: 'ground',
  size: [1.776, 1.455, 4.65],
  mass: 1421,
  base: 2.7,
  track: 1.53,
  front: 0.6,
  high: 0.55,
  clear: 0.15,
  travel: 0.1,
  spring: 1.4,
  damp: 0.35,
  power: 98400,
  top: 49.6,
  gears: 0,
  low: 9,
  back: 8,
  shift: 0,
  drive: 1,
  brake: 9.5,
  lock: 0.62,
  grip: 1.03,
  bite: 0,
  slip: [0.12, 0.12, 0.1],
  spin: 22,
  drag: 0.65,
  help: true,
};
const KZ = {
  ...COROLLA,
  size: [1.4, 0.7, 1.9],
  mass: 175,
  base: 1.05,
  track: 1.15,
  front: 0.43,
  high: 0.25,
  clear: 0.04,
  travel: 0.04,
  spring: 4,
  damp: 0.5,
  power: 34000,
  top: 44,
  gears: 6,
  low: 14,
  back: 4,
  shift: 0.05,
  drive: 0,
  brake: 16,
  lock: 0.5,
  grip: 1.9,
  slip: [0.11, 0.11, 0.09],
  spin: 4,
  drag: 0.6,
};
const HULL = {
  law: 'hull',
  way: 'water',
  prop: 0.1,
  nose: 0.07,
  back: 4,
  lock: 0.55,
  keel: 1,
  rudder: 1,
  skin: 1,
  wheel: 0.17,
  help: true,
};
const ZODIAC = {
  ...HULL,
  size: [2.5, 1.1, 5.5],
  mass: 1036,
  beam: 1.9,
  vee: 0.38,
  high: 0.3,
  aft: 0.2,
  power: 85800,
  top: 24,
  drag: 1.3,
};
const TRACKER = {
  ...HULL,
  size: [2.3, 0.9, 5],
  mass: 900,
  beam: 1.75,
  vee: 0.2,
  high: 0.3,
  aft: 0.2,
  power: 85800,
  top: 22,
  drag: 1.2,
};
const CAT = {
  ...HULL,
  size: [1.8, 0.75, 3.8],
  mass: 325,
  beam: 1.45,
  vee: 0.22,
  high: 0.15,
  aft: 0.2,
  nose: 0.08,
  power: 37300,
  prop: 0.45,
  wheel: 0.13,
  top: 28,
  lock: 0.6,
  skin: 0.45,
  drag: 0.4,
};

// the fastest round on a circle of the radius r, in g
function skidpad(V, r) {
  const c = B.law(V).stand(V, { x: 0, y: 0, z: 0, yaw: 0, v: 8 }),
    A = flat();
  let best = 0,
    held = 0;
  for (let t = 0; t < 60; t += DT) {
    const d = hypot(c.x - r, c.z),
      off = turn(atan2(c.vx, -c.vz) - atan2(c.z, c.x - r) - PI),
      v = speed(c),
      steer = (atan(V.base / r) / V.lock) * 1.5 + 0.25 * (d - r) - 2 * off;
    B.law(V).step(
      c,
      U({ gas: min(1, max(0, (8 + 0.4 * t - v) * 1.5 + 0.2)), steer: max(-1, min(1, steer)) }),
      DT,
      V,
      A,
    );
    held = abs(d - r) < 1 ? held + DT : 0;
    if (held > 2) best = max(best, (v * v) / d / G);
    if (d > r + 5) break;
  }
  return best;
}
// from one kerb to the other with the wheel turned all the way
function circle(V) {
  let wide = 0;
  drive(
    V,
    flat(),
    (c) => U({ steer: 1, gas: speed(c) < 2 ? 0.15 : 0 }),
    40,
    (c) => ((wide = max(wide, c.x)), c.yaw < 0),
    2,
  );
  return wide + V.track / 2;
}
const from = (V, u, v, A = flat()) => abs(drive(V, A, u, 60, (c) => speed(c) < 0.15, v).c.z),
  until = (V, mph, A = flat()) => drive(V, A, U({ gas: 1 }), 60, (c) => speed(c) >= mph * MPH).t;

module.exports = {
  drive,
  flat,
  async pure(test) {
    await test('bodies: a car with the numbers of a Corolla pulls, stops, holds and turns like the one of the magazine', () => {
      near('0 to 60 mph, seconds', until(COROLLA, 60), 9.5, 0.12);
      near('0 to 100 mph, seconds', until(COROLLA, 100), 29.7, 0.12);
      near('70 mph to 0, metres', from(COROLLA, U({ brake: 1 }), 70 * MPH), 55.8, 0.08);
      near('round a circle of 300 feet, g', skidpad(COROLLA, 45.72), 0.82, 0.06);
      near('the turning circle, metres', circle(COROLLA), 10.85, 0.16);
      near('a racing kart, 0 to 60 mph, seconds', until(KZ, 60), 4, 0.1);
    });

    await test('bodies: gravel, snow and ice make the way to stop as much longer as it is on real roads', () => {
      const stop = (g) => from(COROLLA, U({ brake: 1 }), 50 / 3.6, flat(GROUNDS[g])),
        dry = stop('asphalt');
      near('gravel, times', stop('gravel') / dry, 1.5, 0.25);
      near('snow, times', stop('snow') / dry, 4.5, 0.25);
      near('ice, times', stop('ice') / dry, 9, 0.25);
    });

    await test('bodies: a car slides because its tyres let go: without help it spins round, with help hands catch it', () => {
      const angle = (c) => abs(turn(atan2(c.vx, -c.vz) - c.yaw));
      for (const like of ['car', 'offroad'])
        for (const help of [true, false]) {
          const V = { ...Rides.RIDES[like], help };
          let far = 0;
          // a turn of the wheel and a pull at the hand brake, then gas and steering against the slide
          const { c } = drive(
            V,
            flat(),
            (c, t) => {
              far = max(far, angle(c));
              const a = turn(atan2(c.vx, -c.vz) - c.yaw);
              return t < 0.7
                ? U({ gas: 1, steer: 1, slide: t > 0.2 ? 1 : 0 })
                : U({ gas: 1, steer: max(-1, min(1, (a + 0.08) / V.lock)) });
            },
            4,
            null,
            14,
          );
          if (help) {
            assert(far > 0.35 && far < 1, `${like}: with help it slides at ${far.toFixed(2)} rad`);
            assert(speed(c) > 14, `${like}: the slide cost all speed, ${speed(c).toFixed(1)} m/s are left`);
          } else assert(far > 1, `${like}: without help it only slides at ${far.toFixed(2)} rad`);
          assert(angle(c) < 0.25, `${like}: it still slides after four seconds`);
        }
    });

    await test('bodies: boats get up on the water in the time and to the speed of boats that were tried out', () => {
      const run = (V, mph) => until(V, mph, water(0)),
        top = (V) => speed(drive(V, water(0), U({ gas: 1 }), 30).c) / MPH;
      near('Zodiac Open 5.5, 0 to 30 mph, seconds', run(ZODIAC, 30), 10.2, 0.3);
      near('Zodiac Open 5.5, mph', top(ZODIAC), 46.5, 0.12);
      near('Tracker V-165, 0 to 30 mph, seconds', run(TRACKER, 30), 9.2, 0.3);
      near('Tracker V-165, mph', top(TRACKER), 42.7, 0.12);
      assert(top(CAT) > 55, `a ThunderCat goes over 60 mph, this one ${top(CAT).toFixed(0)}`);
    });

    await test('bodies: at speed the water carries a hull as much as the formula of Savitsky says', () => {
      for (const [name, V] of [
        ['Zodiac', ZODIAC],
        ['Tracker', TRACKER],
      ]) {
        const { c } = drive(V, water(0), U({ gas: 1 }), 30),
          v = speed(c),
          t = nose(c),
          P = plan(V),
          // how long it lies in the water: from the stern to where its keel comes out, less at the sides
          deep = P.deep - c.y + (V.size[2] / 2) * sin(t),
          keel = min(V.size[2], deep / Math.tan(t)),
          side = max(0, (deep - ((V.beam / 2) * Math.tan(V.vee) * 2) / PI) / Math.tan(t)),
          L = (keel + side) / 2 / V.beam,
          Cv = v / sqrt(G * V.beam),
          C0 = pow((t * 180) / PI, 1.1) * (0.012 * sqrt(L) + (0.0055 * pow(L, 2.5)) / (Cv * Cv)),
          Cb = C0 - 0.0065 * ((V.vee * 180) / PI) * pow(C0, 0.6),
          lift = 0.5 * 1000 * v * v * V.beam * V.beam * Cb;
        near(`${name}: the lift of the formula against its weight`, lift / (V.mass * G), 1, 0.25);
      }
    });

    await test('bodies: no hands lift a car off the ground or a boat off the water, and in the air there is only falling', () => {
      for (const like of ['car', 'offroad', 'boat']) {
        const V = Rides.RIDES[like],
          A = V.way === 'water' ? water(0) : flat(),
          r = dice(5);
        let hands = U({}),
          high = 0,
          n = 0;
        drive(
          V,
          A,
          (c) => {
            high = max(high, c.y);
            if (n++ % 50 === 0)
              hands = U({
                gas: r() > 0.3 ? 1 : 0,
                brake: r() > 0.7 ? 1 : 0,
                steer: r() * 2 - 1,
                slide: +(r() > 0.7),
                lift: 1,
                side: 1,
              });
            return hands;
          },
          60,
        );
        // a hull that planes rides higher than it lies, and a wheel may lift a hand's breadth in a bend
        assert(high < 0.45, `${like}: it got ${high.toFixed(2)} m up`);
        const fall = (u) => {
          const c = B.law(V).stand(V, { x: 0, y: 40, z: 0, yaw: 0, v: 15 });
          for (let i = 0; i < 180; i++) B.law(V).step(c, u, DT, V, A);
          return c;
        };
        for (const u of [U({}), U({ gas: 1, lift: 1, steer: 1 }), U({ brake: 1, lift: 1, slide: 1 })])
          assert(abs(fall(u).y - (40 - (G * 1.5 * 1.5) / 2)) < 0.4, `${like}: it fell to ${fall(u).y.toFixed(2)} m`);
      }
    });

    await test('bodies: two equal vehicles with the same hands stay equal, whoever drives between them', () => {
      for (const like of Object.keys(Rides.RIDES)) {
        const V = Rides.RIDES[like],
          L = B.law(V),
          other = Rides.RIDES[like === 'car' ? 'offroad' : 'car'],
          A = V.way === 'water' ? water(0.1) : flat(),
          put = (Q, x) => B.law(Q).stand(Q, { x, y: 0.2, z: 0, yaw: 0.3, v: 5 }),
          a = put(V, 0),
          b = put(V, 0),
          w = put(other, 9),
          r = dice(3);
        for (let i = 0; i < 2400; i++) {
          const u = U({ gas: +(r() > 0.2), steer: sin(i / 40), slide: +(i % 500 < 60), lift: cos(i / 90) });
          L.step(a, u, DT, V, A);
          B.law(other).step(w, U({ gas: 1, steer: 0.5 }), DT, other, flat(GROUNDS.sand));
          L.step(b, u, DT, V, A);
        }
        assert.deepStrictEqual(a, b, like);
      }
    });

    await test('bodies: no step makes speed out of nothing, over all floors, edges and walls of the big track', () => {
      const V = KART.road().V;
      for (const how of [
        { nerve: 0.95, cut: 20, gain: 1.1, look: 4, far: 0.25 },
        { nerve: 0.8, gain: 1.4, far: 0.2 },
      ]) {
        const K = KART.road(),
          a = W.stand(K, 0),
          hand = driver(K, V, how),
          all = (c) => (c.vx * c.vx + c.vy * c.vy + c.vz * c.vz) / 2 + G * c.y;
        let last = all(a.c);
        for (let i = 0; i < 120 * 60; i++) {
          const fell = W.step(K, a, W.keys(W.press(hand(a.c), V)), KART.deep),
            now = all(a.c);
          // the engine gives at most power / mass, that is less than 2 in one step
          assert(
            fell || now - last < 25,
            `at ${a.c.s.toFixed(0)} m: ${(now - last).toFixed(0)} J for every kg in one step`,
          );
          last = now;
        }
      }
    });

    await test('bodies: whatever numbers an AI writes inside the limits, it drives, stops, keeps upright and gets up again', () => {
      // wild hands for half a minute, then none. Gives how far it came, how long it lay on its side and how it stands in the end
      const wild = (V, name) => {
        const A = V.way === 'water' ? water(0.05) : flat(),
          r = dice(7),
          c = B.law(V).stand(V, { x: 0, y: 0, z: 0, yaw: 0, v: 0 });
        let hands = U({}),
          far = 0,
          lay = 0,
          rush = 0;
        for (let i = 0; i < 120 * 40; i++) {
          if (i % 60 === 0)
            hands = U({ gas: +(r() > 0.25), brake: +(r() > 0.8), steer: r() > 0.5 ? 1 : -1, slide: +(r() > 0.8) });
          if (i === 120 * 30) rush = speed(c);
          if (i >= 120 * 30) hands = U({ hold: true });
          B.law(V).step(c, hands, DT, V, A);
          far += speed(c) * DT;
          lay += up(c) < 0.2 ? DT : 0;
        }
        for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'q0', 'q1', 'q2', 'q3'])
          assert(Number.isFinite(c[k]), `${name}: ${k} is no number`);
        assert(up(c) > 0.7, `${name}: it does not get up, ${up(c).toFixed(2)}`);
        assert(
          speed(c) < max(V.law === 'hull' ? 8 : 4, rush / 2),
          `${name}: it does not stop, ${speed(c).toFixed(1)} m/s`,
        );
        return { far, lay };
      };
      for (const like of Object.keys(Rides.RIDES)) {
        const D = Rides.DIALS[Rides.RIDES[like].law],
          all = Object.keys(D).filter((k) => k !== 'speed');
        for (const k of all)
          for (const e of [1, 2]) {
            const { far, lay } = wild(Rides.tune({ like, [k]: D[k][e] }).V, `${like} with ${k} ${D[k][e]}`);
            assert(far > 40, `${like} with ${k} ${D[k][e]}: it came only ${far.toFixed(0)} m`);
            assert(lay < 3, `${like} with ${k} ${D[k][e]}: it lay on its side for ${lay.toFixed(1)} of 30 seconds`);
          }
        const r = dice(3);
        for (let i = 0; i < 12; i++) {
          const o = Object.fromEntries(all.map((k) => [k, D[k][r() > 0.5 ? 1 : 2]])),
            { lay } = wild(Rides.tune({ like, ...o }).V, `${like} ${JSON.stringify(o)}`);
          assert(lay < 12, `${like} ${JSON.stringify(o)}: it lay on its side for ${lay.toFixed(1)} of 30 seconds`);
        }
      }
    });

    await test('bodies: along the wall it is slower than round the bend, and only gas comes round all the same', () => {
      const lap = (how) => {
        const K = KART.road(),
          a = W.stand(K, 0),
          hand = how ? driver(K, K.V, how) : () => U({ gas: 1 });
        let i = 0;
        for (; i < 120 * 200 && a.g.top < K.main.len; i++) W.step(K, a, W.keys(W.press(hand(a.c), K.V)), KART.deep);
        return i / 120;
      };
      const good = lap(GOOD),
        wall = lap(null);
      assert(wall < 150, `only gas: ${wall.toFixed(0)} s`);
      assert(wall > good * 1.3, `only gas ${wall.toFixed(0)} s, a good driver ${good.toFixed(0)} s`);
    });

    await test('bodies: a boat stays upright on calm water and on waves whatever the hands do, and one that lies on its side comes up again', () => {
      const V = Rides.RIDES.boat;
      for (const [high, slide] of [
        [0, 0],
        [0, 1],
        [0.05, 0],
      ])
        for (const seed of [1, 2, 3]) {
          const r = dice(seed * 7919);
          let steer = 0,
            low = 1,
            n = 0;
          drive(
            V,
            water(high),
            (c) => {
              low = min(low, up(c));
              if (n++ % 160 === 0) steer = r() > 0.5 ? 1 : -1;
              return U({ gas: 1, steer, slide });
            },
            30,
            null,
            3,
          );
          assert(low > 0.5, `waves of ${high} m, slide ${slide}: it leant to ${low.toFixed(2)}`);
        }
      const c = B.law(V).stand(V, { x: 0, y: 0, z: 0, yaw: 0, v: 0 });
      Object.assign(c, { q0: 0, q1: 0, q2: 0, q3: 1 });
      for (let i = 0; i < 120 * 6; i++) B.law(V).step(c, U({}), DT, V, water(0));
      assert(up(c) > 0.9, `it lies there, ${up(c).toFixed(2)}`);
    });
  },
};
