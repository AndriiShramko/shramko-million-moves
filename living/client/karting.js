// The Crater Ring: the race track of everybody, on land that belongs to nobody. Two floors up, two floors down, one jump and one short cut.
// Read by the page (it draws and drives), by the server (it judges) and by the drones (what is solid there and what is free air).
import * as W from './ribbon.js';
import { RIDES } from './rides.js';

const { Ribbon, TUNNEL, GAP, LEFT, RIGHT, CUT } = W,
  RAD = Math.PI / 180,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// the plots of the track: four by four, right beside the old village. Nobody is ever settled there and nobody walks there
const SPOT = { i0: 6, j0: 1, i1: 9, j1: 4 },
  CX = 256,
  CZ = 96,
  EDGE = 62,
  kept = (i, j) => i >= SPOT.i0 && i <= SPOT.i1 && j >= SPOT.j0 && j <= SPOT.j1,
  inside = (x, z, m = 0) => Math.abs(x - CX) < EDGE + m && Math.abs(z - CZ) < EDGE + m;

// planes and gliders climb over its bridges, softly, and come down again behind them
const hill = (x, z) => {
  const d = Math.max(Math.abs(x - CX), Math.abs(z - CZ)) - EDGE - 6,
    u = clamp(1 - d / 70, 0, 1);
  return 20 * u * u * (3 - 2 * u);
};

// ---------- the line of the road, from the middle of the square: x to the east, z to the south ----------
const ROOF = 5.6,
  BED = { x: 2, z: 4, a0: 180, a1: 810, r0: 38, r1: 21, y1: -24 },
  LAKE = -27.5; // the crater: the road goes round and down in it
const bedR = (a) => BED.r0 + ((BED.r1 - BED.r0) * (a - BED.a0)) / (BED.a1 - BED.a0),
  bedY = (a) => (BED.y1 * (a - BED.a0)) / (BED.a1 - BED.a0);
