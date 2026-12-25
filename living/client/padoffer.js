// A radio or a gamepad on the cable of somebody who steers with keys or fingers: it is offered in one line, one key takes it. One that was set up
// here before drives at once, a new one is asked for its sticks first.
import { on, pause, resume, st } from './cockpit.js';
import { R, keep, load } from './engine.js';
import { how, status } from './hangar.js';
import { seat, set } from './seat.js';

const SHOWN = 12000; // ms

let pad = '', // its name, nothing while there is none
  till = 0,
  trip = null; // in which trip it was offered: once in each is enough

addEventListener('gamepadconnected', (e) => {
  pad =
    String(e.gamepad.id)
      .replace(/\s*\(.*$/, '')
      .trim()
      .slice(0, 40) || 'gamepad';
  trip = null;
});
addEventListener('gamepaddisconnected', () => {
  pad = '';
});

// the name of what is offered now, or nothing
function offered(now) {
  if (!pad || !on || st !== 'fly' || set.by === 'radio') return '';
  if (trip !== seat.me) {
    trip = seat.me;
    till = now + SHOWN;
  }
  return now < till ? pad : '';
}

async function steer() {
  till = 0;
  set.by = 'radio';
  keep();
  pause();
  await load();
  if ((await R.again()) && R.fits(seat.ride.kind)) return resume();
  how();
  if (!R.dev) R.gamepad(status);
}

export { offered, steer };
