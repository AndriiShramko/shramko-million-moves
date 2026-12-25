// What a vehicle finds around it on a road, in a channel or in a tunnel of rings: floor, water, walls (docs/vehicles.md, "One way for all"). The road itself is a Ribbon
// (ribbon.js). The laws of the vehicles ask here and never know which road it is. Nobody can leave a road through its walls, so nobody ever gets stuck
import { waves } from './afloat.js';
import { ground } from './grounds.js';
import { GAP, LEFT, RIGHT } from './ribbon.js';

const HOME = 9.81,
  LEAD = 7, // slower than this, a wall turns a nose that looks into it along the road, so nobody gets stuck there
  RUB = 0.6; // a wall takes so much speed that nobody is quicker along it than by steering
const O = {},
  Q = {},
  E = { x: 0, y: 0, z: 0 },
  mix = (a, b, k) => a + (b - a) * k;
// the place of a vehicle on the road. on: which way, i, s, lat: where on it, the rest as Ribbon.find gives it
const WHERE = ['fl', 'hw', 'sl', 'k', 'tx', 'tz'];
const inside = (e, m) => e.i >= 0 && !e.end && Math.abs(e.lat) <= e.hw + m;

class Track {
  // K: { ways: the main road first, then the branches, place: { ground, pull, air, high: how high the waves are } }. way: what the vehicle needs, ground, water or space
  constructor(K, way) {
    this.K = K;
    const P = K.place || {};
    this.ground = P.ground || ground('');
    this.pull = P.pull || HOME;
    this.air = P.air === undefined ? 1 : P.air;
    this.high = P.high || 0;
    this.way = way;
  }
  // which road is here: the one of the last step, or another one whose floor is here
  find(c) {
    const { ways } = this.K,
      R = c.on || ways[0];
    let p = R.find(c.x, c.y, c.z, c.i, 9, O),
      on = R;
    this.other = null;
    if (c.i < 0 || p.i < 0) p = R.find(c.x, c.y, c.z, -1, 0, O);
    if (ways.length > 1 && (!inside(p, -1.2) || p.fl & (LEFT | RIGHT)))
      for (const W of ways) {
        if (W === R || c.x < W.x0 || c.x > W.x1 || c.z < W.z0 || c.z > W.z1) continue;
        const q = W.find(c.x, c.y, c.z, -1, 0, Q);
        if (!inside(q, 1.5) || Math.abs(c.y - q.y) >= 1.6) continue;
        if (inside(q, 0) && (!inside(p, 0) || Math.abs(q.lat) / q.hw < Math.abs(p.lat) / p.hw - 0.15)) {
          this.other = { on, i: p.i, s: p.s, lat: p.lat, hw: p.hw, tx: p.tx, tz: p.tz };
          p = Object.assign(O, q);
          on = W;
        } else this.other = { on: W, i: q.i, s: q.s, lat: q.lat, hw: q.hw, tx: q.tx, tz: q.tz };
      }
    c.on = on;
    c.i = p.i;
    c.s = p.s;
    c.lat = p.lat;
    for (const k of WHERE) c[k] = p[k];
    this.end = p.end;
    this.y = p.y;
    this.c = c;
    this.x = c.x;
    this.z = c.z;
  }
  // height and slope of a road at a place near the vehicle
  level(e, x, z, o) {
    const W = e.on,
      dx = x - this.x,
      dz = z - this.z,
      s = e.s + dx * e.tx + dz * e.tz;
    if (Math.abs(e.lat - dx * e.tz + dz * e.tx) > e.hw + 0.35) return false;
    let f = s / W.step;
    if (W.closed) f = ((f % W.n) + W.n) % W.n;
    else if (f < -2 || f > W.n + 1) return false;
    else f = Math.min(W.n - 1.001, Math.max(0, f));
    const i = Math.floor(f),
      j = W.closed ? (i + 1) % W.n : i + 1;
    if (W.fl[f - i < 0.5 ? i : j] & GAP) return false;
    o.y = mix(W.y[i], W.y[j], f - i);
    const sl = (W.y[j] - W.y[i]) / W.step,
      l = 1 / Math.sqrt(1 + sl * sl);
    o.nx = -sl * e.tx * l;
    o.ny = l;
    o.nz = -sl * e.tz * l;
    return true;
  }
  floor(x, y, z, o) {
    if (this.way !== 'ground') return false;
    if (!this.level(this.c, x, z, o) && !(this.other && this.level(this.other, x, z, o))) return false;
    if (y < o.y - 2.2) return false; // already under the bridge
    o.g = this.ground;
    return true;
  }
  sea(x, z, t, o) {
    if (this.way !== 'water') return false;
    if (!this.level(this.c, x, z, E) && !(this.other && this.level(this.other, x, z, E))) return false;
    waves(x, z, t, this.high, o);
    o.y += E.y;
    return true;
  }
  // a tunnel of rings leads whoever flies through it up and down
  lead(c) {
    return c.sl * Math.sign(c.tx * Math.sin(c.yaw) - c.tz * Math.cos(c.yaw) || 1);
  }
  // where two roads meet, the wall of the one is no wall inside the other
  beside(dx, dz) {
    const o = this.other;
    return !!o && Math.abs(o.lat - dx * o.tz + dz * o.tx) < o.hw;
  }
  // the corners of the body against the walls of the road, the ends of a way from here to there, and above and below against the rings
  walls(R, half) {
    const c = R.c,
      [w, , l] = half,
      e = c;
    this.find(c);
    const out = this.y;
    let push = 0,
      far = 0,
      near = 0;
    if (c.y > out - 2 - (this.way === 'space' ? c.hw : 0) && c.y < out + 4 + (this.way === 'space' ? c.hw : 0))
      for (let i = 0; i < 4; i++) {
        R.spot(i & 1 ? w : -w, R.P.cg, i & 2 ? l : -l, E);
        const dx = E.x - c.x,
          dz = E.z - c.z,
          lat = e.lat - dx * e.tz + dz * e.tx,
          side = Math.sign(lat),
          over = Math.abs(lat) - e.hw;
        if (over > -0.3) near = side;
        if (over > 0 && over < 3 && !(e.fl & (side > 0 ? RIGHT : LEFT)) && !this.end && !this.beside(dx, dz)) {
          // it rubs along the wall, that takes speed; it does not roll the vehicle over
          const into = R.hit(E.x, E.y, E.z, e.tz * side, 0, -e.tx * side, 0.12, 0),
            v = Math.hypot(c.vx, c.vz);
          if (into > 0 && v > 0.1) {
            const k = 1 - Math.min(0.5, (RUB * R.got) / v);
            c.vx *= k;
            c.vz *= k;
          }
          if (over * side > push * side || !push) push = over * side;
        }
        // the last wall of a way from here to there
        if (e.on === this.K.ways[0] && !e.on.closed) {
          const W = e.on,
            s = e.s + dx * e.tx + dz * e.tz,
            past = s < 0 ? s : s - (W.n - 1) * W.step;
          if ((s < 0 || past > 0) && (this.end || Math.abs(past) < 3)) {
            const k = -Math.sign(past);
            R.hit(E.x, E.y, E.z, e.tx * k, 0, e.tz * k, 0.1, 0.1);
            if (Math.abs(past) > Math.abs(far)) far = past;
          }
        }
      }
    if (near && Math.hypot(c.vx, c.vz) < LEAD) {
      const d = Math.atan2(R.bx * c.tz - R.bz * c.tx, -R.bx * c.tx - R.bz * c.tz);
      if (d * near > 0 || Math.abs(d) > 1.6) c.wy = Math.max(-1.5, Math.min(1.5, d * 3));
    }
    if (push || far) {
      R.gx += e.tz * push - e.tx * far;
      R.gz += -e.tx * push - e.tz * far;
    }
    if (this.way !== 'space') return;
    const m = c.hw * 0.6,
      d = c.y - this.y;
    if (Math.abs(d) > m) {
      R.gy -= d - Math.sign(d) * m;
      if (c.vy * d > 0) c.vy = c.sl * (c.vx * c.tx + c.vz * c.tz);
    }
  }
}

export { Track };
