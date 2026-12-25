// The drone: how it is made from the settings, how it flies with keys, fingers or a radio, how it breaks and gets stuck, how it looks and
// sounds. How a drone moves comes from the simulator ShramkoGSFPV.
import * as MMBrake from './brake.js';
import { back } from './cockpit.js';
import { take1 } from './coins.js';
import { G, P, R } from './engine.js';
import { wish } from './hands.js';
import { big, cfg, top } from './instruments.js';
import { gates } from './laps.js';
import { space } from './place.js';
import { scene } from './scene.js';
import { app, pos, prev, seat, set, trail } from './seat.js';
import { body } from './shapes.js';
import { burst } from './show.js';
import { EDGE } from './state.js';
import { WORDS as S } from './words.js';

let sim = null,
  par = null,
  easy = null,
  arm = null,
  gc = null,
  was = false,
  acc = 0,
  crashAt = 0,
  stuckAt = 0,
  wedgeAt = 0,
  stamp = '',
  view1 = null,
  wallAt = 0,
  roofAt = 0,
  hitAt = -1e9;

const ch8 = new Float32Array(8);

let trailAt = 0;

const low = () => (sim && gc ? gc.ask(performance.now(), () => G.groundClearance(space, sim.s, par)) : null);

function place(p) {
  sim.respawn(p.x, p.y, p.z, p.turn, { soc: 1, platform: true, platformR: 0.8, keepArmed: true });
  sim.events.length = 0;
  easy.reset();
  arm.reset();
  gc.reset();
  was = false;
  wallAt = roofAt = 0;
  seat.saidAt = -1e9;
  if (set.by === 'radio') R.flight();
  else arm.request();
  crashAt = 0;
  seat.jump = true;
  acc = 0;
  stuckAt = wedgeAt = 0;
  if (view1) view1.reset();
  pos[0] = prev[0] = p.x;
  pos[1] = prev[1] = p.y;
  pos[2] = prev[2] = p.z;
  trail.length = 0;
  trail.push(p);
  smooth = null;
}

const physics = () => {
  const o = P.overrides();
  delete o.fovDeg;
  delete o.uptiltDeg;
  return set.drone + JSON.stringify(o);
};

const compile = () => {
  par = G.compileParams(G.drones[set.drone] || G.drones.five, P.overrides());
  stamp = physics();
  cfg.own = P.own();
  view1 = new G.PoseDelay();
  sim = new G.Sim(par, space);
  easy = new G.GameAssist();
  arm = new G.AutoArm();
  gc = new G.GroundCache();
};

// how many metres a second a whole wish means: the simulator is asked, its numbers stay there
const pace = () => {
  const g = new G.GameAssist();
  g.speed = set.speed;
  g.update({ forward: 1, strafe: 0, turn: 0, lift: 0 }, { p: par, s: sim.s, groundM: null }, 0);
  return g.goal.forward;
};

// who flies with keys or fingers does not run into a wall (brake.js); after a moment before it the picture says how one gets over it
function careful(k, s, v, now) {
  const aim = easy.aimYawDeg === null ? heading() : easy.aimYawDeg,
    r = MMBrake.careful(space, pos, [s[3], s[4], s[5]], k, aim, top, par.boundRadius);
  wallAt = r.near && (k.forward || k.strafe) && v < 1.2 ? wallAt || now : 0;
  roofAt = r.roof ? roofAt || now : 0;
  return r;
}

let smooth = null;

function fly(now, dt) {
  const s = sim.s;
  prev[0] = pos[0];
  prev[1] = pos[1];
  prev[2] = pos[2];
  easy.speed = set.speed;
  if (!cfg.drain) s[G.S.soc] = 1; // the battery gets empty only for those who want that
  if (set.by === 'radio') R.step(now);
  else {
    let k = wish();
    if (k.lift > 0 || k.forward || k.strafe) arm.request();
    if (cfg.brake && was) k = careful(k, s, Math.hypot(s[3], s[4], s[5]), now);
    if (!seat.risen && s[1] > 6) seat.risen = now;
    const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now }),
      go = !a.holdLow && !sim.crashed,
      sense = { p: par, s, groundM: low() };
    if (go && !was) easy.liftoff(sense);
    was = go;
    const o = easy.update(k, sense, dt, go);
    if (easy.landed) arm.stop();
    ch8[0] = o.roll;
    ch8[1] = o.pitch;
    ch8[2] = (go ? o.throttle : 0) * 2 - 1;
    ch8[3] = o.yaw;
    ch8[4] = a.arm;
    ch8[5] = 1;
    sim.setChannels(ch8);
  }
  // the sky has a soft lid and the land a soft edge
  if (s[1] > 160) s[4] -= (s[1] - 160) * dt * 3;
  for (const [i, v] of [
    [0, 3],
    [2, 5],
  ]) {
    if (s[i] < 4) s[v] += (4 - s[i]) * dt * 12;
    if (s[i] > EDGE - 4) s[v] -= (s[i] - EDGE + 4) * dt * 12;
  }
  // whatever somebody sets, nobody gets faster here than the server believes a drone to be
  const v = Math.hypot(s[3], s[4], s[5]);
  if (v > 66) {
    const k = 1 - (1 - 66 / v) * Math.min(1, dt * 8);
    s[3] *= k;
    s[4] *= k;
    s[5] *= k;
  }
  const late = cfg.lag.video > 0 && set.by === 'radio';
  acc += Math.min(dt, 0.06) * 1000;
  for (; acc >= 1; acc--) {
    sim.step();
    if (late) view1.record(sim);
  }
  pos[0] = s[0];
  pos[1] = s[1];
  pos[2] = s[2];
  for (const e of sim.events)
    if (e.type === 'crash' && !crashAt) {
      crashAt = hitAt = now;
      burst(pos[0], pos[1], pos[2], ['#ffd23f', '#e4572e', '#5b6673'], 26, 3, 3, 12, 0);
      app.tune('c2:2', 300, 'sawtooth', 0.12);
      big(S.flCrash, 1500);
    }
  sim.events.length = 0;
  if (cfg.unstuck && !crashAt) stuck(now, v);
  if (now > trailAt && !sim.crashed && space.clear(pos[0], pos[1], pos[2], 0.9)) {
    trailAt = now + 500;
    trail.push({ x: pos[0], y: pos[1], z: pos[2], turn: heading() });
    if (trail.length > 64) trail.shift();
  }
  if (crashAt && cfg.auto && now - crashAt > cfg.wait) back();
  take1(now);
  gates(prev, pos, now - dt * 1000, dt * 1000);
}

