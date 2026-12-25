// A road through the air: a line of places with a width, any number of floors up and down, and how a car drives on it.
// The page and the server read the same file: the page drives and draws, the server knows from it what is possible and what is not.
// How a vehicle moves on it is not here: that is its law (bodies.js), and what it finds around it on a road is track.js
import { law, trial } from './bodies.js';
import { yaw as heading } from './rigid.js';
import { Track } from './track.js';

const TAU = Math.PI * 2,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  mix = (a, b, k) => a + (b - a) * k;
// what a piece of the road is. TUNNEL: a roof over it. GAP: no floor, one jumps. LEFT, RIGHT: no wall on that side. CUT: earth is dug away over it, no roof.
// CROSS: the road meets itself here, its walls are only not drawn
const TUNNEL = 1,
  GAP = 2,
  LEFT = 4,
  RIGHT = 8,
  CUT = 16,
  CROSS = 32;

// ---------- the road ----------
// pts: [x, y, z, half the width, flags], in the order in which one drives. A closed road is a lap, an open one is a branch or a way from here to there.
// It is kept as one sample a metre: the place, the way ahead, the slope, the bend (to the right is above zero)
class Ribbon {
  constructor(pts, closed, o = {}) {
    this.closed = !!closed;
    const raw = this.line(pts),
      len = raw.len,
      n = Math.max(4, Math.round(len));
    this.n = n;
    this.len = len;
    this.step = len / (closed ? n : n - 1);
    for (const k of ['x', 'y', 'z', 'hw', 'tx', 'tz', 'sl', 'k']) this[k] = new Float64Array(n);
    this.fl = new Uint8Array(n);
    let j = 0;
    const P = raw.l;
    for (let i = 0; i < n; i++) {
      const s = i * this.step;
      while (j < P.length - 2 && P[j + 1][5] < s) j++;
      const a = P[j],
        b = P[j + 1],
        k = clamp((s - a[5]) / Math.max(1e-9, b[5] - a[5]), 0, 1);
      this.x[i] = mix(a[0], b[0], k);
      this.y[i] = mix(a[1], b[1], k);
      this.z[i] = mix(a[2], b[2], k);
      this.hw[i] = mix(a[3], b[3], k);
      this.fl[i] = a[4];
    }
    this.soft(this.x, 3, false);
    this.soft(this.z, 3, false);
    this.soft(this.y, o.soft === undefined ? 5 : o.soft, true);
    this.look();
    this.x0 = Math.min(...this.x) - 8;
    this.x1 = Math.max(...this.x) + 8;
    this.z0 = Math.min(...this.z) - 8;
    this.z1 = Math.max(...this.z) + 8;
    this.y0 = Math.min(...this.y);
    this.y1 = Math.max(...this.y);
  }
  // a smooth line through all points, in short pieces, with the way so far (counted flat: how high one climbs does not count)
  line(pts) {
    const m = pts.length,
      at = (i) => (this.closed ? pts[((i % m) + m) % m] : pts[clamp(i, 0, m - 1)]),
      l = [],
      e = this.closed ? m : m - 1;
    let len = 0,
      last = null;
    const put = (p) => {
      if (last) len += Math.hypot(p[0] - last[0], p[2] - last[2]);
      p[5] = len;
      l.push(p);
      last = p;
    };
    for (let i = 0; i < e; i++) {
      const a = at(i - 1),
        b = at(i),
        c = at(i + 1),
        d = at(i + 2),
        D = (p, q) => Math.max(1e-4, Math.sqrt(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))),
        t1 = D(a, b),
        t2 = D(b, c),
        t3 = D(c, d),
        q = Math.max(2, Math.ceil((t2 * t2) / 0.5));
      for (let s = 0; s < q; s++) {
        const u = s / q,
          p = [0, 0, 0, 0, b[4] || 0, 0];
        for (const v of [0, 2]) {
          const m1 =
              i || this.closed ? c[v] - b[v] + t2 * ((b[v] - a[v]) / t1 - (c[v] - a[v]) / (t1 + t2)) : c[v] - b[v],
            m2 =
              i < e - 1 || this.closed
                ? c[v] - b[v] + t2 * ((d[v] - c[v]) / t3 - (d[v] - b[v]) / (t2 + t3))
                : c[v] - b[v];
          p[v] =
            (2 * b[v] - 2 * c[v] + m1 + m2) * u * u * u + (-3 * b[v] + 3 * c[v] - 2 * m1 - m2) * u * u + m1 * u + b[v];
        }
        p[1] = mix(b[1], c[1], u);
        p[3] = mix(b[3], c[3], u);
        put(p);
      }
    }
    const z = at(this.closed ? 0 : m - 1).slice(0, 5);
    z[4] = z[4] || 0;
    put(z);
    return { l, len };
  }
  // no sharp edge where a slope begins; the lip of a jump stays as it is (cut: never across a gap)
  soft(a, r, cut) {
    const n = this.n,
      c = Float64Array.from(a),
      hole = (i) => cut && !!(this.fl[i] & GAP);
    for (let i = 0; i < n; i++) {
      if (hole(i)) continue;
      let R = r;
      for (let d = 1; d <= R; d++)
        for (const s of [-1, 1]) {
          const j = i + d * s;
          if (!this.closed && (j < 0 || j >= n)) {
            R = d - 1;
            break;
          }
          if (hole(((j % n) + n) % n)) {
            R = d - 1;
            break;
          }
        }
      let m = c[i],
        w = 1;
      for (let d = 1; d <= R; d++) {
        m += c[(i + d) % n] + c[(i - d + n) % n];
        w += 2;
      }
      a[i] = m / w;
    }
  }
  look() {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const [a, b] = this.sides(i),
        dx = this.x[b] - this.x[a],
        dz = this.z[b] - this.z[a],
        l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l;
      this.tz[i] = dz / l;
      const g = this.fl[i] & GAP,
        A = !g && this.fl[a] & GAP ? i : a,
        B = !g && this.fl[b] & GAP ? i : b;
      this.sl[i] =
        A === B ? 0 : (this.y[B] - this.y[A]) / Math.max(0.2, Math.hypot(this.x[B] - this.x[A], this.z[B] - this.z[A]));
    }
    for (let i = 0; i < n; i++) {
      const [a, b] = this.sides(i, 2),
        t = Math.atan2(
          this.tx[a] * this.tz[b] - this.tz[a] * this.tx[b],
          this.tx[a] * this.tx[b] + this.tz[a] * this.tz[b],
        );
      this.k[i] = t / Math.max(0.5, this.gap(a, b));
    }
  }
  sides(i, d = 1) {
    const n = this.n;
    return this.closed ? [(i - d + n) % n, (i + d) % n] : [Math.max(0, i - d), Math.min(n - 1, i + d)];
  }
  gap(a, b) {
    let d = b - a;
    if (this.closed && d < 0) d += this.n;
    return d * this.step;
  }
  // Where on the road is this place? Looked for only near the sample `from` (win metres before and after it; without `from` everywhere). o gets: i the sample, s the
  // way from the start, lat how far to the right of the middle, y the floor there, d how far from the middle of the road in the air
  find(x, y, z, from, win, o) {
    const n = this.n,
      all = from === undefined || from < 0 || win * 2 >= this.len,
      w = all ? 0 : Math.ceil(win / this.step);
    let bi = -1,
      bd = 1e18;
    const see = (i) => {
      const dx = x - this.x[i],
        dz = z - this.z[i],
        dy = y - this.y[i],
        d = dx * dx + dz * dz + dy * dy;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    };
    if (all) for (let i = 0; i < n; i++) see(i);
    else
      for (let q = -w; q <= w; q++) {
        let i = Math.floor(from) + q;
        if (this.closed) i = ((i % n) + n) % n;
        else if (i < 0 || i >= n) continue;
        see(i);
      }
    if (bi < 0) {
      o.i = -1;
      o.d = 1e9;
      return o;
    }
    const dx = x - this.x[bi],
      dz = z - this.z[bi],
      along = clamp((dx * this.tx[bi] + dz * this.tz[bi]) / this.step, -1, 1),
      j = this.closed ? (bi + (along < 0 ? -1 : 1) + n) % n : clamp(bi + (along < 0 ? -1 : 1), 0, n - 1),
      k = Math.abs(along),
      X = mix(this.x[bi], this.x[j], k),
      Z = mix(this.z[bi], this.z[j], k),
      tx = mix(this.tx[bi], this.tx[j], k),
      tz = mix(this.tz[bi], this.tz[j], k);
    const same = (this.fl[bi] & GAP) === (this.fl[j] & GAP);
    o.i = bi;
    o.s = (bi + along) * this.step;
    if (this.closed) o.s = ((o.s % this.len) + this.len) % this.len;
    o.lat = (z - Z) * tx - (x - X) * tz;
    o.y = same ? mix(this.y[bi], this.y[j], k) : this.y[bi];
    o.hw = mix(this.hw[bi], this.hw[j], k);
    o.tx = tx;
    o.tz = tz;
    o.sl = this.sl[bi];
    o.fl = this.fl[bi];
    o.k = this.k[bi];
    o.d = Math.sqrt(bd);
    o.end = !this.closed && ((bi === 0 && along < 0) || (bi === n - 1 && along > 0));
    return o;
  }
  // the place at a way from the start, lat to the right: into o as x, y, z, yaw (0 north, clockwise), sl
  at(s, lat, o) {
    const n = this.n;
    let f = s / this.step;
    if (this.closed) f = ((f % n) + n) % n;
    else f = clamp(f, 0, n - 1.0001);
    const i = Math.floor(f),
      j = this.closed ? (i + 1) % n : Math.min(n - 1, i + 1),
      k = f - i,
      tx = mix(this.tx[i], this.tx[j], k),
      tz = mix(this.tz[i], this.tz[j], k);
    o.x = mix(this.x[i], this.x[j], k) - tz * lat;
    o.z = mix(this.z[i], this.z[j], k) + tx * lat;
    o.y = mix(this.y[i], this.y[j], k);
    o.yaw = Math.atan2(tx, -tz);
    o.sl = mix(this.sl[i], this.sl[j], k);
    o.fl = this.fl[i];
    o.hw = this.hw[i];
    o.k = this.k[i];
    o.i = i;
    return o;
  }
}

