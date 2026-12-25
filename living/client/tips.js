// The one line of advice in a flight or a drive: what to press now. What holds for everybody comes from the cockpit, what only a drone knows
// (its motors wait for a switch, it stops before a wall and rises over it) stands in the functions for a drone.
import * as MMBrake from './brake.js';
import { crashAt, hitAt, paused, st, startAt } from './cockpit.js';
import { P, R } from './engine.js';
import { locked } from './hands.js';
import { cfg } from './instruments.js';
import { fresh, hinted, nearest } from './pilots.js';
import { pos, seat, set } from './seat.js';
import { WORDS as S } from './words.js';

let said = '';

const kn = (a) => (P ? P.keyName(P.key(a)) : ''),
  keysHelp = () =>
    P && P.keysChanged()
      ? ['fwd', 'back', 'left', 'right', 'up', 'down', 'tl', 'tr', 'home', 'view', 'pause']
          .map((a) => `${kn(a)}: ${S['fk_' + a]}`)
          .join('. ') + '.'
      : S.flKeysHelp;

const finger = () => (set.by === 'touch' ? (cfg.swap ? 'TR' : 'T') : '');

// a drone with a radio waits for its switch; the gate of the simulator says what is missing
function waits() {
  if (R.centred()) return S.flPush;
  const b = R.block;
  if (b === 'center') return S.flCen;
  if (b === 'throttle') return S.flThr;
  if (b === 'switch' && R.ch[4] > 0) return S.flSw;
  if (R.ch[2] > -0.9) return S.flThr;
  return R.armKey() ? S.flArmKey : S.flArm;
}

function takeOff() {
  if (set.by === 'touch') return cfg.swap ? S.flUpTR : S.flUpT;
  return P.keysChanged() ? S.say('flUpK', { key: kn('up') }) : S.flUp;
}

// a drone with keys or fingers: how one gets over what is in the way, and up at the start
function rise(now, ride) {
  const by = finger(),
    held = ride.wallAt && now - ride.wallAt > 500;
  let word = '';
  if (
    (ride.roofAt && now - ride.roofAt > 500) ||
    (held && MMBrake.above(seat.place.solid, pos, ride.par.boundRadius) < 14)
  )
    word = S.say('flRoof' + by, { key: kn('back') });
  else if (held) word = S.say('flWall' + by, { key: kn('up') });
  if (word) {
    said = word;
    seat.saidAt = now;
  }
  if (now - seat.saidAt < 4000) return said; // it stays a little: one lets go of the key to read it
  if (crashAt || now - hitAt < 7000) return S.say('flHit' + by, { key: kn('up') });
  if (!seat.risen && now - startAt < 25000) return S.say('flRise' + by, { key: kn('up') });
  return '';
}

// what cannot wait, also for those who want no tips: a call, a crash, an empty battery, a radio that is gone, motors that do not run
function must(now, ride) {
  if (seat.called && now < seat.called.till)
    return S.say(set.by === 'touch' ? 'flAskT' : 'flAsk', { name: seat.called.who });
  if (crashAt && !cfg.auto && now - crashAt > 1200)
    return set.by === 'touch' ? S.flDownT : S.say('flDown', { key: kn('home') });
  if (ride.charge < 0.12) return S.say('flLow', { key: set.by === 'touch' ? '↺' : kn('home') });
  if (set.by === 'radio') {
    if (!R.dev) return S.flNone;
    if (R.silent) return R.isDji() ? S.rcLost : S.flStale;
  }
  if (ride.on === false && !crashAt) {
    if (set.by === 'radio') return waits();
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

// what is no drone, at the start: how it is steered. What goes up and down by itself has the hands of a drone
function wheels(ride) {
  const ship = ride.kind === 'space';
  if (set.by === 'touch' && ship) return cfg.swap ? S.flTouchTipR : S.flTouchTip;
  const o = { home: kn('home') };
  for (const a of ['up', 'down', 'tl', 'tr']) o[a] = kn(a);
  return S.say((ship ? 'flShip' : 'flDrive') + (set.by === 'radio' ? 'R' : finger()), o);
}

function tip(now) {
  if (paused || st !== 'fly') return '';
  const ride = seat.ride,
    first = must(now, ride);
  if (first || !cfg.tips) return first;
  if (ride.sim && set.by !== 'radio') {
    const word = rise(now, ride);
    if (word) return word;
  }
  const since = now - ((ride.sim && seat.risen) || startAt);
  if (ride.aim && set.by === 'keys' && !locked && since < 15000) return S.flMouse;
  const near = company(now);
  if (near) return near;
  if (since > 14000) return '';
  if (!ride.sim) return wheels(ride);
  return set.by === 'touch' ? (cfg.swap ? S.flTouchTipR : S.flTouchTip) : set.by === 'keys' ? keysHelp() : '';
}

export { keysHelp, tip };