// lying on its back without moving, or pressed against something with the motors on: it goes back by itself
function stuck(now, v) {
  const s = sim.s,
    up = 1 - 2 * (s[7] * s[7] + s[9] * s[9]),
    still = v < 0.2 && Math.hypot(s[10], s[11], s[12]) < 1;
  stuckAt = up < 0.3 && still ? stuckAt || now : 0;
  wedgeAt =
    sim.armed && v < 0.1 && sim.ch[2] * 0.5 + 0.5 > Math.sqrt(par.gravity / 9.81 / par.twr) + 0.15 ? wedgeAt || now : 0;
  if ((stuckAt && now - stuckAt > 1500) || (wedgeAt && now - wedgeAt > 3000)) back();
}

const heading = () => G.attitude(sim.s).yaw;

const RED = '#ff5a4d',
  drone = (color) =>
    body([
      [0, 0, 0, 0.16, 0.07, 0.32, '#23262e'],
      [0, 0.07, 0, 0.12, 0.05, 0.2, color],
      [-0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
      [0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
      [0, 0.015, 0, 0.4, 0.03, 0.05, '#3a3f4a'],
      [0, 0.02, -0.17, 0.07, 0.05, 0.03, '#dff2ff', 'glow'],
      [0, 0.02, 0.17, 0.09, 0.04, 0.02, RED, 'glow'],
      ...[
        [-0.19, -0.2],
        [0.19, -0.2],
        [-0.19, 0.2],
        [0.19, 0.2],
      ].flatMap(([x, z]) => [
        [x, 0.04, z, 0.05, 0.05, 0.05, color],
        [x, 0.095, z, 0.3, 0.012, 0.035, '#d5dbe4', 'spin'],
      ]),
    ]),
  mine = drone('#ffd23f');
mine.visible = false;
mine.scale.setScalar(1.3);
scene.add(mine);

const spin = (g, run) => {
  if (run) for (const m of g.userData.mv) m.rotation.y += 0.9;
};

// the motors: two voices that go up with the turns
let voice = null;

function hum(run) {
  const A = app.AC;
  if (!A || !run || !cfg.hum) {
    if (voice) {
      voice.g.gain.setTargetAtTime(0, voice.A.currentTime, 0.05);
      const v = voice;
      voice = null;
      setTimeout(() => {
        try {
          v.o.stop();
          v.o2.stop();
        } catch (e) {
          /* already silent */
        }
      }, 400);
    }
    return;
  }
  if (!voice) {
    const g = A.createGain(),
      f = A.createBiquadFilter(),
      o = A.createOscillator(),
      o2 = A.createOscillator();
    o.type = 'sawtooth';
    o2.type = 'triangle';
    f.type = 'lowpass';
    f.frequency.value = 1500;
    g.gain.value = 0;
    o.connect(f);
    o2.connect(f);
    f.connect(g);
    g.connect(A.destination);
    o.start();
    o2.start();
    voice = { A, g, o, o2 };
  }
  const s = sim.s,
    r = (s[13] + s[14] + s[15] + s[16]) / 4,
    base =
      {
        whoop: 420,
        cine: 300,
        five: 190,
        race: 220,
        air65: 430,
        air65champ: 440,
        air65iichamp: 440,
        pavopico: 370,
        pavo20pro2: 320,
        pavo20pro24s: 330,
        taurusx8: 95,
      }[set.drone] || 200;
  voice.o.frequency.setTargetAtTime(base * (0.35 + r * 1.9), A.currentTime, 0.03);
  voice.o2.frequency.setTargetAtTime(base * 2.02 * (0.35 + r * 1.9), A.currentTime, 0.03);
  voice.g.gain.setTargetAtTime((0.012 + r * 0.035) * cfg.hum, A.currentTime, 0.05);
}

export {
  arm,
  compile,
  crashAt,
  drone,
  easy,
  fly,
  heading,
  hitAt,
  hum,
  low,
  mine,
  pace,
  par,
  physics,
  place,
  roofAt,
  sim,
  spin,
  stamp,
  view1,
  wallAt,
};
