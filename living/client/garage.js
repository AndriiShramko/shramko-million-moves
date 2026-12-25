// What one may sit in: from the choice of the pilot to a vehicle of docs/cockpit.md, section 2. A new vehicle is one more line in MAKERS, the cockpit
// stays as it is. A maker has make(numbers, place), which gives the vehicle or null, and mark(place, numbers), which changes when it has to be made anew.
import * as Drone from './drone.js';
import { RIDES } from './rides.js';
import * as Roam from './roam.js';
import { seat, set } from './seat.js';

const MAKERS = { drone: Drone, car: Roam, offroad: Roam, boat: Roam, ship: Roam, submarine: Roam };

// seat.like: { like, ... } the numbers of what one has chosen; nothing: the drone of the settings
const wanted = () => seat.like || { like: set.drone },
  maker = (o) => MAKERS[o.like] || MAKERS.drone,
  // which line of MAKERS one sits in, and another one: a drone is always the one of the settings
  kind = () => (seat.like && MAKERS[seat.like.like] ? seat.like.like : 'drone'),
  way = () => (RIDES[kind()] ? RIDES[kind()].way : 'air'), // what it will answer as its kind, before it is made
  choose = (like) => {
    seat.like = like === 'drone' ? null : { like };
  };

const make = (place) => {
    const o = wanted(),
      ride = maker(o).make(o, place);
    if (ride) ride.mark = mark(place);
    return ride;
  },
  mark = (place) => {
    const o = wanted();
    return JSON.stringify([o, place.id, place.stamp, maker(o).mark(place, o)]);
  };

export { choose, kind, make, MAKERS, mark, way };
