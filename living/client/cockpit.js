// The flight and the drive from the seat of the pilot: getting in, moving to another place, the way back after a crash, pause, getting out, and what
// happens for every picture. It has one place and one vehicle (seat.place, seat.ride) and asks both what docs/cockpit.md says; it knows neither.
import { net, pts } from './air.js';
import { clear as noCoins, paint, take1 } from './coins.js';
import { G, P, R, load, loading } from './engine.js';
import * as Garage from './garage.js';
import { hands, lock, unlock } from './hands.js';
import { handed, missing, seek } from './handed.js';
import { lead, mateAt, open, status } from './hangar.js';
import { MMHorizon } from './horizon.js';
import { hull, led, spin } from './hulls.js';
import { big, cfg, counts, dress, fit, hud, stickL, stickR } from './instruments.js';
import { MMRim } from './land-rim.js';
import { around, gates, toGate } from './laps.js';
import { LOOKS, dear, looks, quality, quick } from './looks.js';
import { hum } from './motor.js';
import { post } from './net.js';
import { fleet, others } from './pilots.js';
import { gl, scene } from './scene.js';
import { RAD, app, clamp, down, eye, pos, prev, seat, set, trail, ui } from './seat.js';
import { nose, shown } from './guns.js';
import { burst } from './show.js';
import { brink, floor, free, gateFront, SOFT, view, widest } from './spot.js';
import { $ } from './state.js';
import { THREE as T } from './three.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

let on = false,
  st = '',
  paused = false,
  flown = false, // was there a flight on this page already
  from = null,
  waitTill = 0,
  startAt = 0,
  home = null,
  crashAt = 0,
  hitAt = -1e9,
  trailAt = 0,
  lastAt = 0, // the picture before this one, also in a pause
  endAt = -1e9, // when it was said last that the place ends here
  atEnd = false; // is one there already

const horizon = MMHorizon(T, scene), // the line between the ground and the sky (horizon.js)
  rim = MMRim(T, scene); // and where the place ends (land-rim.js)

// how high one is over the ground of the place, wherever that lies
const height = () => pos[1] - floor(seat.place, pos[0], pos[2]);

// what drives or swims stands on something and finds a place beside it by itself
const stands = () => seat.ride.kind === 'ground' || seat.ride.kind === 'water';

// is there room for the vehicle?
const room = (p, r) => stands() || seat.place.solid.clear(p.x, p.y, p.z, r);

// free driving wins no coins
const pays = () => seat.ride.pays !== false;

// ---------- the vehicle ----------
let own = null,
  drawn = '';

// a new vehicle from what the pilot has set and what the place wants, and its picture
function board() {
  seat.ride = Garage.make(seat.place);
  cfg.own = P.own();
  fit(seat.ride);
  const look = JSON.stringify(seat.ride.look);
  if (look === drawn) return;
  drawn = look;
  if (own) scene.remove(own);
  if (own && own.userData.thing) led.delete(own.userData.thing);
  own = hull(seat.ride.look);
  own.visible = false;
  own.scale.setScalar(seat.ride.scale || 1);
  scene.add(own);
}

// stands there, whole. What the pilot or the place has changed since the last start holds from here on. full: with a full battery, else with what is
// left in it, unless the pilot wants a full one every time
function put(p, full) {
  const left = full || cfg.refill === 'respawn' ? 1 : seat.ride.charge;
  if (seat.ride.mark !== Garage.mark(seat.place)) board();
  const a = seat.ride.put(p.x, p.y, p.z, p.turn, left);
  seat.saidAt = -1e9;
  crashAt = 0;
  atEnd = brink(seat.place, a.x, a.z) < SOFT;
  seat.jump = true;
  pos[0] = prev[0] = a.x;
  pos[1] = prev[1] = a.y;
  pos[2] = prev[2] = a.z;
  trail.length = 0;
  trail.push(p);
}

// back after a crash: to the last gate of the lap, or some seconds back to a place with room around, or to the start when the pilot wants that
function restart() {
  if (st !== 'fly' || !home) return;
  if (seat.lap) {
    seat.lap = null;
    lead();
  }
  put(home, cfg.refill !== 'never');
}

