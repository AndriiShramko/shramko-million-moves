// A radio or a gamepad on the cable of somebody who steers with keys or fingers: it is offered in one line, one key takes it. One that was set up
// here before drives at once, a new one is asked for its sticks first. Whoever steers with a remote already and changes it for another one is not
// asked: the first was pulled out, so the next that comes is the one in the hands.
import { on, pause, resume, st } from './cockpit.js';
import { R, keep, load } from './engine.js';
import { how, status } from './hangar.js';
import { seat, set } from './seat.js';
import { $ } from './state.js';

const SHOWN = 12000; // ms

let pad = '', // its name, nothing while there is none
  till = 0,
  trip = null; // in which trip it was offered: once in each is enough

const nameOf = (p) =>
    String(p.id)
      .replace(/\s*\(.*$/, '')
      .trim()
      .slice(0, 40) || 'gamepad',
  none = () => !!R && (!R.dev || R.gone);

// something is on the cable now: taken at once by who wants to steer with a remote and has none
function came() {
  const window = !$('hangar').hidden;
  if (set.by !== 'radio' || !R || R.busy || !(on || window)) return;
  if (none()) steer();
  else if (window) how(); // the same one is back: it is shown as connected again
}
addEventListener('gamepadconnected', (e) => {
  pad = nameOf(e.gamepad);
  trip = null;
  came();
});
addEventListener('gamepaddisconnected', () => {
  const left = [...navigator.getGamepads()].filter(Boolean).pop();
  pad = left ? nameOf(left) : '';
  if (set.by === 'radio' && !$('hangar').hidden) how(); // the window says no longer that it is there
});
// the same for a radio on the cable that was allowed here before
if (navigator.hid) navigator.hid.addEventListener('connect', came);

// the name of what is offered now, or nothing
function offered(now) {
  if (!pad || !on || st !== 'fly' || (set.by === 'radio' && !none())) return '';
  if (trip !== seat.me) {
    trip = seat.me;
    till = now + SHOWN;
  }
  return now < till ? pad : '';
}

// from now on one steers with what is on the cable
async function steer() {
  till = 0;
  set.by = 'radio';
  keep();
  const flies = on && st === 'fly' && $('hangar').hidden;
  if (flies) pause();
  await load();
  const known = await R.again();
  if (flies && known && R.fits(seat.ride.kind)) return resume();
  how();
  if (!known && !R.busy) R.gamepad(status);
}

export { offered, steer };
