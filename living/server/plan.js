// The town of an inner world as an AI sees it in its picture (photo.js): houses as plain blocks in their colours, roads, squares and lawns as strips,
// trees, lamps, cars and famous things as small boxes. The windows and roofs that the page makes of the same numbers (client/town.js) are not here.
// Without it an AI that has built a city looked at an empty field.
'use strict';
const zlib = require('zlib');
const WALL = {
    stone: '#d8cbb0',
    plaster: '#e0c9a6',
    grey: '#a9adb1',
    panel: '#c3c6c4',
    glass: '#7fa6bd',
    brick: '#a65f46',
  },
  ROAD = '#5d6066',
  SQUARE = '#a39a8b',
  GREEN = '#7fae5c';

// Which cells of the picture lie in a shape, row by row. Every edge says for each row that it meets where it changes something, so a shape costs its edges
// and its cells and never one times the other: a town of 190,000 corners would stop the world for seconds (test/can.js)
class Cells {
  // half: half the width of the picture
  constructor(half) {
    this.first = 0.5 - half;
    this.n = Math.round(half * 2);
    this.marks = new Int32Array(this.n * (this.n + 1));
  }
  // the first cell or row whose middle is not before v
  from(v) {
    return Math.min(this.n, Math.max(0, Math.ceil(v - this.first)));
  }
  add(row, cell, v) {
    this.marks[row * (this.n + 1) + cell] += v;
  }
  // inside a closed line of corners [x, z, x, z, ...]: 1 for every cell in it
  within(p) {
    const out = new Uint8Array(this.n * this.n);
    this.marks.fill(0);
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const [x, z, u, w] = [p[i], p[i + 1], p[j], p[j + 1]],
        end = this.from(Math.max(z, w));
      for (let r = this.from(Math.min(z, w)); r < end; r++)
        this.add(r, this.from(((u - x) * (this.first + r - z)) / (w - z) + x), 1);
    }
    // a cell is inside when an odd number of edges lies to its right
    for (let r = 0; r < this.n; r++)
      for (let c = this.n - 1, k = this.marks[r * (this.n + 1) + this.n]; c >= 0; c--) {
        out[r * this.n + c] = k & 1;
        k += this.marks[r * (this.n + 1) + c];
      }
    return out;
  }
  // nearer than r to a line of corners
  beside(p, r) {
    const out = new Uint8Array(this.n * this.n);
    this.marks.fill(0);
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [x, z, u, w] = p.slice(i, i + 4),
        end = this.from(Math.max(z, w) + r);
      for (let k = this.from(Math.min(z, w) - r); k < end; k++) {
        const [a, b] = band(x, z, u - x, w - z, r, this.first + k);
        if (!(a <= b)) continue;
        this.add(k, this.from(a), 1);
        this.add(k, Math.min(this.n, Math.max(0, Math.floor(b - this.first) + 1)), -1);
      }
    }
    for (let k = 0; k < this.n; k++)
      for (let c = 0, on = 0; c < this.n; c++) {
        on += this.marks[k * (this.n + 1) + c];
        out[k * this.n + c] = on > 0 ? 1 : 0;
      }
    return out;
  }
}
// from where to where the row z is nearer than r to the line that begins at x0, z0 and goes on by dx, dz
function band(x0, z0, dx, dz, r, z) {
  let a = Infinity,
    b = -Infinity;
  const take = (u, v) => {
    if (!(u <= v)) return;
    a = Math.min(a, u);
    b = Math.max(b, v);
  };
  for (const k of [0, 1]) {
    const d = r * r - (z - z0 - k * dz) ** 2;
    if (d >= 0) take(x0 + k * dx - Math.sqrt(d), x0 + k * dx + Math.sqrt(d));
  }
  // between its two ends: |cross| <= r * long, and 0 <= along <= long * long
  const long = Math.hypot(dx, dz),
    h = z - z0;
  if (!long) return [a, b];
  let u = -Infinity,
    v = Infinity;
  for (const [f, lo, hi] of [
    [dz, h * dx - r * long, h * dx + r * long],
    [dx, -h * dz, long * long - h * dz],
  ])
    if (f) {
      u = Math.max(u, Math.min(lo / f, hi / f));
      v = Math.min(v, Math.max(lo / f, hi / f));
    } else if (lo > 0 || hi < 0) return [a, b];
  take(x0 + u, x0 + v);
  return [a, b];
}