function layout() {
  const p = [],
    put = (x, y, z, hw, fl) => p.push([x, y, z, hw, fl || 0]),
    arc = (cx, cz, r, a, b, y, hw, fl) => {
      const n = Math.max(2, Math.ceil(Math.abs(b - a) / 15));
      for (let i = 0; i < n; i++) {
        const k = i / n,
          t = a + (b - a) * k,
          R = typeof r === 'function' ? r(t) : r;
        put(
          cx + R * Math.cos(t * RAD),
          y(k, t),
          cz + R * Math.sin(t * RAD),
          hw,
          typeof fl === 'function' ? fl(k, t) : fl,
        );
      }
    };
  const line = (x0, z0, x1, z1, n, y, hw, fl) => {
    for (let i = 0; i < n; i++) {
      const k = i / n;
      put(x0 + (x1 - x0) * k, y(k), z0 + (z1 - z0) * k, hw, typeof fl === 'function' ? fl(k) : fl);
    }
  };
  // the straight of the start, to the north; the line lies at its first point
  line(-56, 18, -56, -38, 6, () => 0, 5);
  arc(-40, -38, 16, 180, 270, () => 0, 4.8);
  // up along the north side, once around the tower, out over the crater
  line(-40, -54, 40, -54, 9, (k) => 12 * clamp((k - 0.04) / 0.96, 0, 1), 4.6);
  arc(
    40,
    -40,
    14,
    270,
    765,
    (k, t) => (t < 466 ? 12 + (2.6 * (t - 270)) / 196 : 14.6 + 9.8 * clamp((t - 466) / 210, 0, 1)),
    4.6,
  );
  const B = [
      [49.9, -30.1],
      [-22, 42],
    ],
    by = (k) =>
      k < 0.18
        ? 24.4 - (1.8 * k) / 0.18
        : k < 0.32
          ? 22.6 - (3.2 * (k - 0.18)) / 0.14
          : k <= 0.385
            ? 19.4 + (0.4 * (k - 0.32)) / 0.065
            : 18.6 - (12.1 * (k - 0.455)) / 0.545;
  for (const k of [0, 0.1, 0.18, 0.25, 0.32, 0.35, 0.37, 0.385, 0.455, 0.5, 0.58, 0.66, 0.75, 0.82, 0.9])
    put(
      B[0][0] + (B[1][0] - B[0][0]) * k,
      by(k),
      B[0][1] + (B[1][1] - B[0][1]) * k,
      4.6,
      k === 0.385 ? GAP : k > 0.65 && k < 0.9 ? RIGHT : 0,
    );
  arc(-31.2, 32.8, 13, 45, 180, (k) => 6.5 - 3 * k, 4.6);
  put(-44.2, 3.4, 31, 4.6);
  put(-43.6, 2.6, 23.5, 4.5);
  put(-40.6, 1.4, 16, 4.4, RIGHT);
  put(-37.4, 0.4, 9, 4.3, RIGHT);
  // round and down in the crater
  arc(BED.x, BED.z, bedR, BED.a0, BED.a1, (k, t) => bedY(t), 4.2, 0);
  // out of the crater into the rock, up a dark spiral with lights, to the straight again
  const bend = 16.2;
  arc(
    2,
    25 + bend,
    bend,
    270,
    225,
    () => -24,
    4.3,
    (k) => (k > 0.3 ? TUNNEL : 0),
  );
  const x0 = 2 - bend * 0.7071,
    z0 = 25 + bend * 0.2929;
  line(x0, z0, -32.1, 52.4, 4, (k) => -24 + 4.6 * k, 4.4, TUNNEL);
  arc(
    -42,
    42.5,
    14,
    45,
    540,
    (k) => Math.min(0, -19.4 + 20.6 * k),
    4.5,
    (k) => {
      const y = -19.4 + 20.6 * k;
      return y < -ROOF - 0.4 ? TUNNEL : y < -0.15 ? CUT : 0;
    },
  );
  line(-56, 42.5, -56, 18, 3, () => 0, 5);
  return p;
}
// the short cut: a narrow plank without walls, from the bridge over the edge of the crater down to its road. Half the way, but who slips off it falls. Where it comes back to the road it has a wall to the crater: nobody falls there who only drives by
const PLANK = { x: -14.5, z: 4, r: 21.5 };
function ledge() {
  const p = [],
    q = PLANK.r * 0.7071,
    y0 = 13.2,
    X = PLANK.x + q,
    Z = PLANK.z + q;
  for (const d of [9, 5]) p.push([X + d * 0.7071, y0 + d * 0.206, Z - d * 0.7071, 3, LEFT | RIGHT]);
  for (let t = 45; t <= 180; t += 9) {
    const k = (t - 45) / 135;
    p.push([
      PLANK.x + PLANK.r * Math.cos(t * RAD),
      y0 * (1 - k),
      PLANK.z + PLANK.r * Math.sin(t * RAD),
      k < 0.3 || k > 0.85 ? 3.1 : 2.3,
      k > 0.8 ? LEFT : LEFT | RIGHT,
    ]);
  }
  return p;
}
const move = (l) => l.map(([x, y, z, hw, fl]) => [x + CX, y, z + CZ, hw, fl]);
let made = null;
const road = () => made || (made = build());
function build() {
  const main = new Ribbon(move(layout()), true),
    cut = new Ribbon(move(ledge()), false, { soft: 3 });
  W.join(main, cut);
  // the dark part lies in one piece: its middle and half its length, so that it is found quickly
  const dark = [...main.fl.keys()].filter((i) => main.fl[i] & (TUNNEL | CUT)),
    i0 = dark[0],
    i1 = dark[dark.length - 1];
  // the gates: places on the way that everybody has to pass in their order. The first is the start line; a car that falls comes back to the last one.
  // None lies where a wall is open: whoever fell from the plank would be put right in front of it and fall again, for ever
  const gates = [0];
  for (let s = 70; s < main.len - 40; s += 70) {
    let g = s;
    while (main.fl[Math.floor(g / main.step)] & (LEFT | RIGHT | GAP)) g += main.step;
    gates.push(g > s ? g + 4 : s);
  }
  const K = {
    main,
    cut,
    ways: [main, cut],
    gates,
    slots: grid(),
    coins: [],
    V: RIDES.car,
    // small waves, when there is water for the boats
    place: { high: 0.04 },
    jumps: [holes(main)],
    dark: [(i0 + i1) >> 1, (i1 - i0) / 2 + 4],
  };
  K.coins = coins(K);
  K.pace = W.pace(main, K.V, { use: 0.55 });
  return K;
}
// the hole in the bridge, for course.js: the last piece of road before it, and how many are missing
function holes(R) {
  const l = [...R.fl.keys()].filter((i) => R.fl[i] & GAP);
  return [l[0] - 1, l.length];
}
// where the cars stand before the start: two and two behind the line
const GRID = 8,
  grid = () => Array.from({ length: GRID }, (_, i) => ({ back: 4 + i * 2.6, lat: i % 2 ? 2.1 : -2.1 }));
