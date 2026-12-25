// What one can ride in a race, as numbers. A vehicle of a player is a change of one of these within limits, never code.
// The page drives with them, the server judges with them.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  num = (v) => (typeof v === 'string' && v.trim() ? Number(v) : v),
  own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// way: where it can go. ground: a road with walls, or free land. water: a channel between buoys, the sea. space: a tunnel of rings, the air; one goes up and down in it too.
// law: how it moves (bodies.js). All numbers are those of a real thing in metres, seconds, kilograms and watts (docs/vehicles.md says which one); size: wide, high, long
const RIDES = {
  // a kart with gears, class KZ
  car: {
    way: 'ground',
    law: 'wheels',
    size: [1.4, 0.7, 1.9],
    mass: 175,
    base: 1.05, // from the front to the rear axle
    track: 1.15, // from the left to the right wheels
    front: 0.43, // the share of the weight on the front wheels
    high: 0.25, // its centre of gravity over the ground
    clear: 0.04, // free under the floor
    travel: 0.05, // how far a spring goes in
    spring: 4, // swings a second
    damp: 0.5,
    power: 34000,
    top: 38, // what the last gear is made for
    gears: 6,
    low: 13, // how far the first gear goes; without gears, the speed where it has its full power
    shift: 0.05, // seconds without power while it changes gears
    back: 5,
    drive: 0, // the share of the engine that goes to the front wheels
    brake: 16,
    lock: 0.5, // how far the front wheels turn, in radians
    grip: 1.9, // its tyres against usual ones on the same ground
    bite: 0, // how much of loose ground its tyres make good
    slip: [0.11, 0.11, 0.09], // where a tyre holds best: front and rear sideways, and along
    spin: 4, // how heavy a wheel is to turn, at its rim
    drag: 0.6,
    help: true, // no wheel locks or spins by the pedals, and a drift is caught
  },
  // Polaris RZR Trail 900
  offroad: {
    way: 'ground',
    law: 'wheels',
    size: [1.27, 1.7, 2.8],
    mass: 610,
    base: 2.01,
    track: 1.05,
    front: 0.45,
    high: 0.45,
    clear: 0.3,
    travel: 0.25,
    spring: 1.5,
    damp: 0.4,
    power: 56000,
    top: 28,
    gears: 0,
    low: 7,
    shift: 0,
    back: 6,
    drive: 0.4,
    brake: 8.5,
    lock: 0.6,
    grip: 0.9,
    bite: 0.6,
    slip: [0.16, 0.16, 0.13],
    spin: 14,
    drag: 1.1,
    help: true,
  },
  // a racing inflatable with two hulls, class ThunderCat P750
  boat: {
    way: 'water',
    law: 'hull',
    size: [1.8, 0.75, 3.8],
    mass: 325,
    beam: 1.45, // how wide it is in the water
    vee: 0.22, // how steep its V is, in radians
    high: 0.15, // its centre of gravity over the line of the water at rest
    aft: 0.2, // and how far behind the middle, as a share of its length
    nose: 0.08, // where the engine holds the bow when it runs, in radians
    power: 37300,
    wheel: 0.13, // half the width of the propeller
    top: 30, // what the propeller is made for
    back: 4,
    lock: 0.6,
    prop: 0.45,
    keel: 0.7, // how little it goes sideways
    rudder: 2.5, // how big the foot of the engine is that steers in the water
    skin: 0.45, // how much of its bottom rubs: two hulls on a cushion of air rub less
    drag: 0.4,
    help: true,
  },
  ship: {
    way: 'space',
    law: 'glide',
    size: [2.4, 1.2, 3],
    mass: 900,
    top: 38,
    acc: 15,
    brake: 20,
    back: 6,
    grip: 26,
    turn: 2.4,
    rise: 9,
    lift: 40,
  },
  submarine: {
    way: 'space',
    law: 'glide',
    size: [1.8, 1.8, 4],
    mass: 3000,
    top: 19,
    acc: 8,
    brake: 10,
    back: 5,
    grip: 11,
    turn: 2,
    rise: 5,
    lift: 20,
  },
};
// other words for the same ones, as people say them
const SAME = {
  kart: 'car',
  truck: 'offroad',
  buggy: 'offroad',
  jeep: 'offroad',
  'off-road': 'offroad',
  ferry: 'boat',
  yacht: 'boat',
  raft: 'boat',
  spaceship: 'ship',
  rocket: 'ship',
  starship: 'ship',
  plane: 'ship',
  sub: 'submarine',
  quad: 'drone',
  fpv: 'drone',
};
// the words of an AI for a number of the vehicle, and how far it may go from the usual one. Each law has its own: a boat has no brakes and no springs
const HELP = ['help'],
  DIALS = {
    wheels: {
      mass: [['mass'], 0.5, 3],
      power: [['power'], 0.4, 2],
      acc: [['power'], 0.4, 2],
      top: [['top'], 0.5, 1.5],
      speed: [['top'], 0.5, 1.5],
      brake: [['brake'], 0.5, 1.5],
      grip: [['grip'], 0.4, 1.4],
      turn: [['lock'], 0.6, 1.5],
      springs: [['spring'], 0.8, 1.6],
      height: [['high', 'clear', 'travel'], 0.6, 1.4],
    },
    hull: {
      mass: [['mass'], 0.6, 3],
      power: [['power'], 0.4, 1.6],
      acc: [['power'], 0.4, 1.6],
      top: [['top'], 0.5, 1.5],
      speed: [['top'], 0.5, 1.5],
      grip: [['keel'], 0.4, 1.8],
      turn: [['lock', 'rudder'], 0.6, 1.4],
      hull: [['vee'], 0.4, 1.6],
    },
    glide: {
      top: [['top'], 0.5, 1.5],
      speed: [['top'], 0.5, 1.5],
      acc: [['acc'], 0.5, 1.8],
      power: [['acc'], 0.5, 1.8],
      brake: [['brake'], 0.5, 1.6],
      grip: [['grip'], 0.4, 1.6],
      turn: [['turn'], 0.6, 1.4],
      lift: [['rise', 'lift'], 0.5, 1.6],
    },
  },
  // which wheels the engine drives, as a word
  AXLES = { front: 1, rear: 0, back: 0, all: 0.4, both: 0.4, '4x4': 0.4 },
  NOTE = ['like', 'kind', 'name', 'look', 'size', 'color'];
