// The sticks of a radio or a gamepad in flight: its frames become channels, its switches actions, and the gate of the simulator says whether
// the motors may run.
import { on as flying, paused, st } from './cockpit.js';
import { G, P, keep } from './engine.js';
import { X, how } from './hangar.js';
import { big, cfg } from './instruments.js';
import { mode, switched } from './mode.js';
import { asSticks, inputs, seen } from './radio-wheel.js';
import { seat, set } from './seat.js';
import { $ } from './state.js';
import { WORDS as S } from './words.js';

// what the sticks said last to the drone, eight channels, and which drone that was: a new one has heard nothing yet
const REST = new Float32Array([0, 0, -1, 0, -1, 0, 0, 0]),
  last = new Float32Array(8);

let hears = null;

// the mode comes in here and nowhere else (mode.js)
const forDrone = (ride) => {
  const c = hears === ride ? last : REST;
  c[5] = G.MODE_CHANNEL[mode()];
  return c;
};

// what the sticks ask the flight. Only a drone has a model that takes raw channels
const env = {
  sim: () => (st === 'fly' && seat.ride && seat.ride.sim) || null,
  paused: () => paused,
  ground: () => seat.ride.low(),
  lag: () => cfg.lag.control,
  send: (c) => {
    last.set(c);
    hears = seat.ride;
  },
  lost: (back) => {
    if (flying && set.by === 'radio') big(back ? S.rcBackOn : S.rcLost, 5000);
  },
  changed: () => {
    if (!$('hangar').hidden) {
      how();
      if (X && $('fl-set')) X.refresh();
    }
  },
};

// What the search for a radio, its wizard and its reading share
export const rc = {
  dev: null,
  wiz: null, // the wizard of the simulator for four sticks
  learn: null, // and the one for a wheel and a trigger (radio-wheel.js)
  at: -1e9,
  now0: null,
  raw: null,
  flown: false,
  box: null,
  done: null,
  shown: '',
};

// what a switch or a button of the radio does here beside the actions of the simulator: the two buttons of a thing that one drives, the hand brake,
// another mode, the camera up and down
const OWN = ['act.a', 'act.b', 'slide', 'mode.next', 'tilt.up', 'tilt.down'],
  own = OWN.map(() => 0); // 0: not seen open yet, a switch that is on when one gets in does nothing; 1: open; 2: on

const ACTIONS = { 'respawn.rewind': 'back', 'respawn.start': 'start', 'pause.toggle': 'pause', 'hud.toggle': 'hud' };

// a radio that said nothing for so long while the page kept running was gone, not late: when it is back the motors do not start by themselves
const GONE = 500,
  LETGO = 0.15;

const ch = new Float32Array([0, 0, -1, 0, -1, -1, 0, 0]),
  out = new Float32Array(8),
  latch = new G.ArmLatch(),
  rest = new G.RestWatch();

let gate = new G.ArmGate({ keepArmedAfterCrash: true }),
  tick0 = 0,
  gone = 0,
  held = false,
  flips = null;

const watch = new G.SwitchActionWatch(),
  ears = new Map();

function on(name, f) {
  if (!ears.has(name)) ears.set(name, new Set());
  ears.get(name).add(f);
  return () => ears.get(name).delete(f);
}

function act(name) {
  let heard1 = false;
  for (const f of ears.get(name) || []) if (f(name) !== false) heard1 = true;
  return heard1;
}

// One set-up for each device, with two parts: axes, the four sticks that fly, and wheel, what steers, gives gas and brakes. What rolls or floats
// takes either of them, what flies or dives needs the four sticks
const setup = () => rc.dev && rc.dev.prof,
  rolls = (way) => way === 'ground' || way === 'water',
  covers = (p, way) => !!p && (!!p.axes || (!!p.wheel && rolls(way))),
  fits = (way) => covers(setup(), way);

// the four sticks of this device as they fly now: in the stick mode of the pilot, with his dead band and his kind of throttle
function axes() {
  const q = setup();
  if (!q || !q.axes) return null;
  if (rc.now0 && rc.now0.p === q && rc.now0.s === set.sticks) return rc.now0.v;
  const v = Object.assign({}, G.profileInMode(q, set.sticks)),
    how = P.get('input.throttleStyle');
  if (P.changed('input.deadband')) v.deadband = P.get('input.deadband') / 100;
  if (how !== 'auto') v.throttleStyle = how;
  rc.now0 = { p: q, s: set.sticks, v };
  return v;
}

