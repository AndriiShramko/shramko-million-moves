// A road through the air: a line of places with a width, any number of floors up and down, and how a car drives on it.
// The page and the server read the same file: the page drives and draws, the server knows from it what is possible and what is not.
(function (root) {
  'use strict';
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
              (2 * b[v] - 2 * c[v] + m1 + m2) * u * u * u +
              (-3 * b[v] + 3 * c[v] - 2 * m1 - m2) * u * u +
              m1 * u +
              b[v];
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
          A === B
            ? 0
            : (this.y[B] - this.y[A]) / Math.max(0.2, Math.hypot(this.x[B] - this.x[A], this.z[B] - this.z[A]));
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
  // speeds over the whole road for a car: no bend quicker than its grip allows, no stronger start or brake than it has. close: a driver who also uses the inner side
  // of a bend. Gives the time from the start to every sample; for a closed road the lap is a flying one
  function pace(R, C, o = {}) {
    const n = R.n,
      v = new Float64Array(n),
      grip = o.grip || C.grip,
      top = o.top || C.top,
      use = o.use || 0,
      G = 9.8;
    for (let i = 0; i < n; i++) {
      let k = 0;
      for (let d = -3; d <= 3; d++)
        k = Math.max(
          k,
          Math.abs(R.k[R.closed ? (i + d + n) % n : clamp(i + d, 0, n - 1)]) * (Math.abs(d) < 3 ? 1 : 0.7),
        );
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
      const a = Math.max(0.6, C.acc * (1 - v[i] / (top * 1.04)) - G * C.climb * R.sl[i]);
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

  // ---------- the car ----------
  // top: metres a second. acc, brake: how it gains and loses speed. grip: how hard it holds a bend, slide: the same with the hand brake. climb: how much a slope is felt
  const CAR = {
      top: 26,
      acc: 13,
      brake: 24,
      back: 7,
      grip: 17,
      slide: 25,
      climb: 0.55,
      turn: 2.7,
      wide: 0.75,
      push: 5.5,
    },
    G = 21;
  const car = (o) =>
      Object.assign(
        {
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          vx: 0,
          vz: 0,
          vy: 0,
          w: 0,
          air: 0,
          on: null,
          i: -1,
          s: 0,
          lat: 0,
          fl: 0,
          hw: 4,
          sl: 0,
          k: 0,
          tx: 0,
          tz: -1,
          slide: 0,
          charge: 0,
          boost: 0,
          hit: 0,
          land: 0,
          out: false,
          up: 0,
          vu: 0,
        },
        o,
      ),
    F0 = {},
    F1 = {};
  // One step of dt seconds. u: gas 0..1, brake 0..1, steer -1..1, slide: the hand brake. ways: the main road first, then the branches. deep: how low the land is at a place.
  // One can never leave a road over its walls, so nobody ever gets stuck. Who falls comes to c.out and is put back by the page
  // what wheels, a hull or an engine do with the speed and the direction in one step; where the ground is does not matter here (also roam.js)
  function push(c, u, dt, C) {
    const fx = Math.sin(c.yaw),
      fz = -Math.cos(c.yaw),
      rx = -fz,
      rz = fx;
    let f = c.vx * fx + c.vz * fz,
      r = c.vx * rx + c.vz * rz;
    const top = C.top * (c.boost > 0 ? 1.19 : 1);
    let a = u.gas * C.acc * (c.boost > 0 ? 1.6 : 1) * (1 - f / (top * 1.04));
    if (f > top) a = Math.min(a, (top - f) * 1.2);
    if (u.brake > 0) a = f > 0.6 ? a - C.brake * u.brake : -C.back * u.brake * (1 + f / C.back);
    if (!u.gas && !u.brake) a -= clamp(f, -1, 1) * 2.4;
    a -= 9.8 * C.climb * c.sl * (fx * c.tx + fz * c.tz);
    f += a * dt;
    // the hand brake: the back slides out, the bend gets tighter, and after a good slide the car shoots forward
    const quick = Math.abs(f),
      was = c.slide;
    if (u.slide && quick > 8 && (c.slide || Math.abs(u.steer) > 0.15)) {
      c.slide = c.slide || Math.sign(u.steer);
      c.charge = Math.min(2.2, c.charge + dt * (0.5 + Math.min(1, Math.abs(r) / 5)));
    } else {
      if (was) {
        if (c.charge > 0.7) c.boost = Math.max(c.boost, Math.min(1.5, c.charge * 0.75));
        c.charge = 0;
      }
      c.slide = 0;
    }
    const hold = c.slide ? C.slide : C.grip,
      bend = Math.min(C.turn, hold / Math.max(quick, 3)) * Math.min(1, quick / 3.5),
      steer = c.slide ? clamp(u.steer * 0.75 + c.slide * 0.42, -1.1, 1.1) : u.steer;
    c.w += (steer * bend * (f < -0.5 ? -1 : 1) - c.w) * Math.min(1, dt * (c.slide ? 7 : 11));
    c.yaw += c.w * dt;
    // what is lost sideways goes forward for the most part: a bend does not eat the speed
    const FX = Math.sin(c.yaw),
      FZ = -Math.cos(c.yaw),
      RX = -FZ,
      RZ = FX,
      vx = fx * f + rx * r,
      vz = fz * f + rz * r;
    f = vx * FX + vz * FZ;
    r = vx * RX + vz * RZ;
    const r1 = r * Math.exp(-dt * (c.slide ? 2.6 : 9)),
      back = Math.sign(f || 1) * Math.sqrt(f * f + (r * r - r1 * r1) * (c.slide ? 0.72 : 0.9));
    c.vx = FX * back + RX * r1;
    c.vz = FZ * back + RZ * r1;
  }
  function drive(c, u, dt, ways, C, deep) {
    c.hit = 0;
    c.land = 0;
    if (c.boost > 0) c.boost = Math.max(0, c.boost - dt);
    if (!c.air) {
      push(c, u, dt, C);
    } else {
      c.air += dt;
      c.w *= Math.exp(-dt * 2);
      c.yaw += (c.w + u.steer * 0.5) * dt;
    }
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    if (c.air) {
      c.vy -= G * dt;
      c.y += c.vy * dt;
    }
    // which road is under the wheels: the one of the last step, or another one whose floor is here
    const R = c.on || ways[0];
    let p = R.find(c.x, c.y, c.z, c.i, 9, F0),
      on = R;
    if (c.i < 0 || p.i < 0) p = R.find(c.x, c.y, c.z, -1, 0, F0);
    const inside = (e, m) => e.i >= 0 && !e.end && Math.abs(e.lat) <= e.hw + m;
    if (!inside(p, 0) || p.fl & (LEFT | RIGHT))
      for (const Q of ways) {
        if (Q === R || c.x < Q.x0 || c.x > Q.x1 || c.z < Q.z0 || c.z > Q.z1) continue;
        const q = Q.find(c.x, c.y, c.z, -1, 0, F1);
        if (
          inside(q, 0) &&
          Math.abs(c.y - q.y) < 1.6 &&
          (!inside(p, 0) || Math.abs(q.lat) / q.hw < Math.abs(p.lat) / p.hw - 0.15)
        ) {
          p = Object.assign(F0, q);
          on = Q;
        }
      }
    c.on = on;
    c.i = p.i;
    c.s = p.s;
    c.lat = p.lat;
    c.fl = p.fl;
    c.hw = p.hw;
    c.sl = p.sl;
    c.k = p.k;
    c.tx = p.tx;
    c.tz = p.tz;
    // a way from here to there has a wall at both ends
    if (p.end && on === ways[0]) {
      const e = p.i ? on.n - 1 : 0,
        over = (c.x - on.x[e]) * p.tx + (c.z - on.z[e]) * p.tz,
        v = c.vx * p.tx + c.vz * p.tz;
      c.x -= p.tx * over;
      c.z -= p.tz * over;
      p.end = false;
      if (v * over > 0) {
        c.hit = Math.abs(v);
        c.vx -= p.tx * v * 1.15;
        c.vz -= p.tz * v * 1.15;
      }
    }
    // the walls: one slides along them. Over a gap they go on, unseen, so that nobody misses the other side of the jump
    const edge = p.hw - C.wide,
      side = Math.sign(p.lat),
      wall = side > 0 ? !(p.fl & RIGHT) : !(p.fl & LEFT);
    if (wall && !p.end && Math.abs(p.lat) > edge && Math.abs(p.lat) < p.hw + 3 && c.y > p.y - 2 && c.y < p.y + 4) {
      const nx = -p.tz * side,
        nz = p.tx * side,
        out = c.vx * nx + c.vz * nz,
        over = Math.abs(p.lat) - edge;
      c.x -= nx * over;
      c.z -= nz * over;
      c.lat = edge * side;
      if (out > 0) {
        c.vx -= nx * out * 1.15;
        c.vz -= nz * out * 1.15;
        c.hit = out;
        const keep = 1 - Math.min(0.35, out * 0.022);
        c.vx *= keep;
        c.vz *= keep;
        if (!c.slide || out > 7) {
          const way = Math.atan2(p.tx, -p.tz),
            d = Math.atan2(Math.sin(way - c.yaw), Math.cos(way - c.yaw));
          if (Math.abs(d) < 1.7) c.yaw += clamp(d, -1, 1) * Math.min(1, dt * (4 + out));
        }
      }
    }
    const floor = inside(p, 0.35) && !(p.fl & GAP) ? p.y : -1e9,
      flat = c.vx * p.tx + c.vz * p.tz;
    if (!c.air) {
      if (floor > -1e8 && c.y - floor < 0.6 + Math.abs(flat) * dt) {
        c.y = floor;
        c.vy = p.sl * flat;
      } else {
        c.air = dt;
        c.slide = 0;
        c.charge = 0;
      }
    } else if (floor > -1e8 && c.y <= floor && c.y > floor - 2.2 && c.vy < p.sl * flat + 0.5) {
      c.land = Math.max(0.01, p.sl * flat - c.vy);
      c.y = floor;
      c.vy = p.sl * flat;
      c.air = 0;
    }
    if (c.air && c.y < (deep ? deep(c.x, c.y, c.z) : -60)) c.out = true;
    return c;
  }
  const speed = (c) => Math.hypot(c.vx, c.vz),
    spot = (c) => [c.x, c.y + c.up, c.z];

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
    PART = [
      'x',
      'y',
      'z',
      'yaw',
      'vx',
      'vz',
      'vy',
      'w',
      'air',
      'i',
      's',
      'lat',
      'fl',
      'hw',
      'sl',
      'k',
      'tx',
      'tz',
      'slide',
      'charge',
      'boost',
      'up',
      'vu',
    ];
  const stand = (K, slot) => {
    const q = K.slots[slot],
      o = K.main.at((K.s0 || 0) - q.back, q.lat, {});
    return { slot, c: car({ x: o.x, y: o.y, z: o.z, yaw: o.yaw }), g: { far: -q.back, top: -q.back, way: 0 } };
  };
  // back to the last gate that was passed, rolling; before the line to the own place on the grid
  function back(K, r) {
    if (r.g.top < 0) {
      const n = stand(K, r.slot);
      r.c = n.c;
      Object.assign(r.g, n.g, { top: r.g.top });
      return;
    }
    const q = passed(K, r.g.top),
      L = round(K),
      o = K.main.at(K.line ? q.far + K.s0 : q.far - Math.floor(q.far / L) * L, 0, {});
    r.g.far = q.far;
    r.g.way = 0;
    r.c = car({ x: o.x, y: o.y, z: o.z, yaw: o.yaw, vx: Math.sin(o.yaw) * 9, vz: -Math.cos(o.yaw) * 9 });
  }
  // who flies through a tunnel of rings or dives also goes up and down in it, never through its wall
  function rise(c, u, C) {
    const m = c.hw * 0.6;
    c.vu += ((u.lift || 0) * C.rise - c.vu) * Math.min(1, STEP * 5);
    c.up += c.vu * STEP;
    if (Math.abs(c.up) > m) {
      c.up = Math.sign(c.up) * m;
      c.vu = 0;
    }
  }
  // one step. True: the car has fallen and stands on the road again
  function step(K, r, u, C, deep) {
    const c = r.c,
      x = c.x,
      y = c.y,
      z = c.z;
    drive(c, u, STEP, K.ways, C, deep);
    if (C.rise) rise(c, u, C);
    gone(r.g, Math.hypot(c.x - x, c.y - y, c.z - z));
    if (!c.air && !follow(K, r.g, c.on, c.s)) c.out = true;
    if (!c.out) return false;
    back(K, r);
    return true;
  }
  // what is pressed, in whole hundredths, so that both sides reckon with the same numbers
  const press = (u, C) => [
      Math.round(clamp(u.gas, 0, 1) * 100),
      Math.round(clamp(u.brake, 0, 1) * 100),
      Math.round(clamp(u.steer, -1, 1) * 100),
      u.slide ? 1 : 0,
      ...(C && C.rise ? [Math.round(clamp(u.lift || 0, -1, 1) * 100)] : []),
    ],
    keys = (a) => ({ gas: a[0] / 100, brake: a[1] / 100, steer: a[2] / 100, slide: a[3], lift: (a[4] || 0) / 100 });
  // everything about such a car as a row of numbers, and back
  const pack = (K, r) => [...PART.map((k) => r.c[k]), K.ways.indexOf(r.c.on), r.g.far, r.g.top, r.g.way || 0],
    unpack = (K, slot, a) => {
      const c = car({}),
        n = PART.length;
      PART.forEach((k, i) => {
        c[k] = a[i];
      });
      c.on = K.ways[a[n]] || null;
      return { slot, c, g: { far: a[n + 1], top: a[n + 2], way: a[n + 3] } };
    };

  // ---------- drivers that nobody is ----------
  // Where a virtual driver is, only from the clock: every page and the server get the same answer without a word between them. P: the pace of the road, level: how good
  // (1 = as the pace), seed and no: who it is, t: seconds since the start, from: where it stood on the grid (metres before the line). Gives the way since the line and the side
  const hash = (a, b) => {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  function robot(R, P, level, seed, no, from, t, o) {
    // everyone has an own skill, the best one as good as the level says and the last one a seventh slower: there is always somebody to catch and somebody to run from
    level *= 1 - 0.14 * (((no * 5 + seed) % 8) / 7);
    const h = (q) => hash(seed + no * 101, q),
      lost = 0.35 + h(1) * 0.35,
      T0 = Math.max(0, t - 0.1 - h(2) * 0.25);
    let T = (T0 - lost * (1 - Math.exp(-T0 / 1.1))) * level;
    T += Math.sin(T0 * (0.11 + h(3) * 0.07) + h(4) * TAU) * 0.55 - Math.sin(h(4) * TAU) * 0.55;
    if (T0 <= 0) T = 0;
    T = Math.max(0, T);
    // it starts behind the line and with no speed: the first metres are its own, then it follows the pace
    const s0 = P.s0 || 0,
      run = Math.min(from, 0.5 * 9 * T * T),
      Tr = Math.sqrt((2 * from) / 9),
      t2 = Math.max(0, T - Tr) + (P.t0 || 0),
      laps = R.closed ? Math.floor(t2 / P.lap) : 0,
      rest = Math.min(P.t[R.n], t2 - laps * P.lap);
    let a = 0,
      b = R.n;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (P.t[m] <= rest) a = m;
      else b = m;
    }
    const s =
      run < from
        ? run - from
        : laps * R.len + (a + (rest - P.t[a]) / Math.max(1e-6, P.t[a + 1] - P.t[a])) * R.step - s0;
    const i = Math.floor(((((s + s0) / R.step) % R.n) + R.n) % R.n),
      hw = R.hw[i] - 1.3,
      own = (h(5) * 2 - 1) * 0.75,
      sway = Math.sin(s * 0.021 + h(6) * TAU) * 0.3,
      lean = clamp(R.k[i] * 14, -0.8, 0.8);
    o.s = s;
    o.lat = clamp(own * 0.7 + sway + lean * 0.6, -1, 1) * hw;
    o.v = !R.closed && rest >= P.t[R.n] ? 0 : (R.step / Math.max(1e-6, P.t[a + 1] - P.t[a])) * level;
    return o;
  }
  // when such a driver has come this far (metres since the line), in seconds since the start
  function arrives(R, P, level, seed, no, from, far) {
    let a = 0,
      b = (2 * far) / Math.max(4, (R.len / P.lap) * level) + 30;
    const o = {};
    for (let q = 0; q < 40; q++) {
      const m = (a + b) / 2;
      if (robot(R, P, level, seed, no, from, m, o).s < far) a = m;
      else b = m;
    }
    return b;
  }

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

  const X = {
    Ribbon,
    pace,
    push,
    drive,
    car,
    speed,
    spot,
    share,
    join,
    gone,
    follow,
    passed,
    round,
    STEP,
    stand,
    back,
    step,
    press,
    keys,
    sticks,
    pack,
    unpack,
    CAR,
    robot,
    arrives,
    hash,
    TUNNEL,
    GAP,
    LEFT,
    RIGHT,
    CUT,
    CROSS,
  };
  if (typeof module === 'object' && module.exports) module.exports = X;
  else root.MMRibbon = X;
})(typeof window === 'undefined' ? globalThis : window);
