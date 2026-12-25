// Getting into the things of players: which one is near, and in. What it does then is the flight as ever (cockpit.js); who may is said by the server
// (server/ride.js).
import { getIn } from './cockpit.js';
import { pos, seat } from './seat.js';
import { A, here } from './state.js';

const REACH = 4, // steps from its side
  SLOW = 4; // m/s: who races past a boat does not want to get in

// can one sit down in this thing at all. The page does not know who is a friend of whom: the server answers that
const drives = (a) =>
  !!a.d.ride && !a.d.item && a.st !== 1 && (a.d.ride.who !== 'nobody' || !!(here.me && a.p === here.me.id));

// the nearest one within reach of a point, or null. y: how high it is there; without it the level that is seen
function near(x, z, y) {
  let best = null,
    bd = REACH;
  const ask = (a) => {
    if (!drives(a) || (seat.like && seat.like.thing === a.id)) return;
    if (y !== undefined && Math.abs((a.ly || 0) + (a.hi || 0) - y) > REACH + a.d.ride.size[1]) return;
    const d = Math.hypot(a.x - x, a.z - z) - Math.max(a.d.ride.size[0], a.d.ride.size[2]) / 2;
    if (d < bd) {
      bd = d;
      best = a;
    }
  };
  for (const a of A.values()) ask(a);
  for (const a of here.ST) ask(a);
  return best;
}

// beside the own vehicle, when it is slow enough to get over
const beside = () => (Math.hypot(...seat.ride.at.v) < SLOW ? near(pos[0], pos[2], pos[1]) : null);

const board = (a) => getIn(a.id, a.d);

// beside the own person on the ground: what the key F does there
function step() {
  const h = here.me && A.get(here.me.hero),
    a = h && near(h.x, h.z);
  if (a) board(a);
  return !!a;
}

export { beside, board, drives, near, step };
