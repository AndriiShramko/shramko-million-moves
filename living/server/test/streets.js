// Does a car or an animal go through something that people have built? Asked of a whole world, only with what every page gets: the plots, the looks of the
// things and the kinds of life/. The boxes come from client/solid.js, which knows nothing of streets, and the places from client/ways.js, so a mistake in
// what the server tells the page about its streets is found here too. test/roads.js asks it of the world of the tests, living/tools/roads.mjs of any address.
'use strict';
const SOLID = require('../../client/solid.js'),
  WAYS = require('../../client/ways.js'),
  { BEAT, LOW } = require('../../client/streets.js');
const STEP = 0.12, // seconds between two looks
  CELL = 4,
  { PLOT, SIDE } = WAYS;

// the half width, the half length and the height of a creature, from the boxes it is drawn with
function body(K) {
  const s = K.size || 1,
    most = (f) => Math.max(...K.look.filter((b) => b[7] !== 'line').map(f)) * s;
  return {
    w: most((b) => Math.abs(b[0]) + b[3] / 2),
    l: most((b) => Math.abs(b[2]) + b[5] / 2),
    h: most((b) => b[1] + b[4]),
  };
}
// do two boxes that stand on the ground touch by more than a finger? a, b: { x, z, w, d: half sizes, s, c: sine and cosine of the turn }
function touch(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    for (const [ux, uz, half] of [
      [p.c, -p.s, p.w],
      [p.s, p.c, p.d],
    ]) {
      const far = q.w * Math.abs(ux * q.c - uz * q.s) + q.d * Math.abs(ux * q.s + uz * q.c);
      if (Math.abs(dx * ux + dz * uz) > half + far - 0.03) return false;
    }
  return true;
}
// everything solid of the world, each box with the name of what it belongs to
function solids(plots, def) {
  const cells = new Map(),
    put = (b, name) => {
      const r = Math.abs(b.w * b.c) + Math.abs(b.d * b.s),
        e = Math.abs(b.w * b.s) + Math.abs(b.d * b.c);
      if (b.y + b.h < LOW) return;
      for (let z = Math.floor((b.z - e) / CELL); z <= Math.floor((b.z + e) / CELL); z++)
        for (let x = Math.floor((b.x - r) / CELL); x <= Math.floor((b.x + r) / CELL); x++) {
          const k = z * 65536 + x;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push({ b, name });
        }
    };
  for (const o of plots.values()) {
    const X = o.x - PLOT / 2,
      Z = o.z - PLOT / 2,
      at = `of the plot ${X / PLOT},${Z / PLOT}`;
    for (const c of o.cells || []) {
      if (c[0]) continue;
      // water is no box, and no road either
      const wet = c[1] === 'moat' ? [c[0], 'wall', 1, c[3], c[4]] : c;
      if (c[1] !== 'bridge') for (const b of SOLID.plot(X, Z, { cells: [wet] }, def)) put(b, `a ${c[1]} ${at}`);
    }
    for (const u of o.still || []) {
      const D = !u[10] && def(u[5]);
      if (D && !D.item)
        for (const b of SOLID.plot(X, Z, { still: [u] }, def))
          put(b, `${JSON.stringify(D.name || D.kind || '?')} ${at}`);
    }
  }
  return (p, y0, y1) => {
    const far = Math.ceil(Math.hypot(p.w, p.d) / CELL),
      o = new Set();
    for (let z = -far; z <= far; z++)
      for (let x = -far; x <= far; x++)
        for (const e of cells.get((Math.floor(p.z / CELL) + z) * 65536 + Math.floor(p.x / CELL) + x) || [])
          if (e.b.y - e.b.h < y1 && e.b.y + e.b.h > y0 && !o.has(e.name) && touch(p, e.b)) o.add(e.name);
    return o;
  };
}
// plots: 'i,j' -> the plot as the page has it; def(n): the look with this number; kinds: life/. Gives who goes through what, and how many were watched
function through(plots, def, kinds) {
  const hit = solids(plots, def),
    ways = WAYS.make(kinds, (i, j) => {
      if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return { free: true, wild: true };
      const o = plots.get(i + ',' + j);
      return !o || (!o.p && !o.moves.length) ? { free: true } : o;
    }),
    out = new Map(),
    n = { cars: 0, animals: 0 },
    see = (c, sec) => {
      const B = body(kinds[c.kind]),
        ramp = [];
      if (c.id[0] === 'c')
        for (const o of [0, 1, 2, 3].map((k) =>
          plots.get(c.q[0] + (k & 1) * (c.q[2] - 1) + ',' + (c.q[1] + (k >> 1) * (c.q[3] - 1))),
        ))
          for (const e of (o && o.cuts) || []) if (e[3]) ramp.push([o.x - PLOT / 2 + e[1], o.z - PLOT / 2 + e[2]]);
      for (let t = 0; t < sec; t += STEP) {
        const s = ways.base(c, t);
        if (s.y > 0.05 || ramp.some((r) => Math.hypot(r[0] - s.x, r[1] - s.z) < 5)) continue; // over a ramp it jumps
        for (const name of hit({ x: s.x, z: s.z, w: B.w, d: B.l, s: Math.sin(s.a), c: Math.cos(s.a) }, LOW, B.h)) {
          const k = `a ${c.kind} (${c.id}) goes through ${name}`;
          if (!out.has(k)) out.set(k, `${k} at ${s.x.toFixed(1)},${s.z.toFixed(1)}`);
        }
      }
    },
    blocks = new Set(),
    around = new Set();
  for (const k of plots.keys()) {
    const [i, j] = k.split(',').map(Number);
    for (let b = -2; b <= 2; b++)
      for (let a = -2; a <= 2; a++) {
        around.add(i + a + ',' + (j + b));
        blocks.add(Math.floor((i + a) / 2) + ',' + Math.floor((j + b) / 2));
      }
  }
  for (const k of blocks)
    for (const c of ways.loops(...k.split(',').map(Number))) {
      n.cars++;
      see(c, 8 * BEAT);
    }
  for (const k of around)
    for (const c of ways.crew(...k.split(',').map(Number))) {
      n.animals++;
      see(c, 240);
    }
  return { hits: [...out.values()].sort(), n };
}
// the same of a running world, with what its public doors tell every page: map, defs and life. No key, and nothing changes
async function watch(base) {
  const get = async (u) => {
      const r = await fetch(`${base}/api/world/${u}`);
      if (!r.ok) throw new Error(`${u}: ${r.status}`);
      return r.json();
    },
    R = 80,
    plots = new Map(),
    todo = [[96, 96]],
    had = new Set(),
    D = new Map();
  // from the middle of the old map outwards: around each place where something stands one looks again
  while (todo.length) {
    const [x, z] = todo.pop();
    if (had.has(x + ',' + z) || x < 0 || z < 0 || x > SIDE * PLOT || z > SIDE * PLOT) continue;
    had.add(x + ',' + z);
    const l = (await get(`map?x=${x}&z=${z}&r=${R}`)).plots;
    for (const o of l) plots.set(Math.floor(o.x / PLOT) + ',' + Math.floor(o.z / PLOT), o);
    if (l.length) todo.push([x + 2 * R, z], [x - 2 * R, z], [x, z + 2 * R], [x, z - 2 * R]);
  }
  const need = [...new Set([...plots.values()].flatMap((o) => o.still.map((u) => u[5])))];
  for (let i = 0; i < need.length; i += 300)
    for (const d of (await get('defs?l=' + need.slice(i, i + 300))).defs) D.set(d.n, d);
  const r = through(plots, (n) => D.get(n), (await get('life?lang=en')).kinds);
  r.n.plots = plots.size;
  return r;
}
module.exports = { through, watch, touch, body };
