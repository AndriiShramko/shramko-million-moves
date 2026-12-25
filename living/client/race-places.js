// The places where one can race: the Crater and the courses of players. pl is the place where this page drives, everything is counted in its own size.
// The best lap of a place stays in this browser.
import { waves } from './afloat.js';
import { MMArena } from './arena.js';
import * as crafts from './crafts.js';
import * as KART from './karting.js';
import { as } from './race-guest.js';
import { app, gl, kept, race, scene } from './race-state.js';
import * as W from './ribbon.js';
import * as stage from './stage.js';
import { WORDS as S } from './words.js';

let arena, crater;
// the place where this page drives: its courses, its main road, how long one lap is
let pl, K, R, L;
let best;
const sea = {};
const enter = (z) => {
    if (z === pl) return;
    pl = z;
    K = z.K;
    R = K.main;
    L = W.round(K);
    race.plan = null;
    best = record(z);
    if (race.mine) {
      race.mine.parent.remove(race.mine);
      race.mine = null;
    }
    if (race.ghost) {
      race.ghost.parent.remove(race.ghost);
      race.ghost = null;
    }
  },
  find = (id) => (id === 'karting' ? crater : stage.list.get(id)),
  // the place of a heat, for the vehicle that races there: nothing as long as the page does not know the course as it is now
  spotOf = (h) => {
    const z = find(h.c);
    return z && z.ver === h.ver ? as(z, h.ride) : null;
  },
  places = () => (app.inner ? [] : [crater, ...stage.list.values()]), // cars race on the common land only
  world = (p, z = pl) => stage.out(z, p),
  craft = (z, color, no) => (z === crater ? arena.kart(color, no) : crafts.craft(z.d, color, no)),
  // who swims goes up and down with the waves of the place
  pose = (z, g, x, y, ...a) =>
    crafts.pose(g, x, z.tide ? y + z.lift + waves(x, a[0], z.tide.value, z.K.place.high, sea).y : y, ...a),
  // the own one stands where the law says, on the water that is drawn there
  ride = (steer, dt) => {
    crafts.ride(race.mine, race.c, pl.V, steer, dt);
    race.mine.position.y += pl.lift;
  };
const record = (z) => {
  try {
    const o = JSON.parse(kept(z.sig ? 'mmRace:' + z.sig : 'mmRace') || 'null');
    return o && (z.sig || o.sig === 1) && o.ms > 0 && Array.isArray(o.p) ? o : { ms: 0, p: [] };
  } catch (e) {
    return { ms: 0, p: [] };
  }
};
// the best laps of the last few courses stay in this browser
const keepBest = () => {
  if (!pl.sig) {
    kept('mmRace', JSON.stringify({ sig: 1, ms: best.ms, p: best.p }));
    return;
  }
  const l = [pl.sig, ...(kept('mmRaces') || '').split(' ').filter((e) => e && e !== pl.sig)];
  for (const e of l.splice(8))
    try {
      localStorage.removeItem('mmRace:' + e);
    } catch (x) {
      /* no storage */
    }
  kept('mmRaces', l.join(' '));
  kept('mmRace:' + pl.sig, JSON.stringify({ ms: best.ms, p: best.p }));
};

function readyPlaces() {
  arena = MMArena({ scene, gl, say: (k) => S[k] });
  arena.open(app.far);
  crater = {
    id: 'karting',
    ver: '',
    sig: '',
    d: { ride: 'car' },
    K: arena.K,
    V: arena.K.V,
    deep: KART.deep,
    frame: { x: 0, z: 0, s: 1 },
    laps: 2,
    name: S.raPlace,
    limit: 0,
    win: 'time',
    robots: 5,
    level: 0,
    root: scene,
    yard: arena.yard,
    gone: arena.gone,
    near: false,
    busy: 0,
    mid: [KART.CX, 0, KART.CZ],
    r: 66,
    door: [KART.CX - 46.3, 3.4, KART.CZ + 4.5],
    eye: [KART.CX - 26, 26, KART.CZ + 62],
    look: [KART.CX - 40, 0, KART.CZ],
    lift: 0,
    box: [KART.CX - 66, KART.CZ - 66, 132],
    get air() {
      return KART.track();
    },
  };
  crater.base = pl = crater;
  K = pl.K;
  R = K.main;
  L = W.round(K);
  best = record(crater);
}

export {
  arena,
  best,
  craft,
  crater,
  enter,
  find,
  K,
  keepBest,
  L,
  pl,
  places,
  pose,
  R,
  readyPlaces,
  record,
  ride,
  spotOf,
  world,
};
