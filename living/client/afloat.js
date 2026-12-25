// How a boat moves: a stiff hull cut into strips from bow to stern, left and right. What is under water is carried, what pushes water down is lifted, and so it rises, planes,
// jumps over waves and leans into a bend. A propeller at the stern pushes only in the water, its leg is the rudder and needs speed. Why this law and where it comes from:
// docs/vehicles.md. The numbers of a boat: rides.js. Nothing here lifts it but the water.
import { box, clamp, MOVES, Rigid, rise, tidy, upright } from './rigid.js';

const { abs, atan2, cos, log10, max, min, PI, sin, sqrt, tan } = Math;
// what of it travels. turn: how far the engine is turned, push: how hard the propeller pushes, t: the clock of the waves, the rest as in wheels.js
const OWN = ['turn', 'push', 't', 'boost', 'air', 'over'],
  PART = [...MOVES, ...OWN];
const WATER = 1000,
  THICK = 1.1e-6, // how thick water is, for the friction of the skin
  N = 6, // so many strips
  PILE = PI / 2, // water piles up at a V that comes down on it: wetter than it is deep
  CROSS = 1.3, // the drag of a plate that is pushed flat through water
  GOOD = 0.7, // what is left of the engine behind gears and propeller
  MORE = 1.5,
  LIVELY = 115; // watts for every kilogram: up to there a hull bears the whole wheel

const PLANS = new WeakMap();
// how much of a half section (from the keel to the side) is under water when its keel is d deep: h how high the V is, b half the beam
const wet = (d, h, b, deck) => (d <= 0 ? 0 : d < h ? (d * d * b) / (2 * h) : (h * b) / 2 + (min(d, deck) - h) * b);
function plan(V) {
  let P = PLANS.get(V);
  if (P) return P;
  const [w, h, l] = V.size,
    dl = l / N,
    b = V.beam / 2,
    strips = Array.from({ length: N }, (_, i) => {
      const z = (i + 0.5) * dl - l / 2,
        bow = clamp((-z / l - 0.08) / 0.42, 0, 1);
      // towards the bow the keel rises, the hull gets narrow and its V steep
      return { z, up: 0.42 * h * bow * bow, b: b * (1 - 0.45 * bow * bow), v: tan(V.vee * (1 + 0.8 * bow)) };
    }),
    lifts = (d) => strips.reduce((s, q) => s + 2 * wet(d - q.up, q.b * q.v, q.b, h) * dl * WATER, 0);
  // how deep it sits when it stands still
  let lo = 0,
    hi = h;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (lifts(m) < V.mass) lo = m;
    else hi = m;
  }
  P = {
    mass: V.mass,
    cg: V.high,
    back: V.aft * l,
    ...box(V.mass, w, h, l, 0.8),
    half: [w / 2, h * 0.6, l / 2],
    deep: hi,
    strips,
    dl,
    disk: PI * V.wheel * V.wheel,
    leg: V.wheel * 0.9,
  };
  PLANS.set(V, P);
  return P;
}

const R = new Rigid(),
  p = { x: 0, y: 0, z: 0 },
  v = { x: 0, y: 0, z: 0 },
  sea = { y: 0, v: 0 },
  M = [0, 0], // what the strip before pushes down, left and right
  F = {};
// how heavy the hull feels at a point when it is pushed along n
function felt(P, n) {
  const x = p.x - R.gx,
    y = p.y - R.gy,
    z = p.z - R.gz,
    a = y * n.z - z * n.y,
    b = z * n.x - x * n.z,
    d = x * n.y - y * n.x;
  R.light(a, b, d);
  return 1 / (1 / P.mass + R.ax * a + R.ay * b + R.az * d);
}
const n = { x: 0, y: 0, z: 0 };

