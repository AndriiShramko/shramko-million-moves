// The flight from the seat of the pilot: taking off, moving to another place, the way back after a crash, pause, landing, and what happens for
// every picture.
import { net, pts } from './air.js';
import { coins, glowGate, heap, paint } from './coins.js';
import {
  compile,
  crashAt,
  easy,
  fly,
  heading,
  hum,
  mine,
  par,
  physics,
  place,
  sim,
  spin,
  stamp,
  view1,
} from './drone.js';
import { G, P, R, load, loading } from './engine.js';
import { lock, unlock } from './hands.js';
import { how, lead, mateAt, open, status } from './hangar.js';
import { MMHorizon } from './horizon.js';
import { big, cfg, counts, dress, hud, stickL, stickR } from './instruments.js';
import { LOOKS, dear, looks, quality, quick } from './looks.js';
import { post } from './net.js';
import { fleet, others } from './pilots.js';
import { free, gateFront, had, ready, solid, space, view } from './place.js';
import { gl, scene } from './scene.js';
import { RAD, app, clamp, down, eye, pos, seat, set, trail, ui } from './seat.js';
import { $, EDGE, target } from './state.js';
import { THREE as T } from './three.js';
import { WORDS as S } from './words.js';

let on = false,
  st = '',
  paused = false,
  undo = null,
  from = null,
  waitTill = 0,
  startAt = 0,
  home = null;

const horizon = MMHorizon(T, scene, EDGE); // the line between the ground and the sky (horizon.js)

// back after a crash: to the last gate of the lap, or some seconds back to a place with room around, or to the start when the pilot wants that
function restart() {
  if (st !== 'fly' || !home) return;
  if (seat.lap) {
    seat.lap = null;
    lead();
  }
  place(home);
}

function back() {
  if (cfg.start) return restart();
  const g = seat.lap && seat.lap.t.gates[(seat.lap.i || seat.lap.t.gates.length) - 1];
  if (g && space.clear(g.x, g.y, g.z, 0.5)) return place({ x: g.x, y: g.y, z: g.z, turn: g.turn });
  const old = trail[Math.max(0, trail.length - Math.round(cfg.back * 2))];
  if (old && space.clear(old.x, old.y, old.z, 0.8)) return place(old);
  place(free(pos[0], pos[2]));
}

// where the pilot came from: one word of a list that the server knows, only counted
const cameFrom = new URLSearchParams(location.search).get('from') || undefined;

async function take(p) {
  if (loading === null || !G) {
    status(S.flWait);
  }
  try {
    await load();
  } catch (e) {
    status(S.lost);
    return;
  }
  if (set.by === 'radio' && !(R.dev && R.dev.prof) && !(await R.again())) {
    how();
    status(S.flNone);
    const h = $('fl-how');
    if (h) h.scrollIntoView({ block: 'center' });
    return;
  }
  if (on) {
    goTo(p);
    resume();
    return;
  }
  let r;
  try {
    r = await post('fly', { go: 1, d: set.drone, u: P.own() ? 1 : 0, g: seat.group || undefined, from: cameFrom });
  } catch (e) {
    status(S.lost);
    return;
  }
  if (!r.k) {
    status(S.lost);
    return;
  }
  seat.me = r;
  seat.group = r.g;
  seat.sum = r.sum.slice();
  if (!p) {
    const m = r.air.find((e) => e.mate);
    p = m ? { x: m.x, z: m.z } : (seat.mateLink && mateAt) || app.place();
  }
  status('');
  on = true;
  undo = app.hold(p.x, p.z);
  seat.usual = gl.getPixelRatio();
  seat.best = 0;
  quality(looks);
  document.body.classList.add('flying');
  $('fly-ui').hidden = false;
  $('hangar').hidden = true;
  seat.mateLink = false;
  compile();
  dress();
  pts.length = 0;
  startAt = performance.now();
  seat.behind = false;
  goTo(p);
  resume();
  counts();
  seat.chosen = p.gate ? p.m : '';
}

function goTo(p) {
  from = p;
  st = 'wait';
  waitTill = performance.now() + 9000;
  target.set(clamp(p.x, 4, EDGE - 4), 0, clamp(p.z, 4, EDGE - 4));
  seat.lap = null;
  seat.chosen = p.gate ? p.m : '';
  big(S.flWait);
  eye.position.set(p.x, 60, p.z + 60);
  eye.lookAt(p.x, 0, p.z);
  app.near();
}

function begin() {
  big('');
  home = null;
  const g = from.gate;
  if (g) place(gateFront(g));
  else if (from.y > 6 && space.clear(from.x + 2, from.y, from.z, 1))
    place({ x: from.x + 2, y: from.y, z: from.z, turn: view(from.x + 2, from.y, from.z) });
  else place(free(from.x, from.z, from.turn));
  home = trail[0];
  st = 'fly';
  startAt = performance.now();
  seat.risen = g ? startAt : 0;
}