function back() {
  if (cfg.start) return restart();
  const g = seat.lap && seat.lap.t.gates[(seat.lap.i || seat.lap.t.gates.length) - 1];
  if (g && room(g, 0.5)) return put({ x: g.x, y: g.y, z: g.z, turn: g.turn });
  const old = trail[Math.max(0, trail.length - Math.round(cfg.back * 2))];
  if (old && room(old, 0.8)) return put(old);
  put(free(seat.place, pos[0], pos[2], undefined, seat.ride.body));
}

// ---------- getting in ----------
// who may fly or drive in this place: nothing when this person may, else the sentence that says who
function refused() {
  const may = seat.place.may(seat.ride.kind);
  return may === true ? '' : S['flMay' + may];
}

// where the pilot came from: one word of a list that the server knows, only counted
const cameFrom = new URLSearchParams(location.search).get('from') || undefined;

// how a thing of a player answers that one may not get in, or not stay: ride.js on the server, why()
const refusal = (why) => S['flSeat' + why[0].toUpperCase() + why.slice(1)] || S.flSeatGone;

// a thing of a player that somebody pointed at: one gets out of what one sits in, and into it
function getIn(thing, d) {
  if (on) land();
  Garage.sit(thing, d);
  return take({ thing });
}

// the thing in which one sits was made anew by its owner: one stays in it, where it is, and it drives as it does now
function renewed(d) {
  Garage.sit(d.n, d);
  if (st === 'fly') put({ x: pos[0], y: pos[1], z: pos[2], turn: seat.ride.at.yaw / RAD });
  else board();
}

// p: where to, a gate, a thing of a player, or like: what one wants to sit in there
async function take(p) {
  if (p && p.like) Garage.choose(p.like);
  const inIt = seat.like && seat.like.thing; // a thing of a player: chosen on the page, and still wanted after a look into the settings
  if (!p && inIt) p = { thing: inIt };
  if (loading === null || !G) {
    status(S.flWait);
  }
  try {
    await load();
  } catch (e) {
    status(S.lost);
    return;
  }
  status('');
  if (!(await seek())) {
    if (p && p.thing) {
      open();
      missing();
    }
    return;
  }
  if (on) {
    goTo(p);
    resume();
    return;
  }
  board();
  if (refused()) {
    if (inIt) toast(refused(), 5000);
    status(refused());
    Garage.out();
    return;
  }
  let r;
  try {
    r = await post('fly', {
      go: 1,
      d: seat.ride.like,
      u: P.own() ? 1 : 0,
      g: seat.group || undefined,
      from: cameFrom,
      w: seat.place.id || undefined,
      n: p && p.thing,
    });
  } catch (e) {
    r = {};
  }
  if (!r.k) {
    if (p && p.thing) {
      Garage.out();
      toast(r.why ? refusal(r.why) : S.lost, 5000);
    } else status(S.lost);
    return;
  }
  if (r.at) p = { ...r.at, thing: p.thing };
  seat.hold = false;
  seat.me = r;
  seat.group = r.g;
  seat.sum = r.sum.slice();
  if (!p) {
    const m = r.air.find((e) => e.mate);
    p = m ? { x: m.x, z: m.z } : (seat.mateLink && mateAt) || seat.front;
    // nobody has said where: then the first flight may begin at a track nearby, later ones where one looks
    if (!p) p = { any: !flown, ...seat.place.start(seat.ride.kind) };
  }
  status('');
  on = flown = true;
  seat.usual = gl.getPixelRatio();
  seat.best = 0;
  quality(looks);
  document.body.classList.add('flying');
  $('fly-ui').hidden = false;
  $('hangar').hidden = true;
  seat.mateLink = false;
  seat.front = null;
  dress();
  pts.length = 0;
  startAt = performance.now();
  seat.behind = !!p.thing && !seat.ride.inside;
  goTo(p);
  resume();
  counts();
  seat.chosen = p.gate ? p.m : '';
}

