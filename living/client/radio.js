// The radio or the gamepad of a pilot: it is found, set up once and then read for every step of the flight. All of it is the work of
// ShramkoGSFPV (gsfpv.js): this file only shows its setup wizard inside the window of the flight and asks its gate whether the motors may run.
//
// ONE PILOT, ONE SET OF STICKS. Whoever drives something here (a drone, a car, a boat) takes the same shared input and asks the pilot to set up
// his radio only once:  const R = await F.radio();   F is what MMFly gave the page; gsfpv.js is loaded by this call, so make it when a radio is chosen.
//   R.again()           -> Promise<true|false>  a radio that was set up here before is found again, without a question
//   R.cable(note), R.gamepad(note), R.dji(note) look for a new one (after a click of the person; note(text) shows how it goes), then R.show(box, done): the setup is drawn into box
//   R.dev               null, or { kind: 'hid' | 'gamepad', name, prof }.  prof: what is known of it, axes (the four sticks) and wheel (steer, gas, brake), or only one of them
//   R.fits(way)         -> can one drive this kind of vehicle with it (ground, water, air, space)?  Four sticks drive everything, a wheel and a trigger what rolls or floats
//   R.step(now)         call it before every picture: gamepads are read here
//   a radio that was gone for half a second and is back: the motors stand (reset()), whoever drives asks for the arm switch or the first move of a stick again
//   R.sticks(way)       -> { roll, pitch, yaw, throttle, arm, live, centred, kind }  for this kind of vehicle: on ground and water a wheel is roll and a trigger is pitch.  Calibrated, in the pilot's own stick mode, order and dead band; every stick -1..1,
//                       pitch and throttle +1 is away from the body; centred: this throttle springs back to the middle (0 is rest), else its rest is -1; live: false when nothing was heard for .4 s
//   R.on(name, f)       -> a function that ends it.  A named action, from a switch or a button of the radio or from the key the pilot chose: ACTIONS below
//   R.key(name)         -> the code of the key the pilot chose for it, as KeyboardEvent.code. Names: KEYS in pilot.js (fwd back left right up down tl tr home view mode camUp camDown pause sound start hud throttle)
//   R.held(name)        -> is the switch on that the pilot chose for this: act.a, act.b (the buttons of a thing), slide (the hand brake), tilt.up, tilt.down (the camera)
//   R.act(name)         says that an action has happened (whoever reads the keys calls it) -> true when somebody listened
import { P } from './engine.js';
import { again, cable, dji, drop, gamepad, gone, isDji, plain, title } from './radio-find.js';
import { lies, signs } from './radio-pad.js';
import { anew, change, check, draw, finish, match, w } from './radio-wizard.js';
import {
  act,
  armKey,
  axes,
  centre,
  centred,
  ch,
  fits,
  flip,
  forDrone,
  gate,
  on,
  pressed,
  rc,
  reset,
  setProfile,
  setup,
  step,
  sticks4,
  toggle,
} from './sticks.js';

const R = {
  w,
  on,
  act,
  title,
  key: P.key,
  sticks: sticks4,
  fits,
  forDrone,
  flip,
  setProfile,
  profile: () => axes() || setup(),
  channels: () => (rc.raw ? rc.raw.axes.length : 0),
  tuned: () => {
    rc.now0 = null;
  },
  step,
  reset,
  toggle,
  held: pressed,
  armKey,
  again,
  cable,
  gamepad,
  dji: dji.connect,
  isDji,
  check,
  anew,
  change,
  drop,
  finish,
  centred,
  flight: () => centre.resetFlight(),
  show: (b, f) => {
    rc.box = b;
    rc.done = f;
    rc.shown = '';
    draw();
  },
  get dev() {
    return rc.dev;
  },
  get busy() {
    return !!(rc.wiz || rc.learn) || dji.busy;
  },
  get wiz() {
    return rc.wiz;
  },
  /* the simulator knows where every stick of this radio is */ get known() {
    return !!(match && match.device.mapping);
  },
  get block() {
    return gate.block;
  },
  get armed() {
    return gate.armed;
  },
  /* a gamepad of the usual kind, with its sticks and buttons as they come */ get plain() {
    return !!rc.dev && rc.dev.kind === 'gamepad' && plain(rc.dev.src);
  },
  /* what stands on the four buttons of such a gamepad */ get signs() {
    return R.plain ? signs(rc.dev.src.id) : null;
  },
  /* where the first free action of a thing lies on it: own, none, or the name of a remote that brings it */ get acts() {
    const p = setup();
    return p ? lies(p) : 'none';
  },
  /* it was pulled out */ get gone() {
    return gone();
  },
  get silent() {
    return performance.now() - rc.at > 400;
  },
  get ch() {
    return ch;
  },
  get raw() {
    return rc.raw;
  },
};

export { R };
