// Plots come and go with the place one looks at. The server is asked for the plots within reach; the grass and the roads are drawn a little
// farther, they cost nothing.
import { paint, plant, raise, stairs } from './ground.js';
import { chests, rings } from './rings.js';
import { scene } from './scene.js';
import { empty } from './shapes.js';
import { A, CH, here, M, numOf, P, target } from './state.js';
import { styled } from './style.js';
import { dress, gone, stills } from './things.js';
import { THREE as T } from './three.js';
import { tile, TURF } from './turf.js';

const reach = () => (styled() && here.F.on ? 240 : Math.round(Math.min(112, 16 + here.dist * 0.95))),
  todo = new Set();
function fit() {
  const r = Math.min(180, 24 + here.dist * 1.15),
    a = Math.floor((target.x - r) / 32),
    b = Math.floor((target.x + r) / 32),
    c = Math.floor((target.z - r) / 32),
    e = Math.floor((target.z + r) / 32);
  let less = false;
  for (let j = c; j <= e; j++)
    for (let i = a; i <= b; i++) {
      const k = numOf(i, j);
      if (CH.has(k)) continue;
      const g = new T.Group(),
        m = new T.Mesh(tile, TURF[0].mat),
        ch = {
          k,
          i,
          j,
          ox: i * 32,
          oz: j * 32,
          x: i * 32 + 16,
          z: j * 32 + 16,
          wild: typeof k === 'string',
          trees: typeof k === 'string',
          d: null,
          mv: -1,
          want: -1,
          g,
          ground: m,
          used: new Set(),
          st: [],
          water: [],
          roof: null,
        };
      g.position.set(ch.ox, 0, ch.oz);
      m.rotation.x = -Math.PI / 2;
      m.position.set(ch.x, 0, ch.z);
      m.receiveShadow = true;
      scene.add(g, m);
      CH.set(k, ch);
      paint(ch);
      here.bare = true;
    }
  for (const ch of CH.values())
    if (Math.abs(ch.x - target.x) > r + 60 || Math.abs(ch.z - target.z) > r + 60) {
      less = less || !!ch.d;
      drop(ch);
      here.bare = true;
    }
  if (less) merge();
  if (here.bare) plant();
}
function drop(ch) {
  ch.d = null;
  build(ch);
  if (ch.mat) {
    ch.mat.map.dispose();
    ch.mat.dispose();
  }
  scene.remove(ch.g, ch.ground);
  todo.delete(ch);
  CH.delete(ch.k);
}
function build(ch) {
  empty(ch.g);
  ch.used = new Set();
  if (ch.d) {
    raise(ch);
    stills(ch);
    stairs(ch);
  } else {
    ch.water = [];
    ch.st = [];
    ch.roof = null;
    for (const a of [...A.values()]) if (a.still && a.ch === ch.k) gone(a);
  }
  paint(ch);
}
// what the server says about the plots in view: a number that has changed is a plot to ask for, a plot it does not name is empty
function numbers(v, x, z, r) {
  const named = new Set();
  let less = false;
  for (let i = 0; i < v.length; i += 3) {
    named.add(v[i]);
    const ch = CH.get(v[i]);
    if (!ch) continue;
    ch.want = v[i + 1];
  }
  const a = (x - r) >> 5,
    b = (x + r) >> 5,
    c = (z - r) >> 5,
    e = (z + r) >> 5;
  for (const ch of CH.values()) {
    if (ch.wild || ch.i < a || ch.i > b || ch.j < c || ch.j > e || named.has(ch.k)) continue;
    if (!ch.trees) ch.trees = here.bare = true;
    if (ch.d) {
      ch.d = null;
      ch.mv = ch.want = -1;
      build(ch);
      less = true;
    }
  }
  if (less) merge();
}
// models have come or gone (models.js): whatever wears one of them is drawn anew
function redress(sums) {
  const wears = (d) => d && d.model && sums.has(d.model[0]);
  for (const ch of CH.values()) if (ch.d && ch.d.still.some((u) => wears(here.D[u[5]]))) todo.add(ch);
  for (const a of A.values()) if (wears(a.d)) dress(a);
}
// the lists that the rest of the page reads, put together from the plots that are here
function merge() {
  const l = [...CH.values()].filter((c) => c.d);
  M.plots = (here.place ? [] : l.filter((c) => c.d.p)).map((c) => ({ p: c.d.p, x: c.x, z: c.z, k: c.k, no: c.d.no }));
  /* the home comes last, so that its word is the one that counts for all the land of a player */ M.worlds = [...l]
    .sort((a, b) => (b.d.no || 0) - (a.d.no || 0))
    .map((c) => c.d.world)
    .filter(Boolean);
  if (here.place) M.worlds = here.place.world ? [here.place.world] : [];
  M.loot = l.flatMap((c) => c.d.loot);
  M.moves = [...new Map(l.flatMap((c) => c.d.moves).map((m) => [m.id, m])).values()];
  M.still = l.flatMap((c) => c.d.still);
  here.WD = new Map(M.worlds.map((w) => [w.p, w]));
  if (P.size > 3000) {
    const need = new Set([...M.plots, ...M.moves, ...M.circles].map((e) => e.p));
    for (const a of A.values()) need.add(a.p);
    for (const id of P.keys()) if (!need.has(id)) P.delete(id);
  }
  M.players = [...P.values()];
  here.ST = l.flatMap((c) => c.st);
  rings();
  chests();
}

export { build, drop, fit, merge, numbers, reach, redress, todo };