function goTo(p) {
  // what a link says may lie outside the place
  const z = seat.place.size,
    rim = p.thing ? 0.5 : 4;
  p = from = { ...p, x: clamp(p.x, z.x0 + rim, z.x1 - rim), z: clamp(p.z, z.z0 + rim, z.z1 - rim) };
  st = 'wait';
  waitTill = performance.now() + 9000;
  seat.lap = null;
  seat.chosen = p.gate ? p.m : '';
  big(S.flWait);
  const low = floor(seat.place, p.x, p.z);
  // one waits behind the thing, where one drives it from; a place is seen from above until it is there
  const t = p.thing ? (p.turn || 0) * RAD : 0,
    { back: far, up } = p.thing ? seat.ride.eye : { back: 60, up: 60 };
  eye.position.set(p.x - Math.sin(t) * far, (p.thing ? Math.max(low, p.y || 0) : low) + up, p.z + Math.cos(t) * far);
  eye.lookAt(p.x, low, p.z);
  seat.place.near(p.x, p.z, performance.now(), true);
}

// is the ground there on which one may start? Around the gates too, when it may be one of them
const solid = (L) =>
  L.ready(from.x, from.z) && (!from.any || around(from.x, from.z).every((t) => L.ready(t.gates[0].x, t.gates[0].z)));

function begin() {
  big('');
  home = null;
  const L = seat.place,
    t = from.any && from.turn === undefined && widest(L, around(from.x, from.z));
  if (t) {
    from = { ...from, gate: t.gates[0] };
    seat.chosen = t.m;
  }
  const g = from.gate;
  if (from.thing) put(from, true);
  else if (g) {
    const p = gateFront(L, g);
    // a gate may hang high up: what drives or swims starts on the ground before it
    put(Garage.flat() ? { ...p, y: Math.min(p.y, floor(L, p.x, p.z)) } : p, true);
  } else if (!stands() && from.y - floor(L, from.x, from.z) > 6 && L.solid.clear(from.x + 2, from.y, from.z, 1))
    put({ x: from.x + 2, y: from.y, z: from.z, turn: view(L, from.x + 2, from.y, from.z) }, true);
  else put(free(L, from.x, from.z, from.turn ?? toGate(from.x, from.z), seat.ride.body), true);
  home = trail[0];
  if (from.thing || L.name) big(from.thing ? seat.like.name : L.name, 3000);
  st = 'fly';
  startAt = performance.now();
  seat.risen = g ? startAt : 0;
}

// ---------- getting out ----------
function land() {
  if (!on) return;
  const k = seat.me && seat.me.k;
  on = false;
  if (own.userData.thing) led.delete(own.userData.thing);
  own.visible = false; // with the water under a boat
  // what a player built stays here only for a while: whoever parks it knows that
  if (seat.like && seat.like.thing && home && Math.hypot(pos[0] - home.x, pos[2] - home.z) > 3)
    toast(S.say('flLeft', { name: seat.like.name }), 6000);
  st = '';
  paused = false;
  $('hangar').hidden = true;
  unlock();
  document.body.classList.remove('flying');
  $('fly-ui').hidden = true;
  if (R && !R.busy) R.reset();
  hum(false);
  dear();
  horizon.step(eye, 0);
  rim.step(eye, null);
  nose(0);
  seat.place.leave({ x: pos[0] || from.x, y: pos[1], z: pos[2] || from.z });
  noCoins();
  for (const o of others.values()) o.keep = 0;
  if (k) post('fly', { k, bye: 1 }).catch(() => {});
  seat.me = null;
  Garage.out();
}
// the server says that one sits there no more
function thrown(why) {
  land();
  toast(refusal(why), 6000);
}
addEventListener('pagehide', () => {
  if (seat.me)
    try {
      navigator.sendBeacon(
        app.API + 'fly',
        new Blob([JSON.stringify({ k: seat.me.k, bye: 1 })], { type: 'application/json' }),
      );
    } catch (e) {
      /* it leaves by itself after some seconds */
    }
});

// the person goes to another place (the page says so): whoever is in the air there gets out here first
function enter(place) {
  if (seat.place === place) return;
  land();
  seat.place = place;
}

function pause() {
  if (!on || paused) return;
  paused = true;
  hum(false);
  unlock();
  open();
}

