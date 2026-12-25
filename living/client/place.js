// The places to fly and drive in: the common land, and the inner world in which the person is. Each answers what docs/cockpit.md, section 1, asks.
// Their walls are made solid around the pilot a few at a time, while the page loads the plots.
import * as KART from './karting.js';
import * as Scan from './scan.js';
import { lift, lifted } from './scan-lift.js';
import { app, clamp, seat } from './seat.js';
import { colour } from './soil.js';
import * as M from './solid.js';
import { CH, EDGE, here, landOf, target } from './state.js';
import { THREE as T } from './three.js';
import * as Town from './town.js';
import { WORDS as S } from './words.js';

const SOON = 32; // metres: whoever is suddenly farther away than this needs other plots at once

// what both kinds of places do alike. crater: the race track of everybody and the woods are on the common land, nowhere else
function place(crater, own) {
  const space = new M.Space(crater),
    had = new Map(),
    track = (c) => crater && KART.kept(c.i, c.j),
    wood = (c) => crater && c.trees,
    sign = (c) => (track(c) ? 'race' : (c.d ? 'd' + c.d.cv + lifted() : '') + (c.trees ? 't' : '')),
    known = (c) => c.wild || track(c) || c.trees || (c.d && (c.want === -1 || c.want === c.mv));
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
        track(c)
          ? KART.boxes(c.k, 1024)
          : M.plot(c.ox, c.oz, c.d, app.def, wood(c) ? M.woods(c.i, c.j, c.wild) : [], lift),
      );
      had.set(c.k, sign(c));
      if (performance.now() - t0 > ms) return;
    }
    if (!crater) {
      Town.walls(space, x, z);
      Scan.harden(space, x, z);
    }
    solidAt = now + 120;
  }

  const answers = {
    solid: space,
    // beside the person whom the view follows, not inside their head
    start() {
      const s = crater ? null : Scan.begin();
      if (s) return s;
      const p = app.place();
      return { x: p.x, z: p.z - 2 };
    },
    water: null,
    nature: null,
    may: () => true,
    stamp: 0,
    ready(x, z) {
      if (!app.settled() || (!crater && !(Town.stands(space, x, z) && Scan.stands()))) return false;
      const l = [...CH.values()].filter((c) => Math.abs(c.x - x) < 50 && Math.abs(c.z - z) < 50);
      return l.length > 3 && l.every((c) => known(c) && had.get(c.k) === sign(c));
    },
    // is this thing of a player a part of the solid ground
    stands: (id) => [...CH.values()].some((c) => c.d && c.d.still.some((u) => u[0] === id)),
    // the page looks where the pilot is. wait: somebody stands before the start until everything around is solid
    near(x, z, now, wait) {
      const X = clamp(x, 4, EDGE - 4),
        Z = clamp(z, 4, EDGE - 4),
        far = !undo || Math.hypot(X - target.x, Z - target.z) > SOON;
      if (!undo) undo = app.hold(x, z);
      target.set(X, 0, Z);
      if (far) app.near();
      solid(now, wait ? 12 : 3);
    },
    leave(at) {
      if (undo) undo(at.x, at.z);
      undo = null;
      for (const k of [...had.keys()]) {
        space.drop(k);
        had.delete(k);
      }
    },
  };
  // some answers change from one question to the next, so they are kept as questions
  return Object.defineProperties(answers, Object.getOwnPropertyDescriptors(own));
}

// the tracks of the plots around
const tracks = () =>
  [...CH.values()]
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
const timeOf = (land) => (land && land.feel && land.feel.time) || '';

const LAND = place(true, {
  id: '',
  name: '',
  size: { x0: 0, z0: 0, x1: EDGE, z1: EDGE, low: -32, high: 160 },
  roads: true,
  soil: null,
  ground: (x, z) => (KART.inside(x, z) && KART.bowl(x - KART.CX, z - KART.CZ)) || 0,
  // the hour of the world, or what the law of the land around says
  get light() {
    const own = timeOf(landOf(target.x, target.z));
    return own === 'night' || (own !== 'day' && here.day > 0.63 && here.day < 0.97) ? 'night' : 'day';
  },
  play: () => ({
    // and the one of the race track
    get tracks() {
      const l = tracks();
      if (Math.abs(target.x - KART.CX) < 90 && Math.abs(target.z - KART.CZ) < 90)
        l.push({ m: 'karting', ...KART.track() });
      return l;
    },
    // the middle of a heap of coins: the server numbers them like the plots
    coins: (k) => (typeof k === 'number' ? { x: (k % 1024) * 32 + 16, z: Math.floor(k / 1024) * 32 + 16 } : null),
  }),
});
seat.place = LAND;

// the inner world p, as the server tells about it (inner.js): flat, bright and without roads until its owner makes something else of it
const inside = (p) =>
  place(false, {
    id: p.id,
    get name() {
      return placeName(p);
    },
    size: {
      x0: p.start[0] - p.far,
      z0: p.start[1] - p.far,
      x1: p.start[0] + p.far,
      z1: p.start[1] + p.far,
      low: -32,
      high: 200,
    },
    roads: false,
    // the colour of the land far away
    get fog() {
      return (((here.place && here.place.world) || {}).feel || {}).sky?.fog;
    },
    get soil() {
      const c = new T.Color(colour());
      return [c.r, c.g, c.b];
    },
    ground: (x, z) => Scan.floor(x, z),
    get light() {
      return timeOf(p.world) === 'night' ? 'night' : 'day';
    },
    play: () => ({
      get tracks() {
        return tracks();
      },
      coins: () => null,
    }),
  });
// what people call it: the name that its law gives, or whose it is
const placeName = (p) =>
  (p.world && p.world.name) || (here.me && p.id === here.me.id ? S.iwOwn : S.say('iwOf', { who: p.name }));

export { inside, LAND, placeName };
