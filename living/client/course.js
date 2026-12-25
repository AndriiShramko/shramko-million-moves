// A race course made from data: a line of places becomes a road with gates, coins and a grid. The page draws it and drives on it, the server judges on it: both build it here.
// Everything is counted in the size of the vehicle: a car of half the size on a road of half the size drives like a big one. frame says how the course lies in the world.
import { trial } from './bodies.js';
import { ground } from './grounds.js';
import * as W from './ribbon.js';

const { Ribbon, GAP, LEFT, RIGHT, CROSS } = W,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// GRID: places at the start. HIGH: how much room a vehicle needs above it. RUN: metres behind the finish of a way from here to there
const GRID = 8,
  HIGH = 3,
  RUN = 12,
  HOME = 9.81;
// d: { road: [[x, y, z, width, flags]] in steps of the world, size, V, line, laps, coins }. GAP at a point: a jump there; LEFT, RIGHT: from there to the next point no wall on that side
function build(d) {
  const s = d.size,
    at = d.road[0],
    frame = { x: at[0], y: 0, z: at[2], s },
    V = d.V,
    main = new Ribbon(
      d.road.map((p) => [
        (p[0] - frame.x) / s,
        p[1] / s,
        (p[2] - frame.z) / s,
        p[3] / 2 / s,
        (p[4] || 0) & (LEFT | RIGHT),
      ]),
      !d.line,
      { soft: 3 },
    );
  const two = main.hw[0] > 2.6,
    slots = Array.from({ length: GRID }, (_, i) => ({
      back: 4 + (two ? i * 1.5 : i * 2.4),
      lat: two ? (i % 2 ? 0.45 : -0.45) * (main.hw[0] - 0.6) : 0,
    })),
    s0 = d.line ? slots[GRID - 1].back + 3 : 0,
    goal = d.line ? main.len - s0 - RUN : main.len;
  const K = {
    main,
    cut: null,
    ways: [main],
    gates: [0],
    slots,
    coins: [],
    V,
    place: {
      ground: ground(d.ground),
      pull: d.pull || HOME,
      air: d.air === undefined ? 1 : d.air,
      high: d.waves === undefined ? 0.04 : d.waves,
    },
    frame,
    line: !!d.line,
    timed: !!d.time,
    laps: d.line ? 1 : d.laps || 1,
    s0,
    goal,
    shut: [],
    jumps: [],
    cross: [],
  };
  if (goal < 30) return K;
  const n = main.n;
  drive(K);
  // a bend that is tighter than the road is wide would fold it up: there it gets narrower
  for (let i = 0; i < n; i++) {
    const k = Math.abs(main.k[i]);
    if (k * main.hw[i] > 0.8) {
      main.hw[i] = Math.max(1.4, 0.8 / k);
      if (k * main.hw[i] > 1.05) K.tight = share(K, d, i);
    }
  }
  // the narrowest bend of all, when this vehicle has to brake and swing to get round it
  let m = 0;
  for (let i = 1; i < n; i++) if (Math.abs(main.k[i]) > Math.abs(main.k[m])) m = i;
  const turn = trial(V, K.place).tight;
  if (Math.abs(main.k[m]) * turn > 1.2) K.swing = [share(K, d, m), turn];
  d.road.forEach((p, i) => {
    if (p[4] & GAP && !jump(K, d, p)) K.shut.push(i + 1);
  });
  if (d.road.some((p) => p[4] & GAP)) {
    main.look();
    drive(K);
  }
  meet(K, d);
  const open = (q) => main.fl[clamp(Math.floor((q + s0) / main.step), 0, n - 1)] & GAP,
    every = clamp(goal / 12, 22, 90);
  // the gates: who falls comes back to the last one. None stands on a jump, behind one there is room to land first
  for (let q = every; q < goal - every * 0.5; q += every) {
    let g = q;
    while (g < goal - 8 && open(g)) g += main.step;
    if (g > q) g += 3;
    if (g < goal - 8 && g - K.gates[K.gates.length - 1] > 12) K.gates.push(g);
  }
  K.coins = coins(K, d.coins || 0);
  const low = main.y0 - 2.5;
  K.deep = () => low;
  return K;
}
// how fast the good drivers of nobody are: from the start line on
function drive(K) {
  const R = K.main,
    at = (s) => K.pace.t[Math.min(R.n, Math.round(s / R.step))];
  K.pace = W.pace(R, K.V, { use: 0.55, place: K.place });
  K.pace.s0 = K.s0 || 0;
  K.pace.t0 = at(K.pace.s0);
  K.lap = K.line ? at(K.s0 + K.goal) - K.pace.t0 : K.pace.lap;
}
// The same course for another vehicle than that of its maker: road, gates, grid and coins stay as they are, how it moves and how fast its robots are is its own. A hole that
// it can not jump over is covered with planks, as far as it needs them: K.planks says from where to where, [sample, sample] of the main road
function guest(K, V) {
  const main = Object.assign(Object.create(Ribbon.prototype), K.main, { fl: K.main.fl.slice() }),
    G = { ...K, main, ways: K.ways.map((R) => (R === K.main ? main : R)), V, around: null, planks: [] },
    wheels = V.way === 'ground';
  drive(G);
  for (const [lip, m] of K.jumps) {
    const far = wheels ? reach(G, lip, m) : 0;
    if (far === m) continue;
    for (let q = far + 1; q <= m; q++) main.fl[main.closed ? (lip + q) % main.n : lip + q] &= ~GAP;
    G.planks.push([lip + far + 1, lip + m]);
  }
  return G;
}
// how many samples of road may be missing behind the lip for this vehicle, when it comes as fast as it can and lets a little go. most: more are not asked for. 0: it can not jump there
function reach(K, lip, most) {
  const R = K.main,
    at = (i) => (R.closed ? ((i % R.n) + R.n) % R.n : i),
    fall = (K.place && K.place.pull) || HOME,
    v = K.pace.v[at(lip)] * 0.85,
    vy = Math.max(0, (R.y[at(lip)] - R.y[at(lip - 1)]) / R.step) * v;
  for (let m = most; m >= Math.ceil(3 / R.step); m--) {
    const t = ((m + 1) * R.step) / v;
    if (R.y[at(lip)] + vy * t - (fall / 2) * t * t >= R.y[at(lip + m + 1)] - 0.3) return m;
  }
  return 0;
}
// a jump: the road rises to a lip, then there is a hole, as long as a car that comes with the usual speed flies safely. False: there is no room for one, the road stays whole
function jump(K, d, p) {
  const R = K.main,
    n = R.n,
    f = K.frame,
    X = (p[0] - f.x) / f.s,
    Y = p[1] / f.s,
    Z = (p[2] - f.z) / f.s,
    up = Math.ceil(7 / R.step),
    most = Math.ceil(13 / R.step),
    least = Math.ceil(3 / R.step),
    at = (i) => (R.closed ? ((i % n) + n) % n : i);
  let c = 0,
    bd = 1e18;
  if (K.V.way !== 'ground') return false;
  for (let i = 0; i < n; i++) {
    const q = (R.x[i] - X) ** 2 + (R.y[i] - Y) ** 2 + (R.z[i] - Z) ** 2;
    if (q < bd) {
      bd = q;
      c = i;
    }
  }
  const a = Math.round(K.s0 / R.step),
    e = Math.round((K.s0 + K.goal) / R.step);
  if (c - up < a + 6) return false;
  const free = (q) => c + q < e - 6 && !(R.fl[at(c + q)] & GAP) && Math.abs(R.k[at(c + q)]) < 0.1;
  for (let q = -up; q <= 0; q++) if (!free(q)) return false;
  let far = 0;
  while (far < most + 3 && free(far + 1)) far++;
  const v = K.pace.v[c] * 0.85,
    fall = K.place.pull,
    // the lighter one is here, the lower the lip: the flight stays as long
    high = 0.043 * fall,
    lip = R.y[c] + high,
    vy = (R.sl[c] + (2 * high) / 7) * v;
  let m = far - 3;
  for (; m >= least; m--) {
    const t = ((m + 1) * R.step) / v;
    if (lip + vy * t - (fall / 2) * t * t >= R.y[at(c + m + 1)] - 0.3) break;
  }
  if (m < least) return false;
  for (let q = 0; q <= up; q++) R.y[at(c - q)] += high * (1 - q / up) ** 2;
  for (let q = 1; q <= m; q++) R.fl[at(c + q)] |= GAP;
  K.jumps.push([c, m]);
  return true;
}
// which point of the data lies there: its number, counted from one
const share = (K, d, i) => {
  const R = K.main,
    f = K.frame;
  let b = 0,
    bd = 1e18;
  d.road.forEach((p, k) => {
    const D = (p[0] - f.x) / f.s - R.x[i],
      E = (p[2] - f.z) / f.s - R.z[i],
      H = p[1] / f.s - R.y[i],
      q = D * D + E * E + H * H;
    if (q < bd) {
      bd = q;
      b = k;
    }
  });
  return b + 1;
};
// where the road meets itself: on one level it is a crossing, drawn without walls (one still can not leave it). Where one part hangs too low over another one, that is told
function meet(K, d) {
  const R = K.main,
    n = R.n,
    seen = new Set();
  for (let i = 0; i < n; i++)
    for (let j = i + Math.ceil((R.hw[i] * 2 + 7) / R.step); j < n; j++) {
      if (R.closed && (n - j + i) * R.step < R.hw[i] * 2 + 7) break;
      const dx = R.x[i] - R.x[j],
        dz = R.z[i] - R.z[j],
        r = R.hw[i] + R.hw[j] + 0.4,
        h = Math.abs(R.y[i] - R.y[j]);
      if (h >= HIGH || dx * dx + dz * dz > r * r) continue;
      R.fl[i] |= CROSS;
      R.fl[j] |= CROSS;
      if (h > 0.35) {
        const a = share(K, d, i),
          b = share(K, d, j),
          k = Math.round(a / 2) + ':' + Math.round(b / 2);
        if (!seen.has(k) && K.cross.length < 4) {
          seen.add(k);
          K.cross.push([a, b]);
        }
      }
    }
}
// the coins lie in short lines of three on the way that is good to drive; where one can rise and dive they lie high and low
function coins(K, many) {
  const R = K.main,
    l = [],
    o = {},
    n = Math.round(many / 3),
    up = K.V.rise ? 0.5 : 0;
  for (let i = 0; i < n; i++)
    for (let q = 0; q < 3; q++) {
      const s = ((i + 0.6) / n) * K.goal + q * 3.2;
      if (s > K.goal - 4) continue;
      R.at(s + K.s0, 0, o);
      if (o.fl & GAP) continue;
      const y = o.y + (up ? Math.sin(i * 2.4 + 1) * o.hw * up : 0.8),
        lat = clamp(o.k * 26 + (Math.abs(o.k) < 0.01 ? Math.sin(i * 1.9) * 0.7 : 0), -1, 1) * Math.max(0, o.hw - 1.4);
      R.at(s + K.s0, lat, o);
      l.push([+o.x.toFixed(2), +y.toFixed(2), +o.z.toFixed(2), 0]);
    }
  return l;
}
export { build, GRID, guest, HIGH };
