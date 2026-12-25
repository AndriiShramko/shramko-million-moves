// Driving in the open: how a car, a boat, a space ship or anything a player calls so moves on free ground, among walls, over floors and steps, with no road at all.
// Numbers come from rides.js, the way it moves from its law (bodies.js), what is around it from land.js. No picture and no server in here.
//   const V = ROAM.make({ like: 'boat', top: 1.2, size: [2.4, 1.6, 6] }, place);   the vehicle of docs/cockpit.md, section 2; place answers as in section 1
//   V.put(x, y, z, turn); V.step({ forward: 1, turn: -.4 }, dt); V.at.x, V.at.q, V.state
// What swims brings its own water along: where a place has none, a boat goes over the ground and the page draws a disc of water under it (V.wave).
import { law } from './bodies.js';
import { HIGH, Land, nature } from './land.js';
import * as Rides from './rides.js';
import { along, nose } from './rigid.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  FALL = 45, // metres a second: nobody falls faster, or the server would not believe it
  TICK = 1 / 120;

// Among houses and trees one is slower than on a race track: the last gear is shorter. Nothing else changes
const OPEN = 0.6,
  open = (V) => ({ ...V, top: +(V.top * OPEN).toFixed(3) });
// body: { r: half the width, l: half the length, h: the height, step: what it drives up without a jump }
function shape(ex, ez, h) {
  const r = clamp(Math.min(ex, ez), 0.25, 5);
  return { r, l: clamp(ez, r, 9), h: clamp(h, 0.5, 16), step: clamp(r * 0.75, 0.55, 1.6) };
}

const F = { y: 0, b: null },
  O = { x: 0, z: 0, nx: 0, nz: 0, in: false },
  P = { x: 0, y: 0, z: 0 };
// a place beside x, z where a body fits: { x, y, z }, never null, for up there is always room
function room(S, B, x, y, z) {
  const f = F,
    ok = (X, Z, Y) => {
      S.floor(X, Y, Z, B.step + 0.02, f);
      if (Y - f.y > 3) return false;
      const g = f.y;
      return !S.wall(X, Z, Math.hypot(B.r, B.l), g + B.step, g + B.h, O) && { x: X, y: g, z: Z };
    };
  for (let r = 0; r < 22; r += 1.6)
    for (let a = 0; a < (r ? 12 : 1); a++) {
      const o = ok(x + Math.sin(a * 0.524) * r, z - Math.cos(a * 0.524) * r, y);
      if (o) return o;
    }
  S.floor(x, 400, z, 0, f);
  return { x, y: f.y, z };
}
// where a race has a road, driving in the open has none: the numbers of a thing of a player, or of a vehicle that is lent
const tune = (o) => {
  const T = Rides.tune(
    o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'acts')) : o,
  );
  return T && Object.assign(T, { V: open(T.V) });
};

const keep = ({ x, y, z, q0, q1, q2, q3 }) => ({ x, y, z, q0, q1, q2, q3 });

// ---------- the vehicle as the cockpit knows it ----------
const one = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0),
  more = (a, b) => (Math.abs(a) >= Math.abs(b) ? a : b),
  // the groups of the settings of a pilot (pilot.js) that mean something here: rates, wind and motors belong to a drone
  FITS = ['sticks', 'screen', 'sound'],
  TONE = 90; // hertz: how deep the engine of a car hums, the others follow from it (rides.js, hum)