// ---------- how fast one can be ----------
// speeds over the whole road for a vehicle: no bend quicker than its grip allows, no stronger start or brake than it has, as it was tried out on such a ground (bodies.js,
// trial). use: how much of the width a driver takes. Gives the time from the start to every sample; for a closed road the lap is a flying one
function pace(R, V, o = {}) {
  const n = R.n,
    v = new Float64Array(n),
    C = trial(V, o.place),
    grip = C.grip * 0.9,
    { top } = C,
    use = o.use || 0,
    hill = V.way === 'space' ? 0 : (o.place && o.place.pull) || 9.81;
  for (let i = 0; i < n; i++) {
    let k = 0;
    for (let d = -3; d <= 3; d++)
      k = Math.max(k, Math.abs(R.k[R.closed ? (i + d + n) % n : clamp(i + d, 0, n - 1)]) * (Math.abs(d) < 3 ? 1 : 0.7));
    const r = 1 / Math.max(k, 1e-6),
      h = (R.hw[i] - 0.9) * use;
    v[i] =
      r > 400
        ? top
        : r - h < 3
          ? Math.min(top, (Math.sqrt(grip * 3) * r) / 3)
          : Math.min(top * (r / (r - h)), Math.sqrt(grip / (r - h)) * r);
  }
  const next = (i, d) => (R.closed ? (i + d + n) % n : i + d),
    ok = (i) => i >= 0 && i < n,
    laps = R.closed ? 2 : 1;
  if (o.from !== undefined) v[0] = Math.min(v[0], o.from);
  for (let q = 0; q < n * laps; q++) {
    const i = q % n,
      j = next(i, 1);
    if (!ok(j)) continue;
    const a = Math.max(0.6, (C.acc[Math.min(C.acc.length - 1, Math.floor(v[i]))] || 0) * 0.95 - hill * R.sl[i]);
    v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * a * R.step));
  }
  for (let q = n * laps - 1; q >= 0; q--) {
    const i = q % n,
      j = next(i, -1);
    if (!ok(j)) continue;
    v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * C.brake * 0.8 * R.step));
  }
  const t = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) t[i + 1] = t[i] + R.step / Math.max(1, v[i]);
  return { v, t, lap: t[n] };
}

