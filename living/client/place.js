// The common land as a place to fly and drive in: it answers what docs/cockpit.md, section 1, asks. Its walls are made solid around the pilot a few
// at a time, while the page loads the plots.
import * as KART from './karting.js';
import { app, clamp, seat } from './seat.js';
import * as M from './solid.js';
import { CH, EDGE, here, landOf, target } from './state.js';

const space = new M.Space(),
  had = new Map(),
  sign = (c) => (KART.kept(c.i, c.j) ? 'race' : (c.d ? 'd' + c.d.cv : '') + (c.trees ? 't' : '')),
  known = (c) => c.wild || KART.kept(c.i, c.j) || c.trees || (c.d && (c.want === -1 || c.want === c.mv));

const SOON = 32; // metres: whoever is suddenly farther away than this needs other plots at once

let solidAt = 0,
  undo = null;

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
  if (!app.settled()) return false;
  const l = [...CH.values()].filter((c) => Math.abs(c.x - x) < 50 && Math.abs(c.z - z) < 50);
  return l.length > 3 && l.every((c) => known(c) && had.get(c.k) === sign(c));
};

// the page looks where the pilot is. wait: somebody stands before the start until everything around is solid
function near(x, z, now, wait) {
  const X = clamp(x, 4, EDGE - 4),
    Z = clamp(z, 4, EDGE - 4),
    far = !undo || Math.hypot(X - target.x, Z - target.z) > SOON;
  if (!undo) undo = app.hold(x, z);
  target.set(X, 0, Z);
  if (far) app.near();
  solid(now, wait ? 12 : 3);
}

function leave(at) {
  if (undo) undo(at.x, at.z);
  undo = null;
  for (const k of [...had.keys()]) {
    space.drop(k);
    had.delete(k);
  }
}

const play = {
  // the tracks of the plots around, and the one of the race track
  get tracks() {
    const l = [...CH.values()]
      .flatMap((c) => (c.d ? c.d.moves : []))
      .filter((m) => m.track)
      .map((m) => ({
        m: m.id,
        name: m.track.name,
        line: m.track.line,
        gates: m.track.gates,
        sig: m.track.sig,
        race: m.track.race,
        also: m.track.also,
      }));
    if (Math.abs(target.x - KART.CX) < 90 && Math.abs(target.z - KART.CZ) < 90)
      l.push({ m: 'karting', ...KART.track() });
    return l;
  },
  // the middle of a heap of coins: the server numbers them like the plots
  coins: (k) => (typeof k === 'number' ? { x: (k % 1024) * 32 + 16, z: Math.floor(k / 1024) * 32 + 16 } : null),
};

const LAND = {
  id: '',
  name: '',
  size: { x0: 0, z0: 0, x1: EDGE, z1: EDGE, low: -32, high: 160 },
  roads: true,
  start: () => app.place(),
  solid: space,
  ground: (x, z) => (KART.inside(x, z) && KART.bowl(x - KART.CX, z - KART.CZ)) || 0,
  water: null,
  nature: null,
  // the hour of the world, or what the law of the land around says
  get light() {
    const land = landOf(target.x, target.z),
      own = land && land.feel && land.feel.time;
    return own === 'night' || (own !== 'day' && here.day > 0.63 && here.day < 0.97) ? 'night' : 'day';
  },
  may: () => true,
  stamp: 0,
  ready,
  // is this thing of a player a part of the solid ground
  stands: (id) => [...CH.values()].some((c) => c.d && c.d.still.some((u) => u[0] === id)),
  near,
  play: () => play,
  leave,
};
seat.place = LAND;

export { LAND };
