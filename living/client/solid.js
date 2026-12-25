// What a drone can hit: the boxes of a plot (walls, floors, still things, trees) and the questions the flight model asks about them.
// The page and the server read the same file: the page flies among these boxes, the server puts coins where there is room and judges gates.
import * as KART from './karting.js'; // the race track goes down into the earth

const LH = 12,
  TAU = Math.PI * 2,
  CELL = 4,
  REACH = 4,
  TINY = 0.12,
  MANY = 60000,
  WIDE = 4096,
  STEEP = 0.7; // the cosine of the steepest earth there is, 45 degrees
const hash = (x, z) => {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// two trees and a stone: the boxes of what grows on empty land
const TREE = [
  [
    [0, 0, 0, 0.5, 1.3, 0.5, '#7a5230'],
    [0, 1.2, 0, 2.6, 1.1, 2.6, '#4c8a3c'],
    [0, 2.2, 0, 1.9, 1, 1.9, '#589a45'],
    [0, 3.1, 0, 1, 0.9, 1, '#66aa50'],
  ],
  [
    [0, 0, 0, 0.5, 1.6, 0.5, '#6f5337'],
    [0, 1.5, 0, 2.8, 1.8, 2.6, '#6fa243'],
    [0.5, 3.1, 0.2, 1.6, 0.9, 1.6, '#80b34e'],
  ],
  [
    [0, 0, 0, 1.3, 0.8, 1.1, '#9aa0a0'],
    [0.5, 0, 0.5, 0.8, 0.5, 0.8, '#868c8c'],
  ],
];
// where they stand on an empty plot: [kind, x, z, size, turn]
const woods = (i, j, wild) => {
  const o = [];
  for (let k = 0; k < (wild ? 16 : 11); k++) {
    const a = hash(i * 97 + k, j * 61 + 5),
      b = hash(i * 31 + 7, j * 89 + k);
    o.push([k % 5 === 4 ? 2 : k % 2, i * 32 + 4 + a * 24, j * 32 + 4 + b * 24, (wild ? 1.3 : 0.8) + a * 0.6, b * TAU]);
  }
  return o;
};

// a box: the middle, the half sizes, the sine and cosine of its turn around the upright axis
const box = (x, y, z, w, h, d, turn) => ({
  x,
  y,
  z,
  w: w / 2,
  h: h / 2,
  d: d / 2,
  s: turn ? Math.sin(turn) : 0,
  c: turn ? Math.cos(turn) : 1,
});
function thing(out, look, x, y, z, turn, size, tall) {
  const s = Math.sin(turn),
    c = Math.cos(turn),
    sy = size * (tall || 1);
  for (const b of look) {
    if (Math.max(b[3], b[4], b[5]) * size < TINY || out.length > MANY) continue;
    const bx = b[0] * size,
      bz = b[2] * size;
    out.push(
      box(
        x + bx * c + bz * s,
        y + (b[1] + b[4] / 2) * sy,
        z - bx * s + bz * c,
        b[3] * size,
        b[4] * sy,
        b[5] * size,
        turn,
      ),
    );
  }
}
// the boxes of one plot from what the server tells about it; def(n) gives the description of the thing number n
// lift(x, z): how high the ground of a real place is there (scan-lift.js); what stands on the ground stands on that
function plot(ox, oz, d, def, trees, lift = () => 0) {
  const out = [],
    levels = new Set();
  for (const [lv, , runs] of d ? d.floor || [] : []) {
    if (!lv) continue;
    levels.add(lv);
    for (let q = 0; q < runs.length; q += 2)
      row(runs[q], runs[q + 1], (x, z, n) => out.push(box(ox + x + n / 2, lv * LH - 0.15, oz + z + 0.5, n, 0.3, 1)));
  }
  for (const [lv, kind, h, , runs] of d ? d.cells || [] : []) {
    if (lv) levels.add(lv);
    if (kind === 'moat') continue;
    for (let q = 0; q < runs.length; q += 2)
      row(runs[q], runs[q + 1], (x, z, n) => {
        const up = (i) => (lv ? 0 : lift(ox + x + i, oz + z + 0.5));
        if (kind === 'bridge') out.push(box(ox + x + n / 2, lv * LH + 0.05 + up(n / 2), oz + z + 0.5, n, 0.14, 1));
        else
          for (let i = 0; i < n; i++) {
            const t = h + ((x + i + z) % 2 ? 0.25 : 0);
            out.push(box(ox + x + i + 0.5, lv * LH + t / 2 + up(i + 0.5), oz + z + 0.5, 1, t, 1));
          }
      });
  }
  for (const u of d ? d.still || [] : []) {
    if (u[10]) levels.add(u[10]);
    const D = def(u[5]);
    if (D && D.look)
      thing(
        out,
        D.look,
        u[1] / 20,
        (u[10] || 0) * LH + (u[10] ? 0 : lift(u[1] / 20, u[2] / 20)) + (D.up || 0),
        u[2] / 20,
        u[3] / 20,
        (u[11] || 10) / 10,
        u[6] === 1 ? 0.25 : 1,
      );
  }
  // the landing of the stairs in the middle of the plot
  for (const lv of levels) if (lv) out.push(box(ox + 16.5, lv * LH - 0.15, oz + 16.5, 3, 0.3, 3));
  for (const t of trees || []) thing(out, TREE[t[0]], t[1], 0, t[2], t[4], t[3]);
  return out;
}
// a run of cells goes over the end of a row
function row(k, n, f) {
  while (n > 0) {
    const x = k & 31,
      m = Math.min(n, 32 - x);
    f(x, k >> 5, m);
    k += m;
    n -= m;
  }
}

const key = (x, y, z) => ((y + 64) * 16384 + z) * 16384 + x;
// All boxes near the drone. The question is always the same: how far is the nearest wall (below zero: inside it).
class Space {
  // crater: the race track of everybody lies in it, as on the common land
  constructor(crater = true) {
    this.crater = crater;
    this.cells = new Map();
    this.plots = new Map();
    this.wide = new Set();
    this.n = 0;
    this.free = [0, -1e9, 0, -1];
    this.hit = { b: null, x: 0, y: 1, z: 0 };
    this.lean = { d: 0, x: 0, y: 1, z: 0 };
    this.ground = null;
    this.rock = null; // the walls of a real place (voxels.js), where one stands
  }
  // ---- the earth. A place with hills gives its heights: ground(x, z). Without them it is flat, on the common land but for the crater of the race track ----
  pit(x, z) {
    return this.crater && KART.inside(x, z);
  }
  // how far it is to the earth, below zero: inside it. On a slope that is the height times its cosine
  earth(x, y, z) {
    if (!this.ground) return this.pit(x, z) ? KART.earth(x, y, z) : y;
    const h = y - this.ground(x, z);
    return h * STEEP >= REACH ? h * STEEP : h * this.slope(x, y, z, this.lean).y;
  }
  // the way out of the earth
  slope(x, y, z, n) {
    n.x = 0;
    n.y = 1;
    n.z = 0;
    if (!this.ground) return this.pit(x, z) ? KART.slope(x, y, z, n) : n;
    const e = 0.05,
      gx = (this.ground(x + e, z) - this.ground(x - e, z)) / (2 * e),
      gz = (this.ground(x, z + e) - this.ground(x, z - e)) / (2 * e);
    if (!gx && !gz) return n;
    n.y = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    n.x = -gx * n.y;
    n.z = -gz * n.y;
    return n;
  }
  // the earth as a wall, for the brake: how far it is and which way is out of it. null: here it is flat, one flies along it
  hill(x, y, z) {
    const o = this.lean;
    if (!this.ground) return this.crater ? KART.cliff(x, y, z, o) : null;
    this.slope(x, y, z, o);
    o.d = (y - this.ground(x, z)) * o.y;
    return o;
  }
  span(b) {
    const c = Math.abs(b.c),
      s = Math.abs(b.s),
      w = b.w * c + b.d * s,
      d = b.w * s + b.d * c,
      f = (v) => Math.floor(v / CELL);
    return [f(b.x - w), f(b.x + w), f(b.y - b.h), f(b.y + b.h), f(b.z - d), f(b.z + d)];
  }
  each(b, f) {
    const [x0, x1, y0, y1, z0, z1] = this.span(b);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) f(key(x, y, z));
  }
  put(k, boxes) {
    this.drop(k);
    const l = [];
    for (const b of boxes) {
      const [x0, x1, y0, y1, z0, z1] = this.span(b);
      l.push(b);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > WIDE) {
        this.wide.add(b);
        continue;
      }
      this.each(b, (c) => {
        const a = this.cells.get(c);
        if (a) a.push(b);
        else this.cells.set(c, [b]);
      });
    }
    this.plots.set(k, l);
    this.n += l.length;
    this.free[3] = -1;
  }
  drop(k) {
    const l = this.plots.get(k);
    if (!l) return;
    const gone = new Set(l),
      seen = new Set();
    this.plots.delete(k);
    this.n -= l.length;
    this.free[3] = -1;
    for (const b of l) {
      if (this.wide.delete(b)) continue;
      this.each(b, (c) => {
        if (seen.has(c)) return;
        seen.add(c);
        const a = this.cells.get(c);
        if (!a) return;
        const r = a.filter((e) => !gone.has(e));
        if (r.length) this.cells.set(c, r);
        else this.cells.delete(c);
      });
    }
  }
  // distance from a point to a box
  static to(b, x, y, z) {
    const X = x - b.x,
      Z = z - b.z,
      lx = Math.abs(X * b.c - Z * b.s) - b.w,
      ly = Math.abs(y - b.y) - b.h,
      lz = Math.abs(X * b.s + Z * b.c) - b.d;
    const ax = lx > 0 ? lx : 0,
      ay = ly > 0 ? ly : 0,
      az = lz > 0 ? lz : 0;
    return ax || ay || az ? Math.sqrt(ax * ax + ay * ay + az * az) : Math.max(lx, ly, lz);
  }
  // the nearest of all, but no more than REACH; what it is stays in this.hit.b (null: the ground). What is in off does not count
  dist(x, y, z, off) {
    let m = off && off.has(null) ? REACH : Math.min(REACH, this.earth(x, y, z)),
      at = null;
    const f = (l) => {
      for (const b of l) {
        if (off && off.has(b)) continue;
        const d = Space.to(b, x, y, z);
        if (d < m) {
          m = d;
          at = b;
        }
      }
    };
    const X = Math.floor(x / CELL),
      Y = Math.floor(y / CELL),
      Z = Math.floor(z / CELL);
    for (let j = Y - 1; j <= Y + 1; j++)
      for (let k = Z - 1; k <= Z + 1; k++)
        for (let i = X - 1; i <= X + 1; i++) {
          const l = this.cells.get(key(i, j, k));
          if (l) f(l);
        }
    if (this.wide.size) f(this.wide);
    if (this.rock) {
      const d = this.rock.dist(x, y, z, m, off);
      if (d < m) {
        m = d;
        at = this.rock.node;
      }
    }
    this.hit.b = at;
    return m;
  }
  // the highest floor under a point that lies not more than `up` above it: { y, b }. b is the box, null is the bare earth, which a place with hills gives as `ground(x, z)` of its walls
  floor(x, y, z, up, out) {
    out.y = this.ground ? this.ground(x, z) : 0;
    out.b = null;
    if (!this.ground && this.pit(x, z)) {
      let h = y + up;
      for (let n = 0; n < 60; n++) {
        const d = KART.earth(x, h, z);
        if (d < 0.02) break;
        h -= Math.max(0.05, d);
        if (h < -80) break;
      }
      out.y = h;
    }
    const see = (b) => {
      const t = b.y + b.h;
      if (t > y + up || t <= out.y) return;
      const X = x - b.x,
        Z = z - b.z;
      if (Math.abs(X * b.c - Z * b.s) <= b.w && Math.abs(X * b.s + Z * b.c) <= b.d) {
        out.y = t;
        out.b = b;
      }
    };
    const X = Math.floor(x / CELL),
      Z = Math.floor(z / CELL);
    for (let j = Math.floor((y + up) / CELL); j >= Math.floor(out.y / CELL) - 1; j--) {
      const l = this.cells.get(key(X, j, Z));
      if (l) for (const b of l) see(b);
      if (out.b && out.b.y + out.b.h >= j * CELL) break;
    }
    for (const b of this.wide) see(b);
    const b = this.rock && this.rock.under(x, y + up, z, out.y);
    if (b) see(b);
    return out;
  }
  // a disc on the ground against everything that stands between the heights y0 and y1: out.x, out.z is the way out of it, out.in: its middle is inside of something
  wall(x, z, r, y0, y1, out) {
    let X = x,
      Z = z,
      on = false;
    out.in = false;
    for (let g = 0; g < 4; g++) {
      let best = 1e-6,
        bx = 0,
        bz = 0;
      const see = (b) => {
        if (b.y - b.h >= y1 || b.y + b.h <= y0) return;
        const px = X - b.x,
          pz = Z - b.z,
          lx = px * b.c - pz * b.s,
          lz = px * b.s + pz * b.c,
          qx = Math.abs(lx) - b.w,
          qz = Math.abs(lz) - b.d;
        if (qx >= r || qz >= r) return;
        let nx, nz, k;
        if (qx <= 0 && qz <= 0) {
          if (!g) out.in = true;
          if (qx > qz) {
            nx = lx < 0 ? -1 : 1;
            nz = 0;
            k = r - qx;
          } else {
            nx = 0;
            nz = lz < 0 ? -1 : 1;
            k = r - qz;
          }
        } else {
          const ax = Math.max(qx, 0),
            az = Math.max(qz, 0),
            l = Math.hypot(ax, az);
          if (l >= r) return;
          nx = (ax / l) * (lx < 0 ? -1 : 1);
          nz = (az / l) * (lz < 0 ? -1 : 1);
          k = r - l;
        }
        if (k > best) {
          best = k;
          bx = (nx * b.c + nz * b.s) * k;
          bz = (-nx * b.s + nz * b.c) * k;
        }
      };
      const f = (v) => Math.floor(v / CELL);
      for (let j = f(y0); j <= f(y1); j++)
        for (let k = f(Z - r); k <= f(Z + r); k++)
          for (let i = f(X - r); i <= f(X + r); i++) {
            const l = this.cells.get(key(i, j, k));
            if (l) for (const b of l) see(b);
          }
      for (const b of this.wide) see(b);
      if (this.rock) this.rock.each(X, (y0 + y1) / 2, Z, Math.hypot(r * 1.5, (y1 - y0) / 2), see);
      if (best <= 1e-6) break;
      on = true;
      X += bx;
      Z += bz;
    }
    out.x = X - x;
    out.z = Z - z;
    return on;
  }
  // which way is out of the nearest box
  normal(x, y, z) {
    const b = this.hit.b,
      n = this.hit;
    if (!b) return this.slope(x, y, z, n);
    const X = x - b.x,
      Z = z - b.z,
      px = X * b.c - Z * b.s,
      py = y - b.y,
      pz = X * b.s + Z * b.c,
      lx = Math.abs(px) - b.w,
      ly = Math.abs(py) - b.h,
      lz = Math.abs(pz) - b.d,
      sg = (v) => (v < 0 ? -1 : 1);
    let nx = Math.max(lx, 0) * sg(px),
      ny = Math.max(ly, 0) * sg(py),
      nz = Math.max(lz, 0) * sg(pz),
      l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) {
      nx = ny = nz = 0;
      if (lx >= ly && lx >= lz) nx = sg(px);
      else if (ly >= lz) ny = sg(py);
      else nz = sg(pz);
      l = 1;
    }
    nx /= l;
    ny /= l;
    nz /= l;
    n.x = nx * b.c + nz * b.s;
    n.y = ny;
    n.z = -nx * b.s + nz * b.c;
    return n;
  }
  // ---- what the flight model asks (ContactWorld of sim-core) ----
  sweep(c0, c1, r, pad, n, out) {
    // far from everything nothing has to be counted: the last free ball still holds the whole move
    const F = this.free;
    let near = false;
    for (let i = 0; i < n * 3 && !near; i += 3) {
      const R = r[i / 3] + pad[i / 3];
      near =
        Math.hypot(c0[i] - F[0], c0[i + 1] - F[1], c0[i + 2] - F[2]) + R >= F[3] ||
        Math.hypot(c1[i] - F[0], c1[i + 1] - F[1], c1[i + 2] - F[2]) + R >= F[3];
    }
    if (!near) return -1;
    F[0] = c0[0];
    F[1] = c0[1];
    F[2] = c0[2];
    F[3] = this.dist(c0[0], c0[1], c0[2]);
    // a box and the ground bulge outwards: who moves away from one of them never meets it again in the same move
    let best = 2;
    for (let i = 0; i < n; i++) {
      const a = i * 3,
        R = r[i] + pad[i],
        dx = c1[a] - c0[a],
        dy = c1[a + 1] - c0[a + 1],
        dz = c1[a + 2] - c0[a + 2],
        len = Math.hypot(dx, dy, dz);
      let t = 0,
        off = null;
      for (let g = 0; g < 600 && t < best; g++) {
        const x = c0[a] + dx * t,
          y = c0[a + 1] + dy * t,
          z = c0[a + 2] + dz * t,
          d = this.dist(x, y, z, off) - R;
        if (d < 0.00025) {
          const m = this.normal(x, y, z);
          if (t > 0 && dx * m.x + dy * m.y + dz * m.z >= 0) {
            (off = off || new Set()).add(this.hit.b);
            continue;
          }
          best = t;
          out.sphere = i;
          out.nx = m.x;
          out.ny = m.y;
          out.nz = m.z;
          break;
        }
        if (len < 1e-12) break;
        t += d / len;
        if (t > 1) break;
      }
    }
    return best <= 1 ? best : -1;
  }
  pushOut(x, y, z, r, out) {
    let X = x,
      Y = y,
      Z = z,
      on = false;
    for (let g = 0; g < 6; g++) {
      const d = this.dist(X, Y, Z);
      if (d >= r - 1e-9) break;
      on = true;
      const m = this.normal(X, Y, Z),
        k = r - d + 1e-7;
      X += m.x * k;
      Y += m.y * k;
      Z += m.z * k;
    }
    if (on) {
      out.x = X - x;
      out.y = Y - y;
      out.z = Z - z;
    }
    return on;
  }
  clear(x, y, z, r) {
    return this.dist(x, y, z) >= r;
  }
  // how far one can go straight from a point with a ball of the size r before something is in the way
  ray(x, y, z, dx, dy, dz, r, max) {
    let t = 0;
    for (let n = 0; n < 80 && t < max; n++) {
      const s = this.dist(x + dx * t, y + dy * t, z + dz * t);
      if (s < r) return t;
      t += Math.max(0.2, s - r * 0.8);
    }
    return Math.min(t, max);
  }
  // can one get out of here? Not from a room that is shut on all sides
  open(x, y, z) {
    for (let q = 0; q < 14; q++) {
      const a = q * 2.4,
        up = q === 13 ? 1 : (q % 4) * 0.3,
        c = Math.sqrt(1 - up * up);
      if (this.ray(x, y + 0.02, z, Math.cos(a) * c, up, Math.sin(a) * c, 0.3, 24) >= 24) return true;
    }
    return false;
  }
}