// the coins hang along the road, in short lines that show a good way through the bends; the dearer ones where it is harder: over the jump and on the plank
function coins(K) {
  const l = [],
    o = {},
    add = (R, s, lat, kind, up) => {
      R.at(s, lat, o);
      l.push([+o.x.toFixed(2), +(o.y + (up || 0.9)).toFixed(2), +o.z.toFixed(2), kind]);
    },
    R = K.main;
  for (let s = 46, n = 0; s < R.len - 30; s += 62, n++)
    for (let q = 0; q < 4; q++) {
      R.at(s + q * 4.5, 0, o);
      if (o.fl & GAP) continue;
      add(R, s + q * 4.5, clamp(o.k * 26, -1, 1) * (o.hw - 1.7) * (n % 3 === 2 ? -0.5 : 1), 0);
    }
  const g = R.fl.findIndex((f) => f & GAP);
  if (g > 0) add(R, (g + 5) * R.step, 0, 1, 2.6);
  for (const k of [0.4, 0.55, 0.7]) add(K.cut, K.cut.len * k, 0, 1);
  return l;
}

// ---------- the earth ----------
// how low the ground lies at a place inside the crater (from the middle of the square), null: there is flat land. The steps follow the road down
function bowl(x, z) {
  const dx = x - BED.x,
    dz = z - BED.z,
    r = Math.hypot(dx, dz);
  if (r > 45) return null;
  let a = Math.atan2(dz, dx) / RAD;
  while (a < BED.a0) a += 360;
  let y = 0,
    any = false; // from the outside to the inside: every ring of the road lies one step lower
  for (; a <= BED.a1 + 1e-6 || !any; a += 360) {
    const t = Math.min(a, BED.a1),
      R = bedR(t),
      Y = bedY(t);
    any = true;
    if (a > BED.a1) break;
    if (r > R + 5.1) return y === 0 && a < 540 ? null : y;
    y = Y - 0.12;
    if (r > R - 4.4) return y;
  }
  return r > 15 ? Math.max(LAKE, y - Math.max(0, bedR(Math.min(a - 360, BED.a1)) - 4.4 - r) * 5) : LAKE;
}
// how far it is from a place to the earth (below zero: inside it). Under the open sky that is the height over the ground, in the crater and in the tunnel their walls
const F = {};
function earth(x, y, z) {
  if (!inside(x, z, 2)) return y;
  const X = x - CX,
    Z = z - CZ,
    b = bowl(X, Z);
  let d = b === null ? y : y - b;
  if (b !== null && y < 0.5) {
    const dx = X - BED.x,
      dz = Z - BED.z,
      r = Math.hypot(dx, dz) || 1;
    for (const s of [0.6, 1.4, 2.6, 4]) {
      const k = (r + s) / r,
        h = bowl(BED.x + dx * k, BED.z + dz * k);
      if ((h === null ? 0 : h) > y) {
        d = Math.min(d, s * 0.8);
        break;
      }
    }
  }
  if (d > 0.8 || X > 6 || Z < 20) return d;
  const K = road(),
    T = K.dark;
  K.main.find(x, y, z, T[0], T[1], F);
  if (F.i < 0 || !(F.fl & (TUNNEL | CUT))) return d;
  const side = F.hw + 0.3 - Math.abs(F.lat),
    low = y - F.y,
    top = F.fl & TUNNEL ? F.y + ROOF - y : 9;
  return Math.max(d, Math.min(side, low, top));
}
// the way out of the earth, for whoever hit it
function slope(x, y, z, n) {
  const e = 0.06,
    d = earth(x, y, z),
    gx = earth(x + e, y, z) - d,
    gy = earth(x, y + e, z) - d,
    gz = earth(x, y, z + e) - d,
    l = Math.hypot(gx, gy, gz);
  if (l < 1e-6) {
    n.x = 0;
    n.y = 1;
    n.z = 0;
  } else {
    n.x = gx / l;
    n.y = gy / l;
    n.z = gz / l;
  }
  return n;
}
// the earth as a wall, for the brake of a drone: how far it is and which way is out of it, null on flat land. Whoever slides low over the road has the road
// as the nearest earth all the time and would never hear of the cliff ahead: a point inside the earth is a cliff first, and out of it is to the middle
function cliff(x, y, z, o) {
  if (!inside(x, z)) return null;
  const X = x - CX,
    Z = z - CZ,
    b = bowl(X, Z);
  o.d = earth(x, y, z);
  if (o.d < 0 && y < (b === null ? 0 : b) - 0.02) {
    const dx = BED.x - X,
      dz = BED.z - Z,
      l = Math.hypot(dx, dz) || 1;
    o.d = 0;
    o.x = dx / l;
    o.y = 0;
    o.z = dz / l;
    return o;
  }
  return slope(x, y, z, o);
}
// where a car has fallen too far
const deep = (x, y, z) => {
  const b = bowl(x - CX, z - CZ);
  return b === null ? (y < -1 ? -40 : -0.6) : Math.max(LAKE - 0.4, b - 1);
};

