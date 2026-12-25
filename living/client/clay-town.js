// From the plan of a town (server/town.js) to a town of clay. Far houses are walls on which the graphics card paints windows; around the eye the same windows,
// ledges, awnings and people are really modelled (clay-near.js), so that a town of a thousand houses stays light.
import { again, clay, deep, lamp, lin, rnd } from './clay.js';
import { crowd } from './clay-near.js';
import { marks } from './clay-marks.js';
import { inside, pairs } from './town-build.js';
import { THREE as T } from './three.js';

const WINDOW = 3.3,
  STREET = 4.8,
  STEP = 6.6, // a wall is made of pieces so long, for it is not straight
  WALLS = [
    '#e8c07a',
    '#c9785a',
    '#e6c8a0',
    '#8fb0a4',
    '#dba35c',
    '#d08f80',
    '#ecdcae',
    '#86a4ba',
    '#e09a78',
    '#b9b77c',
  ],
  NOBLE = ['#e6bf86', '#dda56f', '#ecd2a0', '#d39a74', '#e4b48c'], // the light brown of the great street
  ROOFS = ['#a4553f', '#6f7378', '#8f5040', '#5f7474', '#7d8f7c'],
  AWNINGS = ['#b8483e', '#4f7f74', '#d09a3e', '#4a6488'],
  FLOWERS = ['#d8503e', '#f0b83a', '#e88aa0', '#fff3e0'],
  STONE = '#b9ad99',
  TRIM = '#efe4cd';
const area = (p) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2,
  any = (l) => l[Math.floor(rnd() * l.length)];
// the outline d metres farther out (less than 0: farther in). The outline runs so that out is to the right
const wider = (p, d) =>
  p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length],
      c = p[(i + 1) % p.length],
      out = (q, r) => {
        const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
        return [(r[1] - q[1]) / l, (q[0] - r[0]) / l];
      },
      m = out(a, b),
      n = out(b, c),
      k = Math.max(0.45, 1 + m[0] * n[0] + m[1] * n[1]);
    return [b[0] + ((m[0] + n[0]) / k) * d, b[1] + ((m[1] + n[1]) / k) * d];
  });

