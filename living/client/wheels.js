// How everything on four wheels moves: a stiff body on four springs, each wheel with a tyre that gives way little by little, an engine with gears, brakes, a hand brake.
// Whatever a car does, it does because of these forces: it dives, leans, locks, spins its wheels, drifts, jumps, rolls over. Why this law and where it comes from:
// docs/vehicles.md. The numbers of a vehicle: rides.js. A car has no way to leave the ground by its sticks: nothing here pushes it up but the ground.
import { bump } from './grounds.js';
import { box, clamp, MOVES, Rigid, rise, tidy, upright } from './rigid.js';

const { abs, atan, atan2, cos, hypot, max, min, sign, sin, sqrt } = Math;
// what of it travels between the page and the judge. w: how fast the rim of each wheel goes round, g: how high the ground under it is, turn: how far the front wheels are
// turned, boost: so many seconds the engine gives more, air: so many seconds no wheel has touched the ground, over: so long it has lain on its side
const OWN = ['w0', 'w1', 'w2', 'w3', 'g0', 'g1', 'g2', 'g3', 'turn', 'gear', 'shift', 'boost', 'air', 'over'],
  PART = [...MOVES, ...OWN],
  W = ['w0', 'w1', 'w2', 'w3'],
  H = ['g0', 'g1', 'g2', 'g3'];
const RISE = 2.4, // the slope of the curve of a tyre at its beginning, against its peak
  SLOW = 1.2, // metres a second: below it the slip is counted against this speed
  SPIN = 0.6, // and a wheel that slips by less than this is not yet a spinning one
  FADE = 0.06, // a tyre with twice the load does not hold twice as much
  SAFE = 0.95, // the help goes so near to the bend in which a car would fall over
  LOST = 0.83, // what is left of the engine behind gears and chains, and what it needs to turn itself faster
  WIDE = 0.6, // radians: with help a drift settles near this angle
  MORE = 1.5, // with a good start the engine gives so much more for a moment
  CLIMB = 3, // so many metres a second a wheel climbs up over the edge of a step
  EVEN = 9; // with help a car in the air turns its wheels towards where it will land, so quickly

// how strongly a tyre holds for a slip of s times the one of its peak, 1 at the peak, `tail` when it slides; and how steep the curve is there
function curve(s, tail, o) {
  if (s < 1) {
    const d = 1 + s * (s + RISE - 2);
    o.f = (RISE * s) / d;
    o.d = (RISE * (1 - s * s)) / (d * d);
  } else {
    const k = min(1, (s - 1) / 3);
    o.f = 1 - (1 - tail) * k * k * (3 - 2 * k);
    o.d = 0;
  }
  return o;
}
// the torque of an engine over its speed, 1 at its best
const torque = (x) => 1 - 1.1 * (x - 0.7) * (x - 0.7);

// what follows from the numbers of a vehicle, worked out once
const PLANS = new WeakMap();
function plan(V) {
  let P = PLANS.get(V);
  if (P) return P;
  const [w, h, l] = V.size,
    n = V.gears,
    first = V.low,
    s = 2 * Math.PI * V.spring,
    load = [V.front / 2, V.front / 2, (1 - V.front) / 2, (1 - V.front) / 2].map((k) => k * V.mass);
  P = {
    mass: V.mass,
    cg: V.high,
    back: V.base * (0.5 - V.front),
    ...box(V.mass, w * 0.8, h * 0.7, l * 0.85),
    // the box of it, for walls and for the roof on the ground
    half: [w / 2, h, l / 2],
    clear: V.clear,
    x: [-V.track / 2, V.track / 2, -V.track / 2, V.track / 2],
    z: [-V.base / 2, -V.base / 2, V.base / 2, V.base / 2],
    load,
    stiff: load.map((m) => m * s * s),
    damp: load.map((m) => 2 * V.damp * s * m),
    speeds: n ? Array.from({ length: n }, (_, i) => first * (V.top / first) ** (n > 1 ? i / (n - 1) : 1)) : null,
    share: [V.drive / 2, V.drive / 2, (1 - V.drive) / 2, (1 - V.drive) / 2],
    // how much sideways it bears before it falls over, in g: narrow and high is little, and on soft springs it hangs out of the bend
    bear: ((V.track / 2 / V.high) * SAFE) / (1 + (9.81 * V.high * 4) / (s * s * V.track * V.track)),
  };
  PLANS.set(V, P);
  return P;
}

const R = new Rigid(),
  p = { x: 0, y: 0, z: 0 },
  v = { x: 0, y: 0, z: 0 },
  C = { f: 0, d: 0 },
  // of each wheel: where it touches, the ground there, how it is loaded, how well it holds
  T = Array.from({ length: 4 }, () => ({ on: false, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, g: null, load: 0, mu: 0 }));