// seconds of more power for whoever gives gas right when the lights go out
const KICK = 2;
const speed = (c) => Math.hypot(c.vx, c.vz),
  spot = (c) => [c.x, c.y, c.z];

// ---------- how far somebody is ----------
// g.far: metres since the line of the start, below zero before it, over all laps; g.top: the farthest so far. A place on a branch counts as its share of the main road.
// g.way: metres really gone since the car was last on the road (gone adds them). Whoever is suddenly much farther than that has left the road and come down on another
// part of it: that does not count
const gone = (g, m) => {
  g.way = Math.min(40, (g.way || 0) + m);
};
const share = (K, on, s) => {
  if (on === K.main) return s;
  const f = clamp(s / on.step, 0, on.n - 1.0001),
    i = Math.floor(f);
  return mix(on.map[i], on.map[i + 1], f - i);
};
// a branch learns where it lies along the main road: at both ends, where it still runs beside it, exactly there, and in between evenly
function join(main, cut) {
  const o = {},
    n = cut.n,
    m = (cut.map = new Float64Array(n)),
    see = (i) => {
      main.find(cut.x[i], cut.y[i], cut.z[i], -1, 0, o);
      return Math.abs(o.lat) < o.hw + 1 && Math.abs(o.y - cut.y[i]) < 2;
    };
  let a = 0,
    b = n - 1;
  while (a < n - 1 && see(a)) m[a++] = o.s;
  while (b > a && see(b)) m[b--] = o.s;
  for (let i = a; i <= b; i++) m[i] = mix(m[a - 1], m[b + 1], (i - a + 1) / (b - a + 2));
  cut.from = m[0];
  cut.to = m[n - 1];
  return cut;
}
// A way from here to there (K.line) begins K.s0 metres before its start line, where the grid is, and ends after K.goal metres; everything else is a round of K.main.len
const round = (K) => K.goal || K.main.len;
function follow(K, g, on, s) {
  const L = K.main.len,
    m = share(K, on, s) - (K.s0 || 0);
  let d = m - g.far;
  if (!K.line) {
    d %= L;
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
  }
  if (d > (g.way || 0) * 3 + 5) return false;
  g.way = 0;
  g.far += d;
  if (g.far > g.top) g.top = g.far;
  return true;
}
// the last gate somebody has passed: its number counted over all laps, and its place in metres since the line
const passed = (K, top) => {
  const L = round(K),
    lap = Math.max(0, Math.floor(top / L)),
    r = Math.max(0, top) - lap * L;
  let i = 0;
  while (i + 1 < K.gates.length && K.gates[i + 1] <= r) i++;
  return { n: lap * K.gates.length + i, far: lap * L + K.gates[i] };
};