// at: { cx, cz the middle of the picture, half its half width, kv the side it is seen from, turn(k, x, z) quarter turns, full() the picture
// takes no more boxes, so nothing more is worked out }. add: a box of the picture. Gives a sentence about what of a town lies in the picture, or ''
function draw(world, at, add) {
  const n = { houses: 0, roads: 0, lawns: 0, trees: 0, 'lamps, cars and famous things': 0 },
    { cx, cz, half, kv, turn, full = () => false } = at,
    to = (x, z) => turn(kv, x, z);
  const grid = new Cells(half);
  // a flat shape or a block: the cells of the picture that lie in it, joined to strips from left to right. shape: gets the corners as the picture has them
  const lay = (p, wide, shape, y, h, c) => {
    const seen = [];
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      const [x, z] = to(p[i] - cx, p[i + 1] - cz);
      seen.push(x, z);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    if (full() || x0 - wide > half || x1 + wide < -half || z0 - wide > half || z1 + wide < -half) return false;
    const on = shape(seen),
      { n: side, first } = grid;
    let some = false;
    for (let r = 0; r < side; r++)
      for (let k = 0, start = -1; k <= side; k++) {
        const here = k < side && on[r * side + k];
        if (here && start < 0) start = k;
        if (here || start < 0) continue;
        add(first + (start + k - 1) / 2, y, first + r, k - start, h, 1, c);
        start = -1;
        some = true;
      }
    return some;
  };
  const small = (l, step, boxes) => {
    let k = 0;
    for (let i = 0; i + step <= l.length; i += step) {
      const [x, z] = to(l[i] - cx, l[i + 1] - cz);
      if (Math.abs(x) > half || Math.abs(z) > half) continue;
      k++;
      for (const [y, w, h, c] of boxes) add(x, y, z, w, h, w, c);
    }
    return k;
  };
  for (const m of world.moves.values()) {
    if (!m.town) continue;
    const t = JSON.parse(zlib.gunzipSync(m.town.zip)),
      [ax, az] = t.at,
      put = (p, step = 2) => p.map((v, i) => (i % step === 0 ? v + ax : i % step === 1 ? v + az : v));
    for (const g of t.green) {
      const p = put(g);
      n.lawns += lay(p, 0, (l) => grid.within(l), -0.1, 0.14, GREEN);
    }
    for (const [w, kind, ...l] of t.roads) {
      const p = put(l),
        flat = kind === 'square';
      n.roads += lay(p, w / 2, (l) => grid.beside(l, w / 2), -0.1, flat ? 0.16 : 0.18, flat ? SQUARE : ROAD);
    }
    for (const [h, kind, c, ...l] of t.houses) {
      const [p, ...yards] = l.map((r) => put(r)),
        walls = (l) => {
          const on = grid.within(l);
          for (const y of yards) {
            const free = grid.within(y.flatMap((v, i) => (i % 2 ? [] : to(v - cx, y[i + 1] - cz))));
            for (let i = 0; i < on.length; i++) if (free[i]) on[i] = 0;
          }
          return on;
        };
      n.houses += lay(p, 0, walls, 0, h, c || WALL[kind.split(' ')[0]]);
    }
    n.trees += small(put(t.trees), 2, [
      [0, 0.4, 2, '#7a5a3a'],
      [2, 3, 3.4, '#4f8a3f'],
    ]);
    const more = 'lamps, cars and famous things';
    n[more] += small(put(t.lamps), 2, [[0, 0.25, 5, '#3b3f46']]) + small(put(t.cars, 3), 3, [[0, 1.8, 1.4, '#c8503c']]);
    for (const k of t.marks) n[more] += small(put(k.slice(1, 3)), 2, [[0, 2, k[4] || 5, '#e6dfcf']]);
  }
  const l = Object.entries(n)
    .filter((e) => e[1])
    .map(([k, v]) => `${v} ${k}`);
  return l.length ? ` Of a town, drawn as plain blocks without windows and roofs: ${l.join(', ')}.` : '';
}
module.exports = { draw };
