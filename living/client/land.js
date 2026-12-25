// What a vehicle finds around it in the open: the ground and what it is made of, floors, steps, walls, water (docs/vehicles.md, "One way for all"). On a road track.js
// answers the same questions. What is solid comes from solid.js, the water and the nature from the place (docs/cockpit.md, sections 1 and 3)
import { waves } from './afloat.js';
import { GROUNDS, word } from './grounds.js';
import { HOME, read } from './nature.js';

const { abs, ceil, cos, hypot, max, min, sin } = Math,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const HIGH = 160, // nobody flies higher over the ground
  LEDGE = 3, // so many metres a second water rises that a boat brings along
  TILT = 8,
  WAVE = 0.05, // the waves of a pond, from the middle to the top
  OUT = 0.8; // pushed further than that all at once: something was built where it stands
const F = { y: 0, b: null },
  O = { x: 0, z: 0, nx: 0, nz: 0, in: false },
  P = { x: 0, y: 0, z: 0 },
  N = { x: 0, y: 1, z: 0 };

// what is pulled down here, in metres a second each second, and how thick the air is
function nature(place) {
  const n = read(place.nature).nature || {};
  return {
    pull: n.gravity === undefined ? HOME.gravity : n.gravity,
    air: n.air === undefined ? HOME.air : n.air,
    earth: GROUNDS[word(n.ground) || 'earth'],
  };
}