// ---------- for the drones: the road as boxes, plot by plot, and the gates in the air ----------
let solid = null;
const boxes = (k, side) => {
  if (!solid) {
    solid = new Map();
    const add = (x, y, z, w, h, d, turn) => {
        const q = Math.floor(z / 32) * side + Math.floor(x / 32);
        if (!solid.has(q)) solid.set(q, []);
        solid.get(q).push({ x, y, z, w: w / 2, h: h / 2, d: d / 2, s: Math.sin(turn), c: Math.cos(turn) });
      },
      K = road(),
      o = {};
    for (const R of K.ways)
      for (let s = 1; s < R.len; s += 2) {
        R.at(s, 0, o);
        if (o.fl & (GAP | TUNNEL | CUT)) continue;
        const over = o.y > 0.4 || R === K.cut;
        if (over) add(o.x, o.y - 0.3, o.z, o.hw * 2 + 0.6, 0.5, 2.2, -o.yaw);
        if (o.y < -0.4 && R !== K.cut) continue;
        if (R === K.main)
          for (const q of [-1, 1])
            add(
              o.x + Math.cos(o.yaw) * (o.hw + 0.15) * q,
              o.y + 0.45,
              o.z + Math.sin(o.yaw) * (o.hw + 0.15) * q,
              0.3,
              0.9,
              2.2,
              -o.yaw,
            );
      }
    add(CX + 40, 13, CZ - 40, 5, 26, 5, 0);
  }
  return solid.get(k) || [];
};
let air = null;
const track = () => {
  if (air) return air;
  const K = road(),
    o = {},
    gates = [];
  for (const s of [0, 78, 150, 215, 262, 330, 382, 440, 520, 600, 680, 760, 830, 890]) {
    if (s > K.main.len - 25) continue;
    K.main.at(s, 0, o);
    if (o.fl & GAP) continue;
    gates.push({
      x: +o.x.toFixed(2),
      y: +(o.y + 2.6).toFixed(2),
      z: +o.z.toFixed(2),
      size: o.fl & TUNNEL ? 5.2 : 7,
      turn: Math.round((((o.yaw / RAD) % 360) + 360) % 360),
    });
  }
  return (air = {
    name: 'Crater Ring',
    line: false,
    way: Math.round(K.main.len),
    gates,
    race: 1,
    sig: 'crater-ring-1',
  });
};

export {
  SPOT,
  CX,
  CZ,
  EDGE,
  ROOF,
  BED,
  LAKE,
  GRID,
  kept,
  inside,
  hill,
  road,
  bowl,
  bedR,
  bedY,
  earth,
  slope,
  cliff,
  deep,
  boxes,
  track,
};
