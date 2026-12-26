// Nobody flies without hands. Who has chosen a radio or a gamepad and has none takes off, goes on after a pause and stays in the air only with one: else
// the drone would fall or shoot away on its own. The window says what is missing right beside the buttons that connect one.
import { R, load } from './engine.js';
import * as Garage from './garage.js';
import { how } from './hangar.js';
import { set } from './seat.js';
import { $ } from './state.js';

const handed = () => set.by !== 'radio' || (!!R && !!R.dev && !!R.dev.prof && !R.gone && R.fits(Garage.way()));

// the part of the window that connects one comes before the eyes, whatever of the window was seen
function missing() {
  how();
  const h = $('fl-how');
  if (h) h.scrollIntoView({ block: 'center' });
}

// one that was set up here before is found without a question. Are there hands now?
async function seek() {
  await load();
  if (set.by !== 'radio' || ((await R.again()) && R.fits(Garage.way()))) return true;
  missing();
  return false;
}

export { handed, missing, seek };