function land() {
  if (!on) return;
  const k = seat.me && seat.me.k;
  on = false;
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
  undo(pos[0] || from.x, pos[2] || from.z);
  for (const k2 of [...had.keys()]) {
    space.drop(k2);
    had.delete(k2);
  }
  coins.clear();
  for (const m of heap) m.count = 0;
  glowGate.visible = false;
  for (const o of others.values()) o.keep = 0;
  if (k) post('fly', { k, bye: 1 }).catch(() => {});
  seat.me = null;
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

function pause() {
  if (!on || paused) return;
  paused = true;
  hum(false);
  unlock();
  open();
}

function resume() {
  if (paused && st === 'fly' && stamp !== physics()) {
    const p = trail[trail.length - 1] || home;
    compile();
    place(p);
  }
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
    if (set.by === 'radio') R.reset();
  }
}

const Q0 = new T.Quaternion(),
  Q1 = new T.Quaternion(),
  V0 = new T.Vector3(),
  E0 = new T.Euler(0, 0, 0, 'YXZ'),
  X1 = new T.Vector3(1, 0, 0);

function camera(dt) {
  eye.aspect = innerWidth / innerHeight;
  const wide = cfg.fov || (set.by === 'radio' && par ? par.cameraFovDeg : 104);
  eye.fov = clamp(
    (2 * Math.atan(Math.tan((wide * RAD) / 2) / eye.aspect)) / RAD,
    cfg.fov ? 30 : 50,
    cfg.fov ? 125 : 98,
  );
  if (st !== 'fly') {
    eye.updateProjectionMatrix();
    return;
  }
  const s = sim.s,
    old = cfg.lag.video && set.by === 'radio' ? view1.poseAt((sim.tick - cfg.lag.video) * 1000) : null,
    at = old ? old.pos : pos;
  if (old) Q0.set(old.quat[1], old.quat[2], old.quat[3], old.quat[0]);
  else Q0.set(s[7], s[8], s[9], s[6]);
  if (set.by === 'radio')
    eye.quaternion
      .copy(Q0)
      .multiply(
        Q1.setFromAxisAngle(
          X1,
          (cfg.tilt !== null ? cfg.tilt : par.cameraUptiltDeg * (R.centred() || R.mode() !== 'acro' ? 0.4 : 1)) * RAD,
        ),
      );
  else {
    const yaw = easy.aimYawDeg === null ? heading() : easy.aimYawDeg,
      roll = sim.crashed ? G.attitude(s).roll : G.attitude(s).roll * 0.3;
    E0.set(easy.gimbalDeg * RAD, -yaw * RAD, -roll * RAD);
    eye.quaternion.setFromEuler(E0);
  }
  eye.position.set(at[0], at[1] + 0.05, at[2]);
  mine.visible = seat.behind;
  if (seat.behind) {
    V0.set(0, 0, 1).applyQuaternion(eye.quaternion);
    V0.y = 0;
    V0.normalize();
    const d = Math.max(0.5, space.ray(at[0], at[1] + 0.3, at[2], V0.x, 0.3, V0.z, 0.15, 2.6) - 0.1);
    eye.position.set(at[0] + V0.x * d, at[1] + 0.3 + d * 0.3, at[2] + V0.z * d);
    mine.position.set(at[0], at[1], at[2]);
    mine.quaternion.copy(Q0);
    eye.lookAt(at[0] - V0.x * 3, at[1] + 0.2 + easy.gimbalDeg * 0.05, at[2] - V0.z * 3);
    spin(mine, sim.armed);
  }
  if (crashAt) {
    eye.position.x += (Math.random() - 0.5) * 0.04;
    eye.position.y = Math.max(0.1, eye.position.y);
  }
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
}

// called by the page for every picture, before it is drawn. The page looks from F.eye while F.on
function frame(now, dt) {
  if (on) {
    solid(now, st === 'wait' ? 12 : 3);
    if (st === 'wait' && now - waitTill > -8300 && ((app.settled() && ready(from.x, from.z)) || now > waitTill))
      begin();
    if (st === 'fly') {
      if (!paused) fly(now, dt);
      target.set(clamp(pos[0], 4, EDGE - 4), 0, clamp(pos[2], 4, EDGE - 4));
    }
    camera(dt);
    quick(now);
    const h = Math.max(0, pos[1]),
      far = Math.hypot(LOOKS[looks][3], h) + 6;
    horizon.step(eye, far, h);
    net(now);
    paint(now);
    hud(now);
    hum(!paused && st === 'fly' && sim.armed);
  }
  fleet(now, dt);
}

export { back, frame, home, land, on, pause, paused, Q1, restart, resume, st, startAt, take };