// ---------- the parts of one step ----------
// springs and dampers: how hard each wheel is pressed onto the ground. A wheel rolls up over an edge, it does not jump up at once
function springs(c, dt, V, P, A) {
  const fast = hypot(c.vx, c.vz);
  let on = 0,
    deep = 0,
    fall = 0;
  for (let i = 0; i < 4; i++) {
    const t = T[i];
    // nothing is left of the last step: it may have been the one of another car
    t.load = t.mu = 0;
    t.edge = false;
    R.spot(P.x[i], 0, P.z[i], p);
    t.on = R.uy > 0.25 && A.floor(p.x, p.y, p.z, t);
    if (!t.on) {
      c[H[i]] = p.y;
      continue;
    }
    // as quickly as the slope of the ground lifts it; what rises quicker is a step
    const y = t.y + bump(t.g, p.x, p.z),
      tan = t.edge ? 0 : sqrt(1 - t.ny * t.ny) / t.ny,
      climb = max(CLIMB, fast * (tan + 0.15) + 1),
      up = (c[H[i]] = y > c[H[i]] ? min(y, max(c[H[i]], p.y - V.travel) + climb * dt) : y),
      e = (up - p.y) * t.ny;
    t.x = p.x;
    t.y = up;
    t.z = p.z;
    R.speed(p.x, up, p.z, v);
    const n = v.x * t.nx + v.y * t.ny + v.z * t.nz,
      over = e - V.travel,
      // a spring that is through hits its stop: that is hard, gives little back, and what is left hits the floor of the car (shell)
      f =
        P.load[i] * A.pull +
        P.stiff[i] * (min(e, V.travel) + (over > 0 ? min(over * (n > 0 ? 2 : 8), V.travel * 6) : 0)) -
        P.damp[i] * n;
    if (e < (-P.load[i] * A.pull) / P.stiff[i] || f <= 0) continue;
    if (n < fall) fall = n;
    if (over > deep) deep = over;
    t.load = f;
    t.mu =
      V.grip *
      (t.g.mu + (1 - t.g.mu) * (t.g.peak > 0.4 ? V.bite : 0)) *
      clamp(1 - FADE * (f / (P.mass * A.pull * 0.25) - 1), 0.7, 1.1);
    on++;
    R.force(p.x, up, p.z, t.nx * f, t.ny * f, t.nz * f);
  }
  if (on) {
    if (c.air > 0.12) c.land = max(0.01, -fall);
    c.air = 0;
  } else c.air += dt;
  return deep;
}
// The front wheels: a hand turns them as far as they still hold at this speed, and in a slide they turn by themselves to where the car really goes, as real ones do
function steering(c, u, dt, V, P, A, f) {
  // where the front and the rear axle go, against where the body looks: a rear axle that goes sideways is sliding
  const [slip, tail] = [P.z[0], P.z[2]].map((z) => {
      R.spot(0, 0, z, p);
      R.speed(p.x, p.y, p.z, v);
      return f > 2 ? atan2(v.x * R.rx + v.y * R.ry + v.z * R.rz, f) : 0;
    }),
    mu = max(T[0].mu, T[1].mu) || V.grip,
    // help: never further than the tyres hold, nor than a high car bears before it falls over
    hold = min(1, P.bear / mu),
    most = V.help
      ? min(V.lock, atan((V.base * mu * hold * A.pull) / max(1, f * f)) + V.slip[0] * 1.1 * hold * hold)
      : V.lock,
    k = V.help ? clamp((abs(tail) - V.slip[1]) / 0.12, 0, 1) : 0,
    // the further the tail is out, the less a hand that holds on turns it further in
    less = u.steer * tail < 0 ? 1 - k * min(1.8, abs(tail) / WIDE) : 1,
    all = k ? max(V.lock, 0.85) : V.lock,
    // help: with the wheels of the inner side in the air it does not turn in any further, so a high one does not roll over
    [a, b, d, e] = T,
    lean = (a.load + d.load - b.load - e.load) / max(1, a.load + d.load + b.load + e.load),
    tip = V.help && u.steer * lean > 0 ? 1 - 1.4 * clamp((abs(lean) - 0.62) / 0.3, 0, 1) : 1,
    aim = clamp(u.steer * most * less * tip + k * slip, -all, all);
  c.turn += clamp(aim - c.turn, -8 * dt, 8 * dt);
}
// which gear, and how hard the engine pushes at the rims of the wheels it drives
function engine(c, gas, dt, V, P, f, rim) {
  if (c.boost > 0) c.boost = max(0, c.boost - dt);
  if (c.shift > 0) c.shift = max(0, c.shift - dt);
  const all = V.power * LOST * (c.boost > 0 ? MORE : 1),
    S = P.speeds;
  if (gas < 0) return (gas * all * clamp((V.back + rim) / V.back, 0, 1)) / (0.9 * (S ? S[0] : V.low));
  rim = abs(rim);
  if (!S) return (gas * all * clamp((V.top - rim) / 0.8, 0, 1)) / max(rim, V.low);
  if (f > S[c.gear] * 0.97 && c.gear < S.length - 1 && !c.shift && gas > 0) {
    c.gear++;
    c.shift = V.shift;
  } else if (c.gear > 0 && f < S[c.gear - 1] * 0.82) c.gear--;
  if (c.shift) return 0;
  const x = rim / S[c.gear],
    pull = (gas * all * torque(max(x, 0.45)) * clamp(1 - (x - 1) * 25, 0, 1)) / (0.9 * S[c.gear]);
  return pull - ((1 - gas) * 0.09 * all * clamp(x * 3, 0, 1)) / S[c.gear];
}
// one tyre: the force between its slip and the ground, solved together with the speed of its wheel. drive, stop: what engine and brakes do at its rim
function tyre(c, i, dt, V, P, drive, stop, dir) {
  const t = T[i],
    m = V.spin / dt,
    was = c[W[i]];
  if (!t.load) {
    const w = was + drive / m;
    c[W[i]] = abs(w) <= stop / m ? 0 : w - (sign(w) * stop) / m;
    return;
  }
  // ahead and to the side of the wheel, along the ground
  const s = i < 2 ? c.turn : 0,
    hx = -R.bx * cos(s) + R.rx * sin(s),
    hy = -R.by * cos(s) + R.ry * sin(s),
    hz = -R.bz * cos(s) + R.rz * sin(s),
    n = hx * t.nx + hy * t.ny + hz * t.nz,
    l = 1 / sqrt(max(1e-6, 1 - n * n)),
    ax = (hx - t.nx * n) * l,
    ay = (hy - t.ny * n) * l,
    az = (hz - t.nz * n) * l,
    sx = ay * t.nz - az * t.ny,
    sy = az * t.nx - ax * t.nz,
    sz = ax * t.ny - ay * t.nx;
  R.speed(t.x, t.y, t.z, v);
  const va = v.x * ax + v.y * ay + v.z * az,
    vs = v.x * sx + v.y * sy + v.z * sz,
    base = max(abs(va), abs(was), SLOW),
    pa = V.slip[2] * base,
    ps = V.slip[i < 2 ? 0 : 1] * base,
    a = (was - va) / pa,
    b = -vs / ps,
    q = hypot(a, b),
    most = t.mu * t.load;
  curve(q, t.g.tail, C);
  // how much force each metre a second of slip gives. What the car gains by it in this step is counted in: near a stand a tyre is stiffer than a step is short
  const hard = (most * (q < 1e-4 ? RISE : C.f / q)) / pa,
    k = hard / (1 + (hard * dt) / P.load[i]),
    soft = 1 / (1 + (((most * C.d) / ps) * dt) / P.load[i]);
  // help: engine and brakes leave the tyre what it needs for the bend, and let go of a wheel that spins or locks. The hand brake knows no help
  if (V.help) {
    const left = most * sqrt(max(0.12, 1 - min(1, b * b))) * (abs(was - va) > max(pa, SPIN) ? 0.4 : 1);
    if (dir || abs(a) > 4) drive = clamp(drive, -left, left);
    if (stop < 1e8) stop = min(stop, left * 0.97);
  }
  stop += t.load * t.g.roll;
  const free = (m * was + drive + k * va) / (m + k),
    brake = stop / (m + k),
    w = abs(free) <= brake ? 0 : free - sign(free) * brake;
  c[W[i]] = w;
  let fa = k * (w - va),
    fs = ((most * (q < 1e-4 ? RISE : C.f / q)) / ps) * -vs * soft;
  const all = hypot(fa, fs);
  if (all > most) {
    fa *= most / all;
    fs *= most / all;
  }
  R.force(t.x, t.y, t.z, ax * fa + sx * fs, ay * fa + sy * fs, az * fa + sz * fs);
}
// help in the air: who jumps off an edge would dive over the nose, because the front wheels leave the ground first
function fly(c, dt) {
  const v2 = hypot(c.vx, c.vy, c.vz),
    k = v2 > 4 ? (0.6 * c.vy) / (v2 * v2) : 0,
    ux = -c.vx * k,
    uy = 1 - c.vy * k,
    uz = -c.vz * k,
    turn = c.wx * R.ux + c.wy * R.uy + c.wz * R.uz;
  c.wx += ((R.uy * uz - R.uz * uy) * EVEN - (c.wx - turn * R.ux) * 4) * dt;
  c.wy += ((R.uz * ux - R.ux * uz) * EVEN - (c.wy - turn * R.uy) * 4) * dt;
  c.wz += ((R.ux * uy - R.uy * ux) * EVEN - (c.wz - turn * R.uz) * 4) * dt;
}
// the corners of the body on the ground: the belly after a hard landing, the roof when it has rolled over
function shell(V, P, A) {
  const [w, h, l] = P.half;
  let deep = 0;
  for (let i = 0; i < (R.uy < 0.9 ? 8 : 4); i++) {
    R.spot(i & 1 ? w : -w, i & 4 ? h : P.clear, i & 2 ? l : -l, p);
    const o = T[0];
    if (!A.floor(p.x, p.y, p.z, o) || o.y <= p.y) continue;
    deep = max(deep, (o.y - p.y) * o.ny);
    R.hit(p.x, p.y, p.z, o.nx, o.ny, o.nz, 0.12, 0.45 * o.g.mu);
  }
  R.gy += min(deep * 0.5, 0.03);
}

