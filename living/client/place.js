// The common land as a place to fly in: its walls, made solid around the pilot a few at a time, and where a flight may begin.
import * as KART from './karting.js';
import { RAD, app } from './seat.js';
import * as M from './solid.js';
import { CH, target } from './state.js';

const space = new M.Space(),
  had = new Map(),
  sign = (c) => (KART.kept(c.i, c.j) ? 'race' : (c.d ? 'd' + c.d.cv : '') + (c.trees ? 't' : '')),
  known = (c) => c.wild || KART.kept(c.i, c.j) || c.trees || (c.d && (c.want === -1 || c.want === c.mv));

let solidAt = 0;

function solid(now, ms) {
  if (now < solidAt) return;
  const t0 = performance.now(),
    x = target.x,
    z = target.z;
  for (const k of [...had.keys()])
    if (!CH.has(k)) {
      space.drop(k);
      had.delete(k);
    }
  const l = [...CH.values()]
    .filter((c) => had.get(c.k) !== sign(c) && Math.abs(c.x - x) < 128 && Math.abs(c.z - z) < 128)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  for (const c of l) {
    space.put(
      c.k,
      KART.kept(c.i, c.j)
        ? KART.boxes(c.k, 1024)
        : M.plot(c.ox, c.oz, c.d, app.def, c.trees ? M.woods(c.i, c.j, c.wild) : []),
    );
    had.set(c.k, sign(c));
    if (performance.now() - t0 > ms) return;
  }
  solidAt = now + 120;
}

const ready = (x, z) => {
  const l = [...CH.values()].filter((c) => Math.abs(c.x - x) < 50 && Math.abs(c.z - z) < 50);
  return l.length > 3 && l.every((c) => known(c) && had.get(c.k) === sign(c));
};

// the way with the longest view, a little sooner the way one came from
function view(x, y, z, like) {
  let best = 0,
    far = -1;
  for (let a = 0; a < 360; a += 30) {
    const t = a * RAD,
      d =
        space.ray(x, y, z, Math.sin(t), 0, -Math.cos(t), 0.5, 40) +
        (like === undefined ? 0 : Math.cos((a - like) * RAD) * 12);
    if (d > far) {
      far = d;
      best = a;
    }
  }
  return best;
}

function free(x, z, like) {
  for (let r = 0; r < 19; r += 1.5)
    for (let a = 0; a < (r ? 10 : 1); a++) {
      const X = x + Math.cos(a * 0.628) * r,
        Z = z + Math.sin(a * 0.628) * r;
      if (space.clear(X, 1.3, Z, 1.1) && space.open(X, 1.3, Z))
        return { x: X, y: 1.3, z: Z, turn: view(X, 1.3, Z, like) };
    }
  for (let y = 4; y < 150; y += 3)
    if (space.clear(x, y, z, 1.8) && space.open(x, y, z)) return { x, y, z, turn: view(x, y, z, like) };
  return { x, y: 150, z, turn: 0 };
}

function gateFront(g) {
  const t = g.turn * RAD,
    nx = Math.sin(t),
    nz = -Math.cos(t);
  for (const d of [8, 6.5, 5, 3.5, 2.5, 1.5]) {
    const x = g.x - nx * d,
      z = g.z - nz * d;
    if (space.clear(x, g.y, z, 0.6) && space.ray(x, g.y, z, nx, 0, nz, 0.3, d) >= d - 0.1)
      return { x, y: g.y, z, turn: g.turn };
  }
  return { x: g.x, y: g.y, z: g.z, turn: g.turn };
}

export { free, gateFront, had, ready, solid, space, view };
