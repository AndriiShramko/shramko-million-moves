// One stiff body: where it is, how it is turned, how it moves and turns, and what a push or a hit at some point of it does. The laws of the vehicles (bodies.js) are built
// on it. The page and the judge run the same file. Axes of a body: x to the right, y up, z to the back; north is -z, yaw goes clockwise as everywhere in the game.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// what of a body travels between the page and the judge. x, y, z: the point under its middle where it touches the ground at rest, the same point where it is drawn.
// vx, vy, vz: the speed of its centre of gravity. wx, wy, wz: how it turns. q0 to q3: how it stands (w, x, y, z)
const MOVES = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'wz', 'q0', 'q1', 'q2', 'q3'];

// numbers are kept to a grid, far finer than one can see: two browsers that differ in the last digit of a sine stay together
const GRID = 1e8;

const upright = (yaw) => ({ q0: Math.cos(yaw / 2), q1: 0, q2: -Math.sin(yaw / 2), q3: 0 });

class Rigid {
  // P: { mass, ix, iy, iz, cg: how high its centre of gravity is, back: how far behind the middle }
  load(c, P) {
    const { q0: w, q1: x, q2: y, q3: z } = c;
    this.c = c;
    this.P = P;
    // to the right, up and to the back of the body, in the world
    this.rx = 1 - 2 * (y * y + z * z);
    this.ry = 2 * (x * y + w * z);
    this.rz = 2 * (x * z - w * y);
    this.ux = 2 * (x * y - w * z);
    this.uy = 1 - 2 * (x * x + z * z);
    this.uz = 2 * (y * z + w * x);
    this.bx = 2 * (x * z + w * y);
    this.by = 2 * (y * z - w * x);
    this.bz = 1 - 2 * (x * x + y * y);
    // the centre of gravity
    this.gx = c.x + this.ux * P.cg + this.bx * P.back;
    this.gy = c.y + this.uy * P.cg + this.by * P.back;
    this.gz = c.z + this.uz * P.cg + this.bz * P.back;
    this.fx = this.fy = this.fz = this.tx = this.ty = this.tz = 0;
    return this;
  }
  // a point of the body (to the right, up from the ground, to the back) in the world
  spot(x, y, z, o) {
    const h = y - this.P.cg;
    z -= this.P.back;
    o.x = this.gx + this.rx * x + this.ux * h + this.bx * z;
    o.y = this.gy + this.ry * x + this.uy * h + this.by * z;
    o.z = this.gz + this.rz * x + this.uz * h + this.bz * z;
    return o;
  }
  // how fast the body moves at a point of the world
  speed(px, py, pz, o) {
    const c = this.c,
      x = px - this.gx,
      y = py - this.gy,
      z = pz - this.gz;
    o.x = c.vx + c.wy * z - c.wz * y;
    o.y = c.vy + c.wz * x - c.wx * z;
    o.z = c.vz + c.wx * y - c.wy * x;
    return o;
  }
  // a force that acts at a point of the world
  force(px, py, pz, fx, fy, fz) {
    const x = px - this.gx,
      y = py - this.gy,
      z = pz - this.gz;
    this.fx += fx;
    this.fy += fy;
    this.fz += fz;
    this.tx += y * fz - z * fy;
    this.ty += z * fx - x * fz;
    this.tz += x * fy - y * fx;
  }
  // what a turn around an axis of the world weighs: the inverse of the inertia, times (x, y, z), into this.ax, ay, az
  light(x, y, z) {
    const P = this.P,
      a = (this.rx * x + this.ry * y + this.rz * z) / P.ix,
      b = (this.ux * x + this.uy * y + this.uz * z) / P.iy,
      d = (this.bx * x + this.by * y + this.bz * z) / P.iz;
    this.ax = this.rx * a + this.ux * b + this.bx * d;
    this.ay = this.ry * a + this.uy * b + this.by * d;
    this.az = this.rz * a + this.uz * b + this.bz * d;
  }
  // all forces of this step change the speed. The body also keeps turning by itself (the term of Euler)
  drive(dt) {
    const c = this.c,
      P = this.P,
      a = this.rx * c.wx + this.ry * c.wy + this.rz * c.wz,
      b = this.ux * c.wx + this.uy * c.wy + this.uz * c.wz,
      d = this.bx * c.wx + this.by * c.wy + this.bz * c.wz,
      ta = b * d * (P.iy - P.iz),
      tb = d * a * (P.iz - P.ix),
      td = a * b * (P.ix - P.iy);
    c.vx += (this.fx / P.mass) * dt;
    c.vy += (this.fy / P.mass) * dt;
    c.vz += (this.fz / P.mass) * dt;
    this.light(
      this.tx + this.rx * ta + this.ux * tb + this.bx * td,
      this.ty + this.ry * ta + this.uy * tb + this.by * td,
      this.tz + this.rz * ta + this.uz * tb + this.bz * td,
    );
    c.wx = clamp(c.wx + this.ax * dt, -20, 20);
    c.wy = clamp(c.wy + this.ay * dt, -20, 20);
    c.wz = clamp(c.wz + this.az * dt, -20, 20);
  }
  // it hits something at a point of the world whose surface looks to (nx, ny, nz): bounce 0 to 1, rub the friction. Gives how fast it came
  hit(px, py, pz, nx, ny, nz, bounce, rub) {
    const c = this.c,
      v = this.speed(px, py, pz, this.v || (this.v = {})),
      into = v.x * nx + v.y * ny + v.z * nz;
    if (into >= 0) return 0;
    const j = this.kick(px, py, pz, nx, ny, nz, -into * (1 + bounce));
    // so much speed the whole body has got from it: less than the corner that was hit
    this.got = j / this.P.mass;
    if (rub > 0) {
      this.speed(px, py, pz, v);
      const n = v.x * nx + v.y * ny + v.z * nz,
        x = v.x - nx * n,
        y = v.y - ny * n,
        z = v.z - nz * n,
        l = Math.sqrt(x * x + y * y + z * z);
      if (l > 1e-4) this.kick(px, py, pz, -x / l, -y / l, -z / l, l, j * rub);
    }
    c.hit = Math.max(c.hit || 0, -into);
    return -into;
  }
  // changes the speed of a point by dv along a direction, with not more than `most` of a push. Gives the push
  kick(px, py, pz, nx, ny, nz, dv, most = 1e12) {
    const c = this.c,
      x = px - this.gx,
      y = py - this.gy,
      z = pz - this.gz,
      a = y * nz - z * ny,
      b = z * nx - x * nz,
      d = x * ny - y * nx;
    this.light(a, b, d);
    const { ax, ay, az } = this,
      j = Math.min(
        most,
        dv / (1 / this.P.mass + (ay * z - az * y) * nx + (az * x - ax * z) * ny + (ax * y - ay * x) * nz),
      ),
      m = j / this.P.mass;
    c.vx += nx * m;
    c.vy += ny * m;
    c.vz += nz * m;
    c.wx += ax * j;
    c.wy += ay * j;
    c.wz += az * j;
    return j;
  }
  // it goes on for dt seconds
  move(dt) {
    const c = this.c,
      h = dt / 2,
      { q0: w, q1: x, q2: y, q3: z } = c,
      { wx: a, wy: b, wz: d } = c,
      n0 = w - h * (a * x + b * y + d * z),
      n1 = x + h * (a * w + b * z - d * y),
      n2 = y + h * (b * w + d * x - a * z),
      n3 = z + h * (d * w + a * y - b * x),
      l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2 + n3 * n3);
    this.gx += c.vx * dt;
    this.gy += c.vy * dt;
    this.gz += c.vz * dt;
    c.q0 = n0 / l;
    c.q1 = n1 / l;
    c.q2 = n2 / l;
    c.q3 = n3 / l;
    this.settle();
  }
  // from the centre of gravity back to the point on the ground, and onto the grid
  settle() {
    const c = this.c,
      { cg: h, back: k } = this.P;
    c.x = this.gx - 2 * (c.q1 * c.q2 - c.q0 * c.q3) * h - 2 * (c.q1 * c.q3 + c.q0 * c.q2) * k;
    c.y = this.gy - (1 - 2 * (c.q1 * c.q1 + c.q3 * c.q3)) * h - 2 * (c.q2 * c.q3 - c.q0 * c.q1) * k;
    c.z = this.gz - 2 * (c.q2 * c.q3 + c.q0 * c.q1) * h - (1 - 2 * (c.q1 * c.q1 + c.q2 * c.q2)) * k;
    tidy(c, MOVES);
    c.yaw = yaw(c);
  }
}
function tidy(c, keys) {
  for (const k of keys) c[k] = Math.round(c[k] * GRID) / GRID;
}
// where the nose looks: 0 north, clockwise
const yaw = (c) => Math.atan2(-2 * (c.q1 * c.q3 + c.q0 * c.q2), 1 - 2 * (c.q1 * c.q1 + c.q2 * c.q2)),
  // up with the nose, in radians
  nose = (c) => Math.asin(clamp(-2 * (c.q2 * c.q3 - c.q0 * c.q1), -1, 1));
// it stands upright on the spot, looking where it looked
function rise(c, up) {
  Object.assign(c, upright(c.yaw), { wx: 0, wy: 0, wz: 0, vx: 0, vy: 0, vz: 0 });
  c.y += up;
}
// a box of this size and mass; k: how much of the mass sits at the outside, 1 is a full box
const box = (mass, w, h, l, k = 1) => ({
  ix: ((mass * (h * h + l * l)) / 12) * k,
  iy: ((mass * (w * w + l * l)) / 12) * k,
  iz: ((mass * (w * w + h * h)) / 12) * k,
});

// the same body on ground that slopes: n is what points straight out of it
function along(c, n) {
  const w = 1 + n.y,
    l = Math.hypot(w, n.z, n.x),
    [a, x, z] = [w / l, n.z / l, -n.x / l],
    { q0, q1, q2, q3 } = c;
  c.q0 = a * q0 - x * q1 - z * q3;
  c.q1 = a * q1 + x * q0 - z * q2;
  c.q2 = a * q2 + z * q1 - x * q3;
  c.q3 = a * q3 + z * q0 + x * q2;
  return c;
}

export { along, box, clamp, MOVES, nose, Rigid, rise, tidy, upright, yaw };
