// The road of the Crater Ring: its asphalt and walls, the tunnel with its lamps, bridges and their pillars, the line of the start and the lip of the jump.
import { CX, CZ, ROOF } from './karting.js';
import * as KART from './karting.js';
import { clamp, K, R } from './arena-state.js';
import { block, col, quad, tri } from './mesh.js';
import { CUT, GAP, LEFT, RIGHT, TUNNEL } from './ribbon.js';
import * as W from './ribbon.js';

// the road at the beginning and at the end of the piece that is being laid
const A = {},
  B = {};
// a place beside the middle of the road and over it
const at = (Q, s, lat, up, o) => {
  Q.at(s, lat, o);
  return [o.x, o.y + (up || 0), o.z];
};
// how light it is in the tunnel: a lamp every fourteen metres, each a little more towards another colour
const lamp = (s) => {
    const d = Math.abs((((s % 14) + 14) % 14) - 7) / 7;
    return 0.34 + 0.66 * Math.pow(1 - d, 1.6);
  },
  tint = (s) => {
    const k = clamp((s - K.dark[0] + K.dark[1]) / (K.dark[1] * 2), 0, 1),
      l = [
        [0.25, 0.85, 1],
        [0.55, 0.45, 1],
        [1, 0.45, 0.7],
        [1, 0.72, 0.3],
      ],
      f = k * 2.999,
      i = Math.floor(f);
    return l[i].map((v, n) => v + (l[i + 1][n] - v) * (f - i));
  };

