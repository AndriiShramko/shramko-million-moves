// What stands beside the Crater Ring: the tower, the flags, the arch of the start, tents, tyres, lamps, trees, a balloon; and the gates for the drones.
import { add, group, K, movers, say } from './arena-state.js';
import { BED, CX, CZ } from './karting.js';
import { block, bright, col, geo, heap, lit, round, tri } from './mesh.js';
import * as W from './ribbon.js';
import { body } from './shapes.js';
import { THREE as T } from './three.js';

function tower(h) {
  round(
    h,
    CX + 40,
    CZ - 40,
    [
      [3.6, 0],
      [3.2, 1.2],
      [2.5, 1.2],
      [2.4, 6],
      [2.9, 6.4],
      [2.9, 7],
      [2.3, 7.2],
      [2.2, 12],
      [2.7, 12.4],
      [2.7, 13],
      [2.1, 13.2],
      [2, 19],
      [2.5, 19.4],
      [2.5, 20],
      [1.9, 20.2],
      [1.9, 26],
      [4.2, 27.5],
      [4.2, 28.1],
      [3.4, 28.1],
      [3.4, 31],
      [4.4, 31],
      [0, 36],
    ],
    14,
    (q, i) =>
      q === 18 || q === 17
        ? col('#9fe3ff')
        : q >= 19
          ? col(i % 2 ? '#d8412f' : '#f6f3ec')
          : [4, 5, 9, 10, 14, 15].includes(q)
            ? col('#ffd23f')
            : col(((q % 3) + (i >> 1)) % 2 ? '#f6f3ec' : '#e4572e'),
  );
}
function flags(h) {
  const pole = (x, z, y0, t, c) => {
    block(h, CX + x, y0, CZ + z, 0.14, t, 0.14, 0, col('#e9ecf1'));
    const f = new T.Mesh(
      flagG(),
      new T.MeshLambertMaterial({ color: new T.Color(c).convertSRGBToLinear(), side: T.DoubleSide }),
    );
    f.position.set(CX + x, y0 + t - 0.7, CZ + z);
    f.rotation.y = -0.5;
    group.add(f);
    movers.push((q) => {
      f.rotation.y = -0.5 + Math.sin(q * 1.7 + x) * 0.22;
      f.scale.x = 1 + Math.sin(q * 3.1 + z) * 0.06;
    });
  };
  pole(40, -40, 36, 4, '#ffd23f');
  [
    ['#d8412f', -50, -26],
    ['#ffd23f', -50, 17],
    ['#2f7dd1', -37, -26],
    ['#2a9d6f', -37, 26],
  ].forEach(([c, x, z]) => pole(x, z, 0, 7, c));
}
const put = (look, x, y, z) => {
  const b = body(look);
  b.position.set(x, y, z);
  group.add(b);
};
function arch() {
  put(
    [
      [-6, 0, 0, 0.9, 6.4, 0.9, '#23262e'],
      [6, 0, 0, 0.9, 6.4, 0.9, '#23262e'],
      [0, 6, 0, 13.4, 2, 1, '#d8412f'],
      [0, 6.2, 0, 12, 1.6, 1.06, '#fff3c0', 'words', say('raBoard')],
      [0, 8, 0, 13.4, 0.3, 1.1, '#ffd23f'],
      ...Array.from({ length: 14 }, (_, i) => [
        -6.24 + i * 0.96,
        5.6,
        0,
        0.96,
        0.4,
        1.02,
        i % 2 ? '#17191e' : '#ffffff',
      ]),
    ],
    CX - 56,
    0,
    CZ + 18,
  );
}
function tents(h) {
  const tent = (x, z, c) => {
    block(h, CX + x, 0, CZ + z, 4, 2.2, 3.4, 0, col('#f6f3ec'));
    const t = [CX + x, 4, CZ + z],
      p = [
        [-2.3, -2],
        [2.3, -2],
        [2.3, 2],
        [-2.3, 2],
      ].map((e) => [CX + x + e[0], 2.2, CZ + z + e[1]]);
    p.forEach((e, i) => tri(h, p[(i + 1) % 4], e, t, col(i % 2 ? c : '#f6f3ec')));
  };
  // in the yard, along the road that goes down into the crater
  tent(-38, -21, '#2f7dd1');
  tent(-40.4, -14, '#d8412f');
  tent(-42.4, -7, '#2a9d6f');
}
function tyres(h) {
  const pile = (x, z) => {
    for (let i = 0; i < 3; i++)
      round(
        h,
        CX + x,
        CZ + z,
        [
          [0, i * 0.32],
          [0.5, i * 0.32],
          [0.55, i * 0.32 + 0.16],
          [0.5, i * 0.32 + 0.3],
          [0, i * 0.32 + 0.3],
        ],
        9,
        () => col(i === 1 ? '#f4f1ea' : '#23262e'),
      );
  };
  for (const [x, z] of [
    [-49.8, 13.4],
    [-49.8, 12.2],
    [-49.8, -12],
    [-49.8, -10.8],
    [-62.2, 30],
    [-62.2, -30],
  ])
    pile(x, z);
}
function lamps(h, g) {
  for (const [x, z] of [
    [-34.5, -24.5],
    [-37.6, -17.5],
    [-39.8, -10.5],
    [-41.2, -3],
    [-42.1, 5.2],
    [-45.6, 13.5],
  ]) {
    block(h, CX + x, 0, CZ + z, 0.2, 5, 0.2, 0, col('#5b6673'));
    block(g, CX + x - 0.4, 4.9, CZ + z, 1, 0.2, 0.5, 0, col('#fff3c0'));
  }
}
// trees at the border, where no road goes
function trees(h) {
  const tree = (x, z, k) => {
    block(h, CX + x, 0, CZ + z, 0.5 * k, 1.3 * k, 0.5 * k, 0, col('#7a5230'));
    block(h, CX + x, 1.2 * k, CZ + z, 2.6 * k, 1.1 * k, 2.6 * k, 0, col('#4c8a3c'));
    block(h, CX + x, 2.3 * k, CZ + z, 1.9 * k, k, 1.9 * k, 0.3, col('#589a45'));
    block(h, CX + x, 3.2 * k, CZ + z, k, 0.9 * k, k, 0, col('#66aa50'));
  };
  for (let i = 0; i < 90; i++) {
    const x = (W.hash(i, 3) * 2 - 1) * 59,
      z = (W.hash(i, 8) * 2 - 1) * 59;
    if (Math.hypot(x - BED.x, z - BED.z) < 47 || (x > -51 && x < -31 && Math.abs(z) < 28)) continue;
    let ok = true;
    for (const V of K.ways)
      for (let q = 0; q < V.n && ok; q += 2)
        if (Math.hypot(V.x[q] - CX - x, V.z[q] - CZ - z) < V.hw[q] + 2.4 && V.y[q] > -8) ok = false;
    if (ok) tree(x, z, 0.9 + W.hash(i, 5) * 0.7);
  }
}
// a balloon that hangs over the crater and is seen from far away
function balloon() {
  const b = heap(),
    S = 12;
  round(
    b,
    0,
    0,
    Array.from({ length: 9 }, (_, i) => {
      const t = (i / 8) * Math.PI * 0.86;
      return [Math.max(0.01, Math.sin(Math.PI - t) * 5 * (i > 6 ? 1.05 : 1)), Math.cos(t) * 5.6];
    }),
    S,
    (q, i) => col(q === 3 || q === 4 ? '#fffdf7' : ['#d8412f', '#ffd23f', '#2f7dd1'][i % 3]),
  );
  block(b, 0, -9, 0, 1.6, 1.2, 1.6, 0, col('#a9743f'));
  for (const [x, z] of [
    [-0.7, -0.7],
    [0.7, -0.7],
    [-0.7, 0.7],
    [0.7, 0.7],
  ])
    block(b, x, -7.8, z, 0.07, 3.4, 0.07, 0, col('#6f5337'));
  const ball = new T.Mesh(geo(b), lit);
  ball.castShadow = true;
  group.add(ball);
  movers.push((t) => {
    ball.position.set(CX - 14 + Math.sin(t * 0.07) * 6, 46 + Math.sin(t * 0.5) * 0.8, CZ + 14 + Math.cos(t * 0.09) * 6);
    ball.rotation.y = t * 0.05;
  });
}
// h: what the sun shines on, g: what shines by itself
function things() {
  const h = heap(),
    g = heap();
  tower(h);
  flags(h);
  arch();
  tents(h);
  tyres(h);
  lamps(h, g);
  trees(h);
  balloon();
  add(h, lit, true);
  add(g, bright);
}
let fg = null;
const flagG = () =>
  fg ||
  (fg = (() => {
    const s = new T.BufferGeometry();
    s.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0.7, 0, 2.2, 0.35, 0.1, 0, -0.35, 0]), 3));
    s.computeVertexNormals();
    return s;
  })());

// the gates for the drones: frames of light, seen only by those who fly
function frames(l) {
  const h = heap();
  for (const q of l) {
    const t = (q.turn * Math.PI) / 180,
      s = q.size / 2,
      w = 0.28,
      c = col('#6fe3ff');
    for (const [x, y, a, b] of [
      [-s, -s, w, q.size],
      [s, -s, w, q.size],
    ])
      block(h, q.x + Math.cos(t) * x, q.y + y, q.z + Math.sin(t) * x, a, b, w, t, c);
    for (const y of [-s, s]) block(h, q.x, q.y + y - 0.14, q.z, q.size, w, w, t, c);
  }
  const m = new T.Mesh(geo(h), bright);
  m.visible = false;
  return m;
}

// the gate that a drone has to pass next shines yellow over the blue ones
function next1() {
  const h = heap(),
    c = col('#ffe14d');
  for (const x of [-0.5, 0.5]) block(h, x, -0.5, 0, 0.1, 1, 0.5, 0, c);
  for (const y of [-0.55, 0.45]) block(h, 0, y, 0, 1.1, 0.1, 0.5, 0, c);
  const m = new T.Mesh(geo(h), bright);
  m.visible = false;
  return m;
}

export { frames, next1, things };