// a throttle that springs back to the middle (gamepads, the DJI remote) flies with the height held by itself
const centre = new G.CentrePilot({
  sim: () => env.sim(),
  paused: () => env.paused(),
  ground: () => env.ground(),
  mode,
  speed: () => set.speed,
  toggleArm: () => {
    const a = rc.dev && rc.dev.prof && rc.dev.prof.arm;
    return !!a && (a.kind === 'key' || (a.kind === 'button' && !!a.toggle));
  },
});

// where the stick rests is watched only until the motors run for the first time, and the style never changes in the air
let style = 'zero';

const centred = () => !!axes() && style === 'centred';

function settle(p) {
  if (gate.armed) {
    rc.flown = true;
    return;
  }
  // a throttle that springs back, as the set-up measured it or the list of radios knows it, still does when somebody holds it down: many start a
  // drone with both sticks at the bottom
  const known = G.profileStyle(p, null).style,
    s = known === 'centred' ? known : G.profileStyle(p, rest.rest).style;
  if (s === style) return;
  style = s;
  centre.reset();
  gate = new G.ArmGate({ keepArmedAfterCrash: true });
}

// the delay of the pilot's own radio link (camera.linkControlMs, 0 at first): the drone hears what the sticks said that many milliseconds ago
const past = [];

function told() {
  const lag = env.lag ? env.lag() : 0,
    now = performance.now();
  if (!lag) {
    past.length = 0;
    return ch;
  }
  past.push([now, ch.slice()]);
  while (past.length > 1 && past[1][0] <= now - lag) past.shift();
  return past[0][1];
}

function push(t, age) {
  const sim = env.sim(),
    p = axes();
  if (!p) return;
  settle(p);
  if (!sim) return;
  const said = told();
  out.set(said);
  const c = centred();
  if (c) {
    if (held && [0, 1, 2, 3].every((i) => Math.abs(said[i]) < LETGO)) held = false;
    centre.apply(held ? rested(said) : said, out, t);
  }
  out[4] = gate.update(p, c ? out : said, age, document.visibilityState === 'visible', sim.crashed);
  const a = p.arm;
  if (
    latch.on &&
    a &&
    (a.kind === 'key' || (a.kind === 'button' && a.toggle)) &&
    (gate.block === 'stale' || (gate.block !== 'crashed' && !gate.armed))
  ) {
    latch.reset();
    ch[4] = -1;
  }
  env.send(out);
}

// The mode switch is asked all the time, not only when a frame comes: some radios say something only when a stick moves, and one that was just set
// up has spoken before anybody can choose another mode in the window
const asks = new Float32Array(8);
setInterval(() => {
  const p = !rc.wiz && !flips && rc.raw && axes();
  if (!p) return;
  G.mapFrame(p, rc.raw, asks);
  if (switched(rc.dev.key, p, rc.raw, G.modeFromChannel(asks[5]), performance.now())) env.changed();
}, 40);

function heard(f) {
  rc.at = performance.now();
  rc.raw = f;
  const back = gone >= GONE;
  gone = 0;
  if (back && !rc.wiz) back0();
  if (rc.learn || rc.wiz) {
    if (rc.learn) rc.learn.feed(seen(rc.dev, f), rc.at);
    else rc.wiz.feed(f);
    return;
  }
  const q = setup(),
    p = axes();
  if (!q) return;
  if (flips) {
    flips.f = f;
    flipped(flips.det.feed(f));
  }
  if (p) {
    G.mapFrame(p, f, ch);
    if (!rc.flown) rest.update(ch[2], f.t, rc.dev.kind === 'gamepad');
    ch[4] = G.profileArmLevel(p, f, latch) ? 1 : -1;
    push(f.t, 0);
  }
  OWN.forEach((n, i) => {
    const on = !!q.switches && !flips && G.fnOn(q.switches, n, f),
      was = own[i];
    own[i] = on ? was && 2 : 1;
    if (own[i] === 2 && was === 1) act(n);
  });
  if (flips) watch.reset();
  else for (const a of watch.update(q.switches, f)) if (ACTIONS[a]) act(ACTIONS[a]);
}