// ---------- the law ----------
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
  w0: go,
  w1: go,
  w2: go,
  w3: go,
  g0: y,
  g1: y,
  g2: y,
  g3: y,
  turn: 0,
  gear: 0,
  shift: 0,
  boost: 0,
  air: 0,
  over: 0,
  hit: 0,
  land: 0,
  slide: 0,
  revs: 0,
});
// u: gas and brake 0 to 1, steer -1 to 1, slide the hand brake, hold: something holds it in its place
function step(c, u, dt, V, A) {
  const P = plan(V);
  c.hit = 0;
  c.land = 0;
  R.load(c, P);
  A.walls(R, P.half, dt);
  const f = -(c.vx * R.bx + c.vy * R.by + c.vz * R.bz),
    quick = hypot(c.vx, c.vy, c.vz),
    deep = springs(c, dt, V, P, A);
  steering(c, u, dt, V, P, A, f);
  // the brake pedal drives back when it stands, the gas brakes when it rolls back. Left alone it stays where it stands
  let gas = u.gas,
    stop = u.brake;
  if (u.brake > 0 && !u.gas && (f < -0.3 || quick < 0.6)) {
    gas = -u.brake;
    stop = 0;
  } else if (u.gas > 0 && f < -0.8) {
    gas = 0;
    stop = u.gas;
  }
  if (u.hold || (!u.gas && !u.brake && quick < 0.5)) {
    gas = 0;
    stop = 1;
  }
  let rim = 0,
    load = 1;
  for (let i = 0; i < 4; i++) {
    rim += c[W[i]] * P.share[i];
    load += T[i].load;
  }
  const side = c.vx * R.rx + c.vy * R.ry + c.vz * R.rz,
    dir = !u.slide && abs(side) < 0.25 * abs(f) + 1,
    // help: when the tail comes round too far, the front wheel on the outside is braked and holds it, as the computer of a real car does
    round = -(c.wx * R.ux + c.wy * R.uy + c.wz * R.uz),
    far = V.help && f > 3 && side * round < 0 ? clamp((abs(side) / f + abs(round) * 0.25 - WIDE) * 2, 0, 1) : 0;
  if (far) gas = min(gas, 1 - far);
  const push = engine(c, gas, dt, V, P, f, rim);
  for (let i = 0; i < 4; i++)
    tyre(
      c,
      i,
      dt,
      V,
      P,
      push * P.share[i],
      u.slide && i > 1
        ? 1e9
        : (max(stop, i === (round > 0 ? 0 : 1) ? far * 2 : 0) * V.brake * V.mass * T[i].load) / load +
            (T[i].load ? 0 : stop * 50),
      dir,
    );
  const wind = 0.6 * A.air * V.drag * quick;
  R.force(R.gx, R.gy, R.gz, -c.vx * wind, -c.vy * wind - V.mass * A.pull, -c.vz * wind);
  R.drive(dt);
  if (V.help && c.air > 0.04 && R.uy > 0) fly(c, dt);
  if (deep > 0 || R.uy < 0.9) shell(V, P, A);
  R.move(dt);
  tidy(c, OWN);
  c.slide = !c.air && quick > 4 ? min(1, max(0, abs(side) / quick - 0.12) * 3 + (u.slide ? 0.5 : 0)) : 0;
  c.revs = P.speeds ? clamp(abs(rim) / P.speeds[c.gear], 0.15, 1.05) : clamp(0.3 + abs(gas) * 0.5, 0, 1);
  // on its side or on its roof it is set on its wheels again
  if (R.uy < 0.45) c.over += quick < 2.5 ? dt : dt * 0.4;
  else c.over = 0;
  if (c.over > 1.2) {
    rise(c, 0.3);
    c.over = 0;
    for (let i = 0; i < 4; i++) c[W[i]] = 0;
  }
}

export { curve, PART, plan, stand, step };