function resume() {
  if (paused && !handed()) {
    seek().then((ok) => ok && paused && resume());
    return;
  }
  if (paused && st === 'fly' && seat.ride.mark !== Garage.mark(seat.place)) put(trail[trail.length - 1] || home);
  dress();
  paused = false;
  if (seat.lapOff) {
    seat.lapOff = false;
    big(S.flLapOff, 2600);
  }
  ui.classList.toggle('touch', set.by === 'touch');
  $('hangar').hidden = true;
  down.clear();
  for (const s of [stickL, stickR]) s.free();
  if (set.by === 'keys') lock();
  if (R) {
    R.show(null);
    if (R.busy) R.finish(false);
    if (set.by === 'radio') {
      // the motors of a radio stand until the sticks have moved again: what was in the air waits there and does not fall
      const flew = st === 'fly' && seat.ride.on && seat.ride.wait;
      R.reset();
      if (flew) seat.ride.wait();
    }
  }
}

// another vehicle was chosen in the pause: it stands where the old one stood
function renew() {
  if (on && st === 'fly') put(trail[trail.length - 1] || home, true);
}

// ---------- one picture ----------
// where the place ends it is said on the way in, and the words stay as long as the nose looks out
function end(a, now) {
  const L = seat.place,
    far = brink(L, a.x, a.z),
    near = far < SOFT,
    out = near && brink(L, a.x + Math.sin(a.yaw), a.z - Math.cos(a.yaw)) < far - 0.3;
  if (near && (out || !atEnd) && now - endAt > 500) {
    endAt = now;
    big(S.flEnd, 2500);
  }
  atEnd = near;
}

function fly(now, dt) {
  const ride = seat.ride;
  prev[0] = pos[0];
  prev[1] = pos[1];
  prev[2] = pos[2];
  if (!seat.risen && height() > 6) seat.risen = now;
  const h = (seat.hand = hands(now, ride));
  // a short press between two words to the server is not lost
  if (h.a) seat.press[0] = 1;
  if (h.b) seat.press[1] = 1;
  if (ride.show && !crashAt && shown(ride.show, h, now)) crashAt = hitAt = seat.lost = now; // it was its last flight
  const a = ride.step(h, dt, performance.now()); // the clock of the sticks, which goes on while the picture is made
  pos[0] = a.x;
  pos[1] = a.y;
  pos[2] = a.z;
  if (ride.state === 'broken' && !crashAt) {
    crashAt = hitAt = now;
    burst(pos[0], pos[1], pos[2], ['#ffd23f', '#e4572e', '#5b6673'], 26, 3, 3, 12, 0);
    app.tune('c2:2', 300, 'sawtooth', 0.12);
    big(S.flCrash, 1500);
  }
  // lying on its back, or pressed against something: it goes back by itself
  if (cfg.unstuck && ride.state === 'stuck') back();
  if (now > trailAt && ride.state !== 'broken' && room(a, 0.9)) {
    trailAt = now + 500;
    trail.push({ x: a.x, y: a.y, z: a.z, turn: a.yaw / RAD });
    if (trail.length > 64) trail.shift();
  }
  if (crashAt && cfg.auto && now - crashAt > cfg.wait) back();
  if (!crashAt) end(ride.at, now);
  if (pays() && ride.state !== 'broken') take1(now);
  gates(prev, pos, now - dt * 1000, dt * 1000);
}

const Q0 = new T.Quaternion(),
  Q1 = new T.Quaternion(),
  V0 = new T.Vector3(),
  E0 = new T.Euler(0, 0, 0, 'YXZ'),
  X1 = new T.Vector3(1, 0, 0);

const CATCH = 0.25; // seconds: so much a slow picture catches up, as in the simulator

const AIM = 90; // metres ahead: there the cross of a thing that shoots is as high as the thing

const LOW = 0.3; // metres over the vehicle: from here the view from outside begins