// flat pieces that become one mesh
class Heap {
  constructor() {
    Object.assign(this, { p: [], n: [], c: [], a: [], b: [], i: [] });
  }
  point(x, y, z, n, c, a, b) {
    this.p.push(x, y, z);
    this.n.push(...n);
    this.c.push(c.r, c.g, c.b);
    this.a.push(...(a || [0, 0, 0, 0]));
    this.b.push(...(b || [0, 0, 1, 0]));
    return this.p.length / 3 - 1;
  }
  // four corners round; it looks where n points
  face(A, B, C, D, n) {
    const P = (k) => new T.Vector3(this.p[3 * k], this.p[3 * k + 1], this.p[3 * k + 2]),
      a = P(A),
      w = P(B)
        .sub(a)
        .cross(P(C).sub(a))
        .dot(new T.Vector3(...n));
    if (w > 0) this.i.push(A, B, C, A, C, D);
    else this.i.push(A, C, B, A, D, C);
  }
  // a wall from a to b in pieces. cells: windows along it, floors on it, what: [kind, seed, height of a floor]
  wall(a, b, y0, y1, cells, floors, what, c, from = 0) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = [(b[1] - a[1]) / l, 0, (a[0] - b[0]) / l],
      many = Math.max(1, Math.round(l / STEP)),
      high = Math.max(1, Math.round((y1 - y0) / 8)),
      row = [];
    for (let j = 0; j <= high; j++) {
      const v = j / high,
        y = y0 + (y1 - y0) * v,
        dark = c.clone().multiplyScalar(y < 0.5 ? 0.66 : 1);
      row.push(
        Array.from({ length: many + 1 }, (_, i) => {
          const u = i / many;
          return this.point(
            a[0] + (b[0] - a[0]) * u,
            y,
            a[1] + (b[1] - a[1]) * u,
            n,
            dark,
            [u * cells, from + v * floors, 0, y],
            [...what, 0],
          );
        }),
      );
    }
    for (let j = 0; j < high; j++)
      for (let i = 0; i < many; i++) this.face(row[j][i], row[j][i + 1], row[j + 1][i + 1], row[j + 1][i], n);
  }
  flat(p, holes, y, c, up = 1) {
    const fine = (l) =>
      l.flatMap((a, i) => {
        const b = l[(i + 1) % l.length],
          many = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
        return Array.from({ length: many }, (_, k) => [
          a[0] + ((b[0] - a[0]) * k) / many,
          a[1] + ((b[1] - a[1]) * k) / many,
        ]);
      });
    p = fine(p);
    holes = holes.map(fine);
    const v = (l) => l.map((q) => new T.Vector2(q[0], q[1])),
      all = [p, ...holes].flat(),
      k = this.p.length / 3;
    for (const q of all) this.point(q[0], y, q[1], [0, up, 0], c);
    for (const t of T.ShapeUtils.triangulateShape(v(p), holes.map(v))) {
      const [A, B, C] = t.map((i) => all[i]),
        w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      this.i.push(k + t[0], k + t[w < 0 === up > 0 ? 1 : 2], k + t[w < 0 === up > 0 ? 2 : 1]);
    }
  }
  // a round ledge along an outline, r thick, with its middle d outside of it
  ledge(p, y, r, d, c, tall = 1) {
    const N = 4,
      rings = Array.from({ length: N + 1 }, (_, k) => {
        const t = (k / N) * Math.PI - Math.PI / 2;
        return { q: wider(p, d + Math.cos(t) * r), y: y + Math.sin(t) * r * tall, o: Math.cos(t), u: Math.sin(t) };
      });
    p.forEach((_, i) => {
      const j = (i + 1) % p.length,
        a = p[i],
        b = p[j],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = (b[1] - a[1]) / l,
        nz = (a[0] - b[0]) / l,
        many = Math.max(1, Math.round(l / STEP)),
        rows = rings.map((g) =>
          Array.from({ length: many + 1 }, (__, m) => {
            const u = m / many;
            return this.point(
              g.q[i][0] + (g.q[j][0] - g.q[i][0]) * u,
              g.y,
              g.q[i][1] + (g.q[j][1] - g.q[i][1]) * u,
              [nx * g.o, g.u, nz * g.o],
              c,
            );
          }),
        );
      for (let k = 0; k < N; k++)
        for (let m = 0; m < many; m++)
          this.face(rows[k][m], rows[k][m + 1], rows[k + 1][m + 1], rows[k + 1][m], [
            nx * (rings[k].o + rings[k + 1].o),
            rings[k].u + rings[k + 1].u,
            nz * (rings[k].o + rings[k + 1].o),
          ]);
    });
  }
  // a band along a line, w wide, painted in pieces of `dash` metres
  band(p, w, y, c, off = 0, dash = 0) {
    let run = 0;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.1) continue;
      const dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l,
        more = Math.min(w * 0.3, 2.5),
        piece = (s, t) => {
          const at = (d, o) => this.point(a[0] + dx * d - dz * o, y, a[1] + dz * d + dx * o, [0, 1, 0], c);
          this.face(at(s, off - w / 2), at(t, off - w / 2), at(t, off + w / 2), at(s, off + w / 2), [0, 1, 0]);
        };
      if (!dash) piece(-more, l + more);
      else
        for (let s = (dash * 2 - (run % (dash * 2))) % (dash * 2); s < l; s += dash * 2)
          piece(s, Math.min(l, s + dash));
      run += l;
    }
  }
  mesh(m, bends = 1, casts = true) {
    const g = new T.BufferGeometry(),
      set = (k, l, n) => g.setAttribute(k, new T.Float32BufferAttribute(l, n));
    set('position', this.p, 3);
    set('normal', this.n, 3);
    set('color', this.c, 3);
    set('pane', this.a, 4);
    set('panes', this.b, 4);
    set('mark', new Float32Array((this.p.length / 3) * 4), 4);
    set('bends', new Float32Array(this.p.length / 3).fill(bends), 1);
    g.setIndex(this.i);
    const o = new T.Mesh(g, m);
    o.castShadow = casts;
    o.receiveShadow = true;
    o.customDepthMaterial = deep;
    o.userData.air = true;
    return o;
  }
}