const kind = (s) => {
  s = String(s || 'car')
    .trim()
    .toLowerCase();
  return s === 'drone' || own(RIDES, s) ? s : own(SAME, s) ? SAME[s] : '';
};
// like: one of RIDES. The numbers of a player are shares of the usual one: 1 as it is, 1.3 a third more.
// Gives { ride, V, taken: the words that count, odd: words nobody knows, cut: words that were too much } or null
function tune(o) {
  const like = kind(typeof o === 'string' ? o : o && typeof o === 'object' ? o.like || o.kind : ''),
    base = own(RIDES, like) ? RIDES[like] : null;
  if (!base) return null;
  const V = Object.assign({}, base),
    taken = {},
    odd = [],
    cut = [];
  if (o && typeof o === 'object')
    for (const k of Object.keys(o)) {
      if (NOTE.includes(k)) continue;
      if (HELP.includes(k) && V.help !== undefined && typeof o[k] === 'boolean') {
        V[k] = taken[k] = o[k];
        continue;
      }
      if (k === 'drive' && V.law === 'wheels' && own(AXLES, String(o[k]).toLowerCase())) {
        taken.drive = String(o[k]).toLowerCase();
        V.drive = AXLES[taken.drive];
        continue;
      }
      const d = own(DIALS[V.law], k) ? DIALS[V.law][k] : null,
        v = num(o[k]);
      if (!d || typeof v !== 'number' || !Number.isFinite(v)) {
        odd.push(
          String(k)
            .replace(/[^\w-]/g, '')
            .slice(0, 20) || '?',
        );
        continue;
      }
      const w = clamp(v, d[1], d[2]);
      if (w !== v) cut.push(`${k} (${d[1]} to ${d[2]})`);
      taken[k === 'speed' ? 'top' : k] = +w.toFixed(3);
      for (const q of d[0]) V[q] = +(base[q] * w).toFixed(4);
    }
  return { ride: like, V, taken, odd, cut };
}
// the same vehicle in another size: whoever is twice as long is eight times as heavy, and needs the engine for it (Froude). usual: the size in which it is as it is
function resize(V, size, usual) {
  const [w, h, l] = size.map((n, i) => clamp(n / usual[i], 0.2, 12)),
    m = w * h * l,
    k = Math.cbrt(m),
    // what is high and narrow carries its weight low, else it could not go round a bend
    up = Math.min(h, w),
    o = { ...V, size: [V.size[0] * w, V.size[1] * h, V.size[2] * l], mass: V.mass * m };
  if (V.power) o.power = V.power * m * Math.sqrt(k);
  if (V.law === 'wheels')
    Object.assign(o, {
      base: V.base * l,
      track: V.track * w,
      high: V.high * up,
      clear: V.clear * up,
      travel: V.travel * up,
    });
  if (V.law === 'wheels')
    Object.assign(o, { spring: V.spring / Math.sqrt(up), spin: V.spin * m, drag: V.drag * w * h });
  if (V.law === 'hull')
    Object.assign(o, { beam: V.beam * w, high: V.high * up, wheel: V.wheel * k, drag: V.drag * w * h });
  return o;
}
// Who can move on the way of whose vehicle. A boat brings its water along, wheels go over a channel on planks; into a tunnel of rings comes only what flies or dives.
// The first one is the vehicle of the maker, the others are guests on the same road, each with a table of best times of its own. Through the gates of drones
// comes everything: what drives or swims goes under them
const MIX = [
  ['car', 'offroad', 'boat', 'drone'],
  ['ship', 'submarine', 'drone'],
];
const guests = (like) =>
    like === 'drone' ? Object.keys(RIDES) : MIX.find((l) => l.includes(like)).filter((k) => k !== like),
  // d: a race as event.js wrote it down. also: the guests its maker has asked for, when these are not all of them
  riders = (d) => [d.ride, ...(d.also || guests(d.ride))];
// size: wide, high and long in the open, when a player gives no look of their own. hum: how high its engine sounds
const BODY = {
  car: { size: [1.5, 1.2, 2.4], hum: 1 },
  offroad: { size: [1.8, 1.7, 2.8], hum: 0.85 },
  boat: { size: [1.8, 1.5, 3.4], hum: 0.7 },
  ship: { size: [2.4, 1.2, 3], hum: 1.5 },
  submarine: { size: [1.8, 1.8, 4], hum: 0.45 },
};
// the same for people and their AIs: which words there are for such a vehicle, and how far each goes
const words = (like) =>
  Object.entries(DIALS[RIDES[like].law])
    .filter(([k]) => k !== 'speed')
    .map(([k, d]) => `${k} ${d[1]} to ${d[2]}`)
    .join(', ');
export { AXLES, BODY, DIALS, guests, kind, resize, riders, RIDES, tune, words };