// ---- gates ----
// a gate is a square to fly through: the middle, half its width and height, where one flies to (0 = north, to the right clockwise, in degrees)
// where a move from a to b goes through it: the part of the move, or -1. Both ways count as 'back' when flown from behind.
// flat: for what drives or swims the way under a gate counts, however high it hangs
const STANDS = 2,
  // a gate whose lower edge hangs lower than that many metres stands on the ground and is open down to it, as on a real field: whatever drives fits under
  stands = (y, size) => y > 0 && y - size / 2 < STANDS;
function through(g, a, b, slack, flat) {
  const c = cross(g, a, b),
    h = g.size / 2 + (slack || 0);
  return c && !c.back && Math.abs(c.u) <= h && (flat || (c.v <= h && (c.v >= -h || stands(g.y, g.size)))) ? c.k : -1;
}
// where a move from a to b goes past a gate: k how far along the move, u metres to the left of its middle, v metres over it; back when it comes from the wrong side
function cross(g, a, b) {
  const t = (g.turn * Math.PI) / 180,
    nx = Math.sin(t),
    nz = -Math.cos(t),
    da = (a[0] - g.x) * nx + (a[2] - g.z) * nz,
    db = (b[0] - g.x) * nx + (b[2] - g.z) * nz;
  if (da < 0 === db < 0) return null;
  const k = da / (da - db),
    x = a[0] + (b[0] - a[0]) * k - g.x,
    y = a[1] + (b[1] - a[1]) * k - g.y,
    z = a[2] + (b[2] - a[2]) * k - g.z;
  return { k, u: x * nz - z * nx, v: y, back: da >= 0 };
}
// how close a move from a to b comes to a point
function passed(a, b, p) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    l = dx * dx + dy * dy + dz * dz,
    k = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / l)) : 0;
  return Math.hypot(a[0] + dx * k - p[0], a[1] + dy * k - p[1], a[2] + dz * k - p[2]);
}

export { LH, TREE, hash, woods, box, plot, Space, stands, through, cross, passed };
