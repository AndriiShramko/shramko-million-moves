// A gamepad that the browser knows (mapping "standard": Xbox, PlayStation and most others) needs no set-up: where its sticks, triggers and
// buttons are is written in the standard, https://w3c.github.io/gamepad/#remapping. It is flown and driven at once; whoever wants it another way
// sets it up again, or gives its buttons other work in the settings.
import { G } from './engine.js';

const stick = (index, invert) => ({ index, center: 0, min: -1, max: 1, invert }), // up is -1 there
  A = 0;

// what its buttons do in the air and on the road; Y, B and the two small ones as in a race (race-hands.js)
const WORK = {
  1: 'slide',
  2: 'mode.next',
  3: 'respawn.rewind',
  4: 'act.a',
  5: 'act.b',
  8: 'respawn.start',
  9: 'pause.toggle',
  12: 'tilt.up',
  13: 'tilt.down',
};

// What stands on its four buttons, by the maker (USB vendor: Sony 054c, Nintendo 057e, everybody else as Xbox). The place of a button is the same
// on all of them, the letter is not: the X of a PlayStation lies where the A of an Xbox is
const SIGNS = { '054c': ['✕', '○', '□', '△'], '057e': ['B', 'A', 'Y', 'X'], '': ['A', 'B', 'X', 'Y'] };

function signs(id) {
  const [below, right, left, above] = SIGNS[(/054c|057e/i.exec(id) || [''])[0].toLowerCase()];
  return { below, right, left, above };
}

// the pad as the browser sees it, or nothing when it is no standard one
function standard(src) {
  const g = navigator.getGamepads && navigator.getGamepads()[src.index];
  return g && g.mapping === 'standard' && g.axes.length >= 4 ? g : null;
}

// its whole set-up: the sticks of a drone in mode 2, and for wheels the left stick with the two triggers
function padSetup(key, name) {
  let switches = { v: 1, ranges: [] };
  for (const [bit, what] of Object.entries(WORK)) {
    const input = { kind: 'button', bit: +bit };
    switches = G.assignRange(switches, what, input, ...G.bandOf(input, 2000));
  }
  return {
    version: 1,
    deviceKey: key,
    deviceName: name,
    mode: 2,
    axes: { roll: stick(2, false), pitch: stick(3, true), throttle: stick(1, true), yaw: stick(0, false) },
    deadband: 0.06, // worn sticks do not rest quite in the middle
    throttleRest: 'centre',
    arm: { kind: 'button', bit: A, toggle: true },
    switches,
    wheel: {
      right: { axis: 0, rest: 0, end: 1 },
      left: { axis: 0, rest: 0, end: -1 },
      gas: { button: 7 },
      brake: { button: 6 },
    },
  };
}

export { padSetup, signs, standard };
