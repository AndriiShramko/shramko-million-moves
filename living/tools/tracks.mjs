// Does a race of a player, or anything that walks, go through something solid in a running world?   node living/tools/tracks.mjs [address] [seconds]
// It reads what every page reads (map, defs, live), changes nothing and needs no key. Exit code 1 if something goes through something.
// The streets with their cars and animals are looked at by the check of the streets.
import * as Course from '../client/course.js';
import { GAP } from '../client/ribbon.js';
import * as Solid from '../client/solid.js';

const PLOT = 32,
  SIDE = 1024 * PLOT,
  R = 80, // a page is told at most so much around it
  FLOOR = 12,
  CELL = 4,
  DEEP = 0.25;

// the open answers of a world: every plot with something on it, from the middle of the old map outwards, and the looks of what stands there
export async function world(base) {
  const get = async (u) => {
      const r = await fetch(base.replace(/\/$/, '') + '/api/world/' + u, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`${u}: ${r.status}`);
      return r.json();
    },
    plots = new Map(),
    looks = new Map(),
    had = new Set(),
    spots = []; // from where all of it can be seen
  // rings of places to look from, beginning at the well and at every world the list names: whatever lies on the land and has not been asked yet
  const step = 2 * R,
    known = await get('list'),
    grid = (v) => 96 + Math.round((v - 96) / step) * step;
  let ring = [[96, 96], ...[...(known.near || []), ...(known.top || [])].map((o) => [grid(o.x), grid(o.z)])];
  while (ring.length) {
    const next = [];
    ring = ring.filter(
      ([x, z]) => x >= 0 && z >= 0 && x <= SIDE && z <= SIDE && !had.has(x + ',' + z) && had.add(x + ',' + z),
    );
    for (let i = 0; i < ring.length; i += 4)
      await Promise.all(
        ring.slice(i, i + 4).map(async ([x, z]) => {
          const m = await get(`map?x=${x}&z=${z}&r=${R}`);
          for (const o of m.plots) plots.set(o.k, o);
          if (!m.plots.length) return;
          spots.push([x, z]);
          next.push([x + step, z], [x - step, z], [x, z + step], [x, z - step]);
        }),
      );
    ring = next;
  }
  const need = async (l) => {
    const n = [...new Set(l)].filter((k) => !looks.has(k));
    for (let i = 0; i < n.length; i += 300)
      for (const d of (await get('defs?l=' + n.slice(i, i + 300))).defs) looks.set(d.n, d);
  };
  await need([...plots.values()].flatMap((o) => o.still.map((u) => u[5])));
  return { get, plots, need, look: (n) => looks.get(n), spots };
}

// everything that stands there, each box with the name of what it belongs to, the number of the thing and whether it is hard: the game lets people walk
// through a curtain, a cloud and the door of a house. Asked with a point and a radius between two heights
export function solids(plots, look) {
  const cells = new Map();
  const put = (b, name, id, hard) => {
    const rx = Math.abs(b.w * b.c) + Math.abs(b.d * b.s),
      rz = Math.abs(b.w * b.s) + Math.abs(b.d * b.c);
    for (let z = Math.floor((b.z - rz) / CELL); z <= Math.floor((b.z + rz) / CELL); z++)
      for (let x = Math.floor((b.x - rx) / CELL); x <= Math.floor((b.x + rx) / CELL); x++) {
        const k = z * 65536 + x;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push({ b, name, id, hard });
      }
  };
  for (const o of plots.values()) {
    const X = o.x - PLOT / 2,
      Z = o.z - PLOT / 2,
      at = `on the plot ${X / PLOT},${Z / PLOT}`;
    for (const c of o.cells || [])
      if (c[1] !== 'moat' && c[1] !== 'bridge')
        for (const b of Solid.plot(X, Z, { cells: [c] }, look)) put(b, `a ${c[1]} ${at}`, 0, true);
    for (const u of o.still || []) {
      const D = look(u[5]);
      if (D && !D.item && u[6] !== 1)
        for (const b of Solid.plot(X, Z, { still: [u] }, look))
          if (b.d * b.w < 4000) put(b, `"${D.name || D.kind}" ${at}`, u[0], D.solid && !D.soft);
    }
  }
  return (x, z, r, y0, y1) => {
    const out = [];
    for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
        for (const e of cells.get(j * 65536 + i) || []) {
          const { b } = e;
          if (b.y - b.h > y1 || b.y + b.h < y0) continue;
          const dx = x - b.x,
            dz = z - b.z,
            u = Math.abs(dx * b.c - dz * b.s) - b.w,
            v = Math.abs(dx * b.s + dz * b.c) - b.d;
          if (Math.hypot(Math.max(0, u), Math.max(0, v)) < r) out.push({ ...e, deep: -Math.max(u, v) });
        }
    return out;
  };
}

