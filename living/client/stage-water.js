// The channel of a race of boats: its water, its banks, the buoys on both sides.
import { col, quad, round } from './mesh.js';
import { CROSS } from './ribbon.js';
import { at, ends, LH, pillar } from './stage-road.js';

function water(z, h) {
  const R = z.K.main,
    base = (z.level * LH) / z.frame.s,
    A = {},
    B = {},
    rim = z.d.color || '#d9c48a';
  for (let s = 0; s < R.len - 0.01; s += 2) {
    const e = Math.min(s + 2, R.len - (R.closed ? 0 : 0.01)),
      n = Math.round(s / 2);
    R.at(s, 0, A);
    R.at(e, 0, B);
    const h0 = A.hw,
      h1 = B.hw,
      p = (S, l, up) => at(R, S, l, up),
      strip = (l0, l1, m0, m1, up, c) => quad(h, p(s, l0, up), p(s, l1, up), p(e, m1, up), p(e, m0, up), c),
      high = A.y - base > 1.2;
    strip(-h0, h0, -h1, h1, 0, col(n % 2 ? '#1f9fd0' : '#2ba9d9'));
    if (n % 3 === 0) strip(-h0 * 0.5, -h0 * 0.1, -h1 * 0.5, -h1 * 0.1, 0.03, col('#7fd3ee'));
    if (n % 3 === 1) strip(h0 * 0.2, h0 * 0.6, h1 * 0.2, h1 * 0.6, 0.03, col('#7fd3ee'));
    for (const q of [-1, 1]) {
      if (A.fl & CROSS) continue;
      const k = (l, S, hw, up) => p(S, (hw + l) * q, up);
      quad(h, k(-0.18, s, h0, 0.03), k(0, s, h0, 0.03), k(0, e, h1, 0.03), k(-0.18, e, h1, 0.03), col('#eafaff'));
      quad(h, k(0, s, h0, 0), k(0, e, h1, 0), k(0.2, e, h1, 0.3), k(0.2, s, h0, 0.3), col(rim));
      quad(
        h,
        k(0.2, s, h0, 0.3),
        k(0.2, e, h1, 0.3),
        k(0.5, e, h1, 0.3),
        k(0.5, s, h0, 0.3),
        col(rim, n % 2 ? 1 : 0.93),
      );
      quad(
        h,
        k(0.5, s, h0, 0.3),
        k(0.5, e, h1, 0.3),
        k(0.7, e, h1, high ? -0.7 : base - B.y),
        k(0.7, s, h0, high ? -0.7 : base - A.y),
        col(rim, 0.8),
      );
    }
    if (high)
      quad(h, p(s, -h0 - 0.7, -0.7), p(s, h0 + 0.7, -0.7), p(e, h1 + 0.7, -0.7), p(e, -h1 - 0.7, -0.7), col('#8b7b52'));
    if (n % 3 === 0 && !(A.fl & CROSS))
      for (const q of [-1, 1]) {
        const o = p(s, (h0 - 0.35) * q, 0);
        round(
          h,
          o[0],
          o[2],
          [
            [0, o[1] - 0.1],
            [0.24, o[1] - 0.1],
            [0.28, o[1] + 0.16],
            [0.15, o[1] + 0.5],
            [0, o[1] + 0.58],
          ],
          7,
          (i) => col(i === 2 ? '#ffffff' : q < 0 ? '#e4572e' : '#2a9d6f'),
        );
      }
    pillar(z, R, A, h0, n, h);
  }
  ends(z, R, h, '#e4572e');
}

export { water };
