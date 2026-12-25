// Triangles with their colour in their corners: a heap is filled with squares, boxes and round things and becomes one mesh.
import { THREE as T } from './three.js';

const cols = new Map();
const col = (c, k = 1) => {
  let q = cols.get(c);
  if (!q) cols.set(c, (q = new T.Color(c).convertSRGBToLinear()));
  return [q.r * k, q.g * k, q.b * k];
};
// ---------- triangles with a colour ----------
const heap = () => ({ p: [], c: [] });

function quad(h, a, b, c, d, k) {
  h.p.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < 6; i++) h.c.push(...k);
}

function tri(h, a, b, c, k) {
  h.p.push(...a, ...b, ...c);
  for (let i = 0; i < 3; i++) h.c.push(...k);
}

// a box that may be turned around the upright axis: the middle of its floor and its sizes
function block(h, x, y, z, w, t, d, turn, k) {
  const s = Math.sin(turn),
    c = Math.cos(turn),
    at = (u, v, q) => [x + u * c - q * s, y + v, z + u * s + q * c],
    X = w / 2,
    Z = d / 2,
    P = [
      [-X, -Z],
      [X, -Z],
      [X, Z],
      [-X, Z],
    ],
    lo = P.map((e) => at(e[0], 0, e[1])),
    hi = P.map((e) => at(e[0], t, e[1])),
    dim = k.map((v) => v * 0.82);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(h, lo[j], lo[i], hi[i], hi[j], i % 2 ? dim : k);
  }
  quad(h, hi[3], hi[2], hi[1], hi[0], k);
  quad(h, lo[0], lo[1], lo[2], lo[3], dim);
}

// a round thing: rings of [radius, height]
function round(h, x, z, rings, n, paint) {
  for (let q = 0; q + 1 < rings.length; q++)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2,
        [r0, y0] = rings[q],
        [r1, y1] = rings[q + 1],
        at = (r, t, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
      quad(h, at(r0, b, y0), at(r0, a, y0), at(r1, a, y1), at(r1, b, y1), paint(q, i));
    }
}
const geo = (h) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(h.p), 3));
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(h.c), 3));
  g.computeVertexNormals();
  return g;
};
const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const bright = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });

export { block, bright, col, geo, heap, lit, quad, round, tri };
