// People fly drones over the whole world: here the parts of the flight are put together, and the rest of the page gets its handles.
// cockpit.js is the flight itself, garage.js what flies or drives, place.js where; hands.js, instruments.js and hangar.js are what the pilot touches and
// sees; coins.js, laps.js and pilots.js what is out there; air.js talks with the server, which judges coins and laps (server/fly.js).
import { back, enter, frame, home, land, on, pause, paused, resume, st, take } from './cockpit.js';
import { board } from './boarding.js';
import { coins } from './coins.js';
import { G, P, R, kept, load } from './engine.js';
import { locked } from './hands.js';
import { all, invited, list, open } from './hangar.js';
import { cfg } from './instruments.js';
import { next, tracks } from './laps.js';
import { looks } from './looks.js';
import { live, others } from './pilots.js';
import { LAND } from './place.js';
import { gl } from './scene.js';
import { app, down, eye, pos, seat, set, trail } from './seat.js';

const api = {
  get on() {
    return on;
  },
  // the person sits in what they drive; whoever flies a drone stands on the ground and looks up
  get sits() {
    return on && seat.ride.kind !== 'air';
  },
  get goal() {
    return on && !paused ? next() : null;
  },
  eye,
  radio: () => load().then(() => R),
  get fresh() {
    return !kept.any;
  },
  all,
  frame,
  live,
  open,
  invited,
  get state() {
    const { place, ride } = seat,
      { sim, par, easy, arm } = ride || {}; // the insides of a drone, no other vehicle has them
    return {
      place,
      ride,
      gl,
      st,
      P,
      cfg,
      par,
      home,
      easy,
      looks,
      paused,
      pos,
      sum: seat.sum,
      lap: seat.lap,
      coins,
      others,
      sim,
      space: place.solid,
      group: seat.group,
      R,
      G,
      set,
      list,
      locked,
      near: tracks(),
      arm,
      trail,
    };
  },
  take,
  land,
  // into a thing of a player, as the page knows it
  board,
  // the page says in which place the person is now; nothing: the common land
  enter: (place) => enter(place || LAND),
  pause,
  resume,
  back: () => back(),
  down,
};

// given: what the page lends (app.js)
export function MMFly(given) {
  Object.defineProperties(app, Object.getOwnPropertyDescriptors(given));
  return api;
}

export { api };