// one race: what stands on its road, from a hand above it to the roof of its vehicle
export function onRoad(race, at) {
  const K = Course.build(race),
    { main, frame } = K,
    s = race.size,
    p = {},
    hits = new Map();
  for (let q = 0; q < main.len; q += 0.5 / s) {
    main.at(q, 0, p);
    if (p.fl & GAP) continue;
    const y = p.y * s;
    for (const e of at(frame.x + p.x * s, frame.z + p.z * s, Math.max(0.1, p.hw * s - 0.15), y + 0.3, y + 2.4 * s))
      if (!hits.has(e.name)) hits.set(e.name, Math.round(q * s));
  }
  return { steps: Math.round(main.len * s), hits };
}

// the hard thing in which somebody stands who is at this place, or undefined. id: the number of the one who stands there
export const through = (at, x, y, z, id) =>
  at(x, z, 0.01, y + 0.4, y + 1.2).find((e) => e.hard && e.id !== id && e.deep > DEEP);

async function main() {
  const base = process.argv[2] || 'https://moves.flyreelstudio.eu',
    seconds = Number(process.argv[3]) || 20,
    W = await world(base),
    at = solids(W.plots, W.look),
    bad = new Set();
  const seen = new Set([...W.plots.values()].flatMap((o) => o.still.map((u) => u[0])));
  let races = 0;
  for (const o of W.plots.values())
    for (const m of o.moves || [])
      if (m.race && m.race.road) {
        races++;
        const { hits } = onRoad(m.race, at);
        for (const [name, step] of hits)
          bad.add(`the race "${m.race.name}" goes through ${name}, ${step} steps after its start`);
      }
  // what walks: its middle, between knee and head, deep inside something hard. A corner that is cut a little is none
  const walkers = new Set(),
    end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    await Promise.all(
      W.spots.map(async ([x, z]) => {
        const l = await W.get(`live?x=${x}&z=${z}&r=${R}`);
        await W.need(l.u.map((u) => u[5]));
        for (const u of l.u) {
          const D = W.look(u[5]);
          seen.add(u[0]);
          if (!D || D.flies || D.item || u[6] !== 3) continue;
          walkers.add(u[0]);
          const y = (u[10] || 0) * FLOOR,
            e = through(at, u[1] / 20, y, u[2] / 20, u[0]);
          if (e)
            bad.add(
              `"${D.name || D.kind}" walks through ${e.name}, at ${u[1] / 20},${u[2] / 20} on level ${u[10] || 0}`,
            );
        }
      }),
    );
    await new Promise((r) => setTimeout(r, 700));
  }
  // the world says itself how much there is: a look that has missed a part of it proves nothing
  const { things } = await W.get('health');
  if (seen.size < things * 0.9) bad.add(`only ${seen.size} of ${things} things were seen`);
  for (const s of bad) console.log('FAIL ' + s);
  console.log(
    `${W.plots.size} plots, ${seen.size} of ${things} things, ${races} races, ${walkers.size} that walked` +
      `: ${bad.size} faults`,
  );
  process.exitCode = bad.size || !W.plots.size ? 1 : 0;
}
if (import.meta.main ?? process.argv[1]?.endsWith('tracks.mjs')) await main();
