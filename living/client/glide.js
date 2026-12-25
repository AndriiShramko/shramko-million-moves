// How everything moves that hangs in space or swims under water: jets push it ahead and hold it on its way, and a computer keeps the nose where one steers. The jets have a
// strength that ends: too fast into a bend, and it is carried wide. docs/vehicles.md says why, rides.js has the numbers.
import { box, clamp, MOVES, Rigid, tidy, upright } from './rigid.js';

const { abs, atan, cos, exp, max, min, sin, sqrt } = Math;
// nod: up or down with the nose, bank: how far it leans
const OWN = ['nod', 'bank', 'boost'],
  PART = [...MOVES, ...OWN];
const MORE = 1.5;

const PLANS = new WeakMap();
function plan(V) {
  let P = PLANS.get(V);
  if (P) return P;
  const [w, h, l] = V.size;
  P = { mass: V.mass, cg: h / 2, back: 0, ...box(V.mass, w, h, l), half: [w / 2, h, l / 2] };
  PLANS.set(V, P);
  return P;
}
const stand = (V, { x, y, z, yaw = 0, v: go = 0 }) => ({
  x,
  y,
  z,
  yaw,
  vx: sin(yaw) * go,
  vy: 0,
  vz: -cos(yaw) * go,
  wx: 0,
  wy: 0,
  wz: 0,
  ...upright(yaw),
  nod: 0,
  bank: 0,
  boost: 0,
  air: 0,
  hit: 0,
  land: 0,
  slide: 0,
  revs: 0,
});
const R = new Rigid();
// yaw, then the nose, then the lean: how it stands, as w, x, y, z
function pose(c) {
  const a = cos(c.yaw / 2),
    b = -sin(c.yaw / 2),
    d = cos(c.nod / 2),
    e = sin(c.nod / 2),
    f = cos(c.bank / 2),
    g = -sin(c.bank / 2),
    w = a * d,
    x = a * e,
    y = b * d,
    z = -b * e;
  c.q0 = w * f - z * g;
  c.q1 = x * f + y * g;
  c.q2 = y * f - x * g;
  c.q3 = z * f + w * g;
}
// u: gas, brake, steer, slide as in wheels.js, lift: up and down, side: to the left and right without a turn
function step(c, u, dt, V, A) {
  const P = plan(V);
  c.hit = c.land = 0;
  R.load(c, P);
  A.walls(R, P.half, dt);
  const sx = sin(c.yaw),
    sz = -cos(c.yaw),
    f = c.vx * sx + c.vz * sz,
    r = -c.vx * sz + c.vz * sx,
    quick = abs(f),
    more = c.boost > 0 ? MORE : 1;
  if (c.boost > 0) c.boost = max(0, c.boost - dt);
  // ahead and back
  let a = u.hold ? 0 : u.gas * V.acc * more * (1 - f / V.top);
  if (u.brake > 0 && !u.gas && !u.hold)
    a = f > 0.3 ? -V.brake * u.brake : -V.acc * 0.6 * u.brake * clamp((V.back + f) / V.back, 0, 1);
  if (u.hold || (!u.gas && !u.brake)) a = clamp(-f * 0.6, -V.brake * 0.3, V.brake * 0.3);
  // sideways the jets hold it, as hard as they can; with the hand brake they let go
  const hold = V.grip * (u.slide ? 0.35 : 1),
    want = u.hold ? 0 : clamp(u.side || 0, -1, 1) * V.top * 0.4,
    s = clamp((want - r) / dt, -hold, hold),
    up = u.hold ? 0 : A.lead(c) * f + clamp(u.lift || 0, -1, 1) * V.rise,
    y = clamp((up - c.vy) / dt, -V.lift, V.lift),
    // the nose comes round as fast as the jets can bend the way
    rate = u.steer * min(V.turn, (V.grip * (u.slide ? 1.3 : 0.94)) / max(quick, 3));
  c.vx += (sx * a - sz * s) * dt;
  c.vz += (sz * a + sx * s) * dt;
  c.vy += y * dt;
  c.wy += (-rate - c.wy) * min(1, dt * 9);
  c.wx = c.wz = 0;
  c.nod += (clamp(atan(c.vy / max(6, quick)), -0.6, 0.6) - c.nod) * min(1, dt * 5);
  c.bank += (clamp(atan((-c.wy * f) / 14), -0.7, 0.7) - c.bank) * min(1, dt * 5);
  R.gx += c.vx * dt;
  R.gy += c.vy * dt;
  R.gz += c.vz * dt;
  c.x = R.gx - R.ux * P.cg;
  c.y = R.gy - R.uy * P.cg;
  c.z = R.gz - R.uz * P.cg;
  c.yaw -= c.wy * dt;
  if (abs(c.yaw) > Math.PI) c.yaw -= Math.sign(c.yaw) * 2 * Math.PI;
  tidy(c, [...MOVES.slice(0, 9), ...OWN]);
  // turned about its centre of gravity: the point underneath goes with it
  const ox = 2 * (c.q1 * c.q2 - c.q0 * c.q3),
    oy = 1 - 2 * (c.q1 * c.q1 + c.q3 * c.q3),
    oz = 2 * (c.q2 * c.q3 + c.q0 * c.q1);
  pose(c);
  c.x += (ox - 2 * (c.q1 * c.q2 - c.q0 * c.q3)) * P.cg;
  c.y += (oy - (1 - 2 * (c.q1 * c.q1 + c.q3 * c.q3))) * P.cg;
  c.z += (oz - 2 * (c.q2 * c.q3 + c.q0 * c.q1)) * P.cg;
  tidy(c, MOVES);
  c.slide = u.slide && quick > 5 ? min(1, abs(r) / 5) : 0;
  c.revs = clamp(0.3 + (0.5 * quick) / V.top + 0.2 * abs(u.gas), 0, 1) * (1 - 0.3 * exp(-sqrt(quick)));
}

export { PART, plan, stand, step };
