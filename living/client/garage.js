// What one may sit in: from the choice of the pilot to a vehicle of docs/cockpit.md, section 2. A new vehicle is one more line in MAKERS, the cockpit
// stays as it is. A maker has make(numbers, place), which gives the vehicle or null, and mark(place, numbers), which changes when it has to be made anew.
import * as Drone from './drone.js';
import { seat, set } from './seat.js';

const MAKERS = { drone: Drone };

// seat.like: { like, ... } the numbers of what one has chosen; nothing: the drone of the settings
const wanted = () => seat.like || { like: set.drone },
  maker = (o) => MAKERS[o.like] || MAKERS.drone;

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

export { make, MAKERS, mark };
