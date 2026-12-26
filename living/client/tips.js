// The one line of advice in a flight or a drive: what to press now. What holds for everybody comes from the cockpit, what only a drone knows
// (its motors wait for a switch, it stops before a wall and rises over it) stands in the functions for a drone.
import * as MMBrake from './brake.js';
import { crashAt, height, hitAt, paused, st, startAt } from './cockpit.js';
import { G, P, R } from './engine.js';
import { locked, refused } from './hands.js';
import { cfg } from './instruments.js';
import { missed } from './laps.js';
import { offered } from './padoffer.js';
import { fresh, hinted, nearest } from './pilots.js';
import { pos, seat, set } from './seat.js';
import { WORDS as S } from './words.js';

let said = '',
  idle = 0, // since when a drone with a radio waits in the air
  sky = null; // what the light of the place was, and when it changed in this flight

const kn = (a) => (P ? P.keyName(P.key(a)) : ''),
  keysHelp = () =>
    P && P.keysChanged()
      ? ['fwd', 'back', 'left', 'right', 'up', 'down', 'tl', 'tr', 'home', 'view', 'camUp', 'camDown', 'pause']
          .map((a) => `${kn(a)}: ${S['fk_' + a]}`)
          .join('. ') + '.'
      : S.flKeysHelp;

const finger = () => (set.by === 'touch' ? (cfg.swap ? 'TR' : 'T') : '');

// a gamepad as it comes out of its box: which stick does what is true as long as nobody chose another stick mode
const padHelp = () => (set.sticks === 2 ? S.flPadSticks + ' ' : '') + S.say('flPadButtons', R.signs);

// all a pilot with a radio can do from the keyboard, with the keys as they are set
const pilotHelp = () =>
  (R && R.plain ? padHelp() + ' ' : '') +
  ['mode', 'camUp', 'camDown', 'home', 'start', 'throttle', 'view', 'hud', 'pause']
    .map((a) => `${kn(a)}: ${S['fk_' + a]}`)
    .join('. ') +
  '.';

// the throttle has to go down first. Who stands in the middle for so long has perhaps a stick that springs back, and nothing measured it
let midAt = 0;
function down(now) {
  midAt = Math.abs(R.ch[2]) < 0.15 ? midAt || now : 0;
  return midAt && now - midAt > 4000 ? S.say('flThrSprings', { key: kn('throttle') }) : S.flThr;
}

// in acro the throttle is raw: a stick that springs back stands at half the power, and a strong drone shoots up with it
const half = () => seat.ride.mode === 'acro' && R.centred();

// a drone with a radio waits for its switch; the gate of the simulator says what is missing
function waits(now) {
  if (R.centred()) return half() ? S.flThr : S.flPush; // from half the power nobody starts: the stick goes down first
  const b = R.block,
    low = down(now);
  if (b === 'center') return S.flCen;
  if (b === 'throttle') return low;
  if (b === 'switch' && R.ch[4] > 0) return S.flSw;
  if (R.ch[2] > -0.9) return low;
  return R.armKey() ? S.flArmKey : S.flArm;
}

function takeOff() {
  if (set.by === 'touch') return cfg.swap ? S.flUpTR : S.flUpT;
  return P.keysChanged() ? S.say('flUpK', { key: kn('up') }) : S.flUp;
}

// a drone with keys or fingers: how one gets over what is in the way
function barred(now, ride) {
  const by = finger(),
    held = ride.wallAt;
  let word = '';
  if (
    (ride.roofAt && now - ride.roofAt > 500) ||
    (held && MMBrake.above(seat.place.solid, pos, ride.par.boundRadius) < 14)
  )
    word = S.say('flRoof' + by, { key: kn('back') });
  else if (held) word = S.say((ride.hill ? 'flSlope' : 'flWall') + by, { key: kn('up') });
  if (word) {
    said = word;
    seat.saidAt = now;
    return word;
  }
  if (Math.hypot(...ride.at.v) > 2.5) seat.saidAt = -1e9; // on the way again
  return now - seat.saidAt < 4000 ? said : ''; // it stays a little: one lets go of the key to read it
}

// after a start and after a crash a drone with a radio stands in the air until the throttle lifts it: nobody sees why it does not move. How much
// throttle that takes is another thing where the gravity is another one
const WEAK = 5,
  STRONG = 14; // m/s2
function held(now, ride) {
  idle = ride.waits ? idle || now : 0;
  if (!idle || now - idle < 700) return '';
  const g = ride.par.gravity;
  return g < WEAK ? S.flWaitsWeak : g > STRONG ? S.flWaitsStrong : S.flWaits;
}

// and that the way over the houses begins with going up
function rise(now) {
  const by = finger();
  if (crashAt || now - hitAt < 7000) return S.say('flHit' + by, { key: kn('up') });
  if (!seat.risen && height() < 3 && now - startAt < 25000) return S.say('flRise' + by, { key: kn('up') });
  return '';
}

// an empty battery, and where a full one is. A finger has a button for the way back and none for the start
function low() {
  const back = cfg.refill === 'respawn';
  if (cfg.refill === 'never' || (set.by === 'touch' && !back)) return S.flLowN;
  return S.say(back ? 'flLow' : 'flLowS', { key: set.by === 'touch' ? '↺' : kn(back ? 'home' : 'start') });
}

