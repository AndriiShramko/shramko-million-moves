// A car that somebody sees while its street is built over. The cars of a block then take other ways at once (streets.js), but nothing may be gone before the eyes of
// a person: the old car drives on, stops before what stands there now, turns round and drives away. It is over as soon as nobody sees it.
import { LANE } from './streets.js';

const AHEAD = 2.6, // so many seconds it looks ahead
  GAP = 0.45, // and so many are left between it and what stands there
  FAST = 4.6,
  BACK = 0.9, // so far it gets away from the obstacle while it turns
  WAIT = 90000, // so long no new car of this block comes into the picture
  { PI, sin, cos, min, max, round } = Math,
  ease = (u) => u * u * (3 - 2 * u),
  block = (c) => c.id.split(':').slice(0, 3).join(':');

// One look at the car v of the page, dt after the last one. t: the time of the world, dust: show.js: a wall that comes down right on it takes it away in a cloud
function leave(W, v, t, dt, dust) {
  const c = v.c,
    o = v.lost,
    { l, w } = o;
  if (o.T === undefined) Object.assign(o, { T: t - dt, rate: 1, d: 0 });
  if (!o.back) {
    let free = 0;
    while (free < AHEAD && !W.built(W.base(c, o.T + free), l, w)) free += 0.1;
    if (!free) {
      const s = W.base(c, o.T);
      if (!o.end) dust(s.x, 0.6, s.z, '#c9b48a', 14, 1.4, 2.4, 5);
      o.end = 1;
      return s;
    }
    const want = free < AHEAD ? min(1, max(0, (free - GAP) / 1.3)) : 1;
    o.rate = want < o.rate ? max(want, o.rate - dt * 3) : min(want, o.rate + dt);
    if (W.built(W.base(c, o.T + o.rate * dt), l, w)) o.rate = 0;
    o.T += o.rate * dt;
    const s = W.base(c, o.T);
    if (o.rate > 0.1) return s;
    // it stands. The road that it is on, in a bend the nearer one, and the lane beyond its middle, which leads back
    const a = round(s.a / (PI / 2)) * (PI / 2),
      along = Math.abs(sin(a)) > 0.5,
      over = (v) => 2 * round(v / 32) * 32 - v,
      lane = (v) => round(v / 32) * 32 + Math.sign(over(v) - round(v / 32) * 32) * LANE;
    o.back = {
      u: 0,
      v: 0,
      from: s,
      x: along ? s.x - sin(a) * BACK : lane(s.x),
      z: along ? lane(s.z) : s.z - cos(a) * BACK,
      a: a + PI,
      turn: (((a + PI - s.a) % (2 * PI)) + 2 * PI) % (2 * PI),
    };
  }
  const b = o.back,
    s = Object.assign({}, b.from, { v: 0, y: 0, act: 'drive' });
  if (b.u < 1) {
    // no room to turn: it stays where it is until nobody looks
    if (!b.u && W.built(b, l, w)) return s;
    b.u = min(1, b.u + dt / 2.4);
    const e = ease(b.u);
    s.x += (b.x - s.x) * e;
    s.z += (b.z - s.z) * e;
    s.a += b.turn * e;
    s.v = 1;
    s.d += o.d += dt * 1.2;
    return s;
  }
  const on = { x: b.x + sin(b.a) * 2.5, z: b.z + cos(b.a) * 2.5, a: b.a };
  b.v = W.built(on, l, w) ? max(0, b.v - dt * 6) : min(FAST, b.v + dt * 2);
  b.x += sin(b.a) * b.v * dt;
  b.z += cos(b.a) * b.v * dt;
  o.d += b.v * dt;
  return Object.assign(s, { x: b.x, z: b.z, a: b.a, v: b.v > 0.1 ? 1 : 0, d: s.d + o.d });
}
// what the page remembers of it: in which blocks the ways have just changed
function detours() {
  const blocks = new Map();
  return {
    // v: a car of the page that the world does not know any more
    lost(v, now) {
      if (!v.lost) {
        const most = (f) => max(...v.K.look.map(f));
        v.lost = { l: most((b) => Math.abs(b[2]) + b[5] / 2), w: most((b) => Math.abs(b[0]) + b[3] / 2) };
      }
      blocks.set(block(v.c), now + WAIT);
    },
    // may this new car come now? In a changed block only where nobody sees it
    may: (c, seen, now) => c.id[0] !== 'c' || !seen || !(blocks.get(block(c)) > now),
  };
}
export { detours, leave };