// ---------- one race, driven twice: by the page, and once more by the server ----------
// The page says what was pressed and for how many steps; the server drives the same car over the same road and so knows where it is. Nobody can claim to have been
// somewhere: one has to drive there. r: { slot: the place on the grid, c: the car, g: how far it is }
const STEP = 1 / 120,
  // where on the road: which one it is follows from the way
  AT = ['i', 's', 'lat'];
// what is around a vehicle of this kind on this road
const around = (K, V) => (K.around ||= {})[V.way] || (K.around[V.way] = new Track(K, V.way));
// a vehicle on the road: on the ground, on the water or between the rings. It knows its place there before its first step
const put = (K, V, o, v = 0) => {
  const c = Object.assign(law(V).stand(V, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, v }), {
    on: null,
    i: -1,
    s: 0,
    lat: 0,
    out: false,
  });
  around(K, V).find(c);
  return c;
};
// r: { slot: the place on the grid, V: what somebody drives, c: how it stands and moves, g: how far it is }
const stand = (K, slot, V = K.V) => {
  const q = K.slots[slot],
    o = K.main.at((K.s0 || 0) - q.back, q.lat, {});
  return { slot, V, c: put(K, V, o), g: { far: -q.back, top: -q.back, way: 0 } };
};
// back to the last gate that was passed, rolling; before the line to the own place on the grid
function back(K, r) {
  if (r.g.top < 0) {
    const n = stand(K, r.slot, r.V);
    r.c = n.c;
    Object.assign(r.g, n.g, { top: r.g.top });
    return;
  }
  const q = passed(K, r.g.top),
    L = round(K);
  r.g.far = q.far;
  r.g.way = 0;
  r.c = put(K, r.V, K.main.at(K.line ? q.far + K.s0 : q.far - Math.floor(q.far / L) * L, 0, {}), 9);
}
// one step. True: it has fallen and stands on the road again
function step(K, r, u, deep) {
  const c = r.c,
    { x, y, z } = c;
  law(r.V).step(c, u, STEP, r.V, around(K, r.V));
  gone(r.g, Math.hypot(c.x - x, c.y - y, c.z - z));
  if (c.air > 0.3 && c.y < (deep ? deep(c.x, c.y, c.z) : -60)) c.out = true;
  if (!c.air && !follow(K, r.g, c.on, c.s)) c.out = true;
  if (!c.out) return false;
  back(K, r);
  return true;
}
// what is pressed, in whole hundredths, so that both sides reckon with the same numbers
const press = (u, V) => [
    Math.round(clamp(u.gas, 0, 1) * 100),
    Math.round(clamp(u.brake, 0, 1) * 100),
    Math.round(clamp(u.steer, -1, 1) * 100),
    u.slide ? 1 : 0,
    ...(V && V.rise ? [Math.round(clamp(u.lift || 0, -1, 1) * 100)] : []),
  ],
  keys = (a) => ({ gas: a[0] / 100, brake: a[1] / 100, steer: a[2] / 100, slide: a[3], lift: (a[4] || 0) / 100 });