// from outside: behind the vehicle as far as it says, nearer when something is in the way
function behind(e, p) {
  const S0 = seat.place.solid;
  if (e.q || e.turn) V0.set(0, 0, 1).applyQuaternion(eye.quaternion);
  else V0.set(0, 0, 1).applyQuaternion(Q0);
  V0.y = 0;
  V0.normalize();
  // down a hill the ground behind stands higher: then the eye does too
  let rise = (e.up - LOW) / e.back;
  for (const far of [e.back / 2, e.back]) {
    const h = floor(seat.place, p[0] + V0.x * far, p[2] + V0.z * far) + 2 * LOW;
    rise = Math.max(rise, Math.min(1.2, (h - p[1] - LOW) / far));
  }
  const d = Math.max(0.5, S0.ray(p[0], p[1] + LOW, p[2], V0.x, rise, V0.z, 0.15, e.back) - 0.1);
  eye.position.set(p[0] + V0.x * d, p[1] + LOW + d * rise, p[2] + V0.z * d);
  // what shoots is aimed with the middle of the picture, so that lies far ahead and not on the road before it
  const ahead = seat.ride.show && seat.ride.show.includes('shots') ? AIM : 3;
  eye.lookAt(p[0] - V0.x * ahead, p[1] + e.look, p[2] - V0.z * ahead);
}

function camera(dt) {
  eye.aspect = innerWidth / innerHeight;
  const ride = seat.ride,
    e = ride.eye,
    wide = cfg.fov || e.fov;
  eye.fov = clamp(
    (2 * Math.atan(Math.tan((wide * RAD) / 2) / eye.aspect)) / RAD,
    cfg.fov ? 30 : 50,
    cfg.fov ? 125 : 98,
  );
  if (st !== 'fly') {
    eye.updateProjectionMatrix();
    return;
  }
  const p = e.p || pos,
    q = e.o || ride.at.q,
    inside = e.q || e.turn;
  Q0.set(q[1], q[2], q[3], q[0]);
  if (e.q) eye.quaternion.set(e.q[1], e.q[2], e.q[3], e.q[0]).multiply(Q1.setFromAxisAngle(X1, e.tilt * RAD));
  else if (e.turn) eye.quaternion.setFromEuler(E0.set(e.turn[0] * RAD, -e.turn[1] * RAD, -e.turn[2] * RAD));
  own.visible = seat.behind || !inside;
  own.position.set(p[0], p[1], p[2]);
  own.quaternion.copy(Q0);
  if (own.userData.thing) led.set(own.userData.thing, own);
  if (own.visible) {
    behind(e, p);
    spin(own, ride.on !== false, ride.at.v, dt);
  } else eye.position.set(p[0], p[1] + e.high, p[2]);
  nose(!own.visible && seat.like && seat.like.thing);
  if (crashAt) {
    eye.position.x += (Math.random() - 0.5) * 0.04;
    eye.position.y = Math.max(floor(seat.place, eye.position.x, eye.position.z) + 0.1, eye.position.y);
  }
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
}

// called by the page for every picture, before it is drawn. The page looks from F.eye while F.on
function frame(now, dt) {
  const gone = Math.min(CATCH, (now - lastAt) / 1000);
  lastAt = now;
  if (on && refused()) {
    toast(refused(), 6000);
    land();
  }
  // the radio was pulled out in the air: everything waits until there are hands again
  if (on && !paused && st === 'fly' && !handed()) {
    pause();
    missing();
  }
  if (on) {
    const L = seat.place;
    if (st === 'wait') {
      L.near(from.x, from.z, now, true);
      const there = from.thing && L.stands && L.stands(from.thing); // it is a part of the ground still
      if (now - waitTill > -8300 && ((solid(L) && !there) || now > waitTill)) begin();
    }
    if (st === 'fly') {
      if (!paused) fly(now, gone);
      else if (seat.ride.still) seat.ride.still(performance.now());
      L.near(pos[0], pos[2], now, false);
    }
    camera(paused ? 0 : dt);
    quick(now);
    const h = Math.max(0, height()),
      far = Math.hypot(LOOKS[looks][3], h) + 6;
    horizon.step(eye, far, h, L);
    rim.step(eye, L);
    net(now);
    paint(now, pays());
    hud(now);
    hum(!paused && st === 'fly' && seat.ride.on !== false);
  }
  fleet(now, dt);
}

export {
  back,
  crashAt,
  enter,
  frame,
  getIn,
  height,
  hitAt,
  home,
  land,
  on,
  pause,
  paused,
  Q1,
  renew,
  renewed,
  restart,
  resume,
  st,
  startAt,
  take,
  thrown,
};