// changes when a vehicle has to be made anew (docs/cockpit.md, section 2)
const mark = (place) => {
  const n = nature(place);
  return `${n.pull} ${n.air} ${n.earth.name}`;
};
// an anchor in the ground stops it in a moment, and so does deep water what has wheels. Nobody is faster than the server believes
function slow(c, A, B, way, most, free) {
  const w = way === 'ground' ? A.water(c) : null,
    wade = w !== null && w > c.y + B.step ? 1.4 : 0,
    v = Math.hypot(c.vx, c.vy, c.vz),
    k = Math.exp(-TICK * (free ? wade : 4)) * (v > most ? most / v : 1);
  if (k === 1) return;
  c.vx *= k;
  c.vy *= wade && free ? 1 : k;
  c.vz *= k;
}
// the end of a place: one goes along it, nobody is thrown back
function edge(c, r, way, z) {
  const x = clamp(c.x, z.x0 + r, z.x1 - r),
    Z = clamp(c.z, z.z0 + r, z.z1 - r);
  if (x !== c.x) {
    c.x = x;
    c.vx = 0;
  }
  if (Z !== c.z) {
    c.z = Z;
    c.vz = 0;
  }
  const y = clamp(c.y, z.low, z.high);
  if (way === 'space' && y !== c.y) {
    c.vy = y < c.y ? Math.min(0, c.vy) : Math.max(0, c.vy);
    c.y = y;
  }
}
// where it is between the last two steps, so that it moves evenly on every screen. k: how far after the one before
function between(a, old, c, k, tilt) {
  const i = 1 - k,
    j = old.q0 * c.q0 + old.q1 * c.q1 + old.q2 * c.q2 + old.q3 * c.q3 < 0 ? -k : k,
    // a boat stands in its pond as it swims, and the pond lies on the hill
    p = along(
      { q0: old.q0 * i + c.q0 * j, q1: old.q1 * i + c.q1 * j, q2: old.q2 * i + c.q2 * j, q3: old.q3 * i + c.q3 * j },
      tilt,
    ),
    q = [p.q0, p.q1, p.q2, p.q3],
    l = Math.hypot(...q) || 1;
  a.x = old.x * i + c.x * k;
  a.y = old.y * i + c.y * k;
  a.z = old.z * i + c.z * k;
  a.q = q.map((n) => n / l);
  a.yaw = c.yaw;
  a.lean = nose({ q0: a.q[0], q1: a.q[1], q2: a.q[2], q3: a.q[3] });
  a.v = [c.vx, c.vy, c.vz];
}
// o: numbers of a vehicle as rides.js takes them, and its size [wide, high, long]. Gives null when nobody knows such a vehicle; `cut` says what was too much and `odd` what nobody knows
function make(o, place = {}) {
  const T = tune(o);
  if (!T) return null;
  const own = Rides.BODY[T.ride],
    size =
      o && Array.isArray(o.size) && o.size.length === 3 && o.size.every((n) => n > 0 && n < 1e3) ? o.size : own.size,
    V = Rides.resize(T.V, size, own.size),
    [w, h, l] = size,
    B = shape(w / 2, l / 2, h),
    L = law(V),
    A = new Land(V.way, B, place),
    most = Math.hypot(V.top * 1.25, FALL),
    u = { gas: 0, brake: 0, steer: 0, slide: 0, lift: 0, side: 0 };
  let c = L.stand(V, { x: 0, y: 0, z: 0 }),
    rest = 0,
    push = 0,
    tried = 0, // 1: forward, 2: back, 3: both and it still stands
    px = 0,
    pz = 0,
    old = c;
  const X = {
    kind: V.way,
    like: T.ride,
    V,
    body: B,
    odd: T.odd,
    cut: T.cut,
    most,
    fits: FITS,
    // crafts.js draws it: a look and a colour of a player, or the usual one
    look: { ride: T.ride, look: (o && o.look) || undefined, color: (o && o.color) || undefined },
    sound: Math.round(TONE * own.hum),
    pays: false,
    acts: (o && Array.isArray(o.acts) ? o.acts : []).slice(0, 2).map((a) => String(a).slice(0, 24)),
    eye: { back: 3.4 + B.l * 1.5, up: 1.2 + B.h * 0.75, look: B.h * 0.6, fov: 66 },
    at: { x: 0, y: 0, z: 0, q: [1, 0, 0, 0], v: [0, 0, 0], yaw: 0, lean: 0 },
    hit: 0,
    land: 0,
    get state() {
      return tried === 3 && push > 1.4 ? 'stuck' : 'ok'; // before a wall one only has to go back
    },
    get c() {
      return c;
    },
    // does it swim on its own water here
    get wave() {
      return V.way === 'water' && A.own && !c.air;
    },
    // stands there, whole, at rest: beside the point when something is in the way. turn in degrees, 0 looks north
    put(x, y, z, turn = 0) {
      const p =
        V.way === 'space' && !place.solid.pushOut(x, y + B.r, z, Math.max(B.r, B.l), P)
          ? { x, y, z }
          : room(place.solid, B, x, y, z);
      c = L.stand(V, { ...p, yaw: (turn * Math.PI) / 180 });
      A.swum = null;
      A.lay(1, null);
      const sea = V.way === 'water' ? A.water(c) : null;
      if (sea !== null) c.y = Math.max(c.y, sea);
      else if (V.way === 'water') A.lay(1, A.lie(c));
      else if (V.way === 'ground') along(c, A.lie(c));
      rest = push = tried = 0;
      px = c.x;
      pz = c.z;
      old = keep(c);
      between(X.at, old, c, 0, A.tilt);
      return X.at;
    },
    // hands: { forward, strafe, turn, lift, slide, a, b }, each -1..1. It goes in steps of its own, so it drives alike on a slow and on a fast computer
    step(hands, dt) {
      const free = hands.hold > 0.5 ? 0 : 1, // held by its own program it can only turn on the spot
        f = one(hands.forward) * free,
        s = one(hands.strafe) * free,
        t = one(hands.turn),
        rise = V.way === 'space';
      u.gas = Math.max(0, f);
      u.brake = Math.max(0, -f);
      u.steer = rise ? t : more(t, s);
      u.side = rise ? s : 0;
      u.lift = one(hands.lift) * free;
      u.slide = hands.slide > 0.5 ? 1 : 0;
      u.hold = !free;
      X.hit = X.land = 0;
      for (rest += clamp(dt || 0, 0, 0.25); rest >= TICK; rest -= TICK) {
        old = keep(c);
        L.step(c, u, TICK, V, A);
        slow(c, A, B, V.way, most, free);
        if (place.size) edge(c, B.r, V.way, place.size);
        X.hit = Math.max(X.hit, c.hit);
        X.land = Math.max(X.land, c.land);
        const gone = c.air > 0.2 || Math.hypot(c.x - px, c.z - pz) > 0.7;
        if (Math.abs(f) < 0.4 || gone) {
          if (gone) push = tried = 0;
          px = c.x;
          pz = c.z;
        } else {
          push += TICK;
          tried |= f > 0 ? 1 : 2;
        }
      }
      between(X.at, old, c, rest / TICK, A.tilt);
      return X.at;
    },
  };
  return X;
}

export { FALL, HIGH, make, mark, open, room, shape, tune };