// one strip of one side: carried, lifted, rubbed
function strip(c, i, k, q, dt, V, P, A, go, fast) {
  R.spot(0, q.up - P.deep, q.z, p);
  if (!A.sea(p.x, p.z, c.t, sea)) {
    M[k] = 0;
    return 0;
  }
  const s = k ? 1 : -1,
    h = q.b * q.v,
    // how deep the keel of this side is; when it leans, one side is deeper
    x0 = s * q.b * 0.5,
    y0 = q.up - P.deep + h * 0.5;
  R.spot(x0, y0, q.z, p);
  const d = (sea.y - p.y) / max(0.3, R.uy) + h * 0.5;
  if (d <= 0) {
    M[k] = 0;
    return 0;
  }
  const w = min(q.b, (d * PILE) / q.v),
    l = 1 / sqrt(1 + q.v * q.v);
  // down and out of the panel, in the world
  n.x = (s * R.rx * q.v - R.ux) * l;
  n.y = (s * R.ry * q.v - R.uy) * l;
  n.z = (s * R.rz * q.v - R.uz) * l;
  R.speed(p.x, p.y, p.z, v);
  v.y -= sea.v;
  const vn = v.x * n.x + v.y * n.y + v.z * n.z,
    into = max(0, vn),
    mass = (WATER * PI * w * w) / 4,
    pushed = mass * into,
    // the water leaves this strip with more than it brought from the one before
    lift = go > 0 ? go * max(0, pushed - M[k]) : 0,
    hit = w < q.b ? ((WATER * PI * w) / 2) * ((PILE * max(0, -v.y)) / q.v) * into * P.dl : 0,
    flat = 0.5 * WATER * CROSS * w * P.dl * into * into,
    all = lift + hit + flat,
    // solved with the speed it changes, so that nothing trembles
    soft = into > 1e-3 ? 1 / (1 + ((all / into) * 2 * dt * 2) / felt(P, n)) : 1,
    f = all * soft;
  M[k] = pushed;
  R.force(p.x, p.y, p.z, -n.x * f, -n.y * f, -n.z * f);
  // carried: at speed the water has left the stern before it can push there
  const area = wet(d, h, q.b, V.size[1]),
    up = area * P.dl * WATER * A.pull * (1 - 0.5 * fast);
  R.force(p.x, p.y, p.z, 0, up, 0);
  // the skin rubs, and the hull does not like to go sideways
  const skin = (w * sqrt(1 + q.v * q.v) + max(0, d - h)) * P.dl,
    quick = sqrt(v.x * v.x + v.y * v.y + v.z * v.z),
    re = max(1e5, (quick * V.size[2] * 0.7) / THICK),
    cf = 0.08 / (log10(re) - 2) ** 2,
    rub = 0.5 * WATER * V.skin * cf * skin * quick,
    vs = v.x * R.rx + v.y * R.ry + v.z * R.rz,
    keel = 0.5 * WATER * V.keel * min(d, V.size[1] * 0.5) * P.dl * (0.8 * abs(vs) + 0.7 * max(0, go)),
    side = (-vs * keel) / (1 + (keel * 3 * dt) / (P.mass * 0.3));
  R.force(p.x, p.y, p.z, -v.x * rub + R.rx * side, -v.y * rub + R.ry * side, -v.z * rub + R.rz * side);
  // a square stern: water that has not closed behind it no longer pushes it on
  if (i === N - 1 && go > 0) {
    const dry = clamp((go * go) / (A.pull * max(0.05, d)) / 9, 0, 1),
      pull = area * (WATER * A.pull * d * 0.4 * dry + 0.5 * WATER * 0.25 * go * go * (1 - dry));
    R.force(p.x, p.y, p.z, R.bx * pull, R.by * pull, R.bz * pull);
  }
  return 1;
}
// the propeller: a disk that throws water back. The same power pushes hard when standing and less with speed
function thrust(power, speed, disk) {
  if (power <= 0) return 0;
  const a = 2 * WATER * disk,
    s = max(0, speed);
  let t = min(power / max(s, 0.1), Math.cbrt(a * power * power));
  for (let i = 0; i < 4; i++) {
    const r = sqrt((s * s) / 4 + t / a),
      f = t * (s / 2 + r) - power;
    t = max(0, t - f / (s / 2 + r + t / (2 * a * max(r, 0.05))));
  }
  return t;
}
function stern(c, u, dt, V, P, A, go) {
  // help: at speed the wheel turns the engine only a little, with the slide a bit more. All the way would roll the boat over, a light one with a strong engine first.
  // And when it leans far, it gives way, as a driver does who feels it
  const ease = V.help ? min(1, sqrt((LIVELY * V.mass) / V.power)) : 1,
    calm = V.help ? clamp((R.uy - 0.7) / 0.15, 0, 1) : 1,
    aim = u.steer * V.lock * calm * (V.help ? clamp(((u.slide ? 11 : 9) * ease) / max(go, 1), 0.3 * ease, 1) : 1);
  c.turn += clamp(aim - c.turn, -2.5 * dt, 2.5 * dt);
  if (c.boost > 0) c.boost = max(0, c.boost - dt);
  R.spot(0, -P.deep - V.wheel, V.size[2] / 2 + 0.1, p);
  const wetness = A.sea(p.x, p.z, c.t, sea) ? clamp((sea.y - p.y) / V.wheel, 0, 1) : 0,
    gas = u.hold ? 0 : u.gas > 0 ? u.gas * calm : u.brake > 0 ? -u.brake : 0,
    // a propeller is cut for the top speed: far below it, it holds the engine back. V.prop: how much of the engine is left when standing, a racing one slips and leaves more
    all = V.power * GOOD * (V.prop + (1 - V.prop) * clamp(go / (V.top * 0.9), 0, 1)) * (c.boost > 0 ? MORE : 1),
    s = go * (gas < 0 ? -1 : 1);
  let f = thrust(all * abs(gas), s, P.disk) * (gas < 0 ? -0.45 : 1);
  if (gas > 0) f *= clamp((V.top - go) / (V.top * 0.12), 0, 1);
  if (gas < 0) f *= clamp((V.back + go) / V.back, 0, 1);
  // an engine needs a moment to run up
  c.push += clamp(f - c.push, -V.mass * 40 * dt, V.mass * 25 * dt);
  // the engine turns its foot; what it throws to the left pushes the stern to the right. And it tilts it by itself, so that the bow stands as it runs best
  const t = -c.turn,
    e = V.help ? clamp((V.nose + R.by) * 2, -0.1, 0.22) : 0,
    k = cos(e),
    hx = (-R.bx * cos(t) + R.rx * sin(t)) * k - R.ux * sin(e),
    hy = (-R.by * cos(t) + R.ry * sin(t)) * k - R.uy * sin(e),
    hz = (-R.bz * cos(t) + R.rz * sin(t)) * k - R.uz * sin(e),
    sx = R.rx * cos(t) + R.bx * sin(t),
    sy = R.ry * cos(t) + R.by * sin(t),
    sz = R.rz * cos(t) + R.bz * sin(t);
  R.speed(p.x, p.y, p.z, v);
  const va = v.x * hx + v.y * hy + v.z * hz,
    vs = v.x * sx + v.y * sy + v.z * sz,
    q = sqrt(va * va + vs * vs),
    a = clamp(atan2(vs, max(abs(va), 0.3)), -0.45, 0.45),
    leg = 0.5 * WATER * P.leg * V.wheel * 2 * 2.6 * V.rudder * a * q * q * wetness,
    limit = P.mass * 40;
  const side = clamp(-leg / (1 + (abs(leg / (abs(vs) + 0.05)) * 4 * dt) / P.mass), -limit, limit),
    w = c.push * wetness,
    slow = 0.5 * WATER * P.leg * V.wheel * 0.03 * q * wetness;
  R.force(p.x, p.y, p.z, hx * w + sx * side - v.x * slow, hy * w + sy * side, hz * w + sz * side - v.z * slow);
  return wetness;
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
  turn: 0,
  push: 0,
  t: 0,
  boost: 0,
  air: 0,
  over: 0,
  hit: 0,
  land: 0,
  slide: 0,
  revs: 0,
});
function step(c, u, dt, V, A) {
  const P = plan(V);
  c.hit = 0;
  c.land = 0;
  c.t += dt;
  R.load(c, P);
  A.walls(R, P.half, dt);
  const go = -(c.vx * R.bx + c.vy * R.by + c.vz * R.bz),
    fast = clamp(go / sqrt(A.pull * V.beam) / 3, 0, 1),
    fell = -c.vy;
  let on = 0;
  M[0] = M[1] = 0;
  for (let i = 0; i < N; i++) for (const k of [0, 1]) on += strip(c, i, k, P.strips[i], dt, V, P, A, go, fast);
  if (on) {
    if (c.air > 0.2) c.land = max(0.01, fell);
    c.air = 0;
  } else c.air += dt;
  stern(c, u, dt, V, P, A, go);
  const quick = sqrt(c.vx * c.vx + c.vy * c.vy + c.vz * c.vz),
    wind = 0.6 * A.air * V.drag * quick;
  R.force(R.gx, R.gy, R.gz, -c.vx * wind, -c.vy * wind - V.mass * A.pull, -c.vz * wind);
  // water around a hull that rolls and pitches slows it down
  if (on) {
    const k = (on / (2 * N)) * P.mass * V.beam * V.beam * 1.2;
    R.tx -= c.wx * k;
    R.ty -= c.wy * k;
    R.tz -= c.wz * k;
  }
  R.drive(dt);
  land(P, A);
  R.move(dt);
  tidy(c, OWN);
  const side = c.vx * R.rx + c.vz * R.rz;
  c.slide = on && quick > 5 ? min(1, max(0, abs(side) / quick - 0.08) * 4) : 0;
  c.revs = clamp(0.25 + 0.75 * (abs(c.push) / (V.mass * 4 + abs(c.push))) + (0.4 * abs(go)) / V.top, 0.2, 1);
  if (R.uy < 0.3) c.over += quick < 3 ? dt : dt * 0.4;
  else c.over = 0;
  if (c.over > 1.2) {
    rise(c, 0.4);
    c.over = 0;
  }
}
// its keel on a beach or a rock
function land(P, A) {
  for (let i = 0; i < 4; i++) {
    R.spot(i & 1 ? P.half[0] * 0.5 : -P.half[0] * 0.5, -P.deep, i & 2 ? P.half[2] : -P.half[2] * 0.7, p);
    if (!A.floor(p.x, p.y, p.z, F) || F.y <= p.y) continue;
    R.hit(p.x, p.y, p.z, F.nx, F.ny, F.nz, 0.05, 0.6);
    R.gy += (F.y - p.y) * 0.3;
  }
}

// The waves of a place, high: from the middle to the top, in metres. Everybody sees the same ones at the same moment of the clock
// [share of the height, how close they follow each other along x and along z, how fast they come]: the law swims on these, and the picture is drawn with these (stage-water.js)
const SEA = [
  [0.6, 9, 0.4],
  [0.28, 5.1, 1.7],
  [0.12, 2.8, -0.9],
].map(([a, long, turn]) => {
  const k = (2 * PI) / long;
  return [a, k * cos(turn), k * sin(turn), sqrt(9.81 * k)];
});
function waves(x, z, t, high, o) {
  o.y = o.v = 0;
  if (!high) return o;
  for (const [a, kx, kz, w] of SEA) {
    const f = kx * x + kz * z - w * t;
    o.y += high * a * sin(f);
    o.v -= high * a * w * cos(f);
  }
  return o;
}

export { PART, plan, SEA, stand, step, waves };