// the roof: a slope of tiles all around when the outline allows one, else flat
function roof(H, N, p, holes, h, noble) {
  const c = lin(noble ? any(['#6f7378', '#7d8f7c', '#5f7474', '#8a6a5a']) : any(ROOFS)),
    in1 = noble ? 2.6 : 2.3,
    up = noble ? 2.4 : 2.9,
    q = wider(p, -in1),
    good =
      !holes.length &&
      Math.abs(area(p)) > 90 &&
      q.every((e, i) => {
        const f = q[(i + 1) % q.length],
          a = p[i],
          b = p[(i + 1) % p.length];
        return inside(p, ...e) && (f[0] - e[0]) * (b[0] - a[0]) + (f[1] - e[1]) * (b[1] - a[1]) > 0;
      });
  if (!good) {
    H.wall.flat(p, holes, h + 0.05, lin('#9b8d7c'));
    return h;
  }
  p.forEach((a, i) => {
    const j = (i + 1) % p.length,
      b = p[j],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      many = Math.max(1, Math.round(l / STEP)),
      n = [((b[1] - a[1]) / l) * 0.75, 0.66, ((a[0] - b[0]) / l) * 0.75],
      row = [
        [a, b, h],
        [q[i], q[j], h + up],
      ].map(([s, t, y], k) =>
        Array.from({ length: many + 1 }, (_, m) =>
          H.wall.point(
            s[0] + ((t[0] - s[0]) * m) / many,
            y,
            s[1] + ((t[1] - s[1]) * m) / many,
            n,
            c,
            [(l * m) / many, k * 3.6, 0, y],
            [6, 0, 1, 0],
          ),
        ),
      );
    for (let m = 0; m < many; m++) H.wall.face(row[0][m], row[0][m + 1], row[1][m + 1], row[1][m], n);
    // small windows in the slope
    if (l > 9)
      for (let s = 4.5; s < l - 3; s += 6.6)
        N.dormer.add(
          a[0] + ((b[0] - a[0]) * s) / l - (n[0] / 0.75) * 1,
          h + 0.3,
          a[1] + ((b[1] - a[1]) * s) / l - (n[2] / 0.75) * 1,
          Math.atan2(n[0], n[2]),
          1,
          c,
          rnd(),
        );
  });
  H.wall.flat(q, [], h + up, c.clone().multiplyScalar(0.9));
  return h + up;
}
function chimneys(N, p, holes, top) {
  const n = Math.min(5, Math.abs(area(p)) / 220),
    mx = p.reduce((s, q) => s + q[0], 0) / p.length,
    mz = p.reduce((s, q) => s + q[1], 0) / p.length;
  for (let k = 0; k < n; k++) {
    const x = mx + (rnd() - 0.5) * 24,
      z = mz + (rnd() - 0.5) * 24;
    if (inside(p, x, z) && !holes.some((e) => inside(e, x, z)))
      N.chimney.add(x, top, z, rnd() * 3, 0.8 + rnd() * 0.5, lin('#a85f48'), 0);
  }
}
// one wall of a house: its far picture, and what stands out of it when one comes near
function front(H, N, a, b, o) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (l < 0.05) return;
  const n = Math.floor(l / WINDOW + 0.25),
    { h, g0, floors, kind, c, noble, base, seed } = o,
    yaw = Math.atan2(b[1] - a[1], a[0] - b[0]),
    tall = (h - g0) / floors,
    at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  if (g0) H.wall.wall(a, b, 0, g0, n, 1, [n ? 3 : 0, seed, g0], base);
  const low = !g0 && noble ? 1 : 0; // the lowest floor of a noble house is of rough stones
  if (low) H.wall.wall(a, b, 0, tall, n, 1, [n ? 4 : 0, seed, tall], base);
  H.wall.wall(a, b, g0 + low * tall, h, n, floors - low, [n ? (kind === 'glass' ? 5 : 1) : 0, seed, tall], c, low);
  const col = kind === 'glass' ? 0 : n;
  for (let i = 0; i < col; i++) {
    const [x, z] = at((i + 0.5) / n);
    for (let f = 0; f < floors; f++) {
      const y = g0 + (f + 0.5) * tall,
        lit = lamp(i + Math.floor(seed), f + Math.floor(seed * 7));
      N.window.add(x, y, z, yaw, 1, c, lit);
      if (noble && f > 0 && (i + (f % 2) * 2) % 5 === 2 && f < floors - 1)
        N.balcony.add(x, y - 1.55, z, yaw, 1, lin(TRIM), 0);
      else if ((i * 7 + f * 3 + (seed | 0)) % 6 === 0) N.flowers.add(x, y - 1.35, z, yaw, 1, lin(any(FLOWERS)), 0);
    }
    if (!g0) continue;
    N.shop.add(x, g0 / 2, z, yaw, 1, c, lamp(i + Math.floor(seed), Math.floor(seed * 7)));
    if ((i + (seed | 0)) % 3)
      N.awning.add(x, g0 - 1.15, z, yaw, 1, lin(AWNINGS[((seed | 0) + Math.floor(i / 3)) % 4]), 0);
  }
  // stones up the corner
  if (l > 4 && kind !== 'glass')
    for (let y = 0.55, k = 0; y < h - 1.2; y += 1.12, k++)
      N.corner.add(a[0], y, a[1], yaw + (k % 2 ? 0.7 : -0.7), k % 2 ? 1 : 0.86, lin(STONE), 0);
}
function house(H, N, [h, what, colour, outer, ...yards], i) {
  const [kind, street] = what.split(' '),
    turn = (y, want) => (area(y) > 0 === want ? y : y.slice().reverse()),
    p = turn(pairs(outer), true),
    holes = yards.map((y) => turn(pairs(y), false)),
    noble = kind === 'stone',
    big = Math.abs(area(p)) > 60,
    c = lin(
      noble
        ? NOBLE[i % NOBLE.length]
        : kind === 'glass'
          ? '#93a7b0'
          : kind === 'brick'
            ? '#b5694e'
            : WALLS[i % WALLS.length],
    ),
    g0 = street && h > 7 ? STREET : 0,
    floors = Math.max(1, Math.round((h - g0) / 3.7)),
    o = {
      h,
      g0,
      floors,
      kind,
      c,
      noble,
      seed: (i * 13) % 64,
      base: noble ? lin('#b3a28c') : c.clone().multiplyScalar(0.86),
    };
  if (colour) c.lerp(lin(colour), 0.4);
  for (const r of [p, ...holes]) r.forEach((a, k) => front(H, N, a, r[(k + 1) % r.length], o));
  const pale = lin(kind === 'glass' ? '#c9ced0' : TRIM);
  if (big) {
    H.trim.ledge(p, h - 0.1, 0.42, 0.22, pale);
    if (noble) {
      H.trim.ledge(p, h - 1.1, 0.26, 0.1, pale);
      if (floors > 4) H.trim.ledge(p, g0 + ((h - g0) * (floors - 2)) / floors - 0.05, 0.24, 0.1, pale);
    }
    if (g0) H.trim.ledge(p, g0, 0.26, 0.14, pale);
    else if (noble) H.trim.ledge(p, (h - g0) / floors, 0.24, 0.1, pale);
  }
  chimneys(N, p, holes, kind === 'glass' ? h : roof(H, N, p, holes, h, noble) - 0.1);
  if (kind === 'glass') H.wall.flat(p, holes, h + 0.05, lin('#8a9396'));
}
const over = (m, n) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
function roads(H, list) {
  const road = lin('#8d8a86'),
    side = lin('#a99d89'),
    paint = lin('#efe7d6'),
    square = lin('#cdbfa6');
  list.forEach(([w, kind, ...l], i) => {
    const p = pairs(l),
      y = 0.1 + (i % 7) * 0.004 + (kind === 'avenue' ? 0.03 : 0);
    if (kind === 'square') return H.pave.band(p, w, y - 0.03, square);
    H.kerb.band(p, w + 1.1, 0.075, side);
    H.road.band(p, w, y, road);
    if (kind !== 'avenue') return;
    const lanes = Math.max(2, Math.round(w / 3.4));
    for (let k = 1; k < lanes; k++) H.line.band(p, 0.3, y + 0.03, paint, -w / 2 + (k * w) / lanes, 3);
  });
}
const breath = () => new Promise((r) => setTimeout(r, 0));

