// Nothing stands on a road. Whoever puts a tent, a lamp or a wall there hears it here, before anybody drives into it.
'use strict';
const assert = require('assert');

// three.js wants a window and a canvas to paint on: here both are empty. f gets the page's own arena, built for the eye of somebody who stands beside it
async function arena(f) {
  const had = [globalThis.window, globalThis.document],
    paint = new Proxy({}, { get: () => () => ({ addColorStop() {}, data: [] }), set: () => true });
  globalThis.window = globalThis;
  globalThis.document = { createElement: () => ({ getContext: () => paint }) };
  try {
    const { MMArena } = await import('../../client/arena.js'),
      { things } = await import('../../client/arena-things.js'),
      { group } = await import('../../client/arena-state.js'),
      KART = await import('../../client/karting.js'),
      T = globalThis.THREE;
    const body = (l) => {
      const g = new T.Group();
      for (const [x, y, z, w, h, d] of l) {
        const m = new T.Mesh(new T.BoxGeometry(w, h, d));
        m.position.set(x, y + h / 2, z);
        g.add(m);
      }
      return g;
    };
    const A = MMArena({ scene: new T.Group(), gl: {}, body, say: () => '' }),
      from = group.children.length;
    things();
    const stand = group.children.slice(from);
    A.frame(0, true, { x: KART.CX, y: 20, z: KART.CZ }, false, null);
    return f({ T, KART, stand, yard: A.yard });
  } finally {
    [globalThis.window, globalThis.document] = had;
  }
}
// every place of a thing's skin, no two farther from each other than `step`
function skin(T, thing, step, see) {
  thing.updateMatrixWorld(true);
  thing.traverse((m) => {
    if (!m.isMesh) return;
    const P = m.geometry.attributes.position,
      I = m.geometry.index,
      n = I ? I.count : P.count,
      v = [0, 1, 2].map(() => new T.Vector3()),
      p = new T.Vector3();
    for (let i = 0; i + 2 < n; i += 3) {
      v.forEach((q, k) => q.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m.matrixWorld));
      const c = Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / step) || 1;
      for (let a = 0; a <= c; a++)
        for (let b = 0; a + b <= c; b++)
          see(
            p
              .set(0, 0, 0)
              .addScaledVector(v[0], a / c)
              .addScaledVector(v[1], b / c)
              .addScaledVector(v[2], (c - a - b) / c),
          );
    }
  });
}

async function pure(test) {
  await test('roads: nothing that stands beside the Crater Ring reaches into one of its roads, walls and free height included', () =>
    arena(({ T, KART, stand, yard }) => {
      const K = KART.road(),
        cells = new Map(),
        CELL = 0.25,
        at = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL),
        o = {};
      // half a metre of road under the asphalt, five metres of air over it, and the walls on both sides
      for (const V of K.ways)
        for (let s = 0; s < V.len; s += 0.2)
          for (let lat = -V.at(s, 0, o).hw - 0.3, e = -lat; lat <= e; lat += 0.2) {
            V.at(s, lat, o);
            const k = at(o.x, o.z);
            if (!cells.has(k)) cells.set(k, []);
            const l = cells.get(k);
            if (!l.some((y) => Math.abs(y - o.y) < 0.5)) l.push(o.y);
          }
      const hits = new Set(),
        look = (name, thing) =>
          skin(T, thing, 0.3, (p) => {
            if ((cells.get(at(p.x, p.z)) || []).some((y) => p.y > y - 0.5 && p.y < y + 5))
              hits.add(`${name} near ${Math.round((p.x - KART.CX) / 4) * 4}, ${Math.round((p.z - KART.CZ) / 4) * 4}`);
          });
      assert(stand.length > 5 && yard.length === 6 && cells.size > 1e4, 'nothing was built');
      stand.forEach((g) => look('a thing', g));
      yard.forEach((g, i) => look(`car ${i + 1} of the yard`, g));
      assert(!hits.size, `on the road, from the middle of the ring: ${[...hits].sort().join('; ')}`);
    }));
}
module.exports = { pure };