// which drone it is, how its camera stands, whether there is wind and whether the battery runs down: a pilot with a radio has to know what flies
function flies() {
  const g = P.get,
    n = (seat.place && seat.place.nature) || {},
    wind = n.wind || (n.wind === undefined && g('wind.mode') === 'custom' && g('wind.speed'));
  return S.say('flFlies', {
    name: G.drones[set.drone].name.replace(/ class\b/, ''),
    n: g(g('flight.mode') === 'acro' ? 'camera.uptiltDeg' : 'camera.levelDeg'),
    wind: wind ? S.say('flWindIs', { n: wind }) : S.flWindOff,
    bat: g('battery.drain') ? S.flBatOn : S.flBatOff,
  });
}

// what a thing of a player can do, and where that lies on the remote
function does(ride) {
  const [a, b] = ride.acts,
    where = { 'dji-virtual-joystick': 'flActsDji', 'dji-rc-2': 'flActsRc2', none: 'flActsNone' }[R.acts];
  return where ? S.say(where, { a, b: b || '–' }) : S.say('flRadioTip', { mode: kn('mode'), home: kn('home') });
}

// what cannot wait, also for those who want no tips: a call, a crash, an empty battery, a radio that is gone or not in use yet, an anchor, motors
// that do not run
function must(now, ride) {
  if (seat.called && now < seat.called.till)
    return S.say(set.by === 'touch' ? 'flAskT' : 'flAsk', { name: seat.called.who });
  if (crashAt && !cfg.auto && now - crashAt > 1200)
    return set.by === 'touch' ? S.flDownT : S.say('flDown', { key: kn('home') });
  if (ride.charge < 0.12) return low();
  const pad = offered(now);
  if (pad) return S.say(set.by === 'touch' ? 'flPadHereT' : 'flPadHere', { name: pad });
  if (set.by === 'radio') {
    if (!R.dev) return S.flNone;
    if (!R.fits(ride.kind)) return S.whNoFit;
    if (R.silent) return R.isDji() ? S.rcLost : S.flStale;
  }
  if (seat.hold && seat.hand && Math.abs(seat.hand.forward) > 0.4) return S.flHold;
  if (ride.on === false && !crashAt) {
    if (set.by === 'radio') return waits(now);
    if (now - startAt > 1500) return takeOff();
  }
  return '';
}

// somebody is near and was not called yet: said for seven seconds, not again for a minute and a half
function company(now) {
  const n = nearest();
  if (!n || !fresh(n.id) || set.by === 'touch') return '';
  let t = hinted.get(n.id);
  if (!t || now - t > 90000) hinted.set(n.id, (t = now));
  return now - t < 7000 ? S.say('flCallNear', { name: n.who }) : '';
}

// the sky gets dark in the middle of a flight: who does not hear why takes it for a fault
function dusk(now) {
  const L = seat.place;
  if (!sky || sky.id !== L.id || sky.start !== startAt) sky = { id: L.id, start: startAt, light: L.light, at: -1e9 };
  if (L.light !== sky.light) {
    sky.light = L.light;
    sky.at = now;
  }
  return now - sky.at < 8000 ? (sky.light === 'night' ? S.flEvening : S.flMorning) : '';
}

// what is no drone: how it is steered. What goes up and down by itself has the hands of a drone
function wheels(kind) {
  const ship = kind === 'space';
  if (set.by === 'touch' && ship) return cfg.swap ? S.flTouchTipR : S.flTouchTip;
  const o = { home: kn('home') },
    q = set.by === 'radio' && R && R.profile();
  for (const a of ['up', 'down', 'tl', 'tr']) o[a] = kn(a);
  if (set.by === 'radio' && !q) return ''; // nobody knows yet what it has
  if (q && q.wheel && !ship) return S.say(R.plain ? 'flDrivePad' : 'flDriveW', { ...o, ...R.signs });
  return S.say((ship ? 'flShip' : 'flDrive') + (set.by === 'radio' ? 'R' : finger()), o);
}

function tip(now) {
  if (paused || st !== 'fly') return '';
  const ride = seat.ride,
    first = must(now, ride),
    dark = dusk(now);
  if (first || !cfg.tips) return first;
  const keyed = ride.sim && set.by !== 'radio',
    word =
      (set.by === 'radio' && ride.sim && held(now, ride)) ||
      (keyed && barred(now, ride)) ||
      missed(now) ||
      dark ||
      (keyed && rise(now));
  if (word) return word;
  const since = now - ((ride.sim && seat.risen) || startAt);
  if (ride.aim && set.by === 'keys' && !locked && since < 15000) return refused ? S.flMouseHeld : S.flMouse;
  const near = company(now);
  if (near) return near;
  if (seat.beside) return S.say(set.by === 'touch' ? 'flOverT' : 'flOver', { name: seat.beside.d.name });
  if (since > 14000) return '';
  if (!ride.sim) return wheels(ride.kind);
  if (set.by === 'radio' && since < 6000) return flies();
  if (set.by === 'radio' && ride.acts && ride.acts.length && !R.plain) return does(ride);
  if (set.by === 'radio') return R.plain ? padHelp() : S.say('flRadioTip', { mode: kn('mode'), home: kn('home') });
  return set.by === 'keys' ? keysHelp() : cfg.swap ? S.flTouchTipR : S.flTouchTip;
}

export { flies, half, keysHelp, pilotHelp, tip, wheels };
