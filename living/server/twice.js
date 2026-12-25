// A second look at an answer before it counts as better than all known ones: the same sum with about 31 digits instead of 16, written apart from the first
// one. Whoever is ahead only because of how a computer rounds is not ahead here. Each number is a pair, the second part holds what the first one lost.
'use strict';
const near = (s, e) => {
    const h = s + e;
    return [h, e - (h - s)];
  },
  SPLIT = 134217729;
const add = (a, b) => {
    const s = a[0] + b[0],
      v = s - a[0];
    return near(s, a[0] - (s - v) + (b[0] - v) + a[1] + b[1]);
  },
  neg = (a) => [-a[0], -a[1]],
  sub = (a, b) => add(a, neg(b));
const mul = (a, b) => {
  const p = a[0] * b[0],
    c = SPLIT * a[0],
    x = c - (c - a[0]),
    y = a[0] - x,
    d = SPLIT * b[0],
    z = d - (d - b[0]),
    w = b[0] - z;
  return near(p, x * z - p + x * w + y * z + y * w + a[0] * b[1] + a[1] * b[0]);
};
const div = (a, b) => {
  const p = a[0] / b[0],
    r = sub(a, mul([p, 0], b)),
    q = r[0] / b[0],
    t = sub(r, mul([q, 0], b));
  return add(near(p, q), [t[0] / b[0], 0]);
};
const root = (a) => {
    if (!(a[0] > 0)) return [0, 0];
    const x = Math.sqrt(a[0]),
      r = sub(a, mul([x, 0], [x, 0]));
    return near(x, r[0] / (2 * x));
  },
  one = (v) => [Number(v), 0],
  less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
const far = (p, q) =>
  p.reduce(
    (s, v, k) => {
      const d = sub(v, q[k]);
      return add(s, mul(d, d));
    },
    [0, 0],
  );

const TWICE = {
  // the radius of a barrel when the side of the cellar is 1
  cellar(b) {
    const p = b.points.map((q) => [one(q[0]), one(q[1])]),
      span = (k) => {
        let lo = p[0][k],
          hi = lo;
        for (const q of p) {
          if (less(q[k], lo)) lo = q[k];
          if (less(hi, q[k])) hi = q[k];
        }
        return sub(hi, lo);
      },
      w = span(0),
      h = span(1),
      side = less(w, h) ? h : w;
    let d = null;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const e = far(p[i], p[j]);
        if (!d || less(e, d)) d = e;
      }
    d = root(d);
    return div(d, mul([2, 0], add(side, d)));
  },
  // the energy of the charges on the ball
  thomson(b) {
    const p = b.points.map((q) => {
      const v = q.map(one),
        l = root(v.reduce((s, e) => add(s, mul(e, e)), [0, 0]));
      return v.map((e) => div(e, l));
    });
    let E = [0, 0];
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) E = add(E, div([1, 0], root(far(p[i], p[j]))));
    return E;
  },
  // the energy of the atoms
  argon(b) {
    const p = b.points.map((q) => q.map(one));
    let E = [0, 0];
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const r = far(p[i], p[j]),
          s = div([1, 0], mul(mul(r, r), r));
        E = add(E, mul([4, 0], sub(mul(s, s), s)));
      }
    return E;
  },
};
// null: this one is counted in whole numbers, there is nothing to round
const twice = (id, b) => {
  if (!Object.prototype.hasOwnProperty.call(TWICE, id)) return null;
  const v = TWICE[id](b);
  return v[0] + v[1];
};
module.exports = { twice, TWICE, pair: { add, sub, mul, div, root, one } };
