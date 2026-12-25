// The road of a race of a player: its asphalt, its walls, the arrows before a bend, the pillars where it goes over the ground, and the end of a way that does not come back.
import { ground as made } from './grounds.js';
import { block, col, quad } from './mesh.js';
import { CROSS, GAP, LEFT, RIGHT } from './ribbon.js';

// how high one floor of the world is
const LH = 12;
const at = (R, s, lat, up) => {
  const o = {};
  R.at(s, lat, o);
  return [o.x, o.y + (up || 0), o.z];
};

function ground(z, h) {
  const R = z.K.main,
    base = (z.level * LH) / z.frame.s,
    A = {},
    B = {},
    tone = z.d.color || '#d8412f',
    side = z.d.color ? '#23262e' : '#2f7dd1',
    road = made(z.d.ground).tone || ['#50545e', '#4b4f59'];
  for (let s = 0; s < R.len - 0.01; s += 2) {
    const e = Math.min(s + 2, R.len - (R.closed ? 0 : 0.01)),
      n = Math.round(s / 2);
    R.at(s, 0, A);
    R.at(e, 0, B);
    const fl = A.fl,
      h0 = A.hw,
      h1 = B.hw;
    if (fl & GAP) continue;
    const p = (S, l, up) => at(R, S, l, up),
      strip = (l0, l1, m0, m1, up, c) => quad(h, p(s, l0, up), p(s, l1, up), p(e, m1, up), p(e, m0, up), c),
      high = A.y - base > 1.2;
    strip(-h0 + 0.5, h0 - 0.5, -h1 + 0.5, h1 - 0.5, 0, col(road[n % 2 ? 0 : 1]));
    const kerb = col(n % 2 ? '#f4f1ea' : tone);
    strip(-h0, -h0 + 0.5, -h1, -h1 + 0.5, 0.02, kerb);
    strip(h0 - 0.5, h0, h1 - 0.5, h1, 0.02, kerb);
    if (n % 4 < 2) strip(-0.09, 0.09, -0.09, 0.09, 0.03, col('#e9e6df'));
    if (high) {
      quad(h, p(s, -h0, 0), p(s, -h0, -0.5), p(e, -h1, -0.5), p(e, -h1, 0), col('#c9ccd3'));
      quad(h, p(s, h0, -0.5), p(s, h0, 0), p(e, h1, 0), p(e, h1, -0.5), col('#c9ccd3'));
      quad(h, p(s, -h0, -0.5), p(s, h0, -0.5), p(e, h1, -0.5), p(e, -h1, -0.5), col('#8f949e'));
    } else
      for (const q of [-1, 1])
        quad(
          h,
          p(s, h0 * q, 0),
          p(e, h1 * q, 0),
          p(e, (h1 + 0.3) * q, base - B.y),
          p(s, (h0 + 0.3) * q, base - A.y),
          col('#8f949e'),
        );
    for (const q of [-1, 1]) {
      if (fl & (CROSS | (q < 0 ? LEFT : RIGHT))) continue;
      const c = col(Math.floor(n / 2) % 2 ? '#f6f3ec' : side),
        k = (l, S, hw, up) => p(S, (hw + l) * q, up);
      quad(h, k(0, s, h0, 0), k(0, e, h1, 0), k(0, e, h1, 0.7), k(0, s, h0, 0.7), c);
      quad(h, k(0, s, h0, 0.7), k(0, e, h1, 0.7), k(0.28, e, h1, 0.7), k(0.28, s, h0, 0.7), c);
      quad(
        h,
        k(0.28, s, h0, high ? -0.5 : base - A.y),
        k(0.28, e, h1, high ? -0.5 : base - B.y),
        k(0.28, e, h1, 0.7),
        k(0.28, s, h0, 0.7),
        c.map((v) => v * 0.85),
      );
    }
    if (n % 4 === 0 && Math.abs(A.k) > 0.055 && !(fl & (LEFT | RIGHT | CROSS))) {
      const q = A.k > 0 ? -1 : 1,
        D = q * (h0 + 0.5),
        x = -q * 0.75,
        f = (l, y, w = 0) => {
          const o = p(s, D + l, 0.95 + y);
          return [o[0] - Math.sin(A.yaw) * w, o[1], o[2] + Math.cos(A.yaw) * w];
        };
      quad(h, f(-0.8, 0), f(0.8, 0), f(0.8, 1), f(-0.8, 1), col('#ffd23f'));
      quad(
        h,
        f(-x * 0.5, 0.08, 0.04),
        f(-x * 0.05, 0.08, 0.04),
        f(x * 0.6, 0.5, 0.04),
        f(x * 0.15, 0.5, 0.04),
        col('#23262e'),
      );
      quad(
        h,
        f(x * 0.15, 0.5, 0.04),
        f(x * 0.6, 0.5, 0.04),
        f(-x * 0.05, 0.92, 0.04),
        f(-x * 0.5, 0.92, 0.04),
        col('#23262e'),
      );
    }
    pillar(z, R, A, h0, n, h);
  }
  ends(z, R, h, tone);
  for (const q of [0, 1])
    for (let i = 0; i < 8; i++) {
      const w = R.hw[Math.min(R.n - 1, Math.round(z.K.s0 / R.step))] / 4;
      quad(
        h,
        at(R, z.K.s0 + q * 0.8, (i - 4) * w, 0.05),
        at(R, z.K.s0 + q * 0.8, (i - 3) * w, 0.05),
        at(R, z.K.s0 + q * 0.8 + 0.8, (i - 3) * w, 0.05),
        at(R, z.K.s0 + q * 0.8 + 0.8, (i - 4) * w, 0.05),
        col((i + q) % 2 ? '#17191e' : '#ffffff'),
      );
    }
}

// a road over the ground stands on pillars, where no other part of it is in the way
function pillar(z, R, A, hw, n, h) {
  const low = (z.level * LH) / z.frame.s;
  if (z.level > 0 || A.y - low < 2.5 || n % 7) return;
  for (let i = 0; i < R.n; i += 2)
    if (R.y[i] < A.y - 2.4 && Math.hypot(R.x[i] - A.x, R.z[i] - A.z) < R.hw[i] + 1.2) return;
  block(h, A.x, low, A.z, 0.8, A.y - 0.5 - low, 0.8, A.yaw, col('#b9bdc6'));
  block(h, A.x, A.y - 1, A.z, hw * 1.4, 0.5, 1.1, A.yaw, col('#a4a9b3'));
}

// a way from here to there is closed at both ends
function ends(z, R, h, tone) {
  if (R.closed) return;
  const o = {};
  for (const s of [0.2, R.len - 0.2]) {
    R.at(s, 0, o);
    for (let i = 0; i < 6; i++) {
      const w = o.hw / 3,
        p = {};
      R.at(s, (i - 2.5) * w, p);
      block(h, p.x, p.y, p.z, w, 0.8, 0.3, o.yaw, col(i % 2 ? '#ffffff' : tone));
    }
  }
}

export { at, ends, ground, LH, pillar };