class Land {
  // way: what the vehicle needs, B: its body as roam.js shapes it
  constructor(way, B, place) {
    Object.assign(this, nature(place), {
      way,
      B,
      place,
      S: place.solid,
      own: false,
      swum: null,
      tilt: { x: 0, y: 1, z: 0 },
    });
  }
  // the height of the open water at a place, or null
  water(c) {
    const v = this.place.water ? this.place.water(c.x, c.z) : null;
    return Number.isFinite(v) ? v : null;
  }
  // how the ground lies there: what points straight out of it. Floors are even
  lie(c) {
    this.S.floor(c.x, c.y, c.z, this.B.step + 0.02, F);
    if (!F.b) this.S.slope(c.x, c.y, c.z, N);
    if (F.b || N.y < 0.5) Object.assign(N, { x: 0, y: 1, z: 0 });
    return N;
  }
  floor(x, y, z, o) {
    if (this.own) return false;
    this.S.floor(x, y, z, this.B.step + 0.02, F);
    o.y = F.y;
    o.edge = !!F.b;
    o.g = F.b ? GROUNDS.asphalt : this.earth;
    o.nx = F.b ? 0 : N.x;
    o.ny = F.b ? 1 : N.y;
    o.nz = F.b ? 0 : N.z;
    return true;
  }
  sea(x, z, t, o) {
    if (this.way !== 'water') return false;
    waves(x, z, t, this.own ? 0 : WAVE, o);
    o.y += this.high;
    return true;
  }
  lead() {
    return 0;
  }
  // Called first in every step: what is around it now, and what it touches
  walls(R, half, dt) {
    const c = R.c;
    this.S.slope(c.x, c.y, c.z, N);
    if (N.y < 0.5) Object.assign(N, { x: 0, y: 1, z: 0 });
    if (this.way === 'water') this.swim(R, dt);
    c.held = max(0, (c.held || 0) - dt);
    if (this.way === 'space') this.hang(R, dt);
    else if (!c.held) this.touch(R);
  }
  // Where there is no water a boat brings its own along: a pond that lies on the ground or on the floor under it. In this pond it swims as on every still water. The pond as a whole
  // rises, falls and tilts with the hills (tilt: what points straight out of it, for the picture), it carries its boat with it, and downhill it runs quicker
  swim(R, dt) {
    const c = R.c,
      w = this.water(c);
    this.own = w === null;
    if (!this.own) {
      this.high = this.swum = w;
      this.lay(1, null);
      return;
    }
    this.S.floor(c.x, max(c.y, this.swum === null ? -1e9 : min(this.swum, c.y + 1)), c.z, this.B.step + 0.02, F);
    this.lay(min(1, TILT * dt), F.b ? null : N);
    const most = (LEDGE + (F.b ? 0 : hypot(c.vx, c.vz))) * dt,
      was = this.swum === null ? F.y : this.swum;
    this.high = this.swum = min(F.y, was + most);
    // off an edge the boat falls by itself
    if (c.air) return;
    R.gy += max(this.high - was, -most);
    c.vx += this.pull * this.tilt.x * dt;
    c.vz += this.pull * this.tilt.z * dt;
  }
  // it needs a moment to tilt
  lay(k, n) {
    const t = this.tilt;
    t.x += ((n ? n.x : 0) - t.x) * k;
    t.z += ((n ? n.z : 0) - t.z) * k;
    t.y = Math.sqrt(1 - t.x * t.x - t.z * t.z);
  }
  // balls from the nose to the tail against what is higher than a step and lower than the roof. It slides along a wall, and is not rolled over by it
  touch(R) {
    const { B } = this,
      c = R.c,
      fx = sin(c.yaw),
      fz = -cos(c.yaw),
      d = max(0, B.l - B.r),
      low = min(c.y, R.gy - R.P.cg);
    let x = 0,
      z = 0;
    for (const q of d > 0.2 ? [d, -d, 0] : [0]) {
      const X = c.x + fx * q,
        Z = c.z + fz * q;
      if (!this.S.wall(X, Z, B.r, low + B.step, low + B.h, O)) continue;
      const l = hypot(O.x, O.z);
      if (l > OUT) {
        // built where it stands: it drives out through it, nobody stays locked in
        c.held = 0.4;
        return;
      }
      if (l < 1e-6) continue;
      const nx = O.x / l,
        nz = O.z / l,
        into = R.hit(X - nx * B.r, R.gy, Z - nz * B.r, nx, 0, nz, 0.12, 0),
        v = hypot(c.vx, c.vz);
      if (into > 0 && v > 0.1) {
        const k = 1 - min(0.4, (0.12 * into) / v);
        c.vx *= k;
        c.vz *= k;
      }
      if (abs(O.x) > abs(x)) x = O.x;
      if (abs(O.z) > abs(z)) z = O.z;
    }
    R.gx += x;
    R.gz += z;
  }
  // the same for what hangs in space: from all sides, and it ends high over the ground
  hang(R, dt) {
    const { B, S } = this,
      c = R.c,
      fx = sin(c.yaw),
      fz = -cos(c.yaw);
    // where it is a step later: over a hill it is led along the ground, not pushed out of it
    S.floor(c.x + c.vx * dt, c.y, c.z + c.vz * dt, 0, F);
    const top = (F.b ? 0 : F.y) + HIGH;
    if (c.y > top) {
      R.gy += top - c.y;
      c.vy = min(0, c.vy);
    } else if (!F.b) {
      if (c.y < F.y - 0.5) R.gy += F.y - c.y;
      else c.vy = max(c.vy, (F.y - c.y) / dt);
    }
    let x = 0,
      y = 0,
      z = 0;
    // as many balls as fill it: a flat ship is flat, so it fits under what is only a little higher than it
    const b = min(B.r, max(B.h / 2, B.r / 3, B.l / 9)),
      n = max(1, ceil((B.l - b) / (2 * b) - 0.01)),
      far = [B.r - b, (B.l - b) / n, B.h - 2 * b];
    if (S.clear(c.x, c.y + B.h / 2, c.z, hypot(B.r, B.l, B.h / 2, b))) return;
    for (let k = 0; k < (far[2] > 0.2 ? 2 : 1); k++)
      for (let j = far[0] > 0.05 ? -1 : 0; j <= (far[0] > 0.05 ? 1 : 0); j++)
        for (let i = -n; i <= n; i++) {
          const q = i * far[1],
            s = j * far[0];
          if (!S.pushOut(c.x + fx * q - fz * s, c.y + b + k * far[2], c.z + fz * q + fx * s, b, P)) continue;
          if (abs(P.x) > abs(x)) x = P.x;
          if (abs(P.y) > abs(y)) y = P.y;
          if (abs(P.z) > abs(z)) z = P.z;
        }
    const l = hypot(x, y, z);
    if (l < 1e-6) return;
    if (l > OUT) {
      if (y) {
        R.gy += 0.2;
        c.vy = max(c.vy, 1);
      }
      c.held = 0.4;
      return;
    }
    R.gx += x;
    R.gy += y;
    R.gz += z;
    const v = (c.vx * x + c.vy * y + c.vz * z) / l;
    if (v >= 0) return;
    const k = 1 - min(0.3, -v * 0.02);
    c.vx = (c.vx - (x / l) * v * 1.12) * k;
    c.vy -= (y / l) * v;
    c.vz = (c.vz - (z / l) * v * 1.12) * k;
    c.hit = -v;
  }
}

export { HIGH, Land, nature };