// d: the plan. Gives { g, near }: what stands always, and what is modelled around the eye
async function raise(d) {
  again(20261225);
  const g = new T.Group(),
    H = Object.fromEntries(['wall', 'trim', 'road', 'kerb', 'pave', 'line', 'park'].map((k) => [k, new Heap()])),
    N = crowd(d);
  let n = 0;
  for (const h of d.houses) {
    house(H, N, h, n);
    if (++n % 40 === 0) await breath();
  }
  roads(H, d.roads);
  for (const e of d.green) H.park.flat(pairs(e), [], 0.09, lin('#8fa85a'));
  g.add(H.wall.mesh(clay({ wall: 1, size: 0.2, deep: 1.35 })), H.trim.mesh(clay({ size: 0.35 })));
  g.add(
    H.park.mesh(over(clay({ size: 0.2, deep: 1.1, gloss: 0.02 }), 1), 0, false),
    H.kerb.mesh(over(clay({ size: 0.3 }), 1), 0, false),
    H.pave.mesh(over(clay({ size: 0.25, ground: 1, gloss: 0.03 }), 2), 0, false),
    H.road.mesh(over(clay({ size: 0.16, deep: 0.9, gloss: 0.03 }), 3), 0, false),
    H.line.mesh(over(clay({ size: 0.4, gloss: 0.03 }), 5), 0, false),
  );
  if (d.marks && d.marks.length) g.add(marks(d.marks));
  await breath();
  for (const o of g.children.slice()) if (!o.geometry.index.count) g.remove(o);
  g.add(...N.ready());
  return { g, near: N };
}
// the paved ground under all towns of a place
function ground() {
  const far = 5000,
    m = new T.Mesh(new T.PlaneGeometry(far, far).rotateX(-Math.PI / 2), clay({ ground: 1, size: 0.25, gloss: 0.03 })),
    n = m.geometry.attributes.position.count,
    c = lin('#d2bf9c');
  m.geometry.setAttribute(
    'color',
    new T.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3),
  );
  m.geometry.setAttribute('mark', new T.Float32BufferAttribute(new Float32Array(n * 4), 4));
  m.position.y = 0.02;
  m.receiveShadow = true;
  m.userData.air = true;
  return m;
}

export { ground, raise };
