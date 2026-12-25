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
  flat = () => way() === 'ground' || way() === 'water', // it goes nowhere up and down by itself
  who = () => kind() + ((seat.like && seat.like.thing) || ''), // a lap ends when one changes into something else
  choose = (like) => {
    seat.like = like === 'drone' ? null : { like };
  };

// A thing of a player (server/ride.js). d: what the page knows of it, d.ride the word of its maker. What one sat in before waits until one gets out again
const sit = (thing, d) => {
    const was = seat.like && seat.like.thing ? seat.like.was : seat.like;
    seat.like = { ...d.ride, thing, name: d.name, was };
  },
  out = () => {
    if (seat.like && seat.like.thing) seat.like = seat.like.was;
  };
// It drives with the numbers of its kind, the picture stays the thing itself (hulls.js), and driving it pays nothing. What flies like a drone is seen
// from as far behind as its size wants
function lent(o, ride) {
  const [w, h, l] = o.size,
    eye = Object.getOwnPropertyDescriptor(ride, 'eye'),
    far = { back: 4.5 + l, up: 1.6 + h * 0.9, look: h * 0.7 };
  Object.assign(ride, {
    pays: false,
    scale: 1,
    acts: o.acts || [],
    show: o.show || [],
    inside: o.view === 'inside',
    look: { ride: ride.look.ride, thing: o.thing, size: [w, h, l] },
  });
  if (eye.get)
    Object.defineProperty(ride, 'eye', {
      get: () => {
        const e = eye.get.call(ride);
        // a lens that is screwed on leans with the drone
        if (ride.inside && e.turn) e.turn[2] *= 2.6;
        return { ...e, ...far };
      },
    });
  else ride.eye = { ...ride.eye, ...far };
  return ride;
}

const make = (place) => {
    const o = wanted(),
      ride = maker(o).make(o.thing && o.like === 'drone' ? { ...o, like: set.drone } : o, place);
    if (!ride) return null;
    if (o.thing) lent(o, ride);
    ride.mark = mark(place);
    return ride;
  },
  mark = (place) => {
    const o = wanted();
    return JSON.stringify([o, place.id, place.stamp, maker(o).mark(place, o)]);
  };

export { choose, flat, kind, make, MAKERS, mark, out, sit, way, who };