// the next switch that somebody flips: f(input, from, to in microseconds). A stick is never a switch, and a flip that is asked for here does not act
function flip(f) {
  if (flips) clearInterval(flips.timer);
  flips = null;
  const p = setup();
  if (!f || !p) return;
  const det = new G.ModeSwitchDetector(),
    drives = inputs(p.wheel);
  det.exclude([...Object.values(p.axes || {}).map((a) => a.index), ...drives.axes], drives.buttons);
  det.pairs(G.tablePairs(p.channels));
  flips = {
    det,
    done: f,
    f: null,
    timer: setInterval(() => {
      if (flips) flipped(flips.det.tick(performance.now()));
    }, 100),
  };
}

function flipped(e) {
  if (!e || !flips) return;
  const { done: f, f: last } = flips,
    us = last ? G.channelUs(e.input, last) : null,
    [lo, hi] = G.bandOf(e.input, us === null ? 2099 : us);
  flip(null);
  f(e.input, lo, hi);
}

// the sticks for a vehicle of this kind (ground, water, air, space). On wheels and on water the wheel is roll and the trigger is pitch, forward is gas:
// one rule for all remotes (sticks() in ribbon.js), and no vehicle asks what a remote looks like
const sticks4 = (way) => {
  const p = axes(),
    w = (rolls(way) || !p) && setup() && setup().wheel;
  if (w)
    return {
      ...asSticks(w, rc.raw && seen(rc.dev, rc.raw)),
      arm: false,
      live: performance.now() - rc.at < 400,
      centred: true,
      kind: rc.dev.kind,
    };
  return {
    roll: p ? ch[0] : 0,
    pitch: p ? ch[1] : 0,
    yaw: p ? ch[3] : 0,
    throttle: p ? ch[2] : 0,
    arm: !!p && ch[4] > 0,
    live: !!p && performance.now() - rc.at < 400,
    centred: centred(),
    kind: rc.dev ? rc.dev.kind : '',
  };
};

// the setup changed by hand (order of the channels, switches): kept for this device, and the motors wait for the arm switch again
function setProfile(q) {
  if (!rc.dev || !rc.dev.prof || !q) return;
  const p = Object.assign({}, q, { deadband: rc.dev.prof.deadband, mode: set.sticks });
  if (rc.dev.prof.throttleStyle === undefined) delete p.throttleStyle;
  else p.throttleStyle = rc.dev.prof.throttleStyle;
  set.profiles = Object.assign({}, set.profiles, { [rc.dev.key]: p });
  rc.dev.prof = p;
  rc.now0 = null;
  watch.reset();
  keep();
  reset();
}

// before every picture: the pad is read once more, and a radio that is silent for a tenth of a second stops the motors
function step(now) {
  if (!rc.dev) return;
  if (rc.dev.kind === 'gamepad') rc.dev.src.pollNow();
  const dt = now - tick0,
    late = dt > 80;
  tick0 = now;
  const age = late ? 0 : now - rc.at;
  if (age > 100) gone += dt;
  if (age > 100 || past.length > 1) push(now, age);
}

// back after a silence: a stick that is still held over is not a wish to start. The motors wait until all sticks were let go once
const quiet = new Float32Array(8),
  rested = (a) => {
    quiet.set(a);
    quiet.fill(0, 0, 4);
    return quiet;
  };

function back0() {
  reset();
  held = true;
}

const pressed = (name) => own[OWN.indexOf(name)] === 2 && performance.now() - rc.at < GONE;

function reset() {
  held = false;
  own.fill(0);
  latch.reset();
  past.length = 0;
  ch[4] = -1;
  gate = new G.ArmGate({ keepArmedAfterCrash: true });
  centre.reset();
}

const armKey = () => {
  const p = axes();
  return !!(p && p.arm && p.arm.kind === 'key');
};

function toggle() {
  if (!armKey()) return;
  latch.toggle();
  ch[4] = latch.on ? 1 : -1;
  push(performance.now(), 0);
}

export {
  act,
  armKey,
  axes,
  back0,
  centre,
  centred,
  ch,
  covers,
  env,
  fits,
  flip,
  forDrone,
  gate,
  heard,
  on,
  pressed,
  reset,
  rest,
  rolls,
  setProfile,
  setup,
  step,
  sticks4,
  toggle,
  watch,
};