// the tunnel: walls and a round roof. The functions from here on all get the same: to, the heaps for asphalt, earth, the dark and what shines by itself; o, the piece of the road
function tunnel(to, o, light, b0) {
  const { dark, shine } = to,
    { Q, s, e, n, h0, h1 } = o;
  const N = 7,
    arch = (q, S, hw) => {
      const t = (q / N) * Math.PI;
      return at(Q, S, -Math.cos(t) * (hw + 0.35), Math.pow(Math.sin(t), 0.62) * ROOF, {});
    };
  for (let q = 0; q < N; q++) {
    const c = col(
      q === 0 || q === N - 1 ? '#7d6a86' : n % 2 ? '#5c4a6e' : '#54436a',
      b0 * (0.75 + 0.25 * Math.sin(((q + 0.5) / N) * Math.PI)),
    ).map((v, i) => v * light[i]);
    quad(dark, arch(q, s, h0), arch(q + 1, s, h0), arch(q + 1, e, h1), arch(q, e, h1), c);
  }
  if (n % 7 === 3) {
    const t = tint(s);
    quad(
      shine,
      at(Q, s, -1, ROOF - 0.25, {}),
      at(Q, s, 1, ROOF - 0.25, {}),
      at(Q, e, 1, ROOF - 0.25, {}),
      at(Q, e, -1, ROOF - 0.25, {}),
      t.map((v) => v * 0.9 + 0.1),
    );
  }
  if (n % 5 === 1)
    for (const q of [-1, 1]) {
      const p = at(Q, s, (h0 + 0.05) * q, 0, {}),
        t = tint(s + 9),
        z = 0.5 + W.hash(n, q + 5) * 0.7;
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + n,
          x1 = p[0] + Math.cos(a) * 0.35,
          z1 = p[2] + Math.sin(a) * 0.35,
          x2 = p[0] + Math.cos(a + 2.1) * 0.35,
          z2 = p[2] + Math.sin(a + 2.1) * 0.35;
        tri(
          shine,
          [x1, p[1], z1],
          [x2, p[1], z2],
          [p[0], p[1] + z, p[2]],
          t.map((v) => v * (0.6 + i * 0.2)),
        );
      }
    }
}
// a bridge has sides and an underside
function under({ road }, { Q, s, e, h0, h1, plank }) {
  const c = col(plank ? '#8a5a2b' : '#c9ccd3'),
    u = -0.5;
  quad(road, at(Q, s, -h0, 0, {}), at(Q, s, -h0, u, {}), at(Q, e, -h1, u, {}), at(Q, e, -h1, 0, {}), c);
  quad(road, at(Q, s, h0, u, {}), at(Q, s, h0, 0, {}), at(Q, e, h1, 0, {}), at(Q, e, h1, u, {}), c);
  quad(road, at(Q, s, -h0, u, {}), at(Q, s, h0, u, {}), at(Q, e, h1, u, {}), at(Q, e, -h1, u, {}), col('#8f949e'));
}
// where the way up is cut into the meadow, its earth is seen
function banks({ earth }, { Q, s, e, n, h0, h1 }) {
  for (const q of [-1, 1]) {
    const a = at(Q, s, (h0 + 0.3) * q, 0, {}),
      b = at(Q, e, (h1 + 0.3) * q, 0, {});
    quad(earth, a, b, [b[0], 0.02, b[2]], [a[0], 0.02, a[2]], col(n % 2 ? '#a9683c' : '#b27243'));
  }
}
// the walls beside the road, in two colours, another pair for every part of the way
function walls({ road }, { Q, s, e, n, fl, h0, h1, air }) {
  for (const q of [-1, 1]) {
    if (fl & (q < 0 ? LEFT : RIGHT)) continue;
    const c = Math.floor(n / 2) % 2 ? '#f6f3ec' : A.y < -0.4 ? '#e4572e' : A.y > 0.4 ? '#2f7dd1' : '#2a9d6f',
      k = (l, S, hw, up) => at(Q, S, (hw + l) * q, up, {});
    quad(road, k(0, s, h0, 0), k(0, e, h1, 0), k(0, e, h1, 0.8), k(0, s, h0, 0.8), col(c, 0.92));
    quad(road, k(0, s, h0, 0.8), k(0, e, h1, 0.8), k(0.3, e, h1, 0.8), k(0.3, s, h0, 0.8), col(c));
    quad(
      road,
      k(0.3, s, h0, air ? -0.5 : 0),
      k(0.3, e, h1, air ? -0.5 : 0),
      k(0.3, e, h1, 0.8),
      k(0.3, s, h0, 0.8),
      col(c, 0.85),
    );
  }
}
// yellow boards with an arrow outside the sharp bends
function board({ road }, { Q, s, h0 }) {
  const q = A.k > 0 ? -1 : 1,
    d = q * (h0 + 0.55),
    up = 1,
    x = -q * 0.75,
    f = (l, y, z = 0) => {
      const p = at(Q, s, d + l, up + y, {});
      return [p[0] - Math.sin(A.yaw) * z, p[1], p[2] + Math.cos(A.yaw) * z];
    };
  quad(road, f(-0.8, 0), f(0.8, 0), f(0.8, 1), f(-0.8, 1), col('#ffd23f'));
  quad(
    road,
    f(-x * 0.5, 0.08, 0.04),
    f(-x * 0.05, 0.08, 0.04),
    f(x * 0.6, 0.5, 0.04),
    f(x * 0.15, 0.5, 0.04),
    col('#23262e'),
  );
  quad(
    road,
    f(x * 0.15, 0.5, 0.04),
    f(x * 0.6, 0.5, 0.04),
    f(-x * 0.05, 0.92, 0.04),
    f(-x * 0.5, 0.92, 0.04),
    col('#23262e'),
  );
}
// pillars, where no other floor is in the way
function pillar({ road }, { h0 }) {
  const F = {};
  let free = true;
  for (const V of K.ways)
    for (let i = 0; i < V.n && free; i += 2)
      if (V.y[i] < A.y - 3 && Math.hypot(V.x[i] - A.x, V.z[i] - A.z) < V.hw[i] + 1.4) free = false;
  if (free) {
    const g = KART.bowl(A.x - CX, A.z - CZ),
      low = g === null ? 0 : g;
    block(road, A.x, low, A.z, 1.1, A.y - 0.5 - low, 1.1, A.yaw, col('#b9bdc6'));
    block(road, A.x, A.y - 1.1, A.z, h0 * 1.5, 0.6, 1.3, A.yaw, col('#a4a9b3'));
  }
  void F;
}
// two metres of the road
function piece(to, Q, s) {
  const { road, dark } = to;
  const e = Math.min(s + 2, Q.len - (Q.closed ? 0 : 0.01));
  Q.at(s, 0, A);
  Q.at(e, 0, B);
  const fl = A.fl,
    n = Math.round(s / 2);
  if (fl & GAP || (Q.at(e, 0, B).fl & GAP && !(fl & GAP) && s + 1 > Q.len)) return;
  const h0 = A.hw,
    h1 = B.hw,
    in0 = fl & TUNNEL,
    h = in0 ? dark : road,
    plank = Q === K.cut,
    light = in0 ? tint(s).map((v) => v * 0.5 + 0.5) : [1, 1, 1],
    b0 = in0 ? lamp(s) : 1,
    shade = (c, k = 1) => col(c, k * b0).map((v, i) => v * light[i]);
  const strip = (l0, l1, m0, m1, up, c) =>
      quad(h, at(Q, s, l0, up, {}), at(Q, s, l1, up, {}), at(Q, e, m1, up, {}), at(Q, e, m0, up, {}), c),
    tar = plank ? (n % 2 ? '#c08a4e' : '#b07a40') : n % 2 ? '#50545e' : '#4b4f59',
    kerb = plank ? '#ffb02e' : n % 2 ? '#f4f1ea' : '#d8412f',
    w = plank ? 0.22 : 0.55;
  strip(-h0 + w, h0 - w, -h1 + w, h1 - w, 0, shade(tar));
  strip(-h0, -h0 + w, -h1, -h1 + w, 0.02, shade(kerb));
  strip(h0 - w, h0, h1 - w, h1, 0.02, shade(kerb));
  if (!plank && n % 4 < 2) strip(-0.09, 0.09, -0.09, 0.09, 0.03, shade('#e9e6df'));

  const o = { Q, s, e, n, fl, h0, h1, plank, air: A.y > 0.4 || plank };
  if (in0) {
    tunnel(to, o, light, b0);
    return;
  }
  if (o.air) under(to, o);
  if (fl & CUT) {
    banks(to, o);
    return;
  }
  if (!plank) walls(to, o);
  if (!plank && n % 4 === 0 && Math.abs(A.k) > 0.055) board(to, o);
  if (A.y > 2.5 && n % 7 === 0) pillar(to, o);
}
// the line of the start: black and white squares, and a white line before every car
function first(road) {
  for (let q = 0; q < 2; q++)
    for (let i = 0; i < 10; i++)
      quad(
        road,
        at(R, q * 0.9, -5 + i, 0.05, {}),
        at(R, q * 0.9, -4 + i, 0.05, {}),
        at(R, q * 0.9 + 0.9, -4 + i, 0.05, {}),
        at(R, q * 0.9 + 0.9, -5 + i, 0.05, {}),
        col((i + q) % 2 ? '#17191e' : '#ffffff'),
      );
  for (const g of K.slots) {
    const s = -g.back - 0.9;
    quad(
      road,
      at(R, s + 1.9, g.lat - 0.9, 0.04, {}),
      at(R, s + 1.9, g.lat + 0.9, 0.04, {}),
      at(R, s + 2.05, g.lat + 0.9, 0.04, {}),
      at(R, s + 2.05, g.lat - 0.9, 0.04, {}),
      col('#ffffff'),
    );
  }
}
// the lip of the jump: arrows that say: go
function jump(road) {
  const lip = [...R.fl.keys()].find((i) => R.fl[i] & GAP) * R.step;
  for (const q of [14, 10.5, 7])
    for (const m of [-1, 1]) {
      const f = (l, s) => at(R, lip - q + s, l * m, 0.05, {});
      quad(road, f(0, 1.4), f(0, 2.6), f(2.4, 0.9), f(2.4, -0.3), col('#ffd23f'));
    }
}
function lay(to) {
  for (const Q of K.ways) for (let s = 0; s < Q.len - 0.01; s += 2) piece(to, Q, s);
  first(to.road);
  jump(to.road);
}

export { at, lay };