// everything about such a vehicle as a row of numbers, and back
const pack = (K, r) => [
    ...[...law(r.V).PART, ...AT].map((k) => r.c[k]),
    K.ways.indexOf(r.c.on),
    r.g.far,
    r.g.top,
    r.g.way || 0,
  ],
  unpack = (K, slot, a, V = K.V) => {
    const keys = [...law(V).PART, ...AT],
      n = keys.length,
      r = stand(K, slot, V);
    keys.forEach((k, i) => {
      r.c[k] = a[i];
    });
    r.c.yaw = heading(r.c);
    r.c.on = K.ways[a[n]] || null;
    r.g = { far: a[n + 1], top: a[n + 2], way: a[n + 3] };
    return r;
  };

// a number from 0 to 1 that is the same everywhere for the same two whole numbers
const hash = (a, b) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// what the sticks of a drone pilot (sticks() of radio.js) mean in a car: right and left with both hands, gas with the pitch or with the throttle, brake with the pitch or
// with a throttle that springs back. A radio that lies on the table gives no gas
function sticks(h) {
  const dead = (v, d) => (Math.abs(v) < d ? 0 : (Math.sign(v) * (Math.abs(v) - d)) / (1 - d)),
    up = h.centred ? dead(h.throttle, 0.15) : (h.throttle + 1) / 2,
    brake = clamp(Math.max(-dead(h.pitch, 0.15), -up, 0), 0, 1);
  return {
    gas: brake ? 0 : clamp(Math.max(dead(h.pitch, 0.08), up > 0.06 ? up : 0), 0, 1),
    brake,
    steer: clamp(dead(h.roll, 0.08) + dead(h.yaw, 0.08), -1, 1),
    slide: Math.abs(h.yaw) > 0.8 && Math.abs(h.roll) > 0.5 ? 1 : 0,
  };
}

export {
  Ribbon,
  pace,
  speed,
  spot,
  share,
  join,
  gone,
  follow,
  passed,
  round,
  STEP,
  KICK,
  stand,
  back,
  step,
  press,
  keys,
  sticks,
  pack,
  unpack,
  hash,
  TUNNEL,
  GAP,
  LEFT,
  RIGHT,
  CUT,
  CROSS,
};
