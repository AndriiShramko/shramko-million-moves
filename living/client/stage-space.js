// The way of space ships and submarines: rings of light with thin lines between them, so that one sees the bend before one is there.
import { col, quad } from './mesh.js';

function space(z, h) {
  const R = z.K.main,
    TONE = z.d.color ? [z.d.color, '#fffdf7'] : ['#6fe3ff', '#a98bff', '#ff8bd0', '#ffd36b'],
    A = {},
    N = 14,
    spot = (s, a, r) => {
      const o = {};
      R.at(s, Math.cos(a) * r, o);
      return [o.x, o.y + Math.sin(a) * r, o.z];
    },
    tone = (s) => {
      const k = (s / R.len) * TONE.length * (R.closed ? 1 : 0.99),
        i = Math.floor(k) % TONE.length,
        a = col(TONE[i]),
        b = col(TONE[(i + 1) % TONE.length]),
        f = k - Math.floor(k);
      return a.map((v, q) => v + (b[q] - v) * f);
    };
  const ring = (s, w, c, r1) => {
    R.at(s, 0, A);
    const r = A.hw + (r1 || 0);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2,
        b = ((i + 1) / N) * Math.PI * 2;
      quad(h, spot(s, a, r), spot(s, b, r), spot(s + w, b, r), spot(s + w, a, r), c);
      quad(
        h,
        spot(s, a, r),
        spot(s, b, r),
        spot(s, b, r + 0.22),
        spot(s, a, r + 0.22),
        c.map((v) => v * 0.8),
      );
    }
  };
  const last = R.closed ? R.len - 4 : R.len;
  for (let s = 0; s < last; s += 8) {
    const c = tone(s);
    ring(s, 0.45, c);
  }
  for (let s = 0; s < R.len - 0.01; s += 2) {
    if (Math.round(s / 2) % 4 === 3) continue;
    const e = Math.min(s + 2, R.len - (R.closed ? 0 : 0.01)),
      c = tone(s).map((v) => v * 0.55);
    for (const a of [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6]) {
      R.at(s, 0, A);
      const r = A.hw + 0.1;
      quad(h, spot(s, a - 0.03, r), spot(s, a + 0.03, r), spot(e, a + 0.03, r), spot(e, a - 0.03, r), c);
    }
  }
  ring(z.K.s0, 1.2, col('#ffe14d'), 0.3);
  if (z.K.line) ring(z.K.s0 + z.K.goal, 1.2, col('#ffffff'), 0.3);
}

export { space };
