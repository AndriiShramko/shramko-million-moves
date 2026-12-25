// What one can ride in a race, as numbers. A vehicle of a player is a change of one of these within limits, never code.
// The page drives with them, the server judges with them.
(function (root) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
    num = (v) => (typeof v === 'string' && v.trim() ? Number(v) : v),
    own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // way: what the course is made of. ground: a road with walls. water: a channel between buoys. space: a tunnel of rings, and one goes up and down in it too (rise: how fast).
  // The numbers belong to a vehicle of full size: top speed and what it gains and loses in metres and seconds, grip in bends, slide with the hand brake
  const RIDES = {
    car: {
      way: 'ground',
      top: 26,
      acc: 13,
      brake: 24,
      back: 7,
      grip: 17,
      slide: 25,
      climb: 0.55,
      turn: 2.7,
      wide: 0.75,
      push: 5.5,
    },
    offroad: {
      way: 'ground',
      top: 23,
      acc: 15,
      brake: 20,
      back: 7,
      grip: 13,
      slide: 19,
      climb: 0.3,
      turn: 2.9,
      wide: 0.85,
      push: 5,
    },
    boat: {
      way: 'water',
      top: 24,
      acc: 9,
      brake: 9,
      back: 5,
      grip: 10.5,
      slide: 15,
      climb: 0.4,
      turn: 2.2,
      wide: 0.9,
      push: 4.5,
    },
    ship: {
      way: 'space',
      top: 38,
      acc: 15,
      brake: 20,
      back: 6,
      grip: 26,
      slide: 34,
      climb: 0,
      turn: 2.4,
      wide: 1.1,
      push: 7,
      rise: 9,
    },
    submarine: {
      way: 'space',
      top: 19,
      acc: 8,
      brake: 10,
      back: 5,
      grip: 11,
      slide: 15,
      climb: 0,
      turn: 2,
      wide: 1.1,
      push: 4,
      rise: 5,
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
  // the words of an AI for a number of the vehicle, and how far it may go from the usual one
  const DIALS = {
      top: ['top', 0.5, 1.5],
      speed: ['top', 0.5, 1.5],
      acc: ['acc', 0.5, 1.8],
      brake: ['brake', 0.5, 1.6],
      grip: ['grip', 0.4, 1.6],
      turn: ['turn', 0.6, 1.4],
    },
    NOTE = ['like', 'kind', 'name', 'look', 'size', 'color'];
  const kind = (s) => {
    s = String(s || 'car')
      .trim()
      .toLowerCase();
    return s === 'drone' || own(RIDES, s) ? s : own(SAME, s) ? SAME[s] : '';
  };
  // like: one of RIDES. The numbers of a player are shares of the usual one: 1 as it is, 1.3 a third more. Gives { ride, V, odd: words nobody knows, cut: words that were too much } or null
  function tune(o) {
    const like = kind(typeof o === 'string' ? o : o && typeof o === 'object' ? o.like || o.kind : ''),
      base = own(RIDES, like) ? RIDES[like] : null;
    if (!base) return null;
    const V = Object.assign({}, base),
      odd = [],
      cut = [];
    if (o && typeof o === 'object')
      for (const k of Object.keys(o)) {
        if (NOTE.includes(k)) continue;
        const d = own(DIALS, k) ? DIALS[k] : null,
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
        V[d[0]] = +(base[d[0]] * w).toFixed(3);
        if (d[0] === 'grip') V.slide = +(base.slide * w).toFixed(3);
      }
    return { ride: like, V, odd, cut };
  }
  const X = { RIDES, DIALS, kind, tune };
  if (typeof module === 'object' && module.exports) module.exports = X;
  else root.MMRides = X;
})(typeof window === 'undefined' ? globalThis : window);
