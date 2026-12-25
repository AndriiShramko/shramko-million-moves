// The land of a real place without its picture: while it loads, or when a visitor does not want it. The heights of the ground come from our own server, and
// all things stand on them, so here is a plain land of these heights: green where one can walk, grey blocks where a house, a wall or a tree is.
import { over, rise } from './heights.js';
import { deep } from './scan-ground.js';
import { scene } from './scene.js';
import { THREE as T } from './three.js';

const OPEN = [0.36, 0.54, 0.25],
  SHUT = [0.42, 0.41, 0.4],
  TILE = 8, // squares of a piece that becomes solid at once
  NEAR = 40;
let mesh = null,
  grid = null,
  low = null,
  least = 0;

function shape(g) {
  const at = [],
    tint = [],
    ix = [],
    e = g.step / 2 - 0.01, // the height is asked just inside of the square, for at its edge begins the neighbour
    o = g.step / 2 + 0.005,
    face = (l, c, k) => {
      const n = at.length / 3;
      for (const p of l) {
        at.push(...p);
        tint.push(c[0] * k, c[1] * k, c[2] * k);
      }
      ix.push(n, n + 2, n + 1, n, n + 3, n + 2);
    };
  for (let j = 0; j < g.k; j++)
    for (let i = 0; i < g.n; i++) {
      const c = j * g.n + i,
        open = g.open[c] === '1',
        x = g.x + (i + 0.5) * g.step,
        z = g.z + (j + 0.5) * g.step,
        // the four corners, as high as a thing would stand there
        p = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => [x + a * o, open ? rise(g, x + a * e, z + b * e) : g.h[c] / 10, z + b * o]);
      face(p, open ? OPEN : SHUT, (i + j) % 2 ? 1 : 0.96);
      // a side only where the neighbour is lower
      [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].forEach(([a, b], q) => {
        const I = i + a,
          J = j + b,
          foot = I < 0 || J < 0 || I >= g.n || J >= g.k ? 0 : g.h[J * g.n + I] / 10 - 0.3,
          [u, v] = [p[q], p[(q + 1) % 4]];
        if (Math.max(u[1], v[1]) - foot > 0.32)
          face([u, v, [v[0], Math.min(foot, v[1]), v[2]], [u[0], Math.min(foot, u[1]), u[2]]], open ? OPEN : SHUT, 0.8);
      });
    }
  const s = new T.BufferGeometry();
  s.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  s.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  s.setIndex(ix);
  s.computeVertexNormals();
  return s;
}
// once a picture. g: the heights of the place that is not drawn, or nothing
function plain(g) {
  if (g === grid) return;
  if (mesh) {
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh = null;
  }
  grid = g;
  if (!g) return;
  low = deep(g, 0);
  least = g.h.reduce((a, b) => Math.min(a, b), 0) / 10;
  mesh = new T.Mesh(shape(g), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}
// is our flat meadow hidden by it: a plot of 32 by 32 that lies on it, x,z its middle; or, without a place, the land far away, when a street lies lower
const hides = (x, z) =>
  !!grid &&
  (x === undefined
    ? least < -0.1
    : x - 16 >= grid.x &&
      z - 16 >= grid.z &&
      x + 16 <= grid.x + grid.n * grid.step &&
      z + 16 <= grid.z + grid.k * grid.step);

// the grey blocks around a place become solid, those far away are forgotten. space: that of a pilot (solid.js)
const held = new WeakMap();
function blocks(space, x, z) {
  const had = held.get(space) || { g: null, l: new Set() },
    wide = grid ? grid.step * TILE : 1,
    want = new Set();
  held.set(space, had);
  if (grid)
    for (let a = Math.floor((x - NEAR - grid.x) / wide); a <= (x + NEAR - grid.x) / wide; a++)
      for (let b = Math.floor((z - NEAR - grid.z) / wide); b <= (z + NEAR - grid.z) / wide; b++)
        if (a >= 0 && b >= 0 && a * TILE < grid.n && b * TILE < grid.k) want.add(`plain ${a} ${b}`);
  for (const k of [...had.l])
    if (!want.has(k) || had.g !== grid) {
      space.drop(k);
      had.l.delete(k);
    }
  had.g = grid;
  for (const k of want) {
    if (had.l.has(k)) continue;
    had.l.add(k);
    const [a, b] = k.split(' ').slice(1).map(Number),
      l = [];
    for (let j = b * TILE; j < Math.min(grid.k, (b + 1) * TILE); j++)
      for (let i = a * TILE; i < Math.min(grid.n, (a + 1) * TILE); i++) {
        const c = j * grid.n + i;
        if (grid.open[c] === '1') continue;
        const X = grid.x + (i + 0.5) * grid.step,
          Z = grid.z + (j + 0.5) * grid.step,
          foot = Math.min(low(X, Z), grid.h[c] / 10 - 0.2),
          h = (grid.h[c] / 10 - foot) / 2;
        l.push({ x: X, y: foot + h, z: Z, w: grid.step / 2, h, d: grid.step / 2, s: 0, c: 1 });
      }
    space.put(k, l);
  }
}
const earth = () => (grid ? (x, z) => (over(grid, x, z) < 0 ? 0 : low(x, z)) : null);

export { blocks, earth, hides, plain };
